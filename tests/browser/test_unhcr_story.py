# Browser acceptance tests for the recalibrated UNHCR Dashboard story:
# the three-year comparison and its year focus control, non-additive
# category handling, keyboard operation, reduced motion, accessible final
# values, source visibility, and mobile behaviour at every required width.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

VIEWPORTS = [(1440, 900, "1440"), (1024, 768, "1024"), (390, 844, "390x844"), (360, 800, "360x800")]


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


def real_errors(errs):
    return [e for e in errs if "404" not in e and "ERR_TUNNEL" not in e and "/static/faces/" not in e]


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ============ Structure and three-year exposure ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append(str(e)))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1800)

        for sid in ["unhcrStartHereSection", "summaryCardsSection", "keyIndicatorsSection",
                    "unhcrFindingsSection", "unhcrSolutionsSection", "unhcrLedgerSection"]:
            present = await page.evaluate(f"!!document.getElementById('{sid}')")
            record(f"story section #{sid} is present", present)

        # A. Start here states the snapshot nature, years, as-of date, disclaimer
        start_text = await page.eval_on_selector("#unhcrStartHere", "el => el.textContent")
        record("A: states these are annual snapshots, not a live count",
               "snapshot" in start_text.lower() and "live counter" in start_text.lower())
        record("A: reporting years are visible", "2023, 2024, 2025" in start_text)
        record("A: latest as-of date is visible", "1 May 2026" in start_text)
        record("A: personal-prototype disclaimer is visible without opening anything",
               "personal prototype" in start_text.lower() and "not an official" in start_text.lower())
        disclaimer_visible = await page.eval_on_selector(
            "#unhcrStartHere .us-disclaimer",
            "el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }")
        record("A: the disclaimer is genuinely rendered, not hidden", disclaimer_visible)

        # B. All three years exposed by default
        years_shown = await page.eval_on_selector_all("#summaryCards .us-year", "els => els.map(e => e.dataset.year)")
        record("B: a control exists for each of the three years", years_shown == ["2023", "2024", "2025"], years_shown)
        bar_years = await page.eval_on_selector_all(
            "#summaryCards .us-bar-year", "els => Array.from(new Set(els.map(e => e.textContent)))")
        record("B: all three years are drawn in the comparison by default",
               set(bar_years) == {"2023", "2024", "2025"}, bar_years)

        # The 2023 gap is shown as a gap, never as a number
        gap_labels = await page.eval_on_selector_all("#summaryCards .us-bar-na", "els => els.map(e => e.textContent)")
        record("B: the unverified year renders as an explicit 'no value' gap",
               len(gap_labels) > 0 and all("no value" in g for g in gap_labels), gap_labels)

        # Headline value and its derivation tag
        first_big = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("B: the headline forcibly-displaced figure matches the official report", first_big == "117.8M", first_big)
        tags = await page.eval_on_selector_all("#summaryCards .us-tag", "els => els.map(e => e.textContent)")
        record("B: every headline figure is labelled Reported or Calculated",
               len(tags) > 0 and all(t in ("Reported", "Calculated") for t in tags), tags)
        # 2025 is the default focus and every 2025 headline is reported, so
        # the calculated tag is checked against 2024, where the values are
        # derived from the change statements in the 2025 report.
        await page.click("#summaryCards .us-year[data-year='2024']")
        await page.wait_for_timeout(300)
        calc_tag_title = await page.eval_on_selector("#summaryCards .us-tag-calc", "el => el.getAttribute('title')")
        record("B: a calculated figure exposes its formula on inspection",
               "Calculated by this project" in (calc_tag_title or ""), calc_tag_title)
        calc_2024 = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("B: the calculated 2024 headline matches the report's stated change",
               calc_2024 == "123.2M", calc_2024)
        await page.click("#summaryCards .us-year[data-year='2025']")
        await page.wait_for_timeout(300)

        # Change is calculated, never asserted without both years
        change_text = await page.eval_on_selector("#summaryCards .us-change-v", "el => el.textContent")
        record("B: the 2024 to 2025 change is shown as a calculated value",
               "5.4M" in change_text and "4.4%" in change_text, change_text)

        # Percentage suppressed where the base is approximate
        approx = await page.evaluate("""() => {
            const blocks = Array.from(document.querySelectorAll('#summaryCards .us-block'));
            const b = blocks.find(x => x.dataset.metric === 'refugees_and_oip_unhcr');
            const v = b && b.querySelector('.us-change-v');
            return v ? v.textContent : null;
        }""")
        record("B: no percentage is shown where the earlier value is approximate",
               approx is not None and "%" not in approx and "approximate" in approx, approx)

        # Source and year beside every headline value
        src_count = await page.eval_on_selector_all("#summaryCards .us-src", "els => els.length")
        block_count = await page.eval_on_selector_all("#summaryCards .us-block", "els => els.length")
        record("B: every headline block carries its own visible source line",
               src_count == block_count and block_count > 0, f"{src_count} sources / {block_count} blocks")
        src_text = await page.eval_on_selector("#summaryCards .us-src", "el => el.textContent")
        record("B: the source line names the report and its publication month",
               "Global Trends" in src_text and "June 2026" in src_text, src_text)

        # C. Non-additive categories
        comp_text = await page.eval_on_selector("#unhcrKeyIndicators", "el => el.textContent")
        record("C: the composition states the groups are not combined",
               "not combined" in comp_text.lower() or "do not add up" in comp_text.lower())
        record("C: stateless people are held outside the displacement total",
               "Stateless people" in comp_text and "not a slice" in comp_text)
        donuts = await page.eval_on_selector_all("#unhcrKeyIndicators .donut-arc, #unhcrKeyIndicators circle[stroke-dasharray]",
                                                 "els => els.length")
        record("C: no donut or pie is used for these non-additive categories", donuts == 0, donuts)

        # D. Findings
        findings = await page.eval_on_selector_all("#unhcrVizGrid .us-finding", "els => els.length")
        record("D: between three and five findings are shown", 3 <= findings <= 5, findings)
        caveats = await page.eval_on_selector_all("#unhcrVizGrid .us-note-warn", "els => els.length")
        record("D: every finding states what it does not tell you", caveats == findings, f"{caveats}/{findings}")
        hundred_units = await page.eval_on_selector_all("#unhcrVizGrid .us-svg-field circle", "els => els.length")
        record("D: the 100-unit field draws exactly one hundred units", hundred_units == 100, hundred_units)

        # E. Solutions framed as distinct outcomes
        sol_text = await page.eval_on_selector("#additionalIndicators", "el => el.textContent")
        record("E: solutions are not presented as stages of one process",
               "not stages of one process" in sol_text or "never added together" in sol_text)
        record("E: returns are not implied to be safe, voluntary or permanent",
               "adverse circumstances" in sol_text and "not in itself evidence" in sol_text)
        funnels = await page.eval_on_selector_all("#additionalIndicators .funnel, #additionalIndicators polygon", "els => els.length")
        record("E: no funnel is used for non-sequential outcomes", funnels == 0, funnels)

        # F. Ledger
        ledger_rows = await page.eval_on_selector_all("#unhcrLedger tbody tr", "els => els.length")
        record("F: the source ledger lists all three reports", ledger_rows == 3, ledger_rows)
        ledger_text = await page.eval_on_selector("#unhcrLedger", "el => el.textContent")
        record("F: the ledger records availability for each report",
               "Stored in this project" in ledger_text and "Not available in this build" in ledger_text)
        record("F: the ledger carries comparability warnings", "provisional" in ledger_text.lower())

        # Accessible data fallback for every chart
        tables = await page.eval_on_selector_all("#tab-dashboard .us-table-wrap .chart-value-table", "els => els.length")
        record("every story chart has an accessible value table in the DOM", tables >= 6, tables)

        # Orange must never encode a UNHCR population value
        orange_marks = await page.evaluate("""() => {
            const orangeish = (c) => {
                const m = c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
                if (!m) return false;
                const [r, g, b] = [.. .[1,2,3]].map(i => parseInt(m[i], 10));
                return r > 180 && g > 100 && g < 190 && b < 90;
            };
            let bad = 0;
            document.querySelectorAll('#summaryCards .us-bar, #summaryCards .us-mult-fill, #unhcrKeyIndicators .us-mult-fill, #unhcrVizGrid .us-mult-fill, #unhcrVizGrid .us-unit, #unhcrVizGrid circle').forEach(el => {
                const cs = getComputedStyle(el);
                if (orangeish(cs.fill || '') || orangeish(cs.backgroundColor || '')) bad++;
            });
            return bad;
        }""".replace(".. .[1,2,3]", "[1,2,3]"))
        record("orange never encodes a UNHCR population value", orange_marks == 0, orange_marks)

        record("no console errors on the recalibrated Dashboard", len(real_errors(console_errors)) == 0,
               str(real_errors(console_errors))[:300])
        await page.close()

        # ============ Year focus control: keyboard + all years stay visible ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1500)

        await page.focus("#summaryCards .us-year[data-year='2025']")
        scale_before = await page.eval_on_selector_all(
            "#summaryCards .us-block[data-metric='forcibly_displaced'] rect", "els => els.map(e => e.getAttribute('height'))")
        await page.keyboard.press("ArrowLeft")
        await page.wait_for_timeout(400)
        focused_year = await page.evaluate("document.activeElement.dataset.year")
        record("year control: ArrowLeft moves focus to the previous year", focused_year == "2024", focused_year)
        pressed = await page.eval_on_selector_all("#summaryCards .us-year",
                                                  "els => els.map(e => e.getAttribute('aria-pressed'))")
        record("year control: aria-pressed tracks the highlighted year",
               pressed == ["false", "true", "false"], pressed)
        still_three = await page.eval_on_selector_all(
            "#summaryCards .us-bar-year", "els => Array.from(new Set(els.map(e => e.textContent)))")
        record("year control: all three years remain visible when one is highlighted",
               set(still_three) == {"2023", "2024", "2025"}, still_three)
        scale_after = await page.eval_on_selector_all(
            "#summaryCards .us-block[data-metric='forcibly_displaced'] rect", "els => els.map(e => e.getAttribute('height'))")
        record("year control: bar heights are unchanged, so the scale stays stable",
               scale_before == scale_after, f"{scale_before} vs {scale_after}")

        await page.keyboard.press("Home")
        await page.wait_for_timeout(300)
        home_year = await page.evaluate("document.activeElement.dataset.year")
        record("year control: Home jumps to the first year", home_year == "2023", home_year)
        await page.keyboard.press("End")
        await page.wait_for_timeout(300)
        end_year = await page.evaluate("document.activeElement.dataset.year")
        record("year control: End jumps to the last year", end_year == "2025", end_year)

        # Switching year is a swap between exact states: the official figure
        # must be on screen immediately, never an animated intermediate one.
        await page.click("#summaryCards .us-year[data-year='2023']")
        await page.wait_for_timeout(60)
        big_immediate = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("year control: the exact figure is on screen immediately after a year switch",
               big_immediate in ("117.8M", "No verified value"), big_immediate)
        await page.wait_for_timeout(500)
        big_2023 = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("year control: highlighting the unverified year shows no invented figure",
               big_2023 in ("117.8M", "No verified value"), big_2023)
        year_label = await page.eval_on_selector("#summaryCards .us-big-year", "el => el.textContent")
        record("year control: the year label states which year the shown figure belongs to",
               "2025" in year_label, year_label)
        await page.close()

        # ============ Accordions are keyboard operable ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1200)
        await page.focus("#unhcrSourceLedger-head")
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(400)
        expanded = await page.eval_on_selector("#unhcrSourceLedger-head", "el => el.getAttribute('aria-expanded')")
        record("source ledger accordion opens from the keyboard", expanded == "true", expanded)

        # Opening an accordion must not replay the story's reveal animation
        replayed = await page.evaluate("""() => {
            const blocks = Array.from(document.querySelectorAll('#tab-dashboard .us-block'));
            return blocks.filter(b => b.classList.contains('us-revealed')).length;
        }""")
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(300)
        replayed_after = await page.evaluate("""() => {
            const blocks = Array.from(document.querySelectorAll('#tab-dashboard .us-block'));
            return blocks.filter(b => b.classList.contains('us-revealed')).length;
        }""")
        record("closing and reopening an accordion never restarts the reveal",
               replayed_after >= replayed, f"{replayed} -> {replayed_after}")
        await page.close()

        # ============ Reduced motion: exact values immediately ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.emulate_media(reduced_motion="reduce")
        await page.goto(BASE + "/")
        await page.wait_for_timeout(700)
        rm_value = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("reduced motion: the exact final figure is shown immediately", rm_value == "117.8M", rm_value)
        rm_states = await page.eval_on_selector_all("#summaryCards .us-big[data-countup]",
                                                    "els => els.map(e => e.dataset.countupState)")
        record("reduced motion: no count-up is left pending",
               all(s == "done" for s in rm_states) if rm_states else True, rm_states)
        await page.close()

        # ============ The count-up never displays a figure above the official one ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(700)
        peak = await page.evaluate("""async () => {
            const el = document.querySelector('#summaryCards .us-big[data-countup]');
            const finalValue = parseFloat(el.dataset.countup);
            let peak = 0;
            const read = () => {
                const m = el.textContent.match(/-?[\\d,]+(?:\\.\\d+)?/);
                if (m) peak = Math.max(peak, parseFloat(m[0].replace(/,/g, '')));
            };
            el.scrollIntoView({ block: 'center' });
            for (let i = 0; i < 120; i++) { read(); await new Promise(r => setTimeout(r, 12)); }
            read();
            return { peak, finalValue, text: el.textContent };
        }""")
        record("count-up never renders a value above the official figure",
               peak["peak"] <= peak["finalValue"] + 0.05, peak)
        record("count-up still lands on the exact official figure", peak["text"] == "117.8M", peak["text"])
        await page.close()

        # ============ Exact values live in the DOM before any motion runs ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.route("**/dashboard-motion.js", lambda route: asyncio.ensure_future(route.abort()))
        blocked_errors = []
        page.on("pageerror", lambda e: blocked_errors.append(str(e)))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(900)
        no_motion_value = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
        record("motion file blocked: the exact figure is still correct", no_motion_value == "117.8M", no_motion_value)
        no_motion_sources = await page.eval_on_selector_all("#summaryCards a[href*='unhcr.org']", "els => els.length")
        record("motion file blocked: source links survive", no_motion_sources > 0, no_motion_sources)
        no_motion_years = await page.eval_on_selector_all(
            "#summaryCards .us-bar-year", "els => Array.from(new Set(els.map(e => e.textContent)))")
        record("motion file blocked: all three years still render",
               set(no_motion_years) == {"2023", "2024", "2025"}, no_motion_years)
        record("motion file blocked: no uncaught page errors", len(blocked_errors) == 0, str(blocked_errors)[:200])
        await page.close()

        # ============ Chart.js blocked: story is unaffected (it uses no library) ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.route("**/chart.umd.min.js", lambda route: asyncio.ensure_future(route.abort()))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1400)
        cj_years = await page.eval_on_selector_all(
            "#summaryCards .us-bar-year", "els => Array.from(new Set(els.map(e => e.textContent)))")
        record("Chart.js blocked: the UNHCR story still draws its own charts",
               set(cj_years) == {"2023", "2024", "2025"}, cj_years)
        await page.close()

        # ============ Viewports ============
        for w, h, label in VIEWPORTS:
            page = await browser.new_page(viewport={"width": w, "height": h})
            vp_errors = []
            page.on("pageerror", lambda e: vp_errors.append(str(e)))
            await page.goto(BASE + "/")
            await page.wait_for_timeout(1400)
            overflow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            record(f"[{label}] no horizontal page overflow", overflow <= 0, f"{overflow}px")
            years_here = await page.eval_on_selector_all(
                "#summaryCards .us-bar-year", "els => Array.from(new Set(els.map(e => e.textContent)))")
            record(f"[{label}] all three years remain visible", set(years_here) == {"2023", "2024", "2025"}, years_here)
            value_here = await page.eval_on_selector("#summaryCards .us-big", "el => el.textContent")
            record(f"[{label}] the headline figure is exact", value_here == "117.8M", value_here)
            within = await page.evaluate("""(vw) => {
                const els = document.querySelectorAll('#tab-dashboard .us-block, #tab-dashboard .us-yearbar, #tab-dashboard .us-mults');
                return Array.from(els).every(e => e.getBoundingClientRect().right <= vw + 1);
            }""", w)
            record(f"[{label}] story blocks stay inside the viewport", within)
            record(f"[{label}] no uncaught page errors", len(vp_errors) == 0, str(vp_errors)[:200])
            await page.close()

        # ============ Section order is preserved ============
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1500)
        order = await page.evaluate("""() => {
            const ids = ['dashActiveBadge','unhcrStartHereSection','summaryCardsSection','keyIndicatorsSection',
                         'unhcrFindingsSection','unhcrSolutionsSection','peopleReturnedVideoSection',
                         'unopsIndicatorsSection','liveMapSection'];
            return ids.map(id => {
                const el = document.getElementById(id);
                return { id, top: el ? el.getBoundingClientRect().top + window.scrollY : -1 };
            });
        }""")
        tops = [o["top"] for o in order]
        record("Dashboard order is intro, presence, UNHCR story, returns, UNOPS, then the live map last",
               all(t >= 0 for t in tops) and tops == sorted(tops), order)
        map_last = await page.evaluate("""() => {
            const m = document.getElementById('liveMapSection').getBoundingClientRect().top;
            const u = document.getElementById('unopsIndicatorsSection').getBoundingClientRect().top;
            return m > u;
        }""")
        record("the exploratory live map still comes after UNOPS", map_last)
        map_text = await page.eval_on_selector("#liveMapSection", "el => el.textContent.toLowerCase()")
        record("the live map is still labelled as exploratory, not official",
               "not the official global total" in map_text or "experimental" in map_text)
        await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
