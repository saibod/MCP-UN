"""Round 4, step 1 (MOTION.md section 17): one centred scene at a time.

For every scene (every "screen") on the Dashboard and the About page, at
desktop (1440x900), laptop (1366x700) and phone (390x844) sizes, this
scrolls to the very end of the scene's runway and checks that:

  - its progress is exactly 1 and every part of it is at its final frame;
  - it already was at 85% of the runway (the hold: finished, then still);
  - the next section is not on screen yet, and the next scene has not
    started (its parts are all still at the start);
  - the stage is centred in the window, clear of the top and bottom edges;
  - inside the scene, each part starts only when the one before is at
    least 90% done (at most 10% overlap).

Run it with the local server on port 8099:
    python3 tests/browser/test_scene_sequence.py
It prints a PASS or FAIL line per scene, and exits 1 if anything failed.
"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
SIZES = [("desktop", 1440, 900), ("laptop", 1366, 700), ("phone", 390, 844)]
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

LIST = """() => ScrollScenes.screens()
  .filter(s => s.el.closest('.tab-panel.active') && s.el.getClientRects().length)
  .sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1)
  .map((s, i) => {
    const sec = s.el.closest('section'), h = sec && sec.querySelector('h2');
    return { i, label: ((h && h.textContent.trim()) || (sec && sec.id) || 'screen').replace(/\\s+/g, ' ').slice(0, 44),
             parts: s.items.map(it => it.el.dataset.scene || (it.el.className.baseVal ?? it.el.className).split(' ')[0]) };
  })"""

# Scroll so the screen's progress target is exactly `at`, then wait until the
# eased progress has arrived there.
GOTO = """async ([i, at]) => {
  const list = ScrollScenes.screens().filter(s => s.el.closest('.tab-panel.active') && s.el.getClientRects().length)
    .sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
  const s = list[i];
  const y = s.el.getBoundingClientRect().top + scrollY - s.top + s.run * at;
  window.scrollTo({ top: Math.round(y), behavior: 'instant' });
  for (let k = 0; k < 240; k++) {
    await new Promise(r => requestAnimationFrame(r));
    if (s.sp !== null && Math.abs(s.sp - at) < 1e-9 && k > 4) break;
  }
  await new Promise(r => setTimeout(r, 60));
  return true;
}"""

STATE = """(i) => {
  const list = ScrollScenes.screens().filter(s => s.el.closest('.tab-panel.active') && s.el.getClientRects().length)
    .sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
  const s = list[i], nxt = list[i + 1];
  const vh = innerHeight, r0 = s.stage.getBoundingClientRect(), m = Math.max(24, 0.04 * vh);
  // What can be seen: the stage without its own (empty) padding.
  const cs = getComputedStyle(s.stage);
  const r = { top: r0.top + parseFloat(cs.paddingTop), bottom: r0.bottom - parseFloat(cs.paddingBottom) };
  // The first visible thing after this screen, in page order.
  const panel = s.el.closest('.tab-panel');
  const shown = el => { const q = el.getBoundingClientRect(); return q.height > 2 && q.width > 2 && !el.classList.contains('sr-only') && getComputedStyle(el).visibility !== 'hidden'; };
  let next = null, el = s.el;
  while (!next && el && el !== panel) {
    let n = el.nextElementSibling;
    while (n && !shown(n)) n = n.nextElementSibling;
    if (n) next = n; else el = el.parentElement;
  }
  const win = s.win.map(w => [+w[0].toFixed(4), +w[1].toFixed(4)]);
  let worst = 0;
  for (let k = 1; k < win.length; k++) {
    const a = win[k - 1], b = win[k];
    worst = Math.max(worst, (a[1] - b[0]) / Math.max(1e-6, a[1] - a[0]));
  }
  return {
    p: s.p, items: s.items.map(it => it.p), fits: s.fits,
    top: Math.round(r.top), bottom: Math.round(r.bottom), mid: (r.top + r.bottom) / 2, vh, m,
    nextTop: next ? Math.round(next.getBoundingClientRect().top) : null,
    nextName: next ? (next.id || (next.className.baseVal ?? next.className).split(' ').slice(0, 2).join('.')) : null,
    nextItems: nxt ? nxt.items.map(it => it.p) : [],
    overlap: worst
  };
}"""


async def run_tab(page, size, tab):
    await page.goto(f"{BASE}/#{tab}")
    await page.wait_for_timeout(2500)
    if tab == "about":
        try:
            await page.wait_for_selector("#tab-about .ab-stat:not([hidden])", timeout=6000)
        except Exception:
            pass
        await page.evaluate("ScrollScenes.layout()")
        await page.wait_for_timeout(300)
    scenes = await page.evaluate(LIST)
    record(f"{size} {tab}: the page has its scenes as centred screens", len(scenes) > 0, f"{len(scenes)} screens")
    for sc in scenes:
        i, name = sc["i"], f"{size} {tab} #{sc['i'] + 1} {sc['label']} [{', '.join(sc['parts'])}]"
        await page.evaluate(GOTO, [i, 0.86])
        hold = await page.evaluate(STATE, i)
        await page.evaluate(GOTO, [i, 1.0])
        st = await page.evaluate(STATE, i)
        problems = []
        if st["p"] != 1:
            problems.append(f"progress {st['p']}")
        if any(x != 1 for x in st["items"]):
            problems.append(f"parts not final {st['items']}")
        if any(x != 1 for x in hold["items"]):
            problems.append(f"not finished at 85% {hold['items']}")
        if st["nextTop"] is not None and st["nextTop"] < st["vh"] - 1:
            problems.append(f"next section '{st['nextName']}' already on screen at {st['nextTop']}px")
        if any(x not in (0, None) for x in st["nextItems"]):
            problems.append(f"next scene already started {st['nextItems']}")
        if not st["fits"]:
            problems.append("too tall for the window")
        elif abs(st["mid"] - st["vh"] / 2) > 2 or st["top"] < st["m"] - 1 or st["bottom"] > st["vh"] - st["m"] + 1:
            problems.append(f"not centred (top {st['top']}, bottom {st['bottom']}, window {st['vh']})")
        if st["overlap"] > 0.1001:
            problems.append(f"parts overlap {st['overlap']:.0%}")
        record(name, not problems, "; ".join(problems) if problems else
               f"p=1, held from 85%, next section {st['nextTop'] - st['vh'] if st['nextTop'] is not None else 'n/a'}px below, centred")


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for size, w, h in SIZES:
            for tab in ("dashboard", "about"):
                ctx = await browser.new_context(viewport={"width": w, "height": h}, has_touch=(size == "phone"), is_mobile=(size == "phone"))
                page = await ctx.new_page()
                await run_tab(page, size, tab)
                await ctx.close()
        # Reduced motion: no screens, nothing pinned, and every card arrives
        # at its final state (a short fade is all it gets, MOTION.md 8).
        ctx = await browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page = await ctx.new_page()
        await page.goto(f"{BASE}/#dashboard")
        await page.wait_for_timeout(1500)
        pinned = await page.evaluate("document.querySelectorAll('.sc-screen, .sc-pinned').length")
        n = await page.evaluate("document.querySelectorAll('#dashStory .ds-card').length")
        dim = []
        for k in range(n):
            await page.evaluate(f"document.querySelectorAll('#dashStory .ds-card')[{k}].scrollIntoView({{block: 'center'}})")
            await page.wait_for_timeout(700)
            o = await page.evaluate(f"+getComputedStyle(document.querySelectorAll('#dashStory .ds-card')[{k}]).opacity")
            if o < 1: dim.append(k)
        record("reduced motion: nothing pinned, every card shown in full when it is reached", pinned == 0 and not dim, {"pinned": pinned, "cards": n, "dim": dim})
        await ctx.close()
        await browser.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
