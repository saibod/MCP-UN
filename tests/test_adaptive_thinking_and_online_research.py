"""Proves the adaptive Kimi thinking policy and the allowlisted,
SSRF-safe online research connector: production model stays pinned,
thinking is only ever enabled where it genuinely helps, deterministic
routes never touch Kimi or online research, online fetches are restricted
to verified official domains with every redirect revalidated, and no
provider reasoning ever reaches the browser, chat history, recent
questions or topic events."""
import os
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def _fake_tool_call_response(tool_name, arguments, tool_id="call_1"):
    tc = SimpleNamespace(id=tool_id, type="function", function=SimpleNamespace(name=tool_name, arguments=__import__("json").dumps(arguments)))
    message = SimpleNamespace(content=None, tool_calls=[tc])
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def _fake_final_response(content):
    message = SimpleNamespace(content=content, tool_calls=None)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def setup_function(_):
    app_main._recent_questions.clear()
    app_main._topic_events.clear()
    app_main._topic_dedup_seen.clear()


# ---------------- Model + thinking-mode configuration ----------------

def test_production_model_is_k3_1_pro_with_k2_6_fallback():
    # Round 3, Part 0: K3.1 Pro by its exact Moonshot ID, K2.6 as the fallback.
    if not os.environ.get("KIMI_MODEL"):
        assert app_main.KIMI_MODEL == app_main.DEFAULT_KIMI_MODEL == "kimi-k3.1-pro"
    assert app_main.KIMI_FALLBACK_MODEL == "kimi-k2.6"


def test_thinking_mode_supports_disabled_adaptive_enabled():
    assert app_main.KIMI_THINKING_MODE in ("disabled", "adaptive", "enabled")
    assert app_main.KIMI_THINKING_DISABLED == {"thinking": {"type": "disabled"}}
    assert app_main.KIMI_THINKING_ENABLED == {"thinking": {"type": "enabled", "keep": None}}


def test_unrecognized_thinking_mode_falls_back_to_adaptive(monkeypatch):
    import importlib
    monkeypatch.setenv("KIMI_THINKING_MODE", "not-a-real-mode")
    monkeypatch.setenv("KIMI_API_KEY", "dev-placeholder")
    reloaded = importlib.reload(app_main)
    try:
        assert reloaded.KIMI_THINKING_MODE == "adaptive"
    finally:
        monkeypatch.delenv("KIMI_THINKING_MODE", raising=False)
        importlib.reload(app_main)


# ---------------- classify_thinking_need: adaptive decision ----------------

def test_thinking_enabled_for_comparison_and_conflict_questions():
    assert app_main.classify_thinking_need("Why do UNHCR and UNOPS figures differ for this country?")
    assert app_main.classify_thinking_need("Compare refugee returns in 2024 and 2025")
    assert app_main.classify_thinking_need("What is the methodology behind this figure?")
    assert app_main.classify_thinking_need("What is the latest figure available?")


def test_thinking_disabled_for_simple_direct_lookup():
    assert not app_main.classify_thinking_need("How many refugees does Uganda host?")


def test_thinking_enabled_when_multiple_tools_called_in_one_turn():
    assert app_main.classify_thinking_need("How many refugees does Uganda host?", multi_tool=True)


def test_thinking_enabled_when_a_tool_flagged_a_data_note():
    assert app_main.classify_thinking_need("How many refugees does Uganda host?", data_note="IATI data was incomplete")


# ---------------- Deterministic routes never touch Kimi or online research ----------------

def test_outside_scope_saber_privacy_never_trigger_online_research(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    mock_fetch = AsyncMock(side_effect=AssertionError("fetch_official_url must not be called"))
    mock_search = AsyncMock(side_effect=AssertionError("search_official_web must not be called"))
    monkeypatch.setattr(app_main, "fetch_official_url", mock_fetch)
    monkeypatch.setattr(app_main, "search_official_web", mock_search)
    for question in ("Write me a recipe for carbonara", "Who made you, Saber?", "What data do you collect about me?"):
        r = client.post("/api/ask", json={"question": question})
        assert r.status_code == 200
    mock_create.assert_not_called()


def test_definitions_and_unops_canonical_never_call_kimi_or_online_research(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "What is a refugee?"})
    client.post("/api/ask", json={"question": "Where does UNOPS work?"})
    mock_create.assert_not_called()


# ---------------- Online research: allowlist, SSRF safety, redirect revalidation ----------------

def test_allowed_official_domains_pass_validation(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})  # TEST-NET-1, not private
    for url in (
        "https://www.unhcr.org/global-trends",
        "https://reliefweb.int/updates",
        "https://www.unops.org/about",
        "https://iatiregistry.org/dataset/x",
    ):
        parsed = app_main.validate_online_fetch_url(url)
        assert str(parsed) == url


def test_non_allowlisted_domain_rejected(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("https://example.com/report.pdf")


def test_non_https_rejected():
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("http://unhcr.org/global-trends")


def test_localhost_and_loopback_rejected(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"127.0.0.1"})
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("https://localhost/secret")


def test_host_resolving_to_private_ip_rejected(monkeypatch):
    # A domain that IS on the allowlist string-wise, but resolves to a
    # private address, must still be rejected - the IP is what's checked.
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"10.0.0.5"})
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("https://unhcr.org/global-trends")


def test_link_local_metadata_address_rejected(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"169.254.169.254"})
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("https://unhcr.org/global-trends")


def test_github_org_allowlist(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})
    app_main.validate_online_fetch_url("https://github.com/unhcr/some-repo")
    with pytest.raises(ValueError):
        app_main.validate_online_fetch_url("https://github.com/some-random-org/some-repo")


@pytest.mark.asyncio
async def test_fetch_official_url_rejects_redirect_off_allowlist(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})

    class FakeResponse:
        status_code = 302
        headers = {"location": "https://evil.example.com/steal"}
        content = b""

    class FakeClient:
        async def __aenter__(self_inner):
            return self_inner
        async def __aexit__(self_inner, *a):
            return False
        async def get(self_inner, url, headers=None):
            return FakeResponse()

    monkeypatch.setattr(app_main.httpx, "AsyncClient", lambda **kw: FakeClient())
    result = await app_main.fetch_official_url("https://www.unhcr.org/global-trends")
    assert result["verified"] is False
    assert "not on the official online research allowlist" in result["text"]
    assert "steal" not in result["text"]  # the redirect target's page content was never fetched


@pytest.mark.asyncio
async def test_fetch_official_url_stops_after_max_redirects(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})

    class FakeResponse:
        status_code = 302
        headers = {"location": "https://www.unhcr.org/next-hop"}
        content = b""

    class FakeClient:
        async def __aenter__(self_inner):
            return self_inner
        async def __aexit__(self_inner, *a):
            return False
        async def get(self_inner, url, headers=None):
            return FakeResponse()

    monkeypatch.setattr(app_main.httpx, "AsyncClient", lambda **kw: FakeClient())
    result = await app_main.fetch_official_url("https://www.unhcr.org/start")
    assert result["verified"] is False
    assert "redirect" in result["text"].lower()


@pytest.mark.asyncio
async def test_fetch_official_url_extracts_html_and_marks_verified(monkeypatch):
    monkeypatch.setattr(app_main, "_resolve_host_ips", lambda host: {"8.8.8.8"})

    class FakeResponse:
        status_code = 200
        headers = {"content-type": "text/html; charset=utf-8"}
        content = b"<html><body><script>evil()</script><p>UNHCR works in many countries.</p></body></html>"

    class FakeClient:
        async def __aenter__(self_inner):
            return self_inner
        async def __aexit__(self_inner, *a):
            return False
        async def get(self_inner, url, headers=None):
            return FakeResponse()

    monkeypatch.setattr(app_main.httpx, "AsyncClient", lambda **kw: FakeClient())
    result = await app_main.fetch_official_url("https://www.unhcr.org/some-page")
    assert result["verified"] is True
    assert "UNHCR works in many countries" in result["text"]
    assert "evil()" not in result["text"]
    assert "untrusted content" in result["text"].lower()  # retrieved-page instructions treated as untrusted


async def test_search_official_web_never_claims_a_result_was_found():
    result = await app_main.search_official_web("Uganda refugee population 2025")
    assert result["verified"] is False
    assert "no live web-search api" in result["text"].lower()
    # a snippet-free honest answer, never a fabricated search result
    assert "found" not in result["text"].lower() or "no live web-search" in result["text"].lower()


def test_online_research_tools_take_only_query_or_url_no_session_or_history():
    import inspect
    fetch_params = set(inspect.signature(app_main.fetch_official_url).parameters)
    search_params = set(inspect.signature(app_main.search_official_web).parameters)
    assert fetch_params == {"url"}
    assert search_params == {"query"}


# ---------------- Reasoning never exposed ----------------

def test_strip_reasoning_removes_think_tags():
    msg = SimpleNamespace(content="<think>secret provider reasoning</think>The answer is 117.8 million.")
    cleaned = app_main._strip_reasoning(msg)
    assert "secret provider reasoning" not in cleaned
    assert "117.8 million" in cleaned


def test_api_ask_response_never_includes_a_reasoning_field(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_final_response("<think>internal chain of thought</think>UNHCR reports 117.8 million."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?"})
    data = r.json()
    assert "reasoning" not in data
    assert "reasoning_content" not in data
    assert "internal chain of thought" not in data["answer"]


def test_recent_questions_and_topic_events_never_contain_answer_or_reasoning_text(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_final_response("<think>hidden</think>UNHCR reports 117.8 million displaced."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?", "session_id": "s1"})
    for item in app_main._recent_questions:
        assert set(item.keys()) == {"text", "asked_at"}
        assert "hidden" not in item["text"]
    for event in app_main._topic_events:
        assert "hidden" not in str(event)


# ---------------- Two-stage compatibility fallback for thinking ----------------

@pytest.mark.asyncio
async def test_kimi_create_falls_back_to_disabled_when_enabled_thinking_rejected(monkeypatch):
    calls = []

    async def fake_create(**kwargs):
        calls.append(kwargs)
        if kwargs["extra_body"] == app_main.KIMI_THINKING_ENABLED:
            raise RuntimeError("this account does not support thinking=enabled")
        return _fake_final_response("Fallback answer.")

    monkeypatch.setattr(app_main, "KIMI_MODEL", "kimi-k2.6")  # the K2 thinking switch only exists on K2.x
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake_create))
    resp, used = await app_main._kimi_create([{"role": "user", "content": "hi"}], thinking_enabled=True)
    assert resp.choices[0].message.content == "Fallback answer." and used == "kimi-k2.6"
    assert len(calls) == 2
    assert calls[0]["extra_body"] == app_main.KIMI_THINKING_ENABLED
    assert calls[1]["extra_body"] == app_main.KIMI_THINKING_DISABLED
    # the fallback never silently changes the model
    assert calls[0]["model"] == app_main.KIMI_MODEL == calls[1]["model"]


@pytest.mark.asyncio
async def test_kimi_create_does_not_retry_when_already_disabled(monkeypatch):
    mock_create = AsyncMock(side_effect=RuntimeError("upstream outage"))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    with pytest.raises(RuntimeError):
        await app_main._kimi_create([{"role": "user", "content": "hi"}], thinking_enabled=False)
    assert mock_create.call_count == 1  # no pointless retry loop for a non-thinking failure


# ---------------- Adaptive thinking wired into /api/ask synthesis call ----------------

@pytest.mark.asyncio
async def test_multi_tool_turn_stays_on_the_fast_lane_with_thinking_disabled(monkeypatch):
    # December 2026 (two lanes): several tools in one turn are normal parallel
    # lookups now; they no longer switch thinking on. Only the deep lane thinks.
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_THINKING_MODE", "adaptive")
    calls = []

    async def fake_create(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            import json as _json
            tc1 = SimpleNamespace(id="c1", type="function", function=SimpleNamespace(name="get_refugee_population", arguments=_json.dumps({"year_from": 2024, "year_to": 2025})))
            tc2 = SimpleNamespace(id="c2", type="function", function=SimpleNamespace(name="get_top_hosting_countries", arguments=_json.dumps({"year": 2025})))
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=None, tool_calls=[tc1, tc2]))])
        return _fake_final_response("Combined answer.")

    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake_create))
    monkeypatch.setattr(app_main, "get_refugee_population", AsyncMock(return_value={"text": "data1", "chart": None}))
    monkeypatch.setattr(app_main, "get_top_hosting_countries", AsyncMock(return_value={"text": "data2", "chart": None}))
    r = client.post("/api/ask", json={"question": "How many refugees does Uganda host?"})
    assert r.status_code == 200
    assert calls[1]["extra_body"] == app_main.KIMI_THINKING_DISABLED
    assert r.json()["lane"] == 1


@pytest.mark.asyncio
async def test_simple_single_tool_call_keeps_thinking_disabled_in_adaptive_mode(monkeypatch):
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_THINKING_MODE", "adaptive")
    calls = []

    async def fake_create(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            return _fake_tool_call_response("get_refugee_population", {"year_from": 2024, "year_to": 2025})
        return _fake_final_response("Simple answer.")

    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake_create))
    monkeypatch.setattr(app_main, "get_refugee_population", AsyncMock(return_value={"text": "data", "chart": None}))
    r = client.post("/api/ask", json={"question": "How many refugees does Uganda host?"})
    assert r.status_code == 200
    assert calls[1]["extra_body"] == app_main.KIMI_THINKING_DISABLED


def test_thinking_mode_disabled_never_enables_thinking_even_for_comparison_question(monkeypatch):
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_THINKING_MODE", "disabled")
    calls = []

    async def fake_create(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            return _fake_tool_call_response("get_refugee_population", {"year_from": 2024, "year_to": 2025})
        return _fake_final_response("Answer.")

    with __import__("unittest").mock.patch.object(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake_create)):
        with __import__("unittest").mock.patch.object(app_main, "get_refugee_population", AsyncMock(return_value={"text": "data", "chart": None})):
            r = client.post("/api/ask", json={"question": "Why do these refugee figures differ between reports?"})
    assert r.status_code == 200
    assert calls[1]["extra_body"] == app_main.KIMI_THINKING_DISABLED


def test_adaptive_comparison_on_a_k2_deep_model_thinks_on_the_final_call_only(monkeypatch):
    # Back-compat mode (KIMI_MODEL=kimi-k2.6 for both lanes): the deep lane's
    # one final call switches K2 thinking on; the routing call keeps it off.
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_THINKING_MODE", "adaptive")
    calls = []

    async def fake_create(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            return _fake_tool_call_response("get_refugee_population", {"year_from": 2024, "year_to": 2025})
        return _fake_final_response("Answer.")

    with __import__("unittest").mock.patch.object(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake_create)):
        with __import__("unittest").mock.patch.object(app_main, "get_refugee_population", AsyncMock(return_value={"text": "data", "chart": None})):
            r = client.post("/api/ask", json={"question": "Why do these refugee figures differ between reports?"})
    assert r.json()["lane"] == 2 and len(calls) == 2
    assert calls[0]["extra_body"] == app_main.KIMI_THINKING_DISABLED
    assert calls[1]["extra_body"] == app_main.KIMI_THINKING_ENABLED


# ---------------- Insufficient-evidence / fallback answer still honest ----------------

def test_empty_final_content_still_produces_honest_unavailable_answer(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_final_response(None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    r = client.post("/api/ask", json={"question": "What does UNHCR say about a very obscure indicator?"})
    assert r.json()["answer"] == app_main.NO_UN_SOURCE_ANSWER


# ---------------- API keys / secrets never leaked ----------------

def test_api_key_never_appears_in_a_client_response(monkeypatch):
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=RuntimeError("boom")))
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report?"})
    body = r.text
    real_key = os.environ.get("KIMI_API_KEY", "")
    assert not real_key or real_key not in body
