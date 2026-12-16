import re
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.config import Settings
from app.db import get_db
from app.main import app


def test_health_contract_and_request_id(client: TestClient) -> None:
    request_id = "1234567890abcdef" * 2
    response = client.get("/api/health", headers={"X-Request-ID": request_id})
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok", "ai_provider": "mock-rules-v1"}
    assert response.headers["X-Request-ID"] == request_id

    response = client.get("/api/ready", headers={"X-Request-ID": "invalid"})
    assert response.status_code == 200
    assert re.fullmatch(r"[0-9a-f]{32}", response.headers["X-Request-ID"])


def test_database_outage_does_not_change_liveness(client: TestClient) -> None:
    class UnavailableDatabase:
        def execute(self, statement: object) -> None:
            raise OperationalError("SELECT 1", {}, ConnectionError())

    def unavailable_db() -> Iterator[UnavailableDatabase]:
        yield UnavailableDatabase()

    app.dependency_overrides[get_db] = unavailable_db
    try:
        assert client.get("/api/live").json() == {"status": "ok"}
        response = client.get("/api/ready")
        assert response.status_code == 503
        assert response.json() == {"status": "unavailable", "database": "unavailable"}
        assert client.get("/api/health").status_code == 503
    finally:
        del app.dependency_overrides[get_db]


def test_unexpected_error_retains_request_id() -> None:
    def failing_db() -> None:
        raise RuntimeError("Internal diagnostic")

    app.dependency_overrides[get_db] = failing_db
    try:
        client = TestClient(app, raise_server_exceptions=False)
        response = client.get("/api/ready")
        assert response.status_code == 500
        assert response.text == "Internal Server Error"
        assert re.fullmatch(r"[0-9a-f]{32}", response.headers["X-Request-ID"])
    finally:
        del app.dependency_overrides[get_db]


def test_production_requires_secure_session_cookie() -> None:
    settings = Settings(app_env="production", jwt_secret="a" * 32, cookie_secure=False)
    with pytest.raises(RuntimeError, match="COOKIE_SECURE"):
        settings.check()
