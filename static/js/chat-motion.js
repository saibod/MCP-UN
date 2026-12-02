// ===================== Chat motion =====================
// Entrances for everything the Chat tab adds while it is open, following
// MOTION.md section 7:
//
//   your question             fades up --rise-sm over --motion-base
//   the answer box, with      the same, one --motion-stagger later
//   "Thinking..." inside
//   still waiting (8s note)   fades up --rise-sm, instead of popping in
//   the answer                fades up --rise-lg over --motion-base
//   "Answer ready" / error    fades in where it is, without moving
//   a new "Recently asked"    fades up --rise-sm, timed to its typewriter
//   row                       (220ms apart: decision F)
//   a changed topic ranking   fades in over --motion-base
//   switching data source     the panel shown fades up --rise-sm
//
// It never edits the chat's own code. It watches the places the chat
// already puts things (a MutationObserver - the browser reports each
// addition before it is painted) and animates them as they arrive, so the
// way questions are asked and answered is exactly as it was.
//
// Rules it keeps:
// - Nothing replays on a refresh. Both lists are rebuilt from scratch every
//   25-45 seconds; only rows that are genuinely new animate (the same rule
//   the typewriter follows), and the topics only when the ranking changes.
// - The question box, the Ask button and the conversation already on screen
//   are never animated.
// - The Web Animations API holds the starting point only while an
//   animation runs: if this file fails, everything simply appears.
// - Reduced motion: a plain fade over --motion-fast, no rise, no delay
//   (decision E).
//
// Loaded before index.html's inline script, so it is watching before the
// first list is fetched. It reads motionMs() and TW_STAGGER_MS from that
// script only inside its callbacks, which always run after it.
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (typeof MutationObserver !== 'function' || typeof Element.prototype.animate !== 'function') return;

  function css(name) {
    try { return getComputedStyle(root).getPropertyValue(name).trim(); } catch (e) { return ''; }
  }
  function ms(name, fallback) {
    return (typeof motionMs === 'function') ? motionMs(name, fallback) : fallback;
  }
  function px(name, fallback) {
    var n = parseFloat(css(name));
    return isFinite(n) ? n : fallback;
  }

  // rise: 'sm', 'lg' or 0 (fade only, for things that change in place).
  function enter(el, rise, delay) {
    if (!el || typeof el.animate !== 'function') return null;
    var distance = reduce ? 0 : (rise === 'lg' ? px('--rise-lg', 18) : rise === 'sm' ? px('--rise-sm', 6) : 0);
    var frames = distance
      ? [{ opacity: 0, transform: 'translateY(' + distance + 'px)' }, { opacity: 1, transform: 'translateY(0)' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    try {
      return el.animate(frames, {
        duration: reduce ? ms('--motion-fast', 160) : ms('--motion-base', 520),
        delay: reduce ? 0 : (delay || 0),
        easing: css('--ease-out') || 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'backwards' // hold the starting point during a delay only
      });
    } catch (e) { return null; }
  }

  function signature(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // ---------- the conversation ----------
  var thread = document.getElementById('chatThread');
  if (thread) {
    var answered = new WeakSet();
    new MutationObserver(function (records) {
      var questionJustAdded = false;
      records.forEach(function (rec) {
        Array.prototype.forEach.call(rec.addedNodes, function (node) {
          if (node.nodeType !== 1) return;
          var target = rec.target;
          if (target === thread && node.classList.contains('turn-user')) {
            enter(node, 'sm', 0);
            questionJustAdded = true;
          } else if (target === thread && node.classList.contains('turn-answer')) {
            // The answer box arrives with "Thinking..." inside it, one step
            // after the question. Animating only the text left the empty
            // bordered box on screen before the question had even appeared
            // (caught on the filmstrip).
            enter(node, 'sm', questionJustAdded ? ms('--motion-stagger', 70) : 0);
          } else if (target.classList && target.classList.contains('turn-content') && !answered.has(target)) {
            // The answer (or the error message) lands: one block, once.
            answered.add(target);
            enter(target, 'lg', 0);
          } else if (target.classList && target.classList.contains('turn-status')
                     && node.classList.contains('thinking-status')
                     && (node.classList.contains('ready') || node.classList.contains('error'))) {
            enter(node, 0, 0); // replaces "Thinking..." in place: fade only
          } else if (node.classList.contains('long-wait-note')) {
            enter(node, 'sm', 0);
          }
        });
      });
    }).observe(thread, { childList: true, subtree: true });
  }

  // ---------- "Recently asked" ----------
  var recent = document.getElementById('recentList');
  if (recent) {
    var seenQuestions = null; // null until the first list arrives
    var lastRecentMessage = signature(recent);
    new MutationObserver(function () {
      var rows = Array.prototype.slice.call(recent.querySelectorAll('.board-row'));
      if (!rows.length) {
        // An empty or unavailable message: fade it in only if it changed.
        var msg = signature(recent);
        if (msg !== lastRecentMessage) enter(recent, 0, 0);
        lastRecentMessage = msg;
        seenQuestions = null;
        return;
      }
      lastRecentMessage = '';
      var step = (typeof TW_STAGGER_MS === 'number') ? TW_STAGGER_MS : 220;
      var texts = rows.map(function (r) { return r.getAttribute('aria-label'); });
      rows.forEach(function (row, i) {
        // Same rule as the typewriter: on the first list, or a question not
        // seen before. Row i starts typing at i x 220ms, so it arrives then.
        if (!seenQuestions || !seenQuestions.has(texts[i])) enter(row, 'sm', i * step);
      });
      seenQuestions = new Set(texts);
    }).observe(recent, { childList: true });
  }

  // ---------- "Most asked topics" ----------
  var topics = document.getElementById('topicsList');
  if (topics) {
    var lastRanking = signature(topics);
    new MutationObserver(function () {
      var ranking = signature(topics);
      if (ranking === lastRanking) return; // a refresh with the same ranking: nothing moves
      lastRanking = ranking;
      enter(topics, 0, 0);
    }).observe(topics, { childList: true });
  }

  // ---------- switching data source (chat-sources.js) ----------
  // chat-sources.js has already set the starting panel by the time this
  // runs, so only a visitor's switch is seen here.
  function watchPanel(id, parts) {
    var panel = document.getElementById(id);
    if (!panel) return;
    new MutationObserver(function () {
      if (panel.hidden) return;
      (parts ? parts.map(function (s) { return panel.querySelector(s); }) : [panel])
        .forEach(function (el) { enter(el, 'sm', 0); });
    }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
  watchPanel('officialPanel', null);
  // The working set holds the question box and the conversation: only the
  // parts above them arrive; the box itself never moves.
  watchPanel('workingSetPanel', ['#workingSetFacts', '#workingSetMidYear', '.chat-boards-row']);
})();
