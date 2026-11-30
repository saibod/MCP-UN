import asyncio, random, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(500)

        min_body_opacity = 1.0
        min_h1_opacity = 1.0
        blanked_frames = 0
        moves = 0
        end_time = asyncio.get_event_loop().time() + 20
        while asyncio.get_event_loop().time() < end_time:
            x = random.randint(0, 1439)
            y = random.randint(0, 899)
            await page.mouse.move(x, y)
            moves += 1
            if moves % 25 == 0:
                state = await page.evaluate("""() => {
                    const body = getComputedStyle(document.body);
                    const h1 = document.querySelector('.site-header h1');
                    return {
                        bodyOpacity: parseFloat(body.opacity),
                        bodyVisibility: body.visibility,
                        h1Visible: h1 ? getComputedStyle(h1).visibility !== 'hidden' && getComputedStyle(h1).opacity !== '0' : null,
                    };
                }""")
                min_body_opacity = min(min_body_opacity, state["bodyOpacity"])
                if state["bodyVisibility"] == "hidden" or state["h1Visible"] is False:
                    blanked_frames += 1

        print(f"moves: {moves}, min body opacity: {min_body_opacity}, blanked frame samples: {blanked_frames}")
        ok = min_body_opacity >= 0.99 and blanked_frames == 0
        print("PASS" if ok else "FAIL", "- rapid pointer movement never blanks page content")
        await browser.close()
        sys.exit(0 if ok else 1)


asyncio.run(main())
