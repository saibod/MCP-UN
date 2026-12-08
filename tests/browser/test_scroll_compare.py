"""Round 5, Part A: the Dashboard scrolls like round 3 (the version before round 4).

Serve the old version (commit e055b18) on port 8098 and this version on 8099,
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

OLD, NEW = os.environ.get("OLD_URL", "http://127.0.0.1:8098"), os.environ.get("NEW_URL", "http://127.0.0.1:8099")
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {"leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js", "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
             "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"}
TOL = 0.03
SIZES = [("desktop", 1440, 900)] + ([("laptop", 1366, 700), ("phone", 390, 844)] if "--all" in sys.argv else [])


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]; path = LIB_FILES.get(name)
    if not path or not os.path.exists(path): return await route.abort()
    await route.fulfill(body=open(path, "rb").read(), content_type="text/css" if name.endswith(".css") else "application/javascript")

# A fingerprint of every scene: the inline styles and moving attributes of the scene and its parts.
PRINTS = """() => [...document.querySelectorAll('#dashStory [data-scene], #dashStory [data-pattern]')].map((el, i) => {
  let s = '';
  for (const n of [el, ...el.querySelectorAll('*')]) {
    s += (n.getAttribute('style') || '') + '|' + (n.getAttribute('transform') || '') + '|' + (n.getAttribute('viewBox') || '') + ';';
    if (n.childElementCount === 0 && n.closest('.ds-odo, .ds-count')) s += n.textContent;
  }
  return [(el.dataset.scene || ('fig-' + el.dataset.pattern)) + '#' + i, s.length + ':' + [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)];
})"""


async def measure(browser, base, w, h):
    ctx = await browser.new_context(viewport={"width": w, "height": h})
    await ctx.route("https://unpkg.com/**", route_lib); await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
    page = await ctx.new_page(); await page.goto(base + "/"); await page.wait_for_timeout(2500)
    H = await page.evaluate("document.documentElement.scrollHeight")
    seen, last = {}, None
    for k in range(0, 101):
        await page.evaluate(f"window.scrollTo({{ top: {round(H * k / 100)}, behavior: 'instant' }})")
        prev, same = None, 0
        for _ in range(30):  # wait until the eased progress has settled
            await page.wait_for_timeout(90)
            cur = await page.evaluate(PRINTS)
            same = same + 1 if cur == prev else 0
            prev = cur
            if same >= 2: break
        for key, fp in prev:
            seen.setdefault(key, []).append((k, fp))
        H = await page.evaluate("document.documentElement.scrollHeight")
    await ctx.close()
    out = {}
    for key, rows in seen.items():
        first = rows[0][1]; final = rows[-1][1]
        start = next((k for k, fp in rows if fp != first), None)
        end = next((k for i, (k, fp) in enumerate(rows) if all(f == final for _, f in rows[i:])), None)
        out[key] = (start, end)
    return out, H


async def main():
    ok_all = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for name, w, h in SIZES:
            (old, Ho), (new, Hn) = await measure(b, OLD, w, h), await measure(b, NEW, w, h)
            print(f"\n{name} {w}x{h}: page height old {Ho / h:.1f} window-heights, new {Hn / h:.1f}")
            print(f"{'scene':<16}{'old start':>10}{'new start':>10}{'old end':>9}{'new end':>9}  ok")
            for key in old:
                if key not in new: print(f"{key:<16} missing in the new version"); ok_all = False; continue
                (s0, e0), (s1, e1) = old[key], new[key]
                fmt = lambda v: "-" if v is None else f"{v}%"
                ok = (s0 is None) == (s1 is None) and (s0 is None or abs(s0 - s1) <= TOL * 100) and (e0 is None or e1 is None or abs(e0 - e1) <= TOL * 100)
                ok_all &= ok
                print(f"{key:<16}{fmt(s0):>10}{fmt(s1):>10}{fmt(e0):>9}{fmt(e1):>9}  {'PASS' if ok else 'FAIL'}")
        await b.close()
    print("\nPASS all scenes within 3%" if ok_all else "\nFAIL some scenes differ by more than 3%")
    sys.exit(0 if ok_all else 1)

asyncio.run(main())
