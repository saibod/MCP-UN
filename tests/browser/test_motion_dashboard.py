# Batch 6e: Dashboard motion, against MOTION.md sections 3, 4 and 8 and rule 5.
# Needs Leaflet and Chart.js: set MOTION_TEST_LIBS (see
# test_motion_foundation.py); the map's data is stood in for. Every
# Element.animate() call is recorded. Run with the dev server on 127.0.0.1:8099.
import asyncio
import json
import os
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
results = []
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {
    "leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js",
    "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
    "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js",
}
HAVE_LIBS = bool(LIBS) and all(os.path.exists(p) for p in LIB_FILES.values())

MAP_DATA = {
    "year": 2025, "category": "refugees", "category_label": "Refugees",
    "unhcr": {"records_returned": 3, "records_mapped": 3, "records_excluded": 0, "points": [
        {"lat": 15.5, "lon": 32.5, "value": 900, "name": "Sudan", "category_label": "Refugees", "dimension": "host", "reporting_year": 2025},
        {"lat": 39.0, "lon": 35.0, "value": 2400, "name": "Turkiye", "category_label": "Refugees", "dimension": "host", "reporting_year": 2025},
        {"lat": 4.6, "lon": -74.1, "value": 2800, "name": "Colombia", "category_label": "Refugees", "dimension": "host", "reporting_year": 2025}]},
    "unops": {"records_returned": 2, "records_mapped": 2, "records_excluded": 0, "points": [
        {"lat": 9.0, "lon": 38.7, "value": 40, "name": "Ethiopia", "dimension": "delivery"},
        {"lat": 33.9, "lon": 67.7, "value": 25, "name": "Afghanistan", "dimension": "delivery"}]},
}

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const tag = this.tagName.toLowerCase();
    const label = tag === 'path' ? 'path' : (this.id ? '#' + this.id : (this.className && this.className.toString ? '.' + this.className.toString().trim().split(/\\s+/)[0] : tag));
    window.__anims.push({ label, frames: JSON.stringify(frames), delay: (opts && opts.delay) || 0,
                          duration: opts && opts.duration, easing: opts && opts.easing });
    return orig.apply(this, arguments);
  };
})();
"""


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1]
    await asyncio.sleep(0.3)
    path = LIB_FILES.get(name)
    if path:
        await route.fulfill(path=path, content_type="text/css" if name.endswith(".css") else "application/javascript")
    else:
        await route.abort()


async def open_dashboard(browser, **kw):
    ctx = await browser.new_context(**kw)
    await ctx.route("https://unpkg.com/**", route_lib)
    await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("https://*.basemaps.cartocdn.com/**", lambda r: r.abort())
    await ctx.route("**/api/map-data*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(MAP_DATA)))
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + "/")
    await page.wait_for_timeout(2200)
    return ctx, page


async def main():
    if not HAVE_LIBS:
        print("MOTION_TEST_LIBS is not set to a folder with Leaflet 1.9.4 and Chart.js 4.4.4 - the chart and map checks need them")
        sys.exit(1)
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        ctx, page = await open_dashboard(browser, viewport={"width": 1440, "height": 900})

        # ---------------- cards arrive without a pop ----------------
        before = await page.evaluate("""() => { const c = [...document.querySelectorAll('#unopsKeyIndicators > .stat-tile')];
            return { n: c.length, pending: c.filter(x => x.hasAttribute('data-card-pending')).length,
                     hidden: c.filter(x => getComputedStyle(x).opacity === '0').length }; }""")
        record("cards below the fold wait invisibly, rather than sitting visible until they pop",
               before["n"] > 0 and before["pending"] == before["n"] and before["hidden"] == before["n"], before)
        # Scroll so the tiles are only just entering: under the old rule they
        # were already visible here, then snapped transparent to fade back.
        await page.evaluate("""() => { const g = document.getElementById('unopsKeyIndicators');
            window.scrollTo(0, g.getBoundingClientRect().top + scrollY - innerHeight * 0.95); }""")
        await page.wait_for_timeout(60)
        edge = await page.evaluate("""() => [...document.querySelectorAll('#unopsKeyIndicators > .stat-tile')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })
            .map(x => +getComputedStyle(x).opacity)""")
        record("a card peeking in at the very bottom edge is not shown early (no pop)",
               all(o < 0.05 for o in edge), edge)
        await page.evaluate("document.getElementById('unopsKeyIndicators').scrollIntoView({block: 'center'})")
        await page.wait_for_timeout(900)
        after = await page.evaluate("""() => [...document.querySelectorAll('#unopsKeyIndicators > .stat-tile')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight * 0.85 && r.bottom > 0; })
            .map(x => ({ o: +getComputedStyle(x).opacity, pending: x.hasAttribute('data-card-pending') }))""")
        record("once in view, they fade up and stay fully visible",
               after and all(a["o"] == 1 and not a["pending"] for a in after), after)
        tiles = [a for a in await page.evaluate("window.__anims") if a["label"] == ".stat-tile"]
        record("cards reveal over --motion-base on --ease-out, 0/70/140ms apart",
               tiles and all(a["duration"] == 520 and a["easing"] == EASE for a in tiles)
               and {a["delay"] for a in tiles} <= {0, 70, 140}, {(a["duration"], a["delay"]) for a in tiles})

        # Cards inside a collapsed panel: hidden while it's shut, fade in as it opens.
        closed = await page.evaluate("""() => { const c = [...document.querySelectorAll('#topOriginGrid > .country-card')];
            return { n: c.length, pending: c.filter(x => x.hasAttribute('data-card-pending')).length,
                     panelOpen: document.getElementById('topOriginGrid').closest('.xsection-body').classList.contains('open') }; }""")
        record("cards in a collapsed panel wait until it is opened", closed["n"] > 0 and closed["pending"] == closed["n"] and not closed["panelOpen"], closed)
        await page.evaluate("""() => { const b = document.getElementById('topOriginGrid').closest('.xsection-body');
            b.previousElementSibling.scrollIntoView({block: 'start'}); b.previousElementSibling.click(); }""")
        await page.wait_for_timeout(1300)
        opened = await page.evaluate("""() => [...document.querySelectorAll('#topOriginGrid > .country-card')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight * 0.85 && r.bottom > 0; })
            .map(x => +getComputedStyle(x).opacity)""")
        record("opening the panel brings its cards in", opened and all(o == 1 for o in opened), opened)

        # ---------------- map markers fade in when the map is seen ----------------
        await page.evaluate("window.__anims = []")
        await page.evaluate("document.getElementById('leafletMap').scrollIntoView({block: 'center'})")
        await page.wait_for_timeout(1200)
        paths = [a for a in await page.evaluate("window.__anims") if a["label"] == "path"]
        record("map markers fade in when the map comes into view - opacity only, so geography never moves",
               len(paths) == 5 and all("transform" not in a["frames"] and a["duration"] == 520 for a in paths), len(paths))
        record("UNOPS markers first, UNHCR one --motion-stagger later",
               sorted({a["delay"] for a in paths}) == [0, 70], sorted({a["delay"] for a in paths}))
        markers = await page.evaluate("[...document.querySelectorAll('#leafletMap path.leaflet-interactive')].map(p => getComputedStyle(p).opacity)")
        record("after the fade every marker is fully visible", markers and all(o == "1" for o in markers), markers)

        # ---------------- charts on the site's timing ----------------
        defaults = await page.evaluate("""() => ({ d: Chart.defaults.animation.duration, e: Chart.defaults.animation.easing,
            hover: Chart.defaults.transitions.active.animation.duration,
            tip: Chart.defaults.plugins.tooltip.animation.duration, tipFade: Chart.defaults.plugins.tooltip.animations.opacity.easing })""")
        record("charts draw in over --motion-slow on easeOutQuint (the --ease-out curve)",
               defaults["d"] == 900 and defaults["e"] == "easeOutQuint", defaults)
        record("chart hover and tooltips respond over --motion-fast, on the same curve",
               defaults["hover"] == 160 and defaults["tip"] == 160 and defaults["tipFade"] == "easeOutQuint", defaults)
        await page.evaluate("window.scrollTo(0, 0)"); await page.wait_for_timeout(200)
        replay = await page.evaluate("""() => new Promise(res => {
            // Every Dashboard chart sits in a collapsed panel, so it is drawn
            // while nobody can see it. Open the panel the way a visitor would.
            const chart = Object.values(Chart.instances).find(c => c.canvas.closest('.xsection-body:not(.open)'));
            if (!chart) return res({ found: false });
            let resetCalls = 0;
            const reset = chart.reset.bind(chart);
            chart.reset = () => { resetCalls++; return reset(); };
            const head = chart.canvas.closest('.xsection-body').previousElementSibling;
            head.scrollIntoView({ block: 'start' });
            head.click();
            setTimeout(() => { chart.canvas.scrollIntoView({ block: 'center' });
              setTimeout(() => {
                try {
                  const el = chart.getDatasetMeta(0).data[0];
                  const keys = ['x', 'y', 'base', 'width', 'height', 'outerRadius', 'endAngle', 'circumference'];
                  // Current values are read straight off the element; getProps(keys, true)
                  // gives where they are animating to (and the element itself if nothing is).
                  const pick = o => JSON.stringify(keys.filter(k => typeof o[k] === 'number').map(k => [k, Math.round(o[k] * 10) / 10]));
                  const now = pick(el), end = pick(el.getProps(keys, true));
                  res({ found: true, type: chart.config.type, resetCalls, midDrawIn: now !== end });
                } catch (e) { res({ found: true, resetCalls, error: String(e) }); }
              }, 120); }, 600);
        })""")
        record("a chart drawn inside a closed panel draws in when the panel is opened and it is seen",
               replay.get("found") and replay.get("resetCalls") == 1 and replay.get("midDrawIn"), replay)
        # ---------------- the value tables open gently ----------------
        await page.evaluate("window.__anims = []")
        await page.evaluate("""() => { const d = document.querySelector('#tab-dashboard details.us-table-wrap');
            d.scrollIntoView({block: 'center'}); d.querySelector('summary').click(); }""")
        await page.wait_for_timeout(200)
        opened = [a for a in await page.evaluate("window.__anims") if a["label"] != "path"]
        record("a 'show the numbers' table fades up as it opens",
               opened and all("translateY(6px)" in a["frames"] and a["duration"] == 520 for a in opened), [(a["label"], a["duration"]) for a in opened])
        await ctx.close()

        # ---------------- reduced motion ----------------
        ctx, page = await open_dashboard(browser, viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        rm = await page.evaluate("""() => ({ pending: document.querySelectorAll('[data-card-pending], [data-reveal-pending]').length,
            chartAnimation: Chart.defaults.animation })""")
        record("reduced motion: no card is ever held back, and charts appear already drawn",
               rm["pending"] == 0 and rm["chartAnimation"] is False, rm)
        await page.evaluate("document.getElementById('leafletMap').scrollIntoView({block: 'center'})")
        await page.wait_for_timeout(600)
        paths = [a for a in await page.evaluate("window.__anims") if a["label"] == "path"]
        record("reduced motion: map markers only fade, over --motion-fast, together",
               paths and all(a["duration"] == 160 and a["delay"] == 0 for a in paths), {(a["duration"], a["delay"]) for a in paths})
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
