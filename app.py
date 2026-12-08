"""ReasonCheck Streamlit UI entrypoint (Phase 7).

Provides a clean, authoritative legal research interface for Indian bail
jurisprudence with lazy-loaded FastEmbed/ChromaDB singletons, 4 clickable
starter prompts, structured metadata filters, thematic reasoning summary,
statutory transition banner (IPC/CrPC -> BNS/BNSS 1 July 2024), expandable
case reference cards, and persistent disclaimer footer.
"""

from __future__ import annotations

import html
import re
from typing import Any

import streamlit as st

from src.guardrails import RESEARCH_DISCLAIMER
from src.pipeline import run_reasoncheck_query
from src.retriever import get_cached_collection, get_cached_embedder

STARTER_PROMPTS: list[str] = [
    "What reasons do courts give when rejecting bail in narcotics cases?",
    "On what grounds do courts grant anticipatory bail in cheating and fraud cases?",
    "How does prolonged custody influence bail decisions in serious offences?",
    "What factors lead to bail cancellation after it has been granted?",
]

CRIME_TYPES: list[str] = [
    "All",
    "Narcotics",
    "Murder",
    "Fraud or Cheating",
    "Dowry Harassment",
    "Sexual Offense",
    "Theft or Robbery",
    "Cyber Crime",
    "Extortion",
    "Kidnapping",
    "Domestic Violence",
    "Attempt to Murder",
    "Others",
]

BAIL_OUTCOMES: list[str] = ["All", "Granted", "Rejected", "Cancelled"]
BAIL_TYPES: list[str] = ["All", "Regular", "Anticipatory", "Interim"]


@st.cache_resource(show_spinner=False)
def init_rag_resources() -> tuple[Any, Any]:
    """Lazy-load and cache FastEmbed (threads=1) and ChromaDB collection."""
    embedder = get_cached_embedder(threads=1)
    collection = get_cached_collection()
    return embedder, collection


@st.cache_data(show_spinner=False)
def load_court_options() -> list[str]:
    """Load sorted unique court names from ChromaDB metadata."""
    try:
        _, collection = init_rag_resources()
        meta_rows = collection.get(include=["metadatas"]).get("metadatas", [])
        courts = sorted(
            {
                str(m.get("court", "")).strip()
                for m in meta_rows
                if m.get("court") and str(m.get("court")).strip() != "Unknown"
            }
        )
        return ["All"] + courts
    except Exception:
        return ["All", "Supreme Court of India"]


def _extract_reasoning_excerpt(document: str) -> str:
    """Extract the Judgment Reason / Summary portion for case card display."""
    match = re.search(r"Judgment Reason:\s*(.+?)(?:\nSummary:|\nLegal Principles:|$)", document, re.S)
    if match:
        return match.group(1).strip()
    return document[:450].strip()


def render_welcome() -> None:
    st.title("ReasonCheck")
    st.subheader("Court Reasoning Analyser for Indian Bail Jurisprudence")
    st.markdown(
        "ReasonCheck retrieves relevant bail orders from a curated corpus of Indian "
        "Supreme Court and High Court judgments and synthesises recurring judicial "
        "reasoning themes anchored to verifiable case citations."
    )
    st.caption(
        "Disclaimer: Outputs reflect retrieved historical judgments from the indexed "
        "dataset only and do not constitute legal advice or outcome predictions."
    )


def render_starter_prompts() -> None:
    st.markdown("#### Example Research Questions")
    cols = st.columns(2)
    for idx, prompt in enumerate(STARTER_PROMPTS):
        with cols[idx % 2]:
            if st.button(prompt, key=f"starter_{idx}", use_container_width=True):
                st.session_state["query_input"] = prompt
                st.session_state["run_trigger"] = True


def render_filters() -> dict[str, str]:
    with st.sidebar:
        st.header("Filter Judgments")
        crime_type = st.selectbox("Crime Type", CRIME_TYPES, key="filter_crime_type")
        bail_outcome = st.selectbox("Bail Outcome", BAIL_OUTCOMES, key="filter_bail_outcome")
        bail_type = st.selectbox("Bail Type", BAIL_TYPES, key="filter_bail_type")
        court = st.selectbox("Court", load_court_options(), key="filter_court")
    return {
        "crime_type": crime_type,
        "bail_outcome": bail_outcome,
        "bail_type": bail_type,
        "court": court,
    }


def render_case_cards(results: list[dict[str, Any]]) -> None:
    st.markdown(f"#### Retrieved Case Reference Cards ({len(results)})")
    for idx, doc in enumerate(results, 1):
        title = html.escape(str(doc.get("case_title") or "Unknown"))
        court = html.escape(str(doc.get("court") or "Unknown"))
        date = html.escape(str(doc.get("date") or "Unknown"))
        outcome = html.escape(str(doc.get("bail_outcome") or "Unknown"))
        crime = html.escape(str(doc.get("crime_type") or "Unknown"))
        bail_type = html.escape(str(doc.get("bail_type") or "Unknown"))
        ipc = html.escape(str(doc.get("ipc_sections") or "Unknown"))
        bns = html.escape(str(doc.get("bns_mapped_sections") or "Unknown"))
        special = html.escape(str(doc.get("special_laws") or "Unknown"))
        excerpt = html.escape(_extract_reasoning_excerpt(str(doc.get("document", ""))))

        badge = "🟢 Granted" if outcome == "Granted" else "🔴 Rejected"
        header = f"{idx}. {title} — {court} ({date}) | {badge}"
        with st.expander(header, expanded=(idx == 1)):
            c1, c2, c3 = st.columns(3)
            c1.markdown(f"**Crime Category:** {crime}")
            c2.markdown(f"**Bail Type:** {bail_type}")
            c3.markdown(f"**Outcome:** {badge}")

            st.markdown(
                f"**Cited IPC Sections:** `{ipc}` &nbsp;|&nbsp; "
                f"**Mapped BNS:** `{bns}` &nbsp;|&nbsp; "
                f"**Special Laws:** `{special}`"
            )
            st.markdown(f"**Judicial Reasoning Excerpt:** {excerpt}")


def render_results(response: dict[str, Any]) -> None:
    status = response.get("status")

    if status == "blocked":
        st.warning(response.get("message") or "Query blocked by ReasonCheck guardrails.")
        return

    if status == "no_match":
        retrieval = response.get("retrieval") or {}
        st.warning(response.get("message") or "No matching judgments were found in the indexed corpus.")
        relaxations = retrieval.get("suggested_relaxations") or []
        if relaxations:
            st.markdown("**Suggested ways to broaden your search:**")
            for item in relaxations:
                st.markdown(f"- {html.escape(str(item))}")
        return

    banner = response.get("statutory_banner")
    if banner:
        st.info(banner)

    st.markdown("#### Thematic Reasoning Summary")
    if status == "ok" and response.get("summary"):
        st.markdown(response["summary"])
    else:
        fallback_msg = response.get("message") or "AI synthesis is temporarily unavailable."
        st.info(f"{fallback_msg} Displaying the retrieved Case Reference Cards below.")

    retrieval = response.get("retrieval") or {}
    results = retrieval.get("results") or []
    if results:
        render_case_cards(results)


def render_footer() -> None:
    st.divider()
    st.caption(RESEARCH_DISCLAIMER)


def main() -> None:
    st.set_page_config(page_title="ReasonCheck — Bail Reasoning Analyser", layout="wide")

    if "query_input" not in st.session_state:
        st.session_state["query_input"] = ""
    if "run_trigger" not in st.session_state:
        st.session_state["run_trigger"] = False
    if "last_response" not in st.session_state:
        st.session_state["last_response"] = None

    render_welcome()
    filters = render_filters()
    render_starter_prompts()

    with st.form("query_form", clear_on_submit=False):
        query_text = st.text_input(
            "Ask a question about Indian bail reasoning",
            key="query_input",
            placeholder="e.g., What reasons do courts give when rejecting bail in narcotics cases?",
        )
        submitted = st.form_submit_button("Analyse Reasoning", type="primary")

    should_run = submitted or st.session_state.pop("run_trigger", False)
    if should_run:
        cleaned = (query_text or "").strip()
        if not cleaned:
            st.warning("Please enter a bail jurisprudence question or click a starter prompt above.")
        else:
            with st.spinner("Warming up legal index and analysing retrieved judgments..."):
                init_rag_resources()
                st.session_state["last_response"] = run_reasoncheck_query(
                    cleaned,
                    filters=filters,
                    k=6,
                )

    if st.session_state.get("last_response") is not None:
        render_results(st.session_state["last_response"])

    render_footer()


if __name__ == "__main__":
    main()
