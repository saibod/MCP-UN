// ===================== Dashboard: the scroll story =====================
// The Dashboard is one long scroll: a short intro, the hero, six chapters,
// then the live map and the sources. Every figure appears once on the
// whole site.
//
// Figures are not typed here from memory: each item names the record it
// comes from in overlooked-facts.js or unhcr-data.js, and the number shown
// must be found in that record (see `check` below) - if it is not, the item
// is left out and a warning is logged rather than a wrong number shown. The
// record also gives the period, Reported/Calculated, and the sources.
//
// Illustrations (v3, 6 December 2026) are original SVG drawn here at their
// final state. Each says in words, in its aria-label, exactly what it
// shows; the number and line beside it carry the figure. Motion lives in
// story-motion.js and story-illustrations.js (MOTION.md sections 10 and
// 11). If JavaScript motion is off or fails, every visual is already at
// its final frame.
(function () {
  'use strict';
  var F = window.OVERLOOKED_UN_FACTS;
  var G = window.UNHCR_GLOBAL_TRENDS;
  var GEO = window.STORY_GEO;
  var host = document.getElementById('dashStory');
  if (!host || !F || !G) return;

  // ---------- data access ----------
  var FACT = {};
  F.facts.forEach(function (f) { FACT[f.id] = f; });
  var GT = G.reports.filter(function (r) { return r.reporting_year === 2025; })[0];
  // UNHCR records from unhcr-data.js, cited through the same source ids.
  function series(id, year) {
    var s = G.series.filter(function (x) { return x.metric_id === id; })[0];
    return s && s.values[year] ? s.values[year].value : null;
  }
  function solution(value) {
    return (G.solutions.items || []).filter(function (x) { return x.value === value; })[0] || null;
  }
  var SHORT = {
    'unhcr-global-trends-2025-report': 'UNHCR Global Trends 2025',
    'unhcr-global-trends-2025-web': 'UNHCR Global Trends 2025 (web)',
    'unhcr-europe-arrivals-dec-2025': 'UNHCR Europe arrivals, Dec 2025',
    'unhcr-venezuela-situation': 'UNHCR Venezuela situation',
    'unhcr-global-report-2025': 'UNHCR Global Report 2025',
    'unicef-annual-report-2025': 'UNICEF Annual Report 2025',
    'who-immunization-154m': 'WHO, 24 April 2024',
    'wfp-apr-2025-annex-iid': 'WFP Annual Performance Report 2025',
    'wfp-at-a-glance': 'WFP at a glance',
    'who-smallpox-2020': 'WHO, 8 May 2020',
    'unops-annual-report-2025': 'UNOPS Annual Report 2025',
    'unep-ozone-key-facts': 'UNEP Ozone Secretariat',
    'un-jiu-budgeting-2024': 'UN JIU/REP/2024/3',
    'un-sg-security-we-need': 'UN Secretary-General, The Security We Need',
    'un-peacekeeping-funding': 'UN Peacekeeping, How we are funded',
    'un-press-ga-ab-4513': 'UN press release GA/AB/4513',
    'ocha-humanitarian-action-2025': 'OCHA Humanitarian Action 2025',
    'ocha-top-news-dec-2025': 'OCHA, Global Humanitarian Overview 2026',
    'unhcr-figures-glance-series': 'UNHCR Figures at a glance',
    'unhcr-gr-2025-syria': 'UNHCR Global Report 2025, Syria',
    'who-smallpox-2010': 'WHO, 17 May 2010',
    'who-smallpox-topic': 'WHO smallpox',
    'wfp-who-we-are': 'WFP, who we are',
    'unep-food-waste-2024': 'UNEP Food Waste Index 2024',
    'un-news-gho-2026': 'UN News, 8 December 2025',
    'ocha-gho-2026': 'OCHA Global Humanitarian Overview 2026',
    'unhcr-ga-2027-briefing': 'UNHCR Global Appeal 2027',
    'unhcr-ga-2027-sahel': 'UNHCR Global Appeal 2027, Sahel'
  };
  var USED = []; // source ids cited on the Dashboard, in order, for the footer
  function cite(ids) { ids.forEach(function (id) { if (USED.indexOf(id) < 0 && F.sources[id]) USED.push(id); }); }

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML.replace(/"/g, '&quot;');
  }
  function fmtDate(p) {
    if (!p || p === 'live_page') return 'live page';
    var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(p);
    if (!m) return p;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return (m[3] ? (+m[3]) + ' ' : '') + (m[2] ? months[+m[2] - 1] + ' ' : '') + m[1];
  }
  // A figure is shown only if every number in it is found in its own
  // record - or, where the record states it in words, the exact phrase.
  function numbers(s) { return (String(s).replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []); }
  function check(num, record, phrase) {
    if (!record) return false;
    var text = [record.value, record.detail, record.insight, record.display, record.label, record.caveat].filter(Boolean).join(' ');
    if (phrase) return text.indexOf(phrase) >= 0;
    var have = numbers(text);
    return numbers(num).every(function (n) { return have.indexOf(n) >= 0; });
  }
  function warn(what) { console.warn('Dashboard story: ' + what + '; left out.'); }

  // ---------- markup pieces ----------
  function tag(derivation) {
    var calc = derivation === 'calculated';
    return '<span class="ds-tag' + (calc ? ' ds-tag-calc' : '') + '">' + (calc ? 'Calculated' : 'Reported') + '</span>';
  }
  function meta(derivation, period, sourceIds) {
    cite(sourceIds);
    var links = sourceIds.filter(function (id) { return F.sources[id]; }).map(function (id) {
      var s = F.sources[id];
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + esc(s.org + ' · ' + s.title + ' · ' + fmtDate(s.published)) + '">' +
        esc(SHORT[id] || (s.org + ' · ' + s.title)) + '</a>';
    }).join(' · ');
    return '<p class="ds-meta">' + tag(derivation) + (period ? ' · ' + esc(period) : '') + (links ? ' · ' + links : '') + '</p>';
  }
  function num(text, count, extra) {
    return '<p class="ds-num' + (count ? ' ds-count' : '') + (extra ? ' ' + extra : '') + '">' + esc(text) + '</p>';
  }
  function dagger(derivation) { return derivation === 'calculated' ? '<span class="ds-dagger" aria-hidden="true">†</span>' : ''; }
  function caveat(text) { return '<p class="ds-caveat" data-ds-reveal>' + esc(text) + '</p>'; }
  function chapter(n, title, body, id) {
    return '<section class="ds-chapter" id="' + id + '" aria-labelledby="' + id + '-h">' +
      '<h2 class="ds-head" id="' + id + '-h" data-ds-reveal>' + (n ? '<span class="ds-n">' + n + ' · </span>' : '') + esc(title) + '</h2>' +
      '<div class="ds-body">' + body + '</div></section>';
  }
  // One figure: big number, one line, visual, extra lines, meta.
  // Pattern V: an illustration plays (story-illustrations.js) and the
  // number rolls in step with it.
  function figure(o) {
    var f = o.fact ? FACT[o.fact] : o.record;
    if (!check(o.num, f, o.phrase)) { warn('"' + o.num + '" not found in its record (' + (o.fact || 'unhcr-data') + ')'); return ''; }
    var derivation = o.derivation || f.derivation;
    var sources = o.sources || f.sources;
    return '<div class="ds-fig" data-ds-reveal data-pattern="' + (o.pattern || 'A') + '">' +
      num(o.num, o.count !== false, o.numCls) +
      '<p class="ds-line">' + esc(o.line) + (o.who ? ' <span class="ds-who">(' + esc(o.who) + ')</span>' : '') + dagger(derivation) + '</p>' +
      (o.vis || '') + (o.after || '') +
      meta(derivation, o.period || f.period, sources) + (o.tail || '') +
      '</div>';
  }
  // A small line with its own derivation and sources (a † example under a figure).
  function subline(text, derivation, period, sources) {
    return '<div class="ds-sub"><p class="ds-small">' + esc(text) + dagger(derivation) + '</p>' + meta(derivation, period, sources) + '</div>';
  }

  // ---------- illustration kit ----------
  // Shared SVG pieces, defined once: a neutral person (head and shoulders),
  // a tent, a house, a bin, the glossy gradient for pins and cursors, and
  // the soft shadow under the extruded shapes.
  var DEFS = '<svg class="ds-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
    '<symbol id="dsPerson" viewBox="0 0 20 24"><circle cx="10" cy="6.2" r="5.2"/><path d="M.8 24c0-6.4 4.1-10.4 9.2-10.4s9.2 4 9.2 10.4z"/></symbol>' +
    '<symbol id="dsTent" viewBox="0 0 24 20"><path d="M12 1 23 19H1z"/><path class="ds-tent-door" d="M12 8.5 15.4 19H8.6z"/></symbol>' +
    '<symbol id="dsHouse" viewBox="0 0 24 20"><path d="M12 1 23 9.5H1z"/><rect x="3.5" y="9" width="17" height="11"/></symbol>' +
    '<symbol id="dsBin" viewBox="0 0 10 12"><rect x=".6" y="2.6" width="8.8" height="9.2" rx="1.2"/><rect x="0" y=".6" width="10" height="1.6" rx=".8"/></symbol>' +
    '<radialGradient id="dsGloss" cx="36%" cy="30%" r="72%"><stop offset="0" class="ds-gloss-hi"/><stop offset=".42" class="ds-gloss-mid"/><stop offset="1" class="ds-gloss-lo"/></radialGradient>' +
    '<filter id="dsSoft" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="7" class="ds-shadow"/></filter>' +
    '</defs></svg>';
  function svgOpen(w, h, label, cls) {
    return '<svg class="ds-svg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '" focusable="false">';
  }
  function vis(name, inner, cls, overlay, attrs) {
    return '<div class="ds-vis' + (cls ? ' ' + cls : '') + '" data-vis="' + name + '"' + (attrs || '') + '>' + inner + (overlay || '') + '</div>';
  }
  // A person, feet at (x, y). The group's translate is what moves.
  // The highlighted ones (stayers, movers, the one in eight) are a grey
  // person with a blue one on top, so turning blue is an opacity change.
  function person(x, y, s, cls, extra) {
    var w = 14 * s, h = 17 * s;
    var use = '<use href="#dsPerson" x="' + (-w / 2).toFixed(1) + '" y="' + (-h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '"/>';
    var layered = /ds-(stayer|mover|one)/.test(cls || '');
    return '<g class="ds-pp ' + (cls || '') + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"' + (extra || '') + '>' +
      (layered ? use.replace('<use ', '<use class="ds-pp-base" ') + '<g class="ds-pp-top">' + use + '</g>' : use) + '</g>';
  }
  function glass(text, x, y, cls) {
    return '<div class="ds-glass' + (cls ? ' ' + cls : '') + '" style="left:' + x + '%;top:' + y + '%" aria-hidden="true">' + esc(text) + '</div>';
  }
  function pin(x, y) {
    return '<g class="ds-pin" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')">' +
      '<ellipse class="ds-pin-shadow" cx="0" cy="0" rx="7" ry="2.6"/>' +
      '<g class="ds-pin-body"><circle class="ds-pin-halo" cx="0" cy="-17" r="13"/><path class="ds-pin-stem" d="M0 0 -6.2 -12.5A8 8 0 1 1 6.2 -12.5z"/>' +
      '<circle cx="0" cy="-17" r="8" fill="url(#dsGloss)"/></g></g>';
  }
  function flag(code, cls) {
    return '<img class="ds-flag' + (cls ? ' ' + cls : '') + '" src="/static/flags/fi/' + code + '.svg" alt="" width="24" height="18" decoding="async">';
  }
  // The tilt of every map: the flat plane leans back (height squashed to
  // 55%) and slants right, so shapes read as solid blocks seen from above.
  function tiltMatrix(ox, oy) { return 'matrix(1 0 0.3 0.55 ' + ox + ' ' + oy + ')'; }
  function tiltPt(x, y, ox, oy) { return [x + 0.3 * y + ox, 0.55 * y + oy]; }
  // An extruded shape: its side (the same outline, lower), then its top.
  function block(d, cls, depth, ox, oy) {
    return '<g transform="' + tiltMatrix(ox, oy + depth) + '"><path class="ds-land-side" d="' + d + '"/></g>' +
      '<g transform="' + tiltMatrix(ox, oy) + '"><path class="ds-land-top ' + (cls || '') + '" d="' + d + '"/></g>';
  }
  function f1(n) { return n.toFixed(1); }

  // ---------- the visuals ----------
  // Hero: the forcibly displaced, end of each year, 2015 to 2025.
  function heroChart(trend, y25, y24) {
    var years = [], vals = [];
    Object.keys(trend.series).sort().forEach(function (y) { years.push(+y); vals.push(trend.series[y]); });
    // 2024 and 2025 as Global Trends 2025 states them (123.2M, 117.8M), so
    // the chart and the line under it agree; the series has 2024 as 123.25.
    vals[years.indexOf(2024)] = y24 / 1e6;
    years.push(2025); vals.push(y25 / 1e6);
    var X = function (y) { return 36 + (y - 2015) * 56; };
    var Y = function (v) { return 186 - (v - 55) / 75 * 160; };
    var pts = years.map(function (y, i) { return [X(y), Y(vals[i])]; });
    var main = pts.slice(0, -1).map(function (p, i) { return (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }).join(' ');
    var last = pts[pts.length - 2], end = pts[pts.length - 1];
    var area = main + ' L' + f1(last[0]) + ' 196 L' + f1(pts[0][0]) + ' 196 Z';
    var ticks = [2015, 2020, 2024, 2025].map(function (y) {
      return '<text class="ds-axis" x="' + X(y) + '" y="214" text-anchor="' + (y === 2024 ? 'end' : y === 2025 ? 'start' : 'middle') + '">' + y + '</text>';
    }).join('');
    var dots = pts.map(function (p, i) { return '<circle class="ds-chart-pt" cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="2.6"/>'; }).join('');
    var label = 'Line chart: forcibly displaced people worldwide, end of each year. ' +
      years.map(function (y, i) { return y + ': ' + vals[i].toFixed(1) + ' million'; }).join('; ') +
      '. Rising almost every year to a peak in 2024, then down to 117.8 million in 2025.';
    var data = JSON.stringify(pts.map(function (p, i) { return [+f1(p[0]), +f1(p[1]), vals[i], years[i]]; }));
    return vis('hero',
      svgOpen(640, 222, label, 'ds-chart') +
      '<defs><clipPath id="dsHeroClip"><rect class="ds-clip" x="0" y="0" width="640" height="222"/></clipPath></defs>' +
      '<line class="ds-base" x1="30" y1="196" x2="620" y2="196"/>' +
      '<g clip-path="url(#dsHeroClip)"><path class="ds-chart-area" d="' + area + '"/><path class="ds-chart-line" d="' + main + '"/></g>' +
      '<path class="ds-chart-drop" pathLength="1" d="M' + f1(last[0]) + ' ' + f1(last[1]) + ' L' + f1(end[0]) + ' ' + f1(end[1]) + '"/>' +
      '<g class="ds-chart-pts">' + dots + '</g>' + ticks +
      '<g class="ds-cursor" transform="translate(' + f1(end[0]) + ' ' + f1(end[1]) + ')"><circle class="ds-cursor-halo" r="15"/><circle r="8.5" fill="url(#dsGloss)"/></g>' +
      '</svg>', 'ds-vis-hero', '', ' data-pts="' + esc(data) + '"');
  }

  // Chapter 1: an imaginary country and its neighbour. 50 people; 29 stay
  // (58%), 21 cross the border.
  function stayMap() {
    var home = 'M40 70 L120 26 L230 40 L300 30 L312 112 L290 200 L306 300 L200 334 L92 312 L30 224 L52 146 Z';
    var next = 'M300 30 L420 14 L548 62 L556 182 L522 300 L400 332 L306 300 L290 200 L312 112 Z';
    var ox = 12, oy = 30;
    var people = [];
    // 10 columns x 5 rows across the home country, in the flat plane; the
    // 21 who leave are spread through it, more of them near the border.
    var WALK = [2, 5, 8, 9, 11, 14, 18, 19, 23, 26, 28, 29, 32, 35, 38, 39, 41, 44, 46, 48, 49];
    var k = 0;
    for (var r = 0; r < 5; r++) for (var c = 0; c < 10; c++) {
      var i = r * 10 + c;
      var p = tiltPt(70 + c * 22.5, 96 + r * 44, ox, oy);
      if (WALK.indexOf(i) >= 0) {
        var q = tiltPt(352 + (k % 7) * 26, 110 + Math.floor(k / 7) * 64, ox, oy);
        k++;
        people.push({ y: q[1], html: person(q[0], q[1], 1, 'ds-walker', ' data-from="' + f1(p[0]) + ' ' + f1(p[1]) + '"') });
      } else people.push({ y: p[1], html: person(p[0], p[1], 1, 'ds-stayer') });
    }
    people.sort(function (a, b) { return a.y - b.y; });
    var label = 'Illustration: an imaginary country with 50 people. 29 of them, 58%, stay inside its borders; the other 21 cross into the neighbouring country.';
    return vis('stay',
      svgOpen(680, 250, label) +
      '<g filter="url(#dsSoft)">' + block(next, 'ds-land-other', 10, ox, oy) + block(home, 'ds-land-home', 10, ox, oy) + '</g>' +
      '<g transform="' + tiltMatrix(ox, oy) + '"><path class="ds-border" d="M300 30 L312 112 L290 200 L306 300"/></g>' +
      people.map(function (p) { return p.html; }).join('') + '</svg>',
      'ds-vis-map', glass('58% never leave their country', 2, 0));
  }

  // Chapter 1: Syria and its neighbours, arcs as thick as the number of
  // Syrian refugees each hosts (the four with a figure on record).
  function syriaMap(sy) {
    var g = GEO && GEO.syria;
    if (!g) return '';
    var ox = 10, oy = 20, S = g.shapes;
    var HOSTS = [['turkiye', 'Türkiye'], ['lebanon', 'Lebanon'], ['jordan', 'Jordan'], ['iraq', 'Iraq']];
    var max = sy.hosts.turkiye;
    var land = Object.keys(S).map(function (k) {
      var cls = k === 'syria' ? 'ds-land-home' : (sy.hosts[k] ? 'ds-land-host' : 'ds-land-other');
      return '<path class="ds-land-top ' + cls + '" d="' + S[k].d + '"/>';
    }).join('');
    var side = Object.keys(S).map(function (k) { return '<path class="ds-land-side" d="' + S[k].d + '"/>'; }).join('');
    var from = tiltPt(S.syria.c[0], S.syria.c[1], ox, oy);
    var LBL = { turkiye: [-10, -12, 'end'], lebanon: [-12, 4, 'end'], jordan: [0, 24, 'middle'], iraq: [12, 18, 'start'] };
    var arcs = HOSTS.map(function (h, i) {
      var v = sy.hosts[h[0]];
      var to = tiltPt(S[h[0]].c[0], S[h[0]].c[1], ox, oy);
      var mx = (from[0] + to[0]) / 2, my = Math.min(from[1], to[1]) - 46 - 10 * i;
      var w = Math.max(1.6, 14 * v / max);
      var l = LBL[h[0]];
      return '<path class="ds-arc" pathLength="1" style="stroke-width:' + w.toFixed(2) + 'px" d="M' + f1(from[0]) + ' ' + f1(from[1]) + ' Q' + f1(mx) + ' ' + f1(my) + ' ' + f1(to[0]) + ' ' + f1(to[1]) + '"/>' +
        '<g class="ds-arc-end" transform="translate(' + f1(to[0]) + ' ' + f1(to[1]) + ')"><circle class="ds-arc-halo" r="9"/><circle r="4.5" fill="url(#dsGloss)"/>' +
        '<text class="ds-map-lbl" x="' + l[0] + '" y="' + l[1] + '" text-anchor="' + l[2] + '">' + esc(h[1] + ' ' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v.toLocaleString('en-US'))) + '</text></g>';
    }).join('');
    var label = 'Map: Syria and its neighbours. Arcs from Syria to Türkiye (2.3 million Syrian refugees), Lebanon (532,400), Jordan (420,800) and Iraq (308,200), each as thick as its number. Egypt has no arc: no end-2025 figure for it is on record here.';
    return vis('syria',
      svgOpen(744, 300, label) +
      '<defs><clipPath id="dsSyClip"><rect x="0" y="0" width="744" height="300"/></clipPath></defs>' +
      '<g clip-path="url(#dsSyClip)"><g filter="url(#dsSoft)"><g transform="' + tiltMatrix(ox, oy + 8) + '">' + side + '</g>' +
      '<g transform="' + tiltMatrix(ox, oy) + '">' + land + '</g></g>' + arcs + '</g></svg>',
      'ds-vis-map');
  }

  // Chapter 1: 100 people; 3 turn blue and drift into a boat on a wave.
  function seaGrid() {
    var CHOSEN = [27, 64, 91], cells = '', movers = '';
    var seats = [[468, 184], [492, 184], [516, 184]];
    for (var i = 0; i < 100; i++) {
      var x = 22 + (i % 20) * 19, y = 34 + Math.floor(i / 20) * 30;
      var k = CHOSEN.indexOf(i);
      if (k < 0) cells += person(x, y, 0.9, 'ds-crowd');
      else {
        cells += person(x, y, 0.9, 'ds-ghost');
        movers += person(seats[k][0], seats[k][1], 0.9, 'ds-mover', ' data-from="' + x + ' ' + y + '"');
      }
    }
    var label = 'Illustration: 100 people; 3 of them, under 3%, leave the group and sit in a small boat on a wave.';
    return vis('sea',
      svgOpen(600, 230, label) + cells +
      '<path class="ds-wave" d="M410 200 q 22 -10 44 0 t 44 0 t 44 0 t 44 0 V226 H410 Z"/>' + movers +
      '<path class="ds-boat" d="M446 184 H538 L524 202 H460 Z"/></svg>');
  }

  // Chapter 2: the five biggest hosts, bars with no track ending in a person.
  function hostRows(list) {
    var CODES = { 'Colombia': 'co', 'Germany': 'de', 'Türkiye': 'tr', 'Uganda': 'ug', 'Iran': 'ir' };
    var max = Math.max.apply(null, list.map(function (h) { return h.v; }));
    return '<ol class="ds-hosts" aria-label="Five biggest hosts: ' + esc(list.map(function (h) { return h.name + ' ' + h.v + ' million'; }).join(', ')) + '">' +
      list.map(function (h) {
        return '<li class="ds-host">' + (CODES[h.name] ? flag(CODES[h.name]) : '<span class="ds-flag ds-flag-none"></span>') +
          '<span class="ds-rank-name">' + esc(h.name) + '</span><span class="ds-rank-val ds-count">' + h.v + 'M</span>' +
          '<span class="ds-hbar" aria-hidden="true"><span class="ds-hwrap" style="width:' + (100 * h.v / max).toFixed(2) + '%">' +
          '<span class="ds-hfill"></span><svg class="ds-htip" viewBox="0 0 20 24" focusable="false"><use href="#dsPerson"/></svg></span></span></li>';
      }).join('') + '</ol>';
  }

  // Chapter 2: Lebanon and Jordan, a pin each, and rows of 8 and 4 people.
  function perInhabitant() {
    function card(key, name, n) {
      var g = GEO && GEO[key];
      if (!g) return '';
      var sh = g.shapes[key], ox = 6, oy = 34;
      var w = g.w + 0.3 * g.h + 12, h = 0.55 * g.h + 52;
      var c = tiltPt(sh.c[0], sh.c[1], ox, oy);
      var row = '';
      for (var i = 0; i < n; i++) row += person(13 + i * 22, 31, 1.15, i === n - 1 ? 'ds-one' : 'ds-crowd');
      var label = 'Map of ' + name + ' with a pin. Below it, ' + n + ' people, one of them highlighted: 1 in ' + n + ' people in ' + name + ' is a refugee.';
      return '<div class="ds-pi-card" role="img" aria-label="' + esc(label) + '">' +
        '<div class="ds-pi-map"><svg class="ds-svg" viewBox="0 0 ' + w.toFixed(0) + ' ' + h.toFixed(0) + '" aria-hidden="true" focusable="false">' +
        '<g filter="url(#dsSoft)"><g transform="' + tiltMatrix(ox, oy + 10) + '"><path class="ds-land-side" d="' + sh.d + '"/></g>' +
        '<g transform="' + tiltMatrix(ox, oy) + '"><path class="ds-land-top ds-land-host" d="' + sh.d + '"/></g></g>' + pin(c[0], c[1]) + '</svg>' +
        glass('1 in ' + n, 50, 0, 'ds-glass-c') + '</div>' +
        '<svg class="ds-pi-row" viewBox="0 0 ' + (n * 22 + 4) + ' 36" aria-hidden="true" focusable="false">' + row + '</svg>' +
        '<p class="ds-pi-name" aria-hidden="true">' + esc(name) + '</p></div>';
    }
    return vis('perhab', '<div class="ds-pi">' + card('lebanon', 'Lebanon', 8) + card('jordan', 'Jordan', 4) + '</div>');
  }

  // Chapter 4: 100 tents; 3 become houses with a lit window.
  function tents() {
    var CHOSEN = [23, 56, 88], cells = '';
    for (var i = 0; i < 100; i++) {
      var x = 8 + (i % 10) * 38, y = 8 + Math.floor(i / 10) * 30;
      if (CHOSEN.indexOf(i) < 0) cells += '<use class="ds-tent" href="#dsTent" x="' + x + '" y="' + y + '" width="26" height="22"/>';
      else cells += '<g class="ds-home" transform="translate(' + (x + 13) + ' ' + (y + 22) + ')">' +
        '<use class="ds-tent ds-tent-was" href="#dsTent" x="-13" y="-22" width="26" height="22"/>' +
        '<g class="ds-house"><circle class="ds-window-glow" cx="0" cy="-6" r="10"/><use href="#dsHouse" x="-13" y="-22" width="26" height="22"/>' +
        '<rect class="ds-window" x="-3" y="-9.5" width="6" height="5" rx="1"/></g></g>';
    }
    var label = 'Illustration: 100 tents. 3 of them, 3%, have become houses with a lit window; 97 are still tents.';
    return vis('tents', svgOpen(392, 306, label) + cells + '</svg>', 'ds-vis-tents');
  }

  // Chapter 5: a child's shoulder, a glowing vial, a round plaster; then
  // the same child, smiling.
  function vaccine(smile) {
    var label = smile ? 'Illustration: the same child, smiling, in a soft glow.' :
      'Illustration: a calm vaccination. A glowing vial, a gentle tap on a child’s shoulder, then a round plaster.';
    return vis(smile ? 'child' : 'vaccine',
      svgOpen(320, 190, label) +
      (smile ? '<circle class="ds-child-glow" cx="160" cy="96" r="78"/>' : '') +
      '<path class="ds-child" d="M92 190c0-46 30-70 68-70s68 24 68 70z"/><circle class="ds-child" cx="160" cy="72" r="38"/>' +
      (smile ? '<circle class="ds-face" cx="146" cy="68" r="3.2"/><circle class="ds-face" cx="174" cy="68" r="3.2"/>' +
        '<path class="ds-smile" pathLength="1" d="M144 84 q16 14 32 0"/>' :
        '<g class="ds-vial" transform="translate(52 110)"><circle class="ds-vial-glow" cx="0" cy="8" r="28"/><rect class="ds-vial-glass" x="-9" y="-14" width="18" height="40" rx="5"/>' +
        '<rect class="ds-vial-cap" x="-10" y="-20" width="20" height="8" rx="2"/><rect class="ds-vial-dose" x="-6" y="4" width="12" height="18" rx="3"/></g>' +
        '<circle class="ds-tap" cx="204" cy="150" r="15"/><circle class="ds-plaster" cx="204" cy="150" r="8"/>') +
      '</svg>', 'ds-vis-sm');
  }

  // Chapter 5: food WFP delivered (one plate) against food wasted (457 bins
  // of the same size: 1,050 million ÷ 2.3 million tonnes).
  function foodWaste() {
    var N = 457, COLS = 25, bins = '';
    for (var i = 0; i < N; i++) {
      var r = Math.floor(i / COLS), c = i % COLS;
      bins += '<use class="ds-bin" data-row="' + r + '" href="#dsBin" x="' + (118 + c * 12) + '" y="' + (226 - r * 12.5) + '" width="9" height="11"/>';
    }
    var label = 'Comparison: one plate for the 2.3 million tonnes of food WFP delivered in 2025, beside a pile of 457 bins of the same size for the 1.05 billion tonnes the world wasted in 2022.';
    return vis('food',
      svgOpen(430, 262, label) +
      '<g class="ds-plate" transform="translate(52 232)"><ellipse class="ds-plate-rim" cx="0" cy="0" rx="30" ry="9"/><ellipse class="ds-plate-in" cx="0" cy="-1" rx="19" ry="5"/></g>' +
      '<text class="ds-map-lbl" x="52" y="256" text-anchor="middle">Delivered</text>' + bins +
      '<text class="ds-map-lbl" x="268" y="256" text-anchor="middle">Wasted</text></svg>' +
      '<p class="ds-key">1 plate or 1 bin = 2.3 million tonnes of food.</p>',
      'ds-vis-food', glass('The world wastes ~450× what WFP delivers.†', 2, 0));
  }

  // Chapter 5: smallpox, 1945 to today, only the verified points.
  function smallpoxLine() {
    var X = function (y) { return 30 + (y - 1945) * (520 / (2026 - 1945)); };
    var Z = 150, END = X(2026);
    var label = 'Timeline from 1945 to today. 1967: about 2 million smallpox deaths that year, as the intensified eradication programme began. 1977: the last natural case. 1979: eradication certified. 1980: eradication declared. Since then, zero.';
    var marks = [['1977', 'last natural case', -84], ['1979', 'certified', -60], ['1980', 'declared eradicated', -36]].map(function (m, i) {
      var dx = 22 + i * 3;
      return '<g class="ds-tl-mark" transform="translate(' + f1(X(+m[0])) + ' ' + Z + ')"><line class="ds-tl-lead" x1="0" y1="0" x2="' + dx + '" y2="' + m[2] + '"/><circle r="4" fill="url(#dsGloss)"/>' +
        '<text class="ds-map-lbl" x="' + (dx + 4) + '" y="' + (m[2] + 4) + '">' + m[0] + ' · ' + m[1] + '</text></g>';
    }).join('');
    return vis('smallpox',
      svgOpen(620, 190, label) +
      '<line class="ds-base" x1="30" y1="' + Z + '" x2="' + f1(END) + '" y2="' + Z + '"/>' +
      '<defs><clipPath id="dsZeroClip"><rect class="ds-clip" x="' + f1(X(1977)) + '" y="0" width="' + f1(END - X(1977) + 2) + '" height="190"/></clipPath>' +
      '<clipPath id="dsDashClip"><rect class="ds-clip" x="' + f1(X(1967) - 6) + '" y="0" width="' + f1(X(1977) - X(1967) + 6) + '" height="190"/></clipPath></defs>' +
      '<line class="ds-zero" clip-path="url(#dsZeroClip)" x1="' + f1(X(1977)) + '" y1="' + Z + '" x2="' + f1(END) + '" y2="' + Z + '"/>' +
      '<line class="ds-dash" clip-path="url(#dsDashClip)" x1="' + f1(X(1967)) + '" y1="30" x2="' + f1(X(1977)) + '" y2="' + Z + '"/>' +
      '<g class="ds-tl-mark" transform="translate(' + f1(X(1967)) + ' 30)"><circle r="5" fill="url(#dsGloss)"/><text class="ds-map-lbl" x="10" y="4">1967 · about 2 million deaths</text></g>' +
      marks +
      [1945, 1967, 2026].map(function (y) { return '<text class="ds-axis" x="' + f1(X(y)) + '" y="176" text-anchor="middle">' + (y === 2026 ? 'today' : y) + '</text>'; }).join('') +
      '<g class="ds-cursor" data-from="' + f1(X(1977)) + '" transform="translate(' + f1(END) + ' ' + Z + ')"><circle class="ds-cursor-halo" r="13"/><circle r="7.5" fill="url(#dsGloss)"/>' +
      '<text class="ds-cursor-lbl" x="0" y="-18" text-anchor="middle">0</text></g></svg>');
  }

  // Chapter 5: one day's pay, travelling: worker, shop, market, home.
  function payLoop() {
    var N = [['coin', 'Pay'], ['worker', 'Worker'], ['shop', 'Shop'], ['market', 'Market'], ['home', 'Home']];
    var cx = 200, cy = 116, R = 80;
    var ICON = {
      coin: '<circle r="12" fill="url(#dsGloss)"/><text class="ds-coin-t" y="4.5" text-anchor="middle">$</text>',
      worker: '<use href="#dsPerson" x="-10" y="-13" width="20" height="24"/>',
      shop: '<path d="M-14 -4 L14 -4 L12 -12 H-12Z"/><rect x="-12" y="-4" width="24" height="15"/>',
      market: '<path d="M-14 11 L-8 -7 H8 L14 11Z"/><circle cx="0" cy="-11" r="4"/>',
      home: '<use href="#dsHouse" x="-13" y="-12" width="26" height="22"/>'
    };
    var pos = N.map(function (n, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / N.length; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    var links = pos.map(function (p, i) {
      var q = pos[(i + 1) % pos.length];
      var a1 = Math.atan2(p[1] - cy, p[0] - cx) + 0.34, a2 = Math.atan2(q[1] - cy, q[0] - cx) - 0.34;
      if (a2 < a1) a2 += 2 * Math.PI;
      var s = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)], e = [cx + R * Math.cos(a2), cy + R * Math.sin(a2)];
      return '<path class="ds-link" pathLength="1" d="M' + f1(s[0]) + ' ' + f1(s[1]) + ' A' + R + ' ' + R + ' 0 0 1 ' + f1(e[0]) + ' ' + f1(e[1]) + '"/>';
    }).join('');
    var nodes = N.map(function (n, i) {
      return '<g class="ds-node" transform="translate(' + f1(pos[i][0]) + ' ' + f1(pos[i][1]) + ')"><g class="ds-node-in"><circle class="ds-node-bg" r="22"/><g class="ds-node-ic">' + ICON[n[0]] + '</g></g>' +
        '<text class="ds-map-lbl" y="' + (i === 0 ? -28 : 36) + '" text-anchor="middle">' + n[1] + '</text></g>';
    }).join('');
    var label = 'Illustration: a loop of pay, worker, shop, market and home, lighting up in turn: paid local work is spent locally.';
    return vis('loop', svgOpen(400, 236, label) + links + nodes + '</svg>', 'ds-vis-sm');
  }

  // Chapter 5: 198 tiles, one per Party to the ozone treaty. No list of
  // Parties is on record here, so every tile is neutral (no flags).
  function tiles198() {
    var COLS = 18, out = '';
    for (var i = 0; i < 198; i++) {
      var r = Math.floor(i / COLS), c = i % COLS;
      out += '<rect class="ds-tile" data-row="' + r + '" x="' + (4 + c * 22) + '" y="' + (4 + (10 - r) * 17) + '" width="18" height="13" rx="2.5"/>';
    }
    var label = 'Illustration: 198 tiles stacked in 11 rows, one for each country that has signed the treaty to protect the ozone layer.';
    return vis('tiles', svgOpen(400, 196, label) + out + '</svg>');
  }

  // Chapter 6: the money mountain. Three shapes of the same height, so each
  // one's area is in proportion to its amount: $2.7 trillion, $33 billion
  // (1.2% of it), $5.1 billion (0.19%).
  function mountain(mil, appeal, pk) {
    var B = 300, H = 220, base = 270, x0 = 10;
    var wa = B * appeal / mil, wp = B * pk / mil;
    var ax = x0 + B + 70, px = ax + 100;
    var label = 'Three shapes of the same height, sized by amount: world military spending in 2024, $2.7 trillion, as a mountain; the 2026 UN humanitarian appeal, $33 billion, a sliver just over 1% of it; the UN peacekeeping budget for 2026/27, $5.1 billion, a thinner sliver, under 0.5%.';
    function tri(cx, w, cls) {
      return '<path class="ds-sliver' + (cls ? ' ' + cls : '') + '" style="transform-origin:' + cx + 'px ' + base + 'px" d="M' + (cx - w / 2).toFixed(2) + ' ' + base + ' L' + cx + ' ' + (base - H) + ' L' + (cx + w / 2).toFixed(2) + ' ' + base + 'Z"/>';
    }
    return vis('mountain',
      svgOpen(560, 282, label) +
      '<ellipse class="ds-mt-shadow" cx="' + (x0 + B / 2) + '" cy="' + (base + 3) + '" rx="' + (B / 2 + 8) + '" ry="8"/>' +
      '<g class="ds-mt" style="transform-origin:' + (x0 + B / 2) + 'px ' + base + 'px">' +
      '<path class="ds-mt-l" d="M' + x0 + ' ' + base + ' L' + (x0 + B / 2) + ' ' + (base - H) + ' L' + (x0 + B / 2) + ' ' + base + 'Z"/>' +
      '<path class="ds-mt-r" d="M' + (x0 + B / 2) + ' ' + (base - H) + ' L' + (x0 + B) + ' ' + base + ' L' + (x0 + B / 2) + ' ' + base + 'Z"/>' +
      '<text class="ds-mt-lbl" x="' + (x0 + B / 2) + '" y="' + (base - 44) + '" text-anchor="middle">$2.7 trillion</text>' +
      '<text class="ds-map-lbl ds-mt-sub" x="' + (x0 + B / 2) + '" y="' + (base - 24) + '" text-anchor="middle">military, 2024</text></g>' +
      tri(ax, wa) + tri(px, wp, 'ds-sliver-pk') +
      '<text class="ds-map-lbl ds-lbl-strong ds-sl-lbl" x="' + ax + '" y="' + (base - H - 10) + '" text-anchor="middle">just over 1%</text>' +
      '<text class="ds-map-lbl ds-lbl-strong ds-sl-lbl" x="' + px + '" y="' + (base - H - 30) + '" text-anchor="middle">under 0.5%</text>' +
      '<line class="ds-base" x1="0" y1="' + base + '" x2="560" y2="' + base + '"/></svg>' +
      '<div class="ds-glass-row">' + glass('Humanitarian appeal 2026 · $33 billion · just over 1%', 0, 0, 'ds-glass-static') +
      glass('Peacekeeping 2026/27 · $5.1 billion · under 0.5%', 0, 0, 'ds-glass-static ds-glass-sm') + '</div>',
      'ds-vis-mountain');
  }

  // Chapter 6: a vault filling to its funded share; coins drop in, then stop.
  function vault(name, pct, top, bottom, small) {
    var label = 'Meter shaped like a vault, filled to ' + pct + '%: ' + bottom + ' raised of ' + top + ' needed.';
    var h = 150, fy = 26 + h * (1 - pct / 100);
    var coins = '';
    for (var i = 0; i < 5; i++) coins += '<ellipse class="ds-coin" cx="' + (86 + (i % 2 ? 5 : -5)) + '" cy="-6" rx="9" ry="3.6"/>';
    return vis('vault',
      svgOpen(270, 196, label) +
      '<rect class="ds-vault-side" x="38" y="22" width="108" height="168" rx="14"/>' +
      '<rect class="ds-vault" x="30" y="14" width="112" height="168" rx="14"/>' +
      '<rect class="ds-vault-in" x="44" y="26" width="84" height="' + h + '" rx="7"/>' +
      '<defs><clipPath id="dsVault' + name + '"><rect x="44" y="26" width="84" height="' + h + '" rx="7"/></clipPath></defs>' +
      '<g clip-path="url(#dsVault' + name + ')"><rect class="ds-vault-fill" style="transform-origin:86px 176px" x="44" y="' + f1(fy) + '" width="84" height="' + f1(176 - fy) + '"/>' +
      '<line class="ds-vault-line" x1="44" x2="128" y1="' + f1(fy) + '" y2="' + f1(fy) + '"/></g>' +
      '<rect class="ds-slot" x="72" y="4" width="28" height="5" rx="2.5"/>' +
      '<g class="ds-coins">' + coins + '</g>' +
      '<text class="ds-map-lbl" x="154" y="32">' + esc(top) + ' needed</text>' +
      '<text class="ds-map-lbl ds-lbl-strong" x="154" y="' + f1(Math.min(170, fy + 4)) + '">' + esc(bottom) + ' raised</text></svg>',
      'ds-vis-vault' + (small ? ' ds-vis-vault-sm' : ''));
  }

  // ---------- the chapters ----------
  var html = [DEFS];

  // 0 · Intro
  html.push('<section class="ds-intro" aria-label="Introduction">' +
    '<p class="ds-intro-lead" data-ds-reveal>Six years at the UN. Refugee data, every day.</p>' +
    '<p class="ds-intro-line" data-ds-reveal>Some numbers get repeated. Others get lost. Here are the ones worth setting straight.</p>' +
    '</section>');

  // Hero
  (function () {
    var y25 = series('forcibly_displaced', 2025), y24 = series('forcibly_displaced', 2024);
    var one70 = FACT['one-in-70'], trend = FACT['displacement-trend'];
    if (y25 !== 117800000 || y24 !== 123200000 || !one70) { warn('hero figures differ from unhcr-data.js'); return; }
    var chart = trend && trend.series ? heroChart(trend, y25, y24) : '';
    html.push('<section class="ds-hero" id="dsHero" aria-labelledby="dsHero-h">' +
      '<div class="ds-hero-fig" data-ds-reveal data-pattern="' + (chart ? 'V' : 'A') + '">' +
      '<p class="ds-num ds-hero-num' + (chart ? '' : ' ds-count') + '" aria-label="117.8 million"><span class="ds-hero-val" aria-hidden="true">117.8</span><span aria-hidden="true"> million</span></p>' +
      '<h2 class="ds-head ds-hero-head" id="dsHero-h">Forced from home.</h2>' +
      '<p class="ds-line">' + esc(one70.value) + ' people on Earth. End of 2025.</p>' +
      chart +
      '<p class="ds-fewer" aria-label="Fewer, not few."><span class="ds-fewer-a" aria-hidden="true">Fewer,</span> <span class="ds-fewer-b" aria-hidden="true">not <span class="ds-few">few<span class="ds-few-u"></span></span>.</span></p>' +
      '<p class="ds-small">123.2M in 2024 → 117.8M in 2025.</p>' +
      meta('reported', 'End of 2015 to end of 2025', ['unhcr-global-trends-2025-report', 'unhcr-global-trends-2025-web'].concat(chart ? ['unhcr-figures-glance-series'] : [])) +
      '</div>' +
      '<p class="ds-disclaimer" role="note" data-ds-reveal>A personal prototype by Saber. Not an official UNHCR or UN product, and not endorsed by either. Every figure links to the report it came from.</p>' +
      '</section>');
  })();

  // 1 · Most never leave
  (function () {
    var sy = FACT['syria-next-door'];
    var syLine = sy && check('3.7M of 4.9M', sy) ?
      subline('Syria: 3.7M of its 4.9M refugees live next door.', 'calculated', sy.period, sy.sources) : '';
    html.push(chapter(1, 'Most never leave',
      figure({ fact: 'idp-share', num: '58%', pattern: 'V', line: 'Never cross a border. Displaced inside their own country.', vis: stayMap() }) +
      figure({ fact: 'next-door', num: '65%', pattern: 'V', line: 'Of refugees stay in the country next door.',
        vis: sy ? syriaMap(sy) : '', tail: syLine }) +
      figure({ fact: 'europe-sea', num: 'under 3%', pattern: 'V', line: 'Of people who fled abroad in 2025 reached Europe by sea.',
        vis: seaGrid(), after: '<p class="ds-small">≈154,500 reached Europe by sea, of 5.4M who fled abroad in 2025.<span class="ds-dagger" aria-hidden="true">†</span></p>' }) +
      caveat('Sea arrivals include migrants and people who fled in earlier years. 2,950 died or went missing.'),
      'dsMostNeverLeave'));
  })();

  // 2 · The poorest carry the most
  (function () {
    var hosts = FACT['largest-hosts'];
    var list = String(hosts.value).split('·').map(function (s) {
      var m = /^\s*(.+?)\s+([\d.]+)M\s*$/.exec(s);
      return m ? { name: m[1], v: parseFloat(m[2]) } : null;
    }).filter(Boolean);
    html.push(chapter(2, 'The poorest carry the most',
      '<div class="ds-fig" data-ds-reveal data-pattern="V">' + vis('hosts', hostRows(list)) +
        '<p class="ds-line">Five biggest hosts. One is in the EU.</p>' +
        meta(hosts.derivation, hosts.period, hosts.sources) + '</div>' +
      figure({ fact: 'per-inhabitant', num: '1 in 8', pattern: 'V', line: 'People in Lebanon is a refugee. In Jordan, 1 in 4.', vis: perInhabitant() }) +
      caveat('Lebanon and Jordan include Palestine refugees under UNRWA’s mandate.'),
      'dsPoorestCarry'));
  })();

  // 3 · Where they come from
  (function () {
    var rows = [
      ['origin-venezuela', 'Venezuela', 've', '6.4M', '6.9M of 7.9M Venezuelans abroad stayed in Latin America.'],
      ['origin-ukraine', 'Ukraine', 'ua', '5.2M', '95% are in Europe.'],
      ['origin-syria', 'Syria', 'sy', '4.9M', '1.3M went home in 2025, despite insecurity and few jobs.'],
      ['origin-afghanistan', 'Afghanistan', 'af', '3.7M', '2.9M sent back or returned in 2025. Mostly not by choice.'],
      ['origin-sudan', 'Sudan', 'sd', '2.8M', '9.1M more displaced inside Sudan. The world’s largest.']
    ];
    var srcs = [];
    var lines = rows.map(function (r) {
      var f = FACT[r[0]];
      if (!check(r[3], f)) { warn('origin ' + r[1] + ' does not match its record'); return ''; }
      f.sources.forEach(function (s) { if (srcs.indexOf(s) < 0) srcs.push(s); });
      return '<li class="ds-origin" data-ds-reveal data-pattern="E"><span class="ds-origin-name">' + flag(r[2], 'ds-flag-lg') + esc(r[1]) + ' <span class="ds-origin-val ds-count">' + esc(r[3]) + '</span></span>' +
        '<span class="ds-origin-line">' + esc(r[4]) + '</span></li>';
    }).join('');
    html.push(chapter(3, 'Where they come from',
      '<ol class="ds-origins">' + lines + '</ol>' +
      '<div data-ds-reveal>' + meta('reported', 'End of 2025 · refugees and others in need of international protection', srcs) + '</div>',
      'dsWhereFrom'));
  })();

  // 4 · Home is not always safe
  html.push(chapter(4, 'Home is not always safe',
    figure({ record: solution(4400000), num: '4.4M', pattern: 'A', line: 'Refugees returned home in 2025. Many to insecurity and damaged homes.',
      derivation: 'reported', period: '2025', sources: ['unhcr-global-trends-2025-report'] }) +
    figure({ fact: 'resettlement', num: '3%', pattern: 'V', line: '3% got a place. 97% still wait.', vis: tents(),
      after: '<p class="ds-small">81,800 of 2.9M refugees needing resettlement, 2025.</p>' }) +
    caveat('UNHCR says many returns happened under adverse circumstances. A recorded return is not proof it was safe or voluntary.') +
    '<p class="ds-line ds-person" data-ds-reveal>Behind every number is a person.</p>' +
    '<div id="returnedVideoGrid" class="ds-video"></div>',
    'dsHomeNotSafe'));

  // 5 · What the UN delivers
  (function () {
    var body = '';
    body += figure({ fact: 'vaccine-doses', num: '3.2 billion', pattern: 'V', line: 'vaccine doses. 103 countries.', who: 'UNICEF',
      derivation: 'reported', sources: ['unicef-annual-report-2025'], vis: vaccine(false) });
    body += figure({ fact: 'vaccine-doses', num: '154 million', pattern: 'V', line: 'lives saved by vaccines in 50 years.', who: 'WHO-led study',
      derivation: 'reported', period: '1974 to 2024', sources: ['who-immunization-154m'], vis: vaccine(true) });
    body += figure({ fact: 'wfp-daily-cost', num: '$0.43', line: 'a day per person fed. 121 million people.', who: 'WFP' });
    var wd = FACT['waste-vs-delivered'], fd = FACT['wfp-food-delivered'], fw = FACT['food-wasted'];
    if (wd && check('450', wd) && check('2.3', fd) && check('1.05', fw)) {
      body += '<div class="ds-fig" data-ds-reveal data-pattern="V">' + foodWaste() +
        '<p class="ds-line">Food delivered by WFP: 2.3M tonnes (2025). Food wasted worldwide: 1.05 billion tonnes (2022).</p>' +
        '<p class="ds-small">' + esc(wd.caveat) + '</p>' +
        meta('calculated', wd.period, ['wfp-who-we-are', 'unep-food-waste-2024']) + '</div>';
    } else warn('the food comparison does not match its records');
    var sp = FACT['smallpox-1967'];
    var spOk = sp && sp.events && check('2', sp);
    body += figure({ fact: 'smallpox', num: '0', pattern: 'V', count: false, line: 'smallpox deaths since 1980. The campaign cost $300M and saves $1B+ a year.', who: 'WHO',
      vis: spOk ? smallpoxLine() : '',
      after: spOk ? subline('1967: ' + sp.value + ' deaths that year, as the intensified eradication programme began.', sp.derivation, sp.period, sp.sources) : '' });
    body += figure({ fact: 'unops-paid-work', num: '26 million', pattern: 'V', line: 'days of paid local work. 10 million for women.', who: 'UNOPS', vis: payLoop() });
    body += figure({ fact: 'ozone-treaty', num: '198', pattern: 'V', line: 'countries signed to save the ozone layer. Healing by about 2066.', who: 'UNEP', vis: tiles198() });
    html.push(chapter(5, 'What the UN delivers', body, 'dsDelivers'));
  })();

  // 6 · What it costs
  (function () {
    var body = '';
    var gho = FACT['gho-2026-appeal'], pk = FACT['peacekeeping-budget'], days = FACT['un-revenue-vs-military'];
    if (gho && check('5.1', pk) && check('2.7', days)) {
      body += figure({ fact: 'gho-2026-appeal', num: '$33 billion', pattern: 'V',
        line: 'The UN’s humanitarian appeal for 2026. Just over 1% of what the world spent on its militaries in 2024.',
        sources: ['un-news-gho-2026', 'ocha-gho-2026', 'un-sg-security-we-need', 'un-press-ga-ab-4513'],
        vis: mountain(2.7e12, 33e9, 5.1e9),
        tail: subline('The whole UN system’s yearly income = 9 days of world military spending.', days.derivation, days.period, days.sources) });
    } else warn('the money mountain does not match its records');
    body += figure({ fact: 'ocha-appeals', num: '35%', pattern: 'V', line: 'Of 2025 humanitarian appeals funded. 25M fewer people reached.',
      vis: vault('A', 35, '$45.5B', '$16.0B') });
    body += figure({ fact: 'unhcr-2026-funded', num: '34%', pattern: 'V', line: 'Of UNHCR’s 2026 needs funded, by 27 November. $2.9B of $8.5B.',
      vis: vault('B', 34, '$8.5B', '$2.9B', true) });
    // Where UNHCR needs it most: only situations whose 2027 budget is on record.
    var need = FACT['unhcr-2027-need'];
    if (need && check('7.137', need)) {
      var items = (need.situations || []).filter(function (s) { return F.sources[s.source]; }).map(function (s) {
        return '<li class="ds-need"><span class="ds-flag ds-flag-none" aria-hidden="true"></span><span class="ds-need-name">' + esc(s.name) + '</span>' +
          '<span class="ds-need-val">' + esc(s.need) + '</span></li>';
      }).join('');
      var donate = F.sources['unhcr-donate'];
      body += '<div class="ds-fig ds-needs" data-ds-reveal>' +
        '<h3 class="ds-needs-h">Where UNHCR needs it most</h3>' +
        '<p class="ds-line">UNHCR needs ' + esc(need.value) + ' for 2027.</p>' +
        '<ul class="ds-need-list">' + items + '</ul>' +
        '<p class="ds-small">' + esc(need.caveat) + '</p>' +
        meta(need.derivation, need.period, need.sources) +
        (donate ? '<p class="ds-donate-row"><a class="ds-donate" href="' + esc(donate.url) + '" target="_blank" rel="noopener">Donate to UNHCR</a>' +
          '<span class="ds-donate-note">Opens UNHCR’s official site. This site takes no donations.</span></p>' : '') +
        '</div>';
    }
    body += caveat('UN income $67.6B (2023) vs military $2.7T (2024): latest year for each. The appeal is for humanitarian aid, not a price for peace.');
    html.push(chapter(6, 'What it costs', body, 'dsCosts'));
  })();

  host.innerHTML = html.join('');

  // ---------- Sources footer (rendered into #dashSources) ----------
  var foot = document.getElementById('dashSources');
  if (foot) {
    cite(['unhcr-global-report-2025']); // the 37% in the † notes
    // The Global Trends report is the one source with its full text cached
    // here, so its entry says so; it is listed once. Sources confirmed on
    // the official page by a web search (they could not be cached) say so.
    var list = USED.map(function (id) {
      var s = F.sources[id];
      var cached = GT && s.url === GT.url ? ' · cached copy, data as of 1 May 2026' : '';
      var searched = s.verified ? ' · checked on the official page, 6 December 2026' : '';
      return '<li><span class="ds-src-org">' + esc(s.org) + '</span> <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' +
        ' <span class="ds-src-date">' + esc(fmtDate(s.published) + cached + searched) + '</span></li>';
    }).join('');
    foot.innerHTML =
      '<h2 class="ds-head">Sources</h2>' +
      '<ul class="ds-src-list">' + list + '</ul>' +
      '<h3 class="ds-src-h">† Calculated here from reported figures</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>Sea arrivals: 154,500 ÷ 5.4M = 2.9%, under 3%.</li>' +
      '<li>Syria: 3.7M ÷ 4.9M = 76% of Syrian refugees live in neighbouring countries.</li>' +
      '<li>Resettlement: 100% − 3% = 97% still waiting.</li>' +
      '<li>Food: 1,050M tonnes ÷ 2.3M tonnes = 457, about 450 times.</li>' +
      '<li>Humanitarian appeal: $33B ÷ $2.7T = 1.2%, just over 1%. Peacekeeping: $5.1B ÷ $2.7T = 0.19%, under 0.5%.</li>' +
      '<li>UN income vs military spending: $2.7T ÷ 365 = $7.4B a day; $67.6B ÷ $7.4B = 9.1 days.</li>' +
      '<li>UNHCR 2026: $2.9B ÷ $8.5B = 34%. (UNHCR’s 2025 needs were 37% funded: $3.9B of $10.6B.)</li>' +
      '</ul>' +
      '<h3 class="ds-src-h">Notes</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>' + esc(FACT['one-in-70'].caveat) + '</li>' +
      (FACT['displacement-trend'] ? '<li>' + esc(FACT['displacement-trend'].caveat) + '</li>' : '') +
      (FACT['syria-next-door'] ? '<li>' + esc(FACT['syria-next-door'].caveat) + '</li>' : '') +
      '<li>Illustrations are drawn for this site. The country in chapter 1 is imaginary; map outlines are from Natural Earth (public domain); flags are from flag-icons (MIT licence).</li>' +
      '<li>' + esc(GT ? GT.comparability_warning : '') + '</li>' +
      '<li>The live map uses public UNHCR and UNOPS records through their APIs. It explores patterns; the chapters above hold the official totals.</li>' +
      '</ul>';
  }

})();
