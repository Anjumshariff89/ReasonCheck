"""Phase 1 unit tests for statutory mapping and data cleaning."""

import pandas as pd

from src.data_cleaning import (
    CLEANED_CSV_PATH,
    CLEANED_PARQUET_PATH,
    clean_dataset,
)
from src.statutory_mapper import build_transition_banner, map_ipc_sections


def test_deterministic_ipc_to_bns_mapping() -> None:
    assert map_ipc_sections(["302", "34"]) == "BNS 103, BNS 3(5)"
    assert map_ipc_sections(["498A", "304B"]) == "BNS 85, BNS 80"
    assert map_ipc_sections(["420", "120B"]) == "BNS 318(4), BNS 61"
    assert map_ipc_sections([]) == "Unknown"


def test_transition_banner_generation() -> None:
    banner = build_transition_banner(
        ["498A, 304B"],
        "Whether anticipatory bail under Section 438 CrPC should be granted.",
    )
    assert banner is not None
    assert "1 July 2024" in banner
    assert "BNS 85" in banner
    assert "BNSS 482" in banner


def test_cleaned_outputs_exist_and_have_no_nulls() -> None:
    assert CLEANED_PARQUET_PATH.exists()
    assert CLEANED_CSV_PATH.exists()

    df = pd.read_parquet(CLEANED_PARQUET_PATH)
    assert len(df) == 1184
    assert df["case_id"].is_unique
    assert not df["case_title"].eq("").any()
    assert not df["judgment_reason"].eq("").any()
    assert (df["ipc_sections"] == "Unknown").sum() > 0
    assert (df["prior_cases"] == "Unknown").sum() > 0


def test_clean_dataset_reproducible() -> None:
    df, stats = clean_dataset()
    assert stats["raw_rows"] == 1200
    assert stats["corrupt_dropped"] == 0
    assert stats["duplicates_dropped"] == 16
    assert stats["cleaned_rows"] == 1184
    assert len(df) == 1184
