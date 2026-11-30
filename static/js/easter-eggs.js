// ===================== Playful micro-interactions =====================
// Small, tasteful asides layered on top of Chat and Dashboard. Every joke
// here is about the interface, waiting for data, chart categories, sources,
// or Saber's own effort building this prototype - never about the
// humanitarian subjects the data describes. None of this ever interrupts
// retrieval, modifies chart data, blocks a source link from opening, changes
// copied text, or hides application content - each hook below only ever
// adds a transient, dismissible aside next to what's already there.
//
// Loaded early (right after Chart.js, before the inline script and
// dashboard.js) so the chart-legend hook is installed before the first
// chart is built - see the loader comment in index.html. Everything in
// this file is deliberately self-contained (its own escapeHtml/reduced-
// motion helpers) rather than depending on globals the later inline
// script defines, since this file runs before that script has executed.

(function () {
  'use strict';

  function eggReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // Reused verbatim from the site's one existing feedback mailto - never
  // built from a template that could interpolate the visitor's question,
  // selection, session id or any other visitor data.
  var FEEDBACK_MAILTO = 'mailto:saibo.mj@outlook.com?subject=Possible%20data%20issue%20on%20the%20UN%20data%20explorer';

  // ---------------- Priority (highest first) ----------------
  // 1. critical error / honest-unavailable states
  // 2. portrait lights-out recovery
  // 3. long response check-in (handled inline in Chat's own status area,
  //    not through this toast - but still guards the toast below)
  // 4. source appreciation
  // 5. copy reaction
  // 6. chart-category reaction
  var PRIORITY = { SOURCE_APPRECIATION: 4, COPY_REACTION: 5, CHART_REACTION: 6 };

  function higherPriorityBlockActive() {
    // Tier 2: portrait lights-out recovery overlay currently showing.
    var bubble = document.getElementById('lightsOutBubble');
    if (bubble && bubble.classList.contains('lights-out-visible')) return true;
    // Tier 1/3: a Chat request is still pending, already past its 8s
    // check-in, or has just failed - none of that may be obscured or
    // competed with by a playful toast.
    if (document.querySelector('.turn-status .thinking-status.error')) return true;
    if (document.querySelector('.turn-status .thinking-status:not(.ready)')) return true;
    return false;
  }

  // ---------------- Shared toast component ----------------
  var activeEggEl = null;
  var activeEggPriority = Infinity;
  var activeEggCleanup = null;
  var eggPositionRaf = null;

  function dismissEasterEgg() {
    if (!activeEggEl) return;
    var el = activeEggEl;
    activeEggEl = null;
    activeEggPriority = Infinity;
    if (activeEggCleanup) { activeEggCleanup(); activeEggCleanup = null; }
    if (eggReducedMotion()) { el.remove(); return; }
    el.classList.remove('egg-toast-visible');
    setTimeout(function () { el.remove(); }, 220);
  }

  function positionEggToast(el, anchorEl) {
    if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function' || !document.contains(anchorEl)) {
      el.style.left = '16px'; el.style.bottom = '16px'; el.style.top = 'auto';
      return;
    }
    var rect = anchorEl.getBoundingClientRect();
    var toastRect = el.getBoundingClientRect();
    var width = toastRect.width || 280;
    var height = toastRect.height || 90;
    var placeBelow = rect.top < height + 20; // not enough room above - place below instead, but never over the control
    var top = placeBelow ? rect.bottom + 10 : rect.top - height - 10;
    top = Math.max(8, Math.min(top, window.innerHeight - height - 8));
    var left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    el.style.bottom = 'auto';
    el.style.top = top + 'px';
    el.style.left = left + 'px';
  }

  function scheduleEggReposition(el, anchorEl) {
    if (eggPositionRaf != null) return;
    eggPositionRaf = requestAnimationFrame(function () {
      eggPositionRaf = null;
      if (activeEggEl === el) positionEggToast(el, anchorEl);
    });
  }

  // Returns true if shown, false if discarded (equal-or-lower priority than
  // whatever is already visible - discarded outright rather than queued, so
  // an old low-priority message can never suddenly reappear later and stack
  // with something new).
  function showEasterEgg(opts) {
    var priority = opts.priority;
    var text = opts.text;
    var anchorEl = opts.anchorEl || null;
    var feedbackLabel = opts.feedbackLabel || null;
    var autoHideMs = opts.autoHideMs || 6000;

    if (higherPriorityBlockActive()) return false;
    if (activeEggEl) {
      if (priority >= activeEggPriority) return false;
      dismissEasterEgg();
    }

    var el = document.createElement('div');
    el.className = 'egg-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');

    var textEl = document.createElement('div');
    textEl.className = 'egg-toast-text';
    textEl.textContent = text;
    el.appendChild(textEl);

    var actions = document.createElement('div');
    actions.className = 'egg-toast-actions';

    if (feedbackLabel) {
      var a = document.createElement('a');
      a.className = 'egg-toast-feedback';
      a.href = FEEDBACK_MAILTO;
      a.textContent = feedbackLabel;
      actions.appendChild(a);
    } else {
      actions.appendChild(document.createElement('span'));
    }

    var dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'egg-toast-dismiss';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.setAttribute('aria-label', 'Dismiss this message');
    dismissBtn.addEventListener('click', dismissEasterEgg);
    actions.appendChild(dismissBtn);
    el.appendChild(actions);

    document.body.appendChild(el);
    positionEggToast(el, anchorEl);

    var reduced = eggReducedMotion();
    // Force the initial (opacity:0) state to paint before adding the
    // visible class, so the transition actually runs for non-reduced-motion
    // visitors instead of being coalesced into a single style recalc.
    void el.offsetWidth;
    el.classList.add(reduced ? 'egg-toast-instant' : 'egg-toast-visible');

    var revealDismissTimer = setTimeout(function () {
      dismissBtn.classList.add('egg-toast-dismiss-ready');
    }, 4000);
    var autoHideTimer = autoHideMs ? setTimeout(dismissEasterEgg, autoHideMs) : null;

    function onKeydown(e) { if (e.key === 'Escape') { e.preventDefault(); dismissEasterEgg(); } }
    function onReposition() { scheduleEggReposition(el, anchorEl); }
    document.addEventListener('keydown', onKeydown, true);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);

    activeEggEl = el;
    activeEggPriority = priority;
    activeEggCleanup = function () {
      clearTimeout(revealDismissTimer);
      if (autoHideTimer) clearTimeout(autoHideTimer);
      if (eggPositionRaf != null) { cancelAnimationFrame(eggPositionRaf); eggPositionRaf = null; }
      document.removeEventListener('keydown', onKeydown, true);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
    return true;
  }

  // ---------------- Chart-category reaction ----------------
  // Six lines that must rotate in a fixed, deterministic order (never
  // Math.random) plus one fallback line kept available for charts that
  // cannot be tracked with a stable per-chart key.
  var CHART_REACTION_LINES = [
    'Sorry, I was just about to take a suspiciously well-timed break. All right, back to work.',
    'I had one foot out of the chart, but the category is back. Recalculating.',
    'The legend thought its shift was over. Apparently we are doing one more round.',
    'I had just put the kettle on. Fine, one more category.',
    'The category has returned from administrative leave. Updating the chart.',
    'I was two clicks away from a break. You win. Back to the data.'
  ];
  var CHART_REACTION_FALLBACK = 'The categories have requested more stable working conditions.';
  var CHART_REACTION_THRESHOLD = 4;
  var CHART_REACTION_WINDOW_MS = 5000;
  var CHART_REACTION_COOLDOWN_MS = 45000;

  var chartReactionIndex = {}; // chartKey -> next line index into CHART_REACTION_LINES
  var chartActivationTimestamps = {}; // chartKey -> [ms,...]
  var chartReactionCooldownUntil = {}; // chartKey -> ms

  function nextChartReactionLine(key) {
    if (!key) return CHART_REACTION_FALLBACK;
    var idx = chartReactionIndex[key] || 0;
    chartReactionIndex[key] = (idx + 1) % CHART_REACTION_LINES.length;
    return CHART_REACTION_LINES[idx];
  }

  function chartKeyFor(chart) {
    return (chart && chart.canvas && chart.canvas.id) ? chart.canvas.id : null;
  }

  function triggerChartReaction(chart, key) {
    var canvas = chart && chart.canvas;
    if (!eggReducedMotion() && canvas) {
      canvas.classList.remove('chart-legend-shake');
      void canvas.offsetWidth; // restart the animation cleanly if it somehow re-fires
      canvas.classList.add('chart-legend-shake');
      var clearShake = function () { canvas.classList.remove('chart-legend-shake'); };
      canvas.addEventListener('animationend', clearShake, { once: true });
      setTimeout(clearShake, 320); // fallback cleanup if animationend never fires
    }
    showEasterEgg({
      priority: PRIORITY.CHART_REACTION,
      text: nextChartReactionLine(key),
      anchorEl: canvas,
      autoHideMs: 6000
    });
  }

  function onChartLegendToggle(chart) {
    var key = chartKeyFor(chart);
    var now = Date.now();
    var cooldownUntil = chartReactionCooldownUntil[key] || 0;
    if (now < cooldownUntil) return;
    var stamps = (chartActivationTimestamps[key] || []).filter(function (t) { return now - t <= CHART_REACTION_WINDOW_MS; });
    stamps.push(now);
    chartActivationTimestamps[key] = stamps;
    if (stamps.length < CHART_REACTION_THRESHOLD) return;
    chartActivationTimestamps[key] = [];
    chartReactionCooldownUntil[key] = now + CHART_REACTION_COOLDOWN_MS;
    triggerChartReaction(chart, key);
  }

  function installChartLegendReactionHook() {
    if (typeof Chart === 'undefined' || !Chart.defaults || !Chart.defaults.plugins || !Chart.defaults.plugins.legend) return;
    var legendDefaults = Chart.defaults.plugins.legend;
    var original = legendDefaults.onClick;
    legendDefaults.onClick = function (e, legendItem, legend) {
      // The chart's own selected categories, its data and its animation are
      // never touched here - the real toggle still happens exactly as
      // before via the original handler; this only ever counts the event
      // afterwards and, rarely, shows a message next to it.
      if (typeof original === 'function') original.call(this, e, legendItem, legend);
      onChartLegendToggle(legend.chart);
    };
  }
  installChartLegendReactionHook();

  // ---------------- Source appreciation ----------------
  var OFFICIAL_SOURCE_DOMAINS = [
    'un.org', 'data.un.org', 'unhcr.org', 'data.unhcr.org', 'help.unhcr.org',
    'refworld.org', 'unops.org', 'content.unops.org', 'data.unops.org',
    'ungm.org', 'iatistandard.org', 'iatiregistry.org', 'unocha.org',
    'reliefweb.int', 'unrwa.org'
  ];
  var SOURCE_APPRECIATION_TEXT = "Oh, a person of culture. I did my best to trace every figure to the correct official report, repository or dataset. If you spot anything that looks wrong, please let me know. I'm always trying to make this project clearer, more accurate and more useful.";
  var sourceAppreciationShown = false;

  function isOfficialSourceHref(href) {
    try {
      var u = new URL(href, window.location.href);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
      var host = u.hostname.toLowerCase();
      return OFFICIAL_SOURCE_DOMAINS.some(function (d) { return host === d || host.slice(-(d.length + 1)) === ('.' + d); });
    } catch (e) {
      return false;
    }
  }

  function triggerSourceAppreciation(controlEl) {
    if (sourceAppreciationShown) return;
    // Only latch the once-per-visit flag if the toast actually appeared -
    // an attempt postponed by a higher-priority state (a pending request,
    // an error) must not permanently burn the one showing this visit gets.
    var shown = showEasterEgg({
      priority: PRIORITY.SOURCE_APPRECIATION,
      text: SOURCE_APPRECIATION_TEXT,
      anchorEl: controlEl,
      feedbackLabel: 'Flag a source or data issue',
      autoHideMs: 7000
    });
    if (shown) sourceAppreciationShown = true;
  }

  document.addEventListener('click', function (e) {
    var browseBtn = e.target.closest && e.target.closest('.browse-sources-btn');
    if (browseBtn) { triggerSourceAppreciation(browseBtn); return; }
    var link = e.target.closest && e.target.closest('a[href]');
    // Never delays or prevents the source from opening - this only ever
    // reads the click, it never calls preventDefault/stopPropagation.
    if (link && isOfficialSourceHref(link.href)) triggerSourceAppreciation(link);
  }, true);

  // ---------------- Copy reaction ----------------
  var COPY_REACTION_TEXT = 'That looks like a serious copy. I hope it earned the clipboard space. If it was not useful, or if something looks wrong, please flag it. I\'m always trying to make this site clearer, more accurate and more useful.';
  var COPY_REACTION_MIN_CHARS = 160;
  var copyReactionShown = false;

  // Eligible: assistant answers/source explanations in Chat, and
  // methodology/description text on the Dashboard. Explicitly NOT the
  // question input, email addresses, URLs, code examples, navigation, About
  // text, or form controls - scoped by container ancestry, not by a broad
  // class shared with excluded areas (several of these class names, like
  // .xsection-body, are reused by About too, so the tab panel is always
  // checked as well).
  function isEligibleCopyNode(node) {
    var el = node && node.nodeType === 3 ? node.parentElement : node;
    if (!el || typeof el.closest !== 'function') return false;
    if (el.closest('#question, input, textarea, select, button, code, pre, nav, .tab-nav, a[href^="mailto:"], .answer-links')) return false;
    if (el.closest('#tab-chat .turn-content')) return true;
    if (el.closest('#tab-dashboard .methodology-note, #tab-dashboard .section-sub, #tab-dashboard .viz-summary, #tab-dashboard .xsection-body')) return true;
    return false;
  }

  document.addEventListener('copy', function () {
    if (copyReactionShown) return;
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed) return;
    var text = sel.toString();
    if (text.trim().length < COPY_REACTION_MIN_CHARS) return;
    if (!isEligibleCopyNode(sel.anchorNode)) return;
    // Only the browser's own Selection is read here - the system clipboard
    // is never read, and nothing is ever written back into it.
    var anchorEl = sel.anchorNode && (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode);
    var shown = showEasterEgg({
      priority: PRIORITY.COPY_REACTION,
      text: COPY_REACTION_TEXT,
      anchorEl: anchorEl,
      feedbackLabel: 'Flag something that could be better',
      autoHideMs: 6500
    });
    if (shown) copyReactionShown = true;
  });

  window.EasterEgg = {
    show: showEasterEgg,
    dismiss: dismissEasterEgg,
    higherPriorityBlockActive: higherPriorityBlockActive
  };
})();
