"""Phase 2 unit tests for chunking and excluded-field enforcement."""

import json

import pandas as pd

from src.chunking import (
    CHUNKS_JSONL_PATH,
    CHUNKS_PARQUET_PATH,
    EXCLUDED_FIELDS,
    MAX_CHUNK_CHARS,
)


def test_chunk_files_exist_and_align_with_cleaned_records() -> None:
    assert CHUNKS_JSONL_PATH.exists()
    assert CHUNKS_PARQUET_PATH.exists()

    df_chunks = pd.read_parquet(CHUNKS_PARQUET_PATH)
    assert len(df_chunks) >= 1184
    assert df_chunks["chunk_id"].is_unique
    assert df_chunks["case_id"].nunique() == 1184


def test_excluded_fields_absent_from_chunks() -> None:
    with CHUNKS_JSONL_PATH.open(encoding="utf-8") as f:
        for line in f:
            rec = json.loads(line)
            meta = rec["metadata"]
            for excluded in EXCLUDED_FIELDS:
                assert excluded not in meta
            assert len(rec["text"]) <= MAX_CHUNK_CHARS + 50
            assert meta["case_title"]
            assert meta["court"]
            assert meta["date"]
