# ReasonCheck — Zero-Docker Production Deployment Guide

**Architecture:** Supabase (PostgreSQL + `pgvector`) · Render Free Web Service (FastAPI, Python 3.11, 512 MB RAM) · Vercel (Next.js)

---

## 1. Supabase Database Setup (Free Tier)

1. Create a Supabase project (free tier: 500 MB storage).
2. Open the **SQL Editor** and execute [backend/sql/schema.sql](../backend/sql/schema.sql) to enable `vector`, create `bail_judgment_chunks`, build the **HNSW** and **GIN** indexes, and register `hybrid_search_rrf`.
3. From local `backend/`, configure `backend/.env` (from `backend/.env.example`) and run:
   ```bash
   python ingest.py
   ```
4. **7-Day Inactivity Pause Note:** Supabase pauses free-tier projects after 7 days of inactivity. Optionally schedule a lightweight weekly `GET /health` or Supabase ping to keep the database active.

---

## 2. Render Backend Deployment (No Docker, 512 MB RAM)

1. Push the repository to GitHub and create a new **Web Service** on Render (or import [render.yaml](../render.yaml)):
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3` (pinned to `3.11.9` via [backend/runtime.txt](../backend/runtime.txt))
   - **Docker:** None (native Python build)
   - **Build Command:** `pip install -r requirements.txt && python -c "from fastembed import TextEmbedding; TextEmbedding(model_name='BAAI/bge-small-en-v1.5', cache_dir='./fastembed_cache', threads=1)"`
   - **Start Command:** `uvicorn app:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health`
2. Configure **Render Environment Variables** (never commit to Git):

| Variable | Value / Description |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio Gemini API key |
| `GEMINI_MODEL_ID` | `gemini-3.5-flash-lite` (or `gemini-3.6-flash`) |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (backend only) |
| `ALLOWED_ORIGINS` | Exact Vercel origin, e.g. `https://reasoncheck.vercel.app` |

---

## 3. Vercel Frontend Deployment

1. Import the GitHub repository in **Vercel**:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Next.js` ([frontend/vercel.json](../frontend/vercel.json))
2. Set **Vercel Environment Variables**:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | Live Render backend URL, e.g. `https://reasoncheck-backend.onrender.com` |

> **Security Check:** Never add `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` to Vercel or any `NEXT_PUBLIC_*` variable.

---

## 4. Post-Deploy Smoke Test

Run [backend/scripts/smoke_test_deploy.py](../backend/scripts/smoke_test_deploy.py) after both services are live:

```bash
python backend/scripts/smoke_test_deploy.py \
  --backend-url https://reasoncheck-backend.onrender.com \
  --frontend-url https://reasoncheck.vercel.app \
  --check-live-rag
```

This verifies:
- `GET /health` returns `200 {"status": "ok"}`.
- `OPTIONS /api/analyze` returns `Access-Control-Allow-Origin` matching your Vercel origin.
- Adversarial guardrails block judge-bias queries in `< 5s`.
- Warm `POST /api/analyze` completes in `< 5s`.
- Next.js frontend returns `200` and renders the ReasonCheck UI (with cold-start loading feedback).
