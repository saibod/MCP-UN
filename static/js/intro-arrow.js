// ===================== Dashboard intro: the arrow to the portrait =====================
// Round 7: a classical editorial arrow. One semicircular arc in the empty
// margin left of the intro, from beside its first line ("For more than six
// years...") up to Saber's portrait, ending in a simple arrowhead that points
// at the head. When the intro is first on screen the arc fades in over
// --motion-base and a small dot travels along it once over --motion-slow on
// --ease-in-out (transform only); then everything rests. No stroke animation,
// no loop, no blinking. The arc stays in the margin: it never crosses the text,
// the chips or the portrait. Drawn only where the margin is wide enough.
// Reduced motion: the arc and head, still, with no dot. MOTION.md section 23.
(function () {
  'use strict';
  var panel = document.getElementById('tab-dashboard');
  if (!panel || !document.createElementNS) return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var NS = 'http://www.w3.org/2000/svg';
  var svg = null, drawn = false;

  // Measured from the portrait's own box, so it stays right when the layout or the text size changes.
  var GAP = 8;          // px between the arrowhead's tip and the portrait's ring
  var HEAD_Y = 0.40;    // the drawn head's centre, as a share of the portrait's height
  var MIN_ROOM = 56;    // px of margin left of the text needed for the arc
  var EDGE = 10;        // px the arc keeps from the panel's left edge and from the text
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
    // The arc: from beside the intro's first line (S) to the ring on the portrait's left (E),
    // a circular arc bulging into the margin. A true semicircle where the margin allows it,
    // a shallower arc of the same circle family where it does not.
    var lineH = parseFloat(getComputedStyle(lead).lineHeight) || 40;
    var S = { x: room - EDGE - 4, y: lr.top - pr.top + lineH / 2 };
    var E = tipOnRing({ x: C.x - R - 40, y: H.y }, H, C, R);           // approached from the left, level with the head
    var cx = (S.x + E.x) / 2, cy = (S.y + E.y) / 2, ch = Math.hypot(E.x - S.x, E.y - S.y);
    var sag = ch / 2;                                                   // a true semicircle: it bows half its chord
    if (Math.min(S.x, E.x) - sag < EDGE) return;                        // no room for it in the margin: no arrow
    var rad = sag / 2 + (ch * ch) / (8 * sag);                         // the circle through S and E with that bow
    var ux = (E.x - S.x) / ch, uy = (E.y - S.y) / ch, nx = uy, ny = -ux; // n: left of the travel direction
    if (nx > 0) { nx = -nx; ny = -ny; }
    var O = { x: cx - nx * (rad - sag), y: cy - ny * (rad - sag) };     // the circle's centre, right of the chord
    var big = sag > ch / 2 ? 1 : 0;
    var path = 'M' + S.x.toFixed(1) + ' ' + S.y.toFixed(1) + ' A' + rad.toFixed(1) + ' ' + rad.toFixed(1) + ' 0 ' + big + ' 1 ' + E.x.toFixed(1) + ' ' + E.y.toFixed(1);
    // The head: along the arc's last direction, turned the rest of the way to the head's centre.
    var ta = Math.atan2(E.y - O.y, E.x - O.x) + Math.PI / 2;            // tangent at E (clockwise travel)
    var ang = Math.atan2(H.y - E.y, H.x - E.x);
    var h = 10, a = [E.x, E.y];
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
    svg.setAttribute('data-tangent', (ta * 180 / Math.PI).toFixed(1));
    svg.innerHTML = '<g class="ds-intro-arrow-g"><path class="ds-intro-arrow-line" d="' + path + '"/>' +
      '<path class="ds-intro-arrow-head" d="' + head + '"/></g>' +
      '<circle class="ds-intro-arrow-dot" r="3.5" cx="0" cy="0" transform="translate(' + S.x.toFixed(1) + ' ' + S.y.toFixed(1) + ')"/>';
    panel.appendChild(svg);
    watch();
  }

  // Once, when the intro is first on screen: the arc fades in and the dot travels it.
  var io = null;
  // The dot's one journey. Kept outside the drawing, so a rebuild (fonts, resize) carries on from where it was.
  var travelStart = null;
  function inOut(t) { // --ease-in-out: CSS ease-in-out, cubic-bezier(0.42, 0, 0.58, 1)
    var u = t;
    for (var k = 0; k < 8; k++) {
      var x = 3 * (1 - u) * (1 - u) * u * 0.42 + 3 * (1 - u) * u * u * 0.58 + u * u * u - t;
      var dx = 3 * (1 - u) * (1 - u) * 0.42 + 6 * (1 - u) * u * 0.16 + 3 * u * u * 0.42;
      if (Math.abs(x) < 1e-5 || !dx) break; u = Math.min(1, Math.max(0, u - x / dx));
    }
    return 3 * (1 - u) * u * u + u * u * u;
  }
  function step(now) {
    var line = svg && svg.querySelector('.ds-intro-arrow-line'), dot = svg && svg.querySelector('.ds-intro-arrow-dot');
    if (!line || !dot || travelStart == null) return;
    var dur = (typeof motionMs === 'function') ? motionMs('--motion-slow', 900) : 900;
    var t = Math.min(1, (now - travelStart) / dur), pt = line.getPointAtLength(inOut(t) * line.getTotalLength());
    dot.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
    dot.classList.toggle('is-moving', t < 1);
    if (t < 1) requestAnimationFrame(step); else travelStart = null;
  }
  function travel() { if (REDUCED) return; travelStart = performance.now(); requestAnimationFrame(step); }

  function watch() {
    if (drawn || REDUCED || !('IntersectionObserver' in window)) { svg.classList.add('is-drawn'); if (travelStart != null) requestAnimationFrame(step); return; }
    if (io) io.disconnect();
    var lead = panel.querySelector('.ds-intro-lead');
    io = new IntersectionObserver(function (es) {
      if (drawn || !svg || !es.some(function (e) { return e.isIntersecting; })) return;
      drawn = true; io.disconnect();
      requestAnimationFrame(function () { if (!svg) return; svg.classList.add('is-drawn'); travel(); });
    }, { threshold: 0.6 });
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
