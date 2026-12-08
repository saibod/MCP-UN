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
      (M.later || setTimeout)(function () { if (gl) glassIn(M, gl, 0, done); else done(); }, landed);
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
        var bar = M.animate({ curve: M.HEAVY, duration: 1200, delay: i * EACH, update: function (x) {
          fill.style.transform = 'scaleX(' + Math.max(0, x).toFixed(4) + ')';
          tip.style.transform = 'translateX(' + f2(-span * (1 - x)) + 'px)';
        }, done: function () { clear(fill); clear(tip); if (--left === 0) done(); } });
        // A bar and its value are one beat: they move together, then the next bar (round 4).
        if (bar) bar.key = 'host' + i;
        var val = row.querySelector('.ds-rank-val');
        if (val) { val.__beatKey = 'host' + i; (M.later || setTimeout)(function () { M.roll(val, 1200); }, i * EACH); }
      });
      return 1200 + (rows.length - 1) * EACH;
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












})();
