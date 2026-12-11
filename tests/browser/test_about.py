"""The About tab (Saber's "Rewrite the About tab" brief, December 2026; round 4).

Checks: the intro and sections 1 to 6 render at desktop and at 375px; every
counter matches the data it is read from; every Dashboard source appears
exactly once in the receipts; no agency logo or emblem anywhere on the tab;
reduced motion means nothing moves; the journey (round 4, steps 5 and 6):
the boarding passes in Saber's order and wording, the seven places in his
order, each pass flying the plane, the camera on each flight, faded trails,
the ping-pong between Copenhagen and Taiwan, the same frames scrolling down
and back up; the side dots; the end bubble.
"""
import asyncio, math, pathlib, re, sys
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


# Saber's passes (round 4, step 6), in his order: id, role, when.
PASSES = [
    ("roots", "Life", "The beginning"),
    ("eduLyon", "Bachelor of Business Administration", "2013 to 2017"),
    ("uToronto", "Exchange year", "During the bachelor programme"),
    ("china", "International Sales Consultant", "2017"),
    ("cbs", "Master of Science", "2017 to 2019"),
    ("gavdi", "Assistant Consultant", "2018"),
    ("cbsDigitalAnalyst", "Digital Analyst", "2018 to 2019"),
    ("chromologics", "Business Developer", "2019"),
    ("taiwan", "Mandarin learner and guest lecturer", "2019 and recent return"),
    ("unhcr", "Assistant Information Manager", "2020 to 2023"),
    ("masterZ", "Diploma in Blockchain and Digital Assets", "2022"),
    ("redi", "Career Coach and Mentor", "2020 to 2026"),
    ("innovationFellowship", "UNHCR Innovation Fellow", "2023 to 2024"),
    ("boxing", "Boxing and Fitness Coach", "2023 to 2024"),
    ("imo", "Information Management Officer (Digital)", "2023 to April 2026"),
    ("bjj", "Competitor and learner", "Ongoing"),
    ("intlMatters", "Music from around the world", "Ongoing side project"),
    ("vibeCoding", "UN MCP Chat", "Current experiment"),
    ("next", "Next: new opportunities in the tech space.", "Coming soon"),
]
PLACES = ["Tunisia", "Italy", "France (Lyon)", "Canada (Toronto)", "Shenzhen (China)", "Denmark (Copenhagen)", "Taiwan"]
END_LINE = "Wow, you made it to the end! That was a lot of scrolling."

# Put the journey's screen at progress `at` (0..1 of its runway) and wait
# until the scene has drawn that exact frame.
JAT = """async (at) => {
  const t = document.getElementById('abJourney'), s = t.__screen;
  const y = t.getBoundingClientRect().top + scrollY - s.top + s.run * at;
  s.instant = true;
  window.scrollTo({ top: Math.round(y), behavior: 'instant' });
  for (let k = 0; k < 240; k++) {
    await new Promise(r => requestAnimationFrame(r));
    const tgt = Math.min(1, Math.max(0, Math.round(s.top - t.getBoundingClientRect().top) / s.run));
    if (k > 2 && s.sp !== null && Math.abs(s.sp - tgt) < 1e-9) break;
  }
  return s.sp;
}"""
# Wait for a smooth scroll to stop, then for the scene to catch up.
SETTLE = """async () => {
  const t = document.getElementById('abJourney'), s = t.__screen;
  let last = -1, same = 0;
  for (let k = 0; k < 900 && same < 15; k++) {
    await new Promise(r => requestAnimationFrame(r));
    const y = scrollY; same = y === last ? same + 1 : 0; last = y;
  }
  for (let k = 0; k < 240; k++) {
    await new Promise(r => requestAnimationFrame(r));
    const tgt = Math.min(1, Math.max(0, Math.round(s.top - t.getBoundingClientRect().top) / s.run));
    if (s.sp !== null && Math.abs(s.sp - tgt) < 1e-9) break;
  }
  return scrollY;
}"""
JSTATE = """() => {
  const t = document.getElementById('abJourney'), s = t.__screen, it = t.__sceneItem;
  const svg = document.querySelector('#abJourneyMap svg');
  const vb = svg.getAttribute('viewBox').split(/[ ,]+/).map(Number);
  const tr = document.querySelector('#abJourneyMap .ab-plane').getAttribute('transform') || '';
  const m = tr.match(/translate\\(([-\\d.]+)[ ,]+([-\\d.]+)\\)/);
  const passes = [...t.querySelectorAll('.ab-pass')];
  const ce = passes.find(p => p.classList.contains('is-current'));
  const legs = [...t.querySelectorAll('.ab-jleg')];
  const stops = [...t.querySelectorAll('.ab-jstop')];
  const deck = document.getElementById('abPassRow').getBoundingClientRect();
  const pr = ce ? ce.getBoundingClientRect() : null;
  const cs = getComputedStyle(s.stage), st = s.stage.getBoundingClientRect();
  return { p: it.p, vb, plane: m ? [+m[1], +m[2]] : null,
    cur: passes.filter(p => p.classList.contains('is-current')).map(p => p.id.replace('pass-', '')),
    past: legs.filter(l => l.classList.contains('is-past')).length,
    now: legs.filter(l => l.classList.contains('is-now')).length,
    named: stops.filter(g => g.querySelector('.ab-jlbl').style.opacity === '1').map(g => +g.dataset.i),
    lit: stops.filter(g => g.querySelector('.ab-jdot').style.opacity === '1').map(g => +g.dataset.i),
    // Each name in view: inside the map's view and clear of every other place's dot.
    labels: (() => { const k = vb[2] / svg.getBoundingClientRect().width, S = window.ABOUT_GEO.stops;
      return stops.filter(g => g.querySelector('.ab-jlbl').style.opacity === '1').map(g => {
        const t = g.querySelector('.ab-jlbl'), b = t.getBBox(), i = +g.dataset.i, r = 4.5 * k;
        const inside = b.x >= vb[0] && b.x + b.width <= vb[0] + vb[2] && b.y >= vb[1] && b.y + b.height <= vb[1] + vb[3];
        const hits = S.map((s, m) => (m !== i && s.x > b.x - r && s.x < b.x + b.width + r && s.y > b.y - r && s.y < b.y + b.height + r) ? t.textContent + ' covers ' + s.name : '').filter(Boolean);
        return { name: t.textContent, inside, hits, halo: +t.getAttribute('stroke-width') / k }; }); })(),
    deckMid: (deck.top + deck.bottom) / 2, passMid: pr ? (pr.top + pr.bottom) / 2 : null,
    top: st.top + parseFloat(cs.paddingTop), bottom: st.bottom - parseFloat(cs.paddingBottom), vh: innerHeight, nav: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 0,
    count: document.getElementById('abDeckCount').textContent };
}"""


def near(a, b, tol):
    return a is not None and b is not None and all(abs(x - y) <= tol for x, y in zip(a, b))


async def journey_checks(page, label, full):
    """The journey, pass by pass, down and back up. `full`: every check (desktop)."""
    meta = await page.evaluate("""() => ({
        passes: [...document.querySelectorAll('#abJourney .ab-pass')].map(p => ({ id: p.id.replace('pass-', ''),
            from: p.dataset.from == null ? null : +p.dataset.from, to: p.dataset.to == null ? null : +p.dataset.to,
            at: p.dataset.at == null ? null : +p.dataset.at })),
        stops: window.ABOUT_GEO.stops.map(s => [s.x, s.y]), w: window.ABOUT_GEO.w, PLAY: ScrollScenes.PLAY,
        live: document.getElementById('abJourney').classList.contains('ab-journey-live') })""")
    P, S, N, PLAY = meta["passes"], meta["stops"], len(meta["passes"]), meta["PLAY"]
    record(f"{label}: the journey plays (live scene)", meta["live"])
    ends, here = [], None
    for q in P:
        here = q["to"] if q["from"] is not None else (q["at"] if q["at"] is not None else here)
        ends.append(here)

    fracs = [0.3, 0.64, 0.95] if full else [0.95]
    seq = [(k, f) for k in range(N) for f in fracs]
    fwd, bad = {}, []
    for k, f in seq:
        await page.evaluate(JAT, PLAY * (k + f) / N)
        st = await page.evaluate(JSTATE)
        fwd[(k, f)] = st
        q = P[k]
        legs_before = sum(1 for j in range(k) if P[j]["from"] is not None)
        why = []
        if st["cur"] != [q["id"]]: why.append(f"current {st['cur']}")
        if st["past"] != legs_before: why.append(f"trails {st['past']} != {legs_before}")
        if f == 0.95:
            if not near(st["plane"], S[ends[k]], 0.5): why.append(f"plane {st['plane']} not at stop {ends[k]}")
            want = sorted({q["from"], q["to"]}) if q["from"] is not None else [q["at"]]
            if sorted(st["named"]) != want: why.append(f"named {st['named']} != {want}")
            if st["now"] != (1 if q["from"] is not None else 0): why.append(f"now {st['now']}")
            if st["passMid"] is None or abs(st["passMid"] - st["deckMid"]) > 2: why.append(f"pass not centred in the deck ({st['passMid']} vs {st['deckMid']})")
            if st["count"] != f"{k + 1} / {N}": why.append(f"count {st['count']}")
            vx, vy, vw, vh = st["vb"]
            for s_i in (want if q["from"] is not None else [q["at"]]):
                x, y = S[s_i]
                if not (vx < x < vx + vw and vy < y < vy + vh): why.append(f"stop {s_i} outside the camera {st['vb']}")
            seen = set()
            for j in range(k + 1):
                if P[j]["from"] is not None: seen |= {P[j]["from"], P[j]["to"]}
                elif P[j]["at"] is not None: seen.add(P[j]["at"])
            if sorted(st["lit"]) != sorted(seen): why.append(f"lit {st['lit']} != {sorted(seen)}")
            for L in st["labels"]:
                if not L["inside"]: why.append(f"name {L['name']} cut off at the edge")
                if L["hits"]: why.append(f"{L['hits']}")
                if abs(L["halo"] - 4) > 0.05: why.append(f"halo of {L['name']} is {L['halo']:.1f}px, not 4px")
        if f == 0.64 and q["from"] is not None:
            a, b = S[q["from"]], S[q["to"]]
            if st["plane"] is None or math.dist(st["plane"], a) < 2 or math.dist(st["plane"], b) < 2: why.append(f"mid-flight plane {st['plane']}")
            if st["now"] != 1: why.append("no flight drawn mid-flight")
        # round 6: the stage is centred in the space under the sticky navbar
        nav = st.get("nav", 0)
        if abs((st["top"] + st["bottom"]) / 2 - (st["vh"] + nav) / 2) > 2 or st["top"] < nav - 1 or st["bottom"] > st["vh"]:
            why.append(f"stage not centred ({st['top']:.0f}-{st['bottom']:.0f} of {st['vh']})")
        if why: bad.append((q["id"], f, why[:3]))
    record(f"{label}: each pass, in turn, is current, centred in the deck, flies the plane to its place and lights it; the camera holds the flight; the stage stays centred",
           not bad, bad[:4])

    # The camera comes close for a short flight and pulls back for a long one.
    w0 = fwd[(0, 0.95)]["vb"][2]
    k_long = next(k for k, q in enumerate(P) if q["id"] == "china")
    record(f"{label}: the camera zooms to each flight (short flight close, long flight wide)",
           w0 < 0.3 * meta["w"] and fwd[(k_long, 0.95)]["vb"][2] > 2 * w0, (round(w0), round(fwd[(k_long, 0.95)]["vb"][2]), meta["w"]))

    # After Taiwan, the plane goes back and forth between Copenhagen (5) and Taiwan (6).
    t_i = next(k for k, q in enumerate(P) if q["id"] == "taiwan")
    after = [(q["from"], q["to"]) for q in P[t_i + 1:]]
    ping = all(set(x) == {5, 6} for x in after) and all(after[j][0] == after[j - 1][1] for j in range(1, len(after))) and after[0][0] == 6
    record(f"{label}: after Taiwan the plane goes back and forth between Copenhagen and Taiwan, pass by pass", ping, after)

    if full:
        # Back up: every frame is the same as on the way down.
        diff = []
        for k, f in reversed(seq):
            await page.evaluate(JAT, PLAY * (k + f) / N)
            st, a = await page.evaluate(JSTATE), fwd[(k, f)]
            same = (near(st["vb"], a["vb"], 0.05) and near(st["plane"], a["plane"], 0.05) and st["cur"] == a["cur"]
                    and st["past"] == a["past"] and st["now"] == a["now"] and st["named"] == a["named"] and st["lit"] == a["lit"])
            if not same: diff.append((P[k]["id"], f))
        record(f"{label}: scrolling back up plays the journey backwards (same frames both ways)", not diff, diff[:4])
        st = await page.evaluate(JSTATE)
        record(f"{label}: back at the start, no trails are left", st["past"] == 0 and st["cur"] == ["roots"], (st["past"], st["cur"]))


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
        record("the header, sections 1 to 7, then the build crew and credits, in Saber's order",
               ids[:9] == ["abHero", "abMission", "abTrip", "abReceipts", "abLibrary", "abBrains", "abMusic", "abDashSources", "abClosing"], ids)
        heads = await page.evaluate("[...document.querySelectorAll('#aboutRoot > section > h2')].map(h => h.textContent.replace(/[+−]$/, '').trim())")
        record("numbered titles like the Dashboard", heads[:7] == ["1 · What I'm trying to do", "2 · The journey", "3 · The receipts", "4 · The report library",
                                                              "5 · Borrowed brains and other rabbit holes", "6 · The other soundtrack", "7 · The Dashboard's sources"], heads)
        gone = await page.evaluate("""() => { const t = document.getElementById('tab-about').textContent;
            return { story: t.includes('The story so far'), what: t.includes('What this site does'), receipts_btn: t.includes('See the receipts'), beats: document.querySelectorAll('.ab-beat').length }; }""")
        record("'The story so far', 'What this site does' and 'See the receipts' are gone", gone == {"story": False, "what": False, "receipts_btn": False, "beats": 0}, gone)
        order = await page.evaluate("(() => { const a = document.getElementById('abCrew'), b = document.getElementById('abCredits'), c = document.getElementById('abDashSources'); return !!(c.compareDocumentPosition(a) & 4) && !!(a.compareDocumentPosition(b) & 4); })()")
        record("the build crew comes after section 7, and Credits after the build crew", order)
        copy = await page.inner_text("#abMission")
        record("section 1 copy: headline, new paragraph, new closing line",
               "Turn a 200-page report into a 20-second answer, without losing the footnotes." in copy
               and "Plenty of unique reports are scattered across URLs that mostly UN people know how to find. This site finds them, reads them and brings you the answer, with the source and the year." in copy
               and "Built for anyone who hears “refugee crisis” and wants to see the real numbers, not the ones that come from an opinion or a feeling." in copy, copy[:200])
        big = await page.evaluate("[getComputedStyle(document.querySelector('.ab-bubble-num')).color, getComputedStyle(document.body).color]")
        record("the 117.8 million in section 1 is the normal text colour", big[0] == big[1], big)
        # 4, 5, 6 and 7: closed by default, open and close with the + button
        exp = await page.evaluate("""() => ['abLibrary', 'abBrains', 'abMusic', 'abDashSources'].map(id => { const s = document.getElementById(id), b = s.querySelector('.ab-exp-btn'), body = s.querySelector('.ab-exp-body');
            return [b.getAttribute('aria-expanded'), body.hasAttribute('inert'), Math.round(body.getBoundingClientRect().height), s.querySelector('.ab-exp-teaser').textContent]; })""")
        record("sections 4, 5, 6 and 7 are closed by default, with a teaser, and their content is not focusable",
               exp == [["false", True, 0, "Every report the chat can read, grouped by agency, with a search"],
                       ["false", True, 0, "People, repositories and tools worth a look"], ["false", True, 0, "Comperi, International Matters and Outside"], ["false", True, 0, "Every source behind the Dashboard figures"]], exp)
        await page.focus("#abMusic .ab-exp-btn"); await page.keyboard.press("Enter"); await page.wait_for_timeout(800)
        op = await page.evaluate("(() => { const s = document.getElementById('abMusic'); return [s.querySelector('.ab-exp-btn').getAttribute('aria-expanded'), s.querySelector('.ab-exp-body').hasAttribute('inert'), s.querySelector('.ab-exp-body').getBoundingClientRect().height > 100, s.querySelector('.ab-exp-icon').textContent]; })()")
        await page.keyboard.press("Space"); await page.wait_for_timeout(800)
        cl = await page.evaluate("(() => { const s = document.getElementById('abMusic'); return [s.querySelector('.ab-exp-btn').getAttribute('aria-expanded'), Math.round(s.querySelector('.ab-exp-body').getBoundingClientRect().height)]; })()")
        record("the + opens section 6 with Enter (it turns into −) and Space closes it", op == ["true", False, True, "−"] and cl == ["false", 0], (op, cl))
        await page.click("#abDashSources .ab-exp-btn"); await page.wait_for_timeout(800)
        d7 = await page.evaluate("document.querySelector('#abDashSources .ab-exp-btn').getAttribute('aria-expanded')")
        record("clicking the heading row opens section 7", d7 == "true", d7)
        # headings on the Dashboard's left edge
        await page.evaluate("document.getElementById('tabbtn-dashboard') && document.getElementById('tabbtn-dashboard').click()"); await page.wait_for_timeout(600)
        dl = await page.evaluate("document.querySelector('#dashStory .ds-chapter .ds-head').getBoundingClientRect().left")
        await page.evaluate("document.getElementById('tabbtn-about').click()"); await page.wait_for_timeout(600)
        al = await page.evaluate("[...document.querySelectorAll('#aboutRoot > section > h2')].map(h => Math.round(h.getBoundingClientRect().left))")
        record("About headings sit on the same left edge as the Dashboard's (within 2px)", all(abs(x - dl) <= 2 for x in al), (round(dl), al))
        hero = await page.inner_text("#abHero")
        record("hero copy", "Six years of UN data work, one personal side project, and an unreasonable number of open browser tabs." in hero, hero[:120])
        record("the disclaimer sits near the top", "Not an official UN product, and not endorsed by any UN agency." in hero)
        foot = await page.inner_text(".site-footer")
        record("the footer disclaimer (every tab)", "A personal prototype by Saber. Built with public UN sources, Claude Code, Codex and Kimi. Not an official UN product and not endorsed by any UN agency." in foot)
        old = await page.evaluate("""() => ({ x: document.querySelectorAll('#tab-about .xsection').length,
            longer: document.getElementById('tab-about').textContent.includes('open a chapter below'),
            passes: !!document.getElementById('abPasses'), route: !!document.getElementById('abRouteMap') })""")
        record("the accordion, the old route map and the separate passes section are gone", old == {"x": 0, "longer": False, "passes": False, "route": False}, old)
        record("the 2020 UNHCR pass has Saber's new line, with no AI in it",
               await page.evaluate("document.querySelector('#pass-unhcr .ab-pass-note').textContent") == "Landed my dream job and started the UN adventure, applying data from scratch and building up capacity, CRM and knowledge management tools.")
        txt = await page.evaluate("document.getElementById('tab-about').textContent")
        record("no MMA anywhere on the tab", not re.search(r"\bMMA\b|mixed martial", txt, re.I))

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
        await page.click("#abLibrary .ab-exp-btn"); await page.wait_for_timeout(800)
        lo = await page.evaluate("[document.querySelector('#abLibrary .ab-exp-btn').getAttribute('aria-expanded'), document.querySelector('#abLibrary .ab-exp-body').hasAttribute('inert')]")
        record("the + opens section 4 (the report library)", lo == ["true", False], lo)
        await page.fill("#abLibSearch", "global trends")
        found = await page.evaluate("[...document.querySelectorAll('#abLib .ab-libbox')].filter(b => !b.hidden).length")
        record("the library search narrows the boxes", 0 < found < truth["reports"], found)
        await page.fill("#abLibSearch", "")

        # ---------- each Dashboard source appears once in the receipts ----------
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

        # ---------- the journey: passes and places ----------
        got = await page.evaluate("""() => [...document.querySelectorAll('#abJourney .ab-pass')].map(p => [p.id.replace('pass-', ''),
            p.querySelector('.ab-pass-role').textContent, p.querySelector('.ab-pass-when').textContent])""")
        record("19 boarding passes in Saber's order, with his titles and dates", [tuple(g) for g in got] == PASSES,
               [g for g, w in zip([tuple(x) for x in got], PASSES) if g != w][:3] or len(got))
        first = await page.evaluate("[document.querySelector('#pass-roots .ab-pass-note').textContent, document.querySelector('#pass-china .ab-pass-org').textContent, document.querySelector('#pass-china .ab-pass-note').textContent]")
        record("Saber's wording: the first pass is 'Life'; Yohi Brothers is in Shenzhen",
               first == ["Born in Tunisia, raised in Italy and seasoned in France. In between, three cultures with great food.", "Yohi Brothers, Shenzhen",
                         "Lived and breathed the Chinese Silicon Valley experience, exploring the biggest tech market in the world every weekend."], first)
        drives = await page.evaluate("[...document.querySelectorAll('#abJourney .ab-pass')].every(p => (p.dataset.from != null && p.dataset.to != null) || p.dataset.at != null)")
        record("every pass drives the map (a flight, or a place)", drives)
        places = await page.evaluate("[window.ABOUT_STOPS.map(s => s.name), [...document.querySelectorAll('#abJourneyMap .ab-jstop .ab-jlbl')].map(t => t.textContent)]")
        record("the seven places in Saber's order", places[0] == PLACES and places[1] == ["Tunisia", "Italy", "Lyon", "Toronto", "Shenzhen", "Copenhagen", "Taiwan"], places)
        legs_ok = await page.evaluate("""() => { const P = [...document.querySelectorAll('#abJourney .ab-pass')].filter(p => p.dataset.from != null);
            return P.slice(0, 6).map(p => [+p.dataset.from, +p.dataset.to]); }""")
        record("the first flights follow the places in order", legs_ok == [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], legs_ok)
        nxt = await page.evaluate("[document.querySelector('#pass-next .ab-pass-org').textContent, !!document.getElementById('cvDownloadBtn'), /\\bCV\\b/.test(document.getElementById('tab-about').textContent)]")
        record("the last pass, Next, says 'New role coming soon'; no CV link anywhere", nxt == ["New role coming soon", False, False], nxt)
        await page.click('#abJourneyChips .ab-chip[data-lane="un"]')
        dim = await page.evaluate("""() => [...document.querySelectorAll('.ab-pass')].map(p => [p.dataset.lane, p.classList.contains('is-dim'), !p.hidden])""")
        record("a lane chip dims the other passes and hides none",
               all(vis for _, _, vis in dim) and all(d == (lane != "un") for lane, d, _ in dim), dim[:4])
        await page.click('#abJourneyChips .ab-chip[data-lane="all"]')

        # ---------- the journey: the scene, down and back up ----------
        await journey_checks(page, "desktop", True)
        N, PLAY = len(PASSES), await page.evaluate("ScrollScenes.PLAY")
        await page.evaluate(JAT, PLAY * (2 + 0.62) / N)
        await page.evaluate("document.getElementById('abPassRow').focus({ preventScroll: true })")
        await page.keyboard.press("ArrowDown"); await page.evaluate(SETTLE)
        c1 = (await page.evaluate(JSTATE))["cur"]
        await page.keyboard.press("ArrowUp"); await page.evaluate(SETTLE)
        c2 = (await page.evaluate(JSTATE))["cur"]
        await page.click(".ab-arrow-next"); await page.evaluate(SETTLE)
        c3 = (await page.evaluate(JSTATE))["cur"]
        record("the arrow keys and buttons move one boarding pass", (c1, c2, c3) == (["china"], ["uToronto"], ["china"]), (c1, c2, c3))

        # ---------- borrowed brains ----------
        await page.click("#abBrains .ab-exp-btn"); await page.wait_for_timeout(800)
        bo = await page.evaluate("[document.querySelector('#abBrains .ab-exp-btn').getAttribute('aria-expanded'), document.querySelector('#abBrains .ab-exp-body').hasAttribute('inert')]")
        record("the + opens section 5 (borrowed brains)", bo == ["true", False], bo)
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
        kimi = await page.evaluate("Object.fromEntries([...document.querySelectorAll('.ab-card.ab-crew')].map(c => [c.querySelector('.ab-card-h').textContent.replace('↗','').trim(), c.textContent]))")
        record("the Kimi cards say the two lanes (December 2026)",
               "The fast lane, routes questions and writes most answers." in kimi.get("Kimi K2.6", "")
               and "The deep lane, called in for comparisons and tricky questions." in kimi.get("Kimi K3.1 Pro", ""), kimi)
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
        so = await page.evaluate("[...document.querySelectorAll('#abEndBlock .eb-cta a')].map(a => [a.textContent.trim(), a.getAttribute('href')])")
        record("end block buttons: Message me (email), LinkedIn, GitHub", [x[0] for x in so] == ["Message me", "LinkedIn", "GitHub"] and so[0][1].startswith("mailto:"), so)
        dots = await page.evaluate("""() => { const n = document.querySelector('.ab-dotnav'), r = n.getBoundingClientRect();
            return { labels: [...n.querySelectorAll('.ds-dot-btn')].map(b => b.getAttribute('aria-label')), right: r.left > innerWidth / 2 }; }""")
        record("seven side dots on the right, one per section",
               dots == {"labels": ["1 · What I'm trying to do", "2 · The journey", "3 · The receipts", "4 · The report library", "5 · Borrowed brains",
                                   "6 · The other soundtrack", "7 · The Dashboard's sources"], "right": True}, dots)
        await page.evaluate("document.querySelector('#abMusic .ab-exp-btn').getAttribute('aria-expanded') === 'true' && document.querySelector('#abMusic .ab-exp-btn').click()"); await page.wait_for_timeout(700)
        await page.click('.ab-dotnav .ds-dot-btn[data-target="abMusic"]'); await page.wait_for_timeout(1500)
        dot = await page.evaluate("[Math.round(document.getElementById('abMusicH').getBoundingClientRect().top), document.querySelector('#abMusic .ab-exp-btn').getAttribute('aria-expanded')]")
        record("a side dot scrolls to its heading and does not open the section", dot[0] < 200 and dot[1] == "false", dot)
        await page.evaluate("window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })"); await page.wait_for_timeout(700)
        top = await page.evaluate("document.querySelector('.ab-totop').classList.contains('is-shown')")
        bub = await page.evaluate("[document.getElementById('abEndBubble').classList.contains('is-shown'), document.getElementById('abEndBubble').textContent]")
        record("back to top appears further down", top)
        record("at the very end, the bubble pops in over the portrait, with Saber's line", bub == [True, END_LINE], bub)
        await page.evaluate("window.scrollBy({ top: -innerHeight, behavior: 'instant' })"); await page.wait_for_timeout(500)
        gone = await page.evaluate("document.getElementById('abEndBubble').classList.contains('is-shown')")
        record("scrolling back up hides the bubble", not gone)
        await page.click(".ab-totop"); await page.wait_for_function("window.scrollY < 5", timeout=8000)
        record("back to top returns to the top", await page.evaluate("window.scrollY") < 5)
        record("no errors on the About tab", not errors, errors[:3])
        await page.close()

        # ---------- laptop: the journey fits and stays centred ----------
        page = await browser.new_page(viewport={"width": 1366, "height": 700})
        await offline_libs(page)
        await page.goto(BASE + "/#about"); await page.wait_for_timeout(1200)
        await journey_checks(page, "laptop", False)
        await page.close()

        # ---------- 375px ----------
        ctx = await browser.new_context(viewport={"width": 375, "height": 800}, is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        await offline_libs(page)
        await page.goto(BASE + "/#about"); await page.wait_for_timeout(1500)
        vis = await page.evaluate("""() => [...document.querySelectorAll('#aboutRoot > section')].map(s => s.getBoundingClientRect().height > 50)""")
        record("375px: every section renders", len(vis) >= 9 and all(vis), vis)
        await journey_checks(page, "375px", False)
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
        for sid in ("abMission", "abTrip", "abJourney", "abReceipts", "abLibrary", "abBrains", "abMusic", "abDashSources", "abEndBlock"):
            await page.evaluate(f"document.getElementById('{sid}').scrollIntoView()"); await page.wait_for_timeout(250)
            moving += await page.evaluate("""() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target
                && a.effect.target.closest && a.effect.target.closest('#tab-about')).map(a => a.effect.target.className + ' ' + (a.animationName || a.transitionProperty || ''))""")
        record("reduced motion: no animation runs anywhere on the tab", not moving, moving[:5])
        final = await page.evaluate("""() => ({ pre: document.querySelectorAll('#tab-about .ab-pre').length,
            stations: [...document.querySelectorAll('.ab-station')].every(s => !s.classList.contains('is-wait')),
            odo: [...document.querySelectorAll('.ab-stat:not([hidden]) .ab-odo')].every(o => o.textContent === o.getAttribute('aria-label')),
            eq: document.querySelector('.ab-eq').classList.contains('is-playing'),
            live: document.getElementById('abJourney').classList.contains('ab-journey-live'),
            screen: !!document.getElementById('abJourney').__screen,
            trails: [...document.querySelectorAll('.ab-jleg')].every(l => l.classList.contains('is-past')) && document.querySelectorAll('.ab-jleg').length === 16,
            lit: [...document.querySelectorAll('.ab-jstop .ab-jdot')].every(d => d.style.opacity === '1'),
            passes: [...document.querySelectorAll('#abJourney .ab-pass')].every(p => !p.style.transform && getComputedStyle(p).opacity === '1'),
            bubble: getComputedStyle(document.getElementById('abEndBubble')).transitionDuration })""")
        record("reduced motion: every final state shows at once (the whole route drawn, every pass in a plain list)",
               {k: v for k, v in final.items() if k != "bubble"} == {"pre": 0, "stations": True, "odo": True, "eq": False, "live": False, "screen": False,
                                                                    "trails": True, "lit": True, "passes": True}, final)
        await ctx.close()
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
