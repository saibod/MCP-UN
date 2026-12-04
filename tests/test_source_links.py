"""Source links on the Dashboard story. Every link comes from a source record
(overlooked-facts.js or unhcr-data.js, whose hosts tests/test_overlooked_facts.py
and tests/test_unhcr_global_trends.py check against the UN-system allowlist),
never typed into the page code - so a generic page can't be reused under a
misleading title, and a link can't drift away from its record."""
import re

import main as app_main

JS = app_main.static_path / "js"


def test_story_script_types_no_links_of_its_own():
    js = (JS / "dashboard-story.js").read_text()
    assert not re.findall(r"https?://", js), "dashboard-story.js must take every link from a source record"


def test_map_chapter_points_to_the_sources_list():
    html = (app_main.static_path / "index.html").read_text()
    assert 'href="#dashSources"' in html
    assert 'id="dashSources"' in html


def test_old_fabricated_country_card_titles_never_return():
    """The previously reported defect: country cards linking the generic
    Global Trends URL under made-up titles like 'UNHCR Americas Trends 2025'."""
    text = "".join(p.read_text() for p in JS.glob("*.js")) + (app_main.static_path / "index.html").read_text()
    for title in ["UNHCR Americas Trends 2025", "Syria situation overview", "UNHCR Uganda reporting",
                  "UNHCR Annual Results Report 2025 for Iran"]:
        assert title not in text, title
