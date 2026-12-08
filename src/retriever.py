"""Phase 4: Hybrid semantic + metadata retrieval over persistent ChromaDB.

Uses lazy-loaded, cached singletons for FastEmbed (BAAI/bge-small-en-v1.5,
ONNX Runtime, threads=1) and ChromaDB (./chroma_db) to stay well within
Render's 512 MB RAM ceiling. Supports deterministic natural-language intent
extraction, explicit UI filter overrides, case_id deduplication, and
graceful zero-match / low-evidence reporting.
"""

from __future__ import annotations

import functools
import re
from pathlib import Path
from typing import Any

import chromadb
from fastembed import TextEmbedding

from src.ingest import (
    COLLECTION_NAME,
    EMBEDDING_MODEL,
    get_chroma_dir,
)

MAX_QUERY_CHARS = 2000
DEFAULT_TOP_K = 8

_CRIME_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(narcotics|ndps|ganja|heroin|charas|opium|contraband|drug)\b", re.I), "Narcotics"),
    (re.compile(r"\battempt\s+to\s+murder\b", re.I), "Attempt to Murder"),
    (re.compile(r"\b(murder|homicide|302)\b", re.I), "Murder"),
    (re.compile(r"\b(cheating|fraud|forgery|scam|420|embezzlement)\b", re.I), "Fraud or Cheating"),
    (re.compile(r"\b(dowry|498a|304b)\b", re.I), "Dowry Harassment"),
    (re.compile(r"\bdomestic\s+(violence|cruelty)\b", re.I), "Domestic Violence"),
    (re.compile(r"\b(sexual|rape|pocso|376|molestation)\b", re.I), "Sexual Offense"),
    (re.compile(r"\b(theft|robbery|dacoity|379|392|395)\b", re.I), "Theft or Robbery"),
    (re.compile(r"\b(cyber|phishing|online\s+fraud|it\s+act)\b", re.I), "Cyber Crime"),
    (re.compile(r"\b(extortion|384|386)\b", re.I), "Extortion"),
    (re.compile(r"\b(kidnapping|abduction|363|364a|366)\b", re.I), "Kidnapping"),
]

_COURT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bsupreme\s+court\b", re.I), "Supreme Court of India"),
    (re.compile(r"\bdelhi\s+high\s+court\b", re.I), "Delhi High Court"),
    (re.compile(r"\bbombay\s+high\s+court\b", re.I), "Bombay High Court"),
    (re.compile(r"\ballahabad\s+high\s+court\b", re.I), "Allahabad High Court"),
    (re.compile(r"\bpatna\s+high\s+court\b", re.I), "Patna High Court"),
    (re.compile(r"\bkarnataka\s+high\s+court\b", re.I), "Karnataka High Court"),
    (re.compile(r"\bmadras\s+high\s+court\b", re.I), "Madras High Court"),
    (re.compile(r"\bgujarat\s+high\s+court\b", re.I), "Gujarat High Court"),
]


@functools.lru_cache(maxsize=1)
def get_cached_embedder(threads: int = 1) -> TextEmbedding:
    """Lazy-load and cache FastEmbed ONNX model (threads=1)."""
    return TextEmbedding(model_name=EMBEDDING_MODEL, threads=threads)


@functools.lru_cache(maxsize=2)
def get_cached_collection(chroma_dir_str: str | None = None) -> chromadb.Collection:
    """Lazy-load and cache persistent ChromaDB collection."""
    target = Path(chroma_dir_str) if chroma_dir_str else get_chroma_dir()
    if not target.exists():
        raise FileNotFoundError(
            f"ChromaDB directory not found at {target}. Run python -m src.ingest first."
        )
    client = chromadb.PersistentClient(path=str(target))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )
    if collection.count() == 0:
        raise RuntimeError(
            f"ChromaDB collection '{COLLECTION_NAME}' at {target} is empty. Run python -m src.ingest."
        )
    return collection


def parse_query_intent(query: str) -> dict[str, Any]:
    """Deterministically extract implicit filters from a natural-language query."""
    intent: dict[str, Any] = {}
    q = query.strip()
    if not q:
        return intent

    for pattern, crime_label in _CRIME_PATTERNS:
        if pattern.search(q):
            intent["crime_type"] = crime_label
            break

    if re.search(r"\b(reject|rejected|rejecting|deny|denied|denying|refuse|refused|dismiss|dismissed)\b", q, re.I):
        intent["bail_outcome"] = "Rejected"
    elif re.search(r"\b(grant|granted|granting|allow|allowed|allowing)\b", q, re.I):
        # Avoid locking outcome to Granted when user asks about cancellation after grant
        if not re.search(r"\b(cancel|cancellation|cancelled|revoked)\b", q, re.I):
            intent["bail_outcome"] = "Granted"

    if re.search(r"\b(anticipatory|pre-arrest|438)\b", q, re.I):
        intent["bail_type"] = "Anticipatory"
    elif re.search(r"\binterim\b", q, re.I):
        intent["bail_type"] = "Interim"
    elif re.search(r"\bregular\s+bail\b", q, re.I):
        intent["bail_type"] = "Regular"

    if re.search(r"\b(cancel|cancellation|cancelled|revoke|revocation)\b", q, re.I):
        intent["bail_cancellation_case"] = True

    for pattern, court_name in _COURT_PATTERNS:
        if pattern.search(q):
            intent["court"] = court_name
            break

    return intent


def merge_filters(
    explicit_filters: dict[str, Any] | None,
    parsed_intent: dict[str, Any],
) -> dict[str, Any]:
    """Merge parsed intent with explicit UI filters (explicit UI takes precedence)."""
    merged = dict(parsed_intent)
    if explicit_filters:
        for key, val in explicit_filters.items():
            if val is None:
                continue
            if isinstance(val, str):
                cleaned = val.strip()
                if not cleaned or cleaned.lower() in {"all", "any"}:
                    # Explicit "All" clears any auto-extracted intent for that field
                    merged.pop(key, None)
                    continue
                if key == "bail_outcome" and cleaned.lower() == "cancelled":
                    merged["bail_cancellation_case"] = True
                    merged.pop("bail_outcome", None)
                    continue
                merged[key] = cleaned
            elif isinstance(val, bool):
                if val:
                    merged[key] = True
    return merged


def build_where_filter(active_filters: dict[str, Any]) -> dict[str, Any] | None:
    """Build ChromaDB metadata 'where' filter for exact-match fields."""
    exact_keys = ("crime_type", "bail_outcome", "bail_type", "court", "bail_cancellation_case")
    clauses: list[dict[str, Any]] = []
    for key in exact_keys:
        if key in active_filters:
            clauses.append({key: {"$eq": active_filters[key]}})
    if not clauses:
        return None
    if len(clauses) == 1:
        return clauses[0]
    return {"$and": clauses}


def _matches_substring_filters(meta: dict[str, Any], active_filters: dict[str, Any]) -> bool:
    """Apply case-insensitive substring filters for ipc_sections and special_laws."""
    ipc_q = active_filters.get("ipc_sections")
    if ipc_q:
        hay = str(meta.get("ipc_sections", "")).upper()
        if str(ipc_q).strip().upper() not in hay:
            return False

    law_q = active_filters.get("special_laws")
    if law_q:
        hay_law = str(meta.get("special_laws", "")).lower()
        if str(law_q).strip().lower() not in hay_law:
            return False

    return True


def _suggest_relaxations(active_filters: dict[str, Any]) -> list[str]:
    suggestions: list[str] = []
    priority = [
        ("ipc_sections", "Remove or broaden the IPC section filter"),
        ("special_laws", "Remove or broaden the Special Laws filter"),
        ("court", "Set Court filter to 'All' to search across all High Courts and Supreme Court"),
        ("bail_type", "Set Bail Type filter to 'All'"),
        ("bail_outcome", "Set Bail Outcome filter to 'All'"),
        ("bail_cancellation_case", "Include non-cancellation bail orders"),
        ("crime_type", "Set Crime Type filter to 'All' or broaden your query"),
    ]
    for key, msg in priority:
        if key in active_filters:
            suggestions.append(msg)
    if not suggestions:
        suggestions.append("Broaden your query terms or use fewer specific legal keywords")
    return suggestions


def retrieve_judgments(
    query: str,
    filters: dict[str, Any] | None = None,
    k: int = DEFAULT_TOP_K,
    chroma_dir: Path | None = None,
) -> dict[str, Any]:
    """Run hybrid semantic + metadata retrieval and return deduplicated judgments."""
    normalized_query = re.sub(r"\s+", " ", query).strip()[:MAX_QUERY_CHARS]
    parsed_intent = parse_query_intent(normalized_query)
    active_filters = merge_filters(filters, parsed_intent)

    if not normalized_query:
        return {
            "status": "no_match",
            "query": normalized_query,
            "active_filters": active_filters,
            "parsed_intent": parsed_intent,
            "results": [],
            "count": 0,
            "no_match_message": "Empty query provided. Please enter a bail reasoning question.",
            "suggested_relaxations": ["Enter a natural-language question or select a starter prompt"],
        }

    embedder = get_cached_embedder(threads=1)
    collection = get_cached_collection(str(chroma_dir) if chroma_dir else None)

    total_count = collection.count()
    where_clause = build_where_filter(active_filters)
    fetch_k = min(max(k * 4, 32), total_count)

    q_vec = next(embedder.embed([normalized_query])).tolist()
    query_kwargs: dict[str, Any] = {
        "query_embeddings": [q_vec],
        "n_results": fetch_k,
        "include": ["documents", "metadatas", "distances"],
    }
    if where_clause is not None:
        query_kwargs["where"] = where_clause

    raw = collection.query(**query_kwargs)
    docs = raw.get("documents", [[]])[0]
    metas = raw.get("metadatas", [[]])[0]
    dists = raw.get("distances", [[]])[0]

    deduped: list[dict[str, Any]] = []
    seen_case_ids: set[str] = set()

    for doc, meta, dist in zip(docs, metas, dists):
        if not _matches_substring_filters(meta, active_filters):
            continue
        case_id = str(meta.get("case_id", ""))
        if not case_id or case_id in seen_case_ids:
            continue
        seen_case_ids.add(case_id)

        similarity = round(max(0.0, 1.0 - float(dist)), 4)
        deduped.append(
            {
                "case_id": case_id,
                "case_title": meta.get("case_title", "Unknown"),
                "court": meta.get("court", "Unknown"),
                "region": meta.get("region", "Unknown"),
                "date": meta.get("date", "Unknown"),
                "crime_type": meta.get("crime_type", "Unknown"),
                "bail_type": meta.get("bail_type", "Unknown"),
                "bail_outcome": meta.get("bail_outcome", "Unknown"),
                "bail_cancellation_case": bool(meta.get("bail_cancellation_case", False)),
                "ipc_sections": meta.get("ipc_sections", "Unknown"),
                "bns_mapped_sections": meta.get("bns_mapped_sections", "Unknown"),
                "bnss_mapped_sections": meta.get("bnss_mapped_sections", "Unknown"),
                "special_laws": meta.get("special_laws", "Unknown"),
                "prior_cases": meta.get("prior_cases", "Unknown"),
                "similarity": similarity,
                "document": doc,
            }
        )
        if len(deduped) >= k:
            break

    count = len(deduped)
    if count == 0:
        filter_desc = ", ".join(f"{fk}={fv}" for fk, fv in active_filters.items()) or "none"
        return {
            "status": "no_match",
            "query": normalized_query,
            "active_filters": active_filters,
            "parsed_intent": parsed_intent,
            "results": [],
            "count": 0,
            "no_match_message": (
                f"No matching judgments were found in the indexed corpus for active filters ({filter_desc})."
            ),
            "suggested_relaxations": _suggest_relaxations(active_filters),
        }

    status = "low_evidence" if count < 3 else "ok"
    return {
        "status": status,
        "query": normalized_query,
        "active_filters": active_filters,
        "parsed_intent": parsed_intent,
        "results": deduped,
        "count": count,
        "no_match_message": None,
        "suggested_relaxations": [],
    }
