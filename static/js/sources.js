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

    if (stats) {
      statusEl.innerHTML = `
        <div class="connector-row">
          <span>UNHCR connector: <strong>${stats.unhcr.status === 'ok' ? 'Connected' : 'Error'}</strong> · reporting period ${reportingPeriodLabel(stats.unhcr.reporting_period)} · ${stats.unhcr.records_returned} records returned</span>
          <span>UNOPS connector: <strong>${stats.unops.status === 'ok' ? 'Connected' : 'Error'}</strong> · reporting period ${reportingPeriodLabel(stats.unops.reporting_period)} · ${stats.unops.records_returned} records returned</span>
        </div>`;
    } else {
      statusEl.textContent = 'Live connector status is unavailable right now.';
    }

    const byOrg = {};
    for (const doc of sources.documents) {
      (byOrg[doc.org] = byOrg[doc.org] || []).push(doc);
    }
    const orgLabels = { unhcr: 'UNHCR reports', unops: 'UNOPS reports' };
    groupsEl.innerHTML = Object.keys(byOrg).sort().map(org => `
      <div class="source-lib-group">
        <h3 class="source-lib-group-title">${orgLabels[org] || org.toUpperCase()}</h3>
        ${byOrg[org].map(sourceCardHtml).join('')}
      </div>
    `).join('') || '<p class="section-note">No documents found in the catalog or cache.</p>';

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
    ? '<span class="source-card-badge cached">Cached</span>'
    : '<span class="source-card-badge catalogued">Catalogued (not yet cached)</span>';
  const searchBlock = doc.cached ? `
    <form class="source-search-row" data-search-hash="${doc.hash}">
      <input type="text" placeholder="Search inside this document…" aria-label="Search inside ${escapeHtml(doc.title)}">
      <button type="submit">Search</button>
    </form>
    <div class="source-search-results" id="results-${doc.hash}"></div>
  ` : '';
  return `
    <div class="source-card">
      <h4 class="source-card-title">${escapeHtml(doc.title)}</h4>
      <div class="source-card-meta">
        <span>${escapeHtml(doc.publication_type)}</span>
        <span>${doc.org.toUpperCase()}</span>
        ${badge}
        ${doc.cached_at ? `<span>Cached ${doc.cached_at.slice(0, 10)}</span>` : ''}
      </div>
      <a class="source-card-link" href="${doc.url}" target="_blank" rel="noopener noreferrer">View source document ↗</a>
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
