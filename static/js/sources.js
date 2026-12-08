// ===================== Source Library (Browse sources) =====================
// Everything rendered here comes straight from /api/sources (real catalog +
// real cached report files on disk) and /api/dashboard-stats (the same
// live connector status already shown on the dashboard's map panel - reused,
// not duplicated). Nothing here is a placeholder: a document only appears
// under a category because it has a real catalog entry or a real cached
// file, and the "not available" list only ever contains documents that were
// referenced somewhere but genuinely do not exist in this repository -
// listed honestly with a reason, never fabricated as if they were real.

let sourceLibLastFocused = null;
let sourceLibDataLoaded = false;

function sourceLibTrapKeydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeSourceLibrary(); return; }
  if (e.key !== 'Tab') return;
  const modal = document.getElementById('sourceLibModal');
  const focusables = modal.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])');
  if (!focusables.length) return;
  const first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

async function openSourceLibrary(triggerEl) {
  sourceLibLastFocused = triggerEl || document.activeElement;
  const overlay = document.getElementById('sourceLibOverlay');
  overlay.hidden = false;
  document.addEventListener('keydown', sourceLibTrapKeydown);
  document.getElementById('sourceLibClose').focus();
  if (!sourceLibDataLoaded) {
    await loadSourceLibrary();
    sourceLibDataLoaded = true;
  }
}

function closeSourceLibrary() {
  const overlay = document.getElementById('sourceLibOverlay');
  overlay.hidden = true;
  document.removeEventListener('keydown', sourceLibTrapKeydown);
  if (sourceLibLastFocused && typeof sourceLibLastFocused.focus === 'function') sourceLibLastFocused.focus();
}

// ---------- "How does this work?" (Chat): the same kind of window ----------
let howLastFocused = null;
function howTrapKeydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeHowItWorks(); return; }
  if (e.key === 'Tab') { e.preventDefault(); document.getElementById('howClose').focus(); } // one control inside
}
function openHowItWorks(triggerEl) {
  howLastFocused = triggerEl || document.activeElement;
  document.getElementById('howOverlay').hidden = false;
  document.addEventListener('keydown', howTrapKeydown);
  document.getElementById('howClose').focus();
}
function closeHowItWorks() {
  document.getElementById('howOverlay').hidden = true;
  document.removeEventListener('keydown', howTrapKeydown);
  if (howLastFocused && typeof howLastFocused.focus === 'function') howLastFocused.focus();
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('sourceLibClose').addEventListener('click', closeSourceLibrary);
  const how = document.getElementById('howOverlay');
  if (how) {
    document.getElementById('howClose').addEventListener('click', closeHowItWorks);
    how.addEventListener('click', (e) => { if (e.target.id === 'howOverlay') closeHowItWorks(); });
  }
  document.getElementById('sourceLibOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'sourceLibOverlay') closeSourceLibrary();
  });
});

async function loadSourceLibrary() {
  const statusEl = document.getElementById('sourceLibStatus');
  const groupsEl = document.getElementById('sourceLibGroups');
  const unavailEl = document.getElementById('sourceLibUnavailable');
  try {
    const [sourcesRes, statsRes] = await Promise.all([
      fetch('/api/sources'),
      fetch('/api/dashboard-stats'),
    ]);
    if (!sourcesRes.ok) throw new Error('sources request failed');
    const sources = await sourcesRes.json();
    const stats = statsRes.ok ? await statsRes.json() : null;

    // Round 3, step 11: the live connectors as two status boxes, then every
    // report as a box in a grid grouped by organisation, with a search field
    // and organisation chips. Nothing new is stated: the same facts and links.
    const conn = (name, c) => {
      const ok = c && c.status === 'ok';
      return `<div class="source-conn"><span class="source-chip ${ok ? 'live' : 'off'}">${ok ? 'Live' : 'Offline'}</span>
        <span>${name} connector: <strong>${ok ? 'Connected' : 'Error'}</strong>${c ? ` · reporting period ${reportingPeriodLabel(c.reporting_period)} · ${c.records_returned} records returned` : ''}</span></div>`;
    };
    if (stats) {
      statusEl.innerHTML = `<div class="connector-row source-conn-row">${conn('UNHCR', stats.unhcr)}${conn('UNOPS', stats.unops)}</div>`;
    } else {
      statusEl.textContent = 'Live connector status is unavailable right now.';
    }

    const ORDER = ['unhcr', 'unicef', 'who', 'wfp', 'unep', 'unfpa', 'unops', 'ocha', 'un'];
    const byOrg = {};
    for (const doc of sources.documents) {
      (byOrg[doc.org] = byOrg[doc.org] || []).push(doc);
    }
    const orgs = Object.keys(byOrg).sort((a, b) => ((ORDER.indexOf(a) + 99) % 99) - ((ORDER.indexOf(b) + 99) % 99) || a.localeCompare(b));
    const chips = `<div class="source-lib-tools"><label class="source-lib-search"><span class="sr-only">Search the source library</span>
        <input type="search" id="sourceLibSearch" placeholder="Search reports…"></label>
      <div class="source-lib-chips" role="group" aria-label="Filter by organisation">
        <button type="button" class="source-lib-chip" data-org="" aria-pressed="true">All</button>
        ${orgs.map(o => `<button type="button" class="source-lib-chip" data-org="${o}" aria-pressed="false">${o.toUpperCase()} <span class="source-lib-n">${byOrg[o].length}</span></button>`).join('')}
      </div><p class="source-lib-count" id="sourceLibCount" aria-live="polite"></p></div>`;
    groupsEl.innerHTML = orgs.length ? chips + orgs.map(org => `
      <section class="source-lib-group" data-org="${org}">
        <h3 class="source-lib-group-title">${org.toUpperCase()} reports</h3>
        <div class="source-lib-grid">${byOrg[org].map(sourceCardHtml).join('')}</div>
      </section>
    `).join('') : '<p class="section-note">No documents found in the catalog or cache.</p>';
    const filt = { org: '', q: '' };
    const apply = () => {
      let shown = 0;
      groupsEl.querySelectorAll('.source-lib-group').forEach(g => {
        let n = 0;
        g.querySelectorAll('.source-card').forEach(c => {
          const ok = (!filt.org || g.dataset.org === filt.org) && (!filt.q || c.dataset.text.includes(filt.q));
          c.hidden = !ok; if (ok) n++;
        });
        g.hidden = n === 0; shown += n;
      });
      const cnt = document.getElementById('sourceLibCount');
      if (cnt) cnt.textContent = `${shown} of ${sources.documents.length} documents`;
    };
    groupsEl.querySelectorAll('.source-lib-chip').forEach(b => b.addEventListener('click', () => {
      filt.org = b.dataset.org;
      groupsEl.querySelectorAll('.source-lib-chip').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      apply();
    }));
    const search = document.getElementById('sourceLibSearch');
    if (search) search.addEventListener('input', () => { filt.q = search.value.trim().toLowerCase(); apply(); });
    apply();

    unavailEl.innerHTML = sources.unavailable.length ? `
      <h3>Not available in this repository</h3>
      <ul>
        ${sources.unavailable.map(u => `<li><strong>${escapeHtml(u.title)}</strong> (${u.org.toUpperCase()}) — ${escapeHtml(u.reason)}</li>`).join('')}
      </ul>
    ` : '';

    groupsEl.querySelectorAll('[data-search-hash]').forEach(form => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const hash = form.getAttribute('data-search-hash');
        const input = form.querySelector('input');
        searchInSource(hash, input.value, form.nextElementSibling);
      });
    });
  } catch (err) {
    statusEl.textContent = 'Could not load the source library right now.';
    groupsEl.innerHTML = '';
  }
}

function sourceCardHtml(doc) {
  const badge = doc.cached
    ? '<span class="source-card-badge cached">Cached · read in full</span>'
    : '<span class="source-card-badge catalogued">Catalogued (not yet cached)</span>';
  const searchBlock = doc.cached ? `
    <form class="source-search-row" data-search-hash="${doc.hash}">
      <input type="text" placeholder="Search inside this document…" aria-label="Search inside ${escapeHtml(doc.title)}">
      <button type="submit">Search</button>
    </form>
    <div class="source-search-results" id="results-${doc.hash}"></div>
  ` : '';
  const date = doc.published || (doc.cached_at ? doc.cached_at.slice(0, 10) : '');
  return `
    <div class="source-card" data-text="${escapeHtml((doc.org + ' ' + doc.title + ' ' + (doc.publication_type || '')).toLowerCase())}">
      <div class="source-card-meta">
        <span>${escapeHtml(date || 'Date not stated')}</span>
        ${badge}
      </div>
      <h4 class="source-card-title">${escapeHtml(doc.title)}</h4>
      <div class="source-card-meta">
        <span>${escapeHtml(doc.publication_type)}</span>
        <span>${doc.org.toUpperCase()}</span>
        ${doc.cached_at ? `<span>Cached ${doc.cached_at.slice(0, 10)}</span>` : ''}
      </div>
      <a class="source-card-link" href="${doc.url}" target="_blank" rel="noopener noreferrer">Open ↗</a>
      ${searchBlock}
    </div>
  `;
}

async function searchInSource(hash, query, resultsEl) {
  if (!resultsEl) resultsEl = document.getElementById('results-' + hash);
  if (!query || !query.trim()) { resultsEl.innerHTML = ''; return; }
  resultsEl.textContent = 'Searching…';
  try {
    const r = await fetch(`/api/sources/search?hash=${encodeURIComponent(hash)}&q=${encodeURIComponent(query)}`);
    const data = await r.json();
    resultsEl.innerHTML = data.matches.length
      ? data.matches.map(m => `<div class="match">…${escapeHtml(m)}…</div>`).join('')
      : '<div class="match">No matches found in this document.</div>';
  } catch (err) {
    resultsEl.textContent = 'Search failed.';
  }
}
