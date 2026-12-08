// ===================== About tab: motion (MOTION.md sections 13 and 15) =====================
// Everything here only softens how the About page arrives. about.js has
// already written every word and every final number, so if this file fails,
// is blocked, or the visitor prefers reduced motion, the page is complete and
// still (MOTION.md rule 5). The big movements are driven by the scroll
// through the shared engine (story-scroll.js, window.ScrollScenes): scrolling
// down plays them, scrolling up rewinds them, and they stop with the scroll.
//
//   - the departure-board greeting (time-based, small)
//   - the route map: pinned, a plane flies stop to stop (round 3, step 7)
//   - the boarding passes: a pinned vertical deck with a mini map (step 8)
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

  // ---------- the route: one drawing, used big (step 7) and small (step 8) ----------
  var G = window.ABOUT_GEO, STOPS = window.ABOUT_STOPS || [];
  function routeGeometry() {
    var stops = G.stops, d = 'M' + stops[0].x + ' ' + stops[0].y, samples = [[stops[0].x, stops[0].y, 0]], total = 0, at = [0];
    for (var k = 1; k < stops.length; k++) {
      var a = stops[k - 1], b = stops[k], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      var bend = Math.min(90, 0.22 * len), cx = mx + nx * bend, cy = my + ny * bend;
      d += ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + b.x + ' ' + b.y;
      var px = a.x, py = a.y;
      for (var s = 1; s <= 30; s++) {
        var t = s / 30, u = 1 - t;
        var qx = u * u * a.x + 2 * u * t * cx + t * t * b.x, qy = u * u * a.y + 2 * u * t * cy + t * t * b.y;
        total += Math.sqrt((qx - px) * (qx - px) + (qy - py) * (qy - py));
        samples.push([qx, qy, total]); px = qx; py = qy;
      }
      at.push(total);
    }
    samples.forEach(function (q) { q[2] /= total; });
    return { d: d, at: at.map(function (v) { return v / total; }), samples: samples };
  }
  function pointAt(geo, L) {
    var S = geo.samples, i = 1;
    while (i < S.length - 1 && S[i][2] < L) i++;
    var a = S[i - 1], b = S[i], f = (L - a[2]) / ((b[2] - a[2]) || 1);
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI };
  }
  var PLANE = '<path d="M9 0 L-5 -7 L-3 -1 L-8 -1 L-10 -4 L-11 -4 L-10 0 L-11 4 L-10 4 L-8 1 L-3 1 L-5 7 Z"/>';
  function drawMap(host, id, small) {
    var geo = routeGeometry();
    var hl = Object.keys(G.places).map(function (k) { return '<path class="ab-map-place" d="' + G.places[k] + '"/>'; }).join('');
    host.innerHTML = '<svg viewBox="0 40 ' + G.w + ' 250" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
      '<defs><mask id="' + id + 'Mask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + G.w + '" height="' + G.h + '">' +
      '<path class="ab-route-reveal" d="' + geo.d + '" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0"/></mask></defs>' +
      '<path class="ab-map-land" d="' + G.land + '"/>' + hl +
      '<path class="ab-route-line" d="' + geo.d + '" mask="url(#' + id + 'Mask)"/>' +
      G.stops.map(function (s, k) {
        var info = STOPS[k] || { name: s.name, when: '', line: '' };
        return '<g class="ab-map-stop is-on" data-i="' + k + '"' + (small ? '' : ' tabindex="0" role="button" aria-label="' + esc(info.name + ', ' + info.when + ': ' + info.line) + '"') + '>' +
          '<circle class="ab-map-pulse" cx="' + s.x + '" cy="' + s.y + '" r="9"/>' +
          '<circle class="ab-map-dot" cx="' + s.x + '" cy="' + s.y + '" r="' + (small ? 7 : 6) + '"/>' +
          (small ? '' : '<circle class="ab-map-hit" cx="' + s.x + '" cy="' + s.y + '" r="16"/><text x="' + (s.x + 10) + '" y="' + (s.y + 4) + '">' + (k + 1) + '</text>') + '</g>';
      }).join('') +
      '<g class="ab-plane" transform="translate(' + G.stops[0].x + ' ' + G.stops[0].y + ')">' + PLANE + '</g>' +
      '</svg>';
    return { geo: geo, svg: host.querySelector('svg'), reveal: host.querySelector('.ab-route-reveal'), plane: host.querySelector('.ab-plane'),
      stops: all(host, '.ab-map-stop'), pulses: all(host, '.ab-map-pulse') };
  }

  var BIG = null;
  safe('route map', function () {
    var host = document.getElementById('abRouteMap');
    if (!G || !host) return;
    BIG = drawMap(host, 'abRoute', false);
    // Tooltips: hover, focus or tap a stop for its period and one line.
    var tip = document.getElementById('abRouteTip');
    function show(k) {
      var info = STOPS[k], s = G.stops[k];
      if (!info || !tip) return;
      tip.innerHTML = '<strong>' + esc(info.name) + '</strong><span class="ab-tip-when">' + esc(info.when) + '</span><span>' + esc(info.line) + '</span>';
      // Placed over the stop, in the stage's own coordinates.
      var stage = tip.parentNode.getBoundingClientRect(), box = BIG.svg.getBoundingClientRect();
      var scale = Math.min(box.width / G.w, box.height / 250), ox = (box.width - G.w * scale) / 2, oy = (box.height - 250 * scale) / 2;
      tip.style.left = (box.left - stage.left + ox + s.x * scale).toFixed(1) + 'px';
      tip.style.top = (box.top - stage.top + oy + (s.y - 40) * scale).toFixed(1) + 'px';
      tip.hidden = false;
    }
    function hide() { if (tip) tip.hidden = true; }
    BIG.stops.forEach(function (g) {
      var k = +g.getAttribute('data-i');
      g.addEventListener('mouseenter', function () { show(k); });
      g.addEventListener('mouseleave', hide);
      g.addEventListener('focus', function () { show(k); });
      g.addEventListener('blur', hide);
      g.addEventListener('click', function () { show(k); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(k); } });
    });
  });

  // Random tilt for each stamp, within ±6°.
  all(root, '.ab-stamp').forEach(function (s) { s.style.setProperty('--rot', (Math.random() * 12 - 6).toFixed(1) + 'deg'); });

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
  // The route (step 7): the dotted line draws, the plane flies along it and
  // lands at each stop with a pulse; the stop's stamp presses in.
  SCENES.aboutRoute = {
    weight: 180,
    init: function (el) {
      el.classList.add('ab-live');
      return { stamps: all(el, '.ab-stamp'), on: [] };
    },
    render: function (el, p, st) {
      if (!BIG) return;
      var L = seg(p, 0.04, 0.94), at = BIG.geo.at;
      BIG.reveal.setAttribute('stroke-dashoffset', (1 - L).toFixed(4));
      var q = pointAt(BIG.geo, Math.max(0.0005, L));
      BIG.plane.setAttribute('transform', 'translate(' + f2(q.x) + ' ' + f2(q.y) + ') rotate(' + q.ang.toFixed(1) + ')');
      BIG.plane.style.opacity = L > 0.998 ? '0.65' : '1';
      at.forEach(function (a, i) {
        var on = i === 0 ? p > 0.02 : L >= a - 0.0005;
        if (BIG.stops[i]) BIG.stops[i].classList.toggle('is-on', on);
        var r = on ? seg(L, a, a + 0.05) : 0;
        if (BIG.pulses[i]) { BIG.pulses[i].style.opacity = on && r < 1 ? f2(0.9 * (1 - r)) : '0'; BIG.pulses[i].style.transform = 'scale(' + f2(0.6 + 1.6 * r) + ')'; }
        var stamp = st.stamps[i];
        if (stamp && on !== st.on[i]) {
          st.on[i] = on;
          stamp.classList.toggle('is-stamped', on);
          if (on && p < 1 && !REDUCED) { stamp.classList.remove('is-stamping'); void stamp.offsetWidth; stamp.classList.add('is-stamping'); }
        }
      });
    }
  };
  // The boarding passes (step 8): a vertical deck. Each pass slides up and
  // tilts into place, holds, then moves away; the mini map shows where it
  // happened and the plane flies there.
  var MINI = null;
  SCENES.aboutPasses = {
    weight: 200,
    init: function (el) {
      el.classList.add('ab-deck-live');
      var host = el.querySelector('#abMiniMap');
      if (G && host) MINI = drawMap(host, 'abMini', true);
      if (MINI) MINI.reveal.setAttribute('stroke-dashoffset', '0');
      var passes = all(el, '.ab-pass');
      // The place of each pass, carried forward from the last one that had one.
      var last = 0;
      var stops = passes.map(function (p) { var s = p.getAttribute('data-stop'); if (s != null) last = +s; return last; });
      return { passes: passes, stops: stops, own: passes.map(function (p) { return p.hasAttribute('data-stop'); }), count: el.querySelector('#abDeckCount') };
    },
    render: function (el, p, st) {
      var N = st.passes.length, F = clamp01(p) * (N - 1);
      st.passes.forEach(function (card, i) {
        var u = F - i, a = Math.abs(u), v = Math.sign(u) * Math.max(0, a - 0.2) / 0.8; // a short hold at the centre
        var y, rot, o;
        if (v < 0) { y = -v * 70; rot = -v * 5; o = 1 + v; }     // waiting below, sliding up
        else { y = -v * 95; rot = -v * 4; o = 1 - v; }           // done, moving away
        card.style.setProperty('--o', f2(clamp01(o)));
        card.style.transform = 'translate(-50%, ' + f2(y) + '%) rotate(' + f2(rot) + 'deg)';
        card.style.visibility = a > 1.2 ? 'hidden' : '';
        card.classList.toggle('is-current', a < 0.5);
        card.setAttribute('aria-hidden', a < 0.5 ? 'false' : 'true');
      });
      var cur = Math.round(F);
      if (st.count) st.count.textContent = (cur + 1) + ' / ' + N;
      if (MINI) {
        var i0 = Math.floor(F), i1 = Math.min(N - 1, i0 + 1), fr = F - i0;
        var a = G.stops[st.stops[i0]], b = G.stops[st.stops[i1]], k = smooth(fr);
        var x = a.x + (b.x - a.x) * k, y2 = a.y + (b.y - a.y) * k;
        var ang = (a === b) ? 0 : Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        MINI.plane.setAttribute('transform', 'translate(' + f2(x) + ' ' + f2(y2) + ') rotate(' + ang.toFixed(1) + ')');
        MINI.stops.forEach(function (g, j) { g.classList.toggle('is-here', j === st.stops[cur] && st.own[cur]); });
      }
    }
  };

  // ---------- screens: one centred scene at a time (round 4, MOTION.md section 17) ----------
  // The map, the pipeline, the passes and the receipts each hold still in the
  // middle of the window while they play, hold their last frame, then let go;
  // what follows only comes in after that.
  safe('screens', function () {
    if (REDUCED || !SS || !SS.screenFromTrack) return;
    SS.screenFromTrack(root.querySelector('.ab-route[data-sticky]'));
    SS.wrap(root.querySelector('.ab-pipe[data-scene]'));
    SS.screenFromTrack(root.querySelector('.ab-deck-track[data-sticky]'));
    SS.wrap(document.getElementById('abStatsBox'));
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
          var q = SS && SS.seqP ? SS.seqP(p, k, nums.length, 0, 1) : p;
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
  safe('passes', function () {
    var deck = document.getElementById('abPassRow'), track = root.querySelector('.ab-deck-track');
    if (!deck || !track) return;
    var n = deck.querySelectorAll('.ab-pass').length;
    function stepPx() {
      var s = track.__screen;
      if (s && s.run) return n > 1 ? Math.max(40, s.run * (SS.PLAY || 0.85) / (n - 1)) : 0;
      var st = track.querySelector('[data-stage]');
      return n > 1 ? Math.max(40, (track.offsetHeight - (st ? st.offsetHeight : 0)) / (n - 1)) : 0;
    }
    function go(dir) {
      if (!track.classList.contains('sc-pinned') && !track.classList.contains('sc-screen')) { deck.scrollBy({ top: dir * 200, behavior: REDUCED ? 'auto' : 'smooth' }); return; }
      window.scrollBy({ top: dir * stepPx(), behavior: REDUCED ? 'auto' : 'smooth' });
    }
    all(root, '.ab-deck-nav .ab-arrow').forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-dir')); }); });
    deck.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
    });
  });

  // ---------- the sign-off: a glance as it comes into view (scroll-driven) ----------
  safe('sign-off', function () {
    var img = document.getElementById('abSignoffImg');
    if (!img) return;
    var HOME = '/static/faces/gaze_px0p0_py0p0_256.webp';
    img.src = HOME;
    if (REDUCED || mq('(max-width: 640px)') || !FINE) return;
    var seq = ['/static/faces/gaze_pxm15p0_py0p0_256.webp', '/static/faces/gaze_px15p0_py0p0_256.webp', HOME];
    seq.forEach(function (s) { var im = new Image(); im.src = s; });
    var shown = HOME;
    addScene(document.getElementById('abSignoff'), { render: function (e, p) {
      var src = p < 0.25 ? HOME : p < 0.5 ? seq[0] : p < 0.75 ? seq[1] : HOME;
      if (src !== shown) { shown = src; img.src = src; }
    } }, { end: 0.4 });
  });

  // ---------- the end bubble (step 10) ----------
  safe('end bubble', function () {
    var end = document.getElementById('abEnd'), bubble = document.getElementById('abEndBubble');
    if (!end || !bubble || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { bubble.classList.toggle('is-shown', e.isIntersecting && active()); });
    }, { threshold: 0 }).observe(end);
  });

  // ---------- page level: progress line, back to top, side dots, parallax ----------
  safe('page', function () {
    var bar = document.createElement('div');
    bar.className = 'ab-progress'; bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<span></span>';
    panel.appendChild(bar);
    var fill = bar.firstChild;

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
    var TARGETS = [['abHero', 'Intro'], ['abStory', 'Map'], ['abPasses', 'Career'], ['abBrains', 'Rabbit holes'],
      ['abMusic', 'Music'], ['abCrew', 'Build crew'], ['abCredits', 'Credits']];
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
      fill.style.transform = 'scaleX(' + clamp01(y / max).toFixed(4) + ')';
      var shown = y > window.innerHeight;
      top.classList.toggle('is-shown', shown);
      top.tabIndex = shown ? 0 : -1;
      var mid = window.innerHeight * 0.4, cur = -1;
      secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= mid) cur = i; });
      dots.forEach(function (b, i) {
        b.classList.toggle('is-current', i === cur);
        if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      var first = secs[0].getBoundingClientRect().top, last = secs[secs.length - 1].getBoundingClientRect().top;
      navFill.style.transform = 'scaleY(' + clamp01(last - first > 0 ? (mid - first) / (last - first) : 0).toFixed(4) + ')';
      nav.classList.add('is-shown');
      if (par && PARALLAX) par.style.transform = 'translate3d(0,' + Math.min(40, y * 0.12).toFixed(1) + 'px,0)';
    }
    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    if (typeof MutationObserver === 'function') new MutationObserver(onScroll).observe(panel, { attributes: true, attributeFilter: ['class'] });
    update();
  });
})();
