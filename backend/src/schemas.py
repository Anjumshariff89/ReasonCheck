"""Pydantic v2 request and response schemas for ReasonCheck API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class RetrievalFilters(BaseModel):
    crime_type: str | None = None
    bail_outcome: str | None = None
    bail_type: str | None = None
    court: str | None = None
    bail_cancellation_case: bool | None = None


class RetrieveRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    filters: RetrievalFilters | None = None
    k: int = Field(default=8, ge=1, le=8)


class RetrievedCase(BaseModel):
    case_id: str
    case_title: str
    court: str = "Unknown"
    region: str = "Unknown"
    date: str = "Unknown"
    crime_type: str = "Unknown"
    bail_type: str = "Unknown"
    bail_outcome: str = "Unknown"
    bail_cancellation_case: bool = False
    ipc_sections: str = "Unknown"
    bns_mapped_sections: str = "Unknown"
    bnss_mapped_sections: str = "Unknown"
    special_laws: str = "Unknown"
    prior_cases: str = "Unknown"
    chunk_text: str
    rrf_score: float = 0.0


class RetrieveResponse(BaseModel):
    status: str
    query: str
    active_filters: dict[str, Any] = Field(default_factory=dict)
    count: int = 0
    results: list[RetrievedCase] = Field(default_factory=list)
    no_match_message: str | None = None
    suggested_relaxations: list[str] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    filters: RetrievalFilters | None = None
    k: int = Field(default=6, ge=1, le=8)


class AnalyzeResponse(BaseModel):
    status: str
    query: str
    block_reason: str | None = None
    thematic_summary: str | None = None
    cited_cases: list[str] = Field(default_factory=list)
    statutory_notice: str | None = None
    retrieved_cases: list[RetrievedCase] = Field(default_factory=list)
    active_filters: dict[str, Any] = Field(default_factory=dict)
    no_match_message: str | None = None
    suggested_relaxations: list[str] = Field(default_factory=list)
    fallback_reason: str | None = None
    guardrail_audit: dict[str, Any] | None = None
    disclaimer: str | None = None
