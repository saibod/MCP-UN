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

  // Round 6 (note 1): the arrow points at the portrait's head and stops a small,
  // fixed gap outside its ring. Everything is measured from the portrait's own
  // box, so it stays right when the layout or the text size changes.
  var GAP = 8;          // px between the arrowhead's tip and the portrait's ring
  var HEAD_Y = 0.40;    // the drawn head's centre, as a share of the portrait's height
  var MIN_ROOM = 56;    // px of margin left of the text needed for the loop
  function tipOnRing(S, H, C, R) {
    // The point on the straight line S -> H that is R + GAP from the centre C,
    // on S's side: where the arrow stops.
    var ux = H.x - S.x, uy = H.y - S.y, L = Math.sqrt(ux * ux + uy * uy) || 1;
    ux /= L; uy /= L;
    var fx = S.x - C.x, fy = S.y - C.y, rr = R + GAP;
    var bq = fx * ux + fy * uy, cq = fx * fx + fy * fy - rr * rr, disc = bq * bq - cq;
    var t = disc >= 0 ? -bq - Math.sqrt(disc) : L - rr;
    return { x: S.x + ux * t, y: S.y + uy * t };
  }

  function build() {
    var lead = panel.querySelector('.ds-intro-lead');
    var face = panel.querySelector('.site-header .avatar');
    if (svg) { svg.remove(); svg = null; }
    if (!lead || !face || !panel.classList.contains('active')) return;
    var pr = panel.getBoundingClientRect(), lr = lead.getBoundingClientRect(), fr = face.getBoundingClientRect();
    var room = lr.left - pr.left;
    // Room for the loop left of the text, and the portrait above it.
    if (room < MIN_ROOM || fr.bottom > lr.top || window.innerWidth < 900) return;
    var R = fr.width / 2, C = { x: fr.left - pr.left + R, y: fr.top - pr.top + fr.height / 2 };
    var H = { x: C.x, y: fr.top - pr.top + fr.height * HEAD_Y };          // the head's centre
    var S = { x: room - Math.min(22, room * 0.35), y: lr.top - pr.top + 30 }; // beside the first line
    // The bend: just above-left of the chips row under the portrait, so the
    // straight last stretch to the head never crosses a chip or any text.
    var tl = panel.querySelector('.ds-topline'), tr = tl && tl.getBoundingClientRect();
    var Q = (tr && tr.height && tr.top > fr.bottom && tr.top < lr.top)
      ? { x: Math.min(S.x + 12, room - 10), y: tr.top - pr.top - 6 }
      : { x: S.x, y: (S.y + C.y) / 2 };
    var E = tipOnRing(Q, H, C, R);
    // S -> Q: one loop on the way (a circle added to the straight line), bowed
    // out into the margin; the bow fades to nothing at Q. Then Q -> E: straight
    // at the head.
    var dx = Q.x - S.x, dy = Q.y - S.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
    var d = { x: dx / L, y: dy / L }, n = { x: d.y, y: -d.x }; // n points left of the direction of travel
    if (n.x > 0) { n.x = -n.x; n.y = -n.y; }                     // bow into the left margin
    var r = Math.max(8, Math.min(22, L * 0.2, (room - 12) / 2.6)), pts = [];
    var bowMax = Math.min(L * 0.3, Math.max(0, S.x - 2 * r - 4) / 0.62);
    for (var i = 0; i <= 120; i++) {
      var t = i / 120, w = (t - 0.15) / 0.3, ox = 0, oy = 0;
      if (w > 0 && w < 1) {
        var th = 2 * Math.PI * w;
        ox = r * (-Math.sin(th) * d.x + (1 - Math.cos(th)) * n.x);
        oy = r * (-Math.sin(th) * d.y + (1 - Math.cos(th)) * n.y);
      }
      var bow = Math.sin(Math.PI * t) * (1 - t) * 2.5 * bowMax;
      pts.push([S.x + dx * t + n.x * bow + ox, S.y + dy * t + n.y * bow + oy]);
    }
    for (var k = 1; k <= 20; k++) pts.push([Q.x + (E.x - Q.x) * k / 20, Q.y + (E.y - Q.y) * k / 20]);
    var path = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
    // The head points from the tip straight at the head's centre.
    var a = [E.x, E.y], ang = Math.atan2(H.y - E.y, H.x - E.x), h = 11;
    var head = 'M' + (a[0] - h * Math.cos(ang - 0.5)).toFixed(1) + ' ' + (a[1] - h * Math.sin(ang - 0.5)).toFixed(1) +
      'L' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) +
      'L' + (a[0] - h * Math.cos(ang + 0.5)).toFixed(1) + ' ' + (a[1] - h * Math.sin(ang + 0.5)).toFixed(1);
    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ds-intro-arrow' + (drawn || REDUCED ? ' is-drawn' : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('width', String(Math.ceil(pr.width)));
    svg.setAttribute('height', String(Math.ceil(lr.bottom - pr.top + 20)));
    svg.setAttribute('data-tip', E.x.toFixed(1) + ',' + E.y.toFixed(1));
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
  // The portrait or the text changing size (fonts, the type scale) moves the target.
  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(soon);
    var f = panel.querySelector('.site-header .avatar'), l = panel.querySelector('.ds-intro-lead');
    if (f) ro.observe(f);
    if (l) ro.observe(l);
  }
  if (typeof MutationObserver === 'function') new MutationObserver(soon).observe(panel, { attributes: true, attributeFilter: ['class'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', soon, { once: true }); else soon();
  // Fonts change the text's width: place it again once they are in.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
})();
