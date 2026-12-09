"""Where the chat's time goes (round 5, Part F; extended December 2026).

Asks a server started with ASK_TIMING=1 a set of representative questions,
three times each, and prints a table per question type: total time, time to
the first visible output (the first chart or the first streamed words,
whichever comes first), time to the first chart, time to the first "stage"
event naming a source at work (when the page shows the placeholder), the number of model calls,
the hidden reasoning, and the lane and models used (when the server reports
them). Median and worst. Also writes time_chat_<label>.json and, with --md,
time_chat_<label>.md (a Markdown table for docs/perf/).

    ASK_TIMING=1 KIMI_API_KEY=... python3 scripts/timing_server.py 8097
    python3 scripts/time_chat.py http://127.0.0.1:8097 [label] [--stream] [--md] [--runs N] [--only "deep,follow-up"]
"""
import json, statistics, sys, time, urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8097"
LABEL = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else "run"
STREAM = "--stream" in sys.argv
MD = "--md" in sys.argv
RUNS = int(sys.argv[sys.argv.index("--runs") + 1]) if "--runs" in sys.argv else 3
ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None  # e.g. --only "deep,follow-up"
# --cap N: an answer still streaming after N seconds is cut and recorded as a
# runaway (the old K2.6 flow could write "Let me read..." for 13 minutes).
CAP = float(sys.argv[sys.argv.index("--cap") + 1]) if "--cap" in sys.argv else None
SYRIA = "How many refugees from Syria between 2020 and 2024?"
QUESTIONS = [
    ("verified figure", "How many people were forcibly displaced at the end of 2025?", []),
    ("verified figure", "How many people are internally displaced in Sudan?", []),
    ("definition", "What is the definition of a refugee?", []),
    ("UNHCR live", SYRIA, []),
    ("UNHCR live", "Which countries host the most refugees?", []),
    ("UNOPS live", "Where does UNOPS run the most projects?", []),
    ("Data Commons", "How has life expectancy in Afghanistan changed?", []),
    ("report search", "Find the latest UNICEF annual report.", []),
    ("report read", "What does the UNHCR Global Appeal say about funding needs?", []),
    ("report read", "What does the WHO results report say about health emergencies?", []),
    ("follow-up", "And what about Ukraine?", [{"role": "user", "content": SYRIA}, {"role": "assistant", "content": "Refugees from Syria, 2020 to 2024, from the UNHCR Refugee Data Finder."}]),
    ("deep", "Why do the live UNHCR figures and the Dashboard's displacement total differ?", []),
    ("deep", "Compare refugees hosted by Türkiye and Germany in 2024.", []),
]


def ask(q, history):
    t0 = time.time()
    body = json.dumps({"question": q, "history": history}).encode()
    if STREAM:
        req = urllib.request.Request(BASE + "/api/ask-stream", data=body, headers={"Content-Type": "application/json"})
        first_text = first_chart = first_stage = None
        out = None
        runaway = False
        with urllib.request.urlopen(req, timeout=240) as r:
            for raw in r:
                if CAP and time.time() - t0 > CAP:
                    runaway = True
                    break
                line = raw.decode("utf-8", "ignore").strip()
                if not line.startswith("data:"):
                    continue
                ev = json.loads(line[5:])
                if ev.get("type") == "text" and ev.get("delta") and first_text is None:
                    first_text = time.time() - t0
                if ev.get("type") == "chart" and first_chart is None:
                    first_chart = time.time() - t0
                if ev.get("type") == "stage" and ev.get("stage") == "tool" and first_stage is None:
                    first_stage = time.time() - t0  # the label names the source at work, and the placeholder shows
                if ev.get("type") == "done":
                    out = ev.get("result") or {}
        total = time.time() - t0
        out = out or {}
        if runaway:
            out["_runaway"] = True
        # A done event that carries the whole answer at once is still the first visible output.
        if first_text is None and out.get("answer"):
            first_text = total
        if first_chart is None and (out.get("charts") or out.get("chart")):
            first_chart = total
        firsts = [x for x in (first_text, first_chart) if x is not None]
        out["_first_stage"] = first_stage
        return total, (min(firsts) if firsts else total), first_chart, out
    req = urllib.request.Request(BASE + "/api/ask", data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=240) as r:
        out = json.loads(r.read())
    total = time.time() - t0
    return total, total, (total if (out.get("charts") or out.get("chart")) else None), out


rows = []
for kind, q, h in [x for x in QUESTIONS if ONLY is None or x[0] in ONLY]:
    for k in range(RUNS):
        try:
            total, first, chart_t, out = ask(q, h)
        except Exception as e:
            print(f"{kind:<16} run {k + 1}: error {e!r}", flush=True)
            continue
        tm = out.get("_timing") or []
        calls = [t for t in tm if t["kind"] == "model"]
        model = sum(t["end"] - t["start"] for t in calls) / 1000
        tools = sum(t["end"] - t["start"] for t in tm if t["kind"] == "tool") / 1000
        names = [t["name"] for t in tm if t["kind"] == "tool"]
        rtok = [t.get("reasoning_tokens") for t in calls if t.get("reasoning_tokens") is not None]
        rchars = sum(t.get("reasoning_chars") or 0 for t in calls)
        ptok = sum(t.get("prompt_tokens") or 0 for t in calls)
        row = {"kind": kind, "q": q, "total": total, "first": first, "chart": chart_t, "stage": out.get("_first_stage"), "model": model, "tools": tools,
               "calls": len(calls), "models": [t["name"] for t in calls], "tool_names": names,
               "reasoning_tokens": sum(rtok) if rtok else None, "reasoning_chars": rchars, "prompt_tokens": ptok,
               "lane": out.get("lane"), "cached": out.get("cached"),
               "n_charts": len(out.get("charts") or ([out["chart"]] if out.get("chart") else [])),
               "answer_chars": len(out.get("answer") or ""), "runaway": bool(out.get("_runaway"))}
        rows.append(row)
        ct = f"{chart_t:5.1f}s" if chart_t is not None else "   - "
        rs = row["reasoning_tokens"] if row["reasoning_tokens"] is not None else f"~{rchars}ch"
        print(f"{kind:<16} run {k + 1}: total {total:5.1f}s  first {first:5.1f}s  chart {ct}  model {model:5.1f}s ({len(calls)} calls {row['models']})"
              f"  tools {tools:4.1f}s  reasoning {rs}  lane {row['lane']}  {names}" + ("  RUNAWAY (cut)" if row["runaway"] else ""), flush=True)


def mw(xs):
    xs = [x for x in xs if x is not None]
    return f"{statistics.median(xs):.1f} / {max(xs):.1f}" if xs else "-"


def med(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


lines = [f"### {LABEL}", "",
         f"{len(rows)} answers ({RUNS} per question), {'streamed' if STREAM else 'not streamed'}. Seconds, median / worst.", "",
         "| Question type | First visible output | First chart | Source named + placeholder | Total | Model calls | Hidden reasoning per answer | Lane | Models |",
         "|---|---|---|---|---|---|---|---|---|"]
for kind in dict.fromkeys(r["kind"] for r in rows):
    sub = [r for r in rows if r["kind"] == kind]
    rt = med([r["reasoning_tokens"] for r in sub])
    reasoning = f"{rt:.0f} tokens" if rt is not None else f"~{med([r['reasoning_chars'] for r in sub]):.0f} characters"
    lanes = ",".join(sorted({str(r["lane"]) for r in sub if r["lane"] is not None})) or "-"
    models = ", ".join(dict.fromkeys(m for r in sub for m in r["models"])) or "none"
    lines.append(f"| {kind} | {mw([r['first'] for r in sub])} | {mw([r['chart'] for r in sub])} | {mw([r.get('stage') for r in sub])} | {mw([r['total'] for r in sub])} | "
                 f"{med([r['calls'] for r in sub]):.0f} | {reasoning} | {lanes} | {models} |")
runaways = [r for r in rows if r.get("runaway")]
if runaways:
    lines += ["", f"Runaway answers (still streaming after {CAP:.0f} s, cut; their total is counted as {CAP:.0f} s): " +
              ", ".join(f"{r['kind']}" for r in runaways) + "."]
lines += ["", f"All answers: first visible output {mw([r['first'] for r in rows])} s, total {mw([r['total'] for r in rows])} s, "
          f"model time {mw([r['model'] for r in rows])} s, tool time {mw([r['tools'] for r in rows])} s."]
print("\n" + "\n".join(lines))
json.dump(rows, open(f"time_chat_{LABEL}.json", "w"), indent=1)
if MD:
    open(f"time_chat_{LABEL}.md", "w").write("\n".join(lines) + "\n")
