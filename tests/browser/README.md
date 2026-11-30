# Browser tests

These use a real Chromium via Playwright against the actual running app -
not jsdom, not mocked DOM. They catch things the `tests/` pytest suite
structurally can't: real layout/CSS cascade, real computed colors and
contrast ratios, real Chart.js/Leaflet CDN failure behavior, real keyboard
focus movement.

## Setup

```
pip install playwright
# Do not run `playwright install` if a Chromium is already provided by your
# environment (set PLAYWRIGHT_BROWSERS_PATH accordingly) - otherwise:
playwright install chromium
```

## Running

Start the app first (a fake `KIMI_API_KEY` is fine - these tests mock every
`/api/ask` response and don't need a real Kimi/UNHCR/IATI connection):

```
KIMI_API_KEY=test-key uvicorn main:app --host 127.0.0.1 --port 8099
```

Then, in another terminal:

```
python tests/browser/test_full_suite.py
python tests/browser/test_contrast_scan.py
```

Each script prints PASS/FAIL per check and exits non-zero on any failure.

## What each covers

- `test_full_suite.py` - portrait size at desktop/mobile widths, the chat
  thinking/success/error state machine (delayed success, HTTP error, network
  error, chart success), tab ARIA semantics + keyboard navigation, flag
  assets, the map category selector + connector card fields, no
  horizontal-overflow/console-error regressions at 390/768/1440px, and that
  the dashboard still fully renders (with value tables) when Chart.js is
  blocked.
- `test_contrast_scan.py` - computes real WCAG contrast ratios (reading
  actual rendered `getComputedStyle` colors, not hardcoded assumptions) for
  definitions, behind-the-number boxes, methodology notes, chart value
  tables, connector values, map copy, country-card text and links, in both
  dark and light theme.

## A note on this sandbox specifically

Whatever environment these were last run in had no general internet egress,
so Chart.js/Leaflet's CDN scripts and the live UNHCR/IATI APIs were
unreachable - `test_full_suite.py` treats `/static/faces/*.webp` 404s (no
portrait photo supplied yet, see `static/faces/README.md`) and CDN-domain
failures as expected, and mocks `/api/dashboard-stats`, `/api/map-data` and
`/api/recent-questions` for the checks that need real-looking content. In an
environment with normal internet access these fallback paths simply won't
trigger.
