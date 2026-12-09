"""Starts the app for scripts/time_chat.py, with the two live sources that a
sandbox often cannot reach (the UNHCR API and the IATI Datastore) replaced by
stubs that answer after a fixed delay.

Why: from a locked-down machine those hosts hang until the tool timeout
(8 s), so a timing run would mostly measure the timeout. With the stubs,
every run (before and after a change) spends the same, realistic time in
those sources, and the comparison is about the model and the app.

THE STUB NUMBERS ARE NOT REAL DATA. They are a fixed pattern, only for timing.
Never use this launcher to serve visitors.

    ASK_TIMING=1 KIMI_API_KEY=... python3 scripts/timing_server.py 8097
    STUB_DELAY_MS=400 (default) sets the stubs' answer time.
"""
import asyncio, os, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("ASK_TIMING", "1")
import main  # noqa: E402

DELAY = int(os.environ.get("STUB_DELAY_MS", "400")) / 1000
PLACES = [("SYR", "Syrian Arab Rep."), ("AFG", "Afghanistan"), ("UKR", "Ukraine"), ("SDN", "Sudan"), ("VEN", "Venezuela")]
HOSTS = [("TUR", "Türkiye"), ("IRN", "Iran"), ("DEU", "Germany"), ("COL", "Colombia"), ("UGA", "Uganda")]


async def _stub_unhcr_get(client, path, params):
    await asyncio.sleep(DELAY)
    if int(params.get("page", 1)) > 1:
        return []
    y0, y1 = int(params.get("yearFrom", 2024)), int(params.get("yearTo", params.get("yearFrom", 2024)))
    coo = params.get("coo")
    items = []
    for y in range(y0, y1 + 1):
        for i, (oc, on) in enumerate(PLACES):
            if coo and coo != oc:
                continue
            for j, (hc, hn) in enumerate(HOSTS):
                base = (5 - i) * 100_000 + (5 - j) * 10_000 + (y - 2000) * 100  # a fixed pattern, not data
                items.append({"year": y, "coo_iso": oc, "coo_name": on, "coa_iso": hc, "coa_name": hn,
                              "refugees": base, "asylum_seekers": base // 10, "idps": 0, "stateless": 0,
                              "applied": base // 20, "recognized": base // 40, "rejected": base // 50, "total": base // 25})
    return items


async def _stub_iati_search(filters, limit, extra_params=None):
    await asyncio.sleep(DELAY)
    if extra_params and extra_params.get("facet"):
        names = ["Ukraine", "Afghanistan", "Myanmar", "Yemen", "Sudan", "Somalia", "Haiti", "Iraq"]
        flat = []
        for k, n in enumerate(names):
            flat += [n, 80 - k * 7]  # a fixed pattern, not data
        return {"response": {"numFound": 0, "docs": [], "facet_counts": {"facet_fields": {"recipient_country_name": flat}}}}
    docs = [{"title_narrative_text": [f"Stub project {k + 1}"], "activity_status_name": ["Implementation" if k % 3 else "Completion"],
             "recipient_country_name": ["Ukraine"], "sector_name": ["Health"]} for k in range(min(int(limit or 10), 10))]
    return {"response": {"numFound": len(docs), "docs": docs}}


main._unhcr_get = _stub_unhcr_get
main._iati_search = _stub_iati_search

if __name__ == "__main__":
    import uvicorn
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8097
    uvicorn.run(main.app, host="127.0.0.1", port=port, log_level="warning")
