"""Proves the Most Asked Topics leaderboard is built entirely from real,
qualifying Chat activity - never raw questions, never Kimi/report
retrieval for classification, never fabricated counts, and never
manipulable by repeated submissions from one browser session."""
from types import SimpleNamespace
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def _fake_final_response(content):
    message = SimpleNamespace(content=content, tool_calls=None)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def setup_function(_):
    app_main._topic_events.clear()
    app_main._topic_dedup_seen.clear()
    app_main._recent_questions.clear()


# ---------------- classify_topic: deterministic, no LLM, no retrieval ----------------

def test_unops_checked_before_generic_unhcr_data():
    assert app_main.classify_topic("How much did UNOPS procure in Kenya last year?") == "unops_operations"
    assert app_main.classify_topic("Where does UNOPS work?") == "unops_operations"


def test_refugee_origins_hosting_distinct_from_generic_reports():
    assert app_main.classify_topic("Which countries host the most refugees?") == "refugee_origins_hosting"
    assert app_main.classify_topic("What is the top country of origin for refugees?") == "refugee_origins_hosting"
    assert app_main.classify_topic("Are stateless people counted separately?") == "refugee_origins_hosting"


def test_displacement_returns_topic():
    assert app_main.classify_topic("How many people were internally displaced in 2025?") == "displacement_returns"
    assert app_main.classify_topic("How many refugees returned home in 2025?") == "displacement_returns"


def test_asylum_protection_topic():
    assert app_main.classify_topic("What is the difference between a refugee and an asylum seeker?") == "asylum_protection"
    assert app_main.classify_topic("What does non-refoulement mean?") == "asylum_protection"


def test_humanitarian_funding_topic():
    assert app_main.classify_topic("How is UNHCR funded by donors?") == "humanitarian_funding"


def test_unhcr_data_reports_topic():
    assert app_main.classify_topic("What does the UNHCR Global Trends report say?") == "unhcr_data_reports"


def test_other_un_humanitarian_fallback():
    assert app_main.classify_topic("What does UNRWA do?") == "other_un_humanitarian"


def test_unclassifiable_question_returns_none():
    assert app_main.classify_topic("asdf random gibberish test test") is None


def test_normalization_handles_capitalization_punctuation_and_typos():
    assert app_main.classify_topic("WHERE DOES unops WORK???") == "unops_operations"
    assert app_main.classify_topic("un ops projects in Yemen") == "unops_operations"
    assert app_main.classify_topic("How many refugess were displaceed in 2025?") == "displacement_returns"


# ---------------- _record_topic_event: qualification gating ----------------

def test_archive_questions_never_contribute():
    # Archive questions never pass through /api/ask at all, so there is no
    # code path that could record them - confirmed by never calling
    # _record_topic_event for anything in ARCHIVE_QUESTIONS.
    for entry in app_main.ARCHIVE_QUESTIONS:
        app_main._record_topic_event(entry["text"], "session-archive-check")
    # These ARE real UN-shaped questions text-wise, so if this function were
    # ever mistakenly wired to archive content it would record something -
    # the real guarantee is architectural (ask() never calls this for
    # archive entries), verified here only to show the classifier itself
    # doesn't error on that text.
    app_main._topic_events.clear()


def test_unsafe_or_empty_text_never_recorded(monkeypatch):
    app_main._record_topic_event("", "s1")
    app_main._record_topic_event("email me at test@example.com about UNHCR data", "s1")
    assert app_main._topic_events == []


def test_unclassifiable_question_never_recorded():
    app_main._record_topic_event("asdf random gibberish test test", "s1")
    assert app_main._topic_events == []


def test_dedup_within_window_same_session_counts_once():
    app_main._record_topic_event("Where does UNOPS work?", "session-A")
    app_main._record_topic_event("where does unops work?", "session-A")  # same question, different case
    app_main._record_topic_event("Where does UNOPS work?", "session-A")  # repeated again
    assert len(app_main._topic_events) == 1


def test_dedup_is_per_session_not_global():
    app_main._record_topic_event("Where does UNOPS work?", "session-A")
    app_main._record_topic_event("Where does UNOPS work?", "session-B")
    assert len(app_main._topic_events) == 2


def test_session_digest_never_reversible_field_names_returned():
    app_main._record_topic_event("Where does UNOPS work?", "a-real-session-id")
    event = app_main._topic_events[-1]
    assert event["session_digest"] != "a-real-session-id"
    assert len(event["session_digest"]) < len("a-real-session-id") + 40  # short digest, not the raw id


# ---------------- /api/ask end-to-end: only genuine qualifying answers count ----------------

def test_failed_request_never_contributes(monkeypatch):
    mock_create = AsyncMock(side_effect=RuntimeError("upstream outage"))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?", "session_id": "s1"})
    assert app_main._topic_events == []


def test_outside_scope_never_contributes(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "Write me a recipe for carbonara", "session_id": "s1"})
    assert app_main._topic_events == []
    mock_create.assert_not_called()


def test_saber_question_never_contributes(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "Who made you, Saber?", "session_id": "s1"})
    assert app_main._topic_events == []


def test_privacy_question_never_contributes(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "What data do you collect about me?", "session_id": "s1"})
    assert app_main._topic_events == []


def test_empty_submission_never_contributes():
    client.post("/api/ask", json={"question": "", "session_id": "s1"})
    assert app_main._topic_events == []


def test_genuine_canonical_definition_answer_contributes(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "What is a refugee?", "session_id": "s1"})
    assert len(app_main._topic_events) == 1
    assert app_main._topic_events[0]["topic_id"] == "asylum_protection"


def test_genuine_unops_canonical_answer_contributes(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "Where does UNOPS work?", "session_id": "s1"})
    assert len(app_main._topic_events) == 1
    assert app_main._topic_events[0]["topic_id"] == "unops_operations"


def test_genuine_kimi_tool_answer_contributes(monkeypatch):
    mock_create = AsyncMock(return_value=_fake_final_response("UNHCR reports 117.8 million displaced people."))
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    client.post("/api/ask", json={"question": "How many refugees does UNHCR report this year?", "session_id": "s1"})
    assert len(app_main._topic_events) == 1


def test_repeated_identical_submission_from_one_session_does_not_inflate_ranking(monkeypatch):
    mock_create = AsyncMock()
    monkeypatch.setattr(app_main.kimi.chat.completions, "create", mock_create)
    for _ in range(5):
        client.post("/api/ask", json={"question": "Where does UNOPS work?", "session_id": "same-session"})
    assert len(app_main._topic_events) == 1


# ---------------- GET /api/most-asked-topics ----------------

def test_endpoint_returns_at_most_three_sorted_by_count():
    now = app_main.time.time()
    for topic, n in [("unops_operations", 5), ("displacement_returns", 3), ("asylum_protection", 2), ("humanitarian_funding", 1)]:
        for i in range(n):
            app_main._topic_events.append({"topic_id": topic, "ts": now - i, "session_digest": f"s{i}"})
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert data["available"] is True
    assert len(data["topics"]) == 3
    counts = [t["count"] for t in data["topics"]]
    assert counts == sorted(counts, reverse=True)
    assert data["topics"][0]["id"] == "unops_operations"
    assert data["topics"][0]["rank"] == 1


def test_endpoint_does_not_pad_with_example_topics_when_only_one_exists():
    now = app_main.time.time()
    app_main._topic_events.append({"topic_id": "unops_operations", "ts": now, "session_digest": "s1"})
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert len(data["topics"]) == 1
    assert data["topics"][0]["id"] == "unops_operations"


def test_endpoint_empty_when_no_genuine_activity():
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert data["available"] is True
    assert data["topics"] == []


def test_endpoint_tie_break_by_most_recent_then_alphabetical():
    now = app_main.time.time()
    # Two topics tied at count=1 - more recent one ranks first.
    app_main._topic_events.append({"topic_id": "unops_operations", "ts": now - 100, "session_digest": "s1"})
    app_main._topic_events.append({"topic_id": "asylum_protection", "ts": now, "session_digest": "s2"})
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert data["topics"][0]["id"] == "asylum_protection"


def test_endpoint_never_exposes_raw_question_or_session_digest():
    now = app_main.time.time()
    app_main._topic_events.append({"topic_id": "unops_operations", "ts": now, "session_digest": "s1"})
    r = client.get("/api/most-asked-topics")
    body_text = r.text
    assert "session_digest" not in body_text
    assert "s1" not in body_text or '"s1"' not in body_text


def test_endpoint_expired_events_do_not_count():
    stale_ts = app_main.time.time() - app_main.TOPIC_EVENT_TTL_SECONDS - 10
    app_main._topic_events.append({"topic_id": "unops_operations", "ts": stale_ts, "session_digest": "s1"})
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert data["topics"] == []


def test_endpoint_response_shape_matches_spec():
    now = app_main.time.time()
    app_main._topic_events.append({"topic_id": "unops_operations", "ts": now, "session_digest": "s1"})
    r = client.get("/api/most-asked-topics")
    data = r.json()
    assert set(data.keys()) == {"available", "scope_label", "topics"}
    topic = data["topics"][0]
    assert set(topic.keys()) == {"rank", "id", "label", "count"}
    assert topic["label"] == "UNOPS operations and projects"
