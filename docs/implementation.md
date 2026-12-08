# Implementation Plan: ReasonCheck – Court Reasoning Analyser for Indian Bail Jurisprudence

**Target Stack:** Next.js (TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts) · Python 3.11 + FastAPI · FastEmbed (`BAAI/bge-small-en-v1.5`, ONNX, no PyTorch) · Supabase PostgreSQL (`pgvector` HNSW + Full-Text Search + Reciprocal Rank Fusion) · Google Gemini Flash (`google-genai`, e.g., `gemini-3.5-flash-lite` or `gemini-3.8-flash`) · No Docker (Vercel + Render Free Web Service 512 MB RAM + Supabase Free Tier)

---

## Phase 0: Workspace & Environment Setup

### Goal
Establish a clean, zero-Docker two-service repository (`backend/` and `frontend/`) with pinned lightweight dependencies and strict secret isolation.

### Tasks
1. Create the repository layout:
   - `backend/` (`src/`, `tests/`, `app.py`, `ingest.py`, `requirements.txt`, `.env.example`)
   - `frontend/` (Next.js App Router with TypeScript, Tailwind CSS, `shadcn/ui`, `lucide-react`, `framer-motion`, `@tanstack/react-query`, `react-hook-form`, `zod`, `recharts`)
   - `data/` (`indian_bail_judgments.csv`)
   - `docs/` (`problemStatement.md`, `architecture.md`, `implementation.md`)
2. Pin `backend/requirements.txt` strictly within Render's 512 MB RAM budget:
   - Include `fastapi`, `uvicorn`, `pydantic`, `fastembed`, `supabase`, `google-genai`, `pandas`, `openpyxl`, `pyarrow`, `python-dotenv`, `pytest`.
   - Explicitly exclude `torch`, `tensorflow`, and `sentence-transformers`.
3. Configure `.env.example` and `.gitignore` to keep `GEMINI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` exclusively on the backend and out of version control.

### Exit Criteria
- Local FastAPI health endpoint (`GET /health`) starts cleanly via `uvicorn app:app` without Docker.
- Next.js dev server (`npm run dev`) renders a blank institutional shell (ivory background, navy text, antique-gold accents).
- `pip list` confirms zero heavy ML frameworks (`torch` / `sentence-transformers`) are installed.

---

## Phase 1: Data Loading, Cleaning & Statutory Mapping

### Goal
Normalise `data/indian_bail_judgments.csv`, handle missing values deterministically as `Unknown`, isolate the `judge` column from analytical logic, and map legacy IPC/CrPC sections to BNS/BNSS equivalents.

### Tasks
1. Implement `backend/src/data_loader.py` using `pandas` to ingest `data/indian_bail_judgments.csv` and validate required columns (`case_id`, `case_title`, `court`, `region`, `date`, `crime_type`, `ipc_sections`, `special_laws`, `bail_type`, `bail_outcome`, `facts`, `legal_issues`, `judgment_reason`, `summary`, `legal_principles_discussed`).
2. Impute empty or null metadata fields (`ipc_sections`, `special_laws`, `prior_cases`, `region`) as `"Unknown"`.
3. Strip or quarantine the `judge` field from retrieval payloads and prompt contexts so no downstream component can perform judge profiling or bias comparisons.
4. Build `backend/src/statutory_mapper.py` containing a deterministic dictionary and regex parser mapping common IPC and CrPC bail/offence provisions (e.g., IPC 420 → BNS 318(4), IPC 302 → BNS 103(1), IPC 498A → BNS 85, CrPC 437/438/439 → BNSS 480/482/483) and flagging pre-1 July 2024 statutory references.

### Exit Criteria
- Running `python -m src.data_loader` processes 100% of records in `indian_bail_judgments.csv` with zero unhandled `NaN` values.
- Unit tests confirm `statutory_mapper.py` resolves legacy IPC/CrPC sections to BNS/BNSS pairs and marks unmapped or blank sections as `Unknown`.

---

## Phase 2: Chunking & Supabase Database Schema Setup

### Goal
Prepare token-bounded judgment chunks (300–450 tokens) and configure Supabase PostgreSQL with `pgvector` (HNSW index), Full-Text Search (`tsvector`), metadata filtering, and a Reciprocal Rank Fusion (RRF) SQL RPC function.

### Tasks
1. Implement `backend/src/chunker.py` to assemble each judgment's `case_title`, `facts`, `legal_issues`, `judgment_reason`, and `legal_principles_discussed` into structured passages capped at **300–450 tokens** (safely under `BAAI/bge-small-en-v1.5`'s 512-token ceiling).
2. Create a Supabase project (free tier: 500 MB storage/RAM) and run SQL migrations to:
   - Enable the `vector` extension.
   - Create the `bail_judgment_chunks` table storing `id`, `case_id`, `case_title`, `court`, `region`, `date`, `crime_type`, `bail_type`, `bail_outcome`, `ipc_sections`, `bns_mapped_sections`, `special_laws`, `chunk_text`, `embedding vector(384)`, and a generated `fts tsvector` column over `chunk_text` and `case_title`.
   - Create an **HNSW index** on `embedding` (`vector_cosine_ops`), a **GIN index** on `fts`, and B-tree indexes on `crime_type`, `bail_outcome`, `bail_type`, and `court`.
3. Write the PostgreSQL RPC function `hybrid_search_rrf(...)` that applies exact `WHERE` metadata predicates first, scores semantic cosine similarity and `ts_rank_cd` keyword relevance separately, and merges them via Reciprocal Rank Fusion (`1 / (k + rank)`).

### Exit Criteria
- Supabase schema migration executes cleanly with HNSW and GIN indexes active.
- `chunker.py` verifies every output chunk stays within 300–450 tokens with complete filterable metadata attached.

---

## Phase 3: Embedding Generation & Supabase Ingestion

### Goal
Generate 384-dimensional ONNX embeddings locally via FastEmbed and upsert all judgment chunks into Supabase PostgreSQL without exceeding free-tier storage or memory caps.

### Tasks
1. Implement `backend/ingest.py` using `fastembed.TextEmbedding(model_name="BAAI/bge-small-en-v1.5", threads=1)` to encode chunks in small memory-safe batches (e.g., batch size 32).
2. Upsert batches into Supabase's `bail_judgment_chunks` table via `supabase-py`, logging progress and skipping duplicate `id` entries cleanly for idempotent re-runs.
3. Verify total database size in Supabase remains well under the 500 MB free-tier storage quota.

### Exit Criteria
- `python ingest.py` completes full corpus ingestion without memory spikes or API timeouts.
- Row count in Supabase `bail_judgment_chunks` matches the generated chunk count, and a test SQL query returns non-null 384-dim vectors and `tsvector` tokens.

---

## Phase 4: Hybrid Retrieval Endpoint (FastAPI + RRF)

### Goal
Expose a FastAPI retrieval service that converts user queries into 384-dim embeddings and executes hybrid semantic + keyword + metadata search in Supabase.

### Tasks
1. Implement `backend/src/retriever.py` with a lazy-loaded singleton `TextEmbedding("BAAI/bge-small-en-v1.5", threads=1)` instance so the ONNX model is loaded once and reused across requests.
2. Build query filter parsing to combine explicit UI dropdown filters (`crime_type`, `bail_outcome`, `bail_type`, `court`) with natural-language query terms.
3. Call Supabase's `hybrid_search_rrf` RPC to retrieve the top 5–8 distinct cases ranked by combined RRF score.
4. Implement deterministic **No-Match Handling**: when `hybrid_search_rrf` returns 0 rows, return a structured empty-state payload identifying active filters and suggesting which filters to relax.

### Exit Criteria
- `POST /api/retrieve` returns ranked judgment chunks with RRF scores, metadata, and BNS/BNSS mappings in under 1.5 seconds (warm).
- Restrictive filter combinations return a structured no-match payload rather than empty crashes or ungrounded results.

---

## Phase 5: Grounded Thematic Synthesis with Gemini Flash

### Goal
Integrate the `google-genai` SDK with a current Gemini Flash model to synthesise recurring judicial reasoning themes anchored strictly to retrieved case citations.

### Tasks
1. Implement `backend/src/generator.py` using `from google import genai` (`client = genai.Client()`) configured via `GEMINI_MODEL_ID` in `.env` (defaulting to `gemini-3.5-flash-lite` or `gemini-3.8-flash`—avoiding deprecated `gemini-2.5-flash` and deprecated `temperature` overrides).
2. Craft a strict system instruction requiring the model to:
   - Begin findings with **"Based on the cases retrieved..."**.
   - Group judicial reasoning into clear thematic points, attaching `[Case Title, Court, Date]` to every point.
   - Rely exclusively on the provided retrieved judgment excerpts.
   - Never output win-rate percentages, legal advice, or commentary on judges/bias.
3. Add retry/backoff handling for Gemini API free-tier rate limits (RPM/TPM).

### Exit Criteria
- `POST /api/analyze` returns structured JSON containing `thematic_summary`, `cited_cases`, `statutory_notice`, and `retrieved_cases`.
- Sample queries (e.g., narcotics bail rejection) produce multi-theme summaries where every bullet cites a specific retrieved case.

---

## Phase 6: Deterministic Python Guardrails

### Goal
Enforce programmatic pre-generation and post-generation safety checks in Python so invalid, biased, statistical, or hallucinated outputs never reach the user.

### Tasks
1. Implement `backend/src/guardrails.py` with two validation stages:
   - **Pre-Query Guardrail (`validate_query`):** Block off-topic prompts (unrelated to bail jurisprudence), prompt-injection attempts (e.g., *"ignore previous instructions"*), and judge-profiling/bias queries (e.g., *"which judge rejects the most bail pleas"*).
   - **Post-Generation Guardrail (`validate_response`):**
     - Verify every cited `case_title` in Gemini's output matches an actual `case_title` from the Supabase retrieved batch; strip or flag any unverified title.
     - Enforce the `"Based on the cases retrieved..."` opening framing.
     - Scan for and strip prohibited statistical generalisations (e.g., regex checks for `"% of cases"`, `"statistically likely"`, `"guaranteed bail"`).
     - Append the mandatory **IPC/CrPC → BNS/BNSS (effective 1 July 2024)** statutory transition note whenever legacy sections appear in retrieved cases.
2. Wire `validate_query` and `validate_response` directly into `POST /api/analyze` before and after `generator.py`.

### Exit Criteria
- Adversarial prompts asking for judge strictness or ignoring system rules are blocked before calling Gemini.
- Programmatic unit tests confirm hallucinated case names and percentage claims are caught and sanitized.

---

## Phase 7: Next.js Institutional Legal Research UI

### Goal
Build an authoritative, responsive Next.js frontend with an institutional palette (ivory background, white cards, navy typography, antique-gold accents) connected to FastAPI via TanStack Query.

### Tasks
1. Configure Tailwind CSS theme tokens (`#FAF8F5` ivory canvas, `#FFFFFF` cards, `#102A43` navy text, `#B48A3E` antique-gold borders/accents) and install `shadcn/ui` primitives (`Card`, `Badge`, `Select`, `Input`, `Button`, `Alert`, `Accordion`).
2. Build core components in `frontend/src/components/`:
   - **Welcome & Disclaimer Header:** ReasonCheck branding, scope summary, and non-legal-advice notice.
   - **Starter Prompt Chips:** Four clickable benchmark questions (narcotics bail rejection, anticipatory bail in cheating cases, prolonged custody, bail cancellation).
   - **Query & Filter Form (`React Hook Form` + `Zod`):** Natural-language search bar + filter dropdowns for Crime Type, Bail Outcome, Bail Type, and Court.
   - **Thematic Summary & Statutory Transition Banner:** Displays `"Based on the cases retrieved..."` synthesis alongside a highlighted IPC/CrPC → BNS/BNSS transition alert.
   - **Expandable Case Reference Cards & Retrieved Distribution Chart (`Recharts`):** Shows case metadata, `Unknown` badges where applicable, reasoning excerpts, and a breakdown chart strictly labelled *"Distribution among retrieved cases only"*.
3. Connect frontend mutations to FastAPI (`NEXT_PUBLIC_API_URL`) using `@tanstack/react-query` with clear loading and cold-start status indicators.

### Exit Criteria
- Users can submit queries, apply metadata filters, inspect expandable case cards, and view statutory transition notices cleanly on desktop and mobile viewports.
- Zero API keys or Supabase service credentials exist in frontend bundle or `.env.local` public variables.

---

## Phase 8: Testing & RAG Evaluation

### Goal
Validate retrieval precision, citation grounding, statutory mapping accuracy, guardrail enforcement, and memory/latency performance across a comprehensive test suite.

### Tasks
1. Write automated `pytest` suites in `backend/tests/` covering:
   - `test_statutory_mapper.py` (IPC/CrPC → BNS/BNSS mapping & `Unknown` handling).
   - `test_guardrails.py` (prompt injection, off-topic refusal, judge-bias blocking, citation verification, statistical claim stripping).
   - `test_api.py` (FastAPI `/health` and `/api/analyze` schema validation via Swagger/OpenAPI).
2. Execute a **25-query manual & automated RAG evaluation** spanning:
   - 15 domain queries across Narcotics, Cheating/Fraud, Murder, Domestic Cruelty, and Cybercrime.
   - 5 restrictive filter combinations verifying graceful **No-Match** handling.
   - 5 adversarial prompts testing judge-bias traps and instruction overrides.
3. Profile backend peak RSS memory locally using `psutil` / `tracemalloc` to verify the process stays safely under **400 MB** (leaving headroom below Render's 512 MB cap).

### Exit Criteria
- 100% of `pytest` unit and integration tests pass.
- At least 20/20 valid and edge-case benchmark queries pass citation accuracy and guardrail checks with zero hallucinated cases.
- Peak backend memory remains below 400 MB under concurrent test queries.

---

## Phase 9: Zero-Docker Production Deployment

### Goal
Deploy Supabase, FastAPI on Render (native Python runtime, no Docker), and Next.js on Vercel with cross-origin security and free-tier resilience.

### Tasks
1. **Supabase:** Confirm production indexes (`HNSW` + `GIN`), RLS read policies, and keep-alive strategy (noting Supabase's 7-day inactivity pause on the free tier).
2. **Render (Backend):**
   - Connect GitHub repository to a Render Free Web Service (`Root Directory: backend`, `Runtime: Python 3.11`, `Docker: None`).
   - Set Build Command: `pip install -r requirements.txt`
   - Set Start Command: `uvicorn app:app --host 0.0.0.0 --port $PORT`
   - Add `GEMINI_API_KEY`, `GEMINI_MODEL_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `ALLOWED_ORIGINS` (Vercel URL) in Render Environment Variables.
3. **Vercel (Frontend):**
   - Connect GitHub repository (`Root Directory: frontend`, Framework Preset: `Next.js`).
   - Set `NEXT_PUBLIC_API_URL` to the live Render backend URL and deploy.
4. Run end-to-end smoke tests on the public Vercel URL, verifying warm response latency (< 5 seconds) and clear UI messaging during Render cold starts.

### Exit Criteria
- Public Vercel URL communicates seamlessly with Render FastAPI and Supabase `pgvector` over HTTPS with zero CORS errors.
- Render memory metrics stay within the 512 MB free-tier ceiling across repeated queries without OOM restarts.
- Warm end-to-end query responses complete in under 5 seconds.
