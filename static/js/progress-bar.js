// ===================== Reading-progress bar: one shared component (round 5) =====================
// A 3px line at the top of the window that fills as the reader scrolls:
// fill = scroll position ÷ (page height − window height), clamped to 0–100%.
// Each tab that wants one gets its own bar, with its own colour through the
// --progress-color custom property:
//   About:     var(--accent-dynamic)  (its colour since round 3, unchanged)
//   Dashboard: var(--un-blue)         (the site's main UN blue)
// Only the active tab's bar is shown and listening: switching to a tab sets
// its bar to the current scroll position at once (no jump from 0); switching
// away removes its listeners. Updates go through requestAnimationFrame from a
// passive scroll listener, and again on resize and whenever the tab's content
// changes height (a ResizeObserver: chapters revealing, the map loading).
// Decorative (aria-hidden); with reduced motion the width changes without a
// transition (the bar has none anyway, MOTION.md section 8).
(function () {
  'use strict';
  var BARS = [];

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function progress() {
    var doc = document.documentElement;
    var max = (doc.scrollHeight || 0) - (window.innerHeight || 0);
    if (max <= 0) return 0;
    var y = window.scrollY != null ? window.scrollY : (window.pageYOffset || doc.scrollTop || 0);
    return clamp01(y / max);
  }

  function create(panel, opts) {
    opts = opts || {};
    if (!panel || panel.__progressBar) return panel && panel.__progressBar;
    var el = document.createElement('div');
    el.className = 'sb-progress' + (opts.className ? ' ' + opts.className : '');
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--progress-color', opts.color || 'var(--accent-dynamic)');
    el.innerHTML = '<span class="sb-progress-fill"></span>';
    panel.appendChild(el);
    var fill = el.firstChild, queued = false, listening = false, ro = null;
    var bar = { el: el, panel: panel, value: 0 };

    function draw() {
      queued = false;
      bar.value = progress();
      fill.style.transform = 'scaleX(' + bar.value.toFixed(4) + ')';
    }
    function queue() {
      if (queued) return;
      queued = true;
      (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(draw);
    }
    function attach() {
      if (listening) return;
      listening = true;
      el.hidden = false;
      draw(); // straight to the current position, no jump from 0
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      var box = (opts.container && document.querySelector(opts.container)) || panel;
      if ('ResizeObserver' in window) {
        try { ro = new ResizeObserver(queue); ro.observe(box); } catch (e) { ro = null; }
      }
    }
    function detach() {
      if (!listening) return;
      listening = false;
      el.hidden = true;
      window.removeEventListener('scroll', queue, { passive: true });
      window.removeEventListener('resize', queue);
      if (ro) { ro.disconnect(); ro = null; }
    }
    function sync() { if (panel.classList.contains('active')) attach(); else detach(); }
    bar.attach = attach; bar.detach = detach; bar.sync = sync; bar.update = draw;
    bar.isListening = function () { return listening; };
    // The tabs switch by toggling the panel's "active" class.
    if ('MutationObserver' in window) new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['class'] });
    el.hidden = true;
    sync();
    panel.__progressBar = bar;
    BARS.push(bar);
    return bar;
  }

  window.SaberProgress = { create: create, bars: BARS, progress: progress };

  function start() {
    create(document.getElementById('tab-dashboard'), { color: 'var(--un-blue)', container: '#dashStory', className: 'ds-progress' });
    create(document.getElementById('tab-about'), { color: 'var(--accent-dynamic)', container: '#aboutRoot', className: 'ab-progress' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
