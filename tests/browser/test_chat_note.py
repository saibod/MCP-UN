import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

EXPECTED = (
    "Built mainly from public UNHCR and UNOPS repositories, combining cached reports, "
    "live APIs and data I have cross checked through my work on this project. AI helps "
    "retrieve and explain the material, but mistakes can still happen. If you spot one, "
    "please flag it and I'll update it as soon as possible. Follow up questions keep the "
    "recent conversation context."
)

async def check_theme(page, label):
    text = await page.eval_on_selector(".cost-note", "el => el.textContent.trim().replace(/\\s+/g, ' ')")
    record(f"[{label}] exact required copy present", text == EXPECTED, text[:120])
    record(f"[{label}] no emoji present", not any(ord(c) > 0x2190 for c in text), text[:60])

    link = await page.query_selector(".cost-note a")
    href = await link.get_attribute("href") if link else None
    aria_label = await link.get_attribute("aria-label") if link else None
    record(f"[{label}] 'flag it' is a real link", link is not None)
    record(f"[{label}] link points at mailto with correct subject", href is not None and href.startswith("mailto:") and "subject=Possible%20data%20issue%20on%20the%20UN%20data%20explorer" in href, href)
    record(f"[{label}] link accessible name explains it reports a data error", aria_label is not None and "error" in aria_label.lower(), aria_label)
    record(f"[{label}] link does not leak question/session/PII", href is not None and "question" not in href.lower() and "session" not in href.lower() and "?q=" not in href, href)
    # WCAG contrast for .cost-note (both themes) is verified in test_contrast_scan.py,
    # which already exercises the real dark->light theme switch against effective
    # backgrounds - not duplicated here.


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(400)
        await check_theme(page, "dark")

        await page.click(".tab-panel.active .avatar-wrap")
        await page.wait_for_timeout(300)
        theme = await page.evaluate("document.documentElement.getAttribute('data-theme')")
        record("switched to light theme for the light-mode check", theme == "light", theme)
        await check_theme(page, "light")
        await page.close()
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    if failed:
        print("FAILURES:")
        for name, ok in failed:
            print(f"  - {name}")
        sys.exit(1)

asyncio.run(main())
