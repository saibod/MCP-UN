// ===================== About, section 1: the glass funnel (round 5, follow-up) =====================
// Replaces the stack of PDF icons in "What I'm trying to do". A glass funnel,
// slightly tilted: hundreds of tiny pages and letters pour in at the top, far
// fewer fall out at the bottom, into a counter that rolls up to the live
// number of reports in the library ("136 reports + live API data": the number
// is read from /api/sources, never typed in). The pouring runs only while the
// funnel is on screen; the counter rolls once, over --motion-slow, when the
// funnel first comes into view after the count is known. Reduced motion: a
// still frame, and the number at once. Colours: theme tokens only.
(function () {
  'use strict';
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 120, H = 96;              // the drawing, in CSS px (canvas and SVG share it)
  var RIM_Y = 16, RIM_RX = 46, CX = 60, SPOUT_Y = 72, SPOUT_RX = 6;
  var MAX = 320, RATE = 70, OUT = 0.1; // at most 320 in the air; 70 a second pour in; 1 in 10 comes out
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function token(n, fb) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fb; }

  function halfWidth(y) { // the funnel's inner half-width at height y
    if (y <= RIM_Y) return RIM_RX;
    if (y >= SPOUT_Y) return SPOUT_RX;
    return RIM_RX + (SPOUT_RX - RIM_RX) * (y - RIM_Y) / (SPOUT_Y - RIM_Y);
  }

  function mount(box) {
    if (!box || box.__funnel) return;
    box.__funnel = true;
    var canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    var parts = [], last = 0, acc = 0, visible = false, colors = null, frame = 0;

    function readColors() { colors = { page: token('--data-2', '#888'), edge: token('--border', '#ccc'), letter: token('--text-secondary', '#444'), out: token('--un-blue', '#1f6fa3') }; }
    function spawn() {
      var a = Math.random() * Math.PI * 2;
      parts.push({ x: CX + Math.cos(a) * RIM_RX * Math.random() * 0.95, y: -6 - Math.random() * 10, vx: (Math.random() - 0.5) * 6, vy: 18 + Math.random() * 20,
        page: Math.random() < 0.55, ch: LETTERS[Math.floor(Math.random() * LETTERS.length)], out: Math.random() < OUT, a: 1, r: (Math.random() - 0.5) * 0.6 });
    }
    function step(dt) {
      acc += RATE * dt;
      while (acc >= 1 && parts.length < MAX) { spawn(); acc -= 1; }
      parts.forEach(function (p) {
        p.vy += 60 * dt; p.y += p.vy * dt; p.x += p.vx * dt;
        var hw = halfWidth(p.y);
        if (p.y > RIM_Y && Math.abs(p.x - CX) > hw) { p.x = CX + Math.sign(p.x - CX) * hw; p.vx *= -0.3; p.vy *= 0.92; } // slides down the glass
        if (p.y >= SPOUT_Y - 4 && !p.out) p.a -= 3 * dt;   // most are taken in by the funnel
        if (p.y > H) p.a = 0;                               // the few that come out drop into the counter
      });
      parts = parts.filter(function (p) { return p.a > 0; });
    }
    function draw() {
      if (!colors || frame % 30 === 0) readColors();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = '600 6px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      parts.forEach(function (p) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.a)) * (p.y > SPOUT_Y ? 1 : 0.85);
        if (p.page) {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
          ctx.fillStyle = p.y > SPOUT_Y ? colors.out : colors.page; ctx.fillRect(-1.6, -2.1, 3.2, 4.2);
          ctx.restore();
        } else { ctx.fillStyle = p.y > SPOUT_Y ? colors.out : colors.letter; ctx.fillText(p.ch, p.x, p.y); }
      });
      ctx.globalAlpha = 1;
      box.dataset.particles = String(parts.length);
    }
    var running = false;
    function tick(t) {
      if (!box.isConnected || !visible || document.hidden) { running = false; last = 0; return; } // stops off screen; wake() restarts it
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
      step(dt); frame++; draw();
      last = t;
      requestAnimationFrame(tick);
    }
    function wake() { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(tick); } }
    if (REDUCED) { // a still frame: a handful of pages and letters on their way down
      for (var i = 0; i < 60; i++) { spawn(); var p = parts[parts.length - 1]; p.y = Math.random() * SPOUT_Y; p.x = CX + (Math.random() - 0.5) * 2 * halfWidth(p.y) * 0.9; }
      draw(); return;
    }
    try { new IntersectionObserver(function (es) { visible = es[0].isIntersecting; wake(); }).observe(box); } catch (e) { visible = true; wake(); }
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('saber-theme-change', function () { colors = null; });
  }

  // The counter under the funnel: rolls from 0 to the live count, once.
  function counter(station) {
    var meta = station.querySelector('[data-ab-count="reports"]'), shown = station.querySelector('.ab-funnel-count');
    if (!meta || !shown) return;
    var rolled = false;
    function value() { var m = /\d+/.exec(meta.textContent || ''); return m ? +m[0] : 0; }
    function roll() {
      var n = value();
      if (!n || rolled) return;
      rolled = true;
      station.querySelector('.ab-funnel-out').hidden = false;
      if (REDUCED) { shown.textContent = n; return; }
      var t0 = performance.now(), T = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-slow')) || 900;
      (function frame(t) {
        var k = Math.min(1, (t - t0) / T), e = 1 - Math.pow(1 - k, 3); // --ease-out-like, never above the value
        shown.textContent = Math.round(n * e);
        if (k < 1) requestAnimationFrame(frame);
      })(t0);
    }
    var seen = false;
    try {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) { seen = true; roll(); } }, { threshold: 0.5 }).observe(station);
    } catch (e) { seen = true; }
    document.addEventListener('about:stats', function () { if (seen) roll(); });
    if (seen) roll();
  }

  function start() {
    var mx = document.querySelector('.ab-think-mx'); // the thinking station's falling numbers, same 72px as the old icon
    if (mx && window.SaberMatrix) window.SaberMatrix.start(mx, { w: 72, h: 72, digits: true, pauseOffscreen: true });
    var box = document.querySelector('.ab-funnel');
    if (!box) return;
    mount(box);
    counter(box.closest('.ab-station'));
  }
  window.SaberFunnel = { start: start };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
