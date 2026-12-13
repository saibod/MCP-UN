"""Round 6 Part E: the one-screen chat, at 1440x800, 1280x720 and 390x844, in light and dark.

  - the Chat tab is one screen under the navbar; only the thread scrolls
  - the empty state: heading (with its shine), two model cards, composer,
    "Not sure where to start?" and suggestion chips, the live count; all on screen
  - composer: placeholder, label, disabled when empty, Enter sends, Shift+Enter
    is a new line, no send while an input method composes, grows to 6 lines,
    Up in an empty composer brings back the last question, focus returns
  - after the first message: the empty state leaves, the composer docks, the
    header shows the model selector, New chat, How does this work?, Browse sources
  - messages: the question right-aligned in a bubble, the answer left-aligned with
    an avatar, Copy on both, Retry on the answer, follow-up chips
  - streaming: the send button becomes Stop and aborts the request
  - scrolling: follows the answer only at the bottom; Jump to latest otherwise
  - the thread is role=log, aria-live=polite; New chat returns to the empty state
  - reduced motion: the switch is instant
Run: python3 tests/browser/test_chat_layout.py [base_url]"""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
SIZES = [(1440, 800), (1280, 720), (390, 844)]
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

ANSWER = {"answer": "There were **117.8 million** forcibly displaced people at the end of 2025, down from 123.2 million in 2024.\n\n" + "More context. " * 30,
          "category": "un_question", "sources": [{"title": "UNHCR Global Trends 2025", "url": "https://www.unhcr.org/global-trends", "tier": "dashboard", "date": "2026"}],
          "charts": [], "links": []}

def sse(events):
    return ": open\n\n" + "".join("data: " + json.dumps(e) + "\n\n" for e in events)

async def fulfil_answer(route):
    await route.fulfill(status=200, content_type="text/event-stream",
                        body=sse([{"type": "text", "delta": "There were"}, {"type": "done", "result": ANSWER}]))

async def hang(route):
    await asyncio.sleep(6)
    try: await route.fulfill(status=200, content_type="text/event-stream", body=sse([{"type": "done", "result": ANSWER}]))
    except Exception: pass

GEOM = r"""() => {
  const q = s => document.querySelector(s), R = s => { const e = q(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return {t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height, w: r.width}; };
  return {vh: innerHeight, vw: innerWidth, nav: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')),
    docH: document.documentElement.scrollHeight, app: R('#tab-chat'), scroll: R('#chatScroll'), dock: R('.chat-dock'),
    title: R('#cbIntro-h'), shine: !!q('#cbIntro-h .cb-shine-win'), cards: [...document.querySelectorAll('.chat-empty .src-opt')].filter(e => e.getClientRects().length).length,
    composer: R('#composer'), tryLine: R('#startTryH'), chips: R('.start-card'), asking: R('#startAskH'), active: R('#activeBadge'),
    state: q('#tab-chat').dataset.state, inDock: !!q('.chat-dock #composer'), inEmpty: !!q('#chatEmpty #composer'),
    model: R('#chatModelSel'), newBtn: R('#chatNewBtn'), how: R('#chatHowBtn'), browse: R('#chatBrowseSourcesBtn'), selector: R('#chatSourceSelector'),
    footer: R('.site-footer')};
}"""

async def run_size(b, w, h, theme):
    tag = f"@{w}x{h} {theme}"
    ctx = await b.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
    await ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=BASE)
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    pg = await ctx.new_page(); errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(BASE + "/#chat"); await pg.wait_for_timeout(1400)
    g = await pg.evaluate(GEOM)

    # one screen
    record(f"{tag}: the Chat tab fills the screen under the navbar", abs(g["app"]["h"] - (g["vh"] - g["nav"])) <= 1, g["app"])
    record(f"{tag}: the page itself does not scroll", g["docH"] <= g["vh"] + 1, g["docH"])
    record(f"{tag}: the footer is not shown on Chat", g["footer"] is None)
    ov = await pg.evaluate("getComputedStyle(document.getElementById('chatScroll')).overflowY")
    record(f"{tag}: only the thread area scrolls", ov == "auto", ov)

    # Round 7: heading, composer (the focal point), a quiet model switch, then two columns:
    # 'Not sure where to start?' and 'What people are asking' (side by side, stacked on phones).
    order = [g[k] for k in ("title", "composer", "selector", "tryLine", "chips")]
    record(f"{tag}: empty state has heading, composer, model switch, examples and what people are asking", all(order) and g["asking"] and g["active"], order)
    if all(order) and g["asking"]:
        record(f"{tag}: ...in that order", all(order[i]["t"] < order[i + 1]["t"] for i in range(4)), order)
        if g["vw"] > 720:
            record(f"{tag}: ...two columns side by side", abs(g["asking"]["t"] - g["tryLine"]["t"]) < 20 and g["asking"]["l"] > g["tryLine"]["r"], (g["tryLine"], g["asking"]))
        else:
            record(f"{tag}: ...stacked on a phone", g["asking"]["t"] > g["chips"]["b"], (g["chips"], g["asking"]))
        record(f"{tag}: the composer and the first examples are on the first screen", g["chips"]["b"] <= g["dock"]["t"] + 1, (g["chips"], g["dock"]))
    record(f"{tag}: no Browse sources button in Chat (Sources has its own tab)", g["browse"] is None and not await pg.evaluate("!!document.getElementById('chatBrowseSourcesBtn')"))
    record(f"{tag}: the heading keeps its shine", g["shine"])
    record(f"{tag}: the model switch has its two options", g["cards"] == 2, g["cards"])
    tl = await pg.evaluate("[document.getElementById('startTryH').textContent.trim(), document.getElementById('startAskH').textContent.trim(), document.querySelectorAll('.start-card').length]")
    record(f"{tag}: 'Not sure where to start?' with five example cards, and 'What people are asking'", tl == ["Not sure where to start?", "What people are asking", 5], tl)
    col = await pg.evaluate("document.getElementById('chatEmpty').getBoundingClientRect().width")
    record(f"{tag}: empty state is a column of at most 720px", col <= 720.5, col)
    if g["vw"] > 800:
        mid = (g["composer"]["l"] + g["composer"]["r"]) / 2
        record(f"{tag}: ...centred", abs(mid - g["vw"] / 2) < 10, mid)
    record(f"{tag}: model selector and New chat wait for the first message", g["model"] is None and g["newBtn"] is None)

    # composer
    attrs = await pg.evaluate("(() => { const t = document.getElementById('question'); return [t.tagName, t.placeholder, t.getAttribute('aria-label'), document.getElementById('askBtn').disabled]; })()")
    # Round 7: while the chat is empty the placeholder types example questions (test_chat_start.py covers it).
    record(f"{tag}: composer is a labelled textarea whose placeholder types an example question", attrs[0] == "TEXTAREA" and attrs[2] == "Ask the data"
           and "How many people were forcibly displaced at the end of 2025?".startswith(attrs[1]), attrs)
    record(f"{tag}: send is disabled while empty", attrs[3] is True)
    await pg.click("#question"); await pg.keyboard.type("first line")
    record(f"{tag}: send is enabled once there is text", not await pg.evaluate("document.getElementById('askBtn').disabled"))
    await pg.keyboard.press("Shift+Enter"); await pg.keyboard.type("second line")
    v = await pg.evaluate("document.getElementById('question').value")
    record(f"{tag}: Shift+Enter makes a new line, sends nothing", v == "first line\nsecond line" and await pg.evaluate("document.querySelectorAll('.turn-user').length") == 0, v)
    h1 = await pg.evaluate("document.getElementById('question').offsetHeight")
    await pg.evaluate("(() => { const t = document.getElementById('question'); t.value = 'a\\nb\\nc\\nd\\ne\\nf\\ng\\nh\\ni'; t.dispatchEvent(new Event('input')); })()")
    grown = await pg.evaluate("(() => { const t = document.getElementById('question'); const lh = parseFloat(getComputedStyle(t).lineHeight); return {h: t.offsetHeight, lh, oy: getComputedStyle(t).overflowY}; })()")
    record(f"{tag}: composer grows, up to 6 lines, then scrolls", grown["h"] > h1 and grown["h"] <= grown["lh"] * 6 + 20 and grown["oy"] == "auto", (h1, grown))
    await pg.fill("#question", "IME test")
    await pg.evaluate("document.getElementById('question').dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', isComposing: true, bubbles: true, cancelable: true}))")
    await pg.wait_for_timeout(100)
    record(f"{tag}: Enter during input-method composition sends nothing", await pg.evaluate("document.querySelectorAll('.turn-user').length") == 0)

    # first message: stream answer
    await ctx.route("**/api/ask-stream", fulfil_answer)
    await pg.fill("#question", "How many people are displaced?")
    await pg.focus("#question"); await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(80)
    focus = await pg.evaluate("document.activeElement && document.activeElement.id")
    record(f"{tag}: Enter sends, the composer is cleared and keeps focus", focus == "question" and await pg.evaluate("document.getElementById('question').value") == "", focus)
    await pg.wait_for_function("document.querySelector('.turn-answer .msg-actions')", timeout=8000)
    await pg.wait_for_timeout(700)
    g = await pg.evaluate(GEOM)
    record(f"{tag}: the conversation state replaces the empty state", g["state"] == "conversation" and g["title"] is None, g["state"])
    record(f"{tag}: the composer is docked at the bottom", g["inDock"] and g["composer"]["b"] <= g["vh"] and g["composer"]["t"] > g["vh"] * 0.6, g["composer"])
    record(f"{tag}: header has the model selector, New chat and How does this work?",
           all(g[k] for k in ("model", "newBtn", "how")) and not g["browse"], {k: bool(g[k]) for k in ("model", "newBtn", "how", "browse")})
    record(f"{tag}: header controls stay inside the screen", all(g[k]["r"] <= g["vw"] + 0.5 for k in ("model", "newBtn", "how")))
    msg = await pg.evaluate("""() => { const col = document.querySelector('.chat-col').getBoundingClientRect(), pad = parseFloat(getComputedStyle(document.querySelector('.chat-col')).paddingRight);
      const u = document.querySelector('.turn-user .turn-user-text').getBoundingClientRect(), a = document.querySelector('.turn-answer'), av = a.querySelector('.turn-avatar');
      const c = a.querySelector('.turn-content').getBoundingClientRect();
      return {uRight: u.right, colRight: col.right - pad, colLeft: col.left + parseFloat(getComputedStyle(document.querySelector('.chat-col')).paddingLeft),
              av: av ? av.getBoundingClientRect().left : null, cLeft: c.left,
              acts: [...document.querySelectorAll('.turn-answer .msg-action')].map(b => b.getAttribute('aria-label')),
              uacts: [...document.querySelectorAll('.turn-user .msg-action')].map(b => b.getAttribute('aria-label')),
              fups: [...document.querySelectorAll('.turn-answer .follow-up')].map(b => b.textContent),
              log: [document.getElementById('chatThread').getAttribute('role'), document.getElementById('chatThread').getAttribute('aria-live')]}; }""")
    record(f"{tag}: the question is right-aligned in a bubble", abs(msg["uRight"] - msg["colRight"]) < 2, msg)
    record(f"{tag}: the answer is left-aligned with an avatar", msg["av"] is not None and abs(msg["av"] - msg["colLeft"]) < 2 and msg["cLeft"] > msg["av"], msg)
    record(f"{tag}: Copy and Retry on the answer, Copy on the question", msg["acts"] == ["Copy", "Retry"] and msg["uacts"] == ["Copy"], (msg["acts"], msg["uacts"]))
    record(f"{tag}: 2 to 3 follow-up chips", 2 <= len(msg["fups"]) <= 3, msg["fups"])
    record(f"{tag}: the thread is a polite live log", msg["log"] == ["log", "polite"], msg["log"])
    # actions appear on keyboard focus
    op = await pg.evaluate("(() => { const b = document.querySelector('.turn-answer .msg-copy'); b.focus(); return getComputedStyle(b.parentNode).opacity; })()")
    await pg.wait_for_timeout(250)
    op = await pg.evaluate("getComputedStyle(document.querySelector('.turn-answer .msg-actions')).opacity")
    record(f"{tag}: actions show on keyboard focus", float(op) == 1, op)
    await pg.click(".turn-answer .msg-copy"); await pg.wait_for_timeout(150)
    clip = await pg.evaluate("navigator.clipboard.readText().catch(() => '')")
    record(f"{tag}: Copy puts the answer on the clipboard", "117.8 million" in clip, clip[:60])
    # Up recalls the last question
    await pg.focus("#question"); await pg.keyboard.press("ArrowUp")
    record(f"{tag}: Up in an empty composer recalls the last question", await pg.evaluate("document.getElementById('question').value") == "How many people are displaced?")
    await pg.fill("#question", "")

    # scrolling: follow only at the bottom
    grow = "(() => { const c = document.querySelector('.turn-answer:last-child .turn-content'); const p = document.createElement('p'); p.textContent = 'x '.repeat(400); p.style.minHeight = '600px'; c.appendChild(p); })()"
    await pg.evaluate("(() => { const s = document.getElementById('chatScroll'); s.scrollTop = s.scrollHeight; })()"); await pg.wait_for_timeout(100)
    await pg.evaluate(grow); await pg.wait_for_timeout(150)
    at = await pg.evaluate("(() => { const s = document.getElementById('chatScroll'); return s.scrollHeight - s.scrollTop - s.clientHeight; })()")
    record(f"{tag}: at the bottom, new content stays in view", at < 2, at)
    await pg.evaluate("document.getElementById('chatScroll').scrollTop = 0"); await pg.wait_for_timeout(150)
    await pg.evaluate(grow); await pg.wait_for_timeout(150)
    st = await pg.evaluate("[document.getElementById('chatScroll').scrollTop, document.getElementById('jumpLatest').hidden]")
    record(f"{tag}: scrolled up, the view stays put and 'Jump to latest' appears", st[0] == 0 and st[1] is False, st)
    await pg.click("#jumpLatest"); await pg.wait_for_timeout(900)
    at = await pg.evaluate("(() => { const s = document.getElementById('chatScroll'); return [s.scrollHeight - s.scrollTop - s.clientHeight, document.getElementById('jumpLatest').hidden]; })()")
    record(f"{tag}: 'Jump to latest' goes to the bottom and hides", at[0] < 2 and at[1] is True, at)

    # Stop
    await ctx.unroute("**/api/ask-stream"); await ctx.route("**/api/ask-stream", hang)
    await pg.fill("#question", "A slow question"); await pg.click("#askBtn"); await pg.wait_for_timeout(300)
    sb = await pg.evaluate("[document.getElementById('askBtn').getAttribute('aria-label'), document.getElementById('askBtn').disabled, !!document.querySelector('.turn-answer:last-child .mx-canvas')]")
    record(f"{tag}: while waiting, send becomes Stop and the matrix thinks", sb[0] == "Stop" and sb[1] is False and sb[2], sb)
    await pg.click("#askBtn"); await pg.wait_for_timeout(300)
    after = await pg.evaluate("[document.getElementById('askBtn').getAttribute('aria-label'), document.querySelector('.turn-answer:last-child .turn-content').textContent.trim()]")
    record(f"{tag}: Stop aborts the request", after[0] == "Send" and "Stopped." in after[1], after)

    # New chat
    await pg.click("#chatNewBtn"); await pg.wait_for_timeout(700)
    g = await pg.evaluate(GEOM)
    record(f"{tag}: New chat returns to the empty state", g["state"] == "empty" and g["inEmpty"] and g["title"] is not None
           and await pg.evaluate("document.getElementById('chatThread').children.length") == 0, g["state"])
    record(f"{tag}: no page errors", not errors, errors[:3])
    await ctx.close()

async def reduced(b):
    ctx = await b.new_context(viewport={"width": 1280, "height": 720}, reduced_motion="reduce")
    await ctx.route("**/api/ask-stream", fulfil_answer)
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort()); await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    pg = await ctx.new_page(); await pg.goto(BASE + "/#chat"); await pg.wait_for_timeout(1000)
    await pg.fill("#question", "Reduced motion question")
    await pg.evaluate("(() => { window.__anims = []; const o = Element.prototype.animate; Element.prototype.animate = function () { window.__anims.push(this.id || this.className); return o.apply(this, arguments); }; })()")
    await pg.click("#askBtn"); await pg.wait_for_timeout(60)
    st = await pg.evaluate("[document.getElementById('tab-chat').dataset.state, !!document.querySelector('.chat-dock #composer'), window.__anims.filter(a => /composer|chat-empty/.test(a))]")
    record("reduced motion: the composer docks and the empty state goes at once, with no animation", st[0] == "conversation" and st[1] and not st[2], st)
    await ctx.close()

async def from_dashboard(b):
    """The default tab is the Dashboard: opening Chat from there (tab click or the
    navbar's Ask the data) must show the full one-line composer, not one squashed
    to its padding with the placeholder cut in half."""
    for w, h in ((1440, 800), (390, 844)):
        ctx = await b.new_context(viewport={"width": w, "height": h})
        await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort()); await ctx.route("https://unpkg.com/**", lambda r: r.abort())
        pg = await ctx.new_page(); await pg.goto(BASE + "/#dashboard"); await pg.wait_for_timeout(800)
        await pg.click("nav[aria-label=Main] a:has-text('Chat')"); await pg.wait_for_timeout(600)
        m = await pg.evaluate("(() => { const t = document.getElementById('question'), cs = getComputedStyle(t); return [t.clientHeight, parseFloat(cs.lineHeight) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)]; })()")
        record(f"@{w}: opened from the Dashboard, the composer shows a full line ({m[0]}px of {m[1]:.0f}px)", m[0] >= m[1] - 1, m)
        await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w, h in SIZES:
                await run_size(b, w, h, theme)
        await reduced(b)
        await from_dashboard(b)
        await b.close()
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
