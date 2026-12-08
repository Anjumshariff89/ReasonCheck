"""Phase 1: Load, validate, clean, and save the Indian Bail Judgments dataset.

Reads Data/indian_bail_judgments.csv, validates the 25-column schema,
normalizes text/dates/categories without altering judicial reasoning,
imputes missing metadata as 'Unknown', deduplicates by case_id and
(case_title, date), maps legacy IPC/CrPC sections to BNS/BNSS via
src/statutory_mapper.py, and writes cleaned outputs to data/processed/.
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

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_CSV_PATH = ROOT_DIR / "Data" / "indian_bail_judgments.csv"
PROCESSED_DIR = ROOT_DIR / "data" / "processed"
CLEANED_PARQUET_PATH = PROCESSED_DIR / "indian_bail_judgments_cleaned.parquet"
CLEANED_CSV_PATH = PROCESSED_DIR / "indian_bail_judgments_cleaned.csv"

EXPECTED_COLUMNS: list[str] = [
    "case_id",
    "case_title",
    "court",
    "date",
    "judge",
    "ipc_sections",
    "bail_type",
    "bail_cancellation_case",
    "landmark_case",
    "accused_name",
    "accused_gender",
    "prior_cases",
    "bail_outcome",
    "bail_outcome_label_detailed",
    "crime_type",
    "facts",
    "legal_issues",
    "judgment_reason",
    "summary",
    "bias_flag",
    "parity_argument_used",
    "legal_principles_discussed",
    "region",
    "source_filename",
    "special_laws",
]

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
    """Ensure all 25 expected columns are present."""
    missing = [col for col in EXPECTED_COLUMNS if col not in df.columns]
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
    # Fallback comma split for plain stringified lists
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
    text = str(val).strip().lower()
    return text in {"true", "1", "yes"}


def clean_dataset(raw_path: Path = RAW_CSV_PATH) -> tuple[pd.DataFrame, dict[str, int]]:
    """Load, validate, clean, deduplicate, and enrich the bail judgments corpus."""
    if not raw_path.exists():
        raise FileNotFoundError(f"Dataset not found at {raw_path}")

    df = pd.read_csv(raw_path, dtype=str, keep_default_na=False)
    validate_schema(df)
    raw_count = len(df)

    # Drop corrupted rows missing mandatory case_title or judgment_reason
    df["case_id"] = df["case_id"].astype(str).str.strip()
    df["case_title"] = df["case_title"].map(lambda x: _clean_scalar(x, default=""))
    df["judgment_reason"] = df["judgment_reason"].map(lambda x: _clean_scalar(x, default=""))

    corrupt_mask = (df["case_id"] == "") | (df["case_title"] == "") | (df["judgment_reason"] == "")
    corrupt_dropped = int(corrupt_mask.sum())
    df = df.loc[~corrupt_mask].copy()

    # Deduplicate by case_id first, then by normalized (case_title, date)
    before_dedup = len(df)
    df = df.drop_duplicates(subset=["case_id"], keep="first")
    df["_norm_title"] = df["case_title"].str.lower().str.strip()
    df["date"] = df["date"].map(_normalize_date)
    df = df.drop_duplicates(subset=["_norm_title", "date"], keep="first").drop(columns=["_norm_title"])
    dedup_dropped = before_dedup - len(df)

    # Normalize categorical & metadata fields (Unknown imputation)
    df["court"] = df["court"].map(_clean_scalar)
    df["region"] = df["region"].map(_clean_scalar)
    df["judge"] = df["judge"].map(_clean_scalar)  # Retained for record completeness only
    df["accused_name"] = df["accused_name"].map(_clean_scalar)
    df["accused_gender"] = df["accused_gender"].map(_clean_scalar)
    df["prior_cases"] = df["prior_cases"].map(_clean_scalar)
    df["source_filename"] = df["source_filename"].map(_clean_scalar)

    df["bail_type"] = df["bail_type"].map(
        lambda x: BAIL_TYPE_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )
    df["bail_outcome"] = df["bail_outcome"].map(
        lambda x: BAIL_OUTCOME_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )
    df["crime_type"] = df["crime_type"].map(
        lambda x: CRIME_TYPE_MAP.get(_clean_scalar(x).lower(), _clean_scalar(x))
    )

    df["bail_cancellation_case"] = df["bail_cancellation_case"].map(_normalize_bool)
    df["landmark_case"] = df["landmark_case"].map(_normalize_bool)
    df["bias_flag"] = df["bias_flag"].map(_normalize_bool)
    df["parity_argument_used"] = df["parity_argument_used"].map(_normalize_bool)

    # Preserve reasoning/narrative fields cleanly without altering legal meaning
    for text_col in ("facts", "summary", "bail_outcome_label_detailed"):
        df[text_col] = df[text_col].map(_clean_scalar)

    # Parse list-like fields and map statutory provisions deterministically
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

    # Detect CrPC procedural references in text -> BNSS mappings
    combined_text = (
        df["legal_issues"] + " " + df["judgment_reason"] + " " + df["summary"]
    )
    df["bnss_mapped_sections"] = combined_text.map(
        lambda txt: ", ".join(f"{src} -> {dst}" for src, dst in extract_crpc_mappings(txt)) or "Unknown"
    )

    stats = {
        "raw_rows": raw_count,
        "corrupt_dropped": corrupt_dropped,
        "duplicates_dropped": dedup_dropped,
        "cleaned_rows": len(df),
    }
    return df, stats


def save_cleaned_outputs(df: pd.DataFrame) -> tuple[Path, Path]:
    """Write cleaned dataset to data/processed/ as Parquet and CSV."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    df.to_parquet(CLEANED_PARQUET_PATH, index=False)
    df.to_csv(CLEANED_CSV_PATH, index=False, encoding="utf-8")
    return CLEANED_PARQUET_PATH, CLEANED_CSV_PATH


def main() -> None:
    df, stats = clean_dataset()
    parquet_path, csv_path = save_cleaned_outputs(df)
    logger.info("Phase 1 Data Cleaning Complete: %s", stats)
    logger.info("Saved Parquet: %s", parquet_path)
    logger.info("Saved CSV:     %s", csv_path)


if __name__ == "__main__":
    main()
