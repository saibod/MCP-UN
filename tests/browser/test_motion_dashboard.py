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


# Round 4 (MOTION.md section 17): figures play inside centred screens, one
# after another, with the scroll. This puts the screen holding `sel` at
# progress f (0 to 1) and waits for the eased progress to arrive.
SCREEN_AT = """async ([sel, f]) => {
  const el = document.querySelector(sel);
  const s = ScrollScenes.screens().find(x => x.el.contains(el));
  if (!s) return false;
  window.scrollTo({ top: Math.round(s.el.getBoundingClientRect().top + scrollY - s.top + s.run * f), behavior: 'instant' });
  for (let k = 0; k < 240; k++) { await new Promise(r => requestAnimationFrame(r)); if (s.sp !== null && Math.abs(s.sp - f) < 1e-9 && k > 4) break; }
  await new Promise(r => setTimeout(r, 80));
  return true;
}"""
# The figures of the screen holding `sel`, in order, with their opacity.
SCREEN_FIGS = """(sel) => { const el = document.querySelector(sel);
  const s = ScrollScenes.screens().find(x => x.el.contains(el));
  return [...s.stage.querySelectorAll('.ds-fig')].map(x => ({ o: +getComputedStyle(x).opacity, pending: x.hasAttribute('data-ds-pending') })); }"""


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

        # ---------------- the story's figures arrive without a pop ----------------
        # Round 3: scroll-driven. Just ahead of the screen, the figures are
        # already at their starting point (invisible), so nothing pops.
        for _ in range(2):
            await page.evaluate("window.scrollBy(0, document.querySelector('#dsDelivers .ds-fig').getBoundingClientRect().top - innerHeight * 1.08)")
            await page.wait_for_timeout(400)
        before = await page.evaluate("""() => { const c = [...document.querySelectorAll('#dsDelivers .ds-fig')];
            const near = c.filter(x => x.getBoundingClientRect().top < innerHeight * 1.2);
            return { n: near.length, hidden: near.filter(x => [...x.children].some(k => k.style.opacity === '0')).length }; }""")
        record("figures below the fold wait invisibly, rather than sitting visible until they pop",
               before["n"] > 0 and before["hidden"] == before["n"], before)
        await page.evaluate("""() => { const g = document.getElementById('dsDelivers');
            window.scrollTo(0, g.getBoundingClientRect().top + scrollY - innerHeight * 0.95); }""")
        await page.wait_for_timeout(60)
        edge = await page.evaluate("""() => [...document.querySelectorAll('#dsDelivers [data-ds-reveal]')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })
            .map(x => +getComputedStyle(x).opacity)""")
        record("a figure peeking in at the very bottom edge is not shown early (no pop)",
               all(o < 0.05 for o in edge), edge)
        # Round 4: early in its screen only the first figure is in; the next
        # take their turn with the scroll (MOTION.md section 17).
        await page.evaluate(SCREEN_AT, ['#dsDelivers .ds-fig', 0.12])
        early = await page.evaluate(SCREEN_FIGS, '#dsDelivers .ds-fig')
        record("the first figure in view is in first; the others wait their turn",
               early and early[0]["o"] > 0.5 and all(a["o"] < 0.05 for a in early[1:]), early)
        await page.evaluate(SCREEN_AT, ['#dsDelivers .ds-fig', 0.9])
        after = await page.evaluate(SCREEN_FIGS, '#dsDelivers .ds-fig')
        record("once in view, they rise in and stay fully visible",
               after and all(a["o"] == 1 and not a["pending"] for a in after), after)
        steps = [a for a in await page.evaluate("window.__anims") if a["label"] == ".ds-fig"]
        record("the story's figures arrive on springs (MOTION.md section 10), not on a timed easing curve",
               steps == [], len(steps))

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
        await ctx.close()

        # ---------------- reduced motion ----------------
        ctx, page = await open_dashboard(browser, viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        rm = await page.evaluate("""() => ({ cards: document.querySelectorAll('[data-card-pending]').length,
            offset: [...document.querySelectorAll('[data-ds-pending]')].filter(e => getComputedStyle(e).transform !== 'none').length,
            chartAnimation: Chart.defaults.animation })""")
        # A story block may wait invisible for its 150ms fade (section 10), but
        # it never moves, and no card is held back.
        record("reduced motion: nothing moves into place, and charts appear already drawn",
               rm["cards"] == 0 and rm["offset"] == 0 and rm["chartAnimation"] is False, rm)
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
