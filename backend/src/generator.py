"""Phase 5: Grounded thematic reasoning synthesis with Google Gemini Flash.

Uses the official google-genai SDK (from google import genai) configured via
GEMINI_MODEL_ID (default: gemini-3.5-flash-lite), without temperature
overrides or deprecated models. Enforces 'Based on the cases retrieved...'
framing, [Case Title, Court, Date] citations, and retry/backoff handling.
"""

from __future__ import annotations

import os
import re
import time
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from src.statutory_mapper import build_transition_banner

load_dotenv()

DEFAULT_GEMINI_MODEL_ID = "gemini-3.5-flash-lite"
RETRY_BACKOFF_SECONDS = 1.5

SYSTEM_PROMPT = """You are ReasonCheck, an AI legal research assistant for Indian bail jurisprudence.
Your ONLY task is to synthesise judicial reasoning strictly from the retrieved bail judgments provided in the user prompt.

STRICT RULES:
1. Begin your response with the exact phrase: "Based on the cases retrieved,"
2. Group judicial reasoning into clear thematic points (e.g., "### Theme 1: ...").
3. Attach an explicit case citation in the exact format [Case Title, Court, Date] to EVERY reasoning point.
4. Rely exclusively on the provided retrieved judgment excerpts. NEVER invent case titles, dates, section numbers, or holdings.
5. NEVER output win-rate percentages, statistical generalisations, legal advice, or outcome predictions.
6. NEVER mention, evaluate, or compare individual judges, benches, or judicial bias.
7. If retrieved judgments cite legacy IPC or CrPC provisions, note that IPC/CrPC were replaced by BNS/BNSS effective 1 July 2024.
8. If fewer than 3 cases were retrieved, note the limited sample size without extrapolating."""


def get_gemini_api_key() -> str | None:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key or key == "your_gemini_api_key_here":
        return None
    return key


def get_gemini_client(api_key: str | None = None) -> genai.Client:
    resolved = api_key or get_gemini_api_key()
    if not resolved:
        raise ValueError("GEMINI_API_KEY is missing or unset in backend/.env.")
    return genai.Client(api_key=resolved)


def format_retrieved_context(retrieved_cases: list[dict[str, Any]]) -> str:
    """Format retrieved cases into a judge-free prompt context."""
    blocks: list[str] = []
    for idx, case in enumerate(retrieved_cases, 1):
        blocks.append(
            f"[Case {idx}]\n"
            f"case_id: {case.get('case_id', 'Unknown')}\n"
            f"case_title: {case.get('case_title', 'Unknown')}\n"
            f"court: {case.get('court', 'Unknown')}\n"
            f"date: {case.get('date', 'Unknown')}\n"
            f"crime_type: {case.get('crime_type', 'Unknown')}\n"
            f"bail_type: {case.get('bail_type', 'Unknown')}\n"
            f"bail_outcome: {case.get('bail_outcome', 'Unknown')}\n"
            f"ipc_sections: {case.get('ipc_sections', 'Unknown')}\n"
            f"bns_mapped_sections: {case.get('bns_mapped_sections', 'Unknown')}\n"
            f"special_laws: {case.get('special_laws', 'Unknown')}\n"
            f"excerpt: {case.get('chunk_text', '')}\n"
        )
    return "\n---\n".join(blocks)


def build_user_prompt(
    query: str,
    retrieved_cases: list[dict[str, Any]],
    low_evidence: bool = False,
) -> str:
    context = format_retrieved_context(retrieved_cases)
    sparse_note = (
        "\nNOTE: Fewer than 3 matching cases were retrieved; note this small sample.\n"
        if low_evidence
        else ""
    )
    return (
        f"User Query: {query}\n"
        f"{sparse_note}\n"
        f"Retrieved Judgments ({len(retrieved_cases)}):\n\n"
        f"{context}"
    )


def _extract_cited_cases(summary_text: str, retrieved_cases: list[dict[str, Any]]) -> list[str]:
    cited: list[str] = []
    lower_summary = summary_text.lower()
    for c in retrieved_cases:
        title = str(c.get("case_title", ""))
        if title and title.lower() in lower_summary and title not in cited:
            cited.append(title)
    return cited


def synthesize_reasoning(
    query: str,
    retrieval_result: dict[str, Any],
    model_id: str | None = None,
    client: Any | None = None,
) -> dict[str, Any]:
    """Generate grounded thematic synthesis via google-genai Gemini Flash."""
    if retrieval_result.get("status") == "no_match" or not retrieval_result.get("results"):
        return {
            "status": "no_match",
            "thematic_summary": None,
            "cited_cases": [],
            "statutory_notice": None,
            "model_id": None,
            "fallback_reason": retrieval_result.get("no_match_message"),
        }

    retrieved_cases = retrieval_result["results"]
    low_evidence = retrieval_result.get("status") == "low_evidence" or len(retrieved_cases) < 3
    user_prompt = build_user_prompt(query, retrieved_cases, low_evidence=low_evidence)
    resolved_model = (model_id or os.getenv("GEMINI_MODEL_ID", DEFAULT_GEMINI_MODEL_ID)).strip()

    ipc_list = [str(c.get("ipc_sections", "Unknown")) for c in retrieved_cases]
    combined_docs = " ".join(str(c.get("chunk_text", "")) for c in retrieved_cases)
    statutory_notice = build_transition_banner(ipc_list, combined_docs)

    try:
        genai_client = client or get_gemini_client()
    except ValueError as exc:
        return {
            "status": "fallback",
            "thematic_summary": None,
            "cited_cases": [],
            "statutory_notice": statutory_notice,
            "model_id": resolved_model,
            "fallback_reason": str(exc),
        }

    config = types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT)
    last_error: Exception | None = None

    for attempt in range(2):
        try:
            response = genai_client.models.generate_content(
                model=resolved_model,
                contents=user_prompt,
                config=config,
            )
            text = (getattr(response, "text", None) or "").strip()
            if not text:
                return {
                    "status": "fallback",
                    "thematic_summary": None,
                    "cited_cases": [],
                    "statutory_notice": statutory_notice,
                    "model_id": resolved_model,
                    "fallback_reason": "Gemini returned an empty response.",
                }
            return {
                "status": "ok",
                "thematic_summary": text,
                "cited_cases": _extract_cited_cases(text, retrieved_cases),
                "statutory_notice": statutory_notice,
                "model_id": resolved_model,
                "fallback_reason": None,
            }
        except genai_errors.APIError as exc:
            last_error = exc
            if attempt == 0:
                time.sleep(RETRY_BACKOFF_SECONDS)
                continue
        except Exception as exc:
            last_error = exc
            if attempt == 0 and re.search(r"429|503|rate|timeout", str(exc), re.I):
                time.sleep(RETRY_BACKOFF_SECONDS)
                continue
            break

    return {
        "status": "fallback",
        "thematic_summary": None,
        "cited_cases": [],
        "statutory_notice": statutory_notice,
        "model_id": resolved_model,
        "fallback_reason": f"Gemini synthesis unavailable ({type(last_error).__name__}). Showing retrieved cases.",
    }
