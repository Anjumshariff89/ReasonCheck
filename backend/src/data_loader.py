"""Phase 1: Load, validate, clean, and map the Indian Bail Judgments dataset.

Reads Data/indian_bail_judgments.csv, validates all 25 required columns,
imputes empty/null metadata fields as 'Unknown', deduplicates cleanly,
quarantines/excludes 'judge' and 'bias_flag' from retrieval payloads,
and maps legacy IPC/CrPC sections to BNS/BNSS via src/statutory_mapper.py.
"""

from __future__ import annotations

import ast
import logging
import re
from pathlib import Path
from typing import Any

import pandas as pd

from src.statutory_mapper import extract_crpc_mappings, map_ipc_sections

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

BACKEND_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_ROOT.parent
RAW_CSV_PATH = REPO_ROOT / "Data" / "indian_bail_judgments.csv"
PROCESSED_DIR = REPO_ROOT / "data" / "processed"
CLEANED_PARQUET_PATH = PROCESSED_DIR / "indian_bail_judgments_cleaned.parquet"
CLEANED_CSV_PATH = PROCESSED_DIR / "indian_bail_judgments_cleaned.csv"

REQUIRED_COLUMNS: list[str] = [
    "case_id",
    "case_title",
    "court",
    "region",
    "date",
    "judge",
    "crime_type",
    "ipc_sections",
    "special_laws",
    "bail_type",
    "bail_outcome",
    "bail_outcome_label_detailed",
    "bail_cancellation_case",
    "landmark_case",
    "accused_name",
    "accused_gender",
    "prior_cases",
    "facts",
    "legal_issues",
    "judgment_reason",
    "summary",
    "bias_flag",
    "parity_argument_used",
    "legal_principles_discussed",
    "source_filename",
]

QUARANTINED_FIELDS = {"judge", "bias_flag"}
MISSING_TOKENS = {"", "none", "null", "nan", "[]", "not present", "unknown"}

BAIL_TYPE_MAP = {
    "regular": "Regular",
    "anticipatory": "Anticipatory",
    "interim": "Interim",
    "default": "Default",
    "cancellation": "Cancellation",
    "not applicable": "Not applicable",
    "others": "Others",
    "unknown": "Unknown",
}

BAIL_OUTCOME_MAP = {
    "granted": "Granted",
    "rejected": "Rejected",
    "cancelled": "Rejected",
}

CRIME_TYPE_MAP = {
    "narcotics": "Narcotics",
    "theft or robbery": "Theft or Robbery",
    "dowry harassment": "Dowry Harassment",
    "sexual offense": "Sexual Offense",
    "sexual offence": "Sexual Offense",
    "fraud or cheating": "Fraud or Cheating",
    "cheating/fraud": "Fraud or Cheating",
    "cyber crime": "Cyber Crime",
    "cybercrime": "Cyber Crime",
    "extortion": "Extortion",
    "kidnapping": "Kidnapping",
    "murder": "Murder",
    "others": "Others",
    "domestic violence": "Domestic Violence",
    "domestic cruelty": "Domestic Violence",
    "attempt to murder": "Attempt to Murder",
}


def validate_schema(df: pd.DataFrame) -> None:
    """Ensure all required dataset columns are present."""
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Dataset schema mismatch; missing columns: {missing}")


def _clean_scalar(val: Any, default: str = "Unknown") -> str:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return default
    text = re.sub(r"\s+", " ", str(val)).strip()
    if text.lower() in MISSING_TOKENS:
        return default
    return text


def _parse_list_field(val: Any) -> list[str]:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return []
    raw = str(val).strip()
    if not raw or raw.lower() in MISSING_TOKENS:
        return []
    if raw.startswith("[") and raw.endswith("]"):
        try:
            parsed = ast.literal_eval(raw)
            if isinstance(parsed, list):
                items = [re.sub(r"\s+", " ", str(x)).strip() for x in parsed]
                return [x for x in items if x and x.lower() not in MISSING_TOKENS]
        except (ValueError, SyntaxError):
            pass
    parts = [re.sub(r"\s+", " ", p).strip(" '\"") for p in raw.strip("[]").split(",")]
    return [p for p in parts if p and p.lower() not in MISSING_TOKENS]


def _normalize_date(val: Any) -> str:
    cleaned = _clean_scalar(val, default="Unknown")
    if cleaned == "Unknown":
        return "Unknown"
    parsed = pd.to_datetime(cleaned, errors="coerce")
    if pd.isna(parsed):
        return "Unknown"
    return parsed.strftime("%Y-%m-%d")


def _normalize_bool(val: Any) -> bool:
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in {"true", "1", "yes"}


def load_and_clean_dataset(
    raw_path: Path = RAW_CSV_PATH,
) -> tuple[pd.DataFrame, dict[str, int]]:
    """Load, validate, clean, deduplicate, and map statutory fields."""
    if not raw_path.exists():
        raise FileNotFoundError(f"Dataset not found at {raw_path}")

    df = pd.read_csv(raw_path, dtype=str, keep_default_na=False)
    validate_schema(df)
    raw_rows = len(df)

    df["case_id"] = df["case_id"].astype(str).str.strip()
    df["case_title"] = df["case_title"].map(lambda x: _clean_scalar(x, default=""))
    df["judgment_reason"] = df["judgment_reason"].map(lambda x: _clean_scalar(x, default=""))

    corrupt_mask = (
        (df["case_id"] == "")
        | (df["case_title"] == "")
        | (df["judgment_reason"] == "")
    )
    corrupt_dropped = int(corrupt_mask.sum())
    df = df.loc[~corrupt_mask].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["case_id"], keep="first")
    df["_norm_title"] = df["case_title"].str.lower().str.strip()
    df["date"] = df["date"].map(_normalize_date)
    df = df.drop_duplicates(subset=["_norm_title", "date"], keep="first").drop(
        columns=["_norm_title"]
    )
    duplicates_dropped = before_dedup - len(df)

    for col in (
        "court",
        "region",
        "judge",
        "accused_name",
        "accused_gender",
        "prior_cases",
        "source_filename",
        "facts",
        "summary",
        "bail_outcome_label_detailed",
    ):
        df[col] = df[col].map(_clean_scalar)

    df["bail_type"] = df["bail_type"].map(
        lambda x: BAIL_TYPE_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )
    df["bail_outcome"] = df["bail_outcome"].map(
        lambda x: BAIL_OUTCOME_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )
    df["crime_type"] = df["crime_type"].map(
        lambda x: CRIME_TYPE_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )

    for bool_col in (
        "bail_cancellation_case",
        "landmark_case",
        "bias_flag",
        "parity_argument_used",
    ):
        df[bool_col] = df[bool_col].map(_normalize_bool)

    ipc_lists = df["ipc_sections"].map(_parse_list_field)
    df["ipc_sections"] = ipc_lists.map(lambda items: ", ".join(items) if items else "Unknown")
    df["bns_mapped_sections"] = ipc_lists.map(map_ipc_sections)

    df["special_laws"] = df["special_laws"].map(
        lambda x: ", ".join(_parse_list_field(x)) or "Unknown"
    )
    df["legal_issues"] = df["legal_issues"].map(
        lambda x: "; ".join(_parse_list_field(x)) or _clean_scalar(x)
    )
    df["legal_principles_discussed"] = df["legal_principles_discussed"].map(
        lambda x: "; ".join(_parse_list_field(x)) or "Unknown"
    )

    combined_text = df["legal_issues"] + " " + df["judgment_reason"] + " " + df["summary"]
    df["bnss_mapped_sections"] = combined_text.map(
        lambda txt: ", ".join(f"{src} -> {dst}" for src, dst in extract_crpc_mappings(txt))
        or "Unknown"
    )
    df["has_pre_bns_provisions"] = (
        (df["date"] < "2024-07-01")
        | (df["ipc_sections"] != "Unknown")
        | (df["bnss_mapped_sections"] != "Unknown")
    )

    stats = {
        "raw_rows": raw_rows,
        "corrupt_dropped": corrupt_dropped,
        "duplicates_dropped": duplicates_dropped,
        "cleaned_rows": len(df),
    }
    return df, stats


def to_retrieval_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Convert cleaned DataFrame to retrieval dicts with 'judge' and 'bias_flag' excluded."""
    safe_cols = [c for c in df.columns if c not in QUARANTINED_FIELDS]
    return df[safe_cols].to_dict(orient="records")


def save_cleaned_outputs(df: pd.DataFrame) -> tuple[Path, Path]:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    df.to_parquet(CLEANED_PARQUET_PATH, index=False)
    df.to_csv(CLEANED_CSV_PATH, index=False, encoding="utf-8")
    return CLEANED_PARQUET_PATH, CLEANED_CSV_PATH


def main() -> None:
    df, stats = load_and_clean_dataset()
    parquet_path, csv_path = save_cleaned_outputs(df)
    logger.info("Phase 1 Data Loader Complete: %s", stats)
    logger.info("Saved Parquet: %s", parquet_path)
    logger.info("Saved CSV:     %s", csv_path)


if __name__ == "__main__":
    main()
