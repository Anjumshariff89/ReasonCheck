"""ReasonCheck FastAPI backend entrypoint."""

from __future__ import annotations

import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.generator import synthesize_reasoning
from src.guardrails import RESEARCH_DISCLAIMER, validate_query, validate_response
from src.retriever import retrieve_judgments
from src.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    RetrieveRequest,
    RetrieveResponse,
)

load_dotenv()

app = FastAPI(
    title="ReasonCheck API",
    description="AI-Powered Court Reasoning Analyser for Indian Bail Jurisprudence",
    version="0.1.0",
)

# Public read/query API: allow localhost, 127.0.0.1, file:// (null), and Vercel domains
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict[str, str]:
    """Root status endpoint for Render and browser health verification."""
    return {"status": "ok", "service": "ReasonCheck API"}


@app.get("/health")
def health() -> dict[str, str]:
    """Health-check endpoint for local and Render monitoring."""
    return {"status": "ok", "service": "ReasonCheck API"}


@app.post("/api/retrieve", response_model=RetrieveResponse)
def retrieve_endpoint(payload: RetrieveRequest) -> RetrieveResponse:
    """Hybrid semantic + FTS + metadata retrieval via Supabase RRF."""
    filters = payload.filters.model_dump(exclude_none=True) if payload.filters else None
    result = retrieve_judgments(query=payload.query, filters=filters, k=payload.k)
    return RetrieveResponse(**result)


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_endpoint(payload: AnalyzeRequest) -> AnalyzeResponse:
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
    retrieval = retrieve_judgments(query=payload.query, filters=filters, k=payload.k)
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
