"""Phase 2: Build cohesive judgment text chunks and filterable metadata.

Reads data/processed/indian_bail_judgments_cleaned.parquet, constructs
structured text chunks anchored to case metadata, splits over-long texts
at sentence/clause boundaries, and excludes 'judge' and 'bias_flag' from
all chunk text and metadata. Saves outputs to data/processed/chunks.jsonl
and data/processed/chunks.parquet.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

ROOT_DIR = Path(__file__).resolve().parent.parent
CLEANED_PARQUET_PATH = ROOT_DIR / "data" / "processed" / "indian_bail_judgments_cleaned.parquet"
CHUNKS_JSONL_PATH = ROOT_DIR / "data" / "processed" / "chunks.jsonl"
CHUNKS_PARQUET_PATH = ROOT_DIR / "data" / "processed" / "chunks.parquet"

MAX_CHUNK_CHARS = 1600
EXCLUDED_FIELDS = {"judge", "bias_flag"}


def _split_at_sentence_boundaries(text: str, max_chars: int) -> list[str]:
    """Split text into pieces <= max_chars at sentence or clause boundaries."""
    if len(text) <= max_chars:
        return [text]

    sentences = re.split(r"(?<=[.;])\s+", text)
    parts: list[str] = []
    current = ""
    for sent in sentences:
        sent = sent.strip()
        if not sent:
            continue
        candidate = f"{current} {sent}".strip() if current else sent
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                parts.append(current)
            # If a single sentence still exceeds max_chars, split on comma/space
            if len(sent) <= max_chars:
                current = sent
            else:
                words = sent.split()
                buf = ""
                for w in words:
                    w_cand = f"{buf} {w}".strip() if buf else w
                    if len(w_cand) <= max_chars:
                        buf = w_cand
                    else:
                        if buf:
                            parts.append(buf)
                        buf = w
                current = buf
    if current:
        parts.append(current)
    return parts or [text[:max_chars]]


def _build_header(row: dict[str, Any]) -> str:
    return (
        f"Case: {row['case_title']} | Court: {row['court']} | Date: {row['date']} | "
        f"Crime Type: {row['crime_type']} | Bail Type: {row['bail_type']} | "
        f"Outcome: {row['bail_outcome']} | IPC: {row['ipc_sections']} | "
        f"BNS: {row['bns_mapped_sections']} | Special Laws: {row['special_laws']}"
    )


def _build_body(row: dict[str, Any]) -> str:
    return (
        f"Facts: {row['facts']}\n"
        f"Legal Issues: {row['legal_issues']}\n"
        f"Judgment Reason: {row['judgment_reason']}\n"
        f"Summary: {row['summary']}\n"
        f"Legal Principles: {row['legal_principles_discussed']}"
    )


def _build_metadata(row: dict[str, Any], chunk_idx: int, total_chunks: int) -> dict[str, Any]:
    """Build flat ChromaDB-compatible metadata dict (judge/bias_flag excluded)."""
    meta = {
        "case_id": str(row["case_id"]),
        "case_title": str(row["case_title"]),
        "court": str(row["court"]),
        "region": str(row["region"]),
        "date": str(row["date"]),
        "crime_type": str(row["crime_type"]),
        "bail_type": str(row["bail_type"]),
        "bail_outcome": str(row["bail_outcome"]),
        "bail_cancellation_case": bool(row["bail_cancellation_case"]),
        "ipc_sections": str(row["ipc_sections"]),
        "bns_mapped_sections": str(row["bns_mapped_sections"]),
        "bnss_mapped_sections": str(row["bnss_mapped_sections"]),
        "special_laws": str(row["special_laws"]),
        "prior_cases": str(row["prior_cases"]),
        "chunk_index": chunk_idx,
        "total_chunks": total_chunks,
    }
    return meta


def build_chunks(df: pd.DataFrame, max_chunk_chars: int = MAX_CHUNK_CHARS) -> list[dict[str, Any]]:
    """Convert cleaned judgment DataFrame into structured chunk dicts."""
    chunks: list[dict[str, Any]] = []
    for row in df.to_dict(orient="records"):
        header = _build_header(row)
        body = _build_body(row)
        full_text = f"{header}\n{body}"

        if len(full_text) <= max_chunk_chars:
            text_parts = [full_text]
        else:
            budget = max(400, max_chunk_chars - len(header) - 2)
            body_parts = _split_at_sentence_boundaries(body, budget)
            text_parts = [f"{header}\n{bp}" for bp in body_parts]

        total = len(text_parts)
        for idx, text_part in enumerate(text_parts):
            chunk_id = f"{row['case_id']}__chunk_{idx}"
            chunks.append(
                {
                    "chunk_id": chunk_id,
                    "text": text_part,
                    "metadata": _build_metadata(row, idx, total),
                }
            )
    return chunks


def save_chunks(chunks: list[dict[str, Any]]) -> tuple[Path, Path]:
    """Persist chunks to JSONL and Parquet inside data/processed/."""
    CHUNKS_JSONL_PATH.parent.mkdir(parents=True, exist_ok=True)
    with CHUNKS_JSONL_PATH.open("w", encoding="utf-8") as f:
        for ch in chunks:
            f.write(json.dumps(ch, ensure_ascii=False) + "\n")

    flat_rows = [
        {"chunk_id": ch["chunk_id"], "text": ch["text"], **ch["metadata"]}
        for ch in chunks
    ]
    pd.DataFrame(flat_rows).to_parquet(CHUNKS_PARQUET_PATH, index=False)
    return CHUNKS_JSONL_PATH, CHUNKS_PARQUET_PATH


def main() -> None:
    if not CLEANED_PARQUET_PATH.exists():
        raise FileNotFoundError(
            f"Cleaned dataset not found at {CLEANED_PARQUET_PATH}. Run src/data_cleaning.py first."
        )
    df = pd.read_parquet(CLEANED_PARQUET_PATH)
    chunks = build_chunks(df)
    jsonl_path, parquet_path = save_chunks(chunks)
    logger.info(
        "Phase 2 Chunking Complete: %d cleaned records -> %d chunks",
        len(df),
        len(chunks),
    )
    logger.info("Saved JSONL:   %s", jsonl_path)
    logger.info("Saved Parquet: %s", parquet_path)


if __name__ == "__main__":
    main()
