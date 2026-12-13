"""Round 5 (replaces test_scene_sequence): scenes scrub with the scroll, round 3 style.

For every scroll scene on the Dashboard and About (except the Journey, which
has its own test in test_about.py), at desktop, laptop and phone sizes:
  - scrolled past, it is at its final frame (progress exactly 1);
  - scrolled back above it, it rewinds to the start (progress 0);
  - at its final frame, no two text labels inside it overlap;
  - the flags and the UNOPS circle really move part-way through their scroll.
Run with the local server on port 8099.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8099")
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {"leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js", "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
             "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"}
SIZES = [("desktop", 1440, 900), ("laptop", 1366, 700), ("phone", 390, 844)]
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]; path = LIB_FILES.get(name)
    if not path or not os.path.exists(path): return await route.abort()
    await route.fulfill(body=open(path, "rb").read(), content_type="text/css" if name.endswith(".css") else "application/javascript")

LIST = """() => ScrollScenes.items().filter(it => it.el.closest('.tab-panel.active') && it.el.getClientRects().length && !it.el.closest('#abJourney'))
  .map((it, i) => i)"""
# Put item i above (where = 'past') or below ('before') the window, wait until the engine has drawn it.
PLACE = """async ([i, where]) => {
  const list = ScrollScenes.items().filter(it => it.el.closest('.tab-panel.active') && it.el.getClientRects().length && !it.el.closest('#abJourney'));
  const it = list[i], r = it.el.getBoundingClientRect();
  const y = where === 'past' ? r.bottom + scrollY + 40 : r.top + scrollY - innerHeight * 1.2;
  if (y < 0) return { name: 'top', p: 0, overlap: [] }; // at the top of the page: it cannot be scrolled 'before'
  window.scrollTo({ top: Math.round(y), behavior: 'instant' });
  for (let k = 0; k < 120; k++) { await new Promise(r => requestAnimationFrame(r)); if (it.p === (where === 'past' ? 1 : 0) && k > 3) break; }
  const name = it.el.dataset.scene || it.el.dataset.pattern || it.el.className.baseVal || it.el.className;
  let overlap = [];
  if (where === 'past') {
    const ch = it.el.closest('.ds-chapter'); if (ch) ch.style.contentVisibility = 'visible';
    const boxes = [...it.el.querySelectorAll('text, .ds-fig-label, .ds-plate-lbl')].map(t => [t.textContent.trim().slice(0, 30), t.getBoundingClientRect(), (() => { let o = 1; for (let n = t; n && n !== document; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; })()])
      .filter(([s, b, o]) => s && b.width > 1 && +o > 0.05 && !(b.width === 0));
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a][1], B = boxes[b][1];
      const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      // a real overlap, not two stacked lines touching: over a third of the smaller label, both ways
      if (w > Math.min(A.width, B.width) / 3 && h > Math.min(A.height, B.height) / 3) overlap.push(boxes[a][0] + ' / ' + boxes[b][0]);
    }
    if (ch) ch.style.contentVisibility = '';
  }
  return { name: String(name).split(' ')[0], p: it.p, overlap };
}"""
MID = """async (sel) => {
  const el = document.querySelector(sel), it = ScrollScenes.items().find(x => x.el === el);
  // Twice: chapters further down are content-visibility placeholders until seen; once they have their real
  // height (round 7 made the page shorter), the second pass can centre the scene exactly.
  for (let pass = 0; pass < 2; pass++) {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    for (let k = 0; k < 90; k++) await new Promise(r => requestAnimationFrame(r));
  }
  return { p: it.p, state: sel.includes('flags') ? [...el.querySelectorAll('.ds-fl')].map(t => +(t.style.opacity || 1)).filter(o => o < 1).length
                                                    : (el.querySelector('[class*=money]') || {}).getAttribute && el.querySelector('[class*=money]').getAttribute('transform') };
}"""


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for size, w, h in SIZES:
            for path in ("/", "/#about"):
                ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=size == "phone", has_touch=size == "phone")
                await ctx.route("https://unpkg.com/**", route_lib); await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
                await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
                page = await ctx.new_page(); await page.goto(BASE + path); await page.wait_for_timeout(2500)
                tab = "Dashboard" if path == "/" else "About"
                idx = await page.evaluate(LIST)
                bad_end, bad_back, bad_text = [], [], []
                for i in idx:
                    r = await page.evaluate(PLACE, [i, "past"])
                    if r["p"] != 1: bad_end.append((r["name"], r["p"]))
                    if r["overlap"]: bad_text.append((r["name"], r["overlap"][:2]))
                for i in reversed(idx):
                    r = await page.evaluate(PLACE, [i, "before"])
                    if r["p"] != 0: bad_back.append((r["name"], r["p"]))
                record(f"{size} {tab}: {len(idx)} scenes reach their final frame when scrolled past", not bad_end, bad_end[:4])
                record(f"{size} {tab}: every scene rewinds to its start when scrolled back up", not bad_back, bad_back[:4])
                record(f"{size} {tab}: no text labels overlap at the final frame", not bad_text, bad_text[:3])
                if path == "/":
                    f = await page.evaluate(MID, "[data-scene=flags]")
                    record(f"{size}: the flags scrub (part-way through, some tiles still waiting)", 0 < f["p"] < 1 and f["state"] > 0, f)
                    c = await page.evaluate(MID, "[data-scene=circle]")
                    record(f"{size}: the UNOPS circle scrubs (part-way through)", 0 < c["p"] < 1, c)
                    nav = await page.evaluate("document.querySelectorAll('#dashStory .sc-screen').length")
                    record(f"{size}: no centred screens on the Dashboard (round 3 scrolling)", nav == 0, nav)
                await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
