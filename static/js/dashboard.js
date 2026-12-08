// Round 5: a colour from the theme tokens (with a fallback if the stylesheet has none).
function cssToken(name, fallback) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback; }
// ===================== Dashboard: video, live connectors and the map =====================
// Kept in its own file since static/index.html's inline script was already
// large before this dashboard rework. Everything here only runs on the
// Dashboard tab's elements; escapeHtml/fmtCompact are defined in index.html
// and used here since this file loads after that inline script.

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
  return (window.siteTheme ? window.siteTheme() : 'light') === 'light' ? 'voyager' : 'dark_all';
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
      L.circleMarker([p.lat, p.lon], { radius: 4 + 14 * (p.value / maxUnops), color: cssToken('--accent1', '#f59e0b'), fillColor: cssToken('--accent1', '#f59e0b'), fillOpacity: 0.45, weight: 1 })
        .bindPopup(buildPopup(p)).addTo(mapUnopsLayer);
    });
    mapUnopsLayer.addTo(leafletMapInstance);

    mapUnhcrLayer = L.layerGroup();
    const maxUnhcr = Math.max(1, ...d.unhcr.points.map(p => p.value));
    d.unhcr.points.forEach(p => {
      L.circleMarker([p.lat, p.lon], { radius: 4 + 14 * (p.value / maxUnhcr), color: cssToken('--accent2', '#ef4444'), fillColor: cssToken('--accent2', '#ef4444'), fillOpacity: 0.35, weight: 1 })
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
    <div class="video-aspect" id="returnVideoAspect">${videoPreviewButtonHtml()}</div>
    <a class="watch-youtube-link" href="${YT_WATCH_URL}" target="_blank" rel="noopener">Watch on YouTube &#8599;</a>
  `;
}

function renderPeopleReturnedVideo() {
  // One full-width element in chapter 4, under the line "Behind every
  // number is a person." The return figures themselves are in the chapter.
  const el = document.getElementById('returnedVideoGrid');
  el.innerHTML = `<div class="video-card">${videoCardInnerHtml()}</div>`;
  initReturnVideo();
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
// every section after it down with it. See safeChart() in index.html for the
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
// The figures themselves are drawn by dashboard-story.js (the seven
// chapters); this file adds the video, the live connectors and the map.
safeRenderInto('returnedVideoGrid', renderPeopleReturnedVideo, 'UNHCR video');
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
