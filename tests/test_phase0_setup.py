"""Phase 0 smoke tests for project structure, imports, and lightweight stack."""

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_required_files_exist() -> None:
    expected = [
        "Data/indian_bail_judgments.csv",
        "docs/architecture.md",
        "docs/implementation.md",
        "src/__init__.py",
        "src/ingest.py",
        "src/statutory_mapper.py",
        "src/retriever.py",
        "src/generator.py",
        "src/guardrails.py",
        "app.py",
        "requirements.txt",
        ".env.example",
        ".gitignore",
    ]
    for rel in expected:
        assert (ROOT / rel).exists(), f"Missing required path: {rel}"


def test_gitignore_hides_env() -> None:
    content = (ROOT / ".gitignore").read_text(encoding="utf-8")
    assert ".env" in content
    assert "!.env.example" in content
    assert ".venv/" in content
    assert "chroma_db/" in content


def test_lightweight_packages_installed_and_no_torch() -> None:
    for pkg in ("streamlit", "chromadb", "fastembed", "groq", "pandas", "dotenv"):
        assert importlib.util.find_spec(pkg) is not None, f"Package not installed: {pkg}"
    assert importlib.util.find_spec("torch") is None, "PyTorch must not be installed"
