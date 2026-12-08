"""Phase 1 unit tests for backend/src/statutory_mapper.py."""

from src.statutory_mapper import (
    build_transition_banner,
    extract_crpc_mappings,
    map_ipc_sections,
)


def test_ipc_to_bns_mappings() -> None:
    assert map_ipc_sections(["420", "120B"]) == "BNS 318(4), BNS 61"
    assert map_ipc_sections(["302", "34"]) == "BNS 103(1), BNS 3(5)"
    assert map_ipc_sections(["498A", "304B"]) == "BNS 85, BNS 80"


def test_blank_and_unmapped_sections_return_unknown() -> None:
    assert map_ipc_sections([]) == "Unknown"
    assert map_ipc_sections(["Unknown", ""]) == "Unknown"
    assert map_ipc_sections(["999Z"]) == "Unknown"


def test_crpc_regex_extraction() -> None:
    text = "Anticipatory bail under Section 438 CrPC and default bail u/s 167(2) Cr.P.C."
    mappings = extract_crpc_mappings(text)
    assert ("CrPC 438", "BNSS 482") in mappings
    assert ("CrPC 167(2)", "BNSS 187") in mappings


def test_transition_banner_flags_1_july_2024() -> None:
    banner = build_transition_banner(["498A"], "Section 439 CrPC bail application")
    assert banner is not None
    assert "1 July 2024" in banner
    assert "BNS 85" in banner
    assert "BNSS 483" in banner
    assert build_transition_banner(["Unknown"], "No statutory mention") is None
