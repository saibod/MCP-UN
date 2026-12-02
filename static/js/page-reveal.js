// ===================== Page-load reveal =====================
// The first screen arrives in two short, staggered groups, then holds still
// (MOTION.md sections 3 and 7):
//
//   Group 1, the header      portrait 0ms (fade only - its 3D tilt owns its
//                            transform), "Hello world" line 70ms, title
//                            140ms (with the Chat badge and taglines)
//   Group 2, the content     first block 210ms, second 280ms, everything
//                            else on the first screen 350ms
//
// Each item fades in and rises over --motion-base on --ease-out: --rise-sm
// for header text, --rise-lg for content blocks. Everything has settled by
// 350 + 520 = 870ms.
//
// It runs ONCE, on load, for whichever tab is open, and only for what is on
// the first screen. Content further down reveals as it scrolls into view
// (the UNHCR story, and the Dashboard cards in dashboard-motion.js).
//
// Why it is safe:
// - This file loads before the #first-screen-ready marker, so it runs
//   before the browser's first paint: items are already at their starting
//   point when they first appear, never shown finished and then snatched
//   away.
// - The Web Animations API only holds the starting state while an
//   animation runs. If this file fails to load or throws, there is no
//   animation and everything is simply visible (MOTION.md rule 5).
// - The question box and the chat thread are never animated: they work from
//   the very first frame.
// - Under reduced motion: one plain fade over --motion-fast, no rise and no
//   stagger (MOTION.md decision E).
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function cssValue(name) {
    try { return getComputedStyle(root).getPropertyValue(name).trim(); } catch (e) { return ''; }
  }
  function ms(name, fallback) {
    return (typeof motionMs === 'function') ? motionMs(name, fallback) : fallback;
  }
  function px(name, fallback) {
    var n = parseFloat(cssValue(name));
    return isFinite(n) ? n : fallback;
  }

  var BASE = ms('--motion-base', 520);
  var FAST = ms('--motion-fast', 160);
  var STEP = ms('--motion-stagger', 70);
  var EASE = cssValue('--ease-out') || 'cubic-bezier(0.22, 1, 0.36, 1)';
  var RISE_SM = px('--rise-sm', 6);
  var RISE_LG = px('--rise-lg', 18);

  function onFirstScreen(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
  }

  // Never animated: the question box and the conversation must be usable,
  // and readable, from the very first frame.
  function mustStayStill(el) {
    return !!(el.matches && (el.matches('.input-box, #chatThread') || el.querySelector('.input-box, #question, #chatThread')));
  }

  function reveal(el, delay, rise) {
    if (!el || typeof el.animate !== 'function' || mustStayStill(el)) return;
    el.setAttribute('data-page-revealed', '');
    var moving = !reduce && rise > 0;
    var frames = moving
      ? [{ opacity: 0, transform: 'translateY(' + rise + 'px)' }, { opacity: 1, transform: 'translateY(0)' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    try {
      el.animate(frames, {
        duration: reduce ? FAST : BASE,
        delay: reduce ? 0 : delay,
        easing: EASE,
        fill: 'backwards' // hold the starting point during the delay only
      });
    } catch (e) { /* the element simply stays visible */ }
  }

  function revealHeader(panel) {
    var header = panel.querySelector('.site-header');
    if (!header) return;
    reveal(header.querySelector('.avatar-wrap'), 0, 0);
    reveal(header.querySelector('.intro-rotator'), STEP, RISE_SM);
    [header.querySelector('.header-text h1'), header.querySelector('.chat-top-status')]
      .forEach(function (el) { reveal(el, 2 * STEP, RISE_SM); });
  }

  // The content blocks on the first screen, in reading order. Each entry is
  // an element or a list of elements that arrive together.
  function contentSteps(panel) {
    if (panel.id === 'tab-chat') {
      // MOTION.md section 7, exactly: taglines with the title; the two
      // source options one step apart; everything below them as one block.
      var taglines = Array.prototype.slice.call(panel.querySelectorAll('.container > .tagline'));
      taglines.forEach(function (el) { reveal(el, 2 * STEP, RISE_SM); });
      var options = Array.prototype.slice.call(panel.querySelectorAll('#chatSourceSelector .src-opt'));
      var below = ['#workingSetFacts', '#workingSetMidYear', '.chat-boards-row']
        .map(function (s) { return panel.querySelector(s); }).filter(Boolean);
      return options.concat([below]);
    }
    var container = panel.querySelector('.container');
    return container ? Array.prototype.slice.call(container.children) : [];
  }

  function revealContent(panel) {
    var steps = contentSteps(panel).filter(function (s) {
      return Array.isArray(s) ? s.some(onFirstScreen) : onFirstScreen(s);
    });
    steps.forEach(function (s, i) {
      var delay = (3 + Math.min(i, 2)) * STEP; // 210, 280, then 350 for the rest
      (Array.isArray(s) ? s : [s]).forEach(function (el) {
        if (onFirstScreen(el)) reveal(el, delay, RISE_LG);
      });
    });
  }

  // UNHCR story blocks inside anything revealed above arrive with it, so
  // their own scroll reveal (unhcr-story.js) is settled straight away,
  // without a transition, rather than fading a second time.
  function settleStoryBlocks(panel) {
    var blocks = Array.prototype.slice.call(
      panel.querySelectorAll('[data-page-revealed] .us-block[data-reveal-pending], .us-block[data-page-revealed][data-reveal-pending]'));
    blocks.forEach(function (b) { b.style.transition = 'none'; b.removeAttribute('data-reveal-pending'); });
    if (blocks.length) {
      void panel.offsetWidth; // commit the settled state before restoring the transition
      blocks.forEach(function (b) { b.style.transition = ''; });
    }
  }

  try {
    var panel = document.querySelector('.tab-panel.active');
    if (!panel) return;
    revealHeader(panel);
    revealContent(panel);
    settleStoryBlocks(panel);
  } catch (e) {
    console.warn('Page reveal: skipped, the page is shown as is:', e);
  }
})();
