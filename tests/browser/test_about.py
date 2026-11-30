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
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.click("#tabbtn-about")
        await page.wait_for_timeout(800)

        intro_text = await page.eval_on_selector("#aboutIntro", "el => el.textContent")
        record("intro copy rendered", "Hello, I'm Saber." in intro_text, intro_text[:60])
        record("intro mentions Comperi/International Matters", "Comperi" in intro_text and "International Matters" in intro_text)

        career_count = await page.eval_on_selector_all("#careerList .xsection", "els => els.length")
        record("17 career entries rendered", career_count == 17, f"got {career_count}")

        # Click "Taiwan" internal link
        taiwan_btn = page.locator('.about-link-internal[data-target="taiwan"]').first
        await taiwan_btn.click()
        await page.wait_for_timeout(500)
        taiwan_expanded = await page.eval_on_selector("#taiwan-head", "el => el.getAttribute('aria-expanded')")
        record("clicking Taiwan opens+expands the Taiwan entry", taiwan_expanded == "true")
        focused_id = await page.evaluate("document.activeElement.id")
        record("focus moves to the Taiwan heading", focused_id == "taiwan-head", focused_id)
        url_hash = await page.evaluate("location.hash")
        record("URL hash updates to #taiwan", url_hash == "#taiwan", url_hash)

        # ReDI School
        await page.click('.about-link-internal[data-target="redi"]')
        await page.wait_for_timeout(400)
        redi_expanded = await page.eval_on_selector("#redi-head", "el => el.getAttribute('aria-expanded')")
        record("clicking ReDI School opens its entry", redi_expanded == "true")
        # Taiwan should STILL be open too (multiple sections open at once)
        taiwan_still_open = await page.eval_on_selector("#taiwan-head", "el => el.getAttribute('aria-expanded')")
        record("previously opened section (Taiwan) stays open", taiwan_still_open == "true")

        # BJJ
        await page.click('.about-link-internal[data-target="bjj"]')
        await page.wait_for_timeout(400)
        bjj_expanded = await page.eval_on_selector("#bjj-head", "el => el.getAttribute('aria-expanded')")
        record("clicking BJJ tournaments opens its entry", bjj_expanded == "true")

        # External links: Comperi -> SoundCloud, International Matters -> YouTube
        comperi_href = await page.eval_on_selector('#aboutIntro a[href*="soundcloud"]', "el => el.href")
        record("Comperi links to SoundCloud", "on.soundcloud.com/TkCxhBABopUuaZk90C" in comperi_href, comperi_href)
        intl_href = await page.eval_on_selector('#aboutIntro a[href*="youtube"]', "el => el.href")
        record("International Matters links to YouTube", "youtube.com/@internationalmattermusic" in intl_href, intl_href)
        comperi_target = await page.eval_on_selector('#aboutIntro a[href*="soundcloud"]', "el => el.target")
        comperi_rel = await page.eval_on_selector('#aboutIntro a[href*="soundcloud"]', "el => el.rel")
        record("Comperi link opens new tab with noopener/noreferrer", comperi_target == "_blank" and "noopener" in comperi_rel and "noreferrer" in comperi_rel, f"{comperi_target} {comperi_rel}")

        # "This dashboard" opens vibeCoding entry with the vercel link
        await page.click('.about-link-internal[data-target="vibeCoding"]')
        await page.wait_for_timeout(400)
        vc_expanded = await page.eval_on_selector("#vibeCoding-head", "el => el.getAttribute('aria-expanded')")
        record("'This dashboard' opens the project entry", vc_expanded == "true")
        vercel_link = await page.eval_on_selector('#vibeCoding a[href*="vercel.app"]', "el => el.href")
        record("project entry links to the temporary website", "outside-ochre.vercel.app" in vercel_link, vercel_link)

        # Claude Code / Codex / Kimi K2.6 -> Resources section, Build tools filter
        await page.click('.about-link-tool[data-tool-target="claude-code"]')
        await page.wait_for_timeout(500)
        filter_active = await page.eval_on_selector('.resource-filter-btn[data-filter="build-tools"]', "el => el.classList.contains('active')")
        record("clicking Claude Code switches to the Build tools filter", filter_active)
        claude_card_visible = await page.eval_on_selector("#claude-code", "el => !!el")
        record("Claude Code card is present after filtering", claude_card_visible)

        # CV button gracefully disabled (no CV file exists yet)
        cv_disabled = await page.eval_on_selector("#cvDownloadBtn", "el => el.getAttribute('aria-disabled')")
        cv_text = await page.eval_on_selector("#cvDownloadBtn", "el => el.textContent")
        record("CV button gracefully disabled (no file yet)", cv_disabled == "true", cv_text)

        # Resource filters: category counts
        all_count = await page.eval_on_selector_all("#resourceGrid .project-card", "els => els.length")
        await page.click('.resource-filter-btn[data-filter="creative"]')
        await page.wait_for_timeout(300)
        creative_count = await page.eval_on_selector_all("#resourceGrid .project-card", "els => els.length")
        record("Creative Side Projects filter shows exactly 3 cards", creative_count == 3, f"got {creative_count}")
        record("All filter shows more than creative-only", all_count > creative_count)

        # Music card details for creative filter
        waveform_present = await page.eval_on_selector_all("#resourceGrid .music-card .waveform", "els => els.length")
        record("music cards have a waveform detail", waveform_present == 3, f"{waveform_present}")
        collab_note = await page.eval_on_selector("#resourceGrid", "el => el.textContent.includes('collaborator')")
        record("Comperi credited as a collaborator", collab_note)

        # No console errors from About rendering
        real_errors = [e for e in console_errors if "404" not in e and "/static/faces/" not in e and "ERR_TUNNEL" not in e]
        record("no console errors on About tab", len(real_errors) == 0, str(real_errors)[:300])

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
