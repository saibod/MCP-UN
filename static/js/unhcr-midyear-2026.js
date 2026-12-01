// ===================== UNHCR Mid-Year Trends 2026 =====================
// Provisional half-year figures, 1 January to 30 June 2026, as received on
// 20 October 2026.
//
// Kept deliberately separate from unhcr-data.js. That file holds the annual
// Global Trends series, and a half-year report must never stand in for a
// reporting year in it - there is a test asserting exactly that. This is a
// snapshot shown alongside the series, clearly labelled as provisional.
//
// Every figure here carries the sentence it came from, and those sentences
// are checked verbatim against reports_cache/896f373d4cc472a518cb.txt - the
// report committed to this repository - by
// tests/test_unhcr_midyear_2026.py. This file is generated; the quotes are
// not retyped by hand.
window.UNHCR_MIDYEAR_2026 = {
  "report": {
    "title": "UNHCR Mid-Year Trends 2026",
    "url": "https://www.unhcr.org/europe/mid-year-trends",
    "org": "UNHCR",
    "reporting_period": "1 January to 30 June 2026",
    "as_of": "Data as received on 20 October 2026",
    "cache_key": "896f373d4cc472a518cb"
  },
  "groups": [
    {
      "id": "totals",
      "title": "Two totals, not one",
      "lede": "The report publishes two global figures with different definitions. Mixing them up is the single easiest mistake to make with this document."
    },
    {
      "id": "composition",
      "title": "Who the 118.2 million are",
      "lede": "Six categories, reported separately. They do not sum to the headline total, and the report says why."
    },
    {
      "id": "flows",
      "title": "What moved in six months",
      "lede": "A nearly flat global total conceals large movements in both directions."
    },
    {
      "id": "hosting",
      "title": "Who is carrying it",
      "lede": "Hosting is not distributed the way most people assume."
    }
  ],
  "entries": [
    {
      "id": "forcibly_displaced",
      "group": "totals",
      "order": 1,
      "label": "Forcibly displaced people",
      "value": 118200000,
      "display": "118.2M",
      "derivation": "reported",
      "definition": "Refugees under UNHCR's mandate, Palestine refugees under UNRWA's mandate, asylum-seekers, internally displaced people, and other people in need of international protection.",
      "insight": "The headline total, and the one that compares with Global Trends - though over a half-year, not a reporting year.",
      "quote": "the number of forcibly displaced people worldwide was estimated at 118.2 million"
    },
    {
      "id": "protected_or_assisted",
      "group": "totals",
      "order": 2,
      "label": "People UNHCR protects and/or assists",
      "value": 121700000,
      "display": "121.7M",
      "derivation": "reported",
      "definition": "The forcibly displaced, plus people who returned home within the previous year, stateless people (most of whom are not forcibly displaced), and others UNHCR has extended protection or assistance to.",
      "insight": "A deliberately different count, 3.5 million larger. Quoting it as a displacement figure is the most common way this report gets misread.",
      "quote": "At mid-2026, this figure stood at 121.7 million people"
    },
    {
      "id": "change_since_end_2025",
      "group": "totals",
      "order": 3,
      "label": "Change since end-2025",
      "value": 344000,
      "display": "+344,000",
      "derivation": "reported",
      "insight": "Close to flat at the global level - which hides sharp rises and falls inside it.",
      "caveat": "A near-static global total does not mean a static year. The report attributes the movement underneath it to new displacement, new reporting and returns.",
      "quote": "The total represented a slight increase of 344,000 people or 0.3 per cent from the end of 2025"
    },
    {
      "id": "one_in_seventy",
      "group": "totals",
      "order": 4,
      "label": "Share of humanity displaced",
      "value": null,
      "display": "1 in 70",
      "derivation": "reported",
      "insight": "One person in every seventy on earth was forcibly displaced at the end of June 2026.",
      "quote": "one person in every 70 people globally was forcibly displaced"
    },
    {
      "id": "refugees_and_oip",
      "group": "composition",
      "order": 1,
      "label": "Refugees and other people in need of international protection",
      "value": 41700000,
      "display": "41.7M",
      "derivation": "reported",
      "insight": "Everyone who has crossed a border and is recognised as needing protection.",
      "level": "top",
      "quote": "41.7 million are refugees"
    },
    {
      "id": "unhcr_mandate_refugees",
      "group": "composition",
      "order": 2,
      "label": "Refugees under UNHCR's mandate",
      "value": 28500000,
      "display": "28.5M",
      "derivation": "reported",
      "level": "sub",
      "parent": "refugees_and_oip",
      "insight": "The figure most people mean by 'refugees' - and it is under a quarter of the headline total.",
      "quote": "28.5 million refugees under UNHCR’s mandate"
    },
    {
      "id": "other_people_in_need",
      "group": "composition",
      "order": 3,
      "label": "Other people in need of international protection",
      "value": 7200000,
      "display": "7.2M",
      "derivation": "reported",
      "level": "sub",
      "parent": "refugees_and_oip",
      "insight": "People who need protection but fall outside the refugee definition - most of the Venezuelan displacement sits here.",
      "quote": "7.2 million other people in need of international protection"
    },
    {
      "id": "unrwa_palestine_refugees",
      "group": "composition",
      "order": 4,
      "label": "Palestine refugees under UNRWA's mandate",
      "value": 6000000,
      "display": "6M",
      "derivation": "reported",
      "level": "sub",
      "parent": "refugees_and_oip",
      "insight": "Counted under a separate UN agency with its own mandate, which is why they appear as their own line.",
      "caveat": "UNRWA estimates 70 per cent of the 2 million IDPs in the Gaza Strip at mid-2026 were Palestine refugees under its mandate. They are counted once in the global total, not twice.",
      "quote": "6 million Palestine refugees under UNRWA’s mandate"
    },
    {
      "id": "asylum_seekers",
      "group": "composition",
      "order": 5,
      "label": "Asylum-seekers awaiting a decision",
      "value": 8600000,
      "display": "8.6M",
      "derivation": "reported",
      "level": "top",
      "insight": "Down 5 per cent on end-2025 - one of the few categories that fell.",
      "quote": "The estimated number of asylum-seekers awaiting a decision on their claim decreased to 8.6 million, five per cent fewer than at end-2025"
    },
    {
      "id": "idps",
      "group": "composition",
      "order": 6,
      "label": "Internally displaced people",
      "value": 69400000,
      "display": "69.4M",
      "derivation": "reported",
      "level": "top",
      "insight": "Still the largest group by far: most displaced people never cross a border.",
      "quote": "The estimated number of IDPs stood at 69.4 million, an increase of one per cent or 698,100 from the end of 2025"
    },
    {
      "id": "new_international_protection",
      "group": "flows",
      "order": 1,
      "label": "Newly applied for or granted international protection",
      "value": 1400000,
      "display": "1.4M",
      "derivation": "reported",
      "insight": "Down 34 per cent on the first half of 2025.",
      "quote": "A total of 1.4 million people newly applied for, or were granted, international protection in the first half of 2026"
    },
    {
      "id": "newly_displaced_internally",
      "group": "flows",
      "order": 2,
      "label": "Newly displaced inside their own country",
      "value": 4500000,
      "display": "4.5M",
      "derivation": "reported",
      "insight": "Up 55 per cent on the same period a year earlier - moving in the opposite direction to cross-border flight.",
      "quote": "4.5 million people were forced to flee within their own country, an increase of 55 per cent compared to the number reported in the same period of the previous year"
    },
    {
      "id": "refugee_returns",
      "group": "flows",
      "order": 3,
      "label": "Refugees who returned to their country of origin",
      "value": 1400000,
      "display": "1.4M",
      "derivation": "reported",
      "insight": "Over three-quarters went to just three countries: Afghanistan, Syria and Sudan.",
      "caveat": "The report describes these returns as often happening 'under adverse circumstances in countries of asylum and to extremely fragile conditions in countries of origin'. A return is not by itself evidence of a solution.",
      "quote": "Approximately 1.4 million refugees returned to their countries of origin"
    },
    {
      "id": "idp_returns",
      "group": "flows",
      "order": 4,
      "label": "IDPs who returned to their place of origin",
      "value": 3800000,
      "display": "3.8M",
      "derivation": "reported",
      "insight": "Larger than refugee returns, and concentrated in the Democratic Republic of the Congo.",
      "quote": "3.8 million internally displaced people returned to their places of origin in the first half of 2026"
    },
    {
      "id": "resettlement",
      "group": "flows",
      "order": 5,
      "label": "Refugees resettled or arriving by sponsorship",
      "value": 29100,
      "display": "29,100",
      "derivation": "reported",
      "insight": "Against 41.7 million refugees and others needing protection, resettlement remains a rounding error.",
      "quote": "There were 29,100 arrivals through resettlement or sponsorship pathways"
    },
    {
      "id": "low_and_middle_income",
      "group": "hosting",
      "order": 1,
      "label": "Hosted by low- and middle-income countries",
      "value": null,
      "display": "71%",
      "derivation": "reported",
      "insight": "The countries with the least resources host the clear majority.",
      "quote": "Low- and middle-income countries hosted 71 per cent of the world’s refugees and other people in need of international protection"
    },
    {
      "id": "least_developed_countries",
      "group": "hosting",
      "order": 2,
      "label": "Hosted by the Least Developed Countries",
      "value": null,
      "display": "27%",
      "derivation": "reported",
      "insight": "More than a quarter of the total is hosted by the world's poorest countries.",
      "quote": "The Least Developed Countries provided asylum to 27 per cent of the total"
    },
    {
      "id": "high_income",
      "group": "hosting",
      "order": 3,
      "label": "Hosted by high-income countries",
      "value": null,
      "display": "29%",
      "derivation": "reported",
      "insight": "The counterpart to the 71 per cent, and usually assumed to be the larger share.",
      "quote": "High income countries hosted 29 per cent of refugees"
    },
    {
      "id": "neighbouring_countries",
      "group": "hosting",
      "order": 4,
      "label": "Living in a country next to the one they fled",
      "value": null,
      "display": "65%",
      "derivation": "reported",
      "insight": "Two in three stay next door. Flight is usually short.",
      "quote": "65 per cent of refugees and other people in need of international protection lived in countries neighbouring their countries of origin"
    },
    {
      "id": "protracted",
      "group": "hosting",
      "order": 5,
      "label": "In protracted situations",
      "value": null,
      "display": "70%",
      "derivation": "reported",
      "insight": "Five years or more in exile with no solution in sight. Displacement is rarely temporary.",
      "quote": "70 per cent were in protracted situations"
    }
  ],
  "origins": {
    "label": "Five largest countries of origin at mid-2026",
    "derivation": "reported",
    "insight": "More than two in five of all forcibly displaced people worldwide came from these five countries.",
    "quote": "The five main countries of origin continued to be Sudan (12.6 million), Syria (11.1 million), Ukraine (9.1 million), Afghanistan (7.9 million) and Venezuela (7.7 million)",
    "countries": [
      {
        "name": "Sudan",
        "value": 12600000,
        "display": "12.6M",
        "note": "Three per cent less than at the end of 2025, as some Sudanese IDPs returned, including to Khartoum."
      },
      {
        "name": "Syria",
        "value": 11100000,
        "display": "11.1M"
      },
      {
        "name": "Ukraine",
        "value": 9100000,
        "display": "9.1M"
      },
      {
        "name": "Afghanistan",
        "value": 7900000,
        "display": "7.9M"
      },
      {
        "name": "Venezuela",
        "value": 7700000,
        "display": "7.7M"
      }
    ]
  },
  "non_additive_note": {
    "text": "The categories above are reported separately and are not additive. The report carries its own disclaimer, and Palestine refugees in Gaza who are also internally displaced are counted once in the global total rather than in two categories.",
    "quote": "Figures may not add up to totals per category due to rounding"
  },
  "provisional_note": {
    "text": "These are provisional half-year figures and are not a Global Trends reporting year. They cover 1 January to 30 June 2026 and must never stand in for an annual end-of-year total in the three-year series on the Dashboard.",
    "quote": "figures contained in this report should be considered provisional and subject to change"
  },
  "coverage_note": {
    "text": "Statistics were compiled for 189 countries, the same number as at the end of 2025. Demographic and sub-national breakdowns are published annually only, so the most recent of those is still end-2025.",
    "quote": "Statistics were received or compiled for 189 countries, the same as at the end of 2025"
  }
};
