"""Phase 2: Token-bounded judgment chunker (300-450 tokens).

Reads data/processed/indian_bail_judgments_cleaned.parquet, formats
case_title, facts, legal_issues, judgment_reason, and
legal_principles_discussed into structured chunks capped at <= 450 tokens
(safely within BAAI/bge-small-en-v1.5's 512-token limit), excludes
'judge' and 'bias_flag', and saves supabase_chunks.jsonl / .parquet.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

import pandas as pd

from src.data_loader import CLEANED_PARQUET_PATH, PROCESSED_DIR, QUARANTINED_FIELDS

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

SUPABASE_CHUNKS_JSONL = PROCESSED_DIR / "supabase_chunks.jsonl"
SUPABASE_CHUNKS_PARQUET = PROCESSED_DIR / "supabase_chunks.parquet"

# Conservative 1.35 subword-tokens/word ratio: 310 words <= ~420 tokens (< 450 cap)
HARD_MAX_TOKENS = 450
MAX_BODY_WORDS = 260


def estimate_tokens(text: str) -> int:
    """Deterministic upper-bound token estimate without network downloads."""
    words = len(re.findall(r"\S+", text))
    return int(round(words * 1.3))


def _split_body_by_words(body: str, max_words: int = MAX_BODY_WORDS) -> list[str]:
    """Split text at sentence/clause boundaries keeping each piece <= max_words."""
    if len(body.split()) <= max_words:
        return [body]

    sentences = re.split(r"(?<=[.;])\s+", body)
    chunks: list[str] = []
    current_words: list[str] = []

    for sent in sentences:
        sent_words = sent.strip().split()
        if not sent_words:
            continue
        if len(current_words) + len(sent_words) <= max_words:
            current_words.extend(sent_words)
        else:
            if current_words:
                chunks.append(" ".join(current_words))
            if len(sent_words) <= max_words:
                current_words = sent_words
            else:
                for i in range(0, len(sent_words), max_words):
                    piece = sent_words[i : i + max_words]
                    if len(piece) == max_words:
                        chunks.append(" ".join(piece))
                    else:
                        current_words = piece
                        break
                else:
                    current_words = []
    if current_words:
        chunks.append(" ".join(current_words))
    return chunks or [body]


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
        f"Legal Principles: {row['legal_principles_discussed']}"
    )


def build_supabase_chunks(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Build token-bounded Supabase chunk records with judge/bias_flag excluded."""
    records: list[dict[str, Any]] = []
    for row in df.to_dict(orient="records"):
        for qf in QUARANTINED_FIELDS:
            row.pop(qf, None)

        header = _build_header(row)
        body = _build_body(row)
        header_words = len(header.split())
        allowed_body_words = max(120, min(MAX_BODY_WORDS, 330 - header_words))

        body_parts = _split_body_by_words(body, max_words=allowed_body_words)
        for idx, part in enumerate(body_parts):
            chunk_text = f"{header}\n{part}"
            est_tokens = estimate_tokens(chunk_text)
            if est_tokens > HARD_MAX_TOKENS:
                # Hard trim at word boundary if an edge case exceeds 450 tokens
                max_w = int(HARD_MAX_TOKENS / 1.3)
                chunk_text = " ".join(chunk_text.split()[:max_w])
                est_tokens = estimate_tokens(chunk_text)

            records.append(
                {
                    "id": f"{row['case_id']}__chunk_{idx}",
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
                    "chunk_text": chunk_text,
                    "estimated_tokens": est_tokens,
                }
            )
    return records


def save_supabase_chunks(chunks: list[dict[str, Any]]) -> tuple[Path, Path]:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    with SUPABASE_CHUNKS_JSONL.open("w", encoding="utf-8") as f:
        for ch in chunks:
            f.write(json.dumps(ch, ensure_ascii=False) + "\n")
    pd.DataFrame(chunks).to_parquet(SUPABASE_CHUNKS_PARQUET, index=False)
    return SUPABASE_CHUNKS_JSONL, SUPABASE_CHUNKS_PARQUET


def main() -> None:
    if not CLEANED_PARQUET_PATH.exists():
        raise FileNotFoundError(
            f"Cleaned dataset not found at {CLEANED_PARQUET_PATH}. Run python -m src.data_loader first."
        )
    df = pd.read_parquet(CLEANED_PARQUET_PATH)
    chunks = build_supabase_chunks(df)
    jsonl_path, parquet_path = save_supabase_chunks(chunks)
    max_tok = max(c["estimated_tokens"] for c in chunks)
    min_tok = min(c["estimated_tokens"] for c in chunks)
    logger.info(
        "Phase 2 Chunker Complete: %d judgments -> %d chunks (tokens: min=%d, max=%d)",
        len(df),
        len(chunks),
        min_tok,
        max_tok,
    )
    logger.info("Saved JSONL:   %s", jsonl_path)
    logger.info("Saved Parquet: %s", parquet_path)


if __name__ == "__main__":
    main()
