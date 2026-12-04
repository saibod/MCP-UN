// ===================== Dashboard: flags, data, charts, sections =====================
// Kept in its own file since static/index.html's inline script was already
// large before this dashboard rework. Everything here only runs on the
// Dashboard tab's elements; escapeHtml/fmtCompact are defined in index.html
// and used here since this file loads after that inline script.

// ---------- Locally bundled SVG flag assets (no emoji, no inline JS blobs) ----------
// Hand authored simplified flags (correct colours/proportions; emblem detail
// simplified for legibility at icon size, e.g. Iran's and Afghanistan's
// central emblems are omitted, Türkiye/Sudan/Syria/Venezuela keep a
// simplified crescent/triangle/stars). Not official flag asset files - see
// the project README for that caveat. Files live under /static/flags/ and
// all share the same viewBox (0 0 3 2), so they render at consistent
// proportions regardless of which one loads. The country name is already
// printed right next to every flag, so the image itself is purely
// decorative - empty alt text, never an announced "Flag".
const FLAG_COUNTRIES = new Set([
  'venezuela', 'ukraine', 'syria', 'afghanistan', 'sudan',
  'colombia', 'germany', 'turkiye', 'uganda', 'iran',
]);
function flagSvg(key) {
  if (!FLAG_COUNTRIES.has(key)) return '';
  return `<span class="country-flag"><img src="/static/flags/${key}.svg" alt="" aria-hidden="true"></span>`;
}

// ---------- Mini SVG visualisations (no chart library needed for these compact ones) ----------
function columnChartHtml(cols) {
  const max = Math.max(...cols.map(c => c.value));
  return `<div class="column-chart">${cols.map(c => `
    <div class="col">
      <div class="col-value">${c.display}</div>
      <div class="bar" style="height:${Math.max(6, (c.value / max) * 100)}%"></div>
      <div class="col-label">${escapeHtml(c.label)}</div>
    </div>`).join('')}</div>`;
}
function nestedBarHtml(totalDisplay, partPct, partLabel, totalLabel) {
  return `<div class="nested-bar-wrap">
    <div class="nested-bar-track"><div class="nested-bar-fill" style="width:${partPct}%">${partPct}%</div></div>
    <div class="nested-bar-caption"><span>${escapeHtml(partLabel)}</span><span>${escapeHtml(totalLabel)} total: ${totalDisplay}</span></div>
  </div>`;
}

// ---------- Country tooltip removed in favour of always-visible cards (Section 7/8) ----------


// ============ SECTION 8/10: UNOPS Key Indicators ============
function renderUnopsKeyIndicators() {
  const el = document.getElementById('unopsKeyIndicators');
  const items = [
    { label: 'Projects delivered', value: '1,100+', behind: 'Two thirds of UNOPS work in 2025 took place in special and fragile situations, where implementation conditions are often most difficult.' },
    { label: 'Countries and territories', value: '130+', behind: 'UNOPS delivery ranged from emergency response and health systems to infrastructure, climate resilience and procurement.' },
    { label: 'Delivery value', value: '$2.7B', behind: 'Procurement projects represented almost 40 per cent of the value of UNOPS delivery in 2025.' },
    { label: 'Paid local work created', value: '26M days', behind: 'Projects created paid work inside local communities rather than treating local participation as an afterthought.' },
    { label: 'Paid work created for women', value: '10M days', behind: 'This represented approximately 38.5 per cent of all paid local work days created through UNOPS projects.' },
    { label: 'Portfolio involving UN collaboration', value: '70%', behind: 'UNOPS often works as an implementation partner, helping other United Nations organisations turn mandates, funding and technical plans into delivery.' },
    { label: 'Partners surveyed who trust UNOPS', value: '87%', behind: 'This is a partner perception measure from the UNOPS global survey (survey feedback, not an independent impact evaluation).' },
    { label: 'Partners who value service quality', value: '84%', behind: 'This reflects the share of surveyed partners who valued the quality of UNOPS services.' },
    { label: 'Partners who see UNOPS driving SDG impact', value: '82%', behind: 'This is the share of surveyed partners who associated UNOPS delivery with progress toward the Sustainable Development Goals.' },
  ];
  el.innerHTML = items.map((i, idx) => `
    <div class="stat-tile">
      <div class="stat-label">${escapeHtml(i.label)}</div>
      <div class="stat-value">${i.value}</div>
      <div class="behind-mini"><strong>Behind the number</strong>${escapeHtml(i.behind)}</div>
    </div>`).join('');
}

// ============ SECTION 9(11): Global expertise, local delivery ============
function renderGlobalLocal() {
  const el = document.getElementById('globalLocalContent');
  el.innerHTML = `
    <div class="dashboard-stats" style="margin-top:1rem;">
      <div class="stat-tile"><div class="stat-label">Total UNOPS procurement 2025</div><div class="stat-value">$1.4B</div></div>
      <div class="stat-tile"><div class="stat-label">Sourced from local suppliers</div><div class="stat-value">$742M</div></div>
      <div class="stat-tile"><div class="stat-label">Share sourced locally</div><div class="stat-value">52.8%</div><div class="stat-sub">Up from 46.2% in 2024</div></div>
    </div>
    <div style="margin:1rem 0;">${nestedBarHtml('$1.4B', 52.8, 'Sourced from local suppliers: $742M', 'Total procurement')}</div>
    <div class="counter-row">
      <div class="counter-pill"><strong>89.5%</strong>infrastructure procurement sourced locally</div>
      <div class="counter-pill"><strong>50.9%</strong>equipment and materials sourced locally</div>
      <div class="counter-pill"><strong>27%</strong>suppliers in capacity development</div>
      <div class="counter-pill"><strong>$30M</strong>contracts to verified women owned businesses</div>
      <div class="counter-pill"><strong>26M days</strong>paid local work created</div>
      <div class="counter-pill"><strong>10M days</strong>paid local work created for women</div>
    </div>
    <div class="behind" style="margin-top:1rem;"><strong>Behind the number</strong>Local procurement grew from 46.2 per cent in 2024 to 52.8 per cent in 2025. UNOPS reports that developing a local supply base can support national economic activity and reduce emissions linked to transportation.</div>
    <div class="methodology-note">A supplier registered locally may still be part of an international company, and some goods may be manufactured elsewhere. Present local procurement as the UNOPS registration based measure, not as a guarantee that every part of the supply chain is domestic.</div>
    <div class="card-source">Source: <a href="https://content.unops.org/publications/Purchase-for-impact-2025_EN.pdf" target="_blank" rel="noopener">UNOPS Purchase for Impact 2025</a></div>
  `;
}

// ============ SECTION 10(12): Featured UNOPS project ============
const FEATURED_PROJECT_STATS = [
  { pv: '$562M', pl: 'Total project funding' },
  { pv: '$143M', pl: 'Latest additional financing' },
  { pv: 'All 34', pl: 'Provinces covered' },
  { pv: '3M+', pl: 'Expected additional reach' },
  { pv: '~32M', pl: 'Paid work days since April 2022' },
  { pv: '1.3M+', pl: 'Vulnerable families supported' },
  { pv: '80,000', pl: 'Women directly employed' },
  { pv: '11,000+', pl: 'Local assets built or rehabilitated' },
  { pv: '15M+', pl: 'People with improved service access' },
  { pv: '182,500', pl: 'Households receiving social grants' },
  { pv: '57%', pl: 'Of those households headed by women' },
  { pv: '18,000', pl: 'Women trained for home based livelihoods' },
];
function renderFeaturedProject() {
  const el = document.getElementById('featuredProjectContent');
  el.innerHTML = `
    <p class="section-sub">The Afghanistan Community Resilience and Livelihoods Project shows how international financing and technical expertise can be delivered through community institutions, local workers and Afghan businesses.</p>
    <div class="project-feature">
      ${FEATURED_PROJECT_STATS.map((s, idx) => `
      <div class="project-stat"><div class="pv">${s.pv}</div><div class="pl">${escapeHtml(s.pl)}</div></div>`).join('')}
    </div>
    <div class="behind"><strong>Behind the number</strong>The project works through community institutions and prioritises local procurement and Afghan private sector construction companies. Its infrastructure includes roads connecting villages to clinics and markets, irrigation channels, water reservoirs and flood protection.</div>
    <div class="card-source">Source: UNOPS, 13 February 2026 (<a href="https://www.unops.org/news-and-stories/news/for-more-jobs-services-and-climate-resilience-across-afghanistan" target="_blank" rel="noopener">Read the full story</a>)</div>
  `;
}

// ============ SECTION 6/7: Top origin / hosting country cards ============
const TOP_ORIGIN = [
  { key: 'venezuela', name: 'Venezuela', value: '6.5M', behind: "Most people stayed within the region. At the end of 2025, 97 per cent of Venezuelans counted by UNHCR as refugees or other people in need of international protection were hosted in Latin America and the Caribbean.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'ukraine', name: 'Ukraine', value: '5.2M', behind: "A fact many people do not see in the headline figure is that UNHCR surveys estimated around 74 per cent of refugees from Ukraine were women and children. Protection across Europe increasingly includes education, employment and longer term inclusion alongside emergency support.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'syria', name: 'Syrian Arab Republic', value: '4.9M', behind: "More than 1.3 million Syrians returned from abroad during 2025. UNHCR also reported damaged infrastructure, limited public services, explosive ordnance and few livelihood opportunities, showing why a return figure needs context.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'afghanistan', name: 'Afghanistan', value: '3.7M', behind: "Four in five Afghan refugees and other people in need of international protection were hosted by Iran and Pakistan. Around 2.9 million Afghans returned during 2025, with most returns described by UNHCR as involuntary in nature.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'sudan', name: 'Sudan', value: '2.8M', behind: "The refugee population originating from Sudan increased by 35 per cent during 2025. Another 9.1 million people remained displaced inside Sudan, making it the world's largest internal displacement crisis.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
];
const TOP_HOSTING = [
  { key: 'colombia', name: 'Colombia', value: '2.8M', behind: "Nearly all were Venezuelans. Since 2021, Colombia has granted temporary protection to more than 1.9 million Venezuelans, supporting access to documentation, services and longer term integration.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'germany', name: 'Germany', value: '2.7M', behind: "Germany's total includes people displaced by several different crises and admitted through different protection pathways. People from Ukraine represent a major part of the population, but not the complete total.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'turkiye', name: 'Türkiye', value: '2.4M', behind: "Türkiye's response has been shaped largely by displacement from Syria, including Syrians living under temporary protection. This is a distinct legal category, showing why definitions matter when comparing host country totals.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'uganda', name: 'Uganda', value: '1.9M', behind: "Uganda's legal framework gives refugees freedom of movement, access to land and the right to work. By August 2025, more than 1 million of the country's 1.93 million refugees were children, while the refugee response was only 25 per cent funded.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
  { key: 'iran', name: 'Islamic Republic of Iran', value: '1.7M', behind: "Iran has hosted refugees, mainly from Afghanistan and Iraq, for more than four decades. Its national operational figures include several documentation categories, which is why they can differ from the comparable population used in the global host country ranking. UNHCR reported that 96 per cent of the broader forcibly displaced population recorded in Iran lived in urban areas rather than government run settlements.", sources: [['UNHCR Global Trends 2025', 'https://www.unhcr.org/global-trends']] },
];

function renderCountryCards(containerId, list) {
  const el = document.getElementById(containerId);
  el.innerHTML = list.map((c, i) => `
    <div class="country-card">
      <div class="country-top">
        ${flagSvg(c.key)}
        <span class="country-name">${escapeHtml(c.name)}</span>
        <span class="rank-tag">#${i + 1}</span>
      </div>
      <div class="country-value">${c.value}</div>
      <div class="behind"><strong>Behind the number</strong>${escapeHtml(c.behind)}</div>
      <div class="country-sources">${c.sources.map(([title, url]) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(title)}</a>`).join('')}</div>
    </div>`).join('');
}

// ============ SECTION 6: Behind the Numbers - Chart.js gallery ============
const CHART_PALETTE = ['#f59e0b', '#ef4444', '#38bdf8', '#a78bfa', '#34d399', '#fb923c', '#818cf8'];
function baseChartOptions(extra) {
  return Object.assign({
    responsive: true,
    plugins: {
      legend: { labels: { color: '#e7e9ee' } },
      tooltip: { enabled: true },
    },
    scales: undefined,
  }, extra || {});
}

function renderVizCard(id, title, period, sourceTitle, sourceUrl, summary) {
  return `<div class="viz-card">
    <h4>${escapeHtml(title)}</h4>
    <div class="viz-period">${escapeHtml(period)}</div>
    <canvas id="${id}"></canvas>
    <div class="viz-summary">${escapeHtml(summary)}</div>
    <div class="viz-source">Source: <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(sourceTitle)}</a></div>
  </div>`;
}

// Chart.js loads from a CDN - if that request fails for any reason (network
// hiccup, ad blocker, corporate firewall, CDN outage), `Chart` is undefined
// and calling `new Chart(...)` throws. An uncaught throw here used to abort
// the whole script, silently preventing every dashboard section rendered
// after this one from ever appearing - country cards, UNOPS indicators, the
// featured project, all gone with no visible error. Each chart now falls
// back to a readable value table with the same figures instead, and never
// takes the rest of the page down with it.
//
// Every chart also gets a visible value table alongside it even when it DID
// render - a screen reader (or a sighted user who doesn't want to hover)
// gets every category and its exact value up front, not just "which
// category was largest".
function applyThemeColorsToConfig(config, c) {
  config.options = config.options || {};
  if (config.options.plugins && config.options.plugins.legend && config.options.plugins.legend.labels) {
    config.options.plugins.legend.labels.color = c.text;
  }
  if (config.options.plugins && config.options.plugins.title) {
    config.options.plugins.title.color = c.text;
  }
  if (config.options.scales) {
    Object.values(config.options.scales).forEach(scale => {
      if (scale && scale.ticks) scale.ticks.color = c.muted;
      if (scale && scale.grid) scale.grid.color = c.border;
    });
  }
}
function safeChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  const labels = (config.data && config.data.labels) || [];
  const datasets = ((config.data && config.data.datasets) || []).map(ds => ({ label: ds.label || 'Value', data: ds.data }));
  const tableHtml = labels.length ? renderValueTable(labels, datasets, '') : '';

  if (typeof Chart === 'undefined') {
    if (canvas) {
      const fallback = document.createElement('div');
      fallback.innerHTML = '<p style="color:var(--muted);font-size:0.8rem;padding:0.25rem 0 0.5rem;">Chart library unavailable right now. The table below has the same figures.</p>' + tableHtml;
      canvas.replaceWith(fallback);
    }
    return null;
  }
  try {
    applyThemeColorsToConfig(config, themeColors());
    const chart = new Chart(canvas, config);
    registerThemeAwareChart(chart);
    if (canvas && tableHtml) canvas.insertAdjacentHTML('afterend', tableHtml);
    return chart;
  } catch (e) {
    console.warn(`Chart "${canvasId}" failed to render:`, e);
    if (canvas) {
      const fallback = document.createElement('div');
      fallback.innerHTML = '<p style="color:var(--muted);font-size:0.8rem;padding:0.25rem 0 0.5rem;">Chart failed to render. The table below has the same figures.</p>' + tableHtml;
      canvas.replaceWith(fallback);
    }
    return null;
  }
}


function renderUnopsBehindNumbers() {
  const grid = document.getElementById('unopsVizGrid');
  grid.innerHTML = [
    renderVizCard('chart7', 'UNOPS global expertise, local delivery', '2025', 'UNOPS Purchase for Impact 2025', 'https://content.unops.org/publications/Purchase-for-impact-2025_EN.pdf', '$742M of $1.4B total procurement (52.8%) was sourced from local suppliers (a subset, not a separate total).'),
    renderVizCard('chart8', 'Paid work created for local communities', '2025', 'UNOPS Annual Report 2025', 'https://www.unops.org/news-and-stories/news/practical-solutions-to-address-immense-needs-unops-annual-report-2025', '38.5% of the 26M paid local work days were created for women (10M of 26M).'),
    renderVizCard('chart9', 'What UNOPS procured in 2025', '2025', 'UNOPS Purchase for Impact 2025', 'https://content.unops.org/publications/Purchase-for-impact-2025_EN.pdf', 'Infrastructure and health led UNOPS procurement spending in millions of United States dollars.'),
  ].join('');

  // Chart 7: funnel is not a native Chart.js type and only makes sense here
  // because local procurement is a strict subset of total procurement - a
  // nested nested-bar visual (already rendered in the Global expertise
  // section above) represents that subset relationship more honestly than
  // forcing an unrelated chart type, so chart7 mirrors it as a horizontal bar.
  safeChart('chart7', {
    type: 'bar',
    data: {
      labels: ['Total procurement', 'Local procurement'],
      datasets: [{ label: 'US$ millions', data: [1400, 742], backgroundColor: ['#3a3d4a', '#f59e0b'] }],
    },
    options: baseChartOptions({ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { color: '#7a7f8f' }, grid: { color: '#22242f' } }, y: { ticks: { color: '#7a7f8f' }, grid: { display: false } } } }),
  });

  safeChart('chart8', {
    type: 'doughnut',
    data: { labels: ['Paid work days for women', 'Other paid local work days'], datasets: [{ data: [10000000, 16000000], backgroundColor: ['#a78bfa', '#3a3d4a'] }] },
    options: baseChartOptions({ plugins: { legend: { position: 'bottom', labels: { color: '#e7e9ee' } } } }),
  });

  safeChart('chart9', {
    type: 'bar',
    data: {
      labels: ['Infrastructure', 'Health', 'Operations & admin', 'Equipment & materials', 'ICT', 'Vehicles', 'Other goods & services'],
      datasets: [{ label: 'US$ millions', data: [426.4, 314.3, 179.6, 154.3, 117.8, 115.6, 96.5], backgroundColor: '#f59e0b' }],
    },
    options: baseChartOptions({ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { color: '#7a7f8f' }, grid: { color: '#22242f' } }, x: { ticks: { color: '#7a7f8f', font: { size: 9 } }, grid: { display: false } } } }),
  });
}

// ============ SECTION 13: Live API Map + connector status ============
// "Reporting period" / "reporting year" is never shown as a real year when
// the underlying query isn't scoped to one (UNOPS's country facet query) -
// this exact wording (no hyphen) replaces the previous "Not year-scoped".
function reportingPeriodLabel(period) {
  return period != null ? String(period) : 'Not scoped by year';
}

async function loadConnectorStatus() {
  const el = document.getElementById('connectorPanel');
  try {
    const r = await fetch('/api/dashboard-stats');
    const d = await r.json();
    el.innerHTML = [renderConnectorCard('UNHCR connector', d.unhcr), renderConnectorCard('UNOPS connector', d.unops)].join('');
  } catch (e) {
    el.innerHTML = [renderConnectorCard('UNHCR connector', null), renderConnectorCard('UNOPS connector', null)].join('');
  }
}
function renderConnectorCard(title, c) {
  if (!c || c.status !== 'ok') {
    return `<div class="connector-card"><h4><span class="connector-dot error"></span>${escapeHtml(title)}</h4>
      <div class="connector-unavailable">This connector is temporarily unavailable. The verified annual report figures above are not affected.</div>
      ${c && c.last_success ? `<div class="connector-row"><span>Last successful response</span><span class="cv">${escapeHtml(c.last_success)}</span></div>` : ''}
      </div>`;
  }
  const filters = Object.entries(c.filters || {}).map(([k, v]) => `${k}=${v}`).join(', ');
  // Exactly the required field set - status, last successful response,
  // reporting period, records returned, records mapped, records excluded by
  // validation, active filters, pagination status. Every value comes
  // straight from the live response, never a hardcoded count.
  return `<div class="connector-card"><h4><span class="connector-dot ok"></span>${escapeHtml(title)}</h4>
    <div class="connector-row"><span>Status</span><span class="cv">Connected</span></div>
    <div class="connector-row"><span>Last successful response</span><span class="cv">${escapeHtml(c.last_success || 'Just now')}</span></div>
    <div class="connector-row"><span>Reporting period</span><span class="cv">${escapeHtml(reportingPeriodLabel(c.reporting_period))}</span></div>
    <div class="connector-row"><span>Records returned</span><span class="cv">${c.records_returned.toLocaleString()}</span></div>
    <div class="connector-row"><span>Records mapped</span><span class="cv">${c.records_mapped.toLocaleString()}</span></div>
    <div class="connector-row"><span>Records excluded by validation</span><span class="cv">${c.records_excluded.toLocaleString()}</span></div>
    <div class="connector-row"><span>Active filters</span><span class="cv">${escapeHtml(filters || 'None')}</span></div>
    <div class="connector-row"><span>Pagination status</span><span class="cv">${c.pagination_complete ? 'Complete' : 'Partial results'}</span></div>
  </div>`;
}

let mapInitialized = false;
let leafletMapInstance = null;
let mapUnhcrLayer = null;
let mapUnopsLayer = null;

// ---------- Basemap: follows the theme ----------
// Dark theme: CARTO Dark Matter. Light theme: CARTO Voyager. With the CARTO
// key (a Fly secret, served by /api/map-config) the tiles use CARTO's keyed
// addresses; without it - locally, in tests, or if the request fails - the
// keyless ones.
let mapTileLayer = null;
let mapCartoKey = '';
const MAP_TILE_OPTIONS = { attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 18 };
function mapStyleForTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'voyager' : 'dark_all';
}
function cartoTileUrl(style) {
  if (mapCartoKey) return `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}.png?key=${encodeURIComponent(mapCartoKey)}`;
  return style === 'dark_all'
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' // the original address
    : `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}.png`;
}

// On a theme switch the other style loads invisibly underneath the page's
// colour fade, then fades in over the theme fade's own duration and easing
// (MOTION.md decision B; --motion-fast under reduced motion, decision E),
// and the old style is removed. Opacity only. If the map is not on screen
// (another tab), it swaps straight away - nobody is watching.
function swapBasemapForTheme() {
  const map = leafletMapInstance;
  if (!map || !mapTileLayer) return; // not built yet: it picks the theme when it is
  const style = mapStyleForTheme();
  if (mapTileLayer.__style === style) return;
  // A quick double switch: drop any style still fading in or out.
  map.eachLayer(l => { if (l instanceof L.TileLayer && l !== mapTileLayer) map.removeLayer(l); });
  const old = mapTileLayer;
  const next = L.tileLayer(cartoTileUrl(style), MAP_TILE_OPTIONS);
  next.__style = style;
  mapTileLayer = next;
  const box = document.getElementById('leafletMap');
  if (!box || !box.offsetParent) { // hidden: swap instantly
    next.addTo(map); map.removeLayer(old); return;
  }
  next.addTo(map);
  const pane = next.getContainer();
  pane.style.opacity = '0';
  let started = false;
  const reveal = () => {
    if (started || mapTileLayer !== next) return;
    started = true;
    const reduce = typeof PREFERS_REDUCED_MOTION !== 'undefined' && PREFERS_REDUCED_MOTION;
    const ms = typeof motionMs === 'function'
      ? (reduce ? motionMs('--motion-fast', 160) : motionMs('--motion-base', 520))
      : (reduce ? 160 : 520);
    const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
    const done = () => { pane.style.opacity = ''; if (map.hasLayer(old)) map.removeLayer(old); };
    try {
      const a = pane.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: ease });
      a.onfinish = done; a.oncancel = done;
    } catch (e) { done(); }
  };
  next.once('load', reveal);
  setTimeout(reveal, 1500); // slow tiles: fade in what has arrived rather than wait forever
}
window.addEventListener('saber-theme-change', swapBasemapForTheme);
let selectedMapCategory = 'refugees';
const CATEGORY_LABELS_FRONTEND = { refugees: 'Refugees', asylum_seekers: 'Asylum seekers', stateless: 'Stateless people' };

function initMapOnce() {
  if (mapInitialized) return;
  mapInitialized = true;
  // If Leaflet itself never loaded there is nothing a data request can do
  // about it, so say so immediately rather than leaving an empty rectangle
  // on screen for however long the map-data round trip takes. loadMap()
  // still runs below for the textual validation summary and connector
  // status, and its own catch writes this same message if it gets further.
  if (typeof L === 'undefined') {
    const mapEl = document.getElementById('leafletMap');
    if (mapEl) mapEl.innerHTML = '<p class="map-unavailable-note">The interactive map is unavailable right now (the mapping library did not load). The figures above are unaffected.</p>';
  }
  loadMap();
  loadConnectorStatus();
  document.querySelectorAll('input[name="mapCategory"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        selectedMapCategory = radio.value;
        loadMap(); // re-fetches and redraws the UNHCR layer for the newly selected category only
      }
    });
  });
}

// Every popup shows exactly what the map correctness requirement asks for:
// country, host/origin/delivery dimension, population category (or "UNOPS
// project delivery records" for the UNOPS layer), value, reporting year (or
// "Not scoped by year"), and a clickable official source link.
function buildPopup(p) {
  const dimensionLabel = p.dimension === 'host' ? 'Hosting country'
    : p.dimension === 'origin' ? 'Country of origin'
    : 'Project delivery country';
  const categoryLabel = p.category_label || 'UNOPS project delivery records';
  return `<b>${escapeHtml(p.name)}</b><br>
    ${escapeHtml(dimensionLabel)}<br>
    ${escapeHtml(categoryLabel)}: ${p.value.toLocaleString()}<br>
    Reporting year: ${escapeHtml(reportingPeriodLabel(p.reporting_year))}<br>
    <a href="${escapeHtml(p.source_url)}" target="_blank" rel="noopener">${escapeHtml(p.source_title)}</a>`;
}

async function loadMap() {
  const noteEl = document.getElementById('mapValidationNote');

  // The data fetch + textual validation summary + legend label are kept
  // independent of Leaflet actually rendering - a Leaflet/tile CDN failure
  // should degrade the visual map, not take the record-count text with it.
  let d;
  try {
    const r = await fetch(`/api/map-data?category=${encodeURIComponent(selectedMapCategory)}`);
    d = await r.json();
  } catch (err) {
    if (noteEl) noteEl.textContent = '';
    document.getElementById('leafletMap').innerHTML = `<p class="map-unavailable-note">Map data unavailable. This connector is temporarily unavailable. The verified annual report figures above are not affected.</p>`;
    return;
  }

  const categoryLabel = d.category_label || CATEGORY_LABELS_FRONTEND[selectedMapCategory] || selectedMapCategory;
  const legendCategoryEl = document.getElementById('mapLegendCategory');
  if (legendCategoryEl) legendCategoryEl.textContent = categoryLabel;

  if (noteEl) {
    noteEl.textContent =
      `UNHCR (${categoryLabel}): ${d.unhcr.records_returned.toLocaleString()} records returned, ` +
      `${d.unhcr.records_mapped.toLocaleString()} mapped, ${d.unhcr.records_excluded.toLocaleString()} excluded by validation. ` +
      `UNOPS: ${d.unops.records_returned.toLocaleString()} records returned, ${d.unops.records_mapped.toLocaleString()} mapped, ` +
      `${d.unops.records_excluded.toLocaleString()} excluded by validation.`;
  }

  try {
    if (!leafletMapInstance) {
      // MOTION.md section 8: under reduced motion the map zooms and fades
      // instantly. Otherwise Leaflet keeps its own 250ms zoom - its code
      // waits exactly that long for the zoom to finish, so it is not retimed.
      const reduceMapMotion = typeof PREFERS_REDUCED_MOTION !== 'undefined' && PREFERS_REDUCED_MOTION;
      leafletMapInstance = L.map('leafletMap', {
        worldCopyJump: true,
        zoomAnimation: !reduceMapMotion,
        fadeAnimation: !reduceMapMotion,
        markerZoomAnimation: !reduceMapMotion,
      }).setView([15, 10], 2);
      // The basemap for the current theme (see mapStyleForTheme above).
      const map = leafletMapInstance;
      fetch('/api/map-config').then(r => r.json()).catch(() => ({})).then(cfg => {
        if (leafletMapInstance !== map) return; // rebuilt meanwhile
        mapCartoKey = (cfg && cfg.carto_key) || '';
        const style = mapStyleForTheme();
        mapTileLayer = L.tileLayer(cartoTileUrl(style), MAP_TILE_OPTIONS).addTo(map);
        mapTileLayer.__style = style;
      });
      setTimeout(() => leafletMapInstance.invalidateSize(), 50);
    }
    if (mapUnhcrLayer) leafletMapInstance.removeLayer(mapUnhcrLayer);
    if (mapUnopsLayer) leafletMapInstance.removeLayer(mapUnopsLayer);

    mapUnopsLayer = L.layerGroup();
    const maxUnops = Math.max(1, ...d.unops.points.map(p => p.value));
    d.unops.points.forEach(p => {
      L.circleMarker([p.lat, p.lon], { radius: 4 + 14 * (p.value / maxUnops), color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.45, weight: 1 })
        .bindPopup(buildPopup(p)).addTo(mapUnopsLayer);
    });
    mapUnopsLayer.addTo(leafletMapInstance);

    mapUnhcrLayer = L.layerGroup();
    const maxUnhcr = Math.max(1, ...d.unhcr.points.map(p => p.value));
    d.unhcr.points.forEach(p => {
      L.circleMarker([p.lat, p.lon], { radius: 4 + 14 * (p.value / maxUnhcr), color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.35, weight: 1 })
        .bindPopup(buildPopup(p)).addTo(mapUnhcrLayer);
    });
    mapUnhcrLayer.addTo(leafletMapInstance);
    // Batch 6e: the markers fade in when the map is seen (dashboard-motion.js).
    if (typeof revealMapLayers === 'function') revealMapLayers([mapUnopsLayer, mapUnhcrLayer]);
  } catch (err) {
    // Reset so a later retry (e.g. switching category again) rebuilds the
    // map fresh instead of operating on a Leaflet instance whose container
    // was just replaced below. The textual summary above is unaffected.
    leafletMapInstance = null; mapUnhcrLayer = null; mapUnopsLayer = null; mapTileLayer = null;
    document.getElementById('leafletMap').innerHTML = `<p class="map-unavailable-note">The interactive map is unavailable right now (the mapping library did not load). The figures above are unaffected.</p>`;
  }
}

// ============ People returned + UNHCR video row ============
// Uses the shared twelve-column .dash-grid (span-4 summary / span-8 video).
// If the video component genuinely can't be built, the summary card takes
// the full row (span-12) and reorganizes internally into three areas
// instead of being left alone as a narrow four-column tower - see
// renderPeopleReturnedVideo's try/catch below. The longer methodology,
// pathways and source explanation live in the "Behind the return figures"
// twelve-column expandable panel beneath the row, not stacked into the
// narrow summary card itself.
const YT_VIDEO_ID = '_7UFe9XAdHo';
const YT_VIDEO_TITLE = 'The Refugee Convention saved my life, Wenyen Gabriel';
const YT_WATCH_URL = `https://www.youtube.com/watch?v=${YT_VIDEO_ID}`;
const YT_RELEVANCE_TEXT = "Behind every return, registration or displacement total is a person whose life cannot be reduced to a dashboard card.";
const RETURN_SPLIT_COLS = [
  { label: 'IDP returns', value: 10308567, display: '10.3M' },
  { label: 'Refugee returns', value: 4362272, display: '4.36M' },
];

function returnedSummaryInnerHtml() {
  return `
    <div class="stat-label">People who returned in 2025</div>
    <div class="big-number" data-countup="14.7" data-countup-stagger="0">14.7M</div>
    <div class="definition">Refugees and internally displaced people who returned to their countries or areas of origin during 2025.</div>
    <div class="returned-split-compact">
      <div><strong>10.3M</strong>IDP returns</div>
      <div><strong>4.36M</strong>Refugee returns</div>
    </div>
    <button type="button" class="returned-detail-btn" onclick="openExpandableAndFocus('returnedDetail')">See the full breakdown</button>
  `;
}
function videoPreviewButtonHtml() {
  return `<button class="video-play-fallback" id="returnVideoPlayBtn" type="button" aria-label="Play video: ${escapeHtml(YT_VIDEO_TITLE)}">
    <span class="play-icon" aria-hidden="true">&#9654;</span> Play video
  </button>`;
}
// Title, relevance sentence, official-source badge and "Watch on YouTube"
// link all live OUTSIDE the swappable #returnVideoAspect box, so an embed
// failure (blocked, unavailable, refused) only ever affects that one inner
// box - never the surrounding card - and the column is never left empty.
function videoCardInnerHtml() {
  return `
    <span class="video-badge">Official UNHCR video</span>
    <h3>${escapeHtml(YT_VIDEO_TITLE)}</h3>
    <p class="video-relevance">${escapeHtml(YT_RELEVANCE_TEXT)}</p>
    <div class="video-aspect" id="returnVideoAspect">${videoPreviewButtonHtml()}</div>
    <a class="watch-youtube-link" href="${YT_WATCH_URL}" target="_blank" rel="noopener">Watch on YouTube &#8599;</a>
  `;
}
function returnedFullWidthFallbackHtml() {
  return `<div class="returned-full-grid">
    <div class="rf-headline">
      <div class="stat-label">People who returned in 2025</div>
      <div class="big-number" data-countup="14.7" data-countup-stagger="0">14.7M</div>
      <div class="definition">Refugees and internally displaced people who returned to their countries or areas of origin during 2025.</div>
    </div>
    <div class="rf-chart">${columnChartHtml(RETURN_SPLIT_COLS)}</div>
    <div class="rf-pathways">
      <div class="counter-row">
        <div class="counter-pill"><strong>81,766</strong>resettled or sponsored</div>
        <div class="counter-pill"><strong>93,296</strong>naturalised or permanent residency</div>
      </div>
      <button type="button" class="returned-detail-btn" onclick="openExpandableAndFocus('returnedDetail')">See sources and methodology</button>
    </div>
  </div>`;
}
function returnedDetailPanelHtml() {
  return `
    <p class="section-sub">Returns increased by 49 per cent from 2024. UNHCR cautions that many returns took place under adverse circumstances or in extremely fragile contexts, with limited services, damaged infrastructure and restricted livelihood opportunities.</p>
    <div class="card-viz">${columnChartHtml(RETURN_SPLIT_COLS)}</div>
    <h3 style="margin-top:1.25rem;font-size:1rem;">Other 2025 durable-solution pathways</h3>
    <p class="section-sub">Return, resettlement and naturalisation are different outcomes and are never added into the 14.7 million return figure above.</p>
    <div class="counter-row">
      <div class="counter-pill"><strong>81,766</strong>resettled or sponsored</div>
      <div class="counter-pill"><strong>93,296</strong>naturalised or permanent residency</div>
    </div>
    <div class="methodology-note">Nearly 4.4 million refugees returned to their countries of origin in 2025 - the second highest figure recorded since UNHCR began reporting return statistics in 1965. Separately, 81,766 people were resettled or admitted through sponsorship pathways, and 93,296 were naturalised or granted permanent residency. Return, resettlement and naturalisation are four distinct outcomes, not different names for the same thing - and not all 14.7 million people who returned were refugees: 10.3 million were internally displaced people returning within their own country, and 4.36 million were refugees returning across a border.</div>
    <div class="card-source">Source: UNHCR Global Trends 2025, reporting period 2025 (<a href="https://www.unhcr.org/global-trends" target="_blank" rel="noopener">unhcr.org/global-trends</a>)</div>
  `;
}

function renderPeopleReturnedVideo() {
  const el = document.getElementById('returnedVideoGrid');
  const detailEl = document.getElementById('returnedDetailContent');
  if (detailEl) detailEl.innerHTML = returnedDetailPanelHtml();

  let videoHtml = null;
  try {
    videoHtml = videoCardInnerHtml();
  } catch (e) {
    console.warn('Video card failed to build, returned card expands to full width:', e);
  }

  el.innerHTML = videoHtml
    ? `<div class="returned-card span-4">${returnedSummaryInnerHtml()}</div>
       <div class="video-card span-8">${videoHtml}</div>`
    : `<div class="returned-card full-width span-12">${returnedFullWidthFallbackHtml()}</div>`;

  if (videoHtml) initReturnVideo();
}
function buildYoutubeIframe(autoplay) {
  const params = new URLSearchParams({ rel: '0' });
  if (autoplay) { params.set('autoplay', '1'); params.set('mute', '1'); }
  return `<iframe id="returnVideoIframe" src="https://www.youtube-nocookie.com/embed/${YT_VIDEO_ID}?${params.toString()}" title="${escapeHtml(YT_VIDEO_TITLE)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
}
// A silently blocked embed (X-Frame-Options/CSP) isn't reliably detectable
// from JS - the title/relevance/badge/link around the aspect box stay
// visible regardless. A genuine network-level failure IS detectable via the
// iframe's error event, and reverts the aspect box back to the preview
// button + external link rather than leaving a blank box.
function revertToVideoPreview() {
  const wrap = document.getElementById('returnVideoAspect');
  if (!wrap) return;
  wrap.dataset.loaded = '';
  wrap.innerHTML = videoPreviewButtonHtml();
  const playBtn = document.getElementById('returnVideoPlayBtn');
  if (playBtn) playBtn.addEventListener('click', () => loadReturnVideoNow(false));
}
function loadReturnVideoNow(autoplay) {
  const wrap = document.getElementById('returnVideoAspect');
  if (!wrap || wrap.dataset.loaded) return;
  wrap.dataset.loaded = '1';
  wrap.innerHTML = buildYoutubeIframe(autoplay);
  const iframe = document.getElementById('returnVideoIframe');
  if (iframe) iframe.addEventListener('error', revertToVideoPreview, { once: true });
}
function initReturnVideo() {
  const playBtn = document.getElementById('returnVideoPlayBtn');
  if (playBtn) playBtn.addEventListener('click', () => loadReturnVideoNow(false));

  // Desktop: muted autoplay once the row enters the viewport (never loads
  // the embed before that point). Mobile keeps the play-button fallback -
  // browsers routinely block autoplay there anyway, and that is the normal
  // tap-to-play path, not an error state.
  const isDesktop = window.matchMedia('(min-width: 901px)').matches;
  if (!isDesktop) return;
  const wrap = document.getElementById('returnVideoAspect');
  if (!wrap || typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { loadReturnVideoNow(true); observer.disconnect(); }
    });
  }, { threshold: 0.4 });
  observer.observe(wrap);
}

// ============ Estimated people reading now (Dashboard surface) ============
// Reuses the exact same anonymous session/heartbeat system as Chat's
// "Estimated people asking now" - same session id, same 5 minute window,
// no random numbers - but reported under a separate surface identifier so
// the two counts reflect activity on their own tab rather than being
// conflated into one number.
async function loadDashboardActiveEstimate() {
  const el = document.getElementById('dashActiveBadgeText');
  if (!el) return;
  try {
    const r = await fetch(`/api/active-estimate?surface=dashboard&session_id=${encodeURIComponent(typeof SESSION_ID !== 'undefined' ? SESSION_ID : '')}`);
    const d = await r.json();
    if (!d.available) { el.textContent = 'Live estimate unavailable'; return; }
    el.textContent = `Estimated people reading now: ${d.count}`;
  } catch (e) {
    el.textContent = 'Live estimate unavailable';
  }
}

// ============ Init ============
// Each section renders independently - one section throwing (a bad value, a
// missing element, a third-party library that didn't load) no longer takes
// every section after it down with it. See safeChart() above for the
// specific Chart.js case this was built to catch.
//
// safeRenderInto goes one step further than a bare try/catch: after a
// renderer runs, it confirms the target container actually ended up with
// visible content. A renderer that throws AFTER building part of a
// template literal (or one that succeeds but produces an empty string for
// some reason) used to leave that container exactly as it was before -
// which, on first load, means completely empty with no visible
// explanation. Both cases now get the same compact, accessible "couldn't
// be shown" note instead of a silent gap - never a fabricated number,
// never a blank rectangle.
function dashboardSectionFallbackHtml(label) {
  return `<div class="dash-section-error" role="note">This ${escapeHtml(label)} could not be shown right now. The verified figures elsewhere on this page are not affected - try reloading, or use "Browse sources" for the underlying report.</div>`;
}
function hasMeaningfulContent(el) {
  return !!el && !!el.textContent && el.textContent.trim().length > 0;
}
function safeRenderInto(containerId, fn, label) {
  const el = document.getElementById(containerId);
  try {
    fn();
  } catch (e) {
    console.warn(`Dashboard section "${label}" (#${containerId}) failed to render:`, e && e.stack ? e.stack : e);
    if (el) el.innerHTML = dashboardSectionFallbackHtml(label);
    return;
  }
  if (el && !hasMeaningfulContent(el)) {
    console.warn(`Dashboard section "${label}" (#${containerId}) rendered no visible content.`);
    el.innerHTML = dashboardSectionFallbackHtml(label);
  }
}
safeRenderInto('topOriginGrid', () => renderCountryCards('topOriginGrid', TOP_ORIGIN), 'top countries of origin');
safeRenderInto('topHostingGrid', () => renderCountryCards('topHostingGrid', TOP_HOSTING), 'top hosting countries');
safeRenderInto('returnedVideoGrid', renderPeopleReturnedVideo, 'people returned and the UNHCR video');
safeRenderInto('unopsKeyIndicators', renderUnopsKeyIndicators, 'UNOPS key indicators');
safeRenderInto('unopsVizGrid', renderUnopsBehindNumbers, 'UNOPS Behind the Numbers charts');
safeRenderInto('globalLocalContent', renderGlobalLocal, 'global expertise, local delivery information');
safeRenderInto('featuredProjectContent', renderFeaturedProject, 'featured UNOPS project information');
loadDashboardActiveEstimate();
setInterval(loadDashboardActiveEstimate, 60000);

// Every Dashboard section above has now rendered (successfully or with an
// honest fallback) with plain, ordinary, already-final text - this script
// has zero dependency on any animation system. static/js/dashboard-motion.js
// is an entirely optional, separately loaded enhancement: it listens for
// this signal and progressively enhances designated headline numbers and
// cards. If that file never loads, throws while loading, is blocked by an
// extension, or fails for any other reason, every value above is already
// fully visible - nothing past this point can make Dashboard content
// disappear. window.__dashboardRendered is set (in addition to the event)
// so a motion script that finishes loading AFTER this line still runs
// immediately instead of missing the event.
window.__dashboardRendered = true;
document.dispatchEvent(new CustomEvent('dashboard:rendered'));

// Dashboard is the default landing tab, so on a fresh page load its panel
// is already active before this script (which defines initMapOnce) has
// even loaded - index.html's own startup call skips calling it for exactly
// that reason (see the typeof guard in switchTab). This picks it up as
// soon as it's actually possible to, without requiring the visitor to
// leave Dashboard and come back.
if (document.getElementById('tab-dashboard').classList.contains('active')) {
  initMapOnce();
}
