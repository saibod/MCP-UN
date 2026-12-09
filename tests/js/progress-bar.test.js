// The shared reading-progress bar (static/js/progress-bar.js), in jsdom.
//   cd tests/js && npm install && npm test
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const SRC = fs.readFileSync(path.join(__dirname, '../../static/js/progress-bar.js'), 'utf8');
const ABOUT_MOTION = fs.readFileSync(path.join(__dirname, '../../static/js/about-motion.js'), 'utf8');

// A page with the two tabs, the Dashboard active; the scroll listeners are counted.
async function page() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <section class="tab-panel active" id="tab-dashboard"><div id="dashStory"></div></section>
    <section class="tab-panel" id="tab-about"><div id="aboutRoot"></div></section></body></html>`,
    { runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const live = new Set();
  const add = w.addEventListener.bind(w), remove = w.removeEventListener.bind(w);
  w.addEventListener = (type, fn, o) => { if (type === 'scroll') live.add(fn); return add(type, fn, o); };
  w.removeEventListener = (type, fn, o) => { if (type === 'scroll') live.delete(fn); return remove(type, fn, o); };
  // Scroll geometry: a 3000px page in a 1000px window.
  Object.defineProperty(w.document.documentElement, 'scrollHeight', { configurable: true, get: () => 3000 });
  Object.defineProperty(w, 'innerHeight', { configurable: true, writable: true, value: 1000 });
  Object.defineProperty(w, 'scrollY', { configurable: true, writable: true, value: 0 });
  w.eval(SRC);
  await new Promise((r) => setTimeout(r, 20)); // the bars are created once the page has loaded
  return { w, doc: w.document, live };
}
const frame = (w) => new Promise((r) => w.requestAnimationFrame(() => setTimeout(r, 0)));
const scaleOf = (el) => parseFloat((el.querySelector('.sb-progress-fill').style.transform.match(/scaleX\(([\d.]+)\)/) || [0, 'NaN'])[1]);

test('both tabs render a bar; the Dashboard uses the blue variable, About keeps its colour', async () => {
  const { doc } = await page();
  const dash = doc.querySelector('#tab-dashboard .sb-progress'), about = doc.querySelector('#tab-about .sb-progress');
  assert.ok(dash && about, 'one bar per tab');
  assert.strictEqual(dash.style.getPropertyValue('--progress-color'), 'var(--un-blue)');
  assert.strictEqual(about.style.getPropertyValue('--progress-color'), 'var(--accent-dynamic)');
  assert.strictEqual(dash.getAttribute('aria-hidden'), 'true');
  assert.strictEqual(about.getAttribute('aria-hidden'), 'true');
  // About's bar is the same colour as before round 5's refactor (it was hard-wired to --accent-dynamic).
  assert.ok(!/ab-progress';\s*bar\.setAttribute/.test(ABOUT_MOTION), 'About no longer builds its own copy');
});

test('scrolling halfway fills the Dashboard bar to about 50%', async () => {
  const { w, doc } = await page();
  w.scrollY = 1000; // (3000 - 1000) / 2
  w.dispatchEvent(new w.Event('scroll'));
  await frame(w);
  const v = scaleOf(doc.querySelector('#tab-dashboard .sb-progress'));
  assert.ok(Math.abs(v - 0.5) < 0.01, `got ${v}`);
  w.scrollY = 5000; w.dispatchEvent(new w.Event('scroll')); await frame(w);
  assert.strictEqual(scaleOf(doc.querySelector('#tab-dashboard .sb-progress')), 1, 'clamped to 100%');
});

test('switching tabs shows one bar, keeps one scroll listener, and starts at the current position', async () => {
  const { w, doc, live } = await page();
  const dash = doc.querySelector('#tab-dashboard .sb-progress'), about = doc.querySelector('#tab-about .sb-progress');
  const shown = () => [dash, about].filter((b) => !b.hidden).length;
  assert.strictEqual(shown(), 1); assert.strictEqual(live.size, 1);
  w.scrollY = 1500;
  doc.getElementById('tab-dashboard').classList.remove('active');
  doc.getElementById('tab-about').classList.add('active');
  await frame(w);
  assert.strictEqual(shown(), 1, 'only the active tab shows its bar');
  assert.ok(dash.hidden && !about.hidden);
  assert.strictEqual(live.size, 1, 'one active scroll listener');
  doc.getElementById('tab-about').classList.remove('active');
  doc.getElementById('tab-dashboard').classList.add('active');
  await frame(w);
  assert.strictEqual(live.size, 1);
  assert.ok(Math.abs(scaleOf(dash) - 0.75) < 0.01, 'set straight to the current scroll position, no jump from 0');
});
