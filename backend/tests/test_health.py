"""Tests for FastAPI startup, health endpoint, and OpenAPI docs."""

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_health_endpoint_returns_ok():
    settings = Settings(
        app_name="Notiva Test API",
        app_version="0.1.0",
        environment="test",
    )
    app = create_app(settings)

    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "app": "Notiva Test API",
        "version": "0.1.0",
        "environment": "test",
    }


def test_openapi_schema_and_docs_available():
    app = create_app(Settings())

    with TestClient(app) as client:
        schema_resp = client.get("/openapi.json")
        docs_resp = client.get("/docs")

    assert schema_resp.status_code == 200
    schema = schema_resp.json()
    assert schema["info"]["title"] == "Notiva API"
    assert "/health" in schema["paths"]
    assert docs_resp.status_code == 200
