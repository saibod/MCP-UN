"""Build the UN reports catalogue (JSON + CSV).

Each entry: agency, title, reporting_year, kind, published, url, landing_url,
verification, notes.

kind:
  appeal   - funding appeal / response plan (needs, budget, targets)
  results  - annual / global / results report (what was delivered)
  stats    - statistical flagship (Global Trends, World Health Statistics...)
  flagship - thematic flagship report
  board    - Executive Board / governing body document
  update   - situation or operational update, press release with figures

verification:
  opened  - the document itself was opened and read during research
  listed  - URL returned from the agency's official site in search results
  cited   - URL cited inside another official document (not opened directly)

Run: python3 scripts/build_catalogue.py
"""
import csv
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "reports"

R = []


def add(agency, title, year, kind, published, url, landing="", verification="listed", notes=""):
    R.append(dict(agency=agency, title=title, reporting_year=year, kind=kind,
                  published=published, url=url, landing_url=landing,
                  verification=verification, notes=notes))


# ---------------------------------------------------------------- UNHCR
U = "UNHCR"
add(U, "Global Appeal 2027", "2027", "appeal", "2026-11-27",
    "https://www.unhcr.org/node/31878", verification="listed",
    notes="Needs $7.137B; 131.2M forcibly displaced or stateless projected. Page links the full PDF.")
add(U, "Briefing note: UNHCR launches $7.1 billion Global Appeal for 2027", "2027", "update", "2026-11-27",
    "https://www.unhcr.org/node/31900", verification="opened",
    notes="2026 appeal: $8.5B targeted, $2.9B raised to date.")
add(U, "Global Appeal 2026", "2026", "appeal", "2025-11-19",
    "https://www.unhcr.org/sites/default/files/2025-12/global-appeal-2026.pdf",
    "https://www.unhcr.org/publications/global-appeal-2026", notes="Needs $8.505B.")
add(U, "Global Appeal 2026: Syria situation overview", "2026", "appeal", "2025-12",
    "https://www.unhcr.org/sites/default/files/2025-12/Syria%20situation%20overview%20-%20Global%20Appeal%202026.pdf",
    notes="Syria + neighbours 2026 budget needs $1.328B.")
add(U, "Global Appeal 2025", "2025", "appeal", "2024-11-19",
    "https://data.unhcr.org/en/documents/details/112743",
    "https://www.unhcr.org/publications/global-appeal-2025", notes="Needs $10.248B.")
add(U, "Global Appeal 2025: Regional overviews", "2025", "appeal", "2025-06",
    "https://www.unhcr.org/sites/default/files/2025-06/Global-appeal-2025-Regional-overviews.pdf")
add(U, "Global Appeal 2025: Impact, focus, outcome and enabling areas", "2025", "appeal", "2025-02",
    "https://reporting.unhcr.org/sites/default/files/2025-02/Global%20Appeal%202025%20-%20Areas%20of%20Work.pdf")
add(U, "Global Appeal 2024", "2024", "appeal", "2023-11-20",
    "https://digitallibrary.un.org/record/4051791/files/1409546-EN.pdf",
    "https://data.unhcr.org/en/documents/details/106367")
add(U, "Global Report 2025", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025.pdf",
    "https://www.unhcr.org/publications/global-report-2025", verification="opened",
    notes="Funds $3.932B vs needs $10.604B (37%).")
add(U, "Global Report 2025: Access to territory, registration and documentation", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-outcome-area-access-to-territory-registration.pdf")
add(U, "Global Report 2025: Education (outcome area)", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-outcome-area-education_0.pdf",
    notes="39% of refugee children/youth enrolled in national systems in 2025.")
add(U, "Global Report 2025: Afghanistan situation overview", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-afghanistan.pdf")
add(U, "Global Report 2025: Syria situation overview", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-syria.pdf",
    notes="Neighbouring countries hosted 3.7M Syrian refugees at end-2025.")
add(U, "Global Report 2025: Ukraine situation overview", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-ukraine.pdf")
add(U, "Global Report 2025: Venezuela situation overview", "2025", "results", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-venezuela.pdf")
add(U, "Global Report 2025: Standing Committee presentation", "2025", "board", "2026-06",
    "https://www.unhcr.org/sites/default/files/2026-06/item-5-b-ppt-presentation-96-sc.pdf")
add(U, "Global Report 2024", "2024", "results", "2025-06-16",
    "https://www.unhcr.org/sites/default/files/2025-07/global-report-2024.pdf",
    "https://www.unhcr.org/publications/global-report-2024")
add(U, "Global Report 2024: Executive summary", "2024", "results", "2025-06",
    "https://www.unhcr.org/sites/default/files/2025-06/global-report-2024-executive-summry-VF.pdf")
add(U, "Global Report 2023 (consolidated)", "2023", "results", "2024-06-14",
    "https://www.unhcr.org/sites/default/files/2025-03/Global%20Report%202023%20Consolidated%20PDF%20v5.pdf",
    "https://data.unhcr.org/en/documents/details/109662")
add(U, "Global Trends: Forced Displacement in 2025", "2025", "stats", "2026-06-11",
    "https://www.unhcr.org/sites/default/files/2026-06/global-trends-report-2025.pdf",
    "https://unhcr.org/globaltrends", verification="opened")
add(U, "Global Trends: Forced Displacement in 2024", "2024", "stats", "2025-06-12",
    "https://data.unhcr.org/en/documents/details/117061",
    "https://www.unhcr.org/publications/global-trends-2024", notes="123.2M forcibly displaced at end-2024.")
add(U, "Global Trends: Forced Displacement in 2023", "2023", "stats", "2024-06",
    "https://www.unhcr.org/global-trends-report-2023", verification="cited",
    notes="Link cited in the UNHCR Education Report 2025; not opened.")
add(U, "Mid-Year Trends 2026", "2026", "stats", "2026-10",
    "https://www.unhcr.org/europe/mid-year-trends", notes="118.2M at mid-2026; provisional.")
add(U, "Mid-Year Trends 2025", "2025", "stats", "2025-10",
    "https://www.unhcr.org/media/81893", "https://www.unhcr.org/node/31797",
    notes="117.3M at mid-2025.")
add(U, "Projected Global Resettlement Needs 2027", "2027", "appeal", "2026-06-16",
    "https://www.unhcr.org/system/files/protected-files/2026-06/projected-global-resettlement-needs-2027.pdf",
    notes="2.4M refugees need resettlement in 2027.")
add(U, "Projected Global Resettlement Needs 2026", "2026", "appeal", "2025-06-24",
    "https://www.unhcr.org/publications/2026-projected-global-resettlement-needs-pgrn",
    notes="2.5M need resettlement in 2026.")
add(U, "Refugee Education Report 2025: The Unbreakable Promise", "2025", "flagship", "2025-09-09",
    "https://www.unhcr.org/sites/default/files/2025-08/refugee-education-report-2025.pdf")
add(U, "Education Report 2026: Pathways to the Future", "2026", "flagship", "2026-10",
    "https://www.acnur.org/mx/sites/es-mx/files/docs/default/2026-10/annual-education-report-2026.pdf",
    notes="Hosted on UNHCR's Spanish-language site (acnur.org). 5.8M refugee children out of school in 2025.")
add(U, "2025 Impact Report: Response to New Emergencies and Protracted Crises", "2025", "results", "2026-01-19",
    "https://www.unhcr.org/sites/default/files/2026-01/unhcr-2025-emergencies-and-protracted-crises-impact-report.pdf")
add(U, "On the brink: the devastating toll of aid cuts on people forced to flee", "2025", "update", "2025-07",
    "https://www.unhcr.org/sites/default/files/2025-07/unhcr-on-the-brink-report-july-2025.pdf",
    notes="11.6M people at risk of losing direct assistance in 2025.")
add(U, "Report of the High Commissioner to the General Assembly (A/80/12)", "2025", "board", "2025-10",
    "https://www.unhcr.org/sites/default/files/2025-10/a-80-12-english.pdf",
    notes="Covers 1 July 2024 to 30 June 2025.")
add(U, "Sudan Regional Refugee Response Plan 2026", "2026", "appeal", "2026-02-20",
    "https://data.unhcr.org/en/documents/details/121204", notes="$1.6B, 5.9M people, 7 countries, 123 partners.")
add(U, "Sudan Regional Refugee Response Plan 2026: At a glance", "2026", "appeal", "2026-02-17",
    "https://data.unhcr.org/en/documents/download/121141")
add(U, "Ukraine Situation: Revised Regional Refugee Response Plan 2025-2026", "2026", "appeal", "2026-01-26",
    "https://data.unhcr.org/en/documents/details/120697")
add(U, "Ukraine Situation: UNHCR's 2026 plans and financial requirements", "2026", "appeal", "2025-12",
    "https://data.unhcr.org/en/documents/download/120716")
add(U, "Regional Refugee Response for the Ukraine Situation 2022-2026: From emergency response to solutions", "2026", "results", "2026-10-27",
    "https://data.unhcr.org/en/documents/details/124662")
add(U, "3RP Regional Strategic Overview 2026 (Syria crisis)", "2026", "appeal", "2025-12-22",
    "https://data.unhcr.org/en/documents/details/120269", notes="Co-led by UNHCR and UNDP.")
add(U, "Türkiye 3RP country chapter 2026", "2026", "appeal", "2026-05-22",
    "https://data.unhcr.org/en/documents/details/122550")
add(U, "3RP Regional Strategic Overview 2025", "2025", "appeal", "2025",
    "https://data.unhcr.org/en/documents/download/113353")
add(U, "3RP Annual Report 2024", "2024", "results", "2025",
    "https://data.unhcr.org/ar/documents/download/116400", notes="English PDF served from the Arabic path of the portal.")
add("UNHCR / IOM (R4V)", "RMRP 2026: Regional Refugee and Migrant Response Plan (Venezuela)", "2026", "appeal", "2025-12",
    "https://reliefweb.int/report/venezuela-bolivarian-republic/rmrp-2026-regional-refugee-and-migrant-response-plan-rmrp",
    "https://rmrp.r4v.info/", notes="$763M for 17 countries.")
add("UNHCR / IOM (R4V)", "RMRP 2025-2026", "2025", "appeal", "2024-12",
    "https://rmrp.r4v.info/rmrp-2025-2026/")
add("UN Bangladesh / UNHCR", "Rohingya Humanitarian Crisis: 2025-26 Joint Response Plan", "2025", "appeal", "2025-03-24",
    "https://bangladesh.un.org/en/291459-2025-26-joint-response-plan-rohingya-humanitarian-crisis-bangladesh")
add("UN Bangladesh / UNHCR", "Rohingya JRP 2026 update: appeal for USD 710.5 million (press release)", "2026", "update", "2026-05-20",
    "https://data.unhcr.org/en/documents/details/122526")
add(U, "Syria Operational Update, December 2025", "2025", "update", "2026-01",
    "https://www.unhcr.org/sites/default/files/2026-01/UNHCR%20Syria%20Operational%20Update%20-December%202025.pdf")
add(U, "Returns to Syria: regional update April-May 2026", "2026", "update", "2026-07",
    "https://www.unhcr.org/sites/default/files/docs/default/2026-07/unhcr-returns-to-syria-regional-update-April-May-2026_0.pdf")
add(U, "Europe situations: arrivals and displaced populations, December 2025", "2025", "update", "2025-12",
    "https://data.unhcr.org/en/documents/download/121778", verification="opened")
add(U, "2025 Afghan Returns: One Year Recap", "2025", "update", "2026-02-24",
    "https://data.unhcr.org/ar/documents/details/121254")

# ---------------------------------------------------------------- UNICEF
C = "UNICEF"
add(C, "Humanitarian Action for Children 2026: Overview", "2026", "appeal", "2025-12-10",
    "https://www.unicef.org/documents/unicef-humanitarian-action-children-appeal-2026-overview",
    notes="$7.66B for 73M children; 200M+ children in need.")
add(C, "HAC 2026 launch press release", "2026", "update", "2025-12-10",
    "https://www.unicef.org/press-releases/unicef-calls-urgent-investment-life-saving-services-children-global-humanitarian")
add(C, "Humanitarian Action for Children: all country and regional appeals", "2026", "appeal", "live page",
    "https://www.unicef.org/appeals")
add(C, "HAC 2026: Myanmar appeal", "2026", "appeal", "2025-12", "https://www.unicef.org/appeals/myanmar")
add(C, "HAC 2026: Syrian Arab Republic appeal (revised)", "2026", "appeal", "2026", "https://www.unicef.org/appeals/syria")
add(C, "HAC 2026: Middle East and North Africa regional appeal", "2026", "appeal", "2025-12", "https://www.unicef.org/appeals/mena")
add(C, "HAC 2026: Children on the move and affected by armed violence in Latin America", "2026", "appeal", "2025-12",
    "https://www.unicef.org/appeals/children-on-the-move-venezuela")
add(C, "HAC 2026: Ukraine appeal (press release)", "2026", "appeal", "2025-12-10",
    "https://www.unicef.org/ukraine/en/press-releases/unicef-calls-sustained-funding-meet-childrens-critical-humanitarian-needs-ukraine",
    notes="$350M for 4.3M people.")
add(C, "Humanitarian Action for Children 2025: Overview", "2025", "appeal", "2024-12",
    "https://www.unicef.org/reports/humanitarian-action-children-2025-overview", notes="$9.9B appeal.")
add(C, "UNICEF Annual Report 2025", "2025", "results", "2026-06",
    "https://www.unicef.org/reports/unicef-annual-report/2025", verification="opened")
add(C, "UNICEF Annual Report 2024", "2024", "results", "2025-06",
    "https://www.unicef.org/reports/unicef-annual-report/2024")
add(C, "Global Annual Results Report 2025: Humanitarian action", "2025", "results", "2026",
    "https://www.unicef.org/reports/global-annual-results-2025-humanitarian-action",
    notes="$2.96B humanitarian funding received in 2025.")
add(C, "Global Annual Results Report 2024", "2024", "results", "2025",
    "https://www.unicef.org/reports/global-annual-results-2024")
add(C, "Global Annual Results Report 2024: Humanitarian action", "2024", "results", "2025",
    "https://www.unicef.org/reports/global-annual-results-report-2024-humanitarian-action")
add(C, "Global Annual Results Report 2024: Goal Area 1 (Health)", "2024", "results", "2025",
    "https://www.unicef.org/reports/global-annual-results-report-2024-goal-area-1-health")
add(C, "Core Resources Annual Report 2024", "2024", "results", "2025",
    "https://www.unicef.org/reports/core-resources-annual-report-2024")
add(C, "Supply Annual Report 2025", "2025", "results", "2026",
    "https://www.unicef.org/supply/reports/unicef-supply-annual-report-2025")
add(C, "Supply Annual Report 2024", "2024", "results", "2025",
    "https://www.unicef.org/supply/reports/unicef-supply-annual-report-2024",
    notes="$5.61B procured; 2.787B vaccine doses to 99 countries.")
add(C, "Supply Annual Report 2023", "2023", "results", "2024",
    "https://www.unicef.org/supply/reports/unicef-supply-annual-report-2023")
add(C, "The State of the World's Children 2025: Ending Child Poverty", "2025", "flagship", "2025-11-20",
    "https://www.unicef.org/press-releases/more-400-million-children-globally-live-poverty-missing-out-least-two-daily-needs",
    "https://data.unicef.org/resources/dataset/the-state-of-the-worlds-children-2025-statistical-tables/")
add(C, "Annual report for 2025 of the Executive Director (E/ICEF/2026/10)", "2025", "board", "2026-04-16",
    "https://www.unicef.org/executiveboard/media/38016/file/2026-10-EDAR-EN-ODS-2026-06-04.PDF")
add(C, "Update on UNICEF humanitarian action (Executive Board, Feb 2026)", "2026", "board", "2026-02",
    "https://www.unicef.org/executiveboard/documents/unicef-humanitarian-action-frs-2026")
add(C, "Fast facts: 30 years of therapeutic food (RUTF)", "2026", "update", "2026-05-04",
    "https://www.unicef.org/press-releases/fast-facts-30-years-life-saving-therapeutic-food-children-yet-millions-more-still",
    verification="opened")
add("WHO / UNICEF", "Global childhood vaccination coverage 2024 (WUENIC release)", "2024", "stats", "2025-07-15",
    "https://www.unicef.org/press-releases/global-childhood-vaccination-holds-steady-yet-over-14-million-infants-remain")

# ---------------------------------------------------------------- WHO
W = "WHO"
add(W, "WHO's Health Emergency Appeal 2026", "2026", "appeal", "2026-02-03",
    "https://cdn.who.int/media/docs/default-source/documents/emergencies/2026-appeals/who-health-emergency-appeal-2026.pdf",
    "https://www.who.int/publications/m/item/who-s-health-emergency-appeal-2026",
    notes="~US$1B across 36 emergencies, 14 Grade 3.")
add(W, "Health Emergency Appeal 2026: landing page and country appeals", "2026", "appeal", "2026-02-03",
    "https://www.who.int/emergencies/funding/health-emergency-appeals/2026")
for country, slug in [("Sudan", "sudan"), ("Ukraine", "ukraine"), ("Afghanistan", "afghanistan"),
                      ("Myanmar", "myanmar"), ("Somalia", "somalia"), ("Haiti", "haiti"), ("Yemen", "yemen")]:
    add(W, f"{country}: WHO Health Emergency Appeal 2026", "2026", "appeal", "2026-02-03",
        f"https://www.who.int/publications/m/item/{slug}--who-health-emergency-appeal-2026")
add(W, "WHO's Health Emergency Appeal 2025 (snapshot)", "2025", "appeal", "2025",
    "https://cdn.who.int/media/docs/default-source/documents/emergencies/2025-appeals/who-health-emergency-appeal-2025-snapshot.pdf",
    notes="US$1.5B.")
add(W, "WHO Results Report 2024-2025: End of biennium (2025 results)", "2025", "results", "2026-04-23",
    "https://www.who.int/about/accountability/results/who-results-report-2024-2025-eob")
add(W, "WHO Results Report 2024 (mid-term, Programme budget 2024-2025)", "2024", "results", "2025-05-12",
    "https://www.who.int/about/accountability/results/who-results-report-2024-2025")
add(W, "Results report 2024 and audited financial statements (A78/17)", "2024", "board", "2025-05",
    "https://apps.who.int/gb/ebwha/pdf_files/WHA78/A78_17-en.pdf")
add(W, "Financing and implementation of the Programme budget 2024-2025 (A78/19)", "2025", "board", "2025-05",
    "https://apps.who.int/gb/ebwha/pdf_files/WHA78/A78_19-en.pdf")
add(W, "Programme budget 2024-2025: executive summary", "2024", "board", "2023",
    "https://www.who.int/about/accountability/budget/programme-budget-digital-platform-2024-2025/executive-summary",
    notes="US$6,834M.")
add(W, "World Health Statistics 2026", "2026", "stats", "2026-05-13",
    "https://www.who.int/publications/i/item/9789240122482")
add(W, "World Malaria Report 2025", "2025", "stats", "2025-12-04",
    "https://www.who.int/publications/i/item/9789240117822",
    notes="282M cases, 610,000 deaths in 2024; 47 countries + 1 territory malaria-free.")
add(W, "Global Tuberculosis Report 2025", "2025", "stats", "2025-11-12",
    "https://www.who.int/teams/global-tuberculosis-programme/tb-reports/global-tuberculosis-report-2025")
add(W, "Dracunculiasis eradication: global surveillance summary, 2025 (WER)", "2025", "stats", "2026",
    "https://www.who.int/publications/i/item/who-wer10117-59-65", verification="opened")
add(W, "Global immunization efforts have saved at least 154 million lives over 50 years", "2024", "update", "2024-04-24",
    "https://www.who.int/news/item/24-04-2024-global-immunization-efforts-have-saved-at-least-154-million-lives-over-the-past-50-years",
    verification="opened")

# ---------------------------------------------------------------- UNEP
E = "UNEP"
add(E, "UNEP Annual Report 2025", "2025", "results", "2026-02-10",
    "https://www.unep.org/resources/annual-report-2025")
add(E, "UNEP Annual Report 2024", "2024", "results", "2025-02-13",
    "https://www.unep.org/resources/annual-report-2024")
add(E, "UNEP Annual Reports (series page)", "all", "results", "live page",
    "https://www.unep.org/en/publication-series/uneps-annual-reports")
add(E, "Emissions Gap Report 2026: The Point of Return", "2026", "flagship", "2026-10-21",
    "https://unep.org/en/publications/report/emissions-gap-report-2026")
add(E, "Emissions Gap Report 2025: Off Target", "2025", "flagship", "2025-11-04",
    "https://www.unep.org/resources/emissions-gap-report-2025-target")
add(E, "Adaptation Gap Report 2025: Running on Empty", "2025", "flagship", "2025-10-29",
    "https://www.unep.org/resources/adaptation-gap-report-2025-running-empty",
    notes="Needs up to US$310-365B/yr by 2035, 12-14x current flows.")
add(E, "Global Environment Outlook 7 (GEO-7)", "2025", "flagship", "2025-12-09",
    "https://www.unep.org/resources/global-environment-outlook-7")
add(E, "Food Waste Index Report 2024: key messages", "2024", "flagship", "2024-03-27",
    "https://wedocs.unep.org/bitstream/handle/20.500.11822/45275/Food-Waste-Index-2024-key-messages.pdf?sequence=8",
    "https://www.unep.org/news-and-stories/press-release/world-squanders-over-1-billion-meals-day-un-report",
    notes="1.05B tonnes wasted in 2022.")
add(E, "Ozone Secretariat: ozone layer key facts", "current", "stats", "live page",
    "https://ozone.unep.org/node/4056", verification="opened")

# ---------------------------------------------------------------- UNFPA
F = "UNFPA"
add(F, "Humanitarian Action Overview 2026", "2026", "appeal", "2025-12-11",
    "https://www.unfpa.org/sites/default/files/2026-05/UNFPA_2026_Humanitarian_Action_Overview.pdf",
    "https://www.unfpa.org/HAO2026", notes="US$1B for 34M women, girls and young people.")
add(F, "HAO 2026: appeal and prioritization", "2026", "appeal", "2025-12",
    "https://www.unfpa.org/HAO2026-appeal")
add(F, "HAO 2026 launch press release", "2026", "update", "2025-12",
    "https://www.unfpa.org/press/unfpa-funding-cuts-undermine-maternal-health-systems-worldwide-putting-millions-risk")
add(F, "Humanitarian Action Overview 2025", "2025", "appeal", "2024-12-04",
    "https://unfpa.org/sites/default/files/pub-pdf/UNFPA%20HAO%20Report%202025%20F1%20(Dec%204%202024).pdf")
add(F, "UNFPA Annual Report 2025", "2025", "results", "2026-06",
    "https://www.unfpa.org/sites/default/files/pub-pdf/unfpa-ar2025-EN-v260608.pdf")
add(F, "UNFPA Annual Report 2024: World at a Crossroads", "2024", "results", "2025",
    "https://aa.unfpa.org/sites/default/files/pub-pdf/Annual%20Report%202024_EN_web.pdf",
    "https://www.unfpa.org/annual-report-2024")
add(F, "State of World Population 2026: Succeeding Generations", "2026", "flagship", "2026-11-18",
    "https://www.unfpa.org/swp2026", verification="cited",
    notes="URL given in UNFPA's own press release; not opened.")
add(F, "State of World Population 2025: The Real Fertility Crisis", "2025", "flagship", "2025-06-10",
    "https://digitallibrary.un.org/record/4083696")
add(F, "Annual report of the Executive Director 2025 (DP/FPA/2026/4)", "2025", "board", "2026-04-27",
    "https://aa.unfpa.org/sites/default/files/board-documents/main-document/DP.FPA_.2026.4%20-%20EDAR%202025%20-%20FINAL%20-%2027Apr26.pdf")
add(F, "Statistical and financial review 2025", "2025", "board", "2026-04-16",
    "https://aa.unfpa.org/sites/default/files/board-documents/main-document/DP.FPA_.4.Add_.1%20-%20SFR%202025%20-%20Final%20-%2016Apr26.pdf",
    notes="Gross contribution revenue $1,412.0M in 2025.")
add(F, "Report of the Executive Director for 2024 (DP/FPA/2025/4 Part I)", "2024", "board", "2025",
    "https://digitallibrary.un.org/record/4082615/files/DP_FPA_2025_4_%28Part_I%29-EN.pdf")
add(F, "Statistical and financial review 2024", "2024", "board", "2025-04-17",
    "https://digitallibrary.un.org/record/4082613/files/DP_FPA_2025_4_%28Part_I_Add.1%29-EN.pdf")
add(F, "UNFPA Supplies Partnership Annual Report 2025", "2025", "results", "2026",
    "https://www.unfpa.org/publications/unfpa-supplies-partnership-annual-report-2025")
add(F, "UNFPA Supplies Partnership Annual Report 2024", "2024", "results", "2025-06",
    "https://www.unfpa.org/publications/unfpa-supplies-partnership-annual-report-2024")

# ---------------------------------------------------------------- UNOPS
O = "UNOPS"
add(O, "UNOPS Annual Report 2025", "2025", "results", "2026-06-05",
    "https://content.unops.org/publications/Annual-brochures/AR_2025-EN_web_lo.pdf", verification="opened")
add(O, "Practical solutions to address immense needs: UNOPS Annual Report 2025 (news)", "2025", "update", "2026",
    "https://www.unops.org/news-and-stories/news/practical-solutions-to-address-immense-needs-unops-annual-report-2025")
add(O, "Action at scale: highlights of UNOPS Annual Report 2024", "2024", "results", "2025",
    "https://www.unops.org/news-and-stories/news/action-at-scale-highlights-of-unops-annual-report-2024")
add(O, "Purchase for Impact 2024", "2024", "results", "2025",
    "https://www.unops.org/news-and-stories/news/meeting-evolving-global-needs-through-impactful-procurement",
    notes="$1.7B procured for 181 partners from 5,800+ suppliers.")
add(O, "Implementation of the restated strategic plan: report of the Executive Director for 2023 (DP/OPS/2024/6)", "2023", "board", "2024",
    "https://content.unops.org/documents/libraries/executive-board/documents-for-sessions/2024/annual-session/item-18-unops-segment/en/dpops2024-6-REV-ENG.pdf")
add(O, "Annual report of the Executive Director: accountability (DP/OPS/2025/7)", "2024", "board", "2025",
    "https://digitallibrary.un.org/record/4081397/files/DP_OPS_2025_7-EN.pdf")
add(O, "UNOPS budget estimates 2026-2027 (DP/OPS/2025/10)", "2026", "board", "2025",
    "https://content.unops.org/documents/libraries/executive-board/documents-for-sessions/2025/second-regular-session/item-12-financial-budgetary-and-administrative-matters/en/DP_OPS_2025_10-EN.pdf")
add(O, "Implementation of Board of Auditors recommendations, 2024 (DP/OPS/2026/1)", "2024", "board", "2025-11-14",
    "https://content.unops.org/documents/libraries/executive-board/documents-for-sessions/2026/first-regular-session/item-2-recommendations-of-the-board-of-auditors/en/DP-OPS-2026-1_EN.pdf")
add(O, "Internal Audit and Investigations Group annual report 2024 (DP/OPS/2025/4)", "2024", "board", "2025",
    "https://digitallibrary.un.org/record/4080543/files/DP_OPS_2025_4-EN.pdf")
add(O, "Statement by the Executive Director to the Executive Board, annual session 2026", "2026", "board", "2026-06-09",
    "https://www.unops.org/news-and-stories/speeches/statement-to-the-annual-session-of-the-executive-board-2026")
add(O, "UNOPS as is (factsheet)", "2025", "update", "2025",
    "https://content.unops.org/publications/UNOPS-as-is_EN.pdf")
add(O, "History and evolution (delivery 1995-2024)", "2024", "update", "live page",
    "https://www.unops.org/about/governance/history-and-evolution", notes="$2.7B delivered in 2024.")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    seen = set()
    for i, r in enumerate(R, 1):
        assert r["url"] not in seen, f"duplicate url {r['url']}"
        seen.add(r["url"])
        r["id"] = f"{r['agency'].split()[0].lower().replace('/', '')}-{i:03d}"
    (OUT / "un_reports_catalogue.json").write_text(json.dumps(R, indent=2, ensure_ascii=False))
    cols = ["id", "agency", "title", "reporting_year", "kind", "published", "url",
            "landing_url", "verification", "notes"]
    with open(OUT / "un_reports_catalogue.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for r in R:
            w.writerow({k: r[k] for k in cols})
    by_agency = {}
    for r in R:
        key = r["agency"].split()[0]
        by_agency[key] = by_agency.get(key, 0) + 1
    print(len(R), "reports", by_agency)


if __name__ == "__main__":
    main()
