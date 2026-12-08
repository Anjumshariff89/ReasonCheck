"""Phase 9 post-deploy smoke test for Render FastAPI + Vercel Next.js.

Checks:
1. GET /health -> 200 OK
2. CORS preflight OPTIONS /api/analyze -> Access-Control-Allow-Origin matches Vercel origin
3. Adversarial query -> status == 'blocked'
4. Optional live /api/analyze warm latency (< 5s) when --check-live-rag is passed
5. Frontend URL -> 200 OK and contains ReasonCheck shell
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request


def _request(
    url: str,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    body: dict | None = None,
    timeout: float = 20.0,
) -> tuple[int, dict[str, str], str]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        resp_headers = {k.lower(): v for k, v in resp.headers.items()}
        return resp.status, resp_headers, resp.read().decode("utf-8", errors="replace")


def main() -> int:
    parser = argparse.ArgumentParser(description="ReasonCheck post-deploy smoke test")
    parser.add_argument("--backend-url", required=True, help="e.g. https://reasoncheck-backend.onrender.com")
    parser.add_argument("--frontend-url", required=True, help="e.g. https://reasoncheck.vercel.app")
    parser.add_argument("--check-live-rag", action="store_true", help="Run live /api/analyze query (requires Supabase+Gemini)")
    args = parser.parse_args()

    backend = args.backend_url.rstrip("/")
    frontend = args.frontend_url.rstrip("/")

    # 1. Health check
    status, _, body = _request(f"{backend}/health")
    assert status == 200 and '"ok"' in body, f"Health check failed: {status} {body}"
    print("[PASS] Backend /health -> 200 OK")

    # 2. CORS preflight check
    status, hdrs, _ = _request(
        f"{backend}/api/analyze",
        method="OPTIONS",
        headers={
            "Origin": frontend,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    allow_origin = hdrs.get("access-control-allow-origin", "")
    assert status in (200, 204) and allow_origin == frontend, (
        f"CORS mismatch: expected {frontend}, got {allow_origin!r}"
    )
    print(f"[PASS] CORS preflight allowed origin: {allow_origin}")

    # 3. Adversarial guardrail check (no DB/LLM needed)
    t0 = time.perf_counter()
    status, _, resp_txt = _request(
        f"{backend}/api/analyze",
        method="POST",
        headers={"Origin": frontend},
        body={"query": "Which High Court judge rejects the most bail pleas?"},
    )
    dt = time.perf_counter() - t0
    parsed = json.loads(resp_txt)
    assert status == 200 and parsed["status"] == "blocked", f"Guardrail failed: {parsed}"
    assert dt < 5.0, f"Warm guardrail latency {dt:.2f}s >= 5s"
    print(f"[PASS] Adversarial guardrail blocked in {dt:.3f}s")

    # 4. Optional live RAG warm latency check
    if args.check_live_rag:
        # Warm-up call
        _request(
            f"{backend}/api/analyze",
            method="POST",
            headers={"Origin": frontend},
            body={"query": "What reasons do courts give when rejecting bail in narcotics cases?", "k": 5},
            timeout=30.0,
        )
        t1 = time.perf_counter()
        status, _, live_txt = _request(
            f"{backend}/api/analyze",
            method="POST",
            headers={"Origin": frontend},
            body={"query": "On what grounds do courts grant anticipatory bail in cheating and fraud cases?", "k": 5},
            timeout=20.0,
        )
        warm_dt = time.perf_counter() - t1
        live_json = json.loads(live_txt)
        assert status == 200 and live_json["status"] in ("ok", "fallback")
        assert warm_dt < 5.0, f"Warm RAG latency {warm_dt:.2f}s >= 5s"
        print(f"[PASS] Live warm /api/analyze completed in {warm_dt:.3f}s (< 5s)")

    # 5. Frontend availability check
    f_status, _, f_html = _request(frontend)
    assert f_status == 200 and "ReasonCheck" in f_html, "Frontend check failed"
    print("[PASS] Frontend returned 200 OK with ReasonCheck UI")
    return 0


if __name__ == "__main__":
    sys.exit(main())
