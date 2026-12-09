"""Part D: source chips by tier, the quiet web line, and the
"Checking official UN websites…" status. /api/ask and /api/ask-status are mocked."""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

WEB_ANSWER = {
    "answer": "UNICEF said this week that...", "chart": None, "category": "un_question", "web_used": True,
    "tools_called": ["search_reports", "search_un_web", "fetch_un_page"],
    "sources": [
        {"title": "UNICEF Annual Report 2025", "url": "https://www.unicef.org/reports/annual-report-2025", "tier": "library", "in_full": True},
        {"title": "UNICEF press release", "url": "https://www.unicef.org/press-releases/x", "tier": "web_read", "date": "2026-12-08"},
        {"title": "Another UNICEF page", "url": "https://www.unicef.org/y", "tier": "web_snippet"},
        {"title": "UNHCR Refugee Data Finder", "url": "https://www.unhcr.org/refugee-statistics/", "tier": "live_api"},
    ],
}


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme_w in (1440, 390):
            page = await browser.new_page(viewport={"width": theme_w, "height": 900})
            release = asyncio.Event()

            async def ask_route(route):
                await release.wait()
                await route.fulfill(status=200, content_type="application/json", body=json.dumps(WEB_ANSWER))

            await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
            await page.route("**/api/ask", lambda r: asyncio.ensure_future(ask_route(r)))
            await page.route("**/api/ask-status*", lambda r: asyncio.ensure_future(r.fulfill(status=200, content_type="application/json", body='{"stage": "web"}')))
            await page.goto(BASE + "/#chat")
            await page.wait_for_timeout(400)
            await page.fill("#question", "What did UNICEF announce this week?")
            await page.click("#askBtn")
            await page.wait_for_function("document.querySelector('.thinking-label')?.textContent.includes('Checking official UN websites')", timeout=5000)
            record(f"[{theme_w}] while web runs the status says 'Checking official UN websites…'", True)
            release.set()
            await page.wait_for_selector(".answer-sources", timeout=5000)
            chips = await page.eval_on_selector_all(".answer-source", "els => els.map(e => [e.dataset.tier, e.querySelector('.answer-source-mark').textContent, e.querySelector('a')?.href])")
            record(f"[{theme_w}] one chip per source, in order", [c[0] for c in chips] == ["library", "web_read", "web_snippet", "live_api"], chips)
            record(f"[{theme_w}] tier squares 📄 🟩 ⬜ 🟦", [c[1] for c in chips] == ["📄", "🟩", "⬜", "🟦"], [c[1] for c in chips])
            record(f"[{theme_w}] chips link to the source", all(c[2] and c[2].startswith("https://") for c in chips))
            note = await page.eval_on_selector(".answer-web-note", "el => el.textContent")
            record(f"[{theme_w}] the quiet web line is shown", note == "Part of this answer comes from official UN websites, checked just now. It's not in this site's report library yet.", note)
            text = await page.evaluate("document.body.textContent")
            record(f"[{theme_w}] no tool names on screen", not any(t in text for t in ("search_un_web", "fetch_un_page")))
            overflow = await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            record(f"[{theme_w}] no horizontal overflow", overflow <= 0, overflow)
            moving = await page.eval_on_selector_all(".answer-source, .answer-web-note", "els => els.filter(e => getComputedStyle(e).animationName !== 'none').length")
            record(f"[{theme_w}] chips have no motion of their own (MOTION.md 16)", moving == 0, moving)
            await page.close()

        # No sources, no web: nothing extra is drawn.
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
        await page.route("**/api/ask", lambda r: asyncio.ensure_future(r.fulfill(status=200, content_type="application/json",
                         body=json.dumps({"answer": "Plain answer.", "chart": None, "category": "un_question"}))))
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(300)
        await page.fill("#question", "test")
        await page.click("#askBtn")
        await page.wait_for_function("document.querySelector('.turn-content')?.textContent.includes('Plain answer')", timeout=5000)
        n = await page.evaluate("document.querySelectorAll('.answer-sources, .answer-web-note').length")
        record("without sources or web, no chips and no web line", n == 0, n)
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
