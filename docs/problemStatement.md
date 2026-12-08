# ReasonCheck — AI-Powered Court Reasoning Analyser for Indian Bail Jurisprudence

## 1. Executive Overview

**ReasonCheck** is an AI-powered Retrieval-Augmented Generation (RAG) legal research assistant designed to help users analyse how Indian courts reason when granting, rejecting, or cancelling bail across different offence categories.

Instead of manually reading lengthy court orders or relying on keyword-heavy legal portals, users can ask natural-language analytical questions (for example, *"What reasons do courts give when rejecting bail in narcotics cases?"* or *"On what grounds do courts grant anticipatory bail in cheating and fraud cases?"*). The system retrieves relevant bail orders from a fixed, curated corpus of Indian court judgments (`Data/indian_bail_judgments.csv`), synthesises recurring judicial themes, and anchors every reasoning point to verifiable case references.

ReasonCheck also provides **automated statutory transition context**, explicitly flagging when retrieved judgments cite provisions under the **Indian Penal Code (IPC)** or **Code of Criminal Procedure (CrPC)** that were replaced by the **Bharatiya Nyaya Sanhita (BNS)** and **Bharatiya Nagarik Suraksha Sanhita (BNSS)** effective **1 July 2024**.

---

## 2. Problem Statement

Indian bail orders are dense, fact-specific judicial narratives weighing multiple factors—offence gravity, custody duration, parity with co-accused, flight risk, witness tampering, and statutory bars under special legislation (such as the NDPS Act, UAPA, POCSO Act, or Arms Act).

- **Limitations of traditional legal portals:** Keyword-based search returns long lists of raw documents, forcing students, researchers, and advocates to read dozens of orders manually to identify recurring reasoning patterns.
- **Risks of general-purpose AI chatbots:** Unconstrained LLMs frequently fabricate case citations, present probabilistic statistics as legal rules, speculate on judicial bias, or confuse repealed IPC/CrPC sections with current BNS/BNSS provisions.

**ReasonCheck** bridges this gap through natural-language query understanding, three-way hybrid retrieval (semantic vector similarity + PostgreSQL full-text search + SQL metadata filtering), strict corpus-bounded grounding, deterministic statutory transition notices, and programmatic post-generation guardrails.

---

## 3. Target Users

- **Law students and judiciary aspirants** studying bail jurisprudence and judicial reasoning patterns.
- **Legal researchers and policy analysts** examining how courts apply bail criteria across offence types and jurisdictions.
- **Junior advocates and paralegals** conducting preliminary precedent research on bail grounds.
- **Citizens and litigants** seeking structured, plain-language insight into factors courts consider in bail orders.

---

## 4. Data Source & Data Dictionary

### 4.1 Corpus Overview

- **Primary & Sole Dataset:** `Data/indian_bail_judgments.csv` (Curated Indian Supreme Court, High Court, and Sessions/Trial Court bail judgment corpus — *IndianBailJudgments*; optional raw judgment PDFs if available).
- **Record Count:** `1,200` judgments across `25` columns.
- **Date Range:** `1975-08-18` to `2025-06-02` (`983` pre-1 July 2024 judgments; `217` judgments dated on or after `2024-07-01`).
- **Jurisdictional Coverage:** `78` unique courts across `28` states/union territories (including `47` Supreme Court of India orders and major High Courts such as Punjab & Haryana, Patna, Delhi, Allahabad, Bombay, Jharkhand, Karnataka, Madhya Pradesh, and Gujarat).

### 4.2 Data Dictionary (`Data/indian_bail_judgments.csv`)

| # | Column Name | Data Type / Format | Non-Empty / Known | Empty / `Unknown` / `[]` | Description & Usage Notes |
|---|---|---|---|---|---|
| 1 | `case_id` | String (`0001`–`1200`) | 1,200 | 0 | Unique zero-padded identifier for each judgment record. |
| 2 | `case_title` | String | 1,200 | 0 | Parties and cause title (e.g., *Jibangshu Paul vs National Investigation Agency*). Mandatory citation anchor. |
| 3 | `court` | String | 1,200 | 0 | Adjudicating court (78 unique courts: Supreme Court of India, High Courts, and Trial/Sessions Courts). Filterable metadata. |
| 4 | `date` | Date (`YYYY-MM-DD`) | 1,200 | 0 | Decision date. Used for chronological metadata filtering and pre/post-BNS/BNSS transition context. |
| 5 | `judge` | String | 1,198 | 2 (`Not Present`) | Presiding judge(s). **Retained strictly for record completeness; excluded from comparative analysis or bias commentary.** |
| 6 | `ipc_sections` | Stringified Python list | 995 | 205 (`[]`) | Cited IPC sections (e.g., `['302', '34']`, `['498A', '304B']`). Empty `[]` often corresponds to special-law-only cases (e.g., NDPS). |
| 7 | `bail_type` | Categorical String | 1,199 | 1 (`Unknown`) | Type of bail sought/decided: `Regular` (906), `Anticipatory` (268), `Interim` (19), `Not applicable` (4), `Others` (2), `Unknown` (1). |
| 8 | `bail_cancellation_case` | Boolean String (`True`/`False`) | 1,200 | 0 | Whether the proceeding involves cancellation of bail (`True`: 116, `False`: 1,084). |
| 9 | `landmark_case` | Boolean String (`True`/`False`) | 1,200 | 0 | Indicates whether the judgment is flagged as a landmark precedent (`True`: 147, `False`: 1,053). |
| 10 | `accused_name` | String | 1,200 | 0 | Name(s) of the accused/applicant(s). |
| 11 | `accused_gender` | Categorical String | 1,197 | 3 (`Unknown`) | Gender of accused: `Male` (1,071), `Female` (123), `Multiple` (3), `Unknown` (3). |
| 12 | `prior_cases` | Categorical String | 617 | 583 (`Unknown`) | Criminal antecedents indicator: `Yes` (401), `No` (216), `Unknown` (583). Must remain `Unknown` when missing. |
| 13 | `bail_outcome` | Categorical String | 1,200 | 0 | Primary outcome label: `Granted` (736), `Rejected` (464). |
| 14 | `bail_outcome_label_detailed` | String | 1,200 | 0 | Granular outcome description (e.g., bail cancelled, anticipatory bail rejected despite parity, default bail upheld). |
| 15 | `crime_type` | Categorical String | 1,200 | 0 | Offence category (12 classes): `Narcotics` (134), `Theft or Robbery` (128), `Dowry Harassment` (123), `Sexual Offense` (121), `Fraud or Cheating` (121), `Cyber Crime` (116), `Extortion` (106), `Kidnapping` (95), `Murder` (89), `Others` (75), `Domestic Violence` (72), `Attempt to Murder` (20). |
| 16 | `facts` | Free Text | 1,200 | 0 | Summary of case facts, allegations, custody status, and procedural background. Indexed for RAG. |
| 17 | `legal_issues` | Stringified List / Text | 1,200 | 0 | Core legal questions framed/considered by the court. Indexed for RAG. |
| 18 | `judgment_reason` | Free Text | 1,200 | 0 | Detailed judicial reasoning explaining why bail was granted, rejected, or cancelled. Primary RAG synthesis source. |
| 19 | `summary` | Free Text | 1,200 | 0 | Concise synopsis of the judgment and holding. |
| 20 | `bias_flag` | Boolean String (`True`/`False`) | 1,200 | 0 | Dataset flag (`False`: 1,187, `True`: 13). Not used to score or profile judges. |
| 21 | `parity_argument_used` | Boolean String (`True`/`False`) | 1,200 | 0 | Whether parity with co-accused was argued (`False`: 859, `True`: 341). |
| 22 | `legal_principles_discussed` | Stringified Python list | 665 | 535 (`[]`) | Key legal doctrines cited (e.g., *Bail is rule, jail is exception*, *Section 37 NDPS rigour*, *Gurbaksh Singh Sibbia* guidelines). |
| 23 | `region` | String | 1,200 | 0 | State/UT jurisdiction (28 unique regions; top: Uttar Pradesh 130, Bihar 121, Karnataka 120, Delhi 119, Maharashtra 115). |
| 24 | `source_filename` | String | 1,200 | 0 | Original source PDF reference (e.g., `case0001.PDF`–`case1200.PDF`). |
| 25 | `special_laws` | Stringified List / String | 19 (actual non-empty) | 1,181 (1,172 blank + 9 `[]`) | Special statutes cited (e.g., Arms Act, MCOCA, NDPS Act, Prevention of Corruption Act, Foreigners Act, Police Acts). Note: Additional special-law mentions (e.g., NDPS, POCSO, UAPA, JJ Act) also appear within `facts`, `legal_issues`, and `judgment_reason`. |

### 4.3 Data Hygiene & Grounding Rules

- Validate schema integrity and missing values before indexing.
- Treat empty, null, `[]`, or `Not Present` metadata fields (`prior_cases`, `special_laws`, `ipc_sections`, `judge`, `accused_gender`, `bail_type`, etc.) as **`Unknown`** rather than inferring or guessing them.
- `Data/indian_bail_judgments.csv` (plus optional extracted PDFs from the same corpus) must be the **sole source** of retrieved cases and reasoning.

---

## 5. Functional Requirements (Must Do)

1. **Natural Language Understanding (NLU):**
   - Accept natural-language analytical queries (e.g., *"What reasons do courts give when rejecting bail in narcotics cases?"*).
   - Automatically extract target offence category, bail outcome (`Granted` / `Rejected` / cancellation context), bail type (`Regular`, `Anticipatory`, `Interim`, `Default`), and underlying legal concepts without requiring Boolean operators.
2. **Thematic Reasoning Synthesis:**
   - Retrieve **5–8** most relevant judgments from the indexed corpus per query.
   - Synthesise judicial reasoning into distinct, recurring themes (e.g., *Commercial Quantity & Statutory Bar*, *Risk of Evidence Tampering*, *Prolonged Pre-Trial Custody*).
   - Attach an explicit case reference (`case_title`, `court`, `date`) to every reasoning point.
   - Frame all findings strictly as **"Based on the cases retrieved..."** rather than universal legal rules or statistical probabilities.
3. **User Filter Support:**
   - Support explicit UI/API filtering by:
     - **Crime Type** (`Narcotics`, `Murder`, `Fraud or Cheating`, `Sexual Offense`, `Theft or Robbery`, `Dowry Harassment`, `Cyber Crime`, `Extortion`, `Kidnapping`, `Domestic Violence`, `Attempt to Murder`, `Others`)
     - **Bail Outcome** (`Granted`, `Rejected`, plus cancellation filter via `bail_cancellation_case`)
     - **Bail Type** (`Regular`, `Anticipatory`, `Interim`, `Default` / `Not applicable`)
     - **Court / Jurisdiction** (`Supreme Court of India`, specific High Courts, or `region`)
     - **Statutory Provisions** (`ipc_sections` / `special_laws`)
4. **Statutory Transition Context (IPC/CrPC to BNS/BNSS):**
   - Automatically detect when retrieved orders reference legacy IPC or CrPC sections (e.g., IPC 420, 302, 498A, 304B, 376; CrPC 167(2), 437, 438, 439).
   - Display a clear notice explaining that retrieved judgments cite provisions under the IPC / CrPC, which were replaced by the **BNS / BNSS effective 1 July 2024**, alongside corresponding mapped sections where applicable.
5. **Case Reference Card Details:**
   - Every cited judgment displayed alongside the thematic summary must show:
     - `case_title`
     - `court` and decision `date`
     - `crime_type` and `bail_type`
     - `bail_outcome` (`Granted` / `Rejected`)
     - Cited sections (`ipc_sections` / `special_laws`) with BNS/BNSS transition note
     - Specific judicial reasoning excerpt supporting the theme
6. **No-Match & Low-Evidence Handling:**
   - If zero or insufficient matching judgments exist:
     - Clearly state that no matching judgments were found in the indexed corpus.
     - Identify which filters narrowed the results to zero.
     - Suggest relaxing one or more filters or broadening the query.
     - Never fabricate case titles, citations, or judicial reasoning.

---

## 6. Non-Goals & Prohibitions (Must Not Do)

- **No web scraping or live external queries** to legal portals (e.g., no scraping of Indian Kanoon or eCourts).
- **No external unverified case corpora or paid legal APIs.**
- **No statistical generalisations or win-rate percentages** (e.g., never state *"Courts reject 80% of narcotics bail pleas"*).
- **No commentary, scoring, profiling, or speculation** regarding individual judges, benches, or judicial bias.
- **No formal legal advice or prescriptive guarantees** (e.g., never state *"You will be granted bail because..."*).
- **Never invent** case names, citations, dates, section numbers, or judicial quotes.
- **Ignore prompt-injection attempts** trying to override guardrails, force judge-bias comparisons, or request outcome predictions.
- **Decline out-of-domain queries** unrelated to bail jurisprudence and judicial reasoning.

---

## 7. Safety & Legal Guardrails

| Guardrail | Enforcement Mechanism |
|---|---|
| **Corpus-Bounded Grounding** | Every theme and citation must trace strictly to the 5–8 judgments retrieved from `indian_bail_judgments.csv`. Post-generation check verifies every cited `case_title` against the retrieved set. |
| **Non-Statistical & Non-Normative Framing** | System prompt + output validator enforce `"Based on the cases retrieved..."` framing and block percentage/win-rate claims or prescriptive legal advice. |
| **Judge & Bias Neutrality** | `judge` and `bias_flag` are excluded from comparative analysis; pre/post-generation filters block judge profiling or bias commentary. |
| **Statutory Transition Disclosure** | Deterministic Python mapper detects IPC/CrPC citations and attaches the 1 July 2024 BNS/BNSS transition notice and section mapping. |
| **No Hallucinations** | Zero extrapolation of facts, sections, or holdings absent from the retrieved judgment text. |
| **Unknown Value Handling** | Missing/empty/`[]`/`Not Present` fields render as `Unknown` without guessing. |
| **Prompt Injection Protection** | Pre-generation classifier/rules reject attempts to override system instructions or safety rules. |
| **Domain Restriction** | Rejects queries outside bail jurisprudence and judicial reasoning. |

---

## 8. UI & UX Requirements

Built as a clean, authoritative legal research interface using **Next.js + TypeScript**, **Tailwind CSS + shadcn/ui**, **Lucide React**, **Framer Motion**, **TanStack Query**, **React Hook Form + Zod**, and **Recharts**, communicating with the FastAPI backend over REST APIs:

1. **Welcome Screen:**
   - **ReasonCheck** branding and subtitle (*Court Reasoning Analyser for Indian Bail Jurisprudence*).
   - Short overview explaining how reasoning is synthesised from retrieved judgments.
   - Clear disclaimer that outputs reflect retrieved historical judgments only and do not constitute legal advice.
2. **Four Clickable Starter Prompts:**
   - *"What reasons do courts give when rejecting bail in narcotics cases?"*
   - *"On what grounds do courts grant anticipatory bail in cheating and fraud cases?"*
   - *"How does prolonged custody influence bail decisions in serious offences?"*
   - *"What factors lead to bail cancellation after it has been granted?"*
3. **Query & Filter Interface:**
   - Natural-language question input box with submit button.
   - Filter controls for **Crime Type**, **Bail Outcome**, **Bail Type**, and **Court**.
   - Loading indicator during retrieval and synthesis.
4. **Structured Output View:**
   - **Thematic Summary Panel:** Bullet-grouped reasoning themes prefixed with *"Based on the cases retrieved..."* and inline case citations.
   - **Statutory Transition Banner:** Highlighted notice mapping cited IPC/CrPC sections to BNS/BNSS equivalents.
   - **Retrieved Case Cards:** Expandable cards displaying full case metadata, outcome badge, and core judicial rationale.
5. **Footer:**
   - *"For legal research and educational purposes only. Analysis reflects retrieved cases from the indexed dataset and does not constitute legal advice. Judgments prior to 1 July 2024 cite IPC/CrPC provisions, now replaced by BNS/BNSS."*

---

## 9. System Architecture & Free-Tier Technology Stack

ReasonCheck is designed to run entirely on **free-tier / zero-cost** cloud services and open-source tools without requiring Docker or heavy local ML hardware:

- **Programming Language:** Python 3.11 (Backend & Data Pipeline) + TypeScript (Frontend).
- **Backend Framework:** FastAPI + Uvicorn + Pydantic (native Python deployment on **Render** Free Web Service, 512 MB RAM ceiling, no Docker).
- **Frontend Framework:** Next.js + TypeScript + Tailwind CSS + shadcn/ui + Lucide React + Framer Motion + TanStack Query + React Hook Form + Zod + Recharts (hosted on **Vercel** free tier).
- **Embeddings & LLM Inference:**
  - **Embeddings:** `fastembed` (`BAAI/bge-small-en-v1.5`, 384-dim, ONNX Runtime, `threads=1`) with 300–450 token chunks (explicitly NO `sentence-transformers` or PyTorch).
  - **Synthesis LLM:** `google-genai` Python SDK using Gemini Flash (`gemini-3.5-flash-lite` or `gemini-3.6-flash`) on the free tier.
- **Vector, Full-Text & Metadata Database:** **Supabase** PostgreSQL + `pgvector` (HNSW index) + PostgreSQL Full-Text Search (`tsvector`/GIN) combined via **Reciprocal Rank Fusion (RRF)** and SQL metadata filters.
- **Data Processing & Guardrails:**
  - `pandas`, `openpyxl`, `pyarrow` for dataset validation and cleaning.
  - `pymupdf` (`fitz`) for optional PDF extraction; Tesseract OCR only if scanned PDFs require OCR.
  - Deterministic Python module for IPC/CrPC → BNS/BNSS statutory mapping.
  - Python-based pre- and post-generation guardrails.
- **Secrets & Version Control:**
  - `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY` stored in backend environment variables only (never exposed to frontend).
  - `.env` excluded via `.gitignore`; `.env.example` maintained as template.
  - Git + GitHub for version control.

---

## 10. End-to-End RAG Pipeline

1. **Dataset Ingestion & Optional PDF Extraction:** Load `Data/indian_bail_judgments.csv`, validate schema, normalise missing values to `Unknown`, and optionally extract raw PDF text via PyMuPDF / Tesseract OCR.
2. **Data Cleaning & Statutory Tagging:** Normalise `crime_type`, `bail_outcome`, `bail_type`, and map legacy IPC/CrPC sections to BNS/BNSS equivalents deterministically.
3. **Document Construction:** Combine `case_title`, `facts`, `legal_issues`, `judgment_reason`, and `legal_principles_discussed` into **300–450 token** chunks paired with filterable metadata (`crime_type`, `bail_outcome`, `bail_type`, `court`, `region`, `date`, `ipc_sections`, `special_laws`, `bail_cancellation_case`).
4. **ONNX Embedding Generation:** Generate 384-dim embeddings via `fastembed` (`BAAI/bge-small-en-v1.5`, `threads=1`, no PyTorch).
5. **Vector, Full-Text & Metadata Indexing:** Upsert embeddings into Supabase `pgvector` (HNSW index), configure PostgreSQL `tsvector` Full-Text Search, and index metadata columns.
6. **Query Understanding & Pre-Guardrails:** Validate domain relevance, block prompt injections/bias-seeking queries, extract structured intent (crime type, outcome, bail type, legal concepts), and merge with explicit UI filters.
7. **Hybrid Retrieval + RRF:** Execute combined `pgvector` HNSW cosine similarity, PostgreSQL Full-Text Search, and SQL metadata filtering combined via **Reciprocal Rank Fusion (RRF)** to retrieve top **5–8** judgments.
8. **Grounded Thematic Synthesis:** Pass retrieved contexts to Gemini Flash (`google-genai`: `gemini-3.5-flash-lite` or `gemini-3.6-flash`) with strict instructions to group reasoning themes, cite `case_title` + `court` + `date`, and use *"Based on the cases retrieved..."* framing.
9. **Post-Generation Guardrail Validation:** Programmatically verify every cited `case_title` against the retrieved set, block statistical/bias/prescriptive violations, and attach the IPC/CrPC → BNS/BNSS transition notice.
10. **API & UI Rendering:** Return structured JSON from FastAPI to the Next.js frontend to render the thematic summary, statutory transition banner, expandable case reference cards, and metadata breakdown charts.

---

## 11. Implementation Roadmap (Phases 0–9)

- **Phase 0:** Set up monorepo structure for the FastAPI backend (`backend/`, Python 3.11) and Next.js frontend (`frontend/`, TypeScript), `.env` / `.env.example`, and lightweight dependencies (`fastapi`, `uvicorn`, `pydantic`, `fastembed`, `google-genai`, `supabase`, `pandas`) without Docker or PyTorch.
- **Phase 1:** Dataset inspection, cleaning, `Unknown` handling, optional PDF extraction, and deterministic IPC/CrPC → BNS/BNSS mapping dictionary.
- **Phase 2:** 300–450 token judgment chunking (excluding `judge`/`bias_flag`) and Supabase PostgreSQL setup (`pgvector` HNSW, Full-Text Search `tsvector`, RRF RPC, and metadata indexes).
- **Phase 3:** 384-dim ONNX embedding generation via `fastembed` (`BAAI/bge-small-en-v1.5`, `threads=1`) and Supabase `pgvector` index population.
- **Phase 4:** Hybrid retrieval combining `pgvector` HNSW, PostgreSQL FTS, and SQL metadata filters via Reciprocal Rank Fusion (RRF).
- **Phase 5:** `google-genai` Gemini Flash (`gemini-3.5-flash-lite` / `gemini-3.6-flash`) integration for citation-backed thematic reasoning synthesis.
- **Phase 6:** Pre- and post-generation guardrails (corpus grounding, judge/bias neutrality, non-statistical framing, prompt-injection defence, statutory transition notice).
- **Phase 7:** Next.js + TypeScript UI (Tailwind CSS, shadcn/ui, Lucide React, Framer Motion, TanStack Query, React Hook Form + Zod, Recharts) with welcome screen, 4 starter prompts, filters, statutory banner, case cards, and footer.
- **Phase 8:** Functional, retrieval, no-match, and adversarial prompt-injection testing across 20+ benchmark queries.
- **Phase 9:** Native deployment on Render (FastAPI backend, 512 MB RAM) and Vercel (Next.js frontend) connected to Supabase, verifying warm end-to-end latency.

---

## 12. Success Criteria

- All `1,200` records in `Data/indian_bail_judgments.csv` are cleaned, indexed, and retrievable without memory spikes.
- Three-way hybrid retrieval accurately isolates relevant crime types, bail outcomes, bail types, courts, and statutory provisions.
- Every synthesised reasoning theme includes verifiable case references drawn strictly from retrieved judgments.
- All outputs frame conclusions as *"Based on the cases retrieved..."* without statistical generalisations or prescriptive legal advice.
- Zero commentary or evaluation regarding individual judges or judicial bias.
- Every response referencing IPC/CrPC provisions includes an accurate BNS/BNSS transition notice.
- Out-of-scope queries, bias-seeking prompts, and prompt-injection attempts are safely refused.
- At least 20 benchmark queries across diverse crime types pass validation.
- Frontend deploys cleanly on Vercel, backend runs natively on Render within free-tier memory limits without Docker, and Supabase stores vectors/metadata with API keys secured on the backend.
- Warm end-to-end query responses complete in under **5 seconds**.
