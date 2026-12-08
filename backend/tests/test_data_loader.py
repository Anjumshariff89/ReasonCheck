"""Phase 1 unit tests for backend/src/data_loader.py."""

from src.data_loader import (
    QUARANTINED_FIELDS,
    load_and_clean_dataset,
    to_retrieval_records,
)


def test_load_and_clean_zero_nans_and_unknown_imputation() -> None:
    df, stats = load_and_clean_dataset()
    assert stats["raw_rows"] == 1200
    assert stats["corrupt_dropped"] == 0
    assert stats["cleaned_rows"] == 1184
    assert not df.isna().any().any()
    assert (df["ipc_sections"] == "Unknown").sum() > 0
    assert (df["special_laws"] == "Unknown").sum() > 0
    assert (df["prior_cases"] == "Unknown").sum() > 0


def test_judge_quarantined_from_retrieval_records() -> None:
    df, _ = load_and_clean_dataset()
    records = to_retrieval_records(df.head(10))
    assert len(records) == 10
    for rec in records:
        for field in QUARANTINED_FIELDS:
            assert field not in rec
