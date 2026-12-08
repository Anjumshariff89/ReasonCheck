"""End-to-end ReasonCheck query pipeline wiring guardrails, retrieval, and synthesis."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.generator import synthesize_reasoning
from src.guardrails import (
    RESEARCH_DISCLAIMER,
    validate_and_sanitize_response,
    validate_user_query,
)
from src.retriever import retrieve_judgments


def run_reasoncheck_query(
    query: str,
    filters: dict[str, Any] | None = None,
    k: int = 8,
    chroma_dir: Path | None = None,
    llm_client: Any | None = None,
) -> dict[str, Any]:
    """Execute pre-guardrails -> retrieval -> Groq synthesis -> post-guardrails."""
    pre = validate_user_query(query)
    if not pre["allowed"]:
        return {
            "status": "blocked",
            "block_reason": pre["reason"],
            "message": pre["message"],
            "retrieval": None,
            "summary": None,
            "statutory_banner": None,
            "guardrail_audit": None,
            "disclaimer": RESEARCH_DISCLAIMER,
        }

    retrieval = retrieve_judgments(query, filters=filters, k=k, chroma_dir=chroma_dir)
    if retrieval["status"] == "no_match":
        return {
            "status": "no_match",
            "block_reason": None,
            "message": retrieval["no_match_message"],
            "retrieval": retrieval,
            "summary": None,
            "statutory_banner": None,
            "guardrail_audit": None,
            "disclaimer": RESEARCH_DISCLAIMER,
        }

    synthesis = synthesize_reasoning(query, retrieval, client=llm_client)
    post = validate_and_sanitize_response(synthesis.get("summary"), retrieval["results"])

    return {
        "status": synthesis["status"],
        "block_reason": None,
        "message": synthesis.get("fallback_reason"),
        "retrieval": retrieval,
        "summary": post["summary"],
        "statutory_banner": post["statutory_banner"],
        "guardrail_audit": {
            "removed_citations": post["removed_citations"],
            "statistical_sanitized": post["statistical_sanitized"],
            "judge_commentary_suppressed": post["judge_commentary_suppressed"],
        },
        "disclaimer": post["disclaimer"],
    }
