"""Round 7, Phase C: the Sources tab (Source Library), at 1440, 768 and 390, in light and dark.
Replaces the round-3 modal test; its honesty checks are kept.

  - reachable from the navbar and from Explore Data's "Browse sources"; the shared introduction
  - heading, description and an honest scope line computed from the catalogue
  - search matches titles, agencies, types and years; filters for agency, publication year,
    document type and status match the records exactly
  - every report's status matches /api/sources (Cached or Fetched on request, never Live);
    Live is only the connectors the chat uses; status is a word and a shape, not colour only
  - cards: title, agency, type, date as catalogued, an https original link
  - the detail panel: a dialog with the metadata and original URL; search inside a cached
    document returns real excerpts; Escape closes it and focus returns
  - known-missing documents are listed as unavailable, with their reason
  - no horizontal overflow, no page errors
Run: python3 tests/browser/test_sources.py [base_url]"""
import asyncio, json, sys, urllib.request
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

API = json.load(urllib.request.urlopen(BASE + "/api/sources"))
DOCS = API["documents"]

CARDS = """() => [...document.querySelectorAll('#slList .sl-card')].map(c => ({ title: c.querySelector('.sl-title').textContent.trim(),
  status: c.querySelector('.sl-badge').textContent.trim(), meta: c.querySelector('.sl-meta').textContent.trim(),
  href: (c.querySelector('.sl-open') || {}).href || '', shape: !!c.querySelector('.sl-badge svg') }))"""

async def set_filter(pg, sel, value):
    await pg.select_option(sel, value); await pg.wait_for_timeout(150)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w, h in ((1440, 900), (768, 1024), (390, 844)):
                tag = f"@{w} {theme}"
                ctx = await b.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
                await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort()); await ctx.route("https://unpkg.com/**", lambda r: r.abort())
                pg = await ctx.new_page(); errors = []
                pg.on("pageerror", lambda e: errors.append(str(e)))
                await pg.goto(BASE + "/#dashboard"); await pg.wait_for_timeout(900)
                await pg.click("#dashBrowseSourcesBtn"); await pg.wait_for_timeout(900)
                st = await pg.evaluate("[location.hash, document.querySelector('.tab-panel.active').id, document.querySelector('#tabbtn-sources').getAttribute('aria-current')]")
                record(f"{tag}: Explore Data's Browse sources opens the Sources tab", st == ["#sources", "tab-sources", "page"], st)
                head = await pg.evaluate("""() => ({ h1: document.querySelector('#tab-sources .site-header h1').textContent.trim(),
                    face: Math.round(document.querySelector('#tab-sources .site-header .avatar').getBoundingClientRect().width),
                    faceDash: Math.round(parseFloat(getComputedStyle(document.querySelector('#tab-dashboard .site-header .avatar')).width)),
                    lede: document.querySelector('.sl-lede').textContent.trim(), scope: document.getElementById('slScope').textContent })""")
                record(f"{tag}: the shared introduction, titled Source Library", head["h1"] == "Source Library" and head["face"] == head["faceDash"], head)
                record(f"{tag}: the agreed description", head["lede"] == "A research library of official UN reports and agency data, bringing together information from UNHCR, UNOPS and other available UN publications.", head["lede"])
                cached = sum(1 for d in DOCS if d["cached"]); orgs = {d["org"] for d in DOCS}
                record(f"{tag}: the scope line is computed from the catalogue", f"{len(DOCS)} reports from {len(orgs)} UN agencies" in head["scope"] and f"{cached} of them cached in full" in head["scope"], head["scope"])
                ph = await pg.get_attribute("#slSearch", "placeholder")
                record(f"{tag}: the search placeholder", ph == "Search reports, countries, agencies or topics...", ph)

                cards = await pg.evaluate(CARDS)
                record(f"{tag}: every report and the four connectors are listed", len(cards) == len(DOCS) + 4, len(cards))
                by_title = {}
                for d in DOCS: by_title.setdefault(d["title"], []).append("Cached" if d["cached"] else "Fetched on request")
                wrong = [c for c in cards if c["title"] in by_title and c["status"] not in by_title[c["title"]]]
                record(f"{tag}: each report's status matches the server (cached or fetched on request, never live)", not wrong, wrong[:3])
                live = sorted(c["title"] for c in cards if c["status"] == "Live")
                record(f"{tag}: Live is only the connectors the chat really uses", live == ["Official UN websites", "UNHCR Refugee Statistics API", "UNOPS projects via the IATI Datastore"], live)
                record(f"{tag}: the Data Commons snapshot is labelled Cached, not Live", any(c["title"] == "UN Data Commons (weekly snapshot)" and c["status"] == "Cached" for c in cards))
                record(f"{tag}: status shows a shape and a word, not colour alone", all(c["shape"] and c["status"] for c in cards))
                reports = [c for c in cards if c["title"] in by_title]
                record(f"{tag}: every report links to an https original", all(c["href"].startswith("https://") for c in reports), [c for c in reports if not c["href"].startswith("https://")][:2])
                record(f"{tag}: Global Trends and the UNOPS Annual Report are in the library", any("Global Trends" in c["title"] for c in cards) and any("UNOPS Annual Report" in c["title"] for c in cards))

                await pg.fill("#slSearch", "global trends"); await pg.wait_for_timeout(400)
                found = await pg.evaluate(CARDS)
                record(f"{tag}: search narrows to matching titles", found and all("global" in c["title"].lower() and "trends" in c["title"].lower() for c in found), [c["title"] for c in found][:4])
                await pg.fill("#slSearch", "zzqqxx"); await pg.wait_for_timeout(400)
                empty = await pg.evaluate("document.querySelector('#slList .sl-empty') && document.querySelector('#slList .sl-empty').textContent")
                record(f"{tag}: no match says so plainly", bool(empty), empty)
                await pg.click("#slClear"); await pg.wait_for_timeout(200)
                await set_filter(pg, "#slOrg", "UNOPS")
                n = len(await pg.evaluate(CARDS))
                record(f"{tag}: the agency filter matches the catalogue (+ the UNOPS connector)", n == sum(1 for d in DOCS if d["org"] == "unops") + 1, n)
                await set_filter(pg, "#slOrg", ""); await set_filter(pg, "#slStatus", "cached")
                n = len(await pg.evaluate(CARDS))
                record(f"{tag}: the Cached filter matches the catalogue (+ the Data Commons snapshot)", n == cached + 1, (n, cached))
                await set_filter(pg, "#slStatus", "request")
                n = len(await pg.evaluate(CARDS))
                record(f"{tag}: the Fetched on request filter matches the catalogue", n == len(DOCS) - cached, n)
                await set_filter(pg, "#slStatus", ""); await set_filter(pg, "#slYear", "2025")
                n = len(await pg.evaluate(CARDS))
                record(f"{tag}: the year filter uses the publication date", n == sum(1 for d in DOCS if (d["published"] or "")[:4] == "2025"), n)
                await set_filter(pg, "#slYear", ""); await set_filter(pg, "#slType", "Flagship Report")
                n = len(await pg.evaluate(CARDS))
                record(f"{tag}: the type filter matches the catalogue", n == sum(1 for d in DOCS if d["publication_type"] == "Flagship Report"), n)
                await pg.click("#slClear"); await pg.wait_for_timeout(200)

                gt = next(d for d in DOCS if d["cached"] and "Global Trends: Forced Displacement in 2025" in d["title"])
                await pg.fill("#slSearch", "Forced Displacement in 2025"); await pg.wait_for_timeout(400)
                btn = pg.locator(".sl-card", has_text=gt["title"]).locator(".sl-details").first
                await btn.focus(); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(400)
                d = await pg.evaluate("""() => { const o = document.querySelector('.sl-detail-overlay'); const m = o.querySelector('[role=dialog]');
                    const c = m.querySelector('.source-lib-close').getBoundingClientRect(), i = m.querySelector('.source-lib-close svg').getBoundingClientRect();
                    return { open: !o.hidden, modal: m.getAttribute('aria-modal'), title: m.querySelector('h2').textContent, dl: m.querySelector('.sl-dl').textContent,
                             url: (m.querySelector('.sl-url') || {}).href, focus: document.activeElement.id,
                             close: [Math.round(c.width), Math.round(c.height), Math.round(Math.abs((c.left + c.width / 2) - (i.left + i.width / 2))), Math.round(Math.abs((c.top + c.height / 2) - (i.top + i.height / 2)))] }; }""")
                record(f"{tag}: Details opens a dialog with the metadata and the original URL",
                       d["open"] and d["modal"] == "true" and d["title"] == gt["title"] and "UNHCR" in d["dl"] and d["url"] == gt["url"], d)
                record(f"{tag}: the dialog's close button is a centred square, focused first",
                       d["focus"] == "slDetailClose" and d["close"][0] == d["close"][1] and d["close"][0] >= 40 and d["close"][2] <= 1 and d["close"][3] <= 1, d["close"])
                await pg.fill("#slInsideQ", "Sudan"); await pg.press("#slInsideQ", "Enter"); await pg.wait_for_timeout(700)
                ex = await pg.evaluate("[...document.querySelectorAll('#slExcerpts li')].map(l => l.textContent)")
                record(f"{tag}: search inside a cached document returns real excerpts", ex and all("sudan" in e.lower() for e in ex), ex[:2])
                await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
                closed = await pg.evaluate("[document.querySelector('.sl-detail-overlay').hidden, document.activeElement.classList.contains('sl-details')]")
                record(f"{tag}: Escape closes it and focus returns to Details", closed == [True, True], closed)
                await pg.click("#slClear"); await pg.wait_for_timeout(200)

                un = await pg.evaluate("document.getElementById('slUnavailable').textContent")
                record(f"{tag}: documents asked for but missing are listed honestly, with their reason",
                       all(u["title"] in un for u in API["unavailable"]) and "Commentary on the Refugee Convention" in un, un[:120])
                over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                record(f"{tag}: no horizontal overflow", over <= 0, over)
                record(f"{tag}: no page errors", not errors, errors[:2])
                await ctx.close()
        await b.close()
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
