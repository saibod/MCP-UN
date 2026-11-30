import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        iphone = p.devices["iPhone 13"]
        context = await browser.new_context(**iphone)
        page = await context.new_page()
        await page.goto(BASE + "/")
        is_touch = await page.evaluate("window.matchMedia('(hover: none), (pointer: coarse)').matches")
        record("touch emulation detected as touch device", is_touch)
        # top-level `const` doesn't attach to `window` in real browsers either -
        # verify behavior instead: move the "mouse" a lot and confirm the gaze
        # image never changes from its initial neutral src on a touch device.
        initial_src = await page.eval_on_selector(".tab-panel.active .gaze-avatar", "el => el.src")
        for x, y in [(50, 50), (300, 700), (10, 10), (380, 800)]:
            await page.mouse.move(x, y)
        await page.wait_for_timeout(200)
        after_src = await page.eval_on_selector(".tab-panel.active .gaze-avatar", "el => el.src")
        record("gaze tracking never engages on touch device despite pointer moves", after_src == initial_src, f"{initial_src} vs {after_src}")
        # tap the portrait - theme toggle should still work
        await page.tap(".tab-panel.active .avatar-wrap")
        theme = await page.evaluate("document.documentElement.getAttribute('data-theme')")
        record("tap on portrait still toggles theme on touch devices", theme == "light")
        await browser.close()
    failed = [r for r in results if not r[1]]
    sys.exit(1 if failed else 0)

asyncio.run(main())
