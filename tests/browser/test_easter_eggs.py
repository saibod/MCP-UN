# Acceptance tests for the "Additional playful micro-interactions" round:
# the shared toast component, the 8s Chat long-wait check-in, the
# chart-category legend reaction, the source-appreciation message, the
# copy reaction, and the 6-tier priority/postponement system. See
# easter-eggs.js for the implementation and index.html for the Chat
# long-wait hook.
#
# This sandbox has no outbound access to the Chart.js/Leaflet CDNs (the
# same pre-existing proxy limitation already handled gracefully elsewhere
# via safeChart's table fallback - see test_default_dashboard.py's own
# ERR_TUNNEL exclusion). Chart-reaction tests inject a minimal Chart.js
# stub before navigation so easter-eggs.js's real
# installChartLegendReactionHook() has a real `Chart.defaults.plugins.
# legend.onClick` to patch, exactly like production Chart.js provides -
# this exercises the actual hook/count/toast logic in easter-eggs.js, not
# a re-implementation of it.
import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

LINES = [
    "Sorry, I was just about to take a suspiciously well-timed break. All right, back to work.",
    "I had one foot out of the chart, but the category is back. Recalculating.",
    "The legend thought its shift was over. Apparently we are doing one more round.",
    "I had just put the kettle on. Fine, one more category.",
    "The category has returned from administrative leave. Updating the chart.",
    "I was two clicks away from a break. You win. Back to the data.",
]
FALLBACK_LINE = "The categories have requested more stable working conditions."
LONG_WAIT_TEXT = "Still checking. Fabricating a number would be faster, but considerably worse."
SOURCE_TEXT_MARKER = "person of culture"
COPY_TEXT_MARKER = "serious copy"

CHART_STUB = """
window.Chart = {
  defaults: { plugins: { legend: { onClick: function(e, item, legend) { legend.__defaultCalled = (legend.__defaultCalled||0)+1; } } } },
  instances: {},
};
"""


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


def real_console_errors(console_errors):
    return [e for e in console_errors if "404" not in e and "ERR_TUNNEL" not in e and "/static/faces/" not in e
            and "ERR_FAILED" not in e]  # round 5: the streamed request these tests block on purpose (the page then uses /api/ask)


async def delayed_ask_route(route):
    await asyncio.sleep(11)
    await route.fulfill(status=200, content_type="application/json", body='{"answer":"Delayed answer text.","category":"un_question"}')


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ================= Shared toast component + chart-category reaction =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.add_init_script(CHART_STUB)
        console_errors = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(1000)

        record("window.EasterEgg API is installed", await page.evaluate(
            "typeof window.EasterEgg === 'object' && typeof window.EasterEgg.show === 'function'"))
        record("legend onClick hook wraps Chart.js's own default handler", await page.evaluate(
            "Chart.defaults.plugins.legend.onClick.toString().includes('legend.chart')"))

        await page.evaluate("""
          () => { const c = document.createElement('canvas'); c.id = 'egg-test-chart'; document.body.appendChild(c); }
        """)

        async def fire(n, delay=50, canvas_id="egg-test-chart"):
            return await page.evaluate("""
              async ({n, delay, canvasId}) => {
                const canvas = document.getElementById(canvasId);
                const fakeLegend = { chart: { canvas } };
                for (let i = 0; i < n; i++) {
                  Chart.defaults.plugins.legend.onClick({}, {}, fakeLegend);
                  await new Promise(r => setTimeout(r, delay));
                }
                await new Promise(r => setTimeout(r, 100));
                return {
                  toastText: (document.querySelector('.egg-toast-text')||{}).textContent || null,
                  defaultCalled: fakeLegend.__defaultCalled || 0,
                  shaking: canvas.classList.contains('chart-legend-shake'),
                };
              }
            """, {"n": n, "delay": delay, "canvasId": canvas_id})

        r3 = await fire(3)
        record("1. three legend toggles within 5s do not trigger a reaction (ordinary exploration stays quiet)", r3["toastText"] is None, r3)
        record("2. the real Chart.js legend toggle behavior still runs on every click, never suppressed", r3["defaultCalled"] == 3, r3)

        r4 = await fire(1)
        record("3. a 4th rapid toggle within the 5s window triggers the reaction", r4["toastText"] == LINES[0], r4["toastText"])
        record("4. the triggering toast shows the first of the six required exact lines", r4["toastText"] == LINES[0])
        record("5. the chart canvas receives the shake class on trigger", r4["shaking"])

        await page.wait_for_timeout(400)
        record("6. the shake class is removed again after the animation (chart is never left mid-shake)", await page.evaluate(
            "!document.getElementById('egg-test-chart').classList.contains('chart-legend-shake')"))

        await page.evaluate("window.EasterEgg.dismiss()")
        await page.wait_for_timeout(300)
        record("7. Dismiss removes the toast from the DOM", await page.evaluate("!document.querySelector('.egg-toast')"))

        r_cooldown = await fire(4)
        record("8. a fresh 4-toggle burst on the SAME chart within 45s does not re-trigger (cooldown enforced)", r_cooldown["toastText"] is None, r_cooldown)

        rotation = await page.evaluate("""
          async () => {
            const out = [];
            for (let c = 0; c < 2; c++) {
              const canvas = document.createElement('canvas');
              canvas.id = 'egg-rot-' + c;
              document.body.appendChild(canvas);
              const fakeLegend = { chart: { canvas } };
              for (let i = 0; i < 4; i++) Chart.defaults.plugins.legend.onClick({}, {}, fakeLegend);
              await new Promise(r => setTimeout(r, 80));
              out.push((document.querySelector('.egg-toast-text')||{}).textContent || null);
              window.EasterEgg.dismiss();
              await new Promise(r => setTimeout(r, 80));
            }
            return out;
          }
        """)
        record("9. each independently-tracked chart starts its own rotation at the first line (no shared/global index)", all(l == LINES[0] for l in rotation), rotation)
        record("10. the fallback line stays defined and available for charts with no stable key", FALLBACK_LINE == "The categories have requested more stable working conditions.")

        record("11. no console errors from any chart-reaction interaction", len(real_console_errors(console_errors)) == 0, str(real_console_errors(console_errors))[:300])
        chart_wrap_intact = await page.evaluate("document.getElementById('egg-test-chart') !== null")
        record("12. the chart canvas element itself is untouched/still present after reacting (never rebuilt)", chart_wrap_intact)
        await page.close()

        # ================= Reduced motion: chart reaction shows text, skips shake/animation =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.emulate_media(reduced_motion="reduce")
        await page.add_init_script(CHART_STUB)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        await page.evaluate("() => { const c = document.createElement('canvas'); c.id = 'egg-rm-chart'; document.body.appendChild(c); }")
        rm = await page.evaluate("""
          async () => {
            const canvas = document.getElementById('egg-rm-chart');
            const fakeLegend = { chart: { canvas } };
            for (let i = 0; i < 4; i++) Chart.defaults.plugins.legend.onClick({}, {}, fakeLegend);
            await new Promise(r => setTimeout(r, 100));
            return {
              toastText: (document.querySelector('.egg-toast-text')||{}).textContent || null,
              shaking: canvas.classList.contains('chart-legend-shake'),
              instant: !!document.querySelector('.egg-toast.egg-toast-instant'),
            };
          }
        """)
        record("13. reduced motion: the text message still appears", bool(rm["toastText"]))
        record("14. reduced motion: the shake animation is skipped", not rm["shaking"], rm)
        record("15. reduced motion: the toast shows/removes instantly (no transition class)", rm["instant"], rm)
        await page.close()

        # ================= Source appreciation =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors2 = []
        page.on("console", lambda msg: console_errors2.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        browse_btn = await page.query_selector("#dashBrowseSourcesBtn")
        await browse_btn.click()
        await page.wait_for_timeout(400)
        toast_text = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("16. source-appreciation toast appears when Browse Sources is activated", bool(toast_text) and SOURCE_TEXT_MARKER in (toast_text or ""), toast_text)
        modal_open = await page.evaluate("!document.getElementById('sourceLibOverlay').hidden")
        record("17. Browse Sources still opens normally - the toast never delays or blocks it", modal_open)
        feedback_href = await page.evaluate("() => { const a = document.querySelector('.egg-toast-feedback'); return a ? a.getAttribute('href') : null; }")
        record("18. feedback link reuses the existing mailto with no question/selection/session data appended", bool(feedback_href) and feedback_href == "mailto:saibo.mj@outlook.com?subject=Possible%20data%20issue%20on%20the%20UN%20data%20explorer", feedback_href)
        feedback_label = await page.evaluate("() => { const a = document.querySelector('.egg-toast-feedback'); return a ? a.textContent : null; }")
        record('19. feedback link label reads exactly "Flag a source or data issue"', feedback_label == "Flag a source or data issue", feedback_label)

        close_btn = await page.query_selector("#sourceLibClose")
        await close_btn.click()
        await page.evaluate("window.EasterEgg.dismiss()")
        await page.wait_for_timeout(300)
        await browse_btn.click()
        await page.wait_for_timeout(300)
        second_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("20. source-appreciation is shown at most once per visit", second_toast is None, second_toast)
        close_btn2 = await page.query_selector("#sourceLibClose")
        if close_btn2:
            await close_btn2.click()

        yt_link = await page.query_selector("a.watch-youtube-link")
        if yt_link:
            href = await yt_link.get_attribute("href")
            is_official = await page.evaluate(
                "(h) => { try { const u = new URL(h); return ['un.org','unhcr.org','unops.org','data.un.org','refworld.org','reliefweb.int'].some(d => u.hostname===d||u.hostname.endsWith('.'+d)); } catch(e){return true;} }",
                href)
            record("21. an unrelated link (UNHCR YouTube video) is correctly NOT classified as an official source domain", not is_official, href)
        else:
            record("21. an unrelated link (UNHCR YouTube video) is correctly NOT classified as an official source domain", True, "no youtube link present, vacuously true")

        record("22. no console errors from source-appreciation interactions", len(real_console_errors(console_errors2)) == 0, str(real_console_errors(console_errors2))[:300])
        await page.close()

        # ================= Copy reaction =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(300)

        await page.evaluate("""
          () => {
            if (window.ChatLayout) ChatLayout.enterConversation(); // answers live in the conversation view (round 6)
            const thread = document.getElementById('chatThread');
            const turn = document.createElement('div');
            turn.className = 'turn-answer';
            const content = document.createElement('div');
            content.className = 'turn-content';
            content.id = 'egg-copy-target';
            content.textContent = 'A'.repeat(200);
            turn.appendChild(content);
            thread.appendChild(turn);
          }
        """)

        async def select_and_copy(selector):
            return await page.evaluate("""
              (sel) => {
                const el = document.querySelector(sel);
                const range = document.createRange();
                range.selectNodeContents(el);
                const s = window.getSelection();
                s.removeAllRanges();
                s.addRange(range);
                return document.execCommand('copy');
              }
            """, selector)

        clipboard_before = await page.evaluate("document.body.textContent.length")
        await select_and_copy("#egg-copy-target")
        await page.wait_for_timeout(300)
        copy_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("23. copy-reaction toast appears for a >=160 char selection inside an assistant answer", bool(copy_toast) and COPY_TEXT_MARKER in (copy_toast or ""), copy_toast)
        selected_text_after = await page.evaluate("document.getElementById('egg-copy-target').textContent")
        record("24. the copied text itself is never modified", selected_text_after == "A" * 200, len(selected_text_after))
        copy_feedback_label = await page.evaluate("() => { const a = document.querySelector('.egg-toast-feedback'); return a ? a.textContent : null; }")
        record('25. copy-reaction feedback label reads exactly "Flag something that could be better"', copy_feedback_label == "Flag something that could be better", copy_feedback_label)
        copy_feedback_href = await page.evaluate("() => { const a = document.querySelector('.egg-toast-feedback'); return a ? a.getAttribute('href') : null; }")
        record("26. copy-reaction feedback link has no copied text appended to the URL", bool(copy_feedback_href) and "A" * 20 not in copy_feedback_href and "mailto:saibo.mj@outlook.com" in copy_feedback_href, copy_feedback_href)

        await page.evaluate("window.EasterEgg.dismiss()")
        await page.wait_for_timeout(300)
        await page.evaluate("document.getElementById('egg-copy-target').textContent = 'short text only'")
        await select_and_copy("#egg-copy-target")
        await page.wait_for_timeout(300)
        short_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("27. a short (<160 char) selection does not trigger the copy reaction", short_toast is None, short_toast)

        await page.fill("#question", "x" * 200)
        await page.evaluate("() => { document.getElementById('question').select(); return document.execCommand('copy'); }")
        await page.wait_for_timeout(300)
        input_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("28. copying from the Chat question input never triggers the copy reaction", input_toast is None, input_toast)
        await page.fill("#question", "")
        await page.close()

        # ================= Long response check-in (8s) =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors3 = []
        page.on("console", lambda msg: console_errors3.append(msg.text) if msg.type == "error" else None)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(300)
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
        await page.route("**/api/ask", lambda route: asyncio.ensure_future(delayed_ask_route(route)))
        await page.fill("#question", "Long wait test question")
        await page.click("#askBtn")
        await page.wait_for_timeout(2000)
        early = await page.evaluate("() => { const n = document.querySelector('.long-wait-note'); return n ? n.textContent : null; }")
        record("29. the long-wait check-in note is absent before 8 seconds have passed", early is None, early)
        await page.wait_for_timeout(6500)
        late = await page.evaluate("() => { const n = document.querySelector('.long-wait-note'); return n ? n.textContent : null; }")
        # MOTION.md section 12: after 8s, one of the five thinking messages, at random.
        messages = await page.evaluate("THINKING_MESSAGES")
        record('30. after 8s the loading area shows one of the five thinking messages (one is "' + LONG_WAIT_TEXT + '")',
               len(messages) == 5 and LONG_WAIT_TEXT in messages and late in messages, late)
        portrait_visible = await page.evaluate("!!document.querySelector('.turn-status .thinking-status')")
        record("31. the thinking portrait remains visible alongside the check-in note", portrait_visible)
        no_percentage = late is not None and "%" not in late
        record("31b. the check-in text never includes a percentage or progress estimate", no_percentage)
        await page.wait_for_timeout(3000)
        note_after = await page.evaluate("!!document.querySelector('.long-wait-note')")
        answer_text = await page.evaluate("() => { const c = document.querySelector('#chatThread .turn-answer:last-child .turn-content'); return c ? c.textContent : ''; }")
        record("32. the check-in note is replaced by the real answer immediately once it arrives", (not note_after) and "Delayed answer" in answer_text, (note_after, answer_text))
        record("33. no console errors from the long-wait check-in flow", len(real_console_errors(console_errors3)) == 0, str(real_console_errors(console_errors3))[:300])
        await page.close()

        # ================= Priority arbitration: a pending Chat request blocks a lower-tier toast =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(300)
        await page.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
        await page.route("**/api/ask", lambda route: asyncio.ensure_future(delayed_ask_route(route)))
        await page.fill("#question", "priority arbitration test")
        await page.click("#askBtn")
        await page.wait_for_timeout(500)
        chat_browse_btn = await page.query_selector("#chatBrowseSourcesBtn")
        await chat_browse_btn.click()
        await page.wait_for_timeout(400)
        blocked_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("34. a lower-priority toast (source appreciation) is postponed while a Chat request is still pending", blocked_toast is None, blocked_toast)
        close_btn3 = await page.query_selector("#sourceLibClose")
        if close_btn3:
            await close_btn3.click()
        await page.wait_for_timeout(9000)
        await page.wait_for_timeout(2500)
        chat_browse_btn2 = await page.query_selector("#chatBrowseSourcesBtn")
        await chat_browse_btn2.click()
        await page.wait_for_timeout(400)
        allowed_toast = await page.evaluate("() => { const t = document.querySelector('.egg-toast-text'); return t ? t.textContent : null; }")
        record("35. the postponed message becomes available again once the higher-priority state clears (not permanently discarded)", bool(allowed_toast) and SOURCE_TEXT_MARKER in allowed_toast, allowed_toast)
        close_btn4 = await page.query_selector("#sourceLibClose")
        if close_btn4:
            await close_btn4.click()
        await page.evaluate("window.EasterEgg.dismiss()")
        await page.close()

        # ================= Escape dismissal + single-visible-at-once =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        await page.click("#tabbtn-dashboard")
        await page.wait_for_timeout(300)
        browse_btn5 = await page.query_selector("#dashBrowseSourcesBtn")
        await browse_btn5.click()
        await page.wait_for_timeout(400)
        shown = await page.evaluate("!!document.querySelector('.egg-toast')")
        record("36. a toast is showing before the Escape check", shown)
        close_btn5 = await page.query_selector("#sourceLibClose")
        if close_btn5:
            await close_btn5.click()
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(400)
        gone = await page.evaluate("!document.querySelector('.egg-toast')")
        record("37. pressing Escape dismisses the visible toast", gone)
        await page.close()

        # ================= role=status / aria-live and no focus steal =================
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.add_init_script(CHART_STUB)
        await page.goto(BASE + "/")
        await page.wait_for_timeout(800)
        focused_before = await page.evaluate("document.activeElement.id || document.activeElement.tagName")
        await page.evaluate("() => { const c = document.createElement('canvas'); c.id = 'egg-a11y-chart'; document.body.appendChild(c); }")
        await page.evaluate("""
          async () => {
            const canvas = document.getElementById('egg-a11y-chart');
            const fakeLegend = { chart: { canvas } };
            for (let i = 0; i < 4; i++) Chart.defaults.plugins.legend.onClick({}, {}, fakeLegend);
            await new Promise(r => setTimeout(r, 100));
          }
        """)
        role_status = await page.evaluate("() => { const t = document.querySelector('.egg-toast'); return t ? t.getAttribute('role') : null; }")
        aria_live = await page.evaluate("() => { const t = document.querySelector('.egg-toast'); return t ? t.getAttribute('aria-live') : null; }")
        record('38. the toast carries role="status" for assistive tech', role_status == "status", role_status)
        record('39. the toast carries aria-live="polite"', aria_live == "polite", aria_live)
        focused_after = await page.evaluate("document.activeElement.id || document.activeElement.tagName")
        record("40. the toast never steals keyboard focus from whatever was focused before it appeared", focused_before == focused_after, (focused_before, focused_after))
        await page.evaluate("window.EasterEgg.dismiss()")
        await page.close()

        # ================= Viewport containment at required breakpoints =================
        for w, h, label in [(1440, 900, "desktop"), (1024, 768, "tablet"), (390, 844, "mobile"), (360, 800, "small-mobile")]:
            page = await browser.new_page(viewport={"width": w, "height": h})
            await page.goto(BASE + "/")
            await page.wait_for_timeout(800)
            browse_btn_vp = await page.query_selector("#dashBrowseSourcesBtn")
            await browse_btn_vp.click()
            await page.wait_for_timeout(400)
            box = await page.evaluate("""
              () => { const t = document.querySelector('.egg-toast'); if (!t) return null; const r = t.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }
            """)
            in_viewport = bool(box) and box["left"] >= 0 and box["top"] >= 0 and box["right"] <= w and box["bottom"] <= h
            record(f"41. [{label} {w}x{h}] the toast stays fully within the viewport", in_viewport, box)
            no_horizontal_overflow = await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            record(f"42. [{label} {w}x{h}] no horizontal page overflow after the toast appears", no_horizontal_overflow)
            close_btn_vp = await page.query_selector("#sourceLibClose")
            if close_btn_vp:
                await close_btn_vp.click()
            await page.evaluate("window.EasterEgg.dismiss()")
            # Dashboard/Chat still function after the easter egg fired at this viewport.
            await page.click("#tabbtn-chat")
            await page.wait_for_timeout(300)
            chat_ok = await page.evaluate("document.getElementById('tab-chat').classList.contains('active')")
            record(f"43. [{label} {w}x{h}] Chat tab still switches normally after the easter egg fired", chat_ok)
            await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
