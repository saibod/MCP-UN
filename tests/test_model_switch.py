"""Part 0.4: the K3.1 Pro default, the override, and the one-time fallback."""
import json
import logging
import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)
ROOT = Path(__file__).resolve().parents[1]


def _models_with_env(**env):
    e = {k: v for k, v in os.environ.items() if k not in ("KIMI_MODEL", "KIMI_FAST_MODEL", "KIMI_DEEP_MODEL")}
    e.update(env)
    out = subprocess.run([sys.executable, "-c", "import main; print(main.KIMI_FAST_MODEL, main.KIMI_DEEP_MODEL)"], cwd=ROOT, env=e,
                         capture_output=True, text=True, timeout=60)
    return tuple(out.stdout.strip().splitlines()[-1].split())


def _model_with_env(**env):
    e = {k: v for k, v in os.environ.items() if k != "KIMI_MODEL"}
    e.update(env)
    out = subprocess.run([sys.executable, "-c", "import main; print(main.KIMI_MODEL)"], cwd=ROOT, env=e,
                         capture_output=True, text=True, timeout=60)
    return out.stdout.strip().splitlines()[-1]


def test_unset_env_sends_the_confirmed_k3_1_pro_id():
    assert _model_with_env() == "kimi-k3.1-pro"


def test_env_override_is_sent():
    assert _model_with_env(KIMI_MODEL="kimi-k2.6") == "kimi-k2.6"


def test_a_normal_question_is_sent_to_the_fast_model(monkeypatch):
    create = AsyncMock(return_value=SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="Hi.", tool_calls=None))], usage=None))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Uganda?"})
    assert r.json()["model"] == app_main.KIMI_FAST_MODEL and r.json()["lane"] == 1
    assert create.call_args.kwargs["model"] == app_main.KIMI_FAST_MODEL
    assert "temperature" not in create.call_args.kwargs


def test_two_lane_defaults_and_back_compat():
    assert _models_with_env() == ("kimi-k2.6", "kimi-k3.1-pro")
    assert _models_with_env(KIMI_MODEL="kimi-k3.1-pro") == ("kimi-k3.1-pro", "kimi-k3.1-pro")  # KIMI_MODEL alone: both lanes
    assert _models_with_env(KIMI_MODEL="kimi-k3.1-pro", KIMI_FAST_MODEL="kimi-k2.6") == ("kimi-k2.6", "kimi-k3.1-pro")
    assert _models_with_env(KIMI_DEEP_MODEL="kimi-k3") == ("kimi-k2.6", "kimi-k3")


class _ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status_code = status
        self.message = message


def test_deep_model_not_found_the_fast_model_writes_and_warns(monkeypatch, caplog):
    sent = []

    async def fake(**kw):
        sent.append(kw["model"])
        if kw["model"] == "kimi-k3.1-pro":
            raise _ApiError(404, "Not found the model kimi-k3.1-pro or Permission denied")
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="Answer from the backup.", tool_calls=None))], usage=None)

    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k2.6")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k3.1-pro")
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake))
    with caplog.at_level(logging.WARNING, logger="saber"):
        r = client.post("/api/ask", json={"question": "Compare the refugees hosted by Chad and Uganda."})
    # routing on the fast model, one deep attempt (404), then the fast model writes
    assert sent == ["kimi-k2.6", "kimi-k3.1-pro", "kimi-k2.6"]
    assert r.json()["lane"] == 2
    assert r.json()["answer"] == "Answer from the backup."
    assert r.json()["model"] == "kimi-k2.6"
    warn = [rec.getMessage() for rec in caplog.records if rec.levelno == logging.WARNING]
    assert any("kimi-k3.1-pro" in m and "kimi-k2.6" in m for m in warn), warn


def test_401_is_not_a_model_problem_no_fallback(monkeypatch):
    create = AsyncMock(side_effect=_ApiError(401, "Invalid Authentication"))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", create)
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Chad?"})
    assert create.call_count == 1
    assert "didn't answer" in r.json()["answer"]


def test_429_and_timeouts_are_not_model_problems():
    assert not app_main._is_model_problem(_ApiError(429, "rate limit"))
    assert not app_main._is_model_problem(TimeoutError("timed out"))
    assert app_main._is_model_problem(_ApiError(400, "invalid temperature: only 1 is allowed for this model"))


def test_reasoning_is_kept_out_of_the_answer_and_replayed_for_k3(monkeypatch):
    calls = []

    async def fake(**kw):
        calls.append(kw)
        if len(calls) == 1:
            tc = SimpleNamespace(id="c1", type="function", function=SimpleNamespace(name="get_verified_figure", arguments=json.dumps({"topic": "forcibly displaced 2025"})))
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[tc], reasoning_content="thinking about it"))], usage=None)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="117.8 million at end-2025.", tool_calls=None, reasoning_content="more thoughts"))], usage=None)

    # A K3 model in a tool loop gets its reasoning back (back-compat: KIMI_MODEL=kimi-k3.1-pro for both lanes).
    monkeypatch.setattr(app_main, "KIMI_FAST_MODEL", "kimi-k3.1-pro")
    monkeypatch.setattr(app_main, "KIMI_DEEP_MODEL", "kimi-k3.1-pro")
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake))
    r = client.post("/api/ask", json={"question": "What does the Dashboard say about forced displacement?"}).json()
    assert r["answer"] == "117.8 million at end-2025."
    assert "thought" not in r["answer"]
    replayed = [m for m in calls[1]["messages"] if m.get("role") == "assistant" and m.get("tool_calls")]
    assert replayed and replayed[0]["reasoning_content"] == "thinking about it"
    assert [s["tier"] for s in r["sources"]] and all(s["tier"] == "dashboard" for s in r["sources"])


def test_out_of_tool_rounds_the_final_call_keeps_tools_with_choice_none_and_asks_for_the_answer(monkeypatch):
    calls = []

    async def fake(**kw):
        calls.append(kw)
        if kw.get("tool_choice") == "none":
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="UNOPS runs 3 health projects in Ukraine.", tool_calls=None))], usage=None)
        tc = SimpleNamespace(id=f"c{len(calls)}", type="function", function=SimpleNamespace(name="get_verified_figure", arguments=json.dumps({"topic": "x"})))
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="", tool_calls=[tc]))], usage=None)

    monkeypatch.setattr(app_main.kimi.chat.completions, "create", AsyncMock(side_effect=fake))
    r = client.post("/api/ask", json={"question": "How many refugees does UNHCR report for Chad?"}).json()
    assert app_main.MAX_FAST_TOOL_ROUNDS == 2
    assert len(calls) == app_main.MAX_FAST_TOOL_ROUNDS + 1
    assert calls[-1]["tools"] and calls[-1]["tool_choice"] == "none"
    assert calls[-1]["messages"][-1]["role"] == "user" and "Write your answer now" in calls[-1]["messages"][-1]["content"]
    assert r["answer"] == "UNOPS runs 3 health projects in Ukraine."


def test_a_trend_figure_lists_only_the_asked_years_source():
    import verified_figures
    srcs = [{"title": f"Global Trends {y}", "url": f"https://www.unhcr.org/{y}", "published": f"{y + 1}-06"} for y in range(2015, 2026)]
    assert [s["title"] for s in verified_figures.trim_sources(srcs, "displaced at end-2025")] == ["Global Trends 2025"]
    assert [s["title"] for s in verified_figures.trim_sources(srcs, "displaced recently")] == ["Global Trends 2025", "Global Trends 2024"]
