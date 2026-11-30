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
