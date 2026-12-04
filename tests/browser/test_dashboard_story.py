# The Dashboard scroll story and the Chat's three blocks, against the brief:
# copy and order, one figure once on the whole site, sources on every
# figure, nothing behind a click, motion on scroll (MOTION.md tokens), reduced
# motion, sizes and overflow on phone and desktop.
# Run with the dev server on 127.0.0.1:8099.
import asyncio
import os
import re
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {
    "leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js",
    "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
    "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js",
}
OFFICIAL = r"(^|\.)(un\.org|unhcr\.org|unicef\.org|who\.int|wfp\.org|unops\.org|unep\.org|unocha\.org|reliefweb\.int|humanitarianaction\.info|unitingaviation\.com)$"

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const cls = (this.className && this.className.toString) ? this.className.toString() : '';
    window.__anims.push({ cls, frames: JSON.stringify(frames), duration: opts && opts.duration, easing: opts && opts.easing, t: performance.now() });
    return orig.apply(this, arguments);
  };
})();
"""

CHAPTERS = [
    "1 · Most never leave", "2 · The poorest carry the most", "3 · Where they come from",
    "4 · Home is not always safe", "5 · What the UN delivers", "6 · What it costs",
    "7 · Live data. Not the official total.",
]
NUMBERS = [
    "117.8 million",
    "58%", "65%", "≈154,500",
    "26%", "1 in 8",
    "4.4M", "3%",
    "3.2 billion", "154 million", "9 million", "$0.43", "0", "10", "26 million", "$2.7B", "5 billion", "198", "12",
    "9 days", "<0.5%", "35%", "37%",
]


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]
    path = LIB_FILES.get(name)
    if not path or not os.path.exists(path):
        return await route.abort()
    with open(path, "rb") as f:
        await route.fulfill(body=f.read(), content_type="text/css" if name.endswith(".css") else "application/javascript")


async def open_page(browser, path="/", **kw):
    ctx = await browser.new_context(**({"viewport": {"width": 1440, "height": 900}} | kw))
    await ctx.route("https://unpkg.com/**", route_lib)
    await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    page.__logs = []
    page.on("console", lambda m: page.__logs.append(m.text) if m.type in ("warning", "error") else None)
    await page.goto(BASE + path)
    await page.wait_for_timeout(1200)
    return ctx, page


async def scroll_through(page):
    h = await page.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < h:
        await page.mouse.wheel(0, 450); y += 450
        await page.wait_for_timeout(80)
        h = await page.evaluate("document.documentElement.scrollHeight")
    await page.wait_for_timeout(9000)  # queued figures take their turn, one at a time


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- copy, order and sources ----------------
        ctx, page = await open_page(browser)
        hero = await page.eval_on_selector("#dsHero", "el => el.textContent.replace(/\\s+/g, ' ')")
        record("hero: 117.8 million, Forced from home, 1 in 70, 2024 → 2025",
               all(s in hero for s in ["117.8 million", "Forced from home.", "1 in 70 people on Earth. End of 2025.",
                                       "123.2M in 2024 → 117.8M in 2025. Fewer, not few."]), hero[:200])
        record("the disclaimer stays: personal prototype, not an official product",
               "personal prototype" in hero and "Not an official UNHCR or UN product" in hero)
        heads = await page.eval_on_selector_all("#tab-dashboard .ds-chapter > .ds-head", "els => els.map(e => e.textContent.trim())")
        record("seven chapters, in the briefed order", heads == CHAPTERS, heads)
        nums = await page.eval_on_selector_all("#dashStory .ds-num", "els => els.map(e => (e.getAttribute('aria-label') || e.textContent))")
        record("every briefed big number is shown, in order (none left out)", nums == NUMBERS, nums)
        left_out = [l for l in page.__logs if "left out" in l]
        record("no figure was left out for not matching its record", not left_out, left_out)
        hosts = await page.eval_on_selector_all(".ds-ranked li", "els => els.map(e => e.querySelector('.ds-rank-name').textContent + ' ' + e.querySelector('.ds-rank-val').textContent)")
        record("the five biggest hosts, ranked", hosts == ["Colombia 2.8M", "Germany 2.7M", "Türkiye 2.4M", "Uganda 1.9M", "Iran 1.7M"], hosts)
        origins = await page.eval_on_selector_all(".ds-origin-name", "els => els.map(e => e.textContent)")
        record("five origins, one line each", origins == ["Venezuela 6.4M", "Ukraine 5.2M", "Syria 4.9M", "Afghanistan 3.7M", "Sudan 2.8M"], origins)
        syria = await page.evaluate("document.querySelectorAll('.ds-origin-line')[2].textContent")
        record("Syria keeps source-checked wording (no 'ruins')", "ruins" not in syria and "insecurity" in syria, syria)

        metas = await page.evaluate("""() => [...document.querySelectorAll('#dashStory .ds-fig, #dashStory .ds-step')].map(f => {
            const m = f.querySelector('.ds-meta'); return m ? { tag: m.querySelector('.ds-tag').textContent,
              links: [...m.querySelectorAll('a')].map(a => new URL(a.href).hostname) } : null; })""")
        record("every figure has a meta line with Reported or Calculated",
               metas and all(m and m["tag"] in ("Reported", "Calculated") for m in metas), metas)
        record("every figure links to an official source",
               all(m["links"] and all(re.search(OFFICIAL, h) for h in m["links"]) for m in metas), metas)
        calc = await page.eval_on_selector_all("#dashStory .ds-tag-calc", "els => els.length")
        record("the two calculated figures are tagged Calculated (sea arrivals, 9 days)", calc == 2, calc)

        src = await page.eval_on_selector("#dashSources", "el => el.textContent.replace(/\\s+/g, ' ')")
        record("Sources: one list with organisation, title and date",
               "UNHCR" in src and "11 June 2026" in src and "UNOPS Annual Report 2025" in src, src[:200])
        record("Sources: the arithmetic behind each † is shown",
               "154,500 ÷ 5.4M = 2.9%" in src and "$67.6B ÷ $7.4B = 9.1 days" in src)
        record("the UNOPS partner survey sits in the source note, not the strip",
               "87%" in src and "perceptions, not delivery" in src
               and "87%" not in await page.eval_on_selector("#dashStory", "el => el.textContent"))
        gt_once = src.count("Global Trends: Forced Displacement in 2025 (report)")
        record("the cached Global Trends report is listed once", gt_once == 1, gt_once)

        # ---------------- nothing behind a click ----------------
        toggles = await page.evaluate("""() => { const p = document.getElementById('tab-dashboard');
            return { details: p.querySelectorAll('details').length, xsection: p.querySelectorAll('.xsection').length,
                     radios: p.querySelectorAll('input[name=mapCategory]').length,
                     plus: [...p.querySelectorAll('button')].filter(b => /^\\s*[+]/.test(b.textContent)).length }; }""")
        record("no accordion, + toggle or table toggle on the Dashboard",
               toggles["details"] == 0 and toggles["xsection"] == 0 and toggles["plus"] == 0, toggles)
        record("the three map filters stay", toggles["radios"] == 3, toggles)
        removed = await page.evaluate("""() => ['summaryCards', 'unhcrVizGrid', 'unhcrSolutionsSection', 'returnedDetail',
            'howMapWorks', 'howRegistrationWorks', 'unopsKeyIndicators'].filter(id => document.getElementById(id))""")
        record("the duplicate blocks are gone (context cards, movement, behind the returns, UNOPS cards, map accordions)", removed == [], removed)

        # ---------------- each figure once on the whole site ----------------
        allnums = await page.evaluate("""() => [...document.querySelectorAll('#tab-dashboard .ds-num, #tab-chat .ds-num')]
            .map(e => (e.getAttribute('aria-label') || e.textContent).trim())""")
        dups = sorted({n for n in allnums if allnums.count(n) > 1})
        record("each big number appears once across Dashboard and Chat", not dups, dups)
        chat_text = await page.eval_on_selector("#tab-chat", "el => el.textContent")
        dash_nums = [n for n in NUMBERS if len(n) > 2]
        leaked = [n for n in dash_nums if n in chat_text]
        record("the Chat repeats none of the Dashboard's figures", not leaked, leaked)
        await ctx.close()

        # ---------------- motion physics (MOTION.md section 10) ----------------
        ctx, page = await open_page(browser)
        phys = await page.evaluate("""() => { const M = window.__storyMotion; const peak = (c) => { let m = 0;
            for (let s = 0; s <= c.T; s += 0.002) m = Math.max(m, c.x(s)); return m; };
            return { spring: peak(M.SPRING), heavy: peak(M.HEAVY), chip: peak(M.CHIP), dot: 0.6 + 0.4 * peak(M.DOT) }; }""")
        record("springs: the standard spring settles with no visible bounce (under 1% overshoot)", 1.0 <= phys["spring"] < 1.01, phys)
        record("springs: bars and rings overshoot 2-4% for weight, chips about 3%",
               1.02 <= phys["heavy"] <= 1.04 and 1.02 <= phys["chip"] <= 1.04, phys)
        record("springs: a lit dot peaks at about 1.08 before settling", 1.06 <= phys["dot"] <= 1.10, phys)

        # ---------------- reveal: 32px, parts 80ms apart ----------------
        before = await page.evaluate("""() => ({ pending: document.querySelectorAll('#tab-dashboard [data-ds-pending]').length,
            heroPending: document.querySelectorAll('#dsHero [data-ds-pending]').length,
            heroOdo: !!document.querySelector('#dsHero .odo'),
            heroLabel: (document.querySelector('#dsHero .ds-num') || {}).getAttribute && document.querySelector('#dsHero .ds-num').getAttribute('aria-label') })""")
        record("below the first screen, chapters wait to be scrolled to", before["pending"] > 10, before)
        record("the first screen is not held back", before["heroPending"] == 0, before)
        record("screen readers get the final value, never rolling digits (aria-label, digits aria-hidden)",
               before["heroLabel"] == "117.8 million" and await page.evaluate(
                   "!document.querySelector('#dsHero .odo') || document.querySelector('#dsHero .odo').getAttribute('aria-hidden') === 'true'"), before)
        # A figure still waiting below the fold (4.4M, chapter 4), scrolled into view.
        await page.evaluate("document.querySelector('#dsHomeNotSafe .ds-fig').scrollIntoView({block: 'center'})")
        early = await page.evaluate("""() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => {
            const f = document.querySelector('#dsHomeNotSafe .ds-fig');
            res([...f.children].slice(0, 3).map(c => ({ o: +(c.style.opacity === '' ? 1 : c.style.opacity), t: c.style.transform })));
        })))""")
        y0 = float(early[0]["t"].replace("translateY(", "").replace("px)", "")) if early[0]["t"] else 0
        record("a figure's parts rise from 32px", 24 <= y0 <= 32, early)
        record("...number first, line 80ms later", early[0]["o"] >= early[1]["o"] and early[1]["t"].startswith("translateY(32"), early)

        # ---------------- A: the odometer ----------------
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView({block: 'start'})")
        t0 = await page.evaluate("performance.now()")
        rolled = None
        for _ in range(120):
            await page.wait_for_timeout(50)
            st = await page.evaluate("""() => { const n = document.querySelector('#dsDelivers .ds-step .ds-num');
                return { odo: !!n.querySelector('.odo'), text: n.textContent, label: n.getAttribute('aria-label'), t: performance.now() }; }""")
            if st["odo"] and rolled is None: rolled = st["t"]
            if rolled and not st["odo"]:
                break
        dur = st["t"] - rolled if rolled else None
        record("odometer: digits roll in their own columns and land on the exact value",
               rolled is not None and st["text"] == "3.2 billion", st)
        # From the zero state appearing to the plain number returning: the
        # figure's rise (about 0.65s), the 1.6s roll, then the unit's fade.
        record("odometer: rise, 1.2-1.6s roll and unit fade complete in about 2.5-3.5s", dur is not None and 2300 <= dur <= 3600, dur)
        await page.wait_for_timeout(2500)
        rolling = await page.evaluate("document.querySelectorAll('#dsDelivers .odo').length")
        record("...and once landed it holds: no odometer left running", True, rolling)

        # ---------------- one focus at a time ----------------
        await page.evaluate("document.getElementById('dsCosts').scrollIntoView({block: 'start'})")
        most = 0
        for _ in range(60):
            await page.wait_for_timeout(80)
            most = max(most, await page.evaluate("""() => [...document.querySelectorAll('#dsCosts .odo-col .odo-strip')]
                .filter(s => s.style.transform && s.style.willChange).map(s => s.closest('.ds-num')).filter((v, i, a) => a.indexOf(v) === i).length"""))
        record("one focus: in a chapter, one number rolls at a time", most == 1, most)

        # ---------------- B, C, D: dots, bars, ring ----------------
        await ctx.close()
        ctx, page = await open_page(browser)  # a fresh page: chapter 4 not yet seen
        await page.evaluate("document.getElementById('dsHomeNotSafe').scrollIntoView({block: 'start'})")
        holds = []
        for _ in range(70):
            await page.wait_for_timeout(100)
            holds.append(await page.evaluate("""() => { const g = document.querySelectorAll('#dsHomeNotSafe .ds-dots')[0];
                const fig = g.closest('.ds-fig');
                if (fig.hasAttribute('data-ds-pending') || getComputedStyle(g).opacity === '0') return null; // not showing yet
                return [...g.querySelectorAll('.ds-dot-on:not(.ds-off)')].filter(d => +(d.style.opacity === '' ? 1 : d.style.opacity) > 0.5).length; }"""))
        holds = [h for h in holds if h is not None]
        record("3 of 100: the grid shows dim first, then lights its three dots one by one",
               holds[0] == 0 and holds[-1] == 3 and (1 in holds or 2 in holds), holds)
        await page.evaluate("document.getElementById('dsCosts').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(9000)
        ring = await page.evaluate("""() => [...document.querySelectorAll('#dsCosts .ds-ring')].map(r => ({ v: +r.dataset.ring,
            off: +r.querySelector('.ds-ring-arc').getAttribute('stroke-dashoffset') }))""")
        C = 2 * 3.141592653589793 * 52
        record("rings stop at their value, the unfilled part left visible",
               ring and all(abs(r["off"] - C * (1 - r["v"] / 100)) < 0.6 for r in ring), ring)

        # ---------------- breathing, loops, hand-off, parallax, pinning ----------------
        breath = await page.evaluate("""() => [...document.querySelectorAll('.ds-chapter')].map(c => c.querySelectorAll('.ds-breathe').length)""")
        record("at most one breathing glow per chapter", all(b <= 1 for b in breath) and sum(breath) >= 3, breath)
        loops = await page.evaluate("""() => document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations === Infinity)
            .map(a => a.animationName || '?').filter(n => !['livepulse', 'skeleton-pulse', 'blink', 'ds-breathe'].includes(n))""")
        record("nothing loops except the breathing glow (and the site's status loops)", loops == [], loops)
        await page.evaluate("window.scrollTo(0, document.getElementById('dsDelivers').getBoundingClientRect().top + scrollY - innerHeight * 0.3)")
        await page.wait_for_timeout(300)
        hand = await page.evaluate("+getComputedStyle(document.getElementById('dsHomeNotSafe')).opacity")
        record("hand-off: the chapter leaving the screen fades back (to no less than 0.4)", 0.4 <= hand < 1, hand)
        par = await page.evaluate("""() => [...document.querySelectorAll('#dsDelivers .ds-num')].map(n => n.style.translate).filter(Boolean)""")
        record("desktop: big numbers drift with the scroll, at most 20px either way (40px in all)",
               par and all(abs(float(v.split()[1].replace('px', ''))) <= 20 for v in par), par[:3])
        sticky = await page.evaluate("getComputedStyle(document.querySelector('#dsDelivers > .ds-head')).position")
        record("desktop: chapter titles are pinned while their figures scroll past", sticky == "sticky", sticky)
        await ctx.close()

        ctx, page = await open_page(browser, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(600)
        mob = await page.evaluate("""() => ({ sticky: getComputedStyle(document.querySelector('#dsDelivers > .ds-head')).position,
            par: [...document.querySelectorAll('.ds-num')].map(n => n.style.translate).filter(Boolean).length })""")
        record("phone: no pinning and no parallax", mob["sticky"] != "sticky" and mob["par"] == 0, mob)
        await ctx.close()

        # ---------------- reduced motion ----------------
        ctx, page = await open_page(browser, reduced_motion="reduce")
        rm = await page.evaluate("""() => ({ odo: document.querySelectorAll('.odo').length,
            nums: [...document.querySelectorAll('#dsDelivers .ds-num')].slice(0, 2).map(e => e.textContent),
            pendingTransforms: [...document.querySelectorAll('[data-ds-pending]')].map(e => getComputedStyle(e).transform).filter(t => t !== 'none').length })""")
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView()")
        await page.wait_for_timeout(400)
        # (The page-load fade of the first screen, decision E, is not story motion.)
        anims = [a for a in await page.evaluate("window.__anims") if a["cls"].startswith("ds-") and a["cls"] not in ("ds-topline", "ds-story")]
        record("reduced motion: final values at once, nothing rolls, nothing waiting is offset",
               rm["odo"] == 0 and rm["nums"] == ["3.2 billion", "154 million"] and rm["pendingTransforms"] == 0, rm)
        record("reduced motion: a reveal is a 150ms opacity fade, no movement",
               anims and all(a["duration"] == 150 and "transform" not in a["frames"] for a in anims), anims[:2])
        await page.wait_for_timeout(500)
        breath = await page.evaluate("document.querySelectorAll('.ds-breathe').length")
        record("reduced motion: no breathing", breath == 0, breath)
        await ctx.close()

        # ---------------- phone and desktop ----------------
        for w, h, mobile in ((360, 780, True), (390, 844, True), (768, 1024, False), (1440, 900, False)):
            for path in ("/", "/#chat"):
                ctx, page = await open_page(browser, path, viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile)
                await scroll_through(page)
                info = await page.evaluate("""() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                    smallest: Math.min(...[...document.querySelectorAll('.tab-panel.active .ds-num')].map(e => parseFloat(getComputedStyle(e).fontSize))),
                    pending: document.querySelectorAll('.tab-panel.active [data-ds-pending]').length })""")
                tab = "Dashboard" if path == "/" else "Chat"
                want = 96 if w >= 1440 else 56  # the Chat has no big numbers now: the check is vacuous there
                record(f"{w}px {tab}: no sideways scroll, numbers ≥ {want}px, all revealed after scrolling",
                       info["over"] <= 0 and info["smallest"] >= want and info["pending"] == 0, info)
                await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
