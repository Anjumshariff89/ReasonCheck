"""Phase 5 unit tests for Groq synthesis, prompt contract, and fallbacks."""

from types import SimpleNamespace

from groq import APITimeoutError

from src.generator import (
    build_synthesis_prompt,
    format_case_context,
    synthesize_reasoning,
)

SAMPLE_DOCS = [
    {
        "case_id": "0001",
        "case_title": "Premwati vs Narcotics Control Bureau",
        "court": "Delhi High Court",
        "date": "2005-03-14",
        "crime_type": "Narcotics",
        "bail_type": "Regular",
        "bail_outcome": "Rejected",
        "ipc_sections": "Unknown",
        "bns_mapped_sections": "Unknown",
        "special_laws": "Unknown",
        "document": "Facts: Commercial quantity contraband recovered. Judgment Reason: Section 37 NDPS bar applies.",
    }
]


def test_format_case_context_excludes_judge() -> None:
    ctx = format_case_context(SAMPLE_DOCS)
    assert "Premwati vs Narcotics Control Bureau" in ctx
    assert "judge:" not in ctx.lower()
    assert "bias_flag:" not in ctx.lower()


def test_build_synthesis_prompt_sparse_note() -> None:
    msgs = build_synthesis_prompt("Why reject bail in narcotics?", SAMPLE_DOCS, low_evidence=True)
    assert msgs[0]["role"] == "system"
    assert "Based on the cases retrieved," in msgs[0]["content"]
    assert "Fewer than 3 matching judgments" in msgs[1]["content"]


def test_synthesize_no_match_skips_llm() -> None:
    res = synthesize_reasoning(
        "test",
        {"status": "no_match", "results": [], "no_match_message": "Zero matches."},
    )
    assert res["status"] == "no_match"
    assert res["summary"] == "Zero matches."


def test_synthesize_missing_key_falls_back(monkeypatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "")
    res = synthesize_reasoning(
        "Why reject bail in narcotics?",
        {"status": "low_evidence", "results": SAMPLE_DOCS},
    )
    assert res["status"] == "fallback"
    assert "GROQ_API_KEY" in (res["fallback_reason"] or "")


def test_synthesize_with_mock_groq_client() -> None:
    class _FakeCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content="Based on the cases retrieved, courts deny bail when statutory bars apply (Premwati vs Narcotics Control Bureau, Delhi High Court, 2005-03-14)."
                        )
                    )
                ]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=_FakeCompletions()))
    res = synthesize_reasoning(
        "Why reject bail in narcotics?",
        {"status": "low_evidence", "results": SAMPLE_DOCS},
        client=fake_client,
    )
    assert res["status"] == "ok"
    assert res["summary"].startswith("Based on the cases retrieved,")


def test_synthesize_timeout_falls_back(monkeypatch) -> None:
    monkeypatch.setattr("src.generator.RETRY_BACKOFF_SECONDS", 0.0)

    class _TimeoutCompletions:
        def create(self, **kwargs):
            raise APITimeoutError(request=None)

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=_TimeoutCompletions()))
    res = synthesize_reasoning(
        "Why reject bail in narcotics?",
        {"status": "ok", "results": SAMPLE_DOCS},
        client=fake_client,
    )
    assert res["status"] == "fallback"
    assert "APITimeoutError" in (res["fallback_reason"] or "")
