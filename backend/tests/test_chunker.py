"""Phase 2 tests for token-bounded chunking and Supabase SQL schema."""

from pathlib import Path

import pandas as pd

from src.chunker import (
    HARD_MAX_TOKENS,
    SUPABASE_CHUNKS_JSONL,
    SUPABASE_CHUNKS_PARQUET,
)

SQL_PATH = Path(__file__).resolve().parent.parent / "sql" / "schema.sql"


def test_supabase_chunks_token_bounds_and_metadata() -> None:
    assert SUPABASE_CHUNKS_JSONL.exists()
    assert SUPABASE_CHUNKS_PARQUET.exists()

    df = pd.read_parquet(SUPABASE_CHUNKS_PARQUET)
    assert len(df) >= 1184
    assert df["id"].is_unique
    assert df["case_id"].nunique() == 1184
    assert (df["estimated_tokens"] <= HARD_MAX_TOKENS).all()
    assert "judge" not in df.columns
    assert "bias_flag" not in df.columns


def test_supabase_sql_migration_complete() -> None:
    sql = SQL_PATH.read_text(encoding="utf-8")
    assert "CREATE EXTENSION IF NOT EXISTS vector" in sql
    assert "CREATE TABLE IF NOT EXISTS bail_judgment_chunks" in sql
    assert "VECTOR(384)" in sql
    assert "fts TSVECTOR GENERATED ALWAYS AS" in sql
    assert "USING hnsw (embedding vector_cosine_ops)" in sql
    assert "USING gin (fts)" in sql
    assert "CREATE OR REPLACE FUNCTION hybrid_search_rrf" in sql
    assert "judge text" not in sql.lower()
    assert "bias_flag" not in sql.lower() or "excluded" in sql.lower()
