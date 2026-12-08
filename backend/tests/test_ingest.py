"""Phase 3 unit tests for FastEmbed 384-dim embeddings and Supabase batch upsert."""

from types import SimpleNamespace

from ingest import EMBEDDING_DIM, build_upsert_batch, get_embedder, ingest_chunks, load_chunks


def test_fastembed_produces_384_dim_vectors() -> None:
    chunks = load_chunks()[:4]
    assert len(chunks) == 4
    embedder = get_embedder(threads=1)
    rows = build_upsert_batch(chunks, embedder)
    assert len(rows) == 4
    for r in rows:
        assert len(r["embedding"]) == EMBEDDING_DIM
        assert "judge" not in r
        assert "bias_flag" not in r


def test_idempotent_batch_upsert_with_mock_supabase() -> None:
    chunks = load_chunks()[:5]
    upserted_batches = []

    class _FakeTable:
        def upsert(self, payload, on_conflict="id"):
            assert on_conflict == "id"
            upserted_batches.append(payload)
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=payload))

        def select(self, *args, **kwargs):
            return SimpleNamespace(
                limit=lambda n: SimpleNamespace(execute=lambda: SimpleNamespace(count=5))
            )

    fake_supabase = SimpleNamespace(table=lambda name: _FakeTable())
    count = ingest_chunks(chunks, batch_size=2, supabase_client=fake_supabase)
    assert count == 5
    assert [len(b) for b in upserted_batches] == [2, 2, 1]
