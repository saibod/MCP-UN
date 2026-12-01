# Report cache

Every successful `read_report(url)` call writes two files here:

- `<hash>.txt` — the exact text that gets fed to Kimi (same format
  `read_report` returns live: `Report content from <url>:\n\n...`)
- `<hash>.json` — metadata: `{"url", "title", "org", "cached_at"}`

`<hash>` is `sha256(url)[:20]`, so the same URL always maps to the same
file regardless of when/how it was read.

## Why this directory matters

Fly's container filesystem is wiped on every `fly deploy` / restart, so
anything written here at runtime only lasts until the next deploy — useful
(avoids re-downloading/re-parsing within a session) but not permanent.

**To make a cached report permanent**, commit its `.txt` and `.json` files
to git, same as any other file in this repo. Once committed, they're part
of every future Docker build — the app never needs to fetch or scrape for
that report again, on any deploy, ever. `search_reports` also surfaces
everything cached here (whether committed or just written this session)
as a candidate, independent of whether the live scrape works.

## How to seed this permanently

1. Get a direct PDF URL (from the UNHCR/UNOPS site, or anywhere the
   listing pages point to).
2. Ask the dashboard to read it once (`read this report: <url>`), or ask
   Claude to fetch it directly - either way it lands in this folder.
3. Commit the two new files. Done - permanent, for free, no Fly volume
   needed.

## What is cached now

| Report | Key |
|---|---|
| UNHCR Global Trends: Forced Displacement in 2025 | `1255bccfced1e366779a` |
| UNHCR Mid-Year Trends 2026 | `896f373d4cc472a518cb` |
| UNOPS Annual Report 2025 | `cfb6921c1ec909df3651` |
| UNOPS Annual Report 2025 (news summary) | `5fd534f2f1ccf0b4a103` |
| UNOPS Frequently Asked Questions | `54d0d96674846360f972` |

`reports_catalog.json` lists more reports than are cached here. A
catalogued but uncached report is still a valid target for
`read_report` - it just has to be fetched, which needs the live site to
be reachable. Global Trends 2024 and 2023 are in that state, which is why
the Dashboard shows a visible gap for end-2023 rather than a number.

## Reports that feed a committed dataset

Two cached reports are not only searched by the chat - figures are read out
of them into datasets the page renders, and in both cases the quoted
sentence is checked against the text here:

- `1255bccfced1e366779a` (Global Trends 2025) backs
  `static/js/unhcr-data.js`, verified by
  `tests/test_unhcr_global_trends.py`.
- `896f373d4cc472a518cb` (Mid-Year Trends 2026) backs
  `static/js/unhcr-midyear-2026.js`, which is **generated** by
  `tools/build_midyear_2026.py` and verified independently by
  `tests/test_unhcr_midyear_2026.py`.

This is the point of committing the text: a figure on the page can be
traced to a sentence in a report that ships with the repository, with no
network call and nothing to take on trust. If you replace a cached `.txt`,
re-run the generator and the suite - a quote that no longer matches fails
the build rather than going quietly stale.

## A note on extraction

Install `fonttools` before extracting text from a UNHCR PDF. Without it
`pypdf` cannot fully decode the embedded Proxima Nova subsets and silently
mangles characters, which has previously turned a figure into
`28.5 m illion` - verifiable-looking text that no longer matches the
report. The damage is quiet, so it is worth avoiding rather than catching.
