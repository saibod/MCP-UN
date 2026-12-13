"""Round 6, Part B (note 1): the arrow that points at Saber's portrait.

Two things point at a portrait on the Dashboard:
  1. the hand-drawn arrow from the intro up to the header portrait
     (intro-arrow.js). It is drawn where the margin left of the text has
     room for its loop (1280px and wider); below that it is left out
     (MOTION.md section 14).
  2. the tail of the speech bubble over the end portrait (end-face.js).

Checks: the tip lies within 12px of the portrait's box and outside its ring
(it never covers the face), the arrowhead aims at the head, the line crosses
no chip or text, in both themes; the bubble's tail is centred on the end
portrait and within 12px of it, after the bubble has popped in.

    python3 tests/browser/test_arrow.py
"""
import asyncio, math, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


ARROW = """() => {
  const a = document.querySelector('#tab-dashboard .ds-intro-arrow');
  const f = document.querySelector('#tab-dashboard .site-header .avatar').getBoundingClientRect();
  if (!a) return { drawn: false };
  const ar = a.getBoundingClientRect(), head = a.querySelector('.ds-intro-arrow-head').getAttribute('d');
  const nums = head.match(/-?[\\d.]+/g).map(Number);          // M x1 y1 L tip L x2 y2
  const tip = [ar.left + nums[2], ar.top + nums[3]], back = [ar.left + (nums[0] + nums[4]) / 2, ar.top + (nums[1] + nums[5]) / 2];
  const cx = f.left + f.width / 2, cy = f.top + f.height / 2, R = f.width / 2, hy = f.top + f.height * 0.40;
  const dBox = Math.max(f.left - tip[0], 0, tip[0] - f.right) ** 2 + Math.max(f.top - tip[1], 0, tip[1] - f.bottom) ** 2;
  const aim = Math.atan2(tip[1] - back[1], tip[0] - back[0]), want = Math.atan2(hy - tip[1], cx - tip[0]);
  // The line, sampled, against the chips and the text it must not cross.
  const line = a.querySelector('.ds-intro-arrow-line'), L = line.getTotalLength(), hits = [];
  const boxes = [...document.querySelectorAll('#tab-dashboard .ds-topline > *, #tab-dashboard .ds-intro-lead, #tab-dashboard .site-header .header-text')]
    .map(e => [e.className, e.getBoundingClientRect()]).filter(b => b[1].width);
  for (let i = 0; i <= 200; i++) {
    const pt = line.getPointAtLength(L * i / 200), x = ar.left + pt.x, y = ar.top + pt.y;
    boxes.forEach(([n, r]) => { if (x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1) hits.push(n); });
    if (Math.hypot(x - cx, y - cy) < R) hits.push('face');
  }
  return { drawn: true, toBox: Math.sqrt(dBox), outsideRing: Math.hypot(tip[0] - cx, tip[1] - cy) - R,
           aimErr: Math.abs(((aim - want + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI, hits: [...new Set(hits)] };
}"""

TAIL = """() => {
  const b = document.getElementById('dsEndBubble'), f = b.closest('.sb-endface').querySelector('.sb-endface-img').getBoundingClientRect();
  const br = b.getBoundingClientRect(), cs = getComputedStyle(b, '::after');
  // The tail is a 10px square turned 45deg under the bubble: its tip is the lowest point.
  // Its box sits `bottom` below the bubble's padding edge (1px border), centred on `left` (translateX(-50%)).
  const border = parseFloat(getComputedStyle(b).borderBottomWidth) || 0, size = parseFloat(cs.width);
  const boxBottom = br.bottom - border - parseFloat(cs.bottom);
  const tipX = br.left + parseFloat(getComputedStyle(b).borderLeftWidth) + parseFloat(cs.left);
  const tipY = boxBottom - size / 2 + size * Math.SQRT2 / 2;
  return { shown: b.classList.contains('is-shown'), tipX, tipY, faceCx: f.left + f.width / 2, faceTop: f.top, faceBottom: f.bottom,
           opacity: getComputedStyle(b).opacity, transform: getComputedStyle(b).transform };
}"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for w in (1920, 1440, 1280, 1024, 390):
            for cs in ("light", "dark"):
                ctx = await b.new_context(viewport={"width": w, "height": 900}, color_scheme=cs)
                await ctx.route("https://unpkg.com/**", lambda r: r.abort()); await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
                page = await ctx.new_page()
                await page.goto(BASE + "/"); await page.wait_for_timeout(2200)
                a = await page.evaluate(ARROW)
                # Round 7: a true semicircle in the left margin; it needs the room it has from about 1440px up.
                if w >= 1440:
                    record(f"{w}px {cs}: the arrow's tip is within 12px of the portrait, outside its ring (never on the face)",
                           a["drawn"] and a["toBox"] <= 12 and 4 <= a["outsideRing"] <= 12, a)
                    record(f"{w}px {cs}: the arrowhead aims at the head (within 10 degrees)", a["drawn"] and a["aimErr"] <= 10, a.get("aimErr"))
                    record(f"{w}px {cs}: the line crosses no chip, no text and not the face", a["drawn"] and not a["hits"], a.get("hits"))
                    shape = await page.evaluate("""() => { const svg = document.querySelector('#tab-dashboard .ds-intro-arrow'), d = svg.querySelector('.ds-intro-arrow-line').getAttribute('d');
                      const m = /^M[\d.]+ [\d.]+ A([\d.]+) [\d.]+ 0 0 1 [\d.]+ [\d.]+$/.exec(d);
                      const css = getComputedStyle(svg.querySelector('.ds-intro-arrow-line'));
                      return { oneArc: !!m, tangent: +svg.dataset.tangent, dash: css.strokeDasharray, running: document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.ds-intro-arrow') && a.playState === 'running').length,
                               dotAtTip: (() => { const t = svg.querySelector('.ds-intro-arrow-dot').getAttribute('transform'); return t === 'translate(' + svg.dataset.tip.replace(',', ' ') + ')'; })() }; }""")
                    record(f"{w}px {cs}: one semicircular arc, ending level, with no stroke animation and nothing looping",
                           shape["oneArc"] and abs(shape["tangent"]) <= 10 and shape["dash"] == "none" and shape["running"] == 0, shape)
                    record(f"{w}px {cs}: the dot has travelled the arc once and rests at the tip", shape["dotAtTip"], shape)
                else:
                    record(f"{w}px {cs}: no room left of the text, so no arrow (nothing points at the wrong place)", not a["drawn"], a)
                # The end bubble's tail, after the pop.
                await page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                await page.wait_for_timeout(1800)
                t = await page.evaluate(TAIL)
                ok = t["shown"] and t["opacity"] == "1" and abs(t["tipX"] - t["faceCx"]) <= 2 and 0 <= t["faceTop"] - t["tipY"] <= 12
                record(f"{w}px {cs}: the end bubble's tail points at the portrait's centre, within 12px, once it has popped in", ok, t)
                await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
