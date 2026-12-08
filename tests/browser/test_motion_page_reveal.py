# Batch 6b: the page-load reveal and the UNHCR story's scroll reveal,
# checked against MOTION.md sections 3, 7 and 8 and rule 5.
#
# Every Element.animate() call is recorded from the very start of the page,
# so the choreography is read from what the page actually asked for - not
# from timing guesses. The first frame is checked too: content must start at
# its starting point, never appear finished and then vanish.
#
# Run with the dev server on 127.0.0.1:8099. Set MOTION_TEST_LIBS (see
# test_motion_foundation.py) to load Leaflet and Chart.js with a realistic delay.
import asyncio
import os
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
HAVE_LIBS = bool(LIBS) and all(os.path.exists(p) for p in LIB_FILES.values())
EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

# Records every animate() call, and what the first frame looked like.
RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const label = this.id ? '#' + this.id : (this.className && this.className.toString ? '.' + this.className.toString().trim().split(/\\s+/)[0] : this.nodeName);
    window.__anims.push({ label, frames: JSON.stringify(frames), delay: opts && opts.delay, duration: opts && opts.duration, easing: opts && opts.easing });
    return orig.apply(this, arguments);
  };
  requestAnimationFrame(() => {
    const op = s => { const e = document.querySelector(s); return e ? +getComputedStyle(e).opacity : null; };
    window.__firstFrame = {
      title: op('.tab-panel.active .header-text h1'),
      intro: op('.tab-panel.active .intro-rotator'),
      question: op('#question'),
      askBtn: op('#askBtn'),
    };
  });
})();
"""


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


# Round 4 (MOTION.md section 17): figures play inside centred screens, one
# after another, with the scroll. This puts the screen holding `sel` at
# progress f (0 to 1) and waits for the eased progress to arrive.
SCREEN_AT = """async ([sel, f]) => {
  const el = document.querySelector(sel);
  const s = ScrollScenes.screens().find(x => x.el.contains(el));
  if (!s) return false;
  window.scrollTo({ top: Math.round(s.el.getBoundingClientRect().top + scrollY - s.top + s.run * f), behavior: 'instant' });
  for (let k = 0; k < 240; k++) { await new Promise(r => requestAnimationFrame(r)); if (s.sp !== null && Math.abs(s.sp - f) < 1e-9 && k > 4) break; }
  await new Promise(r => setTimeout(r, 80));
  return true;
}"""
# The figures of the screen holding `sel`, in order, with their opacity.
SCREEN_FIGS = """(sel) => { const el = document.querySelector(sel);
  const s = ScrollScenes.screens().find(x => x.el.contains(el));
  return [...s.stage.querySelectorAll('.ds-fig')].map(x => ({ o: +getComputedStyle(x).opacity, pending: x.hasAttribute('data-ds-pending') })); }"""


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1]
    await asyncio.sleep(0.3)
    path = LIB_FILES.get(name)
    if path:
        await route.fulfill(path=path, content_type="text/css" if name.endswith(".css") else "application/javascript")
    else:
        await route.abort()


async def open_page(browser, path, block=None, **kw):
    ctx = await browser.new_context(**kw)
    if HAVE_LIBS:
        await ctx.route("https://unpkg.com/**", route_lib)
        await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    if block:
        await ctx.route(f"**/{block}", lambda r: r.abort())
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + path)
    await page.wait_for_timeout(1600)
    return ctx, page


def by_label(anims, prefix):
    return [a for a in anims if a["label"].startswith(prefix)]


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- Dashboard, the first impression ----------------
        ctx, page = await open_page(browser, "/", viewport={"width": 1440, "height": 900})
        anims = await page.evaluate("window.__anims")
        first = await page.evaluate("window.__firstFrame")
        portrait = by_label(anims, ".avatar-wrap")
        intro = by_label(anims, ".intro-rotator")
        title = [a for a in anims if a["label"] == "H1"]
        record("header: portrait at 0ms, fading only (its tilt owns its transform)",
               len(portrait) == 1 and portrait[0]["delay"] == 0 and "transform" not in portrait[0]["frames"], portrait)
        record("header: 'Hello world' line at 70ms, rising 6px",
               len(intro) == 1 and intro[0]["delay"] == 70 and "translateY(6px)" in intro[0]["frames"], intro)
        record("header: title at 140ms", len(title) == 1 and title[0]["delay"] == 140, title)
        content = [a for a in anims if a["delay"] in (210, 280, 350)]
        record("content: first-screen blocks arrive at 210, 280, then 350ms",
               {a["delay"] for a in content} >= {210, 280} and all("translateY(18px)" in a["frames"] for a in content),
               [(a["label"], a["delay"]) for a in content])
        page_load = portrait + intro + title + content
        record("every load animation lasts --motion-base on --ease-out",
               all(a["duration"] == 520 and a["easing"] == EASE for a in page_load),
               {(a["duration"], a["easing"]) for a in page_load})
        record("nothing on the first screen starts later than 350ms (settled by 870ms)",
               max(a["delay"] for a in page_load) <= 350, max(a["delay"] for a in page_load))
        record("first frame: the title starts at its starting point, not finished",
               first["title"] is not None and first["title"] < 0.05, first)
        settled = await page.evaluate("""() => ({ running: document.querySelectorAll('[data-page-revealed]').length &&
            [...document.querySelectorAll('[data-page-revealed]')].flatMap(e => e.getAnimations()).length,
            opacities: [...document.querySelectorAll('[data-page-revealed]')].map(e => +getComputedStyle(e).opacity) })""")
        record("after the reveal, everything holds still at full opacity",
               settled["running"] == 0 and all(o == 1 for o in settled["opacities"]), settled)

        # ---------------- the Dashboard story: scroll reveal (audit item 5) ----------------
        story = await page.evaluate("""() => { const b = [...document.querySelectorAll('#tab-dashboard [data-ds-reveal]')];
            const below = b.filter(x => x.getBoundingClientRect().top > innerHeight);
            return { total: b.length, pendingBelow: below.filter(x => x.hasAttribute('data-ds-pending')).length,
                     // hidden: invisible, or (a line reveal) behind its masks
                     hiddenBelow: below.filter(x => getComputedStyle(x).opacity === '0' ||
                       [...x.querySelectorAll('.ds-mask-in')].some(m => getComputedStyle(m).transform !== 'none')).length, below: below.length,
                     pendingOnScreen: b.filter(x => x.getBoundingClientRect().top < innerHeight && x.hasAttribute('data-ds-pending')).length }; }""")
        # Round 3 (MOTION.md section 15): blocks just below the fold are
        # already at their starting point, driven by the scroll.
        for _ in range(2):
            await page.evaluate("window.scrollBy(0, document.getElementById('dsMostNeverLeave').getBoundingClientRect().top - innerHeight * 1.05)")
            await page.wait_for_timeout(400)
        ahead = await page.evaluate("""() => [...document.querySelectorAll('#tab-dashboard [data-ds-reveal]')]
            .filter(x => { const t = x.getBoundingClientRect().top; return t > innerHeight * 1.02 && t < innerHeight * 1.2; })
            .map(x => [x, ...x.children].some(k => k.style.opacity !== '' && +k.style.opacity < 0.5))""")
        record("item 5: story blocks just below the fold wait at their start, for the scroll", len(ahead) > 0 and all(ahead), ahead)
        record("item 5: no story block on the first screen is left waiting", story["pendingOnScreen"] == 0, story)
        # Round 4 (MOTION.md section 17): a screen's blocks come in one after
        # another with the scroll; at its hold, every one is in, in full.
        await page.evaluate(SCREEN_AT, ['#dsDelivers .ds-fig', 0.9])
        revealed = await page.evaluate(SCREEN_FIGS, '#dsDelivers .ds-fig')
        record("item 5: blocks reveal as they scroll into view",
               revealed and all(a["o"] == 1 and not a["pending"] for a in revealed), revealed)
        await ctx.close()

        # ---------------- Chat: MOTION.md section 7, shot by shot ----------------
        ctx, page = await open_page(browser, "/#chat", viewport={"width": 1440, "height": 900})
        anims = await page.evaluate("window.__anims")
        first = await page.evaluate("window.__firstFrame")
        delay_of = lambda prefix: sorted(a["delay"] for a in by_label(anims, prefix))
        record("chat: the intro at 140ms, with the title", delay_of(".cb-intro") == [140], delay_of(".cb-intro"))
        # Question first (MOTION.md section 12, updated December 2026): the
        # source switch straight under the conversation at 210ms, Recently
        # asked at 280ms, the live count and anything else at 350ms.
        record("chat: the source switch at 210ms", delay_of("#chatSourceSelector") == [210], delay_of("#chatSourceSelector"))
        record("chat: Recently asked at 280ms", delay_of(".chat-boards-row") in ([280], []), delay_of(".chat-boards-row"))
        below = delay_of(".chat-top-status") + delay_of(".cb-actions")
        record("chat: the live count and anything below it on the first screen at 350ms", set(below) <= {350}, below)
        ask = [a for a in anims if a["label"] in (".input-box", "#question", "#askBtn")]
        record("chat: the Ask box never animates", ask == [], ask)
        record("chat: the question box and thread are never animated",
               not [a for a in anims if a["label"] in ("#question", "#askBtn", "#chatThread", ".input-box")], [a["label"] for a in anims])
        record("chat: the question box is fully visible and usable in the first frame",
               first["question"] == 1 and first["askBtn"] == 1, first)
        await ctx.close()

        # ---------------- About ----------------
        ctx, page = await open_page(browser, "/#about", viewport={"width": 390, "height": 844})
        anims = await page.evaluate("window.__anims")
        delays = sorted(a["delay"] for a in anims if a["delay"] in (210, 280, 350))
        record("about (phone): content arrives in the same steps", delays[:1] == [210] and set(delays) <= {210, 280, 350}, delays)
        await ctx.close()

        # ---------------- reduced motion: a plain fade, no rise, no stagger (decision E) ----------------
        ctx, page = await open_page(browser, "/", viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        anims = await page.evaluate("window.__anims")
        record("reduced motion: the first screen only fades - no rise, no stagger, --motion-fast",
               anims and all("transform" not in a["frames"] and a["delay"] == 0 and a["duration"] == 160 for a in anims),
               [(a["label"], a["delay"], a["duration"]) for a in anims][:5])
        offset = await page.evaluate("[...document.querySelectorAll('[data-ds-pending]')].filter(e => getComputedStyle(e).transform !== 'none').length")
        record("reduced motion: no story block is ever moved into place (it may only fade, section 10)", offset == 0, offset)
        await ctx.close()

        # ---------------- rule 5: if the reveal script fails, nothing is hidden ----------------
        ctx, page = await open_page(browser, "/", block="page-reveal.js", viewport={"width": 1440, "height": 900})
        first = await page.evaluate("window.__firstFrame")
        record("rule 5: without page-reveal.js, the title is visible from the first frame",
               first["title"] == 1, first)
        after = await page.evaluate("""() => [...document.querySelectorAll('#tab-dashboard [data-ds-reveal]')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight * 0.85 && r.bottom > 0; })
            .map(x => +getComputedStyle(x).opacity)""")
        record("rule 5: without page-reveal.js, first-screen story blocks still appear",
               all(o == 1 for o in after), after)
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
