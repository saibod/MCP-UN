"""Round 5, Part B: the site follows the visitor's light or dark setting.

With the browser set to dark and then light, on all three tabs: the page
background is the dark token in dark and the light token in light; switching
the setting while the page is open recolours the page, the SVG scenes, the
map tiles and the canvases without a reload; nothing overflows sideways; the
token contrast script passes; no fixed colours remain in the style rules.
"""
import asyncio, os, pathlib, re, subprocess, sys
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8099")
ROOT = pathlib.Path(__file__).resolve().parents[2]
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
LIB_FILES = {"leaflet.js": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.js", "leaflet.css": f"{LIBS}/leaflet-1.9.4/package/dist/leaflet.css",
             "chart.umd.min.js": f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"}
DARK_BG, LIGHT_BG = "rgb(8, 9, 13)", "rgb(246, 245, 241)"
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    name = route.request.url.rsplit("/", 1)[-1].split("?")[0]; path = LIB_FILES.get(name)
    if not path or not os.path.exists(path): return await route.abort()
    await route.fulfill(body=open(path, "rb").read(), content_type="text/css" if name.endswith(".css") else "application/javascript")

PAGE_BG = "(() => { const b = getComputedStyle(document.body).backgroundColor; return b === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.documentElement).backgroundColor : b; })()"
STATE = """() => ({ bg: """ + PAGE_BG + """,
  theme: window.siteTheme && window.siteTheme(),
  scene: (() => { const e = document.querySelector('#dashStory .ds-ret-path, #dashStory svg [class]'); return e ? getComputedStyle(e).stroke + getComputedStyle(e).fill : ''; })(),
  tile: (() => { const t = document.querySelector('#leafletMap img.leaflet-tile'); return t ? t.src : ''; })(),
  canvases: [...document.querySelectorAll('canvas[data-theme-drawn]')].filter(c => c.getClientRects().length).map(c => c.dataset.themeDrawn),
  wide: document.documentElement.scrollWidth > innerWidth + 1 })"""


async def main():
    # static checks
    r = subprocess.run([sys.executable, str(ROOT / "tests/contrast_tokens.py")], capture_output=True, text=True)
    record("the token contrast script passes (text 4.5:1, marks 3:1, both themes)", r.returncode == 0, r.stdout[-300:])
    html = (ROOT / "static/index.html").read_text()
    left = []
    for css in re.findall(r"<style[^>]*>([\s\S]*?)</style>", html):
        css = re.sub(r"/\*[\s\S]*?\*/", "", css)
        for l in css.splitlines():
            t = l.strip()
            if re.match(r"--[\w-]+\s*:", t) or "initial-value" in t or "mask-image" in t or t.startswith(("/*", "*")): continue
            if re.search(r"#[0-9a-fA-F]{3,8}\b|rgba?\(", t): left.append(t[:80])
    record("no fixed colours in the style rules (all come from tokens)", not left, left[:3])
    js = "\n".join(p.read_text() for p in (ROOT / "static/js").glob("*.js") if p.name != "about-geo.js")
    fixed = re.findall(r"""(?:fill|stroke|color|fillStyle|strokeStyle)\s*[:=]\s*['"]#[0-9a-fA-F]{3,8}['"]""", js)
    record("no fixed colours in the scripts' drawing code", not fixed, fixed[:3])

    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for path, tab in (("/", "Dashboard"), ("/#chat", "Chat"), ("/#about", "About")):
            ctx = await b.new_context(viewport={"width": 1440, "height": 900}, color_scheme="dark")
            await ctx.route("https://unpkg.com/**", route_lib); await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
            await ctx.route("**/*cartocdn.com/**", lambda r: r.fulfill(status=200, body=b"", content_type="image/png"))
            page = await ctx.new_page(); await page.goto(BASE + path); await page.wait_for_timeout(1800)
            if tab == "Dashboard":
                await page.evaluate("document.getElementById('leafletMap') && document.getElementById('leafletMap').scrollIntoView()"); await page.wait_for_timeout(1500)
            d = await page.evaluate(STATE)
            record(f"{tab}: dark system setting gives the dark page", d["bg"] == DARK_BG and d["theme"] == "dark", d["bg"])
            await page.emulate_media(color_scheme="light"); await page.wait_for_timeout(900)
            l = await page.evaluate(STATE)
            record(f"{tab}: switching to light while open recolours the page (no reload)", l["bg"] == LIGHT_BG and l["theme"] == "light", l["bg"])
            if tab == "Dashboard":
                record("Dashboard: the SVG scenes follow the theme", d["scene"] != l["scene"], (d["scene"], l["scene"]))
                record("Dashboard: the map tiles follow the theme (dark tiles, then light)", "dark_all" in d["tile"] and "voyager" in l["tile"], (d["tile"][-40:], l["tile"][-40:]))
            if d["canvases"] or l["canvases"]:
                # A canvas off screen is paused (it redraws once back in view): look at it in view.
                await page.evaluate("[...document.querySelectorAll('canvas[data-theme-drawn]')].find(c => c.getClientRects().length).scrollIntoView({ block: 'center', behavior: 'instant' })"); await page.wait_for_timeout(900)
                l = await page.evaluate(STATE)
                record(f"{tab}: the canvases redraw with the theme", d["canvases"] != l["canvases"], (d["canvases"], l["canvases"]))
            record(f"{tab}: no sideways overflow in either theme", not d["wide"] and not l["wide"])
            await ctx.close()
        # no preference at all means light
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, color_scheme="no-preference")
        page = await ctx.new_page(); await page.goto(BASE + "/"); await page.wait_for_timeout(1000)
        bg = await page.evaluate(PAGE_BG)
        record("no preference set: the site is light", bg == LIGHT_BG, bg)
        metas = await page.evaluate("[...document.querySelectorAll('meta[name=theme-color], meta[name=color-scheme]')].map(m => m.getAttribute('content'))")
        record("color-scheme and one theme-color per scheme are declared", "light dark" in metas and len(metas) == 3, metas)
        await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
