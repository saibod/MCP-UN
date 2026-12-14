// ===================== About tab: motion (MOTION.md sections 13 and 15) =====================
// Everything here only softens how the About page arrives. about.js has
// already written every word and every final number, so if this file fails,
// is blocked, or the visitor prefers reduced motion, the page is complete and
// still (MOTION.md rule 5). The big movements are driven by the scroll
// through the shared engine (story-scroll.js, window.ScrollScenes): scrolling
// down plays them, scrolling up rewinds them, and they stop with the scroll.
//
//   - the departure-board greeting (time-based, small)
//   - the journey: one pinned scene, the map and the boarding passes side by
//     side; each pass flies the plane to its place (round 4, steps 5 and 6)
//   - the pipeline, reveals and odometers, on the scroll
//   - the equaliser (a loop, only on screen), the end bubble (step 10)
//   - page level: progress line, back to top, side dots (right), parallax
(function () {
  'use strict';
  var panel = document.getElementById('tab-about');
  var root = document.getElementById('aboutRoot');
  if (!panel || !root) return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FINE = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  var NATIVE = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()'));
  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }
  function all(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function ease(x) { return 1 - Math.pow(1 - clamp01(x), 3); }
  function f2(n) { return n.toFixed(2); }
  function active() { return panel.classList.contains('active'); }
  function safe(name, fn) { try { fn(); } catch (e) { console.warn('About motion: ' + name + ' shown as is:', e); } }
  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) { return String(s); };
  var SS = window.ScrollScenes;
  function addScene(el, scene, opts) { if (SS && el) return SS.add(el, scene, opts); if (el && scene.render) { try { scene.render(el, 1, scene.init ? scene.init(el) : {}); } catch (e) {} } return null; }

  // ---------- the departure-board greeting ----------
  safe('greeting', function () {
    var wrap = document.getElementById('abGreet');
    var board = wrap && wrap.querySelector('.ab-flip');
    var lines = window.ABOUT_GREETINGS || [];
    if (!board || lines.length < 2 || REDUCED) return;
    var i = 0, paused = false;
    function paint(g) {
      board.setAttribute('lang', g.lang); board.setAttribute('dir', g.dir);
      var cells = g.dir === 'rtl' ? [g.text] : Array.from(g.text);
      board.innerHTML = cells.map(function (c, k) {
        return '<span class="ab-cell" style="animation-delay:' + (k * 12) + 'ms">' + (c === ' ' ? '&nbsp;' : esc(c)) + '</span>';
      }).join('');
    }
    function tick() {
      if (paused || document.hidden || !active()) return;
      var r = wrap.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      i = (i + 1) % lines.length;
      paint(lines[i]);
    }
    wrap.addEventListener('mouseenter', function () { paused = true; });
    wrap.addEventListener('mouseleave', function () { paused = false; });
    wrap.addEventListener('focusin', function () { paused = true; });
    wrap.addEventListener('focusout', function () { paused = false; });
    setInterval(tick, 2500);
  });

  // ---------- the journey map (round 4, steps 5 and 6) ----------
  // One drawing: the world (Natural Earth 1:110m) and, for Europe and the
  // Mediterranean where the camera comes close, a detailed layer (1:50m)
  // that takes over inside its box. A camera (the SVG's viewBox) frames only
  // the flight of the pass in place, with room around the two cities, and
  // glides from one flight to the next. The plane, the dots and the labels
  // keep their size on screen at any zoom. Colour: --accent1, Saber's own
  // route (MOTION.md section 13).
  var G = window.ABOUT_GEO, STOPS = window.ABOUT_STOPS || [];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var PLANE = '<path d="M9 0 L-5 -7 L-3 -1 L-8 -1 L-10 -4 L-11 -4 L-10 0 L-11 4 L-10 4 L-8 1 L-3 1 L-5 7 Z"/>';
  // A flight: a quadratic arc from stop a to stop b, always bowed north, so a
  // flight back follows the same arc as the flight out (the ping-pong).
  function legOf(a, b) {
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }
    var bend = Math.min(90, 0.22 * len);
    return { a: a, b: b, c: { x: mx + nx * bend, y: my + ny * bend } };
  }
  function legAt(L, t) {
    var u = 1 - t;
    var tx = 2 * u * (L.c.x - L.a.x) + 2 * t * (L.b.x - L.c.x), ty = 2 * u * (L.c.y - L.a.y) + 2 * t * (L.b.y - L.c.y);
    return { x: u * u * L.a.x + 2 * u * t * L.c.x + t * t * L.b.x, y: u * u * L.a.y + 2 * u * t * L.c.y + t * t * L.b.y,
      ang: Math.atan2(ty, tx) * 180 / Math.PI };
  }
  // The part flown so far: the same curve, cut at t.
  function legD(L, t) {
    var q = legAt(L, t), cx = L.a.x + (L.c.x - L.a.x) * t, cy = L.a.y + (L.c.y - L.a.y) * t;
    return 'M' + f2(L.a.x) + ' ' + f2(L.a.y) + 'Q' + f2(cx) + ' ' + f2(cy) + ' ' + f2(q.x) + ' ' + f2(q.y);
  }
  // The camera for a set of points, at the map box's own shape.
  function frame(pts, aspect) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    var dx = x1 - x0, dy = y1 - y0, pad = dx > 300 ? 1.2 : 1.5;
    var w = Math.max(dx * pad + 40, (dy * pad + 36) * aspect, 96);
    w = Math.min(w, G.w * 1.02);
    var h = w / aspect, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w < G.w) cx = Math.max(w / 2, Math.min(G.w - w / 2, cx));
    if (h < G.h) cy = Math.max(h / 2, Math.min(G.h - h / 2, cy));
    return { cx: cx, cy: cy, w: w };
  }
  function buildJourneyMap(host) {
    var D = G.detail, box = D && D.box;
    var places = function (o) { return Object.keys(o || {}).map(function (k) { return '<path class="ab-map-place" d="' + o[k] + '"/>'; }).join(''); };
    var hole = box ? 'M0 0H' + G.w + 'V' + G.h + 'H0Z M' + box[0] + ' ' + box[1] + 'v' + box[3] + 'h' + box[2] + 'v' + (-box[3]) + 'Z' : '';
    host.innerHTML = '<svg viewBox="0 0 ' + G.w + ' ' + G.h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      (box ? '<defs><clipPath id="abJWorld"><path clip-rule="evenodd" d="' + hole + '"/></clipPath>' +
        '<clipPath id="abJDetail"><rect x="' + box[0] + '" y="' + box[1] + '" width="' + box[2] + '" height="' + box[3] + '"/></clipPath></defs>' : '') +
      '<g' + (box ? ' clip-path="url(#abJWorld)"' : '') + '><path class="ab-map-land" d="' + G.land + '"/>' + places(G.places) + '</g>' +
      (box ? '<g clip-path="url(#abJDetail)"><path class="ab-map-land" d="' + D.land + '"/>' + places(D.places) + '</g>' : '') +
      '<g class="ab-jlegs"></g>' +
      '<g class="ab-jstops">' + G.stops.map(function (s, k) {
        return '<g class="ab-jstop" data-i="' + k + '"><circle class="ab-jpulse" cx="' + s.x + '" cy="' + s.y + '" r="1"/>' +
          '<circle class="ab-jdot" cx="' + s.x + '" cy="' + s.y + '" r="1"/>' +
          '<text class="ab-jlbl" x="' + s.x + '" y="' + s.y + '">' + esc(s.name) + '</text></g>';
      }).join('') + '</g>' +
      '<g class="ab-plane">' + PLANE + '</g></svg>';
    return { svg: host.querySelector('svg'), legs: host.querySelector('.ab-jlegs'), stops: all(host, '.ab-jstop'), plane: host.querySelector('.ab-plane') };
  }

  // ---------- scenes on the shared scroll engine ----------
  var SCENES = SS ? SS.scenes : (window.__storyScenes || {});
  // The pipeline: a dot travels with the scroll and lights each station.
  SCENES.aboutPipe = {
    weight: 60,
    init: function (el) { return { st: all(el, '.ab-station') }; },
    render: function (el, p, st) {
      var P = clamp01(p / 0.9), n = st.st.length;
      el.style.setProperty('--p', P.toFixed(4));
      st.st.forEach(function (li, i) {
        var at = i / (n - 1), k = i === 0 ? smooth(seg(P, 0, 0.04)) : smooth(seg(P, at - 0.1, at));
        li.style.opacity = k >= 1 ? '' : (0.3 + 0.7 * k).toFixed(3);
        li.style.transform = k >= 1 ? '' : 'translateY(' + ((1 - k) * 6).toFixed(2) + 'px)';
        li.classList.toggle('is-wait', k < 1);
      });
    }
  };
  // The journey (round 4, steps 5 and 6): one pass at a time. Each pass has
  // an equal turn of the scroll: in its first 22% the passes glide so it
  // sits in the middle of the deck (the one before fades back); then it holds
  // while the map plays its part: the camera glides to its flight (22-40%),
  // the plane flies it (40-88%) and lands with a pulse (88-100%). A pass with
  // no flight (still in Copenhagen) shows its place. Earlier flights stay as
  // thin, faded trails. Scrolling up runs it all backwards.
  SCENES.aboutJourney = {
    weight: 400,
    init: function (el) {
      var live = !(SS && SS.reduced);
      if (live) el.classList.add('ab-journey-live');
      var host = el.querySelector('#abJourneyMap');
      var M = G && host ? buildJourneyMap(host) : null;
      var at = 0, ang = 0;
      var items = all(el, '.ab-pass').map(function (p) {
        var from = p.getAttribute('data-from'), to = p.getAttribute('data-to'), a = p.getAttribute('data-at');
        var it = { el: p, ang0: ang };
        if (G && from != null && to != null) {
          it.leg = legOf(G.stops[+from], G.stops[+to]); it.from = +from; it.to = +to; at = +to;
          ang = legAt(it.leg, 1).ang;
        } else it.at = a != null ? +a : at;
        it.end = it.leg ? it.to : it.at;
        if (M && it.leg) {
          it.path = document.createElementNS(SVGNS, 'path');
          it.path.setAttribute('class', 'ab-jleg');
          M.legs.appendChild(it.path);
        }
        return it;
      });
      var state = { M: M, items: items, deck: el.querySelector('.ab-deck'), list: el.querySelector('.ab-pass-list'),
        count: el.querySelector('#abDeckCount'), live: live, size: null, centres: null };
      // Reduced motion draws the final frame once. If the map has no size yet (About Me, or the
      // whole About tab, hidden at load), draw it again as soon as it has one (round 8).
      if (!live && M && host && typeof ResizeObserver === 'function') {
        new ResizeObserver(function () { try { SCENES.aboutJourney.render(el, 1, state); } catch (e) { /* stays as drawn */ } }).observe(host);
      }
      return state;
    },
    render: function (el, p, st) {
      var N = st.items.length, M = st.M;
      if (!N) return;
      var F = clamp01(p) * N, i = Math.min(N - 1, Math.floor(F)), f = p >= 1 ? 1 : F - i;
      // 1. The deck: pass i glides into the middle, then holds.
      var pos = i === 0 ? 0 : i - 1 + ease(seg(f, 0, 0.22));
      if (!st.live) pos = 0;
      if (st.live && st.deck && st.list) {
        // Measured again whenever the deck or the passes change size (a resize,
        // a late font): the pass in place must sit exactly in the middle.
        var dh = st.deck.clientHeight, dw = st.deck.clientWidth, lh = st.list.offsetHeight;
        if (!st.centres || st.deckH !== dh || st.deckW !== dw || st.listH !== lh) {
          st.deckH = dh; st.deckW = dw; st.listH = lh;
          st.centres = st.items.map(function (it) { return it.el.offsetTop + it.el.offsetHeight / 2; });
        }
        var a0 = Math.floor(pos), b0 = Math.min(N - 1, a0 + 1), c = st.centres[a0] + (st.centres[b0] - st.centres[a0]) * (pos - a0);
        st.list.style.transform = 'translateY(' + f2(dh / 2 - c) + 'px)';
        st.items.forEach(function (it, j) {
          var d = Math.abs(j - pos);
          it.el.style.setProperty('--o', f2(1 - 0.65 * Math.min(1, d)));
          it.el.classList.toggle('is-current', d < 0.5);
        });
        if (st.count) st.count.textContent = (Math.round(pos) + 1) + ' / ' + N;
      }
      if (!M) return;
      // 2. The camera, at the map box's shape (measured again when it changes).
      var r = M.svg.getBoundingClientRect();
      if (r.width > 10 && (!st.size || Math.abs(st.size.w - r.width) > 1 || Math.abs(st.size.h - r.height) > 1)) {
        st.size = { w: r.width, h: r.height };
        var asp = r.width / r.height;
        // A pass with no flight (the plane is already there) keeps the last flight's view: the camera holds.
        var lastView = null;
        st.items.forEach(function (it) { it.view = it.leg ? frame([it.leg.a, it.leg.b, legAt(it.leg, 0.5)], asp) : (lastView || frame([G.stops[it.at]], asp)); lastView = it.view; });
        st.whole = frame(G.stops, asp);
        // Each place name's width at 12 units (12px when one unit is one pixel), to place it clear of the other places.
        st.lw = M.stops.map(function (g) { var t = g.childNodes[2]; t.setAttribute('font-size', '12'); return t.getComputedTextLength() || 7.5 * t.textContent.length; });
        if (document.fonts && document.fonts.status !== 'loaded' && !st.fontWait) {
          st.fontWait = true;
          document.fonts.ready.then(function () { st.size = null; }); // measured again with the real font, at the next frame
        }
      }
      if (!st.size) return;
      var cur = st.items[i], prev = st.items[Math.max(0, i - 1)];
      var cam = (i === 0 || !st.live) ? 1 : ease(seg(f, 0.22, 0.4));
      var A = prev.view, B = st.live ? cur.view : st.whole;
      var w = Math.exp(Math.log(A.w) + (Math.log(B.w) - Math.log(A.w)) * cam), h = w * st.size.h / st.size.w;
      var vx = A.cx + (B.cx - A.cx) * cam - w / 2, vy = A.cy + (B.cy - A.cy) * cam - h / 2;
      M.svg.setAttribute('viewBox', f2(vx) + ' ' + f2(vy) + ' ' + f2(w) + ' ' + f2(h));
      var k = w / st.size.w; // map units per screen pixel: keeps marks the same size at any zoom
      // 3. The flights: done ones as faded trails, the current one as it is flown.
      var fly = st.live ? (cur.leg ? smooth(seg(f, 0.4, 0.88)) : 0) : 1;
      st.items.forEach(function (it, j) {
        if (!it.path) return;
        var past = st.live ? j < i : true, now = st.live && j === i && fly > 0;
        it.path.setAttribute('class', 'ab-jleg' + (past ? ' is-past' : now ? ' is-now' : ''));
        if (past) { if (!it.full) { it.full = true; it.path.setAttribute('d', legD(it.leg, 1)); } }
        else if (now) { it.full = false; it.path.setAttribute('d', legD(it.leg, Math.max(0.001, fly))); }
      });
      // 4. The plane: on the current flight, or at its place.
      var pt = cur.leg && st.live ? legAt(cur.leg, Math.max(0.0005, fly)) : (function () { var s0 = G.stops[cur.end]; return { x: s0.x, y: s0.y, ang: cur.leg ? legAt(cur.leg, 1).ang : cur.ang0 }; })();
      M.plane.setAttribute('transform', 'translate(' + f2(pt.x) + ' ' + f2(pt.y) + ') rotate(' + pt.ang.toFixed(1) + ') scale(' + (k * 1.2).toFixed(4) + ')');
      // 5. The places: where the journey has been is lit; the two ends of the
      // current flight are named; the landing pulses once.
      var seen = {};
      st.items.forEach(function (it, j) {
        if (st.live && j > i) return;
        if (it.leg) { seen[it.from] = 1; if (j < i || fly >= 1 || !st.live) seen[it.to] = 1; } else seen[it.at] = 1;
      });
      var named = {};
      if (st.live) { if (cur.leg) { named[cur.from] = 1; named[cur.to] = 1; } else named[cur.at] = 1; }
      var land = cur.leg ? seg(f, 0.88, 1) : seg(f, 0.4, 0.6);
      // A name's box for a side: -1 left of the dot, 1 right of it, 0 centred above it.
      // It must stay inside the view and clear of every other place's dot.
      function labelBox(n, side) {
        var s = G.stops[n], lw = st.lw[n] * k;
        var x0 = side < 0 ? s.x - 9 * k - lw : side > 0 ? s.x + 9 * k : s.x - lw / 2;
        var base = side === 0 ? s.y - 11 * k : s.y - 7 * k;
        return { x0: x0, x1: x0 + lw, y0: base - 10 * k, y1: base + 3 * k, base: base };
      }
      function clear(n, b) {
        if (b.x0 < vx + 4 * k || b.x1 > vx + w - 4 * k || b.y0 < vy + 4 * k) return false;
        for (var m = 0; m < G.stops.length; m++) {
          if (m === n) continue;
          var o = G.stops[m];
          // the other dot, with room around it, and the strip just below the name (so a name never reads as another place's)
          if (o.x > b.x0 - 6 * k && o.x < b.x1 + 6 * k && o.y > b.y0 - 6 * k && o.y < Math.max(b.y1, G.stops[n].y) + 12 * k) return false;
        }
        return true;
      }
      M.stops.forEach(function (g, n) {
        var dot = g.childNodes[1], pulse = g.childNodes[0], lbl = g.childNodes[2];
        // A place not reached yet is a dim dot; its name, when it is where the plane is going, stays readable.
        dot.style.opacity = seen[n] ? '1' : '0.3';
        dot.setAttribute('r', (4.5 * k).toFixed(3));
        lbl.style.opacity = named[n] ? '1' : '0';
        lbl.setAttribute('font-size', (12 * k).toFixed(3));
        lbl.setAttribute('stroke-width', (4 * k).toFixed(3)); // the halo, 2px around the letters at any zoom
        if (named[n]) {
          // First the side facing the middle of the map, then the other side, then centred above the dot.
          var toward = G.stops[n].x > vx + w / 2 ? -1 : 1, sides = [toward, -toward, 0], b = null;
          for (var q = 0; q < sides.length && !b; q++) { var c = labelBox(n, sides[q]); if (clear(n, c)) { b = c; b.side = sides[q]; } }
          if (!b) { b = labelBox(n, toward); b.side = toward; }
          lbl.setAttribute('text-anchor', b.side < 0 ? 'end' : b.side > 0 ? 'start' : 'middle');
          lbl.setAttribute('x', f2(b.side < 0 ? b.x1 : b.side > 0 ? b.x0 : G.stops[n].x)); lbl.setAttribute('y', f2(b.base));
        }
        var on = st.live && n === cur.end && land > 0 && land < 1;
        // The ring grows by a scale (1 to 4: 6 to 24px on screen) and fades, like the round 3 map's pulse.
        pulse.setAttribute('r', (6 * k).toFixed(3));
        pulse.style.transform = 'scale(' + f2(1 + 3 * land) + ')';
        pulse.style.opacity = on ? f2(0.9 * (1 - land)) : '0';
      });
    }
  };

  // ---------- screens: one centred scene at a time (round 4, MOTION.md section 17) ----------
  // The journey, the pipeline and the receipts each hold still in the
  // middle of the window while they play, hold their last frame, then let go;
  // what follows only comes in after that.
  safe('screens', function () {
    if (REDUCED || !SS || !SS.screenFromTrack) return;
    SS.screenFromTrack(root.querySelector('.ab-journey[data-sticky]'));
  });

  // ---------- reveals on the scroll ----------
  // Native CSS scroll-driven animation where the browser has it (see the
  // stylesheet: animation-timeline: view()); the same movement from the
  // engine elsewhere.
  safe('reveals', function () {
    if (REDUCED) return;
    if (NATIVE) { root.classList.add('sc-native'); return; }
    all(root, '[data-ab-reveal]').forEach(function (el) {
      addScene(el, { render: function (e, p) {
        var k = ease(p);
        e.style.opacity = f2(k);
        e.style.transform = k >= 1 ? '' : 'translateY(' + f2(18 * (1 - k)) + 'px)';
      } }, { end: 0.6 });
    });
  });

  // ---------- round 7: the flight (About section 1; MOTION.md section 23) ----------
  // One plane, one curved route, one movement: Question -> UN Data -> Answer, the first
  // time the figure is on screen. --motion-slow on --ease-in-out; each stop's halo fades
  // in (opacity) as the plane reaches it. Transform and opacity only; the route and the
  // labels never move. Reduced motion: the plane has landed and every stop is lit.
  safe('flight', function () {
    var fig = root.querySelector('.ab-flight');
    if (!fig) return;
    var path = fig.querySelector('.ab-fl-route'), plane = fig.querySelector('.ab-fl-plane');
    var stops = all(fig, '.ab-fl-stop'), steps = all(fig, '.ab-fl-step'), AT = [0, 0.5, 1];
    var L = path.getTotalLength ? path.getTotalLength() : 0;
    function place(q) {
      if (!L) return;
      var a = path.getPointAtLength(q * L), b = path.getPointAtLength(Math.min(L, q * L + 1)), c = path.getPointAtLength(Math.max(0, q * L - 1));
      var ang = Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI;
      plane.setAttribute('transform', 'translate(' + f2(a.x) + ' ' + f2(a.y) + ') rotate(' + f2(ang) + ')');
      stops.forEach(function (s, i) { s.classList.toggle('is-reached', q >= AT[i] - 0.001); });
      steps.forEach(function (s, i) { s.classList.toggle('is-reached', q >= AT[i] - 0.001); });
    }
    fig.classList.add('is-ready');
    if (REDUCED || !('IntersectionObserver' in window)) { place(1); return; }
    place(0);
    var flown = false;
    var dur = (typeof motionMs === 'function') ? motionMs('--motion-slow', 900) : 900;
    // --ease-in-out is CSS ease-in-out, cubic-bezier(0.42, 0, 0.58, 1): solved here, exactly.
    function inOut(t) {
      var x1 = 0.42, x2 = 0.58, u = t;
      for (var k = 0; k < 8; k++) {
        var x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u - t;
        var dx = 3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
        if (Math.abs(x) < 1e-5 || !dx) break; u = Math.min(1, Math.max(0, u - x / dx));
      }
      return 3 * (1 - u) * u * u + u * u * u; // y1 = 0, y2 = 1
    }
    var io = new IntersectionObserver(function (es) {
      if (flown || !es.some(function (e) { return e.isIntersecting; }) || !panel.classList.contains('active')) return;
      flown = true; io.disconnect();
      var t0 = null;
      (function step(now) {
        if (t0 == null) t0 = now;
        var t = Math.min(1, (now - t0) / dur);
        place(inOut(t));
        if (t < 1) requestAnimationFrame(step);
      })(performance.now());
    }, { threshold: 0.6 });
    io.observe(fig);
    // The About tab may be hidden when the observer first looks: check again when it opens.
    new MutationObserver(function () { if (!flown && panel.classList.contains('active')) { io.unobserve(fig); io.observe(fig); } })
      .observe(panel, { attributes: true, attributeFilter: ['class'] });
  });

  // ---------- round 8: the workflow diagram lights up with the scroll ----------
  // ("The same trip, as the code sees it", moved from the curtain.) Each node and
  // arrow lights in turn as the diagram scrolls through the window: the blue outline
  // and the blue arrow are separate layers whose opacity fades (--motion-fast).
  // Reduced motion: everything lit at once.
  safe('flow', function () {
    var wrap = document.getElementById('abFlow');
    if (!wrap) return;
    var nodes = all(wrap, '.wf-node'), arrows = all(wrap, '.wf-arrow'), n = nodes.length;
    function draw(p) {
      nodes.forEach(function (g, i) { g.classList.toggle('is-lit', p >= i / n); });
      arrows.forEach(function (a, i) { a.classList.toggle('is-lit', p >= (i + 1) / n); });
    }
    if (REDUCED || !SS || !SS.add) { draw(1); return; }
    draw(0);
    SS.add(wrap, { render: function (el, p) { draw(p); } }, { end: 0.35, free: true });
  });

  // ---------- odometers for the receipts, on the scroll ----------
  safe('odometers', function () {
    if (REDUCED) return;
    var armed = false;
    function arm() {
      var box = document.getElementById('abStats');
      if (!box || armed) return;
      armed = true;
      var nums = [];
      all(box, '.ab-odo').forEach(function (odo) {
        var v = odo.getAttribute('data-value');
        if (!v) return;
        var digits = v.split('');
        odo.innerHTML = '<span class="ab-odo-cols" aria-hidden="true">' + digits.map(function (d) {
          var strip = ''; for (var k = 0; k <= 9; k++) strip += '<span>' + k + '</span>';
          return '<span class="ab-odo-col" data-d="' + d + '"><span class="ab-odo-strip">' + strip + '</span></span>';
        }).join('') + '</span>';
        var cols = [];
        all(odo, '.ab-odo-col').forEach(function (c, i, arr) { cols.push({ strip: c.firstChild, d: +c.getAttribute('data-d'), lag: (arr.length - 1 - i) * 0.08 }); });
        nums.push(cols);
      });
      // One number at a time (round 4): its columns roll up to their digits,
      // the left-most last; never above the value.
      addScene(box, { render: function (e, p) {
        nums.forEach(function (cols, k) {
          var q = p; // round 3: the numbers roll together
          cols.forEach(function (c) { c.strip.style.transform = 'translateY(' + f2(-10 * c.d * ease(seg(q, c.lag, 0.7 + c.lag))) + '%)'; });
        });
      } }, { end: 0.35, weight: 50 });
    }
    document.addEventListener('about:stats', function () { safe('odometers', arm); });
    if (document.querySelector('.ab-stat:not([hidden])')) arm();
  });

  // ---------- the equaliser: plays only while on screen ----------
  safe('equaliser', function () {
    var eq = root.querySelector('.ab-eq');
    if (!eq || REDUCED || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { eq.classList.toggle('is-playing', e.isIntersecting); });
    }).observe(eq);
  });

  // ---------- the pass deck: buttons and keys move one pass ----------
  // On the journey, a step scrolls the page to the middle of the next pass's
  // turn, where it holds in place.
  safe('passes', function () {
    var deck = document.getElementById('abPassRow'), track = root.querySelector('.ab-journey');
    if (!deck || !track) return;
    var n = deck.querySelectorAll('.ab-pass').length;
    function current() { var it = track.__sceneItem, q = it && it.p != null ? it.p : 0; return Math.min(n - 1, Math.floor(clamp01(q) * n)); }
    function go(dir) {
      var s = track.__screen;
      if (!s || !s.run) { deck.scrollBy({ top: dir * 220, behavior: REDUCED ? 'auto' : 'smooth' }); return; }
      var k = Math.max(0, Math.min(n - 1, current() + dir));
      var y = track.getBoundingClientRect().top + window.scrollY - s.top + s.run * (SS.PLAY || 0.85) * ((k + 0.62) / n);
      window.scrollTo({ top: Math.round(y), behavior: REDUCED ? 'auto' : 'smooth' });
    }
    all(root, '.ab-deck-nav .ab-arrow').forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-dir')); }); });
    deck.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
    });
  });

  // ---------- the end face and its bubble (round 4, step 4) ----------
  // One component, shared with the end of the Dashboard (end-face.js): the
  // face follows the pointer; the bubble pops in at the very end of the page
  // and goes when the reader scrolls back up.
  safe('end face', function () {
    if (window.SaberEndBlock) window.SaberEndBlock.wire(document.getElementById('abEndBlock'), document.getElementById('abEnd'), panel);
    else if (window.SaberEnd) window.SaberEnd.wire(document.getElementById('abEndFace'), document.getElementById('abEnd'), panel);
  });

  // ---------- page level: progress line, back to top, side dots, parallax ----------
  safe('page', function () {
    // The reading-progress line is the shared component (progress-bar.js, round 5).

    var top = document.createElement('button');
    top.type = 'button'; top.className = 'ab-totop'; top.setAttribute('aria-label', 'Back to top');
    top.innerHTML = '<span aria-hidden="true">↑</span>';
    top.tabIndex = -1;
    panel.appendChild(top);
    top.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
      var t = document.getElementById('tabbtn-about'); if (t) t.focus({ preventScroll: true });
    });

    // One dot per main section (step 8), on the right of the About page.
    // Round 4, step 5: Intro, Journey, Rabbit holes, Music, Build crew, Credits.
    // Round 5: one dot per numbered section, 1 to 7 (a dot scrolls to the heading; it does not open 6 or 7).
    // Round 7: the six sections and the journey.
    // Round 8: one set per view; only the dots of the view on screen are shown.
    var TARGETS = [['abHero', 'About the Project'], ['abWhy', 'Why it exists'], ['abHow', 'How the system works'],
      ['abSources', 'Data and sources'], ['abAccuracy', 'Accuracy and limitations'], ['abProject', 'Project links'],
      ['abMe', 'About Me'], ['abTrip', 'My Journey'], ['abMusic', 'The other soundtrack'], ['abBrains', 'Rabbit holes'], ['abEndBlock', 'Get in touch']];
    var secs = TARGETS.map(function (t) { return document.getElementById(t[0]); });
    var nav = document.createElement('nav');
    nav.className = 'ds-dotnav ab-dotnav';
    nav.setAttribute('aria-label', 'About sections');
    nav.innerHTML = '<span class="ds-dotnav-line" aria-hidden="true"><span class="ds-dotnav-fill"></span></span><ol>' +
      TARGETS.map(function (t, i) {
        return '<li><button type="button" class="ds-dot-btn" data-target="' + t[0] + '" aria-label="' + esc(t[1]) + '">' +
          '<span class="ds-dot-mark" aria-hidden="true"></span><span class="ds-dot-label" aria-hidden="true">' + esc(t[1]) + '</span></button></li>';
      }).join('') + '</ol>';
    panel.appendChild(nav);
    var dots = all(nav, '.ds-dot-btn'), navFill = nav.querySelector('.ds-dotnav-fill');
    dots.forEach(function (b) {
      b.addEventListener('click', function () {
        var t = document.getElementById(b.getAttribute('data-target'));
        if (t) t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      });
    });

    var par = panel.querySelector('.ab-parallax');
    var PARALLAX = !REDUCED && FINE && mq('(min-width: 1024px)');
    var queued = false;
    function update() {
      queued = false;
      if (!active()) return;
      var doc = document.documentElement, max = Math.max(1, doc.scrollHeight - window.innerHeight), y = window.scrollY || doc.scrollTop;
      var shown = y > window.innerHeight;
      top.classList.toggle('is-shown', shown);
      top.tabIndex = shown ? 0 : -1;
      var mid = window.innerHeight * 0.4, cur = -1;
      var vis = secs.map(function (s) { return !!s && !s.closest('[hidden]'); });
      secs.forEach(function (s, i) { if (vis[i] && s.getBoundingClientRect().top <= mid) cur = i; });
      dots.forEach(function (b, i) {
        b.parentNode.hidden = !vis[i];
        b.classList.toggle('is-current', i === cur);
        if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      var on = secs.filter(function (s, i) { return vis[i]; });
      if (!on.length) return;
      var first = on[0].getBoundingClientRect().top, last = on[on.length - 1].getBoundingClientRect().top;
      navFill.style.transform = 'scaleY(' + clamp01(last - first > 0 ? (mid - first) / (last - first) : 0).toFixed(4) + ')';
      nav.classList.add('is-shown');
      if (par && PARALLAX) par.style.transform = 'translate3d(0,' + Math.min(40, y * 0.12).toFixed(1) + 'px,0)';
    }
    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.addEventListener('about:view', onScroll);
    if (typeof MutationObserver === 'function') new MutationObserver(onScroll).observe(panel, { attributes: true, attributeFilter: ['class'] });
    update();
  });
})();
