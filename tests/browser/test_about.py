"""The About tab (Saber's "Rewrite the About tab" brief, December 2026).

Checks: sections 0 to 7 render at desktop and at 375px; every counter matches
the data it is read from; every Dashboard source appears exactly once in the
receipts; no agency logo or emblem anywhere on the tab; reduced motion means
nothing moves; the boarding passes, filters and links work.
"""
import asyncio, pathlib, re, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
ROOT = pathlib.Path(__file__).resolve().parents[2]
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))


async def offline_libs(page):
    # Leaflet and Chart.js are not needed on About; keep the test independent of the network.
    await page.route("**/unpkg.com/**", lambda r: r.abort())
    await page.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())


async def main():
    # ---------- static: no agency logos or emblems ----------
    about_src = "\n".join((ROOT / f).read_text() for f in ("static/js/about.js", "static/js/about-motion.js"))
    html = (ROOT / "static/index.html").read_text()
    about_html = html[html.index('<section id="tab-about"'):html.index('<footer class="site-footer">')]
    record("no logo or emblem in the About code", not re.search(r"logo|emblem", about_src + about_html, re.I))
    imgs = re.findall(r"""src=["']([^"']+)""", about_src + about_html)
    record("the only images are Saber's own portraits",
           all(re.match(r"^/static/(img/saber-|faces/gaze_)", s) for s in imgs), imgs)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------- desktop ----------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        await offline_libs(page)
        await page.goto(BASE + "/#about")
        await page.wait_for_function("document.querySelector('.ab-stat[data-stat=\"reports\"]') && !document.querySelector('.ab-stat[data-stat=\"reports\"]').hidden", timeout=8000)

        ids = await page.evaluate("[...document.querySelectorAll('#aboutRoot > section')].map(s => s.id)")
        record("sections 0 to 7 render in order", ids == ["abHero", "abStory", "abMission", "abPasses", "abBrains", "abMusic", "abReceipts", "abSignoff"], ids)
        heads = await page.evaluate("[...document.querySelectorAll('#aboutRoot h2')].map(h => h.textContent.replace(/^\\d/, '').trim())")
        record("section titles from the brief", heads == ["The story so far", "What I'm trying to do", "Boarding passes", "Borrowed brains and other rabbit holes",
                                                         "The other soundtrack", "The receipts.", "Want the longer version?"], heads)
        hero = await page.inner_text("#abHero")
        record("hero copy", "Six years of UN data work, one personal side project, and an unreasonable number of open browser tabs." in hero, hero[:120])
        record("the disclaimer sits near the top", "Not an official UN product, and not endorsed by any UN agency." in hero)
        foot = await page.inner_text(".site-footer")
        record("the footer disclaimer (every tab)", "A personal prototype by Saber. Built with public UN sources, Claude Code, Codex and Kimi. Not an official UN product and not endorsed by any UN agency." in foot)
        old = await page.evaluate("""() => ({ x: document.querySelectorAll('#tab-about .xsection').length,
            longer: document.getElementById('tab-about').textContent.includes('open a chapter below') })""")
        record("the accordion timeline and the old 'open a chapter below' line are gone", old == {"x": 0, "longer": False}, old)

        # ---------- counters match the data ----------
        truth = await page.evaluate("""async () => {
            const d = await (await fetch('/api/sources')).json();
            const docs = d.documents;
            const ag = new Set(docs.map(x => String(x.org || '').trim().toUpperCase()).filter(Boolean));
            return { reports: docs.length, agencies: ag.size, cached: docs.filter(x => x.cached).length,
                     dashboard: window.DASHBOARD_SOURCES.length, dashBoxes: document.querySelectorAll('#dashSources .ds-src-box').length,
                     pipes: document.querySelectorAll('#abLive .ab-live:not(.ab-facets)').length }; }""")
        shown = await page.evaluate("""() => Object.fromEntries([...document.querySelectorAll('.ab-stat')].map(li =>
            [li.dataset.stat, li.hidden ? null : +li.querySelector('.ab-odo').getAttribute('aria-label')]))""")
        for k in ("reports", "agencies", "cached", "dashboard", "pipes"):
            record(f"counter '{k}' equals the data", shown.get(k) == truth[k], f"shown {shown.get(k)}, data {truth[k]}")
        record("the Dashboard list is the one the Dashboard shows", truth["dashboard"] == truth["dashBoxes"], truth)
        meta = await page.inner_text('[data-ab-count="reports"]')
        record("the PDF station shows the live report count", meta == f"{truth['reports']} reports", meta)
        lib_rows = await page.evaluate("document.querySelectorAll('#abLib .ab-libbox').length")
        record("the report library lists every report, as boxes", lib_rows == truth["reports"], lib_rows)
        order = await page.evaluate("""() => [...document.querySelectorAll('#abLib .ab-libgroup')].map(g =>
            [...g.querySelectorAll('.ab-libbox')].map(r => r.dataset.year).filter(Boolean))""")
        record("each agency's reports are newest first", all(y == sorted(y, reverse=True) for y in order))
        await page.fill("#abLibSearch", "global trends")
        found = await page.evaluate("[...document.querySelectorAll('#abLib .ab-libbox')].filter(b => !b.hidden).length")
        record("the library search narrows the boxes", 0 < found < truth["reports"], found)
        await page.fill("#abLibSearch", "")

        # ---------- each Dashboard source appears once in 5e ----------
        dup = await page.evaluate("""() => {
            const ids = [...document.querySelectorAll('#abDashSrc [data-src-id]')].map(x => x.dataset.srcId);
            const want = window.DASHBOARD_SOURCES.map(s => s.id);
            const urlsDash = [...document.querySelectorAll('#dashSources .ds-src-title')].map(a => a.href).sort();
            const urlsAbout = [...document.querySelectorAll('#abDashSrc .ab-dsrc-item a')].map(a => a.href).sort();
            return { n: ids.length, unique: new Set(ids).size, same: JSON.stringify([...ids].sort()) === JSON.stringify([...want].sort()),
                     urls: JSON.stringify(urlsDash) === JSON.stringify(urlsAbout) }; }""")
        record("each Dashboard source appears exactly once in the receipts", dup["n"] == dup["unique"] and dup["same"] and dup["urls"], dup)

        # ---------- constellation is built from the data ----------
        const = await page.evaluate("""() => [...document.querySelectorAll('.ab-const-node')].map(g => g.getAttribute('aria-label'))""")
        record("the constellation has one node per agency, labelled for screen readers", len(const) >= 6 and all(":" in c for c in const), const[:3])
        role = await page.evaluate("document.querySelector('.ab-const-svg').getAttribute('role')")
        record("the constellation is a list for screen readers", role == "list")
        await page.focus(".ab-const-node")
        panel = await page.inner_text("#abConstPanel")
        record("focusing an agency fills the side panel", "library" in panel or "Dashboard" in panel, panel[:80])

        # ---------- boarding passes ----------
        n_pass = await page.evaluate("document.querySelectorAll('.ab-pass:not(.ab-pass-cv)').length")
        record("17 boarding passes plus the CV pass", n_pass == 17 and await page.evaluate("!!document.getElementById('pass-cv')"), n_pass)
        cv = await page.evaluate("[document.getElementById('cvDownloadBtn').textContent, document.getElementById('cvDownloadBtn').getAttribute('aria-disabled')]")
        record("the CV pass says 'coming soon' until the file exists", cv == ["CV coming soon", "true"], cv)
        await page.click('#abPasses .ab-chip[data-lane="un"]')
        dim = await page.evaluate("""() => [...document.querySelectorAll('.ab-pass')].map(p => [p.dataset.lane, p.classList.contains('is-dim'), !p.hidden])""")
        record("a lane chip dims the other passes and hides none",
               all(vis for _, _, vis in dim) and all(d == (lane != "un") for lane, d, _ in dim), dim[:4])
        await page.click('#abPasses .ab-chip[data-lane="all"]')
        await page.evaluate("document.querySelector('.ab-deck-track').scrollIntoView()")
        await page.wait_for_timeout(400)
        await page.focus("#abPassRow")
        y0 = await page.evaluate("scrollY")
        await page.keyboard.press("ArrowDown"); await page.wait_for_timeout(900)
        y1 = await page.evaluate("scrollY")
        record("the arrow keys move to the next boarding pass", y1 > y0, f"{y0} -> {y1}")
        first = await page.evaluate("[document.querySelector('#pass-roots .ab-pass-role').textContent, document.querySelector('#pass-china .ab-pass-org').textContent, document.querySelector('#pass-china .ab-pass-note').textContent]")
        record("the first pass is 'Life'; Yohi Brothers is in Shenzhen", first == ["Life", "Yohi Brothers, Shenzhen", "Lived in the Chinese Silicon Valley."], first)
        stops = await page.evaluate("[...document.querySelectorAll('#abRouteMap .ab-map-stop')].map(g => g.getAttribute('aria-label').split(',')[0])")
        record("the map has the seven places in order", stops == ["Tunisia", "Italy", "France (Lyon)", "Canada (Toronto)", "Denmark (Copenhagen)", "Shenzhen (China)", "Taiwan"], stops)

        # ---------- borrowed brains ----------
        res = await page.evaluate("""() => ({ n: document.querySelectorAll('#resourceGrid .ab-res').length,
            chips: [...document.querySelectorAll('#resourceFilters .ab-chip')].map(b => [b.dataset.filter, +b.querySelector('.ab-chip-n').textContent]),
            build: ['claude-code','openai-codex','kimi-k26','kimi-k3','xirp','face-looker'].filter(id => document.querySelector('#resourceGrid #' + id)).length })""")
        counts_ok = True
        for key, n in res["chips"]:
            want = res["n"] if key == "all" else await page.evaluate(f"document.querySelectorAll('#resourceGrid .ab-res[data-cat=\"{key}\"]').length")
            counts_ok = counts_ok and n == want
        record("every resource card kept (plus Outside), build tools moved out", res["n"] == 37 and res["build"] == 0, res["n"])
        record("resource chips show live counts", counts_ok, res["chips"])
        crew = await page.evaluate("[...document.querySelectorAll('.ab-crew .ab-card-h')].map(h => h.textContent.replace('↗','').trim())")
        record("the build crew lists the six tools", crew == ["Claude Code", "OpenAI Codex", "Kimi K3.1 Pro", "Kimi K2.6", "Xirp", "Face Looker"], crew)
        await page.click('#resourceFilters .ab-chip[data-filter="creative"]')
        creative = await page.evaluate("[...document.querySelectorAll('#resourceGrid .ab-res')].filter(c => !c.hidden).length")
        record("the Creative filter shows the 4 music cards", creative == 4, creative)
        await page.click('#resourceFilters .ab-chip[data-filter="all"]')

        # ---------- music ----------
        links = await page.evaluate("[...document.querySelectorAll('#abMusic a')].map(a => [a.href, a.target, a.rel])")
        record("music cards link to YouTube and SoundCloud in a new tab",
               any("youtube.com/@internationalmattermusic" in h for h, _, _ in links) and any("on.soundcloud.com/TkCxhBABopUuaZk90C" in h for h, _, _ in links)
               and all(t == "_blank" and "noopener" in r for _, t, r in links), links)
        record("Comperi credited as a collaborator", "not a solo Saber project" in await page.inner_text("#abMusic"))
        record("Outside is in the music cards", any("outside.am" in h for h, _, _ in links))
        order2 = await page.evaluate("(() => { const a = document.getElementById('abCrew'), b = document.getElementById('abCredits'); return !!(a && b && (a.compareDocumentPosition(b) & 4)); })()")
        record("Credits come after the Build crew", order2)
        bars = await page.evaluate("document.querySelectorAll('.ab-eq span').length")
        record("the equaliser has 12 bars", bars == 12, bars)

        # ---------- sign-off and page level ----------
        so = await page.evaluate("[...document.querySelectorAll('#abSignoff a')].map(a => a.textContent.trim())")
        record("sign-off buttons: LinkedIn, Contact me, GitHub (New)", [re.sub(r"\s+", " ", x) for x in so] == ["LinkedIn", "Contact me", "GitHub New"], so)
        await page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); await page.wait_for_timeout(700)
        top = await page.evaluate("document.querySelector('.ab-totop').classList.contains('is-shown')")
        dots = await page.evaluate("document.querySelectorAll('.ab-dotnav .ds-dot-btn').length")
        bubble = await page.evaluate("document.getElementById('abEndBubble').classList.contains('is-shown')")
        record("back to top appears further down; seven side dots", top and dots == 7, (top, dots))
        record("at the very end, the bubble pops in over the portrait", bubble)
        await page.click(".ab-totop"); await page.wait_for_function("window.scrollY < 5", timeout=6000)
        record("back to top returns to the top", await page.evaluate("window.scrollY") < 5)
        record("no errors on the About tab", not errors, errors[:3])
        await page.close()

        # ---------- 375px ----------
        ctx = await browser.new_context(viewport={"width": 375, "height": 800}, is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        await offline_libs(page)
        await page.goto(BASE + "/#about"); await page.wait_for_timeout(1500)
        vis = await page.evaluate("""() => [...document.querySelectorAll('#aboutRoot > section')].map(s => s.getBoundingClientRect().height > 50)""")
        record("375px: all eight sections render", len(vis) == 8 and all(vis), vis)
        H = await page.evaluate("document.documentElement.scrollHeight")
        widest = 0
        for y in range(0, H, 700):
            await page.evaluate(f"window.scrollTo(0, {y})"); await page.wait_for_timeout(60)
            widest = max(widest, await page.evaluate("document.documentElement.scrollWidth"))
        record("375px: no sideways scrolling", widest <= 375, widest)
        chips = await page.evaluate("getComputedStyle(document.querySelector('.ab-const-chips')).display")
        record("375px: the constellation becomes a chip list", chips != "none", chips)
        await ctx.close()

        # ---------- reduced motion: nothing moves ----------
        ctx = await browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page = await ctx.new_page()
        await offline_libs(page)
        await page.goto(BASE + "/#about"); await page.wait_for_timeout(1200)
        g0 = await page.inner_text("#abGreet"); await page.wait_for_timeout(2800); g1 = await page.inner_text("#abGreet")
        record("reduced motion: the greeting holds still", g0 == g1 == "Hello, I'm Saber", (g0, g1))
        moving = []
        for sid in ("abMission", "abStory", "abPasses", "abMusic", "abReceipts", "abBrains", "abSignoff"):
            await page.evaluate(f"document.getElementById('{sid}').scrollIntoView()"); await page.wait_for_timeout(250)
            moving += await page.evaluate("""() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target
                && a.effect.target.closest && a.effect.target.closest('#tab-about')).map(a => a.effect.target.className + ' ' + (a.animationName || a.transitionProperty || ''))""")
        record("reduced motion: no animation runs anywhere on the tab", not moving, moving[:5])
        final = await page.evaluate("""() => ({ pre: document.querySelectorAll('#tab-about .ab-pre').length,
            stamps: [...document.querySelectorAll('.ab-stamp')].every(s => getComputedStyle(s).opacity === '1'),
            stations: [...document.querySelectorAll('.ab-station')].every(s => !s.classList.contains('is-wait')),
            odo: [...document.querySelectorAll('.ab-stat:not([hidden]) .ab-odo')].every(o => o.textContent === o.getAttribute('aria-label')),
            eq: document.querySelector('.ab-eq').classList.contains('is-playing') })""")
        record("reduced motion: every final state shows at once",
               final == {"pre": 0, "stamps": True, "stations": True, "odo": True, "eq": False}, final)
        await ctx.close()
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
