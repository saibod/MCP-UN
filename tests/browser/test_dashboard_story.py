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
    "1 · Most never leave", "2 · It is usually the countries with less budget that host the most.", "3 · Where they come from",
    "4 · Home is not always safe", "5 · What the UN delivers", "6 · What it costs",
    "7 · Live data. Not the official total.",
]
NUMBERS = [
    "117.8 million",
    "58%", "65%", "under 3%",
    "1 in 8", "1 in 4",
    "4.4M", "3%",
    "3.2 billion", "154 million", "$0.43", "0", "26 million", "198",
    "$33 billion", "35%", "34%",
]
# Removed in v3 (6 December 2026): never shown on the Dashboard any more,
# though their records stay in overlooked-facts.js.
REMOVED = ["26%", "1.4%", "9 million", "guinea worm", "$2.7B", "5 billion", "Nobel", "37%"]
# Once-on-arrival illustrations (section 11) and scroll-driven scenes (section 12).
ILLUSTRATIONS = ["stay", "syria", "sea", "hosts", "tents", "vaccine", "child"]
SCENES = ["timeline", "onein", "onein", "returns", "plate", "smallpox", "circle", "flags", "weapons", "cash", "cash", "sahel"]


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


# Round 4 (MOTION.md section 17): scenes play inside centred screens. This
# scrolls so the screen holding `sel` is at progress f (0 to 1) and waits
# until the eased progress has arrived.
SCREEN_AT = """async ([sel, f]) => {
  const el = document.querySelector(sel);
  const s = ScrollScenes.screens().find(x => x.el.contains(el));
  if (!s) return false;
  window.scrollTo({ top: Math.round(s.el.getBoundingClientRect().top + scrollY - s.top + s.run * f), behavior: 'instant' });
  for (let k = 0; k < 240; k++) { await new Promise(r => requestAnimationFrame(r)); if (s.sp !== null && Math.abs(s.sp - f) < 1e-9 && k > 4) break; }
  await new Promise(r => setTimeout(r, 80));
  return true;
}"""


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
    await page.wait_for_timeout(14000)  # queued figures take their turn, one at a time (catch-up: 1.6s each)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- copy, order and sources ----------------
        ctx, page = await open_page(browser)
        hero = await page.eval_on_selector("#dsHero", "el => el.textContent.replace(/\\s+/g, ' ')")
        hero_label = await page.eval_on_selector("#dsHero .ds-num", "el => el.getAttribute('aria-label')")
        record("hero: 117.8 million, Forced from home, 1 in 70, 2024 → 2025, Fewer, not few",
               hero_label == "117.8 million" and all(s in hero for s in ["Forced from home.", "1 in 70 people on Earth. End of 2025.",
                                       "123.2M in 2024 → 117.8M in 2025.", "Fewer, not few."]), hero[:200])
        intro = await page.eval_on_selector("#dashStory .ds-intro", "el => [...el.children].map(c => c.textContent.trim()).join(' ')")
        record("intro under 'UN Data at a Glance', word for word",
               intro == "For more than six years I have worked with refugee data. Numbers, cash, surveys and the conversations behind them: quantitative and qualitative work, every day. These are the numbers that stuck with me. Some get repeated, others get lost. I hope they help you understand our work too.", intro)
        story_text = await page.eval_on_selector("#dashStory", "el => el.textContent")
        gone = [r for r in REMOVED if re.search(r"(?<![\d.,])" + re.escape(r), story_text)]
        record("the removed figures are gone from the story", not gone, gone)
        vis = await page.eval_on_selector_all("#dashStory [data-vis]", "els => els.map(e => e.dataset.vis)")
        record("every illustration is drawn, in order", vis == ILLUSTRATIONS, vis)
        scenes = await page.eval_on_selector_all("#dashStory [data-scene]", "els => els.map(e => e.dataset.scene)")
        record("every scroll scene is drawn, in order", scenes == SCENES, scenes)
        unlabelled = await page.evaluate("""() => [...document.querySelectorAll('#dashStory [data-vis], #dashStory [data-scene]:not([data-sticky])')].filter(v =>
            !v.querySelector('[role=img][aria-label]') && !v.querySelector('ol[aria-label]')).map(v => v.dataset.vis || v.dataset.scene)""")
        record("every illustration says in words what it shows (aria-label)", not unlabelled, unlabelled)
        flags = await page.eval_on_selector_all("#dashStory img.ds-flag", "els => els.map(e => e.getAttribute('src').split('/').pop())")
        record("flags: five hosts and five origins, from the vendored open set",
               flags == ["co.svg", "de.svg", "tr.svg", "ug.svg", "ir.svg", "ve.svg", "ua.svg", "sy.svg", "af.svg", "sd.svg"], flags)
        broken = await page.evaluate("[...document.querySelectorAll('#dashStory img.ds-flag')].filter(i => !(i.complete && i.naturalWidth)).length")
        record("every flag loads", broken == 0, broken)
        donate = await page.evaluate("""() => { const a = document.querySelector('#dsCosts a.ds-donate');
            return a && { href: a.href, target: a.target, rel: a.rel, text: a.textContent,
              note: a.parentNode.querySelector('.ds-donate-note').textContent }; }""")
        record("Donate to UNHCR opens UNHCR's official site in a new tab, with the note",
               donate and donate["href"].startswith("https://donate.unhcr.org") and donate["target"] == "_blank" and "noopener" in donate["rel"]
               and donate["note"] == "Opens UNHCR’s official site. This site takes no donations.", donate)
        record("the disclaimer stays: personal prototype, not an official product",
               "personal prototype" in hero and "Not an official UNHCR or UN product" in hero)
        heads = await page.eval_on_selector_all("#tab-dashboard .ds-chapter .ds-head", "els => els.map(e => e.textContent.trim())")
        record("seven chapters, in the briefed order", heads == CHAPTERS, heads)
        nums = await page.eval_on_selector_all("#dashStory .ds-num", "els => els.map(e => (e.getAttribute('aria-label') || e.textContent))")
        record("every briefed big number is shown, in order (none left out)", nums == NUMBERS, nums)
        left_out = [l for l in page.__logs if "left out" in l]
        record("no figure was left out for not matching its record", not left_out, left_out)
        # Round 3: a number still waiting to roll holds its columns; read the final value it carries.
        FINAL = """(el => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach(x => x.remove());
              c.querySelectorAll('[aria-label]').forEach(x => { if (x.querySelector('.odo')) x.textContent = x.getAttribute('aria-label'); }); return c.textContent; })"""
        hosts = await page.eval_on_selector_all(".ds-hosts li", "els => els.map(e => e.querySelector('.ds-rank-name').textContent + ' ' + (e.querySelector('.ds-rank-val').getAttribute('aria-label') || e.querySelector('.ds-rank-val').textContent))")
        record("the five biggest hosts, ranked", hosts == ["Colombia 2.8M", "Germany 2.7M", "Türkiye 2.4M", "Uganda 1.9M", "Iran 1.7M"], hosts)
        origins = await page.eval_on_selector_all(".ds-origin-name", "els => els.map(e => (" + FINAL + ")(e).trim())")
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
        record("the six calculated figures are tagged Calculated (sea, Syria, food, appeal, 9 days, UNHCR 2026)", calc == 6, calc)

        src = await page.eval_on_selector("#dashSources", "el => el.textContent.replace(/\\s+/g, ' ')")
        record("Sources: one list with organisation, title and date",
               "UNHCR" in src and "11 June 2026" in src and "UNOPS Annual Report 2025" in src, src[:200])
        record("Sources: the arithmetic behind each † is shown",
               all(x in src for x in ["154,500 ÷ 5.4M = 2.9%", "$67.6B ÷ $7.4B = 9.1 days", "3.7M ÷ 4.9M = 76%",
                                      "1,050M tonnes ÷ 2.3M tonnes = 457", "$2.9B ÷ $8.5B = 34%", "$33B ÷ $2.7T = 1.2%"]))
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
            heroPending: document.querySelectorAll('#dsHero .ds-hero-fig[data-ds-pending]').length,
            heroOdo: !!document.querySelector('#dsHero .odo'),
            heroLabel: (document.querySelector('#dsHero .ds-num') || {}).getAttribute && document.querySelector('#dsHero .ds-num').getAttribute('aria-label') })""")
        # Just ahead of the screen (the engine prepares scenes a quarter screen early).
        await page.evaluate("window.scrollBy(0, document.getElementById('dsCosts').getBoundingClientRect().top - innerHeight * 1.1)")
        await page.wait_for_timeout(600)
        await page.evaluate("window.scrollBy(0, document.getElementById('dsCosts').getBoundingClientRect().top - innerHeight * 1.1)")
        await page.wait_for_timeout(600)
        start = await page.evaluate("""() => [...document.querySelectorAll('#tab-dashboard [data-ds-reveal]')]
            .filter(u => u.closest('#dsCosts'))
            .filter(u => [u, ...u.children].some(x => x.style.opacity === '0' || (x.style.transform || '').startsWith('translateY(32'))).length""")
        record("round 3: below the screen, figures sit at their starting point until scrolled to", start >= 2, start)
        await page.evaluate("window.scrollTo(0, 0)"); await page.wait_for_timeout(400)
        record("the first screen is not held back", before["heroPending"] == 0, before)
        record("screen readers get the final value, never rolling digits (aria-label, digits aria-hidden)",
               before["heroLabel"] == "117.8 million" and await page.evaluate(
                   "!document.querySelector('#dsHero .odo') || document.querySelector('#dsHero .odo').getAttribute('aria-hidden') === 'true'"), before)
        # Round 3: a figure is driven by the scroll. With its top at 78% of the
        # screen it has only just begun: the parts rise from 32px, the first
        # one ahead of the next (80ms apart on the recorded clock).
        async def place(sel, frac):
            for _ in range(2):
                await page.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); window.scrollBy(0, e.getBoundingClientRect().top - innerHeight * {frac}); }})()")
                await page.wait_for_timeout(120)
            await page.wait_for_timeout(700)
        await place('#dsHomeNotSafe .ds-fig', 0.8)
        early = await page.evaluate("""() => [...document.querySelector('#dsHomeNotSafe .ds-fig').children].slice(0, 3)
            .map(c => ({ o: +(c.style.opacity === '' ? 1 : c.style.opacity), t: c.style.transform }))""")
        ys = [float(e["t"].replace("translateY(", "").replace("px)", "")) if e["t"].startswith("translateY(") else 0 for e in early]
        record("a figure's parts rise from 32px", 0 <= ys[0] <= 32 and max(ys) > 0, early)
        record("...the number ahead of the line", early[0]["o"] >= early[1]["o"] and ys[0] <= ys[1], early)

        # ---------------- A: the odometer, on the scroll ----------------
        await place('#dsDelivers .ds-fig', 0.55)
        mid = await page.evaluate("(() => { const n = document.querySelector('#dsDelivers .ds-fig .ds-num'); return { odo: !!n.querySelector('.odo'), label: n.getAttribute('aria-label') }; })()")
        await page.wait_for_timeout(600)
        mid2 = await page.evaluate("[...document.querySelectorAll('#dsDelivers .ds-fig .ds-num .odo-strip')].map(s => s.style.transform).join('|')")
        await page.wait_for_timeout(600)
        mid3 = await page.evaluate("[...document.querySelectorAll('#dsDelivers .ds-fig .ds-num .odo-strip')].map(s => s.style.transform).join('|')")
        record("odometer: mid-scroll, the digits are in their columns, with the final value for screen readers", mid["odo"] and mid["label"] == "3.2 billion", mid)
        record("round 3: when the scroll stops, the roll stops (no timer moves it on)", mid2 == mid3, (mid2[:60], mid3[:60]))
        await place('#dsDelivers .ds-fig', 0.05)
        st = await page.evaluate("(() => { const n = document.querySelector('#dsDelivers .ds-fig .ds-num'); return { odo: !!n.querySelector('.odo'), text: n.textContent }; })()")
        record("odometer: scrolled past, it lands on the exact value as plain text", not st["odo"] and st["text"] == "3.2 billion", st)
        await place('#dsDelivers .ds-fig', 0.8)
        back = await page.evaluate("!!document.querySelector('#dsDelivers .ds-fig .ds-num .odo')")
        record("round 3: scrolling back up rewinds it (the columns return)", back)

        # ---------------- B, C, D: dots, bars, ring ----------------
        await ctx.close()
        ctx, page = await open_page(browser)  # a fresh page: chapter 4 not yet seen
        async def place2(sel, frac):
            for _ in range(2):
                await page.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); window.scrollBy(0, e.getBoundingClientRect().top - innerHeight * {frac}); }})()")
                await page.wait_for_timeout(120)
            await page.wait_for_timeout(500)
        holds = []
        for frac in (0, 0.2, 0.4, 0.5, 0.55, 0.6, 0.65, 0.75, 1):
            await page.evaluate(SCREEN_AT, ['#dsHomeNotSafe .ds-fig:has([data-vis=tents])', frac])
            holds.append(await page.evaluate("""() => [...document.querySelectorAll('#dsHomeNotSafe [data-vis=tents] .ds-house')]
                .filter(h => +(h.style.opacity === '' ? 1 : h.style.opacity) > 0.5).length"""))
        record("3 of 100: the tents show first, then three become houses one by one, with the scroll",
               holds[0] == 0 and holds[-1] == 3 and (1 in holds or 2 in holds), holds)
        await page.evaluate(SCREEN_AT, ['#dsCosts [data-scene=cash]', 1])
        cash = await page.evaluate("""() => [...document.querySelectorAll('#dsCosts [data-scene=cash]')].map(v => ({
            pct: +v.dataset.pct, lit: v.querySelectorAll('.ds-cash-on.ds-lit').length,
            coins: [...v.querySelectorAll('.ds-cash-coin')].filter(c => +(c.style.opacity || 1) > 0.9).length }))""")
        record("round 3 funding: 20 people each; 7 receive a coin (35%, and 34% with the 7th 80% filled)",
               [(c["pct"], c["lit"], c["coins"]) for c in cash] == [(35, 7, 7), (34, 7, 7)] and
               await page.evaluate("document.querySelectorAll('#dsCosts [data-scene=cash] .ds-cash').length") == 40 and
               await page.evaluate("document.querySelector('#dsCosts [data-scene=cash][data-pct=\\'34\\'] [data-part]').getAttribute('data-part')") == "0.8", cash)
        wp = await page.evaluate("""() => { const v = document.querySelector('#dsCosts [data-scene=weapons]');
            return { icons: v.querySelectorAll('defs .ds-wp').length, appeal: v.querySelectorAll('defs .ds-coin-a .ds-penny').length,
              pk: +v.querySelector('defs .ds-coin-p .ds-penny-face').getAttribute('rx'), coin: +v.querySelector('defs .ds-coin-a .ds-penny-face').getAttribute('rx'),
              tags: [...v.querySelectorAll('.ds-lens-tag')].map(t => t.textContent) }; }""")
        record("weapons pile: 400 icons ($6.75B each), about 5 coins for the appeal, under one for peacekeeping",
               wp["icons"] == 400 and wp["appeal"] == 5 and abs((wp["pk"] / wp["coin"]) ** 2 - 5.1 / 6.75) < 0.03
               and wp["tags"] == ["humanitarian appeal 2026", "peacekeeping"], wp)

        # ---------------- breathing, loops, hand-off, parallax, pinning ----------------
        breath = await page.evaluate("""() => [...document.querySelectorAll('.ds-chapter')].map(c => c.querySelectorAll('.ds-breathe').length)""")
        record("at most one breathing glow per chapter", all(b <= 1 for b in breath), breath)
        loops = await page.evaluate("""() => document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations === Infinity)
            .map(a => a.animationName || '?').filter(n => !['livepulse', 'skeleton-pulse', 'blink', 'ds-breathe', 'ds-rain', 'ds-mist', 'cb-shine-win', 'cb-shine-txt', 'ds-cash-rain', 'ds-tl-ring', 'ds-tl-blink'].includes(n))""")
        record("nothing loops except the breathing glow, the rain, the heading's sweep and the status loops (MOTION.md section 12)", loops == [], loops)
        await page.evaluate("window.scrollTo(0, document.getElementById('dsDelivers').getBoundingClientRect().top + scrollY - innerHeight * 0.3)")
        await page.wait_for_timeout(300)
        hand = await page.evaluate("+getComputedStyle(document.getElementById('dsHomeNotSafe')).opacity")
        record("hand-off: the chapter leaving the screen fades back (to no less than 0.4)", 0.4 <= hand < 1, hand)
        par = await page.evaluate("""() => [...document.querySelectorAll('#dsDelivers .ds-num')].map(n => n.style.translate).filter(Boolean)""")
        record("desktop: big numbers drift with the scroll, at most 20px either way (40px in all)",
               par and all(abs(float(v.split()[1].replace('px', ''))) <= 20 for v in par), par[:3])
        head = await page.evaluate("""() => { const h = document.querySelector('#dsDelivers .ds-head'), g = document.querySelector('#dsDelivers .ds-grid');
            return { pos: getComputedStyle(h).position, above: h.getBoundingClientRect().bottom <= g.getBoundingClientRect().top + 1,
                     inStage: !!h.closest('.sc-stage') }; }""")
        record("bento layout: chapter titles sit above their cards and come in with them, not pinned on their own (MOTION.md section 17)",
               head["pos"] != "sticky" and head["above"] and head["inStage"], head)
        cols = await page.evaluate("getComputedStyle(document.querySelector('#dsDelivers .ds-grid')).gridTemplateColumns.split(' ').length")
        record("bento layout: a 6-column grid on desktop", cols == 6, cols)
        await ctx.close()

        ctx, page = await open_page(browser, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(600)
        mob = await page.evaluate("""() => ({ screens: ScrollScenes.screens().filter(s => s.el.closest('#tab-dashboard')).length,
            centred: ScrollScenes.screens().filter(s => s.el.closest('#tab-dashboard')).every(s => s.fits),
            par: [...document.querySelectorAll('.ds-num')].map(n => n.style.translate).filter(Boolean).length })""")
        record("phone: scenes are centred screens too (round 4), and nothing drifts (no parallax)", mob["screens"] > 10 and mob["centred"] and mob["par"] == 0, mob)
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
                # Bento cards (section 12): numbers scale with their card. The
                # timeline's final Doto number is kept to one line on phones.
                want = 44 if w >= 768 else 34  # the Chat has no big numbers now: the check is vacuous there
                record(f"{w}px {tab}: no sideways scroll, numbers ≥ {want}px, all revealed after scrolling",
                       info["over"] <= 0 and info["smallest"] >= want and info["pending"] == 0, info)
                await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
