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
    await page.wait_for_timeout(1300)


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
        nums = await page.eval_on_selector_all("#dashStory .ds-num", "els => els.map(e => e.dataset.countupFinalText || e.textContent)")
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
            .map(e => (e.dataset.countupFinalText || e.textContent).trim())""")
        dups = sorted({n for n in allnums if allnums.count(n) > 1})
        record("each big number appears once across Dashboard and Chat", not dups, dups)
        chat_text = await page.eval_on_selector("#tab-chat", "el => el.textContent")
        dash_nums = [n for n in NUMBERS if len(n) > 2]
        leaked = [n for n in dash_nums if n in chat_text]
        record("the Chat repeats none of the Dashboard's figures", not leaked, leaked)
        await ctx.close()

        # ---------------- motion on scroll ----------------
        ctx, page = await open_page(browser)
        before = await page.evaluate("""() => ({ pending: document.querySelectorAll('#tab-dashboard [data-ds-pending]').length,
            heroPending: document.querySelectorAll('#dsHero [data-ds-pending]').length })""")
        record("below the first screen, chapters wait to be scrolled to", before["pending"] > 10, before)
        record("the first screen is not held back", before["heroPending"] == 0, before)
        await page.evaluate("window.__anims = []")
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(250)
        mid = await page.evaluate("[...document.querySelectorAll('#dsDelivers .ds-count')].slice(0, 2).map(e => e.textContent)")
        await page.wait_for_timeout(1500)
        end = await page.evaluate("[...document.querySelectorAll('#dsDelivers .ds-count')].slice(0, 2).map(e => e.textContent)")
        record("counters count up when they enter the viewport", mid != end and end == ["3.2 billion", "154 million"], (mid, end))
        anims = await page.evaluate("window.__anims")
        rises = [a for a in anims if a["cls"] in ("ds-step", "ds-head")]
        record("headlines and lines rise --rise-lg over --motion-base on --ease-out",
               rises and all(a["duration"] == 520 and a["easing"] == "cubic-bezier(0.22, 1, 0.36, 1)"
                             and '"translateY(18px)"' in a["frames"] for a in rises), rises[:2])
        await page.evaluate("window.__anims = []")
        await page.evaluate("document.getElementById('dsPoorestCarry').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(600)
        anims = await page.evaluate("window.__anims")
        bars = [a for a in anims if a["cls"] == "ds-fill"]
        record("bars draw in when visible (scaleX over --motion-slow, transform only)",
               len(bars) >= 5 and all(a["duration"] == 900 and "scaleX(0)" in a["frames"] for a in bars), bars[:1])
        await page.evaluate("window.__anims = []")
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(200)
        await page.evaluate("document.getElementById('dsMostNeverLeave').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(600)
        anims = await page.evaluate("window.__anims")
        dots = [a for a in anims if a["cls"] == "ds-dot-on"]
        record("58 of 100 figures light up, in rows of ten", len(dots) == 58, len(dots))
        await page.evaluate("window.__anims = []")
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView({block: 'start'})")
        await page.wait_for_timeout(600)
        again = [a for a in await page.evaluate("window.__anims") if a["cls"] == "ds-step"]
        record("...once only: scrolling back does not replay", again == [], len(again))
        props = await page.evaluate("""() => { const s = new Set(); document.getAnimations().forEach(a => {
            if (a.effect && a.effect.getKeyframes) a.effect.getKeyframes().forEach(k => Object.keys(k).forEach(n => s.add(n))); }); return [...s]; }""")
        record("only transform and opacity animate", set(props) <= {"offset", "easing", "composite", "computedOffset", "transform", "opacity"}, props)
        await ctx.close()

        # ---------------- reduced motion ----------------
        ctx, page = await open_page(browser, reduced_motion="reduce")
        rm = await page.evaluate("""() => ({ pending: document.querySelectorAll('[data-ds-pending]').length,
            nums: [...document.querySelectorAll('#dsDelivers .ds-num')].slice(0, 2).map(e => e.textContent) })""")
        await page.evaluate("document.getElementById('dsDelivers').scrollIntoView()")
        await page.wait_for_timeout(300)
        # The page-load fade of the first screen (a plain --motion-fast fade,
        # decision E) is allowed; the story itself must not move at all.
        anims = [a for a in await page.evaluate("window.__anims") if a["cls"].startswith("ds-") and a["duration"] != 160]
        record("reduced motion: nothing waits, nothing moves, final values shown",
               rm["pending"] == 0 and anims == [] and rm["nums"] == ["3.2 billion", "154 million"], (rm, anims[:1]))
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
                want = 96 if w >= 1440 else 56
                record(f"{w}px {tab}: no sideways scroll, numbers ≥ {want}px, all revealed after scrolling",
                       info["over"] <= 0 and info["smallest"] >= want and info["pending"] == 0, info)
                await ctx.close()

        # ---------------- the Chat's suggested questions send ----------------
        ctx, page = await open_page(browser, "/#chat")
        sent = []
        async def ask_route(route):
            sent.append(route.request.post_data or "")
            await route.fulfill(status=200, content_type="application/json", body='{"answer":"ok","sources":[]}')
        await ctx.route("**/api/ask*", ask_route)
        await page.click(".cb-question >> nth=1")
        await page.wait_for_timeout(800)
        record("a suggested question is sent to the chat", sent and "Where does UNOPS work?" in sent[0], sent[:1])
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
