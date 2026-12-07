# MOTION.md, enforced. Every check here maps to a rule in MOTION.md, so a
# change that quietly breaks one fails this suite instead of reaching the
# site. Run with the dev server on 127.0.0.1:8099.
#
# Leaflet and Chart.js are served to the browser from local copies after a
# 300ms delay when those copies exist. On the live site they come from other
# servers, and that wait is what used to make the page jump; without the
# delay, the layout-shift checks below would pass for the wrong reason.
import asyncio
import os
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

LIBS = os.environ.get("MOTION_TEST_LIBS", "")  # folder holding leaflet-1.9.4/ and chart.js-4.4.4/ (npm pack)
LIB_FILES = {
    "leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js",
    "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
    "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js",
}
HAVE_LIBS = bool(LIBS) and all(os.path.exists(p) for p in LIB_FILES.values())

# MOTION.md section 3 and 4, as the browser reports them once resolved.
DURATIONS = {"0s", "0.16s", "0.52s", "0.9s"}
CURVES = {"cubic-bezier(0.22, 1, 0.36, 1)", "ease-in-out"}
LOOP_DURATIONS = {"1.6s", "1.1s", "0.85s"}  # live dot, thinking dots, typing cursor


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1]
    await asyncio.sleep(0.3)
    path = LIB_FILES.get(name)
    if path:
        await route.fulfill(path=path, content_type="text/css" if name.endswith(".css") else "application/javascript")
    else:
        await route.abort()


async def new_context(browser, **kw):
    ctx = await browser.new_context(**kw)
    if HAVE_LIBS:
        await ctx.route("https://unpkg.com/**", route_lib)
        await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    return ctx


# Every element and its ::before/::after, with the transition and animation
# the browser actually resolved. Leaflet's own elements are excluded: its
# zoom stays at 250ms on purpose (MOTION.md section 4).
SCAN_JS = """() => {
  const out = [];
  const els = [document.documentElement, ...document.querySelectorAll('*')];
  for (const el of els) {
    if (el.closest && el.closest('.leaflet-container')) continue;
    for (const pseudo of [null, '::before', '::after']) {
      const cs = getComputedStyle(el, pseudo);
      const klass = (el.getAttribute && el.getAttribute('class')) || '';  // SVG elements too
      const label = (el.id ? '#' + el.id : (klass ? '.' + klass.trim().split(/\\s+/)[0] : el.nodeName)) + (pseudo || '');
      out.push({ label, cls: klass, tp: cs.transitionProperty, td: cs.transitionDuration, tf: cs.transitionTimingFunction,
                 an: cs.animationName, ad: cs.animationDuration, af: cs.animationTimingFunction, inline: el.getAttribute('style') || '' });
    }
  }
  return out;
}"""


def split(v):
    # Split a computed list on top-level commas only - cubic-bezier() has its own.
    parts, depth, cur = [], 0, ""
    for ch in v:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if ch == "," and depth == 0:
            parts.append(cur.strip()); cur = ""
        else:
            cur += ch
    parts.append(cur.strip())
    return parts


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        if not HAVE_LIBS:
            print("note: MOTION_TEST_LIBS not set - Leaflet and Chart.js are unavailable, layout-shift checks run without the library delay")

        # ---------------- tokens ----------------
        ctx = await new_context(browser, viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()
        await page.goto(BASE + "/"); await page.wait_for_timeout(1500)
        tokens = await page.evaluate("""() => { const cs = getComputedStyle(document.documentElement);
            return ['--motion-fast','--motion-base','--motion-slow','--motion-stagger','--ease-out','--ease-in-out','--lift','--rise-sm','--rise-lg']
              .map(t => t + '=' + cs.getPropertyValue(t).trim()); }""")
        record("the motion tokens hold MOTION.md's values",
               tokens == ["--motion-fast=160ms", "--motion-base=520ms", "--motion-slow=900ms", "--motion-stagger=70ms",
                          "--ease-out=cubic-bezier(0.22, 1, 0.36, 1)", "--ease-in-out=ease-in-out",
                          "--lift=2px", "--rise-sm=6px", "--rise-lg=18px"], tokens)

        # ---------------- rules 1-2 and sections 3-4, on every element ----------------
        rows = []
        for tab in ("dashboard", "chat", "about"):
            await page.evaluate(f"switchTab('{tab}')"); await page.wait_for_timeout(300)
            rows += await page.evaluate(SCAN_JS)

        bad_all, bad_dur, bad_curve, bad_prop, bad_anim = set(), set(), set(), set(), set()
        for r in rows:
            durs = split(r["td"]); props = split(r["tp"]); curves = split(r["tf"])
            live = [i for i, d in enumerate(durs) if d != "0s"]
            if not live:
                continue
            if "all" in props:
                bad_all.add(r["label"])
            for i in live:
                d = durs[i]; prop = props[i % len(props)]; curve = curves[i % len(curves)]
                if r["label"].startswith(".lights-out-progress"):
                    continue  # the countdown bar: linear, set from JS (decision D)
                if d not in DURATIONS:
                    bad_dur.add(f"{r['label']} {prop} {d}")
                if curve not in CURVES:
                    bad_curve.add(f"{r['label']} {prop} {curve}")
                allowed = {"transform", "opacity"}
                if "xsection-body" in r["cls"].split():
                    allowed.add("grid-template-rows")  # decision A (matched by class: many panels also carry an id)
                if "ds-intro-arrow-line" in r["cls"]:
                    allowed.add("stroke-dashoffset")  # the intro arrow draws itself (MOTION.md section 14, like decision M)
                if prop not in allowed:
                    bad_prop.add(f"{r['label']} {prop}")
            if r["an"] != "none":
                for name, d, curve in zip(split(r["an"]), split(r["ad"]), split(r["af"])):
                    ok_d = d in DURATIONS or d in LOOP_DURATIONS
                    ok_c = curve in CURVES or (name == "tw-blink" and curve == "step-end")  # decision D
                    if not (ok_d and ok_c):
                        bad_anim.add(f"{r['label']} {name} {d} {curve}")

        record("rule 1: nothing uses transition: all", not bad_all, sorted(bad_all)[:6])
        record("section 3: every transition uses fast, base or slow", not bad_dur, sorted(bad_dur)[:6])
        record("section 4: every transition uses one of the two curves", not bad_curve, sorted(bad_curve)[:6])
        record("rule 2: only transform and opacity animate (plus the panels, decision A)", not bad_prop, sorted(bad_prop)[:6])
        record("keyframe animations use the scale, the loop rhythms, or the cursor's step-end", not bad_anim, sorted(bad_anim)[:6])

        # ---------------- decision C, rule 2 specifics ----------------
        await page.evaluate("switchTab('dashboard')"); await page.wait_for_timeout(200)
        intro = await page.evaluate("getComputedStyle(document.querySelector('.intro-text')).filter")
        record("decision C: the intro line has no blur", intro == "none", intro)
        lids = await page.evaluate("""() => { const a = document.querySelector('.site-header .avatar');
            const s = getComputedStyle(a, '::before'); return {h: s.height, tp: s.transitionProperty}; }""")
        record("the eyelids blink by scaling, at a fixed height", lids["tp"] == "transform" and lids["h"] != "0px", lids)

        # ---------------- the cursor glow moves with transform ----------------
        await page.mouse.move(700, 400); await page.wait_for_timeout(120)
        await page.mouse.move(720, 420); await page.wait_for_timeout(120)
        glow = await page.evaluate("({left: glow.style.left, top: glow.style.top, t: glow.style.transform})")
        record("the cursor glow follows with transform, never left/top",
               glow["left"] == "" and glow["top"] == "" and "translate3d(720px, 420px" in glow["t"], glow)

        # ---------------- decision G: press feedback ----------------
        box = await page.locator('.tab-btn[data-tab="about"]').bounding_box()
        await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        await page.mouse.down(); await page.wait_for_timeout(260)
        pressed = await page.evaluate("getComputedStyle(document.querySelector('.tab-btn[data-tab=\"about\"]')).transform")
        await page.mouse.up(); await page.wait_for_timeout(260)
        released = await page.evaluate("getComputedStyle(document.querySelector('.tab-btn[data-tab=\"about\"]')).transform")
        record("decision G: a pressed control dips to 97%", pressed.startswith("matrix(0.97, 0, 0, 0.97"), pressed)
        record("decision G: it returns to full size on release", released in ("none", "matrix(1, 0, 0, 1, 0, 0)"), released)
        inline_link = await page.evaluate("""() => { const b = document.querySelector('.about-link-internal');
            return b ? getComputedStyle(b).display : 'absent'; }""")
        record("links inside sentences are excluded from the press scale",
               await page.evaluate("""() => { const r = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules] } catch (e) { return [] } });
                  return r.some(x => x.selectorText && x.selectorText.includes(':not(.about-link-internal)')); }"""), inline_link)

        # ---------------- decision B: the theme fades, and input stays live ----------------
        await page.evaluate("switchTab('dashboard')"); await page.evaluate("window.scrollTo(0, 0)"); await page.wait_for_timeout(300)
        before = await page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()")
        theme0 = await page.evaluate("document.documentElement.dataset.theme")
        await page.click('#tab-dashboard .site-header .avatar-wrap'); await page.wait_for_timeout(240)
        mid = await page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()")
        await page.wait_for_timeout(600)
        after = await page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()")
        record("decision B: surfaces pass through in-between colours while the theme switches",
               mid not in (before, after) and before != after, f"{before} -> {mid} -> {after}")
        fading_cleared = await page.evaluate("!document.documentElement.classList.contains('theme-fading')")
        record("the fade class is removed once the fade has finished", fading_cleared)
        await page.click('#tab-dashboard .site-header .avatar-wrap'); await page.wait_for_timeout(120)
        await page.click('#tab-dashboard .site-header .avatar-wrap'); await page.wait_for_timeout(900)
        theme_end = await page.evaluate("document.documentElement.dataset.theme")
        record("taps during a fade still land (two taps mid-fade = two switches)", theme_end != theme0, f"{theme0} -> {theme_end}")
        await ctx.close()

        # ---------------- section 3: the reveal stagger is even ----------------
        ctx = await new_context(browser, viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()
        await page.goto(BASE + "/"); await page.wait_for_timeout(1500)
        # Section 10: a list (the origins) cascades, one line every 450ms.
        # Measured in the page: the first frame on which each origin's name
        # starts sliding up out of its mask.
        await page.evaluate("""() => { window.__seen = {}; const t0 = performance.now();
            const tick = () => { document.querySelectorAll('#dsWhereFrom .ds-origin').forEach((s, i) => {
                const m = s.querySelector('.ds-origin-name .ds-mask-in'); const t = m && m.style.transform;
                if (window.__seen[i] == null && t && /translateY\(([\d.]+)%\)/.test(t) && +RegExp.$1 < 100) window.__seen[i] = performance.now() - t0; });
              if (performance.now() - t0 < 3500) requestAnimationFrame(tick); };
            requestAnimationFrame(tick);
            document.getElementById('dsWhereFrom').scrollIntoView({block: 'start'}); }""")
        await page.wait_for_timeout(3700)
        seen = await page.evaluate("window.__seen")
        times = [seen[k] for k in sorted(seen, key=int)][:3]
        gaps = [round(times[i + 1] - times[i]) for i in range(len(times) - 1)]
        record("section 10: list items cascade about 450ms apart",
               len(gaps) >= 1 and all(380 <= g <= 580 for g in gaps), gaps)
        await ctx.close()

        # ---------------- section 8: reduced motion ----------------
        for tab in ("/", "/#chat", "/#about"):
            ctx = await new_context(browser, viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            page = await ctx.new_page()
            await page.goto(BASE + tab); await page.wait_for_timeout(2500)
            running = await page.evaluate("""() => document.getAnimations().filter(a => a.playState === 'running')
                .map(a => (a.animationName || 'js') + ' on ' + ((a.effect && a.effect.target && a.effect.target.className) || '?').toString().split(' ')[0])""")
            record(f"section 8 {tab}: nothing is moving once the page has loaded", running == [], running)
            if tab == "/":
                charts = await page.evaluate("window.Chart ? Chart.defaults.animation : 'no Chart.js'")
                record("section 8: charts appear already drawn", charts is False or charts == "no Chart.js", charts)
                await page.mouse.move(600, 300); await page.wait_for_timeout(120); await page.mouse.move(640, 320); await page.wait_for_timeout(150)
                still = await page.evaluate("""() => ({ glow: glow.style.transform,
                    tilt: [...document.querySelectorAll('.tilt-target')].map(e => e.style.transform).filter(Boolean) })""")
                record("section 8: the glow and the tilt don't follow the pointer",
                       still["glow"] == "" and still["tilt"] == [], still)
                box = await page.locator('.tab-btn[data-tab="about"]').bounding_box()
                await page.mouse.move(box["x"] + 10, box["y"] + 10); await page.mouse.down(); await page.wait_for_timeout(200)
                t = await page.evaluate("getComputedStyle(document.querySelector('.tab-btn[data-tab=\"about\"]')).transform")
                await page.mouse.up()
                record("section 8: a press shows no scale", t in ("none", "matrix(1, 0, 0, 1, 0, 0)"), t)
            await ctx.close()

        # ---------------- section 7 / rule 5: nothing jumps after first paint ----------------
        cls_js = """() => new Promise(res => { let cls = 0;
          new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; })
            .observe({type: 'layout-shift', buffered: true});
          setTimeout(() => res(cls), 3500); })"""
        for tab in ("/", "/#chat", "/#about"):
            for w, h in ((1440, 900), (1024, 768), (390, 844), (360, 800)):
                ctx = await new_context(browser, viewport={"width": w, "height": h})
                page = await ctx.new_page()
                await page.goto(BASE + tab)
                cls = await page.evaluate(cls_js)
                record(f"section 7 {tab} {w}px: layout shift stays in Google's 'good' range (<= 0.1)", cls <= 0.1, f"{cls:.3f}")
                await ctx.close()

        ctx = await new_context(browser, viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()
        await page.goto(BASE + "/#chat"); await page.wait_for_timeout(200)
        first = await page.evaluate("""() => ({ chatVisible: getComputedStyle(document.getElementById('tab-chat')).display !== 'none',
            dashVisible: getComputedStyle(document.getElementById('tab-dashboard')).display !== 'none',
            hint: document.documentElement.hasAttribute('data-initial-tab') })""")
        record("opening /#chat shows only the Chat tab, and the head hint is cleared",
               first == {"chatVisible": True, "dashVisible": False, "hint": False}, first)
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
