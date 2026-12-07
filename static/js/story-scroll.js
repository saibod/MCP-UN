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

  // ---------- Hero: the timeline, one year at a time (the slow one) ----------
  SCENES.timeline = {
    init: function (el) {
      var root = el.closest('.ds-hero') || el.parentNode;
      var data = readJSON(root, '.ds-tl-data') || [];
      root.classList.add('ds-tl-live');
      // The stage is only as tall as its content, so the lines after the
      // chart ("1 in 70…", the sources) follow right under it instead of a
      // screen further down: the track gives back the empty part of a screen.
      var stage = el.querySelector('.ds-tl-stage');
      var fit = function () {
        var h = stage ? stage.offsetHeight : 0;
        if (h > 0) el.style.marginBottom = -Math.max(0, (window.innerHeight || 800) - h) + 'px';
      };
      fit();
      window.addEventListener('resize', fit, { passive: true });
      var dash = document.getElementById('tab-dashboard');
      if (dash && typeof MutationObserver === 'function') new MutationObserver(fit).observe(dash, { attributes: true, attributeFilter: ['class'] });
      return {
        data: data, root: root,
        bars: all(el, '.ds-tl-bar').map(function (g) { return { g: g, rect: g.querySelector('.ds-tl-rect'), ring: g.querySelector('.ds-tl-ring') }; }),
        year: el.querySelector('.ds-tl-year'), val: el.querySelector('.ds-tl-val'), count: el.querySelector('.ds-tl-count'),
        fin: el.querySelector('.ds-tl-final'), cap: el.querySelector('.ds-tl-cap'), capText: el.querySelector('.ds-tl-cap-text'),
        capSrc: el.querySelector('.ds-tl-cap-src'), hint: el.querySelector('.ds-tl-hint'), shown: -1
      };
    },
    render: function (el, p, st) {
      var n = st.data.length;
      if (!n) return;
      var P = clamp01(p / 0.86), t = P * n;
      var idx = Math.min(n - 1, Math.floor(t)), f = P >= 1 ? 1 : t - idx;
      st.bars.forEach(function (b, i) {
        var h = i < idx ? 1 : i > idx ? 0 : ease(f * 1.6);
        b.rect.style.transform = 'scaleY(' + h.toFixed(4) + ')';
        b.g.classList.toggle('ds-tl-cur', i === idx);
        // The milestone: a ring widens once from the top of the year's bar.
        var r = i === idx ? seg(f, 0.55, 1) : 0;
        b.ring.style.opacity = r > 0 && r < 1 ? f2(0.9 * (1 - r)) : '0';
        b.ring.style.transform = 'scale(' + f2(0.6 + r) + ')';
      });
      var d = st.data[idx], prev = idx ? st.data[idx - 1].v : d.v; // 2015 opens on its own value
      var v = prev + (d.v - prev) * ease(f * 1.6);
      // Never above the year's published value, never below the previous one's.
      st.val.textContent = Math.min(Math.max(v, Math.min(prev, d.v)), Math.max(prev, d.v)).toFixed(1);
      st.year.textContent = d.y;
      if (st.shown !== idx) {
        st.shown = idx;
        st.capText.textContent = d.cap;
        st.capSrc.textContent = d.src;
        if (d.url) st.capSrc.setAttribute('href', d.url);
      }
      st.cap.style.opacity = f2(smooth(seg(f, 0.15, 0.45)));
      // The last year lands: the big number takes over from the counter.
      var q = smooth(seg(p, 0.88, 0.98));
      st.fin.style.opacity = f2(q);
      st.fin.style.transform = 'scale(' + (0.92 + 0.08 * q).toFixed(4) + ')';
      st.count.style.opacity = f2(1 - q);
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
      return { svg: svg, rows: rows, coins: all(svg, 'defs .ds-coins-small circle'), lens: lens,
        lx: +lens.getAttribute('data-x'), ly: +lens.getAttribute('data-y'), lbl: svg.querySelector('.ds-lens-lbl') };
    },
    render: function (el, p, st) {
      var nr = st.rows.length;
      st.rows.forEach(function (row, r) {
        var o = smooth(seg(p, (r / nr) * 0.55, (r / nr) * 0.55 + 0.05));
        for (var i = 0; i < row.length; i++) { row[i].style.opacity = f2(o); row[i].style.transform = 'translateY(' + f2(-10 * (1 - o)) + 'px)'; }
      });
      st.coins.forEach(function (c, i) { c.style.opacity = f2(smooth(seg(p, 0.6 + i * 0.015, 0.64 + i * 0.015))); });
      var q = ease(seg(p, 0.74, 0.96));
      if (!st.svg.__lensHover) { // the visitor's pointer holds the magnifier
        st.lens.style.opacity = f2(smooth(seg(p, 0.7, 0.76)));
        lensAt(st.svg, st.lens, lerp(210, st.lx, q), lerp(150, st.ly, q));
      }
      if (st.lbl) st.lbl.style.opacity = f2(smooth(seg(p, 0.95, 1)));
    }
  };

  // ---------- Funding: people receive a coin, one by one ----------
  SCENES.cash = {
    init: function (el) {
      el.classList.add('ds-cash-js');
      return { pct: +el.getAttribute('data-pct'), on: all(el, '.ds-cash-on') };
    },
    render: function (el, p, st) {
      st.on.forEach(function (g, i) {
        var at = (i / st.pct) * 0.75, o = smooth(seg(p, at, at + 0.06));
        g.classList.toggle('ds-lit', o > 0.5);
        var coin = g.querySelector('.ds-cash-coin');
        if (coin) { coin.style.opacity = f2(o); coin.style.transform = 'translateY(' + f2(-10 * (1 - o)) + 'px)'; }
      });
    }
  };

  // ---------- The Sahel: three pins drop onto the map ----------
  SCENES.sahel = {
    init: function (el) {
      var st = { pins: readJSON(el, '.ds-sahel-data') || [], box: el.querySelector('.ds-sahel-map'), marks: [], p: REDUCED ? 1 : 0 };
      var make = function () {
        if (st.map || typeof L === 'undefined' || !st.box) return;
        var dark = document.documentElement.getAttribute('data-theme') !== 'light';
        st.map = L.map(st.box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, zoomAnimation: !REDUCED, fadeAnimation: !REDUCED })
          .setView([15.5, 1], window.innerWidth < 640 ? 3 : 4);
        var url = typeof cartoTileUrl === 'function' ? cartoTileUrl(dark ? 'dark_all' : 'voyager')
          : (dark ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' : 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png');
        L.tileLayer(url, { attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 8 }).addTo(st.map);
        st.pins.forEach(function (pin) {
          var icon = L.divIcon({ className: 'ds-lpin', html: '<span class="ds-lpin-body"><span class="ds-lpin-head"></span></span>', iconSize: [22, 30], iconAnchor: [11, 30] });
          var mk = L.marker(pin.ll, { icon: icon, keyboard: true, title: pin.name + ': ' + pin.need, alt: pin.name + ': ' + pin.need }).addTo(st.map);
          mk.bindTooltip('<strong>' + pin.name + '</strong><br>' + pin.need + ' for 2027', { direction: 'top', offset: [0, -28] });
          mk.on('click', function () { mk.openTooltip(); });
          st.marks.push(mk);
        });
        SCENES.sahel.render(el, st.p, st);
      };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); make(); } }, { rootMargin: '600px' });
        io.observe(el);
      } else make();
      return st;
    },
    render: function (el, p, st) {
      st.p = p;
      st.marks.forEach(function (mk, i) {
        var body = mk.getElement && mk.getElement() && mk.getElement().querySelector('.ds-lpin-body');
        if (!body) return;
        // The dot spring's feel without a clock: a short drop that settles.
        var x = seg(p, 0.3 + i * 0.15, 0.45 + i * 0.15);
        var y = x < 1 ? -34 * (1 - ease(x)) + Math.sin(x * Math.PI) * 3 : 0;
        body.style.transform = 'translateY(' + f2(y) + 'px)';
        body.style.opacity = f2(smooth(x * 3));
      });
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

  // ---------- the engine ----------
  var items = [], queued = false;
  function progress(it) {
    var r = it.el.getBoundingClientRect(), vh = window.innerHeight || 800;
    if (it.sticky) { var total = r.height - vh; return total > 0 ? clamp01(-r.top / total) : (r.top < 0 ? 1 : 0); }
    return clamp01((vh * 0.85 - r.top) / (vh * 0.7));
  }
  function draw(it, p) {
    if (it.p !== null && Math.abs(p - it.p) < 0.0004) return;
    it.p = p;
    try { it.scene.render(it.el, p, it.state); }
    catch (e) { it.dead = true; console.warn('Story scene shown at its final frame:', e); try { it.scene.render(it.el, 1, it.state); } catch (e2) {} }
  }
  function frame() {
    queued = false;
    items.forEach(function (it) { if (it.near && !it.dead) draw(it, progress(it)); });
  }
  function onScroll() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  function start() {
    var els = document.querySelectorAll('[data-scene]');
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { var it = e.target.__sceneItem; if (it) it.near = e.isIntersecting; });
      onScroll();
    }, { rootMargin: '25% 0px 25% 0px' }) : null;
    Array.prototype.forEach.call(els, function (el) {
      var scene = SCENES[el.getAttribute('data-scene')];
      if (!scene) return;
      var it = { el: el, scene: scene, p: null, near: !io, sticky: el.hasAttribute('data-sticky') };
      try { it.state = scene.init(el); }
      catch (e) { console.warn('Story scene shown at its final frame:', e); return; }
      if (REDUCED) { draw(it, 1); return; } // the final frame, nothing moves
      el.__sceneItem = it;
      items.push(it);
      draw(it, progress(it));
      if (io) io.observe(el);
    });
    try { loupes(); } catch (e) { console.warn('Magnifier pointer skipped:', e); }
    // The rain behind the tents loops only while it can be seen.
    if (io) {
      var rain = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('ds-rain-paused', !e.isIntersecting); });
      });
      Array.prototype.forEach.call(document.querySelectorAll('.ds-vis-tents'), function (el) { el.classList.add('ds-rain-paused'); rain.observe(el); });
    }
    if (!REDUCED) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      // Switching back to the Dashboard tab: measure again.
      var panel = document.getElementById('tab-dashboard');
      if (panel && typeof MutationObserver === 'function') new MutationObserver(onScroll).observe(panel, { attributes: true, attributeFilter: ['class'] });
    }
  }
  // Whatever goes wrong while starting, every scene keeps its final frame
  // (it is already drawn) and no error escapes.
  function safeStart() {
    try { start(); }
    catch (e) {
      console.warn('Story scenes shown at their final frame:', e);
      items.forEach(function (it) { try { it.scene.render(it.el, 1, it.state); } catch (e2) {} });
      Array.prototype.forEach.call(document.querySelectorAll('.ds-tl-live'), function (el) { el.classList.remove('ds-tl-live'); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeStart, { once: true });
  else safeStart();
})();
