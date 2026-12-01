"""Data contract for the UNHCR Mid-Year Trends 2026 snapshot.

Mid-Year Trends is a half-year report, and the risk it carries is not a wrong
number - it is being quietly treated as a reporting year, or having its two
different global totals mixed up. 118.2 million is the forcibly displaced
total; 121.7 million is the population UNHCR protects and/or assists, which
includes returnees and stateless people. Quoting the second as a displacement
figure is the easiest mistake to make with this document.

These tests check the figures against the report committed to this repository,
independently of tools/build_midyear_2026.py, so a hand-edit of the generated
file that drifts from the source is caught here rather than trusted.
"""
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DATA_JS = REPO / "static" / "js" / "unhcr-midyear-2026.js"
CACHE = REPO / "reports_cache" / "896f373d4cc472a518cb.txt"

HEADLINE = 118_200_000


def load():
    text = DATA_JS.read_text(encoding="utf-8")
    marker = "window.UNHCR_MIDYEAR_2026 = "
    assert marker in text, "the dataset must be a single assignment"
    payload = text.split(marker, 1)[1].rstrip()
    assert payload.endswith(";")
    return json.loads(payload[:-1])


DATA = load()
ENTRIES = DATA["entries"]
BY_ID = {e["id"]: e for e in ENTRIES}
CACHE_TEXT = re.sub(r"\s+", " ", CACHE.read_text(encoding="utf-8"))


# --------------------------------------------------- verification against source

def test_every_figure_quotes_the_report_verbatim():
    """The whole point of the file. Every displayed figure carries the sentence
    it came from, and that sentence must be in the cached report character for
    character - not paraphrased, not reconstructed from memory."""
    missing = [e["id"] for e in ENTRIES if e["quote"] not in CACHE_TEXT]
    assert not missing, f"quotes not found in the cached report: {missing}"


def test_the_notes_and_origins_also_quote_the_report():
    for key in ("non_additive_note", "provisional_note", "coverage_note"):
        assert DATA[key]["quote"] in CACHE_TEXT, key
    assert DATA["origins"]["quote"] in CACHE_TEXT


def test_each_quote_actually_contains_the_figure_it_supports():
    """A quote that is genuinely in the report but does not mention the number
    beside it would verify while proving nothing."""
    for e in ENTRIES:
        if e["display"] in ("1 in 70",):
            continue  # phrased in words in the source, checked separately below
        token = e["display"].rstrip("M%+").lstrip("+")
        assert token.replace(",", "") in e["quote"].replace(",", ""), \
            f"{e['id']}: quote does not contain {e['display']}"


def test_the_one_in_seventy_claim_is_quoted_as_the_report_phrases_it():
    e = BY_ID["one_in_seventy"]
    assert "every 70 people globally was forcibly displaced" in e["quote"]


def test_the_cached_report_is_the_one_the_dataset_names():
    assert DATA["report"]["cache_key"] in str(CACHE)
    assert CACHE.exists()


# ------------------------------------------------------------ the two totals

def test_both_global_totals_are_present_and_distinguished():
    """If only one were carried, the other would eventually be quoted in its
    place. Both are here, each with its own definition."""
    fd = BY_ID["forcibly_displaced"]
    pa = BY_ID["protected_or_assisted"]
    assert fd["value"] == HEADLINE
    assert pa["value"] == 121_700_000
    assert fd["definition"] != pa["definition"]
    assert "stateless" in pa["definition"].lower()
    assert "stateless" not in fd["definition"].lower()


def test_the_broader_total_warns_against_being_read_as_displacement():
    pa = BY_ID["protected_or_assisted"]
    assert "misread" in pa["insight"] or "displacement figure" in pa["insight"]


# ------------------------------------------------------------- composition

def test_every_composition_entry_declares_its_level():
    for e in ENTRIES:
        if e["group"] != "composition":
            continue
        assert e.get("level") in ("top", "sub"), e["id"]
        if e["level"] == "sub":
            assert e.get("parent") in BY_ID, e["id"]


def test_sub_categories_sum_exactly_to_their_parent():
    comp = [e for e in ENTRIES if e["group"] == "composition"]
    parents = {e["parent"] for e in comp if e["level"] == "sub"}
    assert parents, "the breakdown of refugees should be present"
    for pid in parents:
        kids = sum(e["value"] for e in comp if e.get("parent") == pid)
        assert kids == BY_ID[pid]["value"], f"{pid}: children sum to {kids:,}"


def test_summing_the_whole_composition_group_is_not_the_total():
    """Reading the group flat double-counts the refugee breakdown. The data
    carries the hierarchy precisely so a renderer cannot do this by accident -
    this test states the number that proves it matters."""
    flat = sum(e["value"] for e in ENTRIES
               if e["group"] == "composition" and e["value"])
    assert flat == 161_400_000
    assert flat != HEADLINE


def test_the_top_level_categories_do_not_sum_to_the_headline_either():
    """They come to 119.7 million against a 118.2 million headline. That gap is
    the report's own rounding and its single-counting of Palestine refugees in
    Gaza who are also internally displaced - so the categories must never be
    presented as adding up."""
    top = sum(e["value"] for e in ENTRIES
              if e["group"] == "composition" and e.get("level") == "top")
    assert top == 119_700_000
    assert top != HEADLINE
    assert DATA["non_additive_note"]["text"]
    assert "not additive" in DATA["non_additive_note"]["text"]


def test_the_gaza_single_count_is_disclosed_where_it_arises():
    e = BY_ID["unrwa_palestine_refugees"]
    assert "counted once" in e["caveat"]


# --------------------------------------------- never a Global Trends year

def test_the_snapshot_states_its_half_year_period():
    assert DATA["report"]["reporting_period"] == "1 January to 30 June 2026"
    assert "20 October 2026" in DATA["report"]["as_of"]


def test_the_snapshot_refuses_to_stand_in_for_an_annual_figure():
    note = DATA["provisional_note"]["text"]
    assert "provisional" in note.lower()
    assert "never stand in" in note
    assert "Global Trends" in note


def test_it_is_kept_out_of_the_annual_global_trends_series():
    """The Dashboard's three-year series must stay 2023-2025 annual figures.
    A half-year total appearing there would silently change what the chart
    means."""
    gt = json.loads(
        (REPO / "static" / "js" / "unhcr-data.js").read_text(encoding="utf-8")
        .split("window.UNHCR_GLOBAL_TRENDS = ", 1)[1].rstrip()[:-1]
    )
    assert gt["reporting_years"] == [2023, 2024, 2025]
    for series in gt["series"]:
        assert "mid-2026" not in json.dumps(series)
        for year in series["values"]:
            assert year in ("2023", "2024", "2025"), year


def test_the_midyear_total_is_not_confused_with_the_end_2025_total():
    """117.8 million at end-2025 and 118.2 million at mid-2026 are close
    enough to be swapped by accident. They must stay distinct values."""
    gt = json.loads(
        (REPO / "static" / "js" / "unhcr-data.js").read_text(encoding="utf-8")
        .split("window.UNHCR_GLOBAL_TRENDS = ", 1)[1].rstrip()[:-1]
    )
    annual = [s for s in gt["series"]
              if "forcibly displaced" in s["label"].lower()][0]
    assert annual["values"]["2025"]["value"] == 117_800_000
    assert BY_ID["forcibly_displaced"]["value"] == HEADLINE
    assert annual["values"]["2025"]["value"] != HEADLINE


# ------------------------------------------------------------- structure

def test_every_entry_has_what_the_page_needs():
    for e in ENTRIES:
        for field in ("id", "group", "label", "display", "derivation",
                      "insight", "quote"):
            assert e.get(field), f"{e.get('id')} is missing {field}"


def test_entry_ids_are_unique():
    ids = [e["id"] for e in ENTRIES]
    assert len(ids) == len(set(ids))


def test_every_entry_belongs_to_a_declared_group_and_every_group_is_used():
    declared = {g["id"] for g in DATA["groups"]}
    used = {e["group"] for e in ENTRIES}
    assert used == declared, (used, declared)
    for g in DATA["groups"]:
        assert g["title"] and g["lede"], g["id"]


def test_every_figure_says_whether_it_was_reported_or_calculated():
    for e in ENTRIES:
        assert e["derivation"] in ("reported", "calculated"), e["id"]
        if e["derivation"] == "calculated":
            assert e.get("formula"), f"{e['id']} is calculated but shows no formula"


def test_nothing_here_is_calculated_without_showing_its_arithmetic():
    """Everything in this snapshot is quoted directly, so there should be no
    derived figures at all. If one is added later it must carry a formula -
    the assertion above enforces that; this records the current state."""
    assert all(e["derivation"] == "reported" for e in ENTRIES)


def test_the_source_url_is_an_official_unhcr_page():
    from urllib.parse import urlparse
    host = urlparse(DATA["report"]["url"]).hostname
    assert host and (host == "unhcr.org" or host.endswith(".unhcr.org")), host


def test_the_report_is_in_the_catalogue():
    catalogue = json.loads((REPO / "reports_catalog.json").read_text())
    assert any(e["url"] == DATA["report"]["url"] for e in catalogue)


# ----------------------------------------------------------------- origins

def test_the_five_largest_origins_are_recorded_in_order():
    countries = DATA["origins"]["countries"]
    assert [c["name"] for c in countries] == \
        ["Sudan", "Syria", "Ukraine", "Afghanistan", "Venezuela"]
    values = [c["value"] for c in countries]
    assert values == sorted(values, reverse=True), "must be ordered largest first"


def test_each_origin_figure_appears_in_the_quoted_sentence():
    quote = DATA["origins"]["quote"]
    for c in DATA["origins"]["countries"]:
        assert c["display"].replace("M", " million") in quote, c["name"]


def test_the_chat_prompt_carries_the_same_figures_as_the_dataset():
    """The prompt states the mid-year figures so the chat does not contradict
    what the page shows. Read out of the dataset here rather than retyped, so
    the two cannot drift."""
    import main as app_main
    prompt = app_main.SYSTEM_PROMPT
    for eid in ("forcibly_displaced", "protected_or_assisted", "asylum_seekers",
                "idps", "refugees_and_oip", "unhcr_mandate_refugees",
                "other_people_in_need"):
        figure = BY_ID[eid]["display"].replace("M", " million")
        assert figure in prompt, f"{eid} ({figure}) is missing from the prompt"


def test_the_chat_prompt_states_the_two_totals_are_not_interchangeable():
    import main as app_main
    prompt = app_main.SYSTEM_PROMPT
    assert "not interchangeable" in prompt
    assert "121.7 million as a displacement figure" in prompt
    assert "never add them up" in prompt


def test_the_chat_prompt_forbids_treating_mid_year_as_an_annual_figure():
    import main as app_main
    prompt = app_main.SYSTEM_PROMPT
    assert "not a Global Trends" in prompt
    assert "half-year snapshot" in prompt


def test_the_origins_are_a_subset_of_the_total_not_a_breakdown_of_it():
    """These five are countries of origin and together are stated as more than
    two in five of the total. They are not a partition, so they must never be
    presented as summing to the headline."""
    total = sum(c["value"] for c in DATA["origins"]["countries"])
    assert total < HEADLINE
    assert "two in five" in DATA["origins"]["insight"]
