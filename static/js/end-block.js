// ===================== The end block, at the bottom of the Dashboard and of About (round 5, Part E; MOTION.md section 20) =====================
// One shared component. Left: Saber's portrait (its eyes follow the pointer)
// with the end bubble (end-face.js), and under it a matcha being made and
// served. Right: "Want to know more?" and a short note, typed out, then a
// "Message me" button. Phones: stacked.
// The typing and the matcha are one short, time-based moment, like the bubble:
// they start when the block is 60% visible, play once, and play again if the
// reader scrolls away and comes back. Reduced motion: everything at its final
// state at once. Colours: theme tokens only.
(function () {
  'use strict';
  var HEAD = 'Want to know more?';
  var TEXT = "Message me. I could yap the whole day about technology. Feel free to shoot a message and let's grab a digital or physical tea.";
  var CPS = 45, PAUSE = 520; // characters per second; the pause after the heading is --motion-base
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LINKS = [
    ['Message me', 'mailto:saibo.mj@outlook.com', true],
    ['LinkedIn', 'https://www.linkedin.com/in/sabermj/'],
    ['GitHub', 'https://github.com/saibod/MCP-UN']
  ];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // The matcha, drawn small: tray, chawan, scoop and powder, water, chasen, foam, steam.
  var MATCHA = '<svg class="eb-matcha" viewBox="0 0 160 96" aria-hidden="true" focusable="false">' +
    '<g class="eb-m-tray"><rect class="eb-m-wood" x="14" y="78" width="132" height="8" rx="3"/><rect class="eb-m-wood-edge" x="14" y="84" width="132" height="3" rx="1.5"/>' +
    '<g class="eb-m-bowl"><path class="eb-m-chawan" d="M46 52 Q46 78 80 78 Q114 78 114 52 Z"/><path class="eb-m-rim" d="M44 52 H116" />' +
    '<g class="eb-m-surface"><ellipse class="eb-m-tea" cx="80" cy="55" rx="31" ry="4.5"/><ellipse class="eb-m-foam" cx="80" cy="54.5" rx="27" ry="3.4"/></g></g>' +
    '<g class="eb-m-steam"><path d="M68 44 q-5 -7 0 -14 q5 -7 0 -14"/><path d="M80 42 q-5 -7 0 -14 q5 -7 0 -14"/><path d="M92 44 q-5 -7 0 -14 q5 -7 0 -14"/></g></g>' +
    '<g class="eb-m-scoop"><path class="eb-m-bamboo-line" d="M104 18 L130 6"/><path class="eb-m-bamboo" d="M98 20 q6 -4 9 -1 q-3 5 -9 1 Z"/></g>' +
    '<g class="eb-m-powder"><circle cx="99" cy="30" r="1.6"/><circle cx="96" cy="36" r="1.3"/><circle cx="101" cy="40" r="1.5"/><circle cx="97" cy="45" r="1.2"/></g>' +
    '<path class="eb-m-water" d="M60 4 C60 20 70 30 70 50"/>' +
    '<g class="eb-m-whisk"><rect class="eb-m-bamboo" x="77" y="14" width="6" height="22" rx="2"/><path class="eb-m-tines" d="M76 36 L74 50 M78 36 L77 51 M80 36 L80 51 M82 36 L83 51 M84 36 L86 50"/></g>' +
    '</svg>';

  function html(prefix, opts) {
    opts = opts || {};
    var face = window.SaberEnd ? window.SaberEnd.html({ face: prefix + 'Face', img: prefix + 'Img', bubble: prefix + 'Bubble' }) : '';
    var links = LINKS.map(function (l) {
      return '<a class="ab-btn' + (l[2] ? '' : ' ab-btn-quiet') + '" href="' + esc(l[1]) + '"' + (l[1].indexOf('http') === 0 ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l[0]) + '</a>';
    }).join('');
    return '<section class="eb' + (opts.cls ? ' ' + opts.cls : '') + '" id="' + prefix + 'Block" aria-labelledby="' + prefix + 'H">' +
      '<div class="eb-left">' + face + MATCHA + '</div>' +
      '<div class="eb-right">' +
      '<h2 class="eb-h" id="' + prefix + 'H"><span class="sr-only">' + esc(HEAD) + '</span><span class="eb-typed" data-text="' + esc(HEAD) + '" aria-hidden="true"></span></h2>' +
      '<p class="eb-p"><span class="sr-only">' + esc(TEXT) + '</span><span class="eb-typed" data-text="' + esc(TEXT) + '" aria-hidden="true"></span><span class="eb-caret" aria-hidden="true"></span></p>' +
      '<div class="ab-cta eb-cta">' + links + '</div></div></section>';
  }

  function wire(block, endMarker, panel) {
    if (!block || block.__wired) return;
    block.__wired = true;
    if (window.SaberEnd) window.SaberEnd.wire(block.querySelector('.sb-endface'), endMarker, panel);
    var typed = block.querySelectorAll('.eb-typed'), caret = block.querySelector('.eb-caret'), timers = [], running = false;
    var headLen = typed[0].getAttribute('data-text').length, textLen = typed[1].getAttribute('data-text').length;
    var total = (headLen + textLen) / CPS * 1000 + PAUSE; // the matcha takes the same time, so both end together
    block.style.setProperty('--eb-total', Math.round(total) + 'ms');
    function final() {
      typed[0].textContent = typed[0].getAttribute('data-text'); typed[1].textContent = typed[1].getAttribute('data-text');
      block.classList.add('is-done'); block.classList.remove('is-typing');
    }
    function reset() {
      timers.forEach(clearTimeout); timers = []; running = false;
      typed[0].textContent = ''; typed[1].textContent = '';
      block.classList.remove('is-typing', 'is-done', 'is-playing');
    }
    function type(el, text, at) {
      for (var i = 1; i <= text.length; i++) (function (n) {
        timers.push(setTimeout(function () { el.textContent = text.slice(0, n); }, at + n * 1000 / CPS));
      })(i);
      return at + text.length * 1000 / CPS;
    }
    function play() {
      if (running) return;
      reset(); running = true;
      block.classList.add('is-typing');
      void block.offsetWidth; // restart the matcha's animations from the first frame
      block.classList.add('is-playing');
      var t = type(typed[0], typed[0].getAttribute('data-text'), 0);
      t = type(typed[1], typed[1].getAttribute('data-text'), t + PAUSE);
      timers.push(setTimeout(final, t + 40));
    }
    if (REDUCED || !('IntersectionObserver' in window)) { final(); block.classList.add('is-playing'); return; }
    try {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var active = !panel || panel.classList.contains('active');
          if (e.isIntersecting && e.intersectionRatio >= 0.6 && active) play();
          else if (!e.isIntersecting) reset(); // scrolled away: it plays again next time
        });
      }, { threshold: [0, 0.6] }).observe(block);
    } catch (err) { final(); }
  }

  window.SaberEndBlock = { html: html, wire: wire, HEAD: HEAD, TEXT: TEXT };

  // The Dashboard's end (index.html: #dsEndFaceHost, then the #dsEnd marker).
  function dashboardEnd() {
    var host = document.getElementById('dsEndFaceHost');
    if (!host || host.firstChild) return;
    host.innerHTML = html('dsEnd');
    try { wire(document.getElementById('dsEndBlock'), document.getElementById('dsEnd'), document.getElementById('tab-dashboard')); }
    catch (err) { if (window.console) console.warn('End block: shown at its final state', err); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dashboardEnd, { once: true });
  else dashboardEnd();
})();
