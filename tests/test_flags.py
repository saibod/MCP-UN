"""Proves all 10 local flag SVG assets are served successfully and share
consistent dimensions (same viewBox), per the flags requirement."""
import re

import main as app_main
from fastapi.testclient import TestClient

client = TestClient(app_main.app)

FLAG_COUNTRIES = [
    "venezuela", "ukraine", "syria", "afghanistan", "sudan",
    "colombia", "germany", "turkiye", "uganda", "iran",
]


def test_all_ten_flags_return_success():
    for country in FLAG_COUNTRIES:
        r = client.get(f"/static/flags/{country}.svg")
        assert r.status_code == 200, f"{country} flag missing"
        assert "svg" in r.headers.get("content-type", "").lower() or r.text.strip().startswith("<svg")


def test_all_flags_share_consistent_viewbox():
    viewboxes = set()
    for country in FLAG_COUNTRIES:
        r = client.get(f"/static/flags/{country}.svg")
        m = re.search(r'viewBox="([^"]+)"', r.text)
        assert m, f"{country} flag has no viewBox"
        viewboxes.add(m.group(1))
    assert viewboxes == {"0 0 3 2"}, f"inconsistent flag dimensions: {viewboxes}"


def test_dashboard_js_has_no_inline_flag_markup():
    js = (app_main.static_path / "js" / "dashboard.js").read_text()
    assert "COUNTRY_FLAGS" not in js
    assert 'aria-label="Flag"' not in js
