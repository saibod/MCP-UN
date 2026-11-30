"""Canonical legal/glossary definition routing: proves stable definition
questions (refugee, asylum seeker, IDP, stateless, non-refoulement, and the
refugee-vs-asylum-seeker distinction) are answered directly from the fixed
CANONICAL_DEFINITIONS registry - never touching Kimi or search_reports/
read_report - while genuine statistics/report questions that merely share a
keyword with a definition question still reach Kimi as normal."""
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def test_refugee_definition_matches_exact_required_text(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What does it mean to be a refugee?"})
    assert r.status_code == 200
    data = r.json()
    assert data["category"] == "un_question"
    assert data["tool_used"] is None
    mock_create.assert_not_called()
    assert data["answer"] == app_main.CANONICAL_DEFINITIONS["refugee"]["answer"]
    assert "1951 Refugee Convention" in data["answer"]
    assert data["links"] == [{"label": "UNHCR: The 1951 Refugee Convention", "url": app_main.UNHCR_1951_CONVENTION_URL}]


def test_refugee_definition_recorded_to_recently_asked(monkeypatch):
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock())
    client.post("/api/ask", json={"question": "What is a refugee?"})
    assert len(app_main._recent_questions) == 1


def test_asylum_seeker_definition_never_calls_kimi(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What is an asylum seeker?"})
    assert r.json()["category"] == "un_question"
    mock_create.assert_not_called()
    assert app_main.UNHCR_ASYLUM_SEEKERS_URL in [l["url"] for l in r.json()["links"]]


def test_internally_displaced_person_definition(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What is an internally displaced person?"})
    mock_create.assert_not_called()
    assert app_main.UNHCR_IDP_URL in [l["url"] for l in r.json()["links"]]


def test_stateless_definition(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What does stateless mean?"})
    mock_create.assert_not_called()
    assert app_main.UNHCR_GLOSSARY_URL in [l["url"] for l in r.json()["links"]]


def test_non_refoulement_definition(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What is non-refoulement?"})
    mock_create.assert_not_called()
    assert "1951 Refugee Convention" in r.json()["answer"]


def test_refugee_vs_asylum_seeker_difference(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What is the difference between a refugee and an asylum seeker?"})
    mock_create.assert_not_called()
    urls = [l["url"] for l in r.json()["links"]]
    assert app_main.UNHCR_ASYLUM_SEEKERS_URL in urls
    assert app_main.UNHCR_1951_CONVENTION_URL in urls


def test_statistics_question_sharing_a_definition_keyword_still_calls_kimi(monkeypatch):
    """'What is the refugee population in Uganda?' contains 'what is' and
    'refugee' - the same words a definition question uses - but it must
    still reach Kimi/the normal tool-calling flow, not the canonical
    definition short-circuit, since it's asking for a number, not a
    definition."""
    mock_create = AsyncMock(return_value=_fake_ok_response())
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "What is the refugee population in Uganda?"})
    mock_create.assert_called_once()


def test_report_commentary_question_sharing_a_topic_word_still_calls_kimi(monkeypatch):
    """A failed/empty annual report search must not be a prerequisite for a
    definition answer, but conversely a genuine report/commentary question
    that happens to share a topic word with a definition ('stateless') must
    not be hijacked into the canonical short-circuit either."""
    mock_create = AsyncMock(return_value=_fake_ok_response())
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "What does UNHCR say about stateless people this year?"})
    mock_create.assert_called_once()


def test_match_canonical_definition_direct():
    assert app_main.match_canonical_definition("What is a refugee?") == "refugee"
    assert app_main.match_canonical_definition("What is an asylum seeker?") == "asylum_seeker"
    assert app_main.match_canonical_definition("What is an internally displaced person?") == "internally_displaced_person"
    assert app_main.match_canonical_definition("What does stateless mean?") == "stateless"
    assert app_main.match_canonical_definition("What is non-refoulement?") == "non_refoulement"
    assert app_main.match_canonical_definition(
        "What is the difference between a refugee and an asylum seeker?"
    ) == "refugee_vs_asylum_seeker"
    assert app_main.match_canonical_definition("What is the refugee population in Uganda?") is None
    assert app_main.match_canonical_definition("How many refugees are there in 2025?") is None


def _fake_ok_response():
    from types import SimpleNamespace
    message = SimpleNamespace(content="Some answer.", tool_calls=None)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])
