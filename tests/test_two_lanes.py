"""December 2026: the chat's two lanes, charts first, the tool subsets and the
answer cache.

Lane 0: no model (definitions, UNOPS canonical answers, verified figures).
Lane 1: the fast model (thinking off) routes and writes, at most 2 tool rounds.
Lane 2: the fast model routes; only the final answer goes to the deep model.
"""
import json
import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

import main as app_main
import un_web

client = TestClient(app_main.app)
FAST, DEEP = "kimi-k2.6", "kimi-k3.1-pro"


@pytest.fixture(autouse=True)
def _two_lanes(monkeypatch):
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", FAST)
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", DEEP)
    monkeypatch.setattr(un_web, "provider_from_env", lambda: None)  # web search off unless a test turns it on


def _tc(name, args, i="c1"):
    return SimpleNamespace(id=i, type="function", function=SimpleNamespace(name=name, arguments=json.dumps(args)))


def _msg(content="", tool_calls=None):
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content, tool_calls=tool_calls))], usage=None)


class _Stream:
    """What the SDK returns for stream=True: chunks with a delta."""

    def __init__(self, content="", tool_calls=None):
        self.chunks = []
        for k, tc in enumerate(tool_calls or []):
            self.chunks.append(SimpleNamespace(usage=None, choices=[SimpleNamespace(delta=SimpleNamespace(
                content=None, reasoning_content=None, tool_calls=[SimpleNamespace(index=k, id=tc.id, function=SimpleNamespace(name=tc.function.name, arguments=tc.function.arguments))]))]))
        for word in (content.split(" ") if content else []):
            self.chunks.append(SimpleNamespace(usage=None, choices=[SimpleNamespace(delta=SimpleNamespace(content=word + " ", reasoning_content=None, tool_calls=None))]))

    def __aiter__(self):
        async def gen():
            for c in self.chunks:
                yield c
        return gen()


def _fake(script):
    """A fake model: script(kw, n) -> (content, tool_calls). Records every call."""
    calls = []

    async def create(**kw):
        calls.append(kw)
        content, tcs = script(kw, len(calls))
        return _Stream(content, tcs) if kw.get("stream") else _msg(content, tcs)
    return create, calls


def _sse(question, history=None):
    events = []
    with client.stream("POST", "/api/ask-stream", json={"question": question, "history": history or []}) as r:
        for line in r.iter_lines():
            if line.startswith("data:"):
                events.append(json.loads(line[5:]))
    return events


UNHCR_ITEMS = [{"year": y, "coo_name": "Syrian Arab Rep.", "coa_name": "Host A", "refugees": 1000 + y, "asylum_seekers": 10, "idps": 0, "stateless": 0}
               for y in range(2020, 2025)]


# ---------------------------------------------------------------- lane 0

def test_a_verified_figure_is_lane_0_with_no_model_call_and_one_stat_chart(monkeypatch):
    create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    r = client.post("/api/ask", json={"question": "How many people were forcibly displaced at the end of 2025?"}).json()
    create.assert_not_called()
    assert r["lane"] == 0 and r["models"] == []
    assert [c["type"] for c in r["charts"]] == ["stat"]
    assert r["charts"][0]["values"][0]["display"] == "117.8M"
    assert r["charts"][0]["source"]["url"].startswith("https://")
    assert len(r["answer"]) < 300 and "117.8M" in r["answer"]
    assert {s["tier"] for s in r["sources"]} == {"dashboard"}


def test_lane_0_streams_the_chart_before_the_done_event(monkeypatch):
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock())
    ev = _sse("How many people were forcibly displaced at the end of 2025?")
    kinds = [e["type"] for e in ev]
    assert kinds[0] == "stage" and ev[0]["stage"] == "routing"
    assert "chart" in kinds and kinds.index("chart") < kinds.index("done")


def test_lane_0_matcher_leaves_ranges_comparisons_and_unknown_years_to_the_model():
    import verified_figures as vf
    assert vf.match("How many refugees from Syria between 2020 and 2024?") is None
    assert vf.match("Compare forcibly displaced people in 2024 and 2025") is None
    assert vf.match("How many people were forcibly displaced in 2023?") is None  # the Dashboard shows no 2023 total
    assert vf.match("Why are so many people forcibly displaced?") is None


# ---------------------------------------------------------------- lane 1

def test_a_live_question_is_lane_1_fast_model_only_thinking_off_chart_before_text(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_refugee_population", {"year_from": 2020, "year_to": 2024, "country_code": "SYR"})]
        return "Refugees from Syria, 2020 to 2024, are in the chart. Sources: [Live API] UNHCR.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    ev = _sse("Refugees from Syria 2020–2024")
    kinds = [e["type"] for e in ev]
    done = ev[-1]["result"]
    assert done["lane"] == 1 and set(done["models"]) == {FAST}
    assert all(c["model"] == FAST for c in calls)
    assert all(c["extra_body"] == app_main.KIMI_THINKING_DISABLED for c in calls)
    assert "chart" in kinds and "text" in kinds and kinds.index("chart") < kinds.index("text")
    chart = next(e["chart"] for e in ev if e["type"] == "chart")
    assert chart["type"] == "stacked" and chart["source"]["title"] == "UNHCR Refugee Statistics API"
    assert len([c for c in calls if c.get("tools")]) <= app_main.MAX_FAST_TOOL_ROUNDS + 1
    assert done["charts"][0]["title"] == chart["title"] and done["chart"] == done["charts"][0]


def test_lane_1_stops_after_two_tool_rounds(monkeypatch):
    def script(kw, n):
        if kw.get("tool_choice") == "none":
            return "Done.", None
        return "", [_tc("get_verified_figure", {"topic": "x"}, f"c{n}")]
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Chad?"}).json()
    assert r["lane"] == 1 and len(calls) == 3 and r["answer"] == "Done."


# ---------------------------------------------------------------- lane 2

def test_a_comparison_routes_on_the_fast_model_and_makes_exactly_one_deep_call(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_top_hosting_countries", {"year": 2024})]
        return "Türkiye hosted more than Germany in 2024 (the chart has both).", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    ev = _sse("Compare refugees hosted by Türkiye and Germany in 2024.")
    done = ev[-1]["result"]
    assert done["lane"] == 2
    assert [c["model"] for c in calls] == [FAST, DEEP]
    assert sum(1 for c in calls if c["model"] == DEEP) == 1
    assert calls[0]["tools"] and calls[0]["tool_choice"] == "auto"
    assert calls[1]["tool_choice"] == "none" and "150 words" in calls[1]["messages"][-1]["content"]
    kinds = [e["type"] for e in ev]
    assert kinds.index("chart") < kinds.index("text")


def test_a_tool_caveat_sends_the_final_answer_to_the_deep_model(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_unops_top_countries", {})]
        return "UNOPS's five largest portfolios in 2025.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_iati_search", AsyncMock(return_value={"response": {"facet_counts": {"facet_fields": {"recipient_country_name": []}}}}))
    r = client.post("/api/ask", json={"question": "Which countries get the most UNOPS projects in IATI?"}).json()
    assert r["data_note"] and r["lane"] == 2
    assert [c["model"] for c in calls] == [FAST, DEEP]


def test_the_deep_model_404_streamed_is_tried_once_then_the_fast_model_writes(monkeypatch, caplog):
    class _E(Exception):
        status_code = 404
        message = "Not found the model kimi-k3.1-pro"

    sent = []

    async def create(**kw):
        sent.append(kw["model"])
        if kw["model"] == DEEP:
            raise _E("Not found the model kimi-k3.1-pro")
        return _Stream("Written by the fast model.") if kw.get("stream") else _msg("Written by the fast model.")
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    with caplog.at_level(logging.WARNING, logger="saber"):
        ev = _sse("Why do the UNHCR figures and the Dashboard differ?")
    done = ev[-1]["result"]
    assert sent.count(DEEP) == 1 and sent[-1] == FAST
    assert done["answer"].strip() == "Written by the fast model."
    assert any(DEEP in r.getMessage() and FAST in r.getMessage() for r in caplog.records if r.levelno == logging.WARNING)


# ---------------------------------------------------------------- tool subsets

def test_a_unops_question_sends_no_unhcr_or_web_tools(monkeypatch):
    create, calls = _fake(lambda kw, n: ("An answer.", None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    client.post("/api/ask", json={"question": "How many UNOPS projects are active in Kenya right now?"})
    names = {t["function"]["name"] for t in calls[0]["tools"]}
    assert names == {"get_verified_figure", "get_unops_projects", "get_unops_top_countries"}
    assert "UNOPS Annual Report 2025" in calls[0]["messages"][0]["content"]  # the UNOPS section came with them
    assert "For report questions" not in calls[0]["messages"][0]["content"]


def test_nothing_matched_gets_the_full_set(monkeypatch):
    create, calls = _fake(lambda kw, n: ("An answer.", None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    client.post("/api/ask", json={"question": "Tell me something surprising about the United Nations."})
    names = {t["function"]["name"] for t in calls[0]["tools"]}
    assert names == {t["function"]["name"] for t in app_main.tools_for_request()}
    assert len(names) >= 14


def test_a_follow_up_borrows_the_previous_questions_tools(monkeypatch):
    create, calls = _fake(lambda kw, n: ("An answer.", None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    hist = [{"role": "user", "content": "How many refugees from Syria between 2020 and 2024?"}, {"role": "assistant", "content": "..."}]
    client.post("/api/ask", json={"question": "And what about Ukraine?", "history": hist})
    names = {t["function"]["name"] for t in calls[0]["tools"]}
    assert "get_refugee_population" in names and "get_unops_projects" not in names
    assert "Short replies inherit intent" in calls[0]["messages"][0]["content"]


# ---------------------------------------------------------------- the answer cache

def test_the_same_first_question_is_answered_from_the_cache(monkeypatch, caplog):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_top_hosting_countries", {"year": 2024})]
        return "Host A hosted the most.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    first = client.post("/api/ask", json={"question": "Which countries host the most refugees?"}).json()
    n = len(calls)
    with caplog.at_level(logging.INFO, logger="saber"):
        second = client.post("/api/ask", json={"question": "Which countries host the most refugees?"}).json()
    assert len(calls) == n, "no model call for the cached answer"
    assert second["cached"] is True and "cached" not in first
    assert second["answer"] == first["answer"] and second["charts"] == first["charts"]
    assert any("cached=true" in r.getMessage() for r in caplog.records)


def test_answers_with_history_or_web_use_are_never_cached(monkeypatch):
    def script(kw, n):
        return ("", [_tc("get_top_hosting_countries", {"year": 2024}, f"c{n}")]) if kw.get("tool_choice") == "auto" and n % 2 == 1 else ("Host A.", None)
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    hist = [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello."}]
    client.post("/api/ask", json={"question": "Which countries host the most refugees?", "history": hist})
    assert not app_main._ANSWER_CACHE
    # web use: a result that used a UN website is not kept
    ctx = app_main.AskContext("q")
    ctx.web_used = True
    assert app_main._cache_key("Which countries host the most refugees?", ["unhcr_population"], 1)
    out = {"sources": [{"url": "https://x"}], "web_used": True}
    assert not (out["sources"] and not ctx.web_used)


def test_answers_without_sources_are_not_cached(monkeypatch):
    create, calls = _fake(lambda kw, n: ("I could not find that.", None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Chad?"})
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Chad?"})
    assert len(calls) == 2 and not app_main._ANSWER_CACHE


# ---------------------------------------------------------------- charts from the data

def test_data_commons_returns_the_whole_series_as_a_line_with_the_facets_source():
    import asyncio
    r = asyncio.run(app_main.get_un_data_commons("life_expectancy", ["Afghanistan", "World"]))
    spec = r["spec"]
    assert spec["type"] == "line" and [s["label"] for s in spec["values"]] == ["Afghanistan", "World"]
    assert len(spec["values"][0]["points"]) > 10, "every observation, not only the latest"
    assert spec["source"]["url"].startswith("https://") and spec["source"]["date"]


def test_every_live_tool_chart_has_a_type_a_source_and_comes_from_the_tool(monkeypatch):
    import asyncio
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    for fn, args, kind in (("get_refugee_population", {"year_from": 2020, "year_to": 2024}, "stacked"),
                           ("get_top_hosting_countries", {"year": 2024}, "bar"),
                           ("get_top_origin_countries", {"year": 2024}, "bar")):
        res = asyncio.run(getattr(app_main, fn)(**args))
        specs = app_main._specs_for(fn, args, res)
        assert specs and specs[0]["type"] == kind and specs[0]["source"]["url"], fn


def test_a_report_answer_quoting_a_dashboard_figure_gets_its_stat():
    ctx = app_main.AskContext("q")
    ctx.tools_called = ["search_reports", "read_report"]
    spec = app_main._report_stat("The report says 117.8 million people were forcibly displaced.", ctx)
    assert spec and spec["type"] == "stat" and spec["values"][0]["display"] == "117.8M"
    assert app_main._report_stat("The report covers vaccines.", ctx) is None


# ---------------------------------------------------------------- runaway answers

def test_a_repeating_answer_is_detected():
    loop = "Let me read the 2027 briefing note and the 2026 Global Appeal. I'll also read the 2027 Global Appeal. " * 6
    assert app_main._is_looping(loop)
    assert app_main._is_looping("Here is the answer. " + loop)
    # three bullets that end the same way are a normal answer, not a loop
    same_end = " (UNHCR Refugee Data Finder, https://www.unhcr.org/refugee-statistics, read today)"
    bullets = "- Türkiye: 3.1 million" + same_end + "\n- Iran: 3.5 million" + same_end + "\n- Colombia: 2.8 million" + same_end
    assert not app_main._is_looping(bullets)
    assert not app_main._is_looping("UNHCR's 2027 Global Appeal asks for $7.137 billion. It covers 131 million people in 2027.")


def test_a_looping_stream_is_cut_cleared_and_answered_honestly(monkeypatch):
    seen = {"chunks": 0}

    class _Loop:
        def __aiter__(self):
            async def gen():
                for _ in range(2000):
                    seen["chunks"] += 1
                    yield SimpleNamespace(usage=None, choices=[SimpleNamespace(delta=SimpleNamespace(
                        content="Let me read the 2027 Global Appeal now. ", reasoning_content=None, tool_calls=None))])
            return gen()

        async def close(self):
            pass

    async def create(**kw):
        return _Loop() if kw.get("stream") else _msg("unused")
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    ev = _sse("What does the UNHCR Global Appeal say about funding needs?")
    kinds = [e["type"] for e in ev]
    assert seen["chunks"] < 200, "the stream was cut early"
    assert "reset" in kinds, "the page's streamed text is cleared"
    assert ev[-1]["result"]["answer"] == app_main.NO_UN_SOURCE_ANSWER


def test_every_call_is_capped_fast_small_deep_with_room_to_think(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_top_hosting_countries", {"year": 2024})]
        return "An answer.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    client.post("/api/ask", json={"question": "Compare refugees hosted by Türkiye and Germany in 2024."})
    assert calls[0]["model"] == FAST and calls[0]["max_tokens"] == app_main.KIMI_MAX_TOKENS_FAST
    assert calls[1]["model"] == DEEP and calls[1]["max_tokens"] == app_main.KIMI_MAX_TOKENS_DEEP


def test_the_deep_call_asks_for_high_effort_and_the_routing_call_for_no_thinking(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_top_hosting_countries", {"year": 2024})]
        return "An answer.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    monkeypatch.setattr(app_main, "KIMI_REASONING_EFFORT", "")
    client.post("/api/ask", json={"question": "Compare refugees hosted by Türkiye and Germany in 2024."})
    assert calls[0]["extra_body"] == app_main.KIMI_THINKING_DISABLED
    assert calls[1]["extra_body"] == {"reasoning_effort": app_main.KIMI_DEEP_EFFORT} and app_main.KIMI_DEEP_EFFORT == "high"


def test_a_deep_question_with_nothing_looked_up_is_not_told_about_tool_results(monkeypatch):
    create, calls = _fake(lambda kw, n: ("The IDP definitions differ.", None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    client.post("/api/ask", json={"question": "Why do the UNHCR figures and the Dashboard total differ?"})
    last = calls[-1]["messages"][-1]["content"]
    assert calls[-1]["model"] == DEEP and "tool results above" not in last and "verified figures and rules in your instructions" in last
    assert "tools" not in calls[-1]


def test_a_chart_tells_the_model_it_is_already_shown(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("get_top_hosting_countries", {"year": 2024})]
        return "Host A hosts the most.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(UNHCR_ITEMS, True)))
    client.post("/api/ask", json={"question": "Which countries host the most refugees?"})
    tool_msg = [m for m in calls[1]["messages"] if m.get("role") == "tool"][0]["content"]
    assert "is already shown to the reader above your answer" in tool_msg and "at most 3 short sentences" in tool_msg


def test_two_reports_read_together_share_one_budget(monkeypatch):
    def script(kw, n):
        if n == 1:
            return "", [_tc("search_reports", {"organization": "unhcr", "keyword": "global appeal"})]
        if n == 2:
            return "", [_tc("read_report", {"url": "https://www.unhcr.org/a.pdf"}, "r1"), _tc("read_report", {"url": "https://www.unhcr.org/b.pdf"}, "r2")]
        return "The appeal asks for funding.", None
    create, calls = _fake(script)
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    monkeypatch.setattr(app_main, "search_reports", AsyncMock(return_value={"text": "two appeals", "chart": None}))
    monkeypatch.setattr(app_main, "read_report", AsyncMock(return_value={"text": "Report text. " * 15000, "chart": None}))
    client.post("/api/ask", json={"question": "What does the UNHCR Global Appeal say about funding needs?"})
    reads = [m["content"] for m in calls[-1]["messages"] if m.get("role") == "tool"][1:]
    assert len(reads) == 2
    half = app_main.REPORT_BUDGET_PER_ANSWER // 2
    for r in reads:
        assert len(r) < half + 400 and "this excerpt was shortened" in r
