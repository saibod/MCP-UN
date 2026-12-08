"""Round 4, step 4: the end of the page, the same on the Dashboard and on About.

One component (static/js/end-face.js): Saber's portrait follows the pointer;
at the very end of the page a bubble pops in with a small bounce and says
"Wow, you made it to the end! That was a lot of scrolling."; scrolling back
up hides it. On the Dashboard it sits in the middle of the page. Under
reduced motion nothing moves: the bubble just appears.

Run it with the local server on port 8099:
    python3 tests/browser/test_end_face.py
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
LINE = "Wow, you made it to the end! That was a lot of scrolling."
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {
    "leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js",
    "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
    "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js",
}
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]
    path = LIB_FILES.get(name)
    if not path or not os.path.exists(path):
        return await route.abort()
    with open(path, "rb") as f:
        await route.fulfill(body=f.read(), content_type="text/css" if name.endswith(".css") else "application/javascript")


async def open_page(browser, path, **kw):
    ctx = await browser.new_context(**({"viewport": {"width": 1440, "height": 900}} | kw))
    await ctx.route("https://unpkg.com/**", route_lib)
    await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
    page = await ctx.new_page()
    await page.goto(BASE + path)
    await page.wait_for_timeout(1500)
    return ctx, page

TO_END = "window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })"
STATE = """(id) => {
  const b = document.getElementById(id), f = b.closest('.sb-endface'), img = f.querySelector('.sb-endface-img');
  const br = b.getBoundingClientRect(), fr = img.getBoundingClientRect(), cs = getComputedStyle(b);
  return { shown: b.classList.contains('is-shown'), text: b.textContent, opacity: cs.opacity,
    anims: b.getAnimations().map(a => [a.animationName, a.effect.getTiming().duration]),
    bubbleMid: (br.left + br.right) / 2, faceMid: (fr.left + fr.right) / 2, vw: innerWidth,
    above: br.bottom <= fr.top, src: img.getAttribute('src'), inView: fr.top >= 0 && fr.bottom <= innerHeight };
}"""
SHAPE = """(id) => { const f = document.getElementById(id);
  const walk = el => [el.tagName, [...el.classList].sort().join(' '), [...el.children].map(walk)];
  return JSON.stringify(walk(f)); }"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------- the Dashboard ----------
        ctx, page = await open_page(browser, "/")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        same = await page.evaluate(f"[({SHAPE})('dsEndFace'), ({SHAPE})('abEndFace')]")
        record("one component: the Dashboard's end face has the same parts as About's", same[0] == same[1], same)
        await page.evaluate(TO_END); await page.wait_for_timeout(250)
        st = await page.evaluate(STATE, "dsEndBubble")
        record("Dashboard: at the very end the bubble pops in with Saber's line", st["shown"] and st["text"] == LINE, (st["shown"], st["text"]))
        record("Dashboard: the pop is the small bounce over --motion-base (520ms)",
               any(n == "sb-pop-c" and d == 520 for n, d in st["anims"]), st["anims"])
        await page.wait_for_timeout(700)
        st = await page.evaluate(STATE, "dsEndBubble")
        record("Dashboard: face and bubble are centred, the bubble above the face, all in view",
               abs(st["bubbleMid"] - st["faceMid"]) < 2 and abs(st["faceMid"] - st["vw"] / 2) < 24 and st["above"] and st["inView"] and st["opacity"] == "1", st)
        src0 = st["src"]
        box = await page.evaluate("(() => { const r = document.getElementById('dsEndImg').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        await page.mouse.move(5, 5); await page.wait_for_timeout(120)
        await page.mouse.move(box[0] - 300, box[1] - 200, steps=4); await page.wait_for_timeout(600)
        src1 = await page.evaluate("document.getElementById('dsEndImg').getAttribute('src')")
        await page.mouse.move(box[0] + box[2] + 400, box[1] + box[3] + 150, steps=4); await page.wait_for_timeout(600)
        src2 = await page.evaluate("document.getElementById('dsEndImg').getAttribute('src')")
        record("Dashboard: the portrait follows the pointer", src1 != src0 and src2 != src1 and "gaze_" in src2, (src0, src1, src2))
        await page.evaluate("window.scrollBy({ top: -innerHeight, behavior: 'instant' })"); await page.wait_for_timeout(400)
        st = await page.evaluate(STATE, "dsEndBubble")
        record("Dashboard: scrolling back up hides the bubble", not st["shown"])
        await page.evaluate("location.hash = '#about'"); await page.wait_for_timeout(900)
        await page.evaluate(TO_END); await page.wait_for_timeout(400)
        both = await page.evaluate("[document.getElementById('abEndBubble').classList.contains('is-shown'), document.getElementById('dsEndBubble').classList.contains('is-shown')]")
        record("About: the same bubble at its own end; the Dashboard's stays hidden while About is shown", both == [True, False], both)
        record("no page errors", not errors, errors[:3])
        await ctx.close()

        # ---------- phone ----------
        ctx, page = await open_page(browser, "/", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        await page.evaluate(TO_END); await page.wait_for_timeout(900)
        st = await page.evaluate(STATE, "dsEndBubble")
        bub = await page.evaluate("(() => { const r = document.getElementById('dsEndBubble').getBoundingClientRect(); return [r.left, r.right]; })()")
        record("phone: the bubble shows, centred, inside the screen", st["shown"] and abs(st["bubbleMid"] - st["faceMid"]) < 2 and bub[0] >= 0 and bub[1] <= 390, (st["shown"], bub))
        await ctx.close()

        # ---------- reduced motion ----------
        ctx, page = await open_page(browser, "/", reduced_motion="reduce")
        await page.evaluate(TO_END); await page.wait_for_timeout(300)
        st = await page.evaluate(STATE, "dsEndBubble")
        tr = await page.evaluate("getComputedStyle(document.getElementById('dsEndBubble')).transitionDuration")
        record("reduced motion: the bubble simply appears, centred (no bounce, no fade)",
               st["shown"] and not st["anims"] and tr == "0s" and st["opacity"] == "1" and abs(st["bubbleMid"] - st["faceMid"]) < 2, (st, tr))
        await ctx.close()
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
