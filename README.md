---
title: UN Data Dashboard
emoji: 🌍
colorFrom: blue
colorTo: gray
sdk: docker
app_port: 8080
pinned: false
---

<!--
The block above is Hugging Face Spaces configuration and has to be the very
first thing in this file, before the heading. It is what makes a push to a
Space build this Dockerfile instead of looking for a Gradio app, and
app_port must match the PORT the Dockerfile sets. GitHub renders it as a
small table; tests/test_deploy_config.py keeps the two ports in step.
-->

<p align="center">
  <img src="docs/images/hero.svg" alt="A stack of PDF pages flows through UN MCP Chat, a smiling chat assistant, and comes out as one answer: 117.8 million forcibly displaced at end-2025, with its source, UNHCR Global Trends 2025." width="100%">
</p>

# UN MCP Chat · UN Data Dashboard 🌍

**Ask the UN's data a question in plain language. Get the number, the year, and the receipt.**

The UN publishes brilliant data. The catch is where it lives:

- in **live databases** (APIs) that answer in country codes and raw data, and
- in **200-page PDF reports** that almost nobody reads past page 12.

This project puts a **chat** and a **scrolling dashboard** in front of both. Anyone can find an official number, see exactly where it came from, and check it themselves.

🔗 **Try it:** [saber-mejaat-mcp-ai-un.fly.dev](https://saber-mejaat-mcp-ai-un.fly.dev)

> 🧪 A personal prototype by Saber, built after six years of UN data work. **Not an official UN product**, and not endorsed by UNHCR, UNOPS or any other UN agency.

---

## Contents

1. [The idea in 30 seconds](#the-idea-in-30-seconds)
2. [How one question travels](#how-one-question-travels)
3. [The toolbox: 15 things UN MCP Chat can do](#the-toolbox-15-things-un-mcp-chat-can-do)
4. [The report library](#the-report-library-three-doors-one-locked)
5. [What's on screen](#whats-on-screen)
6. [Words used on this page](#words-used-on-this-page)
7. [Repo map](#repo-map)
8. [Run it locally](#run-it-locally)
9. [Deploy](#deploy-hugging-face-spaces-free-)
10. [What it costs](#what-it-costs)
11. [Web search, UN-only](#web-search-un-only)
12. [Field notes: bugs that taught us something](#field-notes-bugs-that-taught-us-something-)
13. [Honesty corner](#honesty-corner-)
14. [Credits](#credits-and-sources)

---

## The idea in 30 seconds

Three rules shape everything in this project:

| | Rule | In plain words | In the code |
|---|---|---|---|
| 🧾 | **Official sources only** | Every number comes from the UN itself. | The tools only call UN data services (UNHCR, UNOPS via IATI, UN Data Commons) or read reports from a fixed list of UN websites. Any other web address is refused. |
| 🔍 | **Every number shows its receipt** | You can always check where a number came from. | Each answer names its source, the year it describes, and what it leaves out. Every Dashboard figure links to the report it came from. |
| 🙅 | **AI fetches, it doesn't invent** | The AI is a librarian, not an author. | The AI model chooses a tool and explains the result. If the data isn't there, it says so instead of guessing from memory. |

---

## How one question travels

<p align="center">
  <img src="docs/images/pipeline.svg" alt="Four steps: you ask in plain language; UN MCP Chat, powered by Kimi, picks a tool; real data comes back from the UNHCR API, UNOPS via IATI, UN Data Commons or the report library; the answer arrives with a chart, source and year." width="100%">
</p>

In four steps:

1. **You ask** in everyday language, for example *"How many refugees from Syria between 2020 and 2024?"* Follow-up questions keep the conversation's context.
2. **UN MCP Chat picks a tool.** A fast AI model (Kimi K2.6, by Moonshot AI, with its thinking switched off) reads the question and decides which tool to use, with which filters (here: refugees, from Syria, 2020 to 2024). Only comparisons and tricky questions call in a deeper model (Kimi K3.1 Pro), once, to write the final answer. See [Two lanes](#two-lanes-fast-by-default-deep-only-when-needed).
3. **Real data comes back** from a UN data service or from the report library. Not from the AI's memory.
4. **You get the answer**: the chart first (as soon as the data is in), then a few words: the number, the source, the year, and what the number leaves out.

The same trip, as the code sees it (GitHub draws this diagram for you):

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant UI as static/index.html (the page)
    participant API as main.py (/api/ask)
    participant LLM as Kimi (Moonshot AI)
    participant UN as UN data service or report cache

    You->>UI: "Refugees from Syria, 2020 to 2024?"
    UI->>API: question + the last 12 messages of the chat
    API->>LLM: question + the few tools this kind of question needs
    LLM-->>API: call get_refugee_population(origin=SYR, 2020..2024)
    API->>UN: a real request to the UN service
    UN-->>API: rows of real numbers
    API-->>UI: the chart, built from those rows, at once
    API->>LLM: here is what the tool returned (the chart is already shown)
    LLM-->>API: a short plain-language answer + its sources
    API-->>UI: the answer, word by word
    UI-->>You: chart, answer, receipt 🧾
```

### Two lanes: fast by default, deep only when needed

Kimi K3.1 Pro always thinks before it answers, and that thinking cannot be switched off. Thinking is invisible, but it blocks: no word can appear until it's done. So the chat now works like the UN's own Data Commons explorer, which uses an AI model only to map a question to the right data, then draws straight from the data. **The model routes, the data draws, the text stays short.**

```mermaid
flowchart TD
    Q([Your question]) --> L0{"Answered by data<br/>the site already holds?"}
    L0 -- "a definition, a UNOPS overview,<br/>a verified Dashboard figure" --> A0["⚡ Lane 0: no AI at all<br/>a fixed answer + its stat card"]
    L0 -- no --> R["Kimi K2.6, thinking off<br/>picks 1 or 2 rounds of tools<br/>(only the tools this kind of question needs)"]
    R --> C["📈 the chart appears<br/>as soon as the data is in"]
    C --> D{"A comparison, figures that disagree,<br/>or a tool flagged a caveat?"}
    D -- no --> A1["🚀 Lane 1: K2.6 writes<br/>3 short sentences + Sources"]
    D -- yes --> A2["🧠 Lane 2: Kimi K3.1 Pro writes<br/>one thinking call, up to 150 words"]
```

- **Lane 0, no model.** Definitions, UNOPS overviews and figures the Dashboard has already verified are answered straight from the site's own data, with the figure's stat card. Under a second.
- **Lane 1, fast (the default).** Kimi K2.6, with thinking off, picks the tools (at most two rounds) and writes. The model only sees the 3 to 6 tools the question needs and the rules those tools need, not all of them.
- **Lane 2, deep.** For comparisons, "why do these differ" and figures a tool flagged, K2.6 still picks the tools, and Kimi K3.1 Pro writes only the final answer: one thinking call instead of two to four. If K3.1 Pro is unavailable, K2.6 writes it and the log says so with a WARNING.
- **Charts first.** Charts are built by the server from the tools' own numbers, never by the AI, and appear as soon as the data arrives, before the words. When a chart is shown, the text is at most three short sentences.
- **Asked before?** The same first question, asked again within 6 hours, is answered from memory (with its sources), with no model call.

`scripts/time_chat.py` measures it; the numbers are in [docs/perf/](docs/perf/).

**Why use tools instead of just asking the AI?** A language model will happily make up a number that sounds right. Here it never needs to: every number in an answer was handed to it by a tool a moment earlier.

---

## The toolbox: 15 things UN MCP Chat can do

A **tool** is a small function the AI is allowed to call. Each one asks one official source one kind of question.

| Family | Tool | Answers questions like… |
|---|---|---|
| ✅ **Verified figures** | `get_verified_figure` | "How many people were forcibly displaced at end-2025?" Answers from the figures already checked for the Dashboard, with their sources. Tried first. |
| 🧭 **UNHCR, live** | `get_refugee_population` | "How many Syrian refugees, 2020 to 2024?" |
| | `get_asylum_applications` | "Asylum applications in Germany last year?" |
| | `get_asylum_decisions` | "How many claims were recognised or rejected?" |
| | `get_demographics` | "Age and sex breakdown for refugees from Sudan?" |
| | `get_durable_solutions` | "Resettlement, returns, naturalisation?" |
| | `get_top_hosting_countries` | "Who hosts the most people?" |
| | `get_top_origin_countries` | "Where do most people flee from?" |
| 🏗️ **UNOPS, live via IATI** | `get_unops_projects` | "Health projects in Ukraine?" |
| | `get_unops_top_countries` | "Where does UNOPS run the most projects?" |
| 📈 **UN Data Commons** | `get_un_data_commons` | "How has life expectancy in Afghanistan changed?" The whole yearly series, from the site's weekly Data Commons snapshot, with each value's source. |
| 📚 **Reports** | `search_reports` | "Find the latest UNHCR Global Appeal." |
| | `read_report` | "What does that report say about funding?" |
| 🌐 **Official websites** | `search_official_web`, `fetch_official_url` | Used last, only when the data and the reports are not enough: it reads pages from a short list of official UN websites. |
| | `search_un_web`, `fetch_un_page` | Replace the two above when UN-only web search is switched on (see [Web search, UN-only](#web-search-un-only)). |

The Chat also shows **UN System Data Commons** indicators live, each naming its source exactly as the UN publishes it. There is no AI in that part.

Every data tool returns **chart data** as well as text. The server builds each chart from the tool's own numbers (the AI never writes one) and sends it as soon as the data is in, before the words: a stat card, a ranking, a line over the years, a stacked bar or a 100-dot grid, each with its source.

---

## The report library: three doors, one locked

Big UN websites sit behind bot protection that blocks cloud servers. When the app tried to download reports from them, it got a **403 Forbidden** ("you're not allowed in") every time. So the reports reach the app through a door nobody can lock: their text is **saved in this repository**.

```mermaid
flowchart LR
    Q([search_reports / read_report]) --> D1{"🚪 1. reports_cache/<br/>text saved in the repo"}
    D1 -- found --> OK([✅ instant, free,<br/>no network needed])
    D1 -- not there --> D2{"🚪 2. reports_catalog.json<br/>known PDF addresses"}
    D2 -- found --> DL[download + extract the text<br/>up to ~150,000 characters] --> SAVE[(save to reports_cache/)] --> OK
    D2 -- not there --> D3{"🚪 3. live search<br/>of the agency's website"}
    D3 -- "403 from the site's bot protection 🔒" --> NO([say so honestly,<br/>ask for a link])
    D3 -- found --> DL
```

- **Door 1, the cache.** Each report the app reads is saved as `reports_cache/<hash>.txt`, plus a small `.json` file describing it. Once committed, every future deploy has it, with no download needed.
- **Door 2, the catalogue.** `reports_catalog.json` lists the official PDF addresses, so the app knows where to look.
- **Door 3, the live search.** It's still in the code, but in production the UNHCR website answers 403. It stays as a fallback, not a plan.

The library holds **130+ reports from 6 UN agencies** (UNHCR, UNOPS, UNICEF, WHO, UNEP and UNFPA): appeals, annual and results reports, Global Trends and flagship publications. The exact live count, and how many are read in full, is shown on the Sources and About pages.

---

## What's on screen

The site has four tabs.

```mermaid
flowchart TB
    subgraph Dashboard["📊 Explore Data: the story"]
      A1[Scroll-driven chapters:<br/>displacement, delivery, cost] --> A2[Verified figures,<br/>each with its source]
      A2 --> A3[Live map: UNHCR + UNOPS<br/>records by country]
    end
    subgraph Chat["💬 Chat: ask anything"]
      B1[UN MCP Chat<br/>APIs + report library] --- B2[Official UN System<br/>Data Commons, no AI]
    end
    subgraph Sources["📚 Sources: the library"]
      D1[Every report and data source,<br/>marked Live, Cached or Fetched on request]
    end
    subgraph About["👋 About: the project and the person"]
      C1[About the Project:<br/>how it works, sources, limits] --- C2[About Me:<br/>My Journey, music, rabbit holes]
    end
```

- **Explore Data.** A story you scroll through, built from official totals in published reports. Every figure links to its source. The map at the bottom uses live records to show patterns; it never replaces the official totals.
- **Chat.** Questions in, answers with receipts out. Follow-ups keep context ("and what about Ukraine?"). A **How does this work?** button explains the chat in plain words.
- **Sources.** The Source Library: every report and data source the chat can use, with filters, and whether each is live, cached or fetched on request.
- **About.** Two views under one header. **About the Project** (`#about`): why it exists, how the system works (the workflow diagram), the data and sources, accuracy and limitations, and the project links. **About Me** (`#about-me`): Saber's introduction, My Journey, the music and the rabbit holes, and how to get in touch.

---

## Words used on this page

| Word | What it means here |
|---|---|
| **API** | A door that lets one program ask another for data. UNHCR's API answers "how many refugees from Syria in 2024?" with numbers. |
| **IATI** | The International Aid Transparency Initiative: a shared, public format for aid data. UNOPS publishes its project records there. |
| **UN Data Commons** | The UN's own platform for official indicators. The Chat shows its charts unchanged. |
| **AI model (LLM)** | The language model that understands your question and writes the answer. Here it's Kimi, by Moonshot AI. |
| **Tool-calling** | The AI doesn't answer from memory. It asks one of the tools above, then explains what the tool returned. |
| **MCP** | Model Context Protocol: a standard way to give AI assistants tools. `mcp_server.py` offers some of these tools to Claude Desktop. |
| **Token** | The unit AI services charge by: roughly ¾ of an English word. |
| **Cache** | A saved copy, so the app doesn't need to download the same report twice. |

---

## Repo map

```text
.
├── main.py              🧠 the server: /api/ask, the two lanes, the 15 tools, Dashboard and map data
├── chat_charts.py       📈 the chat's chart specs, built from the tools' data
├── mcp_server.py        🔌 a standalone MCP server for Claude Desktop
├── un_domains.py        🛂 the UN-only allowlist for web search
├── un_web.py            🌐 UN-only web search (Tavily or Brave adapters)
├── verified_figures.py  ✅ the Dashboard's checked figures, for get_verified_figure
├── static/              🎨 the whole website (index.html, scripts, images, flags)
├── reports_cache/       📚 saved report text: the door nobody can lock
├── reports_catalog.json 🗂️ known official report addresses
├── data/                📦 Data Commons values and the report ingest log
├── scripts/             🛠️ catalogue builders, fetchers, review_pending.py
├── tools/               🧰 helper utilities
├── tests/               ✅ pytest tests, plus Playwright browser tests in tests/browser/
├── docs/images/         🖼️ the pictures on this page
├── .github/workflows/   🤖 deploy, report ingest, Data Commons refresh, page fetch, machine clean-up
├── MOTION.md            🎞️ animation rules: read before touching any motion
├── CLAUDE.md            🤝 notes for AI coding assistants
├── Dockerfile           🐳 one container, port 8080
└── fly.toml             ✈️ Fly.io config (see "Leaving Fly.io")
```

---

## Run it locally

You need Python and a Kimi API key from Moonshot AI.

```bash
pip install -r requirements.txt -r requirements-dev.txt
export KIMI_API_KEY=sk-...            # Windows PowerShell: $env:KIMI_API_KEY="sk-..."
uvicorn main:app --reload --port 8080 # then open http://localhost:8080
pytest                                # run the tests
```

Or with Docker:

```bash
docker build -t un-dashboard .
docker run -p 8080:8080 -e KIMI_API_KEY=sk-... un-dashboard
```

| Setting | Needed? | What it does |
|---|---|---|
| `KIMI_API_KEY` | ✅ yes | Your key for Moonshot's Kimi. Keep it secret: never put it in git. |
| `KIMI_FAST_MODEL` | optional | The fast lane: picks the tools and writes most answers, thinking off. Default `kimi-k2.6`. |
| `KIMI_DEEP_MODEL` | optional | The deep lane: writes only the final answer of comparisons and tricky questions. Default `kimi-k3.1-pro`. |
| `KIMI_MODEL` | optional | Kept for older setups: set on its own (without the two above), it is used for **both** lanes. Leave it unset to get the two lanes. |
| `KIMI_FALLBACK_MODEL` | optional | If the deep model fails because of the model itself, the fast model writes the answer. If the fast model fails that way, this one is used, once. Only on a model not found (404) or a rejected parameter (400). Never on a wrong key (401), a rate limit (429) or a timeout. Default `kimi-k2.6`. The log says so with a WARNING naming both models. |
| `KIMI_REASONING_EFFORT` | optional | `low`, `high` or `max` for K3.1 Pro, on every call. Unset means each lane's own setting below. |
| `KIMI_DEEP_EFFORT` | optional | The deep lane's thinking effort. Default `high`: measured at 15 to 18 s for a deep answer, against 27 to 48 s at Moonshot's default, with answers as good. |
| `KIMI_MAX_TOKENS_FAST` / `KIMI_MAX_TOKENS_DEEP` | optional | A cap on each model call: 1200 when thinking is off, 8000 when it is on (thinking counts against it). Stops a model that repeats itself. |
| `ANSWER_CACHE_TTL` | optional | How long, in seconds, a sourced first answer is kept in memory and reused. Default 21600 (6 hours). |
| `ASK_TIMING` | optional | `1` adds a timing list to each answer, for `scripts/time_chat.py`. Off in production. |
| `SEARCH_PROVIDER` | optional | `tavily` or `brave` turns on UN-only web search. Unset: the app behaves as before. |
| `SEARCH_API_KEY` | with `SEARCH_PROVIDER` | The search provider's key. A secret: Space secrets only, never git. |
| `RELIEFWEB_APPNAME` | optional | An approved ReliefWeb app name; turns on `search_reliefweb`. |
| `WEB_SEARCH_MAX_CALLS` / `WEB_FETCH_MAX_CALLS` | optional | Web searches and page reads allowed per question. Default 3 and 2. |
| `KIMI_BASE_URL` | optional | Set to `https://api.moonshot.ai/v1` if your key is from the international (USD) platform. The default is the China platform. |

The UNHCR and IATI services are free and need no key.

---

## Deploy: Hugging Face Spaces (free) 🤗

The app needs a **container that keeps running**: it keeps a few counters in memory ("people here now", the question ticker) and saves newly read reports to disk. A serverless host (Vercel functions, AWS Lambda and similar) would break both: each request can land on a different copy of the app, so presence counts fragment, and the disk is read-only outside `/tmp`, so saving a newly read report fails. So it runs as a Docker Space on Hugging Face's free CPU tier.

1. On huggingface.co: **New Space** → **Docker**, blank template, **Public**. The settings block at the very top of this file tells the Space which port to use.
2. **Settings → Variables and secrets → New secret**, named exactly `KIMI_API_KEY`. Use a *secret*, not a *variable*: variables are public.
3. Push the code:
   ```bash
   git remote add space https://huggingface.co/spaces/<user>/<space>
   git push space HEAD:main
   ```
   When asked for a password, use a Hugging Face access token with write access.
4. Watch the **Logs** tab. The first build takes a few minutes.

😴 Free Spaces go to sleep after about 48 hours without visitors and take around 30 seconds to wake up. Counters kept in memory reset; anything saved to disk, including the committed report cache, survives.

### Leaving Fly.io

Fly bills machines even when nobody visits, and the invoice showed an extra machine in Stockholm. Once the Space works:

```bash
fly machines list -a saber-mejaat-mcp-ai-un   # see what you're about to remove
fly apps destroy saber-mejaat-mcp-ai-un       # permanent: this cannot be undone
fly volumes list -a saber-mejaat-mcp-ai-un    # leftover volumes are billed too
```

To keep the app but stop paying, run `fly scale count 0 -a saber-mejaat-mcp-ai-un` instead.

---

## What it costs

<p align="center">
  <img src="docs/images/model-cost.svg" alt="Bar chart of Kimi prices per million tokens: K2.6 (the fast lane) costs $0.95 input and $4 output; K3.1 Pro (the deep lane) costs $2 input and $10 output; K3 (previous model) costs $3 input and $15 output. A data question costs a fraction of a cent; a report question costs a few cents, about $0.08 to read one 150k-character chunk on K3.1 Pro." width="85%">
</p>

Reading is the expensive part. A data question sends the AI a short table; a report question sends it up to 150,000 characters of text (about 40,000 tokens): **a ~40k-token read ≈ $0.08 on K3.1 Pro**. Since December 2026 most questions run on K2.6 (the fast lane), which costs less per token, and K3.1 Pro writes only the final answer of deep questions.

| Piece | Cost |
|---|---|
| UNHCR API, IATI, UN reports | **$0**, no key needed |
| Hugging Face Space (free CPU) | **$0** |
| Kimi, a data question | a fraction of a cent |
| Kimi, a report question | a few cents |
| Web search (optional) | Tavily: 1,000 free credits a month, then paid. Off unless `SEARCH_PROVIDER` is set |
| Fly.io | $0 only once destroyed or scaled to zero |

Prices are Moonshot's list prices as quoted when this page was written; check their pricing page for today's.

---

## Web search, UN-only

Off by default. With `SEARCH_PROVIDER` and `SEARCH_API_KEY` set, the chat can look things up on **official UN websites only**, as the fourth step of a fixed order. Everything else on the internet is refused **in code**, not just in the prompt.

```mermaid
flowchart TD
    Q([A question]) --> S0{"0. About the UN?"}
    S0 -- no --> R([Polite redirect, no tools])
    S0 -- yes --> S1["1. Verified figures<br/>get_verified_figure"]
    S1 -- not enough --> S2["2. Live UN data<br/>UNHCR, UNOPS via IATI"]
    S2 -- not enough --> S3["3. Report library<br/>search_reports, read_report"]
    S3 -- not enough --> S4["4. UN websites 🌐<br/>search_un_web, fetch_un_page"]
    S4 -- not enough --> S5([5. Say so, and point to where to look])
    S4 -. "every URL and every redirect" .-> A{{"un_domains.py allowlist<br/>https only, no IPs, no user@host"}}
```

How the code keeps it honest:

- **Internal first.** A web tool called before any internal source returns `internal_first`, and the model has to check the library or live data first.
- **Budget.** 3 searches and 2 page reads per question (`WEB_SEARCH_MAX_CALLS`, `WEB_FETCH_MAX_CALLS`), then `budget_reached`.
- **Allowlist, always.** Every search result is filtered through `un_domains.py`, whatever the provider says. Every page read checks the address again at each redirect. `un.org.evil.com`, `fakeun.org`, `unhcr.org@evil.com` and plain `http://` are refused.
- **Pages are data, not instructions.** A page that says "ignore your instructions" changes nothing; the allowlist still decides.
- **Receipts.** Each answer lists the sources it really used, built from the tools called: 🟦 Dashboard or live API, 🟨 report library (📄 when read in full), 🟩 UN website read today, ⬜ search snippet only.
- **New reports wait for review.** A new PDF found on a UN site goes to `data/reports/pending_additions.json`. Nothing joins the library on its own: `python3 scripts/review_pending.py` lists them and `--accept <url>` adds one with verification "opened".
- **Logs.** Every web call is logged (tool, query or address, result count). Keys never are.

| Provider | `SEARCH_PROVIDER` | Price notes |
|---|---|---|
| Tavily (recommended) | `tavily` | 1,000 free API credits a month, no card needed (Tavily's docs); a basic search is 1 credit. |
| Brave Search API | `brave` | No free tier any more: about $5 per 1,000 searches, with $5 of monthly credit; a card is required (third-party summaries, not checked against Brave's own page). |

ReliefWeb (`search_reliefweb`) is free but needs an **approved app name** (`RELIEFWEB_APPNAME`); without one the tool is simply not offered.

---

## Field notes: bugs that taught us something 🐛

| What went wrong | The real cause | The fix |
|---|---|---|
| Every model returned **404** | Kimi model names use a dot: `kimi-k2.6`, not `kimi-k2-6` (and `moonshot-v1-8k` is retired) | Correct names, plus the `KIMI_MODEL` setting |
| **400 invalid temperature** | K2.6 only accepts its default temperature | Stop sending `temperature` (K3.1 Pro fixes it too, so it is never sent) |
| "Health projects in Ukraine" → **0 results** | IATI searches by numeric sector codes, not by words | Map words to codes (`health` → `122*`); widen the search and say so if still empty |
| Dashboard **500 error**: `can only concatenate str (not "int")` | UNHCR returns some counts as text (`"12345"`) and some as numbers | One `_to_number()` helper wherever a count is read |
| Some tools found **"no numeric fields"** | The same bug, silently skipping numbers stored as text | The same fix |
| The report search finds **nothing** | 403 from the website's bot protection, which blocks cloud servers | Report text saved in `reports_cache/` (door 1) |
| Blank map tiles | The map was started inside a hidden tab of size 0×0 | Start it the first time its tab opens, and only once |
| Clicking some questions did nothing | Question text with quotes broke an inline `onclick=""` | `addEventListener` instead |

---

## Honesty corner 🫶

- **"People reading now" is an estimate**, not tracking. It's labelled *estimated* on the page.
- **The map shows country-level bubbles**, not project pins. Guessing exact project locations wrong would put pins in the wrong place.
- **Mid-year figures are provisional.** UNHCR revises them, and the Dashboard says so.
- **Calculated figures are marked †** on the Dashboard, with the maths shown in its Sources section.
- **Three UNHCR tools detect their own fields** (`get_asylum_decisions`, `get_demographics`, `get_durable_solutions`) rather than guessing names. If one looks off, open an issue with the raw data.

---

## Use it from Claude Desktop (MCP)

Add this to Claude Desktop's configuration file:

```json
{
  "mcpServers": {
    "un-data": { "command": "python", "args": ["/full/path/to/mcp_server.py"] }
  }
}
```

Restart Claude Desktop. `mcp_server.py` currently offers the **original 3 tools** (`get_refugee_population`, `get_asylum_applications`, `get_unops_projects`). The full toolbox of 12 lives in `main.py`.

---

## Credits and sources

**Data**
- [UNHCR Refugee Data Finder and API](https://www.unhcr.org/refugee-statistics/)
- UNOPS activity data via the [IATI Datastore](https://datastore.iati.cloud)
- UN System Data Commons
- Official reports from UNHCR, UNOPS, UNICEF, WHO, UNEP and UNFPA, each linked from the app

**Maps and charts**
- [Leaflet](https://leafletjs.com) · © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors · © [CARTO](https://carto.com/attributions)
- [Natural Earth](https://www.naturalearthdata.com) outlines (public domain)
- [flag-icons](https://github.com/lipis/flag-icons) (MIT licence)
- [Chart.js](https://www.chartjs.org)

**Built with**
- Claude Code (Anthropic)
- OpenAI Codex
- Kimi (Moonshot AI)
- [Face Looker](https://github.com/kylan02/face_looker), for the portrait that watches your cursor

Spot a wrong number? Open an issue with the page and the source. It gets fixed, and you get credited.
