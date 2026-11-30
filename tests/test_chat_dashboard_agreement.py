"""The chat must not contradict the Dashboard.

The Chat tab and the Dashboard sit on the same site, and until now they
disagreed in public: the chat answered roughly 111.8 million displaced for
2024 and offered a 2023 figure, while the Dashboard - following Global
Trends - showed 123.2 million for 2024 and a deliberate blank for 2023.

The cause was not a wrong number anywhere. It was a blend:
get_refugee_population added refugees + asylum-seekers + IDPs + stateless
people into one "Total displaced". Statelessness is not displacement and
overlaps with the other categories, and the API's IDP field is UNHCR's own
operational caseload rather than IDMC's all-conflict total that the Global
Trends headline rests on. These tests hold the fix in place: the connector
reports each category separately, says why it cannot produce a headline
total, and the figures it points at instead are the ones the Dashboard
actually publishes.
"""
import json
import re
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

import main as app_main

REPO = Path(__file__).resolve().parent.parent


def gt_dataset():
    text = (REPO / "static" / "js" / "unhcr-data.js").read_text(encoding="utf-8")
    return json.loads(text.split("window.UNHCR_GLOBAL_TRENDS = ", 1)[1].rstrip()[:-1])


def displaced_values():
    """The forcibly-displaced series' per-year entries, keyed by year as a
    string exactly as the dataset stores them."""
    data = gt_dataset()
    series = [s for s in data["series"]
              if "forcibly displaced" in s["label"].lower()][0]
    return series["values"]


# Two origin->asylum rows for one year. Deliberately chosen so that a blended
# sum (2,300) could not be mistaken for any single category's total.
ROWS = [
    {"year": 2024, "coo_name": "Country A", "coa_name": "Country B",
     "refugees": 1000, "asylum_seekers": 100, "idps": 200, "stateless": 50},
    {"year": 2024, "coo_name": "Country C", "coa_name": "Country D",
     "refugees": 500, "asylum_seekers": 200, "idps": 150, "stateless": 100},
]


async def run_tool(rows=None):
    with patch.object(app_main, "_unhcr_get_all",
                      AsyncMock(return_value=(rows if rows is not None else ROWS, True))):
        return await app_main.get_refugee_population(2024, 2024)


# ------------------------------------------------- no blended total

@pytest.mark.asyncio
async def test_the_connector_never_reports_a_single_blended_total():
    """1000+100+200+50 + 500+200+150+100 = 2,300. That number must appear
    nowhere, under any label."""
    result = await run_tool()
    assert "2,300" not in result["text"]
    assert "2300" not in json.dumps(result["chart"])


@pytest.mark.asyncio
async def test_stateless_people_are_never_added_into_a_displacement_figure():
    result = await run_tool()
    text = result["text"]
    # Every category total is present on its own...
    assert "Refugees 1,500" in text
    assert "Asylum-seekers 300" in text
    assert "Stateless people 150" in text
    # ...and the only subtotal offered excludes stateless people and IDPs.
    assert "Refugees + asylum-seekers 1,800" in text


@pytest.mark.asyncio
async def test_the_chart_carries_one_series_per_category():
    result = await run_tool()
    chart = json.dumps(result["chart"])
    for label in ("Refugees", "Asylum-seekers", "Stateless people"):
        assert label in chart, label
    assert "Total displaced" not in chart


@pytest.mark.asyncio
async def test_nothing_in_the_output_is_labelled_a_displacement_total():
    result = await run_tool()
    blob = result["text"] + json.dumps(result["chart"])
    for forbidden in ("Total displaced", "Total: ", "total forcibly displaced figure for"):
        assert forbidden not in blob, forbidden


# ------------------------------------------------- the explanation

@pytest.mark.asyncio
async def test_the_output_explains_why_it_cannot_match_the_dashboard():
    text = await run_tool()
    text = text["text"]
    assert "will NOT match the Dashboard" in text
    assert "operational caseload" in text or "caseload UNHCR itself reports on" in text
    assert "IDMC" in text
    assert "double-counts" in text


@pytest.mark.asyncio
async def test_the_output_points_at_the_figures_the_dashboard_publishes():
    """The connector tells the model which figures to quote instead. Those
    must be the ones the Dashboard dataset actually holds, not numbers typed
    into the prompt from memory."""
    text = (await run_tool())["text"]
    values = displaced_values()

    assert "117.8 million" in text
    assert "123.2 million" in text
    assert values["2025"]["value"] == 117_800_000
    assert values["2024"]["value"] == 123_200_000


@pytest.mark.asyncio
async def test_the_connector_tolerates_rows_with_a_missing_year():
    """A row without a year must not crash the sort or invent a bucket."""
    rows = ROWS + [{"year": None, "coo_name": "X", "coa_name": "Y",
                    "refugees": 7, "asylum_seekers": 0, "idps": 0, "stateless": 0}]
    result = await run_tool(rows)
    assert "2024" in result["text"]


# ------------------------------------------------- the tool description

def test_the_tool_description_forbids_adding_the_categories():
    spec = [t for t in app_main.TOOLS
            if t["function"]["name"] == "get_refugee_population"][0]
    desc = spec["function"]["description"]
    assert "never add them together" in desc.lower()
    assert "cannot give a 'total forcibly displaced' figure" in desc
    assert "117.8 million" in desc and "123.2 million" in desc


# ------------------------------------------------- the system prompt

def prompt_text():
    for name in ("SYSTEM_PROMPT", "SYSTEM_MESSAGE", "BASE_SYSTEM_PROMPT"):
        if hasattr(app_main, name):
            return getattr(app_main, name)
    raise AssertionError("could not find the system prompt on main")


def test_the_prompt_states_the_dashboards_verified_figures():
    p = prompt_text()
    assert "117.8 million at end-2025" in p
    assert "123.2 million at end-2024" in p


def test_the_prompt_forbids_supplying_a_2023_total():
    """The Dashboard shows a deliberate blank for end-2023. The chat must not
    quietly fill it."""
    p = prompt_text()
    assert "end-2023 the Dashboard deliberately shows no value" in p
    assert "do not supply a" in p and "2023" in p


def test_the_prompt_explains_the_idp_definition_gap():
    p = prompt_text()
    assert "IDMC" in p
    assert "caseload" in p


def test_the_prompt_does_not_claim_the_connector_can_replace_global_trends():
    p = prompt_text()
    assert "never a substitute for it" in p


def test_the_idp_explanation_matches_the_datasets_own_methodology_note():
    """The prompt and the connector both tell the visitor that Global Trends
    counts IDPs via IDMC. That is not an assertion from memory - the dataset
    records it, sourced, and the two must not drift apart."""
    data = gt_dataset()
    series = [s for s in data["series"]
              if "forcibly displaced" in s["label"].lower()][0]
    assert "IDMC" in series["methodological_note"]
    assert "stateless" in series["excludes"].lower()


def test_the_dashboard_still_records_2023_as_unavailable():
    """If the dataset ever gains a verified 2023 total, the prompt paragraph
    above becomes wrong and must be revisited - so this is pinned too."""
    entry = displaced_values()["2023"]
    assert entry["derivation"] == "unavailable"
    assert "value" not in entry, "2023 now has a value - revisit the prompt paragraph"
