import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))


CONTRAST_JS = """
() => {
  function parseColor(str) {
    if (str.startsWith('#')) {
      const hex = str.replace('#', '');
      const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
      return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16), a: 1 };
    }
    const m = str.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const parts = m[1].split(',').map(s => parseFloat(s.trim()));
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  }
  function relLum(c) {
    const chan = v => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * chan(c.r) + 0.7152 * chan(c.g) + 0.0722 * chan(c.b);
  }
  function effectiveBg(el) {
    let node = el;
    while (node) {
      const bg = getComputedStyle(node).backgroundColor;
      const c = parseColor(bg);
      if (c && c.a > 0.5) return c;
      node = node.parentElement;
    }
    // Nothing opaque found by walking the DOM (the body uses a gradient
    // IMAGE, not a solid backgroundColor, so getComputedStyle().backgroundColor
    // is transparent all the way up) - fall back to the theme's actual --bg
    // token, which is what the page visually renders as its base color over
    // most of the viewport.
    const bgVar = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    return parseColor(bgVar) || { r: 255, g: 255, b: 255, a: 1 };
  }
  function contrast(c1, c2) {
    const l1 = relLum(c1), l2 = relLum(c2);
    const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
    return (hi + 0.05) / (lo + 0.05);
  }
  const selectors = [
    // The Dashboard story's small text: meta lines, tags, caveats, the
    // disclaimer, bar labels and the sources list.
    ['.ds-line', 4.5],
    ['.ds-small', 4.5],
    ['.ds-meta', 4.5],
    ['.ds-meta a', 4.5],
    ['.ds-tag', 4.5],
    ['.ds-caveat', 4.5],
    ['.ds-disclaimer', 4.5],
    ['.ds-intro-line', 4.5], ['.ds-key', 4.5], ['.ds-donate-note', 4.5], ['.ds-glass', 4.5], ['.ds-donate', 4.5],
    ['.ds-origin-line', 4.5],
    ['.ds-who', 4.5],
    ['.ds-src-date', 4.5],
    ['.ds-src-notes', 4.5],
    ['.connector-row .cv', 4.5],
    ['.map-validation-note', 4.5],
    // The Chat blocks (in the DOM while the Dashboard is shown).
    ['.src-opt-blurb', 4.5],
    ['.cb-lead', 4.5],
    ['.src-opt-kind', 4.5],
    ['.board-text', 4.5],
    ['.map-unavailable-note', 4.5],
    ['.cost-note', 4.5],
    ['a', 4.5],
  ];
  const out = [];
  selectors.forEach(([sel, min]) => {
    const els = document.querySelectorAll(sel);
    if (!els.length) { out.push({ sel, found: 0 }); return; }
    let worst = Infinity, worstEl = null;
    els.forEach(el => {
      const style = getComputedStyle(el);
      const fg = parseColor(style.color);
      if (!fg) return;
      const bg = effectiveBg(el);
      const ratio = contrast(fg, bg);
      if (ratio < worst) { worst = ratio; worstEl = el.textContent.slice(0, 40); }
    });
    out.push({ sel, found: els.length, worst: worst, min, sample: worstEl });
  });
  return out;
}
"""


async def scan_theme(page, theme_label):
    await page.click("#tabbtn-dashboard")
    await page.wait_for_timeout(1200)
    await page.evaluate("document.getElementById('mapValidationNote').scrollIntoView()")
    await page.wait_for_timeout(300)
    results_js = await page.evaluate(CONTRAST_JS)
    for r in results_js:
        if r.get("found", 0) == 0:
            record(f"[{theme_label}] {r['sel']} - element present on page", False, "selector not found, skipped contrast check")
            continue
        ok = r["worst"] >= r["min"] - 0.05  # tiny float tolerance
        record(f"[{theme_label}] {r['sel']} contrast >= {r['min']}:1", ok, f"worst={r['worst']:.2f}:1 sample={r['sample']!r}")


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        page = await browser.new_page(viewport={"width": 1440, "height": 900})

        # Mock the two connector-dependent endpoints (real UNHCR/IATI egress
        # isn't available in this sandbox) and seed one real "recently asked"
        # question, so the connector-value and board-text selectors below
        # have real rendered content to check contrast against, instead of
        # the empty/error placeholder states this sandbox would otherwise
        # produce for lack of network access.
        import json as _json
        fake_stats = {
            "year": 2025,
            "unhcr": {"status": "ok", "last_success": "2026-08-12T00:00:00Z", "reporting_period": 2025,
                      "records_returned": 10, "records_mapped": 9, "records_excluded": 1, "pagination_complete": True, "filters": {"yearFrom": 2025}},
            "unops": {"status": "ok", "last_success": "2026-08-12T00:00:00Z", "reporting_period": None,
                      "records_returned": 120, "records_mapped": 40, "records_excluded": 80, "pagination_complete": True, "filters": {"reporting_org_ref": "XM-DAC-41114"}},
        }
        fake_map = {"year": 2025, "category": "refugees", "category_label": "Refugees",
                    "unhcr": {"points": [], "records_returned": 10, "records_mapped": 9, "records_excluded": 1},
                    "unops": {"points": [], "records_returned": 120, "records_mapped": 40, "records_excluded": 80}}
        fake_recent = {"questions": [{"text": "How many refugees does Uganda host?", "asked_at": 1770000000, "source": "live"}]}
        await page.route("**/api/dashboard-stats", lambda route: asyncio.ensure_future(route.fulfill(status=200, content_type="application/json", body=_json.dumps(fake_stats))))
        await page.route("**/api/map-data**", lambda route: asyncio.ensure_future(route.fulfill(status=200, content_type="application/json", body=_json.dumps(fake_map))))
        await page.route("**/api/recent-questions", lambda route: asyncio.ensure_future(route.fulfill(status=200, content_type="application/json", body=_json.dumps(fake_recent))))

        await page.goto(BASE + "/")

        # Dark theme (default)
        theme = await page.eval_on_selector("html", "el => el.getAttribute('data-theme')")
        record("starts in dark theme by default", theme is None or theme == "dark", f"got {theme!r}")
        await scan_theme(page, "dark")

        # Switch to light theme via the portrait click (real user interaction) -
        # target the currently-visible avatar (the Dashboard tab's), since the
        # Chat tab's avatar is hidden (display:none) once its panel is inactive.
        await page.click(".tab-panel.active .avatar-wrap")
        theme = await page.eval_on_selector("html", "el => el.getAttribute('data-theme')")
        record("portrait click switches to light theme", theme == "light", f"got {theme!r}")
        await scan_theme(page, "light")

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    if failed:
        sys.exit(1)


asyncio.run(main())
