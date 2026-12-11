# Batch 6c: tab changes, against MOTION.md sections 3 and 4 and rules 2 and 5.
# Every Element.animate() call is recorded, so the checks read what the page
# actually asked for. Run with the dev server on 127.0.0.1:8099.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
results = []

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const label = this.id ? '#' + this.id : (this.className && this.className.toString ? '.' + this.className.toString().trim().split(/\\s+/)[0] : this.nodeName);
    window.__anims.push({ label, frames: JSON.stringify(frames), delay: (opts && opts.delay) || 0,
                          duration: opts && opts.duration, easing: opts && opts.easing, t: performance.now() });
    return orig.apply(this, arguments);
  };
})();
"""


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def fresh(browser, path="/", **kw):
    ctx = await browser.new_context(**({"color_scheme": "dark"} | kw))
    await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + path)
    await page.wait_for_timeout(1500)
    await page.evaluate("window.__anims = []")  # forget the page-load reveal
    return ctx, page


# Round 6: the indicator is the underline under the active tab's label (the
# link's side padding left out), always visible, at the bar's bottom edge.
PILL_VS_TAB = """(name) => { const p = document.querySelector('.tab-indicator'), b = document.querySelector('.tab-btn[data-tab="' + name + '"]');
  const pr = p.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(b);
  const l = br.left + parseFloat(cs.paddingLeft), w = br.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return { dx: Math.abs(pr.left - l), dw: Math.abs(pr.width - w), dy: Math.abs(pr.bottom - br.bottom) }; }"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- a normal switch ----------------
        ctx, page = await fresh(browser, viewport={"width": 1440, "height": 900})
        await page.click('.tab-btn[data-tab="chat"]')
        shown = await page.evaluate("""() => ({ chat: getComputedStyle(document.getElementById('tab-chat')).display,
            dash: getComputedStyle(document.getElementById('tab-dashboard')).display })""")
        record("the new tab appears at once - no waiting for the old one to fade",
               shown["chat"] != "none" and shown["dash"] == "none", shown)
        moving = await page.evaluate("document.querySelector('.tab-indicator').getAnimations().length")
        record("the underline slides to the new tab", moving == 1, moving)
        # Caught on the filmstrip (round 5): mid-slide, the selected label was dark
        # text on the dark page and vanished. It must stay readable on the page.
        label = await page.evaluate("""() => { const b = document.querySelector('.tab-btn.active');
            const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
            const L = rgb => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
            const c = getComputedStyle(b).color.match(/\\d+/g).map(Number);
            const probe = document.createElement('div'); probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--bg'); document.body.appendChild(probe);
            const bg = getComputedStyle(probe).color.match(/\\d+/g).map(Number); probe.remove();
            const a = L(c), z = L(bg);
            return { color: getComputedStyle(b).color, contrast: (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05) }; }""")
        record("mid-slide, the selected tab's label stays readable against the page (4.5:1 or more)", label["contrast"] >= 4.5, label)
        await page.wait_for_timeout(700)
        anims = await page.evaluate("window.__anims")
        pill = [a for a in anims if a["label"] == ".tab-indicator"]
        content = [a for a in anims if a["label"] != ".tab-indicator"]
        record("the underline slides over --motion-fast on --ease-out, with transform only",
               len(pill) == 1 and pill[0]["duration"] == 160 and pill[0]["easing"] == EASE
               and "opacity" not in pill[0]["frames"] and "translateX" in pill[0]["frames"], pill)
        record("the content fades up --rise-sm over --motion-base on --ease-out, all together",
               content and all(a["duration"] == 520 and a["easing"] == EASE and a["delay"] == 0
                               and "translateY(6px)" in a["frames"] for a in content),
               {(a["duration"], a["easing"], a["delay"]) for a in content})
        labels = [a["label"] for a in content]
        record("the header stays still - it repeats in every tab",
               not [l for l in labels if l in (".site-header", ".avatar-wrap", ".intro-rotator", "H1")], labels)
        record("the question box and the conversation never animate",
               not [l for l in labels if l in (".input-box", "#question", "#askBtn", "#chatThread")], labels)
        rest = await page.evaluate(PILL_VS_TAB, "chat")
        state = await page.evaluate("""() => ({ opacity: getComputedStyle(document.querySelector('.tab-indicator')).opacity,
            current: document.querySelector('.tab-btn[aria-current="page"]').dataset.tab })""")
        record("the underline lands exactly under the new tab's label", rest["dx"] < 1 and rest["dw"] < 1 and rest["dy"] < 1, rest)
        record("at rest the underline stays visible under the active tab", state == {"opacity": "1", "current": "chat"}, state)
        running = await page.evaluate("document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && !a.effect.target.classList.contains('active-dot') && !a.effect.target.closest('.cb-shine')).length")  # the heading's light sweep loops by design (MOTION.md section 12)
        record("everything holds still once the switch has settled", running == 0, running)
        await ctx.close()

        # ---------------- interrupted mid-way ----------------
        ctx, page = await fresh(browser, viewport={"width": 1440, "height": 900})
        await page.click('.tab-btn[data-tab="chat"]')
        await page.wait_for_timeout(60)
        # Measure the pill and switch in the same instant: a real mouse click
        # takes a few milliseconds, during which the pill keeps moving.
        probe = await page.evaluate("""() => {
            const pill = document.querySelector('.tab-indicator'), links = pill.parentElement.getBoundingClientRect();
            const before = pill.getBoundingClientRect();
            switchTab('about');
            const last = window.__anims.filter(a => a.label === '.tab-indicator').pop();
            const m = JSON.parse(last.frames)[0].transform.match(/matrix\\(([^)]+)\\)/)[1].split(',').map(parseFloat);
            return { pillLeft: before.left, pillWidth: before.width, startLeft: links.left + m[4], startWidth: 100 * m[0] }; }""")
        record("a second click mid-slide starts from where the underline is, not from a tab",
               abs(probe["startLeft"] - probe["pillLeft"]) < 1 and abs(probe["startWidth"] - probe["pillWidth"]) < 1, probe)
        await page.wait_for_timeout(800)
        end = await page.evaluate(PILL_VS_TAB, "about")
        panels = await page.evaluate("[...document.querySelectorAll('.tab-panel')].filter(p => getComputedStyle(p).display !== 'none').map(p => p.id)")
        record("rapid switching ends on the last tab clicked, with nothing left over",
               end["dx"] < 1 and panels == ["tab-about"], (end, panels))
        await ctx.close()

        # ---------------- keyboard and back button use the same motion ----------------
        ctx, page = await fresh(browser, viewport={"width": 1440, "height": 900})
        await page.focus('.tab-btn[data-tab="dashboard"]')
        await page.keyboard.press("ArrowRight"); await page.wait_for_timeout(700)
        await page.go_back(); await page.wait_for_timeout(700)
        anims = await page.evaluate("window.__anims")
        record("keyboard and Back both animate the same way",
               len([a for a in anims if a["label"] == ".tab-indicator"]) == 2, [a["label"] for a in anims if a["label"] == ".tab-indicator"])
        await ctx.close()

        # ---------------- page load never animates the tabs ----------------
        ctx = await browser.new_context(color_scheme="dark", viewport={"width": 1440, "height": 900})
        await ctx.route("https://unpkg.com/**", lambda r: r.abort()); await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
        await ctx.add_init_script(RECORDER)
        page = await ctx.new_page(); await page.goto(BASE + "/#about"); await page.wait_for_timeout(1500)
        anims = await page.evaluate("window.__anims")
        record("opening /#about directly: no underline slide, only the page-load reveal",
               not [a for a in anims if a["label"] == ".tab-indicator"], [a["label"] for a in anims][:6])
        await ctx.close()

        # ---------------- the pill follows the layout at every width ----------------
        for w in (1024, 390, 360):
            ctx, page = await fresh(browser, viewport={"width": w, "height": 800})
            await page.click('.tab-btn[data-tab="about"]'); await page.wait_for_timeout(250)
            at = await page.evaluate(PILL_VS_TAB, "about")
            record(f"{w}px: the underline lands exactly under the tab's label", at["dx"] < 1 and at["dw"] < 1, at)
            await ctx.close()

        # ---------------- reduced motion (section 8, decision E) ----------------
        ctx, page = await fresh(browser, viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        await page.click('.tab-btn[data-tab="chat"]'); await page.wait_for_timeout(400)
        anims = await page.evaluate("window.__anims")
        record("reduced motion: no slide - the underline simply moves",
               not [a for a in anims if a["label"] == ".tab-indicator"], [a["label"] for a in anims])
        content = [a for a in anims if a["label"] != ".tab-indicator"]
        record("reduced motion: the content only fades, over --motion-fast",
               content and all("transform" not in a["frames"] and a["duration"] == 160 for a in content),
               {(a["duration"], "transform" in a["frames"]) for a in content})
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
