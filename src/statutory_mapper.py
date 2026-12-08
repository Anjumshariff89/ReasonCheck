"""Deterministic IPC/CrPC to BNS/BNSS statutory mapper (Phase 1).

Maps legacy Indian Penal Code (IPC) and Code of Criminal Procedure (CrPC)
sections to their Bharatiya Nyaya Sanhita (BNS) and Bharatiya Nagarik Suraksha
Sanhita (BNSS) equivalents effective 1 July 2024. Zero LLM calls.
"""

from __future__ import annotations

import re
from typing import Iterable

EFFECTIVE_DATE = "1 July 2024"

IPC_TO_BNS: dict[str, str] = {
    "34": "BNS 3(5)",
    "109": "BNS 49",
    "120B": "BNS 61",
    "121": "BNS 147",
    "121A": "BNS 148",
    "143": "BNS 189(2)",
    "147": "BNS 191(2)",
    "148": "BNS 191(3)",
    "149": "BNS 190",
    "174A": "BNS 209",
    "201": "BNS 238",
    "294": "BNS 296",
    "302": "BNS 103",
    "304": "BNS 105",
    "304B": "BNS 80",
    "306": "BNS 108",
    "307": "BNS 109",
    "323": "BNS 115(2)",
    "324": "BNS 118(1)",
    "326": "BNS 118(2)",
    "341": "BNS 126(2)",
    "342": "BNS 127(2)",
    "354": "BNS 74",
    "354A": "BNS 75",
    "363": "BNS 137(2)",
    "364A": "BNS 140(2)",
    "365": "BNS 140(3)",
    "366": "BNS 87",
    "366A": "BNS 96",
    "370": "BNS 143",
    "376": "BNS 64",
    "376AB": "BNS 65(2)",
    "376DA": "BNS 70(2)",
    "379": "BNS 303(2)",
    "380": "BNS 305",
    "384": "BNS 308(2)",
    "386": "BNS 308(5)",
    "392": "BNS 309(4)",
    "395": "BNS 310(2)",
    "397": "BNS 311",
    "406": "BNS 316(2)",
    "409": "BNS 316(5)",
    "411": "BNS 317(2)",
    "417": "BNS 318(2)",
    "419": "BNS 319(2)",
    "420": "BNS 318(4)",
    "465": "BNS 336(2)",
    "467": "BNS 338",
    "468": "BNS 336(3)",
    "471": "BNS 340(2)",
    "474": "BNS 339",
    "498A": "BNS 85",
    "504": "BNS 352",
    "506": "BNS 351(2)",
    "511": "BNS 62",
}

CRPC_TO_BNSS: dict[str, str] = {
    "82": "BNSS 84",
    "161": "BNSS 180",
    "164": "BNSS 183",
    "167(2)": "BNSS 187",
    "167": "BNSS 187",
    "319": "BNSS 358",
    "362": "BNSS 403",
    "389": "BNSS 430",
    "437": "BNSS 480",
    "438": "BNSS 482",
    "439": "BNSS 483",
    "482": "BNSS 528",
}

_CRPC_MENTION_RE = re.compile(
    r"(?:Sections?|Sec\.?|S\.|u/s)\s*(\d+(?:\(\d+\))?)\s*(?:of\s+(?:the\s+)?)?Cr\.?P\.?C\.?",
    re.IGNORECASE,
)


def normalize_section_token(token: str) -> str:
    """Normalize an IPC/CrPC section token (uppercase, stripped)."""
    cleaned = re.sub(r"\s+", "", str(token).strip().upper())
    cleaned = cleaned.replace("-", "")
    return cleaned


def _lookup_ipc(token: str) -> str | None:
    norm = normalize_section_token(token)
    if not norm or norm == "UNKNOWN":
        return None
    if norm in IPC_TO_BNS:
        return IPC_TO_BNS[norm]
    # Try stripping parenthetical sub-section e.g. 376(2)(N) -> 376, 376(AB) -> 376AB
    compact = re.sub(r"[()]", "", norm)
    if compact in IPC_TO_BNS:
        return IPC_TO_BNS[compact]
    base = re.match(r"^(\d+[A-Z]*)", norm)
    if base and base.group(1) in IPC_TO_BNS:
        return IPC_TO_BNS[base.group(1)]
    return None


def map_ipc_sections(sections: Iterable[str]) -> str:
    """Return comma-separated BNS equivalents for IPC sections, or 'Unknown'."""
    mapped: list[str] = []
    seen: set[str] = set()
    for sec in sections:
        bns = _lookup_ipc(sec)
        if bns and bns not in seen:
            seen.add(bns)
            mapped.append(bns)
    return ", ".join(mapped) if mapped else "Unknown"


def extract_crpc_mappings(text: str) -> list[tuple[str, str]]:
    """Detect CrPC section references in free text and map to BNSS."""
    if not text:
        return []
    found: list[tuple[str, str]] = []
    seen: set[str] = set()
    for match in _CRPC_MENTION_RE.finditer(text):
        sec = match.group(1)
        base = sec.split("(")[0]
        bnss = CRPC_TO_BNSS.get(sec) or CRPC_TO_BNSS.get(base)
        if bnss and sec not in seen:
            seen.add(sec)
            found.append((f"CrPC {sec}", bnss))
    return found


def build_transition_banner(
    ipc_sections_list: Iterable[str],
    combined_text: str = "",
) -> str | None:
    """Build a statutory transition notice if legacy IPC/CrPC sections appear."""
    ipc_pairs: list[str] = []
    seen_ipc: set[str] = set()
    for raw in ipc_sections_list:
        for tok in str(raw).split(","):
            tok = tok.strip()
            if not tok or tok == "Unknown" or tok in seen_ipc:
                continue
            bns = _lookup_ipc(tok)
            if bns:
                seen_ipc.add(tok)
                ipc_pairs.append(f"IPC {tok} -> {bns}")

    crpc_pairs = [f"{src} -> {dst}" for src, dst in extract_crpc_mappings(combined_text)]
    all_pairs = ipc_pairs + crpc_pairs
    if not all_pairs:
        return None

    mappings_str = "; ".join(all_pairs[:12])
    return (
        f"Statutory Transition Notice: Retrieved judgments cite legacy IPC/CrPC "
        f"provisions, which were replaced by the Bharatiya Nyaya Sanhita (BNS) and "
        f"Bharatiya Nagarik Suraksha Sanhita (BNSS) effective {EFFECTIVE_DATE}. "
        f"Corresponding mappings: {mappings_str}."
    )
