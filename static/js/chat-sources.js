// ===================== Chat: where the answers come from =====================
// The Chat's source switch. Two sources, named plainly, as two columns
// that are also the switch choosing which one answers:
//
//   UN MCP Chat      The chatbot (the default, on the left): live UNHCR
//                       and UNOPS APIs, reports from official UN pages and
//                       allowlisted UN websites.
//   Official UN System  UN System Data Commons, live from the UN's own
//                       platform. Broad, machine-readable, no AI.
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

  // "Choose your model": two columns that are also the switch
  // choosing which source answers. UN MCP Chat (the chatbot, built on the
  // UN's own data APIs and reports) is on the left and the default; Official
  // UN System, on the right, shows the UN's Data Commons charts as
  // published, with no AI in between.
  var SOURCES = {
    official: {
      id: 'official',
      name: 'Official UN System',
      kind: 'UN System Data Commons, live',
      blurb: 'Official indicators served live from the UN’s own data platform, each naming the agency responsible for it. There is no AI and no curation here: you see the charts exactly as the UN publishes them, and you can search the full portal.'
    },
    working: {
      id: 'working',
      name: 'UN MCP Chat',
      kind: 'Resources and APIs',
      blurb: 'The chatbot below. It is connected to the live UNHCR and UNOPS data APIs, and to a library of over 130 official reports from UNHCR, UNICEF, WHO, UNEP, UNFPA and UNOPS: appeals, annual and results reports, Global Trends, World Health Statistics and flagship reports, each taken from the agency’s own site. Long documents that are hard to find and slow to read become something you can simply ask, in everyday language.'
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
      '<h2 class="ds-head cb-head" data-ds-reveal>Choose your model</h2>' +
      '<div class="src-switch cb-cols" role="radiogroup" aria-label="Choose which data source answers" data-ds-reveal>' +
      ['working', 'official'].map(function (k) {
        var s = SOURCES[k];
        return '<button type="button" class="src-opt" role="radio" data-source="' + s.id + '"' +
          ' aria-checked="' + (k === current ? 'true' : 'false') + '"' +
          ' tabindex="' + (k === current ? '0' : '-1') + '">' +
          '<span class="src-opt-name">' + esc(s.name) + '</span>' +
          '<span class="src-opt-kind">' + esc(s.kind) + '</span>' +
          '<span class="src-opt-blurb">' + esc(s.blurb) + '</span>' +
          '<span class="src-opt-status" id="' + (k === 'official' ? 'cbLiveStatus' : 'cbArchiveStatus') + '"></span>' +
          '</button>';
      }).join('') +
      '</div>' +
      '<p class="ds-line cb-under" data-ds-reveal>UN MCP Chat is selected to start with: it is the chat just below. Switch to Official UN System at any time to browse the UN’s own charts instead.</p>';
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
  // The live count of the report library: every report the chatbot can
  // find, and how many of them are already read in full and saved on the
  // server (answered instantly, without going back to the agency's site).
  function showArchiveStatus() {
    var el = byId('cbArchiveStatus');
    if (!el || typeof fetch !== 'function') return;
    fetch('/api/sources').then(function (r) { return r.json(); }).then(function (d) {
      var docs = (d && d.documents) || [];
      var cached = docs.filter(function (x) { return x.cached; }).length;
      var orgs = [];
      docs.forEach(function (x) { if (x.org && orgs.indexOf(x.org) < 0) orgs.push(x.org); });
      el.textContent = 'Live UNHCR and UNOPS APIs · ' + docs.length + ' reports from ' + orgs.length + ' UN agencies · ' + cached + ' read in full';
    }).catch(function () {
      el.textContent = 'Live UNHCR and UNOPS APIs';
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
    var x = byId('workingSetExtras');
    if (x) x.hidden = id !== 'working';
    if (o) o.hidden = id !== 'official';
    var app = byId('tab-chat'); if (app) app.dataset.source = id;
    var sel = byId('chatModelSel'); if (sel && sel.value !== id) sel.value = id;
    if (id === 'official') { ensureDataCommons(); loadLive(); }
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
      '<div id="dcCharts">' + DC_INDICATORS.map(indicatorCard).join('') + '</div>' +
      '<section class="dc-live" aria-labelledby="dcLiveH">' +
      '<h4 class="dc-card-title" id="dcLiveH"><span class="dc-live-tag">Live, official</span> Latest values</h4>' +
      '<p class="dc-card-note">The latest value of each indicator, fetched from the same UN Data Commons and refreshed weekly. ' +
      'Each one names its place, date and source. These are not the Dashboard’s reported totals, and they never replace them.</p>' +
      '<label class="dc-live-place" for="dcLivePlace">Place <select id="dcLivePlace" disabled><option>World</option></select></label>' +
      '<ul class="dc-live-list" id="dcLiveList"><li class="dc-live-wait">Loading…</li></ul>' +
      '<p class="dc-card-meta" id="dcLiveMeta"></p>' +
      '</section>';
  }

  // ---------- live, official values (/api/datacommons) ----------
  var dcLive = null;
  function fmtValue(v) {
    if (typeof v !== 'number') return String(v);
    if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString('en-US');
    return (Math.round(v * 100) / 100).toLocaleString('en-US');
  }
  function renderLive() {
    var list = byId('dcLiveList'), sel = byId('dcLivePlace'), meta = byId('dcLiveMeta');
    if (!list || !dcLive) return;
    var place = sel && sel.value || 'World';
    var rows = dcLive.indicators.map(function (ind) {
      var v = ind.values.filter(function (x) { return x.place === place; })[0];
      if (!v) return '';
      // The import's own name, without its path prefix (the full
      // identifier stays on hover).
      var name = String(v.import_name || '').split('/').pop().replace(/_/g, ' ') || v.provenance_url;
      var src = v.provenance_url ?
        '<a href="' + esc(v.provenance_url) + '" target="_blank" rel="noopener" title="' + esc(v.import_name) + '">' + esc(name) + '</a>' : esc(name);
      return '<li class="dc-live-row"><span class="dc-live-label">' + esc(ind.label) + '</span>' +
        '<span class="dc-live-value">' + esc(fmtValue(v.value)) + '</span>' +
        '<span class="dc-live-src">' + esc(v.place) + ' · ' + esc(v.date) + ' · Source: ' + src + '</span></li>';
    }).join('');
    list.innerHTML = rows || '<li class="dc-live-wait">No values for this place.</li>';
    if (meta) meta.textContent = 'Snapshot fetched ' + String(dcLive.fetched_at || '').replace('T', ' ').replace('Z', ' UTC') +
      ' from ' + String(dcLive.base_url || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '') + '.';
  }
  function loadLive() {
    if (dcLive || typeof fetch !== 'function') return;
    fetch('/api/datacommons').then(function (r) { return r.json(); }).then(function (d) {
      var list = byId('dcLiveList'), sel = byId('dcLivePlace');
      if (!d || !d.available || !d.indicators.length) {
        if (list) list.innerHTML = '<li class="dc-live-wait">No snapshot is available right now. No figure is shown in its place.</li>';
        return;
      }
      dcLive = d;
      var places = [];
      d.indicators.forEach(function (ind) { ind.values.forEach(function (v) { if (places.indexOf(v.place) < 0) places.push(v.place); }); });
      if (sel) {
        sel.innerHTML = places.map(function (p) { return '<option' + (p === 'World' ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('');
        sel.disabled = false;
        sel.addEventListener('change', renderLive);
      }
      renderLive();
    }).catch(function () {
      var list = byId('dcLiveList');
      if (list) list.innerHTML = '<li class="dc-live-wait">The live values could not be loaded. No figure is shown in their place.</li>';
    });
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

  // ---------- init ----------
  function init() {
    var host = byId('chatSourceSelector');
    if (!host) return;
    renderSelector(host);

    var o = byId('officialPanel');
    if (o) { o.innerHTML = officialMarkup(); wireSearch(); }

    select(current);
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
