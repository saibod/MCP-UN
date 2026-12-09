"""Proves the dashboard's own data-sources/capabilities questions ('what
kind of data do you have and use') and visitor-privacy questions ('what data
do you collect about me') are each routed to their own intent - never to
outside_scope, never to each other, and never sent to Kimi."""
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)

DATA_SOURCES_QUESTIONS = [
    "what kind of data do you have and use",
    "where do your numbers come from",
    "are you using live APIs",
    "what reports can you read",
    "what can i ask you",
    "how recent is your data",
    "do you use iati",
    "what happens when an api is down",
    "what kind of data do you have?",
    "what data do you use?",
    "where does your data come from?",
    "what sources do you use?",
    "do you use live data?",
    "which APIs do you connect to?",
    "are these numbers live?",
    "how reliable is the data?",
    "do you use UN reports or APIs?",
    "how do you choose between a report and an API?",
    "can you research official UN websites?",
    "which organizations are covered?",
]

PRIVACY_QUESTIONS = [
    "what data do you collect about me",
    "do you save my questions",
    "do you store my questions",
    "do you track me",
    "what do you know about me",
]


def test_all_data_sources_questions_route_to_data_sources_intent():
    for q in DATA_SOURCES_QUESTIONS:
        assert app_main.classify_question(q) == "data_sources", q


def test_all_privacy_questions_route_to_privacy_intent():
    for q in PRIVACY_QUESTIONS:
        assert app_main.classify_question(q) == "privacy", q


def test_outside_scope_still_rejects_genuinely_unrelated_questions():
    assert app_main.classify_question("write me a recipe for carbonara") == "outside_scope"


def test_data_sources_question_never_gets_outside_scope_answer(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    for q in DATA_SOURCES_QUESTIONS:
        r = client.post("/api/ask", json={"question": q})
        assert r.status_code == 200
        data = r.json()
        assert data["category"] == "data_sources", q
        assert data["answer"] != app_main.OUTSIDE_SCOPE_ANSWER, q
    mock_create.assert_not_called()


def test_exact_reported_bug_question_returns_source_explanation():
    """The literal question from the bug report - this must not regress."""
    r = client.post("/api/ask", json={"question": "what kind of data do you have and use"})
    data = r.json()
    assert data["category"] == "data_sources"
    assert data["answer"] != app_main.OUTSIDE_SCOPE_ANSWER
    assert "outside my UN lane" not in data["answer"]


def test_data_sources_answer_has_unhcr_and_unops_links():
    r = client.post("/api/ask", json={"question": "what kind of data do you have and use"})
    urls = [l["url"] for l in r.json()["links"]]
    assert any("unhcr.org" in u for u in urls)
    assert any("unops.org" in u for u in urls)


def test_data_sources_answer_explains_reports_first_apis_supporting():
    answer = app_main.DATA_SOURCES_ANSWER.lower()
    assert "report" in answer and "api" in answer
    assert "annual" in answer or "reports come first" in answer


def test_data_sources_answer_does_not_claim_all_displaced_people_are_refugees():
    answer = app_main.DATA_SOURCES_ANSWER.lower()
    assert "asylum seeker" in answer
    assert "internally displaced" in answer
    assert "stateless" in answer


def test_data_sources_and_privacy_answers_have_no_raw_tool_names_or_underscores():
    for text in (app_main.DATA_SOURCES_ANSWER, app_main.PRIVACY_ANSWER):
        assert "_" not in text
        assert "get_unops" not in text
        assert "get_refugee" not in text
        assert "/api/" not in text


def test_privacy_question_never_calls_kimi_and_is_distinct_from_data_sources(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "what data do you collect about me"})
    data = r.json()
    assert data["category"] == "privacy"
    assert data["answer"] == app_main.PRIVACY_ANSWER
    assert data["answer"] != app_main.DATA_SOURCES_ANSWER
    mock_create.assert_not_called()


def test_privacy_question_answer_does_not_overclaim_no_data_collected():
    """The privacy answer must describe the actual implementation (an
    in-memory recent-questions list, a localStorage session id) rather than
    falsely claiming nothing at all is collected."""
    answer = app_main.PRIVACY_ANSWER.lower()
    assert "localstorage" in answer
    assert "kimi" in answer


def test_kimi_model_still_pinned_and_thinking_disabled_after_new_intents(monkeypatch):
    from types import SimpleNamespace
    mock_create = AsyncMock(return_value=SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="Some answer.", tool_calls=None))]
    ))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?"})
    _, kwargs = mock_create.call_args
    assert kwargs["model"] == app_main.KIMI_FAST_MODEL  # December 2026: the fast lane (K2.6) routes and writes
    assert "temperature" not in kwargs
    if app_main.KIMI_FAST_MODEL.startswith("kimi-k2"):
        assert kwargs["extra_body"] == {"thinking": {"type": "disabled"}}
    else:
        assert kwargs.get("extra_body") in (None, {"reasoning_effort": app_main.KIMI_FAST_EFFORT})  # K3.1 Pro: no K2 thinking switch, only the round 5 low effort


def test_data_sources_question_not_recorded_to_public_recently_asked(monkeypatch):
    app_main._recent_questions.clear()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock())
    client.post("/api/ask", json={"question": "what kind of data do you have and use"})
    assert app_main._recent_questions == []
