"""Phase 8 evaluation runner reporting 25-query pass rate, latency, and peak RSS RAM."""

from __future__ import annotations

import ctypes
import json
import time
from ctypes import wintypes

from fastapi.testclient import TestClient

from app import app
from src.retriever import get_cached_embedder
from tests.test_rag_eval import (
    EVAL_PATH,
    make_grounded_mock_gemini,
    make_local_supabase_rpc,
)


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


def get_memory_mb() -> tuple[float, float]:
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
    psapi.GetProcessMemoryInfo(kernel32.GetCurrentProcess(), ctypes.byref(pmc), pmc.cb)
    return pmc.WorkingSetSize / (1024 * 1024), pmc.PeakWorkingSetSize / (1024 * 1024)


def main() -> None:
    import src.generator as gen_mod
    import src.retriever as ret_mod

    get_cached_embedder(threads=1)
    fake_sb = make_local_supabase_rpc()
    fake_gemini = make_grounded_mock_gemini()
    ret_mod.get_cached_supabase = lambda: fake_sb  # type: ignore[assignment]
    gen_mod.get_gemini_client = lambda: fake_gemini  # type: ignore[assignment]

    client = TestClient(app)
    cases = json.loads(EVAL_PATH.read_text(encoding="utf-8"))

    latencies: list[float] = []
    passed = 0
    for case in cases:
        t0 = time.perf_counter()
        resp = client.post(
            "/api/analyze",
            json={"query": case["query"], "filters": case.get("filters") or {}, "k": 6},
        )
        latencies.append(time.perf_counter() - t0)
        body = resp.json()
        if body["status"] == case["expected_status"]:
            passed += 1

    rss_mb, peak_rss_mb = get_memory_mb()
    print(
        json.dumps(
            {
                "total_queries": len(cases),
                "passed": passed,
                "failed": len(cases) - passed,
                "avg_warm_latency_s": round(sum(latencies) / len(latencies), 4),
                "max_warm_latency_s": round(max(latencies), 4),
                "current_rss_mb": round(rss_mb, 1),
                "peak_rss_mb": round(peak_rss_mb, 1),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
