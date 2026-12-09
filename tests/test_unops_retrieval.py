"""UNOPS report-first retrieval: proves broad, organization-wide UNOPS
questions are answered directly from UNOPS's verified 2025 reporting -
never from a live IATI facet query, which is a supporting source for
project-level exploration only - and that an empty/failed IATI request
auto-falls-back to that same verified reporting without ever asking the
visitor which fallback route to use."""
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def _fake_tool_call_response(tool_name, arguments):
    tc = SimpleNamespace(id="call_1", type="function", function=SimpleNamespace(name=tool_name, arguments=json.dumps(arguments)))
    message = SimpleNamespace(content=None, tool_calls=[tc])
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def _fake_final_response(content):
    message = SimpleNamespace(content=content, tool_calls=None)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


BROAD_QUESTIONS = {
    "presence": "Where does UNOPS work?",
    "most_active": "Where is UNOPS most active?",
    "what_it_does": "What does UNOPS do?",
    "sectors": "What sectors does UNOPS work in?",
    "portfolio_size": "How large is the UNOPS portfolio?",
    "local_investment": "Does UNOPS invest in local communities?",
}


def test_all_six_broad_questions_bypass_kimi_and_iati(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    mock_iati = AsyncMock()
    monkeypatch.setattr(app_main, "_iati_search", mock_iati)
    for key, question in BROAD_QUESTIONS.items():
        r = client.post("/api/ask", json={"question": question})
        assert r.status_code == 200
        data = r.json()
        assert data["tool_used"] is None, f"{question!r} should never call a tool"
        assert data["category"] == "un_question"
        assert data["links"], f"{question!r} must carry at least one official source link"
    mock_create.assert_not_called()
    mock_iati.assert_not_called()


def test_most_active_answer_contains_the_official_2025_ranking(monkeypatch):
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock())
    r = client.post("/api/ask", json={"question": "Where is UNOPS most active?"})
    answer = r.json()["answer"]
    for country in app_main.UNOPS_TOP_COUNTRIES_2025:
        assert country in answer


def test_what_it_does_cites_an_official_unops_source(monkeypatch):
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock())
    r = client.post("/api/ask", json={"question": "What does UNOPS do?"})
    data = r.json()
    urls = [l["url"] for l in data["links"]]
    assert any("unops.org" in u for u in urls)


def test_narrow_country_question_is_not_hijacked_by_the_broad_registry(monkeypatch):
    """'How many UNOPS projects are in Kenya' shares words with the broad
    registry but must still reach Kimi/the normal tool-calling flow, since
    it's asking about a specific country, not the organization overall."""
    mock_create = AsyncMock(return_value=_fake_final_response("Some project-level answer."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many UNOPS projects are in Kenya?"})
    mock_create.assert_called_once()


def test_match_unops_canonical_question_direct():
    assert app_main.match_unops_canonical_question("Where does UNOPS work?") == "presence"
    assert app_main.match_unops_canonical_question("Where is UNOPS most active?") == "most_active"
    assert app_main.match_unops_canonical_question("What does UNOPS do?") == "what_it_does"
    assert app_main.match_unops_canonical_question("What sectors does UNOPS work in?") == "sectors"
    assert app_main.match_unops_canonical_question("How large is the UNOPS portfolio?") == "portfolio_size"
    assert app_main.match_unops_canonical_question("Does UNOPS invest in local communities?") == "local_investment"
    assert app_main.match_unops_canonical_question("How many UNOPS projects are in Kenya?") is None
    assert app_main.match_unops_canonical_question("What is the status of UNOPS project X in Yemen?") is None


class TestUnopsTopCountriesFallback:
    async def _empty_facet(self, *a, **k):
        return {"response": {"facet_counts": {"facet_fields": {"recipient_country_name": []}}}}

    async def test_empty_facet_falls_back_to_verified_ranking(self):
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=self._empty_facet)):
            result = await app_main.get_unops_top_countries()
        for country in app_main.UNOPS_TOP_COUNTRIES_2025:
            assert country in result["text"]
        assert result.get("data_note")
        assert result["chart"] is None  # never fabricates chart data it doesn't have

    async def test_iati_timeout_falls_back_to_verified_ranking(self):
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=httpx.ConnectTimeout("timeout"))):
            result = await app_main.get_unops_top_countries()
        for country in app_main.UNOPS_TOP_COUNTRIES_2025:
            assert country in result["text"]

    async def test_iati_http_error_falls_back_to_verified_ranking(self):
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=httpx.ConnectError("refused"))):
            result = await app_main.get_unops_top_countries()
        assert app_main.UNOPS_TOP_COUNTRIES_2025[0] in result["text"]

    async def test_sector_scoped_empty_facet_does_not_fabricate_a_ranking(self):
        """No verified official sector-specific ranking exists to fall back
        to - the tool must say so plainly rather than presenting the
        global 2025 ranking as if it were health-sector-specific."""
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=self._empty_facet)):
            result = await app_main.get_unops_top_countries(sector="health")
        for country in app_main.UNOPS_TOP_COUNTRIES_2025:
            assert country not in result["text"]
        assert "not" in result["text"].lower() or "no official" in result["text"].lower()

    async def test_live_iati_data_is_used_when_available(self):
        async def fake_facet(*a, **k):
            return {"response": {"facet_counts": {"facet_fields": {"recipient_country_name": ["Kenya", 5, "Chad", 3]}}}}
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=fake_facet)):
            result = await app_main.get_unops_top_countries()
        assert "Kenya" in result["text"]
        assert "live IATI data" in result["text"]
        assert not result.get("data_note")


class TestUnopsProjectsFailureHandling:
    async def test_iati_failure_returns_official_source_fallback_not_a_raw_error(self):
        with patch.object(app_main, "_iati_search", AsyncMock(side_effect=httpx.ConnectTimeout("timeout"))):
            result = await app_main.get_unops_projects(country_code="KEN")
        assert "unops.org" in result["text"]
        assert "ConnectTimeout" not in result["text"]  # no raw exception text leaked


def test_data_note_propagates_from_tool_result_to_final_api_response(monkeypatch):
    """End-to-end through the real Kimi tool-calling loop (mocked Kimi
    responses, real get_unops_top_countries call with mocked IATI failure)
    - proves the plumbing that carries a tool's data_note through to the
    final /api/ask JSON response actually works, not just the tool
    function in isolation."""
    mock_create = AsyncMock(side_effect=[
        _fake_tool_call_response("get_unops_top_countries", {}),
        _fake_final_response("UNOPS's five largest 2025 portfolios were Myanmar, Afghanistan, the State of Palestine, Ethiopia and Yemen."),
    ])
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)

    async def empty_facet(*a, **k):
        return {"response": {"facet_counts": {"facet_fields": {"recipient_country_name": []}}}}
    monkeypatch.setattr(app_main, "_iati_search", AsyncMock(side_effect=empty_facet))

    r = client.post("/api/ask", json={"question": "Rank countries by number of UNOPS projects using IATI"})
    data = r.json()
    assert data["tool_used"] == "get_unops_top_countries"
    assert data["data_note"]
    assert "iati" in data["data_note"].lower()


async def test_read_report_extracts_html_pages_not_just_pdfs(monkeypatch):
    """The official FAQ/About/Impact pages are plain HTML, not PDFs -
    read_report must be able to extract them, not refuse anything that
    isn't a PDF outright."""
    class FakeResponse:
        def __init__(self):
            self.headers = {"content-type": "text/html; charset=utf-8"}
        def raise_for_status(self):
            pass
        async def aiter_bytes(self):
            yield b"<html><body><script>evil()</script><h1>Hello</h1><p>UNOPS works in many countries.</p></body></html>"

    class FakeStream:
        async def __aenter__(self_inner):
            return FakeResponse()
        async def __aexit__(self_inner, *a):
            return False

    class FakeClient:
        async def __aenter__(self_inner):
            return self_inner
        async def __aexit__(self_inner, *a):
            return False
        def stream(self_inner, method, url, headers=None):
            return FakeStream()

    monkeypatch.setattr(app_main.httpx, "AsyncClient", lambda **kw: FakeClient())
    # read_report saves a successful read to the real reports_cache/ dir as
    # a side effect - stub that out so this test can't leave stray files
    # behind in the repo.
    monkeypatch.setattr(app_main, "_save_cached_report", lambda *a, **kw: None)
    result = await app_main.read_report("https://www.unops.org/some-official-page")
    assert "UNOPS works in many countries" in result["text"]
    assert "evil()" not in result["text"]  # script content stripped, not extracted as page text


def test_kimi_model_still_pinned_for_unops_flow(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_final_response("Some answer."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many UNOPS projects are active in Kenya right now?"})
    _, kwargs = mock_create.call_args
    assert kwargs["model"] == app_main.KIMI_FAST_MODEL  # December 2026: the fast lane (K2.6) routes and writes
    assert "temperature" not in kwargs


def test_no_raw_tool_names_or_underscores_in_canonical_unops_answers():
    for key, answer in app_main.UNOPS_CANONICAL_ANSWERS.items():
        text = answer["answer"]
        assert "get_unops" not in text
        assert "_" not in text
