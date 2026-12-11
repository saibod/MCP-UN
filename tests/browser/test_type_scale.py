"""Round 6 Part D: the type scale.

- every font-size in the stylesheet is a --fs-* token (SVG labels drawn inside a viewBox excepted);
- the scale has at most 8 steps, with the values the brief sets;
- no element is larger than the largest token for its role (hero > stat > title > section > lead);
- no caption is smaller than 12px (icon glyphs excepted);
- "117.8 million" sits on one line from 1024px up; no horizontal overflow.
Run: python3 tests/browser/test_type_scale.py [base_url]"""
import asyncio, re, sys, pathlib
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
ROOT = pathlib.Path(__file__).resolve().parents[2]
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

SVG_TEXT = ['ab-jlbl', 'ds-axis', 'ds-coin-t', 'ds-cursor-lbl', 'ds-lbl-delivered', 'ds-lbl-wasted', 'ds-lens-tag',
            'ds-map-lbl', 'ds-mt-lbl', 'ds-mt-sub', 'ds-plate-lbl', 'ds-ret-count', 'ds-ret-name', 'ds-sg-name',
            'ds-tl-vlab', 'ds-tl-ylab', 'cu-node-t', 'cu-node-s', 'ring-label']

def static_checks():
    css = (ROOT / "static/index.html").read_text()
    bad = []
    for m in re.finditer(r'font-size:\s*([^;}"]+?)\s*(?:!important)?\s*(?=[;}])', css):
        v = m.group(1).strip()
        if 'var(--fs-' in v or v in ('inherit', '1em') or re.fullmatch(r'[\d.]+em', v): continue
        ob = css.rfind('{', 0, m.start()); pb = max(css.rfind('}', 0, ob), css.rfind('{', 0, ob))
        sel = css[pb + 1:ob]
        if any(c in sel for c in SVG_TEXT): continue
        bad.append((css.count('\n', 0, m.start()) + 1, ' '.join(sel.split())[-40:], v))
    record("every font-size in the stylesheet is a token", not bad, bad[:8])
    steps = sorted(set(re.findall(r'--fs-([a-z]+):', css)))
    record("the scale has at most 8 steps", len(steps) <= 8, steps)
    want = {"hero": "clamp(56px, 8vw, 112px)", "stat": "clamp(40px, 5vw, 72px)", "title": "clamp(28px, 3.2vw, 44px)",
            "section": "clamp(22px, 2.4vw, 32px)", "body": "16px", "small": "14px", "label": "12.5px"}
    for k, v in want.items():
        record(f"--fs-{k} is {v}", f"--fs-{k}: {v};" in css)
    record("body is 15px on phones", "--fs-body: 15px" in css)
    js = "".join(p.read_text() for p in (ROOT / "static/js").glob("*.js"))
    record("no script sets a CSS font size", not re.search(r"\.style\.fontSize\s*=", js))

PROBE = r"""() => {
  const tok = n => { const d = document.createElement('div'); d.style.fontSize = `var(--fs-${n})`; document.body.appendChild(d);
    const v = parseFloat(getComputedStyle(d).fontSize); d.remove(); return v; };
  const T = {hero: tok('hero'), stat: tok('stat'), title: tok('title'), section: tok('section'), lead: tok('lead'), label: tok('label')};
  const ICON = '.ext-indicator, .ab-exp-icon, .nav-cta-icon, [aria-hidden=true]';
  const out = {T, over: [], tiny: [], max: 0, sizes: new Set()};
  for (const el of document.querySelectorAll('body *')) {
    if (!el.getClientRects().length || el.closest('svg, .sr-only, script, style') || el.closest(ICON)) continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize); out.sizes.add(fs); out.max = Math.max(out.max, fs);
    const cls = (el.className && el.className.baseVal === undefined ? el.className : '') + ' ' + el.tagName;
    let cap = T.section, role = 'text';
    if (el.closest('.ds-hero-num, .ds-tl-num, .ds-tl-final, .ds-tl-val')) { cap = T.hero; role = 'hero'; }
    else if (el.closest('.ds-num, .ds-num-sm, .odo')) { cap = T.stat; role = 'stat'; }
    else if (el.closest('.cb-title, .ds-intro-lead')) { cap = T.title; role = 'title'; }
    else if (el.closest('h1, h2, h3, .ds-head, .ab-head, .eb-h')) { cap = T.section; role = 'heading'; }
    else if (el.closest('p, li, label, button, a, .chip')) { cap = T.section; role = 'text'; }
    if (fs > cap + 0.5) out.over.push(`${role} ${cls.trim().slice(0, 40)} ${fs}>${cap} "${el.textContent.trim().slice(0, 24)}"`);
    if (fs < 12) out.tiny.push(`${cls.trim().slice(0, 40)} ${fs} "${el.textContent.trim().slice(0, 24)}"`);
  }
  out.sizes = [...out.sizes].sort((a, b) => b - a);
  out.overflow = document.documentElement.scrollWidth - innerWidth;
  return out;
}"""

async def main():
    static_checks()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w in (1440, 1024, 390):
                ctx = await b.new_context(viewport={"width": w, "height": 844 if w < 500 else 900}, color_scheme=theme)
                pg = await ctx.new_page()
                for tab in ("dashboard", "chat", "about"):
                    await pg.goto(f"{BASE}/#{tab}"); await pg.wait_for_timeout(1200)
                    H = await pg.evaluate("document.documentElement.scrollHeight"); y = 0
                    over, tiny, ovf = set(), set(), 0
                    while True:  # walk the page so every scene has been on screen once
                        r = await pg.evaluate(PROBE); over |= set(r["over"]); tiny |= set(r["tiny"]); ovf = max(ovf, r["overflow"])
                        if y >= H: break
                        y += 1400; await pg.evaluate(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(120)
                    record(f"{tab} @{w} {theme}: nothing larger than its role's token", not over, sorted(over)[:6])
                    record(f"{tab} @{w} {theme}: no text below 12px", not tiny, sorted(tiny)[:6])
                    record(f"{tab} @{w} {theme}: no horizontal overflow", ovf <= 0, ovf)
                    if tab == "dashboard":
                        hero = await pg.evaluate("""() => { const n = document.querySelector('#dashStory .ds-tl-final'); n.scrollIntoView({block: 'center'});
                          const r = document.createRange(); r.selectNodeContents(n);
                          return {lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, right: n.getBoundingClientRect().right}; }""")
                        if w >= 1024:
                            record(f"'117.8 million' on one line @{w} {theme}", hero["lines"] == 1, hero)
                        record(f"'117.8 million' inside the viewport @{w} {theme}", hero["right"] <= w, hero)
                await ctx.close()
        await b.close()
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
