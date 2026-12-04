// ===================== Dashboard: the scroll story =====================
// The Dashboard is one long scroll in seven chapters, then the live map and
// the sources. Every figure appears once on the whole site (the Chat shows
// only the newer Mid-Year Trends 2026 report).
//
// Figures are not typed here from memory: each item names the record it
// comes from in overlooked-facts.js or unhcr-data.js, and the number shown
// must be found in that record (see `check` below) - if it is not, the item
// is left out and a warning is logged rather than a wrong number shown. The
// record also gives the period, Reported/Calculated, and the sources.
//
// Motion (MOTION.md): headlines and lines rise --rise-lg and fade over
// --motion-base on --ease-out, 70ms apart; counters count up once
// (dashboard-motion.js, .ds-count); bars draw by scaling from the left over
// --motion-slow; the 100-figure grid lights row by row, 70ms apart. All of
// it starts when it scrolls into view, once. Under reduced motion every
// value is simply shown in its final state.
// ---------- Shared scroll reveal (Dashboard story and Chat blocks) ----------
// window.__storyReveal(panelId): every [data-ds-reveal] element in that tab
// panel that is below the first screen waits, invisible, until it scrolls
// into view, then rises --rise-lg and fades in over --motion-base on
// --ease-out, once - 0, 70 and 140ms apart in groups of 3 (MOTION.md
// section 3). Bars inside it draw (scaleX) over --motion-slow, on the same
// steps; the 100-figure grid lights row by row, 70ms apart (six rows: the
// one sequence longer than a group of 3, agreed for this grid). The first
// screen arrives with the page-load reveal (page-reveal.js) instead. A tab
// that is hidden at load is armed the first time it is shown. Under reduced
// motion nothing waits and nothing moves: every value is simply there.
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof IntersectionObserver !== 'function' || typeof Element.prototype.animate !== 'function') {
    window.__storyReveal = function () {};
    return;
  }
  var root = document.documentElement;
  function tok(name, fb) { var v = parseFloat(getComputedStyle(root).getPropertyValue(name)); return isFinite(v) ? v : fb; }
  function ease() { return getComputedStyle(root).getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.22, 1, 0.36, 1)'; }

  function playVisuals(scope) {
    var slow = tok('--motion-slow', 900), base = tok('--motion-base', 520), step = tok('--motion-stagger', 70);
    scope.querySelectorAll('.ds-fill').forEach(function (el, i) {
      try { el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: slow, delay: (i % 3) * step, easing: ease(), fill: 'backwards' }); } catch (e) {}
    });
    scope.querySelectorAll('[data-ds-row]').forEach(function (row, r) {
      row.querySelectorAll('.ds-dot-on:not(.ds-off)').forEach(function (el) {
        try { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: base, delay: r * step, easing: ease(), fill: 'backwards' }); } catch (e) {}
      });
    });
  }
  function reveal(el, i) {
    el.removeAttribute('data-ds-pending');
    try {
      el.animate([{ opacity: 0, transform: 'translateY(' + tok('--rise-lg', 18) + 'px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: tok('--motion-base', 520), delay: (i % 3) * tok('--motion-stagger', 70), easing: ease(), fill: 'backwards' });
    } catch (e) {}
    playVisuals(el);
  }
  // If the browser cannot watch scrolling, nothing ever waits: the page is
  // simply shown, final, with no motion. Never an exception that could stop
  // the story from rendering.
  var io, visIO;
  try {
    io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        reveal(e.target, n++);
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
    // Visuals already on the first screen do not wait to be revealed, but
    // they still draw - when they are actually in view.
    visIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        visIO.unobserve(e.target);
        playVisuals(e.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
  } catch (e) {
    console.warn('Story reveal unavailable; everything is shown without motion:', e);
    window.__storyReveal = function () {};
    return;
  }

  function arm(panel) {
    var fold = window.innerHeight;
    panel.querySelectorAll('[data-ds-reveal]').forEach(function (el) {
      if (el.hasAttribute('data-ds-pending')) return;
      if (el.getBoundingClientRect().top < fold) {
        if (el.querySelector('[data-ds-vis]')) visIO.observe(el);
        return;
      }
      el.setAttribute('data-ds-pending', '');
      io.observe(el);
    });
  }
  window.__storyReveal = function (panelId) {
    var panel = document.getElementById(panelId);
    if (!panel) return;
    if (panel.classList.contains('active')) { arm(panel); return; }
    if (typeof MutationObserver !== 'function') return;
    var mo = new MutationObserver(function () {
      if (!panel.classList.contains('active')) return;
      mo.disconnect();
      arm(panel);
    });
    mo.observe(panel, { attributes: true, attributeFilter: ['class'] });
  };
})();

(function () {
  'use strict';
  var F = window.OVERLOOKED_UN_FACTS;
  var G = window.UNHCR_GLOBAL_TRENDS;
  var host = document.getElementById('dashStory');
  if (!host || !F || !G) return;

  // ---------- data access ----------
  var FACT = {};
  F.facts.forEach(function (f) { FACT[f.id] = f; });
  var GT = G.reports.filter(function (r) { return r.reporting_year === 2025; })[0];
  // UNHCR records from unhcr-data.js, cited through the same source ids.
  function series(id, year) {
    var s = G.series.filter(function (x) { return x.metric_id === id; })[0];
    return s && s.values[year] ? s.values[year].value : null;
  }
  function solution(value) {
    return (G.solutions.items || []).filter(function (x) { return x.value === value; })[0] || null;
  }
  var SHORT = {
    'unhcr-global-trends-2025-report': 'UNHCR Global Trends 2025',
    'unhcr-global-trends-2025-web': 'UNHCR Global Trends 2025 (web)',
    'unhcr-europe-arrivals-dec-2025': 'UNHCR Europe arrivals, Dec 2025',
    'unhcr-venezuela-situation': 'UNHCR Venezuela situation',
    'unhcr-global-report-2025': 'UNHCR Global Report 2025',
    'unicef-annual-report-2025': 'UNICEF Annual Report 2025',
    'who-immunization-154m': 'WHO, 24 April 2024',
    'unicef-rutf-30-years': 'UNICEF, 4 May 2026',
    'wfp-apr-2025-annex-iid': 'WFP Annual Performance Report 2025',
    'wfp-at-a-glance': 'WFP at a glance',
    'who-smallpox-2020': 'WHO, 8 May 2020',
    'who-dracunculiasis': 'WHO guinea worm fact sheet',
    'unops-annual-report-2025': 'UNOPS Annual Report 2025',
    'icao-safety-report-2026': 'ICAO, 7 October 2026',
    'unep-ozone-key-facts': 'UNEP Ozone Secretariat',
    'un-nobel-peace-prize': 'UN and the Nobel Peace Prize',
    'un-jiu-budgeting-2024': 'UN JIU/REP/2024/3',
    'un-sg-security-we-need': 'UN Secretary-General, The Security We Need',
    'un-peacekeeping-funding': 'UN Peacekeeping, How we are funded',
    'un-press-ga-ab-4513': 'UN press release GA/AB/4513',
    'ocha-humanitarian-action-2025': 'OCHA Humanitarian Action 2025',
    'ocha-top-news-dec-2025': 'OCHA, Global Humanitarian Overview 2026'
  };
  var USED = []; // source ids cited on the Dashboard, in order, for the footer
  function cite(ids) { ids.forEach(function (id) { if (USED.indexOf(id) < 0 && F.sources[id]) USED.push(id); }); }

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }
  function fmtDate(p) {
    if (!p || p === 'live_page') return 'live page';
    var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(p);
    if (!m) return p;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return (m[3] ? (+m[3]) + ' ' : '') + (m[2] ? months[+m[2] - 1] + ' ' : '') + m[1];
  }
  // A figure is shown only if every number in it is found in its own
  // record - or, where the record states it in words, the exact phrase.
  function numbers(s) { return (String(s).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []); }
  function check(num, record, phrase) {
    if (!record) return false;
    var text = [record.value, record.detail, record.insight, record.display, record.label, record.caveat].filter(Boolean).join(' ');
    if (phrase) return text.indexOf(phrase) >= 0;
    var have = numbers(text);
    return numbers(num).every(function (n) { return have.indexOf(n) >= 0; });
  }

  // ---------- markup pieces ----------
  function tag(derivation) {
    var calc = derivation === 'calculated';
    return '<span class="ds-tag' + (calc ? ' ds-tag-calc' : '') + '">' + (calc ? 'Calculated' : 'Reported') + '</span>';
  }
  function meta(derivation, period, sourceIds) {
    cite(sourceIds);
    var links = sourceIds.filter(function (id) { return F.sources[id]; }).map(function (id) {
      var s = F.sources[id];
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + esc(s.org + ' · ' + s.title + ' · ' + fmtDate(s.published)) + '">' +
        esc(SHORT[id] || (s.org + ' · ' + s.title)) + '</a>';
    }).join(' · ');
    return '<p class="ds-meta">' + tag(derivation) + (period ? ' · ' + esc(period) : '') + (links ? ' · ' + links : '') + '</p>';
  }
  function num(text, count) {
    return '<p class="ds-num' + (count ? ' ds-count' : '') + '">' + esc(text) + '</p>';
  }
  function caveat(text) { return '<p class="ds-caveat" data-ds-reveal>' + esc(text) + '</p>'; }
  function chapter(n, title, body, id) {
    return '<section class="ds-chapter" id="' + id + '" aria-labelledby="' + id + '-h">' +
      '<h2 class="ds-head" id="' + id + '-h" data-ds-reveal>' + (n ? '<span class="ds-n">' + n + ' · </span>' : '') + esc(title) + '</h2>' +
      body + '</section>';
  }
  // One figure: big number, one line, meta, optional visual.
  function figure(o) {
    var f = o.fact ? FACT[o.fact] : o.record;
    if (!check(o.num, f, o.phrase)) {
      console.warn('Dashboard story: "' + o.num + '" not found in its record (' + (o.fact || 'unhcr-data') + '); left out.');
      return '';
    }
    var derivation = o.derivation || f.derivation;
    var sources = o.sources || f.sources;
    return '<div class="ds-fig" data-ds-reveal>' +
      num(o.num, o.count !== false) +
      '<p class="ds-line">' + esc(o.line) + (derivation === 'calculated' ? '<span class="ds-dagger" aria-hidden="true">†</span>' : '') + '</p>' +
      (o.vis || '') +
      meta(derivation, o.period || f.period, sources) +
      '</div>';
  }

  // ---------- visuals (decorative; the numbers above say it in words) ----------
  function dots(total, lit, perRow, label) {
    var rows = [], i, r;
    for (r = 0; r * perRow < total; r++) {
      var cells = '';
      for (i = r * perRow; i < Math.min(total, (r + 1) * perRow); i++) {
        cells += '<span class="ds-dot"><span class="ds-dot-on' + (i < lit ? '' : ' ds-off') + '"></span></span>';
      }
      rows.push('<span class="ds-dots-row" data-ds-row>' + cells + '</span>');
    }
    return '<div class="ds-dots" role="img" aria-label="' + esc(label) + '" data-ds-vis>' + rows.join('') + '</div>';
  }
  function bar(pct, label, sub) {
    return '<div class="ds-bar" data-ds-vis>' +
      (label ? '<span class="ds-bar-label">' + esc(label) + (sub ? ' <span class="ds-bar-sub">' + esc(sub) + '</span>' : '') + '</span>' : '') +
      '<span class="ds-track" aria-hidden="true"><span class="ds-fill" style="width:' + Math.max(0.6, pct) + '%"></span></span></div>';
  }

  // ---------- the chapters ----------
  var html = [];

  // Hero
  (function () {
    var y25 = series('forcibly_displaced', 2025), y24 = series('forcibly_displaced', 2024);
    var one70 = FACT['one-in-70'];
    if (y25 !== 117800000 || y24 !== 123200000 || !one70) {
      console.warn('Dashboard story: hero figures differ from unhcr-data.js; hero left out.');
      return;
    }
    cite(['unhcr-global-trends-2025-report']);
    html.push('<section class="ds-hero" id="dsHero" aria-labelledby="dsHero-h">' +
      '<p class="ds-num ds-hero-num ds-count" data-ds-reveal>117.8 million</p>' +
      '<h2 class="ds-head ds-hero-head" id="dsHero-h" data-ds-reveal>Forced from home.</h2>' +
      '<p class="ds-line" data-ds-reveal>' + esc(one70.value) + ' people on Earth. End of 2025.</p>' +
      '<p class="ds-small" data-ds-reveal>123.2M in 2024 → 117.8M in 2025. Fewer, not few.</p>' +
      '<div data-ds-reveal>' + meta('reported', 'End of 2025', ['unhcr-global-trends-2025-report', 'unhcr-global-trends-2025-web']) + '</div>' +
      '<p class="ds-disclaimer" role="note" data-ds-reveal>A personal prototype by Saber. Not an official UNHCR or UN product, and not endorsed by either. Every figure links to the report it came from.</p>' +
      '</section>');
  })();

  // 1 · Most never leave
  html.push(chapter(1, 'Most never leave',
    figure({ fact: 'idp-share', num: '58%', line: 'Never cross a border. Displaced inside their own country.',
      vis: dots(100, 58, 10, '58 of 100 figures lit') }) +
    figure({ fact: 'next-door', num: '65%', line: 'Of refugees stay in the country next door.',
      vis: bar(65, 'Refugees living next door') }) +
    figure({ fact: 'europe-sea', num: '≈154,500', line: 'Reached Europe by sea in 2025. Under 3% of the 5.4M who fled abroad that year.',
      vis: bar(100, 'Fled abroad in 2025') + bar(2.9, 'Reached Europe by sea') }) +
    caveat('Sea arrivals include migrants and people who fled in earlier years. 2,950 died or went missing.'),
    'dsMostNeverLeave'));

  // 2 · The poorest carry the most
  (function () {
    var hosts = FACT['largest-hosts'];
    var list = String(hosts.value).split('·').map(function (s) {
      var m = /^\s*(.+?)\s+([\d.]+)M\s*$/.exec(s);
      return m ? { name: m[1], v: parseFloat(m[2]) } : null;
    }).filter(Boolean);
    var max = Math.max.apply(null, list.map(function (h) { return h.v; }));
    var ranked = '<ol class="ds-ranked" data-ds-vis aria-label="Five biggest hosts">' + list.map(function (h) {
      return '<li><span class="ds-rank-name">' + esc(h.name) + '</span><span class="ds-rank-val">' + h.v + 'M</span>' +
        '<span class="ds-track" aria-hidden="true"><span class="ds-fill" style="width:' + (100 * h.v / max) + '%"></span></span></li>';
    }).join('') + '</ol>';
    html.push(chapter(2, 'The poorest carry the most',
      '<div class="ds-fig" data-ds-reveal>' + ranked +
        '<p class="ds-line">Five biggest hosts. One is in the EU.</p>' +
        meta(hosts.derivation, hosts.period, hosts.sources) + '</div>' +
      figure({ fact: 'ldc-share', num: '26%', line: 'Of refugees live in the poorest countries. They hold 1.4% of world GDP.',
        vis: bar(26, 'Share of the world’s refugees') + bar(1.4, 'Share of world GDP') }) +
      figure({ fact: 'per-inhabitant', num: '1 in 8', count: false, line: 'People in Lebanon is a refugee. In Jordan, 1 in 4.',
        vis: dots(8, 1, 8, '1 of 8 figures lit') }) +
      caveat('Lebanon and Jordan include Palestine refugees under UNRWA’s mandate.'),
      'dsPoorestCarry'));
  })();

  // 3 · Where they come from
  (function () {
    var rows = [
      ['origin-venezuela', 'Venezuela', '6.4M', '6.9M of 7.9M Venezuelans abroad stayed in Latin America.'],
      ['origin-ukraine', 'Ukraine', '5.2M', '95% are in Europe.'],
      ['origin-syria', 'Syria', '4.9M', '1.3M went home in 2025, despite insecurity and few jobs.'],
      ['origin-afghanistan', 'Afghanistan', '3.7M', '2.9M sent back or returned in 2025. Mostly not by choice.'],
      ['origin-sudan', 'Sudan', '2.8M', '9.1M more displaced inside Sudan. The world’s largest.']
    ];
    var srcs = [];
    var lines = rows.map(function (r) {
      var f = FACT[r[0]];
      if (!check(r[2], f)) { console.warn('Dashboard story: origin ' + r[1] + ' does not match its record; left out.'); return ''; }
      f.sources.forEach(function (s) { if (srcs.indexOf(s) < 0) srcs.push(s); });
      return '<li class="ds-origin" data-ds-reveal><span class="ds-origin-name">' + esc(r[1]) + ' <span class="ds-origin-val">' + esc(r[2]) + '</span></span>' +
        '<span class="ds-origin-line">' + esc(r[3]) + '</span></li>';
    }).join('');
    html.push(chapter(3, 'Where they come from',
      '<ol class="ds-origins">' + lines + '</ol>' +
      '<div data-ds-reveal>' + meta('reported', 'End of 2025 · refugees and others in need of international protection', srcs) + '</div>',
      'dsWhereFrom'));
  })();

  // 4 · Home is not always safe
  html.push(chapter(4, 'Home is not always safe',
    figure({ record: solution(4400000), num: '4.4M', line: 'Refugees returned home in 2025. Many to insecurity and damaged homes.',
      derivation: 'reported', period: '2025', sources: ['unhcr-global-trends-2025-report'] }) +
    figure({ fact: 'resettlement', num: '3%', line: 'Of refugees needing resettlement got a place. 81,800 of 2.9M.' }) +
    caveat('UNHCR says many returns happened under adverse circumstances. A recorded return is not proof it was safe or voluntary.') +
    '<p class="ds-line ds-person" data-ds-reveal>Behind every number is a person.</p>' +
    '<div id="returnedVideoGrid" class="ds-video"></div>',
    'dsHomeNotSafe'));

  // 5 · What the UN delivers
  (function () {
    var strip = [
      { fact: 'vaccine-doses', num: '3.2 billion', line: 'vaccine doses. 103 countries.', who: 'UNICEF', sources: ['unicef-annual-report-2025'], derivation: 'reported' },
      { fact: 'vaccine-doses', num: '154 million', line: 'lives saved by vaccines in 50 years.', who: 'WHO-led study', sources: ['who-immunization-154m'], derivation: 'reported', period: '1974 to 2024' },
      { fact: 'severe-wasting', num: '9 million', line: 'children treated for severe wasting. Nearly 9 in 10 recover.', who: 'UNICEF' },
      { fact: 'wfp-daily-cost', num: '$0.43', line: 'a day per person fed. 121 million people.', who: 'WFP' },
      { fact: 'smallpox', num: '0', line: 'smallpox deaths since 1980. The campaign cost $300M and saves $1B+ a year.', who: 'WHO', count: false },
      { fact: 'guinea-worm', num: '10', line: 'guinea worm cases in 2025, down from 3.5 million.', who: 'WHO' },
      { fact: 'unops-paid-work', num: '26 million', line: 'days of paid local work. 10 million for women.', who: 'UNOPS' },
      { fact: 'unops-delivery', num: '$2.7B', line: 'delivered by UNOPS in 130+ countries. Two-thirds in fragile places.', who: 'UNOPS' },
      { fact: 'icao-passengers', num: '5 billion', line: 'air passengers, flying on UN-agreed standards.', who: 'ICAO' },
      { fact: 'ozone-treaty', num: '198', line: 'countries signed to save the ozone layer. Healing by about 2066.', who: 'UNEP' },
      { fact: 'nobel-prizes', num: '12', line: 'Nobel Peace Prizes.', who: 'UN' }
    ];
    var items = strip.map(function (o) {
      var f = FACT[o.fact];
      if (!check(o.num, f)) { console.warn('Dashboard story: "' + o.num + '" not in ' + o.fact + '; left out.'); return ''; }
      var d = o.derivation || f.derivation;
      return '<li class="ds-step" data-ds-reveal>' + num(o.num, o.count !== false) +
        '<p class="ds-line">' + esc(o.line) + ' <span class="ds-who">(' + esc(o.who) + ')</span></p>' +
        meta(d, o.period || f.period, o.sources || f.sources) + '</li>';
    }).join('');
    html.push(chapter(5, 'What the UN delivers', '<ol class="ds-strip">' + items + '</ol>', 'dsDelivers'));
  })();

  // 6 · What it costs
  html.push(chapter(6, 'What it costs',
    figure({ fact: 'un-revenue-vs-military', num: '9 days', line: 'The whole UN system’s yearly income = 9 days of world military spending.' }) +
    figure({ fact: 'peacekeeping-budget', num: '<0.5%', count: false, phrase: 'Under half of 1%',
      line: 'Peacekeeping’s budget, as a share of world military spending.' }) +
    figure({ fact: 'ocha-appeals', num: '35%', line: 'Of 2025 humanitarian appeals funded. 25M fewer people reached.' }) +
    figure({ fact: 'unhcr-needs-funded', num: '37%', line: 'Of UNHCR’s needs funded. 2016’s money for twice the people.' }) +
    caveat('UN income $67.6B (2023) vs military $2.7T (2024): latest year for each.'),
    'dsCosts'));

  host.innerHTML = html.join('');

  // ---------- Sources footer (rendered into #dashSources) ----------
  var foot = document.getElementById('dashSources');
  if (foot) {
    cite(['un-press-ga-ab-4513']);
    // The Global Trends report is the one source with its full text cached
    // here, so its entry says so; it is listed once.
    var list = USED.map(function (id) {
      var s = F.sources[id];
      var cached = GT && s.url === GT.url ? ' · cached copy, data as of 1 May 2026' : '';
      return '<li><span class="ds-src-org">' + esc(s.org) + '</span> <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' +
        ' <span class="ds-src-date">' + esc(fmtDate(s.published) + cached) + '</span></li>';
    }).join('');
    var gt = '';
    foot.innerHTML =
      '<h2 class="ds-head">Sources</h2>' +
      '<ul class="ds-src-list">' + gt + list + '</ul>' +
      '<h3 class="ds-src-h">† Calculated here from reported figures</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>Sea arrivals: 154,500 ÷ 5.4M = 2.9%.</li>' +
      '<li>UN income vs military spending: $2.7T ÷ 365 = $7.4B a day; $67.6B ÷ $7.4B = 9.1 days.</li>' +
      '</ul>' +
      '<h3 class="ds-src-h">Notes</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>' + esc(FACT['one-in-70'].caveat) + '</li>' +
      '<li>' + esc(FACT['unops-delivery'].source_note) + '</li>' +
      '<li>' + esc(GT ? GT.comparability_warning : '') + '</li>' +
      '<li>The live map uses public UNHCR and UNOPS records through their APIs. It explores patterns; the chapters above hold the official totals.</li>' +
      '</ul>';
  }

  if (window.__storyReveal) window.__storyReveal('tab-dashboard');
})();
