"""Data contract for the UNHCR three-year dataset behind the Dashboard story.

The strongest check here is test_every_source_quote_appears_in_the_cached_report:
every figure in the dataset carries the sentence it came from, and that
sentence must appear verbatim in the cached official Global Trends PDF text
committed to this repository. That makes the numbers verifiable against the
real document rather than against a developer's memory of it.

The rest guard the promises the Dashboard makes to a reader: that a
calculated value is never presented as one UNHCR printed, that a year with
no verified source is a visible gap rather than an estimate, that a
percentage change is never derived from an approximate base, and that
population categories which do not add up are never summed.
"""
import json
import re
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent
DATA_JS = REPO / "static" / "js" / "unhcr-data.js"
CACHED_GT2025 = REPO / "reports_cache" / "1255bccfced1e366779a.txt"

OFFICIAL_HOSTS = ("unhcr.org", "www.unhcr.org")


def load_dataset():
    """Parse the single `window.UNHCR_GLOBAL_TRENDS = <json>;` assignment."""
    text = DATA_JS.read_text(encoding="utf-8")
    marker = "window.UNHCR_GLOBAL_TRENDS = "
    assert marker in text, "dataset file must contain exactly one assignment"
    payload = text.split(marker, 1)[1].rstrip()
    assert payload.endswith(";"), "assignment must end with a semicolon"
    return json.loads(payload[:-1])


DATA = load_dataset()


def normalise(s):
    """PDF text extraction breaks sentences across lines and uses curly
    quotes and non-breaking spaces, so both sides are flattened before
    comparison."""
    s = s.replace("’", "'").replace("‘", "'")
    s = s.replace("“", '"').replace("”", '"')
    s = s.replace(" ", " ").replace("‑", "-")
    return re.sub(r"\s+", " ", s).strip()


def all_value_entries():
    """Every per-year value across every series, as (series, year, value)."""
    for series in DATA["series"]:
        for year, value in series["values"].items():
            yield series, int(year), value


# ---------------------------------------------------------------- parsing

def test_dataset_parses_and_declares_three_reporting_years():
    assert DATA["reporting_years"] == [2023, 2024, 2025]


def test_every_reporting_year_has_a_report_entry():
    years = {r["reporting_year"] for r in DATA["reports"]}
    assert years == {2023, 2024, 2025}


def test_every_series_carries_a_value_for_every_reporting_year():
    for series in DATA["series"]:
        assert set(series["values"]) == {"2023", "2024", "2025"}, series["metric_id"]


def test_every_series_declares_its_population_scope_and_exclusions():
    for series in DATA["series"]:
        for field in ("metric_id", "label", "unit", "population_category",
                      "geographic_scope", "definition", "excludes",
                      "comparability", "methodological_note"):
            assert series.get(field), f"{series.get('metric_id')} is missing {field}"


# ------------------------------------------------------- source metadata

def test_every_report_carries_the_required_source_metadata():
    for report in DATA["reports"]:
        for field in ("reporting_year", "title", "url", "availability",
                      "comparability_warning"):
            assert report.get(field) is not None, f"{report['title']} missing {field}"


def test_every_source_url_is_an_official_unhcr_domain():
    from urllib.parse import urlparse
    for report in DATA["reports"]:
        for key in ("url", "landing_url"):
            if not report.get(key):
                continue
            host = urlparse(report[key]).hostname or ""
            assert host in OFFICIAL_HOSTS, f"{report['title']} {key} -> {host}"


def test_publication_date_precision_is_declared_when_the_day_is_unknown():
    """The 2025 report's exact publication day is not stated in the cached
    text, so the dataset must say the date is only known to the month rather
    than inventing a day."""
    gt2025 = [r for r in DATA["reports"] if r["reporting_year"] == 2025][0]
    assert gt2025["publication_date"] == "2026-06"
    assert gt2025["publication_date_precision"] == "month"


def test_as_of_date_matches_the_report_statement():
    gt2025 = [r for r in DATA["reports"] if r["reporting_year"] == 2025][0]
    assert gt2025["as_of_date"] == "2026-05-01"


# --------------------------------------------------- derivation integrity

def test_every_available_value_declares_how_it_was_obtained():
    for series, year, value in all_value_entries():
        assert value["derivation"] in ("reported", "calculated", "unavailable"), \
            f"{series['metric_id']} {year}"


def test_reported_values_quote_the_sentence_they_came_from():
    for series, year, value in all_value_entries():
        if value["derivation"] != "reported":
            continue
        assert value.get("source_quote"), f"{series['metric_id']} {year}"
        assert value.get("source_reporting_year"), f"{series['metric_id']} {year}"


def test_calculated_values_show_their_formula_and_their_basis():
    for series, year, value in all_value_entries():
        if value["derivation"] != "calculated":
            continue
        assert value.get("formula"), f"{series['metric_id']} {year} has no formula"
        assert value.get("source_quote"), f"{series['metric_id']} {year} has no basis quote"


def test_every_calculated_formula_actually_produces_the_stated_value():
    """A formula like "117,800,000 + 5,400,000" must evaluate to the value
    shown, so a transcription slip cannot survive."""
    for series, year, value in all_value_entries():
        if value["derivation"] != "calculated":
            continue
        expr = value["formula"].replace(",", "")
        assert re.fullmatch(r"[\d\s+\-*/().]+", expr), expr
        assert eval(expr) == value["value"], f"{series['metric_id']} {year}: {expr}"


# ------------------------------------------------- missing-year behaviour

def test_2023_is_marked_unavailable_rather_than_estimated():
    """Global Trends 2023 is not cached and unhcr.org is unreachable from the
    build environment, so no 2023 figure may be invented."""
    for series in DATA["series"]:
        v = series["values"]["2023"]
        assert v["derivation"] == "unavailable", series["metric_id"]
        assert "value" not in v, f"{series['metric_id']} must carry no 2023 number"
        assert v.get("reason"), series["metric_id"]


def test_an_unavailable_year_explains_itself_in_the_report_ledger():
    gt2023 = [r for r in DATA["reports"] if r["reporting_year"] == 2023][0]
    assert gt2023["availability"] == "unavailable"
    assert gt2023["availability_note"]
    assert gt2023["used_by"] == []


# ------------------------------------------------------- derived changes

def change(series_id, a, b):
    series = [s for s in DATA["series"] if s["metric_id"] == series_id][0]
    va, vb = series["values"][str(a)], series["values"][str(b)]
    if "value" not in va or "value" not in vb:
        return None
    approximate = bool(va.get("approximate") or vb.get("approximate"))
    abs_change = vb["value"] - va["value"]
    pct = None if approximate else (abs_change / va["value"]) * 100
    return abs_change, pct, approximate


def test_headline_change_2024_to_2025_matches_the_reported_decline():
    abs_change, pct, approximate = change("forcibly_displaced", 2024, 2025)
    assert abs_change == -5_400_000
    assert not approximate
    # The report describes this as a decline of 4 per cent; 4.38 rounds to 4.
    assert round(pct, 1) == -4.4
    assert round(abs(pct)) == 4


def test_idp_change_matches_the_reported_seven_per_cent_fall():
    abs_change, pct, _ = change("idps", 2024, 2025)
    assert abs_change == -4_900_000
    assert round(abs(pct)) == 7


def test_least_developed_countries_change_matches_the_reported_twelve_per_cent_rise():
    abs_change, pct, approximate = change("refugees_in_ldcs", 2024, 2025)
    assert abs_change == 1_000_000
    assert not approximate
    assert round(pct) == 12


def test_no_percentage_is_derived_from_an_approximate_base():
    """The 2024 refugee figure is calculated from "nearly 1.2 million", so a
    percentage from it would imply precision the source does not support."""
    _, pct, approximate = change("refugees_and_oip_unhcr", 2024, 2025)
    assert approximate is True
    assert pct is None


def test_no_change_is_claimed_against_an_unavailable_year():
    for series in DATA["series"]:
        assert change(series["metric_id"], 2023, 2025) is None
        assert change(series["metric_id"], 2023, 2024) is None


# ------------------------------------------------------ comparability

def test_comparability_is_declared_for_every_series():
    allowed = {"comparable", "comparable_with_note", "not_comparable"}
    for series in DATA["series"]:
        assert series["comparability"] in allowed, series["metric_id"]


def test_series_with_a_methodology_change_are_flagged_not_plainly_comparable():
    """Reclassification of people in a refugee-like situation, and the two
    different IDP counts, are methodology changes that must stay visible
    rather than be smoothed away."""
    by_id = {s["metric_id"]: s for s in DATA["series"]}
    assert by_id["refugees_and_oip_unhcr"]["comparability"] == "comparable_with_note"
    assert "reclassified" in by_id["refugees_and_oip_unhcr"]["methodological_note"]
    assert by_id["idps"]["comparability"] == "comparable_with_note"
    assert "64.2 million" in by_id["idps"]["methodological_note"]


# --------------------------------------------- non-additive categories

def test_composition_is_declared_non_additive():
    assert DATA["composition"]["additive"] is False
    assert DATA["composition"]["additive_note"]


def test_composition_parts_genuinely_do_not_sum_to_the_total():
    """This is the reason the parts are shown side by side instead of as a
    donut or a stack. If they ever did sum, the note would be wrong."""
    comp = DATA["composition"]
    parts_total = sum(p["value"] for p in comp["parts"])
    assert parts_total != comp["total"]["value"]
    # about 119.4 million against a 117.8 million total
    assert parts_total == 119_400_000
    assert comp["total"]["value"] == 117_800_000


def test_stateless_people_are_held_outside_the_displacement_total():
    labels = [o["label"] for o in DATA["composition"]["outside"]]
    assert "Stateless people" in labels
    part_labels = [p["label"] for p in DATA["composition"]["parts"]]
    assert "Stateless people" not in part_labels


def test_the_only_hundred_unit_composition_really_totals_one_hundred():
    """A 100-unit field is only honest where the source's own categories
    total 100 per cent - here, refugee hosting by income group."""
    finding = [f for f in DATA["findings"] if f["id"] == "who-hosts"][0]
    assert finding["chart"] == "income-groups"
    assert sum(v["value"] for v in finding["values"]) == 100


def test_no_finding_uses_a_hundred_unit_field_it_does_not_qualify_for():
    for finding in DATA["findings"]:
        if finding.get("chart") == "income-groups":
            assert sum(v["value"] for v in finding["values"]) == 100, finding["id"]


# ------------------------------------------------------------- findings

def test_findings_are_within_the_requested_range_and_fully_sourced():
    findings = DATA["findings"]
    assert 3 <= len(findings) <= 5
    for f in findings:
        for field in ("heading", "explanation", "reporting_year",
                      "source_section", "caveat", "source_quote"):
            assert f.get(field), f"{f['id']} missing {field}"


def test_no_finding_heading_uses_clickbait_language():
    banned = ("shocking", "you won't believe", "you will not believe",
              "insane", "unbelievable", "crazy", "mind-blowing")
    for f in DATA["findings"]:
        lowered = f["heading"].lower()
        assert not any(b in lowered for b in banned), f["heading"]


def test_chart_count_stays_within_the_six_chart_limit():
    """Four aligned-column small multiples share one form and one question,
    so they count as the three-year comparison; the rest are counted
    individually."""
    finding_charts = [f["chart"] for f in DATA["findings"] if f.get("chart")]
    core_charts = 1 + 1 + len(finding_charts)  # three-year + composition + findings
    assert core_charts <= 6, f"{core_charts} core charts"


# --------------------------------------------------- solutions framing

def test_solutions_are_not_presented_as_stages_of_one_process():
    solutions = DATA["solutions"]
    assert "not stages" in solutions["note"] or "never added" in solutions["note"]
    for item in solutions["items"]:
        assert item["caveat"], item["label"]


def test_return_figures_do_not_claim_returns_were_safe_or_permanent():
    returns = [i for i in DATA["solutions"]["items"] if "returned" in i["label"]][0]
    caveat = returns["caveat"].lower()
    assert "adverse" in caveat
    assert "not in itself evidence" in caveat or "does not" in caveat


def test_resettlement_carries_its_directly_reported_previous_year():
    item = [i for i in DATA["solutions"]["items"] if "resettlement" in i["label"].lower()][0]
    assert item["previous_year"]["value"] == 188_800
    assert item["previous_year"]["derivation"] == "reported"


# --------------------------------------- verification against the report

@pytest.mark.skipif(not CACHED_GT2025.exists(), reason="cached Global Trends 2025 text absent")
def test_every_source_quote_appears_in_the_cached_report():
    """Every quoted sentence in the dataset must be present verbatim in the
    official cached PDF text. This is what ties the displayed figures to the
    real document."""
    report = normalise(CACHED_GT2025.read_text(encoding="utf-8"))
    quotes = []
    for series, year, value in all_value_entries():
        if value.get("source_quote"):
            quotes.append((f"{series['metric_id']} {year}", value["source_quote"]))
    for f in DATA["findings"]:
        quotes.append((f"finding {f['id']}", f["source_quote"]))
    for p in DATA["composition"]["parts"]:
        quotes.append((f"composition {p['label']}", p["source_quote"]))
    for o in DATA["composition"]["outside"]:
        quotes.append((f"outside {o['label']}", o["source_quote"]))
    for i in DATA["solutions"]["items"]:
        quotes.append((f"solution {i['label']}", i["source_quote"]))

    missing = [name for name, q in quotes if normalise(q) not in report]
    assert not missing, f"quotes not found verbatim in the cached report: {missing}"


@pytest.mark.skipif(not CACHED_GT2025.exists(), reason="cached Global Trends 2025 text absent")
def test_headline_2025_figures_appear_in_the_cached_report():
    report = normalise(CACHED_GT2025.read_text(encoding="utf-8"))
    for needle in ("117.8 million", "35.6 million", "68.7 million",
                   "9.4 million", "129.4 million", "81,800", "188,800"):
        assert needle in report, needle


def test_catalogue_lists_all_three_global_trends_reports():
    catalogue = json.loads((REPO / "reports_catalog.json").read_text())
    titles = " ".join(entry["title"] for entry in catalogue)
    for year in (2023, 2024, 2025):
        assert str(year) in titles, f"Global Trends {year} not catalogued"
