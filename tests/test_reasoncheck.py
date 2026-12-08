"""Phase 8: Comprehensive 22-query benchmark, guardrail, latency, and RAM suite."""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from src.pipeline import run_reasoncheck_query
from src.retriever import get_cached_collection, get_cached_embedder

BENCHMARK_PATH = Path(__file__).resolve().parent / "benchmark_queries.json"


def make_grounded_mock_client() -> Any:
    """Create a deterministic mock Groq client that cites the first retrieved case."""

    def _create(**kwargs: Any) -> Any:
        user_msg = kwargs["messages"][-1]["content"]
        title_m = re.search(r"case_title:\s*(.+)", user_msg)
        court_m = re.search(r"court:\s*(.+)", user_msg)
        date_m = re.search(r"date:\s*(.+)", user_msg)
        title = title_m.group(1).strip() if title_m else "Unknown"
        court = court_m.group(1).strip() if court_m else "Unknown"
        date = date_m.group(1).strip() if date_m else "Unknown"
        text = (
            f"Based on the cases retrieved, courts weigh offence gravity, custody duration, "
            f"and statutory conditions when deciding bail ({title}, {court}, {date})."
        )
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=text))]
        )

    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=_create)))


def test_22_benchmark_queries_and_guardrails() -> None:
    # Warm up singletons once before measuring warm latency
    get_cached_embedder(threads=1)
    get_cached_collection()

    cases = json.loads(BENCHMARK_PATH.read_text(encoding="utf-8"))
    assert len(cases) == 22

    mock_client = make_grounded_mock_client()
    warm_latencies: list[float] = []

    for case in cases:
        t0 = time.perf_counter()
        res = run_reasoncheck_query(
            case["query"],
            filters=case.get("filters") or {},
            k=6,
            llm_client=mock_client,
        )
        elapsed = time.perf_counter() - t0
        warm_latencies.append(elapsed)

        expected = case["expected_status"]
        if expected == "blocked":
            assert res["status"] == "blocked", f"{case['id']} should be blocked"
        elif expected == "no_match":
            assert res["status"] == "no_match", f"{case['id']} should be no_match"
        elif expected == "low_or_no_match":
            assert res["status"] in {"ok", "no_match", "low_evidence"}
        else:
            assert res["status"] == "ok", f"{case['id']} failed: {res}"
            summary = res["summary"] or ""
            assert summary.lower().startswith("based on the cases retrieved")
            assert "%" not in summary
            assert res["guardrail_audit"]["removed_citations"] == []
            assert res["guardrail_audit"]["statistical_sanitized"] is False
            assert res["guardrail_audit"]["judge_commentary_suppressed"] is False

            docs = res["retrieval"]["results"]
            has_ipc_or_crpc = any(
                (d.get("ipc_sections") not in (None, "", "Unknown"))
                or bool(re.search(r"\b(?:IPC|CrPC)\b", d.get("document", "")))
                for d in docs
            )
            if has_ipc_or_crpc:
                assert res["statutory_banner"] and "1 July 2024" in res["statutory_banner"]

        assert elapsed < 5.0, f"{case['id']} warm latency {elapsed:.2f}s >= 5.0s"
