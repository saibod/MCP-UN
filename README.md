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

# Saber — UN Data Dashboard (UNHCR + UNOPS)

A live dashboard you can ask plain-English questions about UNHCR refugee/asylum
data and UNOPS infrastructure projects. Kimi (Moonshot) does the natural-language
tool-calling behind the scenes; the UI shows it as "Saber". The UN APIs are free
and require no keys.

## Renamed the app: `saber-mejaat-mcp-ai-un`

Fly doesn't support renaming an app in place - `app = '...'` in `fly.toml`
now points at a name that doesn't exist yet, so you need to create it as a
new app and point your deploys there:

```cmd
cd C:\Users\saber\Documents\un-dashboard
fly apps create saber-mejaat-mcp-ai-un
fly deploy
fly secrets set KIMI_API_KEY=sk-your-real-key-here
```

Secrets don't carry over between apps automatically, so `KIMI_API_KEY`
needs to be set again on the new app. Your new URL will be
`https://saber-mejaat-mcp-ai-un.fly.dev`. The old app
(`un-data-saibo-2026`) keeps running until you delete it -
`fly apps destroy un-data-saibo-2026` when you're ready, or leave it, your
choice (it'll just sit there costing nothing extra beyond whatever it was
already costing).

## Two real reports are now permanently cached

You uploaded the actual PDFs (`globaltrendsreport2025.pdf`,
`AR_2025EN_web_lo.pdf`) directly to this session, which sidesteps the
network block entirely - I extracted their text with the exact same
`pypdf` logic `read_report` uses live, and wrote it straight into
`reports_cache/`:

- `reports_cache/1255bccfced1e366779a.txt` - UNHCR Global Trends 2025
  (53 of 54 pages, 150,000 chars, truncated at the cap - the executive
  summary and headline figures are all in the untruncated portion)
- `reports_cache/cfb6921c1ec909df3651.txt` - UNOPS Annual Report 2025
  (all 43 pages, 48,107 chars, nothing truncated)

Both are keyed to the exact URLs already in `reports_catalog.json`, so
`read_report()` on either URL now serves this real content with **zero
network calls** - verified end-to-end with the network client replaced by
one that throws if it's ever touched. `search_reports` finds both
immediately too, independent of whether the live scrape ever works. These
files are committed to git, so they're permanent - every future deploy
has them, forever, for free.

## Verified static "Key Indicators" panels (Dashboard tab)

You pasted the actual content of UNHCR's Refugee Data Finder key-indicators
page and the UNOPS Annual Report 2025 press release. Rather than route that
through AI extraction (which is what the separate "Ask the Reports
Directly" panel below it still does, now against the real cached PDF), I
hardcoded these as a dated, sourced snapshot - `UNHCR_KEY_INDICATORS` /
`UNOPS_KEY_INDICATORS` constants in `static/index.html`, labeled "as of
end-2025" / "2025" with a link back to the source page. This is the
"replicate interesting data from the report and trends website" panel:
117.8M total displaced, the IDP/refugee/asylum-seeker/Palestine-refugee/
stateless breakdown, top-5 origin and hosting countries with bar charts,
and a fact strip (% children, returns/resettlement, % hosted in low/
middle-income and neighbouring countries) for UNHCR; projects delivered,
countries reached, delivery value, paid work days, and the partner-trust
survey results for UNOPS.

To update this later (next year's figures): edit the two constants
directly, no backend change needed - it's static content, not a live
fetch.

## "Recently asked" (Chat tab) - now real, not simulated

Replaced the "questions that work well" feed and moved the departure-board
concept from the Dashboard tab into Chat, driven by genuinely real data
this time: the last 10 questions *you actually asked this session*, most
recent first, with real elapsed-time labels ("3 min ago") computed from
when you actually asked them - no simulation, no fabricated numbers, just
real client-side session history (same as the multi-turn chat context,
not persisted anywhere).

Before you've asked anything, it shows 5 fallback questions - but these
aren't arbitrary examples anymore, they're specifically answerable from
the two reports now permanently cached above ("How many people were
forcibly displaced worldwide at the end of 2025?", "How much did UNOPS
deliver in dollar terms in 2025?", etc.), so trying one is guaranteed to
exercise real cached content rather than hoping the live scrape works.

Verified with a jsdom test that drives the actual `ask()` function (not
just the render logic): fallback state renders and its click-to-fill
works, then after two real questions are asked, the list correctly shows
both with the most recent first and the fallback message gone.

## Button renamed: "Ask the UN Data"

Was "Ask Saber" - "Saber" the identity stays (avatar, "Saber Model
Thinking" loading state), just the call-to-action button text changed.

## Layout: 3 tabs

- **Chat** — the avatar (still tilts toward your mouse cursor), the new hero
  copy, a "questions that work well" feed (see below - replaced the old
  example-card grid), and the multi-turn chat thread. Nothing else - kept
  deliberately clean per request.
- **Dashboard** — everything "live": the stat tiles, the Leaflet world map,
  the departure-board question ticker, the "people asking now" badge, and a
  new "Latest UNHCR Annual Report" panel (see below). The Leaflet map is
  lazy-initialized the first time you open this tab (Leaflet sizes its tiles
  off the container's on-screen dimensions at init time, and a
  `display:none` tab is 0x0, so initializing it while hidden silently
  breaks tile rendering - tested this specifically with a jsdom harness
  that spies on `L.map()` calls to confirm it initializes exactly once,
  even if you switch tabs back and forth).

### Fixed: the Dashboard 500 errors

The stat tiles and map were failing with `Internal Server Error` /
"Unexpected token 'I'... is not valid JSON" - both routes only caught
`httpx.HTTPError`, which doesn't cover things like a malformed/`null`
facet field (`TypeError`) or a non-JSON response body (`JSONDecodeError`).
Both routes now catch broadly and log a warning (`fly logs` will show
exactly what failed) instead of ever 500ing - confirmed with a test that
throws a `TypeError` and a `JSONDecodeError` through the exact code path
and checks the routes still return 200.

That fix made the crash-to-500 stop, but real `fly logs` from your
deployment then showed what the actual `TypeError` was:
`can only concatenate str (not "int") to str`. **UNHCR's live API returns
some numeric fields as JSON strings** (e.g. `"refugees": "12345"`) instead
of numbers, apparently inconsistently - non-zero counts as strings, some
zero/null counts as actual `0`/`null`. Every function that read
`refugees`/`asylum_seekers`/`idps`/`stateless`/`applied` directly assumed
native numbers, so mixing a string and an int in the same `+` expression
threw exactly this error. This affected `get_refugee_population`,
`get_asylum_applications`, `get_top_hosting_countries`,
`get_top_origin_countries`, the dashboard/map raw helpers, and
`_numeric_fields` (used by `get_asylum_decisions`/`get_demographics`/
`get_durable_solutions` - there it didn't crash, it silently *dropped*
every string-typed field since `isinstance(v, (int, float))` is `False`
for a string, which likely explains any "no recognizable numeric fields"
responses you may have seen from those three).

Fixed with a `_to_number()` coercion helper used everywhere a UNHCR
numeric field is read - handles native numbers, numeric strings
(including with thousands-separator commas), `None`, and empty strings,
all correctly. Verified against a mocked response shaped exactly like the
real one your logs showed (non-zero fields as strings, zero fields as
int/`None`, mixed within the same row) across all five affected
functions - correct totals, correct thousands-formatting, correct dict
values, nothing silently dropped.

### New: "questions that work well" feed (replaced the example-card grid)

Chat tab now shows a small feed of curated questions instead of the 15-card
grid, each with a simulated "asked N min/hours/days ago" timestamp - real
questions haven't actually been logged anywhere, so like the "people
asking now" badge, these are illustrative, not a real activity log. Each
item's timestamp is fixed at page load (older further down the list) and
ticks forward for real from that fixed point, rather than being
re-randomized, so it behaves like an actual clock instead of jittering.
Clicking an item still fills the question box, same as the old cards.

(Building this caught a real bug worth knowing about if you add more
dynamic `onclick` content later: embedding `JSON.stringify(text)` inside
a double-quoted `onclick="..."` HTML attribute breaks as soon as the text
reaches the closing `"` of the JSON string, since the attribute is also
double-quoted - the embedded quote closes it early. Fixed by using
`addEventListener` instead of an inline attribute; verified with a jsdom
test that dispatches a real click event and checks the resulting state,
not just that the string looked right.)

### New: Latest UNHCR Report panel

`GET /api/report-highlights` finds the most recent UNHCR report it can
(via the same `search_reports` discovery as the chat tool), reads it, and
asks Kimi to extract a small set of headline figures as JSON (total
displaced, refugees, IDPs, asylum-seekers, stateless, top origin
countries). Cached in memory for 24 hours since each fresh extraction
costs a real report-read + a Kimi call - repeated dashboard visits don't
re-pay that cost.

Every failure point (no report found, download/parse failure, model
doesn't return valid JSON) degrades to a plain "unavailable" panel state
with a reason, never a crash - tested all of these paths individually
plus the full success path and the caching behavior with mocked
search/read/Kimi calls. What's *not* verified is whether `search_reports`
actually finds a real UNHCR report on your live deployment - same caveat
as before: depends on whether the listing page and/or its sitemap are
reachable and structured as expected. Check the panel after deploying;
if it says "unavailable," the `reason` field will tell you which step
failed.
- **About** — the origin story, a "what I'm trying to achieve" section
  (drafted placeholder text - edit it to your own words), and a
  "Projects pushing this forward" card grid for colleagues'
  GitHub/Hugging Face links (also placeholders - see below).

A footer with LinkedIn, "Contact Me" (`mailto:` link, opens the visitor's
own email client - a real in-page contact form that sends without one
needs a backend email service and an API key, which I haven't set up;
say the word if you want that instead), and a GitHub link to this repo
marked "New" appears on all three tabs.

### Placeholders you should edit

- `COLLEAGUE_PROJECTS` array near the bottom of the inline `<script>` in
  `static/index.html` - currently 3 dummy cards pointing at generic
  github.com/huggingface.co. Replace `title`, `desc`, `url`, and `kind`
  for each real project.
- The "What I'm trying to achieve" paragraph in the About tab is a draft
  I wrote from context, not your words - find it in `static/index.html`
  and rewrite it.
- `saibo.mj@outlook.com` in the footer - I corrected what looked like a
  typo (`outtlook.com` isn't a real domain). Double check this is the
  address you want before relying on it.

## Files

- `main.py` — FastAPI web app. Serves the dashboard and `/api/ask`, which sends
  your question to Kimi with tool definitions, executes whichever UN API call
  Kimi picks, and returns Kimi's formatted answer.
- `mcp_server.py` — standalone MCP server (stdio transport) exposing the same
  three tools, for use with Claude Desktop or any other MCP client, independent
  of the web app.
- `static/index.html` — the dashboard frontend.
- `Dockerfile`, `fly.toml`, `requirements.txt` — deployment to Fly.io.

## The bug that was blocking deployment

Kimi/Moonshot model IDs use a **dot**, not a hyphen:

```
kimi-k2.6   correct
kimi-k2-6   404 Not Found
kimi-k2.5   correct
kimi-k2-5   404 Not Found
```

`moonshot-v1-8k` has also been retired, which is why that fallback 404'd too.
This had nothing to do with account tier or the top-up — every model name
tried was simply spelled wrong. `main.py` now uses `kimi-k2.6` by default,
overridable via the `KIMI_MODEL` env var.

If you're on the international platform (`platform.moonshot.ai`, USD billing)
instead of the Chinese one (`platform.moonshot.cn`, RMB billing), also set:

```
fly secrets set KIMI_BASE_URL=https://api.moonshot.ai/v1
```

## The "invalid temperature" bug

`kimi-k2.6` only accepts the default `temperature` (1) — passing any other
value returns `400 invalid temperature: only 1 is allowed for this model`.
`main.py` no longer sends a `temperature` argument at all.

## The UNOPS sector-filter bug

IATI's search index only matches **numeric OECD-DAC sector codes** (e.g.
`sector_code:122*` for health), not English words. The original code sent
`sector:health`, which matches nothing, so sector-filtered UNOPS questions
(e.g. "health projects in Ukraine") silently returned zero results and Kimi
fell back to generic knowledge instead of real data.

`main.py` now maps common sector keywords (health, education, water,
transport, energy, emergency, governance, agriculture, ...) to their DAC
code prefix and wildcard-matches under it. If a sector filter still returns
nothing, or the country code itself has no data, the tool automatically
retries with a broader query and tells you it broadened the search — instead
of just failing or making something up.

## Branding

The UI shows "Saber" everywhere a user sees text (title, hero, button,
"Saber Model Thinking" loading state, avatar images at
`static/img/saber-normal.svg` / `static/img/saber-thinking.svg`). The Kimi
name only exists in backend config (env var names like `KIMI_API_KEY`) —
left as-is so your existing Fly secrets keep working without renaming them.

To use your own photos for the avatar: replace
`static/img/saber-normal.svg` and `static/img/saber-thinking.svg` with your
own images (any format — just keep the same filenames, or update the `src`
attributes in `static/index.html`). The avatar tilts toward the mouse
cursor automatically; no JS changes needed.

## Dataset coverage (9 tools)

Expanded from 3 to 9 tools to cover most of what UNHCR and UNOPS publish,
plus ranking/aggregation questions, and every tool now returns chart data
alongside text so the dashboard renders a real bar/line chart (Chart.js),
not just a wall of text.

**UNHCR:**
- `get_refugee_population` — refugees/asylum-seekers/IDPs/stateless by origin country + years
- `get_asylum_applications` — applications by receiving country + years
- `get_asylum_decisions` — recognized/rejected/other outcomes by receiving country + years
- `get_demographics` — age/sex breakdown by origin country + single year
- `get_durable_solutions` — resettlement/naturalization/returns by origin country + years
- `get_top_hosting_countries` — ranks countries by how many people they host in a year
- `get_top_origin_countries` — ranks countries by how many people they produce in a year

**UNOPS (via IATI):**
- `get_unops_projects` — by country, sector, and/or status (pipeline/active/completed/cancelled/suspended)
- `get_unops_top_countries` — ranks countries by UNOPS project count, using IATI's Solr facet counts

### Untested endpoints — please report back what you see

I built and syntax-checked all of this, but **this sandbox's network can't
reach `api.unhcr.org` or `datastore.iati.cloud`**, so I could not run a live
call against any of it. The `population` and `asylum-applications` endpoints
are proven (you already got real answers from them). The other five are new
and lean on documented parameter names I couldn't verify end-to-end:

- `get_asylum_decisions`, `get_demographics`, `get_durable_solutions`: I
  don't know the exact field names UNHCR returns for these three, so instead
  of guessing and risking silently-wrong numbers, the code auto-detects
  whatever numeric fields the response actually contains and displays those.
  If you try these and get "no recognizable numeric fields," paste me the
  raw JSON snippet it prints and I'll map it properly.
- `get_unops_top_countries`: relies on IATI's Solr facet counts
  (`facet=true&facet.field=recipient_country_name`) returning a flat
  `[name, count, name, count, ...]` array. If it says "facet response was
  empty," that response shape is different than expected and I'll adjust.

Try each new example card on the dashboard once deployed and tell me
exactly what came back (or paste the error) — that's the fastest way for
me to fix anything that doesn't match the real API.

## Upgraded to Kimi K3

`KIMI_MODEL` now defaults to `kimi-k3` (Moonshot's flagship, 1M context,
released July 2026) instead of `kimi-k2.6`. Unlike the K2.x models, K3's
identifier has **no dot** — it's just `kimi-k3`, no minor version yet.
Your account already clears the minimum top-up K3 requires. If it 404s for
any reason, roll back with:

```
fly secrets set KIMI_MODEL=kimi-k2.6
```

K3 costs more per token than K2.6 ($3/$15 per million tokens vs.
$0.95/$4) — see Cost below.

## Report reading (UNHCR annual reports, UNOPS financial audits)

Two new tools, on top of the 9 data tools:

- `search_reports(organization, keyword, year)` — finds candidate report PDFs
  for `unhcr` or `unops`. It checks a local catalog (`reports_catalog.json`,
  starts empty) and also attempts to live-scrape the listing pages:
  - UNHCR: https://www.unhcr.org/what-we-do/data-and-publications/reports-and-publications
  - UNOPS: https://www.unops.org/about/governance/accountability/iaig/reports?documentType=financial-audit-reports
- `read_report(url)` — downloads a PDF (only from `unhcr.org`/`unops.org` —
  anything else is refused, so the AI can't be steered into fetching
  arbitrary or internal URLs), extracts up to 150 pages / ~150,000
  characters of text, and hands it to Kimi to answer from. If the report is
  longer than that, it says so rather than silently answering from a
  truncated read.

### This is the highest-risk, least-tested part of everything so far

The live-scrape half of `search_reports` is a plain HTTP GET + HTML parse
(BeautifulSoup) looking for `<a href="...pdf">` links. **If either listing
page loads its report list via JavaScript instead of plain HTML (very
common on modern org sites), the scrape will find nothing.** I could not
check this — `unhcr.org` and `unops.org` are both blocked from this
sandbox's network, same as the API domains were.

Everything else about this feature (PDF downloading, the domain allowlist,
the size cap, text extraction, truncation) I tested for real: I hand-built
a multi-page PDF, ran it through the exact `read_report` code path with the
network mocked, and confirmed it extracts and truncates text correctly, and
separately confirmed the HTML-link-scraping logic works against a mock
page. So if `search_reports` comes back empty, the fetch/parse code itself
is not the suspect — the site's JS-rendering is.

**If the scrape doesn't find anything:** open either listing page yourself,
right-click a report link, "copy link address," and either (a) paste that
URL straight into a question ("read this report: <url> and tell me...") so
`read_report` can use it directly, or (b) add it to `reports_catalog.json`
so `search_reports` finds it going forward:

```json
[
  {"title": "UNHCR Global Trends Report 2025", "url": "https://www.unhcr.org/.../globaltrends2025.pdf", "org": "unhcr"},
  {"title": "UNOPS Financial Audit Report 2024", "url": "https://www.unops.org/.../audit2024.pdf", "org": "unops"}
]
```

### Better report coverage: added a sitemap fallback

Since you said some PDFs "feel like they haven't been updated," `_scrape_report_links`
now tries a second, independent path when the listing-page HTML scrape finds
nothing: it fetches `sitemap.xml` for the domain, follows any sub-sitemaps
whose URL contains "report" or "publicat" (sitemap indexes are common on
large sites), and pulls out any `.pdf` entries. I tested this path for real
against a hand-built mock sitemap-index + sub-sitemap (verified it follows
the index, fetches the sub-sitemap, and extracts the PDF URL correctly) -
but same caveat as before: whether UNHCR/UNOPS's *actual* sitemap exists at
that path and is structured this way is unverified from this sandbox.

### Confirmed on live deployment: why the scrape finds nothing

Your `fly logs` gave the actual answer: the listing-page request gets
`403 Forbidden` straight from `www.unhcr.org` itself, while `sitemap.xml`
returns `200 OK` but apparently doesn't list any PDFs (sitemaps commonly
only index HTML pages, not media/asset files). The 403 is very likely an
enterprise WAF (Akamai/Cloudflare-style bot protection, common on
government/NGO sites) blocking Fly.io's datacenter IP range outright -
not something fixable by tweaking the scraper's headers or User-Agent,
since IP-range blocking happens before the request content is even
considered. I'm not going to keep tuning the scraper chasing this; the
catalog + cache approach below is the real way around it.

### Permanent fix: a committed report cache (`reports_cache/`)

Rather than only depend on discovery working, every successful
`read_report(url)` call now caches the extracted text to
`reports_cache/<hash>.txt` (+ a `.json` metadata sidecar), keyed by a hash
of the URL. This solves two different problems at once:

1. **Repeat reads are instant and free** - once a report has been read
   once in a running container, `read_report` serves it straight from
   disk, no network call at all. Verified: mocked the download, confirmed
   the first call fetches over the network and writes the cache files,
   confirmed the second call serves from disk with zero network calls.
2. **Cached reports become searchable even when the live scrape fails** -
   `search_reports` now checks `reports_cache/` first, before the catalog
   and before the live scrape. Verified: with the catalog and scrape both
   forced empty, a cached report still shows up in search results.

**The actual permanent part**: Fly's filesystem is wiped on every
`fly deploy`, so runtime-written cache files alone don't survive a
redeploy. But `reports_cache/` is a normal part of this git repo - commit
the `.txt`/`.json` files for any report you want permanently available,
and it's baked into every future Docker build. No Fly volume, no extra
cost, no live fetch or scrape ever needed again for anything committed
there. `reports_cache/README.md` has the exact mechanics.

### What I need from you to actually seed this

I cannot fetch `unhcr.org` or `unops.org` from this sandbox under any
circumstance, so I cannot build the seed cache myself. Two ways to unblock
this, either works:

1. **Fastest**: browse the UNHCR/UNOPS report pages yourself, right-click
   a few report links (Global Trends, a financial audit report, whatever
   you want covered), copy the direct PDF URLs, and paste them to me. I'll
   read each one, confirm it worked, and commit the cache files - permanent,
   done, no more dependency on the scrape for those reports.
2. **Fixes discovery properly, not just these reports**: on the UNHCR
   reports page, press Ctrl+U (View Page Source - not the regular
   Inspect/DevTools view) and tell me whether you see any `.pdf` links or
   report titles in the raw HTML. If it's essentially empty of real
   content, that confirms the page is JS-rendered and no amount of tweaking
   the current HTML-scraping approach will ever work - the real fix would
   be finding the JSON API the page itself calls (open DevTools → Network
   tab → filter Fetch/XHR → reload the page → look for a request returning
   report data) and calling that directly instead of scraping HTML.

## Multi-turn chat

`/api/ask` now accepts an optional `history` array (the last 12 turns,
`{"role": "user"|"assistant", "content": "..."}`), so follow-up questions
("what about Ukraine instead?") carry context from earlier in the
conversation. The frontend keeps this client-side (a plain JS array, no
server session or database) and now renders the conversation as a scrolling
thread rather than replacing a single answer box. "New chat" clears it.

## Live dashboard stats & world map

Two new no-LLM-call endpoints, both instant and free (raw UNHCR/UNOPS data,
no Kimi involved):

- `GET /api/dashboard-stats` — total displaced worldwide (latest complete
  year), top hosting country, total UNOPS projects registered in IATI, top
  UNOPS country. Rendered as stat tiles above the question box.
- `GET /api/map-data` — the same kind of country-level totals, geocoded via
  a bundled ~130-country centroid table (`COUNTRY_CENTROIDS` in `main.py`)
  and plotted on a Leaflet.js map (dark CARTO basemap, no API key needed).

**Important honesty note:** this is a **country-level bubble map**, not
literal per-project pins. I deliberately avoided relying on IATI's
per-activity geocoding fields (`point_pos` or similar) because I couldn't
verify their exact field names or presence rate from this sandbox, and
guessing wrong there means silently-misplaced pins on a map, which is a
worse failure mode than a coarser but honest country-level view. If you
want precise per-project pin locations later, that needs a verified pass
against IATI's real geocoding response format - flag it and we'll do that
properly.

Tested: I mocked the UNHCR/IATI responses and drove `/api/dashboard-stats`
and `/api/map-data` through the actual FastAPI route (not just the inner
functions), confirmed correct aggregation, and confirmed the country-name
matching resolves aliases like "Syrian Arab Rep." and "Iran (Islamic
Republic of)" to the right centroid.

## Departure-board question ticker & the "people asking now" badge

Below the hero, a small airport-departure-board-style panel typewrites
through recent questions - your own session's questions first (most recent
first), then a rotating set of presets once you run out. Pure client-side
JS, no backend involved.

The "~N people asking questions right now" badge is **simulated, not a
real visitor count** - I flagged this before building it. It varies
1-10 during the day and 0-1 in the evening (7pm-6am local time), exactly
as asked, but it's labeled "(est.)" and the badge has a tooltip saying
it's estimated rather than presenting fabricated numbers as real
telemetry. If you'd rather it not exist at all, or want it replaced with
something real (e.g. an actual count of questions asked this session,
which I can build honestly), say so.

## Deploy on Hugging Face Spaces (free — the recommended host)

This is the host to use if the goal is a $0 bill. A Space runs the
Dockerfile in this repo as a persistent container on the free CPU tier, and
the app needs that: it keeps the "people here now" counts, the question
ticker and the connector state in process memory, and it writes report
extractions into `reports_cache/` while running. A serverless host (Vercel
functions, Lambda and friends) would break both — each request can land on a
different instance, so presence counts fragment, and the filesystem is
read-only outside `/tmp`, so caching a newly read report fails. That is why
this is a Space and not a serverless function.

1. Create the Space: huggingface.co → New Space → **Docker** SDK, blank
   template, visibility Public. No port or build settings to fill in; the
   front-matter at the top of this README and the `Dockerfile` carry them.
2. Add the key as a Space **secret** (Settings → Variables and secrets →
   New secret), named exactly `KIMI_API_KEY`. A secret, not a variable —
   variables are visible to anyone who can see the Space.
3. Push this repo to the Space, from the folder you already work in:
   ```cmd
   cd C:\Users\saber\Documents\un-dashboard
   git remote add space https://huggingface.co/spaces/<your-username>/<space-name>
   git push space HEAD:main
   ```
   If the push asks for a password, use a Hugging Face **access token** with
   write permission (huggingface.co/settings/tokens), not your account
   password.
4. Watch the build in the Space's "Logs" tab. First build takes a few
   minutes; after that it is seconds.
5. Ask it something: "How many refugees from Syria between 2020 and 2024?"

Two things to know about the free tier, so nothing is a surprise:

- A Space **sleeps after about 48 hours with no visitors** and takes roughly
  half a minute to wake on the next request. Nothing is lost, but the first
  visitor after a quiet spell waits.
- Because it sleeps and restarts, in-memory state resets: the presence
  counts and the question ticker start from empty. The verified figures, the
  reports and the committed cache are all on disk and unaffected.

## Shutting the Fly.io bill down to $0

Fly bills by the machine-second, and a machine that is merely idle still
bills. `fly.toml` in this repo is already set to scale to zero
(`auto_stop_machines = 'stop'`, `min_machines_running = 0`), which stops the
charge for idle time, but the account had **more machines than one region's
worth** — the invoice showed an extra Stockholm (`arn`) machine. Scaling to
zero does not remove those; they have to go.

Once the Space above is serving, the surest way to $0 is to delete the Fly
app outright:

```cmd
fly machines list -a saber-mejaat-mcp-ai-un
fly apps destroy saber-mejaat-mcp-ai-un
```

`fly machines list` first, so you can see what you are about to remove. The
destroy is irreversible and the app name is released.

If you would rather keep the app and only stop the cost, scale it to nothing
instead:

```cmd
fly scale count 0 -a saber-mejaat-mcp-ai-un
fly machines list -a saber-mejaat-mcp-ai-un
```

Then check **both**: Fly dashboard → Billing (that the running total stops
moving) and the Machines list (that nothing is in `started`). A Fly machine
destroyed in one region can leave a volume behind, which also bills, so
`fly volumes list -a saber-mejaat-mcp-ai-un` is worth one look.

If `fly` is not recognised on a new machine, the CLI is not installed yet:
```cmd
powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
```
then open a **new** terminal before calling `fly` again.

## Cost

- UNHCR + UNOPS(IATI) APIs and the reports themselves: $0, no key needed
- Kimi K3: ~$3 per million input tokens, ~$15 per million output tokens.
  A normal data question (no report reading) still costs a fraction of a
  cent. Reading a full ~150,000-character report chunk is roughly
  40,000 input tokens for the "read" call alone (~$0.12), plus the
  synthesis call after it — figure a few cents per report question, not
  fractions of a cent like the plain data tools.
- Hugging Face Spaces, free CPU tier: $0. This is the recommended host —
  see the deploy section above.
- Fly.io: $0 only once the app is destroyed or scaled to zero. `fly.toml`
  keeps `memory = '512mb'`, which is what holds a PDF in memory during
  extraction; Fly bills additional RAM above its included allowance, and it
  bills idle machine time, which is what produced the charges on the
  invoice. The teardown steps are in the section above. Dropping back to
  `memory = '256mb'` lowers the rate but does not make it free, so it is
  not the fix.

## Using the MCP server directly (Claude Desktop)

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "un-data": {
      "command": "python",
      "args": ["/full/path/to/mcp_server.py"]
    }
  }
}
```

Restart Claude Desktop and the three tools (`get_refugee_population`,
`get_asylum_applications`, `get_unops_projects`) will be available.

Note: `mcp_server.py` still only has the original 3 tools — the 6 new ones
above only exist in `main.py` (the Fly-hosted dashboard) for now.

## Charts

The dashboard loads Chart.js from a CDN (`cdn.jsdelivr.net`) — no npm
install or build step needed, it's a plain `<script>` tag in
`static/index.html`. Every tool response includes chart data when it makes
sense (bar chart for time series and rankings); text-only answers (like
project listings) just don't show a chart.
