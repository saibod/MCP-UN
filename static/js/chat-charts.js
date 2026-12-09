// ===================== Chat charts (December 2026) =====================
// One renderer for the chat's chart specs (built server-side in
// chat_charts.py, never by the model). Five types:
//   stat     one headline number: big number, label, year, source chip, optional delta
//   bar      a ranking: horizontal, sorted, at most 10 bars, values printed on the bars
//   line     a time series: years on x; provisional points drawn hollow
//   stacked  a breakdown: one stacked bar per year
//   share    part of a whole: a 100-dot grid in the site's dot style (not a pie)
// Every chart shows its source chip and carries a data table for screen
// readers (.chart-value-table). Colours are theme tokens: data in --un-blue
// and the --data-* ladder, never orange (MOTION.md section 1).
// Motion (MOTION.md sections 3, 4, 7, 8, 10): the chart enters like the
// answer block (opacity and --rise-lg over --motion-base, --ease-out); Chart.js
// draws in over --motion-slow (its global default); the share grid lights in
// a diagonal wave, 12ms per step (pattern B). Reduced motion: everything is
// already in its final state, Chart.js gets animation: false.
(function () {
  'use strict';
  var MAX_BARS = 10;
  var SERIES_TOKENS = ['--un-blue', '--data-1', '--data-2', '--data-3', '--chart-3', '--chart-4'];
  var live = [];

  function doc() { return window.document; }
  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function token(name, fallback) {
    try {
      var v = getComputedStyle(doc().documentElement).getPropertyValue(name).trim();
      return v || fallback;
    } catch (e) { return fallback; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n == null ? '' : n);
    return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function short(n) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n);
    var a = Math.abs(n);
    if (a >= 1e9) return +(n / 1e9).toFixed(1) + 'B';
    if (a >= 1e6) return +(n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return +(n / 1e3).toFixed(1) + 'K';
    return fmt(n);
  }
  function palette() {
    return SERIES_TOKENS.map(function (t, i) { return token(t, ['#1f6fa3', '#3d434e', '#666d7a', '#8c93a0', '#0369a1', '#6d28d9'][i]); });
  }
  function theme() {
    return { text: token('--text', '#14161c'), muted: token('--muted', '#5d6272'), border: token('--border', '#dcdad3'),
             panel: token('--panel', '#ffffff') };
  }

  // A stable key per spec, so the finished answer does not draw a chart twice.
  function key(spec) { return (spec && spec.type) + '|' + (spec && spec.title); }

  function valid(spec) {
    return !!(spec && ['stat', 'bar', 'line', 'stacked', 'share'].indexOf(spec.type) >= 0 && spec.title &&
              spec.source && Array.isArray(spec.values) && spec.values.length);
  }

  // ---------- the parts every chart has ----------
  function sourceChip(src) {
    var label = esc(src.title || src.url || 'Source') + (src.date ? ' · ' + esc(src.date) : '');
    var inner = /^https:\/\//.test(src.url || '')
      ? '<a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : '<span>' + label + '</span>';
    return '<p class="cc-source"><span class="cc-source-mark" aria-hidden="true">🟦</span>' + inner + '</p>';
  }

  function tableRows(spec) {
    var v = spec.values, rows = [], head = ['', 'Value'];
    if (spec.type === 'stat') rows = v.map(function (x) { return [x.label + (x.year ? ' (' + x.year + ')' : ''), x.display]; });
    else if (spec.type === 'bar') rows = v.map(function (x) { return [x.label, fmt(x.value)]; });
    else if (spec.type === 'share') rows = v.map(function (x) { return [x.label, fmt(x.value) + '%']; });
    else if (spec.type === 'line') {
      var xs = []; v.forEach(function (s) { s.points.forEach(function (p) { if (xs.indexOf(p.x) < 0) xs.push(p.x); }); });
      xs.sort();
      head = [''].concat(v.map(function (s) { return s.label; }));
      rows = xs.map(function (x) {
        return [x].concat(v.map(function (s) {
          var p = s.points.filter(function (q) { return q.x === x; })[0];
          return p ? fmt(p.y) + (p.provisional ? ' (provisional)' : '') : '–';
        }));
      });
    } else if (spec.type === 'stacked') {
      var parts = v[0].parts.map(function (p) { return p.label; });
      head = [''].concat(parts);
      rows = v.map(function (bar) { return [bar.label].concat(bar.parts.map(function (p) { return fmt(p.value); })); });
    }
    return { head: head, rows: rows };
  }

  function valueTable(spec) {
    var t = tableRows(spec);
    return '<table class="chart-value-table"><caption>' + esc(spec.title) + (spec.unit && spec.unit !== '%' ? ' (' + esc(spec.unit) + ')' : '') + '</caption>' +
      '<thead><tr>' + t.head.map(function (h, i) { return '<th scope="col">' + (i ? esc(h) : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) {
        return '<tr><th scope="row">' + esc(r[0]) + '</th>' + r.slice(1).map(function (c) { return '<td class="num">' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }

  // ---------- stat and share: plain HTML ----------
  function statHtml(spec) {
    var x = spec.values[0];
    var delta = spec.delta ? '<p class="cc-stat-delta">' + esc(spec.delta.display) + ' <span>' + esc(spec.delta.label) + '</span></p>' : '';
    return '<div class="cc-stat"><p class="cc-stat-num">' + esc(x.display) + '</p>' +
      '<p class="cc-stat-label">' + esc(x.label) + (x.year && String(x.label).indexOf(x.year) < 0 ? ' <span class="cc-stat-year">' + esc(x.year) + '</span>' : '') + '</p>' + delta + '</div>';
  }

  function shareHtml(spec, still) {
    var on = Math.round(Math.max(0, Math.min(100, Number(spec.values[0].value) || 0)));
    var dots = '';
    for (var i = 0; i < 100; i++) {
      var r = Math.floor(i / 10), c = i % 10;
      var lit = i < on;
      dots += '<span class="cc-dot' + (lit ? ' is-on' : '') + '"' + (lit && !still ? ' style="--d:' + ((r + c) * 12) + 'ms"' : '') + '></span>';
    }
    return '<div class="cc-share"><div class="cc-dots" aria-hidden="true">' + dots + '</div>' +
      '<p class="cc-share-label"><strong>' + esc(fmt(Number(spec.values[0].value))) + '%</strong>' + esc(spec.values[0].label) + '</p></div>';
  }

  // ---------- bar, line, stacked: Chart.js (already on the page) ----------
  var valueLabels = {
    id: 'ccValueLabels',
    afterDatasetsDraw: function (chart) {
      var o = chart.options.plugins && chart.options.plugins.ccValueLabels;
      if (!o || !o.show) return;
      var ctx = chart.ctx; ctx.save();
      ctx.font = '600 11px ' + (token('--font-mono', 'ui-monospace, monospace'));
      ctx.fillStyle = o.color; ctx.textBaseline = 'middle';
      chart.getDatasetMeta(0).data.forEach(function (el, i) {
        var v = chart.data.datasets[0].data[i];
        ctx.fillText(short(v), el.x + 6, el.y);
      });
      ctx.restore();
    }
  };

  function chartConfig(spec, still) {
    var c = theme(), pal = palette();
    var base = {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false, labels: { color: c.text } }, title: { display: false }, ccValueLabels: { show: false } },
      scales: {
        x: { ticks: { color: c.muted }, grid: { color: c.border } },
        y: { ticks: { color: c.muted }, grid: { color: c.border } }
      }
    };
    if (still) base.animation = false;
    if (spec.type === 'bar') {
      var vals = spec.values.slice().sort(function (a, b) { return b.value - a.value; }).slice(0, MAX_BARS);
      base.indexAxis = 'y';
      base.scales.x.beginAtZero = true;
      base.scales.x.ticks.callback = function (v) { return short(v); };
      base.scales.x.grace = '12%';
      base.plugins.ccValueLabels = { show: true, color: c.text };
      return { type: 'bar', data: { labels: vals.map(function (v) { return v.label; }),
        datasets: [{ label: spec.unit || spec.title, data: vals.map(function (v) { return v.value; }), backgroundColor: pal[0], borderRadius: 4 }] },
        options: base, plugins: [valueLabels] };
    }
    if (spec.type === 'line') {
      var xs = []; spec.values.forEach(function (s) { s.points.forEach(function (p) { if (xs.indexOf(p.x) < 0) xs.push(p.x); }); });
      xs.sort();
      base.plugins.legend.display = spec.values.length > 1;
      base.scales.y.ticks.callback = function (v) { return short(v); };
      return { type: 'line', data: { labels: xs, datasets: spec.values.map(function (s, i) {
        var col = pal[i % pal.length];
        var byX = {}; s.points.forEach(function (p) { byX[p.x] = p; });
        return { label: s.label, data: xs.map(function (x) { return byX[x] ? byX[x].y : null; }), borderColor: col, borderWidth: 2, tension: 0.25,
          spanGaps: true, pointRadius: xs.map(function (x) { return byX[x] && byX[x].provisional ? 4 : (xs.length > 30 ? 0 : 2.5); }),
          pointBackgroundColor: xs.map(function (x) { return byX[x] && byX[x].provisional ? c.panel : col; }), pointBorderColor: col,
          backgroundColor: col, __ccSeries: i };
      }) }, options: base };
    }
    // stacked
    var parts = spec.values[0].parts.map(function (p) { return p.label; });
    base.plugins.legend.display = true;
    base.scales.x.stacked = true; base.scales.y.stacked = true; base.scales.y.beginAtZero = true;
    base.scales.y.ticks.callback = function (v) { return short(v); };
    return { type: 'bar', data: { labels: spec.values.map(function (b) { return b.label; }), datasets: parts.map(function (name, i) {
      return { label: name, data: spec.values.map(function (b) { return (b.parts[i] || {}).value || 0; }), backgroundColor: pal[i % pal.length], __ccSeries: i };
    }) }, options: base };
  }

  function chartHeight(spec) {
    if (spec.type === 'bar') return Math.min(MAX_BARS, spec.values.length) * 30 + 40;
    return 240;
  }

  // ---------- the figure ----------
  function render(spec, opts) {
    opts = opts || {};
    var still = opts.reduced != null ? !!opts.reduced : reducedMotion();
    var ChartCtor = opts.Chart !== undefined ? opts.Chart : window.Chart;
    var fig = doc().createElement('figure');
    fig.className = 'cc-chart cc-' + spec.type + (still ? ' cc-still' : '');
    fig.setAttribute('data-chart-key', key(spec));
    // A stat or share card whose label already says the title gets no separate title line.
    var sameLabel = (spec.type === 'stat' || spec.type === 'share') && spec.values[0] && spec.values[0].label === spec.title;
    var head = '<figcaption class="cc-title' + (sameLabel ? ' sr-only' : '') + '">' + esc(spec.title) + '</figcaption>';
    var note = spec.note ? '<p class="cc-note">' + esc(spec.note) + '</p>' : '';
    var table = '<div class="cc-table sr-only">' + valueTable(spec) + '</div>';
    if (spec.type === 'stat') {
      fig.innerHTML = head + statHtml(spec) + note + sourceChip(spec.source) + table;
    } else if (spec.type === 'share') {
      fig.innerHTML = head + shareHtml(spec, still) + note + sourceChip(spec.source) + table;
    } else {
      fig.innerHTML = head + '<div class="cc-canvas" style="height:' + chartHeight(spec) + 'px"><canvas role="img" aria-label="' +
        esc(spec.title) + '. The values are in the table below."></canvas></div>' + note + sourceChip(spec.source) + table;
      if (typeof ChartCtor === 'function') {
        try {
          var cfg = chartConfig(spec, still);
          var inst = new ChartCtor(fig.querySelector('canvas'), cfg);
          live.push({ chart: inst, spec: spec });
          fig.__ccChart = inst;
        } catch (e) { ChartCtor = null; }
      }
      if (typeof ChartCtor !== 'function') {
        // No chart library: the table becomes the visible chart.
        fig.querySelector('.cc-canvas').remove();
        fig.querySelector('.cc-table').classList.remove('sr-only');
      }
    }
    if (!still) requestAnimationFrame(function () { requestAnimationFrame(function () { fig.classList.add('is-in'); }); });
    else fig.classList.add('is-in');
    return fig;
  }

  // The grey placeholder while a data tool runs (the site's skeleton: 1.6s, MOTION.md section 3).
  function skeleton() {
    var el = doc().createElement('div');
    el.className = 'cc-skeleton';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="skeleton-bar"></span><span class="skeleton-bar"></span><span class="skeleton-bar"></span>';
    return el;
  }

  // Charts re-read the tokens when the theme changes.
  window.addEventListener('saber-theme-change', function () {
    var c = theme(), pal = palette();
    live = live.filter(function (x) { return x.chart && x.chart.canvas && x.chart.canvas.isConnected; });
    live.forEach(function (x) {
      try {
        var ch = x.chart, o = ch.options;
        ['x', 'y'].forEach(function (a) { if (o.scales && o.scales[a]) { o.scales[a].ticks.color = c.muted; o.scales[a].grid.color = c.border; } });
        if (o.plugins && o.plugins.legend && o.plugins.legend.labels) o.plugins.legend.labels.color = c.text;
        if (o.plugins && o.plugins.ccValueLabels) o.plugins.ccValueLabels.color = c.text;
        ch.data.datasets.forEach(function (ds, i) {
          var col = pal[(ds.__ccSeries != null ? ds.__ccSeries : i) % pal.length];
          if (x.spec.type === 'line') {
            ds.borderColor = col; ds.backgroundColor = col; ds.pointBorderColor = col;
            if (Array.isArray(ds.pointBackgroundColor)) ds.pointBackgroundColor = ds.pointBackgroundColor.map(function (_, k) { return ds.pointRadius[k] === 4 ? c.panel : col; });
          } else ds.backgroundColor = col;
        });
        ch.update('none');
      } catch (e) { /* a chart whose canvas is gone */ }
    });
  });

  window.ChatCharts = { render: render, skeleton: skeleton, key: key, valid: valid, _config: chartConfig };
})();
