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
  function caveat(text) { return '<p class="ds-caveat ds-span-full" data-ds-reveal>' + esc(text) + '</p>'; }
  function chapter(n, title, body, id) {
    return '<section class="ds-chapter" id="' + id + '" aria-labelledby="' + id + '-h">' +
      '<h2 class="ds-head" id="' + id + '-h" data-ds-reveal>' + (n ? '<span class="ds-n">' + n + ' · </span>' : '') + esc(title) + '</h2>' +
      '<div class="ds-body ds-grid">' + body + '</div>' + askLink(n) + '</section>';
  }
  // Round 6, Part F: a quiet link at the end of each chapter. It opens the Chat
  // with the question written in the box, not sent (index.html: openChatWith).
  var ASK = {"1": "How many displaced people stay inside their own country?", "2": "Which countries host the most refugees?", "3": "Where do most refugees come from?", "4": "How many refugees returned home recently?", "5": "Where does UNOPS work?", "6": "How much of the 2025 humanitarian appeals was funded?"};
  function askLink(n) {
    var q = ASK[String(n)];
    return q ? '<p class="ds-ask"><a class="ask-link" href="#chat" data-ask="' + esc(q) + '">Ask the chat about this <span aria-hidden="true">→</span></a></p>' : '';
  }
  // One figure: big number, one line, visual, extra lines, meta.
  // Pattern V: an illustration plays (story-illustrations.js) and the
  // number rolls in step with it.
  function figure(o) {
    var f = o.fact ? FACT[o.fact] : o.record;
    if (!check(o.num, f, o.phrase)) { warn('"' + o.num + '" not found in its record (' + (o.fact || 'unhcr-data') + ')'); return ''; }
    var derivation = o.derivation || f.derivation;
    var sources = o.sources || f.sources;
    return '<div class="ds-fig ds-card ds-span-' + (o.span || 'full') + (o.cls ? ' ' + o.cls : '') + '" data-ds-reveal data-pattern="' + (o.pattern || 'A') + '">' +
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
    '<symbol id="dsBullet" viewBox="0 0 10 10"><path d="M3.6 9.6V4.2Q3.6 1 5 .4Q6.4 1 6.4 4.2V9.6Z"/></symbol>' +
    '<symbol id="dsBill" viewBox="0 0 10 10"><rect x=".4" y="2.6" width="9.2" height="4.8" rx=".8"/><circle cx="5" cy="5" r="1.2" class="ds-bill-c"/></symbol>' +
    '<symbol id="dsRifle" viewBox="0 0 10 10"><path d="M.4 4.4H8.2V3.6H9.6V5.2H6.4L5.6 7.2H4.4L4.9 5.2H.4Z"/></symbol>' +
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
  // Visuals marked data-scene are played by story-scroll.js as you scroll
  // (down advances, up rewinds; MOTION.md section 12). The others keep
  // their once-on-arrival motion (story-illustrations.js, section 11).
  // A pinned scene (MOTION.md section 15): the drawing holds still on screen
  // for a limited scroll length while it plays.
  function pinned(name, inner, cls, attrs) {
    return scene(name, '<div class="ds-pin-stage" data-stage>' + inner + '</div><div class="sc-pin-space" aria-hidden="true"></div>', cls, ' data-sticky' + (attrs || ''));
  }
  function scene(name, inner, cls, attrs) {
    return '<div class="ds-vis' + (cls ? ' ' + cls : '') + '" data-scene="' + name + '"' + (attrs || '') + '>' + inner + '</div>';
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
    return vis('tents', '<div class="ds-rain" aria-hidden="true"><span class="ds-rain-a"></span><span class="ds-rain-b"></span><span class="ds-mist ds-mist-1"></span><span class="ds-mist ds-mist-2"></span><span class="ds-mist ds-mist-3"></span></div>' +
      svgOpen(392, 306, label) + cells + '</svg>', 'ds-vis-tents');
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


  // Hero: the slow year-by-year timeline, 2015 to 2025.
  function timeline(trend, y25, y24) {
    var years = [], vals = [];
    Object.keys(trend.series).sort().forEach(function (y) { years.push(+y); vals.push(trend.series[y]); });
    // 2024 and 2025 as Global Trends 2025 states them (123.2M, 117.8M), so
    // the chart and the line under it agree; the series has 2024 as 123.25.
    vals[years.indexOf(2024)] = y24 / 1e6;
    years.push(2025); vals.push(y25 / 1e6);
    var ev = trend.events || {};
    var n = years.length, W = 640, H = 262, base = 214, top = 40, gap = 10;
    var bw = (W - 20 - gap * (n - 1)) / n;
    var Y = function (v) { return base - (v / 130) * (base - top); };
    var pts = [];
    var bars = years.map(function (y, i) {
      var x = 10 + i * (bw + gap), yy = Y(vals[i]), cx = x + bw / 2;
      pts.push([cx, yy]);
      return '<g class="ds-tl-bar' + (i === n - 1 ? ' ds-tl-last' : '') + '" data-i="' + i + '">' +
        '<rect class="ds-tl-rect" x="' + f1(x) + '" y="' + f1(yy) + '" width="' + f1(bw) + '" height="' + f1(base - yy) + '" rx="4" style="transform-origin:' + f1(cx) + 'px ' + base + 'px"/>' +
        '<text class="ds-tl-vlab" x="' + f1(cx) + '" y="' + f1(yy - 12) + '" text-anchor="middle">' + vals[i].toFixed(1) + '</text>' +
        '<circle class="ds-tl-ring" cx="' + f1(cx) + '" cy="' + f1(yy) + '" r="9"/>' +
        '<text class="ds-axis ds-tl-ylab" x="' + f1(cx) + '" y="' + (base + 18) + '" text-anchor="middle">' + (i % 2 === 0 || i === n - 1 ? y : String(y).slice(2)) + '</text></g>';
    }).join('');
    var line = 'M' + pts.map(function (q) { return f1(q[0]) + ' ' + f1(q[1]); }).join('L');
    var lastPt = pts[n - 1];
    var data = years.map(function (y, i) {
      var e = ev[y] || {}, src = e.source && F.sources[e.source];
      if (src) cite([e.source]);
      return { y: y, v: vals[i], x: pts[i][0], py: pts[i][1], cap: e.text || '', src: src ? (SHORT[e.source] || src.title) : '', url: src ? src.url : '' };
    });
    var last = data[n - 1];
    var list = data.map(function (d) {
      return '<li>' + d.y + ': ' + d.v.toFixed(1) + ' million forcibly displaced. ' + esc(d.cap) +
        (d.url ? ' <a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.src) + '</a>' : '') + '</li>';
    }).join('');
    // A pinned scene (MOTION.md section 15): the stage holds still while the
    // scroll runs the years; the lines after it follow in the normal flow,
    // so nothing is ever drawn over text.
    return '<div class="ds-tl-track" data-scene="timeline" data-sticky><div class="ds-tl-stage" data-stage>' +
      '<div class="ds-tl-head">' +
      '<h2 class="ds-head ds-hero-head" id="dsHero-h">Forced from home.</h2>' +
      '<div class="ds-tl-numbox">' +
      '<p class="ds-tl-count" aria-hidden="true"><span class="ds-tl-year">' + last.y + '</span><span class="ds-tl-num"><span class="ds-tl-val">' + last.v.toFixed(1) + '</span> million</span></p>' +
      '<p class="ds-num ds-hero-num ds-tl-final" aria-label="117.8 million">117.8 million</p>' +
      '</div>' +
      '<p class="ds-tl-cap" aria-hidden="true"><span class="ds-tl-cap-text">' + esc(last.cap) + '</span> <a class="ds-tl-cap-src" href="' + esc(last.url) + '" target="_blank" rel="noopener" tabindex="-1">' + esc(last.src) + '</a></p>' +
      '</div>' +
      '<div class="ds-tl-chartbox">' +
      '<svg class="ds-svg ds-tl-chart" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' +
      '<line class="ds-base" x1="0" y1="' + base + '" x2="' + W + '" y2="' + base + '"/>' + bars +
      '<path class="ds-tl-glow" d="' + line + '" pathLength="1"/>' +
      '<path class="ds-tl-line" d="' + line + '" pathLength="1"/>' +
      '<circle class="ds-tl-endring" cx="' + f1(lastPt[0]) + '" cy="' + f1(lastPt[1]) + '" r="8"/>' +
      '<circle class="ds-tl-dot" cx="0" cy="0" r="6" transform="translate(' + f1(lastPt[0]) + ' ' + f1(lastPt[1]) + ')"/>' +
      '</svg></div>' +
      '<p class="ds-tl-hint" aria-hidden="true">Scroll to move through the years</p>' +
      '</div><div class="sc-pin-space" aria-hidden="true"></div></div>' +
      '<ol class="sr-only" aria-label="Forcibly displaced people, end of each year, with that year’s largest emergency">' + list + '</ol>' +
      '<script type="application/json" class="ds-tl-data">' + JSON.stringify(data).replace(/</g, '\\u003c') + '</script>';
  }

  // A person drawn as a small grid of dots (a dot-matrix head and shoulders).
  function dotPerson(x, y, s, cls) {
    var dots = '', r = 1.5 * s, step = 4 * s;
    var head = [[0, -7], [-1, -6], [0, -6], [1, -6], [-1, -5], [0, -5], [1, -5], [0, -4]];
    var body = [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0]];
    head.concat(body).forEach(function (d) { dots += '<circle cx="' + f1(x + d[0] * step) + '" cy="' + f1(y + d[1] * step) + '" r="' + f1(r) + '"/>'; });
    return '<g class="ds-dp ' + (cls || '') + '">' + dots + '</g>';
  }
  // Chapter 2: one big card per country: n people, one highlighted.
  function oneIn(key, name, n) {
    var g = GEO && GEO[key];
    var W = 460, H = 220;
    var bg = '';
    if (g) {
      var sh = g.shapes[key], sc = Math.min(W / g.w, H / g.h) * 0.95;
      bg = '<g class="ds-oi-land" transform="translate(' + f1((W - g.w * sc) / 2) + ' ' + f1((H - g.h * sc) / 2) + ') scale(' + sc.toFixed(3) + ')"><path d="' + sh.d + '"/></g>';
    }
    var s = n > 4 ? 1.55 : 2.6, step = (W - 40) / n, people = '';
    for (var i = 0; i < n; i++) {
      people += dotPerson(20 + step * (i + 0.5), 205, s, 'ds-dp-base');
      if (i === n - 1) people += dotPerson(20 + step * (i + 0.5), 205, s, 'ds-dp-hi');
    }
    var label = name + ': ' + n + ' people, one of them highlighted. 1 in ' + n + ' people in ' + name + ' is a refugee.';
    return scene('onein', svgOpen(W, H, label) + bg + people + '</svg>', 'ds-vis-onein');
  }

  // Chapter 4: people walk from a camp back to three homes; the counters
  // are the three largest return countries in 2025.
  function returnsPath(rows) {
    var W = 640, H = 300;
    var homes = [[470, 60], [490, 150], [470, 240]];
    var paths = '', walkers = '', ends = '';
    var per = 325000; // one walker per ~325,000 people (illustration)
    rows.forEach(function (r, k) {
      var d = 'M120 150 C 260 150, 330 ' + homes[k][1] + ', ' + (homes[k][0] - 40) + ' ' + homes[k][1];
      paths += '<path class="ds-ret-path" id="dsRet' + k + '" pathLength="1" d="' + d + '"/>';
      var count = Math.max(1, Math.round(r.v / per));
      for (var i = 0; i < count; i++) walkers += '<g class="ds-ret-walker" data-path="' + k + '" data-i="' + i + '" data-n="' + count + '">' + person(0, 0, 0.85, 'ds-crowd') + '</g>';
      ends += '<g class="ds-ret-home" transform="translate(' + homes[k][0] + ' ' + homes[k][1] + ')"><use href="#dsHouse" x="-16" y="-26" width="32" height="27"/>' +
        '<text class="ds-map-lbl ds-ret-name" x="24" y="-12">' + esc(r.name) + '</text>' +
        '<text class="ds-ret-count" x="24" y="8" data-to="' + r.v + '">' + esc(r.label) + '</text></g>';
    });
    var camp = '';
    for (var t = 0; t < 7; t++) camp += '<use class="ds-tent" href="#dsTent" x="' + (24 + (t % 4) * 24) + '" y="' + (124 + Math.floor(t / 4) * 22 + (t % 2) * 4) + '" width="22" height="18"/>';
    var label = 'Illustration: people walk from a camp back towards three homes. In 2025: Afghanistan 1.9 million returns, Syria 1.3 million, Sudan 651,500.';
    return scene('returns', svgOpen(W, H, label) + '<g class="ds-ret-camp">' + camp + '<text class="ds-map-lbl" x="70" y="196" text-anchor="middle">Camp or border</text></g>' + paths + walkers + ends + '</svg>' +
      '<p class="ds-key">Illustration: one walker for about 325,000 people.</p>', 'ds-vis-returns');
  }

  // Chapter 5: a plate fills with food; the wasted food piles up around it;
  // a magnifier finds the plate. 457 bins = 1,050 million ÷ 2.3 million tonnes.
  function plateScene() {
    // Round 4, step 2. Left: "Delivered", the plate with a few crumbs and its
    // label. Right: "Wasted" over the 457 bins. 1 plate = 1 bin = 2.3 million
    // tonnes, so the plate ends at the size of one bin. The magnifier comes in
    // from the bottom left, so it never passes over a label.
    // Phones get the same 457 bins in 13 columns instead of 25: a taller,
    // narrower drawing, so its labels stay readable.
    var narrow = !!(window.matchMedia && window.matchMedia('(max-width: 640px)').matches);
    var N = 457, COLS = narrow ? 13 : 25, ROWS = Math.ceil(N / COLS), X0 = 270, TOP = 34, bins = '';
    var Y0 = TOP + (ROWS - 1) * 12.5; // the bottom row
    for (var i = 0; i < N; i++) {
      var r = Math.floor(i / COLS), c = i % COLS;
      bins += '<use class="ds-bin" data-row="' + r + '" href="#dsBin" x="' + (X0 + c * 12) + '" y="' + (Y0 - r * 12.5) + '" width="9" height="11"/>';
    }
    var W = X0 + COLS * 12 + 6, px = 60, py = Y0 + 2; // the plate, at the foot, the size of one bin
    var H = py + 52; // room below for the magnifier and its handle
    // A few crumbs on the plate (in the plate's own units: it is 12 wide).
    var crumbs = [[-3.3, -0.8, 0.85, 0], [-1.7, -1.5, 0.65, 40], [0.1, -0.9, 0.95, 75], [1.9, -1.6, 0.6, 120], [3.2, -0.6, 0.75, 160],
      [-0.9, -0.1, 0.55, 210], [2.3, 0.15, 0.6, 290]].map(function (k) {
      var x = k[0], y = k[1], s = k[2], a = k[3] * Math.PI / 180;
      var pt = function (dx, dy) { return f1((x + dx * Math.cos(a) - dy * Math.sin(a)) * 10) / 10 + ' ' + f1((y + dx * Math.sin(a) + dy * Math.cos(a)) * 10) / 10; };
      return '<path class="ds-crumb" d="M' + pt(-s, -0.2 * s) + 'L' + pt(0.1 * s, -0.7 * s) + 'L' + pt(s, 0) + 'L' + pt(-0.2 * s, 0.6 * s) + 'Z"/>';
    }).join('');
    var scene_ = '<g class="ds-pile">' + bins + '</g>' +
      '<g class="ds-plate" transform="translate(' + px + ' ' + py + ')"><ellipse class="ds-plate-rim" rx="6" ry="2"/>' +
      '<g class="ds-food">' + crumbs + '</g></g>';
    var label = 'Illustration: a plate with a few crumbs of food, for the 2.3 million tonnes WFP delivered in 2025. Then 457 bins of the same size fill in, row by row, for the 1.05 billion tonnes the world wasted in 2022. A magnifier finds the plate, tiny beside the pile.';
    var R = 34, ly = py - 2;
    return pinned('plate',
      svgOpen(W, H, label) + // room below the plate for the whole magnifier
      '<defs><clipPath id="dsLensClip"><circle class="ds-lens-clip" cx="' + px + '" cy="' + ly + '" r="' + R + '"/></clipPath>' +
      '<g id="dsPlateScene">' + scene_ + '</g></defs>' +
      '<use href="#dsPlateScene"/>' +
      '<text class="ds-map-lbl ds-lbl-delivered" x="' + px + '" y="' + (py - (narrow ? 58 : 50)) + '" text-anchor="middle">Delivered</text>' +
      '<text class="ds-map-lbl ds-plate-lbl">' + (narrow ? ['2.3M tonnes', 'of food', 'delivered', 'by WFP'] : ['2.3M tonnes', 'of food delivered', 'by WFP']).map(function (t, k, arr) {
        var gap = narrow ? 19 : 16;
        return '<tspan x="100" y="' + (py - 4 + (k - (arr.length - 1) / 2) * gap) + '">' + t + '</tspan>';
      }).join('') + '</text>' +
      '<text class="ds-map-lbl ds-lbl-wasted" x="' + (W - 72) + '" y="' + (TOP - 6) + '" text-anchor="middle">Wasted</text>' +
      '<g class="ds-lens" data-x="' + px + '" data-y="' + ly + '" data-handle="dl">' + // handle down-left, away from the labels
      '<g clip-path="url(#dsLensClip)"><circle class="ds-lens-bg" cx="' + px + '" cy="' + ly + '" r="' + R + '"/>' +
      '<g class="ds-lens-zoom" data-k="4" transform="translate(' + px + ' ' + ly + ') scale(4) translate(' + (-px) + ' ' + (-ly) + ')"><use href="#dsPlateScene"/></g></g>' +
      '<circle class="ds-lens-rim" cx="' + px + '" cy="' + ly + '" r="' + R + '"/>' +
      '<line class="ds-lens-handle" x1="' + (px - 24) + '" y1="' + (ly + 24) + '" x2="' + (px - 46) + '" y2="' + (ly + 46) + '"/></g></svg>' +
      '<p class="ds-key">Illustration: 1 plate or 1 bin = 2.3 million tonnes of food.</p>',
      'ds-vis-food', '') + glassAfter('The world wastes ~450× what WFP delivers.†');
  }
  function glassAfter(text) { return '<p class="ds-glass ds-glass-static ds-glass-line" aria-hidden="true">' + esc(text) + '</p>'; }

  // Chapter 5: smallpox, 1945 to today. Before 1967 and the fall to 1977
  // are drawn as an illustration (no yearly counts on record); 1967, 1977,
  // 1979 and 1980 are the verified points.
  function smallpoxScene() {
    var X = function (y) { return 30 + (y - 1945) * (560 / (2026 - 1945)); };
    var Z = 160, HIGH = 46;
    var d = 'M' + f1(X(1945)) + ' ' + (HIGH + 8) + ' C ' + f1(X(1952)) + ' ' + (HIGH - 4) + ', ' + f1(X(1960)) + ' ' + (HIGH + 10) + ', ' + f1(X(1967)) + ' ' + HIGH +
      ' C ' + f1(X(1971)) + ' ' + (HIGH + 20) + ', ' + f1(X(1974)) + ' ' + (Z - 30) + ', ' + f1(X(1977)) + ' ' + Z + ' L ' + f1(X(2026)) + ' ' + Z;
    var marks = [[1967, HIGH, '1967 · WHO’s intensified eradication programme begins', 'start', -10],
      [1977, Z, '1977 · last natural case', 'start', -46], [1979, Z, '1979 · certified', 'start', -30], [1980, Z, '1980 · declared eradicated', 'start', -14]];
    var mk = marks.map(function (m, i) {
      return '<g class="ds-sp-mark" data-at="' + ((m[0] - 1945) / (2026 - 1945)).toFixed(3) + '" transform="translate(' + f1(X(m[0])) + ' ' + m[1] + ')"><circle r="4.5" fill="url(#dsGloss)"/>' +
        (i ? '<line class="ds-tl-lead" x1="0" y1="0" x2="' + (14 + i * 4) + '" y2="' + m[4] + '"/>' : '') +
        '<text class="ds-map-lbl" x="' + (i ? 18 + i * 4 : 8) + '" y="' + (i ? m[4] + 4 : -10) + '">' + esc(m[2]) + '</text>' +
        (i ? '' : '<text class="ds-map-lbl" x="8" y="6">about 2 million deaths that year</text>') + '</g>';
    }).join('');
    var label = 'Smallpox from 1945 to today. An illustrated line, not exact counts, until 1967, when WHO’s intensified eradication programme began and about 2 million people died of smallpox that year; then a steep fall to the last natural case in 1977, certification in 1979, declaration in 1980, and zero since.';
    return scene('smallpox', svgOpen(620, 200, label) +
      '<rect class="ds-sp-illus" x="' + f1(X(1945)) + '" y="20" width="' + f1(X(1977) - X(1945)) + '" height="' + (Z - 14) + '" rx="6"/>' +
      '<line class="ds-base" x1="30" y1="' + Z + '" x2="' + f1(X(2026)) + '" y2="' + Z + '"/>' +
      '<path class="ds-sp-line" pathLength="1" d="' + d + '"/>' + mk +
      [1945, 1967, 1980, 2026].map(function (y) { return '<text class="ds-axis" x="' + f1(X(y)) + '" y="' + (Z + 20) + '" text-anchor="middle">' + (y === 2026 ? 'today' : y) + '</text>'; }).join('') +
      '<g class="ds-cursor ds-sp-cursor" transform="translate(' + f1(X(2026)) + ' ' + Z + ')"><circle class="ds-cursor-halo" r="12"/><circle r="7" fill="url(#dsGloss)"/><text class="ds-cursor-lbl" y="-16" text-anchor="middle">0</text></g>' +
      '</svg><p class="ds-key">Shaded: illustration, not exact counts. Points: WHO dates.</p>', 'ds-vis-smallpox',
      ' data-x0="' + f1(X(1945)) + '" data-x1="' + f1(X(2026)) + '"');
  }

  // Chapter 5: the money stays in the circle; expertise arrives, is shared,
  // and stays after it leaves.
  function circleScene() {
    var N = [['coin', 'Pay'], ['worker', 'Worker'], ['shop', 'Shop'], ['market', 'Market'], ['home', 'Home']];
    var cx = 200, cy = 124, R = 82;
    var ICON = {
      coin: '<circle r="12" fill="url(#dsGloss)"/><text class="ds-coin-t" y="4.5" text-anchor="middle">$</text>',
      worker: '<use href="#dsPerson" x="-10" y="-13" width="20" height="24"/>',
      shop: '<path d="M-14 -4 L14 -4 L12 -12 H-12Z"/><rect x="-12" y="-4" width="24" height="15"/>',
      market: '<path d="M-14 11 L-8 -7 H8 L14 11Z"/><circle cx="0" cy="-11" r="4"/>',
      home: '<use href="#dsHouse" x="-13" y="-12" width="26" height="22"/>'
    };
    var pos = N.map(function (n, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / N.length; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    var nodes = N.map(function (n, i) {
      return '<g class="ds-node" data-i="' + i + '" transform="translate(' + f1(pos[i][0]) + ' ' + f1(pos[i][1]) + ')"><g class="ds-node-in"><circle class="ds-node-bg" r="22"/><g class="ds-node-ic">' + ICON[n[0]] + '</g></g>' +
        (n[0] === 'worker' ? '<circle class="ds-know" r="27"/>' : '') +
        '<text class="ds-map-lbl" y="' + (i === 0 ? -28 : 38) + '" text-anchor="middle">' + n[1] + '</text></g>';
    }).join('');
    var label = 'Illustration: money from a project goes to a worker, then a shop, a market and a home, and comes back round, so it stays in the local circle. International expertise arrives from outside, is shared with the local workers, and stays after it leaves.';
    return scene('circle', svgOpen(440, 260, label) +
      '<circle class="ds-loop-ring" cx="' + cx + '" cy="' + cy + '" r="' + R + '" pathLength="1"/>' + nodes +
      '<g class="ds-money" transform="translate(' + f1(pos[0][0]) + ' ' + f1(pos[0][1]) + ')"><circle r="6" fill="url(#dsGloss)"/></g>' +
      '<g class="ds-expert" transform="translate(' + f1(pos[1][0] + 34) + ' ' + f1(pos[1][1] - 6) + ')"><path class="ds-expert-arrow" d="M70 0 H10 M22 -10 L10 0 L22 10"/>' +
      '<text class="ds-map-lbl" x="74" y="4">expertise</text></g>' +
      '</svg><p class="ds-key">Illustration.</p>', 'ds-vis-circle', ' data-cx="' + cx + '" data-cy="' + cy + '" data-r="' + R + '"');
  }

  // Chapter 5: the 198 Parties to the Montreal Protocol, flag by flag
  // (fast), then all together. The list is the Ozone Secretariat's own.
  function flagsScene(parties) {
    var tiles = parties.map(function (p, i) {
      return '<li class="ds-fl" data-i="' + i + '" title="' + esc(p.name) + '"><img src="/static/flags/fi/' + p.flag + '.svg" alt="" width="24" height="18" loading="lazy" decoding="async"></li>';
    }).join('');
    var label = 'The flags of the 198 Parties to the Montreal Protocol (197 states and the European Union), shown one by one, then all together.';
    return scene('flags', '<div class="ds-fl-stage" role="img" aria-label="' + esc(label) + '">' +
      '<div class="ds-fl-one" aria-hidden="true"><img class="ds-fl-big" alt="" width="160" height="120"><span class="ds-fl-name"></span><span class="ds-fl-count"></span></div>' +
      '<ul class="ds-fl-grid" aria-hidden="true">' + tiles + '</ul></div>' +
      '<ul class="sr-only" aria-label="The 198 Parties">' + parties.map(function (p) { return '<li>' + esc(p.name) + '</li>'; }).join('') + '</ul>' +
      '<script type="application/json" class="ds-fl-data">' + JSON.stringify(parties.map(function (p) { return [p.name, p.flag]; })).replace(/</g, '\\u003c') + '</script>',
      'ds-vis-flags');
  }

  // Chapter 6: a pile of 400 icons for world military spending (one icon
  // = $6.75 billion: $2.7 trillion ÷ 400), and beside it the appeal (about
  // 5 coins) and peacekeeping (under one coin). A magnifier finds them.
  function weaponsScene() {
    var ICONS = ['#dsBullet', '#dsBill', '#dsRifle'], out = '', n = 0, rows = 20;
    for (var r = 0; r < rows && n < 400; r++) {
      var count = Math.min(400 - n, 2 * (rows - r) + 1);
      for (var c = 0; c < count; c++) {
        var x = 210 + (c - (count - 1) / 2) * 10, y = 236 - r * 10.5;
        out += '<use class="ds-wp" data-row="' + r + '" href="' + ICONS[(n * 7 + r) % 3] + '" x="' + f1(x - 4.5) + '" y="' + f1(y - 4.5) + '" width="9" height="9"/>';
        n++;
      }
    }
    // Pennies (round 3, step 3): copper, a lighter rim, a darker face, a soft
    // shadow, a plain emblem. 5 for the appeal (2 stacks of 2 and 1 lying
    // flat: $33B ÷ $6.75B ≈ 5) and 1 smaller for peacekeeping (its area is
    // 5.1 ÷ 6.75 of a full coin).
    function penny(cx, cy, r) {
      var ry = r * 0.42, t = r * 0.34;
      return '<g class="ds-penny" transform="translate(' + f1(cx) + ' ' + f1(cy) + ')">' +
        '<path class="ds-penny-edge" d="M' + f1(-r) + ' 0L' + f1(-r) + ' ' + f1(t) + 'A' + f1(r) + ' ' + f1(ry) + ' 0 0 0 ' + f1(r) + ' ' + f1(t) + 'L' + f1(r) + ' 0Z"/>' +
        '<ellipse class="ds-penny-face" rx="' + f1(r) + '" ry="' + f1(ry) + '"/>' +
        '<ellipse class="ds-penny-mark" rx="' + f1(r * 0.48) + '" ry="' + f1(ry * 0.48) + '"/></g>';
    }
    function stack(cx, base, r, count) {
      var t = r * 0.34, out = '<ellipse class="ds-penny-shadow" cx="' + f1(cx + 1) + '" cy="' + f1(base + t + 0.6) + '" rx="' + f1(r * 1.25) + '" ry="' + f1(r * 0.5) + '"/>';
      for (var i = 0; i < count; i++) out += penny(cx, base - i * t, r);
      return out;
    }
    var R = 3.6, rp = R * Math.sqrt(5.1 / 6.75);
    var coins = '<g class="ds-coin-a">' + stack(455, 238, R, 2) + stack(464.5, 238.5, R, 2) + stack(474, 239.5, R, 1) + '</g>' +
      '<g class="ds-coin-p">' + stack(500, 239.5, rp, 1) + '</g>';
    var lx = 464, ly = 236;
    var label = 'Illustration: a pile of 400 icons of weapons, bullets and banknotes for world military spending in 2024 ($2.7 trillion; one icon is about $6.75 billion). Beside it, about 5 coins for the 2026 UN humanitarian appeal ($33 billion, just over 1%) and less than one coin for peacekeeping in 2026/27 ($5.1 billion, under 0.5%). A magnifier finds the coins, drawn as small copper pennies.';
    return pinned('weapons', svgOpen(560, 262, label) +
      '<defs><linearGradient id="dsCopperFace" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--ds-copper-hi)"/><stop offset="1" style="stop-color:var(--ds-copper)"/></linearGradient>' +
      '<linearGradient id="dsCopperEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ds-copper)"/><stop offset="1" style="stop-color:var(--ds-copper-lo)"/></linearGradient>' +
      '<g id="dsWpScene"><g class="ds-wp-pile">' + out + '</g><g class="ds-coins-small">' + coins + '</g></g>' +
      '<clipPath id="dsWpLens"><circle cx="' + lx + '" cy="' + ly + '" r="40"/></clipPath></defs>' +
      '<use href="#dsWpScene"/>' +
      '<text class="ds-mt-lbl" x="210" y="34" text-anchor="middle">$2.7 trillion</text>' +
      '<text class="ds-map-lbl ds-mt-sub" x="210" y="52" text-anchor="middle">world military spending, 2024</text>' +
      '<line class="ds-base" x1="0" y1="242" x2="560" y2="242"/>' +
      '<g class="ds-lens" data-x="' + lx + '" data-y="' + ly + '"><g clip-path="url(#dsWpLens)"><circle class="ds-lens-bg" cx="' + lx + '" cy="' + ly + '" r="40"/>' +
      '<g class="ds-lens-zoom" data-k="2.8" transform="translate(' + lx + ' ' + ly + ') scale(2.8) translate(' + (-lx) + ' ' + (-ly) + ')"><use href="#dsWpScene"/></g></g>' +
      '<circle class="ds-lens-rim" cx="' + lx + '" cy="' + ly + '" r="40"/><line class="ds-lens-handle" x1="' + (lx + 28) + '" y1="' + (ly - 28) + '" x2="' + (lx + 54) + '" y2="' + (ly - 56) + '"/>' +
      '<text class="ds-lens-tag" data-for="a" x="' + lx + '" y="' + (ly - 48) + '" text-anchor="middle">humanitarian appeal 2026</text>' +
      '<text class="ds-lens-tag" data-for="p" x="' + lx + '" y="' + (ly - 48) + '" text-anchor="middle">peacekeeping</text></g>' +
      '</svg>' +
      '<div class="ds-glass-row">' + glass('Humanitarian appeal 2026 · $33 billion · just over 1%', 0, 0, 'ds-glass-static') +
      glass('Peacekeeping 2026/27 · $5.1 billion · under 0.5%', 0, 0, 'ds-glass-static ds-glass-sm') + '</div>' +
      '<p class="ds-key">Illustration: one icon ≈ $6.75 billion.†</p>', 'ds-vis-weapons');
  }

  // Chapter 6 (round 3, step 4): 20 people, each about 5%. The funded
  // share stand inside a shelter and each receives a coin; the rest wait
  // outside in the cold with nothing. 35% = 7 people; 34% = 6 and 80% of
  // a 7th.
  function cashScene(pct, needed, raised) {
    var funded = pct / 5, full = Math.floor(funded + 1e-9), part = +(funded - full).toFixed(2);
    var nIn = full + (part > 0 ? 1 : 0), nOut = 20 - nIn, uid = 'dsCash' + pct;
    var inPos = [[62, 196], [92, 196], [122, 196], [152, 196], [77, 152], [107, 152], [137, 152]];
    var outPos = [];
    for (var i = 0; i < nOut; i++) outPos.push([240 + (i % 7) * 30, i < 7 ? 152 : 198]);
    var people = '';
    inPos.slice(0, nIn).forEach(function (q, k) {
      var partial = part > 0 && k === nIn - 1;
      people += '<g class="ds-cash ds-cash-on" data-i="' + k + '"' + (partial ? ' data-part="' + part + '"' : '') + ' transform="translate(' + q[0] + ' ' + q[1] + ')">' +
        '<use class="ds-cash-p" href="#dsPerson" x="-10" y="-24" width="20" height="24"/>' +
        (partial ? '<clipPath id="' + uid + 'Clip"><rect class="ds-cash-fillrect" x="-10" y="' + f1(-24 * part) + '" width="20" height="' + f1(24 * part) + '"/></clipPath>' +
          '<use class="ds-cash-p ds-cash-pfill" href="#dsPerson" x="-10" y="-24" width="20" height="24" clip-path="url(#' + uid + 'Clip)"/>' : '') +
        '<g class="ds-cash-coin"><ellipse class="ds-penny-shadow" cx="9" cy="-9" rx="3.4" ry="1.3"/><circle class="ds-cash-coin-face" cx="8" cy="-12" r="3.4"/></g></g>';
    });
    outPos.forEach(function (q, k) {
      people += '<g class="ds-cash ds-cash-off" transform="translate(' + q[0] + ' ' + q[1] + ')"><use class="ds-cash-p" href="#dsPerson" x="-10" y="-24" width="20" height="24"/></g>';
    });
    var rain = '';
    for (var r = 0; r < 14; r++) rain += '<line x1="' + (226 + r * 15) + '" y1="70" x2="' + (216 + r * 15) + '" y2="88"/>';
    var who = part > 0 ? full + ' people and most of an ' + (full + 1) + 'th' : full + ' people';
    var label = 'Illustration: 20 people, each about 5%. ' + who + ' (' + pct + '%) stand inside a shelter and each receives a coin; ' + nOut + ' wait outside with nothing. ' + raised + ' raised of ' + needed + ' needed.';
    return scene('cash', svgOpen(440, 226, label) +
      '<defs><linearGradient id="' + uid + 'Copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--ds-copper-hi)"/><stop offset="1" style="stop-color:var(--ds-copper)"/></linearGradient></defs>' +
      '<g class="ds-cash-cold"><rect class="ds-cash-coldbg" x="214" y="40" width="222" height="180" rx="14"/><g class="ds-cash-rain">' + rain + '</g></g>' +
      '<path class="ds-cash-shelter" d="M14 214 L107 46 L200 214 Z"/><path class="ds-cash-shelter ds-cash-shelter-in" d="M40 214 L107 92 L174 214"/>' +
      '<text class="ds-map-lbl" x="107" y="34" text-anchor="middle">Funded</text>' +
      '<text class="ds-map-lbl" x="325" y="34" text-anchor="middle">Not funded</text>' +
      people.replace(/ds-cash-coin-face"/g, 'ds-cash-coin-face" style="fill:url(#' + uid + 'Copper)"') + '</svg>' +
      '<p class="ds-cash-key"><span>' + esc(needed) + ' needed</span><span class="ds-lbl-strong">' + esc(raised) + ' raised</span></p>' +
      '<p class="ds-key">Illustration: each person is about 5%.</p>', 'ds-vis-cash',
      ' data-pct="' + pct + '"');
  }

  // Chapter 6 (round 3, step 5): the Sahel as a tilted glass map. Three
  // pins (the three largest 2027 country budgets of the Sahel situation)
  // drop in, a glowing route joins them and ends in a glass label with the
  // situation's budget. Outlines: Natural Earth (sahel-geo.js).
  function sahelMap(rows, situation) {
    var G = window.SAHEL_GEO;
    if (!G) return '';
    var ox = 30, oy = 70, W = 560, H = 230;
    var pins = rows.filter(function (r) { return G.pins[r.name]; }).map(function (r) {
      var q = G.pins[r.name], t = tiltPt(q[0], q[1], ox, oy);
      return { name: r.name, need: r.need, x: t[0], y: t[1] };
    });
    var order = ['Mali', 'Burkina Faso', 'Niger'].map(function (n) { return pins.filter(function (p) { return p.name === n; })[0]; }).filter(Boolean);
    var grid = '';
    for (var gx = 0; gx <= G.w; gx += 40) grid += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + G.h + '"/>';
    for (var gy = 0; gy <= G.h; gy += 40) grid += '<line x1="0" y1="' + gy + '" x2="' + G.w + '" y2="' + gy + '"/>';
    var countries = Object.keys(G.countries).map(function (k) { return '<path class="ds-sg-land" d="' + G.countries[k] + '"/>'; }).join('');
    var route = '';
    order.forEach(function (p, i) {
      if (!i) { route = 'M' + f1(p.x) + ' ' + f1(p.y - 17); return; }
      var a = order[i - 1], mx = (a.x + p.x) / 2, my = Math.min(a.y, p.y) - 34;
      route += 'Q' + f1(mx) + ' ' + f1(my) + ' ' + f1(p.x) + ' ' + f1(p.y - 17);
    });
    var end = order[order.length - 1];
    var label = 'Tilted map of the Sahel with three pins: ' + order.map(function (p) { return p.name + ' ' + p.need; }).join(', ') +
      (situation ? '. A route joins them and ends at a label: Sahel situation, ' + situation + ' for 2027' : '') + '. Illustration; outlines from Natural Earth.';
    return pinned('sahel', '<div class="ds-sg-wrap">' + svgOpen(W, H, label, 'ds-sg-svg') +
      '<g class="ds-sg-floor" transform="' + tiltMatrix(ox, oy) + '">' + grid + '</g>' +
      '<g transform="' + tiltMatrix(ox, oy) + '"><path class="ds-sg-ctx" d="' + G.context + '"/></g>' +
      '<g transform="' + tiltMatrix(ox, oy + 7) + '">' + Object.keys(G.countries).map(function (k) { return '<path class="ds-sg-side" d="' + G.countries[k] + '"/>'; }).join('') + '</g>' +
      '<g transform="' + tiltMatrix(ox, oy) + '">' + countries + '</g>' +
      '<path class="ds-sg-glow" d="' + route + '" pathLength="1"/><path class="ds-sg-route" d="' + route + '" pathLength="1"/>' +
      order.map(function (p) { return '<g class="ds-sg-pin" data-name="' + esc(p.name) + '"><title>' + esc(p.name + ': ' + p.need + ' for 2027') + '</title>' + pin(p.x, p.y) +
        '<text class="ds-map-lbl ds-sg-name" x="' + f1(p.x + 11) + '" y="' + f1(p.y + 4) + '">' + esc(p.name) + '</text></g>'; }).join('') +
      '</svg>' +
      (situation ? glass('Sahel situation · ' + situation + ' for 2027', Math.min(78, (end.x / W) * 100), Math.max(6, ((end.y - 70) / H) * 100), 'ds-glass-c ds-sg-label') : '') +
      '</div>' +
      '<ul class="ds-need-list">' + order.map(function (p) {
        return '<li class="ds-need"><span class="ds-pin-dot" aria-hidden="true"></span><span class="ds-need-name">' + esc(p.name) + '</span><span class="ds-need-val">' + esc(p.need) + '</span></li>';
      }).join('') + '</ul>', 'ds-vis-sahel');
  }

  // ---------- the chapters ----------
  var html = [DEFS];

  // 0 · Intro (Saber's voice; version A of the two drafted on 7 December 2026)
  html.push('<section class="ds-intro" aria-label="Introduction">' +
    '<p class="ds-intro-lead" data-ds-reveal>For more than six years I have worked with refugee data.</p>' +
    '<p class="ds-intro-line" data-ds-reveal>Numbers, cash, surveys and the conversations behind them: quantitative and qualitative work, every day.</p>' +
    '<p class="ds-intro-line" data-ds-reveal>These are the numbers that stuck with me. Some get repeated, others get lost. I hope they help you understand our work too.</p>' +
    '</section>');

  // Hero: the slow timeline (story-scroll.js, scene "timeline")
  (function () {
    var y25 = series('forcibly_displaced', 2025), y24 = series('forcibly_displaced', 2024);
    var one70 = FACT['one-in-70'], trend = FACT['displacement-trend'];
    if (y25 !== 117800000 || y24 !== 123200000 || !one70) { warn('hero figures differ from unhcr-data.js'); return; }
    html.push('<section class="ds-hero ds-tl" id="dsHero" aria-labelledby="dsHero-h">' +
      timeline(trend, y25, y24) +
      '<div class="ds-tl-after">' +
      '<p class="ds-line">' + esc(one70.value) + ' people on Earth. End of 2025.</p>' +
      '<p class="ds-fewer" aria-label="Fewer, not few."><span class="ds-fewer-a" aria-hidden="true">Fewer,</span> <span class="ds-fewer-b" aria-hidden="true">not <span class="ds-few">few<span class="ds-few-u"></span></span>.</span></p>' +
      '<p class="ds-small">123.2M in 2024 → 117.8M in 2025.</p>' +
      meta('reported', 'End of 2015 to end of 2025', ['unhcr-global-trends-2025-report', 'unhcr-global-trends-2025-web', 'unhcr-figures-glance-series']) +
      '<p class="ds-disclaimer" role="note">A personal prototype by Saber. Not an official UNHCR or UN product, and not endorsed by either. Every figure links to the report it came from.</p>' +
      '</div></section>');
  })();

  // 1 · Most never leave
  (function () {
    var sy = FACT['syria-next-door'];
    var syLine = sy && check('3.7M of 4.9M', sy) ?
      subline('Syria: 3.7M of its 4.9M refugees live next door.', 'calculated', sy.period, sy.sources) : '';
    html.push(chapter(1, 'Most never leave',
      figure({ fact: 'idp-share', num: '58%', pattern: 'V', span: 'half', line: 'Never cross a border. Displaced inside their own country.', vis: stayMap() }) +
      figure({ fact: 'next-door', num: '65%', pattern: 'V', span: 'half', line: 'Of those who leave their country stay in a neighbouring one.',
        vis: sy ? syriaMap(sy) : '', tail: syLine }) +
      // Round 7: a sense of scale, not a share (the record's own caveat): sea arrivals include migrants
      // and people who fled in earlier years. Not the same as chapter 4's 3% (resettlement).
      figure({ fact: 'europe-sea', num: 'under 3%', pattern: 'V', span: 'full', cls: 'ds-card-big', line: 'A sense of scale: arrivals in Europe by sea, set against everyone who fled abroad in 2025.',
        vis: seaGrid(), after: '<p class="ds-small">≈154,500 sea arrivals ÷ 5.4M who fled across borders in 2025 = 2.9%.<span class="ds-dagger" aria-hidden="true">†</span> Arrivals include migrants and people who fled in earlier years, so this is a comparison, not a share.</p>' }) +
      caveat('Sea arrivals include migrants and people who fled in earlier years. 2,950 died or went missing.'),
      'dsMostNeverLeave'));
  })();

  // 2 · Countries with less budget host the most
  (function () {
    var hosts = FACT['largest-hosts'];
    var list = String(hosts.value).split('·').map(function (s) {
      var m = /^\s*(.+?)\s+([\d.]+)M\s*$/.exec(s);
      return m ? { name: m[1], v: parseFloat(m[2]) } : null;
    }).filter(Boolean);
    html.push(chapter(2, 'It is usually the countries with less budget that host the most.',
      '<div class="ds-fig ds-card ds-span-full" data-ds-reveal data-pattern="V">' + vis('hosts', hostRows(list)) +
        '<p class="ds-line">Five biggest hosts. One is in the EU.</p>' +
        meta(hosts.derivation, hosts.period, hosts.sources) + '</div>' +
      figure({ fact: 'per-inhabitant', num: '1 in 8', span: 'half', cls: 'ds-card-big', line: 'people in Lebanon is a refugee.', vis: oneIn('lebanon', 'Lebanon', 8) }) +
      figure({ fact: 'per-inhabitant', num: '1 in 4', span: 'half', cls: 'ds-card-big', line: 'people in Jordan is a refugee.', vis: oneIn('jordan', 'Jordan', 4) }) +
      caveat('Both include refugees under UNHCR’s mandate and Palestine refugees under UNRWA’s mandate.'),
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
    var lines = rows.map(function (r, i) {
      var f = FACT[r[0]];
      if (!check(r[3], f)) { warn('origin ' + r[1] + ' does not match its record'); return ''; }
      f.sources.forEach(function (s) { if (srcs.indexOf(s) < 0) srcs.push(s); });
      return '<li class="ds-origin ds-card ds-span-' + (i < 3 ? 'third' : 'half') + '" data-ds-reveal data-pattern="E"><span class="ds-origin-name">' + flag(r[2], 'ds-flag-lg') + esc(r[1]) + ' <span class="ds-origin-val ds-count">' + esc(r[3]) + '</span></span>' +
        '<span class="ds-origin-line">' + esc(r[4]) + '</span></li>';
    }).join('');
    html.push(chapter(3, 'Where they come from',
      '<ol class="ds-origins ds-span-full ds-grid ds-grid-sub">' + lines + '</ol>' +
      '<div class="ds-span-full" data-ds-reveal>' + meta('reported', 'End of 2025 · refugees and others in need of international protection', srcs) + '</div>',
      'dsWhereFrom'));
  })();

  // 4 · Home is not always safe
  (function () {
    var ro = FACT['returns-by-origin'];
    var rows = ro && check('651,500', ro) ? [
      { name: 'Afghanistan', v: 1900000, label: '1.9 million' },
      { name: 'Syria', v: 1300000, label: '1.3 million' },
      { name: 'Sudan', v: 651500, label: '651,500' }] : null;
    html.push(chapter(4, 'Home is not always safe',
      // Round 7: the chapter's three stories side by side: returns (4.4M) and resettlement (3%), each with its
      // own denominator, under the chapter's heading. Checked against Global Trends 2025: "Nearly 4.4 million
      // refugees returned to their countries of origin in 2025" (UNHCR's own total, not Syria plus Afghanistan).
      figure({ record: solution(4400000), num: '4.4M', pattern: 'A', span: 'half', cls: 'ds-home-card', line: 'Refugees returned to their country of origin in 2025. Many to insecurity and damaged homes.',
        derivation: 'reported', period: '2025', sources: ['unhcr-global-trends-2025-report'],
        vis: rows ? returnsPath(rows) : '',
        after: rows ? '<p class="ds-small">UNHCR\u2019s total for refugee returns in 2025, to 72 countries of origin. Over 90 per cent went back to three: Afghanistan, Syria and Sudan.</p>' : '' }) +
      figure({ fact: 'resettlement', num: '3%', pattern: 'V', span: 'half', cls: 'ds-rainy ds-home-card', line: 'of refugees who needed resettlement got a place in 2025. 97% still wait.', vis: tents(),
        after: '<p class="ds-small">81,800 arrived through resettlement or sponsorship, of the 2.9 million UNHCR estimated needed it: 2.8%, shown rounded.</p>' }) +
      caveat('UNHCR says many returns happened under adverse circumstances. A recorded return is not proof it was safe or voluntary.') +
      '<p class="ds-line ds-person ds-span-full" data-ds-reveal>Behind every number is a person.</p>' +
      '<div id="returnedVideoGrid" class="ds-video ds-span-full"></div>',
      'dsHomeNotSafe'));
  })();

  // 5 · What the UN delivers
  (function () {
    var body = '';
    body += figure({ fact: 'vaccine-doses', num: '3.2 billion', pattern: 'V', span: 'third', line: 'vaccine doses. 103 countries.', who: 'UNICEF',
      derivation: 'reported', sources: ['unicef-annual-report-2025'], vis: vaccine(false) });
    body += figure({ fact: 'vaccine-doses', num: '154 million', pattern: 'V', span: 'third', line: 'lives saved by vaccines in 50 years.', who: 'WHO-led study',
      derivation: 'reported', period: '1974 to 2024', sources: ['who-immunization-154m'], vis: vaccine(true) });
    body += figure({ fact: 'wfp-daily-cost', num: '$0.43', span: 'third', line: 'a day per person fed. 121 million people.', who: 'WFP' });
    var wd = FACT['waste-vs-delivered'], fd = FACT['wfp-food-delivered'], fw = FACT['food-wasted'];
    if (wd && check('450', wd) && check('2.3', fd) && check('1.05', fw)) {
      body += '<div class="ds-fig ds-card ds-span-full" data-ds-reveal data-pattern="A">' + plateScene() +
        '<p class="ds-line">Food delivered by WFP: 2.3M tonnes (2025). Food wasted worldwide: 1.05 billion tonnes (2022).</p>' +
        '<p class="ds-small">' + esc(wd.caveat) + '</p>' +
        meta('calculated', wd.period, ['wfp-who-we-are', 'unep-food-waste-2024']) + '</div>';
    } else warn('the food comparison does not match its records');
    var sp = FACT['smallpox-1967'];
    var spOk = sp && sp.events && check('2', sp);
    body += figure({ fact: 'smallpox', num: '0', pattern: 'A', count: false, span: 'full', line: 'smallpox deaths since 1980. The campaign cost $300M and saves $1B+ a year.', who: 'WHO',
      vis: spOk ? smallpoxScene() : '',
      after: spOk ? subline('1967: ' + sp.value + ' deaths that year, as the intensified eradication programme began.', sp.derivation, sp.period, sp.sources) : '' });
    body += figure({ fact: 'unops-paid-work', num: '26 million', pattern: 'A', span: 'half', line: 'days of paid local work. 10 million for women.', who: 'UNOPS', vis: circleScene() });
    var oz = FACT['ozone-parties'];
    body += figure({ fact: 'ozone-treaty', num: '198', pattern: 'A', span: 'half', line: 'countries signed to save the ozone layer. Healing by about 2066.', who: 'UNEP',
      sources: ['unep-ozone-key-facts'].concat(oz ? oz.sources : []),
      vis: oz && oz.parties && oz.parties.length === 198 ? flagsScene(oz.parties) : '' });
    html.push(chapter(5, 'What the UN delivers', body, 'dsDelivers'));
  })();

  // 6 · What it costs
  (function () {
    var body = '';
    var gho = FACT['gho-2026-appeal'], pk = FACT['peacekeeping-budget'], days = FACT['un-revenue-vs-military'];
    if (gho && check('5.1', pk) && check('2.7', days)) {
      body += figure({ fact: 'gho-2026-appeal', num: '$33 billion', pattern: 'A', span: 'full',
        line: 'The UN’s humanitarian appeal for 2026. Just over 1% of what the world spent on its militaries in 2024.',
        sources: ['un-news-gho-2026', 'ocha-gho-2026', 'un-sg-security-we-need', 'un-press-ga-ab-4513'],
        vis: weaponsScene(),
        tail: subline('The whole UN system’s yearly income = 9 days of world military spending.', days.derivation, days.period, days.sources) });
    } else warn('the money mountain does not match its records');
    body += figure({ fact: 'ocha-appeals', num: '35%', pattern: 'A', span: 'half', line: 'Of 2025 humanitarian appeals funded. 25M fewer people reached.',
      vis: cashScene(35, '$45.5B', '$16.0B') });
    body += figure({ fact: 'unhcr-2026-funded', num: '34%', pattern: 'A', span: 'half', line: 'Of UNHCR’s 2026 needs funded, by 27 November. $2.9B of $8.5B.',
      vis: cashScene(34, '$8.5B', '$2.9B') });
    // Where UNHCR needs it most: only situations whose 2027 budget is on record.
    var need = FACT['unhcr-2027-need'], sc = FACT['sahel-2027-countries'];
    if (need && check('7.137', need)) {
      var items = (need.situations || []).filter(function (s) { return F.sources[s.source]; }).map(function (s) {
        return '<li class="ds-need"><span class="ds-flag ds-flag-none" aria-hidden="true"></span><span class="ds-need-name">' + esc(s.name) + '</span>' +
          '<span class="ds-need-val">' + esc(s.need) + '</span></li>';
      }).join('');
      var pins = sc && check('84', sc) ? String(sc.value).split('·').map(function (x) {
        var m = /^\s*(.+?)\s+(\$\d+ million)\s*$/.exec(x); return m ? { name: m[1], need: m[2] } : null;
      }).filter(Boolean) : [];
      body += '<div class="ds-fig ds-needs ds-card ds-span-full" data-ds-reveal>' +
        '<h3 class="ds-needs-h">Where UNHCR needs it most</h3>' +
        '<p class="ds-line">UNHCR needs ' + esc(need.value) + ' for 2027.</p>' +
        '<ul class="ds-need-list">' + items + '</ul>' +
        (pins.length ? sahelMap(pins, ((need.situations || []).filter(function (x) { return /Sahel/.test(x.name); })[0] || {}).need) + '<p class="ds-small">' + esc(sc.detail.charAt(0).toUpperCase() + sc.detail.slice(1)) + '. ' + esc(sc.caveat) + '</p>' + meta(sc.derivation, sc.period, sc.sources) : '') +
        '<p class="ds-small">' + esc(need.caveat) + '</p>' +
        meta(need.derivation, need.period, need.sources) +
        '</div>';
      var donate = F.sources['unhcr-donate'], fund = FACT['unhcr-2026-funded'];
      if (donate) body += '<aside class="ds-donate-cta ds-card ds-span-full" data-ds-reveal aria-labelledby="dsDonateH">' +
        '<h3 class="ds-donate-h" id="dsDonateH">Help people forced to flee</h3>' +
        '<p class="ds-donate-why">By 27 November, UNHCR had raised $2.9 billion of the $8.5 billion it needed for 2026. Behind every gap on this page are people who did not get help.</p>' +
        '<p class="ds-donate-row"><a class="ds-donate" href="' + esc(donate.url) + '" target="_blank" rel="noopener">Donate to UNHCR</a>' +
        '<span class="ds-donate-note">Opens UNHCR’s official site. This site takes no donations.</span></p>' +
        '</aside>';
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
    // Boxes grouped by organisation, with a filter row and a search field.
    var ORDER = ['UNHCR', 'UNICEF', 'WHO', 'WFP', 'UNEP', 'UNOPS', 'OCHA', 'UN'];
    function groupOf(org) {
      var o = String(org || '');
      for (var k = 0; k < ORDER.length; k++) if (o.indexOf(ORDER[k]) === 0) return ORDER[k];
      return /^UN\b|United Nations/.test(o) ? 'UN' : o;
    }
    function typeOf(src) {
      if (src.published === 'live_page') return 'Live page';
      return /\.pdf(\?|$)/i.test(src.url) ? 'Report (PDF)' : 'Page';
    }
    var groups = {};
    USED.forEach(function (id) { var g = groupOf(F.sources[id].org); (groups[g] = groups[g] || []).push(id); });
    var names = Object.keys(groups).sort(function (a, b) {
      var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
    // The same list, shared with the About tab's "receipts" (one entry per
    // source, in the same groups, with the same date line).
    var shared = [];
    var boxes = names.map(function (g) {
      return groups[g].map(function (id) {
        var s = F.sources[id];
        var cached = GT && s.url === GT.url ? ' · cached copy, data as of 1 May 2026' : '';
        var vd = s.verified && /(\d{4}-\d{2}-\d{2})/.exec(s.verified);
        var searched = s.verified ? ' · checked on the official page' + (vd ? ', ' + fmtDate(vd[1]) : '') : '';
        shared.push({ id: id, group: g, org: s.org, title: s.title, url: s.url, published: s.published || '', date: fmtDate(s.published) + cached + searched, type: typeOf(s) });
        return '<li class="ds-src-box" data-org="' + esc(g) + '" data-text="' + esc((s.org + ' ' + s.title).toLowerCase()) + '" data-ds-reveal>' +
          '<span class="ds-src-org">' + esc(s.org) + '</span>' +
          '<a class="ds-src-title" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' +
          '<span class="ds-src-date">' + esc(fmtDate(s.published) + cached + searched) + '</span>' +
          '<span class="ds-src-type">' + esc(typeOf(s)) + '</span></li>';
      }).join('');
    }).join('');
    window.DASHBOARD_SOURCES = shared;
    var filters = '<button type="button" class="ds-src-chip" aria-pressed="true" data-org="">All</button>' +
      names.map(function (g) { return '<button type="button" class="ds-src-chip" aria-pressed="false" data-org="' + esc(g) + '">' + esc(g) + ' <span class="ds-src-n">' + groups[g].length + '</span></button>'; }).join('');
    foot.innerHTML =
      '<h2 class="ds-head">Sources</h2>' +
      '<div class="ds-src-tools"><div class="ds-src-filters" role="group" aria-label="Filter sources by organisation">' + filters + '</div>' +
      '<label class="ds-src-search"><span class="sr-only">Search sources</span><input type="search" id="dsSrcSearch" placeholder="Search sources…"></label></div>' +
      '<p class="ds-src-count" id="dsSrcCount" aria-live="polite"></p>' +
      '<ul class="ds-src-grid" id="dsSrcGrid">' + boxes + '</ul>' +
      '<div class="ds-src-notes-grid">' +
      '<section class="ds-src-notebox"><h3 class="ds-src-h">† Calculated here from reported figures</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>Sea arrivals: 154,500 ÷ 5.4M = 2.9%, under 3%. A sense of scale, not a share: arrivals include migrants and people who fled in earlier years.</li>' +
      '<li>Syria: 3.7M ÷ 4.9M = 76% of Syrian refugees live in neighbouring countries.</li>' +
      '<li>Resettlement: 81,800 ÷ 2.9M needing it = 2.8%, shown as 3%; 100% − 3% = 97% still waiting.</li>' +
      '<li>Food: 1,050M tonnes ÷ 2.3M tonnes = 457, about 450 times.</li>' +
      '<li>Humanitarian appeal: $33B ÷ $2.7T = 1.2%, just over 1%. Peacekeeping: $5.1B ÷ $2.7T = 0.19%, under 0.5%.</li>' +
      '<li>UN income vs military spending: $2.7T ÷ 365 = $7.4B a day; $67.6B ÷ $7.4B = 9.1 days.</li>' +
      '<li>UNHCR 2026: $2.9B ÷ $8.5B = 34%. (UNHCR’s 2025 needs were 37% funded: $3.9B of $10.6B.)</li>' +
      '<li>Weapons pile (illustration): $2.7T ÷ 400 icons = $6.75B an icon; appeal $33B ÷ $6.75B ≈ 5 coins; peacekeeping $5.1B ÷ $6.75B ≈ 0.76 of a coin.</li>' +
      '</ul></section>' +
      '<section class="ds-src-notebox"><h3 class="ds-src-h">Notes</h3>' +
      '<ul class="ds-src-notes">' +
      '<li>' + esc(FACT['one-in-70'].caveat) + '</li>' +
      (FACT['displacement-trend'] ? '<li>' + esc(FACT['displacement-trend'].caveat) + '</li>' : '') +
      (FACT['syria-next-door'] ? '<li>' + esc(FACT['syria-next-door'].caveat) + '</li>' : '') +
      '<li>Illustrations are drawn for this site. The country in chapter 1 is imaginary; map outlines are from Natural Earth (public domain); flags are from flag-icons (MIT licence).</li>' +
      '<li>' + esc(GT ? GT.comparability_warning : '') + '</li>' +
      '<li>The live map uses public UNHCR and UNOPS records through their APIs. It explores patterns; the chapters above hold the official totals.</li>' +
      '</ul></section></div>';
    // Filter and search: show only the matching boxes.
    var grid = document.getElementById('dsSrcGrid'), input = document.getElementById('dsSrcSearch'), countEl = document.getElementById('dsSrcCount');
    var org = '';
    var applyFilter = function () {
      var q = (input.value || '').trim().toLowerCase(), shown = 0;
      Array.prototype.forEach.call(grid.children, function (li) {
        var ok = (!org || li.getAttribute('data-org') === org) && (!q || li.getAttribute('data-text').indexOf(q) >= 0);
        li.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = shown + ' of ' + grid.children.length + ' sources';
    };
    Array.prototype.forEach.call(foot.querySelectorAll('.ds-src-chip'), function (b) {
      b.addEventListener('click', function () {
        org = b.getAttribute('data-org');
        Array.prototype.forEach.call(foot.querySelectorAll('.ds-src-chip'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        applyFilter();
      });
    });
    input.addEventListener('input', applyFilter);
    applyFilter();
  }

})();
