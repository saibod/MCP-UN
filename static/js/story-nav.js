// ===================== Dashboard: the dotted navigation (MOTION.md section 12) =====================
// A thin vertical line on the right of the Dashboard with one dot per
// chapter (1 to 7). The line fills as you read down the story; the dot of
// the chapter on screen is lit. Hover or keyboard focus shows the chapter's
// name; a click (or Enter) goes to it. Buttons, so Tab and Enter work.
// Desktop only (hidden under 900px by CSS).
(function () {
  'use strict';
  var panel = document.getElementById('tab-dashboard');
  if (!panel) return;
  var IDS = ['dsMostNeverLeave', 'dsPoorestCarry', 'dsWhereFrom', 'dsHomeNotSafe', 'dsDelivers', 'dsCosts', 'liveMapSection'];
  var SHORT = { dsPoorestCarry: 'Less budget, more hosting', liveMapSection: 'Live data' };
  var chapters = IDS.map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!chapters.length) return;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function nameOf(ch) {
    if (SHORT[ch.id]) return SHORT[ch.id];
    var h = ch.querySelector('.ds-head');
    return h ? h.textContent.replace(/^\s*\d+\s*·\s*/, '').trim() : ch.id;
  }
  var nav = document.createElement('nav');
  nav.className = 'ds-dotnav';
  nav.setAttribute('aria-label', 'Dashboard chapters');
  nav.innerHTML = '<span class="ds-dotnav-line" aria-hidden="true"><span class="ds-dotnav-fill"></span></span><ol>' +
    chapters.map(function (ch, i) {
      var name = nameOf(ch);
      return '<li><button type="button" class="ds-dot-btn" data-target="' + ch.id + '" aria-label="Chapter ' + (i + 1) + ': ' + name.replace(/"/g, '&quot;') + '">' +
        '<span class="ds-dot-mark" aria-hidden="true"></span><span class="ds-dot-label" aria-hidden="true">' + (i + 1) + ' · ' + name + '</span></button></li>';
    }).join('') + '</ol>';
  panel.appendChild(nav);
  var btns = Array.prototype.slice.call(nav.querySelectorAll('.ds-dot-btn'));
  var fill = nav.querySelector('.ds-dotnav-fill');

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var t = document.getElementById(b.getAttribute('data-target'));
      if (!t) return;
      t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      // Chapters off screen skip layout (content-visibility), so the first
      // jump can land short once the chapters it passed are drawn at their
      // real height: check again when the scroll has ended.
      // The target stops below the sticky navbar (its scroll-margin-top, round 6).
      var fix = function () {
        var want = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
        if (Math.abs(t.getBoundingClientRect().top - want) > 4) t.scrollIntoView({ behavior: 'auto', block: 'start' });
      };
      if ('onscrollend' in window) window.addEventListener('scrollend', fix, { once: true });
      else setTimeout(fix, 900);
    });
  });

  var queued = false;
  function update() {
    queued = false;
    if (!panel.classList.contains('active')) return;
    var mid = window.innerHeight * 0.4, cur = -1;
    chapters.forEach(function (ch, i) { if (ch.getBoundingClientRect().top <= mid) cur = i; });
    btns.forEach(function (b, i) {
      b.classList.toggle('is-current', i === cur);
      if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    // The line fills from the first chapter's top to the last one's.
    var first = chapters[0].getBoundingClientRect().top, last = chapters[chapters.length - 1].getBoundingClientRect().top;
    var span = last - first, prog = span > 0 ? (mid - first) / span : 0;
    prog = Math.max(0, Math.min(1, prog));
    fill.style.transform = 'scaleY(' + prog.toFixed(4) + ')';
    nav.classList.toggle('is-shown', cur >= 0 || first < window.innerHeight);
  }
  function onScroll() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  if (typeof MutationObserver === 'function') new MutationObserver(onScroll).observe(panel, { attributes: true, attributeFilter: ['class'] });
  update();
})();
