// ===================== Dashboard hero: the people in "117.8 million" (round 5, Part E; MOTION.md section 20) =====================
// The number stays real text (in Doto, the normal text colour) for screen
// readers and for reading. Doto draws each character with dots; here every
// dot becomes a tiny person icon. As the reader scrolls past the hero, the
// people drift a few pixels and fade away in a random order, so the crowd
// thins as the next section arrives; scrolling back up brings them back and
// the number reads clearly again. Driven by the scroll (round 3 style), at
// most 700 icons on one canvas, paused when off screen. Reduced motion: the
// plain number, nothing else.
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var MAX = 700, DRIFT = 6; // px: --rise-sm
  var num, track, canvas, ctx, people = [], dpr = 1, W = 0, H = 0, p = -1, visible = false, queued = false, color = '';

  function token(name, fb) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb; }
  function rnd(seed) { var x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

  // Where the dots are: draw the number off screen in its own font and sample
  // the lit pixels on a grid about one dot apart.
  function sample() {
    var r = num.getBoundingClientRect(), cs = getComputedStyle(num);
    W = Math.ceil(r.width); H = Math.ceil(r.height);
    if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    var off = document.createElement('canvas'); off.width = W; off.height = H;
    var o = off.getContext('2d');
    o.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    o.textBaseline = 'alphabetic'; o.fillStyle = token('--text', 'black'); // only to find the dots: this canvas is never shown
    var m = o.measureText(num.textContent), asc = m.actualBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
    var lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize);
    o.fillText(num.textContent, 0, (H - lh) / 2 + (lh + asc - (m.actualBoundingBoxDescent || 0)) / 2);
    var data = o.getImageData(0, 0, W, H).data;
    var size = parseFloat(cs.fontSize), step = Math.max(3, Math.round(size / 13)); // about one Doto dot
    var pts = [];
    for (var y = Math.floor(step / 2); y < H; y += step) for (var x = Math.floor(step / 2); x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
    }
    if (pts.length > MAX) { var k = pts.length / MAX, t = []; for (var i = 0; i < MAX; i++) t.push(pts[Math.floor(i * k)]); pts = t; }
    people = pts.map(function (q, i) {
      var a = rnd(i + 1) * Math.PI * 2;
      return { x: q[0], y: q[1], s: step * 0.5, t: rnd(i + 7) * 0.85, dx: Math.cos(a) * DRIFT, dy: Math.sin(a) * DRIFT - DRIFT * 0.5 };
    });
    p = -1; draw();
  }

  function person(c, x, y, s) { // a head and shoulders, the size of one dot
    c.beginPath(); c.arc(x, y - s * 0.55, s * 0.42, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(x, y + s * 0.55, s * 0.62, Math.PI, 0); c.fill();
  }

  // 0: the number reads clearly (real text); 1: the crowd is gone.
  function progress() {
    var r = track.getBoundingClientRect(), vh = window.innerHeight || 800;
    // starts once the hero's pinned stage lets go (its track's end reaches the window's bottom), ends 60% of a window later
    var q = (vh - r.bottom) / (vh * 0.6);
    return q < 0.02 ? 0 : Math.min(1, q); // a small dead zone, so a pixel of rounding never starts it
  }

  function draw() {
    queued = false;
    if (!visible || !people.length) return;
    var q = progress(), c = token('--text', '#14161c');
    if (q === p && c === color) return;
    p = q; color = c;
    num.style.color = q > 0 ? 'transparent' : ''; // the dots become people (the text stays, for screen readers and copying)
    canvas.style.opacity = q > 0 ? '1' : '0';
    canvas.dataset.people = String(people.filter(function (o) { return q < o.t + 0.15; }).length);
    canvas.dataset.themeDrawn = c;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = c;
    people.forEach(function (o) {
      var k = Math.max(0, Math.min(1, (q - o.t) / 0.15)); // each person fades in its own random moment
      if (k >= 1) return;
      var e = 1 - Math.pow(1 - k, 3);                     // --ease-out-like, no overshoot
      ctx.globalAlpha = 1 - k;
      person(ctx, o.x + o.dx * e, o.y + o.dy * e, o.s);
    });
    ctx.globalAlpha = 1;
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

  function start() {
    num = document.querySelector('#dashStory .ds-tl-final');
    track = num && num.closest('.ds-tl-track');
    if (!num || !track) return;
    canvas = document.createElement('canvas');
    canvas.className = 'ds-crowd-canvas'; canvas.setAttribute('aria-hidden', 'true');
    num.parentNode.style.position = 'relative';
    num.parentNode.insertBefore(canvas, num.nextSibling);
    ctx = canvas.getContext('2d');
    var place = function () { canvas.style.left = num.offsetLeft + 'px'; canvas.style.top = num.offsetTop + 'px'; };
    var resample = function () { place(); sample(); };
    try {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) queue(); }).observe(track);
    } catch (e) { visible = true; } // no observer: draw on every scroll instead
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', function () { clearTimeout(start.t); start.t = setTimeout(resample, 150); });
    // The theme colours glide for --motion-base when the theme changes: draw now and again once they have settled.
    var retheme = function () { color = ''; queue(); setTimeout(function () { color = ''; queue(); }, 700); };
    window.addEventListener('saber-theme-change', retheme);
    if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', retheme); }
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(resample);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); }, { once: true });
  else setTimeout(start, 0);
})();
