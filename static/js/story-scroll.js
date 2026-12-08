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
  // Item i of n, one after another inside [a, b]: each starts when the one
  // before is (1 - ov) done. Round 4: at most 10% overlap (8% by default).
  function seqWin(i, n, a, b, ov) {
    ov = ov == null ? 0.08 : ov;
    var step = (b - a) / (n - (n - 1) * ov), s = a + i * step * (1 - ov);
    return [s, s + step];
  }
  function seqP(p, i, n, a, b, ov) { var w = seqWin(i, n, a, b, ov); return seg(p, w[0], w[1]); }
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
      // Up and to the right, or (data-handle="dl") down and to the left.
      var sx = lens.getAttribute('data-handle') === 'dl' ? -1 : 1;
      handle.setAttribute('x1', f2(x + sx * r * 0.7)); handle.setAttribute('y1', f2(y - sx * r * 0.7));
      handle.setAttribute('x2', f2(x + sx * r * 1.35)); handle.setAttribute('y2', f2(y - sx * r * 1.35));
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
    weight: 200,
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
      // 1. Bars spring up, one after another (a small overshoot, then they settle).
      st.bars.forEach(function (b, i) {
        var x = seqP(p, i, st.bars.length, 0.02, 0.4);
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
    weight: 45,
    init: function (el) { return { base: all(el, '.ds-dp-base'), hi: el.querySelector('.ds-dp-hi') }; },
    render: function (el, p, st) {
      var n = st.base.length;
      st.base.forEach(function (g, i) {
        var o = smooth(seqP(p, i, n, 0, 0.62));
        g.style.opacity = f2(o);
        g.style.transform = 'translateY(' + f2(10 * (1 - o)) + 'px)';
      });
      if (st.hi) st.hi.style.opacity = f2(smooth(seg(p, 0.68, 0.9)));
    }
  };

  // ---------- 4.4M: walking home along three paths ----------
  function fmtCount(v, to) {
    if (to >= 1e6) return (Math.min(v, to) / 1e6).toFixed(1) + ' million';
    return (Math.round(Math.min(v, to) / 100) * 100).toLocaleString('en-US');
  }
  SCENES.returns = {
    weight: 80,
    init: function (el) {
      var paths = all(el, '.ds-ret-path');
      return {
        paths: paths, len: paths.map(function (pth) { try { return pth.getTotalLength(); } catch (e) { return 0; } }),
        walkers: all(el, '.ds-ret-walker'), counts: all(el, '.ds-ret-count').map(function (t) { return { t: t, to: +t.getAttribute('data-to'), final: t.textContent }; })
      };
    },
    render: function (el, p, st) {
      // One home at a time (round 4): its path draws, its walkers walk one
      // after another, then its counter rises to the published number.
      var nk = st.paths.length;
      st.paths.forEach(function (pth, k) { pth.style.strokeDashoffset = f2(1 - ease(seg(seqP(p, k, nk, 0, 1), 0, 0.3))); });
      st.walkers.forEach(function (w) {
        var k = +w.getAttribute('data-path'), i = +w.getAttribute('data-i'), n = +w.getAttribute('data-n');
        var pk = seqP(p, k, nk, 0, 1), x = seqP(pk, i, n, 0.3, 0.8), local = ease(x);
        var L = st.len[k];
        if (!L) return;
        // Walkers that have arrived gather beside their home, one behind another.
        var pt = st.paths[k].getPointAtLength(local * (L - 6 - i * 7));
        w.setAttribute('transform', 'translate(' + f2(pt.x) + ' ' + f2(pt.y) + ')');
        w.style.opacity = f2(smooth(x * 8));
      });
      st.counts.forEach(function (c, k) {
        var q = seg(seqP(p, k, nk, 0, 1), 0.8, 1);
        c.t.textContent = q >= 1 ? c.final : fmtCount(c.to * ease(q), c.to);
      });
    }
  };

  // ---------- Food: the plate, its crumbs, the pile, the magnifier (round 4, step 2) ----------
  // Strictly one after another: the plate appears close up with "Delivered"
  // above it; a few crumbs land on it; its label appears; it shrinks to its
  // true size (1 plate = 1 bin = 2.3 million tonnes); "Wasted" and the bins
  // fill in, row by row; the magnifier comes in from the bottom left and finds
  // the plate; the comparison line appears.
  SCENES.plate = {
    weight: 130,
    init: function (el) {
      var svg = el.querySelector('svg');
      var plate = svg.querySelector('defs .ds-plate');
      var m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(plate.getAttribute('transform'));
      var rows = [];
      all(svg, 'defs .ds-bin').forEach(function (b) { var r = +b.getAttribute('data-row'); (rows[r] = rows[r] || []).push(b); });
      var lens = svg.querySelector('.ds-lens');
      return {
        svg: svg, plate: plate, px: +m[1], py: +m[2], crumbs: all(plate, '.ds-crumb'), rows: rows, lens: lens,
        lx: +lens.getAttribute('data-x'), ly: +lens.getAttribute('data-y'),
        delivered: svg.querySelector('.ds-lbl-delivered'), lbl: svg.querySelector('.ds-plate-lbl'), wasted: svg.querySelector('.ds-lbl-wasted'),
        glass: el.parentNode.querySelector('.ds-glass-line')
      };
    },
    render: function (el, p, st) {
      var a = smooth(seg(p, 0, 0.08));
      var s = lerp(5, 1, ease(seg(p, 0.4, 0.48)));
      st.plate.setAttribute('transform', 'translate(' + f2(st.px) + ' ' + f2(st.py) + ') scale(' + f2(s) + ')');
      st.plate.style.opacity = f2(a);
      if (st.delivered) st.delivered.style.opacity = f2(a);
      var n = st.crumbs.length;
      st.crumbs.forEach(function (c, i) {
        var x = seqP(p, i, n, 0.08, 0.32);
        c.style.opacity = f2(smooth(x * 3));
        c.setAttribute('transform', 'translate(0 ' + f2(-6 * (1 - ease(x))) + ')'); // falls --rise-sm
      });
      if (st.lbl) {
        var l = smooth(seg(p, 0.32, 0.4));
        st.lbl.style.opacity = f2(l);
        st.lbl.setAttribute('transform', 'translate(0 ' + f2(6 * (1 - l)) + ')'); // rises --rise-sm
      }
      if (st.wasted) st.wasted.style.opacity = f2(smooth(seg(p, 0.48, 0.52)));
      var nr = st.rows.length;
      st.rows.forEach(function (row, r) {
        var o = smooth(seqP(p, r, nr, 0.52, 0.8));
        for (var i = 0; i < row.length; i++) { row[i].style.opacity = f2(o); row[i].style.transform = 'translateY(' + f2(6 * (1 - o)) + 'px)'; } // --rise-sm
      });
      if (!st.svg.__lensHover) { // the visitor's pointer holds the magnifier
        var q = ease(seg(p, 0.82, 0.96));
        st.lens.style.opacity = f2(smooth(seg(p, 0.8, 0.84)));
        lensAt(st.svg, st.lens, lerp(-40, st.lx, q), lerp(st.ly + 60, st.ly, q)); // in from the bottom left, clear of the labels
      }
      if (st.glass) st.glass.style.opacity = f2(smooth(seg(p, 0.96, 1)));
    }
  };

  // ---------- Smallpox: the line draws, the verified points appear ----------
  SCENES.smallpox = {
    weight: 60,
    init: function (el) {
      return { line: el.querySelector('.ds-sp-line'), marks: all(el, '.ds-sp-mark'), cur: el.querySelector('.ds-sp-cursor'),
        x0: +el.getAttribute('data-x0'), x1: +el.getAttribute('data-x1') };
    },
    render: function (el, p, st) {
      var q = clamp01(p); // the screen holds the final frame (round 4)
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
    weight: 60,
    init: function (el) {
      return { cx: +el.getAttribute('data-cx'), cy: +el.getAttribute('data-cy'), r: +el.getAttribute('data-r'),
        nodes: all(el, '.ds-node-in'), money: el.querySelector('.ds-money'), ring: el.querySelector('.ds-loop-ring'),
        expert: el.querySelector('.ds-expert'), know: el.querySelector('.ds-know') };
    },
    render: function (el, p, st) {
      // The money goes once round the circle, back to Pay, lighting each
      // stop it reaches; once lit, a stop stays lit.
      var turns = ease(seg(p, 0, 0.55));
      var a = -Math.PI / 2 + turns * 2 * Math.PI;
      st.money.setAttribute('transform', 'translate(' + f2(st.cx + st.r * Math.cos(a)) + ' ' + f2(st.cy + st.r * Math.sin(a)) + ')');
      st.ring.style.strokeDashoffset = f2(1 - Math.min(1, turns));
      st.nodes.forEach(function (nd, i) { nd.style.opacity = f2(0.3 + 0.7 * smooth(clamp01((turns * 5 - i) * 2 + 0.5))); });
      // Expertise arrives from outside, is shared, then leaves - the
      // knowledge ring around the worker stays.
      // One after another (round 4): in, shared (the ring), out.
      var inn = ease(seg(p, 0.58, 0.72)), out = ease(seg(p, 0.86, 1));
      st.expert.style.opacity = f2(inn * (1 - out));
      st.expert.style.transform = 'translateX(' + f2(120 * (1 - inn) + 120 * out) + 'px)';
      st.know.style.opacity = f2(smooth(seg(p, 0.73, 0.85)));
    }
  };

  // ---------- 198: flag after flag, fast, then all of them ----------
  // Round 4, step 3: the carousel runs (0 to 0.5) and fades (0.5 to 0.54);
  // only then do the 198 tiles settle, one after another (0.55 to 0.92), so
  // every flag is in, at full strength, before the scene holds.
  SCENES.flags = {
    weight: 80,
    init: function (el) {
      var list = readJSON(el, '.ds-fl-data') || [];
      el.classList.add('ds-fl-live');
      return { list: list, one: el.querySelector('.ds-fl-one'), big: el.querySelector('.ds-fl-big'), name: el.querySelector('.ds-fl-name'),
        count: el.querySelector('.ds-fl-count'), tiles: all(el, '.ds-fl'), imgs: all(el, '.ds-fl img'), last: -1, loaded: false };
    },
    render: function (el, p, st) {
      var n = st.list.length;
      if (!n) return;
      // The tiles' images load as soon as the scene comes near, so none is
      // still blank when it settles.
      if (!st.loaded) { st.loaded = true; st.imgs.forEach(function (im) { im.loading = 'eager'; }); }
      var A = seg(p, 0, 0.5);
      var idx = Math.min(n - 1, Math.floor(A * n));
      if (idx !== st.last) {
        st.last = idx;
        st.big.src = '/static/flags/fi/' + st.list[idx][1] + '.svg';
        st.name.textContent = st.list[idx][0];
        st.count.textContent = (idx + 1) + ' of ' + n;
      }
      st.one.style.opacity = f2(1 - smooth(seg(p, 0.5, 0.54)));
      var g = seg(p, 0.55, 0.92);
      st.tiles.forEach(function (t, i) {
        var o = smooth(seqP(g, i, st.tiles.length, 0, 1));
        t.style.opacity = f2(o);
        t.style.transform = 'translateY(' + f2(-12 * (1 - o)) + 'px)';
      });
    }
  };

  // ---------- The weapons pile, the coins, the magnifier ----------
  SCENES.weapons = {
    weight: 130,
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
        var o = smooth(seqP(p, r, nr, 0, 0.48));
        for (var i = 0; i < row.length; i++) { row[i].style.opacity = f2(o); row[i].style.transform = 'translateY(' + f2(-10 * (1 - o)) + 'px)'; }
      });
      st.coins.forEach(function (c, i) { c.style.opacity = f2(smooth(seqP(p, i, st.coins.length, 0.5, 0.6))); });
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
    weight: 45,
    init: function (el) {
      el.classList.add('ds-cash-js');
      return { on: all(el, '.ds-cash-on') };
    },
    render: function (el, p, st) {
      // One coin at a time drops into a funded person's hand, and they light
      // up; scrolling back up takes the coins back.
      var n = st.on.length;
      st.on.forEach(function (g, i) {
        var x = seqP(p, i, n, 0.08, 0.95), o = ease(x);
        g.classList.toggle('ds-lit', x >= 1);
        var coin = g.querySelector('.ds-cash-coin');
        if (coin) { coin.style.opacity = f2(smooth(x * 2)); coin.style.transform = 'translateY(' + f2(-30 * (1 - o)) + 'px)'; }
      });
    }
  };
  SCENES.sahel = {
    weight: 110,
    init: function (el) {
      return { pins: all(el, '.ds-sg-pin .ds-pin-body'), names: all(el, '.ds-sg-name'), route: el.querySelector('.ds-sg-route'),
        glow: el.querySelector('.ds-sg-glow'), label: el.querySelector('.ds-sg-label'), land: all(el, '.ds-sg-land') };
    },
    render: function (el, p, st) {
      // The glass land fades up, three pins drop in with a small bounce,
      // the route draws between them, the glass label rises at its end.
      st.land.forEach(function (l) { l.style.opacity = f2(0.35 + 0.65 * smooth(seg(p, 0, 0.15))); });
      st.pins.forEach(function (b, i) {
        var x = seqP(p, i, st.pins.length, 0.16, 0.54); // one pin after another, each with its name
        b.style.transform = 'translateY(' + f2(-46 * (1 - backOut(seg(x, 0, 0.8)))) + 'px)';
        b.style.opacity = f2(smooth(x * 3));
        if (st.names[i]) st.names[i].style.opacity = f2(smooth(seg(x, 0.8, 1)));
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

  // ---------- the engine: the one scroll system (MOTION.md sections 15 and 17) ----------
  // Every scene on the site is a function of p, 0 to 1. p follows the scroll,
  // eased a little towards its target on each frame (so it glides, both
  // ways), and stops the moment the scroll stops. Three kinds of scene:
  //   plain   p runs while the element crosses the screen: its top from 85%
  //           of the viewport to `end` (15% by default).
  //   pinned  data-sticky: the element is a track holding a sticky stage
  //           ([data-stage]); p is how far through the track. The track's
  //           spare length (.sc-pin-space) is only added while this engine
  //           runs, so without it nothing leaves empty space.
  //   screen  (round 4) the scene sits inside a screen: a centred, pinned
  //           stage that plays its scenes one after another, holds the final
  //           frame, then lets go (see "screens" below).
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
    // The two ends are always drawn exactly, so a finished scene is at 1.
    if (it.p === p || (it.p !== null && p > 0 && p < 1 && Math.abs(p - it.p) < 0.0004)) return;
    it.p = p;
    try { it.scene.render(it.el, p, it.state); }
    catch (e) { it.dead = true; console.warn('Story scene shown at its final frame:', e); try { it.scene.render(it.el, 1, it.state); } catch (e2) {} }
  }

  // ---------- screens: one centred scene at a time (round 4, MOTION.md section 17) ----------
  // A screen is a track (.sc-screen) holding a sticky stage (.sc-stage). The
  // stage is centred in the window while it plays, and its runway is cut in
  // three:
  //   play     0 to 85%: the scenes inside run one after another, in page
  //            order; the next starts when the one before is 92% done
  //            (Saber's rule: at most 10% overlap);
  //   hold     85 to 100%: everything sits at its final frame;
  //   release  the stage scrolls away. The space after the track is measured
  //            so that at that moment the next section is still just below
  //            the window, and there is always at least a quarter of a
  //            window between the two.
  // Headings are not part of the sequence: a section begins with its heading
  // coming into view, then its stage settles in the middle and plays.
  var PLAY = 0.85, OVERLAP = 0.08, GAP = 0.25, RUN_MIN = 0.8, RUN_MAX = 2.0;
  var screens = [], VH = 0, probe = null, ro = null, packers = [], packedW = 0, packedVH = 0;
  function measureVH() {
    if (!probe) {
      probe = document.createElement('div');
      probe.setAttribute('aria-hidden', 'true');
      // The small viewport height: it stays put while a phone's address bar
      // slides in and out, so the stages do not jump.
      probe.style.cssText = 'position:fixed;top:0;left:-9999px;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
      document.body.appendChild(probe);
    }
    VH = probe.getBoundingClientRect().height || window.innerHeight || 800;
    return VH;
  }
  function margin() { return Math.max(24, 0.04 * VH); }
  function makeScreen(track, stage) {
    if (track.__screen) return track.__screen;
    track.classList.add('sc-screen'); stage.classList.add('sc-stage');
    var s = { el: track, stage: stage, items: [], win: [], weight: 0, p: null, sp: null, near: !io, instant: true, top: 0, run: 0, gap: 0, h: 0, fits: true,
      maxRun: parseFloat(track.getAttribute('data-max-run')) || RUN_MAX }; // a long scene (the About journey) may ask for more
    track.__screen = s;
    screens.push(s);
    if (io) io.observe(track);
    if (ro) ro.observe(stage);
    queueAssign();
    return s;
  }
  // An existing pinned track (the hero, the About map) becomes a screen.
  function screenFromTrack(track) {
    var stage = track && track.querySelector(':scope > [data-stage]');
    if (!stage || REDUCED) return null;
    return makeScreen(track, stage);
  }
  // Any block (the pipeline, the receipts) gets a screen of its own.
  function wrapScreen(el) {
    if (!el || REDUCED) return null;
    var up = el.parentElement;
    if (up && up.classList.contains('sc-stage') && up.parentElement.__screen) return up.parentElement.__screen;
    var track = document.createElement('div'), stage = document.createElement('div');
    el.parentNode.insertBefore(track, el);
    stage.appendChild(el); track.appendChild(stage);
    return makeScreen(track, stage);
  }
  function dropScreen(track) {
    var s = track && track.__screen;
    if (!s) return;
    screens.splice(screens.indexOf(s), 1);
    if (io) io.unobserve(track);
    if (ro) ro.unobserve(s.stage);
    s.items.forEach(function (it) { it.screen = null; it.instant = true; });
    track.__screen = null;
  }
  function screenTarget(s) {
    if (!s.run) return 0;
    // In whole pixels: the scroll stops on whole pixels, and the end of the
    // runway must read exactly 1.
    return clamp01(Math.round(s.top - s.el.getBoundingClientRect().top) / s.run);
  }
  function weightOf(it) { return it.weight || +it.el.getAttribute('data-weight') || (it.scene && it.scene.weight) || 40; }
  // Which scenes belong to which screen, in page order, and the share of
  // the play each one gets (by weight: about 40vh of scroll for a figure).
  function assign() {
    screens.forEach(function (s) { s.items = []; });
    items.forEach(function (it) {
      var s = null;
      if (!it.free && !it.el.matches('.ds-head, .cb-title, [data-screen-free]')) {
        for (var el = it.el; el && !s; el = el.parentElement) if (el.__screen) s = el.__screen;
      }
      if (s !== it.screen) it.instant = true;
      it.screen = s;
      if (!s) return;
      s.items.push(it);
      // A pinned scene inside a screen is no longer pinned itself.
      if (it.sticky) { it.sticky = false; it.el.classList.remove('sc-pinned'); }
    });
    screens.forEach(function (s) {
      s.items.sort(function (a, b) { return a.el === b.el ? 0 : (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1); });
      var ws = s.items.map(weightOf), acc = 0, starts = [];
      ws.forEach(function (w, i) { starts.push(acc); acc += w * (i < ws.length - 1 ? 1 - OVERLAP : 1); });
      s.weight = acc;
      s.win = ws.map(function (w, i) { return acc ? [starts[i] / acc, Math.min(1, (starts[i] + w) / acc)] : [0, 1]; });
      s.instant = true;
    });
  }
  var assignQueued = false;
  function queueAssign() {
    if (assignQueued || !started) return;
    assignQueued = true;
    requestAnimationFrame(function () { assignQueued = false; assign(); layoutAll(); });
  }
  // Too tall for the window? In this order, until the stage fits:
  //   1. the largest drawing gets narrower, and so shorter (its own box only,
  //      so anything placed on it moves with it and no caption re-wraps),
  //      never below 35% of its width (40% on a phone);
  //   2. on a wide screen, the whole stage gets narrower (never below 55%);
  //   3. a chapter's heading steps out and waits just above its stage.
  // Text is never made smaller.
  function drawingsIn(stage) {
    var out = [];
    all(stage, 'svg').forEach(function (svg) {
      if ((svg.parentElement && svg.parentElement.closest('svg')) || svg.classList.contains('ds-defs')) return;
      var r = svg.getBoundingClientRect();
      if (r.height < 60 || r.width < 60) return;
      var w = svg.parentElement, alone = w !== stage;
      Array.prototype.forEach.call(w.children, function (k) {
        if (k === svg) return;
        var cs = getComputedStyle(k);
        if (cs.position !== 'absolute' && cs.display !== 'none') alone = false;
      });
      out.push(alone ? w : svg);
    });
    return out;
  }
  function squeeze(stage, el, w0, k) {
    el.style.maxWidth = Math.floor(w0 * k) + 'px';
    el.style.marginLeft = 'auto'; el.style.marginRight = 'auto';
    return stage.offsetHeight;
  }
  function unsqueeze(el) { el.style.maxWidth = ''; el.style.marginLeft = ''; el.style.marginRight = ''; }
  // The widest size (between `floor` and 100%) at which the stage fits, or
  // the size that made it shortest.
  function narrowest(stage, el, avail, floor) {
    var w0 = el.getBoundingClientRect().width, h0 = stage.offsetHeight;
    if (w0 < 80) return h0;
    var lo = floor, hi = 1, fit = null, bestK = 1, bestH = h0;
    for (var k = 0; k < 8; k++) {
      var mid = (lo + hi) / 2, mh = squeeze(stage, el, w0, mid);
      if (mh < bestH) { bestH = mh; bestK = mid; }
      if (mh <= avail) { fit = mid; lo = mid; } else hi = mid;
    }
    if (fit == null) { var fh = squeeze(stage, el, w0, floor); if (fh < bestH) { bestH = fh; bestK = floor; } }
    if (fit != null) return squeeze(stage, el, w0, fit);
    if (bestK < 1) return squeeze(stage, el, w0, bestK);
    unsqueeze(el);
    return stage.offsetHeight;
  }
  function fitStage(s, avail) {
    (s.fitted || []).forEach(unsqueeze);
    unsqueeze(s.stage);
    s.fitted = [];
    var stage = s.stage, h = stage.offsetHeight;
    if (h <= avail) return h;
    var phone = stage.getBoundingClientRect().width <= 640;
    var cands = drawingsIn(stage);
    cands.sort(function (x, y) { return y.getBoundingClientRect().height - x.getBoundingClientRect().height; });
    for (var c = 0; c < cands.length && h > avail; c++) {
      s.fitted.push(cands[c]);
      h = narrowest(stage, cands[c], avail, phone ? 0.4 : 0.35);
    }
    if (h > avail && !phone) h = narrowest(stage, stage, avail, 0.55);
    return h;
  }
  function layoutScreen(s) {
    // The stage's own padding is empty space: it counts towards the margin,
    // so what can be seen stays at least `m` from the window's edges.
    var pad = parseFloat(getComputedStyle(s.stage).paddingTop) || 0;
    var m = margin(), avail = VH - 2 * Math.max(0, m - pad);
    var h = fitStage(s, avail);
    var head = s.stage.firstElementChild;
    if (h > avail && head && head.matches('.ds-head') && s.stage.children.length > 1) {
      s.el.parentNode.insertBefore(head, s.el); // the heading waits just above its stage
      h = fitStage(s, avail);
    }
    var top = h <= avail ? (VH - h) / 2 : Math.max(0, m - pad);
    top = Math.round(top);
    var run = Math.round(Math.min(s.maxRun, Math.max(RUN_MIN, s.weight / 100 / PLAY)) * VH);
    var gap = Math.ceil(Math.max(GAP * VH, VH - top - h));
    s.h = h; s.top = top; s.run = run; s.gap = gap; s.fits = h <= avail;
    s.stage.style.top = top + 'px';
    s.el.style.height = (h + run) + 'px';
    s.el.style.marginBottom = gap + 'px';
  }
  function layoutAll() {
    if (!screens.length) return;
    measureVH();
    // Stages far from the window skip rendering (content-visibility); they are
    // measured with it switched off, then keep their measured size as their
    // placeholder. Only what is shown can be measured; a hidden tab is laid
    // out when it is shown.
    var root = document.documentElement;
    root.classList.add('sc-measuring');
    try {
      screens.forEach(function (s) {
        if (s.el.getClientRects().length) {
          layoutScreen(s);
          s.stage.style.containIntrinsicSize = 'auto ' + Math.round(s.stage.offsetWidth) + 'px auto ' + Math.round(s.h) + 'px';
        }
        s.instant = true;
      });
    } finally { root.classList.remove('sc-measuring'); }
    items.forEach(function (it) { it.instant = true; });
    onScroll();
  }
  function playScreen(s, p) {
    s.p = p;
    var q = Math.min(1, p / PLAY);
    s.items.forEach(function (it, i) {
      if (it.dead) return;
      var w = s.win[i] || [0, 1];
      draw(it, w[1] > w[0] ? clamp01((q - w[0]) / (w[1] - w[0])) : (q >= w[0] ? 1 : 0));
    });
  }
  // A content change (a font, the live data) that resizes a stage: measure again.
  function onStageResize(entries) {
    var again = false;
    entries.forEach(function (e) {
      var s = null;
      screens.forEach(function (x) { if (x.stage === e.target) s = x; });
      if (s && s.el.getClientRects().length && Math.abs(e.target.offsetHeight - s.h) > 3) again = true;
    });
    if (again) layoutAll();
  }

  // ---------- packing the Dashboard into screens ----------
  // Each chapter is cut into screens that fit the window: whole rows of
  // cards (as the grid lays them out at this width), the chapter's heading
  // with its first row. A short line that does not fit (a caveat, the
  // sources of a list) follows in the normal flow, and so do the videos.
  // Re-cut when the width changes; the cards themselves are only moved,
  // never copied, so everything attached to them keeps working.
  function rowsOf(body) {
    var rows = [];
    Array.prototype.slice.call(body.children).forEach(function (k) {
      var r = k.getBoundingClientRect();
      if (!r.height && !r.width) return;
      var last = rows[rows.length - 1];
      if (last && Math.abs(last.top - r.top) < 4) { last.kids.push(k); last.bottom = Math.max(last.bottom, r.bottom); }
      else rows.push({ top: r.top, bottom: r.bottom, kids: [k] });
    });
    rows.forEach(function (row) {
      row.h = row.bottom - row.top;
      row.kind = row.kids.some(function (k) { return k.matches('.ds-video, .ds-person, [data-flow]'); }) ? 'flow'
        : row.kids.every(function (k) { return k.matches('.ds-caveat, .ds-span-full:not(.ds-card):not(.ds-origins)'); }) ? 'text' : 'card';
    });
    return rows;
  }
  function unpackChapter(ch) {
    var P = ch.__pack;
    if (!P || !P.built.length) return;
    P.kids.forEach(function (k) { P.body.appendChild(k); });
    P.built.forEach(function (el) { dropScreen(el); if (el.parentNode) el.parentNode.removeChild(el); });
    P.built = [];
    ch.insertBefore(P.head, ch.firstChild);
    ch.insertBefore(P.body, P.head.nextSibling);
  }
  function packChapter(ch) {
    var P = ch.__pack;
    if (!P) {
      var head = ch.querySelector(':scope > .ds-head'), body = ch.querySelector(':scope > .ds-body');
      if (!head || !body) return;
      P = ch.__pack = { head: head, body: body, kids: Array.prototype.slice.call(body.children), built: [] };
    }
    unpackChapter(ch);
    var avail = VH - 2 * margin();
    var gapY = parseFloat(getComputedStyle(P.body).rowGap) || 20;
    var headH = P.head.getBoundingClientRect().height + (parseFloat(getComputedStyle(P.head).marginBottom) || 0);
    var groups = [], cur = null, headDone = false;
    rowsOf(P.body).forEach(function (row) {
      // A row taller than the window will be fitted to it (fitStage).
      var h = Math.min(row.h, avail);
      if (row.kind === 'flow' || (row.kind === 'text' && !(cur && cur.h + gapY + h <= avail))) {
        var last = groups[groups.length - 1];
        if (last && last.flow) last.kids = last.kids.concat(row.kids); else groups.push({ flow: true, kids: row.kids.slice() });
        cur = null;
        return;
      }
      if (cur && cur.h + gapY + h <= avail) { cur.kids = cur.kids.concat(row.kids); cur.h += gapY + h; return; }
      cur = { kids: row.kids.slice(), h: h, head: !headDone };
      if (cur.head) { cur.h += headH; headDone = true; }
      groups.push(cur);
    });
    if (!groups.some(function (g) { return !g.flow; })) return; // nothing to pin: leave the chapter as it is
    var built = [];
    groups.forEach(function (g) {
      var grid = document.createElement(P.body.tagName);
      grid.className = P.body.className + (g.flow ? ' sc-flow' : '');
      g.kids.forEach(function (k) { grid.appendChild(k); });
      if (g.flow) { built.push(grid); return; }
      var track = document.createElement('div'), stage = document.createElement('div');
      if (g.head) stage.appendChild(P.head);
      stage.appendChild(grid);
      track.appendChild(stage);
      built.push(track);
      track.__stage = stage;
    });
    P.body.parentNode.removeChild(P.body);
    if (P.head.parentNode === ch) ch.removeChild(P.head);
    built.forEach(function (el) { ch.appendChild(el); if (el.__stage) makeScreen(el, el.__stage); });
    P.built = built;
  }
  function packDashboard() {
    var story = document.getElementById('dashStory');
    if (!story) return;
    var hero = story.querySelector('.ds-hero .ds-tl-track[data-sticky]');
    if (hero) screenFromTrack(hero);
    all(story, '.ds-chapter').forEach(packChapter);
  }
  packers.push(packDashboard);
  // Packing measures the real layout, so it waits until the Dashboard is shown.
  function ensurePacked(force) {
    if (REDUCED) return;
    var dash = document.getElementById('tab-dashboard');
    if (!dash || !dash.classList.contains('active') || !dash.getClientRects().length) return;
    measureVH();
    if (!force && packedW) return;
    packedW = window.innerWidth; packedVH = VH;
    try { packers.forEach(function (f) { f(); }); }
    catch (e) {
      console.warn('Story screens skipped; scenes play as they cross the window:', e);
      all(document, '.ds-chapter').forEach(function (ch) { try { unpackChapter(ch); } catch (e2) {} });
    }
    assign();
    layoutAll();
  }

  function frame() {
    queued = false;
    var moving = false;
    screens.forEach(function (s) {
      if (!s.near || !s.run) return;
      var t = screenTarget(s);
      if (s.sp == null || s.instant) { s.sp = t; s.instant = false; }
      else {
        var d = t - s.sp;
        s.sp = Math.abs(d) < 0.0008 ? t : s.sp + d * SMOOTH;
        if (s.sp !== t) moving = true;
      }
      playScreen(s, s.sp);
    });
    items.forEach(function (it) {
      if (it.screen || !it.near || it.dead) return;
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
    var it = { el: el, scene: scene, p: null, sp: null, near: !io, sticky: el.hasAttribute('data-sticky'), start: opts.start, end: opts.end,
      weight: opts.weight, free: !!opts.free, instant: true, screen: null };
    try { it.state = scene.init ? scene.init(el) : {}; }
    catch (e) { console.warn('Story scene shown at its final frame:', e); return null; }
    if (REDUCED) { draw(it, 1); return it; } // the final frame, nothing moves
    if (it.sticky) el.classList.add('sc-pinned');
    el.__sceneItem = it;
    items.push(it);
    if (io) io.observe(el);
    if (started) { it.p = null; queueAssign(); onScroll(); }
    return it;
  }

  function start() {
    started = true;
    io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var s = e.target.__screen;
        if (s) {
          if (e.isIntersecting && !s.near) s.instant = true;
          // Leaving the window (or jumped past): settle where it really is.
          if (!e.isIntersecting && s.near && s.run) { s.sp = screenTarget(s); playScreen(s, s.sp); }
          s.near = e.isIntersecting;
          return;
        }
        var it = e.target.__sceneItem;
        if (!it || it.screen) return;
        if (e.isIntersecting && !it.near) it.instant = true;
        // Leaving the screen (or jumped past): settle on where it really is,
        // so nothing is left half-played above or below the reader.
        if (!e.isIntersecting && it.near && !it.dead) { it.sp = target(it); draw(it, it.sp); }
        it.near = e.isIntersecting;
      });
      onScroll();
    }, { rootMargin: '25% 0px 25% 0px' }) : null;
    ro = 'ResizeObserver' in window ? new ResizeObserver(onStageResize) : null;
    items.forEach(function (it) { it.near = !io; if (io) io.observe(it.el); });
    screens.forEach(function (s) { s.near = !io; if (io) io.observe(s.el); if (ro) ro.observe(s.stage); });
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
      var resizeTimer = null;
      window.addEventListener('resize', function () {
        items.forEach(function (it) { it.instant = true; });
        onScroll();
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          var oldVH = VH;
          measureVH();
          // A new width (or a much taller or shorter window) re-cuts the screens.
          if (packedW && (Math.abs(window.innerWidth - packedW) > 24 || Math.abs(VH - packedVH) > 0.1 * packedVH)) ensurePacked(true);
          else if (Math.abs(VH - oldVH) > 1 || screens.length) layoutAll();
        }, 180);
      }, { passive: true });
      // A tab shown again: measure again, and jump straight to where it is.
      Array.prototype.forEach.call(document.querySelectorAll('.tab-panel'), function (panel) {
        if (typeof MutationObserver === 'function') new MutationObserver(function () {
          items.forEach(function (it) { it.instant = true; });
          if (!packedW) ensurePacked(); else layoutAll();
          onScroll();
        }).observe(panel, { attributes: true, attributeFilter: ['class'] });
      });
      ensurePacked();
      assign();
      layoutAll();
    }
    onScroll();
  }
  window.ScrollScenes = { add: add, scenes: SCENES, reduced: REDUCED, ease: ease, smooth: smooth, seg: seg, clamp01: clamp01,
    seq: seqWin, seqP: seqP,
    screenFromTrack: screenFromTrack, wrap: wrapScreen, layout: function () { layoutAll(); },
    screens: function () { return screens; }, items: function () { return items; },
    PLAY: PLAY, OVERLAP: OVERLAP };
  // Whatever goes wrong while starting, every scene keeps its final frame
  // (it is already drawn) and no error escapes.
  function safeStart() {
    try { start(); }
    catch (e) {
      console.warn('Story scenes shown at their final frame:', e);
      items.forEach(function (it) { try { it.scene.render(it.el, 1, it.state); } catch (e2) {} });
      Array.prototype.forEach.call(document.querySelectorAll('.sc-pinned'), function (el) { el.classList.remove('sc-pinned'); });
      Array.prototype.forEach.call(document.querySelectorAll('.sc-screen'), function (el) { el.style.height = ''; el.style.marginBottom = ''; el.classList.remove('sc-screen'); });
      Array.prototype.forEach.call(document.querySelectorAll('.ds-tl-live'), function (el) { el.classList.remove('ds-tl-live'); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeStart, { once: true });
  else safeStart();
})();
