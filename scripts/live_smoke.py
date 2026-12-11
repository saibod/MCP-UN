"""Checks the live site after a deploy (round 6). Run on the deploy runner.

    python scripts/live_smoke.py pages  URL   # every tab loads with no script errors; key parts present
    python scripts/live_smoke.py time   URL   # times one sample chat question (one model call)
    python scripts/live_smoke.py drafts URL   # asks the seven Dashboard draft questions, reports which get a sourced answer

`pages` exits non-zero on a failure (the workflow then rolls back). `time` and
`drafts` only report: a slow or unsourced answer is information, not a reason
to roll back the page.
"""
import json, os, sys, time, urllib.request

DRAFTS = ["How many displaced people stay inside their own country?", "Which countries host the most refugees?",
          "Where do most refugees come from?", "How many refugees returned home recently?", "Where does UNOPS work?",
          "How much of the 2025 humanitarian appeals was funded?", "What is the official total of forcibly displaced people at the end of 2025?"]
NOT_ANSWERED = ("didn't answer this time", "could not verify that answer", "didn't respond in time", "can't pull the current numbers")


def ask(url, q):
    body = json.dumps({"question": q, "history": [], "session_id": "deploy-smoke"}).encode()
    req = urllib.request.Request(url.rstrip("/") + "/api/ask", data=body, headers={"Content-Type": "application/json"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.load(r)
    return time.time() - t, d


def pages(url):
    from playwright.sync_api import sync_playwright
    bad = []
    with sync_playwright() as p:
        exe = os.environ.get("CHROMIUM_PATH")  # optional; the runner uses Playwright's own browser
        b = p.chromium.launch(**({"executable_path": exe} if exe else {}))
        for tab, must in (("dashboard", ["#siteNav", "#dashStory .ds-head", ".ask-link"]),
                          ("chat", ["#composer", "#chatThread[role=log]", "#chatSourceSelector .src-opt"]),
                          ("about", ["#abHero .cta-primary", "#aboutRoot .ab-head"])):
            for w, h in ((1440, 900), (390, 844)):
                pg = b.new_page(viewport={"width": w, "height": h})
                errs = []
                pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
                pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
                pg.goto(url.rstrip("/") + "/#" + tab, wait_until="load", timeout=60000)
                pg.wait_for_timeout(2500)
                missing = [s for s in must if not pg.query_selector(s)]
                over = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                ok = not errs and not missing and over <= 0
                print(("PASS " if ok else "FAIL ") + f"{tab} @{w}: errors={errs[:3]} missing={missing} overflow={over}")
                if not ok: bad.append(tab)
                pg.close()
        b.close()
    return 1 if bad else 0


def time_one(url):
    q = "How many people were forcibly displaced at the end of 2025?"
    s, d = ask(url, q)
    print(f"Sample question: {q}\n  answered in {s:.1f}s, {len(d.get('sources') or [])} source(s): {(d.get('answer') or '')[:200]!r}")
    return 0


def drafts(url):
    for i, q in enumerate(DRAFTS, 1):
        try:
            s, d = ask(url, q)
        except Exception as e:
            print(f"DRAFT {i} ERROR {q}: {e}"); continue
        a = d.get("answer") or ""
        ok = bool(a) and not any(x in a for x in NOT_ANSWERED) and bool(d.get("sources") or "Sources:" in a)
        print(f"DRAFT {i} {'SOURCED' if ok else 'NOT SOURCED'} [{s:.1f}s] {q}\n   sources={[x.get('title') for x in (d.get('sources') or [])][:3]}\n   {a[:240]!r}")
    return 0


if __name__ == "__main__":
    mode, url = sys.argv[1], sys.argv[2]
    sys.exit({"pages": pages, "time": time_one, "drafts": drafts}[mode](url))
