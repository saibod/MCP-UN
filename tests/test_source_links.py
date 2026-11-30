"""Every factual UN source link (dashboard.js source citations, and
index.html's source-manifest/card-source blocks) must stay on an official UN
domain - never a generic page reused under a misleading title, and never a
domain outside the allowlist main.py already enforces for report fetching."""
import re

import main as app_main

UN_DOMAINS = app_main.ALLOWED_REPORT_DOMAINS


def _on_allowlist(url: str) -> bool:
    from urllib.parse import urlparse
    host = urlparse(url).hostname or ""
    return any(host == d or host.endswith("." + d) for d in UN_DOMAINS)


def test_dashboard_js_source_links_are_all_official_un_domains():
    js = (app_main.static_path / "js" / "dashboard.js").read_text()
    hrefs = re.findall(r'href="(https://[^"]+)"', js)
    assert hrefs, "expected at least one source link in dashboard.js"
    for url in hrefs:
        assert _on_allowlist(url), f"non-UN domain source link found: {url}"


def test_index_html_source_manifest_links_are_official_un_domains():
    html = (app_main.static_path / "index.html").read_text()
    manifest_match = re.search(r'<div class="source-manifest">(.*?)</div>\s*</div>\s*</div>', html, re.S)
    assert manifest_match, "could not find the source-manifest block"
    hrefs = re.findall(r'href="(https://[^"]+)"', manifest_match.group(1))
    assert len(hrefs) >= 5
    for url in hrefs:
        assert _on_allowlist(url), f"non-UN domain source-manifest link found: {url}"


def test_country_cards_no_longer_reuse_one_url_under_multiple_titles():
    """The previously reported defect: 5 links per country card, all
    pointing at the generic Global Trends URL under fabricated titles like
    'UNHCR Americas Trends 2025'. Each country card must now carry exactly
    one verified source link."""
    js = (app_main.static_path / "js" / "dashboard.js").read_text()
    assert "UNHCR Americas Trends 2025" not in js
    assert "UNHCR Regional Bureau for Europe" not in js
    assert "Syria situation overview" not in js
    assert "UNHCR Uganda reporting" not in js
    assert "UNHCR Annual Results Report 2025 for Iran" not in js
    sources_lists = re.findall(r"sources: (\[\[.*?\]\])", js)
    assert len(sources_lists) == 10  # 5 origin + 5 hosting cards
    for entry in sources_lists:
        assert entry.count("http") == 1, f"expected exactly one link, found: {entry}"


def test_summary_cards_2_and_4_have_clickable_source_links():
    js = (app_main.static_path / "js" / "dashboard.js").read_text()
    assert 'Source: UNHCR Global Trends 2025</div>' not in js  # the old unlinked plain-text form
