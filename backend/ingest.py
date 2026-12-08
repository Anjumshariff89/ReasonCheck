"""Phase 3: Generate 384-dim FastEmbed ONNX embeddings and upsert into Supabase.

Reads data/processed/supabase_chunks.jsonl, encodes chunk_text in memory-safe
batches (batch_size=32) using BAAI/bge-small-en-v1.5 (ONNX, threads=1, no
PyTorch), and upserts idempotently into Supabase 'bail_judgment_chunks'.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastembed import TextEmbedding
from supabase import Client, create_client

from src.chunker import SUPABASE_CHUNKS_JSONL

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"
EMBEDDING_DIM = 384
DEFAULT_BATCH_SIZE = 32
TABLE_NAME = "bail_judgment_chunks"


def get_supabase_client() -> Client:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.getenv("SUPABASE_KEY", "").strip()
    )
    if not url or "your-project" in url or not key or "your_supabase" in key:
        raise ValueError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY) must be set in backend/.env"
        )
    return create_client(url, key)


def get_embedder(threads: int = 1) -> TextEmbedding:
    """Initialize FastEmbed ONNX model with cache_dir=./fastembed_cache and threads=1."""
    cache_dir = os.getenv("FASTEMBED_CACHE_DIR", "./fastembed_cache")
    return TextEmbedding(model_name=EMBEDDING_MODEL, cache_dir=cache_dir, threads=threads)


def load_chunks(jsonl_path: Path = SUPABASE_CHUNKS_JSONL) -> list[dict[str, Any]]:
    if not jsonl_path.exists():
        raise FileNotFoundError(
            f"Chunks file not found at {jsonl_path}. Run python -m src.chunker first."
        )
    with jsonl_path.open("r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def build_upsert_batch(
    batch: list[dict[str, Any]],
    embedder: TextEmbedding,
) -> list[dict[str, Any]]:
    """Embed chunk_text for a batch and return Supabase-ready row dicts."""
    texts = [row["chunk_text"] for row in batch]
    vectors = [vec.tolist() for vec in embedder.embed(texts)]
    rows: list[dict[str, Any]] = []
    for row, vec in zip(batch, vectors):
        if len(vec) != EMBEDDING_DIM:
            raise ValueError(f"Expected {EMBEDDING_DIM}-dim vector, got {len(vec)}")
        rows.append(
            {
                "id": row["id"],
                "case_id": row["case_id"],
                "case_title": row["case_title"],
                "court": row["court"],
                "region": row["region"],
                "date": row["date"],
                "crime_type": row["crime_type"],
                "bail_type": row["bail_type"],
                "bail_outcome": row["bail_outcome"],
                "bail_cancellation_case": bool(row["bail_cancellation_case"]),
                "ipc_sections": row["ipc_sections"],
                "bns_mapped_sections": row["bns_mapped_sections"],
                "bnss_mapped_sections": row["bnss_mapped_sections"],
                "special_laws": row["special_laws"],
                "prior_cases": row["prior_cases"],
                "chunk_text": row["chunk_text"],
                "embedding": vec,
            }
        )
    return rows


def ingest_chunks(
    chunks: list[dict[str, Any]],
    batch_size: int = DEFAULT_BATCH_SIZE,
    supabase_client: Client | None = None,
    embedder: TextEmbedding | None = None,
    dry_run: bool = False,
) -> int:
    """Encode chunks in memory-safe batches and upsert idempotently into Supabase."""
    emb = embedder or get_embedder(threads=1)
    client = None if dry_run else (supabase_client or get_supabase_client())

    total = len(chunks)
    processed = 0
    for start in range(0, total, batch_size):
        batch = chunks[start : start + batch_size]
        payload = build_upsert_batch(batch, emb)
        if not dry_run and client is not None:
            client.table(TABLE_NAME).upsert(payload, on_conflict="id").execute()
        processed += len(payload)
        logger.info("Processed batch %d-%d / %d", start + 1, min(start + batch_size, total), total)

    if not dry_run and client is not None:
        count_res = client.table(TABLE_NAME).select("id", count="exact").limit(1).execute()
        logger.info("Supabase '%s' total row count: %s", TABLE_NAME, count_res.count)

    return processed


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest ReasonCheck chunks into Supabase")
    parser.add_argument("--batch-size", type=int, default=DEFAULT_BATCH_SIZE)
    parser.add_argument("--dry-run", action="store_true", help="Embed without calling Supabase")
    args = parser.parse_args()

    chunks = load_chunks()
    count = ingest_chunks(chunks, batch_size=args.batch_size, dry_run=args.dry_run)
    logger.info("Phase 3 Ingestion Complete: %d chunks processed (dry_run=%s)", count, args.dry_run)


if __name__ == "__main__":
    main()
