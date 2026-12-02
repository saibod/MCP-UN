// ===================== Loading placeholders: the cross-fade =====================
// MOTION.md section 7: when the content arrives, "the skeleton fades out over
// --motion-fast" while the content fades in.
//
// The placeholders are plain HTML (see .skeleton in index.html), and the
// code that replaces them - the chat lists, the connector cards, the source
// library - swaps them out in one step. This file doesn't touch that code.
// It notes where each placeholder sits on the page, and when one is
// removed, it puts that same placeholder back for a moment - on top, at
// page level, exactly where it was - and fades it out over --motion-fast.
// The content underneath fades in on its own (chat-motion.js and
// dashboard-motion.js), so the two cross-fade.
//
// Drawn at page level (appended to <body>, positioned absolutely), never
// inside the lists, so the chat and Dashboard watchers never see it and
// nothing on the page moves. Positions are read with offsetTop/offsetLeft,
// which ignore the page-load reveal's transforms, so a placeholder measured
// mid-reveal is still placed where it really sits.
//
// Loaded before index.html's inline script, which starts the first fetches,
// so it is watching before anything can be replaced.
(function () {
  'use strict';
  if (typeof MutationObserver !== 'function' || typeof Element.prototype.animate !== 'function') return;

  // Reduced motion keeps this fade: it is opacity only and no longer than
  // --motion-fast, which decision E allows.
  var root = document.documentElement;
  var places = new WeakMap(); // placeholder -> where it sits, in page coordinates

  function pagePosition(el) {
    var left = 0, top = 0, n = el;
    while (n) { left += n.offsetLeft; top += n.offsetTop; n = n.offsetParent; }
    return { left: left, top: top, width: el.offsetWidth, height: el.offsetHeight };
  }
  function remember(el) {
    var p = pagePosition(el);
    if (p.width && p.height) places.set(el, p); // a hidden tab has no size yet - measured once shown
  }
  function ms(name, fallback) {
    return (typeof motionMs === 'function') ? motionMs(name, fallback) : fallback;
  }

  function fadeOut(el) {
    var p = places.get(el);
    if (!p) return; // never on screen (a tab not opened yet): nothing to fade
    el.classList.add('skeleton-ghost');
    el.setAttribute('aria-hidden', 'true');
    el.removeAttribute('role');
    el.style.left = p.left + 'px';
    el.style.top = p.top + 'px';
    el.style.width = p.width + 'px';
    el.style.height = p.height + 'px';
    document.body.appendChild(el);
    var done = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    try {
      var ease = getComputedStyle(root).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
      var a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms('--motion-fast', 160), delay: 0, easing: ease, fill: 'forwards' });
      a.onfinish = done; a.oncancel = done;
    } catch (e) { done(); }
  }

  // What gets replaced: the connector cards are rebuilt whole, so the card
  // is the thing to fade; elsewhere it is the placeholder itself.
  function holders() {
    return Array.prototype.map.call(document.querySelectorAll('.skeleton:not(.skeleton-ghost)'), function (s) {
      return s.closest('.connector-card') || s;
    });
  }

  var watched = holders();
  if (!watched.length) return;
  watched.forEach(remember);
  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(function (entries) { entries.forEach(function (e) { remember(e.target); }); });
    watched.forEach(function (el) { ro.observe(el); });
  }
  window.addEventListener('load', function () { watched.forEach(function (el) { if (el.isConnected) remember(el); }); });

  var containers = [];
  watched.forEach(function (el) { if (el.parentElement && containers.indexOf(el.parentElement) < 0) containers.push(el.parentElement); });
  containers.forEach(function (box) {
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        Array.prototype.forEach.call(r.removedNodes, function (n) {
          if (n.nodeType === 1 && watched.indexOf(n) >= 0) fadeOut(n);
        });
      });
    }).observe(box, { childList: true });
  });
})();
