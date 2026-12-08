"""Phase 8 API & OpenAPI/Swagger schema tests for FastAPI backend."""

from fastapi.testclient import TestClient

from app import app


def test_openapi_swagger_schema_valid() -> None:
    client = TestClient(app)
    resp = client.get("/openapi.json")
    assert resp.status_code == 200
    spec = resp.json()
    assert "/health" in spec["paths"]
    assert "/api/retrieve" in spec["paths"]
    assert "/api/analyze" in spec["paths"]

    docs_resp = client.get("/docs")
    assert docs_resp.status_code == 200


def test_analyze_rejects_empty_query_with_422() -> None:
    client = TestClient(app)
    resp = client.post("/api/analyze", json={"query": ""})
    assert resp.status_code == 422


def test_health_endpoint_returns_ok() -> None:
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_analyze_returns_json_with_cors_on_supabase_api_error(monkeypatch) -> None:
    from postgrest.exceptions import APIError as PostgrestAPIError

    def _raise_api_error(*args, **kwargs):
        raise PostgrestAPIError({"message": "Invalid API key"})

    monkeypatch.setattr("app.retrieve_judgments", _raise_api_error)
    client = TestClient(app)
    resp = client.post(
        "/api/analyze",
        headers={"Origin": "https://reasoncheck.vercel.app"},
        json={"query": "What reasons do courts give when rejecting bail in narcotics cases?"},
    )
    assert resp.status_code == 503
    assert resp.headers.get("access-control-allow-origin") == "*"
    body = resp.json()
    assert body["status"] == "error"
    assert "Invalid API key" in body["no_match_message"]
