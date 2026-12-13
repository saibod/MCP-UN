// ===================== The one-screen chat (round 6, Part E; MOTION.md section 22) =====================
// Layout and interface only: the questions still go through ask() and the
// same /api/ask-stream and /api/ask calls as before.
//
//   empty state       heading, the two model cards, the composer, suggestion
//                     chips and the live count, in one centred column
//   first message     the empty state fades out with a small rise
//                     (--motion-fast); the composer glides to the bottom
//                     dock (--motion-base, --ease-out; transform only)
//   conversation      only the thread scrolls; it follows new words only when
//                     the reader is already at the bottom, otherwise
//                     "Jump to latest" appears
//   New chat          the thread clears and the empty state fades back in
//
// Composer: grows from 1 to 6 lines; Enter sends, Shift+Enter makes a new
// line, nothing is sent while an input method is composing; the send button is
// disabled while empty and becomes a square Stop button while an answer
// streams; Up in an empty composer brings back the last question.
// Reduced motion: every change is instant.
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(id) { return document.getElementById(id); }
  function ms(name, fb) { return (typeof motionMs === 'function') ? motionMs(name, fb) : fb; }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  var app, scroller, thread, composer, input, sendBtn, jump, emptyEl, slotEmpty, slotDock;
  var stick = true, lastQuestion = '', streaming = false, abortCtl = null;
  var LINE_MAX = 6;

  // ---------- state ----------
  function state() { return app ? app.dataset.state : 'empty'; }

  function flip(el, from, run) {
    // Moves `el` (via run()), then plays it from where it was to where it is: transform only.
    run();
    if (reduce || !from || typeof el.animate !== 'function') return;
    var to = el.getBoundingClientRect();
    var dx = from.left - to.left, dy = from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
      { duration: ms('--motion-base', 520), easing: cssVar('--ease-out') || 'ease-out' });
  }

  function enterConversation() {
    if (!app || state() === 'conversation') return;
    var from = composer.getBoundingClientRect();
    var outgoing = emptyEl;
    // The empty state leaves over the thread, so the thread lays out at once underneath it.
    if (!reduce && typeof outgoing.animate === 'function') {
      var top = outgoing.offsetTop; // the column is the offset parent, and scrolls with it
      outgoing.classList.add('is-leaving');
      outgoing.style.top = top + 'px';
      var a = outgoing.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(calc(-1 * var(--rise-sm)))' }],
        { duration: ms('--motion-fast', 160), easing: cssVar('--ease-in-out') || 'ease-in-out', fill: 'forwards' });
      a.onfinish = function () { outgoing.classList.remove('is-leaving'); outgoing.style.top = ''; a.cancel(); };
    }
    app.dataset.state = 'conversation';
    twStop('Ask the data…');
    flip(composer, from, function () { slotDock.appendChild(composer); });
    scroller.scrollTop = 0;
    stick = true;
    updateJump();
  }

  function enterEmpty() {
    if (!app) return;
    if (state() === 'empty') return;
    app.dataset.state = 'empty';
    slotEmpty.appendChild(composer);
    tw.i = 0; tw.n = 0; tw.phase = 'type'; twStart();
    scroller.scrollTop = 0;
    if (!reduce && typeof emptyEl.animate === 'function') {
      emptyEl.animate([{ opacity: 0, transform: 'translateY(var(--rise-sm))' }, { opacity: 1, transform: 'none' }],
        { duration: ms('--motion-base', 520), easing: cssVar('--ease-out') || 'ease-out' });
    }
    updateJump();
  }

  // ---------- scrolling ----------
  function atBottom() { return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48; }
  function toBottom(smooth) {
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  }
  function updateJump() {
    var show = state() === 'conversation' && !atBottom();
    jump.hidden = !show;
  }
  // Called whenever the thread grows: follow it only if the reader was already at the bottom.
  function follow() { if (state() !== 'conversation') return; if (stick) toBottom(false); updateJump(); }

  // ---------- composer ----------
  function grow() {
    // While the Chat tab is hidden the box measures 0, which would squash the
    // composer to its padding and cut the placeholder in half. Keep the CSS
    // one-line height until it is on screen; the observer in init() measures
    // again the moment it appears.
    if (!input.getClientRects().length) return;
    input.style.height = 'auto';
    var cs = getComputedStyle(input);
    var line = parseFloat(cs.lineHeight) || 24;
    var pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    var max = line * LINE_MAX + pad;
    input.style.height = Math.min(input.scrollHeight, max) + 'px';
    input.style.overflowY = input.scrollHeight > max ? 'auto' : 'hidden';
  }
  function syncSend() {
    if (streaming) { sendBtn.disabled = false; return; }
    sendBtn.disabled = !input.value.trim();
  }
  function setStreaming(on) {
    streaming = on;
    app.classList.toggle('is-streaming', on);
    sendBtn.setAttribute('aria-label', on ? 'Stop' : 'Send');
    sendBtn.title = on ? 'Stop the answer' : 'Send';
    syncSend();
  }
  function submit() {
    if (streaming) { stop(); return; }
    if (!input.value.trim()) return;
    if (typeof ask === 'function') ask();
  }
  function stop() { if (abortCtl) abortCtl.abort(); }

  function wireComposer() {
    composer.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    input.addEventListener('input', function () { grow(); syncSend(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault(); submit(); return;
      }
      if (e.key === 'ArrowUp' && !input.value && lastQuestion) {
        e.preventDefault(); input.value = lastQuestion; grow(); syncSend();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
  }

  // ---------- message actions ----------
  var COPY_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.5A1.5 1.5 0 0 1 4.5 2h6"/></svg>';
  var RETRY_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7"/><path d="M13 2.5v3h-3"/></svg>';
  function actionBtn(cls, label, svg) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'msg-action ' + cls; b.setAttribute('aria-label', label); b.title = label;
    b.innerHTML = svg + '<span class="msg-action-text">' + label + '</span>';
    return b;
  }
  function copyText(text, btn) {
    var done = function () {
      var t = btn.querySelector('.msg-action-text'); if (!t) return;
      t.textContent = 'Copied'; btn.classList.add('is-done');
      setTimeout(function () { t.textContent = 'Copy'; btn.classList.remove('is-done'); }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else done();
  }
  function addActions(turn, getText, question) {
    var row = document.createElement('div');
    row.className = 'msg-actions';
    var c = actionBtn('msg-copy', 'Copy', COPY_SVG);
    c.addEventListener('click', function () { copyText(getText(), c); });
    row.appendChild(c);
    if (question != null) {
      var r = actionBtn('msg-retry', 'Retry', RETRY_SVG);
      r.addEventListener('click', function () { if (streaming) return; input.value = question; grow(); syncSend(); submit(); });
      row.appendChild(r);
    }
    turn.appendChild(row);
    return row;
  }

  // ---------- follow-up chips (Part F): from fixed templates, never a model call ----------
  // Shown only where they make sense for this answer.
  function followUps(answerText, data) {
    var out = [];
    var text = answerText || '';
    var hasNumber = /\d[\d,.]*\s*(%|per ?cent|million|billion|thousand|M\b|B\b|k\b)|\b\d{1,3}(,\d{3})+\b|\b\d+(\.\d+)?\b/.test(text.replace(/\b(19|20)\d\d\b/g, ''));
    var hasSources = !!(data && data.sources && data.sources.length);
    var years = (text.match(/\b(19[5-9]\d|20[0-4]\d)\b/g) || []);
    if (hasNumber && hasSources) out.push('What does this number leave out?');
    if (hasSources) out.push('Show me the source');
    if (hasNumber && years.length >= 1) out.push('Break it down by year');
    return out.slice(0, 3);
  }
  function addFollowUps(turn, answerText, data) {
    if (!data || data.category === 'off_topic' || data.category === 'greeting') return;
    var qs = followUps(answerText, data);
    if (!qs.length) return;
    var row = document.createElement('div');
    row.className = 'follow-ups';
    row.setAttribute('aria-label', 'Follow-up questions');
    qs.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip follow-up'; b.textContent = q;
      b.addEventListener('click', function () { if (streaming) return; input.value = q; grow(); syncSend(); submit(); });
      row.appendChild(b);
    });
    turn.appendChild(row);
  }

  // ---------- example questions typed into the empty composer (round 7) ----------
  // Placeholder text only: the composer's value is never touched, nothing is sent.
  // Types at --motion-stagger per letter, holds 2s, deletes at the site's 16ms
  // letter rhythm (MOTION.md section 3). Pauses while the composer is hovered or
  // focused (showing the whole question), stops once a message is sent, and
  // starts again after New chat. Screen readers get the whole question once, as
  // the composer's description, never letter by letter. Reduced motion: the
  // first question, still.
  var EXAMPLES = [
    'How many people were forcibly displaced at the end of 2025?',
    'Which countries host the largest refugee populations?',
    'How much of the 2025 humanitarian appeals was funded?',
    'What did UNOPS deliver across the world in 2025?',
    'How many children received treatment for severe wasting in 2025?'
  ];
  var tw = { i: 0, n: 0, phase: 'type', timer: null, running: false, hover: false };
  var HOLD_MS = 2000, DELETE_MS = 16;
  function twDescribe(text) { var d = $('questionExample'); if (d) d.textContent = 'Example question: ' + text; }
  function twIdle() { return state() === 'empty' && !input.value && !tw.hover && document.activeElement !== input; }
  function twStop(placeholder) {
    clearTimeout(tw.timer); tw.timer = null; tw.running = false;
    if (placeholder != null) input.placeholder = placeholder;
  }
  function twTick() {
    tw.timer = null;
    if (!twIdle()) { input.placeholder = EXAMPLES[tw.i]; tw.running = false; return; } // paused: show the whole question
    var q = EXAMPLES[tw.i], delay;
    if (tw.phase === 'type') {
      tw.n++; input.placeholder = q.slice(0, tw.n);
      if (tw.n >= q.length) { tw.phase = 'hold'; delay = HOLD_MS; } else delay = ms('--motion-stagger', 70);
    } else if (tw.phase === 'hold') {
      tw.phase = 'delete'; delay = DELETE_MS;
    } else {
      tw.n--; input.placeholder = q.slice(0, Math.max(0, tw.n));
      if (tw.n <= 0) { tw.i = (tw.i + 1) % EXAMPLES.length; tw.phase = 'type'; twDescribe(EXAMPLES[tw.i]); delay = ms('--motion-fast', 160); }
      else delay = DELETE_MS;
    }
    tw.timer = setTimeout(twTick, delay);
  }
  function twStart() {
    twDescribe(EXAMPLES[tw.i]);
    if (reduce) { input.placeholder = EXAMPLES[0]; return; }
    if (tw.timer || !twIdle()) return;
    tw.running = true;
    if (tw.phase === 'type' && tw.n === 0) input.placeholder = '';
    tw.timer = setTimeout(twTick, ms('--motion-stagger', 70));
  }
  function wireTypewriter() {
    composer.addEventListener('pointerenter', function () { tw.hover = true; });
    composer.addEventListener('pointerleave', function () { tw.hover = false; twStart(); });
    input.addEventListener('focus', function () { if (state() === 'empty') { twStop(EXAMPLES[tw.i]); } });
    input.addEventListener('blur', function () { if (state() === 'empty') twStart(); });
    input.addEventListener('input', function () { if (!input.value && state() === 'empty') twStart(); });
    twStart();
  }

  // ---------- the start columns (round 7) ----------
  var THEMES = ['Displacement', 'Refugee hosting', 'Humanitarian funding', 'UN operations', 'Health and development', 'Country data'];
  function wireStart() {
    Array.prototype.forEach.call(document.querySelectorAll('.start-card[data-q]'), function (b) {
      b.addEventListener('click', function () { if (streaming) return; input.value = b.dataset.q; grow(); syncSend(); submit(); });
    });
    var list = document.querySelector('#startThemes .theme-list');
    if (list && !list.children.length) {
      list.innerHTML = THEMES.map(function (t) {
        return '<li><button type="button" class="chip theme-chip" data-theme="' + t + '">' + t + '</button></li>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('.theme-chip'), function (b) {
        // Writes a question into the composer for the visitor to finish or send; never sends it.
        b.addEventListener('click', function () {
          input.value = 'What do the latest UN figures say about ' + b.dataset.theme.toLowerCase() + '?';
          grow(); syncSend(); twStop(); input.focus({ preventScroll: true });
          input.setSelectionRange(input.value.length, input.value.length);
        });
      });
    }
  }

  // ---------- the model selector in the header ----------
  function wireModel() {
    var sel = $('chatModelSel');
    if (!sel) return;
    sel.addEventListener('change', function () { if (window.__chatSources) window.__chatSources.select(sel.value); });
  }
  function sourceChanged(id) {
    if (app) app.dataset.source = id;
    var sel = $('chatModelSel'); if (sel && sel.value !== id) sel.value = id;
  }

  // ---------- the screen height while a phone keyboard is open ----------
  function wireViewport() {
    var vv = window.visualViewport;
    if (!vv) return;
    var set = function () {
      document.documentElement.style.setProperty('--vvh', vv.height + 'px');
      if (app && app.classList.contains('active') && window.scrollY && vv.height < window.innerHeight) window.scrollTo(0, 0);
    };
    vv.addEventListener('resize', set);
    set();
  }

  function init() {
    app = $('tab-chat'); scroller = $('chatScroll'); thread = $('chatThread'); composer = $('composer');
    input = $('question'); sendBtn = $('askBtn'); jump = $('jumpLatest'); emptyEl = $('chatEmpty');
    slotEmpty = $('composerSlotEmpty'); slotDock = $('composerSlotDock');
    if (!app || !scroller || !composer || !input) return;
    wireComposer(); wireModel(); wireViewport(); wireTypewriter(); wireStart();
    grow(); syncSend();
    scroller.addEventListener('scroll', function () { stick = atBottom(); updateJump(); }, { passive: true });
    jump.addEventListener('click', function () { stick = true; toBottom(true); input.focus({ preventScroll: true }); });
    if (typeof MutationObserver === 'function') new MutationObserver(follow).observe(thread, { childList: true, subtree: true, characterData: true });
    if (typeof ResizeObserver === 'function') new ResizeObserver(follow).observe(thread);
    // Re-measure when the composer appears (tab switch) or changes width.
    if (typeof ResizeObserver === 'function') {
      var lastW = 0;
      new ResizeObserver(function () {
        var w = composer.clientWidth;
        if (w && w !== lastW) { lastW = w; grow(); }
      }).observe(composer);
    }
    var nb = $('chatNewBtn'); if (nb) nb.addEventListener('click', function () { if (typeof newChat === 'function') newChat(); input.focus({ preventScroll: true }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  window.ChatLayout = {
    enterConversation: enterConversation,
    enterEmpty: enterEmpty,
    setStreaming: setStreaming,
    newAbort: function () { abortCtl = (typeof AbortController === 'function') ? new AbortController() : null; return abortCtl; },
    remember: function (q) { lastQuestion = q; },
    afterSend: function () { input.value = ''; grow(); syncSend(); input.focus({ preventScroll: true }); stick = true; follow(); },
    addActions: addActions,
    addFollowUps: addFollowUps,
    followUps: followUps,
    sourceChanged: sourceChanged,
    get state() { return state(); }
  };
})();
