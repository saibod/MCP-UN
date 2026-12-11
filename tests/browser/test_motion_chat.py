# Batch 6d: Chat motion, against MOTION.md section 7 and decisions E and F.
# The server's answers and lists are stood in for, so each case is exact:
# a quick answer, a slow one (the 8-second note), a list refresh with
# nothing new, and one with a single new question. Every Element.animate()
# call is recorded. Run with the dev server on 127.0.0.1:8099.
import asyncio
import json
import sys
import time
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8099"
EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
results = []

RECORDER = """
(() => {
  window.__anims = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (frames, opts) {
    const label = this.id ? '#' + this.id : (this.className && this.className.toString ? '.' + this.className.toString().trim().split(/\\s+/)[0] : this.nodeName);
    window.__anims.push({ label, frames: JSON.stringify(frames), delay: (opts && opts.delay) || 0,
                          duration: opts && opts.duration, easing: opts && opts.easing });
    return orig.apply(this, arguments);
  };
})();
"""


def record(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" - {detail}" if detail and not ok else ""))


class Server:
    """Stands in for /api/ask, /api/recent-questions and /api/most-asked-topics."""
    def __init__(self):
        now = int(time.time())
        self.recent = [{"text": q, "source": "live", "asked_at": now - 60 * (i + 1)} for i, q in enumerate(
            ["How many refugees fled Sudan in 2025?", "Which country hosts the most refugees?", "What does UNOPS build?"])]
        self.topics = [{"rank": 1, "label": "Sudan", "count": 9}, {"rank": 2, "label": "Asylum", "count": 4}]
        self.ask_delay = 0.6

    async def attach(self, ctx):
        async def recent(route):
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({"questions": self.recent}))
        async def topics(route):
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({"available": True, "topics": self.topics}))
        async def ask(route):
            await asyncio.sleep(self.ask_delay)
            await route.fulfill(status=200, content_type="application/json", body=json.dumps(
                {"answer": "UNHCR reports **117.8 million** people forcibly displaced at the end of 2025.",
                 "tool_used": None, "tool_args": {}, "chart": None, "category": "other", "links": []}))
        await ctx.route("**/api/recent-questions", recent)
        await ctx.route("**/api/most-asked-topics", topics)
        await ctx.route("**/api/ask-stream", lambda r: asyncio.ensure_future(r.abort()))  # round 5: the page falls back to /api/ask, faked below
        await ctx.route("**/api/ask", ask)
        await ctx.route("https://unpkg.com/**", lambda r: r.abort())
        await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())


async def open_chat(browser, server, **kw):
    ctx = await browser.new_context(**kw)
    await server.attach(ctx)
    await ctx.add_init_script(RECORDER)
    page = await ctx.new_page()
    await page.goto(BASE + "/#chat")
    await page.wait_for_timeout(1800)
    return ctx, page


def labelled(anims, label):
    return [a for a in anims if a["label"] == label]


async def ask(page, question):
    await page.fill("#question", question)
    await page.evaluate("window.__anims = []")
    await page.click("#askBtn")


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")

        # ---------------- the lists ----------------
        server = Server()
        ctx, page = await open_chat(browser, server, viewport={"width": 1440, "height": 900})
        anims = await page.evaluate("window.__anims")
        rows = labelled(anims, ".board-row")
        record("first 'Recently asked' list: each row arrives with its typewriter, 220ms apart",
               [r["delay"] for r in rows] == [0, 220, 440] and all("translateY(6px)" in r["frames"] and r["duration"] == 520 for r in rows),
               [(r["delay"], r["duration"]) for r in rows])
        tops = labelled(anims, "#topicsList")
        record("first topic ranking fades in over --motion-base, without moving",
               len(tops) == 1 and tops[0]["duration"] == 520 and "transform" not in tops[0]["frames"], tops)

        await page.evaluate("window.__anims = []")
        await page.evaluate("loadRecentQuestions(); loadMostAskedTopics();")
        await page.wait_for_timeout(500)
        anims = await page.evaluate("window.__anims")
        record("a refresh with nothing new: nothing moves (both lists are rebuilt every 25-45s)",
               anims == [], [a["label"] for a in anims])

        server.recent.insert(0, {"text": "How many people returned to Syria?", "source": "live", "asked_at": int(time.time())})
        server.topics = [{"rank": 1, "label": "Sudan", "count": 10}, {"rank": 2, "label": "Asylum", "count": 4}]
        await page.evaluate("window.__anims = []")
        await page.evaluate("loadRecentQuestions(); loadMostAskedTopics();")
        await page.wait_for_timeout(500)
        anims = await page.evaluate("window.__anims")
        rows = labelled(anims, ".board-row")
        record("a refresh with one new question: only that row arrives", len(rows) == 1 and rows[0]["delay"] == 0, rows)
        record("a changed topic ranking fades in once", len(labelled(anims, "#topicsList")) == 1, [a["label"] for a in anims])

        # ---------------- a question and its answer ----------------
        await ask(page, "How many people were forcibly displaced in 2025?")
        await page.wait_for_timeout(150)
        anims = await page.evaluate("window.__anims")
        q = labelled(anims, ".turn-user")
        record("your question fades up --rise-sm over --motion-base",
               len(q) == 1 and q[0]["delay"] == 0 and "translateY(6px)" in q[0]["frames"] and q[0]["duration"] == 520 and q[0]["easing"] == EASE, q)
        st = labelled(anims, ".turn-answer")
        record("the answer box, with 'Thinking...' inside, follows one step (70ms) later - never before the question",
               len(st) == 1 and st[0]["delay"] == 70 and "translateY(6px)" in st[0]["frames"], st)
        record("the question box and Ask button are never animated",
               not [a for a in anims if a["label"] in ("#question", "#askBtn", ".input-box", "#chatThread")], [a["label"] for a in anims])
        await page.wait_for_timeout(900)
        anims = await page.evaluate("window.__anims")
        c = labelled(anims, ".turn-content")
        record("the answer fades up --rise-lg over --motion-base (MOTION.md section 7)",
               len(c) == 1 and "translateY(18px)" in c[0]["frames"] and c[0]["duration"] == 520, c)
        ready = labelled(anims, ".thinking-status")
        record("'Answer ready' fades in where it is, without moving",
               len(ready) == 1 and "transform" not in ready[0]["frames"], ready)
        # The status holds 1.5s, then fades over --motion-fast and clears.
        status_mid = await page.evaluate("document.querySelector('.turn-answer:last-child .turn-status').innerHTML.trim().length")
        await page.wait_for_timeout(1500)
        status_end = await page.evaluate("document.querySelector('.turn-answer:last-child .turn-status').innerHTML.trim().length")
        record("the status holds, then clears after its fade (the wait now follows the token)",
               status_mid > 0 and status_end == 0, (status_mid, status_end))
        answer_text = await page.evaluate("document.querySelector('.turn-answer:last-child .turn-content').innerText")
        record("the answer itself is untouched by the motion", "117.8 million" in answer_text, answer_text[:80])

        # ---------------- switching data source ----------------
        # Round 6: the model cards live in the empty state; New chat brings it back.
        await page.evaluate("newChat()"); await page.wait_for_timeout(700)
        await page.evaluate("window.scrollTo(0, 0)")
        await page.evaluate("window.__anims = []")
        await page.click(".src-opt[data-source='official']"); await page.wait_for_timeout(200)
        await page.click(".src-opt[data-source='working']"); await page.wait_for_timeout(200)
        anims = await page.evaluate("window.__anims")
        shown = [a["label"] for a in anims]
        record("switching source: the official panel fades up", "#officialPanel" in shown, shown)
        record("switching back: the working set's parts fade up, the question box does not",
               {".chat-boards-row"} <= set(shown)
               and not [l for l in shown if l in ("#workingSetPanel", ".input-box", "#question", "#chatThread")], shown)
        await ctx.close()

        # ---------------- the 8-second note ----------------
        server = Server(); server.ask_delay = 8.8
        ctx, page = await open_chat(browser, server, viewport={"width": 1440, "height": 900})
        await ask(page, "A slow question")
        await page.wait_for_timeout(8400)
        anims = await page.evaluate("window.__anims")
        note = labelled(anims, ".long-wait-note")
        record("the 8-second 'still checking' note fades up instead of popping in",
               len(note) == 1 and "translateY(6px)" in note[0]["frames"], note)
        await page.wait_for_timeout(800)
        await ctx.close()

        # ---------------- reduced motion (decision E) ----------------
        server = Server()
        ctx, page = await open_chat(browser, server, viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        rows = labelled(await page.evaluate("window.__anims"), ".board-row")
        await ask(page, "How many refugees are there?")
        await page.wait_for_timeout(1000)
        anims = rows + await page.evaluate("window.__anims")
        chat = [a for a in anims if a["label"] in (".board-row", ".turn-user", ".turn-answer", ".turn-content", ".thinking-status")]
        record("reduced motion: chat entrances only fade, over --motion-fast, with no delays",
               chat and all("transform" not in a["frames"] and a["duration"] == 160 and a["delay"] == 0 for a in chat),
               {(a["label"], a["duration"], a["delay"]) for a in chat})
        await ctx.close()

        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
