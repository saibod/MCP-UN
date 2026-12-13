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
        record("both sources are offered: UN MCP Chat on the left, Official UN System on the right", [o["src"] for o in opts] == ["working", "official"], opts)
        record("UN MCP Chat (which holds the chat) is the default",
               any(o["src"] == "working" and o["checked"] == "true" for o in opts), opts)

        group_role = await page.eval_on_selector(".src-switch", "el => el.getAttribute('role')")
        record("the two columns are a radiogroup for assistive technology", group_role == "radiogroup", group_role)

        # ---------------- the explanation ----------------
        # Since December 2026 the explanation is in the "How does this work?"
        # window (like Browse sources), opened from a button under the chat.
        await page.click("#chatHowBtn")
        await page.wait_for_timeout(200)
        how = await page.evaluate("[document.getElementById('howOverlay').hidden, document.activeElement.id]")
        record("'How does this work?' opens its window and moves focus into it", how == [False, "howClose"], how)
        intro = await page.eval_on_selector("#howModal .cb-about", "el => el.textContent.replace(/\\s+/g, ' ').trim()")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(200)
        closed = await page.evaluate("[document.getElementById('howOverlay').hidden, document.activeElement.id]")
        record("Escape closes it and returns focus to the button", closed == [True, "chatHowBtn"], closed)
        sentences = len(re.findall(r"[.!?](?:\s|$)", intro))
        record("the intro explains how it works, what it is based on and how to use it",
               "AI model" in intro and "UNHCR and UNOPS" in intro and "official UN websites" in intro
               and "Follow-up questions" in intro, intro[:160])
        record("...in more than two sentences, but not too long", 3 <= sentences <= 7 and len(intro.split()) <= 140,
               (sentences, len(intro.split())))
        names = await page.eval_on_selector_all(".src-opt-name", "els => els.map(e => e.textContent)")
        record("the columns are named UN MCP Chat and Official UN System", names == ["UN MCP Chat", "Official UN System"], names)
        blurbs = " ".join(await page.eval_on_selector_all(".src-opt-blurb", "els => els.map(e => e.textContent)"))
        record("Official UN System names the Data Commons role: live, official, no AI",
               "UN’s own data platform" in blurbs and "no AI" in blurbs, blurbs)
        record("UN MCP Chat says what it is built on: the UNHCR and UNOPS APIs and the six agencies' official reports",
               "live UNHCR and UNOPS data APIs" in blurbs and "over 130 official reports" in blurbs
               and all(a in blurbs for a in ["UNHCR", "UNICEF", "WHO", "UNEP", "UNFPA", "UNOPS"]), blurbs)
        record("...and what that gives you: long documents you can simply ask, in everyday language",
               "in everyday language" in blurbs, blurbs)
        status = await page.evaluate("""() => [document.getElementById('cbLiveStatus').textContent,
            document.getElementById('cbArchiveStatus').textContent]""")
        record("Official UN System shows its connection status, with no invented date", status[0] == "Live · connects when you choose it", status)
        record("UN MCP Chat shows its live resources", "Live UNHCR and UNOPS APIs" in status[1] and re.search(r"\d+ reports from 6 UN agencies · \d+ read in full", status[1]), status)

        # ---------------- the chatbot comes straight after the sources ----------------
        gone = await page.evaluate("""() => ({ midYear: !!document.getElementById('workingSetMidYear'),
            nums: document.querySelectorAll('#tab-chat .ds-num').length,
            details: document.querySelectorAll('#tab-chat details').length,
            order: (() => { const all = [...document.querySelectorAll('#tab-chat *')];
                return [all.indexOf(document.getElementById('cbIntro-h')), all.indexOf(document.getElementById('question')), all.indexOf(document.getElementById('chatSourceSelector')),
                        all.indexOf(document.getElementById('chatThread')), all.indexOf(document.getElementById('startTryH')),
                        all.indexOf(document.getElementById('activeBadge'))]; })(),
            text: document.getElementById('tab-chat').textContent })""")
        record("the Mid-Year Trends block is gone: no figures in the Chat", not gone["midYear"] and gone["nums"] == 0, gone["nums"])
        o = gone["order"]
        # Round 6, Part E: the empty state holds heading, model cards, composer, suggestions and the live count;
        # the conversation follows it (it replaces the empty state after the first message).
        # Round 7: heading, composer (the focal point), the model switch under it, the start columns, the live count; the conversation follows.
        record("round 7 order: heading, composer, Choose your model, Not sure where to start?, people asking now, then the conversation",
               o[0] < o[1] < o[2] < o[4] < o[5] < o[3], o)
        record("nothing in the Chat is hidden behind a toggle", gone["details"] == 0, gone["details"])
        record("the Chat repeats no Dashboard figure", "117.8" not in gone["text"])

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
        record("ArrowRight moves to the next column", focused == "official", focused)
        checked = await page.eval_on_selector_all(".src-opt", "els => els.map(e => e.getAttribute('aria-checked'))")
        record("aria-checked follows the keyboard selection", checked == ["false", "true"], checked)
        await page.keyboard.press("Home")
        await page.wait_for_timeout(300)
        record("Home returns to the first column, UN MCP Chat",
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
                const els = document.querySelectorAll('.src-switch, .src-opt, .input-box');
                return Array.from(els).every(e => e.getBoundingClientRect().right <= vw + 1);
            }""", w)
            record(f"[{label}] the columns and the chat box stay inside the viewport", within)
            await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
