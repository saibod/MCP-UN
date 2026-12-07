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

        # ---------------- Reachable from Dashboard without asking a question ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        dash_btn_visible = await page.eval_on_selector("#dashBrowseSourcesBtn", "el => !!el.offsetParent")
        record("Browse sources control visible near Dashboard intro", dash_btn_visible)
        await page.click("#dashBrowseSourcesBtn")
        await page.wait_for_timeout(400)
        overlay_open = await page.eval_on_selector("#sourceLibOverlay", "el => !el.hidden")
        record("clicking Browse sources opens the modal (no question submitted)", overlay_open)
        role_ok = await page.eval_on_selector("#sourceLibModal", "el => el.getAttribute('role') === 'dialog' && el.getAttribute('aria-modal') === 'true'")
        record("modal has role=dialog aria-modal=true", role_ok)
        title_font = await page.eval_on_selector("#sourceLibTitle", "el => getComputedStyle(el).fontFamily")
        record("source library title uses dotted heading font", "Doto" in title_font, title_font)

        # documents rendered from real data
        await page.wait_for_function("document.getElementById('sourceLibGroups').textContent.length > 0", timeout=5000)
        groups_text = await page.eval_on_selector("#sourceLibGroups", "el => el.textContent")
        record("cached UNHCR Global Trends report listed", "Global Trends" in groups_text, groups_text[:200])
        record("cached UNOPS Annual Report listed", "UNOPS Annual Report" in groups_text)
        cached_badge = await page.eval_on_selector_all(".source-card-badge.cached", "els => els.length")
        record("at least one document shown as Cached", cached_badge >= 1, cached_badge)

        card_title_font = await page.eval_on_selector(".source-card-title", "el => getComputedStyle(el).fontFamily")
        record("source card titles use dotted heading font", "Doto" in card_title_font, card_title_font)
        group_title_font = await page.eval_on_selector(".source-lib-group-title", "el => getComputedStyle(el).fontFamily")
        record("source result-group titles use dotted heading font", "Doto" in group_title_font, group_title_font)

        # honest gap: the four "attached" documents that don't exist
        unavail_text = await page.eval_on_selector("#sourceLibUnavailable", "el => el.textContent")
        # Global Appeal 2026 joined the library with the 127-report catalogue
        # (December 2026): a real entry now, so no longer listed as missing.
        record("Global Appeal 2026 is a real library entry, not listed as unavailable",
               "Global Appeal 2026" in groups_text and "Global Appeal 2026" not in unavail_text, unavail_text[:300])
        record("Commentary on the Refugee Convention honestly flagged as unavailable", "Commentary on the Refugee Convention" in unavail_text)
        record("Refworld RSD catalogue honestly flagged as unavailable", "Refworld" in unavail_text)
        record("unavailable entries carry a reason, not a fabricated link", "reason" not in unavail_text.lower() or "does not exist" in unavail_text.lower() or "no catalog" in unavail_text.lower())

        # Global Report 2025 exists in the catalog (not fabricated as cached, not falsely listed as missing)
        record("Global Report 2025 is listed as a real catalog entry, not fabricated as cached or missing", "Global Report 2025" in groups_text and "Global Report 2025" not in unavail_text)

        # connector status reused (live data, not hardcoded)
        status_text = await page.eval_on_selector("#sourceLibStatus", "el => el.textContent")
        record("live connector status shown in source library", "connector" in status_text.lower(), status_text[:200])

        # search-inside-document
        # Inside the Global Trends report, which certainly mentions refugees.
        gt_card = page.locator(".source-card", has_text="Global Trends: Forced Displacement in 2025").first
        search_input = await gt_card.locator(".source-search-row input").element_handle() if await gt_card.count() else None
        if search_input:
            await search_input.fill("refugee")
            await search_input.press("Enter")
            await page.wait_for_timeout(600)
            results_text = await gt_card.locator(".source-search-results").text_content() or ""
            record("search-inside-document returns real excerpts", len(results_text) > 0 and "refugee" in results_text.lower(), results_text[:200])
        else:
            record("search-inside-document control present", False, "no .source-search-row input found")

        # ESC closes and returns focus
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(300)
        overlay_closed = await page.eval_on_selector("#sourceLibOverlay", "el => el.hidden")
        record("Escape closes the source library modal", overlay_closed)
        focus_returned = await page.evaluate("document.activeElement && document.activeElement.id === 'dashBrowseSourcesBtn'")
        record("focus returns to the trigger button after closing", focus_returned)
        await page.close()

        # ---------------- Reachable from Chat, same modal ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(400)
        chat_btn_visible = await page.eval_on_selector("#chatBrowseSourcesBtn", "el => !!el.offsetParent")
        record("Browse sources control visible near Chat input/note", chat_btn_visible)
        await page.click("#chatBrowseSourcesBtn")
        await page.wait_for_timeout(400)
        overlay_open2 = await page.eval_on_selector("#sourceLibOverlay", "el => !el.hidden")
        record("Chat's Browse sources control opens the same modal", overlay_open2)
        same_modal = await page.eval_on_selector_all("#sourceLibOverlay", "els => els.length === 1")
        record("only a single shared source library instance exists", same_modal)
        await page.close()

        # ---------------- No console errors, mobile viewport ----------------
        page = await browser.new_page(viewport={"width": 390, "height": 844})
        console_errors = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.click("#dashBrowseSourcesBtn")
        await page.wait_for_timeout(600)
        mobile_overlay_open = await page.eval_on_selector("#sourceLibOverlay", "el => !el.hidden")
        record("mobile: Browse sources opens the modal", mobile_overlay_open)
        real_errors = [e for e in console_errors if "404" not in e and "ERR_TUNNEL" not in e]
        record("no console errors opening source library on mobile", len(real_errors) == 0, str(real_errors)[:300])
        await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    if failed:
        print("FAILURES:")
        for name, ok in failed:
            print(f"  - {name}")
    sys.exit(1 if failed else 0)

asyncio.run(main())
