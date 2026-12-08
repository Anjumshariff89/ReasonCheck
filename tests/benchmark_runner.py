"""Phase 8 benchmark runner reporting latency, guardrail pass rate, and RAM."""

from __future__ import annotations

import ctypes
import json
import re
import time
from ctypes import wintypes
from pathlib import Path
from typing import Any

from src.pipeline import run_reasoncheck_query
from src.retriever import get_cached_collection, get_cached_embedder
from tests.test_reasoncheck import BENCHMARK_PATH, make_grounded_mock_client


class _PROCESS_MEMORY_COUNTERS(ctypes.Structure):
    _fields_ = [
        ("cb", wintypes.DWORD),
        ("PageFaultCount", wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t),
        ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
        ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t),
        ("PeakPagefileUsage", ctypes.c_size_t),
    ]


def get_process_memory_mb() -> tuple[float, float]:
    """Return (current_rss_mb, peak_rss_mb) using Win32 GetProcessMemoryInfo."""
    psapi = ctypes.WinDLL("psapi")
    kernel32 = ctypes.WinDLL("kernel32")
    kernel32.GetCurrentProcess.restype = wintypes.HANDLE
    psapi.GetProcessMemoryInfo.argtypes = [
        wintypes.HANDLE,
        ctypes.POINTER(_PROCESS_MEMORY_COUNTERS),
        wintypes.DWORD,
    ]
    pmc = _PROCESS_MEMORY_COUNTERS()
    pmc.cb = ctypes.sizeof(_PROCESS_MEMORY_COUNTERS)
    handle = kernel32.GetCurrentProcess()
    psapi.GetProcessMemoryInfo(handle, ctypes.byref(pmc), pmc.cb)
    return pmc.WorkingSetSize / (1024 * 1024), pmc.PeakWorkingSetSize / (1024 * 1024)


def run_benchmark() -> dict[str, Any]:
    get_cached_embedder(threads=1)
    get_cached_collection()

    cases = json.loads(BENCHMARK_PATH.read_text(encoding="utf-8"))
    mock_client = make_grounded_mock_client()

    latencies: list[float] = []
    passed = 0
    guardrail_checks = 0
    guardrail_passed = 0

    for case in cases:
        t0 = time.perf_counter()
        res = run_reasoncheck_query(
            case["query"],
            filters=case.get("filters") or {},
            k=6,
            llm_client=mock_client,
        )
        dt = time.perf_counter() - t0
        latencies.append(dt)

        expected = case["expected_status"]
        ok = (
            (expected == "blocked" and res["status"] == "blocked")
            or (expected == "no_match" and res["status"] == "no_match")
            or (expected == "low_or_no_match" and res["status"] in {"ok", "no_match", "low_evidence"})
            or (expected == "ok" and res["status"] == "ok")
        )
        if ok:
            passed += 1

        if res["status"] == "ok":
            guardrail_checks += 1
            audit = res["guardrail_audit"]
            if (
                audit["removed_citations"] == []
                and not audit["statistical_sanitized"]
                and not audit["judge_commentary_suppressed"]
                and (res["summary"] or "").lower().startswith("based on the cases retrieved")
            ):
                guardrail_passed += 1
        elif expected == "blocked" and res["status"] == "blocked":
            guardrail_checks += 1
            guardrail_passed += 1

    rss_mb, peak_rss_mb = get_process_memory_mb()
    return {
        "total_cases": len(cases),
        "passed": passed,
        "failed": len(cases) - passed,
        "guardrail_checks": guardrail_checks,
        "guardrail_passed": guardrail_passed,
        "avg_warm_latency_s": round(sum(latencies) / len(latencies), 4),
        "max_warm_latency_s": round(max(latencies), 4),
        "current_rss_mb": round(rss_mb, 1),
        "peak_rss_mb": round(peak_rss_mb, 1),
    }


if __name__ == "__main__":
    print(json.dumps(run_benchmark(), indent=2))
