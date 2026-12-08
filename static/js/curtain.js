// ===================== About, section 1: "How does it work? Behind the curtain" (round 5, Part D) =====================
// A closed panel with a "+". Clicking it opens the panel, two theatre curtains
// cover it, then slide apart over --motion-slow (900ms) on --ease-out with a
// tiny sway, revealing the content. Closing: the curtains close over
// --motion-base, then the panel collapses. Reduced motion: a plain fade.
// The content is built (and its image loaded) only when the panel first opens.
// Every word and fact comes from README.md ("How one question travels", "The
// toolbox", "The report library", "What's on screen"); only trimmed for the screen.
(function () {
  'use strict';
  var host = document.getElementById('abCurtainHost');
  if (!host) return;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ms(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v ? parseFloat(v) * (v.indexOf('ms') > -1 ? 1 : 1000) : fallback;
  }

  host.innerHTML =
    '<div class="cu" id="abCurtain">' +
    '<h3 class="cu-head"><button type="button" class="cu-btn" aria-expanded="false" aria-controls="cuBody">' +
    '<span class="cu-title">How does it work? Behind the curtain</span><span class="ab-exp-icon" aria-hidden="true">+</span></button></h3>' +
    '<div class="cu-body" id="cuBody" inert><div class="cu-clip">' +
    '<div class="cu-stage"><div class="cu-content" id="cuContent"></div>' +
    '<div class="cu-rail" aria-hidden="true"></div>' +
    '<div class="cu-drape cu-left" aria-hidden="true"></div><div class="cu-drape cu-right" aria-hidden="true"></div></div>' +
    '</div></div></div>';

  var root = host.querySelector('.cu'), btn = root.querySelector('.cu-btn'), body = root.querySelector('.cu-body');
  var content = root.querySelector('.cu-content'), mounted = false, busy = null;

  // ---------- the content (README.md) ----------
  var TOOLS = [
    ['✅', 'Verified figures', [['get_verified_figure', 'How many people were forcibly displaced at end-2025?']]],
    ['🧭', 'UNHCR, live', [['get_refugee_population', 'How many Syrian refugees, 2020 to 2024?'], ['get_asylum_applications', 'Asylum applications in Germany last year?'],
      ['get_asylum_decisions', 'How many claims were recognised or rejected?'], ['get_demographics', 'Age and sex breakdown for refugees from Sudan?'],
      ['get_durable_solutions', 'Resettlement, returns, naturalisation?'], ['get_top_hosting_countries', 'Who hosts the most people?'],
      ['get_top_origin_countries', 'Where do most people flee from?']]],
    ['🏗️', 'UNOPS, live via IATI', [['get_unops_projects', 'Health projects in Ukraine?'], ['get_unops_top_countries', 'Where does UNOPS run the most projects?']]],
    ['📚', 'Reports', [['search_reports', 'Find the latest UNHCR Global Appeal.'], ['read_report', 'What does that report say about funding?']]],
    ['🌐', 'Official websites', [['search_official_web', 'Used last, only when the data and the reports are not enough.'], ['fetch_official_url', 'Reads pages from a short list of official UN websites.']]]
  ];
  var NODES = [['You', 'your question'], ['Kimi', 'picks a tool'], ['Tool', 'get_refugee_population'], ['UN data', 'UNHCR API or report library'], ['Answer', 'number, chart, source, year']];

  function liveCount(stat) {
    var li = document.querySelector('.ab-stat[data-stat="' + stat + '"]');
    var v = li && !li.hidden && li.querySelector('.ab-odo') && li.querySelector('.ab-odo').getAttribute('aria-label');
    return v ? esc(v) : null;
  }

  function build() {
    var reports = liveCount('reports'), agencies = liveCount('agencies');
    var steps = [
      ['You ask', 'in everyday language, for example “How many refugees from Syria between 2020 and 2024?” Follow-up questions keep the conversation\'s context.'],
      ['Saber picks a tool.', 'The AI model (Kimi K3.1 Pro, by Moonshot AI, with Kimi K2.6 as the backup) reads the question and decides which tool to use, with which filters.'],
      ['Real data comes back', 'from the UNHCR API, UNOPS via IATI, UN Data Commons or the report library. Not from the AI\'s memory.'],
      ['You get the answer:', 'the number, a chart, the source, the year, and what the number leaves out.']
    ].map(function (s, i) { return '<li class="cu-step" style="--i:' + i + '"><span class="cu-step-n">' + (i + 1) + '</span><p><strong>' + esc(s[0]) + '</strong> ' + esc(s[1]) + '</p></li>'; }).join('');
    var nodeW = 150, gap = 40, W = NODES.length * nodeW + (NODES.length - 1) * gap;
    var diagram = '<svg class="cu-diagram" viewBox="0 0 ' + W + ' 120" role="img" aria-label="The same trip, as the code sees it: your question goes to Kimi, Kimi calls a tool, the tool asks a UN data service or the report library, and the answer comes back with a chart.">' +
      NODES.map(function (n, i) {
        var x = i * (nodeW + gap);
        return (i ? '<line class="cu-link" data-i="' + i + '" x1="' + (x - gap + 4) + '" y1="60" x2="' + (x - 4) + '" y2="60"/>' : '') +
          '<g class="cu-node" data-i="' + i + '"><rect x="' + x + '" y="22" width="' + nodeW + '" height="76" rx="14"/>' +
          '<text x="' + (x + nodeW / 2) + '" y="55" text-anchor="middle" class="cu-node-t">' + esc(n[0]) + '</text>' +
          '<text x="' + (x + nodeW / 2) + '" y="78" text-anchor="middle" class="cu-node-s">' + esc(n[1]) + '</text></g>';
      }).join('') + '</svg>';
    var families = TOOLS.map(function (f, i) {
      return '<button type="button" class="cu-tab" role="tab" id="cuTab' + i + '" aria-controls="cuPanel' + i + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' +
        '<span aria-hidden="true">' + f[0] + '</span> ' + esc(f[1]) + '</button>';
    }).join('');
    var panels = TOOLS.map(function (f, i) {
      return '<div class="cu-tools" role="tabpanel" id="cuPanel' + i + '" aria-labelledby="cuTab' + i + '"' + (i ? ' hidden' : '') + '>' +
        f[2].map(function (t) { return '<div class="cu-tool"><code class="cu-chip">' + esc(t[0]) + '</code><span>' + esc(t[1]) + '</span></div>'; }).join('') + '</div>';
    }).join('');
    var door = function (n, title, line, locked) {
      return '<li class="cu-door' + (locked ? ' is-locked' : '') + '"><div class="cu-door-frame" aria-hidden="true"><div class="cu-door-leaf">' +
        (locked ? '<span class="cu-lock">🔒</span>' : '') + '</div></div>' +
        '<p><strong>Door ' + n + ', ' + esc(title) + '.</strong> ' + esc(line) + '</p>' + (locked ? '<p class="cu-403">403 Forbidden</p>' : '') + '</li>';
    };
    content.innerHTML =
      '<section class="cu-part"><h4>How one question travels</h4>' +
      '<figure class="cu-figure"><div class="cu-svg" id="cuPipeline" role="img" aria-label="Four steps: you ask in plain language; Saber, powered by Kimi, picks a tool; real data comes back from the UNHCR API, UNOPS via IATI, UN Data Commons or the report library; the answer arrives with a chart, source and year."></div></figure>' +
      '<ol class="cu-steps">' + steps + '</ol></section>' +
      '<section class="cu-part"><h4>The same trip, as the code sees it</h4><div class="cu-diagram-wrap" id="cuDiagram">' + diagram + '</div></section>' +
      '<section class="cu-part"><h4>Why use tools instead of just asking the AI?</h4>' +
      '<p>A language model will happily make up a number that sounds right. Here it never needs to: every number in an answer was handed to it by a tool a moment earlier.</p>' +
      '<div class="cu-versus"><div class="cu-vs cu-vs-guess"><p class="cu-vs-k">From the model\'s memory</p><p class="cu-vs-num" aria-label="a made-up number">?.? million</p><p>Sounds right. No source, no year.</p></div>' +
      '<div class="cu-vs cu-vs-tool"><p class="cu-vs-k">Handed over by a tool</p><p class="cu-vs-num"><code class="cu-chip">get_refugee_population</code></p><p>The UNHCR API\'s own number, with its source and year.</p></div></div></section>' +
      '<section class="cu-part"><h4>The toolbox: 14 things Saber can do</h4>' +
      '<p>A tool is a small function the AI is allowed to call. Each one asks one official source one kind of question. They are tried in this order: verified figures first, live data next, reports next, official websites last.</p>' +
      '<div class="cu-tabs" role="tablist" aria-label="Tool families">' + families + '</div>' + panels +
      '<p class="cu-note">The Chat also shows UN System Data Commons indicators live, each naming its source exactly as the UN publishes it. There is no AI in that part.</p></section>' +
      '<section class="cu-part"><h4>The report library: three doors, one locked</h4>' +
      '<p>Big UN websites sit behind bot protection that blocks cloud servers, so the reports reach the app through a door nobody can lock: their text is saved in the repository.' +
      (reports && agencies ? ' Right now the library holds ' + reports + ' reports from ' + agencies + ' UN agencies.' : '') + '</p>' +
      '<ol class="cu-doors">' + door(1, 'the cache', 'Each report the app reads is saved in the repository, so it is instant and free.') +
      door(2, 'the catalogue', 'A list of the official PDF addresses, so the app knows where to look.') +
      door(3, 'the live search', 'Still in the code, but the UNHCR website answers 403 to cloud servers. A fallback, not a plan.', true) + '</ol></section>' +
      '<section class="cu-part"><h4>What\'s on screen</h4><ul class="cu-screens">' +
      '<li><strong>📊 Dashboard.</strong> A story you scroll through, built from official totals in published reports. Every figure links to its source.</li>' +
      '<li><strong>💬 Chat.</strong> Questions in, answers with receipts out. Follow-ups keep context.</li>' +
      '<li><strong>👋 About.</strong> The person behind it, the full list of sources, and the projects that inspired it.</li></ul></section>';
    // The README's own picture, inline (so its four steps can light up one after another).
    fetch('/static/img/readme/pipeline.svg').then(function (r) { return r.ok ? r.text() : ''; }).then(function (svg) {
      var box = document.getElementById('cuPipeline');
      if (!box || !svg) return;
      box.innerHTML = svg.replace('<svg ', '<svg width="1200" height="560" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" ');
      Array.prototype.forEach.call(box.querySelectorAll('svg > g, svg > line, svg > text'), function (el, i) { el.classList.add('cu-reveal'); el.style.setProperty('--i', i); });
      requestAnimationFrame(function () { box.classList.add('is-in'); });
    }).catch(function () {});
    wireTabs();
    wireDiagram();
  }

  function wireTabs() {
    var tabs = Array.prototype.slice.call(content.querySelectorAll('.cu-tab'));
    function pick(k, focus) {
      tabs.forEach(function (t, i) {
        t.setAttribute('aria-selected', String(i === k)); t.tabIndex = i === k ? 0 : -1;
        document.getElementById('cuPanel' + i).hidden = i !== k;
      });
      if (focus) tabs[k].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pick((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true); }
      });
    });
  }

  // The nodes light up one after another as the panel scrolls through the window.
  function wireDiagram() {
    var wrap = document.getElementById('cuDiagram'), SS = window.ScrollScenes;
    if (!wrap) return;
    var nodes = wrap.querySelectorAll('.cu-node'), links = wrap.querySelectorAll('.cu-link');
    function draw(p) {
      var n = nodes.length;
      Array.prototype.forEach.call(nodes, function (g, i) { g.classList.toggle('is-lit', p >= i / n); });
      Array.prototype.forEach.call(links, function (l) { l.classList.toggle('is-lit', p >= (+l.getAttribute('data-i')) / n); });
    }
    if (REDUCED || !SS || !SS.add) { draw(1); return; }
    SS.add(wrap, { render: function (el, p) { draw(p); } }, { end: 0.35, free: true });
  }

  // ---------- opening and closing ----------
  function setOpen(open) {
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('.ab-exp-icon').textContent = open ? '−' : '+';
  }
  function open() {
    if (!mounted) { mounted = true; build(); }
    clearTimeout(busy);
    setOpen(true);
    body.removeAttribute('inert');
    root.classList.remove('is-closing');
    root.classList.add('is-open', 'is-covered');
    if (REDUCED) { root.classList.remove('is-covered'); root.classList.add('is-revealed'); return; }
    // The curtains cover the stage while it opens, then part.
    busy = setTimeout(function () {
      root.classList.remove('is-covered'); root.classList.add('is-revealed', 'is-parting');
      busy = setTimeout(function () { root.classList.remove('is-parting'); }, ms('--motion-slow', 900));
    }, ms('--motion-base', 520));
  }
  function close() {
    clearTimeout(busy);
    setOpen(false);
    body.setAttribute('inert', '');
    if (REDUCED) { root.classList.remove('is-open', 'is-revealed'); return; }
    root.classList.remove('is-parting', 'is-revealed'); root.classList.add('is-closing', 'is-covered');
    busy = setTimeout(function () { root.classList.remove('is-open', 'is-closing', 'is-covered'); }, ms('--motion-base', 520));
  }
  btn.addEventListener('click', function () { if (btn.getAttribute('aria-expanded') === 'true') close(); else open(); });
  window.SaberCurtain = { open: open, close: close };
})();
