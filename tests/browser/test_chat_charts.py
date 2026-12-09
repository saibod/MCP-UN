"""December 2026: charts first, in the real Chat page.

  1. A verified figure (lane 0, no model): its stat card appears above the words.
  2. A streamed answer: the chart event is drawn in the charts row, once (the
     finished answer does not draw it again), with its source chip and table;
     the placeholder is gone at the end.
  3. A data tool that brings no chart leaves no placeholder behind.
  4. Reduced motion: the chart is in its final state at once, Chart.js still.
  5. Colours come from the theme: the bars are --un-blue, in light and dark.

    MOTION_TEST_LIBS=... python3 tests/browser/test_chat_charts.py
"""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
LIBS = os.environ.get("MOTION_TEST_LIBS", "")
CHART_JS = f"{LIBS}/chart.js-4.4.4/package/dist/chart.umd.js"
SPECS = json.loads((Path(__file__).resolve().parents[1] / "js" / "fixtures" / "chart-specs.json").read_text())
results = []


def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def route_lib(route):
    if route.request.url.endswith("chart.umd.min.js") and os.path.exists(CHART_JS):
        return await route.fulfill(body=open(CHART_JS, "rb").read(), content_type="application/javascript")
    await route.abort()


def sse(events):
    return ": open\n\n" + "".join("data: " + json.dumps(e) + "\n\n" for e in events)


async def open_chat(b, **kw):
    ctx = await b.new_context(**({"viewport": {"width": 1280, "height": 900}} | kw))
    await ctx.route("https://cdn.jsdelivr.net/**", route_lib)
    await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(BASE + "/#chat")
    await page.wait_for_timeout(800)
    return ctx, page, errors


async def ask(page, q):
    await page.fill("#question", q)
    await page.click("#askBtn")
    await page.wait_for_function("document.querySelector('.turn-content') && document.querySelector('.turn-content').textContent.trim().length > 0", timeout=8000)
    await page.wait_for_timeout(1400)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # 1. lane 0, the real server, no model
        ctx, page, errors = await open_chat(b)
        await ask(page, "How many people were forcibly displaced at the end of 2025?")
        st = await page.evaluate("""() => { const t = document.querySelector('.turn-answer'), charts = t.querySelector('.turn-charts'), content = t.querySelector('.turn-content');
          const stat = charts.querySelector('.cc-stat');
          return { stat: !!stat, num: stat && stat.querySelector('.cc-stat-num').textContent, chartsFirst: !!(charts.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING),
                   chip: !!(stat && stat.querySelector('.cc-source a[href^="https://"]')), table: !!(stat && stat.querySelector('.sr-only table.chart-value-table')),
                   text: content.textContent, visible: stat && getComputedStyle(stat).opacity }; }""")
        record("a verified figure: its stat card (117.8M) sits above the words, with a source chip and a screen-reader table",
               st["stat"] and st["num"] == "117.8M" and st["chartsFirst"] and st["chip"] and st["table"] and "117.8M" in st["text"] and st["visible"] == "1", st)
        record("no page errors", not errors, errors)
        await ctx.close()

        # 2. a streamed answer: chart event, then words, then done with the same chart
        ctx, page, errors = await open_chat(b)
        body = sse([{"type": "stage", "stage": "routing"}, {"type": "stage", "stage": "tool", "tool": "get_top_hosting_countries"},
                    {"type": "chart", "chart": SPECS["bar"]}, {"type": "text", "delta": "Host A hosts the most. "},
                    {"type": "done", "result": {"answer": "Host A hosts the most.", "category": "un_question", "charts": [SPECS["bar"]], "chart": SPECS["bar"],
                                                "sources": [{"title": "UNHCR Refugee Statistics API", "url": "https://api.unhcr.org/population/v1/", "tier": "live_api"}], "lane": 1}}])
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.fulfill(status=200, content_type="text/event-stream", body=body)))
        await ask(page, "Which countries host the most refugees?")
        st = await page.evaluate("""() => { const charts = document.querySelector('.turn-answer .turn-charts');
          const figs = charts.querySelectorAll('.cc-chart'); const c = charts.querySelector('canvas');
          const ch = c && window.Chart && Chart.getChart(c);
          return { n: figs.length, bar: !!charts.querySelector('.cc-bar'), canvas: !!c, skeleton: !!document.querySelector('.cc-skeleton'),
                   horizontal: ch ? ch.options.indexAxis : null, colour: ch ? ch.data.datasets[0].backgroundColor : null,
                   blue: getComputedStyle(document.documentElement).getPropertyValue('--un-blue').trim(),
                   chip: !!charts.querySelector('.cc-source'), table: !!charts.querySelector('table.chart-value-table') }; }""")
        record("streamed: the chart is drawn once (the finished answer does not draw it again), as a horizontal bar",
               st["n"] == 1 and st["bar"] and st["canvas"] and st["horizontal"] == "y", st)
        record("streamed: source chip and data table present; no placeholder left", st["chip"] and st["table"] and not st["skeleton"], st)
        record("light theme: the bars are --un-blue", st["colour"] == st["blue"] and st["blue"] != "", st)
        record("no page errors (streamed)", not errors, errors)
        await ctx.close()

        # 3. a data tool with no chart: the placeholder goes
        ctx, page, errors = await open_chat(b)
        body = sse([{"type": "stage", "stage": "tool", "tool": "get_refugee_population"}, {"type": "text", "delta": "No rows."},
                    {"type": "done", "result": {"answer": "No rows.", "category": "un_question", "charts": [], "sources": []}}])
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.fulfill(status=200, content_type="text/event-stream", body=body)))
        await ask(page, "Refugees from nowhere?")
        left = await page.evaluate("document.querySelectorAll('.cc-skeleton').length")
        record("a data tool with no chart leaves no placeholder", left == 0, left)
        await ctx.close()

        # 4. reduced motion, 5. dark theme colours
        ctx, page, errors = await open_chat(b, reduced_motion="reduce", color_scheme="dark")
        body = sse([{"type": "chart", "chart": SPECS["bar"]}, {"type": "chart", "chart": SPECS["share"]},
                    {"type": "done", "result": {"answer": "Done.", "category": "un_question", "charts": [SPECS["bar"], SPECS["share"]]}}])
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.fulfill(status=200, content_type="text/event-stream", body=body)))
        await ask(page, "Which countries host the most refugees?")
        st = await page.evaluate("""() => { const figs = [...document.querySelectorAll('.turn-answer .cc-chart')];
          const c = document.querySelector('.turn-answer canvas'); const ch = c && window.Chart && Chart.getChart(c);
          return { still: figs.map(f => f.classList.contains('cc-still') && getComputedStyle(f).opacity === '1' && getComputedStyle(f).transform === 'none'),
                   anim: ch ? ch.options.animation : 'no chart', dotsDelay: [...document.querySelectorAll('.cc-dot.is-on')].some(d => d.style.getPropertyValue('--d')),
                   colour: ch ? ch.data.datasets[0].backgroundColor : null, blue: getComputedStyle(document.documentElement).getPropertyValue('--un-blue').trim() }; }""")
        record("reduced motion: every chart in its final state at once, Chart.js still, no dot wave",
               st["still"] == [True, True] and st["anim"] is False and not st["dotsDelay"], st)
        record("dark theme: the bars are the dark --un-blue", st["colour"] == st["blue"] and st["blue"] != "", st)
        await ctx.close()
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)

asyncio.run(main())
