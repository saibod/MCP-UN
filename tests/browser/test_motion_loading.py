# Batch 6f: loading placeholders, against MOTION.md sections 3, 7 and 8.
# The server's list and status replies are held back so each placeholder can
# be inspected while it shows, then let through to check the hand-over.
# Run with the dev server on 127.0.0.1:8099.
import asyncio, json
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []
HOLD = 2.0  # seconds each reply is held back

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const label = this.id ? '#' + this.id : (this.className && this.className.toString ? '.' + this.className.toString().trim().split(/\\s+/).join('.') : this.nodeName);
    window.__anims.push({ label, frames: JSON.stringify(frames), duration: opts && opts.duration, easing: opts && opts.easing, t: performance.now() });
    return orig.apply(this, arguments);
  };
})();
"""

ORIGINAL_WORDS = {
    "#topicsList": "Loading topic ranking…",
    "#connectorPanel": "Loading…",
    "#sourceLibStatus": "Loading source library…",
}


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def held(route):
    await asyncio.sleep(HOLD)
    if "most-asked-topics" in route.request.url:  # round 7: a genuine-looking ranking, so the hand-over has rows to show
        return await route.fulfill(status=200, content_type="application/json", body=json.dumps({"available": True, "topics": [
            {"rank": 1, "id": "a", "label": "Forced displacement and returns", "count": 5}, {"rank": 2, "id": "b", "label": "Asylum and international protection", "count": 3}]}))
    await route.continue_()


async def open_page(browser, path, **kw):
    ctx = await browser.new_context(**kw)
    await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    for api in ("recent-questions", "most-asked-topics", "dashboard-stats"):
        await ctx.route(f"**/api/{api}*", held)
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + path)
    await page.wait_for_timeout(500)
    return ctx, page


# Visible text only: what a sighted visitor reads, skipping the
# visually hidden screen-reader copy.
VISIBLE_TEXT = """(sel) => { const el = document.querySelector(sel); if (!el) return null;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let out = '', n;
  while ((n = w.nextNode())) { if (!n.parentElement.closest('.sr-only')) out += n.textContent; }
  return out.trim(); }"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- placeholders while loading ----------------
        ctx, page = await open_page(browser, "/#chat", viewport={"width": 1440, "height": 900})
        for sel in ("#topicsList",):  # round 7: the verbatim "Recently asked" list is gone
            info = await page.evaluate("""(sel) => { const s = document.querySelector(sel + ' .skeleton');
                return s && { bars: s.querySelectorAll('.skeleton-bar').length, role: s.getAttribute('role'),
                              words: (s.querySelector('.sr-only') || {}).textContent }; }""", sel)
            record(f"{sel}: a placeholder of grey bars shows instead of 'Loading...' text",
                   info and info["bars"] >= 1, info)
            record(f"{sel}: screen readers still hear exactly '{ORIGINAL_WORDS[sel]}' (role=status)",
                   info and info["role"] == "status" and info["words"] == ORIGINAL_WORDS[sel], info)
            visible = await page.evaluate(VISIBLE_TEXT, sel)
            record(f"{sel}: no 'Loading' text is shown on screen", visible == "", visible)
        pulse = await page.evaluate("""() => { const cs = getComputedStyle(document.querySelector('#topicsList .skeleton-bar'));
            return { name: cs.animationName, d: cs.animationDuration, ease: cs.animationTimingFunction, n: cs.animationIterationCount }; }""")
        record("the bars breathe on the live dot's 1.6s rhythm, ease-in-out (MOTION.md section 3)",
               pulse == {"name": "skeleton-pulse", "d": "1.6s", "ease": "ease-in-out", "n": "infinite"}, pulse)
        same = await page.evaluate("""() => { const frames = n => { for (const s of document.styleSheets) { for (const r of s.cssRules)
            if (r.type === CSSRule.KEYFRAMES_RULE && r.name === n) return [...r.cssRules].map(k => k.keyText + ':' + k.style.opacity).join(); } };
            return [frames('skeleton-pulse'), frames('livepulse')]; }""")
        record("...and dip exactly as far as the live dot does (opacity 1 -> 0.3 -> 1)", same[0] == same[1], same)
        await ctx.close()

        # ---------------- nothing jumps when the list arrives ----------------
        for w, h in ((1440, 900), (560, 800), (480, 800), (390, 844), (360, 800)):
            ctx, page = await open_page(browser, "/#chat", viewport={"width": w, "height": h})
            before = await page.evaluate("document.querySelector('#composer').getBoundingClientRect().top + scrollY")
            await page.wait_for_timeout(int(HOLD * 1000) + 900)
            after = await page.evaluate("document.querySelector('#composer').getBoundingClientRect().top + scrollY")
            rows = await page.evaluate("document.querySelectorAll('#topicsList .topic-row').length")
            moved = after - before
            # Round 7: the ranking sits below the composer, so the composer does not move at all.
            record(f"{w}px: when the ranking arrives the question box does not move ({moved:+.0f}px)",
                   rows >= 2 and abs(moved) <= 1, (rows, moved))
            await ctx.close()

        # ---------------- the hand-over: a real cross-fade ----------------
        ctx, page = await open_page(browser, "/#chat", viewport={"width": 1440, "height": 900})
        await page.wait_for_timeout(int(HOLD * 1000) + 100)
        anims = await page.evaluate("window.__anims")
        ghosts = [a for a in anims if "skeleton-ghost" in a["label"]]
        # Round 6: only the Recently asked placeholder is on screen (the topic board is not shown).
        record("the placeholder fades out over --motion-fast, ease-in-out (MOTION.md section 7)",
               len(ghosts) >= 1 and all(a["duration"] == 160 and a["easing"] == "ease-in-out"
                                        and a["frames"] == '[{"opacity":1},{"opacity":0}]' for a in ghosts), ghosts[:2])
        rows = [a for a in anims if a["label"] == "#topicsList"]
        record("...while the real ranking fades in at the same moment", len(rows) >= 1 and min(r["t"] for r in rows) - min(g["t"] for g in ghosts) < 50,
               (len(rows), [round(r["t"]) for r in rows[:1]], [round(g["t"]) for g in ghosts[:1]]))
        await page.wait_for_timeout(400)
        leftover = await page.evaluate("document.querySelectorAll('.skeleton-ghost').length")
        record("the fading placeholder is removed once it has faded", leftover == 0, leftover)
        placed = await page.evaluate("""() => { const b = document.getElementById('topicsList').getBoundingClientRect();
            return { listTop: Math.round(b.top + scrollY) }; }""")
        await ctx.close()

        # ---------------- connectors on the Dashboard ----------------
        ctx, page = await open_page(browser, "/", viewport={"width": 1440, "height": 900})
        await page.evaluate("document.getElementById('connectorPanel').scrollIntoView({block: 'center'})")
        await page.wait_for_timeout(400)
        info = await page.evaluate("""() => [...document.querySelectorAll('#connectorPanel .connector-card')].map(c => ({
            bars: c.querySelectorAll('.skeleton-bar').length, words: (c.querySelector('.sr-only') || {}).textContent }))""")
        record("connector cards show placeholders, still announced as 'Loading…'",
               len(info) == 2 and all(i["bars"] == 2 and i["words"] == "Loading…" for i in info), info)
        await page.evaluate("window.__anims = []")
        await page.wait_for_timeout(int(HOLD * 1000) + 300)
        anims = await page.evaluate("window.__anims")
        ghosts = [a for a in anims if "skeleton-ghost" in a["label"]]
        cards = [a for a in anims if a["label"].startswith(".connector-card") and "skeleton-ghost" not in a["label"]]
        record("when the status arrives, the placeholder cards fade out as the real ones fade in",
               len(ghosts) == 2 and len(cards) == 2, ([g["label"] for g in ghosts], [c["label"] for c in cards]))
        await ctx.close()

        # ---------------- reduced motion ----------------
        ctx, page = await open_page(browser, "/#chat", viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        still = await page.evaluate("getComputedStyle(document.querySelector('#topicsList .skeleton-bar')).animationName")
        record("reduced motion: the placeholder bars stand still", still == "none", still)
        await page.wait_for_timeout(int(HOLD * 1000) + 300)
        anims = await page.evaluate("window.__anims")
        ghosts = [a for a in anims if "skeleton-ghost" in a["label"]]
        record("reduced motion: the hand-over is a plain fade over --motion-fast (decision E)",
               ghosts and all(a["duration"] == 160 and "transform" not in a["frames"] for a in ghosts), ghosts[:1])
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
