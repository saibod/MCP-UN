// ===================== Chat: the "matrix data loading" strip while the answer is on its way (round 5, Part F; MOTION.md section 20) =====================
// A small strip of falling data: digits, years (2020 to 2025) and country
// codes, each column with a bright head and a fading trail, in the site's
// green (--matrix, from the theme) at low opacity. Canvas 2D, sharp on retina,
// about 28 frames a second, at most 18 columns, a fixed 72px tall (no layout
// shift). It stops when the answer arrives (the canvas leaves the page) or the
// tab is hidden. Reduced motion: a still, dim grid with a slow pulse (CSS).
(function () {
  'use strict';
  var GLYPHS = '0123456789'.split('').concat(['2020', '2021', '2022', '2023', '2024', '2025', 'SYR', 'UKR', 'SDN', 'AFG', 'VEN', 'COD', 'SSD', 'MMR', 'SOM', 'PSE']);
  var FPS = 28, COLS = 18;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function token(name, fb) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb; }
  function pick() { return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]; }

  function start(canvas, opts) {
    opts = opts || {};
    if (!canvas || canvas.__mx) return;
    canvas.__mx = true;
    var ctx = canvas.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var H = opts.h || 72, w = opts.w || Math.max(120, Math.round(canvas.getBoundingClientRect().width || 240));
    canvas.width = w * dpr; canvas.height = H * dpr;
    if (opts.w) { canvas.style.width = w + 'px'; canvas.style.height = H + 'px'; }
    // digits: the dense "number rain" of the About thinking station (8px digits, 9px columns)
    var dense = !!opts.digits, n = dense ? Math.floor(w / 9) : Math.min(COLS, Math.max(6, Math.floor(w / 26))), colW = w / n, row = dense ? 10 : 13;
    var pickOne = dense ? function () { return String(Math.floor(Math.random() * 10)); } : pick;
    var visible = true;
    var running = true, wake = function () {};
    if (opts.pauseOffscreen) { try { new IntersectionObserver(function (es) { visible = es[0].isIntersecting; wake(); }).observe(canvas); } catch (e) {} }
    var cols = [];
    for (var i = 0; i < n; i++) cols.push({ y: -Math.random() * H, v: 18 + Math.random() * 34, trail: [] });
    function paint(color, still) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, H);
      ctx.font = (dense ? '600 8px' : '600 10px') + ' ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center'; ctx.fillStyle = color;
      cols.forEach(function (c, i) {
        var x = colW * (i + 0.5);
        if (still) { for (var y = row; y < H; y += row) { ctx.globalAlpha = 0.18; ctx.fillText(GLYPHS[(i * 7 + y) % 10], x, y); } return; }
        c.trail.forEach(function (t, k) { ctx.globalAlpha = 0.32 * (1 - k / c.trail.length); ctx.fillText(t.g, x, t.y); });
        ctx.globalAlpha = 0.85; ctx.fillText(c.head || pickOne(), x, c.y); // the bright head
      });
      ctx.globalAlpha = 1;
      canvas.dataset.themeDrawn = color;
    }
    if (REDUCED) { paint(token('--matrix', '#047857'), true); canvas.classList.add('is-still'); return; }
    var last = 0, frame = 0;
    function tick(t) {
      if (!canvas.isConnected) return;                 // the answer arrived: the status line was replaced
      if (!visible) { running = false; return; }      // off screen (About station): stop; the observer wakes it
      if (document.hidden) { requestAnimationFrame(tick); return; }
      if (t - last >= 1000 / FPS) {
        var dt = last ? Math.min(0.1, (t - last) / 1000) : 1 / FPS; last = t; frame++;
        cols.forEach(function (c) {
          var before = Math.floor(c.y / row);
          c.y += c.v * dt;
          if (Math.floor(c.y / row) !== before) { c.trail.unshift({ g: c.head || pickOne(), y: c.y - row }); c.trail.length = Math.min(c.trail.length, dense ? 6 : 5); c.head = pickOne(); }
          if (c.y - row * 5 > H) { c.y = -Math.random() * 30; c.trail = []; c.v = 18 + Math.random() * 34; }
        });
        paint(token('--matrix', '#047857'), false);
        canvas.dataset.frames = String(frame);
      }
      requestAnimationFrame(tick);
    }
    wake = function () { if (!running && visible) { running = true; last = 0; requestAnimationFrame(tick); } };
    requestAnimationFrame(tick);
  }
  window.SaberMatrix = { start: start };
})();
