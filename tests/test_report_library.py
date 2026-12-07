"""The report library (reports_catalog.json, merged from the 127-report UN
catalogue) and the Data Commons snapshot behind the Chat's "Live, official"
values."""
import json
from pathlib import Path
from urllib.parse import urlparse

from fastapi.testclient import TestClient

import main

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = json.loads((ROOT / "reports_catalog.json").read_text())
CATALOGUE = json.loads((ROOT / "data" / "reports" / "un_reports_catalogue.json").read_text())
client = TestClient(main.app)


def test_no_duplicate_urls_in_the_library():
    urls = [r["url"] for r in LIBRARY]
    assert len(urls) == len(set(urls))


def test_every_catalogue_report_is_in_the_library_once():
    urls = [r["url"] for r in LIBRARY]
    missing = [c["id"] for c in CATALOGUE if urls.count(c["url"]) != 1]
    assert not missing, missing


def test_catalogue_fields_are_kept():
    by_url = {r["url"]: r for r in LIBRARY}
    for c in CATALOGUE:
        r = by_url[c["url"]]
        if "catalogue_id" not in r:  # one of the 5 that were already in the library
            continue
        assert r["title"] == c["title"] and r["organisation"] == c["agency"]
        assert r["kind"] == c["kind"] and r["verification"] == c["verification"]
        assert r["published"] and r["org"] in main.REPORT_ORGS


def test_the_chatbot_may_read_every_report_in_the_library():
    def allowed(url):
        host = urlparse(url).hostname or ""
        return any(host == d or host.endswith("." + d) for d in main.ALLOWED_REPORT_DOMAINS)
    assert [r["url"] for r in LIBRARY if not allowed(r["url"])] == []


def test_search_reaches_the_new_agencies():
    import asyncio
    for org, word in [("unicef", "humanitarian action"), ("who", "malaria"), ("unep", "emissions gap"), ("unfpa", "state of world population")]:
        res = asyncio.run(main._raw_search_reports(org, word))
        assert res, (org, word)


def test_data_commons_snapshot_has_no_empty_indicators():
    v = json.loads((ROOT / "data" / "datacommons" / "validation_report.json").read_text())
    assert v["empty_variables"] == []
    # Every removal is explained.
    assert all(isinstance(reason, str) and reason for reason in v["removed_variables"].values())


def test_live_values_name_their_place_date_and_source():
    d = client.get("/api/datacommons").json()
    assert d["available"] and d["label"] == "Live, official" and d["fetched_at"]
    assert d["indicators"]
    for ind in d["indicators"]:
        for v in ind["values"]:
            assert v["place"] and v["date"] and v["provenance_url"].startswith("http") and v["import_name"]
