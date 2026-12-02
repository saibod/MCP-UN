// ===================== Chat source selector =====================
// Two sources, named plainly, with what each one is and is not.
//
//   Official    UN System Data Commons, live from the UN's own platform.
//               Broad, machine-readable, not curated by Saber.
//   Working set Live connectors plus material gathered inside the UN -
//               reports, live pages, and things that often get lost.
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

  var SOURCES = {
    working: {
      id: 'working',
      name: "Saber's working set",
      kind: 'Live data and saved sources',
      blurb: 'Live connectors plus material I worked with inside the UN — reports, live pages, and things that often get lost. Every figure carries its reporting year, what it excludes, and a visible gap where I could not verify it.'
    },
    official: {
      id: 'official',
      name: 'UN System Data Commons',
      kind: 'Live, official',
      blurb: 'Official UN indicators served live from the UN’s own platform, each naming its source database and custodian agency. Broad coverage, no narrative and no curation by me.'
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

  // ---------- selector ----------
  function renderSelector(host) {
    host.innerHTML =
      '<div class="src-switch" role="radiogroup" aria-label="Choose which data source to use">' +
      ['working', 'official'].map(function (k) {
        var s = SOURCES[k];
        return '<button type="button" class="src-opt" role="radio" data-source="' + s.id + '"' +
          ' aria-checked="' + (k === current ? 'true' : 'false') + '"' +
          ' tabindex="' + (k === current ? '0' : '-1') + '">' +
          '<span class="src-opt-name">' + esc(s.name) + '</span>' +
          '<span class="src-opt-kind">' + esc(s.kind) + '</span>' +
          '<span class="src-opt-blurb">' + esc(s.blurb) + '</span>' +
          '</button>';
      }).join('') +
      '</div>';
    wireSelector(host);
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
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      dcState = 'failed';
      dcUnavailable('in time');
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
    };
    s.onerror = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      dcState = 'failed';
      dcUnavailable('(the chart library could not be reached)');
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

  // ---------- working set: the curated facts ----------
  function factsMarkup() {
    var data = window.OVERLOOKED_UN_FACTS;
    if (!data || !data.facts) return '';
    var parts = data.parts.map(function (p) {
      var rows = data.facts.filter(function (f) { return f.part === p.id; }).map(factRow(data)).join('');
      return '<section class="facts-part"><h4>' + esc(p.title) + '</h4>' +
        '<p class="facts-lede">' + esc(p.lede) + '</p>' +
        '<div class="facts-grid">' + rows + '</div></section>';
    }).join('');
    return '<details class="facts-wrap"><summary>What is in the working set — ' +
      data.facts.length + ' checked data points</summary>' +
      '<p class="src-panel-note">' + esc(data.reporting_note) + '</p>' +
      '<p class="src-panel-note">' + esc(data.provisional_note) + '</p>' +
      parts + '</details>';
  }

  function factRow(data) {
    return function (f) {
      var links = f.sources.map(function (sid) {
        var s = data.sources[sid];
        if (!s) return '';
        return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.org) + '</a>';
      }).filter(Boolean).join(' · ');
      return '<article class="fact">' +
        '<div class="fact-head"><span class="fact-agency">' + esc(f.agency) + '</span>' +
        '<span class="fact-tag' + (f.derivation === 'calculated' ? ' fact-tag-calc' : '') + '"' +
        (f.formula ? ' title="' + esc(f.formula) + '"' : '') + '>' +
        (f.derivation === 'calculated' ? 'Calculated' : 'Reported') + '</span></div>' +
        '<h5 class="fact-label">' + esc(f.label) + '</h5>' +
        '<p class="fact-value">' + esc(f.value) + '</p>' +
        (f.detail ? '<p class="fact-detail">' + esc(f.detail) + '</p>' : '') +
        '<p class="fact-insight">' + esc(f.insight) + '</p>' +
        (f.caveat ? '<p class="fact-caveat"><strong>Note:</strong> ' + esc(f.caveat) + '</p>' : '') +
        '<p class="fact-src">' + esc(f.period) + ' · ' + links + '</p>' +
        '</article>';
    };
  }

  // ---------- working set: the Mid-Year Trends 2026 snapshot ----------
  // Collapsed by default. It sits beside the 29 curated facts rather than on
  // the Dashboard, because the Dashboard holds the annual Global Trends
  // series and a half-year report must never appear inside it.
  function midYearMarkup() {
    var d = window.UNHCR_MIDYEAR_2026;
    if (!d || !d.entries) return '';

    var groups = d.groups.map(function (g) {
      var rows = d.entries
        .filter(function (e) { return e.group === g.id; })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); })
        .map(midYearRow).join('');
      return '<section class="my-group"><h5>' + esc(g.title) + '</h5>' +
        '<p class="my-lede">' + esc(g.lede) + '</p>' +
        '<div class="my-grid">' + rows + '</div>' +
        (g.id === 'composition'
          ? '<p class="my-note my-note-warn">' + esc(d.non_additive_note.text) +
            '<span class="my-quote">“' + esc(d.non_additive_note.quote) + '”</span></p>'
          : '') +
        '</section>';
    }).join('');

    var origins = '<section class="my-group"><h5>' + esc(d.origins.label) + '</h5>' +
      '<p class="my-lede">' + esc(d.origins.insight) + '</p>' +
      '<ol class="my-origins">' + d.origins.countries.map(function (c) {
        return '<li><span class="my-origin-name">' + esc(c.name) + '</span>' +
          '<span class="my-origin-val">' + esc(c.display) + '</span>' +
          (c.note ? '<span class="my-origin-note">' + esc(c.note) + '</span>' : '') +
          '</li>';
      }).join('') + '</ol></section>';

    return '<details class="facts-wrap my-wrap"><summary>' +
      esc(d.report.title) + ' — provisional half-year snapshot</summary>' +
      '<p class="src-panel-note"><strong>' + esc(d.report.reporting_period) + '.</strong> ' +
      esc(d.report.as_of) + '.</p>' +
      '<p class="my-note my-note-warn">' + esc(d.provisional_note.text) + '</p>' +
      '<p class="src-panel-note">' + esc(d.coverage_note.text) + '</p>' +
      groups + origins +
      '<p class="fact-src"><a href="' + esc(d.report.url) +
      '" target="_blank" rel="noopener">' + esc(d.report.title) + ' · ' +
      esc(d.report.org) + '</a></p>' +
      '</details>';
  }

  function midYearRow(e) {
    // Sub-categories are marked in the markup as well as indented, so the
    // relationship survives for a screen reader that gets no visual indent.
    var isSub = e.level === 'sub';
    return '<article class="my-item' + (isSub ? ' my-item-sub' : '') + '">' +
      '<p class="my-value">' + esc(e.display) + '</p>' +
      '<h6 class="my-label">' + (isSub ? '<span class="sr-only">Part of the previous figure: </span>' : '') +
      esc(e.label) + '</h6>' +
      (e.definition ? '<p class="my-def">' + esc(e.definition) + '</p>' : '') +
      '<p class="my-insight">' + esc(e.insight) + '</p>' +
      (e.caveat ? '<p class="fact-caveat"><strong>Note:</strong> ' + esc(e.caveat) + '</p>' : '') +
      '<p class="my-quote">“' + esc(e.quote) + '”</p>' +
      '</article>';
  }

  // ---------- init ----------
  function init() {
    var host = byId('chatSourceSelector');
    if (!host) return;
    renderSelector(host);

    var o = byId('officialPanel');
    if (o) { o.innerHTML = officialMarkup(); wireSearch(); }

    var f = byId('workingSetFacts');
    if (f) {
      try {
        f.innerHTML = factsMarkup();
      } catch (e) {
        console.warn('Chat sources: the curated set could not be rendered:', e);
        f.innerHTML = '';
      }
    }

    // Rendered in its own try/catch: a problem in the snapshot must not take
    // the 29 facts or the selector down with it.
    var my = byId('workingSetMidYear');
    if (my) {
      try {
        my.innerHTML = midYearMarkup();
      } catch (e) {
        console.warn('Chat sources: the mid-year snapshot could not be rendered:', e);
        my.innerHTML = '';
      }
    }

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
