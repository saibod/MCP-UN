// ===================== Story motion (MOTION.md section 10) =====================
// The scroll story on the Dashboard and the Chat's figure blocks. A small
// local helper: IntersectionObserver for "is it in view" and a spring solver
// for every movement - no library. Calm and precise, never celebratory.
//
// What the visitor sees if this file never runs: dashboard-story.js and
// chat-sources.js have already drawn every figure at its final value. This
// file only ever hides something after its watcher is running, and never
// under reduced motion beyond a 150ms opacity fade (rule 5).
//
// Patterns (one per figure, set as data-pattern by the renderers):
//   A  odometer       B  dot grid       C  bars       D  ring       E  line reveal
//   V  an illustration (story-illustrations.js, MOTION.md section 11),
//      revealed at 30% in view, its number rolling in step
(function () {
  'use strict';
  if (typeof IntersectionObserver !== 'function' || typeof requestAnimationFrame !== 'function') return;

  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var RISE = 32;            // px, the reveal's starting offset
  var STEP = 80;            // ms between the parts of one figure
  var LIST_STEP = 120;      // ms between list items (origins, the delivery strip, host bars)
  var FIRST_SCREEN_DELAY = 700; // ms: first-screen figures roll after the page-load reveal

  // ---------- springs ----------
  // A spring's response from 0 to 1, simulated once per setting and then
  // read back by time (and stretched in time where a pattern needs a set
  // duration - the shape, and so the settle, stays the spring's own).
  var CURVES = {};
  function spring(k, c, m) {
    var key = k + '/' + c + '/' + m;
    if (CURVES[key]) return CURVES[key];
    var dt = 1 / 600, x = 0, v = 0, t = 0, xs = [0], vs = [0];
    while (t < 4) {
      var a = (-k * (x - 1) - c * v) / m;
      v += a * dt; x += v * dt; t += dt;
      xs.push(x); vs.push(v);
      if (t > 0.05 && Math.abs(1 - x) < 0.0005 && Math.abs(v) < 0.005) break;
    }
    var T = t;
    function sample(arr, s) {
      if (s >= T) return arr === xs ? 1 : 0;
      var f = s / dt, i = Math.floor(f), r = f - i;
      // The last sample sits a hair before T: past it, hold the end value
      // (reading one step beyond the table gave NaN).
      if (i + 1 >= arr.length) return arr === xs ? 1 : 0;
      return arr[i] + (arr[i + 1] - arr[i]) * r;
    }
    return (CURVES[key] = { T: T, x: function (s) { return sample(xs, s); }, v: function (s) { return sample(vs, s); } });
  }
  var SPRING = spring(170, 22, 1);  // reveals, digits: under 1% overshoot
  var HEAVY = spring(120, 16, 1);   // bars, rings, the left-most digit: about 3%
  var CHIP = spring(170, 19, 1);    // change chips: about 3%
  var DOT = spring(170, 12, 1);     // a lit dot: 0.6 -> 1.08 -> 1

  // ---------- one clock for every movement ----------
  var running = [], ticking = false;
  function frame(now) {
    for (var i = running.length - 1; i >= 0; i--) {
      var a = running[i];
      if (a.start == null) a.start = now + a.delay;
      if (now < a.start) continue;
      var s = Math.min(a.curve.T, ((now - a.start) / a.duration) * a.curve.T);
      var x = a.curve.x(s);
      var vel = a.curve.v(s) * a.curve.T / (a.duration / 1000); // in units of (to - from) per second
      // One movement that throws is dropped at its final value; it never
      // stops the clock for everything else on the page.
      try {
        a.update(a.from + (a.to - a.from) * x, (a.to - a.from) * vel);
        if (s >= a.curve.T) {
          running.splice(i, 1);
          a.update(a.to, 0);
          if (a.done) a.done();
        }
      } catch (err) {
        var k = running.indexOf(a);
        if (k >= 0) running.splice(k, 1);
        console.warn('Story motion: a movement stopped early:', err);
        try { a.update(a.to, 0); if (a.done) a.done(); } catch (e2) {}
      }
    }
    if (running.length) requestAnimationFrame(frame); else ticking = false;
  }
  function animate(o) {
    var a = { curve: o.curve || SPRING, from: o.from == null ? 0 : o.from, to: o.to == null ? 1 : o.to,
      delay: o.delay || 0, update: o.update, done: o.done, start: null };
    a.duration = o.duration || a.curve.T * 1000;
    a.update(a.from, 0); // starting state at once: nothing flashes before its first frame
    if (CLOCK) return CLOCK.add(a);
    running.push(a);
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
    return a;
  }
  function later(fn, ms) { if (CLOCK) CLOCK.later(fn, ms); else setTimeout(fn, ms); }

  // ---------- the scroll clock (MOTION.md section 15) ----------
  // A figure's whole movement - parts rising, digits rolling, bars, dots,
  // its illustration - is recorded once on a virtual clock, then replayed
  // as a function of the scroll: scrolling down plays it, scrolling up
  // rewinds it, and it stops when the scroll stops. Nothing plays by itself.
  var CLOCK = null;
  function Recorder() { this.now = 0; this.tw = []; this.ev = []; this.total = 0; this.after = []; this.odos = []; }
  // A landed odometer goes back to its plain text (so it reads and copies
  // as the number itself); scrolling back up puts the columns back.
  function odoRest(el) {
    var o = el.__odo;
    if (!o || el.__odoRest) return;
    el.__odoRest = true;
    el.textContent = o.final;
    el.removeAttribute('aria-label');
  }
  function odoWake(el) {
    var o = el.__odo;
    if (!o || !el.__odoRest) return;
    el.__odoRest = false;
    el.innerHTML = o.html;
    el.setAttribute('aria-label', o.final);
    var strips = el.querySelectorAll('.odo-strip');
    o.cols.forEach(function (c, i) { c.strip = strips[i]; });
    o.unit = el.querySelector('.odo-unit');
  }
  Recorder.prototype.add = function (a) {
    a.t0 = this.now + a.delay; a.t1 = a.t0 + a.duration;
    this.tw.push(a);
    this.ev.push({ t: a.t1, fn: function () { a.update(a.to, 0); if (a.done) a.done(); } });
    this.total = Math.max(this.total, a.t1);
    return a;
  };
  Recorder.prototype.later = function (fn, ms) {
    var t = this.now + (ms || 0);
    this.ev.push({ t: t, fn: fn }); this.total = Math.max(this.total, t);
  };
  Recorder.prototype.run = function () {
    var prev = CLOCK, guard = 0;
    CLOCK = this;
    try {
      while (this.ev.length && guard++ < 6000) {
        var k = 0;
        for (var i = 1; i < this.ev.length; i++) if (this.ev[i].t < this.ev[k].t) k = i;
        var e = this.ev.splice(k, 1)[0];
        this.now = e.t;
        try { e.fn(); } catch (err) { console.warn('Story motion: a recorded step failed:', err); }
      }
    } finally { CLOCK = prev; }
  };
  // Not-started movements are set to their start (the earliest wins), then
  // the started ones are applied in order, so every frame is exact both ways.
  Recorder.prototype.render = function (T) {
    var i, a;
    for (i = this.tw.length - 1; i >= 0; i--) { a = this.tw[i]; if (T < a.t0) a.update(a.from, 0); }
    for (i = 0; i < this.tw.length; i++) {
      a = this.tw[i];
      if (T < a.t0) continue;
      var s = Math.min(a.curve.T, ((T - a.t0) / a.duration) * a.curve.T);
      a.update(a.from + (a.to - a.from) * a.curve.x(s), 0);
    }
  };
  // One thing at a time (round 4, MOTION.md section 17). The movements a
  // figure recorded overlap (its parts rise 80ms apart; walkers leave 80ms
  // apart; dots light 12ms apart). Here they are laid out again one after
  // another: a "beat" is what belongs together (one odometer's columns, or
  // everything that starts at the same moment), and each beat starts when
  // the one before is 92% done. A run of overlapping beats keeps its
  // original length, so a crowd of 21 walkers still takes the time the
  // crowd took, but they now go one by one. Pauses that were there (a held
  // moment before a small count lights) are kept.
  var OV = 0.08;
  Recorder.prototype.serialize = function () {
    var tw = this.tw;
    if (tw.length < 2) return;
    var beats = [], byKey = {};
    tw.forEach(function (a, idx) {
      var k = a.key != null ? 'k:' + a.key : 't:' + Math.round(a.t0);
      var b = byKey[k];
      if (!b) { b = byKey[k] = { s: a.t0, e: a.t1, tw: [], odo: a.key != null && String(a.key).indexOf('odo') === 0, i: idx }; beats.push(b); }
      b.tw.push(a); b.s = Math.min(b.s, a.t0); b.e = Math.max(b.e, a.t1);
    });
    // In time order; at the same moment, a number rolls before its drawing plays.
    beats.sort(function (x, y) { return x.s - y.s || (y.odo - x.odo) || x.i - y.i; });
    var clusters = [], c = null;
    beats.forEach(function (b) {
      if (c && !b.odo && !c.odo && b.s < c.e - 1) { c.beats.push(b); c.e = Math.max(c.e, b.e); }
      else { c = { s: b.s, e: b.e, beats: [b], odo: b.odo }; clusters.push(c); }
    });
    var prev = null;
    clusters.forEach(function (c) {
      var start = prev ? Math.max(prev.ne - OV * (prev.ne - prev.ns), prev.ns + (c.s - prev.s)) : c.s;
      var D = 0, n = c.beats.length;
      c.beats.forEach(function (b, j) { D += (b.e - b.s) * (j < n - 1 ? 1 - OV : 1); });
      var f = D > 0 ? (c.e - c.s) / D : 1, x = start;
      c.beats.forEach(function (b, j) {
        b.tw.forEach(function (a) {
          a.t0 = x + (a.t0 - b.s) * f;
          a.duration = Math.max(1, a.duration * f);
          a.t1 = a.t0 + a.duration;
        });
        x += (b.e - b.s) * f * (j < n - 1 ? 1 - OV : 1);
      });
      c.ns = start; c.ne = x;
      prev = c;
    });
    var total = 0;
    tw.forEach(function (a) { total = Math.max(total, a.t1); });
    this.total = total;
  };
  function lastFor(curve, duration) { return duration || curve.T * 1000; }

  // ---------- reveal: rise 32px into place ----------
  function rise(el, delay, done) {
    el.style.willChange = 'transform, opacity';
    animate({ delay: delay, update: function (x) {
      el.style.opacity = String(Math.min(1, Math.max(0, x)));
      el.style.transform = 'translateY(' + (RISE * (1 - x)).toFixed(2) + 'px)';
    }, done: function () {
      el.style.opacity = ''; el.style.transform = ''; el.style.willChange = '';
      if (done) done();
    } });
  }
  function fadeIn(el, delay, done) {
    el.style.willChange = 'opacity';
    animate({ delay: delay, update: function (x) { el.style.opacity = String(Math.min(1, Math.max(0, x))); },
      done: function () { el.style.opacity = ''; el.style.willChange = ''; if (done) done(); } });
  }

  // ---------- masks: a line slides up from behind its own edge ----------
  function maskWrap(el) {
    if (el.__masked) return;
    el.__masked = true;
    var inner = document.createElement('span');
    inner.className = 'ds-mask-in';
    while (el.firstChild) inner.appendChild(el.firstChild);
    var outer = document.createElement('span');
    outer.className = 'ds-mask';
    outer.appendChild(inner);
    el.appendChild(outer);
  }
  function slide(inner, delay, done) {
    inner.style.willChange = 'transform';
    animate({ delay: delay, update: function (x) { inner.style.transform = 'translateY(' + (100 * (1 - x)).toFixed(2) + '%)'; },
      done: function () { inner.style.transform = ''; inner.style.willChange = ''; if (done) done(); } });
  }
  // Big headlines, line by line: the words are grouped by the line they sit
  // on, each line slides up through its mask, then the heading is restored
  // to plain markup so it reflows normally afterwards.
  function revealHeadline(h, done) {
    var original = h.innerHTML;
    var tokens = [];
    Array.prototype.slice.call(h.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { tokens.push(document.createTextNode(' ')); return; }
          var s = document.createElement('span'); s.textContent = w; tokens.push(s);
        });
      } else tokens.push(n.cloneNode(true));
    });
    h.innerHTML = '';
    tokens.forEach(function (t) { h.appendChild(t); });
    var lines = [], top = null;
    tokens.forEach(function (t) {
      if (t.nodeType !== 1) { if (lines.length) lines[lines.length - 1].push(t); return; }
      var y = t.offsetTop;
      if (top === null || Math.abs(y - top) > 2) { lines.push([]); top = y; }
      lines[lines.length - 1].push(t);
    });
    h.innerHTML = '';
    var inners = lines.map(function (line) {
      var outer = document.createElement('span'); outer.className = 'ds-mask ds-mask-line';
      var inner = document.createElement('span'); inner.className = 'ds-mask-in';
      line.forEach(function (t) { inner.appendChild(t); });
      outer.appendChild(inner); h.appendChild(outer);
      return inner;
    });
    h.style.opacity = '1';
    inners.forEach(function (inner, i) {
      slide(inner, i * STEP, i === inners.length - 1 ? function () { h.innerHTML = original; h.style.opacity = ''; if (done) done(); } : null);
    });
  }

  // ---------- A: the odometer ----------
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function buildOdometer(el) {
    if (el.__odo) return el.__odo;
    var final = el.textContent;
    var m = /^(\D*?)(\d[\d,.]*\d|\d)(.*)$/.exec(final);
    if (!m) return null;
    var prefix = m[1], body = m[2], suffix = m[3];
    var digits = body.replace(/\D/g, '').length;
    var cols = [], html = '', di = 0;
    for (var i = 0; i < body.length; i++) {
      var ch = body[i];
      if (/\d/.test(ch)) {
        var turns = digits === 1 ? 1 : Math.round(2 * di / (digits - 1)); // left 0 ... right 2 full turns
        var target = turns * 10 + (+ch), strip = '';
        for (var j = 0; j <= target; j++) strip += '<span>' + (j % 10) + '</span>';
        html += '<span class="odo-col"><span class="odo-ph">' + ch + '</span><span class="odo-strip">' + strip + '</span></span>';
        cols.push({ target: target, index: di });
        di++;
      } else html += '<span class="odo-sep">' + esc(ch) + '</span>';
    }
    var unit = /[A-Za-z]/.test(suffix) && /^\s/.test(suffix);
    el.setAttribute('aria-label', final);
    // (o.html below lets a scroll-driven roll put the columns back after
    // the plain number was restored.)
    // Only the figure itself is unbreakable; a word before it ("Sudan") or a
    // unit after it ("million") wraps at its space exactly as the plain text
    // does, so the rolling number never sticks out on a narrow phone.
    var word = /\s$/.test(prefix) ? prefix : '', sym = word ? '' : prefix;
    el.innerHTML = '<span class="sr-only">' + esc(final) + '</span><span class="odo" aria-hidden="true">' +
      (word ? esc(word) : '') + '<span class="odo-n">' +
      (sym ? '<span class="odo-sep">' + esc(sym) + '</span>' : '') + html +
      (suffix && !unit ? '<span class="odo-sep">' + esc(suffix) + '</span>' : '') + '</span>' +
      (unit ? ' <span class="odo-unit">' + esc(suffix.replace(/^\s+/, '')) + '</span>' : '') +
      '</span>';
    var strips = el.querySelectorAll('.odo-strip');
    cols.forEach(function (c, i) { c.strip = strips[i]; });
    var unitEl = el.querySelector('.odo-unit');
    if (unitEl) unitEl.style.opacity = '0';
    return (el.__odo = { final: final, cols: cols, unit: unitEl, html: el.innerHTML });
  }
  // Roll every column to its digit. The right-most spins furthest and lands
  // first; the left-most lands last, on the heavy spring. Fast digits blur
  // with their speed (up to 3px) and are sharp at rest.
  var COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var ODO_ID = 0;
  function rollOdometer(el, total, done) {
    var o = buildOdometer(el);
    if (!o) { if (done) done(); return; }
    var key = el.__beatKey || ('odo' + (++ODO_ID)); // one number = one beat (Recorder.serialize)
    total = total || 1600;
    var first = Math.max(600, total * 0.75); // 1.2s when the whole takes 1.6s
    var n = o.cols.length, left = n;
    var lh = o.cols.length ? o.cols[0].strip.parentNode.offsetHeight || 1 : 1;
    o.cols.forEach(function (c, i) {
      var land = n === 1 ? total : total - (total - first) * (i / (n - 1));
      var blur = !COARSE || i >= n - 2; // phones: blur the two fastest columns only
      c.strip.style.willChange = 'transform' + (blur ? ', filter' : '');
      var col = animate({ curve: i === 0 && n > 1 ? HEAVY : SPRING, duration: land, from: 0, to: c.target,
        update: function (pos, vel) {
          c.strip.style.transform = 'translateY(' + (-pos * lh).toFixed(2) + 'px)';
          if (blur) {
            var b = Math.min(3, Math.abs(vel * lh) / 900);
            c.strip.style.filter = b > 0.15 ? 'blur(' + b.toFixed(2) + 'px)' : '';
          }
        },
        done: function () {
          c.strip.style.filter = ''; c.strip.style.willChange = '';
          if (--left === 0) finish();
        } });
      if (col) col.key = key;
    });
    if (!n) finish();
    function finish() {
      if (CLOCK) { // scroll-driven: the roll can rewind (see odoRest / odoWake)
        CLOCK.odos.push(el);
        if (o.unit) animate({ update: function (x) { if (o.unit) o.unit.style.opacity = String(Math.min(1, Math.max(0, x))); }, done: function () { if (done) done(); } });
        else if (done) done();
        return;
      }
      var restore = function () { el.textContent = o.final; el.removeAttribute('aria-label'); el.__odo = null; if (done) done(); };
      if (o.unit) fadeIn(o.unit, 0, restore); else restore();
    }
  }

  // ---------- B: dot grids ----------
  function prepareDots(grid) {
    var lit = Array.prototype.slice.call(grid.querySelectorAll('.ds-dot-on:not(.ds-off)'));
    lit.forEach(function (d) { d.style.opacity = '0'; d.style.transform = 'scale(0.6)'; });
    return lit;
  }
  // Diagonal wave from the top left, 12ms per dot. A small count (3 of 100,
  // 1 of 8, 9 of 365) shows the whole grid dim first, holds 300ms, then
  // lights its few dots slowly, 150ms each: the emptiness is the point.
  function lightDots(grid, done) {
    var rows = Array.prototype.slice.call(grid.querySelectorAll('[data-ds-row]'));
    var lit = [];
    rows.forEach(function (row, r) {
      Array.prototype.slice.call(row.children).forEach(function (cell, c) {
        var on = cell.querySelector('.ds-dot-on:not(.ds-off)');
        if (on) lit.push({ el: on, d: r + c, r: r });
      });
    });
    lit.sort(function (a, b) { return a.d - b.d || a.r - b.r; });
    var small = lit.length <= 10;
    var hold = small ? 300 : 0, step = small ? 150 : 12;
    var count = lit.length;
    lit.forEach(function (it, i) {
      var el = it.el;
      el.style.willChange = 'transform, opacity';
      animate({ curve: DOT, delay: hold + i * step, from: 0.6, to: 1,
        update: function (s) {
          el.style.transform = 'scale(' + s.toFixed(3) + ')';
          el.style.opacity = String(Math.min(1, Math.max(0, (s - 0.6) / 0.4)));
        },
        done: function () {
          el.style.transform = ''; el.style.opacity = ''; el.style.willChange = '';
          if (--count === 0 && done) done(lit[lit.length - 1].el);
        } });
    });
    if (!lit.length && done) done(null);
    return hold + Math.max(0, lit.length - 1) * step + DOT.T * 1000;
  }

  // ---------- C: bars ----------
  function prepareBars(scope) {
    scope.querySelectorAll('.ds-fill').forEach(function (f) { f.style.transform = 'scaleX(0)'; });
  }
  function growBars(scope, duration, done) {
    var fills = Array.prototype.slice.call(scope.querySelectorAll('.ds-fill'));
    var oneByOne = !!scope.querySelector('.ds-ranked');
    var left = fills.length;
    fills.forEach(function (f, i) {
      var delay = oneByOne ? i * LIST_STEP : 0;
      f.style.willChange = 'transform';
      animate({ curve: HEAVY, duration: duration, delay: delay,
        update: function (x) { f.style.transform = 'scaleX(' + Math.max(0, x).toFixed(4) + ')'; },
        done: function () { f.style.transform = ''; f.style.willChange = ''; if (--left === 0 && done) done(); } });
      // A ranked bar's value label rolls and finishes as its bar settles.
      var label = oneByOne && f.closest('li') && f.closest('li').querySelector('.ds-rank-val');
      if (label) later(function () { rollOdometer(label, duration); }, delay);
    });
    if (!fills.length && done) done();
  }

  // ---------- D: rings ----------
  var RING_C = 2 * Math.PI * 52;
  function prepareRing(r) {
    var arc = r.querySelector('.ds-ring-arc'), tip = r.querySelector('.ds-ring-tip');
    arc.setAttribute('stroke-dashoffset', RING_C.toFixed(2));
    tip.setAttribute('transform', 'rotate(0 60 60)');
  }
  function sweepRing(r, duration, done) {
    var pct = parseFloat(r.dataset.ring) / 100;
    var arc = r.querySelector('.ds-ring-arc'), tip = r.querySelector('.ds-ring-tip');
    animate({ curve: HEAVY, duration: duration, update: function (x) {
      arc.setAttribute('stroke-dashoffset', (RING_C * (1 - pct * x)).toFixed(2));
      tip.setAttribute('transform', 'rotate(' + (360 * pct * x).toFixed(2) + ' 60 60)');
    }, done: function () { if (done) done(tip.querySelector('.ds-ring-glow')); } });
  }

  // ---------- one breathing glow per chapter ----------
  var breathers = [];
  function breathe(chapter, el) {
    if (!chapter || !el || chapter.__breathing) return;
    chapter.__breathing = true;
    el.classList.add('ds-breathe');
    breathers.push({ chapter: chapter, el: el });
    if (breathIO) breathIO.observe(chapter);
  }
  var breathIO = null; // created with the other watchers, inside their guard

  // ---------- caveats wait for their chapter's figures ----------
  function chapterOf(el) { return el.closest('.ds-chapter, .ds-hero, .cb-newest'); }
  function figureLanded(fig) {
    var ch = chapterOf(fig);
    if (!ch) return;
    ch.__landed = (ch.__landed || 0) + 1;
    flushCaveats(ch);
  }
  function figuresIn(ch) { return ch.querySelectorAll('[data-pattern]').length; }
  function flushCaveats(ch) {
    if ((ch.__landed || 0) < figuresIn(ch)) return;
    (ch.__waiting || []).forEach(function (c) { fadeIn(c, 0); });
    ch.__waiting = [];
  }

  // ---------- the zero state, then the landing ----------
  // What an illustration is given: the shared clock and springs, the
  // odometer, and this chapter's one breathing glow.
  function api(unit) {
    var ch = chapterOf(unit);
    return { animate: animate, SPRING: SPRING, HEAVY: HEAVY, CHIP: CHIP, DOT: DOT, STEP: STEP, LIST_STEP: LIST_STEP,
      roll: function (el, d) { rollOdometer(el, d); }, later: later,
      breathe: function (el) { if (CLOCK) CLOCK.after.push(function () { breathe(ch, el); }); else breathe(ch, el); } };
  }
  function visOf(unit) {
    var el = unit.querySelector('[data-vis]');
    var V = el && window.__storyVis && window.__storyVis[el.dataset.vis];
    return V ? { el: el, V: V } : null;
  }
  function prepare(unit) {
    var p = unit.dataset.pattern;
    if (p === 'V') {
      var v = visOf(unit);
      if (v && !v.el.__prepped) {
        try { v.V.prep(v.el, api(unit)); v.el.__prepped = true; }
        catch (e) { console.warn('Story illustration shown at its final frame:', e); v.el.__broken = true; }
      }
    }
    if (p === 'E') {
      // Hidden behind their masks and at zero before the waiting mark is
      // lifted, so nothing shows at its final value ahead of its turn.
      unit.querySelectorAll('.ds-origin-name, .ds-origin-line').forEach(maskWrap);
      unit.querySelectorAll('.ds-mask-in').forEach(function (m) { m.style.transform = 'translateY(105%)'; });
      unit.querySelectorAll('.ds-origin-val.ds-count').forEach(buildOdometer);
      return;
    }
    if (unit.classList.contains('ds-step')) {
      unit.querySelectorAll('.ds-line').forEach(maskWrap);
      unit.querySelectorAll('.ds-line .ds-mask-in').forEach(function (m) { m.style.transform = 'translateY(105%)'; });
    }
    var nums = unit.querySelectorAll('.ds-num.ds-count');
    if (unit.matches('.ds-num.ds-count')) nums = [unit];
    Array.prototype.forEach.call(nums, buildOdometer);
    unit.querySelectorAll('.ds-dots').forEach(prepareDots);
    prepareBars(unit);
    unit.querySelectorAll('.ds-ring').forEach(prepareRing);
    unit.querySelectorAll('.ds-rank-val.ds-count').forEach(buildOdometer);
    unit.querySelectorAll('.ds-chip').forEach(function (c) { c.style.opacity = '0'; c.style.transform = 'scale(0.9)'; });
  }
  function chipIn(unit) {
    unit.querySelectorAll('.ds-chip').forEach(function (c) {
      c.style.willChange = 'transform, opacity';
      animate({ curve: CHIP, delay: 200, from: 0.9, to: 1, update: function (s) {
        c.style.transform = 'scale(' + s.toFixed(3) + ')';
        c.style.opacity = String(Math.min(1, Math.max(0, (s - 0.9) / 0.1)));
      }, done: function () { c.style.transform = ''; c.style.opacity = ''; c.style.willChange = ''; } });
    });
  }
  // Numbers that arrive with the first screen, and list items, share one
  // queue per chapter: a number starts when the one before it has landed
  // (lists cascade, below). Figures further down are queued whole instead
  // (queueFigure), so they never wait on screen at zero.
  function land(unit) {
    var ch = chapterOf(unit) || document.body;
    ch.__queue = ch.__queue || [];
    ch.__queue.push(unit);
    if (!ch.__busy) next(ch);
    else if (ch.__pastCatch && ch.__go) ch.__go(); // the one playing is past the catch-up mark
  }
  // In a list (the delivery strip, the origins) several items share one
  // screen, and waiting for each to land left the rest sitting at zero, so
  // the next one starts 450ms after the one before it: a calm cascade led
  // by one number at a time.
  var CASCADE = 450;
  function next(ch) {
    var unit = ch.__queue.shift();
    if (!unit) { ch.__busy = false; return; }
    ch.__busy = true;
    var moved = false;
    var go = function () { if (!moved) { moved = true; next(ch); } };
    ch.__go = go; ch.__pastCatch = false;
    // Catch-up (section 11): a long illustration holds the next number back
    // for at most 1.6s while something is waiting.
    setTimeout(function () { if (moved) return; ch.__pastCatch = true; if (ch.__queue.length) go(); }, CATCH_UP);
    var lands = play(unit, go);
    if (unit.__onPlay) unit.__onPlay(lands);
    if (isList(unit)) setTimeout(go, CASCADE);
  }
  function isList(u) { return u.classList.contains('ds-step') || u.classList.contains('ds-origin') || !!u.closest('.cb-newest'); }
  function play(unit, landed) {
    var p = unit.dataset.pattern;
    var ch = chapterOf(unit);
    var num = unit.matches('.ds-num') ? unit : unit.querySelector('.ds-num.ds-count');
    var finished = function () { chipIn(unit); if (!CLOCK) figureLanded(unit); landed(); };
    // Returns roughly how long until it lands, so the next figure can be
    // brought in just before.
    if (p === 'V') {
      var v = visOf(unit);
      if (v && v.el.__prepped && !v.el.__broken) {
        var once = false;
        try {
          return v.V.play(v.el, api(unit), function () { if (!once) { once = true; finished(); } }, num);
        } catch (e) { console.warn('Story illustration stopped early:', e); }
      }
      if (num) rollOdometer(num, 1600, finished); else finished();
      return 1600;
    }
    if (p === 'B') {
      var grid = unit.querySelector('.ds-dots');
      var t = lightDots(grid, function (lastDot) { api(unit).breathe(lastDot); finished(); });
      if (num) rollOdometer(num, Math.max(700, t - 150));
      return t;
    } else if (p === 'C') {
      growBars(unit, 1200, finished);
      if (num) rollOdometer(num, 1200);
      return 1200 + 4 * LIST_STEP;
    } else if (p === 'D') {
      var r = unit.querySelector('.ds-ring');
      sweepRing(r, 1400, function (glow) { api(unit).breathe(glow); finished(); });
      if (num) rollOdometer(num, 1400);
      return 1400;
    } else if (p === 'E') {
      var name = unit.querySelector('.ds-origin-name .ds-mask-in'), line = unit.querySelector('.ds-origin-line .ds-mask-in');
      var val = unit.querySelector('.ds-origin-val');
      if (name) slide(name, 0);
      if (val) rollOdometer(val, 1200, finished); else finished();
      if (line) slide(line, 100);
      return 1200;
    }
    // A: the odometer, then (on a strip item) its line slides in 100ms behind.
    var stripLine = unit.classList.contains('ds-step') ? unit.querySelector('.ds-line .ds-mask-in') : null;
    if (stripLine) slide(stripLine, 100);
    if (num) rollOdometer(num, 1600, finished); else finished();
    if (unit.querySelectorAll('.ds-fill').length) growBars(unit, 1200);
    return 1600;
  }

  // The parts of one figure arrive in order, 80ms apart: number, line,
  // visual, meta. Then its number pattern plays.
  function parts(unit) {
    if (unit.matches('.ds-num') || unit.dataset.pattern === 'E') return [];
    return Array.prototype.slice.call(unit.children).filter(function (c) {
      return !(unit.classList.contains('ds-step') && c.classList.contains('ds-line'));
    });
  }
  function revealUnit(unit, delay, then) {
    var arrive = then || land;
    if (REDUCED || !unit.dataset.pattern) unit.removeAttribute('data-ds-pending');
    if (REDUCED) {
      unit.style.opacity = '0';
      try { unit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: delay, easing: 'ease-in-out', fill: 'backwards' }); } catch (e) {}
      unit.style.opacity = '';
      return;
    }
    if (unit.classList.contains('ds-head') || unit.classList.contains('cb-title')) {
      setTimeout(function () { revealHeadline(unit); }, delay);
      return;
    }
    if (unit.classList.contains('ds-caveat')) {
      var ch = chapterOf(unit);
      unit.style.opacity = '0';
      if (!ch) { fadeIn(unit, delay); return; }
      (ch.__waiting = ch.__waiting || []).push(unit);
      flushCaveats(ch);
      setTimeout(function () { if (unit.style.opacity === '0') fadeIn(unit, 0); }, 4000); // never left hidden
      return;
    }
    if (!unit.dataset.pattern) { rise(unit, delay); return; }
    prepare(unit);
    unit.removeAttribute('data-ds-pending');
    if (unit.dataset.pattern === 'E') { later(function () { arrive(unit); }, delay); return; }
    var ps = parts(unit);
    if (!ps.length) { rise(unit, delay, function () { arrive(unit); }); return; }
    ps.forEach(function (part, i) { rise(part, delay + i * STEP, i === ps.length - 1 ? function () { arrive(unit); } : null); });
  }

  // Figures (not list items) arrive one at a time within a chapter: while
  // one rolls, the next stays out of sight; it rises in during the last
  // half-second of that roll, and its own roll starts when that one has
  // landed. Two numbers never roll together, and none waits at zero.
  var LEAD = 500; // ms before the previous figure lands that the next one rises in
  var CATCH_UP = 1600; // ms: the longest gap while figures are waiting (MOTION.md section 11)
  function queueFigure(unit) {
    var ch = chapterOf(unit) || document.body;
    ch.__figs = ch.__figs || [];
    ch.__figs.push(unit);
    if (!ch.__figBusy) nextFigure(ch);
  }
  function nextFigure(ch) {
    var unit = ch.__figs.shift();
    if (!unit) { ch.__figBusy = false; return; }
    ch.__figBusy = true;
    var moved = false;
    var go = function () { if (!moved) { moved = true; nextFigure(ch); } };
    // Catching up: when figures are already waiting behind this one (a fast
    // scroll), the next starts at most one odometer length (1.6s) later,
    // so a long illustration never leaves the screen empty for long.
    unit.__onPlay = function (lands) {
      var wait = Math.max(0, lands - LEAD);
      if (ch.__figs.length) wait = Math.min(wait, CATCH_UP);
      setTimeout(go, wait);
    };
    revealUnit(unit, 0, function (u) { land(u); });
    // Catch-up, counted from when this figure starts rising in.
    setTimeout(function () { if (ch.__figs.length) go(); }, CATCH_UP);
    setTimeout(go, 6000); // a figure that never plays (scrolled past) cannot hold the rest back
  }

  // ---------- watching ----------
  var revealIO, visIO, firstIO;
  try {
    breathIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        breathers.forEach(function (b) { if (b.chapter === e.target) b.el.classList.toggle('ds-breathe-paused', !e.isIntersecting); });
      });
    });
    // The two watchers (20% and 30%) report separately; what arrives in the
    // same moment is gathered and taken in page order, so a figure lower
    // down never jumps the queue ahead of the one above it.
    var batch = [], batchTimer = null;
    var onReveal = function (entries, io) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        batch.push(e.target);
      });
      if (batch.length && !batchTimer) batchTimer = setTimeout(flushBatch, 0);
    };
    var flushBatch = function () {
      batchTimer = null;
      var units = batch.sort(function (a, b) { return a.compareDocumentPosition(b) & 2 ? 1 : -1; });
      batch = [];
      var n = 0, listN = 0;
      units.forEach(function (u) {
        var list = isList(u);
        if (!REDUCED && !list && u.dataset.pattern && !u.matches('.ds-num')) { queueFigure(u); return; }
        revealUnit(u, list ? (listN++) * LIST_STEP : (n++) * STEP);
      });
    };
    revealIO = new IntersectionObserver(onReveal, { threshold: 0.2 });
    // Illustrations start when 30% of their figure is in view (section 11).
    visIO = new IntersectionObserver(onReveal, { threshold: 0.3 });
    // First-screen figures are not held back (the page-load reveal brings
    // them in), but their numbers still roll - once that entrance is done.
    firstIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        firstIO.unobserve(e.target);
        setTimeout(function () { land(e.target); }, FIRST_SCREEN_DELAY);
      });
    }, { threshold: 0.2 });
  } catch (err) {
    console.warn('Story motion unavailable; every figure is shown at its final value:', err);
    return;
  }

  // One unit on the scroll: its movement recorded, then driven by its
  // position (figures from 85% to 30% of the screen, text to 55%).
  // How much of a screen's scroll a unit gets (MOTION.md section 17): about
  // 40vh for a figure, less for one item of a list, little for a line.
  function weightOf(unit) {
    if (unit.classList.contains('ds-origin')) return 28;
    if (unit.dataset.pattern) return 40;
    return 14;
  }
  function scrollUnit(unit) {
    var rec = new Recorder(), prev = CLOCK;
    // On the Dashboard story (round 4) a card is hidden until its turn, and
    // its parts then come one after another.
    var story = !!unit.closest('#dashStory');
    var card = story && unit.classList.contains('ds-card');
    CLOCK = rec;
    try {
      var simple = unit.classList.contains('ds-head') || unit.classList.contains('cb-title') || unit.classList.contains('ds-caveat') || !unit.dataset.pattern;
      if (simple) rise(unit, 0);
      else {
        if (card) rise(unit, 0); // the card arrives with its first part, as one beat
        revealUnit(unit, 0, function (u) { play(u, function () {}); });
      }
    } finally { CLOCK = prev; }
    rec.run();
    if (story) rec.serialize();
    unit.removeAttribute('data-ds-pending');
    if (!rec.tw.length) return;
    var breathed = false;
    var item = window.ScrollScenes.add(unit, { render: function (el, p) {
      if (p >= 1) {
        rec.render(rec.total); rec.odos.forEach(odoRest);
        if (card) { unit.style.transform = ''; unit.style.opacity = ''; unit.style.willChange = ''; } // its hover lift works again
      }
      else { rec.odos.forEach(odoWake); rec.render(p * rec.total); }
      if (p >= 1 && !breathed) { breathed = true; rec.after.forEach(function (f) { try { f(); } catch (e) {} }); }
    } }, { end: unit.dataset.pattern ? 0.3 : 0.55, weight: weightOf(unit) });
    if (!item) rec.render(rec.total);
  }
  function armScroll(panel) {
    panel.querySelectorAll('[data-ds-reveal]').forEach(function (u) {
      if (u.__scrollArmed) return;
      u.__scrollArmed = true;
      try { scrollUnit(u); } catch (e) { console.warn('Story motion: shown without motion:', e); u.removeAttribute('data-ds-pending'); }
    });
    startScrollEffects();
  }

  function arm(panel) {
    if (!REDUCED) {
      if (window.ScrollScenes) armScroll(panel);
      else document.addEventListener('DOMContentLoaded', function () { if (window.ScrollScenes) armScroll(panel); }, { once: true });
      return;
    }
    var fold = window.innerHeight;
    panel.querySelectorAll('[data-ds-reveal]').forEach(function (u) {
      if (u.hasAttribute('data-ds-pending')) return;
      if (u.getBoundingClientRect().top < fold) {
        if (!REDUCED && u.dataset.pattern) { prepare(u); firstIO.observe(u); }
        return;
      }
      // A line reveal (E) waits behind its masks, so they exist from the start.
      if (!REDUCED && u.dataset.pattern === 'E') u.querySelectorAll('.ds-origin-name, .ds-origin-line').forEach(maskWrap);
      u.setAttribute('data-ds-pending', '');
      (u.dataset.pattern === 'V' ? visIO : revealIO).observe(u);
    });
    if (!REDUCED) startScrollEffects();
  }
  function armWhenShown(id) {
    var panel = document.getElementById(id);
    if (!panel) return;
    // "Shown" means actually on screen: at load a deep link (#chat) keeps the
    // Dashboard marked active but hidden for a moment, and measuring it then
    // would treat every figure as first-screen and leave it at zero.
    var shown = function () { return panel.classList.contains('active') && panel.getClientRects().length > 0; };
    try {
      if (shown()) { arm(panel); return; }
      if (typeof MutationObserver !== 'function') return;
      var mo = new MutationObserver(function () {
        if (!shown()) return;
        mo.disconnect();
        arm(panel);
      });
      mo.observe(panel, { attributes: true, attributeFilter: ['class'] });
    } catch (err) {
      // Rule 5: whatever went wrong, nothing stays hidden.
      panel.querySelectorAll('[data-ds-pending]').forEach(function (u) { u.removeAttribute('data-ds-pending'); });
      console.warn('Story motion: shown without motion:', err);
    }
  }

  // ---------- scroll-linked: parallax and the hand-off ----------
  // Desktop only for parallax: big numbers drift at most 40px across the
  // viewport. Every chapter, as it leaves, fades towards 0.4 so the next
  // one leads.
  var scrollOn = false, queued = false;
  var DESKTOP = window.matchMedia ? window.matchMedia('(min-width: 1024px) and (pointer: fine)') : null;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      var vh = window.innerHeight, half = vh / 2;
      document.querySelectorAll('.tab-panel.active .ds-chapter, .tab-panel.active .ds-hero').forEach(function (ch) {
        var r = ch.getBoundingClientRect();
        var op = 1;
        if (r.bottom < half) op = 0.4 + 0.6 * Math.max(0, r.bottom) / half;
        var v = op > 0.995 ? '' : op.toFixed(3);
        if (ch.style.opacity !== v) ch.style.opacity = v;
      });
      if (!DESKTOP || !DESKTOP.matches) return;
      document.querySelectorAll('.tab-panel.active .ds-num').forEach(function (n) {
        if (n.closest('.ds-ring')) return;
        var r = n.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var off = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - half) / half));
        n.style.translate = '0 ' + (-off * 20).toFixed(1) + 'px';
      });
    });
  }
  function startScrollEffects() {
    if (scrollOn) return;
    scrollOn = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  armWhenShown('tab-dashboard');
  armWhenShown('tab-chat');

  window.__storyMotion = { spring: spring, SPRING: SPRING, HEAVY: HEAVY, CHIP: CHIP, DOT: DOT };
})();
