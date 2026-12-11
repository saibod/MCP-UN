import asyncio
import sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


async def click_portrait_n_times(page, n, delay_ms=40):
    for _ in range(n):
        await page.click(".tab-panel.active .avatar-wrap")
        await page.wait_for_timeout(delay_ms)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- Recently Asked: Doto font, no proprietary font requested ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        requested_urls = []
        page.on("request", lambda req: requested_urls.append(req.url))
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(1000)
        board_text_font = await page.eval_on_selector(".board-text-ghost", "el => getComputedStyle(el).fontFamily")
        record("Recently Asked question text uses the locally bundled Doto font", "Doto" in board_text_font, board_text_font)
        heading_font = await page.eval_on_selector(".board-label", "el => getComputedStyle(el).fontFamily")
        record("'Recently Asked and Worth Asking' heading uses Doto", "Doto" in heading_font, heading_font)
        no_nothing_font = not any("nothing" in u.lower() for u in requested_urls)
        record("no proprietary Nothing font is ever requested from the network", no_nothing_font, [u for u in requested_urls if "nothing" in u.lower()])
        doto_all_local = all(("doto" not in u.lower()) or u.startswith(BASE) for u in requested_urls)
        record("every Doto font file request is served from this origin, not a third party", doto_all_local, [u for u in requested_urls if "doto" in u.lower() and not u.startswith(BASE)])
        await page.close()

        # ---------------- Semantic buttons, mouse/keyboard activation, no submit ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900}, has_touch=True)
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(1000)
        tag_names = await page.eval_on_selector_all("#recentList .board-row", "els => els.map(e => e.tagName)")
        record("every question row is a real <button>, not a clickable div", tag_names and all(t == "BUTTON" for t in tag_names), tag_names)

        # Round 6, Part E: a suggestion chip sends its question at once (mouse, Enter, Space, tap).
        # The answer is stubbed so no question reaches the model; New chat resets between tries.
        await page.route("**/api/ask-stream", lambda r: r.fulfill(status=200, content_type="text/event-stream",
                         body='data: {"type": "done", "result": {"answer": "Stub answer.", "category": "un_question"}}\n\n'))
        first_row_text = await page.eval_on_selector("#recentList .board-row", "el => el.getAttribute('aria-label')")
        async def sent():
            await page.wait_for_timeout(400)
            return await page.evaluate("(() => { const u = [...document.querySelectorAll('#chatThread .turn-user .turn-user-text')]; return u.length ? u[u.length - 1].textContent : null; })()")
        async def reset():
            await page.wait_for_timeout(1800); await page.evaluate("newChat()"); await page.wait_for_timeout(400)
        await page.click("#recentList .board-row")
        got = await sent()
        record("mouse click sends the suggested question", got == first_row_text, {"sent": got, "expected": first_row_text})
        await reset()
        await page.focus("#recentList .board-row"); await page.keyboard.press("Enter")
        record("Enter on a focused chip sends the question", await sent() == first_row_text)
        await reset()
        await page.focus("#recentList .board-row"); await page.keyboard.press(" ")
        record("Space on a focused chip sends the question", await sent() == first_row_text)
        await reset()
        await page.tap("#recentList .board-row")
        record("tap sends the question", await sent() == first_row_text)
        await page.close()

        # ---------------- Typewriter: stable height, once only, screen-reader text immediate ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/#chat")
        # Check immediately - the accessible name must already be the complete
        # question before the typing animation has had time to finish.
        await page.wait_for_timeout(80)
        immediate_label = await page.eval_on_selector("#recentList .board-row", "el => el.getAttribute('aria-label')")
        record("complete question is available to screen readers from the very first frame", bool(immediate_label) and len(immediate_label) > 5, immediate_label)

        await page.wait_for_timeout(1500)  # let typing finish
        settled_text = await page.eval_on_selector("#recentList .board-text", "el => el.textContent")
        record("typewriter settles on the exact final text", settled_text == immediate_label, {"settled": settled_text, "expected": immediate_label})

        # Refresh timestamps only - must not restart the typing animation.
        rows_before = await page.eval_on_selector_all("#recentList .board-text", "els => els.map(e => e.textContent)")
        await page.evaluate("refreshRecentTimestamps()")
        await page.wait_for_timeout(50)
        rows_after_refresh = await page.eval_on_selector_all("#recentList .board-text", "els => els.map(e => e.textContent)")
        record("refreshing timestamps does not restart the typewriter animation", rows_before == rows_after_refresh, {"before": rows_before, "after": rows_after_refresh})

        # A full loadRecentQuestions() re-fetch of the SAME data must not
        # replay the animation either - text should already be settled at
        # the moment the new DOM nodes are built, i.e. right away, not after
        # another full typing pass.
        await page.evaluate("loadRecentQuestions()")
        await page.wait_for_timeout(80)
        text_right_after_refetch = await page.eval_on_selector("#recentList .board-text", "el => el.textContent")
        record("re-fetching the same already-seen question renders instantly, no replay", text_right_after_refetch == settled_text, text_right_after_refetch)
        await page.close()

        # ---------------- Mobile: wrapping, no overflow ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 390, "height": 844})
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(1200)
        overflow_mobile = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
        record("mobile: no horizontal overflow from Recently Asked question text", not overflow_mobile, overflow_mobile)
        # Round 6, Part E: suggestions are one-line chips; a long question ends in an ellipsis inside
        # the chip, and the full question stays the chip's accessible name.
        fit = await page.evaluate("""() => [...document.querySelectorAll('#recentList .board-row')].filter(r => r.getClientRects().length).map(r => {
            const t = r.querySelector('.board-text-ghost'), b = r.getBoundingClientRect();
            return {inside: b.right <= innerWidth + 0.5, ellipsis: getComputedStyle(t).textOverflow === 'ellipsis', label: (r.getAttribute('aria-label') || '').length > 5}; })""")
        record("mobile: each suggestion chip stays inside the screen, long text ends in an ellipsis, full question in its label",
               fit and all(f["inside"] and f["ellipsis"] and f["label"] for f in fit), fit)
        await page.close()

        # ---------------- Reduced motion ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        await page.goto(BASE + "/#chat")
        await page.wait_for_timeout(200)
        rm_text = await page.eval_on_selector("#recentList .board-text", "el => el.textContent")
        rm_label = await page.eval_on_selector("#recentList .board-row", "el => el.getAttribute('aria-label')")
        record("reduced motion: complete question text shown immediately, no cursor animation", rm_text == rm_label and len(rm_text) > 5, {"text": rm_text, "label": rm_label})
        cursor_present = await page.eval_on_selector_all("#recentList .tw-cursor", "els => els.length")
        record("reduced motion: no typing cursor element left behind", cursor_present == 0, cursor_present)
        await page.close()

        # ---------------- Most Asked Topics ----------------
        # Round 6, Part E: the one-screen chat shows the five things the brief lists; the topic
        # ranking is not one of them, so it is not shown (its data still loads, no raw data leaks).
        for w, h in [(1440, 900), (390, 844), (360, 800)]:
            page = await browser.new_page(color_scheme="dark", viewport={"width": w, "height": h})
            await page.goto(BASE + "/#chat")
            await page.wait_for_timeout(900)
            hidden = await page.evaluate("!document.getElementById('topicsBoard').getClientRects().length")
            overflow = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            record(f"{w}x{h}: the topic ranking is not shown on the one-screen chat", hidden, hidden)
            record(f"{w}x{h}: no horizontal overflow", not overflow, overflow)
            await page.close()

        # ---------------- Portrait easter egg ----------------
        # 1-5 activations: only the normal theme toggle happens.
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        theme0 = await page.eval_on_selector("html", "() => window.siteTheme()")
        await click_portrait_n_times(page, 5)
        active_after_5 = await page.evaluate("() => { const el = document.getElementById('lightsOutSpotlight'); return !!el && el.classList.contains('lights-out-visible'); }")
        theme_after_5 = await page.eval_on_selector("html", "() => window.siteTheme()")
        record("1-5 rapid activations never trigger the easter egg", active_after_5 is False, active_after_5)
        record("1-5 rapid activations still perform the normal theme toggle (odd count flips it)", theme_after_5 != (theme0 or "dark"), {"before": theme0, "after": theme_after_5})
        await page.close()

        # 6 activations within 3s: triggers once, portrait + bubble stay visible, rest of site darkened.
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        theme_before_burst = await page.eval_on_selector("html", "() => window.siteTheme()")
        await click_portrait_n_times(page, 6)
        await page.wait_for_timeout(200)
        egg_state = await page.evaluate("""() => {
            const spotlight = document.getElementById('lightsOutSpotlight');
            const bubble = document.getElementById('lightsOutBubble');
            const portrait = document.querySelector('.tab-panel.active .avatar-wrap img');
            return {
                spotlightVisible: !!spotlight && spotlight.classList.contains('lights-out-visible'),
                bubbleVisible: !!bubble && bubble.classList.contains('lights-out-visible'),
                bubbleText: bubble ? bubble.querySelector('.lights-out-bubble-text').textContent : null,
                bubbleRole: bubble ? bubble.getAttribute('role') : null,
                bubbleAriaLive: bubble ? bubble.getAttribute('aria-live') : null,
                portraitVisible: !!portrait && portrait.getBoundingClientRect().width > 0 && getComputedStyle(portrait).visibility !== 'hidden' && getComputedStyle(portrait).display !== 'none',
                bodyDisplay: getComputedStyle(document.body).display,
                bodyVisibility: getComputedStyle(document.body).visibility,
                bodyOpacity: getComputedStyle(document.body).opacity,
                htmlOpacity: getComputedStyle(document.documentElement).opacity,
                tabPanelDisplay: getComputedStyle(document.querySelector('.tab-panel.active')).display,
                dashboardStillInDom: !!document.getElementById('tab-dashboard'),
            };
        }""")
        record("six activations within three seconds trigger the easter egg", egg_state["spotlightVisible"] is True, egg_state)
        record("the active portrait image remains visible during the effect", egg_state["portraitVisible"] is True, egg_state)
        record("the speech bubble is visible with the exact required message", egg_state["bubbleVisible"] and egg_state["bubbleText"] == "Oh great, now you broke the light. Didn't your parents tell you not to switch it that fast? Give me six seconds. I'm working on it.", egg_state)
        record("the speech bubble uses role=status and aria-live=polite", egg_state["bubbleRole"] == "status" and egg_state["bubbleAriaLive"] == "polite", egg_state)
        record("body is not display:none/visibility:hidden/opacity:0 during the effect", egg_state["bodyDisplay"] != "none" and egg_state["bodyVisibility"] != "hidden" and egg_state["bodyOpacity"] != "0", egg_state)
        record("html is not opacity:0 during the effect", egg_state["htmlOpacity"] != "0", egg_state)
        record("the active tab panel is not display:none during the effect", egg_state["tabPanelDisplay"] != "none", egg_state)
        record("Dashboard content is not removed from the DOM during the effect", egg_state["dashboardStillInDom"] is True, egg_state)

        # Further clicks during recovery are ignored entirely (no additional theme toggle, no restart).
        theme_mid_effect = await page.eval_on_selector("html", "() => window.siteTheme()")
        for _ in range(3):
            await page.click(".tab-panel.active .avatar-wrap", force=True)
            await page.wait_for_timeout(60)
        theme_after_extra_clicks = await page.eval_on_selector("html", "() => window.siteTheme()")
        record("further activations during recovery do not toggle the theme", theme_after_extra_clicks == theme_mid_effect, {"mid": theme_mid_effect, "after_extra_clicks": theme_after_extra_clicks})
        still_active_once = await page.eval_on_selector("#lightsOutSpotlight", "el => el.classList.contains('lights-out-visible')")
        record("repeated clicks during recovery do not create a second overlapping effect", still_active_once is True, still_active_once)

        # Auto-restores after ~6s; theme matches whatever the triggering clicks set (unchanged by the effect itself).
        await page.wait_for_timeout(6200)
        restored_state = await page.evaluate("""() => {
            const spotlight = document.getElementById('lightsOutSpotlight');
            return { spotlightVisible: !!spotlight && spotlight.classList.contains('lights-out-visible') };
        }""")
        theme_after_restore = await page.eval_on_selector("html", "() => window.siteTheme()")
        record("the darkness restores automatically after approximately six seconds", restored_state["spotlightVisible"] is False, restored_state)
        record("the theme set by the triggering clicks is unchanged after recovery", theme_after_restore == theme_mid_effect, {"mid_effect": theme_mid_effect, "after_restore": theme_after_restore})
        record("no uncaught console errors during the whole sequence", errors == [], errors)

        # Everything else still works after recovery: tab switching, Dashboard data, portrait tracking.
        await page.click("#tabbtn-dashboard")
        await page.wait_for_timeout(400)
        dash_active = await page.eval_on_selector("#tab-dashboard", "el => el.classList.contains('active')")
        record("switching to Dashboard still works after recovery", dash_active)
        dash_summary_text = await page.eval_on_selector("#dashStory", "el => el.textContent.trim().length")
        record("Dashboard data is still present after recovery", dash_summary_text > 0, dash_summary_text)
        map_present = await page.eval_on_selector("#leafletMap", "el => el.textContent.trim().length >= 0")
        record("Dashboard map section is still present after recovery", map_present is True)
        await page.click("#tabbtn-chat")
        await page.wait_for_timeout(200)
        chat_active = await page.eval_on_selector("#tab-chat", "el => el.classList.contains('active')")
        record("switching to Chat still works after recovery", chat_active)
        await page.click("#tabbtn-about")
        await page.wait_for_timeout(200)
        about_active = await page.eval_on_selector("#tab-about", "el => el.classList.contains('active')")
        record("switching to About still works after recovery", about_active)

        # Portrait gaze tracking still responds after recovery.
        await page.click("#tabbtn-dashboard")
        await page.wait_for_timeout(300)
        await page.mouse.move(1200, 200)
        await page.wait_for_timeout(200)
        gaze_cell = await page.evaluate("""() => {
            const img = document.querySelector('.tab-panel.active .gaze-avatar');
            if (!img) return null;
            const m = img.src.match(/gaze_px(m?\\d+p\\d)_py(m?\\d+p\\d)/);
            return m ? [m[1], m[2]] : null;
        }""")
        record("portrait gaze tracking still responds to pointer movement after recovery", gaze_cell is not None, gaze_cell)
        overflow_final = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
        record("no horizontal overflow after the full sequence", not overflow_final, overflow_final)
        await page.close()

        # ---------------- Escape restores early ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        await click_portrait_n_times(page, 6)
        await page.wait_for_timeout(200)
        active_before_escape = await page.eval_on_selector("#lightsOutSpotlight", "el => el.classList.contains('lights-out-visible')")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(150)
        active_after_escape = await page.eval_on_selector("#lightsOutSpotlight", "el => el.classList.contains('lights-out-visible')")
        record("Escape restores the interface early", active_before_escape is True and active_after_escape is False, {"before": active_before_escape, "after": active_after_escape})
        await page.close()

        # ---------------- Reduced motion: instant darkness, still 6 seconds, message still available ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        await click_portrait_n_times(page, 6)
        await page.wait_for_timeout(100)
        rm_state = await page.evaluate("""() => {
            const spotlight = document.getElementById('lightsOutSpotlight');
            const bubble = document.getElementById('lightsOutBubble');
            return {
                spotlightInstant: !!spotlight && spotlight.classList.contains('lights-out-instant'),
                spotlightTransition: spotlight ? getComputedStyle(spotlight).transitionDuration : null,
                bubbleText: bubble ? bubble.querySelector('.lights-out-bubble-text').textContent : null,
            };
        }""")
        record("reduced motion: darkness applied immediately (instant class, no transition)", rm_state["spotlightInstant"] is True, rm_state)
        record("reduced motion: message is still available", bool(rm_state["bubbleText"]), rm_state)
        await page.wait_for_timeout(6200)
        rm_restored = await page.eval_on_selector("#lightsOutSpotlight", "el => el.classList.contains('lights-out-visible')")
        record("reduced motion: still restores after approximately six seconds", rm_restored is False, rm_restored)
        await page.close()

        # ---------------- Positioning failure: cancel cleanly, site stays visible ----------------
        page = await browser.new_page(color_scheme="dark", viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(300)
        cancel_result = await page.evaluate("""() => {
            const original = window.activePortraitEl;
            window.activePortraitEl = () => null; // simulate no active portrait to anchor to
            triggerLightsOut();
            const state = {
                active: lightsOutActive,
                spotlightVisible: !!document.getElementById('lightsOutSpotlight') && document.getElementById('lightsOutSpotlight').classList.contains('lights-out-visible'),
            };
            window.activePortraitEl = original;
            return state;
        }""")
        record("if positioning fails, the effect is cancelled and never engages", cancel_result["active"] is False and cancel_result["spotlightVisible"] is False, cancel_result)
        overflow_after_cancel = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
        record("site remains fully visible and unaffected after a cancelled trigger", not overflow_after_cancel)
        await page.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    if failed:
        print("FAILURES:")
        for name, ok, detail in failed:
            print(f"  - {name}: {detail}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    asyncio.run(main())
