// ===================== Dashboard motion: progressive enhancement only =====================
// Everything in this file is optional. static/js/dashboard.js renders every
// Dashboard section first, with plain, ordinary, already-final text, and has
// zero dependency on anything here. This file loads AFTER dashboard.js and
// only starts once dashboard.js signals "dashboard:rendered" (or, if this
// script finishes loading later than that signal, by checking
// window.__dashboardRendered directly - see the bottom of this file).
//
// If this file 404s, is blocked by an extension, throws during load, or any
// function in it throws at runtime, every Dashboard number and card is
// already fully visible with its exact final value - nothing here can ever
// make data disappear. Every entry point below is wrapped so a failure in
// one enhancement (say, a broken selector) can't take down another.

// ============ Number count-up animation ============
// A number animates from zero up to its real value the moment ITS OWN
// element enters the viewport - never on page load, script init, tab
// switch, an unrelated accordion opening, or because some other number
// happened to cross into view. It rises quickly, settles gently and lands
// exactly on the value dashboard.js already rendered - never above it, not
// even for one frame (MOTION.md rule 4). Runs once per page visit -
// re-entering the viewport never restarts it.
//
// dashboard.js never bakes a data-countup attribute into its markup (see
// the previous architecture's coupling problem) - this file discovers
// which already-rendered elements are legitimate headline metrics via a
// curated selector allowlist (never rank tags, dates, source names, prose,
// or chart tick labels), derives the animated value straight from the
// visible text so it can never drift out of sync, and only then sets
// data-countup/data-countup-stagger itself.
const COUNTUP_STATES = new WeakMap();

// Motion tokens from MOTION.md, read from the stylesheet so this file never
// retypes them. motionMs is defined in index.html's inline script; the
// fallbacks only apply if it is somehow missing.
function motionToken(token, fallback) {
  return (typeof motionMs === 'function') ? motionMs(token, fallback) : fallback;
}
function easeOutToken() {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.22, 1, 0.36, 1)';
  } catch (e) { return 'cubic-bezier(0.22, 1, 0.36, 1)'; }
}
function riseLargePx() {
  try {
    const n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rise-lg'));
    return isFinite(n) ? n : 18;
  } catch (e) { return 18; }
}

// Selectors are scoped to the exact containers/classes that hold a genuine
// quantitative headline value - mirrors the class names dashboard.js
// actually renders for each section.
const COUNTUP_TARGET_SELECTORS = [
  // The UNHCR story renders its headline figures as .us-big; the exact
  // final text is already in the DOM before this file runs, so a missing
  // match here only means "not animated", never "not shown".
  '#summaryCards .us-big',
  '#additionalIndicators .us-big',
  '#summaryCards .big-number',
  '#unhcrKeyIndicators .stat-value',
  '#additionalIndicators .stat-value',
  '#unopsKeyIndicators .stat-value',
  '#globalLocalContent .stat-value',
  '#globalLocalContent .counter-pill strong',
  '#featuredProjectContent .pv',
  '#topOriginGrid .country-value',
  '#topHostingGrid .country-value',
  '#returnedVideoGrid .big-number',
  '#returnedVideoGrid .returned-split-compact strong',
  '#returnedDetailContent .counter-pill strong',
];

function parseCountupFormat(displayText) {
  const m = displayText.trim().match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  return { prefix: m[1], numberText: m[2], suffix: m[3], decimals: (m[2].split('.')[1] || '').length };
}
function formatCountupFrame(value, shape) {
  const rounded = shape.decimals > 0 ? value.toFixed(shape.decimals) : Math.round(value).toLocaleString();
  return `${shape.prefix}${rounded}${shape.suffix}`;
}
// Pulls the leading number out of an already-formatted display string (e.g.
// "117.8M" -> "117.8", "1,100+" -> "1100", "$2.7B" -> "2.7"). Returns null
// for text with no leading number (an unavailable/placeholder value, or an
// element this file should never have matched), which callers must never
// animate.
function countupValueFromDisplay(display) {
  const m = String(display).match(/-?[\d,]+(?:\.\d+)?/);
  return m ? m[0].replace(/,/g, '') : null;
}

// Accepts an optional completion callback - the shared observer below uses
// it to flip an element's state to "done" only once the animation has
// actually finished landing on the exact final text, not when it starts.
// A safety timeout also force-restores the exact final text if a frame
// callback is ever starved past ~2 seconds (a backgrounded tab, a slow
// device) - the number must never be left mid-animation indefinitely.
function runCountup(el, onComplete) {
  const finalText = el.dataset.countupFinalText || el.textContent;
  const finalValue = parseFloat((el.dataset.countup || '').replace(/,/g, ''));
  const shape = parseCountupFormat(finalText);
  if (!shape || !isFinite(finalValue)) { el.textContent = finalText; if (onComplete) onComplete(); return; } // unparseable/missing value - never invent a number, never animate

  // Monotonic ease-out, deliberately with no overshoot. An overshoot would
  // briefly render a number HIGHER than the one UNHCR published (a 68.7M
  // figure would pass through ~70.1M on its way back down), which on a page
  // whose whole premise is source integrity is not a flourish worth having.
  // The value only ever rises toward its official figure and stops there.
  const duration = motionToken('--motion-slow', 900);
  const start = performance.now();
  let rafId = null;
  const safetyTimeout = window.setTimeout(() => {
    if (rafId != null) cancelAnimationFrame(rafId);
    el.textContent = finalText;
    if (onComplete) onComplete();
  }, 2000);
  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    // Quintic ease-out: the same curve as --ease-out, cubic-bezier(0.22, 1,
    // 0.36, 1), which is the CSS version of easeOutQuint. Quick start,
    // gentle settle, never above the final value.
    const value = finalValue * (1 - Math.pow(1 - t, 5));
    el.textContent = formatCountupFrame(value, shape);
    if (t < 1) {
      rafId = requestAnimationFrame(frame);
    } else {
      window.clearTimeout(safetyTimeout);
      el.textContent = finalText; // land on the exact official text - no floating point drift
      if (onComplete) onComplete();
    }
  }
  rafId = requestAnimationFrame(frame);
}

// A number "meaningfully" inside the viewport, not merely brushing an edge
// - and low enough (0.25, not 0.5) that a tall card can still trigger on a
// short mobile viewport where it may never reach 50% visible. Constructed
// lazily inside initCountupEnhancements (never at module top level), and
// entirely optional - if the constructor throws or is unavailable, every
// number simply keeps showing its already-rendered final text.
let countupObserver = null;

function handleCountupEntries(entries) {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;

    const element = entry.target;
    const state = COUNTUP_STATES.get(element);

    if (state !== 'waiting') {
      if (countupObserver) countupObserver.unobserve(element);
      return;
    }

    if (countupObserver) countupObserver.unobserve(element);
    COUNTUP_STATES.set(element, 'scheduled');
    element.dataset.countupState = 'scheduled';

    // A small stagger (see data-countup-stagger, set per element below from
    // its position within its own rendered group) so several numbers
    // entering together cascade instead of firing in the same frame -
    // always clamped to a subtle ceiling regardless of what was requested.
    const delay = Math.min(200, Math.max(0, Number(element.dataset.countupStagger) || 0));

    window.setTimeout(() => {
      if (COUNTUP_STATES.get(element) !== 'scheduled') return; // re-rendered/removed before the delay elapsed

      COUNTUP_STATES.set(element, 'running');
      element.dataset.countupState = 'running';
      element.dataset.countupStartedAt = String(performance.now());

      runCountup(element, () => {
        COUNTUP_STATES.set(element, 'done');
        element.dataset.countupState = 'done';
      });
    }, delay);
  });
}

// Discovers every element matching COUNTUP_TARGET_SELECTORS within `root`,
// derives its animated value from the text dashboard.js already rendered,
// and registers it - this never itself starts an animation. It records the
// exact final text, exposes that text to assistive tech immediately
// (intermediate frames are never announced - aria-live stays "off"), marks
// the element "waiting", and starts observing. Already-registered elements
// (identified by their own countupState) are skipped, so calling this
// again is always safe and never restarts anything.
function discoverAndRegisterCountupTargets(root) {
  const scope = root || document;
  let matches = [];
  try {
    COUNTUP_TARGET_SELECTORS.forEach(sel => {
      scope.querySelectorAll(sel).forEach((el, idx) => matches.push({ el, idx }));
    });
  } catch (e) {
    console.warn('Dashboard motion: count-up discovery failed, values stay static:', e);
    return;
  }

  matches.forEach(({ el, idx }) => {
    if (el.dataset.countupState) return; // already registered this page visit

    const value = countupValueFromDisplay(el.textContent);
    if (value === null) return; // not a parseable quantitative value - never animate, never invent one

    el.dataset.countup = value;
    el.dataset.countupStagger = String((idx % 3) * motionToken('--motion-stagger', 70)); // 0/70/140ms within a visible group, restarting every 3rd item
    el.dataset.countupFinalText = el.textContent;
    el.setAttribute('aria-label', el.textContent);
    el.setAttribute('aria-live', 'off');

    if (PREFERS_REDUCED_MOTION || !countupObserver) {
      // Exact final value only - no timer, no stagger, no requestAnimationFrame.
      el.dataset.countupState = 'done';
      COUNTUP_STATES.set(el, 'done');
      return;
    }

    el.dataset.countupState = 'waiting';
    COUNTUP_STATES.set(el, 'waiting');
    countupObserver.observe(el);
  });
}

function initCountupEnhancement() {
  try {
    if (!PREFERS_REDUCED_MOTION && typeof IntersectionObserver === 'function') {
      countupObserver = new IntersectionObserver(handleCountupEntries, {
        threshold: 0.25,
        rootMargin: '0px 0px -12% 0px',
      });
    }
  } catch (e) {
    console.warn('Dashboard motion: IntersectionObserver unavailable, count-up values stay static:', e);
    countupObserver = null;
  }
  discoverAndRegisterCountupTargets(document);
}

// ============ Card reveal ============
// Cards fade up --rise-lg and from scale(0.985) over --motion-base as they
// come into view, 0/70/140ms apart, once (MOTION.md section 3).
//
// They now wait invisibly (data-card-pending, hidden by CSS) instead of
// sitting visible until 20% of a card was on screen and then snapping to
// transparent to fade back in - which made every card pop as it arrived,
// whether by scrolling or by opening the panel it sits in. The UNHCR story
// already worked this way; cards now match it.
//
// Safety, as before: the mark is only added once the watcher exists, and
// never under reduced motion, so if anything here fails nothing is hidden
// (MOTION.md rule 5). Cards that came in with the first screen
// (page-reveal.js) are never marked.
//
// The UNHCR story sections (#summaryCards, #unhcrKeyIndicators,
// #additionalIndicators, #unhcrVizGrid) used to be listed here, but since
// the story redesign they hold .us-block articles, which the story reveals
// itself (unhcr-story.js).
const CARD_REVEAL_SELECTOR = [
  '#unopsKeyIndicators > .stat-tile',
  '#topOriginGrid > .country-card',
  '#topHostingGrid > .country-card',
  '#unopsVizGrid > .viz-card',
  '#returnedVideoGrid > .returned-card',
  '#returnedVideoGrid > .video-card',
  '#connectorPanel > .connector-card',
].join(', ');
const CARD_REVEAL_CONTAINERS = ['#unopsKeyIndicators', '#topOriginGrid', '#topHostingGrid',
  '#unopsVizGrid', '#returnedVideoGrid', '#connectorPanel'];
const CARD_REVEAL_STATES = new WeakSet();   // cards already revealed
const CARD_SEEN_CONTAINERS = new WeakSet(); // sections a visitor has already seen
let cardRevealObserver = null;

function revealCard(el, index) {
  if (CARD_REVEAL_STATES.has(el)) return;
  CARD_REVEAL_STATES.add(el);
  if (el.parentElement) CARD_SEEN_CONTAINERS.add(el.parentElement);
  el.removeAttribute('data-card-pending');
  if (typeof el.animate !== 'function') return; // no Web Animations API - the card simply appears
  const delay = (index % 3) * motionToken('--motion-stagger', 70); // 0, 70, 140ms, restarting every 3rd card
  try {
    el.animate(
      [
        { opacity: 0, transform: `translateY(${riseLargePx()}px) scale(0.985)` },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: motionToken('--motion-base', 520), delay, easing: easeOutToken(), fill: 'backwards' },
    );
  } catch (e) {
    // The mark is already gone, so the card is visible.
  }
}

function watchCard(el) {
  if (!cardRevealObserver || CARD_REVEAL_STATES.has(el) || el.hasAttribute('data-card-pending')) return;
  if (el.closest('[data-page-revealed]')) return; // came in with the first screen (page-reveal.js)
  el.setAttribute('data-card-pending', '');
  cardRevealObserver.observe(el);
}

function initCardRevealEnhancement() {
  if (PREFERS_REDUCED_MOTION) return; // final state only, no motion at all
  try {
    cardRevealObserver = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        cardRevealObserver.unobserve(entry.target);
        revealCard(entry.target, n++);
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
  } catch (e) {
    console.warn('Dashboard motion: card reveal observer unavailable, cards stay statically visible:', e);
    cardRevealObserver = null;
    return;
  }
  document.querySelectorAll(CARD_REVEAL_SELECTOR).forEach(watchCard);

  // Cards that arrive later join the reveal if their section hasn't been
  // seen yet - the connector cards start as "Loading..." placeholders and
  // are replaced when the live status loads. In a section already seen,
  // new cards simply appear: a refresh never replays an entrance.
  CARD_REVEAL_CONTAINERS.forEach((sel) => {
    const box = document.querySelector(sel);
    if (!box || typeof MutationObserver !== 'function') return;
    new MutationObserver((records) => {
      const seen = CARD_SEEN_CONTAINERS.has(box);
      // Real content replacing a loading placeholder in view: fade it in,
      // while loading-states.js fades the placeholder out (batch 6f).
      const replacingPlaceholder = records.some((r) => Array.from(r.removedNodes).some((n) =>
        n.nodeType === 1 && (n.classList.contains('skeleton') || (n.querySelector && n.querySelector('.skeleton')))));
      records.forEach((r) => r.addedNodes.forEach((node) => {
        if (node.nodeType !== 1 || !node.matches(CARD_REVEAL_SELECTOR)) return;
        if (!seen) { watchCard(node); return; }
        if (replacingPlaceholder && typeof node.animate === 'function') {
          try { node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motionToken('--motion-base', 520), easing: easeOutToken() }); } catch (e) { /* appears as before */ }
        }
      }));
    }).observe(box, { childList: true });
  });
}

// ============ Map layers fade in when the map is seen ============
// Called by dashboard.js each time it adds the map's layers (on load, and
// when the visitor picks another category). The markers fade in -
// opacity only, since moving them would misplace geography for a moment -
// UNOPS first, UNHCR one --motion-stagger later, over --motion-base. If the
// map is not on screen yet, the markers wait invisibly until it is, so the
// fade is actually seen. Without an IntersectionObserver they are simply
// shown. Under reduced motion: one plain fade over --motion-fast.
let mapRevealObserver = null;
function revealMapLayers(layers) {
  try {
    const groups = (layers || []).filter(Boolean).map((layer) => {
      const els = [];
      layer.eachLayer((m) => { const el = m.getElement && m.getElement(); if (el) els.push(el); });
      return els;
    });
    const duration = PREFERS_REDUCED_MOTION ? motionToken('--motion-fast', 160) : motionToken('--motion-base', 520);
    const step = PREFERS_REDUCED_MOTION ? 0 : motionToken('--motion-stagger', 70);
    const run = () => groups.forEach((els, i) => els.forEach((el) => {
      el.style.opacity = '';
      if (typeof el.animate !== 'function') return;
      try { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration, delay: i * step, easing: easeOutToken(), fill: 'backwards' }); } catch (e) { /* stays visible */ }
    }));
    if (mapRevealObserver) { mapRevealObserver.disconnect(); mapRevealObserver = null; }
    const map = document.getElementById('leafletMap');
    if (!map || typeof IntersectionObserver !== 'function') { run(); return; }
    groups.forEach((els) => els.forEach((el) => { el.style.opacity = '0'; }));
    mapRevealObserver = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      mapRevealObserver.disconnect(); mapRevealObserver = null;
      run();
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
    mapRevealObserver.observe(map);
  } catch (e) {
    console.warn('Dashboard motion: map fade skipped, markers shown as drawn:', e);
    (layers || []).filter(Boolean).forEach((layer) => layer.eachLayer((m) => { const el = m.getElement && m.getElement(); if (el) el.style.opacity = ''; }));
  }
}

// ============ "Show the numbers" tables open gently ============
// The Dashboard's <details> value tables open instantly by default; their
// contents now fade up --rise-sm over --motion-base as they open. Closing
// stays instant - delaying a close would only get in the way. None of these
// starts open, so this never fires on its own at load.
function initDisclosureFade() {
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.open || !d.closest('#tab-dashboard')) return;
    const rise = PREFERS_REDUCED_MOTION ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rise-sm')) || 6;
    const frames = rise
      ? [{ opacity: 0, transform: `translateY(${rise}px)` }, { opacity: 1, transform: 'translateY(0)' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    const duration = PREFERS_REDUCED_MOTION ? motionToken('--motion-fast', 160) : motionToken('--motion-base', 520);
    Array.from(d.children).filter((c) => c.tagName !== 'SUMMARY').forEach((c) => {
      if (typeof c.animate !== 'function') return;
      try { c.animate(frames, { duration, easing: easeOutToken() }); } catch (err) { /* opens as before */ }
    });
  }, true); // toggle does not bubble, so listen on the way down
}

// ============ Entry point ============
// Wrapped independently so a failure in one enhancement never blocks the
// other, and never touches anything dashboard.js already rendered.
function initDashboardMotion() {
  try { initCountupEnhancement(); } catch (e) { console.warn('Dashboard motion: count-up enhancement failed to initialize, values stay static:', e); }
  try { initCardRevealEnhancement(); } catch (e) { console.warn('Dashboard motion: card reveal enhancement failed to initialize, cards stay statically visible:', e); }
  try { initDisclosureFade(); } catch (e) { console.warn('Dashboard motion: table fade unavailable, tables open as before:', e); }
}

// dashboard.js sets window.__dashboardRendered AND dispatches
// "dashboard:rendered" synchronously, in that order, once every section has
// rendered. Classic <script> tags execute strictly in source order, so by
// the time THIS script runs (loaded after dashboard.js) the flag is already
// true - checking it directly (rather than only listening for the event)
// means this never misses the signal regardless of exact load timing.
if (window.__dashboardRendered) {
  initDashboardMotion();
} else {
  document.addEventListener('dashboard:rendered', initDashboardMotion, { once: true });
}
