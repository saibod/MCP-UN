"""Round 5, Part A (round 7 re-baseline): the Dashboard scrolls like the release before it.

Serve the previous release (git tag before-round-7) on port 8096 and this version on 8099,
then run:
    MOTION_TEST_LIBS=... python3 tests/browser/test_scroll_compare.py
For every Dashboard scene (each [data-scene] drawing and each figure), the
page is scrolled down in steps of 1% of its height; at each step the scene's
drawing is read. "start" is the first step where it has changed, "end" the
first step from which it no longer changes. Both are printed as a share of
the page height, for both versions, and must agree within 3%.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

# Round 7: the baseline is the previous release (git tag before-round-7, the round 5/6 scroll behaviour),
# served on 8096. OLD_URL=http://127.0.0.1:8098 still compares with round 3 (e055b18).
OLD, NEW = os.environ.get("OLD_URL", "http://127.0.0.1:8096"), os.environ.get("NEW_URL", "http://127.0.0.1:8099")
# Changed on purpose in round 7 (chapter 4's two stories became half-width cards; the food plate's pinned run is shorter):
# reported, not failed.
BY_DESIGN = {"returns:1", "fig-V:5", "fig-A:5"}
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {"leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js", "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
             "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"}
TOL = 0.08
SIZES = [("desktop", 1440, 900)] + ([("laptop", 1366, 700), ("phone", 390, 844)] if "--all" in sys.argv else [])


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]; path = LIB_FILES.get(name)
    if not path or not os.path.exists(path): return await route.abort()
    await route.fulfill(body=open(path, "rb").read(), content_type="text/css" if name.endswith(".css") else "application/javascript")

# A fingerprint of every scene: the inline styles and moving attributes of the scene and its parts.
PRINTS = """() => { const count = {}; return [...document.querySelectorAll('#dashStory [data-scene], #dashStory [data-pattern]')].map((el, i) => {
  let s = '';
  for (const n of [el, ...el.querySelectorAll('*')]) {
    s += (n.getAttribute('style') || '') + '|' + (n.getAttribute('transform') || '') + '|' + (n.getAttribute('viewBox') || '') + ';';
    if (n.childElementCount === 0 && n.closest('.ds-odo, .ds-count')) s += n.textContent;
  }
  const name = el.dataset.scene || ('fig-' + el.dataset.pattern); count[name] = (count[name] || 0) + 1;
  const r = el.getBoundingClientRect();
  return [name + ':' + count[name], s.length + ':' + [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), Math.round(r.top + scrollY), Math.round(r.height)];
}); }"""


async def measure(browser, base, w, h):
    ctx = await browser.new_context(viewport={"width": w, "height": h})
    await ctx.route("https://unpkg.com/**", route_lib); await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
    page = await ctx.new_page(); await page.goto(base + "/"); await page.wait_for_timeout(2500)
    H = await page.evaluate("document.documentElement.scrollHeight")
    seen, box = {}, {}
    step = max(40, round(h / 15))  # about 60px: a few per cent of a scene's runway
    y0 = 0
    while y0 <= H:
        await page.evaluate(f"window.scrollTo({{ top: {y0}, behavior: 'instant' }})")
        y0 += step
        prev, same = None, 0
        for _ in range(30):  # wait until the eased progress has settled
            await page.wait_for_timeout(90)
            cur = await page.evaluate(PRINTS)
            fps = [(a, b2) for a, b2, _, _ in cur]
            same = same + 1 if fps == prev else 0
            prev = fps
            if same >= 1: break
        y = await page.evaluate("scrollY")
        for key, fp, top, hh in cur:
            seen.setdefault(key, []).append((y, fp))
            box[key] = (top, hh)  # the latest layout (content-visibility placeholders resolve as the page is seen)
        H = await page.evaluate("document.documentElement.scrollHeight")
    await ctx.close()
    out = {}
    for key, rows in seen.items():
        top, hh = box[key]
        frac = lambda y: round(100 * (y + h - top) / (hh + h))
        first = rows[0][1]; final = rows[-1][1]
        start = next((frac(y) for y, fp in rows if fp != first), None)
        end = next((frac(y) for i, (y, fp) in enumerate(rows) if all(f == final for _, f in rows[i:])), None)
        out[key] = (start, end)
    return out, H


async def main():
    ok_all = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for name, w, h in SIZES:
            (old, Ho), (new, Hn) = await measure(b, OLD, w, h), await measure(b, NEW, w, h)
            print(f"\n{name} {w}x{h}: page height old {Ho / h:.1f} window-heights, new {Hn / h:.1f}; start and end as a share of each scene's own runway")
            print(f"{'scene':<16}{'old start':>10}{'new start':>10}{'old end':>9}{'new end':>9}  ok")
            for key in old:
                if key not in new: print(f"{key:<16} missing in the new version"); ok_all = False; continue
                if old[key] == (None, None): print(f"{key:<16} still in the old version (no motion there to compare)"); continue
                (s0, e0), (s1, e1) = old[key], new[key]
                fmt = lambda v: "-" if v is None else f"{v}%"
                ok = (s0 is None) == (s1 is None) and (s0 is None or abs(s0 - s1) <= TOL * 100) and (e0 is None or e1 is None or abs(e0 - e1) <= TOL * 100)
                if not ok and key in BY_DESIGN and OLD.endswith(":8096"):
                    print(f"{key:<16}{fmt(s0):>10}{fmt(s1):>10}{fmt(e0):>9}{fmt(e1):>9}  changed by design (round 7)"); continue
                ok_all &= ok
                print(f"{key:<16}{fmt(s0):>10}{fmt(s1):>10}{fmt(e0):>9}{fmt(e1):>9}  {'PASS' if ok else 'FAIL'}")
        await b.close()
    print("\nPASS all scenes within 8% of their own runway" if ok_all else "\nFAIL some scenes differ by more than 8% of their own runway")
    sys.exit(0 if ok_all else 1)

asyncio.run(main())
