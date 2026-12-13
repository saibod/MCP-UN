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
        responses = {}
        page.on("response", lambda r: responses.update({r.url: r.status}) if "/static/fonts/doto/" in r.url else None)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1000)

        font_css_loaded = any("doto.css" in u and s == 200 for u, s in responses.items())
        record("local doto.css loads (200)", font_css_loaded, str(responses))

        fonts_ready = await page.evaluate("document.fonts.ready.then(() => true)")
        await page.wait_for_timeout(300)
        doto_loaded = await page.evaluate("""() => {
            const list = [];
            document.fonts.forEach(f => list.push(f.family + ' ' + f.weight + ' ' + f.status));
            return list.filter(f => f.toLowerCase().includes('doto'));
        }""")
        record("Doto font faces registered", len(doto_loaded) > 0, str(doto_loaded))

        h1_font = await page.eval_on_selector(".header-text h1", "el => getComputedStyle(el).fontFamily")
        record("h1 uses Doto in its font stack", "Doto" in h1_font, h1_font)
        h2_font = await page.eval_on_selector("#dashStory .ds-chapter h2", "el => getComputedStyle(el).fontFamily")
        record("dashboard h2 uses Doto", "Doto" in h2_font, h2_font)
        # Round 7: the Chat's start columns are headed in Doto ("Not sure where to start?", "What people are asking").
        board_label_font = await page.eval_on_selector("#startTryH", "el => getComputedStyle(el).fontFamily")
        record("the Chat's start headings use Doto", "Doto" in board_label_font, board_label_font)

        # Body text must NOT use Doto
        await page.click("#tabbtn-dashboard")
        await page.wait_for_timeout(500)
        definition_font = await page.eval_on_selector("#dashStory .ds-line", "el => getComputedStyle(el).fontFamily")
        record("story lines do NOT use Doto", "Doto" not in definition_font, definition_font)
        # The one exception (Saber's v2 brief, 7 December 2026): the
        # timeline's final 117.8 million lands in Doto.
        number_font = await page.eval_on_selector("#dashStory .ds-num:not(.ds-tl-final)", "el => getComputedStyle(el).fontFamily")
        record("big numbers do NOT use Doto (readable figures)", "Doto" not in number_font, number_font)
        final_font = await page.eval_on_selector("#dashStory .ds-tl-final", "el => getComputedStyle(el).fontFamily")
        record("...except the timeline's final number, which lands in Doto", "Doto" in final_font, final_font)

        # Multilingual intro rotator must not use Doto (no Arabic/CJK glyphs in Doto)
        intro_font = await page.eval_on_selector(".intro-text", "el => getComputedStyle(el).fontFamily")
        record("multilingual intro rotator does NOT use Doto", "Doto" not in intro_font, intro_font)

        # No layout shift: reserve stable dimensions
        h1_before = await page.eval_on_selector(".tab-panel.active .header-text h1", "el => el.getBoundingClientRect().height")
        record("h1 has non-zero rendered height (no collapse while font loads)", h1_before > 0, h1_before)

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
