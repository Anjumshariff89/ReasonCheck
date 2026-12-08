"""Phase 4 tests for hybrid semantic + metadata retrieval and zero-match handling."""

from src.retriever import merge_filters, parse_query_intent, retrieve_judgments


def test_parse_query_intent_and_override() -> None:
    intent = parse_query_intent("What reasons do courts give when rejecting bail in narcotics cases?")
    assert intent["crime_type"] == "Narcotics"
    assert intent["bail_outcome"] == "Rejected"

    overridden = merge_filters({"bail_outcome": "Granted", "court": "All"}, intent)
    assert overridden["bail_outcome"] == "Granted"
    assert overridden["crime_type"] == "Narcotics"
    assert "court" not in overridden


def test_filtered_narcotics_rejection_retrieval() -> None:
    res = retrieve_judgments("What reasons do courts give when rejecting bail in narcotics cases?", k=5)
    assert res["status"] == "ok"
    assert 1 <= res["count"] <= 5
    case_ids = [r["case_id"] for r in res["results"]]
    assert len(case_ids) == len(set(case_ids)), "Results must be deduplicated by case_id"
    for r in res["results"]:
        assert r["crime_type"] == "Narcotics"
        assert r["bail_outcome"] == "Rejected"
        assert "judge" not in r


def test_zero_match_handling() -> None:
    res = retrieve_judgments(
        "cyber crime interim bail",
        filters={
            "court": "Supreme Court of India",
            "crime_type": "Cyber Crime",
            "bail_type": "Interim",
            "bail_outcome": "Rejected",
        },
        k=5,
    )
    assert res["status"] == "no_match"
    assert res["count"] == 0
    assert res["no_match_message"]
    assert len(res["suggested_relaxations"]) >= 1


def test_broad_unfiltered_query() -> None:
    res = retrieve_judgments("How does prolonged custody influence bail decisions in serious offences?", k=6)
    assert res["status"] in {"ok", "low_evidence"}
    assert res["count"] >= 3
    case_ids = [r["case_id"] for r in res["results"]]
    assert len(case_ids) == len(set(case_ids))
