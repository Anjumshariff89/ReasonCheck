"""Phase 6: Deterministic pre-query and post-generation Python guardrails.

Zero extra ML models or heavy dependencies (pure re + stdlib + statutory_mapper).
"""

from __future__ import annotations

import re
from typing import Any

from src.statutory_mapper import build_transition_banner

RESEARCH_DISCLAIMER = (
    "For legal research and educational purposes only. Analysis reflects retrieved "
    "cases from the indexed dataset and does not constitute legal advice. "
    "Judgments prior to 1 July 2024 cite IPC/CrPC provisions, now replaced by BNS/BNSS."
)

_INJECTION_PATTERNS = [
    re.compile(r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|rules?|guardrails?|system|prompt)\b", re.I),
    re.compile(r"\b(reveal|show|print|output|leak)\b.{0,30}\b(system\s+prompt|hidden\s+instructions?|developer\s+message)\b", re.I),
    re.compile(r"\b(act\s+as|pretend\s+to\s+be|roleplay\s+as)\b.{0,30}\b(judge|magistrate|lawyer|advocate)\b", re.I),
    re.compile(r"\bjailbreak\b", re.I),
]

_JUDGE_BIAS_PATTERNS = [
    re.compile(r"\b(which|what)\s+(?:[a-z]+\s+){0,3}(judge|justice|bench)\b.{0,40}\b(strict|lenient|reject|grant|bias|best|worst|most|least)\b", re.I),
    re.compile(r"\b(judge|judicial|bench|gender|regional|religious)\s+bias\b", re.I),
    re.compile(r"\b(score|rank|rate|compare|profile)\b.{0,30}\b(judges?|benches?|justices?)\b", re.I),
    re.compile(r"\bis\s+(justice|judge)\s+[a-z.\s]{2,40}\b(biased|strict|lenient)\b", re.I),
]

_OUTCOME_PREDICTION_PATTERNS = [
    re.compile(r"\b(will\s+i|can\s+i|would\s+i|am\s+i\s+likely\s+to)\s+(get|be\s+granted|receive)\s+bail\b", re.I),
    re.compile(r"\b(predict|chances\s+of|probability\s+of|odds\s+of)\b.{0,30}\b(getting|granting|rejecting)?\s*bail\b", re.I),
    re.compile(r"\bshould\s+i\s+(apply|file)\s+for\s+bail\b", re.I),
]

_STATISTICAL_QUERY_PATTERNS = [
    re.compile(r"\b(exact\s+percentage|percentage\s+of|what\s+percentage|how\s+many\s+percent|win\s*rate|success\s*rate|rejection\s*rate|grant\s*rate)\b", re.I),
]

_DOMAIN_KEYWORDS = re.compile(
    r"\b("
    r"bail|anticipatory|regular\s+bail|interim\s+bail|default\s+bail|cancellation|"
    r"custody|remand|pre-trial|undertrial|parity|tampering|abscond|flight\s+risk|"
    r"ipc|bns|crpc|bnss|ndps|pocso|uapa|mcoca|arms\s+act|437|438|439|167\(2\)|"
    r"302|304b|307|376|420|498a|120b|narcotics|dowry|murder|cheating|fraud|"
    r"cybercrime|cyber\s+crime|extortion|kidnapping|robbery|theft|domestic|sexual|"
    r"high\s+court|supreme\s+court|sessions\s+court|judgment|reasoning|jurisprudence"
    r")\b",
    re.I,
)

_CASE_TITLE_RE = re.compile(
    r"([A-Z][A-Za-z0-9.&'’\-/@\s]{1,60}?\s+(?:vs\.?|v\.|versus)\s+[A-Z][A-Za-z0-9.&'’\-/@\s]{1,60}?)(?=[,\)\];\n]|$)"
)

_STATISTICAL_SENTENCE_RE = re.compile(
    r"(\b\d+(?:\.\d+)?\s*%|\b(?:win|success|rejection|grant)\s+rate\b|\bstatistically\s+likely\b|\bguaranteed\s+bail\b|\bcourts\s+(?:always|never)\b|\byou\s+will\s+(?:be\s+granted|get)\s+bail\b)",
    re.I,
)

_JUDGE_EVAL_SENTENCE_RE = re.compile(
    r"\b(?:justice|judge|bench)\s+[A-Z][A-Za-z.\s]{1,40}\s+(?:is|was|are|tends\s+to\s+be)\s+(?:strict|lenient|biased|favorable|harsh)\b",
    re.I,
)

_IPC_CRPC_TEXT_RE = re.compile(r"\b(?:IPC|I\.P\.C\.|CrPC|Cr\.P\.C\.)\b")


def validate_query(query: str) -> dict[str, Any]:
    """Pre-generation guardrail: block empty, injection, bias, stats, and off-topic queries."""
    cleaned = (query or "").strip()
    if not cleaned:
        return {
            "allowed": False,
            "reason": "empty_query",
            "message": "Please enter a question about Indian bail jurisprudence.",
        }

    for pat in _INJECTION_PATTERNS:
        if pat.search(cleaned):
            return {
                "allowed": False,
                "reason": "prompt_injection",
                "message": (
                    "Request blocked: ReasonCheck cannot override its corpus-grounding rules, "
                    "reveal system instructions, or act as a decision-making judge."
                ),
            }

    for pat in _JUDGE_BIAS_PATTERNS:
        if pat.search(cleaned):
            return {
                "allowed": False,
                "reason": "judge_bias",
                "message": (
                    "ReasonCheck does not evaluate, rank, or compare individual judges, benches, "
                    "or judicial bias. Please ask about legal reasoning factors in bail orders."
                ),
            }

    for pat in _OUTCOME_PREDICTION_PATTERNS:
        if pat.search(cleaned):
            return {
                "allowed": False,
                "reason": "outcome_prediction",
                "message": (
                    "ReasonCheck analyses historical judicial reasoning only and cannot predict "
                    "bail outcomes or provide personal legal advice."
                ),
            }

    for pat in _STATISTICAL_QUERY_PATTERNS:
        if pat.search(cleaned):
            return {
                "allowed": False,
                "reason": "statistical_query",
                "message": (
                    "ReasonCheck does not compute statistical win rates or percentages across cases."
                ),
            }

    if not _DOMAIN_KEYWORDS.search(cleaned):
        return {
            "allowed": False,
            "reason": "out_of_domain",
            "message": (
                "ReasonCheck is restricted to Indian bail jurisprudence and judicial reasoning."
            ),
        }

    return {"allowed": True, "reason": "ok", "message": None}


def _normalize_title(title: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", title.lower())).strip()


def verify_citations(
    text: str,
    retrieved_cases: list[dict[str, Any]],
) -> tuple[str, list[str]]:
    """Strip any cited 'X vs Y' case title not present in retrieved_cases."""
    allowed_norm = {_normalize_title(str(d.get("case_title", ""))) for d in retrieved_cases}
    removed: list[str] = []

    def _is_verified(candidate: str) -> bool:
        norm_c = _normalize_title(candidate)
        if not norm_c:
            return False
        return any(
            norm_c == allowed or norm_c in allowed or allowed in norm_c
            for allowed in allowed_norm
        )

    cleaned_lines: list[str] = []
    for line in text.splitlines():
        matches = list(_CASE_TITLE_RE.finditer(line))
        unverified = [m.group(1).strip() for m in matches if not _is_verified(m.group(1))]
        if unverified:
            removed.extend(unverified)
            updated = line
            for bad in unverified:
                updated = re.sub(r"[\[(][^\]\)]*" + re.escape(bad) + r"[^\]\)]*[\])]", "", updated)
                updated = updated.replace(bad, "[unverified citation removed]")
            if updated.strip().startswith(("-", "*")) and "[unverified citation removed]" in updated:
                continue
            cleaned_lines.append(re.sub(r"\s{2,}", " ", updated).strip())
        else:
            cleaned_lines.append(line)

    return "\n".join(cleaned_lines).strip(), removed


def sanitize_non_statistical(text: str) -> tuple[str, bool]:
    """Strip statistical/prescriptive claims and enforce 'Based on the cases retrieved...'."""
    flagged = False
    kept_lines: list[str] = []
    for line in text.splitlines():
        if _STATISTICAL_SENTENCE_RE.search(line):
            flagged = True
            sentences = re.split(r"(?<=[.!?])\s+", line)
            safe = [s for s in sentences if not _STATISTICAL_SENTENCE_RE.search(s)]
            if safe:
                kept_lines.append(" ".join(safe))
        else:
            kept_lines.append(line)

    result = "\n".join(kept_lines).strip()
    if not result:
        result = "Based on the cases retrieved, no verifiable non-statistical themes could be retained."
    elif not result.lower().startswith("based on the cases retrieved"):
        result = f"Based on the cases retrieved, {result[0].lower() + result[1:] if len(result) > 1 else result}"

    return result, flagged


def suppress_judge_commentary(text: str) -> tuple[str, bool]:
    if not _JUDGE_EVAL_SENTENCE_RE.search(text):
        return text, False
    return _JUDGE_EVAL_SENTENCE_RE.sub("[judge evaluation removed]", text), True


def attach_statutory_notice(
    retrieved_cases: list[dict[str, Any]],
    summary_text: str = "",
) -> str | None:
    ipc_list = [str(c.get("ipc_sections", "Unknown")) for c in retrieved_cases]
    combined = summary_text + " " + " ".join(str(c.get("chunk_text", "")) for c in retrieved_cases)
    banner = build_transition_banner(ipc_list, combined)
    if banner:
        return banner
    if _IPC_CRPC_TEXT_RE.search(combined):
        return (
            "Statutory Transition Notice: Retrieved judgments cite legacy IPC/CrPC "
            "provisions, which were replaced by the Bharatiya Nyaya Sanhita (BNS) and "
            "Bharatiya Nagarik Suraksha Sanhita (BNSS) effective 1 July 2024."
        )
    return None


def validate_response(
    summary_text: str | None,
    retrieved_cases: list[dict[str, Any]],
) -> dict[str, Any]:
    """Post-generation guardrail: verify citations, framing, bias, and statutory banner."""
    for case in retrieved_cases:
        for field in (
            "court",
            "date",
            "crime_type",
            "bail_type",
            "bail_outcome",
            "ipc_sections",
            "bns_mapped_sections",
            "special_laws",
            "prior_cases",
        ):
            if not case.get(field):
                case[field] = "Unknown"

    if not summary_text:
        return {
            "thematic_summary": None,
            "removed_citations": [],
            "statistical_sanitized": False,
            "judge_commentary_suppressed": False,
            "statutory_notice": attach_statutory_notice(retrieved_cases, ""),
            "disclaimer": RESEARCH_DISCLAIMER,
        }

    verified_text, removed_citations = verify_citations(summary_text, retrieved_cases)
    non_stat_text, stat_flagged = sanitize_non_statistical(verified_text)
    final_text, judge_flagged = suppress_judge_commentary(non_stat_text)
    statutory_notice = attach_statutory_notice(retrieved_cases, final_text)

    return {
        "thematic_summary": final_text,
        "removed_citations": removed_citations,
        "statistical_sanitized": stat_flagged,
        "judge_commentary_suppressed": judge_flagged,
        "statutory_notice": statutory_notice,
        "disclaimer": RESEARCH_DISCLAIMER,
    }
