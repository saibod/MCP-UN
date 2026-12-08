// ===================== The end of a page: Saber's face and a bubble (round 4, step 4) =====================
// One component, used at the very end of the About page and of the
// Dashboard, so the two always match (MOTION.md section 17):
//   - the portrait follows the pointer, like the one in the header (the same
//     face frames and the same maths, from the page's own gaze code);
//   - a bubble pops in with a small bounce (0.6 -> 1.06 -> 1 over
//     --motion-base, the end bubble of MOTION.md section 15) when the very
//     end of the page is reached, and goes away when the reader scrolls back
//     up. Under reduced motion it simply appears and disappears; the eyes
//     still follow by switching frames, nothing slides (MOTION.md section 8).
// The sentence is Saber's (round 4, answer 4).
(function () {
  'use strict';
  var LINE = 'Wow, you made it to the end! That was a lot of scrolling.';
  var HOME = '/static/faces/gaze_px0p0_py0p0_256.webp';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // The face and its bubble. `ids` keeps the existing ids where a page has them.
  function html(ids) {
    ids = ids || {};
    return '<div class="sb-endface" aria-hidden="true"' + (ids.face ? ' id="' + ids.face + '"' : '') + '>' +
      '<img class="sb-endface-img"' + (ids.img ? ' id="' + ids.img + '"' : '') + ' src="' + HOME + '" alt="" width="96" height="96" decoding="async">' +
      '<p class="sb-endbubble"' + (ids.bubble ? ' id="' + ids.bubble + '"' : '') + '>' + esc(LINE) + '</p></div>';
  }

  // Wire one face: its bubble shows while `end` (a marker at the very end of
  // the page) is in view and `panel` is the tab shown; its eyes follow the
  // pointer while the face is on screen.
  function wire(face, end, panel) {
    if (!face || face.__wired) return;
    face.__wired = true;
    var bubble = face.querySelector('.sb-endbubble'), img = face.querySelector('.sb-endface-img');
    var active = function () { return !panel || panel.classList.contains('active'); };
    if (end && bubble) {
      var watched = false;
      try {
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (es) {
            es.forEach(function (e) { bubble.classList.toggle('is-shown', e.isIntersecting && active()); });
          }, { threshold: 0 }).observe(end);
          watched = true;
        }
      } catch (err) { /* no observer: the scroll check below does the same job */ }
      if (!watched) {
        var check = function () { var r = end.getBoundingClientRect(); bubble.classList.toggle('is-shown', active() && r.top < window.innerHeight && r.bottom >= 0); };
        window.addEventListener('scroll', check, { passive: true });
        check();
      }
    }
    // The eyes: the header portrait's own gaze functions, if the page has them.
    var canGaze = typeof computeGazeTarget === 'function' && typeof snapAxisWithHysteresis === 'function' && typeof loadGazeImage === 'function';
    if (!img || !canGaze || !window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    var cx = 0, cy = 0, queued = false, last = null, version = 0;
    window.addEventListener('pointermove', function (e) {
      last = e;
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        if (!active()) return;
        var r = img.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight || !r.width) return; // only while it can be seen
        var t = computeGazeTarget(last.clientX, last.clientY, r);
        var px = snapAxisWithHysteresis(t.rawX, cx), py = snapAxisWithHysteresis(t.rawY, cy);
        if (px === cx && py === cy) return;
        cx = px; cy = py;
        var v = ++version;
        loadGazeImage(px, py).then(function (frame) {
          if (v !== version || !frame) return; // a newer frame was asked for, or this one is missing: keep the current one
          if (img.src !== frame.src) img.src = frame.src;
        });
      });
    }, { passive: true });
  }

  window.SaberEnd = { LINE: LINE, html: html, wire: wire };

  // The Dashboard's own end (index.html: #dsEndFaceHost, then the #dsEnd marker).
  function dashboardEnd() {
    var host = document.getElementById('dsEndFaceHost');
    if (!host || host.firstChild) return;
    host.innerHTML = html({ face: 'dsEndFace', img: 'dsEndImg', bubble: 'dsEndBubble' });
    // Guarded like the rest of the page's set-up: if anything here fails, the face stays, still, and nothing else breaks.
    try { wire(document.getElementById('dsEndFace'), document.getElementById('dsEnd'), document.getElementById('tab-dashboard')); }
    catch (err) { if (window.console) console.warn('End face: no bubble or gaze', err); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dashboardEnd, { once: true });
  else dashboardEnd();
})();
