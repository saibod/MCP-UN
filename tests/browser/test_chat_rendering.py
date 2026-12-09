import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))


async def ask_mocked(page, answer_text, tool_used="search_reports"):
    await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
    await page.route("**/api/ask", lambda route: asyncio.ensure_future(route.fulfill(
        status=200, content_type="application/json",
        body=json.dumps({"answer": answer_text, "tool_used": tool_used, "tool_args": {}, "chart": None, "category": "un_question"})
    )))
    await page.fill("#question", "test question")
    await page.click("#askBtn")
    await page.wait_for_function(
        "document.querySelector('.turn-content')?.innerHTML.trim().length > 0", timeout=5000
    )
    await page.wait_for_timeout(200)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- Internal tool name never rendered ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(300)
        await ask_mocked(page, "UNHCR reports 117.8 million displaced.", tool_used="search_reports")
        page_text = await page.evaluate("document.body.textContent")
        record("'search_reports' never appears anywhere on screen", "search_reports" not in page_text, "found it!" if "search_reports" in page_text else "")
        badge_count = await page.eval_on_selector_all(".badge", "els => els.length")
        record("no .badge element rendered at all", badge_count == 0, badge_count)
        content_text = await page.eval_on_selector(".turn-content", "el => el.textContent")
        record("answer text still renders correctly without the badge", "117.8 million" in content_text, content_text[:100])
        await page.close()

        # ---------------- Safe Markdown rendering: no raw escape characters visible ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(300)
        md_answer = (
            "# Refugee Basics\n\n"
            "A refugee is **outside their country** and cannot return due to persecution.\n\n"
            "Key points:\n"
            "- Outside their country\n"
            "- Fears persecution\n"
            "- Cannot get protection at home\n\n"
            "| Term | Meaning |\n"
            "|------|---------|\n"
            "| Refugee | Claim accepted |\n"
            "| Asylum seeker | Claim pending |\n\n"
            "See [UNHCR](https://www.unhcr.org/about-unhcr/overview/1951-refugee-convention) for more."
        )
        await ask_mocked(page, md_answer, tool_used=None)
        raw_html = await page.eval_on_selector(".turn-content", "el => el.innerHTML")
        visible_text = await page.eval_on_selector(".turn-content", "el => el.textContent")
        record("no literal ** visible in rendered text", "**" not in visible_text, visible_text[:200])
        record("no literal markdown heading # visible in rendered text", not visible_text.strip().startswith("#"), visible_text[:60])
        record("no literal table pipe | visible in rendered text", "|" not in visible_text, visible_text[:200])
        record("bold text became a real <strong> element", "<strong>outside their country</strong>" in raw_html, raw_html[:300])
        record("heading became a real <h3> element", "<h3>Refugee Basics</h3>" in raw_html, raw_html[:120])
        record("list became a real <ul><li> structure", "<ul><li>Outside their country</li>" in raw_html, raw_html[:400])
        record("table became a real <table> element", "<table class=\"answer-table\">" in raw_html, raw_html[:600])
        record("link became a real, safe <a> element", '<a href="https://www.unhcr.org/about-unhcr/overview/1951-refugee-convention" target="_blank" rel="noopener noreferrer">UNHCR</a>' in raw_html, raw_html[-300:])
        await page.close()

        # ---------------- XSS/injection safety: literal HTML in the answer is neutralized ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(300)
        dialogs = []
        page.on("dialog", lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
        malicious = 'Refugees <img src=x onerror="alert(1)"> are protected. <script>alert(2)</script>'
        await ask_mocked(page, malicious, tool_used=None)
        await page.wait_for_timeout(300)
        record("no alert/dialog fired from injected HTML in the answer", len(dialogs) == 0, dialogs)
        rendered_html = await page.eval_on_selector(".turn-content", "el => el.innerHTML")
        # The literal words "script"/"onerror" are expected to appear as
        # inert, safely-escaped text (&lt;script&gt;, &lt;img ... onerror=...&gt;)
        # - what actually matters is that no real <script> or <img ...> tag
        # was created, which img_or_script_tag_count (via querySelectorAll,
        # which only ever matches real parsed elements, never text content)
        # proves directly.
        img_or_script_tag_count = await page.eval_on_selector(
            ".turn-content", "el => el.querySelectorAll('script, img').length"
        )
        record("no real <script> or <img> element was created from the answer text", img_or_script_tag_count == 0, rendered_html[:300])
        await page.close()

        # ---------------- Javascript: link is not turned into a clickable link ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(300)
        js_link_answer = "Click [here](javascript:alert(1)) for details."
        await ask_mocked(page, js_link_answer, tool_used=None)
        html2 = await page.eval_on_selector(".turn-content", "el => el.innerHTML")
        record("a javascript: URL is never turned into a real link", "javascript:" not in html2 or "<a " not in html2, html2[:200])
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
