# Browser tests for the Chat source selector: two named sources, what each
# one claims, keyboard operation, and the guarantee that the official tier
# degrades honestly when the UN's chart library cannot be reached - which is
# exactly what happens in this sandbox, so the failure path is the one under
# test here rather than a hypothetical.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


def real_errors(errs):
    skip = ("404", "ERR_TUNNEL", "/static/faces/", "datacommons", "ERR_NAME_NOT_RESOLVED")
    return [e for e in errs if not any(s in e for s in skip)]


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(1800)

        opts = await page.eval_on_selector_all(
            ".src-opt", "els => els.map(e => ({src: e.dataset.source, checked: e.getAttribute('aria-checked')}))")
        record("both sources are offered, Live then Archive", [o["src"] for o in opts] == ["official", "working"], opts)
        record("the Archive (which holds the chat) is the default",
               any(o["src"] == "working" and o["checked"] == "true" for o in opts), opts)

        group_role = await page.eval_on_selector(".src-switch", "el => el.getAttribute('role')")
        record("the two columns are a radiogroup for assistive technology", group_role == "radiogroup", group_role)

        # ---------------- Block 1 and Block 2 copy ----------------
        intro = await page.eval_on_selector(".cb-intro", "el => el.textContent.replace(/\\s+/g, ' ').trim()")
        record("Block 1 reads as briefed",
               "Ask the UN’s data." in intro and "Official UN indicators, live. Plus years of reports, read for you." in intro
               and "Every answer names its source, year and what it leaves out." in intro, intro)
        names = await page.eval_on_selector_all(".src-opt-name", "els => els.map(e => e.textContent)")
        record("the columns are named Live and Archive", names == ["Live", "Archive"], names)
        blurbs = " ".join(await page.eval_on_selector_all(".src-opt-blurb", "els => els.map(e => e.textContent)"))
        record("Live names the UN System Data Commons and custodian agencies",
               "UN System Data Commons" in blurbs and "custodian agency" in blurbs, blurbs)
        record("Archive says honestly which reports are read in full",
               "UNHCR and UNOPS reports, read in full" in blurbs, blurbs)
        status = await page.evaluate("""() => [document.getElementById('cbLiveStatus').textContent,
            document.getElementById('cbArchiveStatus').textContent]""")
        record("Live shows its connection status, with no invented date", status[0] == "Live · connects when you choose it", status)
        record("Archive shows a live count from the cache", "reports read in full" in status[1] and "sources on record" in status[1], status)
        under = await page.eval_on_selector(".cb-under", "el => el.textContent")
        record("one line under both columns", under == "Live data for what changes. Reports for what’s been checked.", under)

        # ---------------- removed from the Chat ----------------
        gone = await page.evaluate("""() => ({ facts: !!document.getElementById('workingSetFacts'),
            details: document.querySelectorAll('#tab-chat details').length,
            text: document.getElementById('tab-chat').textContent })""")
        record("the 29-data-point list is gone", not gone["facts"] and "29 checked" not in gone["text"], gone["facts"])
        record("nothing in the Chat is hidden behind a toggle", gone["details"] == 0, gone["details"])
        for fig in ("65%", "70%", "71%", "117.8"):
            record(f"the Chat does not repeat {fig}", fig not in gone["text"])

        # ---------------- Block 3: Mid-Year Trends 2026 ----------------
        my = await page.evaluate("""() => {
            const w = document.getElementById('workingSetMidYear');
            return { nums: [...w.querySelectorAll('.ds-num')].map(e => e.dataset.countupFinalText || e.textContent),
                     text: w.textContent.replace(/\\s+/g, ' '),
                     link: (w.querySelector('.ds-meta a') || {}).href || '',
                     qs: [...w.querySelectorAll('.cb-question')].map(a => a.textContent) };
        }""")
        record("the five half-year figures show, in order",
               my["nums"] == ["118.2M", "4.5M", "1.4M", "29,100", "Sudan 12.6M"], my["nums"])
        record("it is labelled provisional and not comparable with the Dashboard",
               "Provisional. 1 January to 30 June 2026. Not comparable with the annual series on the Dashboard." in my["text"])
        record("the 121.7M caveat is one line, never a figure",
               "UNHCR also reports 121.7M people it protects or assists." in my["text"] and "121.7M" not in my["nums"])
        record("it links to the cached report with its date",
               "mid-year-trends" in my["link"] and "20 October 2026" in my["text"], my["link"])
        record("the three suggested questions are plain links", len(my["qs"]) == 3, my["qs"])

        # ---------------- switching ----------------
        await page.click(".src-opt[data-source='official']")
        await page.wait_for_timeout(600)
        state = await page.evaluate("""() => ({
            working: document.getElementById('workingSetPanel').hidden,
            official: document.getElementById('officialPanel').hidden
        })""")
        record("choosing the official source swaps the panels", state["working"] and not state["official"], state)

        meta = await page.eval_on_selector(".dc-card-meta", "el => el.textContent")
        record("the official indicator names its database and custodian agency",
               "Global SDG Database" in meta and "UNHCR" in meta, meta)
        record("the official indicator shows its identifier",
               "undata/sdg/SM_POP_REFG_OR" in meta, meta)
        api_root = await page.evaluate("window.__chatSources.apiRoot")
        record("the official charts point at the UN's own platform",
               api_root == "https://unsd-datacommons.gcp.un-icc.cloud", api_root)

        # ---------------- honest failure ----------------
        await page.wait_for_timeout(9000)
        dc = await page.evaluate("""() => ({
            state: window.__chatSources.dcState,
            cards: document.querySelectorAll('.dc-card').length,
            notice: (document.querySelector('.dc-embed .dash-section-error') || {}).textContent || null,
            portalLink: !!document.querySelector('.dc-card-src a[href*="data.un.org"]')
        })""")
        if dc["state"] == "ready":
            record("the official charts loaded", True)
        else:
            record("an unreachable chart library is reported, not left blank", bool(dc["notice"]), dc)
            record("no figure is invented when the chart cannot be drawn",
                   dc["notice"] and "No figure has been shown in its place" in dc["notice"], dc["notice"])
            record("the indicator's provenance survives the failure", dc["cards"] == 1, dc)
            record("a direct link to the official portal remains", dc["portalLink"], dc)

        # ---------------- the chat still works ----------------
        await page.click(".src-opt[data-source='working']")
        await page.wait_for_timeout(400)
        chat = await page.evaluate("""() => ({
            thread: !!document.getElementById('chatThread'),
            ask: !!document.getElementById('askBtn'),
            input: !!document.getElementById('question'),
            visible: !document.getElementById('workingSetPanel').hidden
        })""")
        record("switching back restores the working set", chat["visible"], chat)
        record("the chat input and ask button are untouched",
               chat["thread"] and chat["ask"] and chat["input"], chat)

        record("no unexpected console errors", len(real_errors(errors)) == 0, str(real_errors(errors))[:300])
        await page.close()

        # ---------------- keyboard ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(1500)
        await page.focus(".src-opt[data-source='working']")
        await page.keyboard.press("ArrowRight")
        await page.wait_for_timeout(400)
        focused = await page.evaluate("document.activeElement.dataset.source")
        record("ArrowRight wraps to the first column", focused == "official", focused)
        checked = await page.eval_on_selector_all(".src-opt", "els => els.map(e => e.getAttribute('aria-checked'))")
        record("aria-checked follows the keyboard selection", checked == ["true", "false"], checked)
        await page.keyboard.press("End")
        await page.wait_for_timeout(300)
        record("End moves to the last column",
               await page.evaluate("document.activeElement.dataset.source") == "working")
        await page.close()

        # ---------------- viewports ----------------
        for w, h, label in [(1440, 900, "1440"), (1024, 768, "1024"), (390, 844, "390x844"), (360, 800, "360x800")]:
            page = await browser.new_page(viewport={"width": w, "height": h})
            await page.goto(BASE + "/#chat")
            await page.wait_for_timeout(1400)
            overflow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            record(f"[{label}] no horizontal overflow on the Chat tab", overflow <= 0, f"{overflow}px")
            within = await page.evaluate("""(vw) => {
                const els = document.querySelectorAll('.src-switch, .src-opt, #workingSetMidYear .ds-fig');
                return Array.from(els).every(e => e.getBoundingClientRect().right <= vw + 1);
            }""", w)
            record(f"[{label}] the columns and figures stay inside the viewport", within)
            await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
