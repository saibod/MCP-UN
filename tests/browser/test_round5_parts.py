"""Round 5, Parts C to F, in the browser (the curtain, the end block, the hero,
the Journey's places, the Chat). One file, five groups, each printed as
test_curtain / test_end_block / test_hero / test_journey_places / test_chat.
Run with the local server on port 8099.
"""
import asyncio, json, math, os, re, sys
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8099")
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {"leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js", "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
             "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"}
HEAD = "Want to know more?"
TEXT = "Message me. I could yap the whole day about technology. Feel free to shoot a message and let's grab a digital or physical tea."
results = []


def record(group, name, ok, detail=""):
    results.append((group, name, ok))
    print(("PASS " if ok else "FAIL ") + f"[{group}] {name}" + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]; path = LIB_FILES.get(name)
    if not path or not os.path.exists(path): return await route.abort()
    await route.fulfill(body=open(path, "rb").read(), content_type="text/css" if name.endswith(".css") else "application/javascript")


async def open_page(b, path, **kw):
    ctx = await b.new_context(**({"viewport": {"width": 1440, "height": 900}} | kw))
    await ctx.route("https://unpkg.com/**", route_lib); await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*cartocdn.com/**", lambda r: r.abort())
    page = await ctx.new_page(); await page.goto(BASE + path); await page.wait_for_timeout(1500)
    return ctx, page

JAT = """async (at) => {
  const t = document.getElementById('abJourney'), s = t.__screen;
  const y = t.getBoundingClientRect().top + scrollY - s.top + s.run * at;
  s.instant = true; window.scrollTo({ top: Math.round(y), behavior: 'instant' });
  for (let k = 0; k < 120; k++) { await new Promise(r => requestAnimationFrame(r)); }
  const tr = document.querySelector('#abJourneyMap .ab-plane').getAttribute('transform');
  const m = tr.match(/translate\\(([-\\d.]+)[ ,]+([-\\d.]+)\\)/);
  return { plane: [+m[1], +m[2]], vb: document.querySelector('#abJourneyMap svg').getAttribute('viewBox') };
}"""


async def curtain(b):
    G = "test_curtain"
    for rm in ("no-preference", "reduce"):
        ctx, page = await open_page(b, "/#about", reduced_motion=rm)
        imgs = []
        page.on("request", lambda r: imgs.append(r.url) if "pipeline.svg" in r.url else None)
        st = await page.evaluate("""() => { const c = document.getElementById('abCurtain'), btn = c.querySelector('.cu-btn'), body = c.querySelector('.cu-body');
          return { exp: btn.getAttribute('aria-expanded'), inert: body.hasAttribute('inert'), h: Math.round(body.getBoundingClientRect().height),
                   mounted: c.querySelector('.cu-content').children.length, title: c.querySelector('.cu-title').textContent,
                   inSec1: !!c.closest('#abMission') }; }""")
        if rm == "no-preference":
            record(G, "closed by default inside section 1, nothing loaded yet, content not focusable",
                   st == {"exp": "false", "inert": True, "h": 0, "mounted": 0, "title": "How does it work? Behind the curtain", "inSec1": True} and not imgs, (st, imgs))
        await page.click("#abCurtain .cu-btn")
        await page.wait_for_timeout(1000 if rm != "reduce" else 400)
        o = await page.evaluate("""() => { const c = document.getElementById('abCurtain');
          return { exp: c.querySelector('.cu-btn').getAttribute('aria-expanded'), revealed: c.classList.contains('is-revealed'),
                   parts: [...c.querySelectorAll('.cu-part h4')].map(h => h.textContent), svg: !!c.querySelector('#cuPipeline svg'),
                   drapes: c.querySelectorAll('.cu-drape, .cu-rail, .cu-door-frame, .cu-door-leaf').length,
                   doors: [...c.querySelectorAll('.cu-door')].map(d => d.textContent.slice(0, 20)),
                   op: +getComputedStyle(c.querySelector('.cu-content')).opacity, text: c.querySelector('.cu-content').textContent }; }""")
        record(G, f"{rm}: the + opens it plainly (no curtains, no door drawings) and shows the six parts from the README",
               o["exp"] == "true" and o["revealed"] and len(o["parts"]) == 6 and o["svg"] and o["drapes"] == 0 and o["op"] == 1, {k: o[k] for k in ("exp", "revealed", "parts", "svg", "drapes", "op")})
        record(G, f"{rm}: the three doors are a plain readable list", len(o["doors"]) == 3 and "the cache" in o["doors"][0], o["doors"])
        record(G, f"{rm}: the model names match the code (Kimi K2.6 the fast lane, Kimi K3.1 Pro the deeper model)",
               "Kimi K2.6" in o["text"] and "thinking switched off" in o["text"] and "deeper model (Kimi K3.1 Pro)" in o["text"])
        record(G, f"{rm}: the locked door says 403 Forbidden; 15 tools in six families",
               "403 Forbidden" in o["text"] and "15 things" in o["text"] and await page.evaluate("document.querySelectorAll('#abCurtain .cu-tab').length") == 6
               and await page.evaluate("document.querySelectorAll('#abCurtain .cu-tool').length") == 15)
        await page.click("#abCurtain .cu-btn"); await page.wait_for_timeout(1200)
        c = await page.evaluate("""() => { const c = document.getElementById('abCurtain'), body = c.querySelector('.cu-body');
          return [c.querySelector('.cu-btn').getAttribute('aria-expanded'), body.hasAttribute('inert'), Math.round(body.getBoundingClientRect().height)]; }""")
        record(G, f"{rm}: closing hides it again (collapsed, not focusable)", c == ["false", True, 0], c)
        await ctx.close()


async def end_block(b):
    G = "test_end_block"
    for path, pre in (("/", "dsEnd"), ("/#about", "abEnd")):
        for rm in ("no-preference", "reduce"):
            ctx, page = await open_page(b, path, reduced_motion=rm)
            await page.evaluate("window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })")
            await page.wait_for_timeout(6000 if rm != "reduce" else 600)
            st = await page.evaluate(f"""() => {{ const b = document.getElementById('{pre}Block'), t = b.querySelectorAll('.eb-typed');
              const op = s => +getComputedStyle(b.querySelector(s)).opacity;
              return {{ head: t[0].textContent, text: t[1].textContent, typing: b.classList.contains('is-typing'),
                       caret: getComputedStyle(b.querySelector('.eb-caret')).opacity, steam: op('.eb-m-steam'), whisk: op('.eb-m-whisk'), foam: op('.eb-m-foam'),
                       bubble: document.getElementById('{pre}Bubble').classList.contains('is-shown'),
                       msg: b.querySelector('.eb-cta a').getAttribute('href'), msgText: b.querySelector('.eb-cta a').textContent,
                       left: b.querySelector('.eb-left .sb-endface') && b.querySelector('.eb-left .eb-matcha') ? true : false }}; }}""")
            where = "Dashboard" if path == "/" else "About"
            record(G, f"{where} {rm}: the typed text is exactly right and the caret is gone at the end",
                   st["head"] == HEAD and st["text"] == TEXT and not st["typing"] and st["caret"] == "0", (st["head"], st["text"][:40], st["typing"], st["caret"]))
            record(G, f"{where} {rm}: the matcha reaches its final frame (served: foam, steam; no whisk)",
                   abs(st["steam"] - 0.7) < 0.05 and st["whisk"] == 0 and st["foam"] == 1, (st["steam"], st["whisk"], st["foam"]))
            record(G, f"{where} {rm}: portrait, bubble and matcha on the left; 'Message me' is the email link",
                   st["bubble"] and st["left"] and st["msgText"] == "Message me" and st["msg"].startswith("mailto:"), st)
            await ctx.close()
    ctx, page = await open_page(b, "/#about")
    gone = await page.evaluate("document.getElementById('tab-about').textContent.includes('Want the longer version?')")
    record(G, "About: the end block replaces 'Want the longer version?'", not gone)
    await ctx.close()


async def hero(b):
    G = "test_hero"
    for scheme in ("dark", "light"):
        ctx, page = await open_page(b, "/", color_scheme=scheme)
        col = await page.evaluate("[getComputedStyle(document.querySelector('#dashStory .ds-tl-final')).color, getComputedStyle(document.body).color, getComputedStyle(document.querySelector('#dashStory .ds-tl-final')).fontFamily]")
        record(G, f"{scheme}: 117.8 million is the normal text colour, in Doto", col[0] == col[1] and "Doto" in col[2], col)
        await ctx.close()
    ctx, page = await open_page(b, "/")
    state = """async (f) => { const t = document.querySelector('#dashStory .ds-tl-track'), r = t.getBoundingClientRect();
      window.scrollTo({ top: Math.round(r.bottom + scrollY - innerHeight + innerHeight * f), behavior: 'instant' });
      for (let k = 0; k < 30; k++) await new Promise(r => requestAnimationFrame(r));
      const c = document.querySelector('.ds-crowd-canvas'), n = document.querySelector('#dashStory .ds-tl-final');
      return { people: c ? +c.dataset.people : -1, canvas: c ? getComputedStyle(c).opacity : null, text: n.style.color, label: n.getAttribute('aria-label') }; }"""
    a = await page.evaluate(state, 0.0); m = await page.evaluate(state, 0.3); z = await page.evaluate(state, 0.65); back = await page.evaluate(state, 0.0)
    record(G, "the people fade as you scroll down (fewer and fewer)", a["people"] > 100 and m["people"] < a["people"] and z["people"] < m["people"], (a["people"], m["people"], z["people"]))
    record(G, "scrolling back up brings them back and the number reads clearly again", back["canvas"] == "0" and back["text"] == "" and back["label"] == "117.8 million", back)
    await ctx.close()
    ctx, page = await open_page(b, "/", reduced_motion="reduce")
    rm = await page.evaluate("[!!document.querySelector('.ds-crowd-canvas'), getComputedStyle(document.querySelector('#dashStory .ds-tl-final')).color === getComputedStyle(document.body).color]")
    record(G, "reduced motion: the plain number, normal colour, no crowd", rm == [False, True], rm)
    await ctx.close()


async def journey(b):
    G = "test_journey_places"
    ctx, page = await open_page(b, "/#about")
    geo = await page.evaluate("window.ABOUT_GEO.stops")
    ll = lambda s: (84 - s["y"] / 5, s["x"] / 4 - 130)
    def km(a, c):
        p1, p2 = math.radians(a[0]), math.radians(c[0]); dl = math.radians(c[1] - a[1])
        return 6371 * math.acos(min(1, math.sin(p1) * math.sin(p2) + math.cos(p1) * math.cos(p2) * math.cos(dl)))
    t, it = ll(geo[0]), ll(geo[1])
    record(G, "the plane starts within 60 km of Djerba", km(t, (33.8, 10.85)) < 60, (t, round(km(t, (33.8, 10.85)))))
    record(G, "the Italy landing is in the Veneto area", 44.8 <= it[0] <= 46.7 and 10.6 <= it[1] <= 13.1, it)
    lbl = await page.evaluate("[...document.querySelectorAll('#abJourneyMap .ab-jlbl')].slice(0, 2).map(t => t.textContent)")
    html = await page.evaluate("document.documentElement.outerHTML")
    record(G, "the labels are exactly Tunisia and Italy; Djerba and Veneto appear nowhere", lbl == ["Tunisia", "Italy"] and not re.search(r"djerba|veneto", html, re.I), lbl)
    names = [s["name"] for s in geo]
    passes = await page.evaluate("[...document.querySelectorAll('#abJourney .ab-pass')].map(p => [p.id.replace('pass-', ''), p.dataset.to != null ? +p.dataset.to : +p.dataset.at])")
    want = ["Italy", "Lyon", "Toronto", "Shenzhen", "Copenhagen", "Copenhagen", "Copenhagen", "Copenhagen", "Taiwan", "Copenhagen", "Taiwan", "Copenhagen",
            "Taiwan", "Copenhagen", "Taiwan", "Copenhagen", "Taiwan", "Copenhagen", "Taiwan"]
    got = [names[e] for _, e in passes]
    record(G, "the pass-to-place table holds (Copenhagen passes in Copenhagen; back and forth with Taiwan from 2022)", got == want, list(zip([p for p, _ in passes], got)))
    N, PLAY = len(passes), await page.evaluate("ScrollScenes.PLAY")
    bad, held = [], []
    for k in range(N - 1):
        end = await page.evaluate(JAT, PLAY * (k + 0.95) / N)
        nxt = await page.evaluate(JAT, PLAY * (k + 1 + 0.3) / N)  # the next pass, before its flight starts
        if abs(end["plane"][0] - nxt["plane"][0]) > 0.6 or abs(end["plane"][1] - nxt["plane"][1]) > 0.6: bad.append(passes[k + 1][0])
        if passes[k + 1][1] == passes[k][1] and end["vb"] != nxt["vb"]: held.append(passes[k + 1][0])
    record(G, "the plane stays parked after landing and takes off from there on the next pass", not bad, bad)
    record(G, "when the plane does not fly, the camera holds", not held, held)
    note = await page.evaluate("document.querySelector('#pass-unhcr .ab-pass-note').textContent")
    record(G, "the 2020 pass has the new line, with no AI", note.startswith("Landed my dream job") and not re.search(r"\bAI\b", note), note)
    await ctx.close()


async def chat(b):
    G = "test_chat"
    ctx, page = await open_page(b, "/#chat")
    txt = await page.evaluate("document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || '')).join(' ')")
    record(G, "'UN MCP Chat' appears and 'Saber MCP' does not", "UN MCP Chat" in txt and not re.search(r"saber mcp", txt, re.I))
    done = {"type": "done", "result": {"answer": "A short test answer.", "category": "un_question", "sources": []}}

    async def slow(route):
        await asyncio.sleep(2.5)
        await route.fulfill(status=200, content_type="text/event-stream", body="data: " + json.dumps(done) + "\n\n")
    await page.route("**/api/ask-stream", slow)
    await page.fill("#question", "How many refugees from Syria in 2024?")
    await page.click("#askBtn"); await page.wait_for_timeout(1200)
    mid = await page.evaluate("""() => { const c = document.querySelector('.thinking-status .mx-canvas'), s = document.querySelector('.thinking-status');
      return { canvas: !!c, frames: c ? +(c.dataset.frames || 0) : 0, h: c ? Math.round(c.getBoundingClientRect().height) : 0, hidden: c ? c.getAttribute('aria-hidden') : null,
               live: s ? s.textContent.includes('Working on your question') : false, brain: s ? /🧠/.test(s.textContent) || !!s.querySelector('img[src*=brain]') : true,
               color: c ? c.dataset.themeDrawn : '' }; }""")
    record(G, "while waiting: the matrix strip runs (72px, hidden from screen readers) with 'Working on your question…'",
           mid["canvas"] and mid["frames"] > 5 and mid["h"] == 72 and mid["hidden"] == "true" and mid["live"], mid)
    record(G, "no brain icon in the thinking state", not mid["brain"])
    await page.wait_for_timeout(2500)
    after = await page.evaluate("[!!document.querySelector('.mx-canvas'), document.getElementById('chatThread').textContent.includes('A short test answer.')]")
    record(G, "the matrix disappears when the answer arrives", after == [False, True], after)
    await ctx.close()


async def followups(b):
    """Round 5 follow-up: the glass funnel, the number matrix, sections 4 and 5, the name UN MCP Chat."""
    G = "test_followups"
    for rm in ("no-preference", "reduce"):
        ctx, page = await open_page(b, "/#about", reduced_motion=rm)
        await page.locator(".ab-funnel").scroll_into_view_if_needed()
        await page.wait_for_timeout(2000 if rm != "reduce" else 600)
        f = await page.evaluate("""() => { const st = document.querySelector('.ab-funnel').closest('.ab-station'), c = st.querySelector('.ab-funnel-canvas'),
              mx = document.querySelector('.ab-think-mx'), r = mx.getBoundingClientRect(), fr = document.querySelector('.ab-funnel').getBoundingClientRect();
          return { pdfIcons: st.querySelectorAll('.ab-pdf, .ab-pdfs, img').length, glass: !!st.querySelector('.ab-funnel-glass .ab-fg-body'),
                   tilt: getComputedStyle(document.querySelector('.ab-funnel')).transform !== 'none', particles: +document.querySelector('.ab-funnel').dataset.particles,
                   count: st.querySelector('.ab-funnel-count').textContent, out: !st.querySelector('.ab-funnel-out').hidden,
                   label: st.querySelector('.ab-funnel-out').textContent, meta: st.querySelector('[data-ab-count="reports"]').textContent,
                   mx: [Math.round(r.width), Math.round(r.height)], mxTag: mx.tagName, fw: Math.round(fr.width) }; }""")
        live = re.match(r"\d+", f["meta"] or "")
        if rm == "no-preference":
            record(G, "the PDF station is a tilted glass funnel with pages and letters pouring in",
                   f["glass"] and f["tilt"] and f["particles"] > 20 and not f["pdfIcons"], f)
            record(G, "the thinking station is a number matrix, the same 72px as the old icon", f["mxTag"] == "CANVAS" and f["mx"] == [72, 72], f["mx"])
        else:
            record(G, "reduced motion: a still funnel frame", f["glass"] and f["particles"] > 0, f["particles"])
        record(G, f"{rm}: the counter rolls up to the live report count, then '+ live API data'",
               bool(live) and f["out"] and f["count"] == live.group(0) and "reports + live API data" in f["label"], (f["count"], f["meta"], f["label"]))
        await ctx.close()
    ctx, page = await open_page(b, "/#about")
    n = await page.evaluate("""() => { const t = document.title, body = document.body.innerText;
      return { title: t, oldName: /Saber UN MCP|Saber's chat|Ask Saber/i.test(body + t), product: body.includes('UN MCP Chat') }; }""")
    record(G, "the product is called UN MCP Chat (Saber is only the author)", "UN MCP Chat" in n["title"] and not n["oldName"] and n["product"], n)
    await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for f in (curtain, followups, end_block, hero, journey, chat):
            try:
                await f(b)
            except Exception as e:
                record(f.__name__, "ran without an error", False, repr(e)[:300])
        await b.close()
    failed = [r for r in results if not r[2]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
