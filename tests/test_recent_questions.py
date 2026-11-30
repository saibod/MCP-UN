"""Proves excluded questions can never enter the public 'Recently Asked and
Worth Asking' board: wrong category, profanity, PII-shaped text,
duplicates, empty/oversize text, and that the board never returns more
than 5. Also proves the intentional live/archive distinction: live
questions (real, server-timestamped) always come first, curated archive
questions only fill empty slots and never receive any timestamp, fake or
otherwise, and never displace a genuine live question."""
import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)


def test_safe_question_accepted():
    assert app_main._is_safe_public_question("How many refugees are hosted by Uganda?")


def test_empty_and_oversize_rejected():
    assert not app_main._is_safe_public_question("")
    assert not app_main._is_safe_public_question("   ")
    assert not app_main._is_safe_public_question("x" * 301)


def test_profanity_rejected():
    assert not app_main._is_safe_public_question("this is such bullshit fuck this")


def test_email_pii_rejected():
    assert not app_main._is_safe_public_question("contact me at someone@example.com about refugees")


def test_phone_pii_rejected():
    assert not app_main._is_safe_public_question("call me at 555-123-4567 about UNHCR data")


def test_record_rejects_non_un_categories():
    app_main._record_recent_question("Who made this dashboard?", category="saber")
    app_main._record_recent_question("What is the capital of France?", category="outside_scope")
    assert app_main._recent_questions == []


def test_record_rejects_unsafe_text_even_if_un_category():
    app_main._record_recent_question("email me at test@example.com about refugees", category="un_question")
    app_main._record_recent_question("", category="un_question")
    assert app_main._recent_questions == []


def test_record_accepts_genuine_un_question():
    app_main._record_recent_question("How many refugees does Uganda host?", category="un_question")
    assert len(app_main._recent_questions) == 1
    assert app_main._recent_questions[0]["text"] == "How many refugees does Uganda host?"
    assert isinstance(app_main._recent_questions[0]["asked_at"], float)


def test_record_dedupes_case_insensitively():
    app_main._record_recent_question("How many refugees does Uganda host?", category="un_question")
    app_main._record_recent_question("how many refugees does uganda host?", category="un_question")
    assert len(app_main._recent_questions) == 1


def test_endpoint_fills_remaining_slots_with_archive_never_displacing_live():
    for i in range(3):
        app_main._record_recent_question(f"UN question number {i} about UNHCR", category="un_question")
    r = client.get("/api/recent-questions")
    assert r.status_code == 200
    data = r.json()
    # 3 live + up to 2 archive entries filling the remaining slots (capped at 5 total)
    assert len(data["questions"]) == min(5, 3 + len(app_main.ARCHIVE_QUESTIONS))
    live = data["questions"][:3]
    archive = data["questions"][3:]
    for q in live:
        assert q["source"] == "live"
        assert q["asked_at"] is not None
    for q in archive:
        assert q["source"] == "archive"
        assert q["asked_at"] is None  # never a fake timestamp


def test_endpoint_caps_at_five_most_recent_and_live_fully_fills_the_board():
    for i in range(9):
        app_main._record_recent_question(f"UN question about UNHCR number {i}", category="un_question")
    r = client.get("/api/recent-questions")
    data = r.json()
    assert len(data["questions"]) == 5
    # newest first
    assert data["questions"][0]["text"].endswith("8")
    # 5 live questions already fill the board - no archive entry displaces a live one
    assert all(q["source"] == "live" for q in data["questions"])


def test_endpoint_shows_curated_archive_when_no_real_questions_ever_asked():
    r = client.get("/api/recent-questions")
    data = r.json()
    assert len(data["questions"]) == len(app_main.ARCHIVE_QUESTIONS)
    for q in data["questions"]:
        assert q["source"] == "archive"
        assert q["asked_at"] is None


def test_archive_questions_are_curated_and_never_have_a_timestamp_field_populated():
    assert len(app_main.ARCHIVE_QUESTIONS) >= 1
    for entry in app_main.ARCHIVE_QUESTIONS:
        assert entry.get("text")
        assert entry.get("id")
        assert "asked_at" not in entry  # the curated record itself carries no timestamp at all
