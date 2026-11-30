"""Proves Chat and Dashboard get independent anonymous activity estimates
(no random numbers, no cross-surface bleed) sharing the same mechanism."""
import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def test_default_surface_is_chat():
    r = client.get("/api/active-estimate?session_id=abc")
    assert r.json()["surface"] == "chat"


def test_dashboard_and_chat_surfaces_are_independent():
    client.get("/api/active-estimate?surface=chat&session_id=chat-visitor-1")
    r_dash = client.get("/api/active-estimate?surface=dashboard")
    assert r_dash.json()["count"] == 0  # the chat-only visitor doesn't count toward dashboard

    client.get("/api/active-estimate?surface=dashboard&session_id=dash-visitor-1")
    client.get("/api/active-estimate?surface=dashboard&session_id=dash-visitor-2")
    r_dash2 = client.get("/api/active-estimate?surface=dashboard")
    assert r_dash2.json()["count"] == 2

    r_chat = client.get("/api/active-estimate?surface=chat")
    assert r_chat.json()["count"] == 1  # unaffected by the dashboard visitors


def test_same_session_id_deduped_across_polls():
    for _ in range(5):
        client.get("/api/active-estimate?surface=dashboard&session_id=same-visitor")
    r = client.get("/api/active-estimate?surface=dashboard")
    assert r.json()["count"] == 1


def test_unknown_surface_falls_back_to_chat():
    r = client.get("/api/active-estimate?surface=not-a-real-surface&session_id=x")
    assert r.json()["surface"] == "chat"


def test_expiry_window_is_60_to_90_seconds():
    assert 60 <= app_main.ACTIVE_WINDOW_SECONDS <= 90


def test_ask_endpoint_touches_chat_surface_only(monkeypatch):
    from unittest.mock import AsyncMock
    from types import SimpleNamespace
    mock_create = AsyncMock(return_value=SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="117.8 million.", tool_calls=None))]
    ))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees per UNHCR?", "session_id": "ask-visitor"})
    assert client.get("/api/active-estimate?surface=chat").json()["count"] == 1
    assert client.get("/api/active-estimate?surface=dashboard").json()["count"] == 0
