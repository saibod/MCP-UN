# MOTION.md — motion rules for saber-mejaat-mcp-ai-un

Read this whole file before you design or animate anything on this site.
Every duration, easing, distance, stagger and colour you use comes from here.
If something is not covered, do not invent a value: ask Saber.

**The feel, in one line:** calm and editorial. Things glide in, settle gently
and stay still. Nothing bounces. Controls still react the instant they are
pressed. The site's character comes from its type and its small living
details, not from big movement.

Sources for every value below: the site's own code (`static/index.html`,
`static/js/*.js`) and Saber's answers on 2 December 2026:

| Question | Answer |
|---|---|
| Overall feel | Calm and editorial |
| Dot-matrix in motion | Numbers only: keep the count-up and the "Recently asked" typewriter; headings and the hero appear at once |
| Easter eggs | Keep every one, retimed onto this scale |
| First impression | Dashboard (it is the default tab) |

Seven further decisions (A–G) were approved by Saber on 2 December 2026.
They are written into the sections below and listed in section 9.

---

## 1. Colour

Motion never introduces a new colour. It only moves things that already
have one. There are two themes; tapping the portrait switches between them.

| Variable | Dark theme | Light theme | What it is for |
|---|---|---|---|
| `--bg` | `#08090d` | `#f4f5f7` | Page background |
| *(background tint)* | `#1b1420` | `#e8f6fd` | Radial glow at the top left of the page |
| `--panel` | `#12141c` | `#ffffff` | Cards and panels |
| `--border` | `#22242f` | `#dde1e6` | Card and control borders |
| `--rule` | `#262933` | `#e2e6ec` | Hairlines between story blocks |
| `--quiet-surface` | `#0e1016` | `#f8f9fb` | Quiet inset boxes, no shadow |
| `--text` | `#e7e9ee` | `#14161c` | Main text |
| `--text-secondary` | `#c3c7d1` | `#33394a` | Definitions, board text, secondary copy |
| `--muted` | `#7a7f8f` | `#5b6472` | Labels, captions, timestamps |
| `--accent1` | `#f59e0b` | `#f59e0b` | Saber's personal orange: decorative use |
| `--accent-text` | `#f59e0b` | `#92400e` | Orange used as readable text: links, labels |
| `--accent-dynamic` | `#f59e0b` | `#009EDB` | Theme accent: cursor, portrait ring, active tab, focus ring |
| `--glow-color` | `rgba(245,158,11,0.10)` | `rgba(0,158,219,0.12)` | Portrait glow and cursor glow |
| `--accent2` | `#ef4444` | `#ef4444` | Red |
| `--danger-text` | `#ef4444` | `#b91c1c` | Red used as readable text |
| `--good` | `#34d399` | `#34d399` | Green: the live dot |
| `--good-text` | `#34d399` | `#0a6e40` | Green used as readable text |
| `--un-blue` | `#4aa8e0` | `#0b5f87` | Focused year and active data marks |
| `--un-blue-soft` | `#2b6d92` | `#6aa3c2` | Secondary data mark |
| `--data-1` | `#cfd4de` | `#3d434e` | Data ladder, most emphasis |
| `--data-2` | `#99a0ad` | `#666d7a` | Data ladder |
| `--data-3` | `#6d7480` | `#8c93a0` | Data ladder |
| `--data-4` | `#4a505b` | `#b4bac5` | Data ladder |
| `--data-5` | `#343942` | `#d6dae1` | Data ladder, least emphasis |
| *(active tab text)* | `#0a0a0a` | `#0a0a0a` | Text on the filled active tab |

Rules for colour in motion:

- **Orange never marks UNHCR data**, in any state, at any point of an animation.
  Data marks use `--un-blue` and the `--data-*` ladder. Orange is Saber's
  personal identity colour only.
- Always use the variable, never the hex code, so both themes work.
- An animation's start and end states use the same colours. Only opacity
  and position change along the way.

## 2. Type

Round 6 (December 2026) replaced the 41 loose sizes with **one scale of eight
steps**, defined once on `:root` in `static/index.html`. Every `font-size` in
the stylesheet is one of these tokens; the only exceptions are SVG labels drawn
inside a drawing's `viewBox` (they scale with the drawing) and `em` sizes on
icon glyphs. Checked by `tests/browser/test_type_scale.py`.

| Token | Value | Used for |
|---|---|---|
| `--fs-hero` | `clamp(56px, 8vw, 112px)` | "117.8 million" (one line from 1024px up; `min(var(--fs-hero), 11.2vw)` keeps it on one line on phones) |
| `--fs-stat` | `clamp(40px, 5vw, 72px)` | stat numbers; in cards `clamp(40px, Ncqw, var(--fs-stat))` so they fit their card |
| `--fs-title` | `clamp(28px, 3.2vw, 44px)` | page titles: the Dashboard intro line, "Ask the UN's data." |
| `--fs-section` | `clamp(22px, 2.4vw, 32px)` | section titles, the site title, big card values |
| `--fs-lead` | `clamp(17px, 1.4vw, 20px)` | lead lines, card values, chart titles |
| `--fs-body` | 16px (15px at ≤640px), line-height `--lh-body` 1.6 | body text |
| `--fs-small` | 14px | secondary text, buttons, tabs |
| `--fs-label` | 12.5px | captions, source lines, labels. Never below 12px |

- Prose is kept to `--measure` (68ch, 60 to 75 characters). Card padding is `--pad-card`, `clamp(16px, 1.8vw, 24px)`.
- **Body text is the system sans-serif stack**, not monospace. Monospace
  (`--font-mono`) is for small labels, source lines and figures in lists.
  Doto (`--font-heading`) is for headings and big figures.
- **Motion never animates font size, weight or letter-spacing.**

## 3. Timing

### The three durations

| Token | Value | Use it for | Where the value comes from |
|---|---|---|---|
| `--motion-fast` | **160ms** | Hover, press, anything leaving the screen | The existing card hover |
| `--motion-base` | **520ms** | Anything entering the screen | The existing Dashboard card reveal |
| `--motion-slow` | **900ms** | Numbers counting up, charts drawing in | The existing count-up |

There are no other durations. If 160, 520 or 900 does not fit, the design is wrong, not the scale.

### Distances

| Token | Value | Use it for | Where the value comes from |
|---|---|---|---|
| `--lift` | **2px** | Hover lift on cards | Existing card hover |
| `--rise-sm` | **6px** | Text lines, toasts, small elements entering | Existing intro line, toast and bubble |
| `--rise-lg` | **18px** | Cards and blocks entering | Existing Dashboard card reveal |

Cards may also enter from `scale(0.985)`, as the existing card reveal does.
Nothing else scales.

### The life of an element

1. **Enter**: opacity 0 → 1 while rising `--rise-sm` or `--rise-lg`,
   over `--motion-base`, on `--ease-out`.
2. **Hold**: content stays put. It never drifts, floats or re-animates.
   Timed holds that already exist stay exactly as they are:
   - the chat status "ready" image: 1500ms
   - the lights-out easter egg: 6000ms
   - the rotating intro line: a new line every 15s
   - each toast: whatever its easter egg already sets
3. **Leave**: the exact reverse of the way it came in — the same path, back
   down the same distance — over `--motion-fast`, on `--ease-in-out`.
   Leaving is always quicker than arriving.

### Stagger

| Token | Value |
|---|---|
| `--motion-stagger` | **70ms** between items |

- Items in a group arrive **0, 70 and 140ms** apart, in groups of 3. The 4th
  item starts again at 0, alongside the 1st. This is the existing Dashboard
  logic (`index % 3`), but with the current 90ms cap removed, because it
  makes the third step uneven (0 / 70 / 90).
- A page load uses at most **two staggered groups**, so everything on screen
  has settled within 520 + 5 × 70 = **870ms**.
- The "Recently asked" typewriter keeps its own rhythm: 16ms per letter,
  220ms between entries (decision F).

### Rhythms (status loops only)

Loops are allowed only where they say "something is live or working". They
keep their existing rhythm:

| Loop | Period | Easing |
|---|---|---|
| Live dot (`.active-dot`) | 1.6s | `--ease-in-out` |
| AI thinking dots | 1.1s; dots offset 0 / 150 / 300ms | `--ease-in-out` |
| Loading skeleton (new, Step 6f) | 1.6s, the live-dot rhythm | `--ease-in-out` |

## 4. Movement

### The two easing curves

| Token | Value | Use it for |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Everything that arrives or responds: entrances, hover, press, count-up, charts, tab indicator |
| `--ease-in-out` | `ease-in-out` (= `cubic-bezier(0.42, 0, 0.58, 1)`) | Everything that leaves, and the status loops |

- `--ease-out` starts quickly and settles slowly with **no overshoot**. It is
  the curve this site already uses on cards.
- Chart.js cannot read a `cubic-bezier`. Use its built-in **`'easeOutQuint'`**:
  `cubic-bezier(0.22, 1, 0.36, 1)` is the standard CSS version of that same curve.
- The chart bars' `cubic-bezier(0.16, 1, 0.3, 1)` and every plain `ease` /
  `ease-out` are retired in favour of these two.
- Two exceptions, because they show time rather than movement (decision D):
  the lights-out countdown bar uses `linear`, and the typing cursor blink
  uses `step-end`. Nothing else may use them.

### What may be animated

- **Only `transform` (translate, scale) and `opacity`.**
- Two approved exceptions, and no others:
  - the expanding panels open and close by animating `grid-template-rows`,
    over `--motion-base` on `--ease-out` (decision A)
  - when the theme switches, the page background, text colour and glows
    fade over `--motion-base` instead of flashing (decision B)
- The rotating intro line enters with opacity and `--rise-sm` only. Its old
  4px blur (`filter`) is removed (decision C).
- Name every property: `transition: transform var(--motion-fast) var(--ease-out), opacity …`.
- **Leaflet's map zoom stays at 250ms.** Leaflet's own JavaScript waits
  exactly 250ms for its zoom to finish (`leaflet-src.js`, line 4827, version 1.9.4).
  Retiming the CSS would desynchronise the map. Its popup fade may move to
  `--motion-fast`.

### What makes it feel alive

Life lives at the edges, never in the content. The data enters once and
then holds still. These small continuous details stay, retimed to this
file:

- the portrait blinks and follows the pointer (6° tilt, desktop only)
- the cursor glow
- the live dot breathing
- headline numbers counting up once, when they scroll into view
- the "Recently asked" typewriter

Delight is the result of getting the rest right, not an extra layer on top.

## 5. Texture and finish

- **Dot-matrix**: Doto on headings only. Motion never animates Doto text
  letter by letter. Headings appear whole, at once.
- **Glow**: one soft glow in the theme accent (`--glow-color`). It appears
  as the portrait's shadow (`0 20px 60px -20px`) and as a 420px radial glow
  that follows the cursor. Motion never adds a new glow, and never animates
  a glow's size or blur.
- **Borders**: 1px hairlines in `--border` or `--rule`. Borders never animate
  their width.
- **Shape**: pills `999px`, portrait `50%`, cards mostly `14px` or `16px`.
  Radii never animate.
- **Depth**: the existing shadows only. No new shadows, no translucent
  frosted layers. One approved exception (round 6 brief): the sticky navbar
  is a translucent `--nav-bg` layer with a 12px backdrop blur, and shows a
  hairline and a faint shadow once the page has scrolled 8px (section 22).

## 6. Never

1. **Never use `transition: all`.** Name every property you animate.
2. **Never animate layout properties**: width, height, top, left, margin,
   padding, font-size or grid tracks. Only `transform` and `opacity` — apart
   from the two approved exceptions in section 4.
3. **Never ignore `prefers-reduced-motion`.** Every new motion ships with
   its reduced-motion version in the same change.
4. **Never overshoot or bounce, and never show a number above its published
   value** — not even for one frame of a count-up.
5. **Never hide content behind motion.** If the animation never runs —
   script blocked, slow device, reduced motion — every figure and word is
   already fully visible in its final state. Motion only softens how things
   arrive. The input box and buttons work from the very first frame.

## 7. Example: the Chat page loading, done right

A visitor opens `/#chat`. Times are from first paint.

| Time | What happens |
|---|---|
| **0ms** | The final layout is painted. Nothing will jump or reflow later. The question box and **Ask the data** button are visible and usable **now**, and never animate. |
| **0–520ms** | **Group 1, the header**, on `--ease-out`. The portrait fades in, opacity only. At **70ms** the "Hello world, it's Saber" line fades in and rises `--rise-sm`. At **140ms** the live badge does the same. |
| **140ms** | The two taglines appear as **one block**, fading and rising `--rise-sm`. |
| **210–800ms** | **Group 2, the content.** At **210ms** the source option "Saber's working set" fades and rises `--rise-lg`; at **280ms** "UN System Data Commons" follows. At **350ms** everything below them arrives as one block: the two collapsed disclosures and the two boards. |
| **350ms onward** | The boards show a **calm skeleton** — grey bars on the 1.6s live-dot rhythm — instead of "Loading recent questions…". |
| **When the data arrives** | The skeleton fades out over `--motion-fast`. The "Recently asked" entries then type in with the existing typewriter. The topics list fades in over `--motion-base`. |
| **~870ms** | Everything on screen has settled. From here on, the page holds still. The only movement left is the live dot breathing and the portrait blinking. |
| **Later: a question is asked** | The thinking dots pulse until the answer arrives. The answer block then fades in, rising `--rise-lg` over `--motion-base`, and scrolls into view smoothly. The status image holds 1500ms, then fades over `--motion-fast`. |

What this example avoids: typing out headings, sliding whole panels,
making the visitor wait for anything before they can type, and any bounce.

## 8. Reduced motion and mobile

### Reduced motion (`prefers-reduced-motion: reduce`)

Everything appears **in its final state**:

- no rising, scaling, sliding or tilting
- the count-up shows the final number at once
- the typewriter shows the full text at once
- loops stop: the live dot and the thinking dots stay still at full
  opacity, and the skeleton is a still grey bar
- Chart.js uses `animation: false`
- Leaflet uses `zoomAnimation: false`, `fadeAnimation: false` and
  `markerZoomAnimation: false`
- smooth scrolling becomes an instant jump
- the portrait does not blink or tilt, and the cursor glow does not follow
  the pointer. The portrait's eyes still follow the pointer by switching
  instantly to the matching still image: nothing slides or turns. (An
  earlier deliberate decision, protected by `tests/browser/test_gaze.py`;
  amended into this file on 2 December 2026.)

**Plain opacity fades are still allowed**, over `--motion-fast` at most
(decision E). A fade doesn't move anything. A reduced-motion entrance is a
fade from 0 to 1 with no rise; a reduced-motion exit is a fade out with no
fall.

### Mobile and touch

Breakpoints in use: **900px**, **760px** and **640px** in CSS; **901px** in `dashboard.js`.

- Same three durations on every screen size. Mobile is not slower.
- **Touch devices have no hover**, so every hover effect needs a press
  (`:active`) equivalent. **Every pressable control shrinks to `scale(0.97)`
  over `--motion-fast` while it is pressed**, on every device (decision G).
  Feedback starts on press, not on release. Under reduced motion the press
  shows no scale.
- Pointer-following effects — portrait tilt and cursor glow — stay off on
  touch devices, as today.
- On one-column layouts, the stagger runs card by card, still in groups of 3.
- Below-the-fold content reveals once when it scrolls into view, at the
  existing 20% visibility threshold. It never replays.

## 9. Decisions (approved by Saber, 2 December 2026)

| | Question | Decision |
|---|---|---|
| **A** | Keep the expanding panels' `grid-template-rows` animation as an exception to rule 2? You said you like it. | **Yes**, retimed to `--motion-base` on `--ease-out` |
| **B** | Allow a colour fade when the theme switches (page background, text, glows) as an exception? Without it, the switch is an abrupt flash of brightness. | **Yes**, over `--motion-base` |
| **C** | The rotating intro line enters with a 4px **blur** (`filter`), which is not transform or opacity. Keep the blur? | **Drop the blur**; keep the fade and the 6px rise |
| **D** | Allow `linear` for the lights-out countdown bar and `step-end` for the typing cursor, as non-motion exceptions to the two-curve rule? | **Yes**: both show time, not movement |
| **E** | Under reduced motion, allow plain opacity fades of `--motion-fast`, or show everything instantly? Fading doesn't move anything. | **Allow the fades** |
| **F** | Keep the typewriter's 220ms gap between entries, or align it to the 70ms stagger? | **Keep 220ms**: it is the typewriter's own rhythm |
| **G** | How much should a control move when pressed? There is no press feedback in the code today. | `scale(0.97)` over `--motion-fast` — the value in the `apple-design` skill |
| **H** | The Dashboard story and Chat blocks get their own motion brief (springs, 32px rise, 80/120ms steps, odometers of 1.2–1.6s). Which wins where it differs from sections 3–4? | **The brief**, for the story and the Chat blocks only (section 10). Decided 4 December 2026 |
| **I** | Pinned chapter titles on desktop; light parallax (≤ 40px) on big numbers; a leaving chapter fading to 0.4. Allowed, although the page no longer holds fully still while scrolling? | **Yes**, desktop only for pinning and parallax |
| **J** | One breathing glow per chapter after it lands (4s, 0.85 → 1 opacity) — a loop beyond the three status rhythms of section 3? | **Yes**, one per chapter, paused out of view |
| **K** | Motion blur on fast odometer digits (`filter: blur()`, ≤ 3px) and ring sweeps (`stroke-dashoffset`) — beyond transform and opacity? | **Yes**, for those two uses only |
| **L** | Two requested visuals need data the site does not have: 2016 vs 2025 funding bars, and map arcs from origin to destination. | **Skip both.** Nothing is invented |

## 10. The scroll story (Dashboard chapters and Chat blocks)

Decided 4 December 2026 (decisions H–L). Applies to `#dashStory`, the live
map chapter and the Chat's blocks; everything else on the site keeps
sections 3–8. Implemented in `static/js/story-motion.js`.

**Tone.** Precise and calm, like a well-made product page; never
celebratory. No confetti, bursts, ticks, pops, bouncing or wobble. At most
one accent colour per chapter, from the existing palette.

### Physics

| Token | Value | Used for |
|---|---|---|
| Spring | stiffness **170**, damping **22**, mass **1** (under 1% overshoot) | Reveals, digit columns, rings' centre number |
| Heavy spring | stiffness **120**, damping **16**, mass **1** (about 3% overshoot) | Bars, ring sweeps, the left-most digit |
| Chip spring | stiffness **170**, damping **19** (about 3% overshoot) | Change chips, 0.9 → 1 |
| Dot spring | stiffness **170**, damping **12** | A lit dot, 0.6 → 1.08 → 1 |

Overshoot stays within 2–4% on scale and height (the dot's 1.08 is the one
stated exception). Final states hold: nothing loops or resets once landed.
Only `transform` and `opacity` animate, plus `filter: blur()` on fast digits
and `stroke-dashoffset` on rings (decision K). `will-change` is set only
while something moves.

### Scroll

| | Value |
|---|---|
| Reveal | from `opacity: 0; translateY(32px)`, when **20%** of the block is in view, once |
| Inside a figure | number, line, visual, meta, **80ms** apart |
| Lists (origins, the delivery strip) | item by item, **120ms** apart |
| Big headlines | line by line, each sliding up from behind a mask (`translateY(100%) → 0`) |
| Chapter layout | *Updated 7 December 2026 (Step 1 of the v2 brief):* bento cards, 3 or 2 per row on desktop, 2 on tablet, 1 on phones; the chapter title sits above its cards (no longer pinned on the left) |
| Parallax | big numbers only, at most **40px** of drift across the viewport; desktop only |
| Hand-off | a leaving chapter fades to **0.4**, scroll-linked |

### Numbers: one pattern per figure

| | Pattern | Timing |
|---|---|---|
| **A** | Odometer: one rolling 0–9 column per digit; right-most spins furthest, left-most lands last and heaviest; prefixes, separators and units stay still; a unit word fades in after the digits; motion blur ≤ 3px with speed; width reserved | **1.2–1.6s** in total; change chip **200ms** after landing |
| **B** | Dot grid: diagonal wave from top-left, **12ms** per dot; a small count (3 of 100, 1 of 8, 9 of 365) shows the grid dim, holds **300ms**, then lights **150ms** per dot; the counter rolls in step | — |
| **C** | Bars spring from the baseline, **120ms** apart (a two-bar comparison rises together); value labels roll and finish as their bar settles | heavy spring |
| **D** | Ring sweeps from 12 o'clock to the value with a soft tip; the unfilled part stays dim; the centre percentage rolls in step | heavy spring |
| **E** | Line reveal: the line slides up through a mask; a leading number rolls (A) and the rest follows **100ms** later; caveats fade in after their figure lands | — |

**One focus at a time** (refined after reviewing the recordings, 4 December
2026). Within a chapter, two numbers never roll together: the next figure
stays out of sight while one rolls, rises in during its last **500ms**, and
rolls once it has landed, so nothing waits on screen at zero. Lists (the
origins, the delivery strip, the Chat's Mid-Year figures) share a screen,
so they arrive 120ms apart and their numbers cascade **450ms** apart instead.

**Caveat lines** fade in after their chapter's figures land, to full opacity
in their existing muted colour (60% opacity would fail the 4.5:1 contrast
check).

After landing, one element per chapter breathes: **4s** per cycle, opacity
0.85 → 1 (decision J), paused when out of view.

### Reduced motion

Everything is final at once: numbers, lit dots, full bars and rings. A reveal
becomes a **150ms** opacity fade with no movement. No pinning motion, parallax,
hand-off or breathing. Screen readers hear each number's final value only
(`aria-label`; the digit columns are `aria-hidden`). If JavaScript fails, every
final value is already in the HTML.

## 11. Illustrated figures (Dashboard v3, 6 December 2026)

From Saber's Dashboard v3 brief (6 December 2026). Like decision H, the
brief wins over sections 1–6 for the Dashboard's illustrations only, and
every value below is either stated in the brief or reuses a token from
section 10. Implemented in `static/js/story-illustrations.js` (the
movements) and `static/js/dashboard-story.js` (the drawings, at their final
frame); played by `story-motion.js` as pattern **V**.

**Look.** A light 3D style: soft extruded shapes (a top face and a darker
side 8–10px below), one soft drop shadow, glossy pins and cursors (a radial
highlight on UN blue), frosted glass labels (blurred panel, bright 1px
edge). One accent: `--un-blue`. New colour tokens, both themes:
`--ds-land-top`, `--ds-land-side`, `--ds-land-host`, `--ds-land-home`,
`--ds-shadow`, `--ds-glass-bg`, `--ds-glass-edge`, `--ds-gloss-hi`. People
are neutral icons (head and shoulders). Original drawings only; flags from
flag-icons (MIT), outlines from Natural Earth (public domain).

### Decisions

| | Question | Decision |
|---|---|---|
| **M** | Frosted glass labels and soft shadows (section 5 says "no translucent frosted layers"); `stroke-dashoffset` on drawn lines beyond rings (decision K) | **Yes**, for the illustrations only, per the v3 brief |
| **N** | When does an illustration start? | When **30%** of its figure is in view, once; it holds its final frame. Numbers and text keep the 20% reveal |
| **O** | Bounce (section 6 rule 4 says never) | Only the brief's two: the people who stay, and the pins landing — both on the **dot spring** (170/12, 0.6 → 1.08 → 1) |
| **P** | The warm window light in the resettlement houses | `--accent1`, as decoration on the house; the data mark (the house) is `--un-blue`. Saber to confirm, since orange never marks data |
| **Q** | Loops | None, except the one breathing glow per chapter (decision J) |
| **R** | A fast scroll left long illustrations queued behind each other | **Catch-up**: while figures are waiting, the next starts at most **1.6s** (one odometer length) after the one before |

### Timings

| Illustration | Movement | Values |
|---|---|---|
| Hero line chart | Cursor glides 2015 → 2024 with the number in step; pauses; dips to 2025 as the accent segment draws | **1.6s** glide (spring); **300ms** pause (the small-count hold); dip on the spring |
| "Fewer, not few." | "Fewer," fades in; **400ms** later "not few." springs in from 0.9 (heavy spring); the underline sweeps under "few" | brief; heavy spring |
| 58% | 21 people walk across the border, **80ms** apart, and fade to 35%; the 29 who stay turn blue in a diagonal wave, **12ms** each; the glass label rises 32px | 1.6s walk; dot spring |
| 65% (Syria) | Arcs draw, biggest first, **120ms** apart; each end pops | 1.2s; dot spring |
| under 3% | Hold **300ms**; 3 people turn blue **150ms** apart and drift into the boat | 1.6s drift |
| Hosts | Bars grow **150ms** apart (brief), a person riding each tip; values roll as their bar settles | heavy spring, 1.2s |
| 1 in 8, 1 in 4 | Pins drop **150ms** apart and land with a small bounce; glass labels rise; people appear **80ms** apart; the highlighted one turns blue 300ms later | dot spring |
| 3% (tents) | Hold **300ms**; 3 tents become houses **150ms** apart; then the window glows | dot spring |
| Vaccines | Vial glows; a soft ring widens once (the tap); the plaster pops | spring; dot spring |
| 154 million | The smile draws; the glow fades in and breathes | 900ms draw |
| Food | The plate pops; bins rise row by row, **80ms** apart; the glass label rises | spring |
| Smallpox | 1967 pops; the dashed connector draws (900ms); 1977–1980 pop **150ms** apart; the cursor rides the zero line to today | 1.6s ride |
| 26 million | Pay → worker → shop → market → home light **300ms** apart, each link drawing 150ms after its node (450ms); stays lit | chip spring |
| 198 | Tiles drop 24px and stack, row by row, **80ms** apart | spring |
| Money mountain | Mountain rises, then each sliver, **150ms** apart; labels fade in | heavy spring, 1.2s |
| Vaults | Fill rises while 5 coins drop into the slot **240ms** apart, then stop | heavy spring, 1.2s |

### Honesty rules for drawings

- A drawing never shows more than its figure: shapes sized by amount keep
  their proportion (the mountain and slivers share one height, so area
  follows the amount; 457 bins = 1,050M ÷ 2.3M tonnes; arc thickness is
  in proportion to refugees hosted).
- Only verified points are drawn (the smallpox timeline; Syria's arcs only
  where a figure is on record; neutral tiles where no list of countries is).
- Every drawing has an `aria-label` saying in words what it shows.
- Reduced motion, or no JavaScript: the final frame, already drawn.

## 12. Scroll-driven scenes, bento cards and the v2 details (7 December 2026)

From Saber's "motion-v2" brief and answers (7 December 2026). Sections 1–11
still apply; where this section differs, it wins for the elements it names.

### Bento cards

| | Value |
|---|---|
| Grid | 6 columns on desktop (cards span 2, 3 or 6), 2 on tablet (≤ 1023px), 1 on phones (≤ 640px); gap 1.25rem (1rem on phones); reading order = source order |
| Card | `--panel` background, 1px `--border`, radius 16px |
| Big numbers | scale with their card (container units): at least 44px on tablet and desktop; on phones the timeline's final Doto number may go down to 34px so it stays on one line |
| Hover | lift `--lift` (2px) over `--motion-fast` on `--ease-out`; the border glow (`--accent-dynamic` 1px and `--glow-color`) is a separate layer whose **opacity** fades in, so only transform and opacity animate. No lift under reduced motion |

### Scroll-driven scenes (Saber: "when you scroll down it advances, and scroll up it rewinds")

The newer illustrations have no timer and no replay button. Each is drawn as
a function of one number from 0 to 1: how far the reader has scrolled
through it. Implemented in `static/js/story-scroll.js`.

| | Value |
|---|---|
| Progress | from the moment the scene's top is at **85%** of the viewport to when it reaches **15%** (70% of a screen of scrolling) |
| The slow one (Saber asked for it) | the 2015–2025 timeline: a sticky stage over a track **100% + 11 × 40%** of the viewport tall, about 40% of a screen of scrolling per year |
| Curves | a cubic ease-out (no overshoot) for things arriving; smoothstep for fades. Scroll replaces the springs here, so nothing can overshoot a value |
| Counters | count with the scroll, never above the published value and never below the previous year's |
| Reduced motion, no JavaScript, any error | the final frame (p = 1), already drawn |
| What changes | transform, opacity and stroke-dashoffset, plus SVG attributes that only place a shape (a walker's `translate`, the magnifier's centre `cx`/`cy`): paint only, never page layout |
| Off screen | a scene redraws only while near the viewport; chapters off screen skip style and paint (`content-visibility: auto`), so a theme switch stays instant |
| Kept as they were (section 11) | 58% map, Syria arcs, under 3% (unchanged, card made larger), host bars, tents to houses, the two vaccine scenes |

Scenes: the timeline (bar rises, year, count, a milestone ring widening once
from the bar's top, the year's UNHCR caption; the final 117.8 million lands
in Doto in `--un-blue`), 1 in 8 / 1 in 4 (dotted people appear, one turns
blue), the way home (paths draw, walkers move, counters rise per country),
the plate (fills, shrinks to size, the pile grows, a magnifier finds it),
smallpox (the line draws; shaded part labelled "illustration"), the money
circle (one loop back to Pay; expertise arrives, is shared, leaves; the ring
stays), 198 flags (one by one as you scroll, then the grid), the weapons pile
(rows build, coins, magnifier), funding (people receive a coin), the Sahel
(three pins drop).

### Ambient loops added by the brief

| | Value | Off screen / reduced motion |
|---|---|---|
| Rain behind the tents | two layers of thin diagonal lines, `translate` loops of 1.4s and 2.2s, **linear** (it shows time, like decision D); three mist patches drifting ±12% over 16–21s, `--ease-in-out`; low opacity (0.10–0.16) | paused off screen; none under reduced motion |
| "Ask the UN's data." | a light sweep across the letters only, 2.7s every 9s, `--ease-in-out`, transform only | none under reduced motion |
| Donate button | its glow breathes (decision J's 4s, 0.85 → 1 opacity rhythm) | none under reduced motion |

### Other details

| | Value |
|---|---|
| Dotted navigation (desktop, ≥ 900px) | on the **left** of the page (Saber, December 2026); dots grow to 1.3 on hover or focus over `--motion-fast`; the label slides in from the left by `--rise-sm` and fades over `--motion-fast`; the line fills with the scroll (scaleY); appears over `--motion-base` |
| Chat page load (section 7, question first) | the title with the header (140ms); the Ask box never animates; *updated December 2026:* the source switch, now straight under the conversation, 210ms; Recently asked 280ms; the live count and anything else on the first screen 350ms. The explanation of how the chat works is in a "How does this work?" window, like Browse sources |
| Thinking messages | five, at random, every 4.5s after the first 8s; fade out `--motion-fast`, in `--motion-base` |
| Colour | data marks stay `--un-blue`; coins in `--data-1` (orange never marks data); the lit windows keep `--accent1` (decision P, confirmed by Saber 6 December 2026) |

## 13. The About tab (December 2026)

From Saber's two About briefs ("About motion" and "Rewrite the About tab
only"). Where they differ, the rewrite brief wins. Sections 1–12 still apply;
this section adds what the About tab needs and names where each value comes
from. Implemented in `static/js/about.js` (words, data, final states) and
`static/js/about-motion.js` (movement).

**Honesty first.** Every count on the tab is read from data: `/api/sources`
(reports, agencies, read in full), the Dashboard's own source list
(`window.DASHBOARD_SOURCES`), the live cards (pipes). A counter whose data is
missing is hidden, never guessed. Numbers carry their final value in
`aria-label`. No agency logos or emblems: agency names are plain text.

| Element | Movement | Values (source) |
|---|---|---|
| Greeting (departure board) | a new line every **2.5s** (brief); letters flip in from `rotateX(-90deg)` with a fade, **12ms** apart (pattern B's step); the Arabic line flips as one piece, because its letters join | each letter `--motion-fast` on `--ease-out`; paused on hover, on focus, off screen and in a hidden tab. Sans only, never Doto (section 2) |
| Pipeline (section 1) | a scroll scene (section 12): the dot travels along the track with the scroll, the fill follows, each station lights as the dot reaches it (opacity 0.3 → 1, rise `--rise-sm`) | 85% → 15% of the viewport; smoothstep; vertical on phones |
| Route map (section 2) | a scroll scene: the dotted line grows from stop to stop (`stroke-dashoffset` through a mask, decision M); each stop's dot appears and its passport stamp presses in. Scrolling back rewinds and lifts the stamps | sticky stage on desktop (≥ 900px), a plain scene on phones; stamp 1.3 → 0.95 → 1 over `--motion-base` on `--ease-out` (the brief's "scale bounce", like decision O); random tilt within **±6°** (brief) |
| Reveals | blocks rise `--rise-lg` and fade in when 20% is in view, once | `--motion-base`, `--ease-out`; 70ms apart in groups of 3 (section 3); the resource masonry **40ms** apart (brief) |
| Odometers (the receipts) | one rolling 0–9 column per digit; the left-most lands last; never above the value | each column `--motion-slow` on `--ease-out`, columns 70ms apart (pattern A's order, section 3's step) |
| Equaliser (section 4) | 12 bars rise and fall | **1.1s**, the thinking-dots rhythm (section 3), `--ease-in-out`, alternating, bars 150ms apart (the dots' offset); only while on screen; `--accent1` (decorative, Saber's music) |
| Boarding passes | a sideways row with scroll snap; arrow buttons and the keyboard's arrow keys move one pass; a lane chip dims the other passes to 0.35 (nothing is hidden) | dim over `--motion-fast`; smooth scroll, instant under reduced motion |
| Constellation | still: nodes sized by each agency's count (area follows the count), placed around "This site" in order of size; hover or focus fills a side panel | node opacity over `--motion-fast`; a chip list on phones |
| Page level | a reading-progress line (`scaleX`; one shared component, progress-bar.js: About in `--accent-dynamic`, the Dashboard in `--un-blue`); back to top after one screen; the side dots of section 12; the header portrait drifts at most **40px** (decision I, desktop with a fine pointer) | back to top fades and rises `--rise-sm` over `--motion-base` |
| Sign-off | the portrait glances one way, the other, then back at you, once, when 30% is in view | three still images, `--motion-base` apart; not on phones or touch screens |
| Loading | the receipts show the existing skeleton until the data arrives | 1.6s (section 3) |

**Colour.** Data marks stay `--un-blue` (the 117.8 million bubble, the
constellation's nodes). Saber's own route, stamps and equaliser use
`--accent1` / `--accent-text` (his personal colour, never data). Live status:
`--good-text` connected, `--danger-text` offline, said in words too.

**Reduced motion, no JavaScript, any error.** The final state, at once: every
stamp pressed, every station lit, every number final, the greeting fixed on
"Hello, I'm Saber", the equaliser still, the portrait still.

**To confirm with Saber:** the 12ms letter step and the 1.1s equaliser
rhythm reuse existing values because the briefs gave none; the stamps' small
overshoot is the brief's "scale bounce".

**Round 4:** the route map, the stamps, the row of boarding passes and the
sign-off glance are gone. The journey and the shared end face replace them
(section 18).

## 14. Dashboard and Chat details (December 2026)

From Saber's notes after the About release. Sections 1–13 still apply.

| Element | Movement | Values (source) |
|---|---|---|
| Intro arrow (Dashboard) | a hand-drawn arrow with one loop, from the intro's first line up to Saber's portrait, in the empty margin left of the text; it draws itself once when the intro is on screen, then blinks while it is on screen | draws over `--motion-slow` on `--ease-out` (`stroke-dashoffset`, like a chart drawing in); arrowhead fades in over `--motion-fast` after it; blinks on the live dot's **1.6s** rhythm, `--ease-in-out`, opacity 1 → 0.25; colour `--accent-dynamic` (the portrait's ring). Desktop only (≥ 900px, with room in the margin). Reduced motion: drawn, no blink |
| Intro text | larger: the lead line up to 3.5rem, the two lines up to 1.75rem | type only, nothing moves |
| Hero sources | the sticky stage is only as tall as its content, so "1 in 70…", "Fewer, not few." and the sources follow right under the chart | no new motion |
| Magnifier as the pointer | over the plate and the weapons pile, the mouse pointer becomes the magnifier: the lens follows the pointer and enlarges what is under it; leaving the drawing hands the lens back to the scroll | follows the pointer directly, no easing; desktop with a fine pointer only; none under reduced motion |
| Side dots | moved to the left (section 12) | as section 12 |

**To confirm with Saber:** the arrow's blink reuses the live dot's rhythm,
and its colour is the theme accent, because the notes gave neither.

## 15. One scroll system (round 3, December 2026)

From Saber's round 3 brief. **Every big animation is driven by the scroll**:
it moves forward as you scroll down, rewinds as you scroll up, and stops
when you stop. Nothing big plays by itself any more. Small hover and press
feedback stays time-based (`--motion-fast`). This section wins over sections
3, 10, 11 and 13 where they describe a once-on-arrival timing for the same
elements.

### The engine (`static/js/story-scroll.js`, `window.ScrollScenes`)

| | Value |
|---|---|
| Plain scene | p from 0 to 1 while the element's top moves from **85%** of the viewport to its end point (**15%** by default; figures **30%**, text **55-60%**) |
| Pinned scene | a track with a sticky stage (`data-sticky`, `[data-stage]`); p is how far through the track. Spare length: hero **200vh**, plate and weapons **160vh**, Sahel map **150vh**, About map **220vh**, boarding passes **240vh** (all within the brief's 150-250vh) |
| Smoothing | p eases towards its target by **22%** of the remaining distance per frame, so it glides both ways and settles when the scroll stops |
| Native CSS | simple About reveals use `animation-timeline: view()` (entry 0% to cover 30%) where supported; the same movement comes from the engine elsewhere |
| Figures | each figure's existing movement (parts rising, odometers, bars, dot grids, rings, illustrations) is recorded once on a virtual clock and replayed from p, so the springs keep their exact shapes; under 1% to 3% overshoot as before |
| Reduced motion, no JavaScript, any error | the final frame at once, nothing pinned |

### The new scenes

| Scene | Movement | Values |
|---|---|---|
| Hero chart | bars spring up one by one (back-ease overshoot about 4%), a line draws through their tops (`stroke-dashoffset`) while a dot rides it; each year's value and a milestone ring appear as the dot passes; 117.8 million pops in (0.86 → about 1.03 → 1, Doto, `--un-blue-soft` glow); the last point then blinks | bars 0-0.4, line 0.4-0.88, final 0.88-0.97; the blink and its expanding ring are a **1.6s** loop on `--ease-in-out` (the live-dot rhythm) |
| Pennies | the pile builds, the pennies appear, the magnifier glides to the appeal pennies, holds, then moves to the peacekeeping penny; a label rides above the lens | copper tokens `--ds-copper-hi`, `--ds-copper`, `--ds-copper-lo`, `--ds-copper-rim` (decorative money, never a data mark) |
| Funding people | coins drop one at a time into the funded people's hands, and they light up in `--un-blue`; the unfunded wait outside under a light rain | rain: **1.4s** linear loop (it shows time, like decision D), paused off screen, none under reduced motion |
| Sahel glass map | glass land fades up, 3 pins drop with a small bounce, the route draws, the glass label rises 24px | `--ds-glass-bg`, `--ds-glass-edge`, `--un-blue` route |
| About map | the dotted route draws, a small plane flies along it, each landing pulses, the stop's stamp presses in | `--accent1` (Saber's own route). *Replaced in round 4 by the journey (section 18)* |
| Boarding passes | vertical passes slide up and tilt into place (70% and 5°), hold, then move away (95% and 4°); the mini map's plane flies to the pass's place | `--accent1` for Saber's places. *Replaced in round 4 by the journey (section 18)* |
| End bubble | pops in over the portrait at the very end of About (0.6 → 1.06 → 1 over `--motion-base`), hides when you scroll back up | no motion under reduced motion. *Shared with the Dashboard in round 4 (section 18)* |

**To confirm with Saber:** the copper colours and the back-ease overshoot are
new values the brief asked for but did not give in numbers.

## 16. Chat source chips (December 2026)

Each answer can end with a row of **source chips**, built from the tools the
server really called. They are static: no motion of their own; they arrive
with the answer.

| Part | Values |
|---|---|
| Chip | `--quiet-surface` fill, `--border` edge, `--text-secondary` text, `--font-mono` 0.7rem; link hover `--accent-text` |
| Tier | carried by the square glyph only (🟦 Dashboard or live API, 🟨 report library, 📄 read in full, 🟩 UN website read today, ⬜ search snippet only), so **no new colour** is added |
| Web note | one quiet line in `--muted`, 0.78rem, when a UN website was used |
| Status | the thinking label swaps its text to "Checking official UN websites…" while a web search runs; the existing thinking dots keep their 1.1s rhythm |

## 17. Scroll behaviour (round 5, December 2026; replaces round 4's screens)

**Scroll behaviour is the round 3 behaviour: continuous scrubbing, no pinning except the Journey, no waiting between sections.**

Section 15 applies again in full: every scene scrubs with the scroll from
85% of the viewport to its end point, forward going down and backward going
up, with the same 22% per frame smoothing; the parts of a scene overlap as
they did in round 3; the round 3 pinned stages (hero chart, plate, weapons,
Sahel map) keep their round 3 runways. Round 4's centred screens, the
85% play / hold, the 25vh gap and "one thing at a time" are gone.

The only screen left is **the Journey** (section 18): a pinned, centred
stage with its own runway (about 24vh per pass), unchanged since round 4.
Checked by `tests/browser/test_scroll_compare.py` (every Dashboard scene
starts and ends within 3% of the page height of the round 3 version) and
`tests/browser/test_scenes.py`.

## 18. Round 4, steps 2 to 7: the plate, the flags, the end face, the journey (December 2026)

From Saber's round 4 brief and his answers (8 December 2026). Section 17
still applies: each of these is a screen, played from 0 to 85% of its
runway, held to 100%, then let go. All values below are the existing tokens
of sections 3 and 4 unless marked new. Implemented in
`static/js/story-scroll.js` (plate, circle, flags), `static/js/end-face.js`
(the end face), `static/js/about-motion.js` (the journey). Checked by
`tests/browser/test_scene_sequence.py`, `tests/browser/test_end_face.py` and
`tests/browser/test_about.py`.

### The food scene (step 2)

Round 5: the parts keep Saber's order (plate, crumbs, label, bins row by
row, magnifier) but overlap as they scrub, with round 3's timing: crumbs
4-33%, label 20-30%, the plate shrinks 30-45%, bins 40-74%, magnifier
72-97%, glass line 90-100%. The table below is the round 4 timing, kept
for reference. The plate is drawn at 5 times its size first, then shrinks to
its true size before the bins come, so the comparison stays honest.

| Part | Movement | Window (share of the scene) |
|---|---|---|
| Plate, and "Delivered" (left, above the plate) | fades in, at 5× | 0 to 8% |
| 7 crumbs | fall `--rise-sm` onto the plate and fade in, one after another (section 17's 92% rule) | 8 to 32% |
| "2.3M tonnes of food delivered by WFP" | fades in, rising `--rise-sm` | 32 to 40% |
| The plate shrinks to its true size | 5× → 1×, `--ease-out` | 40 to 48% |
| "Wasted" (over the bins, right) | fades in | 48 to 52% |
| The bins | rise `--rise-sm` and fade in, one row after another (they rose 8px before round 4) | 52 to 80% |
| The magnifier | fades in, then glides in from the bottom left, its handle down and to the left, so it never covers a label | 80 to 96% |
| The glass line under the drawing | fades in | 96 to 100% |

### The UNOPS circle and the 198 flags (step 3)

The circle's loop, then the expertise coming in, the knowledge ring, and the
expertise leaving (0-55%, 58-72%, 73-85%, 86-100% of the circle's turn). The
flags only start once the circle is done. Their card's number comes in during
the circle's last 8%, which is within section 17's rule. The flag carousel
runs from 0 to 50%, fades out over 50 to 54%, then the 198 tiles settle one
after another (55 to 92%), each at full strength. The scene holds after
that. The flag images load as soon as the scene comes near, so no tile is
ever blank.

### The end face (step 4)

One component (`end-face.js`) at the very end of About and of the Dashboard,
so the two always match.

| Part | Value |
|---|---|
| Portrait | follows the pointer with the header portrait's own frames and maths; only while it can be seen, with a fine pointer |
| Bubble | Saber's line: "Wow, you made it to the end! That was a lot of scrolling." It pops in when the very end of the page is reached: 0.6 → 1.06 → 1 over `--motion-base` on `--ease-out` (section 15's end bubble). It leaves over `--motion-fast` when the reader scrolls back up |
| Place | centred on the Dashboard; beside the sign-off on About |
| Reduced motion | the bubble just appears and disappears, with no bounce or fade. The eyes still switch frames, as section 8 allows |

### The About journey (steps 5 and 6)

One centred screen. The map is on the left and takes most of the width; the
boarding passes are on the right, bigger than before. On phones the map sits
on top and the passes below. Each of the 19 passes has an equal turn of the
scroll. Within its turn:

| Phase | Movement | Share of the pass's turn |
|---|---|---|
| Deck | the passes glide so this one sits in the middle of the deck, in full; the others fade back (1 − 0.65 × distance, down to 0.35) | 0 to 22%, `--ease-out` |
| Camera | the map's view glides from the last flight to this one, framing both ends of the flight: a translate and a scale of the whole map, through the SVG `viewBox` (zoom on a log scale, so it feels even) | 22 to 40%, `--ease-out` |
| Flight | the plane flies the dotted route, turning with it; the flown part draws in behind it, like a chart line drawing in | 40 to 88%, smoothstep |
| Landing | a ring pulses once at the arrival: scale 1 → 4 (6 to 24px on screen) while its opacity goes 0.9 → 0, as the round 3 map's pulse did | 88 to 100% (a pass with no flight pulses at its place, 40 to 60%) |

- **Order of places (Saber's):** Tunisia, Italy, France (Lyon), Toronto,
  Shenzhen, Copenhagen, Taiwan. After Taiwan, the plane goes back and forth
  between Copenhagen and Taiwan, one flight per pass, as the last passes go
  by.
- **Trails:** earlier flights stay as thin, faded trails (opacity 0.35, 2px).
  The flight in progress is 3px at full strength. A place not reached yet is
  a dim dot (0.3); it lights when the plane lands.
- **Names:** only the two ends of the current flight are named, in full,
  including the place the plane is heading to. Each name goes on the side
  facing the middle of the map. If another place's dot is in the way, or the
  name would not fit in the view, it moves to the other side, or else
  centred above its dot. For example, "Taiwan" goes to the right of its dot,
  clear of Shenzhen. The halo around the letters stays 2px at any zoom.
- **Constant size:** the plane, the dots, the labels and the lines keep the
  same size on screen at every zoom.
- **Both ways:** it is all driven by the scroll. Scrolling up flies every leg
  backwards, frame for frame.
- **Arrows and keys:** move one pass (the page scrolls to the middle of that
  pass's turn). The count ("10 / 19") has a fixed width, so nothing beside
  it moves.
- **Colour:** `--accent1` for Saber's route, plane, dots and pulses (his
  personal colour, never data). The land uses the old map's `--data-5` and
  `--data-4` fills. Shapes: Natural Earth (public domain), 1:110m for the
  world and 1:50m for Europe and the Mediterranean.
- **Runway (new, to confirm):** about **24vh of scroll per pass**, which
  makes the journey about 5.4 window-heights long. That is more than section
  17's 200vh cap for a screen; this screen alone may run to 600vh. At 200vh,
  each of the 19 passes would get about 10vh, too short for its four phases.
- **Reduced motion, no JavaScript, any error:** nothing is pinned. The map
  shows the whole route with every flight drawn and every place lit, and the
  passes are a plain list.

### Side dots and the story cards (steps 5 and 7)

- **Side dots:** on the right of the About page (the Dashboard's are on the
  left), six of them: Intro, Journey, Rabbit holes, Music, Build crew,
  Credits.
- **Story cards:** no new motion; they reveal as in section 15. On desktop
  (900px and up), "The UN years" runs down the right across both rows, so
  its bottom meets the bottom of "Lately". Cards in a row end at the same
  line.

### Decisions after round 4 (Saber, 8 December 2026)

- The journey's length, the page lengths, the 4vh edge margin and the 35%
  drawing floor are kept as they are (sections 17 and 18).
- The Dashboard's origin values (refugees by country of origin) are UNHCR
  data, so they are now `--un-blue`, not orange (section 1).
- The last boarding pass says "New role coming soon"; there is no CV link.

## 19. Light and dark (round 5, December 2026)

The site follows the visitor's system: **light by default, dark when the
system asks for dark** (`prefers-color-scheme: dark`). It switches at once if
the setting changes while the page is open. The stylesheet decides, so the
first paint is already right (no theme script before it). There is no
toggle. The portrait tap (an easter egg) swaps the theme for the current
visit only; nothing is saved.

Every colour is a token in `static/index.html`: dark values on `:root`,
light values in the light block. Motion never adds a colour (section 1).

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #08090d | #f6f5f1 | page |
| `--panel` | #12141c | #ffffff | cards |
| `--border` | #22242f | #dcdad3 | borders |
| `--text` | #e7e9ee | #14161c | text |
| `--text-secondary` | #c3c7d1 | #343846 | secondary text |
| `--muted` | #7a7f8f | #5d6272 | labels |
| `--accent1` | #f59e0b | #f59e0b | amber fills, dots, glows only |
| `--accent-text` | #f59e0b | #b45309 | amber text and links |
| `--un-blue` | #4aa8e0 | #1f6fa3 | UNHCR data (never orange) |
| `--good` / `--good-text` | #34d399 | #34d399 / #047857 | live, success |
| `--danger-text` | #ef4444 | #b91c1c | errors |
| `--chart-1` to `--chart-7` | bright | darker versions | chat charts, 3:1 or more |
| `--shadow-1`, `--shadow-2` | black 45%, 35% | ink 18%, 14% | shadows (light leans on shadows, dark on glows) |

Contrast: text 4.5:1, large text and marks 3:1, in both themes, checked by
`tests/contrast_tokens.py`. Charts, the map and canvases re-read the tokens
on the `saber-theme-change` event, which also fires when the system setting
changes. Checked by `tests/browser/test_theme.py`.

## 20. Round 5 motion: curtain, people, end block, matrix (December 2026)

All values reuse sections 3 and 4; colours are tokens (section 19).

| Element | Movement | Values |
|---|---|---|
| Expandable sections (About 4, 5, 6 and 7) | the heading row is a button; the body opens and closes with `grid-template-rows` (decision A) | `--motion-base`, `--ease-out`; "+" becomes "−"; closed content is `inert` |
| Behind the curtain (About 1) | on click: the panel opens and its text fades in, like sections 6 and 7; closing collapses it. No curtains and no door drawings (removed at Saber's request, follow-up): the three doors are a plain numbered list, the locked one marked 🔒 and "403 Forbidden" | open/close `--motion-base` on `--ease-out`; text fade `--motion-base`. Content built on first open; README picture parts fade in `--motion-stagger` apart; the diagram's nodes light with the scroll. Reduced motion: no height animation, a fade over `--motion-fast` |
| Glass funnel (About 1, the PDF station; follow-up) | a glass funnel, slightly tilted (a fixed 3D view, not animated); tiny pages and letters pour in at the top, slide down the glass, and about 1 in 10 falls out at the bottom in `--un-blue`; under it a counter rolls from 0 to the live number of reports in the library, then reads "reports + live API data" | canvas 120×96px, at most 320 pieces, about 70 a second; pauses off screen and in a hidden tab. Counter: once, over `--motion-slow`, ease-out (never above the real number, which comes from /api/sources). Glass `--ds-glass-bg`/`--ds-glass-edge`/`--ds-gloss-hi`; pages `--data-2`, letters `--text-secondary`. Reduced motion: a still frame and the number at once |
| Number matrix (About 1, the thinking station; follow-up) | replaces the brain icon at the same 72px: dense columns of falling digits, a bright head and a fading trail | the Chat strip's engine (row above) in a denser mode: 9px columns, 10px rows, digits only; pauses off screen; `--matrix`; reduced motion: the still grid |
| Hero "117.8 million" | the number is text in `--text`, in Doto, never blue. Once the hero lets go, each dot becomes a tiny person; the people drift `--rise-sm` and fade, each at its own random moment, over 60% of a window of scroll; scrolling back brings them back | canvas, at most 700 people, paused off screen, `--ease-out`-like fade; reduced motion: the plain number |
| End block (Dashboard and About) | at 60% visible: "Want to know more?" types, then the note, about 45 characters a second; a caret blinks (`step-end`, section 4's exception) and goes at the end. The matcha is made in the same time: tray slides in, bowl rises, scoop and powder, water pours, the whisk zigzags, foam, steam; the tray is served toward the portrait with the end bubble's small overshoot (4 to 5px) | each step `--motion-base` or `--motion-slow`, placed as a share of the typing time; replays when scrolled away and back; reduced motion: the final frame (text in full, tea served, steam still). Colours `--m-*` |
| Chat thinking strip | columns of falling digits, years and country codes; bright head, fading trail | canvas 72px tall, at most 18 columns, about 28 frames a second, `--matrix` at low opacity; stops with the answer or a hidden tab; reduced motion: a still grid pulsing on the live dot's 1.6s rhythm |
| Streaming answers | the answer's words appear as they are written; the thinking label names the tool at work | plain text while streaming, then the finished answer (Markdown, chart, sources) replaces it; no new motion |

**To confirm with Saber:** the funnel's tilt (rotateX 14°, rotate −7°), its
pour rate (about 70 pieces a second, 1 in 10 out) and the tray's 5px overshoot
are new small values; the brief asked for "slightly tilted", "hundreds of tiny
pages" and "a tiny bounce". The curtain's sway is gone with the curtains.

## 21. Chat charts, charts first (December 2026)

Each answer's charts are drawn by `static/js/chat-charts.js` from specs the
server builds from the tools' own data (`chat_charts.py`). They arrive as
soon as their data does, above the answer's words. All values reuse sections
3, 4, 8 and 10; colours are tokens (section 19). Checked by
`tests/js/chat-charts.test.js` and `tests/test_two_lanes.py`.

| Element | Movement | Values |
|---|---|---|
| Chart card (stat, bar, line, stacked, share) | enters like the answer block (section 7): fades in and rises | opacity and `--rise-lg` over `--motion-base`, `--ease-out` |
| Bar, line, stacked | Chart.js draws in, once, when seen (the site's `drawWhenSeen`) | `--motion-slow`, `'easeOutQuint'` (section 4) |
| Share (100 dots) | the lit dots fade in as a diagonal wave from the top left | each dot `--motion-base` on `--ease-out`, **12ms** per diagonal step (pattern B, section 10) |
| Stat card | no movement of its own: the number is final when it appears | — |
| Placeholder | while a data or report tool runs, the site's skeleton bars hold the place; they go when the chart lands or the first words arrive | the skeleton's 1.6s pulse on `--ease-in-out` (section 3) |
| Reduced motion | every chart in its final state at once; Chart.js `animation: false`; the skeleton is a still grey bar | — |

**Colour.** Data marks use `--un-blue`, then the `--data-1`, `--data-2`,
`--data-3` ladder (`--chart-3` and `--chart-4` only past four series). Never
orange (section 1). The stat number and the lit dots are `--un-blue`; empty
dots are `--rule`. A provisional point on a line is hollow (`--panel` fill).

**To confirm with Saber:** the brief asked for a "shimmer" on the chart
placeholder. MOTION.md has no shimmer, so the placeholder uses the site's
existing skeleton pulse (opacity, 1.6s). A moving sweep would be a new motion.

## 22. Round 6: the navbar, the one-screen chat, calls to action (December 2026)

Every value below reuses sections 3 and 4; colours are tokens (sections 1 and 19).
Everything listed has a reduced-motion final state and causes no layout shift.

### The navbar (Part A)

| Element | Movement | Values |
|---|---|---|
| Bar | sticky at the top on every tab, `--nav-h` tall (56px; 52px at ≤640px), above the content, the side dots and the Journey, below modals | — |
| Hairline and shadow | fade in once the page has scrolled 8px, out at the top | opacity, `--motion-fast`, `--ease-out` |
| Active-tab underline | slides from the old tab to the new one and resizes to the label | transform only (`translateX` + `scaleX`), `--motion-fast`, `--ease-out` |
| Tab, "Ask the data" button | hover lifts the button by `--lift`; a press dips to 97% (decision G) | transform, `--motion-fast` |
| Reduced motion | the underline jumps to its place; no lift, no dip | — |

Offsets follow the bar: anchors use `scroll-margin-top: calc(var(--nav-h) + 16px)`;
the Journey stage sits at `top: var(--nav-h)` and centres in the space under the bar.

### The one-screen chat (Part E)

| Moment | Movement | Values |
|---|---|---|
| First message | the empty state fades out with a small rise | opacity and `−--rise-sm`, `--motion-fast`, `--ease-in-out` |
| | the composer glides from the column to the bottom dock | FLIP transform, `--motion-base`, `--ease-out` |
| Your question, the answer | enter as in section 7 (unchanged) | `--rise-sm` / `--rise-lg`, `--motion-base`, one `--motion-stagger` apart |
| Waiting | the matrix strip and the rotating thinking messages (sections 20 and 7) | unchanged |
| Copy, Retry | fade in on hover or keyboard focus; always shown on touch screens | opacity, `--motion-fast` |
| Jump to latest | fades in when the reader is not at the bottom | opacity, `--motion-fast` |
| New chat | the thread clears and the empty state fades back in with a small rise | opacity and `--rise-sm`, `--motion-base`, `--ease-out` |
| Thread edges | a fixed 20px fade at the top and bottom of the scrolling thread (a mask, not motion) | — |
| Reduced motion | every switch is instant; actions and the jump button simply appear | — |

Scrolling follows new words only when the reader is already at the bottom. The composer's
height changes with its text (1 to 6 lines); that is input, not animation, so it is not eased.

### Calls to action (Part F)

| Kind | Look | Hover / focus / press |
|---|---|---|
| Primary ("Ask the data", "Ask the UN's data →") | `--accent1` fill, `--on-accent` text, pill | lift by `--lift`, press 97%, focus ring in `--accent-text`; `--motion-fast` |
| Secondary ("Message me", chips) | outline in `--border`, pill | border and text turn `--accent-text`; lift, press 97% |
| Link ("Ask the chat about this →") | `--accent-text`, no underline at rest | underline; the arrow moves `--lift` to the right (transform, `--motion-fast`) |
| Follow-up chips | outline in `--accent-text` at 45%, text in `--accent-text` | border at full strength, faint tint |

All pass 4.5:1 for text in light and dark (`tests/browser/test_contrast_scan.py`, `test_ctas.py`).


## 23. Round 7: typewriter examples, the flight, the semicircular arrow (December 2026)

The foundation is unchanged: three durations, two easing curves, transform and
opacity only, a final state for reduced motion, scroll scenes that rewind.
Round 7 adds no new timing or curve; every value below is an existing token.

| Element | Movement | Values | Reduced motion |
|---|---|---|---|
| Chat: example questions in the empty composer | the **placeholder** text is typed, held, deleted, then the next question (five, in order, repeating). Controlled text updates, never a width animation; the composer's value is never touched and nothing is sent | a letter every `--motion-stagger` (70ms); hold 2s (the brief); delete at the site's 16ms letter rhythm (section 3); `--motion-fast` between questions | the first question, still |
| | pauses on hover or focus (showing the whole question), stops at the first message, starts again after New chat; screen readers get the whole question once, as the composer's description | — | — |
| Chat: example cards, theme chips | hover lifts by `--lift`, press 97% (decision G) | `--motion-fast`, `--ease-out` | no lift, no dip |
| About 1: the flight | one plane flies one curved route, Question → UN Data → Answer, **once**, the first time the figure is 60% on screen; each stop's halo fades in as the plane reaches it. The route and the labels never move | plane: `transform` along the path, `--motion-slow` on `--ease-in-out` (solved exactly as cubic-bezier(0.42, 0, 0.58, 1)); halos: opacity over `--motion-fast` | landed, every stop lit |
| Explore Data intro: the arrow to the portrait ("more than six years") | replaces round 6's looped, self-drawing, blinking arrow. One **semicircular arc** in the left margin, a simple arrowhead pointing at the head. The arc fades in; a small dot travels it once, then rests at the tip. No stroke animation, no loop. Drawn only where a true semicircle fits the margin (about 1440px and wider); it never crosses text, chips or the face | arc: opacity over `--motion-base`, `--ease-out`; dot: `transform` along the arc over `--motion-slow`, `--ease-in-out` | the arc and head, still; no dot |
| Sources tab | none of its own: results appear at once; the detail panel is the site's modal | — | — |

**Scene lengths (section 17).** The four Dashboard scenes that hold their stage
while they play (the timeline, the food plate, the weapons pile, the Sahel map)
keep their scrubbing, but their extra scroll is shorter, so each takes about
160vh in all instead of 225–311vh: timeline `--pin: 82svh`, the others `90svh`.
The Journey is still the only pinned scene on About. Chapter 4's 4.4 million
and 3% now sit side by side (half-width cards), which halves the 3% tents scene.

## 24. Round 8: About in two views, the workflow diagram, no answer avatar (December 2026)

No new duration, curve, distance or colour: every value below is an existing token
(sections 3, 4 and 22). Everything has a reduced-motion final state.

| Element | Movement | Values | Reduced motion |
|---|---|---|---|
| About: the two tabs ("About the Project", "About Me"), under the shared header | hover lifts the card by `--lift`; the active outline (`--accent-dynamic`, with the cards' `--glow-color` shadow) is its own layer whose **opacity** changes, like the bento hover glow (section 12); press 97% (decision G) | `--motion-fast`, `--ease-out` | no lift, no dip; the outline simply shows |
| About: switching view | the new view appears at once and its content fades up `--rise-sm`, like a tab change (section 3's "the new tab appears at once"); the old view is hidden at once, so the two never overlap and nothing below jumps | `--motion-base`, `--ease-out` | instant |
| About the Project: "The same trip, as the code sees it" | now HTML, not a fixed-width SVG: a centred row of five equal nodes joined by arrows; a centred column on phones (≤ 760px). Each node and arrow lights as the diagram scrolls through the window (the round 5 behaviour): a blue outline layer and a blue copy of the arrow fade in. The old stroke and fill colour transitions are gone, so only opacity changes | `--un-blue`; opacity over `--motion-fast`, `--ease-out`; lit by p = 0.35 (section 15's scene) | every node and arrow lit |
| My Journey (renamed from "The journey"), in About Me | unchanged (section 18). Under reduced motion the final frame is drawn again as soon as the map has a size, so it is complete when About Me (or the About tab) was hidden at load | — | the whole route, every place lit |
| Chat: the answer | the small portrait beside each answer is gone. The status line says the work is happening: the label, the thinking dots (1.1s, section 3) and the matrix strip (section 20), unchanged | — | as section 8 |

The side dots show only the sections of the view on screen. `#about` opens About the
Project and `#about-me` opens About Me; back and forward move between them, and leaving
About and coming back keeps the view that was open.
