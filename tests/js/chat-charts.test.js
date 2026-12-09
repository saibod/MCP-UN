// The chat's chart renderer (static/js/chat-charts.js), in jsdom.
//   cd tests/js && npm install && npm test
// The specs are fixtures made by chat_charts.py (tests/js/fixtures/chart-specs.json),
// so the renderer is tested on exactly what the server sends.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const SRC = fs.readFileSync(path.join(__dirname, '../../static/js/chat-charts.js'), 'utf8');
const SPECS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/chart-specs.json'), 'utf8'));

// A page with the renderer, prefers-reduced-motion set as asked, and a stand-in
// for Chart.js that records each chart's config (jsdom has no canvas).
function page(reduced) {
  const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: reduced && /reduce/.test(q), media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  const made = [];
  w.Chart = function (canvas, cfg) { made.push(cfg); this.canvas = canvas; this.options = cfg.options; this.data = cfg.data; this.update = () => {}; };
  w.eval(SRC);
  return { w, doc: w.document, made };
}

for (const type of ['stat', 'bar', 'line', 'stacked', 'share']) {
  test(`${type}: rendered from its spec, with the source chip and a data table`, () => {
    const { w, doc, made } = page(false);
    const spec = SPECS[type];
    assert.ok(w.ChatCharts.valid(spec));
    const fig = w.ChatCharts.render(spec);
    doc.getElementById('host').appendChild(fig);
    assert.ok(fig.classList.contains('cc-' + type));
    const chip = fig.querySelector('.cc-source');
    assert.ok(chip, 'source chip');
    if (spec.source.url) assert.strictEqual(chip.querySelector('a').getAttribute('href'), spec.source.url);
    const table = fig.querySelector('table.chart-value-table');
    assert.ok(table, 'data table');
    assert.ok(fig.querySelector('.cc-table').classList.contains('sr-only'), 'the table is for screen readers');
    assert.ok(table.querySelectorAll('tbody tr').length >= 1);
    if (type === 'stat') {
      assert.strictEqual(fig.querySelector('.cc-stat-num').textContent, spec.values[0].display);
      assert.ok(fig.querySelector('.cc-stat-delta').textContent.includes('calculated'));
      assert.strictEqual(made.length, 0, 'a stat card is plain HTML');
    } else if (type === 'share') {
      assert.strictEqual(fig.querySelectorAll('.cc-dot').length, 100);
      assert.strictEqual(fig.querySelectorAll('.cc-dot.is-on').length, Math.round(spec.values[0].value));
      assert.strictEqual(made.length, 0, 'a share is a dot grid, not a pie');
    } else {
      assert.strictEqual(made.length, 1, 'one Chart.js chart');
      const cfg = made[0];
      if (type === 'bar') {
        assert.strictEqual(cfg.options.indexAxis, 'y', 'horizontal');
        const data = cfg.data.datasets[0].data;
        assert.deepStrictEqual(data, [...data].sort((a, b) => b - a), 'sorted');
        assert.ok(data.length <= 10);
        assert.ok(cfg.options.plugins.ccValueLabels.show, 'values printed on the bars');
      }
      if (type === 'line') {
        const ds = cfg.data.datasets[0];
        const provisional = cfg.data.labels.indexOf('2022');
        assert.strictEqual(ds.pointRadius[provisional], 4);
        assert.notStrictEqual(ds.pointBackgroundColor[provisional], ds.borderColor, 'a provisional point is hollow');
      }
      if (type === 'stacked') assert.ok(cfg.options.scales.x.stacked && cfg.options.scales.y.stacked);
      assert.notStrictEqual(cfg.options.animation, false, 'animates when motion is allowed');
    }
  });
}

test('reduced motion: no animations anywhere', () => {
  const { w, doc, made } = page(true);
  for (const type of ['stat', 'bar', 'line', 'stacked', 'share']) {
    const fig = w.ChatCharts.render(SPECS[type]);
    doc.getElementById('host').appendChild(fig);
    assert.ok(fig.classList.contains('cc-still') && fig.classList.contains('is-in'), `${type}: final state at once`);
    assert.strictEqual(fig.querySelectorAll('[style*="--d:"]').length, 0, `${type}: no staggered dots`);
  }
  assert.strictEqual(made.length, 3);
  made.forEach((cfg) => assert.strictEqual(cfg.options.animation, false, 'Chart.js animation: false'));
});

test('without Chart.js, the table becomes the visible chart', () => {
  const { w, doc } = page(false);
  const fig = w.ChatCharts.render(SPECS.bar, { Chart: null });
  doc.getElementById('host').appendChild(fig);
  assert.strictEqual(fig.querySelector('canvas'), null);
  assert.ok(!fig.querySelector('.cc-table').classList.contains('sr-only'));
});

test('an incomplete spec is refused', () => {
  const { w } = page(false);
  assert.ok(!w.ChatCharts.valid({ type: 'bar', title: 'x', values: [] }));
  assert.ok(!w.ChatCharts.valid({ type: 'pie', title: 'x', source: {}, values: [1] }));
});
