"""Builds static/js/unhcr-midyear-2026.js from the cached Mid-Year Trends 2026
report, refusing to emit any figure whose source quote is not present verbatim
in that cache.

Re-run it after editing any figure or quote below:
    python tools/build_midyear_2026.py
It can be run from anywhere. tests/test_unhcr_midyear_2026.py re-checks every
quote independently of this script, so a hand-edit of the generated file that
drifts from the report is caught by the suite rather than by trust.
"""
import json
import re
import sys
from pathlib import Path

# Paths resolve from the repository root regardless of where this is run from.
REPO = Path(__file__).resolve().parent.parent
CACHE = REPO / "reports_cache" / "896f373d4cc472a518cb.txt"
OUT = REPO / "static" / "js" / "unhcr-midyear-2026.js"

CACHE_TEXT = re.sub(r"\s+", " ", CACHE.read_text(encoding="utf-8"))

REPORT = {
    "title": "UNHCR Mid-Year Trends 2026",
    "url": "https://www.unhcr.org/europe/mid-year-trends",
    "org": "UNHCR",
    "reporting_period": "1 January to 30 June 2026",
    "as_of": "Data as received on 20 October 2026",
    "cache_key": "896f373d4cc472a518cb",
}

# Every entry names its own quote. Nothing is paraphrased: the build fails if a
# quote is not in the cached report character for character.
ENTRIES = [
    # ---------------------------------------------------------- the two totals
    dict(
        id="forcibly_displaced", group="totals", order=1,
        label="Forcibly displaced people", value=118_200_000, display="118.2M",
        derivation="reported",
        definition="Refugees under UNHCR's mandate, Palestine refugees under UNRWA's mandate, asylum-seekers, internally displaced people, and other people in need of international protection.",
        insight="The headline total, and the one that compares with Global Trends - though over a half-year, not a reporting year.",
        quote="the number of forcibly displaced people worldwide was estimated at 118.2 million",
    ),
    dict(
        id="protected_or_assisted", group="totals", order=2,
        label="People UNHCR protects and/or assists", value=121_700_000, display="121.7M",
        derivation="reported",
        definition="The forcibly displaced, plus people who returned home within the previous year, stateless people (most of whom are not forcibly displaced), and others UNHCR has extended protection or assistance to.",
        insight="A deliberately different count, 3.5 million larger. Quoting it as a displacement figure is the most common way this report gets misread.",
        quote="At mid-2026, this figure stood at 121.7 million people",
    ),
    dict(
        id="change_since_end_2025", group="totals", order=3,
        label="Change since end-2025", value=344_000, display="+344,000",
        derivation="reported",
        insight="Close to flat at the global level - which hides sharp rises and falls inside it.",
        caveat="A near-static global total does not mean a static year. The report attributes the movement underneath it to new displacement, new reporting and returns.",
        quote="The total represented a slight increase of 344,000 people or 0.3 per cent from the end of 2025",
    ),
    dict(
        id="one_in_seventy", group="totals", order=4,
        label="Share of humanity displaced", value=None, display="1 in 70",
        derivation="reported",
        insight="One person in every seventy on earth was forcibly displaced at the end of June 2026.",
        quote="one person in every 70 people globally was forcibly displaced",
    ),

    # ------------------------------------------------------------ composition
    dict(
        id="refugees_and_oip", group="composition", order=1,
        label="Refugees and other people in need of international protection",
        value=41_700_000, display="41.7M", derivation="reported",
        insight="Everyone who has crossed a border and is recognised as needing protection.",
        # level "top" members are the three the report breaks the headline into.
        # level "sub" members are a breakdown OF one of them, named by `parent`.
        # The distinction is in the data rather than left to a renderer, because
        # treating all six as siblings double-counts 41.7 million people.
        level="top",
        quote="41.7 million are refugees",
    ),
    dict(
        id="unhcr_mandate_refugees", group="composition", order=2,
        label="Refugees under UNHCR's mandate", value=28_500_000, display="28.5M",
        derivation="reported", level="sub", parent="refugees_and_oip",
        insight="The figure most people mean by 'refugees' - and it is under a quarter of the headline total.",
        quote="28.5 million refugees under UNHCR’s mandate",
    ),
    dict(
        id="other_people_in_need", group="composition", order=3,
        label="Other people in need of international protection", value=7_200_000,
        display="7.2M", derivation="reported", level="sub", parent="refugees_and_oip",
        insight="People who need protection but fall outside the refugee definition - most of the Venezuelan displacement sits here.",
        quote="7.2 million other people in need of international protection",
    ),
    dict(
        id="unrwa_palestine_refugees", group="composition", order=4,
        label="Palestine refugees under UNRWA's mandate", value=6_000_000,
        display="6M", derivation="reported", level="sub", parent="refugees_and_oip",
        insight="Counted under a separate UN agency with its own mandate, which is why they appear as their own line.",
        caveat="UNRWA estimates 70 per cent of the 2 million IDPs in the Gaza Strip at mid-2026 were Palestine refugees under its mandate. They are counted once in the global total, not twice.",
        quote="6 million Palestine refugees under UNRWA’s mandate",
    ),
    dict(
        id="asylum_seekers", group="composition", order=5,
        label="Asylum-seekers awaiting a decision", value=8_600_000, display="8.6M",
        derivation="reported", level="top",
        insight="Down 5 per cent on end-2025 - one of the few categories that fell.",
        quote="The estimated number of asylum-seekers awaiting a decision on their claim decreased to 8.6 million, five per cent fewer than at end-2025",
    ),
    dict(
        id="idps", group="composition", order=6,
        label="Internally displaced people", value=69_400_000, display="69.4M",
        derivation="reported", level="top",
        insight="Still the largest group by far: most displaced people never cross a border.",
        quote="The estimated number of IDPs stood at 69.4 million, an increase of one per cent or 698,100 from the end of 2025",
    ),

    # ----------------------------------------------------- flows in the half-year
    dict(
        id="new_international_protection", group="flows", order=1,
        label="Newly applied for or granted international protection",
        value=1_400_000, display="1.4M", derivation="reported",
        insight="Down 34 per cent on the first half of 2025.",
        quote="A total of 1.4 million people newly applied for, or were granted, international protection in the first half of 2026",
    ),
    dict(
        id="newly_displaced_internally", group="flows", order=2,
        label="Newly displaced inside their own country", value=4_500_000,
        display="4.5M", derivation="reported",
        insight="Up 55 per cent on the same period a year earlier - moving in the opposite direction to cross-border flight.",
        quote="4.5 million people were forced to flee within their own country, an increase of 55 per cent compared to the number reported in the same period of the previous year",
    ),
    dict(
        id="refugee_returns", group="flows", order=3,
        label="Refugees who returned to their country of origin", value=1_400_000,
        display="1.4M", derivation="reported",
        insight="Over three-quarters went to just three countries: Afghanistan, Syria and Sudan.",
        caveat="The report describes these returns as often happening 'under adverse circumstances in countries of asylum and to extremely fragile conditions in countries of origin'. A return is not by itself evidence of a solution.",
        quote="Approximately 1.4 million refugees returned to their countries of origin",
    ),
    dict(
        id="idp_returns", group="flows", order=4,
        label="IDPs who returned to their place of origin", value=3_800_000,
        display="3.8M", derivation="reported",
        insight="Larger than refugee returns, and concentrated in the Democratic Republic of the Congo.",
        quote="3.8 million internally displaced people returned to their places of origin in the first half of 2026",
    ),
    dict(
        id="resettlement", group="flows", order=5,
        label="Refugees resettled or arriving by sponsorship", value=29_100,
        display="29,100", derivation="reported",
        insight="Against 41.7 million refugees and others needing protection, resettlement remains a rounding error.",
        quote="There were 29,100 arrivals through resettlement or sponsorship pathways",
    ),

    # ---------------------------------------------------------- who hosts them
    dict(
        id="low_and_middle_income", group="hosting", order=1,
        label="Hosted by low- and middle-income countries", value=None, display="71%",
        derivation="reported",
        insight="The countries with the least resources host the clear majority.",
        quote="Low- and middle-income countries hosted 71 per cent of the world’s refugees and other people in need of international protection",
    ),
    dict(
        id="least_developed_countries", group="hosting", order=2,
        label="Hosted by the Least Developed Countries", value=None, display="27%",
        derivation="reported",
        insight="More than a quarter of the total is hosted by the world's poorest countries.",
        quote="The Least Developed Countries provided asylum to 27 per cent of the total",
    ),
    dict(
        id="high_income", group="hosting", order=3,
        label="Hosted by high-income countries", value=None, display="29%",
        derivation="reported",
        insight="The counterpart to the 71 per cent, and usually assumed to be the larger share.",
        quote="High income countries hosted 29 per cent of refugees",
    ),
    dict(
        id="neighbouring_countries", group="hosting", order=4,
        label="Living in a country next to the one they fled", value=None, display="65%",
        derivation="reported",
        insight="Two in three stay next door. Flight is usually short.",
        quote="65 per cent of refugees and other people in need of international protection lived in countries neighbouring their countries of origin",
    ),
    dict(
        id="protracted", group="hosting", order=5,
        label="In protracted situations", value=None, display="70%",
        derivation="reported",
        insight="Five years or more in exile with no solution in sight. Displacement is rarely temporary.",
        quote="70 per cent were in protracted situations",
    ),
]

ORIGINS = dict(
    label="Five largest countries of origin at mid-2026",
    derivation="reported",
    insight="More than two in five of all forcibly displaced people worldwide came from these five countries.",
    quote="The five main countries of origin continued to be Sudan (12.6 million), Syria (11.1 million), Ukraine (9.1 million), Afghanistan (7.9 million) and Venezuela (7.7 million)",
    countries=[
        dict(name="Sudan", value=12_600_000, display="12.6M",
             note="Three per cent less than at the end of 2025, as some Sudanese IDPs returned, including to Khartoum."),
        dict(name="Syria", value=11_100_000, display="11.1M"),
        dict(name="Ukraine", value=9_100_000, display="9.1M"),
        dict(name="Afghanistan", value=7_900_000, display="7.9M"),
        dict(name="Venezuela", value=7_700_000, display="7.7M"),
    ],
)

GROUPS = [
    dict(id="totals", title="Two totals, not one",
         lede="The report publishes two global figures with different definitions. Mixing them up is the single easiest mistake to make with this document."),
    dict(id="composition", title="Who the 118.2 million are",
         lede="Six categories, reported separately. They do not sum to the headline total, and the report says why."),
    dict(id="flows", title="What moved in six months",
         lede="A nearly flat global total conceals large movements in both directions."),
    dict(id="hosting", title="Who is carrying it",
         lede="Hosting is not distributed the way most people assume."),
]

NON_ADDITIVE_NOTE = {
    "text": "The categories above are reported separately and are not additive. The report carries its own disclaimer, and Palestine refugees in Gaza who are also internally displaced are counted once in the global total rather than in two categories.",
    "quote": "Figures may not add up to totals per category due to rounding",
}

PROVISIONAL_NOTE = {
    "text": "These are provisional half-year figures and are not a Global Trends reporting year. They cover 1 January to 30 June 2026 and must never stand in for an annual end-of-year total in the three-year series on the Dashboard.",
    "quote": "figures contained in this report should be considered provisional and subject to change",
}

COVERAGE_NOTE = {
    "text": "Statistics were compiled for 189 countries, the same number as at the end of 2025. Demographic and sub-national breakdowns are published annually only, so the most recent of those is still end-2025.",
    "quote": "Statistics were received or compiled for 189 countries, the same as at the end of 2025",
}


def verify(quote, where):
    if quote not in CACHE_TEXT:
        print(f"  UNVERIFIED ({where}): {quote[:110]!r}")
        return False
    return True


def main():
    ok = True
    for e in ENTRIES:
        ok &= verify(e["quote"], e["id"])
    ok &= verify(ORIGINS["quote"], "origins")
    for note, name in ((NON_ADDITIVE_NOTE, "non_additive"),
                       (PROVISIONAL_NOTE, "provisional"),
                       (COVERAGE_NOTE, "coverage")):
        ok &= verify(note["quote"], name)
    if not ok:
        sys.exit("refusing to write: at least one quote is not in the cached report")

    # The composition hierarchy has to hold, or a renderer summing the group
    # double-counts 41.7 million people. Checked here as well as in the tests,
    # so a broken tree never reaches the file in the first place.
    by_id = {e["id"]: e for e in ENTRIES}
    comp = [e for e in ENTRIES if e["group"] == "composition"]
    for e in comp:
        if e.get("level") not in ("top", "sub"):
            sys.exit(f"refusing to write: {e['id']} has no composition level")
        if e.get("level") == "sub" and e.get("parent") not in by_id:
            sys.exit(f"refusing to write: {e['id']} names no real parent")
    for parent_id in {e["parent"] for e in comp if e.get("level") == "sub"}:
        kids = sum(e["value"] for e in comp if e.get("parent") == parent_id)
        if kids != by_id[parent_id]["value"]:
            sys.exit(f"refusing to write: children of {parent_id} sum to "
                     f"{kids:,}, not {by_id[parent_id]['value']:,}")
    top = sum(e["value"] for e in comp if e.get("level") == "top")
    print(f"  composition top-level sum: {top:,} vs headline 118,200,000 "
          f"(difference {top - 118_200_000:,}, non-additive by design)")

    payload = {
        "report": REPORT,
        "groups": GROUPS,
        "entries": ENTRIES,
        "origins": ORIGINS,
        "non_additive_note": NON_ADDITIVE_NOTE,
        "provisional_note": PROVISIONAL_NOTE,
        "coverage_note": COVERAGE_NOTE,
    }
    header = (
        "// ===================== UNHCR Mid-Year Trends 2026 =====================\n"
        "// Provisional half-year figures, 1 January to 30 June 2026, as received on\n"
        "// 20 October 2026.\n"
        "//\n"
        "// Kept deliberately separate from unhcr-data.js. That file holds the annual\n"
        "// Global Trends series, and a half-year report must never stand in for a\n"
        "// reporting year in it - there is a test asserting exactly that. This is a\n"
        "// snapshot shown alongside the series, clearly labelled as provisional.\n"
        "//\n"
        "// Every figure here carries the sentence it came from, and those sentences\n"
        "// are checked verbatim against reports_cache/896f373d4cc472a518cb.txt - the\n"
        "// report committed to this repository - by\n"
        "// tests/test_unhcr_midyear_2026.py. This file is generated; the quotes are\n"
        "// not retyped by hand.\n"
    )
    OUT.write_text(header + "window.UNHCR_MIDYEAR_2026 = " +
                   json.dumps(payload, indent=2, ensure_ascii=False) + ";\n",
                   encoding="utf-8")
    print(f"wrote {OUT} with {len(ENTRIES)} entries + {len(ORIGINS['countries'])} origin countries")
    print("every quote verified verbatim against the cached report")


if __name__ == "__main__":
    main()
