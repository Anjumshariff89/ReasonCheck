"""Phase 5: Grounded thematic reasoning synthesis using Groq free-tier LLM.

Reads GROQ_API_KEY from environment (.env), formats retrieved ChromaDB
judgments without judge/bias fields, enforces 'Based on the cases retrieved...'
framing and explicit (case_title, court, date) citations, and handles
rate limits, timeouts, and missing API keys with graceful fallback.
"""

from __future__ import annotations

import os
import time
from typing import Any

from dotenv import load_dotenv
from groq import APIConnectionError, APIStatusError, APITimeoutError, Groq, RateLimitError

load_dotenv()

DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile"
REQUEST_TIMEOUT_SECONDS = 10.0
RETRY_BACKOFF_SECONDS = 1.5

SYSTEM_PROMPT = """You are ReasonCheck, an AI legal research assistant for Indian bail jurisprudence.
Your ONLY task is to synthesise judicial reasoning strictly from the retrieved bail judgments provided in the user message.

STRICT RULES:
1. Begin your response with the exact phrase: "Based on the cases retrieved,"
2. Group judicial reasoning into clear, recurring thematic headings (e.g., "### Theme 1: ...").
3. Anchor EVERY reasoning point to an explicit case reference from the provided context in the format: (case_title, court, date).
4. Use ONLY facts, sections, and reasoning present in the provided cases. NEVER invent case titles, dates, section numbers, or holdings.
5. NEVER state statistical generalisations, percentages, or win rates (e.g., do NOT write "80% of cases" or "most courts").
6. NEVER give legal advice or predict outcomes (e.g., do NOT write "you will get bail").
7. NEVER mention, evaluate, or compare individual judges, benches, or judicial bias.
8. If a retrieved judgment cites legacy IPC or CrPC sections, note that IPC/CrPC provisions were replaced by BNS/BNSS effective 1 July 2024 where relevant.
9. If the retrieved sample is small (fewer than 3 cases), explicitly note the limited sample size without extrapolating."""


def get_groq_api_key() -> str | None:
    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key or key == "your_groq_api_key_here":
        return None
    return key


def get_groq_client(api_key: str | None = None) -> Groq:
    resolved = api_key or get_groq_api_key()
    if not resolved:
        raise ValueError("GROQ_API_KEY is missing or unset.")
    return Groq(api_key=resolved, timeout=REQUEST_TIMEOUT_SECONDS)


def format_case_context(retrieved_docs: list[dict[str, Any]]) -> str:
    """Format retrieved judgment dicts into a judge-free context block."""
    blocks: list[str] = []
    for idx, doc in enumerate(retrieved_docs, 1):
        block = (
            f"[Case {idx}]\n"
            f"case_id: {doc.get('case_id', 'Unknown')}\n"
            f"case_title: {doc.get('case_title', 'Unknown')}\n"
            f"court: {doc.get('court', 'Unknown')}\n"
            f"date: {doc.get('date', 'Unknown')}\n"
            f"crime_type: {doc.get('crime_type', 'Unknown')}\n"
            f"bail_type: {doc.get('bail_type', 'Unknown')}\n"
            f"bail_outcome: {doc.get('bail_outcome', 'Unknown')}\n"
            f"ipc_sections: {doc.get('ipc_sections', 'Unknown')}\n"
            f"bns_mapped_sections: {doc.get('bns_mapped_sections', 'Unknown')}\n"
            f"special_laws: {doc.get('special_laws', 'Unknown')}\n"
            f"content: {doc.get('document', '')}\n"
        )
        blocks.append(block)
    return "\n---\n".join(blocks)


def build_synthesis_prompt(
    query: str,
    retrieved_docs: list[dict[str, Any]],
    low_evidence: bool = False,
) -> list[dict[str, str]]:
    """Build system + user messages for Groq chat completion."""
    context_str = format_case_context(retrieved_docs)
    sparse_note = (
        "\nNOTE: Fewer than 3 matching judgments were retrieved. "
        "Explicitly note this limited sample and do not extrapolate.\n"
        if low_evidence
        else ""
    )
    user_msg = (
        f"User Question: {query}\n"
        f"{sparse_note}\n"
        f"Retrieved Judgments ({len(retrieved_docs)} cases):\n\n"
        f"{context_str}"
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_msg},
    ]


def synthesize_reasoning(
    query: str,
    retrieval_result: dict[str, Any],
    model: str | None = None,
    client: Any | None = None,
) -> dict[str, Any]:
    """Synthesise thematic judicial reasoning from retrieved judgments via Groq."""
    if retrieval_result.get("status") == "no_match" or not retrieval_result.get("results"):
        return {
            "status": "no_match",
            "summary": retrieval_result.get(
                "no_match_message",
                "No matching judgments were found in the indexed corpus.",
            ),
            "model": None,
            "fallback_reason": None,
        }

    retrieved_docs = retrieval_result["results"]
    low_evidence = retrieval_result.get("status") == "low_evidence" or len(retrieved_docs) < 3
    messages = build_synthesis_prompt(query, retrieved_docs, low_evidence=low_evidence)
    resolved_model = model or os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL)

    try:
        groq_client = client or get_groq_client()
    except ValueError as exc:
        return {
            "status": "fallback",
            "summary": None,
            "model": resolved_model,
            "fallback_reason": str(exc),
        }

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            resp = groq_client.chat.completions.create(
                model=resolved_model,
                messages=messages,
                temperature=0.1,
                max_tokens=1200,
            )
            content = (resp.choices[0].message.content or "").strip()
            if not content:
                return {
                    "status": "fallback",
                    "summary": None,
                    "model": resolved_model,
                    "fallback_reason": "Groq returned an empty response.",
                }
            return {
                "status": "ok",
                "summary": content,
                "model": resolved_model,
                "fallback_reason": None,
            }
        except (RateLimitError, APITimeoutError, APIConnectionError, APIStatusError) as exc:
            last_error = exc
            if attempt == 0:
                time.sleep(RETRY_BACKOFF_SECONDS)
                continue
        except Exception as exc:  # pragma: no cover - defensive guard
            last_error = exc
            break

    return {
        "status": "fallback",
        "summary": None,
        "model": resolved_model,
        "fallback_reason": f"Groq synthesis unavailable ({type(last_error).__name__}). Showing retrieved Case Reference Cards.",
    }
