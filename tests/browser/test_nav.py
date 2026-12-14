"""Round 6, Part A: the navigation bar.

Sticky on all three tabs (at 0, 50 and 100% of the page), on the content's
left edge, the right tab marked, keyboard order, the skip link, the call to
action, phones (one line, 44px targets), both themes, and nothing hidden
behind the bar (side-dot jumps, anchors, the pinned Journey).

    MOTION_TEST_LIBS=... python3 tests/browser/test_nav.py
"""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def open_page(b, path="/", **kw):
    ctx = await b.new_context(**({"viewport": {"width": 1440, "height": 900}} | kw))
    await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(BASE + path)
    await page.wait_for_timeout(1500)
    return ctx, page, errors

NAV_STATE = """() => { const n = document.getElementById('siteNav'), r = n.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { top: Math.round(r.top), h: Math.round(r.height), onTop: !!(hit && n.contains(hit)),
           active: (document.querySelector('.tab-btn[aria-current="page"]') || {}).dataset?.tab || null,
           currents: document.querySelectorAll('.tab-btn[aria-current="page"]').length }; }"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------- sticky on every tab, at the top, middle and bottom ----------
        for cs in ("light", "dark"):
            ctx, page, errors = await open_page(b, color_scheme=cs)
            for tab in ("dashboard", "chat", "sources", "about"):
                await page.click(f"#tabbtn-{tab}")
                await page.wait_for_timeout(700)
                states = []
                for frac in (0, 0.5, 1):
                    await page.evaluate(f"window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * {frac})")
                    await page.wait_for_timeout(400)
                    states.append(await page.evaluate(NAV_STATE))
                ok = all(s["top"] == 0 and s["h"] == 56 and s["onTop"] and s["active"] == tab and s["currents"] == 1 for s in states)
                record(f"{cs}, {tab}: the bar stays at the top, on top, at 0/50/100% of the page, with the right tab marked", ok, states)
            bg = await page.evaluate("getComputedStyle(document.getElementById('siteNav')).backgroundColor")
            record(f"{cs}: the bar's background is the theme's translucent token", "rgba" in bg and ("0.78" in bg or "0.82" in bg), bg)
            record(f"{cs}: no page errors", not errors, errors[:2])
            await ctx.close()

        # ---------- the brand on the content's left edge ----------
        for w in (1440, 1280, 1024):
            ctx, page, _ = await open_page(b, viewport={"width": w, "height": 900})
            await page.evaluate("window.scrollTo(0, 1200)"); await page.wait_for_timeout(400)
            d = await page.evaluate("""() => [document.querySelector('.nav-brand').getBoundingClientRect().left,
                document.querySelector('#dashStory .ds-head').getBoundingClientRect().left]""")
            record(f"{w}px: the brand's left edge matches the Dashboard headings' (within 2px)", abs(d[0] - d[1]) <= 2, d)
            await ctx.close()

        # ---------- the scrolled state, the indicator, the call to action ----------
        ctx, page, _ = await open_page(b)
        sh = await page.evaluate("[document.getElementById('siteNav').classList.contains('is-scrolled'), getComputedStyle(document.getElementById('siteNav'), '::after').opacity]")
        await page.evaluate("window.scrollTo(0, 40)"); await page.wait_for_timeout(500)
        sh2 = await page.evaluate("[document.getElementById('siteNav').classList.contains('is-scrolled'), getComputedStyle(document.getElementById('siteNav'), '::after').opacity]")
        record("the hairline and shadow appear once the page has scrolled more than 8px", sh == [False, "0"] and sh2 == [True, "1"], (sh, sh2))
        ind = await page.evaluate("""() => { const i = document.querySelector('.tab-indicator').getBoundingClientRect(), t = document.querySelector('.tab-btn[aria-current]');
            const cs = getComputedStyle(t), r = t.getBoundingClientRect();
            return [Math.round(i.left - (r.left + parseFloat(cs.paddingLeft))), Math.round(i.width - (r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)))]; }""")
        record("the underline sits under the active tab's label", abs(ind[0]) <= 1 and abs(ind[1]) <= 1, ind)
        await page.click("#navCta"); await page.wait_for_timeout(600)
        c = await page.evaluate("[document.getElementById('tab-chat').classList.contains('active'), document.activeElement && document.activeElement.id, document.querySelector('#navCta .nav-cta-text').textContent, location.hash]")
        record("'Ask the data' opens the Chat with the cursor in the question box; there it becomes 'New chat'", c == [True, "question", "New chat", "#chat"], c)
        await ctx.close()

        # ---------- keyboard: skip link, then brand, tabs, call to action ----------
        ctx, page, _ = await open_page(b)
        await page.keyboard.press("Tab")
        await page.wait_for_timeout(300)  # the skip link slides in over --motion-fast
        skip = await page.evaluate("[document.activeElement.className, document.activeElement.getBoundingClientRect().top >= 0]")
        order = []
        for _ in range(6):
            await page.keyboard.press("Tab")
            order.append(await page.evaluate("document.activeElement.id || document.activeElement.className"))
        record("Tab order: skip link (visible when focused), brand, Explore Data, Chat, Sources, About, call to action",
               skip == ["skip-link", True] and order == ["navBrand", "tabbtn-dashboard", "tabbtn-chat", "tabbtn-sources", "tabbtn-about", "navCta"], (skip, order))
        await page.focus("#tabbtn-dashboard"); await page.keyboard.press("Enter"); await page.wait_for_timeout(300)
        await page.focus("#tabbtn-about"); await page.keyboard.press("Enter"); await page.wait_for_timeout(500)
        st = await page.evaluate(NAV_STATE)
        record("Enter on a tab link opens it (hash route kept)", st["active"] == "about" and await page.evaluate("location.hash") == "#about", st)
        await page.focus(".skip-link"); await page.keyboard.press("Enter"); await page.wait_for_timeout(300)
        record("the skip link moves focus to the content", await page.evaluate("document.activeElement.id") == "main")
        await ctx.close()

        # ---------- nothing hides behind the bar ----------
        ctx, page, _ = await open_page(b)
        await page.evaluate("document.querySelector('.ds-dotnav') && document.querySelector('.ds-dotnav').classList.add('is-shown')")
        dots = await page.evaluate("[...document.querySelectorAll('.ds-dot-btn')].map(b => b.getAttribute('data-target'))")
        bad = []
        for tgt in dots[1:4]:
            await page.evaluate(f"document.querySelector('.ds-dot-btn[data-target=\"{tgt}\"]').click()")
            await page.wait_for_timeout(1600)
            top = await page.evaluate(f"document.getElementById('{tgt}').getBoundingClientRect().top")
            if top < 56: bad.append((tgt, top))
        record("side-dot jumps land below the bar", dots and not bad, (dots[:4], bad))
        await ctx.close()
        ctx, page, _ = await open_page(b, "/#about-me")  # round 8: Music and the Journey are in About Me
        await page.evaluate("document.getElementById('abMusic').scrollIntoView({block: 'start'})"); await page.wait_for_timeout(500)
        top = await page.evaluate("document.getElementById('abMusic').getBoundingClientRect().top")
        record("an anchor stops below the bar (scroll-margin-top)", 56 <= top <= 80, top)
        # The Journey: its stage stops below the bar while it plays.
        await page.evaluate("""() => { const t = document.querySelector('.ab-journey'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY + 300); }""")
        await page.wait_for_timeout(900)
        j = await page.evaluate("""() => { const st = document.querySelector('.ab-journey [data-stage]'); return st ? [Math.round(st.getBoundingClientRect().top), getComputedStyle(st).position] : null; }""")
        record("the pinned Journey sits below the bar", j and j[0] >= 56, j)
        await ctx.close()

        # ---------- phones ----------
        for cs in ("light", "dark"):
            ctx, page, errors = await open_page(b, viewport={"width": 390, "height": 844}, color_scheme=cs, has_touch=True)
            ph = await page.evaluate("""() => { const items = [document.querySelector('.nav-brand'), ...document.querySelectorAll('.tab-btn')];
              const rs = items.map(e => e.getBoundingClientRect());
              return { h: Math.round(document.getElementById('siteNav').getBoundingClientRect().height), oneLine: rs.every(r => Math.abs(r.top + r.height / 2 - (rs[0].top + rs[0].height / 2)) < 2),
                       minTarget: Math.min(...rs.map(r => Math.min(r.width, r.height))), right: Math.round(rs[rs.length - 1].right),
                       word: document.querySelector('.nav-brand').textContent.trim(), mark: !!document.querySelector('.nav-brand img, .nav-mark'),
                       labels: [...document.querySelectorAll('.tab-btn')].map(e => e.textContent.trim()), overflow: document.documentElement.scrollWidth > innerWidth }; }""")
            record(f"390px {cs}: 52px bar, one line, the text brand and four destinations, targets at least 44px, no overflow",
                   ph["h"] == 52 and ph["oneLine"] and ph["minTarget"] >= 44 and ph["word"] == "UN MCP" and not ph["mark"]
                   and ph["labels"] == ["Explore Data", "Chat", "Sources", "About"] and ph["right"] <= 390 and not ph["overflow"], ph)
            await ctx.close()

        # ---------- reduced motion: the underline is placed, not animated ----------
        ctx, page, _ = await open_page(b, reduced_motion="reduce")
        await page.click("#tabbtn-about"); await page.wait_for_timeout(100)
        n = await page.evaluate("document.querySelector('.tab-indicator').getAnimations().length")
        record("reduced motion: the underline jumps to the new tab", n == 0, n)
        await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
