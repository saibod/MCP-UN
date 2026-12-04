// ===================== Chat: where the answers come from =====================
// Blocks 2 and 3 of the Chat. Two sources, named plainly, as two columns
// that are also the switch choosing which one answers:
//
//   Live     UN System Data Commons, live from the UN's own platform.
//            Broad, machine-readable, not curated by Saber.
//   Archive  The reports this site has read: UNHCR and UNOPS in full, plus
//            checked figures from other agencies. Holds the chat itself.
//
// Block 3 shows the newest report in the archive, Mid-Year Trends 2026 -
// only what changed in the half-year, so no figure repeats the Dashboard.
//
// The official tier renders Data Commons web components, which fetch
// straight from unsd-datacommons.gcp.un-icc.cloud. That means no backend
// and no server cost for this tier - but it also makes the UN's server a
// runtime dependency, so the script is loaded only when the tier is first
// selected and a failure is reported honestly rather than left as a blank
// box. The same approach the Dashboard already takes with Chart.js and
// Leaflet.

(function () {
  'use strict';

  // Verified from a capture of data.un.org's own search results page: the
  // apiRoot it points its components at, and the one indicator id confirmed
  // to exist. More indicators are added only once each has been checked
  // against the portal - guessing SDG codes is exactly the kind of thing
  // this site exists not to do.
  var DC_API_ROOT = 'https://unsd-datacommons.gcp.un-icc.cloud';
  var DC_SCRIPT = 'https://datacommons.org/datacommons.js';
  var DC_SEARCH = 'https://data.un.org/undatacommons/search?q=';
  var DC_LOAD_TIMEOUT_MS = 8000;

  var DC_INDICATORS = [
    {
      variable: 'undata/sdg/SM_POP_REFG_OR',
      title: 'Number of Refugees Per 100,000 Population, by Country of Origin',
      database: 'Global SDG Database',
      custodian: 'UNHCR',
      note: 'A rate per 100,000 people, not a count of refugees. Useful for comparing countries of origin by size of population.'
    }
  ];

  // Block 2 of the Chat: "Where the answers come from". The two columns ARE
  // the switch that chooses which source answers - Live (the UN's own Data
  // Commons) or Archive (the reports this site has read).
  var SOURCES = {
    official: {
      id: 'official',
      name: 'Live',
      blurb: 'UN System Data Commons. Official indicators, served live, each with its custodian agency.'
    },
    working: {
      id: 'working',
      name: 'Archive',
      blurb: 'UNHCR and UNOPS reports, read in full. Checked figures from UNICEF, WFP, WHO and OCHA.'
    }
  };

  var current = 'working';
  var dcState = 'idle'; // idle | loading | ready | failed

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }
  function byId(id) { return document.getElementById(id); }

  // ---------- selector: the two columns ----------
  function renderSelector(host) {
    host.innerHTML =
      '<h2 class="ds-head cb-head" data-ds-reveal>Where the answers come from</h2>' +
      '<div class="src-switch cb-cols" role="radiogroup" aria-label="Choose which data source answers" data-ds-reveal>' +
      ['official', 'working'].map(function (k) {
        var s = SOURCES[k];
        return '<button type="button" class="src-opt" role="radio" data-source="' + s.id + '"' +
          ' aria-checked="' + (k === current ? 'true' : 'false') + '"' +
          ' tabindex="' + (k === current ? '0' : '-1') + '">' +
          '<span class="src-opt-name">' + esc(s.name) + '</span>' +
          '<span class="src-opt-blurb">' + esc(s.blurb) + '</span>' +
          '<span class="src-opt-status" id="' + (k === 'official' ? 'cbLiveStatus' : 'cbArchiveStatus') + '"></span>' +
          '</button>';
      }).join('') +
      '</div>' +
      '<p class="ds-line cb-under" data-ds-reveal>Live data for what changes. Reports for what’s been checked.</p>';
    wireSelector(host);
    showLiveStatus();
    showArchiveStatus();
  }

  // Data Commons is loaded only when Live is chosen, and publishes no
  // "updated on" date, so the status says what is true and no more.
  var LIVE_STATUS = { idle: 'Live · connects when you choose it', loading: 'Connecting…', ready: 'Connected', failed: 'Unavailable right now' };
  function showLiveStatus() {
    var el = byId('cbLiveStatus');
    if (el) el.textContent = LIVE_STATUS[dcState] || '';
  }
  // The live count of the archive: reports cached in full on the server,
  // plus the source records behind the Dashboard's checked figures.
  function showArchiveStatus() {
    var el = byId('cbArchiveStatus');
    if (!el || typeof fetch !== 'function') return;
    var records = window.OVERLOOKED_UN_FACTS ? Object.keys(window.OVERLOOKED_UN_FACTS.sources).length : 0;
    fetch('/api/sources').then(function (r) { return r.json(); }).then(function (d) {
      var docs = (d && d.documents) || [];
      var cached = docs.filter(function (x) { return x.cached; }).length;
      el.textContent = cached + ' reports read in full · ' + records + ' sources on record';
    }).catch(function () {
      el.textContent = records ? records + ' sources on record' : '';
    });
  }

  function wireSelector(host) {
    var opts = Array.prototype.slice.call(host.querySelectorAll('.src-opt'));
    opts.forEach(function (b, i) {
      b.addEventListener('click', function () { select(b.dataset.source); });
      b.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % opts.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + opts.length) % opts.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = opts.length - 1;
        if (next === null) return;
        e.preventDefault();
        select(opts[next].dataset.source);
        opts[next].focus();
      });
    });
  }

  function select(id) {
    if (!SOURCES[id]) return;
    current = id;
    document.querySelectorAll('.src-opt').forEach(function (b) {
      var on = b.dataset.source === id;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    var w = byId('workingSetPanel'), o = byId('officialPanel');
    if (w) w.hidden = id !== 'working';
    if (o) o.hidden = id !== 'official';
    if (id === 'official') ensureDataCommons();
  }

  // ---------- official tier ----------
  function officialMarkup() {
    return '<p class="src-panel-lead">These charts are drawn live from the UN’s own Data Commons. ' +
      'They are not reviewed or curated by me, and the figures may use a different reporting period ' +
      'or population definition from the ones on the Dashboard.</p>' +
      '<form class="dc-search" id="dcSearchForm">' +
      '<label for="dcSearchInput">Search the official portal</label>' +
      '<input type="text" id="dcSearchInput" placeholder="refugees by country of origin…">' +
      '<button type="submit">Search on data.un.org</button>' +
      '</form>' +
      '<p class="src-panel-note">Search opens data.un.org in a new tab. ' +
      'Only indicators verified against the portal are embedded here — one so far.</p>' +
      '<div id="dcCharts">' + DC_INDICATORS.map(indicatorCard).join('') + '</div>';
  }

  function indicatorCard(ind) {
    return '<article class="dc-card" data-variable="' + esc(ind.variable) + '">' +
      '<h4 class="dc-card-title">' + esc(ind.title) + '</h4>' +
      '<p class="dc-card-meta">' + esc(ind.database) + ' · Custodian agency: ' + esc(ind.custodian) +
      ' · <code>' + esc(ind.variable) + '</code></p>' +
      '<p class="dc-card-note">' + esc(ind.note) + '</p>' +
      '<div class="dc-embed">' +
      '<datacommons-line apiroot="' + esc(DC_API_ROOT) + '" header="' + esc(ind.title) +
      '" variables="' + esc(ind.variable) + '" places="Earth" timescale="year"></datacommons-line>' +
      '</div>' +
      '<p class="dc-card-src"><a href="' + esc(DC_SEARCH + encodeURIComponent(ind.title)) +
      '" target="_blank" rel="noopener">Open on data.un.org</a></p>' +
      '</article>';
  }

  // Only the chart itself is replaced. The indicator's title, source
  // database, custodian agency, identifier and link to the portal were all
  // verified beforehand and are still true, so they stay on screen - the
  // visitor loses the drawing, not the provenance.
  function dcUnavailable(reason) {
    var embeds = document.querySelectorAll('#dcCharts .dc-embed');
    if (!embeds.length) return;
    Array.prototype.forEach.call(embeds, function (el) {
      el.innerHTML = '<div class="dash-section-error" role="note">' +
        'The chart could not be drawn ' + esc(reason) + '. ' +
        'No figure has been shown in its place. Use the link below to open it on the official portal.' +
        '</div>';
    });
  }

  // Loads the web-component script on first use only. If it never arrives,
  // or the elements never upgrade, say so plainly instead of leaving an
  // empty rectangle on the page.
  function ensureDataCommons() {
    if (dcState === 'loading' || dcState === 'ready') return;
    dcState = 'loading';
    showLiveStatus();
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      dcState = 'failed';
      dcUnavailable('in time');
      showLiveStatus();
    }, DC_LOAD_TIMEOUT_MS);

    var s = document.createElement('script');
    s.src = DC_SCRIPT;
    s.async = true;
    s.onload = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      // The elements only count as working once the browser has actually
      // upgraded them to custom elements.
      if (window.customElements && customElements.get('datacommons-line')) {
        dcState = 'ready';
      } else {
        dcState = 'failed';
        dcUnavailable('(the chart components did not register)');
      }
      showLiveStatus();
    };
    s.onerror = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      dcState = 'failed';
      dcUnavailable('(the chart library could not be reached)');
      showLiveStatus();
    };
    document.head.appendChild(s);
  }

  function wireSearch() {
    var form = byId('dcSearchForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (byId('dcSearchInput').value || '').trim();
      if (!q) return;
      window.open(DC_SEARCH + encodeURIComponent(q), '_blank', 'noopener');
    });
  }

  // ---------- Block 3: newest in the archive, Mid-Year Trends 2026 ----------
  // Only what changed in the half-year: none of these figures is on the
  // Dashboard, which holds the annual series. Each number must be found in
  // its own record in unhcr-midyear-2026.js, or the row is left out.
  var QUESTIONS = [
    'What’s the difference between a refugee and an asylum-seeker?',
    'Where does UNOPS work?',
    'Which countries host the most refugees per person?'
  ];
  function numbers(s) { return (String(s).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []); }
  function found(num, records) {
    var have = numbers(records.filter(Boolean).map(function (r) {
      return [r.display, r.insight, r.quote, r.note, r.label].filter(Boolean).join(' ');
    }).join(' '));
    return numbers(num).every(function (n) { return have.indexOf(n) >= 0; });
  }
  function newestMarkup() {
    var d = window.UNHCR_MIDYEAR_2026;
    if (!d || !d.entries) return '';
    var E = {};
    d.entries.forEach(function (e) { E[e.id] = e; });
    var sudan = (d.origins.countries || []).filter(function (c) { return c.name === 'Sudan'; })[0];
    var rows = [
      { recs: [E.forcibly_displaced, E.change_since_end_2025], num: '118.2M', line: 'Forcibly displaced at mid-2026. Up 344,000 in six months.' },
      { recs: [E.newly_displaced_internally], num: '4.5M', line: 'Newly displaced inside their own country. Up 55%.' },
      { recs: [E.new_international_protection], num: '1.4M', line: 'Newly sought or granted protection abroad. Down 34%.' },
      { recs: [E.resettlement], num: '29,100', line: 'Resettled in six months.' },
      { recs: [sudan], num: 'Sudan 12.6M', line: 'Still the world’s largest displacement crisis.', count: false }
    ].map(function (r) {
      if (!found(r.num, r.recs)) { console.warn('Chat: "' + r.num + '" not found in Mid-Year Trends 2026; left out.'); return ''; }
      return '<div class="ds-fig" data-ds-reveal><p class="ds-num cb-num' + (r.count === false ? '' : ' ds-count') + '">' + esc(r.num) + '</p>' +
        '<p class="ds-line">' + esc(r.line) + '</p></div>';
    }).join('');
    var pa = E.protected_or_assisted;
    var caveat = pa && found('121.7M', [pa])
      ? '<p class="ds-caveat" data-ds-reveal>UNHCR also reports 121.7M people it protects or assists. That is a different, larger count. Never use it as the displacement figure.</p>'
      : '';
    return '<section class="cb-newest" aria-labelledby="cbNewest-h">' +
      '<h2 class="ds-head" id="cbNewest-h" data-ds-reveal>Newest in the archive: Mid-Year Trends 2026</h2>' +
      '<p class="ds-caveat cb-label" data-ds-reveal>Provisional. 1 January to 30 June 2026. Not comparable with the annual series on the Dashboard.</p>' +
      rows + caveat +
      '<p class="ds-meta" data-ds-reveal><span class="ds-tag">Reported</span> · 1 January to 30 June 2026 · ' +
      '<a href="' + esc(d.report.url) + '" target="_blank" rel="noopener">' + esc(d.report.title) + '</a> · ' + esc(d.report.as_of) + '</p>' +
      '<h3 class="cb-q-head" data-ds-reveal>Try asking</h3>' +
      '<ul class="cb-questions" data-ds-reveal>' + QUESTIONS.map(function (q) {
        return '<li><a href="#question" class="cb-question" data-question="' + esc(q) + '">' + esc(q) + '</a></li>';
      }).join('') + '</ul>' +
      '</section>';
  }
  // A suggested question goes straight into the chat, as if typed and sent.
  function wireQuestions(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.cb-question'), function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var input = byId('question');
        if (!input) return;
        input.value = a.dataset.question;
        if (typeof window.ask === 'function') window.ask();
        else input.focus();
      });
    });
  }

  // ---------- init ----------
  function init() {
    var host = byId('chatSourceSelector');
    if (!host) return;
    renderSelector(host);

    var o = byId('officialPanel');
    if (o) { o.innerHTML = officialMarkup(); wireSearch(); }

    // Rendered in its own try/catch: a problem in the snapshot must not take
    // the selector down with it.
    var my = byId('workingSetMidYear');
    if (my) {
      try {
        my.innerHTML = newestMarkup();
        wireQuestions(my);
      } catch (e) {
        console.warn('Chat sources: the Mid-Year Trends block could not be rendered:', e);
        my.innerHTML = '';
      }
    }

    select(current);
    if (window.__storyReveal) window.__storyReveal('tab-chat');
  }

  // This script sits below the Chat containers in the page, so they already
  // exist: draw now, before the browser's first paint. Waiting for
  // DOMContentLoaded let the browser paint the empty selector first, and the
  // Chat tab jumped when it filled in (MOTION.md section 7).
  if (document.getElementById('chatSourceSelector') || document.readyState !== 'loading') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  }

  window.__chatSources = {
    get current() { return current; },
    select: select,
    get dcState() { return dcState; },
    sources: SOURCES,
    indicators: DC_INDICATORS,
    apiRoot: DC_API_ROOT
  };
})();
