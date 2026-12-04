import re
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
        record("both sources are offered: Official UN System, then Saber MCP Chat", [o["src"] for o in opts] == ["official", "working"], opts)
        record("Saber MCP Chat (which holds the chat) is the default",
               any(o["src"] == "working" and o["checked"] == "true" for o in opts), opts)

        group_role = await page.eval_on_selector(".src-switch", "el => el.getAttribute('role')")
        record("the two columns are a radiogroup for assistive technology", group_role == "radiogroup", group_role)

        # ---------------- the explanation ----------------
        intro = await page.eval_on_selector(".cb-intro", "el => el.textContent.replace(/\\s+/g, ' ').trim()")
        sentences = len(re.findall(r"[.!?](?:\s|$)", intro))
        record("the intro explains how it works, what it is based on and how to use it",
               "AI model" in intro and "UNHCR and UNOPS" in intro and "official UN websites" in intro
               and "Follow-up questions" in intro, intro[:160])
        record("...in more than two sentences, but not too long", 3 <= sentences <= 7 and len(intro.split()) <= 140,
               (sentences, len(intro.split())))
        names = await page.eval_on_selector_all(".src-opt-name", "els => els.map(e => e.textContent)")
        record("the columns are named Official UN System and Saber MCP Chat", names == ["Official UN System", "Saber MCP Chat"], names)
        blurbs = " ".join(await page.eval_on_selector_all(".src-opt-blurb", "els => els.map(e => e.textContent)"))
        record("Official UN System names the Data Commons role: live, official, no AI",
               "UN’s own data platform" in blurbs and "no AI" in blurbs, blurbs)
        record("Saber MCP Chat says what it is built on: APIs, cached reports, official websites",
               "live UNHCR and UNOPS data APIs" in blurbs and "Global Trends 2025" in blurbs and "official UN websites" in blurbs, blurbs)
        status = await page.evaluate("""() => [document.getElementById('cbLiveStatus').textContent,
            document.getElementById('cbArchiveStatus').textContent]""")
        record("Official UN System shows its connection status, with no invented date", status[0] == "Live · connects when you choose it", status)
        record("Saber MCP Chat shows its live resources", "Live UNHCR and UNOPS APIs" in status[1] and "reports on file" in status[1], status)

        # ---------------- the newest report, between the sources and the chatbot ----------------
        my = await page.evaluate("""() => ({
            order: (() => { const all = [...document.querySelectorAll('#tab-chat *')];
                return [all.indexOf(document.getElementById('chatSourceSelector')), all.indexOf(document.getElementById('workingSetMidYear')),
                        all.indexOf(document.querySelector('.chat-boards-row')), all.indexOf(document.getElementById('question'))]; })(),
            nums: [...document.querySelectorAll('#workingSetMidYear .ds-num')].map(e => e.getAttribute('aria-label') || e.textContent),
            chips: [...document.querySelectorAll('#workingSetMidYear .ds-chip')].map(e => ({ t: e.textContent, c: getComputedStyle(e).color, b: getComputedStyle(e).borderColor })),
            details: document.querySelectorAll('#tab-chat details').length,
            text: document.getElementById('workingSetMidYear').textContent })""")
        record("the Mid-Year 2026 figures sit between the source columns and the chatbot",
               my["order"][0] < my["order"][1] < my["order"][2] < my["order"][3], my["order"])
        record("its five figures, in order", my["nums"] == ["118.2M", "4.5M", "1.4M", "29,100", "Sudan 12.6M"], my["nums"])
        record("each change sits in a chip: +344,000, Up 55%, Down 34%",
               [c["t"] for c in my["chips"]] == ["+344,000 in six months", "Up 55%", "Down 34%"], my["chips"])
        record("the chips are neutral: one colour for every change, never red or green",
               len({c["c"] for c in my["chips"]}) == 1, my["chips"][:1])
        record("labelled provisional and not comparable with the Dashboard",
               "Provisional. 1 January to 30 June 2026. Not comparable with the annual series on the Dashboard." in my["text"])
        record("the 121.7M caveat is one line, never a figure", "UNHCR also reports 121.7M" in my["text"] and "121.7M" not in my["nums"])
        record("nothing in the Chat is hidden behind a toggle", my["details"] == 0, my["details"])
        record("the Chat repeats no Dashboard figure", "117.8" not in my["text"])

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
                const els = document.querySelectorAll('.src-switch, .src-opt, .input-box, #workingSetMidYear .ds-fig');
                return Array.from(els).every(e => e.getBoundingClientRect().right <= vw + 1);
            }""", w)
            record(f"[{label}] the columns and the chat box stay inside the viewport", within)
            await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
