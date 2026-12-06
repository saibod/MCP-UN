#!/usr/bin/env python3
"""Fetch UN-relevant indicators from Data Commons (REST API v2) into data/datacommons/.

Standard library only. Needs a free API key from https://apikeys.datacommons.org
(set DC_API_KEY in your environment; never commit it).

Usage
  export DC_API_KEY=...                       # your own key
  python3 scripts/fetch_datacommons.py discover country/SYR refugee asylum displac
      -> lists every variable that has data for Syria whose name matches a keyword.
         Use it to find the right DCIDs, then add them to VARIABLES below.
  python3 scripts/fetch_datacommons.py fetch
      -> fetches every VARIABLE for every PLACE (all dates), writes
         data/datacommons/observations.json, a flat CSV, sources.json and a
         validation report listing variables that returned no data.

Custom Data Commons instance (for example the UN Data Commons):
  export DC_BASE_URL=https://<instance>/core/api/v2   # no trailing slash
  (a custom instance may not need DC_API_KEY)

Every value keeps its facet (import name, provenance URL, measurement method),
so the site can show the source database and custodian behind each number.
"""
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

# Default: the UN Data Commons instance the site's connector already uses
# (no API key needed). For api.datacommons.org set DC_BASE_URL and DC_API_KEY.
BASE = (os.environ.get("DC_BASE_URL") or "https://unsd-datacommons.gcp.un-icc.cloud/core/api/v2").rstrip("/")
KEY = os.environ.get("DC_API_KEY", "")
OUT = Path(__file__).resolve().parent.parent / "data" / "datacommons"

# Places: world + main host, origin and European countries on the dashboard.
PLACES = {
    "Earth": "World",
    "country/COL": "Colombia", "country/DEU": "Germany", "country/TUR": "Türkiye",
    "country/UGA": "Uganda", "country/IRN": "Iran", "country/TCD": "Chad",
    "country/PAK": "Pakistan", "country/LBN": "Lebanon", "country/JOR": "Jordan",
    "country/SYR": "Syria", "country/AFG": "Afghanistan", "country/SDN": "Sudan",
    "country/SSD": "South Sudan", "country/UKR": "Ukraine", "country/VEN": "Venezuela",
    "country/MMR": "Myanmar", "country/COD": "DR Congo", "country/BGD": "Bangladesh",
    "country/ETH": "Ethiopia", "country/EGY": "Egypt", "country/IRQ": "Iraq",
    "country/POL": "Poland", "country/FRA": "France", "country/ITA": "Italy",
    "country/ESP": "Spain", "country/GRC": "Greece",
}

# Candidate variables. NOT all are confirmed: run `fetch`, read
# validation_report.json, and replace any that return nothing using `discover`.
VARIABLES = {
    "Count_Person": "Population",
    "Amount_EconomicActivity_GrossDomesticProduction_Nominal": "GDP (current US$)",
    "Amount_EconomicActivity_GrossDomesticProduction_Nominal_PerCapita": "GDP per capita (current US$)",
    "LifeExpectancy_Person": "Life expectancy at birth",
    "undata/sdg/SM_POP_REFG_OR": "Refugees per 100,000 population, by country of origin (UNHCR, SDG 10.7.4)",
    "worldBank/SH_IMM_MEAS": "Measles immunization (% children 12-23 months)",
    "worldBank/SH_IMM_IDPT": "DTP3 immunization (% children 12-23 months)",
    "worldBank/SH_DYN_MORT": "Under-5 mortality (per 1,000 live births)",
    "worldBank/SP_DYN_IMRT_IN": "Infant mortality (per 1,000 live births)",
    "worldBank/SH_STA_WAST_ZS": "Wasting, under 5 (%)",
    "undata/sdg/SN_ITK_DEFC": "Prevalence of undernourishment (%) (FAO, SDG 2.1.1)",
    "worldBank/SE_PRM_NENR": "Primary school net enrolment (%)",
    "worldBank/DT_ODA_ALLD_CD": "Net ODA received (current US$)",
}


def _query(payload):
    """The v2 REST API's GET form of a request body: nested keys joined with
    dots, lists repeated (entity.dcids=A&entity.dcids=B)."""
    pairs = []
    def walk(prefix, v):
        if isinstance(v, dict):
            for k, x in v.items():
                walk(f"{prefix}.{k}" if prefix else k, x)
        elif isinstance(v, list):
            for x in v:
                pairs.append((prefix, x))
        else:
            pairs.append((prefix, v))
    walk("", payload)
    return urllib.parse.urlencode(pairs)


class Refused(Exception):
    """The instance refused this request (403); a smaller one may pass."""


# Checked against the UN Data Commons instance on 6 December 2026 with
# `discover`. Removed because the instance has no matching series; never
# filled in by hand:
REMOVED = {
    "worldBank/SM_POP_REFG": "Refugees by country of asylum: no data on the UN instance under this ID, and its UNHCR series exist only split by origin, age and sex (a total would have to be computed here). The chatbot gets these counts from UNHCR's own API.",
    "worldBank/MS_MIL_XPND_CD": "Military expenditure (current US$): no military expenditure series on the UN instance.",
    "worldBank/MS_MIL_XPND_GD_ZS": "Military expenditure (% of GDP): no military expenditure series on the UN instance.",
}
REPLACED = {
    "worldBank/SM_POP_REFG_OR": "undata/sdg/SM_POP_REFG_OR (UNHCR via the Global SDG Database; a rate per 100,000 people, not a count)",
    "worldBank/SN_ITK_DEFC_ZS": "undata/sdg/SN_ITK_DEFC (FAO via the Global SDG Database)",
}


def call(endpoint, payload, retries=3):
    """GET, because the UN Data Commons instance refuses POST from scripts
    (403) while serving the same query by GET; api.datacommons.org accepts
    both."""
    url = f"{BASE}/{endpoint}?{_query(payload)}"
    headers = {"User-Agent": "SaberUNDataBot/1.0 (+https://saber-mejaat-mcp-ai-un.fly.dev)"}
    if KEY:
        headers["X-API-Key"] = KEY
    for attempt in range(retries):
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:300]
            if e.code in (429, 500, 502, 503) and attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            if e.code == 403:
                raise Refused(f"HTTP 403 on {endpoint}: {body[:120]}")
            raise SystemExit(f"HTTP {e.code} on {endpoint}: {body}")
        except urllib.error.URLError as e:
            if attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise SystemExit(f"Network error on {endpoint}: {e}")


def names_for(dcids):
    out = {}
    for i in range(0, len(dcids), 25):  # small batches: GET addresses have a length limit
        batch = dcids[i:i + 25]
        res = call("node", {"nodes": batch, "property": "->name"})
        for dcid, node in (res.get("data") or {}).items():
            vals = (node.get("arcs", {}).get("name", {}).get("nodes") or [])
            out[dcid] = vals[0].get("value", "") if vals else ""
    return out


def discover(entity, keywords):
    res = call("observation", {"entity": {"dcids": [entity]}, "select": ["variable", "entity"]})
    variables = sorted((res.get("byVariable") or {}).keys())
    names = names_for(variables)
    kws = [k.lower() for k in keywords]
    hits = [(v, names.get(v, "")) for v in variables
            if not kws or any(k in (v + " " + names.get(v, "")).lower() for k in kws)]
    print(f"{len(variables)} variables with data for {entity}; {len(hits)} match {keywords}")
    for v, n in hits:
        print(f"{v}\t{n}")


def fetch():
    if not KEY and "api.datacommons.org" in BASE:
        raise SystemExit("Set DC_API_KEY (free key from https://apikeys.datacommons.org).")
    OUT.mkdir(parents=True, exist_ok=True)
    # One indicator per request, with no empty date parameter: the UN
    # instance refuses both a bare "date=" and very long queries (403).
    # Omitting date returns every date.
    facets, by_variable, refused = {}, {}, {}
    def get(var, places):
        """Ask for these places; if the instance refuses, ask in halves."""
        try:
            res = call("observation", {
                "variable": {"dcids": [var]},
                "entity": {"dcids": places},
                "select": ["date", "variable", "entity", "value"],
            })
        except Refused as e:
            if len(places) == 1:
                print(f"refused: {var} for {places[0]} ({e})")
                refused.setdefault(places[0], []).append(var)
                return
            mid = len(places) // 2
            get(var, places[:mid]); get(var, places[mid:])
            return
        facets.update(res.get("facets") or {})
        for v, by_var in (res.get("byVariable") or {}).items():
            by_variable.setdefault(v, {"byEntity": {}})["byEntity"].update(by_var.get("byEntity") or {})
        time.sleep(0.5)
    for var in VARIABLES:
        get(var, list(PLACES))
    rows, report = [], {}
    for var, by_var in by_variable.items():
        n = 0
        for ent, by_ent in (by_var.get("byEntity") or {}).items():
            for facet in by_ent.get("orderedFacets") or []:
                fid = facet.get("facetId", "")
                meta = facets.get(fid, {})
                for obs in facet.get("observations") or []:
                    rows.append({
                        "variable": var, "variable_label": VARIABLES.get(var, ""),
                        "entity": ent, "place": PLACES.get(ent, ent),
                        "date": obs.get("date"), "value": obs.get("value"),
                        "facet_id": fid, "import_name": meta.get("importName", ""),
                        "provenance_url": meta.get("provenanceUrl", ""),
                        "measurement_method": meta.get("measurementMethod", ""),
                        "unit": meta.get("unit", ""),
                    })
                    n += 1
        report[var] = n
    for var in VARIABLES:
        report.setdefault(var, 0)

    fetched_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    (OUT / "observations.json").write_text(json.dumps(
        {"fetched_at": fetched_at, "base_url": BASE, "places": PLACES,
         "variables": VARIABLES, "observations": rows}, indent=1, ensure_ascii=False))
    with open(OUT / "observations.csv", "w", newline="", encoding="utf-8") as f:
        if rows:
            w = csv.DictWriter(f, fieldnames=list(rows[0]))
            w.writeheader()
            w.writerows(rows)
    (OUT / "sources.json").write_text(json.dumps(facets, indent=1, ensure_ascii=False))
    (OUT / "validation_report.json").write_text(json.dumps({
        "fetched_at": fetched_at,
        "observations_per_variable": report,
        "empty_variables": [v for v, n in report.items() if n == 0],
        "removed_variables": REMOVED,
        "replaced_variables": REPLACED,
        "refused_places": {p: {"variables": len(v), "reason": "The instance's firewall answered 403 to every request naming this place; nothing was fetched for it."} for p, v in refused.items()},
        "hint": "Replace empty variables with DCIDs found via: fetch_datacommons.py discover <entity> <keywords>",
    }, indent=1))
    print(f"{len(rows)} observations, {len(facets)} source facets -> {OUT}")
    empty = [v for v, n in report.items() if n == 0]
    if empty:
        print("No data for:", ", ".join(empty))


def probe():
    """Which API paths of the UN instance and of api.datacommons.org answer
    a script (status and the start of each reply), for the connector's own
    variable."""
    var = "undata/sdg/SM_POP_REFG_OR"
    un = "https://unsd-datacommons.gcp.un-icc.cloud"
    gets = [
        f"{un}/api/observations/point?entities=Earth&variables={var}",
        f"{un}/api/observations/series?entities=Earth&variables={var}",
        f"{un}/api/observations/series?entities=country/SYR&variables={var}",
        f"{un}/core/api/v2/observation?entity.dcids=Earth&variable.dcids={var}&select=entity&select=variable&select=value&select=date",
        f"https://api.datacommons.org/v2/observation?entity.dcids=Earth&variable.dcids={var}&select=entity&select=variable&select=value&select=date",
    ]
    for u in gets:
        time.sleep(2)
        req = urllib.request.Request(u, headers={"User-Agent": "SaberUNDataBot/1.0 (+https://saber-mejaat-mcp-ai-un.fly.dev)"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                print("PROBE", r.status, u, "->", r.read(300).decode(errors="replace").replace("\n", " "))
        except urllib.error.HTTPError as e:
            print("PROBE", e.code, u, "->", e.read(200).decode(errors="replace").replace("\n", " "))
        except Exception as e:
            print("PROBE ERR", u, e)


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "probe":
        probe()
        raise SystemExit(0)
    if len(sys.argv) >= 2 and sys.argv[1] == "discover":
        if len(sys.argv) < 3:
            raise SystemExit("usage: discover <entity dcid> [keywords...]")
        discover(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) >= 2 and sys.argv[1] == "fetch":
        fetch()
    else:
        print(__doc__)
