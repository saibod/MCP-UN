# Chat speed, December 2026: the baseline (before the two lanes)

Measured on 9 December 2026 with `scripts/time_chat.py`, before any change to
how the chat answers (the code as deployed at `d292578`, plus a debug-only
addition that records each model call's tokens under `ASK_TIMING=1`).

## How it was measured

- **The server:** `scripts/timing_server.py`, i.e. the app with `ASK_TIMING=1`.
  The UNHCR API and the IATI Datastore cannot be reached from the machine
  these runs were made on (their connections hang until the 8 s tool
  timeout), so the launcher replaces those two sources with stubs that answer
  after a fixed 400 ms with a fixed pattern of numbers. **The stub numbers are
  not real data**; they exist only so that every run, before and after, spends
  the same realistic time in those two sources. Everything else is real: the
  Kimi models (Moonshot's API, the live key), the report library, the verified
  figures and the Data Commons snapshot.
- **The questions:** 13 questions in 10 types, each asked 3 times, streamed
  (`/api/ask-stream`), one at a time.
- **First visible output:** the first chart or the first streamed words,
  whichever came first. Before this work, charts arrived only with the finished
  answer.
- **Hidden reasoning:** Moonshot does not report reasoning tokens in a streamed
  answer, so it is given as the length of the hidden `reasoning_content`, in
  characters.
- **Setup sent with every model call** (counted with Moonshot's own token
  counter): the system prompt, **2,848 tokens**, plus the 14 tool definitions,
  **2,347 tokens**: about **5,200 tokens** on every call, on every question.

## Kimi K3.1 Pro (the deployed default): label `before-k31`

39 answers (3 per question). Seconds, median / worst.

| Question type | First visible output | First chart | Total | Model calls (median) | Hidden reasoning per answer |
|---|---|---|---|---|---|
| verified figure | 15.5 / 46.5 | 40.9 / 49.0 | 18.0 / 49.0 | 3 | ~1,114 characters |
| definition | 0.0 / 0.0 | – | 0.0 / 0.0 | 0 | none (no model) |
| UNHCR live | 11.3 / 15.1 | 15.3 / 16.6 | 12.8 / 16.6 | 2 | ~699 characters |
| UNOPS live | 25.3 / 39.8 | 26.9 / 41.8 | 26.9 / 41.8 | 4 | ~2,343 characters |
| Data Commons | 0.0 / 0.0 | – | 0.0 / 0.0 | 0 | none: refused as outside the chat's scope |
| report search | 13.2 / 14.3 | – | 15.3 / 17.1 | 3 | ~977 characters |
| report read | 29.7 / 60.3 | – | 44.3 / 80.8 | 5 | ~2,810 characters |
| follow-up | 15.3 / 17.0 | 17.1 / 18.7 | 17.1 / 18.7 | 2 | ~892 characters |
| deep | 13.2 / 64.5 | 13.3 / 25.5 | 15.2 / 64.8 | 2 | ~986 characters |

All 39 answers: first visible output 13.2 / 64.5 s, total 15.3 / 80.8 s; the
model took 15.3 / 79.2 s of it, the tools 0.0 / 1.9 s.

What it shows: every model call thinks first, and nothing is visible until the
thinking is done. Up to 5 calls per question (report reads), each one thinking.
"How has life expectancy in Afghanistan changed?" was refused: the chat had no
Data Commons tool and did not count development indicators as in scope.

## Kimi K2.6 (`KIMI_MODEL=kimi-k2.6`, the old single-model flow): label `before-k26`

36 answers. Seconds, median / worst. The run was stopped during the WHO
report question (its answers were looping like the others) to free the key,
and the follow-up and deep questions were run separately afterwards with a
120 s cap per answer (an answer still streaming at 120 s is cut and counted
as 120 s).

| Question type | First visible output | First chart | Total | Model calls (median) | Answers |
|---|---|---|---|---|---|
| verified figure | 4.2 / 23.5 | 18.4 / 23.5 | 8.0 / 23.5 | 2 | 6 |
| definition | 0.0 / 0.0 | – | 0.0 / 0.0 | 0 | 3 |
| UNHCR live | 3.5 / 4.8 | 10.4 / 816.1 | 10.4 / **816.1** | 2 | 6 |
| UNOPS live | 4.5 / 8.6 | 10.7 / 776.1 | 10.7 / **776.1** | 2 | 3 |
| Data Commons | 0.0 / 0.0 | – | 0.0 / 0.0 | 0 | 3 (refused as outside the scope) |
| report search | 4.6 / 11.7 | – | 10.5 / 13.0 | 2 | 3 |
| report read (UNHCR Global Appeal) | 4.0 / 5.4 | – | **782.4 / 798.8** | 2 | 3 (all three ran away) |
| follow-up | 54.0 / 63.5 | 55.8 / 67.0 | 55.8 / 67.0 | 2 | 3 |
| deep | 5.1 / 21.7 | 20.8 / 24.0 | 13.4 / **120.3** | 1 | 6 (one ran away, cut at 120 s) |

K2.6 starts writing quickly, but in this flow it wrote far too much, and six
of its 36 answers never stopped by themselves (bold above).

## What the baseline taught (and what was fixed because of it)

- **Runaway answers.** In the old K2.6 flow, after a report search the final
  call was made with no tools, and K2.6 wrote "Let me read the 2027 briefing
  note…" over and over for 12 to 13 minutes, on every report-read run, and on
  one live UNHCR and one UNOPS question too. Nothing capped an answer's length.
- **One runaway slows everyone.** While one of those answers was streaming, the
  same key's other requests waited: a routing call that takes about 2 s took
  9 to 16 s. Stopping the runaway brought it back to 1.4 to 3.3 s.
- **The fix, now in the code:** every call is capped (`KIMI_MAX_TOKENS_FAST`,
  `KIMI_MAX_TOKENS_DEEP`), a stream that starts repeating itself is cut and the
  honest "could not verify" answer is used, and the final call always keeps
  the tools declared with an explicit "write your answer now".
