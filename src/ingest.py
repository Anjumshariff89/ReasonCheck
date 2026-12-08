"""Phase 3: Generate FastEmbed ONNX embeddings and persist to ChromaDB.

Reads data/processed/chunks.jsonl in bounded batches (batch_size=64),
embeds using BAAI/bge-small-en-v1.5 (ONNX Runtime, threads=1, no PyTorch),
and upserts into persistent local ChromaDB (./chroma_db).
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any

import chromadb
from fastembed import TextEmbedding

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

ROOT_DIR = Path(__file__).resolve().parent.parent
CHUNKS_JSONL_PATH = ROOT_DIR / "data" / "processed" / "chunks.jsonl"
DEFAULT_CHROMA_DIR = ROOT_DIR / "chroma_db"
COLLECTION_NAME = "bail_judgments"
EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"
DEFAULT_BATCH_SIZE = 64


def get_chroma_dir() -> Path:
    return Path(os.getenv("CHROMA_DIR", str(DEFAULT_CHROMA_DIR)))


def get_embedder(threads: int = 1) -> TextEmbedding:
    """Load FastEmbed ONNX model with threads=1 for 512 MB RAM discipline."""
    return TextEmbedding(model_name=EMBEDDING_MODEL, threads=threads)


def get_chroma_client(chroma_dir: Path | None = None) -> chromadb.PersistentClient:
    target = chroma_dir or get_chroma_dir()
    target.mkdir(parents=True, exist_ok=True)
    return chromadb.PersistentClient(path=str(target))


def get_or_create_collection(client: chromadb.PersistentClient) -> chromadb.Collection:
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def load_chunks(jsonl_path: Path = CHUNKS_JSONL_PATH) -> list[dict[str, Any]]:
    if not jsonl_path.exists():
        raise FileNotFoundError(
            f"Chunks file not found at {jsonl_path}. Run src/chunking.py first."
        )
    with jsonl_path.open("r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def upsert_to_chroma(
    chunks: list[dict[str, Any]],
    batch_size: int = DEFAULT_BATCH_SIZE,
    chroma_dir: Path | None = None,
) -> int:
    """Embed and upsert chunks into persistent ChromaDB in bounded batches."""
    embedder = get_embedder(threads=1)
    client = get_chroma_client(chroma_dir)
    collection = get_or_create_collection(client)

    total = len(chunks)
    for start in range(0, total, batch_size):
        batch = chunks[start : start + batch_size]
        ids = [c["chunk_id"] for c in batch]
        texts = [c["text"] for c in batch]
        metadatas = [c["metadata"] for c in batch]

        embeddings = [vec.tolist() for vec in embedder.embed(texts)]
        collection.upsert(
            ids=ids,
            documents=texts,
            embeddings=embeddings,
            metadatas=metadatas,
        )
        logger.info("Upserted batch %d-%d / %d", start + 1, min(start + batch_size, total), total)

    return collection.count()


def smoke_test_query(
    query: str,
    n_results: int = 3,
    chroma_dir: Path | None = None,
) -> list[dict[str, Any]]:
    """Run a quick semantic query against ChromaDB to verify retrieval."""
    embedder = get_embedder(threads=1)
    client = get_chroma_client(chroma_dir)
    collection = get_or_create_collection(client)

    q_vec = next(embedder.embed([query])).tolist()
    res = collection.query(
        query_embeddings=[q_vec],
        n_results=n_results,
        include=["documents", "metadatas", "distances"],
    )

    hits: list[dict[str, Any]] = []
    for doc, meta, dist in zip(
        res["documents"][0],
        res["metadatas"][0],
        res["distances"][0],
    ):
        hits.append(
            {
                "case_title": meta.get("case_title", "Unknown"),
                "court": meta.get("court", "Unknown"),
                "date": meta.get("date", "Unknown"),
                "bail_outcome": meta.get("bail_outcome", "Unknown"),
                "crime_type": meta.get("crime_type", "Unknown"),
                "distance": round(float(dist), 4),
                "snippet": doc[:240].replace("\n", " "),
            }
        )
    return hits


def main() -> None:
    chunks = load_chunks()
    indexed_count = upsert_to_chroma(chunks)
    chroma_path = get_chroma_dir().resolve()
    logger.info("Phase 3 Indexing Complete: %d chunks indexed into %s", indexed_count, chroma_path)


if __name__ == "__main__":
    main()
