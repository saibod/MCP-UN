from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_map_config_without_key_is_empty(monkeypatch):
    monkeypatch.delenv("CARTO_API_KEY", raising=False)
    r = client.get("/api/map-config")
    assert r.status_code == 200
    assert r.json() == {"carto_key": ""}


def test_map_config_reads_the_fly_secret(monkeypatch):
    monkeypatch.setenv("CARTO_API_KEY", "  test-carto-key  ")
    r = client.get("/api/map-config")
    assert r.json() == {"carto_key": "test-carto-key"}
