/* Visual Math — core engine.
 * Shared by every topic: number formatting, settings, the animation clock,
 * narration with captions, the canvas stage with touch gestures, 1D/2D
 * cameras, tick generation, the frog, and answer widgets (keypad, choices).
 */
(function () {
  'use strict';
  var VM = window.VM = {};
  VM.CANCEL = { cancelled: true };

  // ---------------------------------------------------------------- numbers
  var MINUS = '−';
  VM.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  VM.lerp = function (a, b, t) { return a + (b - a) * t; };
  VM.roundTo = function (v, d) { var p = Math.pow(10, d); return Math.round(v * p) / p; };
  VM.isInt = function (v) { return Math.abs(v - Math.round(v)) < 1e-9; };
  VM.rint = function (lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); };
  VM.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  VM.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  VM.sign = function (v) { return v > 0 ? 1 : v < 0 ? -1 : 0; };
  /** Decimal places needed to show v exactly (up to max). */
  VM.decimals = function (v, max) {
    max = max == null ? 8 : max;
    for (var d = 0; d <= max; d++) if (Math.abs(VM.roundTo(v, d) - v) < 1e-9) return d;
    return max;
  };
  /** Format a number for display: true minus sign, no float noise. */
  /** Readable number that keeps its real digits: 1.25, 0.0039, 0.00000066 (never rounds a tiny number to 0). */
  VM.sig = function (v, digits) {
    if (v !== v) return 'undefined';
    if (!isFinite(v)) return v > 0 ? '∞' : MINUS + '∞';
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (a >= 0.01) return VM.fmt(v, a >= 100 ? 1 : 2);
    var d = Math.min(20, Math.ceil(-Math.log10(a)) + (digits || 2) - 1);
    var t = a.toFixed(d).replace(/0+$/, '').replace(/\.$/, '');
    return (v < 0 ? MINUS : '') + t;
  };
  VM.fmt = function (v, maxDec) {
    if (v !== v) return '?';
    if (!isFinite(v)) return v > 0 ? '∞' : MINUS + '∞';
    maxDec = maxDec == null ? 6 : maxDec;
    var r = VM.roundTo(v, maxDec);
    if (Math.abs(r) < 1e-12) r = 0;
    var s = String(Number(r.toFixed(maxDec)));
    if (s.indexOf('e') >= 0) s = r.toFixed(maxDec).replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('-', MINUS);
  };
  /** Format with a minus wrapped in parentheses when it follows an operator. */
  VM.fmtP = function (v, maxDec) { var s = VM.fmt(v, maxDec); return v < 0 ? '(' + s + ')' : s; };
  VM.pt = function (x, y) { return '(' + VM.fmt(x) + ', ' + VM.fmt(y) + ')'; };

  /** Turn a caption into something a text-to-speech voice reads well. */
  VM.speechText = function (t) {
    return String(t)
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{2B07}\u{2190}-\u{21FF}\u{2934}\u{2935}]/gu, ' ')
      .replace(/f\(([^()]*)\)/g, 'f of $1')
      .replace(/⟨([^⟩]*)⟩/g, 'arrow $1').replace(/θ/g, 'theta').replace(/°/g, ' degrees')
      .replace(/(\d)?√(\d+)\/(\d+)/g, function (m, k, r, d) { return (k ? k + ' times ' : '') + 'the square root of ' + r + ', over ' + d; })
      .replace(/√/g, 'the square root of ')
      .replace(/\|([^|]+)\|/g, 'the distance of $1 from zero')
      .replace(/(\d)\s*½/g, '$1 and a half').replace(/½/g, 'one half')
      .replace(/(\d)\s*⅓/g, '$1 and a third').replace(/⅓/g, 'one third')
      .replace(/(\d)\s*⅔/g, '$1 and two thirds').replace(/⅔/g, 'two thirds')
      .replace(/(\d)\s*¼/g, '$1 and a quarter').replace(/¼/g, 'one quarter')
      .replace(/(\d)\s*¾/g, '$1 and three quarters').replace(/¾/g, 'three quarters')
      .replace(/\bsin\b/g, 'sine').replace(/\bcos\b/g, 'cosine').replace(/\btan\b/g, 'tangent').replace(/\bcsc\b/g, 'cosecant').replace(/\bsec\b/g, 'secant').replace(/\bcot\b/g, 'cotangent')
      .replace(/π/g, ' pi ').replace(/α/g, 'alpha').replace(/β/g, 'beta')
      .replace(/([a-z0-9)])²/g, '$1 squared ')
      .replace(/(^|[\s(,=×÷+:])[−-](?=\d|\.\d|x\b|y\b)/g, '$1negative ')
      .replace(/ [−-] /g, ' minus ')
      .replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
      .replace(/ = /g, ' equals ').replace(/≠/g, ' is not equal to ')
      .replace(/ < /g, ' is less than ').replace(/ > /g, ' is greater than ')
      .replace(/(\d) R (\d)/g, '$1 remainder $2')
      .replace(/…/g, ' ')
      .replace(/\s+/g, ' ').trim();
  };

  // ---------------------------------------------------------------- storage & settings
  VM.store = {
    get: function (k, d) {
      try { var v = localStorage.getItem('visualmath.' + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('visualmath.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  VM.settings = Object.assign({ mute: false, real: false, notation: 'y', fractions: false },
    VM.store.get('settings', {}));
  var listeners = {};
  VM.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); };
  VM.emit = function (ev, a) { (listeners[ev] || []).forEach(function (fn) { fn(a); }); };
  /** Change a setting. opts.quiet: save it and update the header, but don't restart the screen. */
  VM.setSetting = function (k, v, opts) {
    VM.settings[k] = v;
    VM.store.set('settings', VM.settings);
    VM.emit('settings', { key: k, quiet: !!(opts && opts.quiet) });
  };

  // ---------------------------------------------------------------- runs, clock, tweens
  // Every mode/demo/question runs under a "run id". Starting something new
  // bumps the id, which cancels all waiting tweens, sleeps and narration.
  VM.runId = 0;
  var tweens = [];
  VM.newRun = function () {
    VM.runId++;
    tweens.forEach(function (tw) { tw.rej(VM.CANCEL); });
    tweens = [];
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    VM.caption(null);
    VM.cancelAsk();
    return VM.runId;
  };
  VM.alive = function (run) { return run === VM.runId; };
  VM.check = function (run) { if (run !== VM.runId) throw VM.CANCEL; };
  /** Run an async function, swallowing cancellation. */
  VM.guard = function (fn) {
    return Promise.resolve().then(fn).catch(function (e) { if (e !== VM.CANCEL) { console.error(e); } });
  };
  VM.ease = {
    inOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    lin: function (t) { return t; }
  };
  VM.speed = 1;  // tests can raise this to run animations faster
  VM.instant = false;  // while true, animations jump straight to their end (live slider redraws)
  /** Run an animation script with every tween/sleep/say finishing immediately. */
  VM.runInstant = async function (fn) {
    VM.instant = true;
    try { await fn(); } finally { VM.instant = false; VM.requestDraw(); }
  };
  VM.tween = function (dur, fn, ease) {
    var run = VM.runId;
    ease = ease || VM.ease.inOut;
    if (VM.instant) { try { fn(1, 1); } catch (e) { console.error(e); } return Promise.resolve(); }
    return new Promise(function (res, rej) {
      if (run !== VM.runId) return rej(VM.CANCEL);
      tweens.push({ t0: null, dur: Math.max(1, dur / VM.speed), fn: fn, ease: ease, res: res, rej: rej });
      VM.requestDraw();
    });
  };
  VM.sleep = function (ms) {
    var run = VM.runId;
    if (VM.instant) return Promise.resolve();
    return new Promise(function (res, rej) {
      setTimeout(function () { if (run === VM.runId) res(); else rej(VM.CANCEL); }, ms / VM.speed);
    });
  };

  var dirty = true;
  VM.requestDraw = function () { dirty = true; };
  function frame(now) {
    if (tweens.length) {
      var list = tweens.slice();
      for (var i = 0; i < list.length; i++) {
        var tw = list[i];
        if (tw.t0 == null) tw.t0 = now;
        var p = Math.min(1, (now - tw.t0) / tw.dur);
        try { tw.fn(tw.ease(p), p); } catch (e) { console.error(e); }
        if (p >= 1) { tweens.splice(tweens.indexOf(tw), 1); tw.res(); }
      }
      dirty = true;
    }
    if (dirty && VM.scene) {
      dirty = false;
      VM.drawScene();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- captions, narration, toasts
  var $ = function (id) { return document.getElementById(id); };
  VM.caption = function (text) {
    var el = $('caption');
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = text;
  };
  function readTime(t) { return Math.max(1300, String(t).length * 62); }
  VM.speakNow = function (text) {
    if (VM.settings.mute || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(VM.speechText(text));
      u.lang = 'en-US'; u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  };
  /** Show a caption and read it aloud; resolves when finished (or after reading time when muted). */
  VM.say = function (text, opts) {
    opts = opts || {};
    var run = VM.runId;
    if (VM.instant) return Promise.resolve();
    VM.caption(text);
    var minTime = opts.min || 0;
    var spoken = opts.spoken || text;
    if (VM.settings.mute || !window.speechSynthesis || !window.SpeechSynthesisUtterance || opts.silent) {
      return VM.sleep(Math.max(minTime, readTime(text) * (opts.fast ? 0.6 : 1)));
    }
    return new Promise(function (res, rej) {
      var done = false, started = Date.now(), timer;
      function finish() {
        if (done) return; done = true; clearTimeout(timer);
        var wait = Math.max(0, minTime - (Date.now() - started));
        setTimeout(function () { if (run === VM.runId) res(); else rej(VM.CANCEL); }, wait + 250);
      }
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(VM.speechText(spoken));
        u.lang = 'en-US'; u.rate = 0.95;
        u.onend = finish; u.onerror = finish;
        timer = setTimeout(finish, readTime(text) * 2.2 + 4000);
        window.speechSynthesis.speak(u);
      } catch (e) { timer = setTimeout(finish, readTime(text)); }
    });
  };
  var toastTimer;
  VM.toast = function (text, kind, ms) {
    var el = $('toast');
    if (!el) return;
    el.className = 'toast ' + (kind || 'info');
    el.textContent = text;
    el.hidden = false;
    // restart the pop animation
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, ms || 1100);
  };
  VM.readout = function (text) {
    var el = $('readout');
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
  };

  // ---------------------------------------------------------------- DOM helper
  VM.h = function (tag, props) {
    var el = document.createElement(tag);
    if (props) for (var k in props) {
      var v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return el;
  };
  /** A − value + stepper. opts: {value, step, min, max, name, onChange, format, allowDec} */
  VM.stepper = function (opts) {
    var value = opts.value;
    var valEl = VM.h('button', { class: 'val', type: 'button', 'aria-label': 'Type a number' });
    function set(v, quiet) {
      v = VM.clamp(VM.roundTo(v, 6), opts.min == null ? -999 : opts.min, opts.max == null ? 999 : opts.max);
      value = v;
      valEl.textContent = (opts.format || VM.fmt)(v);
      if (!quiet && opts.onChange) opts.onChange(v);
    }
    var el = VM.h('div', { class: 'stepper' },
      opts.name ? VM.h('span', { class: 'name', text: opts.name }) : null,
      VM.h('button', { type: 'button', 'aria-label': 'less', onclick: function () { set(VM.roundTo(value - (opts.step || 1), 6)); } }, MINUS),
      valEl,
      VM.h('button', { type: 'button', 'aria-label': 'more', onclick: function () { set(VM.roundTo(value + (opts.step || 1), 6)); } }, '+'));
    valEl.addEventListener('click', function () {
      var pop = VM.h('div', { style: 'position:fixed;inset:0;background:rgba(0,0,0,.25);display:grid;place-items:center;z-index:50' });
      var box = VM.h('div', { style: 'background:#fff;padding:14px;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,.25)' });
      pop.appendChild(box);
      document.body.appendChild(pop);
      var kp = VM.keypad({ neg: true, dec: opts.allowDec ? opts.allowDec() : false, initial: '', onSubmit: function (v) { pop.remove(); set(v); } });
      box.appendChild(kp.el);
      pop.addEventListener('click', function (e) { if (e.target === pop) pop.remove(); });
    });
    set(value, true);
    return { el: el, get: function () { return value; }, set: set };
  };

  /** Pop-up keypad for typing an exact number. opts: {title, neg, dec, onSubmit(v)} */
  VM.keypadPopup = function (opts) {
    var pop = VM.h('div', { class: 'popup-veil' });
    var box = VM.h('div', { class: 'popup-box' });
    if (opts.title) box.appendChild(VM.h('div', { class: 'popup-title', text: opts.title }));
    pop.appendChild(box);
    document.body.appendChild(pop);
    var kp = VM.keypad({ neg: opts.neg, dec: opts.dec, onSubmit: function (v) { pop.remove(); opts.onSubmit(v); } });
    box.appendChild(kp.el);
    if (opts.hint) box.appendChild(VM.h('div', { class: 'hint', text: opts.hint, style: 'margin-top:8px;max-width:260px' }));
    pop.addEventListener('click', function (e) { if (e.target === pop) { kp.cleanup(); pop.remove(); } });
    return pop;
  };
  /**
   * Number slider with a value chip; tap the chip to type an exact number
   * (the slider stretches if the number is past its end).
   * opts: {name, value, min, max, step, dec (bool or fn), neg, onInput(v) while dragging, onChange(v) when let go, format}
   */
  VM.slider = function (opts) {
    var min = opts.min, max = opts.max, value = opts.value;
    var dec = function () { return typeof opts.dec === 'function' ? opts.dec() : !!opts.dec; };
    var range = VM.h('input', { type: 'range', min: min, max: max, step: opts.step || 1, value: value });
    var chip = VM.h('button', { class: 'sv', type: 'button', title: 'Tap to type a number' });
    function show() { chip.textContent = (opts.format || VM.fmt)(value); }
    function stretch(v) {
      if (v < min) { min = Math.floor(v); range.min = min; }
      if (v > max) { max = Math.ceil(v); range.max = max; }
    }
    function set(v, quiet) {
      v = VM.roundTo(v, 6);
      stretch(v);
      value = v; range.value = v; show();
      if (!quiet) { if (opts.onInput) opts.onInput(v); if (opts.onChange) opts.onChange(v); }
    }
    range.addEventListener('input', function () { value = parseFloat(range.value); show(); if (opts.onInput) opts.onInput(value); });
    range.addEventListener('change', function () { if (opts.onChange) opts.onChange(value); });
    chip.addEventListener('click', function () {
      VM.keypadPopup({ title: opts.name ? 'Type ' + opts.name : 'Type a number', neg: opts.neg !== false, dec: dec(),
        hint: dec() ? null : 'Switch to Real numbers to type decimals.', onSubmit: function (v) { set(v); } });
    });
    var el = VM.h('div', { class: 'vslider' }, opts.name ? VM.h('span', { class: 'sname', text: opts.name }) : null, range, chip);
    set(value, true);
    /** Change the ends (e.g. to follow the visible window); the value is kept. */
    function setRange(lo, hi, step) {
      min = Math.min(lo, value); max = Math.max(hi, value);
      range.min = min; range.max = max; if (step) range.step = step; range.value = value;
    }
    return { el: el, get: function () { return value; }, set: set, setRange: setRange, range: range, chip: chip };
  };

  // ---------------------------------------------------------------- keypad & answer widgets
  /** opts: {neg, dec, onSubmit(value)} */
  VM.keypad = function (opts) {
    var text = opts.initial || '';
    var disp = VM.h('div', { class: 'display' });
    function show() { disp.textContent = text === '' ? '?' : text.replace('-', MINUS); }
    function press(k) {
      if (k === 'back') text = text.slice(0, -1);
      else if (k === 'neg') text = text.charAt(0) === '-' ? text.slice(1) : '-' + text;
      else if (k === '.') { if (text.indexOf('.') < 0) text += (text === '' || text === '-') ? '0.' : '.'; }
      else if (k === 'ok') {
        var v = parseFloat(text);
        if (text !== '' && isFinite(v)) { cleanup(); opts.onSubmit(v); }
        return;
      } else if (text.replace('-', '').replace('.', '').length < 7) text += k;
      show();
    }
    var keys = ['7', '8', '9', 'back', '4', '5', '6', 'neg', '1', '2', '3', '.', '0', 'ok'];
    var labels = { back: '⌫', neg: '+/' + MINUS, ok: '✓' };
    var el = VM.h('div', { class: 'keypad' }, disp);
    keys.forEach(function (k) {
      var b = VM.h('button', { type: 'button', class: k === 'ok' ? 'ok wide' : '', 'data-k': k, text: labels[k] || k,
        onclick: function () { press(k); } });
      if ((k === 'neg' && !opts.neg) || (k === '.' && !opts.dec)) b.disabled = true;
      el.appendChild(b);
    });
    function onKey(e) {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === '-' && opts.neg) press('neg');
      else if (e.key === '.' && opts.dec) press('.');
      else if (e.key === 'Enter') press('ok');
    }
    document.addEventListener('keydown', onKey);
    function cleanup() { document.removeEventListener('keydown', onKey); }
    show();
    return { el: el, cleanup: cleanup, press: press };
  };

  // A single pending "ask" at a time; cancelled by VM.newRun().
  var pendingAsk = null;
  VM.cancelAsk = function () {
    if (pendingAsk) { var p = pendingAsk; pendingAsk = null; p.cancel(); }
  };
  /** Ask for a number with the keypad inside container. */
  VM.askNumber = function (container, opts) {
    VM.cancelAsk();
    var run = VM.runId;
    return new Promise(function (res, rej) {
      var kp = VM.keypad({ neg: opts.neg, dec: opts.dec, onSubmit: function (v) { pendingAsk = null; res(v); } });
      container.appendChild(kp.el);
      pendingAsk = { cancel: function () { kp.cleanup(); rej(VM.CANCEL); }, run: run, keypad: kp };
    });
  };
  /** Ask the child to tap one of the labels; resolves with the index. */
  VM.askChoice = function (container, labels) {
    VM.cancelAsk();
    return new Promise(function (res, rej) {
      var wrap = VM.h('div', { class: 'choices' });
      labels.forEach(function (lab, i) {
        wrap.appendChild(VM.h('button', { type: 'button', class: 'choice', 'data-i': i, text: lab,
          onclick: function () {
            pendingAsk = null;
            Array.prototype.forEach.call(wrap.children, function (b) { b.disabled = true; });
            res(i);
          } }));
      });
      container.appendChild(wrap);
      pendingAsk = { cancel: function () { rej(VM.CANCEL); }, choices: wrap };
    });
  };
  /** Wait for a tap on the stage; resolves with {px, py}. */
  VM.askTap = function () {
    VM.cancelAsk();
    return new Promise(function (res, rej) {
      pendingAsk = { cancel: function () { rej(VM.CANCEL); }, tap: function (p) { pendingAsk = null; res(p); } };
    });
  };
  VM.markChoice = function (container, index, right) {
    var b = container.querySelector('.choice[data-i="' + index + '"]');
    if (b) b.classList.add(right ? 'right' : 'wrong');
  };

  // ---------------------------------------------------------------- stage & gestures
  VM.stage = { w: 800, h: 500, dpr: 1, ctx: null, el: null };
  VM.initStage = function () {
    var canvas = $('canvas'), host = $('stage');
    VM.stage.el = canvas;
    VM.stage.ctx = canvas.getContext('2d');
    function resize() {
      var r = host.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      VM.stage.w = Math.max(50, r.width); VM.stage.h = Math.max(50, r.height); VM.stage.dpr = dpr;
      canvas.width = Math.round(VM.stage.w * dpr); canvas.height = Math.round(VM.stage.h * dpr);
      if (VM.scene && VM.scene.onResize) VM.scene.onResize();
      VM.requestDraw();
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(host);
    window.addEventListener('resize', resize);
    resize();

    var pointers = {}, gesture = null;
    function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function ids() { return Object.keys(pointers); }
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      var p = local(e);
      pointers[e.pointerId] = p;
      if (ids().length === 1) {
        var handle = VM.scene && VM.scene.hit ? VM.scene.hit(p.x, p.y) : null;
        gesture = { kind: handle ? 'object' : 'pending', handle: handle, start: p, last: p, t: Date.now(), moved: 0 };
      } else if (ids().length === 2) {
        var a = pointers[ids()[0]], b = pointers[ids()[1]];
        gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!(e.pointerId in pointers) || !gesture) return;
      var p = local(e);
      pointers[e.pointerId] = p;
      var cam = VM.scene && VM.scene.cam;
      if (gesture.kind === 'pinch' && ids().length >= 2) {
        var a = pointers[ids()[0]], b = pointers[ids()[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (cam && VM.scene.zoomable !== false && gesture.d > 0) {
          cam.panBy(mid.x - gesture.mid.x, mid.y - gesture.mid.y);
          cam.zoomAt(mid.x, mid.y, d / gesture.d);
          VM.sceneChanged();
        }
        gesture.d = d; gesture.mid = mid;
        return;
      }
      var dx = p.x - gesture.last.x, dy = p.y - gesture.last.y;
      gesture.moved += Math.abs(dx) + Math.abs(dy);
      gesture.last = p;
      if (gesture.kind === 'object') {
        VM.scene.drag(gesture.handle, p.x, p.y);
        VM.requestDraw();
      } else if (gesture.moved > 8) {
        gesture.kind = 'pan';
        if (VM.scene && VM.scene.dragStage) { VM.scene.dragStage(dx, dy, p); VM.requestDraw(); }
        else if (cam && VM.scene.pannable !== false) { cam.panBy(dx, dy); VM.sceneChanged(); }
      }
    });
    function up(e) {
      if (!(e.pointerId in pointers)) return;
      delete pointers[e.pointerId];
      if (!gesture) return;
      if (gesture.kind === 'object') {
        if (VM.scene.dragEnd) VM.scene.dragEnd(gesture.handle);
        if (gesture.moved < 8 && Date.now() - gesture.t < 600) tapAt(gesture.start);
        gesture = null;
      } else if (gesture.kind === 'pending' && ids().length === 0) {
        if (gesture.moved < 10 && Date.now() - gesture.t < 700) tapAt(gesture.start);
        gesture = null;
      } else if (ids().length === 0) {
        gesture = null;
      }
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var cam = VM.scene && VM.scene.cam;
      if (!cam || VM.scene.zoomable === false) return;
      var p = local(e);
      cam.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
      VM.sceneChanged();
    }, { passive: false });
    function tapAt(p) {
      if (pendingAsk && pendingAsk.tap) { pendingAsk.tap({ px: p.x, py: p.y }); return; }
      if (VM.scene && VM.scene.tap) { VM.scene.tap(p.x, p.y); VM.requestDraw(); }
    }
    VM.simulateTap = tapAt;  // used by tests

    document.querySelectorAll('#zoom button').forEach(function (b) {
      b.addEventListener('click', function () {
        var cam = VM.scene && VM.scene.cam;
        if (!cam) return;
        var z = b.getAttribute('data-z');
        if (z === 'fit') { if (VM.scene.home) VM.scene.home(true); }
        else cam.zoomAt(VM.stage.w / 2, VM.stage.h / 2, z === 'in' ? 1.6 : 1 / 1.6);
        VM.sceneChanged();
      });
    });
  };
  VM.setScene = function (scene) {
    VM.scene = scene;
    var z = $('zoom');
    if (z) z.hidden = !(scene && scene.cam && scene.zoomable !== false);
    if (scene && scene.onResize) scene.onResize();
    VM.readout(null);
    VM.requestDraw();
  };
  VM.sceneChanged = function () {
    if (VM.scene && VM.scene.onView) VM.scene.onView();
    VM.requestDraw();
  };
  VM.drawScene = function () {
    var s = VM.stage, ctx = s.ctx;
    if (!ctx) return;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);
    if (VM.scene && VM.scene.draw) {
      try { VM.scene.draw(ctx, s.w, s.h); } catch (e) { console.error(e); }
    }
  };

  // ---------------------------------------------------------------- cameras
  /** 1D camera: c = value at screen centre, s = pixels per unit. */
  function Camera1D() { this.c = 0; this.s = 50; this.minS = 0.4; this.maxS = 1e9; }
  Camera1D.prototype.x = function (v) { return VM.stage.w / 2 + (v - this.c) * this.s; };
  Camera1D.prototype.v = function (px) { return this.c + (px - VM.stage.w / 2) / this.s; };
  Camera1D.prototype.lo = function () { return this.v(0); };
  Camera1D.prototype.hi = function () { return this.v(VM.stage.w); };
  Camera1D.prototype.zoomAt = function (px, py, f) {
    var v = this.v(px);
    this.s = VM.clamp(this.s * f, this.minS, this.maxS);
    this.c = v - (px - VM.stage.w / 2) / this.s;
  };
  Camera1D.prototype.panBy = function (dx) { this.c -= dx / this.s; };
  Camera1D.prototype.target = function (lo, hi, frac) {
    frac = frac || 0.84;
    var span = Math.max(hi - lo, 1e-9);
    return { c: (lo + hi) / 2, s: VM.clamp(VM.stage.w * frac / span, this.minS, this.maxS) };
  };
  Camera1D.prototype.fit = function (lo, hi, frac) { var t = this.target(lo, hi, frac); this.c = t.c; this.s = t.s; VM.sceneChanged(); };
  Camera1D.prototype.flyTo = function (lo, hi, dur, frac) {
    var self = this, t = this.target(lo, hi, frac);
    var c0 = this.c, s0 = this.s, l0 = Math.log(s0), l1 = Math.log(t.s);
    // Keep the motion smooth when zooming a lot: interpolate the screen-space centre.
    return VM.tween(dur == null ? 900 : dur, function (k) {
      var s = Math.exp(VM.lerp(l0, l1, k));
      self.s = s;
      var w = (s0 === t.s) ? k : (1 / s0 - 1 / s) / (1 / s0 - 1 / t.s);
      self.c = VM.lerp(c0, t.c, isFinite(w) ? VM.clamp(w, 0, 1) : k);
      VM.sceneChanged();
    });
  };
  VM.Camera1D = Camera1D;

  /** 2D camera: (cx, cy) = world point at screen centre, s = pixels per unit, y up. */
  function Camera2D() { this.cx = 0; this.cy = 0; this.s = 40; this.minS = 2; this.maxS = 1e7; }
  Camera2D.prototype.sx = function (x) { return VM.stage.w / 2 + (x - this.cx) * this.s; };
  Camera2D.prototype.sy = function (y) { return VM.stage.h / 2 - (y - this.cy) * this.s; };
  Camera2D.prototype.wx = function (px) { return this.cx + (px - VM.stage.w / 2) / this.s; };
  Camera2D.prototype.wy = function (py) { return this.cy - (py - VM.stage.h / 2) / this.s; };
  Camera2D.prototype.zoomAt = function (px, py, f) {
    var x = this.wx(px), y = this.wy(py);
    this.s = VM.clamp(this.s * f, this.minS, this.maxS);
    this.cx = x - (px - VM.stage.w / 2) / this.s;
    this.cy = y + (py - VM.stage.h / 2) / this.s;
  };
  Camera2D.prototype.panBy = function (dx, dy) { this.cx -= dx / this.s; this.cy += dy / this.s; };
  Camera2D.prototype.target = function (x0, x1, y0, y1, frac) {
    frac = frac || 0.86;
    var s = Math.min(VM.stage.w * frac / Math.max(x1 - x0, 1e-9), VM.stage.h * frac / Math.max(y1 - y0, 1e-9));
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s: VM.clamp(s, this.minS, this.maxS) };
  };
  Camera2D.prototype.fit = function (x0, x1, y0, y1, frac) {
    var t = this.target(x0, x1, y0, y1, frac); this.cx = t.cx; this.cy = t.cy; this.s = t.s; VM.sceneChanged();
  };
  Camera2D.prototype.flyTo = function (x0, x1, y0, y1, dur, frac) {
    var self = this, t = this.target(x0, x1, y0, y1, frac);
    var a = { cx: this.cx, cy: this.cy, l: Math.log(this.s) }, lb = Math.log(t.s);
    return VM.tween(dur == null ? 900 : dur, function (k) {
      self.cx = VM.lerp(a.cx, t.cx, k); self.cy = VM.lerp(a.cy, t.cy, k);
      self.s = Math.exp(VM.lerp(a.l, lb, k));
      VM.sceneChanged();
    });
  };
  VM.Camera2D = Camera2D;

  // ---------------------------------------------------------------- ticks
  /**
   * Tick marks for the visible range [lo, hi] at s px/unit.
   * Returns { list: [{v, k}], step, kMin, labelStep, labelDec }:
   *   k = how "round" the tick is (v is a multiple of 10^k) — used for tick height.
   */
  VM.ticks = function (lo, hi, s, opts) {
    opts = opts || {};
    var minPx = opts.minPx || 7;
    var kMin = Math.ceil(Math.log10(minPx / s));
    if (opts.integerOnly) kMin = Math.max(kMin, 0);
    var step = Math.pow(10, kMin);
    var i0 = Math.ceil(lo / step), i1 = Math.floor(hi / step);
    if (i1 - i0 > 4000) { i0 = i1 - 4000; }
    // label step: the smallest 1-2-5 step whose labels fit side by side
    var charPx = opts.charPx || 10, padPx = opts.padPx || 16;
    var e = Math.floor(Math.log10(18 / s)), labelStep = null;
    for (var tries = 0; tries < 14 && labelStep == null; tries++, e++) {
      for (var j = 0; j < 3; j++) {
        var st = [1, 2, 5][j] * Math.pow(10, e);
        if (opts.integerOnly && st < 1) continue;
        var d = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
        var chars = Math.max(VM.fmt(lo, d).length, VM.fmt(hi, d).length, 1);
        if (st * s >= chars * charPx + padPx) { labelStep = st; break; }
      }
    }
    if (labelStep == null) labelStep = Math.pow(10, Math.ceil(Math.log10(hi - lo || 1)));
    var labelDec = Math.max(0, -Math.floor(Math.log10(labelStep) + 1e-9));
    var list = [];
    for (var i = i0; i <= i1; i++) {
      var k = kMin, m = i;
      while (m !== 0 && m % 10 === 0 && k < kMin + 8) { m = m / 10; k++; }
      if (i === 0) k = kMin + 8;
      var v = VM.roundTo(i * step, Math.max(0, -kMin));
      var lab = Math.abs(v / labelStep - Math.round(v / labelStep)) < 1e-6;
      list.push({ v: v, k: k, label: lab });
    }
    return { list: list, step: step, kMin: kMin, labelStep: labelStep, labelDec: labelDec };
  };
  VM.tickName = function (step) {
    var names = { 0: 'ones', '-1': 'tenths (0.1)', '-2': 'hundredths (0.01)', '-3': 'thousandths (0.001)', '-4': 'ten-thousandths (0.0001)',
      '-5': 'hundred-thousandths (0.00001)', '-6': 'millionths (0.000001)', 1: 'tens', 2: 'hundreds', 3: 'thousands' };
    var k = Math.round(Math.log10(step));
    return names[k] || ('1/' + VM.fmt(Math.pow(10, -k)) + ' of a one');
  };

  // ---------------------------------------------------------------- drawing helpers
  VM.colors = {
    ink: '#1d2433', muted: '#667085', grid: '#ece5d8', axis: '#1d2433',
    pos: '#c2410c', neg: '#1c64c4', hop: '#f08c00', hop2: '#7048e8', result: '#7048e8',
    good: '#2b8a3e', bad: '#c92a2a', frog: '#37b24d', frogDark: '#2b8a3e',
    half: '#e8590c', third: '#2f9e44', quarter: '#1c7ed6'
  };
  /** "(x − 2)", "(x + 3)" or just "x". */
  VM.shiftTxt = function (v, c) { return Math.abs(c) < 1e-12 ? v : '(' + v + (c < 0 ? ' + ' + VM.sig(-c) : ' − ' + VM.sig(c)) + ')'; };
  /** A key in a corner: items [{text, color}]. */
  VM.drawLegend = function (ctx, items, x, y, opts) {
    opts = opts || {};
    ctx.save();
    ctx.font = VM.font(opts.size || 16, 750);
    var W = 0;
    items.forEach(function (it) { W = Math.max(W, ctx.measureText(it.text).width); });
    var H = items.length * 24 + 10;
    if (opts.right) x = x - W - 36;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.strokeStyle = '#d8cfbf'; ctx.lineWidth = 1.5;
    VM.roundRect(ctx, x, y, W + 36, H, 10); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    items.forEach(function (it, i) {
      var yy = y + 17 + i * 24;
      ctx.fillStyle = it.color || C.ink; ctx.fillRect(x + 10, yy - 2, 14, 4);
      ctx.fillText(it.text, x + 30, yy);
    });
    ctx.restore();
  };
  /** Round up to a "nice" number: 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8 × 10ⁿ. */
  VM.niceCeil = function (v) {
    if (!(v > 0) || !isFinite(v)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p, steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (m <= steps[i] + 1e-9) return steps[i] * p;
    return 10 * p;
  };
  VM.font = function (px, weight) { return (weight || 600) + ' ' + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; };
  VM.roundRect = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  /** A label in a rounded white bubble centred at (x, y). */
  VM.bubble = function (ctx, text, x, y, opts) {
    opts = opts || {};
    ctx.font = VM.font(opts.size || 18, opts.weight || 700);
    var w = ctx.measureText(text).width + 16, h = (opts.size || 18) + 12;
    x = VM.clamp(x, w / 2 + 4, VM.stage.w - w / 2 - 4);
    ctx.fillStyle = opts.bg || 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = opts.border || opts.color || VM.colors.ink;
    ctx.lineWidth = 2;
    VM.roundRect(ctx, x - w / 2, y - h / 2, w, h, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts.color || VM.colors.ink;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  };
  VM.dot = function (ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = 2.5; ctx.strokeStyle = stroke; ctx.stroke(); }
  };
  VM.arrowHead = function (ctx, x, y, angle, size, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-size, -size * 0.55); ctx.lineTo(-size, size * 0.55); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
  };

  /** The frog. (x, y) = where its feet touch; facing = 1 (right) or -1 (left). */
  VM.drawFrog = function (ctx, x, y, size, facing, opts) {
    opts = opts || {};
    var k = size / 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k * (facing < 0 ? -1 : 1), k * (opts.squash || 1));
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    var body = opts.color || VM.colors.frog, dark = VM.colors.frogDark;
    // back leg
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-11, -7, 11, 7, -0.3, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -16, 18, 14, 0, 0, Math.PI * 2); ctx.fill();
    // belly
    ctx.fillStyle = '#d3f9d8';
    ctx.beginPath(); ctx.ellipse(5, -11, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    // front foot
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(10, -2, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    // eyes
    [[-3, -30], [10, -30]].forEach(function (e) {
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(e[0], e[1], 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e[0] + 0.5, e[1] - 0.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d2433'; ctx.beginPath(); ctx.arc(e[0] + 2, e[1] - 0.5, 2.6, 0, Math.PI * 2); ctx.fill();
    });
    // smile
    ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(9, -18, 6, 0.25, Math.PI - 0.6); ctx.stroke();
    ctx.restore();
  };

  /** Quadratic arc point at t between (x1,y) and (x2,y) peaking `h` px above. */
  VM.arcPoint = function (x1, x2, y, h, t) {
    return { x: VM.lerp(x1, x2, t), y: y - 4 * h * t * (1 - t) };
  };
  VM.drawArc = function (ctx, x1, x2, y, h, upTo, color, width, dashed) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width || 3; ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([7, 6]);
    ctx.beginPath();
    var n = 32, end = Math.max(0, Math.min(1, upTo == null ? 1 : upTo));
    for (var i = 0; i <= n; i++) {
      var t = end * i / n, p = VM.arcPoint(x1, x2, y, h, t);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    if (end >= 1 && Math.abs(x2 - x1) > 14) {
      // tangent at the landing point
      VM.arrowHead(ctx, x2, y, Math.atan2(4 * h, x2 - x1), 9, color);
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- shared panel helpers
  /** A row of chips; one is pressed. items: [{id, name}] */
  VM.chipRow = function (items, current, onPick) {
    var row = VM.h('div', { class: 'row' });
    items.forEach(function (it) {
      row.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-id': it.id, 'aria-pressed': String(it.id === current), text: it.name, onclick: function () {
        Array.prototype.forEach.call(row.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === it.id)); });
        onPick(it);
      } }));
    });
    return row;
  };
  /** An on/off button. */
  VM.toggleBtn = function (label, on, fn) {
    var b = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': String(!!on), text: label, onclick: function () {
      on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); fn(on);
    } });
    return b;
  };
  /** A multiple-choice question. */
  VM.choiceQ = function (text, options, rightIndex, extra) {
    return Object.assign({ text: text, input: { type: 'choice', options: options }, check: function (i) { return i === rightIndex; }, answerText: options[rightIndex] }, extra || {});
  };
  /** Shuffle a right answer in with wrong ones: {options, right}. */
  VM.shuffled = function (right, wrongs) {
    var all = VM.shuffle([right].concat(wrongs));
    return { options: all, right: all.indexOf(right) };
  };
})();
