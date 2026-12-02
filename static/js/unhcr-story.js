// ===================== UNHCR data story =====================
// Renders the Dashboard's UNHCR area as one evidence-led narrative instead
// of a wall of independent statistic cards. Reads every figure from
// window.UNHCR_GLOBAL_TRENDS (static/js/unhcr-data.js), which carries the
// provenance for each value, and renders nothing it cannot source.
//
// Charts here are hand-written SVG rather than Chart.js. The three forms
// used (aligned columns, a cumulative definition ladder, and a 100-unit
// composition field) are simple enough that a charting library adds a CDN
// dependency and a failure mode without adding accuracy - and the Dashboard
// already has to survive that CDN being blocked. Each chart also emits the
// same .chart-value-table markup the Chart.js sections use, so exact values
// are always readable as text, by eye and by screen reader, whether or not
// any drawing succeeded.
//
// Design reference: Lieflat Charts (github.com/larashero3-dotcom/lieflat-charts,
// PolyForm Noncommercial 1.0.0). No code was copied from it. What was
// adapted is design reasoning, reimplemented from scratch here: the
// conclusion-title / measure-subtitle / figure / source-line block order,
// borderless blocks separated by whitespace rather than boxes, lightness
// used to carry emphasis instead of assorted hues, and one conclusion per
// chart. See the completion notes for the ideas deliberately rejected.

(function () {
  'use strict';

  var DATA = window.UNHCR_GLOBAL_TRENDS;
  var YEARS = [2023, 2024, 2025];

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // ---------- provenance helpers ----------
  function reportFor(year) {
    return (DATA.reports || []).filter(function (r) { return r.reporting_year === year; })[0] || null;
  }
  function valueFor(series, year) {
    return (series.values || {})[String(year)] || { derivation: 'unavailable', reason: 'no_verified_source' };
  }
  function isAvailable(v) { return v && v.derivation !== 'unavailable' && typeof v.value === 'number'; }

  // Derivation is shown next to every figure so a calculated value is never
  // mistaken for one UNHCR printed. Kept to one short word plus a title
  // attribute carrying the formula or the quoted sentence it came from.
  function derivationTag(v) {
    if (!isAvailable(v)) return '';
    if (v.derivation === 'reported') {
      return '<span class="us-tag us-tag-reported" title="' + esc(v.source_quote || '') + '">Reported</span>';
    }
    var detail = 'Calculated by this project as ' + (v.formula || '') +
      (v.source_quote ? ', from: "' + v.source_quote + '"' : '');
    return '<span class="us-tag us-tag-calc" title="' + esc(detail) + '">Calculated</span>';
  }

  // Absolute change is only shown between two years that both have a value.
  // Percentage change is only shown when neither value is flagged
  // approximate, because a percentage computed from a rounded or derived
  // base would imply a precision the source does not support.
  function changeBetween(series, fromYear, toYear) {
    var a = valueFor(series, fromYear), b = valueFor(series, toYear);
    if (!isAvailable(a) || !isAvailable(b)) return null;
    var abs = b.value - a.value;
    var approximate = !!(a.approximate || b.approximate);
    var out = { abs: abs, approximate: approximate, pct: null };
    if (!approximate && a.value !== 0) out.pct = (abs / a.value) * 100;
    return out;
  }
  function fmtMillions(n) {
    var m = Math.abs(n) / 1000000;
    if (m >= 1) return (Math.round(m * 10) / 10) + 'M';
    return Math.abs(n).toLocaleString();
  }
  function fmtChange(c) {
    if (!c) return '';
    var sign = c.abs > 0 ? '+' : c.abs < 0 ? '−' : '';
    var txt = sign + fmtMillions(c.abs);
    if (c.pct !== null) txt += ' (' + (c.pct > 0 ? '+' : '−') + (Math.round(Math.abs(c.pct) * 10) / 10) + '%)';
    else if (c.approximate) txt += ' (approximate)';
    return txt;
  }

  function sourceLine(year, extra) {
    var r = reportFor(year);
    if (!r) return '';
    var bits = [r.title];
    if (r.publication_date) bits.push('published ' + (r.publication_date_precision === 'month' ? monthName(r.publication_date) : r.publication_date));
    if (extra) bits.push(extra);
    return '<p class="us-src">' + esc(bits.join(' · ')) +
      ' · <a href="' + esc(r.landing_url || r.url) + '" target="_blank" rel="noopener">unhcr.org</a></p>';
  }
  function monthName(ym) {
    var parts = String(ym).split('-');
    var names = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December'];
    var i = parseInt(parts[1], 10) - 1;
    return (names[i] || '') + ' ' + parts[0];
  }

  // ---------- accessible value table (mirrors the Chart.js sections') ----------
  // Wrapped in <details> rather than always open: unlike a canvas chart,
  // every SVG here already prints its exact values as text beside the mark,
  // so the table is a fallback and a keyboard-reachable exact-value view,
  // not the only way to read the figures. It stays in the DOM either way.
  function valueTable(caption, headers, rows) {
    return '<details class="us-table-wrap"><summary>Exact values as a table</summary>' +
      valueTableInner(caption, headers, rows) + '</details>';
  }
  function valueTableInner(caption, headers, rows) {
    return '<table class="chart-value-table"><caption>' + esc(caption) + '</caption><thead><tr>' +
      headers.map(function (h, i) {
        return '<th scope="col"' + (i === 0 ? '' : ' class="num"') + '>' + esc(h) + '</th>';
      }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) {
          return i === 0 ? '<th scope="row">' + esc(c) + '</th>' : '<td class="num">' + esc(c) + '</td>';
        }).join('') + '</tr>';
      }).join('') +
      '</tbody></table>';
  }

  // ---------- SVG primitives ----------
  // Bars start at zero and share one scale across every year so a year
  // change never rescales the axis. Focus changes emphasis only.
  function alignedColumns(series, focusYear) {
    var vals = YEARS.map(function (y) { return valueFor(series, y); });
    var max = Math.max.apply(null, vals.map(function (v) { return isAvailable(v) ? v.value : 0 ; }));
    if (max <= 0) return '';
    var W = 320, H = 150, pad = 26, colW = 52;
    var step = (W - pad * 2) / YEARS.length;
    var bars = YEARS.map(function (y, i) {
      var v = vals[i];
      var cx = pad + step * i + step / 2;
      if (!isAvailable(v)) {
        return '<g><line x1="' + (cx - colW / 2) + '" y1="' + (H - 26) + '" x2="' + (cx + colW / 2) + '" y2="' + (H - 26) +
          '" class="us-bar-missing"></line>' +
          '<text x="' + cx + '" y="' + (H - 34) + '" text-anchor="middle" class="us-bar-na">no value</text>' +
          '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="us-bar-year">' + y + '</text></g>';
      }
      var h = Math.max(2, (v.value / max) * (H - 62));
      var cls = 'us-bar' + (y === focusYear ? ' us-bar-focus' : '');
      return '<g><rect x="' + (cx - colW / 2) + '" y="' + (H - 26 - h) + '" width="' + colW + '" height="' + h +
        '" class="' + cls + '" rx="2"></rect>' +
        '<text x="' + cx + '" y="' + (H - 32 - h) + '" text-anchor="middle" class="us-bar-val">' + esc(v.display) + '</text>' +
        '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" class="us-bar-year">' + y + '</text></g>';
    }).join('');
    return '<svg class="us-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-hidden="true" focusable="false">' +
      '<line x1="' + pad + '" y1="' + (H - 26) + '" x2="' + (W - pad) + '" y2="' + (H - 26) + '" class="us-axis"></line>' +
      bars + '</svg>';
  }

  // A cumulative ladder: each rung adds one more population group to the one
  // above it, which is the actual relationship between these four published
  // refugee totals. The rungs are nested, not parts of a whole, so this is
  // deliberately not a stacked bar. Each rung carries its own label, because
  // the whole point of the chart is which people each total includes.
  function definitionLadder(values) {
    var max = Math.max.apply(null, values.map(function (v) { return v.value; }));
    return '<div class="us-mults us-ladder">' + values.map(function (v, i) {
      var w = Math.max(2, (v.value / max) * 100);
      return '<div class="us-mult">' +
        '<div class="us-mult-head"><span class="us-mult-label">' + esc(v.label) + '</span>' +
        '<span class="us-mult-val">' + esc(v.display) + '</span></div>' +
        '<div class="us-mult-track"><div class="us-mult-fill us-fill-step-' + i +
        '" style="width:' + w.toFixed(1) + '%"></div></div>' +
        '</div>';
    }).join('') + '</div>';
  }

  // 100 units, one per percentage point. Only ever used where the source's
  // own categories genuinely total 100 per cent.
  function hundredField(parts) {
    var total = parts.reduce(function (s, p) { return s + p.value; }, 0);
    if (Math.round(total) !== 100) return '';
    var cols = 20, cell = 15, r = 4.6, out = [], idx = 0;
    parts.forEach(function (p, pi) {
      for (var k = 0; k < Math.round(p.value); k++) {
        var cx = (idx % cols) * cell + cell / 2;
        var cy = Math.floor(idx / cols) * cell + cell / 2;
        out.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="us-unit us-unit-' + pi + '"></circle>');
        idx++;
      }
    });
    var rowsN = Math.ceil(idx / cols);
    return '<svg class="us-svg us-svg-field" viewBox="0 0 ' + (cols * cell) + ' ' + (rowsN * cell) +
      '" role="img" aria-hidden="true" focusable="false">' + out.join('') + '</svg>';
  }

  function keyList(parts) {
    return '<ul class="us-key">' + parts.map(function (p, i) {
      return '<li><span class="us-key-dot us-unit-' + i + '"></span>' + esc(p.label) +
        ' <span class="us-key-val">' + esc(p.display) + '</span></li>';
    }).join('') + '</ul>';
  }

  // ---------- A. Start here ----------
  function renderStartHere(el) {
    var r25 = reportFor(2025);
    var available = YEARS.filter(function (y) {
      var rep = reportFor(y);
      return rep && rep.availability === 'cached';
    });
    var missing = YEARS.filter(function (y) {
      var rep = reportFor(y);
      return !rep || rep.availability !== 'cached';
    });
    el.innerHTML =
      '<p class="us-lede">UNHCR publishes one Global Trends report a year. Each one is a snapshot taken at the end of that year, not a live counter, and each is revised as countries report better data. This section reads the three most recent reporting years together, so a change is visible as a change rather than as a single number with nothing to compare it to.</p>' +
      '<div class="us-meta-row">' +
        '<div class="us-meta"><span class="us-meta-k">Reporting years</span><span class="us-meta-v">2023, 2024, 2025</span></div>' +
        '<div class="us-meta"><span class="us-meta-k">Latest data as of</span><span class="us-meta-v">' + esc(r25 ? '1 May 2026' : 'unknown') + '</span></div>' +
        '<div class="us-meta"><span class="us-meta-k">Figures verified from</span><span class="us-meta-v">' + esc(available.length + ' of 3 reports') + '</span></div>' +
      '</div>' +
      (missing.length
        ? '<p class="us-warn" role="note"><strong>Not every year could be verified.</strong> ' +
          esc(missing.map(function (y) { return 'Global Trends ' + y; }).join(' and ')) +
          ' ' + (missing.length > 1 ? 'are' : 'is') + ' not stored in this project and unhcr.org could not be reached when this was built. ' +
          'Where a figure for those years appears below, it is quoted or calculated from what the 2025 report itself states. Where none could be, the year is shown as a gap rather than estimated.</p>'
        : '') +
      '<p class="us-disclaimer" role="note">This is a personal prototype built by Saber. It is not an official UNHCR product and is not endorsed by UNHCR or the United Nations. Every figure below links to the official report it came from.</p>';
  }

  // ---------- B. Three years at a glance ----------
  function yearControlHtml(focusYear) {
    return '<div class="us-yearbar" role="group" aria-label="Highlight one reporting year. All three years stay visible.">' +
      YEARS.map(function (y) {
        var rep = reportFor(y);
        var hasAny = (DATA.series || []).some(function (s) { return isAvailable(valueFor(s, y)); });
        return '<button type="button" class="us-year' + (y === focusYear ? ' is-focus' : '') + '"' +
          ' data-year="' + y + '" aria-pressed="' + (y === focusYear ? 'true' : 'false') + '">' + y +
          (hasAny ? '' : '<span class="us-year-gap" aria-hidden="true">no data</span>') +
          '<span class="sr-only">' + (hasAny ? '' : ' no verified value available') + '</span></button>';
      }).join('') +
      '<p class="us-yearbar-note">Highlighting a year emphasises it. All three years stay on screen.</p></div>';
  }

  function renderThreeYears(el, focusYear) {
    var blocks = (DATA.series || []).map(function (s) {
      var focus = valueFor(s, focusYear);
      var latest = valueFor(s, 2025);
      var shown = isAvailable(focus) ? focus : latest;
      var shownYear = isAvailable(focus) ? focusYear : 2025;
      var change = changeBetween(s, 2024, 2025);
      var rows = YEARS.map(function (y) {
        var v = valueFor(s, y);
        return [String(y), isAvailable(v) ? v.display : 'No verified value',
          isAvailable(v) ? (v.derivation === 'reported' ? 'Reported by UNHCR' : 'Calculated from the 2025 report') : 'Report not available'];
      });
      return '<article class="us-block" data-metric="' + esc(s.metric_id) + '">' +
        '<h4 class="us-block-title">' + esc(s.label) + '</h4>' +
        '<p class="us-block-sub">' + esc(s.geographic_scope) + ' · End of each reporting year · 2023 to 2025</p>' +
        '<div class="us-figure-row">' +
          '<div class="us-figure">' +
            '<span class="us-big" data-year="' + shownYear + '">' + esc(isAvailable(shown) ? shown.display : 'No verified value') + '</span>' +
            '<span class="us-big-year">end of ' + shownYear + '</span>' +
            derivationTag(shown) +
          '</div>' +
          '<div class="us-change">' +
            (change
              ? '<span class="us-change-v">' + esc(fmtChange(change)) + '</span><span class="us-change-k">change from 2024 to 2025</span>'
              : '<span class="us-change-k">Not enough verified years to state a change</span>') +
          '</div>' +
        '</div>' +
        alignedColumns(s, focusYear) +
        '<p class="us-note">' + esc(s.definition) + '</p>' +
        '<p class="us-note us-note-excl"><strong>Counts:</strong> ' + esc(s.population_category) + '</p>' +
        '<p class="us-note us-note-excl"><strong>Not included:</strong> ' + esc(s.excludes) + '</p>' +
        (s.comparability !== 'comparable'
          ? '<p class="us-note us-note-warn"><strong>Comparability:</strong> ' + esc(s.methodological_note) + '</p>'
          : '<p class="us-note">' + esc(s.methodological_note) + '</p>') +
        valueTable(s.label + ' by reporting year', ['Reporting year', 'Value', 'How it was obtained'], rows) +
        sourceLine(2025) +
      '</article>';
    }).join('');
    el.innerHTML = yearControlHtml(focusYear) + '<div class="us-block-grid">' + blocks + '</div>';
  }

  // ---------- C. What the headline number contains ----------
  function renderComposition(el) {
    var c = DATA.composition;
    if (!c) { el.innerHTML = ''; return; }
    var max = Math.max.apply(null, c.parts.map(function (p) { return p.value; }));
    var bars = c.parts.map(function (p) {
      var w = (p.value / max) * 100;
      return '<div class="us-mult">' +
        '<div class="us-mult-head"><span class="us-mult-label">' + esc(p.label) + '</span>' +
        '<span class="us-mult-val">' + esc(p.display) + '</span></div>' +
        '<div class="us-mult-track"><div class="us-mult-fill" style="width:' + w.toFixed(1) + '%"></div></div>' +
        '<p class="us-mult-def">' + esc(p.definition) + '</p>' +
        '</div>';
    }).join('');
    var rows = c.parts.map(function (p) { return [p.label, p.display]; });
    el.innerHTML =
      '<p class="us-block-sub">Population groups inside the ' + esc(c.total.display) +
      ' forcibly displaced · Worldwide · End of ' + c.reporting_year + '</p>' +
      '<p class="us-warn" role="note"><strong>These groups are shown side by side, not combined.</strong> ' + esc(c.additive_note) + '</p>' +
      '<div class="us-mults">' + bars + '</div>' +
      '<div class="us-outside">' +
        c.outside.map(function (o) {
          return '<h5 class="us-outside-title">' + esc(o.label) + ' · ' + esc(o.display) + '</h5>' +
            '<p class="us-note">' + esc(o.note) + '</p>';
        }).join('') +
      '</div>' +
      valueTable('Population groups within the ' + c.total.display + ' forcibly displaced at the end of ' + c.reporting_year,
        ['Population group', 'People'], rows) +
      sourceLine(2025);
  }

  // ---------- D. Context people often miss ----------
  function findingChart(f) {
    if (f.chart === 'refugee-definitions') return definitionLadder(f.values);
    if (f.chart === 'income-groups') {
      return hundredField(f.values) + keyList(f.values);
    }
    if (f.chart === 'idp-share' || f.chart === 'two-totals') {
      var max = Math.max.apply(null, f.values.map(function (v) { return v.value; }));
      return '<div class="us-mults us-mults-tight">' + f.values.map(function (v) {
        return '<div class="us-mult"><div class="us-mult-head"><span class="us-mult-label">' + esc(v.label) +
          '</span><span class="us-mult-val">' + esc(v.display) + '</span></div>' +
          '<div class="us-mult-track"><div class="us-mult-fill" style="width:' + ((v.value / max) * 100).toFixed(1) + '%"></div></div></div>';
      }).join('') + '</div>';
    }
    return '';
  }

  function renderFindings(el) {
    el.innerHTML = (DATA.findings || []).map(function (f) {
      var rows = (f.values || []).map(function (v) { return [v.label, v.display]; });
      return '<article class="us-block us-finding" id="finding-' + esc(f.id) + '">' +
        '<h4 class="us-block-title">' + esc(f.heading) + '</h4>' +
        '<p class="us-block-sub">End of ' + f.reporting_year + ' · ' + esc(f.source_section) + '</p>' +
        '<p class="us-note us-note-lead">' + esc(f.explanation) + '</p>' +
        findingChart(f) +
        '<p class="us-note us-note-warn"><strong>What this does not tell you:</strong> ' + esc(f.caveat) + '</p>' +
        (rows.length ? valueTable(f.heading, ['Measure', 'Value'], rows) : '') +
        sourceLine(f.reporting_year) +
      '</article>';
    }).join('');
  }

  // ---------- E. Movement and solutions ----------
  function renderSolutions(el) {
    var s = DATA.solutions;
    if (!s) { el.innerHTML = ''; return; }
    var rows = s.items.map(function (i) { return [i.label, i.display]; });
    el.innerHTML =
      '<p class="us-block-sub">Recorded during ' + s.reporting_year + ' · Worldwide</p>' +
      '<p class="us-warn" role="note">' + esc(s.note) + '</p>' +
      '<div class="us-block-grid">' + s.items.map(function (i) {
        return '<article class="us-block">' +
          '<h4 class="us-block-title">' + esc(i.label) + '</h4>' +
          '<div class="us-figure"><span class="us-big">' + esc(i.display) + '</span>' +
          '<span class="us-big-year">during ' + s.reporting_year + '</span>' +
          '<span class="us-tag us-tag-reported">Reported</span></div>' +
          (i.previous_year
            ? '<p class="us-note"><strong>' + esc(i.previous_year.display) + '</strong> in ' + i.previous_year.reporting_year + ', reported by the same source.</p>'
            : '') +
          '<p class="us-note">' + esc(i.definition) + '</p>' +
          '<p class="us-note us-note-warn"><strong>What this does not mean:</strong> ' + esc(i.caveat) + '</p>' +
        '</article>';
      }).join('') + '</div>' +
      valueTable('Recorded movements and solutions during ' + s.reporting_year, ['Measure', 'People'], rows) +
      sourceLine(2025);
  }

  // ---------- F. Sources and methods ledger ----------
  function renderLedger(el) {
    var rows = (DATA.reports || []).map(function (r) {
      var status = r.availability === 'cached' ? 'Stored in this project'
        : r.availability === 'catalogued_not_cached' ? 'Listed, text not stored'
        : 'Not available in this build';
      return '<tr>' +
        '<th scope="row">' + esc(r.title) + '</th>' +
        '<td>' + r.reporting_year + '</td>' +
        '<td>' + esc(r.publication_date ? monthName(r.publication_date) : 'Not verified') + '</td>' +
        '<td>' + esc(r.as_of_date ? '1 May 2026' : 'Not verified') + '</td>' +
        '<td>' + esc(status) + '</td>' +
        '<td>' + esc((r.used_by && r.used_by.length) ? r.used_by.join(', ') : 'Not used') + '</td>' +
        '<td><a href="' + esc(r.landing_url || r.url) + '" target="_blank" rel="noopener">Official link</a></td>' +
        '</tr>';
    }).join('');
    el.innerHTML =
      '<div class="us-ledger-scroll">' +
      '<table class="us-ledger"><caption class="sr-only">Reports behind the UNHCR figures on this page</caption><thead><tr>' +
      '<th scope="col">Report</th><th scope="col">Reporting year</th><th scope="col">Published</th>' +
      '<th scope="col">Data as of</th><th scope="col">Availability</th><th scope="col">Used by</th><th scope="col">Link</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="us-ledger-warnings">' +
        (DATA.reports || []).filter(function (r) { return r.comparability_warning; }).map(function (r) {
          return '<p class="us-note"><strong>' + esc(r.title) + ':</strong> ' + esc(r.comparability_warning) + '</p>';
        }).join('') +
      '</div>';
  }

  // ---------- year focus ----------
  var focusYear = 2025;

  function applyFocus(year) {
    focusYear = year;
    var host = document.getElementById('summaryCards');
    if (!host) return;
    renderThreeYears(host, focusYear);
    wireYearButtons();
    // Deliberately does NOT re-run the count-up enhancement. Changing the
    // highlighted year is a swap between two exact states, so the new
    // figures must be readable the instant they appear - replaying the
    // animation here would restart motion on every click and briefly put a
    // number on screen that is not the official one.
  }

  function wireYearButtons() {
    var bar = document.querySelector('#summaryCards .us-yearbar');
    if (!bar) return;
    var btns = Array.prototype.slice.call(bar.querySelectorAll('.us-year'));
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { applyFocus(parseInt(b.dataset.year, 10)); focusButton(i); });
      b.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % btns.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + btns.length) % btns.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = btns.length - 1;
        if (next === null) return;
        e.preventDefault();
        applyFocus(YEARS[next]);
        focusButton(next);
      });
    });
  }
  function focusButton(index) {
    var bar = document.querySelector('#summaryCards .us-yearbar');
    if (!bar) return;
    var b = bar.querySelectorAll('.us-year')[index];
    if (b) b.focus();
  }

  // ---------- one-time reveal ----------
  // Each block fades in and rises --rise-lg over --motion-base as it scrolls
  // into view, 70ms apart within a batch, once (MOTION.md section 3).
  //
  // Only the blocks that exist right now are marked data-reveal-pending -
  // the CSS hides exactly those until they arrive. Anything drawn later
  // (switching year redraws the summary blocks) has no mark and is simply
  // visible. The marks are added only after the watcher exists, so if it
  // fails, nothing is ever hidden (MOTION.md rule 5). Blocks on the first
  // screen are settled at once by page-reveal.js, which brings them in with
  // the rest of the first screen.
  //
  // This used to add a us-revealed class that no CSS rule used, so the
  // reveal never played (Step 5 audit, item 5).
  var revealObserver = null;
  function initReveal() {
    if (reducedMotion() || typeof IntersectionObserver !== 'function') return;
    try {
      var batch = 0;
      revealObserver = new IntersectionObserver(function (entries) {
        batch = 0;
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var b = en.target;
          revealObserver.unobserve(b);
          if (!b.hasAttribute('data-reveal-pending')) return; // already shown with the first screen
          var step = (typeof motionMs === 'function') ? motionMs('--motion-stagger', 70) : 70;
          b.style.transitionDelay = ((batch++ % 3) * step) + 'ms';
          b.removeAttribute('data-reveal-pending');
        });
      }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
      document.querySelectorAll('#tab-dashboard .us-block').forEach(function (b) {
        b.setAttribute('data-reveal-pending', '');
        revealObserver.observe(b);
      });
    } catch (e) {
      console.warn('UNHCR story: reveal observer unavailable, blocks stay visible:', e);
      document.querySelectorAll('.us-block[data-reveal-pending]').forEach(function (b) { b.removeAttribute('data-reveal-pending'); });
    }
  }

  function unavailable(el, what) {
    el.innerHTML = '<div class="dash-section-error" role="note">The ' + esc(what) +
      ' could not be shown right now. No figure has been estimated in its place. Use "Browse sources" for the official report.</div>';
  }

  function safe(id, fn, what) {
    var el = document.getElementById(id);
    if (!el) return;
    try {
      fn(el);
      if (!el.textContent || !el.textContent.trim()) unavailable(el, what);
    } catch (e) {
      console.warn('UNHCR story section "' + what + '" failed:', e);
      unavailable(el, what);
    }
  }

  // Container ids are the ones the Dashboard already used. Their contents
  // are recalibrated, but the anchors stay put so the existing resilience
  // checks (Chart.js blocked, motion file blocked, every-container-has-
  // content) and the motion layer's selector allowlist keep working against
  // the same elements rather than being rewritten around a new set of names.
  var SECTIONS = [
    ['unhcrStartHere', renderStartHere, 'reporting period summary'],
    ['summaryCards', function (el) { renderThreeYears(el, focusYear); wireYearButtons(); }, 'three-year comparison'],
    ['unhcrKeyIndicators', renderComposition, 'breakdown of the headline figure'],
    ['unhcrVizGrid', renderFindings, 'context findings'],
    ['additionalIndicators', renderSolutions, 'movement and solutions figures'],
    ['unhcrLedger', renderLedger, 'source ledger']
  ];

  function init() {
    if (!DATA || !DATA.series) {
      SECTIONS.forEach(function (s) {
        var el = document.getElementById(s[0]);
        if (el) unavailable(el, 'UNHCR figures');
      });
      return;
    }
    SECTIONS.forEach(function (s) { safe(s[0], s[1], s[2]); });
    initReveal();
  }

  init();

  // Exposed for the browser tests, and for the year control to be driven
  // without reaching into closures.
  window.__unhcrStory = {
    data: DATA,
    years: YEARS,
    getFocusYear: function () { return focusYear; },
    setFocusYear: applyFocus,
    changeBetween: changeBetween,
    valueFor: valueFor,
    isAvailable: isAvailable
  };
})();
