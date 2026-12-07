// ===================== Dashboard intro: the arrow to the portrait =====================
// A hand-drawn arrow, with one loop in it, from the intro's first line up to
// Saber's portrait ("this is me"). It draws itself once when the intro is on
// screen (stroke-dashoffset over --motion-slow, like a chart drawing in), then
// blinks on the live-dot rhythm (1.6s, opacity only) while it is on screen.
// Desktop only: it lives in the empty margin left of the text, so it is drawn
// only where that margin is wide enough. Reduced motion: drawn at once, no
// blink. MOTION.md section 14.
(function () {
  'use strict';
  var panel = document.getElementById('tab-dashboard');
  if (!panel || !document.createElementNS) return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var NS = 'http://www.w3.org/2000/svg';
  var svg = null, drawn = false;

  function build() {
    var lead = panel.querySelector('.ds-intro-lead');
    var face = panel.querySelector('.site-header .avatar');
    if (svg) { svg.remove(); svg = null; }
    if (!lead || !face || !panel.classList.contains('active')) return;
    var pr = panel.getBoundingClientRect(), lr = lead.getBoundingClientRect(), fr = face.getBoundingClientRect();
    // Room for the loop: at least 90px left of the text, and the portrait above it.
    if (lr.left - pr.left < 90 || fr.bottom > lr.top || window.innerWidth < 900) return;
    var S = { x: lr.left - pr.left - 22, y: lr.top - pr.top + 30 };                 // beside the first line
    var E = { x: fr.left - pr.left + fr.width * 0.12, y: fr.top - pr.top + fr.height * 0.86 }; // the portrait's lower left
    // The path: from S towards E with one loop on the way (a circle added to
    // the straight line, fast enough to run backwards for a moment), bowed out
    // into the margin.
    var dx = E.x - S.x, dy = E.y - S.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
    var d = { x: dx / L, y: dy / L }, n = { x: d.y, y: -d.x }; // n points left of the direction of travel
    if (n.x > 0) { n.x = -n.x; n.y = -n.y; }                     // bow into the left margin
    var r = Math.max(16, Math.min(26, L * 0.11)), pts = [];
    for (var i = 0; i <= 140; i++) {
      var t = i / 140, w = (t - 0.12) / 0.2, ox = 0, oy = 0;
      if (w > 0 && w < 1) {
        var th = 2 * Math.PI * w;
        ox = r * (-Math.sin(th) * d.x + (1 - Math.cos(th)) * n.x);
        oy = r * (-Math.sin(th) * d.y + (1 - Math.cos(th)) * n.y);
      }
      var bow = Math.sin(Math.PI * t) * L * 0.34;
      pts.push([S.x + dx * t + n.x * bow + ox, S.y + dy * t + n.y * bow + oy]);
    }
    var path = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
    var a = pts[pts.length - 1], b = pts[pts.length - 5];
    var ang = Math.atan2(a[1] - b[1], a[0] - b[0]), h = 11;
    var head = 'M' + (a[0] - h * Math.cos(ang - 0.5)).toFixed(1) + ' ' + (a[1] - h * Math.sin(ang - 0.5)).toFixed(1) +
      'L' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) +
      'L' + (a[0] - h * Math.cos(ang + 0.5)).toFixed(1) + ' ' + (a[1] - h * Math.sin(ang + 0.5)).toFixed(1);
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ds-intro-arrow' + (drawn || REDUCED ? ' is-drawn' : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('width', String(Math.ceil(pr.width)));
    svg.setAttribute('height', String(Math.ceil(lr.bottom - pr.top + 20)));
    svg.innerHTML = '<g class="ds-intro-arrow-g"><path class="ds-intro-arrow-line" pathLength="1" d="' + path + '"/>' +
      '<path class="ds-intro-arrow-head" d="' + head + '"/></g>';
    panel.appendChild(svg);
    watch();
  }

  // Draw once when the intro is on screen; blink only while it is.
  var io = null;
  function watch() {
    if (!('IntersectionObserver' in window)) { svg.classList.add('is-drawn', 'is-blinking'); return; }
    if (io) io.disconnect();
    var lead = panel.querySelector('.ds-intro-lead');
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!svg) return;
        if (e.isIntersecting && !drawn) {
          drawn = true;
          requestAnimationFrame(function () { if (svg) svg.classList.add('is-drawn'); });
        }
        svg.classList.toggle('is-blinking', e.isIntersecting && !REDUCED);
      });
    }, { threshold: 0.2 });
    io.observe(lead);
  }

  var queued = false;
  function soon() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; try { build(); } catch (e) { console.warn('Intro arrow skipped:', e); } }); } }
  window.addEventListener('resize', soon, { passive: true });
  if (typeof MutationObserver === 'function') new MutationObserver(soon).observe(panel, { attributes: true, attributeFilter: ['class'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soon, { once: true }); else soon();
  // Fonts change the text's width: place it again once they are in.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
})();
