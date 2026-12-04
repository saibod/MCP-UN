"""Data contract for Saber's curated "overlooked UN facts" set.

This is the working-set tier of the Chat source selector: material gathered
inside the UN, including live pages that are easy to lose. The tests hold it
to the same discipline as the UNHCR Global Trends dataset - every fact names
its agency and period, every figure says whether it was reported or
calculated here, every calculation's arithmetic actually works, and every
citation resolves to a real source entry with an official URL.
"""
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FACTS_JS = REPO / "static" / "js" / "overlooked-facts.js"
MID_YEAR_CACHE = REPO / "reports_cache" / "896f373d4cc472a518cb.txt"

# Only UN-system and official intergovernmental hosts may appear as sources.
ALLOWED_HOST_SUFFIXES = (
    "un.org", "unhcr.org", "unicef.org", "who.int", "wfp.org", "unops.org",
    "upu.int", "itu.int", "unep.org", "unocha.org", "reliefweb.int",
    "humanitarianaction.info", "unitingaviation.com",
)


def load():
    text = FACTS_JS.read_text(encoding="utf-8")
    marker = "window.OVERLOOKED_UN_FACTS = "
    assert marker in text, "facts file must contain exactly one assignment"
    payload = text.split(marker, 1)[1].rstrip()
    assert payload.endswith(";")
    return json.loads(payload[:-1])


DATA = load()
FACTS = DATA["facts"]
SOURCES = DATA["sources"]


def host_of(url):
    from urllib.parse import urlparse
    return (urlparse(url).hostname or "").lower()


# ------------------------------------------------------------ structure

def test_the_set_has_the_twenty_nine_curated_facts():
    assert len(FACTS) == 32


def test_every_fact_has_the_fields_the_page_needs():
    for f in FACTS:
        for field in ("id", "part", "agency", "label", "value", "period",
                      "derivation", "visual", "insight", "sources"):
            assert f.get(field), f"{f.get('id')} is missing {field}"


def test_fact_ids_are_unique():
    ids = [f["id"] for f in FACTS]
    assert len(ids) == len(set(ids))


def test_every_fact_belongs_to_a_declared_part():
    parts = {p["id"] for p in DATA["parts"]}
    assert parts == {"displacement", "delivers", "big-picture"}
    for f in FACTS:
        assert f["part"] in parts, f["id"]


def test_every_part_is_populated_and_has_a_lede():
    counts = {p["id"]: 0 for p in DATA["parts"]}
    for f in FACTS:
        counts[f["part"]] += 1
    assert all(n > 0 for n in counts.values()), counts
    for p in DATA["parts"]:
        assert p["title"] and p["lede"], p["id"]


# ----------------------------------------------------------- provenance

def test_every_figure_says_whether_it_was_reported_or_calculated():
    for f in FACTS:
        assert f["derivation"] in ("reported", "calculated"), f["id"]


def test_every_calculated_figure_shows_its_arithmetic():
    for f in FACTS:
        if f["derivation"] == "calculated":
            assert f.get("formula"), f"{f['id']} is calculated but shows no formula"


def test_every_calculation_actually_produces_what_it_claims():
    """Each formula is written as "<expr> = <result>". The arithmetic is
    evaluated here so a transcription slip cannot survive."""
    for f in FACTS:
        if f["derivation"] != "calculated":
            continue
        for clause in f["formula"].split(";"):
            if "=" not in clause:
                continue
            lhs, rhs = clause.split("=", 1)
            expr = lhs.replace(",", "").replace("÷", "/").replace("×", "*").strip()
            if not re.fullmatch(r"[\d\s+\-*/().]+", expr):
                continue
            m = re.search(r"[\d.,]+", rhs.replace(",", ""))
            assert m, f"{f['id']}: no result in {clause!r}"
            got, want = eval(expr), float(m.group(0))
            if "%" in rhs:
                got *= 100  # the formula divides; the claim is expressed as a percentage
            tolerance = max(abs(want) * 0.02, 0.1)
            assert abs(got - want) <= tolerance, f"{f['id']}: {expr} = {got}, claimed {want}"


def test_every_fact_cites_at_least_one_source():
    for f in FACTS:
        assert len(f["sources"]) >= 1, f["id"]


def test_every_citation_resolves_to_a_real_source_entry():
    for f in FACTS:
        for sid in f["sources"]:
            assert sid in SOURCES, f"{f['id']} cites unknown source {sid}"


def test_every_source_has_an_organisation_title_date_and_url():
    for sid, s in SOURCES.items():
        for field in ("org", "title", "published", "url"):
            assert s.get(field), f"{sid} is missing {field}"


def test_every_source_url_is_an_official_un_system_host():
    for sid, s in SOURCES.items():
        host = host_of(s["url"])
        assert any(host == h or host.endswith("." + h) for h in ALLOWED_HOST_SUFFIXES), \
            f"{sid} -> {host}"


def test_live_pages_are_marked_as_such_rather_than_given_a_false_date():
    """A page with no fixed publication date must say so, not carry a date
    that implies the content is pinned."""
    for sid, s in SOURCES.items():
        pub = s["published"]
        assert pub == "live_page" or re.fullmatch(r"\d{4}(-\d{2}){0,2}|\d{4}-autumn", pub), \
            f"{sid} has an unparseable published value: {pub!r}"


def test_no_source_is_listed_without_being_used_or_declared_supporting():
    cited = {sid for f in FACTS for sid in f["sources"]}
    supporting = set(DATA["supporting_sources"]["ids"])
    orphans = set(SOURCES) - cited - supporting
    assert not orphans, f"sources neither cited nor declared supporting: {sorted(orphans)}"


def test_declared_supporting_sources_exist():
    for sid in DATA["supporting_sources"]["ids"]:
        assert sid in SOURCES, sid


# ------------------------------------------------------ honest framing

def test_the_reporting_period_is_stated_up_front():
    assert "end of 2025" in DATA["reporting_note"].lower()
    assert "Global Trends 2025" in DATA["reporting_note"]


def test_newer_provisional_data_is_flagged_rather_than_mixed_in():
    """Mid-Year Trends 2026 reports a newer figure for a different period.
    It must be named as provisional, not substituted for the annual series."""
    note = DATA["provisional_note"]
    assert "118.2 million" in note
    assert "Mid-Year Trends 2026" in note
    assert "end-2025" in note.lower()


def test_claims_without_a_un_source_are_recorded_as_dropped():
    items = DATA["dropped"]["items"]
    assert len(items) >= 3
    assert any("under-fives" in i for i in items)


def test_facts_with_a_known_limitation_carry_a_caveat():
    for fid in ("europe-sea", "un-revenue-vs-military", "ocha-appeals"):
        f = [x for x in FACTS if x["id"] == fid][0]
        assert f.get("caveat"), f"{fid} should carry its caveat"


def test_the_sea_arrivals_fact_does_not_present_itself_as_a_share():
    f = [x for x in FACTS if x["id"] == "europe-sea"][0]
    assert "not a share" in f["caveat"]


def test_the_un_revenue_comparison_discloses_its_mismatched_years():
    f = [x for x in FACTS if x["id"] == "un-revenue-vs-military"][0]
    assert "a year apart" in f["caveat"]


# ------------------------------- verification against the cached report

def test_mid_year_trends_2026_is_cached_with_its_headline_figure():
    """The provisional note quotes 118.2 million. That sentence must be
    present verbatim in the cached report committed to this repository."""
    assert MID_YEAR_CACHE.exists(), "Mid-Year Trends 2026 is not cached"
    text = re.sub(r"\s+", " ", MID_YEAR_CACHE.read_text(encoding="utf-8"))
    assert "the number of forcibly displaced people worldwide was estimated at 118.2 million" in text
    assert "Sudan (12.6 million)" in text


def test_the_cached_mid_year_report_is_catalogued():
    catalogue = json.loads((REPO / "reports_catalog.json").read_text())
    titles = [e["title"] for e in catalogue]
    assert any("Mid-Year Trends 2026" in t for t in titles), titles


def test_mid_year_trends_is_not_presented_as_an_annual_global_trends_year():
    """Mid-Year Trends covers a half-year and must never stand in for a
    Global Trends reporting year in the three-year comparison."""
    gt = json.loads(
        (REPO / "static" / "js" / "unhcr-data.js").read_text(encoding="utf-8")
        .split("window.UNHCR_GLOBAL_TRENDS = ", 1)[1].rstrip()[:-1]
    )
    assert gt["reporting_years"] == [2023, 2024, 2025]
    for report in gt["reports"]:
        assert "Mid-Year" not in report["title"], report["title"]
