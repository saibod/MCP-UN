// ===================== Overlooked UN facts =====================
// Saber's curated set: 44 data points across the UN system, each checked
// against the agency's own latest report or data portal. This is the
// "working set" tier of the Chat source selector - live connectors plus
// material gathered inside the UN, including pages that are easy to lose.
//
// Same discipline as unhcr-data.js: every fact carries its agency, the
// period it describes, whether the number is reported or calculated here,
// and the sources behind it. "live_page" means the source has no fixed
// publication date and changes over time, so the date recorded is the date
// it was read.
//
// Derivation: "reported" = quoted from the source. "calculated" = worked
// out here from reported figures, with the arithmetic in `formula`.
// tests/test_overlooked_facts.py parses this file by stripping the single
// assignment below, so keep it as one `window.X = <json>;` statement.
window.OVERLOOKED_UN_FACTS = {
  "schema": "overlooked-un-facts/1",
  "compiled": "2026-11-30",
  "compiled_by": "Saber Mejaat",
  "about": "41 data points chosen on two tests: most people would be surprised by it, and it matters for millions of lives. Every number was checked against the agency's own latest report or data portal.",
  "reporting_note": "UNHCR figures are end of 2025 (Global Trends 2025, published June 2026) unless marked otherwise. Agency results are for calendar year 2025.",
  "provisional_note": "UNHCR's Mid-Year Trends 2026 reports 118.2 million forcibly displaced at the end of June 2026 and Sudan at 12.6 million. End-2025 figures are used throughout Part 1 so every row shares one reporting period and matches the dashboard.",
  "parts": [
    {
      "id": "displacement",
      "title": "Displacement",
      "lede": "Most people forced to flee never get far: 58% stay inside their own country, and two in three refugees stay next door. The countries carrying the load are mostly not in Europe."
    },
    {
      "id": "delivers",
      "title": "What the UN system delivers",
      "lede": "Much of what the UN does goes unseen because it works: 3.2 billion vaccine doses in a year, food aid at 43 US cents a person a day, and the rules behind international flights, phone networks and post."
    },
    {
      "id": "big-picture",
      "title": "The big picture",
      "lede": "The entire UN system takes in about as much in a year as the world spends on its militaries in nine days, and its appeals are now funded at about a third."
    }
  ],
  "facts": [
    {
      "id": "idp-share",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Most people forced to flee stay in their own country",
      "value": "58%",
      "detail": "68.7M of 117.8M",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "Most never cross a border, so they stay under their own government's protection, even when it caused their flight.",
      "sources": [
        "unhcr-global-trends-2025-report",
        "unhcr-idp-country-site"
      ]
    },
    {
      "id": "next-door",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Most refugees stay next door",
      "value": "65%",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "Two in three refugees live in a country bordering the one they fled.",
      "sources": [
        "unhcr-global-trends-2025-report"
      ]
    },
    {
      "id": "one-in-70",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Share of humanity forced from home",
      "value": "1 in 70",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "One person in every 70 on Earth was forcibly displaced at the end of 2025.",
      "caveat": "Taken from UNHCR's Global Trends 2025 web page, which is not cached here. The cached Mid-Year Trends 2026 report gives the same 1 in 70 for the end of June 2026.",
      "sources": [
        "unhcr-global-trends-2025-web"
      ]
    },
    {
      "id": "europe-sea",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "How many reach Europe by sea",
      "value": "≈154,500",
      "detail": "arrivals in 2025; 2,950 dead or missing",
      "period": "2025",
      "derivation": "calculated",
      "formula": "154,500 ÷ 5,400,000 = 2.9%",
      "visual": "counter",
      "insight": "Counting migrants too, that equals under 3% of the 5.4 million people who fled across borders in 2025.",
      "caveat": "Arrivals include migrants and people who fled in earlier years, so this is a sense of scale, not a share.",
      "sources": [
        "unhcr-europe-arrivals-dec-2025",
        "unhcr-mediterranean-portal"
      ]
    },
    {
      "id": "largest-hosts",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Largest host countries",
      "value": "Colombia 2.8M · Germany 2.7M · Türkiye 2.4M · Uganda 1.9M · Iran 1.7M",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "ranked-bar",
      "insight": "The world's largest host is Colombia; Germany is the only EU country in the top five.",
      "sources": [
        "unhcr-global-trends-2025-report"
      ]
    },
    {
      "id": "ldc-share",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Refugees hosted by the Least Developed Countries",
      "value": "26%",
      "detail": "9.4M people; 1.4% of world GDP",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "The 44 Least Developed Countries account for 1.4% of global GDP, yet host nearly 26% of all refugees.",
      "sources": [
        "unhcr-global-trends-2025-report"
      ]
    },
    {
      "id": "per-inhabitant",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Most refugees per inhabitant",
      "value": "1 in 8 (Lebanon) · 1 in 4 (Jordan)",
      "detail": "including Palestine refugees",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "Lebanon hosts the most refugees per person; in 2026, about a million people inside Lebanon were displaced themselves.",
      "sources": [
        "unhcr-global-trends-2025-report",
        "unhcr-moldova-press-release"
      ]
    },
    {
      "id": "origin-venezuela",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Origin: Venezuela",
      "value": "6.4M",
      "detail": "417,000 refugees + 6M others in need of protection",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "Of 7.9 million Venezuelans abroad, 6.9 million live in Latin America and the Caribbean rather than Europe or the US.",
      "sources": [
        "unhcr-global-trends-2025-report",
        "unhcr-venezuela-situation"
      ]
    },
    {
      "id": "origin-ukraine",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Origin: Ukraine",
      "value": "5.2M",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "About 95% are in Europe, the main reason rich countries' share of the world's refugees has grown since 2022.",
      "sources": [
        "unhcr-global-trends-2025-report",
        "unhcr-hosting-metrics"
      ]
    },
    {
      "id": "origin-syria",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Origin: Syria",
      "value": "4.9M",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "counter",
      "insight": "About 1.3 million Syrians returned from abroad in 2025, despite insecurity and few ways to earn a living.",
      "sources": [
        "unhcr-global-trends-2025-web"
      ]
    },
    {
      "id": "origin-afghanistan",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Origin: Afghanistan",
      "value": "3.7M",
      "detail": "down 36% in a year",
      "period": "End of 2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "2.9 million Afghans returned or were deported in 2025, mostly involuntarily, after Iran and Pakistan changed policy.",
      "sources": [
        "unhcr-global-trends-2025-web",
        "unhcr-afghanistan-situation-2025"
      ]
    },
    {
      "id": "origin-sudan",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Origin: Sudan",
      "value": "2.8M refugees",
      "detail": "up 35% in 2025",
      "period": "End of 2025",
      "derivation": "calculated",
      "formula": "9,100,000 ÷ 2,800,000 = 3.3 times",
      "visual": "comparison",
      "insight": "More than three times as many, 9.1 million, are displaced inside Sudan: the world's largest internal displacement.",
      "sources": [
        "unhcr-global-trends-2025-web"
      ]
    },
    {
      "id": "legal-papers",
      "part": "delivers",
      "agency": "UNHCR",
      "label": "Identity and legal papers",
      "value": "3M+ people",
      "detail": "in 89 countries",
      "period": "2025",
      "derivation": "reported",
      "visual": "counter",
      "insight": "Helped to obtain civil status, identity or legal papers in 2025, down from 4.6 million a year earlier.",
      "sources": [
        "unhcr-global-report-2025-registration"
      ]
    },
    {
      "id": "resettlement",
      "part": "delivers",
      "agency": "UNHCR",
      "label": "Safe, legal routes (resettlement)",
      "value": "3%",
      "period": "2025",
      "derivation": "calculated",
      "formula": "81,800 ÷ 2,900,000 = 2.8% (shown as 3%)",
      "visual": "proportion",
      "insight": "Only 81,800 of 2.9 million refugees needing resettlement arrived in a new country in 2025, down from 188,800.",
      "sources": [
        "unhcr-global-trends-2025-report"
      ]
    },
    {
      "id": "vaccine-doses",
      "part": "delivers",
      "agency": "UNICEF",
      "label": "Vaccine doses delivered",
      "value": "3.2 billion",
      "detail": "to 103 countries",
      "period": "2025",
      "derivation": "calculated",
      "formula": "3,200,000,000 ÷ 365 = about 8,800,000 a day",
      "visual": "counter",
      "insight": "Vaccination has saved at least 154 million lives in 50 years, 101 million of them babies, a WHO-led study estimates.",
      "sources": [
        "unicef-annual-report-2025",
        "who-immunization-154m"
      ]
    },
    {
      "id": "severe-wasting",
      "part": "delivers",
      "agency": "UNICEF",
      "label": "Children treated for severe wasting",
      "value": "9M+",
      "period": "2025",
      "derivation": "reported",
      "visual": "comparison",
      "insight": "With a peanut-paste sachet, nearly 9 in 10 recover; untreated, severe wasting makes death 12 times likelier.",
      "sources": [
        "unicef-rutf-30-years"
      ]
    },
    {
      "id": "wfp-daily-cost",
      "part": "delivers",
      "agency": "WFP",
      "label": "Daily cost per person helped",
      "value": "US$0.43",
      "period": "2025",
      "derivation": "reported",
      "visual": "counter",
      "insight": "WFP's average daily spending per person assisted in 2025; it reached 121 million people in 80 countries.",
      "sources": [
        "wfp-apr-2025-annex-iid",
        "wfp-at-a-glance"
      ]
    },
    {
      "id": "wfp-logistics",
      "part": "delivers",
      "agency": "WFP",
      "label": "Emergency logistics",
      "value": "4,300 trucks · 55 aircraft · 135 ships",
      "period": "2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "That fleet can be moving on any single day; in 2025 WFP ran emergency operations in 62 countries.",
      "sources": [
        "wfp-at-a-glance",
        "wfp-12-things"
      ]
    },
    {
      "id": "smallpox",
      "part": "delivers",
      "agency": "WHO",
      "label": "Smallpox eradicated",
      "value": "300 million deaths → 0",
      "period": "20th century to 1980",
      "derivation": "reported",
      "visual": "counter",
      "insight": "The US$300 million eradication campaign has saved the world over US$1 billion every year since 1980.",
      "sources": [
        "who-smallpox-2020"
      ]
    },
    {
      "id": "guinea-worm",
      "part": "delivers",
      "agency": "WHO",
      "label": "Guinea worm cases",
      "value": "≈3.5 million → 10",
      "detail": "mid-1980s to 2025",
      "period": "2025",
      "derivation": "reported",
      "visual": "counter",
      "insight": "Close to becoming the second human disease ever eradicated; smallpox is the only one so far.",
      "sources": [
        "who-dracunculiasis",
        "who-gho-ntd"
      ]
    },
    {
      "id": "unops-paid-work",
      "part": "delivers",
      "agency": "UNOPS",
      "label": "Paid local work",
      "value": "26 million days",
      "period": "2025",
      "derivation": "reported",
      "visual": "counter",
      "insight": "10 million of those days went to women; two-thirds of UNOPS work was in special or fragile situations.",
      "sources": [
        "unops-annual-report-2025"
      ]
    },
    {
      "id": "unops-delivery",
      "part": "delivers",
      "agency": "UNOPS",
      "label": "UNOPS delivery",
      "value": "US$2.7B",
      "detail": "in 130+ countries and territories",
      "period": "2025",
      "derivation": "reported",
      "visual": "number",
      "insight": "Two-thirds of UNOPS work in 2025 took place in special and fragile situations.",
      "source_note": "The UNOPS partner survey adds that 87% of partners trust UNOPS, 84% value its service quality and 82% see it driving progress on the SDGs. These are perceptions, not delivery, so they are not shown as results.",
      "sources": [
        "unops-annual-report-2025"
      ]
    },
    {
      "id": "unops-health",
      "part": "delivers",
      "agency": "UNOPS",
      "label": "Health facilities built or rebuilt",
      "value": "53 hospitals and clinics",
      "period": "2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "Plus 64 schools and 103 km of roads, across more than 130 countries and territories.",
      "sources": [
        "unops-annual-report-2025"
      ]
    },
    {
      "id": "nobel-prizes",
      "part": "delivers",
      "agency": "UN system",
      "label": "Nobel Peace Prizes",
      "value": "12",
      "period": "To date",
      "derivation": "reported",
      "visual": "counter",
      "insight": "UNHCR has won twice; UN peacekeepers, UNICEF and WFP have also been honoured.",
      "sources": [
        "un-nobel-peace-prize"
      ]
    },
    {
      "id": "icao-passengers",
      "part": "delivers",
      "agency": "ICAO",
      "label": "Air passengers",
      "value": "≈5 billion",
      "detail": "on 38 million flights",
      "period": "2025",
      "derivation": "reported",
      "visual": "map",
      "insight": "International flights rely on safety and navigation standards agreed through ICAO, the UN's aviation agency.",
      "sources": [
        "icao-safety-report-2026"
      ]
    },
    {
      "id": "itu-founded",
      "part": "delivers",
      "agency": "ITU",
      "label": "Year founded",
      "value": "1865",
      "period": "Since 1865",
      "derivation": "reported",
      "visual": "counter",
      "insight": "The UN's telecoms agency is 11 years older than the telephone and still coordinates radio spectrum worldwide.",
      "sources": [
        "itu-history",
        "itu-160-years"
      ]
    },
    {
      "id": "upu-territory",
      "part": "delivers",
      "agency": "UPU",
      "label": "Countries in one postal territory",
      "value": "192",
      "period": "Since 1874",
      "derivation": "reported",
      "visual": "map",
      "insight": "Since 1874, one set of rules lets a letter cross borders as if 192 countries were one postal territory.",
      "sources": [
        "upu-150-years"
      ]
    },
    {
      "id": "ozone-treaty",
      "part": "delivers",
      "agency": "UNEP",
      "label": "Parties to the ozone treaty",
      "value": "198",
      "detail": "every country",
      "period": "Current",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "It has phased out 99% of ozone-destroying chemicals; the Antarctic ozone hole should heal by about 2066.",
      "sources": [
        "unep-ozone-key-facts"
      ]
    },
    {
      "id": "un-revenue-vs-military",
      "part": "big-picture",
      "agency": "UN system",
      "label": "Yearly revenue vs world military spending",
      "value": "≈9 days",
      "detail": "$67.6B in 2023 vs $2.7T in 2024",
      "period": "2023 and 2024",
      "derivation": "calculated",
      "formula": "2,700,000,000,000 ÷ 365 = about 7,400,000,000 a day; 67,600,000,000 ÷ 7,400,000,000 = 9.1 days",
      "visual": "counter",
      "insight": "The entire UN system's yearly income equals about nine days of what the world spends on its militaries.",
      "caveat": "The two figures are a year apart (2023 and 2024), the latest available for each.",
      "sources": [
        "un-jiu-budgeting-2024",
        "un-sg-security-we-need"
      ]
    },
    {
      "id": "peacekeeping-budget",
      "part": "big-picture",
      "agency": "UN Peacekeeping",
      "label": "Annual budget, July 2026 to June 2027",
      "value": "US$5.1 billion",
      "period": "July 2026 to June 2027",
      "derivation": "reported",
      "visual": "comparison",
      "insight": "Under half of 1% of world military spending, and 10% smaller than the year before.",
      "sources": [
        "un-press-ga-ab-4513",
        "un-peacekeeping-funding"
      ]
    },
    {
      "id": "ocha-appeals",
      "part": "big-picture",
      "agency": "OCHA",
      "label": "Share of 2025 humanitarian appeals funded",
      "value": "35%",
      "detail": "$16.0B of $45.5B",
      "period": "2025",
      "derivation": "reported",
      "visual": "proportion",
      "insight": "Appeals got about a third of what they needed; aid reached 25 million fewer people than in 2024.",
      "caveat": "OCHA's live 2026 funding figure changes over time; check the Financial Tracking Service for a current number.",
      "sources": [
        "ocha-humanitarian-action-2025",
        "ocha-top-news-dec-2025",
        "ocha-fts"
      ]
    },
    {
      "id": "unhcr-needs-funded",
      "part": "big-picture",
      "agency": "UNHCR",
      "label": "Share of 2025 needs funded",
      "value": "37%",
      "detail": "$3.9B of $10.6B",
      "period": "2025",
      "derivation": "reported",
      "visual": "comparison",
      "insight": "UNHCR had 2016-level resources for more than twice as many people; its workforce shrank by over a third.",
      "sources": [
        "unhcr-global-report-2025",
        "unhcr-workforce-update"
      ]
    },
    {
      "id": "displacement-trend",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Forcibly displaced people, end of each year",
      "value": "65.03M (2015) to 123.25M (2024)",
      "period": "End of 2015 to end of 2024",
      "derivation": "reported",
      "series": {
        "2015": 65.03,
        "2016": 64.17,
        "2017": 67.9,
        "2018": 72.56,
        "2019": 78.38,
        "2020": 81.49,
        "2021": 88.23,
        "2022": 107.22,
        "2023": 116.36,
        "2024": 123.25
      },
      "insight": "Rising almost every year for a decade, to a peak at the end of 2024; the end-2025 figure (117.8M) comes from Global Trends 2025.",
      "caveat": "UNHCR revises earlier years as new data arrive, so these values are its current series, which can differ slightly from what each year's report first said.",
      "sources": [
        "unhcr-figures-glance-series",
        "unhcr-gt2015-release",
        "unhcr-gt2016-report",
        "unhcr-gt2017-report",
        "unhcr-gt2018-release",
        "unhcr-gt2019-story",
        "unhcr-gt2020-release",
        "unhcr-gt2021-release",
        "unhcr-gt2022-release",
        "unhcr-gt2023-report",
        "unhcr-gt2024-release",
        "unhcr-global-trends-2025-report"
      ],
      "visual": "line",
      "events": {
        "2015": {
          "text": "Syria’s war, the world’s leading cause of displacement: 4.9 million refugees.",
          "source": "unhcr-gt2015-release"
        },
        "2016": {
          "text": "South Sudan, the fastest-growing refugee crisis: refugees nearly doubled to over 1.4 million.",
          "source": "unhcr-gt2016-report"
        },
        "2017": {
          "text": "Myanmar: about 655,500 Rohingya fled to Bangladesh between late August and November.",
          "source": "unhcr-gt2017-report"
        },
        "2018": {
          "text": "Venezuela: the largest group of new asylum seekers, 341,800 applications.",
          "source": "unhcr-gt2018-release"
        },
        "2019": {
          "text": "Syria, Venezuela, Afghanistan, South Sudan and Myanmar: the origin of more than two-thirds of those displaced abroad.",
          "source": "unhcr-gt2019-story"
        },
        "2020": {
          "text": "Ethiopia, Mozambique and the Sahel: conflict pushed internal displacement higher, as borders closed for the pandemic.",
          "source": "unhcr-gt2020-release"
        },
        "2021": {
          "text": "Ethiopia’s Tigray: at least 2.5 million fled within the country. Afghanistan: the Taliban takeover drove more to flee.",
          "source": "unhcr-gt2021-release"
        },
        "2022": {
          "text": "Ukraine: the fastest displacement crisis since the Second World War, 11.6 million Ukrainians displaced.",
          "source": "unhcr-gt2022-release"
        },
        "2023": {
          "text": "Sudan: war from April; more than 6 million fled inside the country, 1.2 million across its borders.",
          "source": "unhcr-gt2023-report"
        },
        "2024": {
          "text": "Sudan: the world’s largest displacement crisis, 14.3 million Sudanese displaced.",
          "source": "unhcr-gt2024-release"
        },
        "2025": {
          "text": "Sudan remains the largest internal displacement crisis globally.",
          "source": "unhcr-global-trends-2025-report"
        }
      },
      "events_note": "One emergency per year, as UNHCR's Global Trends report or its launch release for that year describes it. Figures in a caption are that year's own, as first reported."
    },
    {
      "id": "syria-next-door",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Syrian refugees living in neighbouring countries",
      "value": "3.7M of 4.9M",
      "detail": "76%",
      "period": "End of 2025",
      "derivation": "calculated",
      "formula": "3,700,000 ÷ 4,900,000 = 76%",
      "hosts": {
        "turkiye": 2300000,
        "lebanon": 532400,
        "jordan": 420800,
        "iraq": 308200
      },
      "insight": "Most Syrians who fled stayed in the region: registered Syrian refugees were mostly in Türkiye (2.3M), Lebanon (532,400), Jordan (420,800) and Iraq (308,200).",
      "caveat": "No end-2025 figure for Egypt is on record here, so Egypt is not drawn.",
      "sources": [
        "unhcr-gr-2025-syria",
        "unhcr-global-trends-2025-report"
      ],
      "visual": "map"
    },
    {
      "id": "smallpox-1967",
      "part": "delivers",
      "agency": "WHO",
      "label": "Smallpox deaths when the intensified eradication programme began",
      "value": "about 2 million",
      "period": "1967",
      "derivation": "reported",
      "events": {
        "1967": "Intensified eradication programme begins; about 2 million deaths that year",
        "1977": "Last naturally occurring case (Somalia, 26 October 1977)",
        "1979": "Eradication certified (December 1979)",
        "1980": "Eradication declared by the World Health Assembly (May 1980)"
      },
      "insight": "From about 2 million deaths in 1967 to none from natural smallpox since 1977.",
      "sources": [
        "who-smallpox-2010",
        "who-smallpox-topic"
      ],
      "visual": "timeline"
    },
    {
      "id": "wfp-food-delivered",
      "part": "delivers",
      "agency": "WFP",
      "label": "Food delivered by WFP",
      "value": "2.3M tonnes",
      "period": "2025",
      "derivation": "reported",
      "insight": "WFP delivered about 2.3 million metric tonnes of food in 2025.",
      "sources": [
        "wfp-who-we-are"
      ],
      "visual": "stack"
    },
    {
      "id": "food-wasted",
      "part": "delivers",
      "agency": "UNEP",
      "label": "Food wasted worldwide",
      "value": "1.05 billion tonnes",
      "period": "2022",
      "derivation": "reported",
      "insight": "Household food waste differs by only about 7 kg per person between high-, upper-middle- and lower-middle-income countries: it is a global problem.",
      "sources": [
        "unep-food-waste-2024"
      ],
      "visual": "stack"
    },
    {
      "id": "waste-vs-delivered",
      "part": "delivers",
      "agency": "UNEP, WFP",
      "label": "Food wasted vs food WFP delivered",
      "value": "~450×",
      "period": "2022 and 2025",
      "derivation": "calculated",
      "formula": "1,050,000,000 ÷ 2,300,000 = 457",
      "caveat": "The two figures are different years (waste in 2022, WFP deliveries in 2025), the latest available for each.",
      "insight": "The world wastes roughly 450 times the food WFP delivers.",
      "sources": [
        "unep-food-waste-2024",
        "wfp-who-we-are"
      ],
      "visual": "comparison"
    },
    {
      "id": "gho-2026-appeal",
      "part": "big-picture",
      "agency": "OCHA",
      "label": "UN humanitarian appeal for 2026",
      "value": "$33 billion",
      "detail": "just over 1% of world military spending",
      "period": "2026",
      "derivation": "calculated",
      "formula": "33,000,000,000 ÷ 2,700,000,000,000 = 1.2%",
      "insight": "The 2026 humanitarian appeal asks for just over 1% of what the world spent on its militaries in 2024 ($2.7 trillion).",
      "caveat": "The appeal is for humanitarian aid, not a price for peace; the military figure is for 2024.",
      "sources": [
        "un-news-gho-2026",
        "ocha-gho-2026",
        "un-sg-security-we-need"
      ],
      "visual": "comparison"
    },
    {
      "id": "unhcr-2026-funded",
      "part": "big-picture",
      "agency": "UNHCR",
      "label": "UNHCR 2026 needs funded",
      "value": "34%",
      "detail": "$2.9B raised of $8.5B needed",
      "period": "2026, at 27 November",
      "derivation": "calculated",
      "formula": "2,900,000,000 ÷ 8,500,000,000 = 34%",
      "insight": "By the launch of its 2027 appeal, UNHCR had raised $2.9 billion of the $8.5 billion it needed for 2026.",
      "sources": [
        "unhcr-ga-2027-briefing"
      ],
      "visual": "meter"
    },
    {
      "id": "unhcr-2027-need",
      "part": "big-picture",
      "agency": "UNHCR",
      "label": "UNHCR budget requirement for 2027",
      "value": "$7.137 billion",
      "period": "2027",
      "derivation": "reported",
      "situations": [
        {
          "name": "Sahel situation",
          "need": "$275 million",
          "source": "unhcr-ga-2027-sahel"
        }
      ],
      "insight": "UNHCR's Global Appeal 2027, launched 27 November 2026, for a projected 131.2 million forcibly displaced or stateless people.",
      "caveat": "Only situations whose 2027 budget could be cited are listed; others will be added from the Global Appeal situation pages.",
      "sources": [
        "unhcr-ga-2027-briefing",
        "unhcr-ga-2027-sahel"
      ],
      "visual": "list"
    },
    {
      "id": "returns-by-origin",
      "part": "displacement",
      "agency": "UNHCR",
      "label": "Where refugees returned in 2025",
      "value": "Afghanistan 1.9M · Syria 1.3M · Sudan 651,500",
      "detail": "almost 4.4 million refugees returned to 72 countries of origin; over 90 per cent went to three",
      "period": "2025",
      "derivation": "reported",
      "insight": "In 2025, almost 4.4 million refugees returned to 72 countries of origin from 71 former countries of asylum. Of these, over 90 per cent went back to just three countries of origin: Afghanistan (1.9 million), Syria (1.3 million) and Sudan (651,500).",
      "caveat": "Many returns happened under adverse circumstances; a recorded return is not proof it was safe or voluntary.",
      "sources": [
        "unhcr-global-trends-2025-report"
      ],
      "visual": "path"
    },
    {
      "id": "sahel-2027-countries",
      "part": "big-picture",
      "agency": "UNHCR",
      "label": "Sahel situation, 2027 budget by country",
      "value": "Niger $84 million · Burkina Faso $75 million · Mali $59 million",
      "detail": "the three largest country budgets in the $275 million Sahel situation",
      "period": "2027",
      "derivation": "reported",
      "insight": "UNHCR's Global Appeal 2027 Sahel summary lists Niger $84M, Burkina Faso $75M, Mali $59M, Mauritania $37M and the regional bureau $5M, within a $275 million situation budget.",
      "caveat": "The listed country lines add up to less than $275 million; not every line of the total could be confirmed.",
      "sources": [
        "unhcr-ga-2027-sahel"
      ],
      "visual": "map"
    },
    {
      "id": "ozone-parties",
      "part": "delivers",
      "agency": "UNEP",
      "label": "Parties to the Montreal Protocol",
      "value": "198",
      "detail": "197 states and the European Union",
      "period": "Current",
      "derivation": "reported",
      "parties": [
        {
          "name": "Afghanistan",
          "flag": "af"
        },
        {
          "name": "Albania",
          "flag": "al"
        },
        {
          "name": "Algeria",
          "flag": "dz"
        },
        {
          "name": "Andorra",
          "flag": "ad"
        },
        {
          "name": "Angola",
          "flag": "ao"
        },
        {
          "name": "Antigua and Barbuda",
          "flag": "ag"
        },
        {
          "name": "Argentina",
          "flag": "ar"
        },
        {
          "name": "Armenia",
          "flag": "am"
        },
        {
          "name": "Australia",
          "flag": "au"
        },
        {
          "name": "Austria",
          "flag": "at"
        },
        {
          "name": "Azerbaijan",
          "flag": "az"
        },
        {
          "name": "Bahamas",
          "flag": "bs"
        },
        {
          "name": "Bahrain",
          "flag": "bh"
        },
        {
          "name": "Bangladesh",
          "flag": "bd"
        },
        {
          "name": "Barbados",
          "flag": "bb"
        },
        {
          "name": "Belarus",
          "flag": "by"
        },
        {
          "name": "Belgium",
          "flag": "be"
        },
        {
          "name": "Belize",
          "flag": "bz"
        },
        {
          "name": "Benin",
          "flag": "bj"
        },
        {
          "name": "Bhutan",
          "flag": "bt"
        },
        {
          "name": "Bolivia (Plurinational State of)",
          "flag": "bo"
        },
        {
          "name": "Bosnia and Herzegovina",
          "flag": "ba"
        },
        {
          "name": "Botswana",
          "flag": "bw"
        },
        {
          "name": "Brazil",
          "flag": "br"
        },
        {
          "name": "Brunei Darussalam",
          "flag": "bn"
        },
        {
          "name": "Bulgaria",
          "flag": "bg"
        },
        {
          "name": "Burkina Faso",
          "flag": "bf"
        },
        {
          "name": "Burundi",
          "flag": "bi"
        },
        {
          "name": "Cabo Verde",
          "flag": "cv"
        },
        {
          "name": "Cambodia",
          "flag": "kh"
        },
        {
          "name": "Cameroon",
          "flag": "cm"
        },
        {
          "name": "Canada",
          "flag": "ca"
        },
        {
          "name": "Central African Republic",
          "flag": "cf"
        },
        {
          "name": "Chad",
          "flag": "td"
        },
        {
          "name": "Chile",
          "flag": "cl"
        },
        {
          "name": "China",
          "flag": "cn"
        },
        {
          "name": "Colombia",
          "flag": "co"
        },
        {
          "name": "Comoros",
          "flag": "km"
        },
        {
          "name": "Congo",
          "flag": "cg"
        },
        {
          "name": "Cook Islands",
          "flag": "ck"
        },
        {
          "name": "Costa Rica",
          "flag": "cr"
        },
        {
          "name": "Côte d'Ivoire",
          "flag": "ci"
        },
        {
          "name": "Croatia",
          "flag": "hr"
        },
        {
          "name": "Cuba",
          "flag": "cu"
        },
        {
          "name": "Cyprus",
          "flag": "cy"
        },
        {
          "name": "Czechia",
          "flag": "cz"
        },
        {
          "name": "Democratic People's Republic of Korea",
          "flag": "kp"
        },
        {
          "name": "Democratic Republic of the Congo",
          "flag": "cd"
        },
        {
          "name": "Denmark",
          "flag": "dk"
        },
        {
          "name": "Djibouti",
          "flag": "dj"
        },
        {
          "name": "Dominica",
          "flag": "dm"
        },
        {
          "name": "Dominican Republic",
          "flag": "do"
        },
        {
          "name": "Ecuador",
          "flag": "ec"
        },
        {
          "name": "Egypt",
          "flag": "eg"
        },
        {
          "name": "El Salvador",
          "flag": "sv"
        },
        {
          "name": "Equatorial Guinea",
          "flag": "gq"
        },
        {
          "name": "Eritrea",
          "flag": "er"
        },
        {
          "name": "Estonia",
          "flag": "ee"
        },
        {
          "name": "Eswatini",
          "flag": "sz"
        },
        {
          "name": "Ethiopia",
          "flag": "et"
        },
        {
          "name": "European Union",
          "flag": "eu"
        },
        {
          "name": "Fiji",
          "flag": "fj"
        },
        {
          "name": "Finland",
          "flag": "fi"
        },
        {
          "name": "France",
          "flag": "fr"
        },
        {
          "name": "Gabon",
          "flag": "ga"
        },
        {
          "name": "Gambia",
          "flag": "gm"
        },
        {
          "name": "Georgia",
          "flag": "ge"
        },
        {
          "name": "Germany",
          "flag": "de"
        },
        {
          "name": "Ghana",
          "flag": "gh"
        },
        {
          "name": "Greece",
          "flag": "gr"
        },
        {
          "name": "Grenada",
          "flag": "gd"
        },
        {
          "name": "Guatemala",
          "flag": "gt"
        },
        {
          "name": "Guinea",
          "flag": "gn"
        },
        {
          "name": "Guinea-Bissau",
          "flag": "gw"
        },
        {
          "name": "Guyana",
          "flag": "gy"
        },
        {
          "name": "Haiti",
          "flag": "ht"
        },
        {
          "name": "Holy See",
          "flag": "va"
        },
        {
          "name": "Honduras",
          "flag": "hn"
        },
        {
          "name": "Hungary",
          "flag": "hu"
        },
        {
          "name": "Iceland",
          "flag": "is"
        },
        {
          "name": "India",
          "flag": "in"
        },
        {
          "name": "Indonesia",
          "flag": "id"
        },
        {
          "name": "Iran (Islamic Republic of)",
          "flag": "ir"
        },
        {
          "name": "Iraq",
          "flag": "iq"
        },
        {
          "name": "Ireland",
          "flag": "ie"
        },
        {
          "name": "Israel",
          "flag": "il"
        },
        {
          "name": "Italy",
          "flag": "it"
        },
        {
          "name": "Jamaica",
          "flag": "jm"
        },
        {
          "name": "Japan",
          "flag": "jp"
        },
        {
          "name": "Jordan",
          "flag": "jo"
        },
        {
          "name": "Kazakhstan",
          "flag": "kz"
        },
        {
          "name": "Kenya",
          "flag": "ke"
        },
        {
          "name": "Kiribati",
          "flag": "ki"
        },
        {
          "name": "Kuwait",
          "flag": "kw"
        },
        {
          "name": "Kyrgyzstan",
          "flag": "kg"
        },
        {
          "name": "Lao People's Democratic Republic",
          "flag": "la"
        },
        {
          "name": "Latvia",
          "flag": "lv"
        },
        {
          "name": "Lebanon",
          "flag": "lb"
        },
        {
          "name": "Lesotho",
          "flag": "ls"
        },
        {
          "name": "Liberia",
          "flag": "lr"
        },
        {
          "name": "Libya",
          "flag": "ly"
        },
        {
          "name": "Liechtenstein",
          "flag": "li"
        },
        {
          "name": "Lithuania",
          "flag": "lt"
        },
        {
          "name": "Luxembourg",
          "flag": "lu"
        },
        {
          "name": "Madagascar",
          "flag": "mg"
        },
        {
          "name": "Malawi",
          "flag": "mw"
        },
        {
          "name": "Malaysia",
          "flag": "my"
        },
        {
          "name": "Maldives",
          "flag": "mv"
        },
        {
          "name": "Mali",
          "flag": "ml"
        },
        {
          "name": "Malta",
          "flag": "mt"
        },
        {
          "name": "Marshall Islands",
          "flag": "mh"
        },
        {
          "name": "Mauritania",
          "flag": "mr"
        },
        {
          "name": "Mauritius",
          "flag": "mu"
        },
        {
          "name": "Mexico",
          "flag": "mx"
        },
        {
          "name": "Micronesia (Federated States of)",
          "flag": "fm"
        },
        {
          "name": "Monaco",
          "flag": "mc"
        },
        {
          "name": "Mongolia",
          "flag": "mn"
        },
        {
          "name": "Montenegro",
          "flag": "me"
        },
        {
          "name": "Morocco",
          "flag": "ma"
        },
        {
          "name": "Mozambique",
          "flag": "mz"
        },
        {
          "name": "Myanmar",
          "flag": "mm"
        },
        {
          "name": "Namibia",
          "flag": "na"
        },
        {
          "name": "Naoero",
          "flag": "nr"
        },
        {
          "name": "Nepal",
          "flag": "np"
        },
        {
          "name": "Netherlands (Kingdom of the)",
          "flag": "nl"
        },
        {
          "name": "New Zealand",
          "flag": "nz"
        },
        {
          "name": "Nicaragua",
          "flag": "ni"
        },
        {
          "name": "Niger",
          "flag": "ne"
        },
        {
          "name": "Nigeria",
          "flag": "ng"
        },
        {
          "name": "Niue",
          "flag": "nu"
        },
        {
          "name": "North Macedonia",
          "flag": "mk"
        },
        {
          "name": "Norway",
          "flag": "no"
        },
        {
          "name": "Oman",
          "flag": "om"
        },
        {
          "name": "Pakistan",
          "flag": "pk"
        },
        {
          "name": "Palau",
          "flag": "pw"
        },
        {
          "name": "Panama",
          "flag": "pa"
        },
        {
          "name": "Papua New Guinea",
          "flag": "pg"
        },
        {
          "name": "Paraguay",
          "flag": "py"
        },
        {
          "name": "Peru",
          "flag": "pe"
        },
        {
          "name": "Philippines",
          "flag": "ph"
        },
        {
          "name": "Poland",
          "flag": "pl"
        },
        {
          "name": "Portugal",
          "flag": "pt"
        },
        {
          "name": "Qatar",
          "flag": "qa"
        },
        {
          "name": "Republic of Korea",
          "flag": "kr"
        },
        {
          "name": "Republic of Moldova",
          "flag": "md"
        },
        {
          "name": "Romania",
          "flag": "ro"
        },
        {
          "name": "Russian Federation",
          "flag": "ru"
        },
        {
          "name": "Rwanda",
          "flag": "rw"
        },
        {
          "name": "Saint Kitts and Nevis",
          "flag": "kn"
        },
        {
          "name": "Saint Lucia",
          "flag": "lc"
        },
        {
          "name": "Saint Vincent and the Grenadines",
          "flag": "vc"
        },
        {
          "name": "Samoa",
          "flag": "ws"
        },
        {
          "name": "San Marino",
          "flag": "sm"
        },
        {
          "name": "Sao Tome and Principe",
          "flag": "st"
        },
        {
          "name": "Saudi Arabia",
          "flag": "sa"
        },
        {
          "name": "Senegal",
          "flag": "sn"
        },
        {
          "name": "Serbia",
          "flag": "rs"
        },
        {
          "name": "Seychelles",
          "flag": "sc"
        },
        {
          "name": "Sierra Leone",
          "flag": "sl"
        },
        {
          "name": "Singapore",
          "flag": "sg"
        },
        {
          "name": "Slovakia",
          "flag": "sk"
        },
        {
          "name": "Slovenia",
          "flag": "si"
        },
        {
          "name": "Solomon Islands",
          "flag": "sb"
        },
        {
          "name": "Somalia",
          "flag": "so"
        },
        {
          "name": "South Africa",
          "flag": "za"
        },
        {
          "name": "South Sudan",
          "flag": "ss"
        },
        {
          "name": "Spain",
          "flag": "es"
        },
        {
          "name": "Sri Lanka",
          "flag": "lk"
        },
        {
          "name": "State of Palestine",
          "flag": "ps"
        },
        {
          "name": "Sudan",
          "flag": "sd"
        },
        {
          "name": "Suriname",
          "flag": "sr"
        },
        {
          "name": "Sweden",
          "flag": "se"
        },
        {
          "name": "Switzerland",
          "flag": "ch"
        },
        {
          "name": "Syrian Arab Republic",
          "flag": "sy"
        },
        {
          "name": "Tajikistan",
          "flag": "tj"
        },
        {
          "name": "Thailand",
          "flag": "th"
        },
        {
          "name": "Timor-Leste",
          "flag": "tl"
        },
        {
          "name": "Togo",
          "flag": "tg"
        },
        {
          "name": "Tonga",
          "flag": "to"
        },
        {
          "name": "Trinidad and Tobago",
          "flag": "tt"
        },
        {
          "name": "Tunisia",
          "flag": "tn"
        },
        {
          "name": "Türkiye",
          "flag": "tr"
        },
        {
          "name": "Turkmenistan",
          "flag": "tm"
        },
        {
          "name": "Tuvalu",
          "flag": "tv"
        },
        {
          "name": "Uganda",
          "flag": "ug"
        },
        {
          "name": "Ukraine",
          "flag": "ua"
        },
        {
          "name": "United Arab Emirates",
          "flag": "ae"
        },
        {
          "name": "United Kingdom of Great Britain and Northern Ireland",
          "flag": "gb"
        },
        {
          "name": "United Republic of Tanzania",
          "flag": "tz"
        },
        {
          "name": "United States of America",
          "flag": "us"
        },
        {
          "name": "Uruguay",
          "flag": "uy"
        },
        {
          "name": "Uzbekistan",
          "flag": "uz"
        },
        {
          "name": "Vanuatu",
          "flag": "vu"
        },
        {
          "name": "Venezuela (Bolivarian Republic of)",
          "flag": "ve"
        },
        {
          "name": "Viet Nam",
          "flag": "vn"
        },
        {
          "name": "Yemen",
          "flag": "ye"
        },
        {
          "name": "Zambia",
          "flag": "zm"
        },
        {
          "name": "Zimbabwe",
          "flag": "zw"
        }
      ],
      "insight": "The Ozone Secretariat lists 198 Parties to the Vienna Convention and to the Montreal Protocol.",
      "sources": [
        "unep-ozone-countries"
      ],
      "visual": "flags"
    }
  ],
  "sources": {
    "unhcr-global-trends-2025-report": {
      "org": "UNHCR",
      "title": "Global Trends: Forced Displacement in 2025 (report)",
      "published": "2026-06-11",
      "url": "https://www.unhcr.org/sites/default/files/2026-06/global-trends-report-2025.pdf"
    },
    "unhcr-global-trends-2025-web": {
      "org": "UNHCR",
      "title": "Global Trends 2025 (web page)",
      "published": "2026-06-11",
      "url": "https://unhcr.org/globaltrends"
    },
    "unhcr-idp-country-site": {
      "org": "UNHCR",
      "title": "Internally Displaced People",
      "published": "live_page",
      "url": "https://www.unhcr.org/tr/en/internally-displaced-people"
    },
    "unhcr-moldova-press-release": {
      "org": "UNHCR",
      "title": "Global Trends 2025 press release: 7 in 10 refugees in long-term displacement",
      "published": "2026-06-11",
      "url": "https://www.unhcr.org/md/en/node/270"
    },
    "unhcr-hosting-metrics": {
      "org": "UNHCR",
      "title": "Refugee hosting metrics (Refugee Data Finder explainer)",
      "published": "live_page",
      "url": "https://www.unhcr.org/refugee-statistics/insights/explainers/refugee-hosting-metrics.html"
    },
    "unhcr-venezuela-situation": {
      "org": "UNHCR",
      "title": "Venezuela situation",
      "published": "live_page",
      "url": "https://www.unhcr.org/ie/node/593"
    },
    "unhcr-europe-arrivals-dec-2025": {
      "org": "UNHCR Regional Bureau for Europe",
      "title": "Arrivals and displaced populations: Europe situations, data and trends (December 2025)",
      "published": "2025-12",
      "url": "https://data.unhcr.org/en/documents/download/121178"
    },
    "unhcr-mediterranean-portal": {
      "org": "UNHCR",
      "title": "Operational Data Portal: Mediterranean situation",
      "published": "live_page",
      "url": "https://data.unhcr.org/en/situations/mediterranean"
    },
    "unhcr-afghanistan-situation-2025": {
      "org": "UNHCR",
      "title": "Global Report 2025: Afghanistan situation overview",
      "published": "2026-06",
      "url": "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-afghanistan.pdf"
    },
    "unhcr-global-report-2025-registration": {
      "org": "UNHCR",
      "title": "Global Report 2025: access to territory, registration and documentation",
      "published": "2026-06",
      "url": "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-outcome-area-access-to-territory-registration.pdf"
    },
    "unhcr-global-report-2025": {
      "org": "UNHCR",
      "title": "Global Report 2025",
      "published": "2026-06",
      "url": "https://www.unhcr.org/publications/global-report-2025"
    },
    "unhcr-workforce-update": {
      "org": "UNHCR",
      "title": "Global Report 2025 summary",
      "published": "2026-06",
      "url": "https://www.unhcr.org/us/node/27727"
    },
    "unhcr-mid-year-trends-2026": {
      "org": "UNHCR",
      "title": "Mid-Year Trends 2026",
      "published": "2026-autumn",
      "url": "https://www.unhcr.org/europe/mid-year-trends"
    },
    "unhcr-figures-at-a-glance": {
      "org": "UNHCR",
      "title": "Figures at a glance",
      "published": "live_page",
      "url": "https://www.unhcr.org/en-us/figures-at-a-glance.html"
    },
    "unicef-annual-report-2025": {
      "org": "UNICEF",
      "title": "UNICEF Annual Report 2025",
      "published": "2026-06",
      "url": "https://www.unicef.org/reports/unicef-annual-report/2025"
    },
    "unicef-rutf-30-years": {
      "org": "UNICEF",
      "title": "Fast facts: 30 years of life-saving therapeutic food for children, yet millions more still need it",
      "published": "2026-05-04",
      "url": "https://www.unicef.org/press-releases/fast-facts-30-years-life-saving-therapeutic-food-children-yet-millions-more-still"
    },
    "who-immunization-154m": {
      "org": "WHO",
      "title": "Global immunization efforts have saved at least 154 million lives over the past 50 years",
      "published": "2024-04-24",
      "url": "https://www.who.int/news/item/24-04-2024-global-immunization-efforts-have-saved-at-least-154-million-lives-over-the-past-50-years"
    },
    "who-smallpox-2020": {
      "org": "WHO",
      "title": "Commemorating smallpox eradication: a legacy of hope for COVID-19 and other diseases",
      "published": "2020-05-08",
      "url": "https://www.who.int/news/item/08-05-2020-commemorating-smallpox-eradication-a-legacy-of-hope-for-covid-19-and-other-diseases"
    },
    "who-dracunculiasis": {
      "org": "WHO",
      "title": "Dracunculiasis (guinea-worm disease) fact sheet",
      "published": "2025-01-30",
      "url": "https://www.who.int/news-room/fact-sheets/detail/dracunculiasis-(guinea-worm-disease)"
    },
    "who-gho-ntd": {
      "org": "WHO",
      "title": "Global Health Observatory: neglected tropical diseases",
      "published": "live_page",
      "url": "https://www.who.int/gho/neglected_diseases/leishmaniasis/en/"
    },
    "wfp-apr-2025-annex-iid": {
      "org": "WFP",
      "title": "Annual Performance Report for 2025, Annex II-D: expenditure per beneficiary",
      "published": "2026-06",
      "url": "https://executiveboard.wfp.org/document_download/WFP-0000173790"
    },
    "wfp-apr-2025-annex-i": {
      "org": "WFP",
      "title": "Annual Performance Report for 2025, Annex I: key figures 2020-2025",
      "published": "2026-06",
      "url": "https://executiveboard.wfp.org/document_download/WFP-0000173767"
    },
    "wfp-at-a-glance": {
      "org": "WFP",
      "title": "WFP at a glance",
      "published": "live_page",
      "url": "https://www.wfp.org/stories/wfp-glance"
    },
    "wfp-12-things": {
      "org": "WFP",
      "title": "12 things you may not know about the World Food Programme",
      "published": "live_page",
      "url": "https://www.wfp.org/stories/12-things-you-may-not-know-about-world-food-programme"
    },
    "unops-annual-report-2025": {
      "org": "UNOPS",
      "title": "UNOPS Annual Report 2025",
      "published": "2026-06-05",
      "url": "https://content.unops.org/publications/Annual-brochures/AR_2025-EN_web_lo.pdf"
    },
    "un-nobel-peace-prize": {
      "org": "United Nations",
      "title": "The UN and the Nobel Peace Prize",
      "published": "live_page",
      "url": "https://www.un.org/en/about-us/nobel-peace-prize"
    },
    "icao-safety-report-2026": {
      "org": "ICAO",
      "title": "Our latest Safety Report spotlights aviation's progress and its most urgent challenge",
      "published": "2026-10-07",
      "url": "https://unitingaviation.com/news/safety/our-latest-safety-report-spotlights-aviations-progress-and-its-most-urgent-challenge/"
    },
    "itu-history": {
      "org": "ITU",
      "title": "Overview of ITU's history",
      "published": "live_page",
      "url": "https://www.itu.int/en/history/documents/itu-history-overview.pdf"
    },
    "itu-160-years": {
      "org": "ITU",
      "title": "The story of ITU: 160 years of technology for humanity",
      "published": "2025-05",
      "url": "https://wtisd.itu.int/2025/?p=1621"
    },
    "upu-150-years": {
      "org": "UPU",
      "title": "150 years of the UPU",
      "published": "2024",
      "url": "https://upu.int/en/universal-postal-union/outreach-campaigns/150-years-of-the-upu"
    },
    "unep-ozone-key-facts": {
      "org": "UNEP Ozone Secretariat",
      "title": "Ozone layer key facts",
      "published": "live_page",
      "url": "https://ozone.unep.org/node/4056"
    },
    "un-jiu-budgeting-2024": {
      "org": "UN Joint Inspection Unit",
      "title": "Budgeting in organizations of the United Nations system, Part I (JIU/REP/2024/3)",
      "published": "2024-12",
      "url": "https://digitallibrary.un.org/record/4081965/files/JIU_REP_2024_3_%28Part_I%29-EN.pdf"
    },
    "un-sg-security-we-need": {
      "org": "United Nations Secretary-General",
      "title": "The Security We Need: Rebalancing Military Spending for a Sustainable and Peaceful Future",
      "published": "2025-09",
      "url": "https://www.un.org/en/node/233972"
    },
    "un-press-ga-ab-4513": {
      "org": "United Nations",
      "title": "Fifth Committee approves landmark decision to ease UN's chronic liquidity crisis, $5.1 billion peacekeeping budget for 2026-2027",
      "published": "2026-06-30",
      "url": "https://press.un.org/en/2026/gaab4513.doc.htm"
    },
    "un-peacekeeping-funding": {
      "org": "UN Peacekeeping",
      "title": "How we are funded",
      "published": "live_page",
      "url": "https://peacekeeping.un.org/en/how-we-are-funded"
    },
    "ocha-humanitarian-action-2025": {
      "org": "OCHA",
      "title": "Humanitarian Action: 2025 overview",
      "published": "live_page",
      "url": "https://humanitarianaction.info/overview/2025"
    },
    "ocha-top-news-dec-2025": {
      "org": "OCHA",
      "title": "Today's top news: Global Humanitarian Overview 2026, Sudan, Occupied Palestinian Territory",
      "published": "2025-12-08",
      "url": "https://www.unocha.org/news/todays-top-news-global-humanitarian-overview-2026-sudan-occupied-palestinian-territory"
    },
    "ocha-gho-2026": {
      "org": "OCHA",
      "title": "Global Humanitarian Overview 2026",
      "published": "2025-12-08",
      "url": "https://reliefweb.int/report/world/global-humanitarian-overview-2026-enaresfr"
    },
    "ocha-fts": {
      "org": "OCHA",
      "title": "Financial Tracking Service",
      "published": "live_page",
      "url": "https://fts.unocha.org"
    },
    "unhcr-figures-glance-series": {
      "org": "UNHCR",
      "title": "Figures at a glance: global forced displacement trend",
      "published": "live_page",
      "url": "https://www.unhcr.org/about-unhcr/overview/figures-glance",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unhcr-gr-2025-syria": {
      "org": "UNHCR",
      "title": "Global Report 2025, situation overview: Syria",
      "published": "2026-06",
      "url": "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-syria.pdf",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "who-smallpox-2010": {
      "org": "WHO",
      "title": "Smallpox eradication: 30th anniversary note",
      "published": "2010-05-17",
      "url": "https://apps.who.int/mediacentre/news/notes/2010/smallpox_20100517/en/index.html",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "who-smallpox-topic": {
      "org": "WHO",
      "title": "Smallpox (health topic)",
      "published": "live_page",
      "url": "https://www.who.int/health-topics/smallpox",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "wfp-who-we-are": {
      "org": "WFP",
      "title": "Who we are",
      "published": "live_page",
      "url": "https://www.wfp.org/who-we-are",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unep-food-waste-2024": {
      "org": "UNEP",
      "title": "World squanders over 1 billion meals a day (Food Waste Index Report 2024)",
      "published": "2024",
      "url": "https://www.unep.org/news-and-stories/press-release/world-squanders-over-1-billion-meals-day-un-report",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "un-news-gho-2026": {
      "org": "UN News",
      "title": "Humanitarians launch $33 billion appeal for 2026",
      "published": "2025-12-08",
      "url": "https://news.un.org/en/story/2025/12/1166526",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unhcr-ga-2027-briefing": {
      "org": "UNHCR",
      "title": "Protection and solutions cannot wait: UNHCR launches $7.1 billion Global Appeal for 2027",
      "published": "2026-11-27",
      "url": "https://www.unhcr.org/news/briefing-notes/protection-and-solutions-cannot-wait-unhcr-launches-7-1-billion-global-appeal",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unhcr-ga-2027-sahel": {
      "org": "UNHCR",
      "title": "Global Appeal 2027: Sahel situation summary",
      "published": "2026-11",
      "url": "https://www.unhcr.org/sites/default/files/docs/default/2026-11/global-appeal-2027-sahel-situation-summary.pdf",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unhcr-donate": {
      "org": "UNHCR",
      "title": "Donate to UNHCR, the UN Refugee Agency (official donation site)",
      "published": "live_page",
      "url": "https://donate.unhcr.org",
      "verified": "Confirmed via web search of the official page on 2026-12-06; the page itself could not be cached from this environment."
    },
    "unhcr-gt2015-release": {
      "org": "UNHCR",
      "title": "With 1 human in every 113 affected, forced displacement hits record high (Global Trends 2015)",
      "published": "2016-06-20",
      "url": "https://www.unhcr.org/news/press/2016/6/5763ace54/1-human-113-affected-forced-displacement-hits-record-high.html",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2016-report": {
      "org": "UNHCR",
      "title": "Global Trends: Forced Displacement in 2016",
      "published": "2017-06",
      "url": "https://www.unhcr.org/sites/default/files/legacy-pdf/5943e8a34.pdf",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2017-report": {
      "org": "UNHCR",
      "title": "Global Trends: Forced Displacement in 2017",
      "published": "2018-06",
      "url": "https://www.unhcr.org/us/sites/en-us/files/legacy-pdf/5b27be547.pdf",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2018-release": {
      "org": "UNHCR",
      "title": "Worldwide displacement tops 70 million, UN Refugee Chief urges greater solidarity in response (Global Trends 2018)",
      "published": "2019-06-19",
      "url": "https://www.unhcr.org/news/news-releases/worldwide-displacement-tops-70-million-un-refugee-chief-urges-greater-solidarity",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2019-story": {
      "org": "UNHCR",
      "title": "Global forced displacement vastly more widespread in 2019 (Global Trends 2019)",
      "published": "2020-06-18",
      "url": "https://www.unhcr.org/au/news/stories/global-forced-displacement-vastly-more-widespread-2019",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2020-release": {
      "org": "UNHCR",
      "title": "World leaders must act to reverse the trend of soaring displacement (Global Trends 2020)",
      "published": "2021-06-18",
      "url": "https://www.unhcr.org/us/news/press-releases/unhcr-world-leaders-must-act-reverse-trend-soaring-displacement",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2021-release": {
      "org": "UNHCR",
      "title": "Global displacement hits another record, capping decade-long rising trend (Global Trends 2021)",
      "published": "2022-06-16",
      "url": "https://www.unhcr.org/us/news/press-releases/unhcr-global-displacement-hits-another-record-capping-decade-long-rising-trend",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2022-release": {
      "org": "UNHCR",
      "title": "UNHCR calls for concerted action as forced displacement hits new record in 2022 (Global Trends 2022)",
      "published": "2023-06-14",
      "url": "https://www.unhcr.org/us/news/press-releases/unhcr-calls-concerted-action-forced-displacement-hits-new-record-2022",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2023-report": {
      "org": "UNHCR",
      "title": "Global Trends: Forced Displacement in 2023",
      "published": "2024-06-13",
      "url": "https://www.unhcr.org/sites/default/files/2024-06/global-trends-report-2023.pdf",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unhcr-gt2024-release": {
      "org": "UNHCR",
      "title": "Number of people uprooted by war at shocking, decade-high levels (Global Trends 2024)",
      "published": "2025-06-12",
      "url": "https://www.unhcr.org/europe/news/press-releases/global-trends-2024",
      "verified": "Confirmed via web search of the official page on 2026-12-07; the page itself could not be cached from this environment."
    },
    "unep-ozone-countries": {
      "org": "UNEP",
      "title": "Ozone Secretariat: country profiles and status of ratification",
      "published": "live_page",
      "url": "https://ozone.unep.org/countries",
      "verified": "Page fetched on 2026-12-07 (from a GitHub runner); its list of 198 Montreal Protocol Parties is copied unchanged."
    }
  },
  "dropped": {
    "note": "Claims considered and left out because no UN source supports them.",
    "items": [
      "The EU's share of the world's refugees",
      "A per-person host ranking beyond Lebanon and Jordan",
      "A count of famines WFP prevented",
      "UNICEF's \"45% of the world's under-fives\" (published for 2024 only)"
    ]
  },
  "supporting_sources": {
    "note": "Cited by the notes above rather than by a single fact: newer provisional figures, cross-checks, and where to look for a live number.",
    "ids": [
      "ocha-gho-2026",
      "unhcr-donate",
      "unhcr-figures-at-a-glance",
      "unhcr-mid-year-trends-2026",
      "wfp-apr-2025-annex-i"
    ]
  }
};
