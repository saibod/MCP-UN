// ===================== The Source Library (round 7, Phase C) =====================
// The Sources tab: the chatbot's report collection (/api/sources, read from
// reports_catalog.json and reports_cache/) plus the data connectors the chat
// really uses. Nothing here is invented:
//   - a report's fields are exactly the catalogue's (title, organisation,
//     document type, publication date, reporting year, cached or not);
//   - the catalogue has no description, country or topic fields, so search
//     matches titles, organisations, document types and years, and says so;
//   - status is what the server does with the source:
//       Cached            the full text is stored on this site's server
//       Fetched on request catalogued; read from the agency's own site when a
//                          question needs it
//       Live              a connector that asks the original service at the
//                          moment of the question
// The page reuses the site's chip, card and modal styles. Motion: none of its
// own (MOTION.md section 22): results appear at once; the detail panel is the
// existing modal.
(function () {
  'use strict';
  var host = document.getElementById('sourceLibraryPage');
  if (!host) return;

  // The connectors the chat uses (main.py: LIVE_API_SOURCES, un_web.py, the
  // weekly Data Commons snapshot in data/datacommons/). Described as they work.
  var CONNECTORS = [
    { title: 'UNHCR Refugee Statistics API', organisation: 'UNHCR', type: 'Data connector', status: 'live', year: '',
      url: 'https://api.unhcr.org/population/v1/',
      about: 'Refugee, asylum, return and demographic statistics, asked from UNHCR’s own API at the moment of the question.' },
    { title: 'UNOPS projects via the IATI Datastore', organisation: 'UNOPS', type: 'Data connector', status: 'live', year: '',
      url: 'https://datastore.iati.cloud/',
      about: 'UNOPS project and spending records as published to the IATI standard, asked from the IATI Datastore when needed.' },
    { title: 'Official UN websites', organisation: 'UN system', type: 'Web search', status: 'live', year: '',
      url: '',
      about: 'When the library and the data connectors do not cover a question, the chat can search and read pages on official UN domains only. Pages found this way are named in the answer.' },
    { title: 'UN Data Commons (weekly snapshot)', organisation: 'UN Statistics Division', type: 'Data snapshot', status: 'cached', year: '',
      url: 'https://unsd-datacommons.gcp.un-icc.cloud/',
      about: 'Selected UN Data Commons indicators, saved on this site’s server once a week. The chat reads the saved copy, so a figure can be up to a week behind the portal.' }
  ];

  var STATUS = {
    cached: { label: 'Cached', why: 'The full text is stored on this site’s server and read from there.' },
    request: { label: 'Fetched on request', why: 'Listed in the catalogue. Its text is read from the agency’s own site when a question needs it; it is not stored here yet.' },
    live: { label: 'Live', why: 'A connector that asks the original service when the question is asked.' }
  };

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function pubYear(d) { var m = /^(\d{4})/.exec(d.published || ''); return m ? m[1] : ''; }
  function fmtDate(p) {
    if (!p) return '';
    var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(p); if (!m) return p;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return (m[3] ? Number(m[3]) + ' ' : '') + (m[2] ? months[Number(m[2]) - 1] + ' ' : '') + m[1];
  }

  var all = [], state = { q: '', org: '', year: '', type: '', status: '' };

  function records(docs) {
    var reports = docs.map(function (d, i) {
      // org is the catalogue's normalised agency (unhcr, unicef, who, unops, unfpa, unep); organisation is the
      // publisher as printed on the document (for example "UNHCR / IOM (R4V)"), shown in the details.
      return { id: 'r' + i, title: d.title, organisation: (d.org || '').toUpperCase(), publisher: d.organisation || '', type: d.publication_type || 'Report',
        published: d.published || '', year: pubYear(d), reporting: d.reporting_year || '', status: d.cached ? 'cached' : 'request',
        cachedAt: d.cached_at || '', url: d.url, landing: d.landing_url || '', hash: d.cached ? d.hash : '', kind: 'report' };
    });
    var conns = CONNECTORS.map(function (c, i) {
      return { id: 'c' + i, title: c.title, organisation: c.organisation, type: c.type, published: '', year: '', reporting: '',
        status: c.status, url: c.url, landing: '', about: c.about, kind: 'connector' };
    });
    // Newest first; undated reports last, then by title.
    reports.sort(function (a, b) { return (b.published || '').localeCompare(a.published || '') || a.title.localeCompare(b.title); });
    return conns.concat(reports);
  }

  function shell(counts) {
    host.innerHTML =
      '<p class="sl-lede">A research library of official UN reports and agency data, bringing together information from UNHCR, UNOPS and other available UN publications.</p>' +
      '<p class="sl-scope" id="slScope">' + esc(counts) + '</p>' +
      '<div class="sl-search" role="search">' +
        '<label class="sr-only" for="slSearch">Search the library</label>' +
        '<svg class="sl-search-ic" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2 17 17"/></svg>' +
        '<input type="search" id="slSearch" placeholder="Search reports, countries, agencies or topics..." autocomplete="off" aria-describedby="slSearchNote">' +
      '</div>' +
      '<p class="sl-note" id="slSearchNote">Search matches titles, agencies, document types and years. The catalogue has no separate country or topic fields, so a country or topic is found when it appears in a title.</p>' +
      '<div class="sl-filters" role="group" aria-label="Filter the library">' +
        select('slOrg', 'Agency', 'org') + select('slYear', 'Publication year', 'year') + select('slType', 'Document type', 'type') + select('slStatus', 'Source status', 'status') +
        '<button type="button" class="chip sl-clear" id="slClear" hidden>Clear filters</button>' +
      '</div>' +
      '<p class="sl-count" id="slCount" role="status" aria-live="polite"></p>' +
      '<ul class="sl-list" id="slList"></ul>' +
      '<div id="slUnavailable"></div>' +
      '<details class="sl-legend"><summary>What Cached, Fetched on request and Live mean</summary><dl>' +
        Object.keys(STATUS).map(function (k) { return '<dt>' + badge(k) + '</dt><dd>' + esc(STATUS[k].why) + '</dd>'; }).join('') +
      '</dl></details>';
  }

  function select(id, label, key) {
    return '<label class="sl-filter"><span class="sl-filter-label">' + esc(label) + '</span><select id="' + id + '" data-key="' + key + '"></select></label>';
  }

  function options(key) {
    var counts = {};
    all.forEach(function (r) {
      var v = key === 'org' ? r.organisation : key === 'year' ? (r.year || (r.kind === 'connector' ? '' : 'Not dated')) : key === 'type' ? r.type : r.status;
      if (!v) return;
      counts[v] = (counts[v] || 0) + 1;
    });
    var keys = Object.keys(counts).sort(function (a, b) {
      if (key === 'year') return (b === 'Not dated') - (a === 'Not dated') || b.localeCompare(a);
      if (key === 'status') return ['cached', 'request', 'live'].indexOf(a) - ['cached', 'request', 'live'].indexOf(b);
      return a.localeCompare(b);
    });
    var allLabel = { org: 'All agencies', year: 'All years', type: 'All types', status: 'Any status' }[key];
    return '<option value="">' + allLabel + '</option>' + keys.map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(key === 'status' ? STATUS[k].label : k) + ' (' + counts[k] + ')</option>';
    }).join('');
  }

  function badge(status) {
    var shape = status === 'cached' ? '<rect x="3" y="3" width="10" height="10" rx="2"/>' : status === 'live' ? '<circle cx="8" cy="8" r="5"/>' : '<path d="M8 2.5 13.5 13h-11z"/>';
    return '<span class="sl-badge sl-' + status + '"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + shape + '</svg>' + esc(STATUS[status].label) + '</span>';
  }

  function matches(r) {
    if (state.org && r.organisation !== state.org) return false;
    if (state.year && (r.year || (r.kind === 'connector' ? '' : 'Not dated')) !== state.year) return false;
    if (state.type && r.type !== state.type) return false;
    if (state.status && r.status !== state.status) return false;
    if (state.q) {
      var hay = (r.title + ' ' + r.organisation + ' ' + r.type + ' ' + r.year + ' ' + r.reporting + ' ' + (r.about || '')).toLowerCase();
      return state.q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; });
    }
    return true;
  }

  function card(r) {
    var meta = [r.organisation, r.type, r.published ? fmtDate(r.published) : (r.kind === 'report' ? 'Date not given' : '')].filter(Boolean).map(esc).join(' · ');
    var link = /^https:\/\//.test(r.url)
      ? '<a class="sl-open" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + (r.kind === 'report' ? 'View original document' : 'Visit the service') + '<span aria-hidden="true"> ↗</span><span class="sr-only"> (opens in a new tab)</span></a>'
      : '';
    return '<li class="sl-card" data-id="' + r.id + '">' +
      '<div class="sl-card-top">' + badge(r.status) + '</div>' +
      '<h3 class="sl-title"><button type="button" class="sl-title-btn" data-id="' + r.id + '" aria-haspopup="dialog">' + esc(r.title) + '</button></h3>' +
      '<p class="sl-meta">' + meta + '</p>' +
      (r.about ? '<p class="sl-desc">' + esc(r.about) + '</p>' : '') +
      '<div class="sl-actions"><button type="button" class="chip sl-details" data-id="' + r.id + '" aria-haspopup="dialog">Details</button>' + link + '</div>' +
      '</li>';
  }

  function render() {
    var list = document.getElementById('slList');
    var shown = all.filter(matches);
    list.innerHTML = shown.length ? shown.map(card).join('') : '<li class="sl-empty">Nothing in the library matches. Try a shorter search or clear the filters.</li>';
    var reports = shown.filter(function (r) { return r.kind === 'report'; }).length;
    document.getElementById('slCount').textContent = shown.length + ' of ' + all.length + ' sources' + (reports !== shown.length ? ' (' + reports + ' reports, ' + (shown.length - reports) + ' data connectors)' : '');
    document.getElementById('slClear').hidden = !(state.q || state.org || state.year || state.type || state.status);
  }

  // ---------- the detail panel: the site's existing modal ----------
  var overlay = null, lastFocus = null;
  function detail(id) {
    var r = all.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    lastFocus = document.activeElement;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'source-lib-overlay sl-detail-overlay';
      overlay.hidden = true;
      overlay.innerHTML = '<div class="source-lib-modal sl-detail" role="dialog" aria-modal="true" aria-labelledby="slDetailTitle">' +
        '<div class="source-lib-head"><h2 class="heading-dotted" id="slDetailTitle"></h2>' +
        '<button type="button" class="source-lib-close" id="slDetailClose" aria-label="Close the document details"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>' +
        '<div class="sl-detail-body" id="slDetailBody"></div></div>';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
      overlay.querySelector('#slDetailClose').addEventListener('click', close);
      overlay.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key !== 'Tab') return;
        var f = overlay.querySelectorAll('button, a[href]'); if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }
    overlay.querySelector('#slDetailTitle').textContent = r.title;
    var rows = [['Organisation', r.organisation], ['Publisher as printed', r.publisher && r.publisher !== r.organisation ? r.publisher : ''], ['Document type', r.type], ['Published', r.published ? fmtDate(r.published) : (r.kind === 'report' ? 'Not given in the catalogue' : '')],
      ['Reporting year', r.reporting], ['Status', STATUS[r.status].label + '. ' + STATUS[r.status].why],
      ['Stored on this site', r.status === 'cached' && r.cachedAt ? fmtDate(r.cachedAt.slice(0, 10)) : ''],
      ['Description', r.about || (r.kind === 'report' ? 'The catalogue has no description for this document. Open the original to read it.' : '')]];
    var urls = (/^https:\/\//.test(r.url) ? '<dt>Original URL</dt><dd><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" class="sl-url">' + esc(r.url) + '</a></dd>' : '') +
      (/^https:\/\//.test(r.landing) ? '<dt>Landing page</dt><dd><a href="' + esc(r.landing) + '" target="_blank" rel="noopener noreferrer" class="sl-url">' + esc(r.landing) + '</a></dd>' : '');
    overlay.querySelector('#slDetailBody').innerHTML = '<p class="sl-detail-badge">' + badge(r.status) + '</p><dl class="sl-dl">' +
      rows.filter(function (x) { return x[1]; }).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + urls + '</dl>' +
      (/^https:\/\//.test(r.url) ? '<p class="sl-detail-open"><a class="cta-primary" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">Open the original<span aria-hidden="true"> ↗</span><span class="sr-only"> (opens in a new tab)</span></a></p>' : '') +
      (r.hash
        ? '<form class="sl-inside" id="slInside"><label for="slInsideQ">Search inside this document</label><div class="sl-inside-row">' +
          '<input type="search" id="slInsideQ" placeholder="A country, a figure, a word…" autocomplete="off"><button type="submit" class="chip">Search</button></div>' +
          '<ul class="sl-excerpts" id="slExcerpts" aria-live="polite"></ul></form>' +
          '<p class="sl-note">Excerpts come from the copy stored on this site. The full document opens on the agency’s own site.</p>'
        : '<p class="sl-note">No preview: this document is not stored here. It opens on the agency’s own site.</p>');
    var form = overlay.querySelector('#slInside');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = overlay.querySelector('#slInsideQ').value.trim(), out = overlay.querySelector('#slExcerpts');
      if (!q) { out.innerHTML = ''; return; }
      out.innerHTML = '<li>Searching…</li>';
      fetch('/api/sources/search?hash=' + encodeURIComponent(r.hash) + '&q=' + encodeURIComponent(q)).then(function (x) { return x.json(); }).then(function (d) {
        var m = (d && d.matches) || [];
        out.innerHTML = m.length ? m.map(function (t) { return '<li>…' + esc(t) + '…</li>'; }).join('') : '<li>No matches in this document.</li>';
      }).catch(function () { out.innerHTML = '<li>The search did not work this time.</li>'; });
    });
    overlay.hidden = false;
    document.body.classList.add('modal-open');
    overlay.querySelector('#slDetailClose').focus();
  }
  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function wire() {
    var search = document.getElementById('slSearch'), t = null;
    search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { state.q = search.value.trim(); render(); }, 120); });
    Array.prototype.forEach.call(host.querySelectorAll('.sl-filters select'), function (s) {
      s.innerHTML = options(s.dataset.key);
      s.addEventListener('change', function () { state[s.dataset.key] = s.value; render(); });
    });
    document.getElementById('slClear').addEventListener('click', function () {
      state = { q: '', org: '', year: '', type: '', status: '' };
      search.value = '';
      Array.prototype.forEach.call(host.querySelectorAll('.sl-filters select'), function (s) { s.value = ''; });
      render(); search.focus();
    });
    host.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.sl-title-btn, .sl-details');
      if (b) detail(b.dataset.id);
    });
  }

  function load() {
    host.innerHTML = '<p class="sl-lede">A research library of official UN reports and agency data, bringing together information from UNHCR, UNOPS and other available UN publications.</p><p class="sl-count" role="status">Loading the library…</p>';
    fetch('/api/sources').then(function (r) { return r.json(); }).then(function (d) {
      var docs = (d && d.documents) || [];
      all = records(docs);
      var orgs = []; docs.forEach(function (x) { var o = (x.org || '').toUpperCase(); if (o && orgs.indexOf(o) < 0) orgs.push(o); });
      var cached = docs.filter(function (x) { return x.cached; }).length;
      shell(docs.length + ' reports from ' + orgs.length + ' UN agencies (' + orgs.join(', ') + '), ' + cached + ' of them cached in full, plus the data connectors the chat uses. Coverage is uneven: most reports are from UNHCR, UNICEF and WHO.');
      wire(); render();
      var un = (d && d.unavailable) || [];
      if (un.length) document.getElementById('slUnavailable').innerHTML = '<details class="sl-legend"><summary>Asked for, but not in the library (' + un.length + ')</summary><ul class="sl-unavail">' +
        un.map(function (u) { return '<li><strong>' + esc(u.title) + '</strong> (' + esc((u.org || '').toUpperCase()) + '). ' + esc(u.reason) + '</li>'; }).join('') + '</ul></details>';
    }).catch(function () {
      host.innerHTML = '<p class="sl-lede">A research library of official UN reports and agency data, bringing together information from UNHCR, UNOPS and other available UN publications.</p><p class="sl-count" role="status">The library could not be loaded right now. Please try again in a moment.</p>';
    });
  }

  // Loaded once, the first time the Sources tab is shown (or at once if it is the first tab).
  var loaded = false;
  function maybeLoad() { if (loaded) return; var p = document.getElementById('tab-sources'); if (p && (p.classList.contains('active') || location.hash === '#sources')) { loaded = true; load(); } }
  new MutationObserver(maybeLoad).observe(document.getElementById('tab-sources'), { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('hashchange', maybeLoad);
  maybeLoad();

  window.SourceLibrary = { open: function () { if (typeof switchTab === 'function') switchTab('sources'); maybeLoad(); }, records: function () { return all.slice(); } };
})();
