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
        record("both sources are offered", len(opts) == 2, opts)
        record("the working set is the default", opts and opts[0]["src"] == "working" and opts[0]["checked"] == "true", opts)

        group_role = await page.eval_on_selector(".src-switch", "el => el.getAttribute('role')")
        record("the selector is a radiogroup for assistive technology", group_role == "radiogroup", group_role)

        names = await page.eval_on_selector_all(".src-opt-name", "els => els.map(e => e.textContent)")
        record("the official source is named as UN System Data Commons",
               any("Data Commons" in n for n in names), names)
        record("the other source is named as Saber's working set",
               any("working set" in n for n in names), names)

        blurbs = await page.eval_on_selector_all(".src-opt-blurb", "els => els.map(e => e.textContent)")
        joined = " ".join(blurbs)
        record("the official source says it is live and not curated here",
               "live" in joined.lower() and "no curation by me" in joined.lower())
        record("the working set says it mixes live data with saved sources",
               "often get lost" in joined)
        record("the working set states its provenance discipline",
               "reporting year" in joined and "visible gap" in joined)

        # ---------------- the curated set ----------------
        facts = await page.eval_on_selector_all("#workingSetFacts .fact", "els => els.length")
        record("all 29 curated data points render", facts == 29, facts)
        parts = await page.eval_on_selector_all("#workingSetFacts .facts-part", "els => els.length")
        record("they are grouped into the three parts", parts == 3, parts)
        tagged = await page.eval_on_selector_all("#workingSetFacts .fact-tag", "els => els.map(e => e.textContent)")
        record("every data point is labelled Reported or Calculated",
               len(tagged) == 29 and set(tagged) <= {"Reported", "Calculated"}, set(tagged))
        calc_titles = await page.eval_on_selector_all(
            "#workingSetFacts .fact-tag-calc", "els => els.map(e => e.getAttribute('title'))")
        record("a calculated figure exposes its arithmetic",
               len(calc_titles) >= 1 and all(t for t in calc_titles), calc_titles)
        srcs = await page.eval_on_selector_all("#workingSetFacts .fact-src a", "els => els.length")
        record("every data point carries at least one source link", srcs >= 29, srcs)
        offsite = await page.eval_on_selector_all(
            "#workingSetFacts .fact-src a",
            # Mirrors ALLOWED_HOST_SUFFIXES in tests/test_overlooked_facts.py: an
            # apex domain counts (unhcr.org, not only www.unhcr.org), and the
            # leading (^|\.) stops a lookalike such as "notunicef.org" passing.
            "els => els.filter(a => !/(^|\\.)(un\\.org|unhcr\\.org|unicef\\.org|who\\.int|wfp\\.org|unops\\.org|upu\\.int|itu\\.int|unep\\.org|unocha\\.org|reliefweb\\.int|humanitarianaction\\.info|unitingaviation\\.com)$/.test(new URL(a.href).hostname)).length")
        record("every source link points at an official UN-system host", offsite == 0, offsite)

        # ---------------- the Mid-Year Trends 2026 snapshot ----------------
        my = await page.evaluate("""() => {
            const w = document.getElementById('workingSetMidYear');
            const det = w && w.querySelector('details');
            return {
              present: !!w,
              collapsed: det ? !det.open : null,
              summary: det ? det.querySelector('summary').textContent : '',
              items: w ? w.querySelectorAll('.my-item').length : 0,
              subs: w ? w.querySelectorAll('.my-item-sub').length : 0,
              quotes: w ? w.querySelectorAll('.my-quote').length : 0,
              origins: w ? w.querySelectorAll('.my-origins > li').length : 0,
              text: w ? w.textContent : ''
            };
        }""")
        record("the mid-year snapshot renders in the working set", my["present"] and my["items"] == 20, my["items"])
        record("it is collapsed by default so it does not bury the chat", my["collapsed"], my["collapsed"])
        record("it names itself as a provisional half-year snapshot",
               "provisional half-year snapshot" in my["summary"], my["summary"])
        record("every figure shows the sentence it came from", my["quotes"] >= 20, my["quotes"])
        record("the five largest countries of origin are listed", my["origins"] == 5, my["origins"])

        record("both global totals are shown, not just the headline",
               "118.2M" in my["text"] and "121.7M" in my["text"])
        record("the broader total is labelled as protection, not displacement",
               "protects and/or assists" in my["text"])
        record("the three refugee sub-categories are marked as a breakdown",
               my["subs"] == 3, my["subs"])
        record("the composition is stated as not additive",
               "not additive" in my["text"])
        record("it says it must never stand in for an annual figure",
               "never stand in" in my["text"])
        record("the Gaza single-count is disclosed",
               "counted once" in my["text"])

        # The annual series and the half-year snapshot must stay apart: 117.8M
        # belongs to the Dashboard's end-2025 figure, 118.2M to mid-2026.
        leak = await page.evaluate("""() => {
            const w = document.getElementById('workingSetMidYear');
            return w ? /117\\.8/.test(w.textContent) : false;
        }""")
        record("the end-2025 annual figure does not leak into the snapshot", not leak)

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
        record("ArrowRight moves to the next source", focused == "official", focused)
        checked = await page.eval_on_selector_all(".src-opt", "els => els.map(e => e.getAttribute('aria-checked'))")
        record("aria-checked follows the keyboard selection", checked == ["false", "true"], checked)
        await page.keyboard.press("Home")
        await page.wait_for_timeout(300)
        record("Home returns to the first source",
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
                const els = document.querySelectorAll('.src-switch, .src-opt, #workingSetFacts .fact');
                return Array.from(els).every(e => e.getBoundingClientRect().right <= vw + 1);
            }""", w)
            record(f"[{label}] the selector and facts stay inside the viewport", within)
            await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
