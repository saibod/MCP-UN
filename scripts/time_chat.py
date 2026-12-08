"""Round 5, Part F: where the chat's time goes.

Asks a server started with ASK_TIMING=1 ten representative questions, three
times each, and prints a table: total time, time in Kimi (the model), time in
the tools, and the time to the first visible words (the first streamed text
when the server streams, else the whole answer). Median and worst.

    ASK_TIMING=1 KIMI_API_KEY=... uvicorn main:app --port 8097
    python3 scripts/time_chat.py http://127.0.0.1:8097 [label] [--stream]
"""
import json, statistics, sys, time, urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8097"
LABEL = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else "run"
STREAM = "--stream" in sys.argv
SYRIA = "How many refugees from Syria between 2020 and 2024?"
QUESTIONS = [
    ("verified figure", "How many people were forcibly displaced at the end of 2025?", []),
    ("verified figure", "How many people are internally displaced in Sudan?", []),
    ("UNHCR live", SYRIA, []),
    ("UNHCR live", "Which countries host the most refugees?", []),
    ("UNOPS live", "Where does UNOPS run the most projects?", []),
    ("report search", "Find the latest UNICEF annual report.", []),
    ("report read", "What does the UNHCR Global Appeal say about funding needs?", []),
    ("report read", "What does the WHO results report say about health emergencies?", []),
    ("follow-up", "And what about Ukraine?", [{"role": "user", "content": SYRIA}, {"role": "assistant", "content": "Refugees from Syria, 2020 to 2024, from the UNHCR Refugee Data Finder."}]),
    ("definition", "What is the definition of a refugee?", []),
]


def ask(q, history):
    t0 = time.time()
    body = json.dumps({"question": q, "history": history}).encode()
    if STREAM:
        req = urllib.request.Request(BASE + "/api/ask-stream", data=body, headers={"Content-Type": "application/json"})
        first, out = None, None
        with urllib.request.urlopen(req, timeout=180) as r:
            for raw in r:
                line = raw.decode("utf-8", "ignore").strip()
                if not line.startswith("data:"): continue
                ev = json.loads(line[5:])
                if ev.get("type") == "text" and first is None: first = time.time() - t0
                if ev.get("type") == "done": out = ev.get("result") or {}
        total = time.time() - t0
        return total, (first or total), out or {}
    req = urllib.request.Request(BASE + "/api/ask", data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        out = json.loads(r.read())
    total = time.time() - t0
    return total, total, out


rows = []
for kind, q, h in QUESTIONS:
    for k in range(3):
        try:
            total, first, out = ask(q, h)
        except Exception as e:
            print(f"{kind:<16} run {k + 1}: error {e!r}"); continue
        tm = out.get("_timing") or []
        model = sum(t["end"] - t["start"] for t in tm if t["kind"] == "model") / 1000
        tools = sum(t["end"] - t["start"] for t in tm if t["kind"] == "tool") / 1000
        names = [t["name"] for t in tm if t["kind"] == "tool"]
        rows.append((kind, q, total, first, model, tools, len([t for t in tm if t["kind"] == "model"]), names))
        print(f"{kind:<16} run {k + 1}: total {total:5.1f}s  first words {first:5.1f}s  model {model:5.1f}s ({rows[-1][6]} calls)  tools {tools:4.1f}s  {names}", flush=True)

print(f"\n== {LABEL}: where the time goes (median / worst over {len(rows)} answers) ==")
def mw(xs): return f"{statistics.median(xs):5.1f}s / {max(xs):5.1f}s" if xs else "-"
print(f"{'':<22}{'median / worst':>18}")
for name, i in (("total", 2), ("first visible words", 3), ("model (Kimi)", 4), ("tools", 5)):
    print(f"{name:<22}{mw([r[i] for r in rows]):>18}")
print(f"{'other (network, app)':<22}{mw([max(0, r[2] - r[4] - r[5]) for r in rows]):>18}")
print("\nby kind (median total / first words):")
for kind in dict.fromkeys(r[0] for r in rows):
    sub = [r for r in rows if r[0] == kind]
    print(f"  {kind:<16} {statistics.median([r[2] for r in sub]):5.1f}s / {statistics.median([r[3] for r in sub]):5.1f}s   model calls {statistics.median([r[6] for r in sub]):.0f}")
json.dump([dict(zip(("kind", "q", "total", "first", "model", "tools", "calls", "tool_names"), r)) for r in rows],
          open(f"time_chat_{LABEL}.json", "w"))
