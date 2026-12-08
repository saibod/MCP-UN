// ===================== Story scenes driven by scroll (MOTION.md section 12) =====================
// The Dashboard's newer illustrations are drawn as a function of one number,
// p from 0 to 1: how far the reader has scrolled through the scene. Scrolling
// down advances the scene; scrolling up rewinds it. Nothing runs on a timer,
// so nothing needs a replay button and nothing plays off screen.
//
//   <div data-scene="name">      progress runs while the element crosses the
//                                 screen (its top from 85% to 15% of the view)
//   <div data-scene="name" data-sticky>
//                                 a tall track with a sticky stage: progress is
//                                 how far through the track (the timeline)
//
// dashboard-story.js has already drawn every scene at its final frame (p = 1).
// That is what reduced motion, no JavaScript, or any error here shows. Only
// transform, opacity and stroke-dashoffset change (decision K), plus SVG
// attributes that place an element (a walker's position, the magnifier).
(function () {
  'use strict';
  if (typeof requestAnimationFrame !== 'function') return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SCENES = window.__storyScenes = {};

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function ease(x) { return 1 - Math.pow(1 - clamp01(x), 3); } // a calm ease-out (cubic), no overshoot
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function all(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function f2(n) { return n.toFixed(2); }
  function readJSON(el, sel) { var s = el.querySelector(sel); try { return s ? JSON.parse(s.textContent) : null; } catch (e) { return null; } }

  // The magnifier: its glass, rim, handle, clip and zoomed copy all follow
  // one centre point.
  function lensAt(svg, lens, x, y) {
    var clip = svg.querySelector('clipPath circle');
    var bg = lens.querySelector('.ds-lens-bg'), rim = lens.querySelector('.ds-lens-rim'), handle = lens.querySelector('.ds-lens-handle');
    var zoom = lens.querySelector('.ds-lens-zoom'), k = zoom ? +zoom.getAttribute('data-k') : 3;
    var r = +rim.getAttribute('r');
    [clip, bg, rim].forEach(function (c) { if (c) { c.setAttribute('cx', f2(x)); c.setAttribute('cy', f2(y)); } });
    if (handle) {
      handle.setAttribute('x1', f2(x + r * 0.7)); handle.setAttribute('y1', f2(y - r * 0.7));
      handle.setAttribute('x2', f2(x + r * 1.35)); handle.setAttribute('y2', f2(y - r * 1.35));
    }
    if (zoom) zoom.setAttribute('transform', 'translate(' + f2(x) + ' ' + f2(y) + ') scale(' + k + ') translate(' + f2(-x) + ' ' + f2(-y) + ')');
  }

  // ---------- Hero: bars spring up, a glowing line draws, a dot rides it ----------
  // Round 3, step 2. p 0-0.4: the bars rise one by one with a small
  // overshoot. 0.4-0.88: a line draws through their tops and a dot rides it;
  // each year's label and value appear as the dot passes, with a milestone
  // ring. 0.88-1: 117.8 million pops in (Doto, glow) and the last point
  // blinks. Pinned for 200vh; rewinds on the way up.
  function backOut(t) { var c = 0.9, u = t - 1; return t <= 0 ? 0 : t >= 1 ? 1 : 1 + (c + 1) * u * u * u + c * u * u; }
  SCENES.timeline = {
    init: function (el) {
      var root = el.closest('.ds-hero') || el.parentNode;
      var data = readJSON(root, '.ds-tl-data') || [];
      // Where each point sits along the line (0..1), by length.
      var acc = [0], tot = 0;
      for (var i = 1; i < data.length; i++) { tot += Math.hypot(data[i].x - data[i - 1].x, data[i].py - data[i - 1].py); acc.push(tot); }
      return {
        data: data, at: acc.map(function (v) { return tot ? v / tot : 0; }), root: root,
        bars: all(el, '.ds-tl-bar').map(function (g) { return { g: g, rect: g.querySelector('.ds-tl-rect'), ring: g.querySelector('.ds-tl-ring'),
          v: g.querySelector('.ds-tl-vlab'), y: g.querySelector('.ds-tl-ylab') }; }),
        line: el.querySelector('.ds-tl-line'), glow: el.querySelector('.ds-tl-glow'), dot: el.querySelector('.ds-tl-dot'), end: el.querySelector('.ds-tl-endring'),
        svg: el.querySelector('.ds-tl-chart'),
        year: el.querySelector('.ds-tl-year'), val: el.querySelector('.ds-tl-val'), count: el.querySelector('.ds-tl-count'),
        fin: el.querySelector('.ds-tl-final'), cap: el.querySelector('.ds-tl-cap'), capText: el.querySelector('.ds-tl-cap-text'),
        capSrc: el.querySelector('.ds-tl-cap-src'), hint: el.querySelector('.ds-tl-hint'), shown: -1
      };
    },
    render: function (el, p, st) {
      var n = st.data.length;
      if (!n) return;
      // 1. Bars spring up, one by one (a small overshoot, then they settle).
      st.bars.forEach(function (b, i) {
        var x = seg(p, 0.02 + i * 0.03, 0.11 + i * 0.03);
        b.rect.style.transform = 'scaleY(' + backOut(x).toFixed(4) + ')';
      });
      // 2. The line draws; the dot rides it.
      var L = seg(p, 0.4, 0.88);
      st.line.style.strokeDashoffset = (1 - L).toFixed(4);
      st.glow.style.strokeDashoffset = (1 - L).toFixed(4);
      var k = 0;
      while (k < n - 1 && st.at[k + 1] <= L) k++;
      var f = k < n - 1 ? (L - st.at[k]) / ((st.at[k + 1] - st.at[k]) || 1) : 0;
      var a = st.data[k], b2 = st.data[Math.min(n - 1, k + 1)];
      var dx = a.x + (b2.x - a.x) * f, dy = a.py + (b2.py - a.py) * f;
      st.dot.setAttribute('transform', 'translate(' + f2(dx) + ' ' + f2(dy) + ')');
      st.dot.style.opacity = f2(smooth(seg(p, 0.38, 0.42)));
      // Each year appears as the dot passes it, with a milestone ring.
      st.bars.forEach(function (b, i) {
        var passed = L >= st.at[i] - 0.0005 && p >= 0.4;
        var r = passed ? seg(L, st.at[i], st.at[i] + 0.06) : 0;
        b.v.style.opacity = passed ? '1' : '0';
        b.g.classList.toggle('ds-tl-cur', passed && (i === k || (k === n - 1 && i === n - 1)));
        b.ring.style.opacity = passed && r < 1 ? f2(0.9 * (1 - r)) : '0';
        b.ring.style.transform = 'scale(' + f2(0.6 + r) + ')';
      });
      // The counter shows the published value of the year the dot is at
      // (never an in-between number).
      var shownIdx = p < 0.4 ? 0 : ((k < n - 1 && f > 0.5) ? k + 1 : k);
      st.val.textContent = st.data[shownIdx].v.toFixed(1);
      st.year.textContent = st.data[shownIdx].y;
      var capIdx = shownIdx;
      if (st.shown !== capIdx) {
        st.shown = capIdx;
        var c = st.data[capIdx];
        st.capText.textContent = c.cap;
        st.capSrc.textContent = c.src;
        if (c.url) st.capSrc.setAttribute('href', c.url);
      }
      st.cap.style.opacity = f2(smooth(seg(p, 0.4, 0.46)));
      // 3. The final number pops in; the last point blinks.
      var q = seg(p, 0.88, 0.97);
      st.fin.style.opacity = f2(smooth(q * 1.4));
      st.fin.style.transform = 'scale(' + (0.86 + 0.14 * backOut(q)).toFixed(4) + ')';
      st.count.style.opacity = f2(1 - smooth(q * 1.4));
      st.svg.classList.toggle('ds-tl-done', p >= 0.9);
      if (st.hint) st.hint.style.opacity = f2(1 - seg(p, 0.02, 0.1));
    }
  };

  // ---------- 1 in 8, 1 in 4: people appear, one is highlighted ----------
  SCENES.onein = {
    init: function (el) { return { base: all(el, '.ds-dp-base'), hi: el.querySelector('.ds-dp-hi') }; },
    render: function (el, p, st) {
      var n = st.base.length;
      st.base.forEach(function (g, i) {
        var o = smooth(seg(p, i * 0.55 / n, i * 0.55 / n + 0.12));
        g.style.opacity = f2(o);
        g.style.transform = 'translateY(' + f2(10 * (1 - o)) + 'px)';
      });
      if (st.hi) st.hi.style.opacity = f2(smooth(seg(p, 0.7, 0.9)));
    }
  };

  // ---------- 4.4M: walking home along three paths ----------
  function fmtCount(v, to) {
    if (to >= 1e6) return (Math.min(v, to) / 1e6).toFixed(1) + ' million';
    return (Math.round(Math.min(v, to) / 100) * 100).toLocaleString('en-US');
  }
  SCENES.returns = {
    init: function (el) {
      var paths = all(el, '.ds-ret-path');
      return {
        paths: paths, len: paths.map(function (pth) { try { return pth.getTotalLength(); } catch (e) { return 0; } }),
        walkers: all(el, '.ds-ret-walker'), counts: all(el, '.ds-ret-count').map(function (t) { return { t: t, to: +t.getAttribute('data-to'), final: t.textContent }; })
      };
    },
    render: function (el, p, st) {
      st.paths.forEach(function (pth) { pth.style.strokeDashoffset = f2(1 - ease(seg(p, 0, 0.3))); });
      st.walkers.forEach(function (w) {
        var k = +w.getAttribute('data-path'), i = +w.getAttribute('data-i'), n = +w.getAttribute('data-n');
        var start = 0.15 + (i / n) * 0.3, local = ease(seg(p, start, start + 0.45));
        var L = st.len[k];
        if (!L) return;
        // Walkers that have arrived gather beside their home, one behind another.
        var pt = st.paths[k].getPointAtLength(local * (L - 6 - i * 7));
        w.setAttribute('transform', 'translate(' + f2(pt.x) + ' ' + f2(pt.y) + ')');
        w.style.opacity = f2(smooth(seg(p, start, start + 0.05)));
      });
      st.counts.forEach(function (c) {
        var q = seg(p, 0.2, 0.9);
        c.t.textContent = q >= 1 ? c.final : fmtCount(c.to * ease(q), c.to);
      });
    }
  };

  // ---------- Food: the plate fills, the pile grows, the magnifier finds it ----------
  SCENES.plate = {
    init: function (el) {
      var svg = el.querySelector('svg');
      var plate = svg.querySelector('defs .ds-plate');
      var m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(plate.getAttribute('transform'));
      var rows = [];
      all(svg, 'defs .ds-bin').forEach(function (b) { var r = +b.getAttribute('data-row'); (rows[r] = rows[r] || []).push(b); });
      var lens = svg.querySelector('.ds-lens');
      return {
        svg: svg, plate: plate, px: +m[1], py: +m[2], food: all(plate, '.ds-food circle'), rows: rows, lens: lens,
        lx: +lens.getAttribute('data-x'), ly: +lens.getAttribute('data-y'), lbl: svg.querySelector('.ds-lens-lbl'),
        glass: el.parentNode.querySelector('.ds-glass-line')
      };
    },
    render: function (el, p, st) {
      // 1. A big plate in the middle fills with food (0 to 0.3)...
      st.food.forEach(function (c, i) { c.style.opacity = f2(smooth(seg(p, 0.04 + i * 0.07, 0.12 + i * 0.07))); });
      // 2. ...then shrinks to its true size at the foot of the pile (0.3 to 0.45)...
      var s = ease(seg(p, 0.3, 0.45));
      st.plate.setAttribute('transform', 'translate(' + f2(lerp(260, st.px, s)) + ' ' + f2(lerp(120, st.py, s)) + ') scale(' + f2(lerp(9, 1, s)) + ')');
      // 3. ...while the wasted food piles up, row by row (0.4 to 0.75)...
      var nr = st.rows.length;
      st.rows.forEach(function (row, r) {
        var o = smooth(seg(p, 0.4 + (r / nr) * 0.3, 0.44 + (r / nr) * 0.3));
        for (var i = 0; i < row.length; i++) { row[i].style.opacity = f2(o); row[i].style.transform = 'translateY(' + f2(8 * (1 - o)) + 'px)'; }
      });
      // 4. ...and a magnifier glides over the pile to find the plate (0.75 to 1).
      var q = ease(seg(p, 0.75, 0.97));
      if (!st.svg.__lensHover) { // the visitor's pointer holds the magnifier
        st.lens.style.opacity = f2(smooth(seg(p, 0.72, 0.78)));
        lensAt(st.svg, st.lens, lerp(380, st.lx, q), lerp(70, st.ly, q));
      }
      if (st.lbl) st.lbl.style.opacity = f2(smooth(seg(p, 0.95, 1)));
      if (st.glass) st.glass.style.opacity = f2(smooth(seg(p, 0.9, 1)));
    }
  };

  // ---------- Smallpox: the line draws, the verified points appear ----------
  SCENES.smallpox = {
    init: function (el) {
      return { line: el.querySelector('.ds-sp-line'), marks: all(el, '.ds-sp-mark'), cur: el.querySelector('.ds-sp-cursor'),
        x0: +el.getAttribute('data-x0'), x1: +el.getAttribute('data-x1') };
    },
    render: function (el, p, st) {
      var q = clamp01(p / 0.85);
      st.line.style.strokeDashoffset = f2(1 - q);
      st.marks.forEach(function (m) { m.style.opacity = f2(smooth(seg(q, +m.getAttribute('data-at'), +m.getAttribute('data-at') + 0.04))); });
      var at1977 = (1977 - 1945) / 81;
      var c = seg(q, at1977, 1);
      st.cur.style.opacity = f2(smooth(seg(q, at1977, at1977 + 0.03)));
      st.cur.setAttribute('transform', 'translate(' + f2(lerp(st.x0 + (st.x1 - st.x0) * at1977, st.x1, c)) + ' 160)');
    }
  };

  // ---------- UNOPS: the money stays in the circle; the expertise stays ----------
  SCENES.circle = {
    init: function (el) {
      return { cx: +el.getAttribute('data-cx'), cy: +el.getAttribute('data-cy'), r: +el.getAttribute('data-r'),
        nodes: all(el, '.ds-node-in'), money: el.querySelector('.ds-money'), ring: el.querySelector('.ds-loop-ring'),
        expert: el.querySelector('.ds-expert'), know: el.querySelector('.ds-know') };
    },
    render: function (el, p, st) {
      // The money goes once round the circle, back to Pay, lighting each
      // stop it reaches; once lit, a stop stays lit.
      var turns = ease(seg(p, 0, 0.7));
      var a = -Math.PI / 2 + turns * 2 * Math.PI;
      st.money.setAttribute('transform', 'translate(' + f2(st.cx + st.r * Math.cos(a)) + ' ' + f2(st.cy + st.r * Math.sin(a)) + ')');
      st.ring.style.strokeDashoffset = f2(1 - Math.min(1, turns));
      st.nodes.forEach(function (nd, i) { nd.style.opacity = f2(0.3 + 0.7 * smooth(clamp01((turns * 5 - i) * 2 + 0.5))); });
      // Expertise arrives from outside, is shared, then leaves - the
      // knowledge ring around the worker stays.
      var inn = ease(seg(p, 0.4, 0.6)), out = ease(seg(p, 0.78, 0.95));
      st.expert.style.opacity = f2(inn * (1 - out));
      st.expert.style.transform = 'translateX(' + f2(120 * (1 - inn) + 120 * out) + 'px)';
      st.know.style.opacity = f2(smooth(seg(p, 0.6, 0.72)));
    }
  };

  // ---------- 198: flag after flag, fast, then all of them ----------
  SCENES.flags = {
    init: function (el) {
      var list = readJSON(el, '.ds-fl-data') || [];
      el.classList.add('ds-fl-live');
      return { list: list, one: el.querySelector('.ds-fl-one'), big: el.querySelector('.ds-fl-big'), name: el.querySelector('.ds-fl-name'),
        count: el.querySelector('.ds-fl-count'), tiles: all(el, '.ds-fl'), last: -1 };
    },
    render: function (el, p, st) {
      var n = st.list.length;
      if (!n) return;
      var A = seg(p, 0, 0.55);
      var idx = Math.min(n - 1, Math.floor(A * n));
      if (idx !== st.last) {
        st.last = idx;
        st.big.src = '/static/flags/fi/' + st.list[idx][1] + '.svg';
        st.name.textContent = st.list[idx][0];
        st.count.textContent = (idx + 1) + ' of ' + n;
      }
      var g = seg(p, 0.55, 0.92);
      st.one.style.opacity = f2(1 - smooth(seg(p, 0.5, 0.58)));
      st.tiles.forEach(function (t, i) {
        var o = smooth(seg(g, (i / n) * 0.85, (i / n) * 0.85 + 0.15));
        t.style.opacity = f2(o);
        t.style.transform = 'translateY(' + f2(-12 * (1 - o)) + 'px)';
      });
    }
  };

  // ---------- The weapons pile, the coins, the magnifier ----------
  SCENES.weapons = {
    init: function (el) {
      var svg = el.querySelector('svg'), rows = [];
      all(svg, 'defs .ds-wp').forEach(function (u) { var r = +u.getAttribute('data-row'); (rows[r] = rows[r] || []).push(u); });
      var lens = svg.querySelector('.ds-lens');
      return { svg: svg, rows: rows, coins: all(svg, 'defs .ds-penny'), lens: lens,
        tagA: svg.querySelector('.ds-lens-tag[data-for="a"]'), tagP: svg.querySelector('.ds-lens-tag[data-for="p"]'),
        lbl: svg.querySelector('.ds-lens-lbl') };
    },
    render: function (el, p, st) {
      // The pile builds row by row (0 to 0.5), then the pennies appear (0.5 to 0.6).
      var nr = st.rows.length;
      st.rows.forEach(function (row, r) {
        var o = smooth(seg(p, (r / nr) * 0.45, (r / nr) * 0.45 + 0.05));
        for (var i = 0; i < row.length; i++) { row[i].style.opacity = f2(o); row[i].style.transform = 'translateY(' + f2(-10 * (1 - o)) + 'px)'; }
      });
      st.coins.forEach(function (c, i) { c.style.opacity = f2(smooth(seg(p, 0.5 + i * 0.015, 0.54 + i * 0.015))); });
      // The magnifier comes in over the pile, finds the appeal's pennies,
      // holds, then moves on to the single peacekeeping penny.
      if (!st.svg.__lensHover) {
        var x, y, q1 = ease(seg(p, 0.62, 0.74)), q2 = ease(seg(p, 0.84, 0.93));
        x = lerp(lerp(210, 464, q1), 500, q2); y = lerp(lerp(150, 236, q1), 237, q2);
        st.lens.style.opacity = f2(smooth(seg(p, 0.58, 0.64)));
        lensAt(st.svg, st.lens, x, y);
        [st.tagA, st.tagP].forEach(function (t) { if (t) { t.setAttribute('x', f2(x)); t.setAttribute('y', f2(y - 48)); } });
      }
      if (st.tagA) st.tagA.style.opacity = f2(smooth(seg(p, 0.72, 0.76)) * (1 - smooth(seg(p, 0.83, 0.86))));
      if (st.tagP) st.tagP.style.opacity = f2(smooth(seg(p, 0.92, 0.96)));
      if (st.lbl) st.lbl.style.opacity = f2(smooth(seg(p, 0.95, 1)));
    }
  };
  SCENES.cash = {
    init: function (el) {
      el.classList.add('ds-cash-js');
      return { on: all(el, '.ds-cash-on') };
    },
    render: function (el, p, st) {
      // One coin at a time drops into a funded person's hand, and they light
      // up; scrolling back up takes the coins back.
      var n = st.on.length;
      st.on.forEach(function (g, i) {
        var at = 0.08 + (i / n) * 0.78, x = seg(p, at, at + 0.09), o = ease(x);
        g.classList.toggle('ds-lit', x >= 1);
        var coin = g.querySelector('.ds-cash-coin');
        if (coin) { coin.style.opacity = f2(smooth(x * 2)); coin.style.transform = 'translateY(' + f2(-30 * (1 - o)) + 'px)'; }
      });
    }
  };
  SCENES.sahel = {
    init: function (el) {
      return { pins: all(el, '.ds-sg-pin .ds-pin-body'), names: all(el, '.ds-sg-name'), route: el.querySelector('.ds-sg-route'),
        glow: el.querySelector('.ds-sg-glow'), label: el.querySelector('.ds-sg-label'), land: all(el, '.ds-sg-land') };
    },
    render: function (el, p, st) {
      // The glass land fades up, three pins drop in with a small bounce,
      // the route draws between them, the glass label rises at its end.
      st.land.forEach(function (l) { l.style.opacity = f2(0.35 + 0.65 * smooth(seg(p, 0, 0.15))); });
      st.pins.forEach(function (b, i) {
        var x = seg(p, 0.15 + i * 0.12, 0.3 + i * 0.12);
        b.style.transform = 'translateY(' + f2(-46 * (1 - backOut(x))) + 'px)';
        b.style.opacity = f2(smooth(x * 3));
        if (st.names[i]) st.names[i].style.opacity = f2(smooth(seg(p, 0.27 + i * 0.12, 0.33 + i * 0.12)));
      });
      var r = seg(p, 0.55, 0.85);
      if (st.route) st.route.style.strokeDashoffset = f2(1 - r);
      if (st.glow) st.glow.style.strokeDashoffset = f2(1 - r);
      if (st.label) {
        var q = smooth(seg(p, 0.85, 0.95));
        st.label.style.opacity = f2(q);
        st.label.style.transform = 'translateX(-50%) translateY(' + f2(24 * (1 - q)) + 'px)';
      }
    }
  };

  // ---------- the magnifier becomes the pointer (desktop) ----------
  // Over a drawing with a magnifier, the mouse pointer turns into the
  // magnifier: the lens follows the pointer and enlarges whatever is under it
  // (the plate, the coins, the weapons). Leaving the drawing hands the lens
  // back to the scroll. Not on touch screens, not under reduced motion.
  function loupes() {
    if (REDUCED || !window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-scene] .ds-lens'), function (lens) {
      var svg = lens.ownerSVGElement, host = svg && svg.closest('[data-scene]');
      if (!svg || typeof svg.createSVGPoint !== 'function') return;
      svg.classList.add('ds-loupe');
      var move = function (e) {
        var m = svg.getScreenCTM();
        if (!m) return;
        var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        var q = pt.matrixTransform(m.inverse());
        svg.__lensHover = true;
        lens.style.opacity = '1';
        lensAt(svg, lens, q.x, q.y);
      };
      svg.addEventListener('pointerenter', move);
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerleave', function () {
        svg.__lensHover = false;
        var it = host && host.__sceneItem;
        if (it && it.state) { try { it.scene.render(it.el, it.p == null ? 1 : it.p, it.state); } catch (e) {} }
      });
    });
  }

  // ---------- the engine: the one scroll system (MOTION.md section 15) ----------
  // Every scene on the site is a function of p, 0 to 1. p follows the scroll,
  // eased a little towards its target on each frame (so it glides, both
  // ways), and stops the moment the scroll stops. Two kinds of scene:
  //   plain   p runs while the element crosses the screen: its top from 85%
  //           of the viewport to `end` (15% by default).
  //   pinned  data-sticky: the element is a track holding a sticky stage
  //           ([data-stage]); p is how far through the track. The track's
  //           spare length (.sc-pin-space, 150-250vh) is only added while
  //           this engine runs, so without it nothing leaves empty space.
  // Other files add scenes with window.ScrollScenes.add(el, scene, opts).
  var items = [], queued = false, started = false, io = null;
  var SMOOTH = 0.22; // share of the remaining distance covered per frame
  function stageOf(it) { return it.stage || (it.stage = it.el.querySelector('[data-stage]')); }
  function target(it) {
    var r = it.el.getBoundingClientRect(), vh = window.innerHeight || 800;
    if (it.sticky) {
      var st = stageOf(it), sh = st ? st.offsetHeight : vh;
      var top = st ? (parseFloat(getComputedStyle(st).top) || 0) : 0;
      var total = r.height - sh;
      return total > 0 ? clamp01((top - r.top) / total) : (r.top < top ? 1 : 0);
    }
    var a = it.start == null ? 0.85 : it.start, b = it.end == null ? 0.15 : it.end;
    return clamp01((vh * a - r.top) / (vh * (a - b)));
  }
  function draw(it, p) {
    if (it.p !== null && Math.abs(p - it.p) < 0.0004) return;
    it.p = p;
    try { it.scene.render(it.el, p, it.state); }
    catch (e) { it.dead = true; console.warn('Story scene shown at its final frame:', e); try { it.scene.render(it.el, 1, it.state); } catch (e2) {} }
  }
  function frame() {
    queued = false;
    var moving = false;
    items.forEach(function (it) {
      if (!it.near || it.dead) return;
      var t = target(it);
      if (it.sp == null || it.instant) { it.sp = t; it.instant = false; }
      else {
        var d = t - it.sp;
        it.sp = Math.abs(d) < 0.0008 ? t : it.sp + d * SMOOTH;
        if (it.sp !== t) moving = true;
      }
      draw(it, it.sp);
    });
    if (moving) onScroll();
  }
  function onScroll() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  function add(el, scene, opts) {
    opts = opts || {};
    var it = { el: el, scene: scene, p: null, sp: null, near: !io, sticky: el.hasAttribute('data-sticky'), start: opts.start, end: opts.end, instant: true };
    try { it.state = scene.init ? scene.init(el) : {}; }
    catch (e) { console.warn('Story scene shown at its final frame:', e); return null; }
    if (REDUCED) { draw(it, 1); return it; } // the final frame, nothing moves
    if (it.sticky) el.classList.add('sc-pinned');
    el.__sceneItem = it;
    items.push(it);
    if (io) io.observe(el);
    if (started) { it.p = null; onScroll(); }
    return it;
  }

  function start() {
    started = true;
    io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var it = e.target.__sceneItem;
        if (!it) return;
        if (e.isIntersecting && !it.near) it.instant = true;
        // Leaving the screen (or jumped past): settle on where it really is,
        // so nothing is left half-played above or below the reader.
        if (!e.isIntersecting && it.near && !it.dead) { it.sp = target(it); draw(it, it.sp); }
        it.near = e.isIntersecting;
      });
      onScroll();
    }, { rootMargin: '25% 0px 25% 0px' }) : null;
    items.forEach(function (it) { it.near = !io; if (io) io.observe(it.el); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-scene]'), function (el) {
      var scene = SCENES[el.getAttribute('data-scene')];
      if (!scene || el.__sceneItem) return;
      add(el, scene, { end: el.hasAttribute('data-end') ? +el.getAttribute('data-end') : undefined });
    });
    try { loupes(); } catch (e) { console.warn('Magnifier pointer skipped:', e); }
    // The rain behind the tents loops only while it can be seen.
    if (io) {
      var rain = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('ds-rain-paused', !e.isIntersecting); });
      });
      Array.prototype.forEach.call(document.querySelectorAll('.ds-vis-tents, .ds-cash-cold'), function (el) { el.classList.add('ds-rain-paused'); rain.observe(el); });
    }
    if (!REDUCED) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', function () { items.forEach(function (it) { it.instant = true; }); onScroll(); }, { passive: true });
      // A tab shown again: measure again, and jump straight to where it is.
      Array.prototype.forEach.call(document.querySelectorAll('.tab-panel'), function (panel) {
        if (typeof MutationObserver === 'function') new MutationObserver(function () { items.forEach(function (it) { it.instant = true; }); onScroll(); })
          .observe(panel, { attributes: true, attributeFilter: ['class'] });
      });
    }
    onScroll();
  }
  window.ScrollScenes = { add: add, scenes: SCENES, reduced: REDUCED, ease: ease, smooth: smooth, seg: seg, clamp01: clamp01 };
  // Whatever goes wrong while starting, every scene keeps its final frame
  // (it is already drawn) and no error escapes.
  function safeStart() {
    try { start(); }
    catch (e) {
      console.warn('Story scenes shown at their final frame:', e);
      items.forEach(function (it) { try { it.scene.render(it.el, 1, it.state); } catch (e2) {} });
      Array.prototype.forEach.call(document.querySelectorAll('.sc-pinned'), function (el) { el.classList.remove('sc-pinned'); });
      Array.prototype.forEach.call(document.querySelectorAll('.ds-tl-live'), function (el) { el.classList.remove('ds-tl-live'); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeStart, { once: true });
  else safeStart();
})();
