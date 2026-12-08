-- ReasonCheck Phase 2: Supabase PostgreSQL + pgvector + FTS + RRF Migration
-- Run in Supabase SQL Editor before executing backend/ingest.py.

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Create bail_judgment_chunks table (judge & bias_flag strictly excluded)
CREATE TABLE IF NOT EXISTS bail_judgment_chunks (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL,
    case_title TEXT NOT NULL,
    court TEXT NOT NULL DEFAULT 'Unknown',
    region TEXT NOT NULL DEFAULT 'Unknown',
    date TEXT NOT NULL DEFAULT 'Unknown',
    crime_type TEXT NOT NULL DEFAULT 'Unknown',
    bail_type TEXT NOT NULL DEFAULT 'Unknown',
    bail_outcome TEXT NOT NULL DEFAULT 'Unknown',
    bail_cancellation_case BOOLEAN NOT NULL DEFAULT FALSE,
    ipc_sections TEXT NOT NULL DEFAULT 'Unknown',
    bns_mapped_sections TEXT NOT NULL DEFAULT 'Unknown',
    bnss_mapped_sections TEXT NOT NULL DEFAULT 'Unknown',
    special_laws TEXT NOT NULL DEFAULT 'Unknown',
    prior_cases TEXT NOT NULL DEFAULT 'Unknown',
    chunk_text TEXT NOT NULL,
    embedding VECTOR(384),
    fts TSVECTOR GENERATED ALWAYS AS (
        to_tsvector(
            'english',
            coalesce(case_title, '') || ' ' || coalesce(chunk_text, '')
        )
    ) STORED
);

-- 3. Indexes: HNSW (cosine), GIN (FTS), and B-tree metadata filter indexes
CREATE INDEX IF NOT EXISTS idx_bail_chunks_embedding_hnsw
    ON bail_judgment_chunks
    USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_fts_gin
    ON bail_judgment_chunks
    USING gin (fts);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_case_id
    ON bail_judgment_chunks (case_id);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_crime_type
    ON bail_judgment_chunks (crime_type);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_bail_outcome
    ON bail_judgment_chunks (bail_outcome);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_bail_type
    ON bail_judgment_chunks (bail_type);

CREATE INDEX IF NOT EXISTS idx_bail_chunks_court
    ON bail_judgment_chunks (court);

-- 4. Hybrid Search with Reciprocal Rank Fusion (RRF) RPC
CREATE OR REPLACE FUNCTION hybrid_search_rrf(
    query_embedding VECTOR(384),
    query_text TEXT,
    filter_crime_type TEXT DEFAULT NULL,
    filter_bail_outcome TEXT DEFAULT NULL,
    filter_bail_type TEXT DEFAULT NULL,
    filter_court TEXT DEFAULT NULL,
    filter_bail_cancellation BOOLEAN DEFAULT NULL,
    match_count INT DEFAULT 8,
    rrf_k INT DEFAULT 60
)
RETURNS TABLE (
    id TEXT,
    case_id TEXT,
    case_title TEXT,
    court TEXT,
    region TEXT,
    date TEXT,
    crime_type TEXT,
    bail_type TEXT,
    bail_outcome TEXT,
    bail_cancellation_case BOOLEAN,
    ipc_sections TEXT,
    bns_mapped_sections TEXT,
    bnss_mapped_sections TEXT,
    special_laws TEXT,
    prior_cases TEXT,
    chunk_text TEXT,
    rrf_score DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
WITH filtered AS (
    SELECT *
    FROM bail_judgment_chunks b
    WHERE (filter_crime_type IS NULL OR b.crime_type = filter_crime_type)
      AND (filter_bail_outcome IS NULL OR b.bail_outcome = filter_bail_outcome)
      AND (filter_bail_type IS NULL OR b.bail_type = filter_bail_type)
      AND (filter_court IS NULL OR b.court = filter_court)
      AND (filter_bail_cancellation IS NULL OR b.bail_cancellation_case = filter_bail_cancellation)
),
semantic AS (
    SELECT
        f.id,
        ROW_NUMBER() OVER (ORDER BY f.embedding <=> query_embedding) AS sem_rank
    FROM filtered f
    WHERE f.embedding IS NOT NULL
    ORDER BY f.embedding <=> query_embedding
    LIMIT 40
),
keyword AS (
    SELECT
        f.id,
        ROW_NUMBER() OVER (
            ORDER BY ts_rank_cd(f.fts, plainto_tsquery('english', query_text)) DESC
        ) AS kw_rank
    FROM filtered f
    WHERE query_text IS NOT NULL
      AND length(trim(query_text)) > 0
      AND f.fts @@ plainto_tsquery('english', query_text)
    ORDER BY ts_rank_cd(f.fts, plainto_tsquery('english', query_text)) DESC
    LIMIT 40
),
fused AS (
    SELECT
        COALESCE(s.id, k.id) AS id,
        (
            COALESCE(1.0 / (rrf_k + s.sem_rank), 0.0) +
            COALESCE(1.0 / (rrf_k + k.kw_rank), 0.0)
        )::DOUBLE PRECISION AS rrf_score
    FROM semantic s
    FULL OUTER JOIN keyword k ON s.id = k.id
)
SELECT
    b.id,
    b.case_id,
    b.case_title,
    b.court,
    b.region,
    b.date,
    b.crime_type,
    b.bail_type,
    b.bail_outcome,
    b.bail_cancellation_case,
    b.ipc_sections,
    b.bns_mapped_sections,
    b.bnss_mapped_sections,
    b.special_laws,
    b.prior_cases,
    b.chunk_text,
    fused.rrf_score
FROM fused
JOIN bail_judgment_chunks b ON b.id = fused.id
ORDER BY fused.rrf_score DESC
LIMIT match_count;
$$;
