"""Round 6 Part C: chip pairs share one height, font, weight, centre line, radius and 12px gap,
and the page's left edges line up (nav brand, headings, cards, chips, end block) at five widths.

Prints the alignment audit table. Run: python3 tests/browser/test_chips.py [base_url]"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
WIDTHS = [1440, 1280, 1024, 768, 390]
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

# Left edge of each landmark: the element's border box, or its first line of text for headings.
EDGES = r"""() => {
  const left = (sel, text) => { const el = document.querySelector(sel); if (!el || !el.getClientRects().length) return null;
    if (text) { const r = document.createRange(); r.selectNodeContents(el); const rs = [...r.getClientRects()]; if (rs.length) return Math.min(...rs.map(x => x.left)); }
    return el.getBoundingClientRect().left; };
  return {
    brand: left('#navBrand'),
    header: left('#tab-dashboard .site-header .avatar-wrap'),
    heading: left('#dashStory .ds-head', true),
    card: left('#dashStory .ds-card'),
    chips: left('#tab-dashboard .ds-topline .chip'),
    end: left('#dsEnd .eb-h', true) ?? left('#dsEnd'),
  };
}"""

PAIR = r"""(sel) => { const cs = [...document.querySelectorAll(sel)].filter(c => c.getClientRects().length);
  return cs.map(c => { const r = c.getBoundingClientRect(), s = getComputedStyle(c);
    return {t: c.textContent.trim().slice(0, 24), x: r.left, y: r.top, w: r.width, h: r.height, cy: r.top + r.height / 2,
            fs: s.fontSize, fw: s.fontWeight, ff: s.fontFamily, rad: s.borderTopLeftRadius}; }); }"""

# Round 7: Chat no longer has a Browse sources chip (Sources has its own tab), so only the Dashboard pair remains.
PAIRS = [("Dashboard: Browse sources + live badge", "dashboard", "#tab-dashboard .ds-topline > .chip")]

def check_pair(name, w, theme, cs):
    if len(cs) < 2: record(f"{name} @{w} {theme}: both chips present", False, cs); return
    a, b = cs[0], cs[1]
    phone = w <= 640
    same = all(a[k] == b[k] for k in ("fs", "fw", "ff", "rad"))
    record(f"{name} @{w} {theme}: same font, weight and radius", same, (a, b))
    record(f"{name} @{w} {theme}: 36px tall", abs(a["h"] - 36) < 0.6 and abs(b["h"] - 36) < 0.6, (a["h"], b["h"]))
    if phone:
        stack = abs(a["x"] - b["x"]) < 1 and abs(b["y"] - (a["y"] + a["h"]) - 12) < 1
        row = abs(a["cy"] - b["cy"]) < 0.6 and abs(b["x"] - (a["x"] + a["w"]) - 12) < 1
        record(f"{name} @{w} {theme}: equal width, 12px apart, as a clean stack or one row",
               abs(a["w"] - b["w"]) < 1 and (stack or row), (a, b))
    else:
        record(f"{name} @{w} {theme}: one centre line, 12px gap",
               abs(a["cy"] - b["cy"]) < 0.6 and abs(b["x"] - (a["x"] + a["w"]) - 12) < 1, (a, b))

async def main():
    table = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w in WIDTHS:
                ctx = await b.new_context(viewport={"width": w, "height": 844 if w < 500 else 900}, color_scheme=theme)
                pg = await ctx.new_page()
                await pg.goto(BASE + "/#dashboard"); await pg.wait_for_timeout(1200)
                e = await pg.evaluate(EDGES)
                table[(theme, w)] = e
                vals = [v for v in e.values() if v is not None]
                record(f"left edges line up within 2px @{w} {theme}", max(vals) - min(vals) <= 2, e)
                for name, tab, sel in PAIRS:
                    if tab != "dashboard":
                        await pg.evaluate(f"switchTab('{tab}')"); await pg.wait_for_timeout(500)
                    check_pair(name, w, theme, await pg.evaluate(PAIR, sel))
                # hit area on phones: at least 44px tall including the invisible ::after
                if w <= 640:
                    hit = await pg.evaluate("""() => { const c = [...document.querySelectorAll('.chip-row > button.chip, .chip-row > a.chip')].find(x => x.getClientRects().length);
                      if (!c) return null; const a = getComputedStyle(c, '::after'); return c.getBoundingClientRect().height - parseFloat(a.top) - parseFloat(a.bottom); }""")
                    record(f"chip hit area is at least 44px @{w} {theme}", hit is not None and hit >= 44, hit)
                # the same edge on the other tabs
                brand = e["brand"]
                chat = await pg.evaluate("""() => { const q = s => { const el = document.querySelector(s); return el && el.getClientRects().length ? el.getBoundingClientRect().left : null; };
                  return {header: q('#tab-chat .site-header .avatar-wrap'), chips: q('#tab-chat .chip-row > .chip')}; }""")
                await pg.evaluate("switchTab('about')"); await pg.wait_for_timeout(600)
                about = await pg.evaluate("""() => { const q = s => { const el = document.querySelector(s); return el && el.getClientRects().length ? el.getBoundingClientRect().left : null; };
                  return {header: q('#tab-about .site-header .avatar-wrap'), heading: q('#aboutRoot .ab-head'), card: q('#aboutRoot .ab-card')}; }""")
                for tab, d in (("chat", chat), ("about", about)):
                    off = {k: v for k, v in d.items() if v is not None and abs(v - brand) > 2}
                    record(f"{tab}: left edges match the nav brand @{w} {theme}", not off, (brand, d))
                    table[(theme, w, tab)] = d
                await ctx.close()
        await b.close()
    print("\nAlignment audit (left edge in px, dark theme):")
    keys = ["brand", "header", "heading", "card", "chips", "end"]
    print("| width | " + " | ".join(keys) + " | spread |"); print("|---" * (len(keys) + 2) + "|")
    for w in WIDTHS:
        e = table[("dark", w)]; vals = [e[k] for k in keys if e[k] is not None]
        print(f"| {w} | " + " | ".join("-" if e[k] is None else f"{e[k]:.1f}" for k in keys) + f" | {max(vals) - min(vals):.1f} |")
    for tab in ("chat", "about"):
        print(f"\n{tab} tab (left edge in px; nav brand for reference):")
        for w in WIDTHS:
            d = table[("dark", w, tab)]
            print(f"| {w} | brand {table[('dark', w)]['brand']:.1f} | " + " | ".join(f"{k} {'-' if v is None else f'{v:.1f}'}" for k, v in d.items()) + " |")
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
