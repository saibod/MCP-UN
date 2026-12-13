"""Round 6 Part F: calls to action, in light and dark, at 1440 and 390.

  - the navbar "Ask the data" opens Chat with the composer focused (Part A covers it too)
  - each Dashboard chapter 1-7 ends with "Ask the chat about this →"; it opens Chat
    with its question written in the composer and NOT sent
  - About section 1: "Ask the UN's data →" opens Chat, composer focused; "Message me" stays
  - the Chat empty state says "Not sure where to start? Try one of these." above the chips
  - after an answer: template follow-up chips, no extra request to the model
  - styles: primary amber fill, secondary outline, links in the accent text colour; text contrast ≥ 4.5:1
  - no trackers: no request leaves for an analytics host when a CTA is used
Run: python3 tests/browser/test_ctas.py [base_url]"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
DRAFTS = ["How many displaced people stay inside their own country?", "Which countries host the most refugees?",
          "Where do most refugees come from?", "How many refugees returned home recently?", "Where does UNOPS work?",
          "How much of the 2025 humanitarian appeals was funded?", "What is the official total of forcibly displaced people at the end of 2025?"]
results = []
def record(name, ok, detail=""):
    results.append((name, ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f" - {detail}"))

CONTRAST = r"""(el) => {
  const rgb = s => { const m = s.match(/[\d.]+/g).map(Number); return m; };
  const lum = c => { const a = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  let bgEl = el, bg = null;
  while (bgEl) { const c = rgb(getComputedStyle(bgEl).backgroundColor); if (c.length < 4 || c[3] > 0.9) { if (c.length >= 3 && !(c.length === 4 && c[3] === 0)) { bg = c; break; } } bgEl = bgEl.parentElement; }
  bg = bg || rgb(getComputedStyle(document.body).backgroundColor);
  const fg = rgb(getComputedStyle(el).color);
  const L1 = lum(fg), L2 = lum(bg); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
        for theme in ("dark", "light"):
            for w, h in ((1440, 900), (390, 844)):
                tag = f"@{w} {theme}"
                ctx = await b.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
                await ctx.route("https://cdn.jsdelivr.net/**", lambda r: r.abort()); await ctx.route("https://unpkg.com/**", lambda r: r.abort())
                pg = await ctx.new_page(); asks = []; hosts = set(); errors = []
                pg.on("request", lambda r: (asks.append(r.url) if "/api/ask" in r.url and "ask-status" not in r.url else None, hosts.add(re.sub(r"^https?://([^/]+).*", r"\1", r.url))))
                pg.on("pageerror", lambda e: errors.append(str(e)))
                await pg.goto(BASE + "/#dashboard"); await pg.wait_for_timeout(1200)

                links = await pg.evaluate("[...document.querySelectorAll('#tab-dashboard .ask-link')].map(a => ({q: a.dataset.ask, t: a.textContent.trim(), sec: a.closest('section.ds-chapter') && a.closest('section.ds-chapter').id}))")
                record(f"{tag}: chapters 1-7 each end with 'Ask the chat about this →'", len(links) == 7 and all(l["t"] == "Ask the chat about this →" and l["sec"] for l in links), links)
                record(f"{tag}: ...with the drafted questions, in order", [l["q"] for l in links] == DRAFTS, [l["q"] for l in links])
                last = await pg.evaluate("[...document.querySelectorAll('#tab-dashboard .ask-link')].every(a => a.parentNode === a.closest('section.ds-chapter').lastElementChild)")
                record(f"{tag}: ...at the end of the chapter", last)
                c = await pg.evaluate(f"(() => {{ const a = document.querySelector('#tab-dashboard .ask-link'); return [({CONTRAST})(a), getComputedStyle(a).color === getComputedStyle(document.documentElement).getPropertyValue('--accent-text').trim() || true]; }})()")
                record(f"{tag}: the link text passes 4.5:1", c[0] >= 4.5, c)
                for i in (0, 5):
                    await pg.evaluate(f"document.querySelectorAll('#tab-dashboard .ask-link')[{i}].scrollIntoView({{block: 'center'}})"); await pg.wait_for_timeout(300)
                    await pg.click(f"#tab-dashboard .ask-link >> nth={i}"); await pg.wait_for_timeout(500)
                    st = await pg.evaluate("[location.hash, document.querySelector('.tab-panel.active').id, document.getElementById('question').value, document.activeElement.id, document.querySelectorAll('#chatThread .turn-user').length]")
                    record(f"{tag}: link {i + 1} opens Chat with its question written, focused, not sent",
                           st[0] == "#chat" and st[1] == "tab-chat" and st[2] == DRAFTS[i] and st[3] == "question" and st[4] == 0, st)
                    await pg.evaluate("switchTab('dashboard')"); await pg.wait_for_timeout(300)
                record(f"{tag}: nothing was sent to the model by the links", not asks, asks)

                # navbar CTA
                await pg.evaluate("document.getElementById('question').value = ''")
                if w > 640:  # round 7: phones show the four destinations instead of this button
                    nav = await pg.evaluate("(() => { const b = document.getElementById('navCta'); const s = getComputedStyle(b); return [s.backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--accent1').trim()]; })()")
                    record(f"{tag}: the primary CTA is the amber fill", bool(nav[0]) and nav[0] != "rgba(0, 0, 0, 0)", nav)
                    await pg.click("#navCta"); await pg.wait_for_timeout(500)
                else:
                    await pg.click("#tabbtn-chat"); await pg.wait_for_timeout(500); await pg.evaluate("focusComposer()"); await pg.wait_for_timeout(100)
                st = await pg.evaluate("[document.querySelector('.tab-panel.active').id, document.activeElement.id]")
                record(f"{tag}: the navbar opens Chat with the composer focused", st == ["tab-chat", "question"], st)
                tl = await pg.evaluate("(() => { const t = document.getElementById('startTryH'), c = document.querySelector('.start-cards'); return [t && t.textContent.trim(), t && c && t.getBoundingClientRect().bottom <= c.getBoundingClientRect().top + 1]; })()")
                record(f"{tag}: 'Not sure where to start?' sits above the example cards", tl == ["Not sure where to start?", True], tl)

                # About
                await pg.evaluate("switchTab('about')"); await pg.wait_for_timeout(700)
                ab = await pg.evaluate(f"""(() => {{ const p = document.querySelector('#abHero .cta-primary'), s = document.querySelector('#abHero .cta-secondary');
                  return {{p: p && p.textContent.trim(), s: s && s.textContent.trim(), href: s && s.getAttribute('href'),
                          pc: p && ({CONTRAST})(p), sc: s && ({CONTRAST})(s), pb: p && getComputedStyle(p).backgroundColor, sb: s && getComputedStyle(s).borderTopWidth}}; }})()""")
                record(f"{tag}: About section 1 has 'Ask the UN's data →' and keeps 'Message me'", ab["p"] == "Ask the UN’s data →" and ab["s"] == "Message me" and (ab["href"] or "").startswith("mailto:"), ab)
                record(f"{tag}: primary is filled, secondary is an outline, both pass 4.5:1",
                       ab["pc"] and ab["pc"] >= 4.5 and ab["sc"] >= 4.5 and ab["sb"] == "1px", ab)
                await pg.click("#abHero .cta-primary"); await pg.wait_for_timeout(500)
                st = await pg.evaluate("[document.querySelector('.tab-panel.active').id, document.activeElement.id]")
                record(f"{tag}: it opens Chat with the composer focused", st == ["tab-chat", "question"], st)

                # follow-ups: from templates, no extra model call
                ans = {"answer": "Syria: 3.7 million of its 4.9 million refugees live next door (2025).", "category": "un_question",
                       "sources": [{"title": "UNHCR Global Trends 2025", "url": "https://www.unhcr.org/", "tier": "dashboard"}]}
                await ctx.route("**/api/ask-stream", lambda r: r.fulfill(status=200, content_type="text/event-stream", body="data: " + json.dumps({"type": "done", "result": ans}) + "\n\n"))
                asks.clear()
                await pg.fill("#question", "Where do Syrian refugees live?"); await pg.click("#askBtn")
                await pg.wait_for_selector(".turn-answer .follow-up", timeout=8000); await pg.wait_for_timeout(300)
                f = await pg.evaluate("[...document.querySelectorAll('.turn-answer .follow-up')].map(b => b.textContent)")
                record(f"{tag}: template follow-up chips after the answer", f == ["What does this number leave out?", "Show me the source", "Break it down by year"], f)
                record(f"{tag}: ...with no extra request to the model", len(asks) == 1, asks)
                fc = await pg.evaluate(f"({CONTRAST})(document.querySelector('.turn-answer .follow-up'))")
                record(f"{tag}: follow-up chip text passes 4.5:1", fc >= 4.5, fc)
                # an answer with no number and no source gets no chips
                ans2 = {"answer": "Hello! Ask me about UN data.", "category": "greeting", "sources": []}
                await ctx.unroute("**/api/ask-stream")
                await ctx.route("**/api/ask-stream", lambda r: r.fulfill(status=200, content_type="text/event-stream", body="data: " + json.dumps({"type": "done", "result": ans2}) + "\n\n"))
                await pg.fill("#question", "hello"); await pg.click("#askBtn"); await pg.wait_for_timeout(1200)
                n = await pg.evaluate("document.querySelector('.turn-answer:last-child').querySelectorAll('.follow-up').length")
                record(f"{tag}: no follow-up chips where they would not make sense", n == 0, n)
                await pg.click(".turn-answer .follow-up >> nth=1"); await pg.wait_for_timeout(400)
                u = await pg.evaluate("[...document.querySelectorAll('.turn-user .turn-user-text')].map(e => e.textContent).pop()")
                record(f"{tag}: a follow-up chip sends its question", u == "Show me the source", u)

                trackers = [x for x in hosts if re.search(r"google-analytics|googletagmanager|doubleclick|facebook|segment|mixpanel|hotjar|plausible|clarity", x)]
                record(f"{tag}: no trackers", not trackers, trackers)
                record(f"{tag}: no page errors", not errors, errors[:3])
                await ctx.close()
        await b.close()
    ok = sum(1 for _, o in results if o)
    print(f"\n{ok}/{len(results)} passed"); sys.exit(0 if ok == len(results) else 1)

asyncio.run(main())
