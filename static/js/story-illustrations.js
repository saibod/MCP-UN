// ===================== Story illustrations: their movements (MOTION.md section 11) =====================
// Each illustration on the Dashboard (drawn at its final frame by
// dashboard-story.js) has two functions here:
//   prep(el, M)        sets its starting frame, just before it rises in;
//   play(el, M, done)  moves it to the final frame and calls done() when it
//                      has landed; returns roughly how long that takes (ms).
// story-motion.js calls them when the figure is 30% in view, once, and
// passes M: its spring clock and tokens, so every movement here uses the
// same springs as the rest of the story. Nothing here runs under reduced
// motion: the final frame is what is already drawn. Only transform and
// opacity move, plus stroke-dashoffset on drawn lines (decision K, M).
(function () {
  'use strict';
  var V = window.__storyVis = {};
  function all(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function f2(n) { return n.toFixed(2); }
  // SVG groups keep their own translate in the transform attribute; these
  // add a movement on top and put the original back when it lands.
  function baseOf(g) { if (g.__base == null) g.__base = g.getAttribute('transform') || ''; return g.__base; }
  function setT(g, extra) { g.setAttribute('transform', baseOf(g) + (extra ? ' ' + extra : '')); }
  function resetT(g) { if (g.__base != null) g.setAttribute('transform', g.__base); }
  function xyOf(str) { var m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(str || ''); return m ? [+m[1], +m[2]] : [0, 0]; }
  function clear(el) { el.style.opacity = ''; el.style.transform = ''; el.style.strokeDashoffset = ''; el.style.willChange = ''; }

  // A drawn line: stroke-dashoffset from 1 to 0 (the paths use pathLength 1).
  function draw(M, path, delay, duration, done) {
    M.animate({ delay: delay, duration: duration, update: function (x) { path.style.strokeDashoffset = f2(1 - clamp01(x)); },
      done: function () { path.style.strokeDashoffset = ''; if (done) done(); } });
  }
  // Pop in on the dot spring: 0.6 -> 1.08 -> 1, around the group's own origin.
  function pop(M, g, delay, done) {
    M.animate({ curve: M.DOT, delay: delay, from: 0.6, to: 1, update: function (s) {
      setT(g, 'scale(' + s.toFixed(3) + ')'); g.style.opacity = String(clamp01((s - 0.6) / 0.4));
    }, done: function () { resetT(g); g.style.opacity = ''; if (done) done(); } });
  }
  function fadeTo(M, el, to, delay, done) {
    M.animate({ delay: delay, update: function (x) { el.style.opacity = String(clamp01(x) * to); },
      done: function () { el.style.opacity = ''; if (done) done(); } });
  }
  // A glass label rises 32px into place (a centred one keeps its centring).
  function glassIn(M, el, delay, done) {
    var base = el.classList.contains('ds-glass-c') ? 'translateX(-50%) ' : '';
    M.animate({ delay: delay, update: function (x) {
      el.style.opacity = String(clamp01(x)); el.style.transform = base + 'translateY(' + f2(32 * (1 - x)) + 'px)';
    }, done: function () { clear(el); if (done) done(); } });
  }
  function hideGlass(el) {
    var base = el.classList.contains('ds-glass-c') ? 'translateX(-50%) ' : '';
    el.style.opacity = '0'; el.style.transform = base + 'translateY(32px)';
  }
  // A rect inside a clipPath reveals left to right: scaleX around its left edge.
  function clipScale(rect, s) {
    var x = +rect.getAttribute('x') || 0;
    rect.setAttribute('transform', 'translate(' + x + ' 0) scale(' + Math.max(0.0001, s).toFixed(4) + ' 1) translate(' + (-x) + ' 0)');
  }

  // ---------- Hero: the line glides 2015 -> 2024, pauses, dips to 2025 ----------
  V.hero = {
    prep: function (el, M) {
      var pts = JSON.parse(el.dataset.pts);
      el.__pts = pts;
      clipScale(el.querySelector('#dsHeroClip rect'), 0);
      el.querySelector('.ds-chart-drop').style.strokeDashoffset = '1';
      all(el, '.ds-chart-pt').forEach(function (p) { p.style.opacity = '0'; });
      var c = el.querySelector('.ds-cursor');
      c.setAttribute('transform', 'translate(' + pts[0][0] + ' ' + pts[0][1] + ')');
      var fig = el.closest('.ds-hero-fig');
      var val = fig.querySelector('.ds-hero-val');
      if (val && !val.__w) { val.__w = val.getBoundingClientRect().width; val.style.minWidth = val.__w + 'px'; }
      if (val) val.textContent = pts[0][2].toFixed(1);
      var a = fig.querySelector('.ds-fewer-a'), b = fig.querySelector('.ds-fewer-b'), u = fig.querySelector('.ds-few-u');
      if (a) a.style.opacity = '0';
      if (b) { b.style.opacity = '0'; b.style.transform = 'scale(0.9)'; }
      if (u) u.style.transform = 'scaleX(0)';
    },
    play: function (el, M, done) {
      var pts = el.__pts, n = pts.length;
      var fig = el.closest('.ds-hero-fig');
      var val = fig.querySelector('.ds-hero-val');
      var cursor = el.querySelector('.ds-cursor'), rect = el.querySelector('#dsHeroClip rect');
      var dots = all(el, '.ds-chart-pt'), drop = el.querySelector('.ds-chart-drop');
      var at = function (u) {
        var i = Math.min(n - 2, Math.floor(u)), r = u - i;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r, pts[i][2] + (pts[i + 1][2] - pts[i][2]) * r];
      };
      var peak = n - 2; // 2024
      function show(u) {
        var p = at(u);
        cursor.setAttribute('transform', 'translate(' + f2(p[0]) + ' ' + f2(p[1]) + ')');
        if (val) val.textContent = p[2].toFixed(1);
        dots.forEach(function (d, i) { if (i <= u + 0.001 && d.style.opacity === '0') d.style.opacity = ''; });
        return p;
      }
      // 1. Glide to the 2024 peak: the odometer length, 1.6s.
      M.animate({ duration: 1600, from: 0, to: peak, update: function (u) {
        u = Math.max(0, Math.min(peak, u)); // never past the peak, never above a published value
        var p = show(u);
        clipScale(rect, p[0] / 640);
      }, done: function () {
        clipScale(rect, 1); rect.removeAttribute('transform');
        // 2. Pause on the peak (300ms, the small-count hold), then the dip.
        M.animate({ delay: 300, update: function (x) {
          x = clamp01(x);
          show(peak + x);
          drop.style.strokeDashoffset = f2(1 - x);
        }, done: function () {
          drop.style.strokeDashoffset = '';
          if (val) { val.textContent = '117.8'; }
          M.breathe(cursor.querySelector('.ds-cursor-halo'));
          fewer();
        } });
      } });
      // 3. "Fewer," fades in; 400ms later "not few." springs in, heavier,
      //    and the line sweeps under "few".
      function fewer() {
        var a = fig.querySelector('.ds-fewer-a'), b = fig.querySelector('.ds-fewer-b'), u = fig.querySelector('.ds-few-u');
        if (!a || !b) { done(); return; }
        fadeTo(M, a, 1, 0);
        M.animate({ curve: M.HEAVY, delay: 400, from: 0.9, to: 1, update: function (s) {
          b.style.opacity = String(clamp01((s - 0.9) / 0.1)); b.style.transform = 'scale(' + s.toFixed(4) + ')';
        }, done: function () {
          clear(b);
          if (!u) { done(); return; }
          M.animate({ curve: M.HEAVY, update: function (x) { u.style.transform = 'scaleX(' + Math.max(0, x).toFixed(4) + ')'; },
            done: function () { u.style.transform = ''; done(); } });
        } });
      }
      return 1600 + 300 + M.SPRING.T * 1000 + 400 + M.HEAVY.T * 1000;
    }
  };

  // ---------- 58%: 21 walk across the border and fade; 29 stay, blue ----------
  V.stay = {
    prep: function (el) {
      all(el, '.ds-walker').forEach(function (g) {
        var f = g.getAttribute('data-from').split(' ');
        baseOf(g); g.setAttribute('transform', 'translate(' + f[0] + ' ' + f[1] + ')'); g.style.opacity = '1';
      });
      all(el, '.ds-stayer .ds-pp-top').forEach(function (t) { t.style.opacity = '0'; });
      var gl = el.querySelector('.ds-glass'); if (gl) hideGlass(gl);
    },
    play: function (el, M, done, num) {
      var walkers = all(el, '.ds-walker');
      var walkEnd = 1600 + (walkers.length - 1) * M.STEP;
      walkers.forEach(function (g, i) {
        var f = g.getAttribute('data-from').split(' ').map(Number), t = xyOf(g.__base);
        M.animate({ duration: 1600, delay: i * M.STEP, update: function (x) {
          var k = Math.min(1, x);
          g.setAttribute('transform', 'translate(' + f2(f[0] + (t[0] - f[0]) * x) + ' ' + f2(f[1] + (t[1] - f[1]) * x) + ')');
          g.style.opacity = String(1 - 0.65 * clamp01(k));
        }, done: function () { resetT(g); g.style.opacity = ''; } });
      });
      // The 29 who stay light up blue with the dot's small bounce, in a
      // diagonal wave (12ms each), while the walkers are on their way.
      var stayers = all(el, '.ds-stayer');
      stayers.sort(function (a, b) { var p = xyOf(a.getAttribute('transform')), q = xyOf(b.getAttribute('transform')); return (p[0] + p[1]) - (q[0] + q[1]); });
      var start = 600, left = stayers.length;
      stayers.forEach(function (g, i) {
        var top = g.querySelector('.ds-pp-top');
        M.animate({ curve: M.DOT, delay: start + i * 12, from: 0.6, to: 1, update: function (s) {
          top.setAttribute('transform', 'scale(' + s.toFixed(3) + ')'); top.style.opacity = String(clamp01((s - 0.6) / 0.4));
        }, done: function () { top.removeAttribute('transform'); top.style.opacity = ''; --left; } });
      });
      if (num) M.roll(num, start + stayers.length * 12 + M.DOT.T * 1000);
      var gl = el.querySelector('.ds-glass');
      var landed = Math.max(walkEnd, start + stayers.length * 12 + M.DOT.T * 1000);
      setTimeout(function () { if (gl) glassIn(M, gl, 0, done); else done(); }, landed);
      return landed + M.SPRING.T * 1000;
    }
  };

  // ---------- 65%: arcs to the four hosts, biggest first ----------
  V.syria = {
    prep: function (el) {
      all(el, '.ds-arc').forEach(function (a) { a.style.strokeDashoffset = '1'; });
      all(el, '.ds-arc-end').forEach(function (g) { baseOf(g); g.style.opacity = '0'; });
    },
    play: function (el, M, done, num) {
      var arcs = all(el, '.ds-arc'), ends = all(el, '.ds-arc-end'), left = arcs.length;
      arcs.forEach(function (a, i) {
        draw(M, a, i * M.LIST_STEP, 1200, function () {
          pop(M, ends[i], 0, function () {
            if (i === 0) M.breathe(ends[0].querySelector('.ds-arc-halo'));
            if (--left === 0) done();
          });
        });
      });
      if (!arcs.length) done();
      if (num) M.roll(num, 1200 + (arcs.length - 1) * M.LIST_STEP);
      return 1200 + (arcs.length - 1) * M.LIST_STEP + M.DOT.T * 1000;
    }
  };

  // ---------- under 3%: three of 100 turn blue and drift into the boat ----------
  V.sea = {
    prep: function (el) {
      all(el, '.ds-mover').forEach(function (g) {
        var f = g.getAttribute('data-from').split(' ');
        baseOf(g); g.setAttribute('transform', 'translate(' + f[0] + ' ' + f[1] + ')');
        g.querySelector('.ds-pp-top').style.opacity = '0';
      });
      all(el, '.ds-ghost').forEach(function (g) { g.style.opacity = '0'; });
    },
    play: function (el, M, done, num) {
      var movers = all(el, '.ds-mover'), ghosts = all(el, '.ds-ghost'), left = movers.length;
      var HOLD = 300, EACH = 150; // a small count: hold, then one at a time
      movers.forEach(function (g, i) {
        var top = g.querySelector('.ds-pp-top');
        var f = g.getAttribute('data-from').split(' ').map(Number), t = xyOf(g.__base);
        var d = HOLD + i * EACH;
        fadeTo(M, top, 1, d, function () {
          var ghost = ghosts[i];
          M.animate({ duration: 1600, update: function (x) {
            g.setAttribute('transform', 'translate(' + f2(f[0] + (t[0] - f[0]) * x) + ' ' + f2(f[1] + (t[1] - f[1]) * x) + ')');
            if (ghost) ghost.style.opacity = String(0.22 * clamp01(x));
          }, done: function () { resetT(g); if (ghost) ghost.style.opacity = ''; if (--left === 0) done(); } });
        });
      });
      var total = HOLD + (movers.length - 1) * EACH + M.SPRING.T * 1000 + 1600;
      if (num) M.roll(num, 1600);
      return total;
    }
  };

  // ---------- Hosts: bars grow 150ms apart, a person riding each tip ----------
  V.hosts = {
    prep: function (el) {
      all(el, '.ds-hwrap').forEach(function (w) {
        var span = Math.max(0, w.getBoundingClientRect().width - 20);
        w.querySelector('.ds-hfill').style.transform = 'scaleX(0)';
        w.querySelector('.ds-htip').style.transform = 'translateX(' + (-span) + 'px)';
      });
    },
    play: function (el, M, done) {
      var rows = all(el, '.ds-host'), left = rows.length, EACH = 150;
      rows.forEach(function (row, i) {
        var w = row.querySelector('.ds-hwrap'), fill = w.querySelector('.ds-hfill'), tip = w.querySelector('.ds-htip');
        var span = Math.max(0, w.getBoundingClientRect().width - 20);
        fill.style.willChange = 'transform'; tip.style.willChange = 'transform';
        M.animate({ curve: M.HEAVY, duration: 1200, delay: i * EACH, update: function (x) {
          fill.style.transform = 'scaleX(' + Math.max(0, x).toFixed(4) + ')';
          tip.style.transform = 'translateX(' + f2(-span * (1 - x)) + 'px)';
        }, done: function () { clear(fill); clear(tip); if (--left === 0) done(); } });
        var val = row.querySelector('.ds-rank-val');
        if (val) setTimeout(function () { M.roll(val, 1200); }, i * EACH);
      });
      return 1200 + (rows.length - 1) * EACH;
    }
  };

  // ---------- 1 in 8, 1 in 4: pins drop, labels rise, one person turns blue ----------
  V.perhab = {
    prep: function (el) {
      all(el, '.ds-pin-body').forEach(function (b) { b.setAttribute('transform', 'translate(0 -40)'); b.style.opacity = '0'; });
      all(el, '.ds-pin-shadow').forEach(function (s) { s.style.opacity = '0'; });
      all(el, '.ds-glass').forEach(hideGlass);
      all(el, '.ds-pi-row .ds-pp').forEach(function (p) { p.style.opacity = '0'; });
      all(el, '.ds-one .ds-pp-top').forEach(function (t) { t.style.opacity = '0'; });
    },
    play: function (el, M, done, num) {
      var cards = all(el, '.ds-pi-card'), left = cards.length, EACH = 150;
      var last = 0;
      cards.forEach(function (card, ci) {
        var body = card.querySelector('.ds-pin-body'), shadow = card.querySelector('.ds-pin-shadow'), gl = card.querySelector('.ds-glass');
        var people = all(card, '.ds-pi-row .ds-pp'), one = card.querySelector('.ds-one .ds-pp-top');
        var d0 = ci * EACH;
        // The pin drops on the dot spring: a small bounce as it lands.
        M.animate({ curve: M.DOT, delay: d0, update: function (x) {
          body.setAttribute('transform', 'translate(0 ' + f2(-40 * (1 - x)) + ')');
          body.style.opacity = String(clamp01(x * 2));
          shadow.style.opacity = String(clamp01(x));
        }, done: function () {
          body.removeAttribute('transform'); body.style.opacity = ''; shadow.style.opacity = '';
          if (ci === 0) M.breathe(card.querySelector('.ds-pin-halo'));
          if (gl) glassIn(M, gl, 0);
          people.forEach(function (p, i) { fadeTo(M, p, 1, i * M.STEP); });
          if (one) fadeTo(M, one, 1, people.length * M.STEP + 300, function () { if (--left === 0) done(); });
          else if (--left === 0) done();
        } });
        last = Math.max(last, d0 + M.DOT.T * 1000 + people.length * M.STEP + 300 + M.SPRING.T * 1000);
      });
      if (num) M.roll(num, 1200);
      return last;
    }
  };

  // ---------- 3%: three tents become houses, a window lights ----------
  V.tents = {
    prep: function (el) {
      all(el, '.ds-tent-was').forEach(function (t) { t.style.opacity = '1'; });
      all(el, '.ds-house').forEach(function (h) { h.setAttribute('transform', 'scale(0.6)'); h.style.opacity = '0'; });
      all(el, '.ds-window-glow').forEach(function (w) { w.style.opacity = '0'; });
    },
    play: function (el, M, done, num) {
      var homes = all(el, '.ds-home'), left = homes.length, HOLD = 300, EACH = 150;
      homes.forEach(function (h, i) {
        var was = h.querySelector('.ds-tent-was'), house = h.querySelector('.ds-house'), glow = h.querySelector('.ds-window-glow');
        var d = HOLD + i * EACH;
        M.animate({ delay: d, update: function (x) { was.style.opacity = String(1 - clamp01(x)); }, done: function () { was.style.opacity = ''; } });
        M.animate({ curve: M.DOT, delay: d, from: 0.6, to: 1, update: function (s) {
          house.setAttribute('transform', 'scale(' + s.toFixed(3) + ')'); house.style.opacity = String(clamp01((s - 0.6) / 0.4));
        }, done: function () {
          house.removeAttribute('transform'); house.style.opacity = '';
          fadeTo(M, glow, 1, 0, function () {
            if (i === homes.length - 1) M.breathe(glow);
            if (--left === 0) done();
          });
        } });
      });
      var t = HOLD + (homes.length - 1) * EACH + M.DOT.T * 1000 + M.SPRING.T * 1000;
      if (num) M.roll(num, Math.max(700, t - 150));
      return t;
    }
  };

  // ---------- 3.2 billion: the vial glows, a gentle tap, a round plaster ----------
  V.vaccine = {
    prep: function (el) {
      el.querySelector('.ds-vial-glow').style.opacity = '0';
      var p = el.querySelector('.ds-plaster'); p.style.opacity = '0';
    },
    play: function (el, M, done, num) {
      var glow = el.querySelector('.ds-vial-glow'), tap = el.querySelector('.ds-tap'), plaster = el.querySelector('.ds-plaster');
      var cx = plaster.getAttribute('cx'), cy = plaster.getAttribute('cy');
      fadeTo(M, glow, 1, 0);
      var tapAt = M.SPRING.T * 1000;
      // The tap: a soft ring that widens once and is gone.
      M.animate({ delay: tapAt, update: function (x) {
        x = clamp01(x);
        tap.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + (0.7 + 0.45 * x).toFixed(3) + ') translate(' + (-cx) + ' ' + (-cy) + ')');
        tap.style.opacity = String(0.8 * Math.sin(Math.PI * x));
      }, done: function () { tap.removeAttribute('transform'); tap.style.opacity = ''; } });
      M.animate({ curve: M.DOT, delay: tapAt + 300, from: 0.6, to: 1, update: function (s) {
        plaster.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + s.toFixed(3) + ') translate(' + (-cx) + ' ' + (-cy) + ')');
        plaster.style.opacity = String(clamp01((s - 0.6) / 0.4));
      }, done: function () { plaster.removeAttribute('transform'); plaster.style.opacity = ''; done(); } });
      if (num) M.roll(num, 1600);
      return Math.max(1600, tapAt + 300 + M.DOT.T * 1000);
    }
  };

  // ---------- 154 million: the same child smiles, in a soft glow ----------
  V.child = {
    prep: function (el) {
      el.querySelector('.ds-smile').style.strokeDashoffset = '1';
      el.querySelector('.ds-child-glow').style.opacity = '0';
    },
    play: function (el, M, done, num) {
      var glow = el.querySelector('.ds-child-glow');
      draw(M, el.querySelector('.ds-smile'), 300, 900);
      fadeTo(M, glow, 1, 600, function () { M.breathe(glow); done(); });
      if (num) M.roll(num, 1600);
      return Math.max(1600, 600 + M.SPRING.T * 1000);
    }
  };

  // ---------- Food: one plate, then the pile of bins rises row by row ----------
  V.food = {
    prep: function (el) {
      var plate = el.querySelector('.ds-plate'); baseOf(plate); plate.style.opacity = '0';
      all(el, '.ds-bin').forEach(function (b) { b.style.opacity = '0'; b.style.transform = 'translateY(8px)'; });
      var gl = el.querySelector('.ds-glass'); if (gl) hideGlass(gl);
    },
    play: function (el, M, done) {
      var plate = el.querySelector('.ds-plate'), gl = el.querySelector('.ds-glass');
      pop(M, plate, 0);
      var rows = [];
      all(el, '.ds-bin').forEach(function (b) { var r = +b.getAttribute('data-row'); (rows[r] = rows[r] || []).push(b); });
      var start = M.DOT.T * 1000;
      rows.forEach(function (row, r) {
        M.animate({ delay: start + r * M.STEP, update: function (x) {
          var o = String(clamp01(x)), t = 'translateY(' + f2(8 * (1 - x)) + 'px)';
          for (var i = 0; i < row.length; i++) { row[i].style.opacity = o; row[i].style.transform = t; }
        }, done: function () { row.forEach(clear); } });
      });
      var piled = start + (rows.length - 1) * M.STEP + M.SPRING.T * 1000;
      setTimeout(function () { if (gl) glassIn(M, gl, 0, done); else done(); }, piled);
      return piled + M.SPRING.T * 1000;
    }
  };

  // ---------- Smallpox: the verified points, then the cursor rides zero ----------
  V.smallpox = {
    prep: function (el) {
      all(el, '.ds-tl-mark').forEach(function (m) { baseOf(m); m.style.opacity = '0'; });
      clipScale(el.querySelector('#dsDashClip rect'), 0);
      clipScale(el.querySelector('#dsZeroClip rect'), 0);
      var c = el.querySelector('.ds-cursor'); baseOf(c);
      var y = xyOf(c.__base)[1];
      c.setAttribute('transform', 'translate(' + c.getAttribute('data-from') + ' ' + y + ')');
    },
    play: function (el, M, done) {
      var marks = all(el, '.ds-tl-mark'), dash = el.querySelector('#dsDashClip rect'), zero = el.querySelector('#dsZeroClip rect');
      var c = el.querySelector('.ds-cursor'), from = +c.getAttribute('data-from'), end = xyOf(c.__base);
      pop(M, marks[0], 0);
      M.animate({ delay: M.DOT.T * 500, duration: 900, update: function (x) { clipScale(dash, clamp01(x)); },
        done: function () { dash.removeAttribute('transform'); } });
      var t1 = M.DOT.T * 500 + 900;
      for (var i = 1; i < marks.length; i++) pop(M, marks[i], t1 + (i - 1) * 150);
      var t2 = t1 + (marks.length - 2) * 150 + 300;
      M.animate({ delay: t2, duration: 1600, update: function (x) {
        x = clamp01(x);
        c.setAttribute('transform', 'translate(' + f2(from + (end[0] - from) * x) + ' ' + end[1] + ')');
        clipScale(zero, x);
      }, done: function () { resetT(c); zero.removeAttribute('transform'); done(); } });
      return t2 + 1600;
    }
  };

  // ---------- 26 million: pay, worker, shop, market, home light in turn ----------
  V.loop = {
    prep: function (el) {
      all(el, '.ds-node-in').forEach(function (n) { n.style.opacity = '0.3'; });
      all(el, '.ds-link').forEach(function (l) { l.style.strokeDashoffset = '1'; });
    },
    play: function (el, M, done, num) {
      var nodes = all(el, '.ds-node-in'), links = all(el, '.ds-link'), EACH = 300;
      nodes.forEach(function (n, i) {
        M.animate({ curve: M.CHIP, delay: i * EACH, from: 0.9, to: 1, update: function (s) {
          n.setAttribute('transform', 'scale(' + s.toFixed(3) + ')'); n.style.opacity = String(0.3 + 0.7 * clamp01((s - 0.9) / 0.1));
        }, done: function () { n.removeAttribute('transform'); n.style.opacity = ''; } });
        // The link to the next one draws as this one lights; the last link
        // closes the loop and the loop then stays lit (no repeat).
        if (links[i]) draw(M, links[i], i * EACH + 150, 450, i === links.length - 1 ? done : null);
      });
      if (num) M.roll(num, 1600);
      return (nodes.length - 1) * EACH + 150 + 450;
    }
  };

  // ---------- 198: the tiles drop and stack, row by row ----------
  V.tiles = {
    prep: function (el) { all(el, '.ds-tile').forEach(function (t) { t.style.opacity = '0'; t.style.transform = 'translateY(-24px)'; }); },
    play: function (el, M, done, num) {
      var rows = [];
      all(el, '.ds-tile').forEach(function (t) { var r = +t.getAttribute('data-row'); (rows[r] = rows[r] || []).push(t); });
      rows.forEach(function (row, r) {
        M.animate({ delay: r * M.STEP, update: function (x) {
          var o = String(clamp01(x * 1.5)), t = 'translateY(' + f2(-24 * (1 - x)) + 'px)';
          for (var i = 0; i < row.length; i++) { row[i].style.opacity = o; row[i].style.transform = t; }
        }, done: function () { row.forEach(clear); if (r === rows.length - 1) done(); } });
      });
      var t = (rows.length - 1) * M.STEP + M.SPRING.T * 1000;
      if (num) M.roll(num, Math.min(1600, Math.max(1200, t)));
      return t;
    }
  };

  // ---------- The money mountain, then the two slivers ----------
  V.mountain = {
    prep: function (el) {
      el.querySelector('.ds-mt').style.transform = 'scaleY(0)';
      all(el, '.ds-sliver').forEach(function (s) { s.style.transform = 'scaleY(0)'; });
      all(el, '.ds-glass').forEach(hideGlass);
      all(el, '.ds-sl-lbl').forEach(function (t) { t.style.opacity = '0'; });
    },
    play: function (el, M, done, num) {
      var lbls = all(el, '.ds-sl-lbl');
      var mt = el.querySelector('.ds-mt'), sl = all(el, '.ds-sliver'), gl = all(el, '.ds-glass'), EACH = 150;
      var grow = function (node, delay, cb) {
        M.animate({ curve: M.HEAVY, duration: 1200, delay: delay, update: function (x) { node.style.transform = 'scaleY(' + Math.max(0, x).toFixed(4) + ')'; },
          done: function () { node.style.transform = ''; if (cb) cb(); } });
      };
      grow(mt, 0);
      sl.forEach(function (s, i) {
        grow(s, (i + 1) * EACH, function () {
          if (i === 0) M.breathe(s);
          if (lbls[i]) fadeTo(M, lbls[i], 1, 0);
          if (gl[i]) glassIn(M, gl[i], 0, i === sl.length - 1 ? done : null); else if (i === sl.length - 1) done();
        });
      });
      if (num) M.roll(num, 1200);
      return sl.length * EACH + 1200 + M.SPRING.T * 1000;
    }
  };

  // ---------- Vaults: coins drop in while the fill rises, then stop ----------
  V.vault = {
    prep: function (el) {
      var fill = el.querySelector('.ds-vault-fill'), line = el.querySelector('.ds-vault-line');
      var drop = 176 - (+line.getAttribute('y1'));
      el.__drop = drop;
      fill.style.transform = 'scaleY(0)';
      line.style.transform = 'translateY(' + drop + 'px)';
      el.querySelector('.ds-lbl-strong').style.opacity = '0';
    },
    play: function (el, M, done, num) {
      var fill = el.querySelector('.ds-vault-fill'), line = el.querySelector('.ds-vault-line'), lbl = el.querySelector('.ds-lbl-strong');
      var drop = el.__drop || 0, coins = all(el, '.ds-coin');
      M.animate({ curve: M.HEAVY, duration: 1200, update: function (x) {
        fill.style.transform = 'scaleY(' + Math.max(0, x).toFixed(4) + ')';
        line.style.transform = 'translateY(' + f2(drop * (1 - x)) + 'px)';
      }, done: function () { clear(fill); clear(line); fadeTo(M, lbl, 1, 0, done); } });
      // Coins fall into the slot while the fill rises (240ms apart), and
      // stop when it stops.
      coins.forEach(function (c, i) {
        M.animate({ delay: i * 240, update: function (x) {
          x = clamp01(x);
          c.style.transform = 'translateY(' + f2(14 * x) + 'px)';
          c.style.opacity = String(x < 0.5 ? x * 2 : (1 - x) * 2);
        }, done: function () { clear(c); } });
      });
      if (num) M.roll(num, 1200);
      return 1200 + M.SPRING.T * 1000;
    }
  };
})();
