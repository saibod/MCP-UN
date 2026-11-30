"""Proves the map/connector endpoints never combine UNHCR population
categories, always account for every returned record (mapped + excluded ==
returned), never mislabel UNOPS records with UNHCR's reporting year, and only
turn a record into a marker after it has valid coordinates and a value."""
from unittest.mock import AsyncMock

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)

FAKE_UNHCR_ITEMS = [
    {"coa_name": "Uganda", "coo_name": "South Sudan", "year": 2025, "refugees": "100", "asylum_seekers": "40", "stateless": "5"},
    {"coa_name": "Uganda", "coo_name": "Somalia", "year": 2025, "refugees": "50", "asylum_seekers": "10", "stateless": "0"},
    {"coa_name": "Germany", "coo_name": "Syria", "year": 2025, "refugees": "200", "asylum_seekers": "30", "stateless": "2"},
    # Unresolvable country name - must be excluded, never silently placed anywhere.
    {"coa_name": "Nowhereland", "coo_name": "Syria", "year": 2025, "refugees": "999", "asylum_seekers": "999", "stateless": "999"},
    # Zero value for this category on an otherwise-valid country - excluded too.
    {"coa_name": "France", "coo_name": "Syria", "year": 2025, "refugees": "0", "asylum_seekers": "0", "stateless": "0"},
]

FAKE_UNOPS_FACET_RESPONSE = {
    "response": {
        "numFound": 120,
        "facet_counts": {"facet_fields": {"recipient_country_name": ["Afghanistan", 40, "Uganda", 25, "Neverland", 5]}},
    }
}


def _patch_unhcr(monkeypatch):
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(return_value=(FAKE_UNHCR_ITEMS, True)))


def _patch_unops(monkeypatch):
    monkeypatch.setattr(app_main, "_iati_search", AsyncMock(return_value=FAKE_UNOPS_FACET_RESPONSE))


def test_map_data_categories_are_never_summed(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)

    r_refugees = client.get("/api/map-data?category=refugees")
    r_stateless = client.get("/api/map-data?category=stateless")

    uganda_refugees = next(p for p in r_refugees.json()["unhcr"]["points"] if p["name"] == "Uganda")
    uganda_stateless = next(p for p in r_stateless.json()["unhcr"]["points"] if p["name"] == "Uganda")

    # Uganda refugees: 100 + 50 = 150 (summed only WITHIN the refugees field across rows)
    assert uganda_refugees["value"] == 150
    assert uganda_refugees["category"] == "refugees"
    # Uganda stateless: 5 + 0 = 5 - a completely different figure, not refugees+stateless combined
    assert uganda_stateless["value"] == 5
    assert uganda_stateless["category"] == "stateless"
    # If categories were wrongly summed, refugees would include asylum_seekers/stateless too
    assert uganda_refugees["value"] != 150 + 50 + 5


def test_map_data_invalid_category_defaults_to_refugees(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/map-data?category=not_a_real_category")
    assert r.json()["category"] == "refugees"


def test_map_data_records_accounting_never_loses_a_record(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/map-data?category=refugees")
    unhcr = r.json()["unhcr"]
    assert unhcr["records_returned"] == len(FAKE_UNHCR_ITEMS)
    assert unhcr["records_mapped"] + unhcr["records_excluded"] == unhcr["records_returned"]
    # Nowhereland (bad country) and France (zero value) must both be excluded, not mapped
    assert unhcr["records_excluded"] >= 2
    names = [p["name"] for p in unhcr["points"]]
    assert "Nowhereland" not in names
    assert "France" not in names


def test_map_data_every_point_has_required_metadata(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/map-data?category=asylum_seekers")
    for p in r.json()["unhcr"]["points"]:
        for field in ("name", "lat", "lon", "value", "dimension", "category", "reporting_year", "source_org", "source_title", "source_url"):
            assert field in p, f"missing {field}"
        assert p["dimension"] == "host"
        assert p["source_url"].startswith("https://www.unhcr.org")


def test_map_data_unops_never_labelled_with_unhcr_year(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/map-data?category=refugees")
    data = r.json()
    assert data["unhcr"]["points"][0]["reporting_year"] == data["year"]
    for p in data["unops"]["points"]:
        assert p["reporting_year"] is None  # never silently stamped with the UNHCR year
        assert p["dimension"] == "delivery"
        assert p["source_org"] == "UNOPS"


def test_map_data_unops_excludes_unresolvable_country(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/map-data?category=refugees")
    unops = r.json()["unops"]
    names = [p["name"] for p in unops["points"]]
    assert "Neverland" not in names
    assert unops["records_returned"] == 120
    assert unops["records_mapped"] + unops["records_excluded"] == unops["records_returned"]


def test_dashboard_stats_has_exact_required_connector_fields(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/dashboard-stats")
    data = r.json()
    required = {"status", "last_success", "reporting_period", "records_returned", "records_mapped", "records_excluded", "pagination_complete", "filters"}
    assert required.issubset(data["unhcr"].keys())
    assert required.issubset(data["unops"].keys())
    # No hardcoded/stale record counts - they come straight from the mocked fetch
    assert data["unhcr"]["records_returned"] == len(FAKE_UNHCR_ITEMS)


def test_dashboard_stats_unops_not_year_scoped(monkeypatch):
    _patch_unhcr(monkeypatch)
    _patch_unops(monkeypatch)
    r = client.get("/api/dashboard-stats")
    assert r.json()["unops"]["reporting_period"] is None


def test_dashboard_stats_connector_failure_reports_error_status(monkeypatch):
    monkeypatch.setattr(app_main, "_unhcr_get_all", AsyncMock(side_effect=RuntimeError("connector down")))
    _patch_unops(monkeypatch)
    r = client.get("/api/dashboard-stats")
    data = r.json()
    assert data["unhcr"]["status"] == "error"
    assert data["unhcr"]["records_returned"] == 0
