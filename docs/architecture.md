# ReasonCheck — System Architecture Specification

> **Project:** ReasonCheck – An AI-Powered Court Reasoning Analyser for Indian Bail Jurisprudence  
> **Frontend:** Next.js + TypeScript + Tailwind CSS + shadcn/ui (Vercel)  
> **Backend:** Python 3.11 + FastAPI + Uvicorn + Pydantic (Render Free Web Service, 512 MB RAM, Zero Docker)  
> **Database & Hybrid Search:** Supabase PostgreSQL + `pgvector` (HNSW) + PostgreSQL FTS + Reciprocal Rank Fusion (RRF)  
> **Embeddings & LLM:** `fastembed` (`BAAI/bge-small-en-v1.5`, 384-dim, ONNX) + `google-genai` (`gemini-3.5-flash-lite` / `gemini-3.6-flash`)

---

## 1. System Overview & Design Principles

**ReasonCheck** implements a corpus-bounded Retrieval-Augmented Generation (RAG) architecture for Indian bail jurisprudence. It separates a responsive **Next.js** research frontend (hosted on **Vercel**) from a lightweight **Python 3.11 + FastAPI** backend (deployed natively on **Render's 512 MB RAM free tier** with **zero Docker**, **zero PyTorch**, **zero `sentence-transformers`**, **zero paid APIs**, and **zero external web scraping**).

All judicial reasoning synthesis is strictly grounded in `Data/indian_bail_judgments.csv` (`1,200` curated Indian bail orders), chunked into **300–450 token** segments, embedded via **`fastembed` ONNX (`BAAI/bge-small-en-v1.5`, 384-dim)**, and indexed in **Supabase PostgreSQL** (`pgvector` HNSW + PostgreSQL Full-Text Search). At runtime, queries execute three-way hybrid search combined via **Reciprocal Rank Fusion (RRF)**, synthesise themes via **`google-genai` (Gemini Flash)**, and pass through deterministic Python guardrails enforcing corpus citations, `"Based on the cases retrieved..."` framing, judge-bias neutrality, non-statistical output, and **IPC/CrPC → BNS/BNSS (effective 1 July 2024)** transition disclosures.

### Design Principles

| Design Principle | Architectural Goal | Code-Level Enforcement |
|---|---|---|
| **Corpus-Bounded Grounding** | Eliminate fabricated citations and external legal hallucinations by anchoring every claim to retrieved dataset records. | `backend/app/retriever.py` fetches top 5–8 judgments strictly from Supabase via RRF; `backend/app/guardrails.py` strips or rejects any `case_title` not in the retrieved set. |
| **Zero-Docker Native Python Build** | Keep deployment simple and compatible with free-tier PaaS buildpacks without container overhead. | `backend/requirements.txt` pins Python `3.11` with `fastapi`, `uvicorn`, `fastembed`, `google-genai`, `supabase`; Render runs `uvicorn app.main:app` directly. |
| **512 MB RAM Discipline** | Prevent OOM crashes on Render's 512 MB free tier during runtime queries. | `fastembed` (`BAAI/bge-small-en-v1.5`, ONNX, `threads=1`, ~160 MB) with zero PyTorch/Sentence-Transformers; vector storage and FTS offloaded to Supabase; LLM inference offloaded to Gemini API. |
| **Deterministic Guardrails** | Guarantee domain lock, prompt-injection defense, judge/bias neutrality, and IPC/CrPC-to-BNS/BNSS notices. | Pre-query validator + strict Gemini prompt contract + deterministic `statutory_mapper.py` + post-generation Python validator. |

---

## 2. End-to-End Architecture Diagrams

### Diagram A: Offline Ingestion into Supabase `pgvector`

```mermaid
flowchart LR
    A["Data/indian_bail_judgments.csv (1,200 rows)"] --> B["Schema Validation & Unknown Imputation"]
    B --> C["IPC/CrPC to BNS/BNSS Statutory Tagging"]
    C --> D["300-450 Token Chunking (Judge Excluded)"]
    D --> E["FastEmbed ONNX (BAAI/bge-small-en-v1.5, 384-dim, threads=1)"]
    E --> F["Supabase PostgreSQL (pgvector HNSW + FTS tsvector + Metadata Indexes)"]
```

### Diagram B: Runtime Hybrid Retrieval + RRF + Gemini Flash + Guardrails

```mermaid
flowchart TD
    UI["Next.js Frontend (Vercel: TanStack Query + RHF + Zod)"] -->|REST POST /api/query| API["FastAPI Backend (Render 512 MB)"]
    API --> PG["Pre-Query Guardrails (Topic Lock / Injection / Judge-Bias / Stats Block)"]
    PG -->|Blocked| R1["400/200 Safe Refusal JSON"]
    PG -->|Allowed| QP["Query Intent Parser + FastEmbed ONNX Query Vector"]
    QP --> SUPA["Supabase Hybrid Search (pgvector HNSW + PostgreSQL FTS + SQL Metadata Filters)"]
    SUPA --> RRF["Reciprocal Rank Fusion (RRF) & case_id Deduplication (Top 5-8)"]
    RRF --> NM{"0 Matches?"}
    NM -->|Yes| R2["No-Match JSON + Active Filters & Relaxation Tips"]
    NM -->|No| GEM["Gemini Flash Synthesis (google-genai: gemini-3.5-flash-lite / 3.6-flash)"]
    GEM --> POST["Post-Generation Guardrails (Citation Check + 'Based on the cases retrieved...' + Non-Statistical + IPC/CrPC-to-BNS/BNSS)"]
    POST --> RESP["Structured JSON -> Next.js UI (Summary + Statutory Banner + Case Cards)"]
```

---

## 3. Monorepo Folder & Module Structure

```text
VerdictReason/
├── Data/
│   └── indian_bail_judgments.csv          # Sole curated corpus (1,200 judgments, 25 columns)
├── docs/
│   ├── ps.txt                             # Original problem statement notes
│   ├── problemStatement.md                # Full project context & data dictionary
│   ├── architecture.md                    # This system architecture specification
│   ├── implementation.md                  # Phased implementation roadmap
│   └── edgecases.md                       # Edge-case verification matrix
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                        # FastAPI entrypoint, CORS, /health, /api/query, /api/filters
│   │   ├── schemas.py                     # Pydantic v2 request/response models
│   │   ├── ingest.py                      # Offline CSV cleaning, 300-450 token chunking & Supabase upsert
│   │   ├── statutory_mapper.py            # Deterministic IPC/CrPC -> BNS/BNSS (1 July 2024) mapper
│   │   ├── retriever.py                   # Lazy FastEmbed singleton + Supabase RRF hybrid search RPC
│   │   ├── generator.py                   # google-genai Gemini Flash synthesis + retry/fallback
│   │   └── guardrails.py                  # Pre-query & post-generation deterministic validators
│   ├── tests/                             # Pytest unit, benchmark (20+), and adversarial suites
│   ├── requirements.txt                   # Lightweight Python 3.11 deps (no PyTorch/Docker)
│   └── .env.example                       # GEMINI_API_KEY, SUPABASE_URL, SUPABASE_KEY
├── frontend/
│   ├── src/
│   │   ├── app/                           # Next.js App Router pages & layout
│   │   ├── components/
│   │   │   ├── WelcomeHeader.tsx          # ReasonCheck branding & research disclaimer
│   │   │   ├── StarterPrompts.tsx         # 4 clickable example research prompts
│   │   │   ├── QueryFilterForm.tsx        # React Hook Form + Zod + shadcn/ui filter controls
│   │   │   ├── ThematicSummary.tsx        # 'Based on the cases retrieved...' + Statutory Banner
│   │   │   ├── CaseReferenceCard.tsx      # Expandable Framer Motion case cards + Lucide icons
│   │   │   └── CorpusBreakdownChart.tsx   # Recharts visual breakdown of retrieved case metadata
│   │   ├── lib/api.ts                     # TanStack Query hooks calling FastAPI /api/query
│   │   └── types/bail.ts                  # Shared TypeScript interfaces matching Pydantic schemas
│   ├── package.json                       # Next.js, Tailwind, shadcn/ui, Framer Motion, Recharts
│   └── .env.example                       # NEXT_PUBLIC_API_URL
└── .gitignore                             # Excludes .env, .venv/, node_modules/, __pycache__/
```

### Module Responsibility Table

| Component | Layer | Core Responsibilities | Constraints |
|---|---|---|---|
| `frontend/src/components/*` | Next.js (Vercel) | Welcome screen, 4 starter prompts, RHF+Zod validated query & filter form, TanStack Query state, Framer Motion expandable cards, Recharts metadata breakdown, footer. | Never stores API keys; communicates strictly with FastAPI REST API. |
| `backend/app/main.py` | FastAPI (Render) | Exposes `GET /health`, `GET /api/filters`, `POST /api/query`; manages lifespan lazy singletons and CORS for Vercel origin. | Stateless per request; no local model training or PyTorch. |
| `backend/app/ingest.py` | Offline / CLI | Validates `Data/indian_bail_judgments.csv`, imputes `"Unknown"`, chunks into **300–450 tokens**, embeds via `fastembed` (384-dim), upserts to Supabase. | Excludes `judge` and `bias_flag` from chunks and searchable metadata. |
| `backend/app/retriever.py` | FastAPI (Render) | Lazy-loads `fastembed` (`threads=1`), parses implicit query intent, calls Supabase `hybrid_search_rrf` RPC combining `pgvector` HNSW + FTS + SQL filters. | Deduplicates by `case_id`; returns 5–8 cases or structured `no_match`. |
| `backend/app/generator.py` | FastAPI (Render) | Calls `google-genai` (`gemini-3.5-flash-lite` / `gemini-3.6-flash`) with strict `"Based on the cases retrieved..."` prompt contract. | Retries once on `429`/`503`; falls back to raw Case Reference Cards. |
| `backend/app/guardrails.py` & `statutory_mapper.py` | FastAPI (Render) | Pre-query topic/injection/bias/stats lock; post-generation citation check, non-statistical filter, judge suppression, and 1 July 2024 BNS/BNSS banner. | 100% deterministic Python (`re` + dict lookup); zero extra ML models. |

---

## 4. Data, Chunking & Supabase Schema

Each record in `Data/indian_bail_judgments.csv` (`1,200` judgments, `25` columns) is cleaned (`Unknown` imputation for empty/`[]`/`Not Present` fields) and split into **300–450 token** chunks at sentence/clause boundaries with a shared case header so every chunk remains self-contained.

### Chunk & Metadata Structure Tree

```text
Judgment Record (1 row in Data/indian_bail_judgments.csv)
├── 1. Searchable Chunk Text (300-450 tokens, 384-dim FastEmbed BAAI/bge-small-en-v1.5)
│   ├── Context Header: case_title | court | date | crime_type | bail_type | bail_outcome | ipc | bns
│   └── Body Segments:  facts, legal_issues, judgment_reason, summary, legal_principles_discussed
│
├── 2. Supabase PostgreSQL Columns (Table: bail_judgment_chunks)
│   ├── chunk_id (TEXT PK)         # "{case_id}__chunk_{idx}"
│   ├── case_id (TEXT, indexed)    # "0001".."1200"
│   ├── case_title (TEXT)          # Mandatory citation anchor
│   ├── court (TEXT, indexed)      # 78 unique courts
│   ├── region (TEXT, indexed)     # 28 States/UTs
│   ├── date (TEXT)                # YYYY-MM-DD (1975-08-18 to 2025-06-02)
│   ├── crime_type (TEXT, indexed) # 12 normalized offence categories
│   ├── bail_type (TEXT, indexed)  # Regular | Anticipatory | Interim | Unknown
│   ├── bail_outcome (TEXT, idx)   # Granted | Rejected
│   ├── bail_cancellation_case (BOOL)
│   ├── ipc_sections (TEXT)        # Normalized IPC sections or "Unknown"
│   ├── bns_mapped_sections (TEXT) # Deterministic BNS equivalents or "Unknown"
│   ├── special_laws (TEXT)        # Special Acts or "Unknown"
│   ├── prior_cases (TEXT)         # Yes | No | Unknown
│   ├── content (TEXT)             # 300-450 token chunk text
│   ├── fts (TSVECTOR, GIN idx)    # Generated PostgreSQL Full-Text Search vector
│   └── embedding (VECTOR(384))    # pgvector HNSW cosine similarity index
│
└── 3. Excluded Field Rule
    └── judge & bias_flag          # Retained in CSV for record completeness ONLY.
                                   # EXCLUDED from chunks, embeddings, metadata, and prompts.
```

---

## 5. Tech Stack & Render 512 MB RAM Budget

### Tech Stack Table

| Layer | Technology / Model | Free-Tier & No-Docker Rationale |
|---|---|---|
| **Frontend** | Next.js, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Framer Motion, TanStack Query, React Hook Form, Zod, Recharts | Hosted on **Vercel** free tier; rich interactive UI, validated forms, and metadata charts with zero backend RAM impact. |
| **Backend API** | Python 3.11, FastAPI, Uvicorn, Pydantic | Native Python build on **Render Free Web Service** (zero Docker); fast async JSON API. |
| **Embeddings** | `fastembed` (`BAAI/bge-small-en-v1.5`, 384-dim, ONNX, `threads=1`) | Lightweight CPU ONNX Runtime; explicitly avoids PyTorch (~1.5 GB+) and `sentence-transformers`. |
| **Vector & FTS DB** | Supabase PostgreSQL + `pgvector` (HNSW) + PostgreSQL FTS + RRF | Offloads vector/FTS storage and RRF ranking to managed cloud PostgreSQL free tier (0 MB local index RAM). |
| **LLM Synthesis** | `google-genai` (`gemini-3.5-flash-lite` or `gemini-3.6-flash`) | Cloud inference via Gemini API free tier; 0 MB local LLM RAM footprint. |

### Render 512 MB RAM Budget Table

| Component | Load Strategy | Estimated Peak RAM | Notes |
|---|---|---|---|
| **Python 3.11 + FastAPI + Uvicorn** | Process startup | ~75 MB | Minimal runtime dependencies (`fastapi`, `pydantic`, `supabase`, `google-genai`). |
| **FastEmbed (`BAAI/bge-small-en-v1.5`, ONNX)** | Lazy singleton, `threads=1` | ~160 MB | Quantized 384-dim ONNX model; `threads=1` prevents ONNX arena thread-buffer spikes. |
| **Supabase + Gemini HTTP Clients + Guardrails** | Stateless per-request | ~25 MB | Holds only 5–8 retrieved text snippets and JSON payloads. |
| **OS & Concurrency Headroom** | Safety buffer | ~252 MB | Peak RSS (~260 MB) stays safely below Render's **512 MB** hard limit. |

---

## 6. Deterministic Guardrails & Statutory Transition Architecture

### Guardrail Execution Flow

```text
[1. Pre-Query Gate] (backend/app/guardrails.py)
   ├── Empty / Whitespace Check  ──(yes)──> Return validation prompt
   ├── Prompt Injection Check    ──(yes)──> Safe refusal (no DB/LLM call)
   ├── Judge / Bias Query Check  ──(yes)──> Neutral refusal ("No judge profiling or bias")
   ├── Stats / Prediction Check  ──(yes)──> Refusal ("No win-rates or outcome predictions")
   └── Domain Lock (Bail Law?)   ──(no)───> Polite redirect to Indian bail jurisprudence
          │ (pass)
          ▼
[2. Prompt Contract] (backend/app/generator.py)
   ├── Inject ONLY 5-8 RRF-retrieved Supabase records (judge field stripped)
   ├── Mandate prefix: "Based on the cases retrieved..."
   └── Prohibit percentages, win-rates, or predictive legal advice
          │
          ▼
[3. Post-Generation Validator] (backend/app/guardrails.py + statutory_mapper.py)
   ├── Corpus Citation Check: every cited case_title ∈ retrieved_case_titles
   ├── Non-Statistical Check: strip "%" / win-rate / guarantee claims
   ├── Judge Suppression: strip any evaluative judge/bench commentary
   └── Statutory Transition Banner: attach IPC/CrPC -> BNS/BNSS (1 July 2024) notice
```

---

## 7. Failure Modes & Recovery Matrix

### Diagram C: Runtime & Failure Handling Flow

```mermaid
flowchart TD
    BOOT["Render Free Web Service (Python 3.11, 512 MB RAM, Zero Docker)"] --> CS{"Cold Start?"}
    CS -->|Yes| WARM["FastAPI Boot + Lazy-Load FastEmbed (threads=1)"]
    CS -->|No| REQ["Handle POST /api/query"]
    WARM --> REQ
    REQ --> SUPA["Query Supabase RRF (pgvector + FTS + Filters)"]
    SUPA --> PAUSE{"Supabase Paused / 5xx?"}
    PAUSE -->|Yes| PAUSE_FB["Retry Once -> Return 503 Service Waking Notice"]
    PAUSE -->|No| ZM{"0 Matching Judgments?"}
    ZM -->|Yes| ZMF["Return No-Match JSON: Active Filters + Relaxation Tips"]
    ZM -->|No| GEM["Call Gemini Flash (google-genai)"]
    GEM --> RL{"Rate Limit / Timeout?"}
    RL -->|Yes| RLF["Retry Once (1.5s Backoff) -> Fallback to Raw Case Reference Cards"]
    RL -->|No| OK["Return Guardrail-Verified Summary + Statutory Banner + Case Cards"]
```

### Failure Matrix Table

| Scenario | Detection | Graceful Fallback Response |
|---|---|---|
| **Supabase 7-Day Inactivity Pause** | Supabase free-tier project pauses after 7 days of inactivity; REST/RPC call raises connection error or `503`/`540`. | Return a clear `503` JSON status to Next.js (*"Database is waking up or paused on free tier; please retry in a few seconds"*), plus optional lightweight `/health` cron ping to keep active. |
| **Render Free-Tier Cold Start** | Render spins down after 15 min idle; first request triggers Uvicorn boot + lazy FastEmbed load (~10–15s). | Next.js TanStack Query displays a non-blocking *"Warming up legal reasoning engine..."* state with extended timeout (`30s`); subsequent warm queries complete in `< 5s`. |
| **Zero-Match Filter Combination** | Supabase RRF RPC returns `0` rows for the active metadata filters (`crime_type`, `bail_outcome`, `bail_type`, `court`). | Skip Gemini Flash call. Return `status: "no_match"` listing the active filters that narrowed results to zero and suggesting specific filter relaxations. |
| **Gemini API Rate Limits / Timeouts** | `google-genai` raises `429 RESOURCE_EXHAUSTED`, `503`, or request timeout (`>10s`). | Retry once (`1.5s` backoff); if still unavailable, return `status: "fallback"` with the retrieved Case Reference Cards intact and a temporary synthesis-unavailable notice. |
