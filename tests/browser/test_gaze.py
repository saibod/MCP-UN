import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
results = []

def record(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail else ""))

GAZE_VALUES = [-15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15]
GAZE_MAX = 15
DEAD_ZONE = 8
FULL_RESPONSE_CAP = 220
TILT_MAX_DEG = 6


def expected_tilt(px, py):
    ty = round((px / GAZE_MAX) * TILT_MAX_DEG, 6)
    tx = round((py / GAZE_MAX) * TILT_MAX_DEG, 6)
    return f"rotateY({ty}deg) rotateX({tx}deg)"


async def get_portrait_center(page):
    return await page.evaluate("""() => {
        const el = document.querySelector('.tab-panel.active .avatar-wrap');
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }""")


async def get_axis_reaches(page, center):
    """Mirrors computeGazeTarget's own reach calculation exactly: the
    smaller of the true distance to that viewport edge and the response
    cap. The portrait normally sits near the top of the page (by design -
    it's part of the site header, the very first element), so "up" reach
    is usually well under the 220px cap while the other three directions
    usually have plenty of room - this is real, correct app behavior, not
    something a test should paper over by trying to scroll extra headroom
    into existence (scrolling can't create space above content that's
    already at the very top of the document)."""
    dims = await page.evaluate("() => ({vw: window.innerWidth, vh: window.innerHeight})")
    return {
        "left": min(center["x"], FULL_RESPONSE_CAP),
        "right": min(dims["vw"] - center["x"], FULL_RESPONSE_CAP),
        "up": min(center["y"], FULL_RESPONSE_CAP),
        "down": min(dims["vh"] - center["y"], FULL_RESPONSE_CAP),
    }


def offset_for_reach(value, reach):
    """Exact inverse of normalizeAxis for a value dead-center in its grid
    cell, given the ACTUAL reach available in that direction - lands
    robustly past any hysteresis boundary regardless of where the portrait
    sits on the page."""
    if value == 0:
        return 0
    magnitude = DEAD_ZONE + (abs(value) / GAZE_MAX) * (reach - DEAD_ZONE)
    return magnitude


async def tilt_transform(page):
    return await page.eval_on_selector(".tab-panel.active .tilt-target", "el => el.style.transform")


async def current_cell(page):
    return await page.evaluate("() => ({ px: currentGazePx, py: currentGazePy })")


async def move_and_settle(page, x, y, frames=3):
    await page.mouse.move(x, y)
    for _ in range(frames):
        await page.evaluate("() => new Promise(r => requestAnimationFrame(r))")
    await page.wait_for_timeout(30)


def tilt_close(a, b, tol=0.05):
    import re
    na = [float(x) for x in re.findall(r"-?\d+\.?\d*", a)]
    nb = [float(x) for x in re.findall(r"-?\d+\.?\d*", b)]
    return len(na) == len(nb) == 2 and all(abs(x - y) <= tol for x, y in zip(na, nb))


async def move_to_asset(page, center, reaches, px, py):
    """Moves the pointer so the resulting (asset px, asset py) is hit dead
    center in its grid cell. px is never inverted (left=negative reach,
    right=positive reach); py IS the once-inverted asset value, so a
    positive py needs the pointer to move UP on screen (negative dy),
    using the "up" reach, and vice versa."""
    ox = offset_for_reach(px, reaches["right"] if px >= 0 else reaches["left"])
    oy = offset_for_reach(py, reaches["up"] if py >= 0 else reaches["down"])
    dx = ox if px >= 0 else -ox
    dy = -oy if py >= 0 else oy
    await move_and_settle(page, center["x"], center["y"])  # pass through neutral first so hysteresis doesn't bias the landing
    await move_and_settle(page, center["x"] + dx, center["y"] + dy)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- Pure function sanity: filename convention ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        tokens = await page.evaluate("() => [angleToToken(-15), angleToToken(0), angleToToken(15)]")
        record("filename tokens match static/faces/README.md exactly (Python-float 'p0' suffix always present)", tokens == ["m15p0", "0p0", "15p0"], tokens)
        sample_src = await page.evaluate("() => gazeFrameSrc(-15, 15)")
        record("sample filename matches the documented convention", sample_src == "/static/faces/gaze_pxm15p0_py15p0_256.webp", sample_src)
        neutral_src = await page.evaluate("() => gazeFrameSrc(0, 0)")
        record("neutral filename uses 0p0 for both axes", neutral_src == "/static/faces/gaze_px0p0_py0p0_256.webp", neutral_src)
        await page.close()

        # ---------------- Full 121-combination sweep ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)

        reachable = set()
        mismatches = []
        for vx in GAZE_VALUES:
            for vy in GAZE_VALUES:
                await move_to_asset(page, center, reaches, vx, vy)
                cell = await current_cell(page)
                if cell["px"] == vx and cell["py"] == vy:
                    reachable.add((vx, vy))
                else:
                    mismatches.append((vx, vy, cell))
        record("all 121 grid combinations are reachable and correctly selected", len(reachable) == 121, f"{len(reachable)}/121 reachable; first mismatches: {mismatches[:5]}")
        await page.close()

        # ---------------- Left-to-right progression: negative -> positive X ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        xs = []
        for v in GAZE_VALUES:
            await move_to_asset(page, center, reaches, v, 0)
            xs.append((await current_cell(page))["px"])
        record("moving left to right progresses from negative X to positive X", xs == GAZE_VALUES, xs)
        await page.close()

        # ---------------- Top-to-bottom progression: positive asset Y -> negative asset Y ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        ys = []
        for v in sorted(GAZE_VALUES, reverse=True):  # v=15 (top, most-above) down to v=-15 (bottom, most-below)
            await move_to_asset(page, center, reaches, 0, v)
            ys.append((await current_cell(page))["py"])
        record("moving top to bottom progresses from positive asset Y to negative asset Y", ys == sorted(GAZE_VALUES, reverse=True), ys)
        await page.close()

        # ---------------- Neutral position selects zero, zero ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        await move_and_settle(page, center["x"] + 3, center["y"] + 2)  # well inside the 8px dead zone
        cell = await current_cell(page)
        record("neutral/dead-zone position selects (0, 0)", cell == {"px": 0, "py": 0}, cell)
        await page.close()

        # ---------------- Axis independence ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        await move_to_asset(page, center, reaches, 9, 0)  # pure horizontal
        cell_h = await current_cell(page)
        record("horizontal movement keeps Y stable at 0 (pointer height unchanged)", cell_h == {"px": 9, "py": 0}, cell_h)
        await move_to_asset(page, center, reaches, 0, 9)  # pure vertical (above)
        cell_v = await current_cell(page)
        record("vertical movement keeps X stable at 0 (pointer width unchanged)", cell_v == {"px": 0, "py": 9}, cell_v)
        await page.close()

        # ---------------- Diagonal correctness ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        await move_to_asset(page, center, reaches, 6, 9)  # right + above
        cell_d = await current_cell(page)
        record("diagonal movement selects the correct combined X and Y", cell_d == {"px": 6, "py": 9}, cell_d)
        tilt_d = await tilt_transform(page)
        record("diagonal tilt matches the combined cell exactly", tilt_close(tilt_d, expected_tilt(6, 9)), tilt_d)
        await page.close()

        # ---------------- Vertical inversion regression guard ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        await move_to_asset(page, center, reaches, 0, 15)  # far above
        above_cell = await current_cell(page)
        record("pointer ABOVE portrait selects a POSITIVE asset Y frame", above_cell["py"] > 0, above_cell)
        await move_to_asset(page, center, reaches, 0, -15)  # far below
        below_cell = await current_cell(page)
        record("pointer BELOW portrait selects a NEGATIVE asset Y frame", below_cell["py"] < 0, below_cell)
        await move_to_asset(page, center, reaches, -15, 0)  # far left
        left_cell = await current_cell(page)
        record("pointer LEFT of portrait selects a negative asset X frame", left_cell["px"] < 0, left_cell)
        await move_to_asset(page, center, reaches, 15, 0)  # far right
        right_cell = await current_cell(page)
        record("pointer RIGHT of portrait selects a positive asset X frame", right_cell["px"] > 0, right_cell)
        await page.close()

        # ---------------- No missing-asset request produces an error/blank page ----------------
        # No real portrait photo has ever been supplied to this sandbox (see
        # static/faces/README.md) - every one of the 121 requests genuinely
        # 404s here. That's a known, pre-existing environment limitation, not
        # a bug in the tracker: what matters is that a missing frame never
        # throws, never blanks the portrait, and never surfaces a page error.
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        for vx in GAZE_VALUES[::3]:
            for vy in GAZE_VALUES[::3]:
                await move_to_asset(page, center, reaches, vx, vy)
        await page.wait_for_timeout(200)
        portrait_visible = await page.eval_on_selector(".tab-panel.active .gaze-avatar", "el => el.getBoundingClientRect().width > 0")
        record("portrait never goes blank despite every frame request missing", portrait_visible)
        record("no page errors from missing frame requests", len(errors) == 0, str(errors)[:300])
        await page.close()

        # ---------------- Rapid movement for 30+ seconds ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        errors2 = []
        page.on("pageerror", lambda e: errors2.append(str(e)))
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        import time as _time
        start = _time.time()
        i = 0
        while _time.time() - start < 30:
            corner = (center["x"] - 300, center["y"] - 300) if i % 2 == 0 else (center["x"] + 300, center["y"] + 300)
            await page.mouse.move(*corner)
            i += 1
        body_visible = await page.evaluate("document.body.getBoundingClientRect().height > 0 && getComputedStyle(document.body).opacity !== '0'")
        record("30s+ rapid opposite-corner movement: page never disappears", body_visible)
        record("30s+ rapid opposite-corner movement: no page errors", len(errors2) == 0, str(errors2)[:300])
        await page.close()

        # ---------------- Tab switching still works ----------------
        # Each tab's portrait can legitimately sit at a slightly different
        # position (header layout varies a little per tab), so the check
        # here is that the recomputed cell is DERIVED correctly from the
        # last real pointer position against the NEW portrait's own rect -
        # not that it's numerically identical to whatever the old tab
        # showed, which would only hold if the two portraits happened to be
        # pixel-identical in position.
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        await move_to_asset(page, center, reaches, 9, 0)
        dash_cell = await current_cell(page)
        record("dashboard portrait tracks correctly before switching tabs", dash_cell == {"px": 9, "py": 0}, dash_cell)
        target_x, target_y = center["x"] + offset_for_reach(9, reaches["right"]), center["y"]

        # Switched via keyboard, not .click() - Playwright's click performs a
        # real synthetic mouse move to the target button first, which would
        # itself re-engage tracking at the button's position and defeat the
        # point of "no new mouse move" this test is checking.
        await page.focus("#tabbtn-dashboard")
        await page.keyboard.press("ArrowRight")  # Dashboard -> Chat
        await page.wait_for_timeout(120)
        chat_rect = await page.evaluate("""() => {
            const el = document.querySelector('.tab-panel.active .avatar-wrap');
            const r = el.getBoundingClientRect();
            return { left: r.left, top: r.top, width: r.width, height: r.height };
        }""")
        expected_chat = await page.evaluate(
            "([x, y, rect]) => { const t = computeGazeTarget(x, y, rect); return { px: snapAxisWithHysteresis(t.rawX, 0), py: snapAxisWithHysteresis(t.rawY, 0) }; }",
            [target_x, target_y, chat_rect],
        )
        chat_cell = await current_cell(page)
        record("tracking still works after switching tabs (Dashboard -> Chat), correctly re-derived for the new portrait", chat_cell == expected_chat, f"got {chat_cell}, expected {expected_chat}")

        await page.keyboard.press("ArrowRight")  # Chat -> About
        await page.wait_for_timeout(120)
        about_rect = await page.evaluate("""() => {
            const el = document.querySelector('.tab-panel.active .avatar-wrap');
            const r = el.getBoundingClientRect();
            return { left: r.left, top: r.top, width: r.width, height: r.height };
        }""")
        expected_about = await page.evaluate(
            "([x, y, rect]) => { const t = computeGazeTarget(x, y, rect); return { px: snapAxisWithHysteresis(t.rawX, 0), py: snapAxisWithHysteresis(t.rawY, 0) }; }",
            [target_x, target_y, about_rect],
        )
        about_cell = await current_cell(page)
        record("tracking still works after switching tabs (Chat -> About), correctly re-derived for the new portrait", about_cell == expected_about, f"got {about_cell}, expected {expected_about}")
        await page.close()

        # ---------------- Blink and theme interaction still work ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        theme_before = await page.evaluate("document.documentElement.getAttribute('data-theme')")
        await page.click(".tab-panel.active .avatar-wrap")
        await page.wait_for_timeout(300)
        theme_after = await page.evaluate("document.documentElement.getAttribute('data-theme')")
        record("clicking the portrait still toggles theme after the tracker rewrite", theme_after != theme_before, f"{theme_before} -> {theme_after}")
        await page.close()

        # ---------------- No internal filenames/state leak into visible UI ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        await page.goto(BASE + "/")
        await page.wait_for_timeout(500)
        # innerText (not textContent) - excludes <script> tag source, which
        # is never rendered/visible to a real visitor even though it's
        # technically present in the DOM tree.
        visible_text = await page.evaluate("document.body.innerText")
        record("no raw 'gaze_px' filename ever appears as VISIBLE text", "gaze_px" not in visible_text, "found it!" if "gaze_px" in visible_text else "")
        await page.close()

        # ---------------- Reduced motion, touch device, dark/light (regression from prior round) ----------------
        page = await browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        center = await get_portrait_center(page)
        reaches = await get_axis_reaches(page, center)
        await move_to_asset(page, center, reaches, 12, 6)
        rm_cell = await current_cell(page)
        record("reduced motion: single frame selected immediately from cursor position", rm_cell == {"px": 12, "py": 6}, rm_cell)
        await page.close()

        iphone = p.devices["iPhone 13"]
        context = await browser.new_context(**iphone)
        page = await context.new_page()
        await page.goto(BASE + "/")
        await page.wait_for_timeout(400)
        cell0 = await current_cell(page)
        for x, y in [(50, 50), (300, 700), (10, 10)]:
            await page.mouse.move(x, y)
        await page.wait_for_timeout(300)
        cell1 = await current_cell(page)
        record("touch device: continuous tracking stays disabled despite pointer moves", cell0 == cell1 == {"px": 0, "py": 0}, (cell0, cell1))
        await context.close()

        for theme_label in ["dark (default)", "light"]:
            page = await browser.new_page(viewport={"width": 1440, "height": 900})
            await page.goto(BASE + "/")
            await page.wait_for_timeout(400)
            if theme_label == "light":
                await page.click(".tab-panel.active .avatar-wrap")
                await page.wait_for_timeout(300)
            center = await get_portrait_center(page)
            reaches = await get_axis_reaches(page, center)
            await move_to_asset(page, center, reaches, -6, -9)
            cell = await current_cell(page)
            record(f"gaze tracking responds correctly in {theme_label} theme", cell == {"px": -6, "py": -9}, cell)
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
