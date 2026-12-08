"""Phase 5 unit tests for Gemini Flash synthesis and POST /api/analyze."""

from types import SimpleNamespace

from fastapi.testclient import TestClient

from app import app
from src.generator import (
    DEFAULT_GEMINI_MODEL_ID,
    SYSTEM_PROMPT,
    format_retrieved_context,
    synthesize_reasoning,
)

SAMPLE_CASE = {
    "case_id": "0001",
    "case_title": "Jibangshu Paul vs National Investigation Agency",
    "court": "Gauhati High Court",
    "region": "Assam",
    "date": "2011-07-27",
    "crime_type": "Narcotics",
    "bail_type": "Regular",
    "bail_outcome": "Rejected",
    "bail_cancellation_case": False,
    "ipc_sections": "120B, 121, 121A",
    "bns_mapped_sections": "BNS 61, BNS 147, BNS 148",
    "bnss_mapped_sections": "Unknown",
    "special_laws": "Unknown",
    "prior_cases": "Unknown",
    "chunk_text": "Court held newly added serious UA(P) Act offences required fresh bail consideration.",
    "rrf_score": 0.032,
}


def test_system_prompt_and_judge_exclusion() -> None:
    assert "Based on the cases retrieved," in SYSTEM_PROMPT
    assert "[Case Title, Court, Date]" in SYSTEM_PROMPT
    ctx = format_retrieved_context([SAMPLE_CASE])
    assert "judge:" not in ctx.lower()
    assert "bias_flag:" not in ctx.lower()


def test_synthesize_with_mock_gemini_and_retry(monkeypatch) -> None:
    monkeypatch.setattr("src.generator.RETRY_BACKOFF_SECONDS", 0.0)
    calls = {"n": 0}

    def _generate_content(**kwargs):
        calls["n"] += 1
        assert kwargs["model"] == DEFAULT_GEMINI_MODEL_ID
        if calls["n"] == 1:
            raise RuntimeError("429 RESOURCE_EXHAUSTED")
        return SimpleNamespace(
            text=(
                "Based on the cases retrieved, courts reject bail when serious "
                "statutory offences are added [Jibangshu Paul vs National Investigation Agency, "
                "Gauhati High Court, 2011-07-27]."
            )
        )

    fake_client = SimpleNamespace(models=SimpleNamespace(generate_content=_generate_content))
    res = synthesize_reasoning(
        "Why reject bail in narcotics cases?",
        {"status": "low_evidence", "results": [SAMPLE_CASE]},
        client=fake_client,
    )
    assert calls["n"] == 2
    assert res["status"] == "ok"
    assert res["thematic_summary"].startswith("Based on the cases retrieved,")
    assert "Jibangshu Paul vs National Investigation Agency" in res["cited_cases"]
    assert res["statutory_notice"] and "1 July 2024" in res["statutory_notice"]


def test_synthesize_missing_key_falls_back(monkeypatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    res = synthesize_reasoning(
        "Why reject bail?",
        {"status": "low_evidence", "results": [SAMPLE_CASE]},
    )
    assert res["status"] == "fallback"
    assert "GEMINI_API_KEY" in (res["fallback_reason"] or "")


def test_api_analyze_endpoint(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.retrieve_judgments",
        lambda query, filters=None, k=6: {
            "status": "low_evidence",
            "query": query,
            "active_filters": filters or {},
            "count": 1,
            "results": [SAMPLE_CASE],
            "no_match_message": None,
            "suggested_relaxations": [],
        },
    )
    monkeypatch.setattr(
        "app.synthesize_reasoning",
        lambda query, retrieval: {
            "status": "ok",
            "thematic_summary": "Based on the cases retrieved, bail was rejected [Jibangshu Paul vs National Investigation Agency, Gauhati High Court, 2011-07-27].",
            "cited_cases": ["Jibangshu Paul vs National Investigation Agency"],
            "statutory_notice": "Statutory Transition Notice: 1 July 2024 BNS/BNSS.",
            "fallback_reason": None,
        },
    )

    client = TestClient(app)
    resp = client.post("/api/analyze", json={"query": "Why reject bail in narcotics cases?"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["thematic_summary"].startswith("Based on the cases retrieved,")
    assert len(body["retrieved_cases"]) == 1
    assert "1 July 2024" in body["statutory_notice"]
