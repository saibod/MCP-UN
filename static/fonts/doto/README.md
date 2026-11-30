# Doto (self-hosted)

Open licensed (SIL Open Font License 1.1, see `LICENSE`) dotted-display
variable font, used only for the heading system (`.heading-dotted` / the
`--font-heading` CSS variable) - never for body text, definitions,
citations, chart-axis labels, or the multilingual intro rotator.

## Why these files are here instead of a CDN link

The Fontsource CDN build (`cdn.jsdelivr.net/npm/@fontsource/doto`) is not
reachable from every deployment/dev environment (some sandboxes block
general CDN egress even when `npm install` itself works, since the npm
registry is separately allow-listed). Bundling the actual font files here
means the heading style is available with zero runtime network dependency,
in any environment.

## What's included

Only the two weights actually used by the heading system (400 as a light
fallback if ever needed, 800 - the heading system's one chosen weight),
each split into `latin` and `latin-ext` subsets (matching Fontsource's own
split) so the `unicode-range` declarations in `doto.css` let the browser
skip fetching a subset it doesn't need for the text on screen. `latin-ext`
covers the Central/Eastern European diacritics used elsewhere in this
app's own copy (e.g. "Türkiye"). Arabic and CJK text (the multilingual
intro rotator) is not covered by Doto at all - by design, since that
content never uses this font in the first place.

## Where these came from

Fetched via `npm install @fontsource/doto` (the npm registry, not the
Fontsource CDN) and copied out of `node_modules/@fontsource/doto/files/`.
Same upstream OFL-licensed font family the CDN link would have served.
