# The basemap follows the theme: CARTO Dark Matter in the dark theme, CARTO
# Voyager in the light one, cross-fading with the theme switch (MOTION.md
# decision B, decision E under reduced motion).
# Run with the dev server on 127.0.0.1:8099, started with CARTO_API_KEY set
# (any value) so the keyed tile addresses are used.
import asyncio
import base64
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
# 1x1 PNG, opaque white: stands in for a real tile.
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==")

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    if (this.classList && this.classList.contains('leaflet-layer'))
      window.__anims.push({ frames: JSON.stringify(frames), duration: opts && opts.duration, easing: opts && opts.easing });
    return orig.apply(this, arguments);
  };
})();
"""

LAYERS = """() => [...document.querySelectorAll('#leafletMap .leaflet-tile-pane > .leaflet-layer')].map(l => {
    const t = l.querySelector('img.leaflet-tile'); return t ? t.src.replace(/key=[^&]+/, 'key=K') : null; })"""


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


async def tile(route):
    await asyncio.sleep(0.1)
    await route.fulfill(body=PNG, content_type="image/png")


async def open_page(browser, theme="dark", path="/", **kw):
    ctx = await browser.new_context(viewport={"width": 1440, "height": 900}, **kw)
    await ctx.route("https://unpkg.com/**", route_lib)
    await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("**/*basemaps.cartocdn.com/**", tile)
    await ctx.add_init_script(f"try {{ localStorage.setItem('saber_theme', '{theme}'); }} catch (e) {{}}")
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + path)
    await page.wait_for_timeout(300)
    await page.evaluate("document.getElementById('leafletMap').scrollIntoView({block: 'center'})")
    await page.wait_for_timeout(2000)
    return ctx, page


async def main():
    if not (LIBS and all(os.path.exists(p) for p in LIB_FILES.values())):
        print("MOTION_TEST_LIBS must point at the packed Leaflet and Chart.js")
        sys.exit(1)
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---- each theme opens on its own map ----
        ctx, page = await open_page(browser, "dark")
        layers = await page.evaluate(LAYERS)
        record("dark theme: the map is Dark Matter, with the key",
               len(layers) == 1 and "/rastertiles/dark_all/" in layers[0] and "key=K" in layers[0], layers)
        await ctx.close()

        ctx, page = await open_page(browser, "light")
        layers = await page.evaluate(LAYERS)
        record("light theme: the map is Voyager, with the key",
               len(layers) == 1 and "/rastertiles/voyager/" in layers[0] and "key=K" in layers[0], layers)
        bg = await page.evaluate("""() => [getComputedStyle(document.getElementById('leafletMap')).backgroundColor,
            getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()]""")
        record("light theme: the map's loading background is the light panel colour", bg[0] != "rgb(13, 15, 22)", bg)
        await ctx.close()

        # ---- switching theme on the Dashboard: a cross-fade ----
        ctx, page = await open_page(browser, "dark")
        await page.evaluate("togglePortraitTheme()")
        await page.wait_for_timeout(120)
        during = await page.evaluate(LAYERS)
        record("while switching, the new map loads on top of the old one", len(during) == 2, during)
        await page.wait_for_timeout(1200)
        anims = await page.evaluate("window.__anims")
        record("the new map fades in over --motion-base on --ease-in-out, opacity only (decision B)",
               len(anims) == 1 and anims[0]["duration"] == 520 and anims[0]["easing"] == "ease-in-out"
               and anims[0]["frames"] == '[{"opacity":0},{"opacity":1}]', anims)
        layers = await page.evaluate(LAYERS)
        record("...then the old map is removed, leaving Voyager", len(layers) == 1 and "/voyager/" in layers[0], layers)
        await page.evaluate("togglePortraitTheme()")
        await page.wait_for_timeout(1500)
        layers = await page.evaluate(LAYERS)
        record("switching back returns to Dark Matter", len(layers) == 1 and "/dark_all/" in layers[0], layers)

        # ---- a quick double switch ----
        await page.evaluate("togglePortraitTheme()")
        await page.wait_for_timeout(60)
        await page.evaluate("togglePortraitTheme()")
        await page.wait_for_timeout(1800)
        layers = await page.evaluate(LAYERS)
        theme = await page.evaluate("document.documentElement.getAttribute('data-theme')")
        record("a quick double switch ends on one map, matching the theme",
               len(layers) == 1 and theme == "dark" and "/dark_all/" in layers[0], (theme, layers))
        attrib = await page.evaluate("document.querySelector('.leaflet-control-attribution').textContent")
        record("the CARTO and OpenStreetMap credit stays, shown once", attrib.count("CARTO") == 1 and "OpenStreetMap" in attrib, attrib)
        await ctx.close()

        # ---- switching while on another tab: instant swap ----
        ctx, page = await open_page(browser, "dark")
        await page.evaluate("switchTab('about')")
        await page.wait_for_timeout(300)
        await page.evaluate("window.__anims = []; togglePortraitTheme()")
        await page.wait_for_timeout(100)
        anims = await page.evaluate("window.__anims")
        await page.evaluate("switchTab('dashboard')")
        await page.wait_for_timeout(800)
        layers = await page.evaluate(LAYERS)
        record("switched on another tab: the map swaps without a fade, and shows Voyager on return",
               anims == [] and len(layers) == 1 and "/voyager/" in layers[0], (anims, layers))
        await ctx.close()

        # ---- reduced motion ----
        ctx, page = await open_page(browser, "dark", reduced_motion="reduce")
        await page.evaluate("togglePortraitTheme()")
        await page.wait_for_timeout(1000)
        anims = await page.evaluate("window.__anims")
        layers = await page.evaluate(LAYERS)
        record("reduced motion: a plain fade over --motion-fast (decision E)",
               len(anims) == 1 and anims[0]["duration"] == 160 and len(layers) == 1, (anims, layers))
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
