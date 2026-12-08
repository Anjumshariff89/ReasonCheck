"""Phase 0 verification tests for backend setup and health endpoint."""

import importlib.util
from pathlib import Path

from fastapi.testclient import TestClient

from app import app

BACKEND_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_ROOT.parent


def test_health_endpoint() -> None:
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "service": "ReasonCheck API"}

    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json() == {"status": "ok", "service": "ReasonCheck API"}


def test_no_heavy_ml_frameworks_installed() -> None:
    assert importlib.util.find_spec("torch") is None, "PyTorch must not be installed"
    assert importlib.util.find_spec("tensorflow") is None, "TensorFlow must not be installed"
    assert importlib.util.find_spec("sentence_transformers") is None, "sentence-transformers must not be installed"


def test_required_backend_packages_installed() -> None:
    for pkg in ("fastapi", "uvicorn", "pydantic", "fastembed", "supabase", "google.genai", "pandas", "openpyxl", "pyarrow", "dotenv"):
        assert importlib.util.find_spec(pkg) is not None, f"Missing package: {pkg}"


def test_env_and_gitignore_isolation() -> None:
    gitignore = (REPO_ROOT / ".gitignore").read_text(encoding="utf-8")
    assert ".env" in gitignore
    assert "!.env.example" in gitignore
    env_example = (BACKEND_ROOT / ".env.example").read_text(encoding="utf-8")
    for key in ("GEMINI_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
        assert key in env_example
