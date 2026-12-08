"""ReasonCheck FastAPI backend entrypoint."""

from __future__ import annotations

import sys
import traceback
from contextlib import asynccontextmanager
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from postgrest.exceptions import APIError as PostgrestAPIError

from src.generator import synthesize_reasoning
from src.guardrails import RESEARCH_DISCLAIMER, validate_query, validate_response
from src.retriever import get_cached_embedder, retrieve_judgments
from src.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    RetrieveRequest,
    RetrieveResponse,
)

load_dotenv(BACKEND_DIR / ".env")
load_dotenv(REPO_ROOT / ".env")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize the FastEmbed singleton once at startup."""
    try:
        get_cached_embedder(threads=1)
    except Exception:
        traceback.print_exc()
    yield


app = FastAPI(
    title="ReasonCheck API",
    description="AI-Powered Court Reasoning Analyser for Indian Bail Jurisprudence",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Return structured JSON on unexpected errors so CORSMiddleware headers stay intact."""
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "detail": f"{type(exc).__name__}: {exc}",
        },
    )


@app.get("/health")
def health() -> dict[str, str]:
    """Health-check endpoint for local and Render monitoring."""
    return {"status": "ok", "service": "ReasonCheck API"}


@app.post("/api/retrieve", response_model=RetrieveResponse)
def retrieve_endpoint(payload: RetrieveRequest) -> RetrieveResponse | JSONResponse:
    """Hybrid semantic + FTS + metadata retrieval via Supabase RRF."""
    filters = payload.filters.model_dump(exclude_none=True) if payload.filters else None
    try:
        result = retrieve_judgments(query=payload.query, filters=filters, k=payload.k)
        return RetrieveResponse(**result)
    except (ValueError, PostgrestAPIError, Exception) as exc:
        traceback.print_exc()
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "query": payload.query,
                "active_filters": filters or {},
                "count": 0,
                "results": [],
                "no_match_message": f"Retrieval error ({type(exc).__name__}): {exc}",
                "suggested_relaxations": [
                    "Check Render logs for traceback and verify SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY."
                ],
            },
        )


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_endpoint(payload: AnalyzeRequest) -> AnalyzeResponse | JSONResponse:
    """Pre-guardrails -> hybrid retrieval -> Gemini synthesis -> post-guardrails."""
    pre = validate_query(payload.query)
    if not pre["allowed"]:
        return AnalyzeResponse(
            status="blocked",
            query=payload.query,
            block_reason=pre["reason"],
            no_match_message=pre["message"],
            disclaimer=RESEARCH_DISCLAIMER,
        )

    filters = payload.filters.model_dump(exclude_none=True) if payload.filters else None
    try:
        retrieval = retrieve_judgments(query=payload.query, filters=filters, k=payload.k)
    except (ValueError, PostgrestAPIError, Exception) as exc:
        traceback.print_exc()
        return JSONResponse(
            status_code=503,
            content=AnalyzeResponse(
                status="error",
                query=payload.query,
                active_filters=filters or {},
                no_match_message=f"Supabase/retrieval error ({type(exc).__name__}): {exc}",
                suggested_relaxations=[
                    "Verify SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and FastEmbed cache_dir."
                ],
                disclaimer=RESEARCH_DISCLAIMER,
            ).model_dump(),
        )

    if retrieval["status"] == "no_match":
        return AnalyzeResponse(
            status="no_match",
            query=retrieval["query"],
            active_filters=retrieval["active_filters"],
            no_match_message=retrieval["no_match_message"],
            suggested_relaxations=retrieval["suggested_relaxations"],
            disclaimer=RESEARCH_DISCLAIMER,
        )

    synthesis = synthesize_reasoning(payload.query, retrieval)
    post = validate_response(synthesis.get("thematic_summary"), retrieval["results"])

    return AnalyzeResponse(
        status=synthesis["status"],
        query=retrieval["query"],
        thematic_summary=post["thematic_summary"],
        cited_cases=[
            c for c in synthesis.get("cited_cases", [])
            if c not in post["removed_citations"]
        ],
        statutory_notice=post["statutory_notice"],
        retrieved_cases=retrieval["results"],
        active_filters=retrieval["active_filters"],
        fallback_reason=synthesis.get("fallback_reason"),
        guardrail_audit={
            "removed_citations": post["removed_citations"],
            "statistical_sanitized": post["statistical_sanitized"],
            "judge_commentary_suppressed": post["judge_commentary_suppressed"],
        },
        disclaimer=post["disclaimer"],
    )


# Mount static Next.js export (frontend/out) AFTER all /api/* and /health routes
FRONTEND_OUT_DIR = REPO_ROOT / "frontend" / "out"
if FRONTEND_OUT_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_OUT_DIR), html=True), name="frontend")
else:
    @app.get("/")
    def root_fallback() -> dict[str, str]:
        return {"status": "ok", "service": "ReasonCheck API"}
