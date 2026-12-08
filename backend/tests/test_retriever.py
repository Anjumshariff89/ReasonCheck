"""Phase 4 tests for hybrid RRF retrieval and POST /api/retrieve endpoint."""

import time
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app import app
from src.retriever import get_cached_embedder, retrieve_judgments

SAMPLE_RPC_ROWS = [
    {
        "id": "0010__chunk_0",
        "case_id": "0010",
        "case_title": "Anil Kumar Alias Neelu vs State Of Himachal Pradesh",
        "court": "Himachal Pradesh High Court",
        "region": "Himachal Pradesh",
        "date": "2019-09-09",
        "crime_type": "Narcotics",
        "bail_type": "Regular",
        "bail_outcome": "Rejected",
        "bail_cancellation_case": False,
        "ipc_sections": "Unknown",
        "bns_mapped_sections": "Unknown",
        "bnss_mapped_sections": "Unknown",
        "special_laws": "Unknown",
        "prior_cases": "Yes",
        "chunk_text": "Narcotics bail reasoning excerpt.",
        "rrf_score": 0.032787,
    },
    {
        "id": "0010__chunk_1",
        "case_id": "0010",
        "case_title": "Anil Kumar Alias Neelu vs State Of Himachal Pradesh",
        "court": "Himachal Pradesh High Court",
        "region": "Himachal Pradesh",
        "date": "2019-09-09",
        "crime_type": "Narcotics",
        "bail_type": "Regular",
        "bail_outcome": "Rejected",
        "bail_cancellation_case": False,
        "ipc_sections": "Unknown",
        "bns_mapped_sections": "Unknown",
        "bnss_mapped_sections": "Unknown",
        "special_laws": "Unknown",
        "prior_cases": "Yes",
        "chunk_text": "Duplicate chunk from same case_id should deduplicate.",
        "rrf_score": 0.0301,
    },
]


def _make_fake_supabase(rows):
    captured = {}

    def _rpc(fn_name, params):
        captured["fn_name"] = fn_name
        captured["params"] = params
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=rows))

    return SimpleNamespace(rpc=_rpc), captured


def test_retrieve_deduplicates_and_measures_warm_latency() -> None:
    # Warm up singleton FastEmbed model once
    get_cached_embedder(threads=1)
    fake_sb, captured = _make_fake_supabase(SAMPLE_RPC_ROWS)

    t0 = time.perf_counter()
    res = retrieve_judgments(
        "What reasons do courts give when rejecting bail in narcotics cases?",
        k=5,
        supabase_client=fake_sb,
    )
    elapsed = time.perf_counter() - t0

    assert captured["fn_name"] == "hybrid_search_rrf"
    assert captured["params"]["filter_crime_type"] == "Narcotics"
    assert captured["params"]["filter_bail_outcome"] == "Rejected"
    assert len(captured["params"]["query_embedding"]) == 384
    assert res["count"] == 1  # Deduplicated across 2 chunks of case_id 0010
    assert res["status"] == "low_evidence"
    assert elapsed < 1.5


def test_retrieve_zero_match_returns_relaxations() -> None:
    fake_sb, _ = _make_fake_supabase([])
    res = retrieve_judgments(
        "cyber crime interim bail",
        filters={
            "court": "Supreme Court of India",
            "crime_type": "Cyber Crime",
            "bail_type": "Interim",
            "bail_outcome": "Rejected",
        },
        supabase_client=fake_sb,
    )
    assert res["status"] == "no_match"
    assert res["count"] == 0
    assert "No matching judgments were found" in res["no_match_message"]
    assert len(res["suggested_relaxations"]) >= 3


def test_api_retrieve_endpoint(monkeypatch) -> None:
    fake_sb, _ = _make_fake_supabase(SAMPLE_RPC_ROWS)
    monkeypatch.setattr("src.retriever.get_cached_supabase", lambda: fake_sb)

    client = TestClient(app)
    resp = client.post(
        "/api/retrieve",
        json={
            "query": "Why do courts reject bail in narcotics cases?",
            "filters": {"crime_type": "Narcotics", "bail_outcome": "Rejected"},
            "k": 5,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["count"] == 1
    assert data["results"][0]["case_id"] == "0010"
