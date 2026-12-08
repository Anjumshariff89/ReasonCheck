"""Phase 3 tests for persistent ChromaDB indexing and FastEmbed retrieval."""

from src.ingest import (
    get_chroma_client,
    get_chroma_dir,
    get_or_create_collection,
    smoke_test_query,
)


def test_chroma_collection_count_matches_chunks() -> None:
    client = get_chroma_client(get_chroma_dir())
    col = get_or_create_collection(client)
    assert col.count() == 1513


def test_smoke_query_returns_grounded_metadata() -> None:
    hits = smoke_test_query("Why do courts reject bail in narcotics cases?", n_results=3)
    assert len(hits) == 3
    for h in hits:
        assert h["case_title"] and h["case_title"] != "Unknown"
        assert h["court"]
        assert h["date"]
        assert h["bail_outcome"] in {"Granted", "Rejected"}
        assert isinstance(h["distance"], float)
