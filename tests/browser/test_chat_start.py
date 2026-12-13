"""Round 7, Phase B: the Chat's typewriter examples, its two starting columns, and no
fabricated or private activity. At 1440 and 390, in light and dark.

Typewriter: the five questions, exactly as written, typed one letter at a time into the
placeholder (never the value), held, deleted, next; paused while hovered or focused;
stopped by the first message; restarted by New chat; never sends anything; screen
readers get the whole question as the composer's description; reduced motion shows
the first question, still.

Columns: 'Not sure where to start?' with five cards that ask their question;
'What people are asking' with the genuine topic ranking (stubbed here), or, with no
ranking, curated themes with no numbers at all. The verbatim 'Recently asked' list is
not shown and not requested.
Run: python3 tests/browser/test_chat_start.py [base_url]"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
EXAMPLES = ["How many people were forcibly displaced at the end of 2025?", "Which countries host the largest refugee populations?",
            "How much of the 2025 humanitarian appeals was funded?", "What did UNOPS deliver across the world in 2025?",
            "How many children received treatment for severe wasting in 2025?"]
CARDS = ["How has global displacement changed?", "Which countries host the most refugees?", "Where is humanitarian funding falling short?",
         "What is the UN delivering in vulnerable countries?", "How are global displacement patterns changing?"]
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

ANS = {"answer": "Stub answer.", "category": "un_question", "sources": []}
TOPICS = {"available": True, "scope_label": "Recent successful anonymous questions",
          "topics": [{"rank": 1, "id": "displacement_returns", "label": "Forced displacement and returns", "count": 7},
                     {"rank": 2, "id": "humanitarian_funding", "label": "Humanitarian funding and procurement", "count": 4}]}

NO_TOPICS = {"available": True, "scope_label": "Recent successful anonymous questions", "topics": []}

async def open_chat(b, w, h, theme, topics=NO_TOPICS, reduced=False):
    ctx = await b.new_context(viewport={"width": w, "height": h}, color_scheme=theme, reduced_motion="reduce" if reduced else "no-preference")
    await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort()); await ctx.route("https://unpkg.com/**", lambda r: r.abort())
    sent = []
    async def ask(route):
        sent.append(json.loads(route.request.post_data or "{}").get("question"))
        await route.fulfill(status=200, content_type="text/event-stream", body="data: " + json.dumps({"type": "done", "result": ANS}) + "\n\n")
    await ctx.route("**/api/ask-stream", ask)
    if topics is not None:
        await ctx.route("**/api/most-asked-topics", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(topics)))
    reqs = []
    pg = await ctx.new_page(); errors = []
    pg.on("request", lambda r: reqs.append(r.url)); pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(BASE + "/#chat"); await pg.wait_for_timeout(1200)
    return ctx, pg, sent, reqs, errors

PH = "document.getElementById('question').placeholder"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w, h in ((1440, 900), (390, 844)):
                tag = f"@{w} {theme}"
                ctx, pg, sent, reqs, errors = await open_chat(b, w, h, theme)
                # ---- typewriter ----
                await pg.mouse.move(2, h - 2)
                seen = []
                for _ in range(40):
                    seen.append(await pg.evaluate(PH)); await pg.wait_for_timeout(110)
                grows = [x for x in seen if x]
                record(f"{tag}: the placeholder types letter by letter", len(set(grows)) >= 10 and all(EXAMPLES[0].startswith(x) for x in grows), seen[:12])
                val = await pg.evaluate("document.getElementById('question').value")
                record(f"{tag}: ...in the placeholder only, the value stays empty", val == "", val)
                desc = await pg.evaluate("(() => { const t = document.getElementById('question'); const d = document.getElementById(t.getAttribute('aria-describedby')); return d ? d.textContent : null; })()")
                record(f"{tag}: screen readers get the whole question as the description", desc == "Example question: " + EXAMPLES[0], desc)
                # a full cycle reaches the second question
                await pg.wait_for_function(f"document.getElementById('question').placeholder.startsWith('Which')", timeout=15000)
                record(f"{tag}: after a hold and a delete it moves to the next question", True)
                # pause on hover and on focus: the whole question, still
                await pg.hover("#composer"); await pg.wait_for_timeout(300)
                a1 = await pg.evaluate(PH); await pg.wait_for_timeout(700); a2 = await pg.evaluate(PH)
                record(f"{tag}: hovering the composer pauses it on the whole question", a1 == a2 == EXAMPLES[1], (a1, a2))
                await pg.mouse.move(2, h - 2); await pg.wait_for_timeout(500)
                moving = await pg.evaluate(PH)
                await pg.focus("#question"); await pg.wait_for_timeout(300)
                f1 = await pg.evaluate(PH); await pg.wait_for_timeout(700); f2 = await pg.evaluate(PH)
                record(f"{tag}: focusing the composer pauses it on the whole question", f1 == f2 and f1 in EXAMPLES, (moving, f1, f2))
                # never overwrites what the visitor types, never sends
                await pg.keyboard.type("my own question")
                await pg.wait_for_timeout(600)
                v = await pg.evaluate("document.getElementById('question').value")
                record(f"{tag}: the visitor's text is never overwritten, nothing is sent", v == "my own question" and not sent, (v, sent))
                await pg.fill("#question", "")
                # every question is exact
                src = await pg.evaluate("fetch('/static/js/chat-layout.js').then(r => r.text())")
                record(f"{tag}: the five questions are exactly as written", all(q in src for q in EXAMPLES))
                # ---- columns ----
                cols = await pg.evaluate("""() => { const q = s => document.querySelector(s); const r = s => q(s).getBoundingClientRect();
                  return {try: q('#startTryH').textContent.trim(), ask: q('#startAskH').textContent.trim(), cards: [...document.querySelectorAll('.start-card')].map(c => c.textContent.trim()),
                    tryTop: r('#startTryH').top, askTop: r('#startAskH').top, askLeft: r('#startAskH').left, tryRight: r('.start-try').right,
                    recent: !!q('#recentList'), over: document.documentElement.scrollWidth - innerWidth}; }""")
                record(f"{tag}: 'Not sure where to start?' with the five cards", cols["try"] == "Not sure where to start?" and cols["cards"] == CARDS, cols["cards"])
                record(f"{tag}: 'What people are asking' beside it on desktop, below it on a phone",
                       cols["ask"] == "What people are asking" and ((abs(cols["askTop"] - cols["tryTop"]) < 2 and cols["askLeft"] > cols["tryRight"]) if w > 720 else cols["askTop"] > cols["tryTop"]), cols)
                # with no genuine ranking: curated themes, no numbers
                themes = await pg.evaluate("""() => { const t = document.getElementById('startThemes'); return {shown: !t.hidden && !!t.getClientRects().length,
                  board: !document.getElementById('topicsBoard').hidden, text: t.textContent}; }""")
                record(f"{tag}: with no genuine activity it shows popular topics, with no counts or percentages",
                       themes["shown"] and not themes["board"] and not re.search(r"\d", themes["text"]), themes)
                record(f"{tag}: visitors' own questions are not shown or requested", not cols["recent"] and not any("/api/recent-questions" in u for u in reqs))
                record(f"{tag}: no horizontal overflow", cols["over"] <= 0, cols["over"])
                # a card asks its question; the typewriter stops for good
                await pg.click(".start-card >> nth=1"); await pg.wait_for_timeout(600)
                record(f"{tag}: a card asks its question", sent == [CARDS[1]], sent)
                stopped = await pg.evaluate(PH); await pg.wait_for_timeout(800)
                record(f"{tag}: after the first message the typewriter stops", stopped == await pg.evaluate(PH) == "Ask the data…", stopped)
                # New chat starts it again
                await pg.click("#chatNewBtn"); await pg.mouse.move(2, h - 2); await pg.evaluate("document.activeElement.blur()")
                await pg.wait_for_timeout(1500)
                again = await pg.evaluate(PH)
                record(f"{tag}: New chat starts the examples again", again != "Ask the data…" and EXAMPLES[0].startswith(again), again)
                record(f"{tag}: no page errors", not errors, errors[:2])
                await ctx.close()

        # genuine ranking (stubbed): ranked, with its real counts, no themes
        ctx, pg, sent, reqs, errors = await open_chat(b, 1440, 900, "dark", topics=TOPICS)
        r = await pg.evaluate("""() => ({rows: [...document.querySelectorAll('#topicsList .topic-row')].map(x => x.textContent.replace(/\\s+/g, ' ').trim()),
            board: !document.getElementById('topicsBoard').hidden, themes: !document.getElementById('startThemes').hidden})""")
        record("a genuine ranking shows ranked themes with their real counts, and no curated list", r["board"] and not r["themes"] and len(r["rows"]) == 2 and "7" in r["rows"][0], r)
        await ctx.close()
        # reduced motion: the first question, still
        ctx, pg, sent, reqs, errors = await open_chat(b, 1440, 900, "dark", reduced=True)
        a = await pg.evaluate(PH); await pg.wait_for_timeout(1500); c = await pg.evaluate(PH)
        record("reduced motion: the first question as a still placeholder", a == c == EXAMPLES[0], (a, c))
        await ctx.close()
        await b.close()
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
