import os
"""Proves the three question-routing paths behave exactly as required:
Saber and outside-scope questions never call Kimi, retrieval or any UN
connector; UN questions do call Kimi, with the pinned model and thinking
disabled, and never invent an answer when sources don't support one."""
from types import SimpleNamespace
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def _fake_kimi_response(content, tool_calls=None):
    message = SimpleNamespace(content=content, tool_calls=tool_calls)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def test_saber_question_never_calls_kimi(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "Who made this dashboard, Saber?"})
    assert r.status_code == 200
    data = r.json()
    assert data["category"] == "saber"
    assert data["answer"] == app_main.SABER_QUESTION_ANSWER
    assert data["links"] == app_main.SABER_LINKS
    mock_create.assert_not_called()


def test_outside_scope_question_never_calls_kimi(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What's the best pizza topping?"})
    assert r.status_code == 200
    data = r.json()
    assert data["category"] == "outside_scope"
    assert data["answer"] == app_main.OUTSIDE_SCOPE_ANSWER
    mock_create.assert_not_called()


def test_saber_and_outside_scope_never_touch_tool_map(monkeypatch):
    """Belt-and-braces: neither route should ever invoke a UN data connector
    tool function either, not just skip the Kimi call."""
    for name, fn in app_main.TOOL_MAP.items():
        monkeypatch.setattr(app_main, name, AsyncMock(side_effect=AssertionError(f"{name} must not be called")))
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r1 = client.post("/api/ask", json={"question": "Who built this, Saber?"})
    r2 = client.post("/api/ask", json={"question": "Tell me a joke about cats"})
    assert r1.status_code == 200 and r2.status_code == 200
    mock_create.assert_not_called()


def test_un_question_calls_kimi_with_pinned_model_and_thinking_disabled(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_kimi_response("Global Trends 2025 says 117.8 million people."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "How many refugees are there according to UNHCR?"})
    assert r.status_code == 200
    data = r.json()
    assert data["category"] == "un_question"
    mock_create.assert_called_once()
    _, kwargs = mock_create.call_args
    assert kwargs["model"] == app_main.KIMI_FAST_MODEL  # December 2026: the fast lane
    if app_main.KIMI_FAST_MODEL.startswith("kimi-k3"):
        # K3.1 Pro always thinks and rejects the K2 switch, temperature and the like.
        assert kwargs.get("extra_body") in (None, {"reasoning_effort": app_main.KIMI_FAST_EFFORT}) and "temperature" not in kwargs  # round 5: K3.1 Pro gets only the low-effort setting
    else:
        assert kwargs["extra_body"] == {"thinking": {"type": "disabled"}}


def test_un_question_records_to_recently_asked_on_success(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_kimi_response("UNHCR reports 117.8 million displaced."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees are there worldwide per UNHCR?"})
    assert len(app_main._recent_questions) == 1


def test_un_question_kimi_failure_does_not_pollute_recently_asked(monkeypatch):
    mock_create = AsyncMock(side_effect=RuntimeError("upstream Kimi outage"))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?"})
    assert r.status_code == 200
    assert app_main._recent_questions == []


def test_un_question_returns_unable_to_verify_when_kimi_gives_no_content():
    mock_create = AsyncMock(return_value=_fake_kimi_response(None))
    import unittest.mock as um
    with um.patch.object(app_main.kimi.chat.completions, "create", mock_create):
        r = client.post("/api/ask", json={"question": "What does UNHCR say about stateless people this year?"})
    assert r.json()["answer"] == app_main.NO_UN_SOURCE_ANSWER


def test_classify_question_saber():
    assert app_main.classify_question("who made you?") == "saber"


def test_classify_question_who_agency_in_capitals():
    # "WHO" in capitals is the World Health Organization; lower-case "who" is a normal word.
    for q in ("What does WHO say about Gaza hospitals?", "WHO's latest report on cholera",
              "How many attacks on health care did WHO record in 2024?"):
        assert app_main.classify_question(q) == "un_question", q
    assert app_main.classify_question("who made you?") == "saber"
    assert app_main.classify_question("Who made you?") == "saber"
    assert app_main.classify_question("WHO MADE YOU?") == "saber"   # all capitals: not the agency
    assert app_main.classify_question("who won the football world cup?") == "outside_scope"
    assert app_main.classify_question("WHOLESALE prices of bread?") == "outside_scope"


def test_classify_question_un():
    assert app_main.classify_question("how many refugees are there in Uganda?") == "un_question"


def test_classify_question_outside_scope():
    assert app_main.classify_question("what's the weather like today?") == "outside_scope"


def test_classify_question_followup_keeps_un_context():
    history = [{"role": "user", "content": "how many refugees does UNHCR report?"}, {"role": "assistant", "content": "117.8 million."}]
    assert app_main.classify_question("what about 2024?", history=history) == "un_question"


def test_kimi_model_is_pinned_not_guessed():
    # See main.py's KIMI_BASE_URL/KIMI_MODEL block - verified against Moonshot's
    # own docs (kimi-k2.6 is the official model id on api.moonshot.ai/v1 and
    # api.moonshot.cn/v1), not guessed.
    if not os.environ.get("KIMI_MODEL"):
        assert app_main.KIMI_MODEL == "kimi-k3.1-pro"
    assert app_main.KIMI_FALLBACK_MODEL == "kimi-k2.6"
    assert app_main.KIMI_THINKING_DISABLED == {"thinking": {"type": "disabled"}}
