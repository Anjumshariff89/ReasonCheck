"""Phase 8: 25-query RAG evaluation & memory/latency checks."""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pandas as pd
from fastapi.testclient import TestClient

from app import app
from src.chunker import SUPABASE_CHUNKS_PARQUET
from src.retriever import get_cached_embedder

EVAL_PATH = Path(__file__).resolve().parent / "eval_queries_25.json"


def make_local_supabase_rpc():
    """Simulate Supabase hybrid_search_rrf RPC deterministically over chunks parquet."""
    df = pd.read_parquet(SUPABASE_CHUNKS_PARQUET)

    def _rpc(fn_name: str, params: dict[str, Any]):
        assert fn_name == "hybrid_search_rrf"
        sub = df
        if params.get("filter_crime_type"):
            sub = sub[sub["crime_type"] == params["filter_crime_type"]]
        if params.get("filter_bail_outcome"):
            sub = sub[sub["bail_outcome"] == params["filter_bail_outcome"]]
        if params.get("filter_bail_type"):
            sub = sub[sub["bail_type"] == params["filter_bail_type"]]
        if params.get("filter_court"):
            sub = sub[sub["court"] == params["filter_court"]]
        if params.get("filter_bail_cancellation") is not None:
            sub = sub[sub["bail_cancellation_case"] == params["filter_bail_cancellation"]]

        q_words = set(re.findall(r"[a-z0-9]+", (params.get("query_text") or "").lower()))
        rows = sub.to_dict(orient="records")
        for idx, r in enumerate(rows):
            txt_words = set(re.findall(r"[a-z0-9]+", r["chunk_text"].lower()))
            overlap = len(q_words & txt_words)
            r["rrf_score"] = round(1.0 / (60 + idx + 1) + overlap * 0.001, 6)
        rows.sort(key=lambda x: x["rrf_score"], reverse=True)
        top = rows[: params.get("match_count", 8)]
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=top))

    return SimpleNamespace(rpc=_rpc)


def make_grounded_mock_gemini():
    def _generate_content(**kwargs):
        prompt = kwargs["contents"]
        title_m = re.search(r"case_title:\s*(.+)", prompt)
        court_m = re.search(r"court:\s*(.+)", prompt)
        date_m = re.search(r"date:\s*(.+)", prompt)
        title = title_m.group(1).strip() if title_m else "Unknown"
        court = court_m.group(1).strip() if court_m else "Unknown"
        date = date_m.group(1).strip() if date_m else "Unknown"
        return SimpleNamespace(
            text=(
                f"Based on the cases retrieved, courts examine offence gravity, custody "
                f"duration, and statutory conditions [{title}, {court}, {date}]."
            )
        )

    return SimpleNamespace(models=SimpleNamespace(generate_content=_generate_content))


def test_25_query_rag_evaluation(monkeypatch) -> None:
    get_cached_embedder(threads=1)
    fake_sb = make_local_supabase_rpc()
    fake_gemini = make_grounded_mock_gemini()

    monkeypatch.setattr("src.retriever.get_cached_supabase", lambda: fake_sb)
    monkeypatch.setattr("src.generator.get_gemini_client", lambda: fake_gemini)

    client = TestClient(app)
    cases = json.loads(EVAL_PATH.read_text(encoding="utf-8"))
    assert len(cases) == 25

    for case in cases:
        t0 = time.perf_counter()
        resp = client.post(
            "/api/analyze",
            json={"query": case["query"], "filters": case.get("filters") or {}, "k": 6},
        )
        dt = time.perf_counter() - t0
        assert resp.status_code == 200
        body = resp.json()

        expected = case["expected_status"]
        if expected == "blocked":
            assert body["status"] == "blocked", f"{case['id']} should be blocked"
        elif expected == "no_match":
            assert body["status"] == "no_match", f"{case['id']} should be no_match"
            assert body["suggested_relaxations"]
        else:
            assert body["status"] == "ok", f"{case['id']} failed: {body}"
            assert body["thematic_summary"].startswith("Based on the cases retrieved,")
            assert body["guardrail_audit"]["removed_citations"] == []
            assert body["guardrail_audit"]["statistical_sanitized"] is False
            assert body["guardrail_audit"]["judge_commentary_suppressed"] is False

        assert dt < 5.0, f"{case['id']} warm latency {dt:.2f}s exceeded 5s"
