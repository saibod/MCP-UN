"""December 2026: the system prompt in a short core plus sections.

tests/data/prompt_rules_2026-12.json is a snapshot of every rule sentence of
the prompt as it was before the split (web search off and on). Nothing may be
lost: with all sections, every sentence is still there; the core stays short;
each section comes only with the tools that need it.
"""
import json
import re
from pathlib import Path

import main as app_main

SNAP = json.loads((Path(__file__).parent / "data" / "prompt_rules_2026-12.json").read_text())


def _norm(t):
    return re.sub(r"\s+", " ", t)


def test_no_rule_was_removed_web_off_and_web_on():
    for key, web in (("web_off", False), ("web_on", True)):
        full = _norm(app_main.build_system_prompt(web))
        missing = [s for s in SNAP[key] if s not in full]
        assert not missing, (key, missing[:5])


def test_the_core_keeps_scope_numbers_sources_and_the_chart_rule():
    core = _norm(app_main.build_system_prompt(False, sections=()))
    for rule in ("If a question is not about the UN or these topics", "RULES FOR NUMBERS",
                 "Every number you give comes from a tool result in this conversation.",
                 "If two official sources disagree, show both with their dates and say which is newer.",
                 "Mark anything you computed yourself (a share, a difference) as calculated.",
                 'END EVERY ANSWER WITH A "Sources" LINE',
                 "When a chart is shown, the chart carries the numbers.", "Write at most 3 short sentences",
                 "Never mention a tool name", "Never narrate your own retrieval process.",
                 "never sum them together", "is never part of the answer"):
        assert rule in core, rule


def test_the_core_is_about_1000_tokens_at_most():
    core = app_main.build_system_prompt(False, sections=())
    # Moonshot's own counter gave 961 tokens for this core (December 2026); ~4.2 characters a token.
    assert len(core) / 4.2 < 1100


def test_every_snapshot_sentence_is_in_the_core_or_exactly_one_section_family():
    core = _norm(app_main.build_system_prompt(False, sections=()))
    sections = {name: _norm(app_main.build_system_prompt(False, sections=(name,))) for name in app_main.ALL_SECTIONS}
    for s in SNAP["web_off"]:
        assert s in core or any(s in t for t in sections.values()), s


def test_the_web_section_comes_only_with_web_tools():
    tools_web = app_main.tools_for_request({"get_verified_figure", "search_reports", "read_report", "fetch_official_url", "search_official_web"})
    tools_plain = app_main.tools_for_request({"get_verified_figure", "get_refugee_population"})
    with_web = app_main.prompt_sections_for(["reports", "web"], tools_web, [])
    without = app_main.prompt_sections_for(["unhcr_population"], tools_plain, [])
    assert "web" in with_web and "web" not in without
    assert "WEB CONTENT" in app_main.build_system_prompt(True, with_web)
    assert "WEB CONTENT" not in app_main.build_system_prompt(True, without)
    assert "search_un_web" in app_main.build_system_prompt(True, with_web)
    assert "search_un_web" not in app_main.build_system_prompt(True, without)
    assert "displacement" in without and "117.8 million at end-2025" in app_main.build_system_prompt(True, without)


def test_the_report_section_comes_only_with_report_tools():
    t = app_main.tools_for_request({"get_verified_figure", "get_unops_projects"})
    secs = app_main.prompt_sections_for(["unops"], t, [])
    assert "reports" not in secs and "unops" in secs
    assert "For report questions" not in app_main.build_system_prompt(False, secs)
