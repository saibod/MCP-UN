// ===================== Verified UNHCR Global Trends dataset =====================
// Single source of truth for every UNHCR figure in the Dashboard story.
// Loaded as a plain synchronous script (not fetched) so the exact official
// values are in the DOM from first paint, with no loading state, no race
// against the motion layer and no network failure mode.
//
// Every value carries its own provenance: the report it came from, whether
// UNHCR reported it directly or this project calculated it from a change
// the report states, the population counted, and what is excluded. A year
// with no verified value is marked unavailable and rendered as a visible
// gap - never estimated, interpolated, or filled in from a non-UNHCR source.
//
// tests/test_unhcr_global_trends.py parses this file by stripping the single
// assignment below, so keep it as one `window.X = <json>;` statement.
window.UNHCR_GLOBAL_TRENDS = {
  "schema": "unhcr-global-trends/1",
  "reporting_years": [
    2023,
    2024,
    2025
  ],
  "about": "Verified UNHCR Global Trends figures used by the Dashboard's UNHCR story. Every value carries its own provenance: which report it came from, whether UNHCR reported it directly or this project calculated it from figures the report states, the population it counts, and what it excludes. Nothing here is estimated, interpolated or filled in from a non-UNHCR source. A year with no verified value is marked unavailable and rendered as a visible gap rather than a guess.",
  "reports": [
    {
      "reporting_year": 2025,
      "title": "UNHCR Global Trends: Forced Displacement in 2025",
      "url": "https://www.unhcr.org/sites/default/files/2026-06/global-trends-report-2025.pdf",
      "landing_url": "https://www.unhcr.org/global-trends",
      "publication_date": "2026-06",
      "publication_date_precision": "month",
      "publication_date_note": "The month is taken from UNHCR's own file path for the report (2026-06). The exact day of publication is not stated in the text this project has cached, so it is not shown.",
      "as_of_date": "2026-05-01",
      "as_of_note": "The report states its data are based on information received as of 1 May 2026 unless otherwise indicated.",
      "availability": "cached",
      "cache_file": "reports_cache/1255bccfced1e366779a.txt",
      "comparability_warning": "UNHCR states these figures are provisional and subject to change, because adjustments may appear later in the year in the Refugee Data Finder. Figures are rounded to the nearest hundred or thousand.",
      "used_by": [
        "three-years",
        "composition",
        "context",
        "solutions"
      ]
    },
    {
      "reporting_year": 2024,
      "title": "UNHCR Global Trends Report 2024",
      "url": "https://www.unhcr.org/sites/default/files/2025-06/global-trends-report-2024.pdf",
      "landing_url": "https://www.unhcr.org/global-trends",
      "publication_date": "2025-06",
      "publication_date_precision": "month",
      "as_of_date": null,
      "availability": "catalogued_not_cached",
      "availability_note": "This report is listed in the project's source catalogue but its text is not cached in this repository, and unhcr.org is not reachable from the environment this build ran in. The 2024 values shown are therefore taken from what the 2025 report itself states about end-2024, not from the 2024 report.",
      "comparability_warning": "Where a 2024 value is shown, it is either quoted by the 2025 report directly or calculated from a change the 2025 report states. Values published in the 2024 report itself may differ slightly, because UNHCR revises figures between editions.",
      "used_by": [
        "three-years",
        "solutions"
      ]
    },
    {
      "reporting_year": 2023,
      "title": "UNHCR Global Trends Report 2023",
      "url": "https://www.unhcr.org/global-trends",
      "landing_url": "https://www.unhcr.org/global-trends",
      "publication_date": null,
      "as_of_date": null,
      "availability": "unavailable",
      "availability_note": "This report is not cached in this repository, and unhcr.org could not be reached from the environment this build ran in. The 2025 report does not restate end-2023 totals in its text, so no end-2023 value could be verified. Rather than estimate one, 2023 is shown as a gap.",
      "comparability_warning": "No verified end-2023 value is available in this build.",
      "used_by": []
    }
  ],
  "series": [
    {
      "metric_id": "forcibly_displaced",
      "label": "Forcibly displaced people",
      "unit": "people",
      "population_category": "Refugees under UNHCR's mandate, Palestine refugees under UNRWA's mandate, asylum seekers, internally displaced people, and other people in need of international protection",
      "geographic_scope": "Worldwide",
      "definition": "People forced from their homes by persecution, conflict, violence, human rights violations or events seriously disturbing public order, who were still displaced at the end of the reporting year.",
      "excludes": "Stateless people who have not been displaced. Most stateless people have never been forcibly displaced, so they are counted separately.",
      "comparability": "comparable",
      "methodological_note": "UNHCR uses IDMC's figure for internally displaced people in this total. Palestine refugees in Gaza who are also internally displaced are counted only once.",
      "values": {
        "2023": {
          "derivation": "unavailable",
          "reason": "no_verified_source"
        },
        "2024": {
          "value": 123200000,
          "display": "123.2M",
          "derivation": "calculated",
          "formula": "117,800,000 + 5,400,000",
          "source_reporting_year": 2025,
          "source_quote": "This represents 5.4 million fewer people remaining displaced than at the end of 2024, a decline of 4 per cent.",
          "source_section": "Chapter 1, How is global forced displacement changing?",
          "consistency_check": "5.4 / 123.2 = 4.4 per cent, consistent with the 4 per cent decline the report states."
        },
        "2025": {
          "value": 117800000,
          "display": "117.8M",
          "derivation": "reported",
          "source_reporting_year": 2025,
          "source_quote": "At the end of 2025, the number of forcibly displaced people worldwide was estimated at 117.8 million.",
          "source_section": "Statistics for forcibly displaced and all other people protected and/or assisted by UNHCR"
        }
      }
    },
    {
      "metric_id": "refugees_and_oip_unhcr",
      "label": "Refugees and other people in need of international protection under UNHCR's mandate",
      "unit": "people",
      "population_category": "Refugees, people in a refugee-like situation, and other people in need of international protection under UNHCR's mandate",
      "geographic_scope": "Worldwide",
      "definition": "People recognised as refugees under UNHCR's mandate, people in a refugee-like situation, and other people in need of international protection. It does not include Palestine refugees under UNRWA's mandate.",
      "excludes": "Palestine refugees under UNRWA's mandate, asylum seekers awaiting a decision, and internally displaced people.",
      "comparability": "comparable_with_note",
      "methodological_note": "During 2025 some people in a refugee-like situation were reclassified as other people in need of international protection, notably in Kazakhstan, Kyrgyzstan and Tajikistan. The combined figure shown here absorbs that reclassification, but its internal split changed.",
      "values": {
        "2023": {
          "derivation": "unavailable",
          "reason": "no_verified_source"
        },
        "2024": {
          "value": 36800000,
          "display": "≈36.8M",
          "derivation": "calculated",
          "approximate": true,
          "formula": "35,600,000 + 1,200,000",
          "source_reporting_year": 2025,
          "source_quote": "The number of refugees under UNHCR's mandate, including people in a refugee-like situation and other people in need of international protection, fell by nearly 1.2 million people to 35.6 million at end-2025.",
          "source_section": "Chapter 1",
          "consistency_check": "The report separately describes this as 3 per cent lower than end-2024, which would give about 36.7 million. The two descriptions agree within the report's own rounding, so the value is shown as approximate."
        },
        "2025": {
          "value": 35600000,
          "display": "35.6M",
          "derivation": "reported",
          "source_reporting_year": 2025,
          "source_quote": "stood at 35.6 million, also 3 per cent lower than end-2024",
          "source_section": "Chapter 2, Refugees"
        }
      }
    },
    {
      "metric_id": "idps",
      "label": "Internally displaced people",
      "unit": "people",
      "population_category": "Internally displaced people",
      "geographic_scope": "Worldwide",
      "definition": "People displaced by conflict or violence who remain inside their own country and have not crossed an international border.",
      "excludes": "Anyone who crossed a border. Internally displaced people are not refugees and are not asylum seekers.",
      "comparability": "comparable_with_note",
      "methodological_note": "This figure comes from the Internal Displacement Monitoring Centre, the source UNHCR uses for the global forcibly displaced total. UNHCR separately reports 64.2 million conflict-affected internally displaced people that it protects or assists at end-2025. The two counts measure different things and should not be used interchangeably.",
      "values": {
        "2023": {
          "derivation": "unavailable",
          "reason": "no_verified_source"
        },
        "2024": {
          "value": 73600000,
          "display": "73.6M",
          "derivation": "calculated",
          "formula": "68,700,000 + 4,900,000",
          "source_reporting_year": 2025,
          "source_quote": "IDPs accounted for 58 per cent of all those forced to flee, with 68.7 million remaining in displacement, 7 per cent, or 4.9 million, fewer than at the end of 2024.",
          "source_section": "Chapter 1"
        },
        "2025": {
          "value": 68700000,
          "display": "68.7M",
          "derivation": "reported",
          "source_reporting_year": 2025,
          "source_quote": "IDPs accounted for 58 per cent of all those forced to flee, with 68.7 million remaining in displacement",
          "source_section": "Chapter 1"
        }
      }
    },
    {
      "metric_id": "refugees_in_ldcs",
      "label": "Refugees hosted by the Least Developed Countries",
      "unit": "people",
      "population_category": "Refugees and other people in need of international protection",
      "geographic_scope": "The 44 Least Developed Countries",
      "definition": "Refugees and other people in need of international protection hosted by the 44 countries the United Nations classifies as Least Developed Countries.",
      "excludes": "Internally displaced people and asylum seekers are not counted in this figure.",
      "comparability": "comparable",
      "methodological_note": "Both years are stated directly by the 2025 report, so this is the one headline comparison in this set where the earlier year is quoted by UNHCR rather than calculated here.",
      "values": {
        "2023": {
          "derivation": "unavailable",
          "reason": "no_verified_source"
        },
        "2024": {
          "value": 8400000,
          "display": "8.4M",
          "derivation": "reported",
          "source_reporting_year": 2025,
          "source_quote": "At the end of 2025, the number of refugees in Least Developed Countries stood at 9.4 million, 12 per cent more than at end-2024 (8.4 million).",
          "source_section": "Chapter 2, Where refugees are hosted"
        },
        "2025": {
          "value": 9400000,
          "display": "9.4M",
          "derivation": "reported",
          "source_reporting_year": 2025,
          "source_quote": "At the end of 2025, the number of refugees in Least Developed Countries stood at 9.4 million, 12 per cent more than at end-2024 (8.4 million).",
          "source_section": "Chapter 2, Where refugees are hosted"
        }
      }
    }
  ],
  "composition": {
    "title": "What the 117.8 million contains",
    "reporting_year": 2025,
    "total": {
      "value": 117800000,
      "display": "117.8M"
    },
    "additive": false,
    "additive_note": "These five groups do not add up to 117.8 million. Adding them gives about 119.4 million, because Palestine refugees in Gaza who are also internally displaced appear in two of these categories and UNHCR counts them only once in the total. This is why the groups are shown side by side rather than stacked or combined into one circle.",
    "parts": [
      {
        "label": "Internally displaced people",
        "value": 68700000,
        "display": "68.7M",
        "derivation": "reported",
        "definition": "Displaced inside their own country. They have not crossed a border and are not refugees.",
        "source_quote": "Globally, IDMC reports 68.7 million IDPs while UNHCR reports 64.2 million"
      },
      {
        "label": "Refugees under UNHCR's mandate",
        "value": 28500000,
        "display": "28.5M",
        "derivation": "calculated",
        "definition": "27 million recognised refugees plus 1.5 million people in a refugee-like situation.",
        "source_quote": "This includes 27 million refugees under UNHCR's mandate, 1.5 million people in a refugee-like situation and 7.2 million other people in need of international protection.",
        "formula": "27,000,000 + 1,500,000",
        "derivation_note": "The report's Trends at a Glance graphic prints 28.5 million, but that line is not machine-readable in the cached text, so the figure is reconstructed from the two components the report states in prose."
      },
      {
        "label": "Asylum seekers",
        "value": 9000000,
        "display": "9M",
        "derivation": "reported",
        "definition": "People who have applied for international protection and are still waiting for a decision on their claim.",
        "source_quote": "asylum-seekers awaiting decisions on their claims growing by 645,300 to almost 9 million"
      },
      {
        "label": "Other people in need of international protection",
        "value": 7200000,
        "display": "7.2M",
        "derivation": "reported",
        "definition": "People outside their country who need international protection but are not counted as refugees in the host country's statistics.",
        "source_quote": "7.2 million other people in need of international protection"
      },
      {
        "label": "Palestine refugees under UNRWA's mandate",
        "value": 6000000,
        "display": "6M",
        "derivation": "reported",
        "definition": "Palestine refugees registered with UNRWA, a separate United Nations agency with its own mandate.",
        "source_quote": "6 million Palestine refugees under UNRWA's mandate"
      }
    ],
    "outside": [
      {
        "label": "Stateless people",
        "value": 4500000,
        "display": "4.5M",
        "note": "UNHCR reports 4.5 million stateless people. About 1.6 million of them are also displaced. The rest have never been forcibly displaced, so statelessness is counted separately and is not a slice of the 117.8 million.",
        "source_quote": "In total, UNHCR reports 4.5 million stateless people. About 1.6 million stateless people worldwide are also displaced."
      }
    ],
    "source_reporting_year": 2025
  },
  "findings": [
    {
      "id": "refugee-word",
      "heading": "The same report gives four different answers to \"how many refugees are there?\"",
      "explanation": "Each of these counts is correct. They differ because each one includes a different group of people. This is why a refugee total from one page rarely matches a refugee total from another.",
      "reporting_year": 2025,
      "source_section": "Trends at a Glance and Chapter 2",
      "caveat": "All four figures describe the end of 2025. None of them include internally displaced people, who are the largest displaced group of all.",
      "chart": "refugee-definitions",
      "values": [
        {
          "label": "Recognised refugees under UNHCR's mandate",
          "value": 27000000,
          "display": "27M"
        },
        {
          "label": "Plus people in a refugee-like situation",
          "value": 28500000,
          "display": "28.5M"
        },
        {
          "label": "Plus other people in need of international protection",
          "value": 35600000,
          "display": "35.6M"
        },
        {
          "label": "Plus Palestine refugees under UNRWA's mandate",
          "value": 41600000,
          "display": "41.6M"
        }
      ],
      "source_quote": "This includes 27 million refugees under UNHCR's mandate, 1.5 million people in a refugee-like situation and 7.2 million other people in need of international protection."
    },
    {
      "id": "inside-borders",
      "heading": "Most displaced people never crossed a border",
      "explanation": "Internally displaced people made up 58 per cent of everyone forcibly displaced at the end of 2025. They are displaced inside their own country, so they are not refugees and cannot claim asylum abroad.",
      "reporting_year": 2025,
      "source_section": "Chapter 1",
      "caveat": "This share uses IDMC's count of internally displaced people. UNHCR's own count of the conflict-affected internally displaced people it protects or assists is lower, at 64.2 million.",
      "chart": null,
      "values": [
        {
          "label": "Displaced inside their own country",
          "value": 58,
          "display": "58%"
        },
        {
          "label": "Displaced across a border",
          "value": 42,
          "display": "42%"
        }
      ],
      "source_quote": "IDPs accounted for 58 per cent of all those forced to flee, with 68.7 million remaining in displacement"
    },
    {
      "id": "who-hosts",
      "heading": "The poorest countries host the most refugees, not the richest",
      "explanation": "The 44 Least Developed Countries account for about 1.4 per cent of global gross domestic product, yet they hosted around 26 per cent of the world's refugees. Low and middle income countries together hosted 68 per cent.",
      "reporting_year": 2025,
      "source_section": "Chapter 2, Where refugees are hosted",
      "caveat": "UNHCR notes these shares do not total exactly 100 per cent, because some countries, notably Ethiopia and Venezuela, received no income group classification for 2025. Those countries are shown here as not classified.",
      "chart": "income-groups",
      "values": [
        {
          "label": "Low income",
          "value": 18,
          "display": "18%"
        },
        {
          "label": "Lower middle income",
          "value": 17,
          "display": "17%"
        },
        {
          "label": "Upper middle income",
          "value": 33,
          "display": "33%"
        },
        {
          "label": "High income",
          "value": 29,
          "display": "29%"
        },
        {
          "label": "Not classified",
          "value": 3,
          "display": "3%"
        }
      ],
      "source_quote": "Together, they account for 1.4 per cent of global gross domestic product, yet they were responsible for hosting nearly 26 per cent of all refugees worldwide."
    },
    {
      "id": "close-to-home",
      "heading": "Most refugees stay in a country next to their own",
      "explanation": "65 per cent of refugees and other people in need of international protection lived in a country bordering the one they left. Seventy per cent had been displaced for five years or more.",
      "reporting_year": 2025,
      "source_section": "Trends at a Glance",
      "caveat": "The 70 per cent figure describes protracted situations as a whole, not the circumstances of any individual. UNHCR revised this definition, so it is not directly comparable with earlier years.",
      "chart": null,
      "values": [
        {
          "label": "Hosted in a neighbouring country",
          "value": 65,
          "display": "65%"
        },
        {
          "label": "In a protracted situation of five years or more",
          "value": 70,
          "display": "70%"
        }
      ],
      "source_quote": "65 per cent of refugees and other people in need of international protection lived in countries neighbouring their countries of origin."
    },
    {
      "id": "protects-assists",
      "heading": "UNHCR's other headline number is larger, and counts different people",
      "explanation": "Alongside the 117.8 million forcibly displaced, UNHCR reports 129.4 million people it protects or assists. That larger number adds people who returned home within the past year, stateless people, host community members and others. The two numbers answer different questions and should never be compared as if they were the same measure.",
      "reporting_year": 2025,
      "source_section": "Statistics for forcibly displaced and all other people protected and/or assisted by UNHCR",
      "caveat": "Because the larger figure includes people who are not displaced at all, it is not a bigger estimate of displacement. It is a count of a different population.",
      "chart": null,
      "values": [
        {
          "label": "Forcibly displaced",
          "value": 117800000,
          "display": "117.8M"
        },
        {
          "label": "Protected or assisted by UNHCR",
          "value": 129400000,
          "display": "129.4M"
        }
      ],
      "source_quote": "At the end of 2025, this figure stood at 129.4 million people."
    }
  ],
  "solutions": {
    "title": "What returns and resettlement actually mean",
    "reporting_year": 2025,
    "note": "These are different outcomes with different legal meanings. They are not stages of one process and are never added together.",
    "items": [
      {
        "label": "Refugees who returned to their country of origin",
        "value": 4400000,
        "display": "4.4M",
        "derivation": "reported",
        "definition": "Refugees recorded as having returned across a border to the country they fled during 2025.",
        "caveat": "UNHCR states that many returns happened under adverse circumstances, to areas where insecurity persists and services or infrastructure are damaged or missing. A recorded return is not in itself evidence that the return was safe, voluntary or permanent.",
        "source_quote": "Nearly 4.4 million refugees returned to their countries of origin in 2025"
      },
      {
        "label": "Refugee and internal returns combined",
        "value": 14700000,
        "display": "14.7M",
        "derivation": "reported",
        "definition": "Refugee returns across a border plus internally displaced people returning within their own country during 2025.",
        "caveat": "Most of this total is internal return, not refugee return. The two are different movements and the combined figure should not be read as a refugee number.",
        "source_quote": "Returns of refugees and IDPs increased by 50 per cent compared to 2024, reaching just over 14.7 million"
      },
      {
        "label": "Arrivals through resettlement or sponsorship",
        "value": 81800,
        "display": "81,800",
        "derivation": "reported",
        "previous_year": {
          "value": 188800,
          "display": "188,800",
          "reporting_year": 2024,
          "derivation": "reported"
        },
        "definition": "Refugees who arrived in another country through an organised resettlement or sponsorship pathway during the year.",
        "caveat": "This fell by more than half from 188,800 in 2024, while UNHCR estimated 2.9 million refugees needed resettlement in 2025.",
        "source_quote": "reported arrivals through resettlement or sponsorship pathways fell by more than half to 81,800"
      }
    ]
  }
};
