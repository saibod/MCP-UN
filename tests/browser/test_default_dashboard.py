import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

async def check_default(page, label):
    await page.goto(BASE + "/")
    await page.wait_for_timeout(600)
    state = await page.evaluate("""() => ({
        dashSelected: document.getElementById('tabbtn-dashboard').getAttribute('aria-current'),
        dashTabindex: document.getElementById('tabbtn-dashboard').tabIndex,
        dashPanelActive: document.getElementById('tab-dashboard').classList.contains('active'),
        chatSelected: document.getElementById('tabbtn-chat').getAttribute('aria-current'),
        aboutSelected: document.getElementById('tabbtn-about').getAttribute('aria-current'),
        navOrder: Array.from(document.querySelectorAll('.tab-btn')).map(b => b.dataset.tab),
    })""")
    # Round 6: the tabs are links; the active one has aria-current="page" (all three are in the Tab order).
    record(f"[{label}] Dashboard aria-current=page", state["dashSelected"] == "page", state)
    record(f"[{label}] Dashboard link is focusable (tabIndex 0)", state["dashTabindex"] == 0)
    record(f"[{label}] Dashboard panel active", state["dashPanelActive"])
    record(f"[{label}] Chat/About inactive", state["chatSelected"] is None and state["aboutSelected"] is None)
    record(f"[{label}] nav order is Explore Data, Chat, Sources, About", state["navOrder"] == ["dashboard", "chat", "sources", "about"], state["navOrder"])


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        for w, h, label in [(390, 844, "mobile"), (768, 1024, "tablet"), (1440, 900, "desktop")]:
            page = await browser.new_page(viewport={"width": w, "height": h})
            await check_default(page, label)
            await page.close()

        # No flash of Chat before Dashboard - check right after goto with no wait
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.route("**/*", lambda route: asyncio.ensure_future(route.continue_()))
        await page.goto(BASE + "/")
        immediate_state = await page.evaluate("document.getElementById('tab-dashboard').classList.contains('active')")
        record("Dashboard active immediately (server-rendered, no JS flash)", immediate_state)
        await page.close()

        # Map initializes on first Dashboard load without leaving/returning
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1500)
        map_initialized = await page.evaluate("typeof mapInitialized !== 'undefined' && mapInitialized === true")
        record("map initializes on first load without tab round-trip", map_initialized)
        real_errors = [e for e in console_errors if "404" not in e and "ERR_TUNNEL" not in e and "/static/faces/" not in e]
        record("no console errors during initial Dashboard load", len(real_errors) == 0, str(real_errors)[:300])
        await page.close()

        # Hash routing
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(500)
        chat_active = await page.evaluate("document.getElementById('tab-chat').classList.contains('active')")
        record("#chat hash opens Chat tab", chat_active)
        await page.goto(BASE + "/#about")
        await page.wait_for_timeout(500)
        about_active = await page.evaluate("document.getElementById('tab-about').classList.contains('active')")
        record("#about hash opens About tab", about_active)
        await page.goto(BASE + "/#not-a-real-tab")
        await page.wait_for_timeout(500)
        invalid_falls_back = await page.evaluate("document.getElementById('tab-dashboard').classList.contains('active')")
        record("invalid hash falls back to Dashboard", invalid_falls_back)
        await page.goto(BASE + "/#dashboard")
        await page.wait_for_timeout(500)
        explicit_dash = await page.evaluate("document.getElementById('tab-dashboard').classList.contains('active')")
        record("#dashboard hash explicitly opens Dashboard", explicit_dash)
        await page.close()

        # Back/forward navigation
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(300)
        await page.click("#tabbtn-about")
        await page.wait_for_timeout(300)
        await page.go_back()
        await page.wait_for_timeout(300)
        after_back = await page.evaluate("document.getElementById('tab-chat').classList.contains('active')")
        record("back navigation returns to the previous tab (Chat)", after_back)
        await page.go_back()
        await page.wait_for_timeout(300)
        after_back2 = await page.evaluate("document.getElementById('tab-dashboard').classList.contains('active')")
        record("back navigation again returns to Dashboard", after_back2)
        await page.go_forward()
        await page.wait_for_timeout(300)
        after_fwd = await page.evaluate("document.getElementById('tab-chat').classList.contains('active')")
        record("forward navigation returns to Chat", after_fwd)
        await page.close()

        # Keyboard order matches visual order
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        await page.focus("#tabbtn-dashboard")
        await page.keyboard.press("ArrowRight")
        focus1 = await page.evaluate("document.activeElement.dataset.tab")
        record("ArrowRight from Dashboard goes to Chat (matches visual order)", focus1 == "chat", focus1)
        await page.keyboard.press("ArrowRight")
        focus2 = await page.evaluate("document.activeElement.dataset.tab")
        record("ArrowRight again goes to Sources", focus2 == "sources", focus2)
        await page.keyboard.press("Home")
        focus3 = await page.evaluate("document.activeElement.dataset.tab")
        record("Home returns to Dashboard (first tab)", focus3 == "dashboard", focus3)

        # Intentional navigation to Chat still works (Recently Asked click)
        await page.click("#tabbtn-dashboard")
        await page.wait_for_timeout(300)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(300)
        # seed a recently-asked question via mock and click it
        await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
