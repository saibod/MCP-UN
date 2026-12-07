// ===================== About tab: motion (MOTION.md section 13) =====================
// Everything here only softens how the About page arrives. about.js has
// already written every word and every final number, so if this file fails,
// is blocked, or the visitor prefers reduced motion, the page is complete and
// still (MOTION.md rule 5).
//
//   - the departure-board greeting (a new line every 2.5s; paused on hover,
//     on focus, off screen and under reduced motion)
//   - two scroll scenes, run by story-scroll.js: the pipeline (a dot travels
//     with the scroll and lights each station) and the route map (a dotted
//     line grows from stop to stop; each stop is stamped)
//   - reveals on scroll (20% in view, once), odometers for the receipts
//   - the equaliser (loops only while on screen)
//   - the boarding-pass row: arrow buttons and keyboard arrows
//   - page level: a reading-progress line, back to top, the side dots,
//     a light portrait parallax (desktop), the sign-off glance
(function () {
  'use strict';
  var panel = document.getElementById('tab-about');
  var root = document.getElementById('aboutRoot');
  if (!panel || !root) return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FINE = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }
  function all(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function active() { return panel.classList.contains('active'); }
  function safe(name, fn) { try { fn(); } catch (e) { console.warn('About motion: ' + name + ' shown as is:', e); } }
  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) { return String(s); };

  // ---------- the departure-board greeting ----------
  safe('greeting', function () {
    var wrap = document.getElementById('abGreet');
    var board = wrap && wrap.querySelector('.ab-flip');
    var lines = window.ABOUT_GREETINGS || [];
    if (!board || lines.length < 2 || REDUCED) return;
    var i = 0, paused = false;
    function paint(g) {
      board.setAttribute('lang', g.lang); board.setAttribute('dir', g.dir);
      // Arabic letters join, so the Arabic line flips as one piece; every
      // other line flips letter by letter, 12ms apart (MOTION.md section 13).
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

  // ---------- the route map: drawn now at its final frame ----------
  var ROUTE = null;
  safe('route map', function () {
    var G = window.ABOUT_GEO, host = document.getElementById('abRouteMap');
    if (!G || !host) return;
    var stops = G.stops;
    // Each leg bends upward, a third of a curve, so nothing claims a real flight path.
    var legs = [], d = 'M' + stops[0].x + ' ' + stops[0].y, total = 0, at = [0];
    for (var k = 1; k < stops.length; k++) {
      var a = stops[k - 1], b = stops[k], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy);
      var nx = -dy / (len || 1), ny = dx / (len || 1);
      if (ny > 0) { nx = -nx; ny = -ny; }
      var bend = Math.min(90, 0.22 * len), cx = mx + nx * bend, cy = my + ny * bend;
      d += ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + b.x + ' ' + b.y;
      // Length of the curve, by sampling.
      var L = 0, px = a.x, py = a.y;
      for (var s = 1; s <= 24; s++) {
        var t = s / 24, u = 1 - t;
        var qx = u * u * a.x + 2 * u * t * cx + t * t * b.x, qy = u * u * a.y + 2 * u * t * cy + t * t * b.y;
        L += Math.sqrt((qx - px) * (qx - px) + (qy - py) * (qy - py)); px = qx; py = qy;
      }
      total += L; legs.push(L); at.push(total);
    }
    at = at.map(function (v) { return v / total; });
    var hl = Object.keys(G.places).map(function (k) { return '<path class="ab-map-place" d="' + G.places[k] + '"/>'; }).join('');
    host.innerHTML = '<svg viewBox="0 40 ' + G.w + ' 250" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
      '<defs><mask id="abRouteMask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + G.w + '" height="' + G.h + '">' +
      '<path class="ab-route-reveal" d="' + d + '" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0"/></mask></defs>' +
      '<path class="ab-map-land" d="' + G.land + '"/>' + hl +
      '<path class="ab-route-line" d="' + d + '" mask="url(#abRouteMask)"/>' +
      stops.map(function (s, k) {
        return '<g class="ab-map-stop is-on" data-i="' + k + '"><circle cx="' + s.x + '" cy="' + s.y + '" r="6"/>' +
          '<text x="' + (s.x + 10) + '" y="' + (s.y + 4) + '">' + (k + 1) + '</text></g>';
      }).join('') + '</svg>';
    ROUTE = { at: at };
  });

  // Random tilt for each stamp, within ±6° (the brief).
  all(root, '.ab-stamp').forEach(function (s) { s.style.setProperty('--rot', (Math.random() * 12 - 6).toFixed(1) + 'deg'); });

  // ---------- the two scroll scenes (story-scroll.js runs them) ----------
  var SCENES = window.__storyScenes;
  if (SCENES) {
    SCENES.aboutPipe = {
      init: function (el) { return { st: all(el, '.ab-station') }; },
      render: function (el, p, st) {
        // The track, its fill and the travelling dot all follow one number,
        // --p: the CSS turns it into scaleX/scaleY and a translate in % of
        // the track, so nothing here measures the layout.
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
    SCENES.aboutRoute = {
      init: function (el) {
        el.classList.add('ab-live');
        return { reveal: el.querySelector('.ab-route-reveal'), stops: all(el, '.ab-map-stop'), stamps: all(el, '.ab-stamp'), on: [] };
      },
      render: function (el, p, st) {
        var P = clamp01(p / 0.9);
        if (st.reveal) st.reveal.setAttribute('stroke-dashoffset', (1 - P).toFixed(4));
        var at = ROUTE ? ROUTE.at : st.stamps.map(function (_, i) { return i / Math.max(1, st.stamps.length - 1); });
        st.stamps.forEach(function (stamp, i) {
          var on = i === 0 ? p > 0.02 : P >= at[i] - 0.0005;
          if (on === st.on[i]) return;
          st.on[i] = on;
          stamp.classList.toggle('is-stamped', on);
          if (on && p < 1 && !REDUCED) {
            stamp.classList.remove('is-stamping'); void stamp.offsetWidth; stamp.classList.add('is-stamping');
          }
          if (st.stops[i]) st.stops[i].classList.toggle('is-on', on);
        });
      }
    };
  }

  // ---------- reveals on scroll: 20% in view, once ----------
  var revealIO = null;
  safe('reveals', function () {
    if (REDUCED || !('IntersectionObserver' in window)) return;
    var vh = window.innerHeight, wasActive = active();
    var items = all(root, '[data-ab-reveal]').filter(function (el) {
      return !wasActive || el.getBoundingClientRect().top > vh * 0.95;
    });
    items.forEach(function (el) { el.classList.add('ab-pre'); });
    revealIO = new IntersectionObserver(function (es) {
      var ins = es.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      ins.sort(function (a, b) { return a.compareDocumentPosition(b) & 2 ? 1 : -1; });
      ins.forEach(function (el, i) {
        revealIO.unobserve(el);
        var step = +(el.getAttribute('data-ab-step') || 0);
        var delay = step ? (i % 8) * step : (i % 3) * 70;
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('ab-in');
        requestAnimationFrame(function () { el.classList.remove('ab-pre'); });
        setTimeout(function () { el.classList.remove('ab-in'); el.style.transitionDelay = ''; }, delay + 600);
      });
    }, { threshold: 0.2 });
    items.forEach(function (el) { revealIO.observe(el); });
  });

  // ---------- odometers for the receipts ----------
  function buildOdo(odo) {
    var v = odo.getAttribute('data-value');
    if (!v || odo.getAttribute('data-built')) return;
    odo.setAttribute('data-built', '1');
    var digits = v.split('');
    odo.innerHTML = '<span class="ab-odo-cols" aria-hidden="true">' + digits.map(function (d, i) {
      var strip = ''; for (var k = 0; k <= 9; k++) strip += '<span>' + k + '</span>';
      // The left-most column lands last (MOTION.md section 10, pattern A).
      return '<span class="ab-odo-col" data-d="' + d + '"><span class="ab-odo-strip" style="transition-delay:' + ((digits.length - 1 - i) * 70) + 'ms">' + strip + '</span></span>';
    }).join('') + '</span>';
  }
  function rollOdo(odo) {
    all(odo, '.ab-odo-col').forEach(function (c) {
      c.firstChild.style.transform = 'translateY(' + (-10 * +c.getAttribute('data-d')) + '%)';
    });
  }
  safe('odometers', function () {
    if (REDUCED || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        all(e.target, '.ab-odo').forEach(function (o) { requestAnimationFrame(function () { requestAnimationFrame(function () { rollOdo(o); }); }); });
      });
    }, { threshold: 0.2 });
    function arm() {
      var box = document.getElementById('abStats');
      if (!box) return;
      var r = box.getBoundingClientRect();
      if (active() && r.top < window.innerHeight && r.bottom > 0) return; // already on screen: leave the final numbers
      all(box, '.ab-odo').forEach(buildOdo);
      io.observe(box);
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

  // ---------- the boarding-pass row ----------
  safe('passes', function () {
    var row = document.getElementById('abPassRow');
    if (!row) return;
    var prev = root.querySelector('.ab-arrow-prev'), next = root.querySelector('.ab-arrow-next');
    function stepPx() { var c = row.querySelector('.ab-pass'); return c ? c.getBoundingClientRect().width + 16 : 300; }
    function go(dir) { row.scrollBy({ left: dir * stepPx(), behavior: REDUCED ? 'auto' : 'smooth' }); }
    function ends() {
      var max = row.scrollWidth - row.clientWidth - 2;
      if (prev) prev.disabled = row.scrollLeft <= 2;
      if (next) next.disabled = row.scrollLeft >= max;
    }
    [prev, next].forEach(function (b) { if (b) b.addEventListener('click', function () { go(+b.getAttribute('data-dir')); }); });
    row.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    row.addEventListener('scroll', ends, { passive: true });
    window.addEventListener('resize', ends, { passive: true });
    if (typeof MutationObserver === 'function') new MutationObserver(ends).observe(panel, { attributes: true, attributeFilter: ['class'] });
    ends();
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

    var secs = all(root, '.ab-sec');
    var nav = document.createElement('nav');
    nav.className = 'ds-dotnav ab-dotnav';
    nav.setAttribute('aria-label', 'About sections');
    nav.innerHTML = '<span class="ds-dotnav-line" aria-hidden="true"><span class="ds-dotnav-fill"></span></span><ol>' +
      secs.map(function (s, i) {
        var name = s.getAttribute('data-ab-name') || s.id;
        return '<li><button type="button" class="ds-dot-btn" data-target="' + s.id + '" aria-label="Section ' + i + ': ' + esc(name) + '">' +
          '<span class="ds-dot-mark" aria-hidden="true"></span><span class="ds-dot-label" aria-hidden="true">' + i + ' · ' + esc(name) + '</span></button></li>';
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
      secs.forEach(function (s, i) { if (s.getBoundingClientRect().top <= mid) cur = i; });
      dots.forEach(function (b, i) {
        b.classList.toggle('is-current', i === cur);
        if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      var first = secs[0].getBoundingClientRect().top, last = secs[secs.length - 1].getBoundingClientRect().top;
      navFill.style.transform = 'scaleY(' + clamp01(last - first > 0 ? (mid - first) / (last - first) : 0).toFixed(4) + ')';
      nav.classList.toggle('is-shown', true);
      // The portrait drifts at most 40px as the header leaves (decision I).
      if (par && PARALLAX) par.style.transform = 'translate3d(0,' + Math.min(40, y * 0.12).toFixed(1) + 'px,0)';
    }
    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    if (typeof MutationObserver === 'function') new MutationObserver(function () {
      onScroll();
      // The scroll scenes measure again when the tab appears.
      try { window.dispatchEvent(new Event('scroll')); } catch (e) {}
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
    update();
  });

  // ---------- the sign-off: a glance, then eyes on you ----------
  safe('sign-off', function () {
    var img = document.getElementById('abSignoffImg');
    var phone = mq('(max-width: 640px)') || !FINE;
    if (!img) return;
    var HOME = '/static/faces/gaze_px0p0_py0p0_256.webp';
    img.src = HOME;
    if (REDUCED || phone || !('IntersectionObserver' in window)) return;
    var seq = ['/static/faces/gaze_pxm15p0_py0p0_256.webp', '/static/faces/gaze_px15p0_py0p0_256.webp', HOME];
    seq.forEach(function (s) { var im = new Image(); im.src = s; });
    var io = new IntersectionObserver(function (es) {
      if (!es.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      // One glance each way, a --motion-base apart, then back to the visitor.
      seq.forEach(function (s, i) { setTimeout(function () { img.src = s; }, 520 * (i + 1)); });
    }, { threshold: 0.3 });
    io.observe(img);
  });
})();
