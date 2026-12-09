import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("KIMI_API_KEY", "test-key-not-real")

import pytest

import main as app_main


def _clear_active_sessions():
    # Clear each surface's inner dict rather than the outer one - the outer
    # dict's "chat"/"dashboard" keys must keep existing so active_estimate's
    # `surface not in _active_sessions` guard doesn't misfire.
    for bucket in app_main._active_sessions.values():
        bucket.clear()


@pytest.fixture(autouse=True)
def _reset_in_memory_state():
    """Every /api/ask-adjacent test shares main's module-level in-memory
    lists (_recent_questions, _active_sessions) - reset them before and
    after every test so tests can't leak state into each other."""
    app_main._recent_questions.clear()
    app_main._ANSWER_CACHE.clear()
    _clear_active_sessions()
    yield
    app_main._recent_questions.clear()
    _clear_active_sessions()
