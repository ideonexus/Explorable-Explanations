/* Visual Math — new 2D topics, many rebuilt from Dad's Geometer's Sketchpad
 * demos: Arrows (vectors), Waves & Sound (notes, loudness, pitch, chords, beats),
 * Polar Flowers, Spirographs (cycloids,
 * hypotrochoids), Folding Shapes (conics by paper folding, string and
 * trammel) and Triangles (centres, Euler line, angle sum, area).
 * Paper: a plain zoomable sheet (no axes) used by Spirographs and Folding.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt, h = VM.h, PI = Math.PI;
  VM.topics = VM.topics || [];
  var chipRow = VM.chipRow, toggle = VM.toggleBtn, choiceQ = VM.choiceQ, shuffled = VM.shuffled;
  var GREEN = '#2b8a3e', NAVY = '#1c3d8f', RED = '#c92a2a', ORANGE = '#e8590c', BLUE = '#1c7ed6', PURPLE = '#7048e8', PINK = '#c2255c';
  VM.vec = function (a, b) { return '⟨' + fmt(a) + ', ' + fmt(b) + '⟩'; };
  function deg(r) { return r * 180 / PI; }
  function rad(d) { return d * PI / 180; }
  function gcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { var t = b; b = a % b; a = t; } return a || 1; }

  // ---------------------------------------------------------------- sound
  var actx = null;
  /** Play sine tones together (Hz) for dur seconds. Silent when the voice switch is off. */
  VM.playTones = function (freqs, dur, gain) {
    if (VM.settings.mute || !freqs || !freqs.length) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = actx || new AC();
      if (actx.state === 'suspended' && actx.resume) actx.resume();
      var t0 = actx.currentTime + 0.02, master = actx.createGain();
      master.gain.value = 0.5 / Math.max(2, freqs.length) * (gain == null ? 1 : VM.clamp(gain, 0.05, 1.5)); master.connect(actx.destination);
      freqs.forEach(function (f) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(1, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 1.5));
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + (dur || 1.5) + 0.05);
      });
    } catch (e) {}
  };

  // ---------------------------------------------------------------- drawing in world units
  function X(sc, x) { return sc.cam.sx(x); }
  function Y(sc, y) { return sc.cam.sy(y); }
  function stroke(ctx, o) {
    ctx.strokeStyle = o.color || C.ink; ctx.lineWidth = o.width || 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.setLineDash(o.dash || []);
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  function path(ctx, sc, pts, o) {
    o = o || {};
    ctx.beginPath();
    var pen = false, H = VM.stage.h;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!p || !isFinite(p[0]) || !isFinite(p[1])) { pen = false; continue; }
      var px = X(sc, p[0]), py = Y(sc, p[1]);
      if (Math.abs(py) > 8 * H) { pen = false; continue; }
      if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
    }
    stroke(ctx, o);
  }
  function seg(ctx, sc, a, b, o) { path(ctx, sc, [a, b], o); }
  function line(ctx, sc, p, d, o) {
    // long enough to cross the whole screen from anywhere nearby, short enough not to be clipped
    var span = (VM.stage.w + VM.stage.h) / sc.cam.s, far = Math.hypot(p[0] - sc.cam.cx, p[1] - sc.cam.cy);
    var L = (span + far) / (Math.hypot(d[0], d[1]) || 1);
    seg(ctx, sc, [p[0] - d[0] * L, p[1] - d[1] * L], [p[0] + d[0] * L, p[1] + d[1] * L], o);
  }
  function circle(ctx, sc, c, r, o) {
    o = o || {};
    ctx.beginPath(); ctx.arc(X(sc, c[0]), Y(sc, c[1]), Math.abs(r) * sc.cam.s, 0, 2 * PI);
    if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
    if (o.color !== null) stroke(ctx, o);
  }
  function dot(ctx, sc, p, o) { o = o || {}; VM.dot(ctx, X(sc, p[0]), Y(sc, p[1]), o.r || 6, o.color || C.ink, o.stroke === false ? null : '#fff'); }
  function label(ctx, sc, p, text, o) { o = o || {}; VM.bubble(ctx, text, X(sc, p[0]) + (o.dx || 0), Y(sc, p[1]) + (o.dy == null ? -22 : o.dy), { color: o.color || C.ink, size: o.size || 15 }); }
  function arrowW(ctx, sc, a, b, o) {
    o = o || {};
    seg(ctx, sc, a, b, o);
    var x1 = X(sc, a[0]), y1 = Y(sc, a[1]), x2 = X(sc, b[0]), y2 = Y(sc, b[1]);
    if (Math.hypot(x2 - x1, y2 - y1) > 12) { ctx.globalAlpha = o.alpha == null ? 1 : o.alpha; VM.arrowHead(ctx, x2, y2, Math.atan2(y2 - y1, x2 - x1), o.head || 13, o.color || C.ink); ctx.globalAlpha = 1; }
  }
  function arc(ctx, sc, c, r, a0, a1, o) {   // angles in radians, counterclockwise (math sense)
    var pts = [], n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * 20));
    for (var i = 0; i <= n; i++) { var a = VM.lerp(a0, a1, i / n); pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    path(ctx, sc, pts, o);
  }
  function sector(ctx, sc, c, r, a0, a1, fill) {
    ctx.beginPath(); ctx.moveTo(X(sc, c[0]), Y(sc, c[1]));
    var n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * 20));
    for (var i = 0; i <= n; i++) { var a = VM.lerp(a0, a1, i / n); ctx.lineTo(X(sc, c[0] + r * Math.cos(a)), Y(sc, c[1] + r * Math.sin(a))); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  VM.draw2 = { path: path, seg: seg, line: line, circle: circle, dot: dot, label: label, arrow: arrowW, arc: arc, sector: sector };
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k]; }
  function len(a) { return Math.hypot(a[0], a[1]); }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function perp(a) { return [-a[1], a[0]]; }
  function meet(p, d, q, e) {          // intersection of lines p + t d and q + s e
    var den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-12) return null;
    var t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
    return [p[0] + d[0] * t, p[1] + d[1] * t];
  }

  // ---------------------------------------------------------------- Paper: a zoomable sheet without axes
  function Paper(opts) {
    opts = opts || {};
    this.cam = new VM.Camera2D(); this.homeBox = opts.home || [-8, 8, -6, 6];
    this.paint = null; this.handles = []; this.grid = opts.grid !== false; this.real = true; this.onTap = null;
    this.home(false);
  }
  Paper.prototype.home = VM.PlaneScene.prototype.home;
  Paper.prototype.onResize = VM.PlaneScene.prototype.onResize;
  Paper.prototype.clear = function () { this.handles = []; VM.requestDraw(); };
  Paper.prototype.draw = function (ctx, w, hh) {
    var cam = this.cam;
    if (this.grid && cam.s > 10) {
      ctx.strokeStyle = '#efe8dc'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var x = Math.ceil(cam.wx(0)); x <= cam.wx(w); x++) { ctx.moveTo(cam.sx(x), 0); ctx.lineTo(cam.sx(x), hh); }
      for (var y = Math.ceil(cam.wy(hh)); y <= cam.wy(0); y++) { ctx.moveTo(0, cam.sy(y)); ctx.lineTo(w, cam.sy(y)); }
      ctx.stroke();
    }
    if (this.paint) this.paint(ctx, w, hh, this);
    var self = this;
    this.handles.forEach(function (hd) {
      if (hd.hidden) return;
      var px = cam.sx(hd.x), py = cam.sy(hd.y);
      VM.dot(ctx, px, py, 13, 'rgba(255,255,255,0.55)', hd.color || C.result);
      VM.dot(ctx, px, py, 7, hd.color || C.result, '#fff');
      if (hd.label) VM.bubble(ctx, hd.label, px, py - 26, { color: hd.color || C.result, size: 15 });
    });
    if (this.overlay) this.overlay(ctx, w, hh, self);
  };
  Paper.prototype.hit = function (px, py) {
    for (var i = this.handles.length - 1; i >= 0; i--) {
      var hd = this.handles[i];
      if (!hd.hidden && Math.hypot(this.cam.sx(hd.x) - px, this.cam.sy(hd.y) - py) < 28) return hd;
    }
    return null;
  };
  Paper.prototype.drag = function (hd, px, py) {
    var x = this.cam.wx(px), y = this.cam.wy(py);
    var step = VM.settings.real ? 0.1 : 0.5;
    hd.x = VM.roundTo(Math.round(x / step) * step, 2); hd.y = VM.roundTo(Math.round(y / step) * step, 2);
    if (hd.onMove) hd.onMove(hd);
  };
  Paper.prototype.tap = function (px, py) { if (this.onTap) this.onTap(this.cam.wx(px), this.cam.wy(py), px, py); };
  Paper.prototype.handle = function (x, y, o) { var hd = Object.assign({ x: x, y: y }, o || {}); this.handles.push(hd); return hd; };
  VM.Paper = Paper;

  function segBtns(items, current, onPick) {
    var s = h('div', { class: 'seg' });
    items.forEach(function (it) {
      s.appendChild(h('button', { type: 'button', 'data-id': it[0], 'aria-pressed': String(it[0] === current), text: it[1], onclick: function () {
        Array.prototype.forEach.call(s.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === it[0])); });
        onPick(it[0]);
      } }));
    });
    return s;
  }
  VM.segBtns = segBtns;

  // ================================================================ topic: Arrows (vectors)
  function arrowsPaint(st) {
    return function (ctx, w, hh, sc) {
      var u = st.u, v = st.v, O = [0, 0];
      if (st.mode === 'one' || st.components) {
        seg(ctx, sc, O, [u[0], 0], { color: ORANGE, width: 3, dash: [7, 6] });
        seg(ctx, sc, [u[0], 0], u, { color: BLUE, width: 3, dash: [7, 6] });
        if (u[0]) label(ctx, sc, [u[0] / 2, 0], fmt(u[0]) + ' across', { color: ORANGE, dy: u[1] >= 0 ? 22 : -22, size: 14 });
        if (u[1]) label(ctx, sc, [u[0], u[1] / 2], fmt(u[1]) + ' up', { color: BLUE, dx: u[0] >= 0 ? 44 : -44, dy: 0, size: 14 });
        if (st.angle && (u[0] || u[1])) {
          var a = Math.atan2(u[1], u[0]); if (a < 0) a += 2 * PI;
          arc(ctx, sc, O, 0.9, 0, a, { color: GREEN, width: 3 });
          label(ctx, sc, [1.5 * Math.cos(a / 2), 1.5 * Math.sin(a / 2)], fmt(VM.roundTo(deg(a), 1)) + '°', { color: GREEN, dy: 0, size: 14 });
        }
      }
      if (st.mode === 'add') {
        if (st.parallelogram) {
          arrowW(ctx, sc, O, v, { color: BLUE, width: 3, dash: [7, 6], alpha: 0.55 });
          arrowW(ctx, sc, v, add(u, v), { color: ORANGE, width: 3, dash: [7, 6], alpha: 0.55 });
        }
        arrowW(ctx, sc, O, add(u, v), { color: PURPLE, width: 5 });
        label(ctx, sc, mul(add(u, v), 0.5), 'u + v', { color: PURPLE, dx: -30, dy: 0 });
        arrowW(ctx, sc, O, u, { color: ORANGE, width: 4 });
        arrowW(ctx, sc, u, add(u, v), { color: BLUE, width: 4 });
        label(ctx, sc, mul(u, 0.5), 'u', { color: ORANGE, dy: -16 });
        label(ctx, sc, add(u, mul(v, 0.5)), 'v', { color: BLUE, dx: 18, dy: 0 });
      } else if (st.mode === 'scale') {
        arrowW(ctx, sc, O, mul(u, st.k), { color: PURPLE, width: 7, alpha: 0.75 });
        label(ctx, sc, mul(u, st.k), fmt(st.k) + 'u', { color: PURPLE });
        arrowW(ctx, sc, O, u, { color: ORANGE, width: 3.5 });
      } else if (st.mode === 'one') {
        arrowW(ctx, sc, O, u, { color: ORANGE, width: 4.5 });
      }
      (st.extra || []).forEach(function (e) {
        arrowW(ctx, sc, e.a, e.b, { color: e.color || C.ink, width: e.width || 4, dash: e.dash, alpha: e.alpha });
        if (e.label) label(ctx, sc, mid(e.a, e.b), e.label, { color: e.color || C.ink, dy: e.ly == null ? -18 : e.ly, dx: e.lx || 0 });
      });
    };
  }
  VM.topics.push({
    id: 'arrows', world: '2d', title: 'Arrows (Vectors)', icon: '↗',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-8, 8, -6, 6] }); sc.guides = false; return sc; },
    explore: function (sc, panel) {
      var st = { u: [3, 2], v: [1, 3], mode: 'one', k: 2, angle: true, parallelogram: true };
      sc.overlay = arrowsPaint(st);
      var hu = { x: 3, y: 2, draggable: true, label: '', color: ORANGE, r: 9, ring: true, guides: false };
      var hv = { x: 4, y: 5, draggable: true, label: '', color: BLUE, r: 9, ring: true, guides: false };
      var eq = h('div', { class: 'eq' }), extra = h('span', { class: 'row' });
      function refresh() {
        st.u = [hu.x, hu.y];
        if (st.mode === 'add') st.v = [hv.x - hu.x, hv.y - hu.y];
        sc.points = st.mode === 'add' ? [hu, hv] : [hu];
        var u = st.u, v = st.v, L = len(u), a = Math.atan2(u[1], u[0]); if (a < 0) a += 2 * PI;
        eq.innerHTML = '';
        if (st.mode === 'one') {
          eq.appendChild(document.createTextNode('u = ' + VM.vec(u[0], u[1])));
          eq.appendChild(h('span', { class: 'kid', text: 'length √(' + fmt(u[0]) + '² + ' + fmt(u[1]) + '²) = ' + (VM.isInt(L) ? fmt(L) : '≈ ' + fmt(VM.roundTo(L, 2))) + (L ? '   ·   direction ' + fmt(VM.roundTo(deg(a), 1)) + '° from the x-axis' : '') }));
        } else if (st.mode === 'add') {
          eq.appendChild(document.createTextNode('u + v = ' + VM.vec(u[0], u[1]) + ' + ' + VM.vec(v[0], v[1]) + ' = ' + VM.vec(u[0] + v[0], u[1] + v[1])));
          eq.appendChild(h('span', { class: 'kid', text: 'Add the across parts, add the up parts. Drag the blue tip to change v.' }));
        } else {
          eq.appendChild(document.createTextNode(fmt(st.k) + 'u = ' + fmt(st.k) + ' × ' + VM.vec(u[0], u[1]) + ' = ' + VM.vec(st.k * u[0], st.k * u[1])));
          eq.appendChild(h('span', { class: 'kid', text: st.k < 0 ? 'A negative number turns the arrow around.' : 'Same direction, ' + fmt(st.k) + ' times as long.' }));
        }
        VM.requestDraw();
      }
      sc.onPointMove = function (p) {
        if (p === hu && st.mode === 'add') { hv.x = hu.x + st.v[0]; hv.y = hu.y + st.v[1]; }
        refresh();
      };
      var K = VM.slider({ name: 'k', value: 2, min: -3, max: 3, step: 0.5, dec: true, onInput: function (v) { st.k = v; refresh(); } });
      function setMode(m) {
        st.mode = m; extra.innerHTML = '';
        if (m === 'add') { hv.x = hu.x + st.v[0]; hv.y = hu.y + st.v[1]; extra.appendChild(toggle('Parallelogram', true, function (on) { st.parallelogram = on; VM.requestDraw(); })); }
        if (m === 'scale') extra.appendChild(K.el);
        refresh();
      }
      var hop = h('button', { class: 'btn primary', type: 'button', text: 'Hop it 🐸', onclick: function () {
        VM.newRun(); sc.hops = [];
        VM.guard(async function () {
          await sc.placeFrog(0, 0);
          if (st.mode === 'add') { await sc.hop(0, 0, st.u[0], st.u[1], { color: ORANGE }); await sc.hop(st.u[0], st.u[1], st.u[0] + st.v[0], st.u[1] + st.v[1], { color: BLUE }); }
          else if (st.mode === 'scale' && VM.isInt(st.k) && st.k > 0) { for (var i = 0; i < st.k; i++) await sc.hop(st.u[0] * i, st.u[1] * i, st.u[0] * (i + 1), st.u[1] * (i + 1), { color: PURPLE }); }
          else { var t = st.mode === 'scale' ? st.k : 1; await sc.hop(0, 0, st.u[0] * t, st.u[1] * t, { color: ORANGE }); }
        });
      } });
      panel.appendChild(h('div', { class: 'row' }, segBtns([['one', 'One arrow'], ['add', 'Add two arrows'], ['scale', 'Stretch an arrow']], 'one', setMode), hop, extra));
      panel.appendChild(h('div', { class: 'row' }, eq));
      setMode('one');
    },
    chapters: [
      { title: 'An arrow is a hop', run: async function (sc) {
        var st = { u: [3, 2], mode: 'none', extra: [] };
        sc.overlay = arrowsPaint(st);
        await VM.say('The frog hops from zero to (3, 2).');
        await sc.placeFrog(0, 0);
        await sc.hop(0, 0, 3, 2, { color: ORANGE, keep: false });
        st.extra = [{ a: [0, 0], b: [3, 2], color: ORANGE, label: '⟨3, 2⟩' }];
        await VM.say('Draw that hop as an arrow. It says: 3 across and 2 up. We write it ⟨3, 2⟩. Mathematicians call an arrow like this a vector.');
        await VM.say('Now start somewhere else, at (−5, −3), and make the very same hop.');
        sc.frog.visible = false; await sc.placeFrog(-5, -3);
        await sc.hop(-5, -3, -2, -1, { color: ORANGE, keep: false });
        st.extra.push({ a: [-5, -3], b: [-2, -1], color: ORANGE, label: '⟨3, 2⟩' });
        await VM.say('It’s the same arrow, ⟨3, 2⟩. An arrow only cares about how far and which way, not where it starts.');
      } },
      { title: 'How long? Which way?', run: async function (sc) {
        var st = { u: [3, 4], mode: 'one', components: true, angle: false };
        sc.overlay = arrowsPaint(st);
        await VM.say('Here is the arrow ⟨3, 4⟩: 3 across, 4 up.');
        await VM.say('How long is it? The across part and the up part make a right triangle.');
        await VM.say('3² + 4² = 9 + 16 = 25, and √25 = 5. The arrow is exactly 5 long.');
        st.angle = true; VM.requestDraw();
        await VM.say('Which way does it point? Measure the angle from the x-axis: about 53 degrees.');
        await VM.say('So an arrow can be told two ways: across and up, or length and direction.');
      } },
      { title: 'Adding arrows', run: async function (sc) {
        var st = { u: [3, 1], v: [1, 3], mode: 'none', extra: [] };
        sc.overlay = arrowsPaint(st);
        await VM.say('Arrow u is ⟨3, 1⟩. Arrow v is ⟨1, 3⟩. What is u + v?');
        await sc.placeFrog(0, 0);
        await sc.hop(0, 0, 3, 1, { color: ORANGE, keep: false }); st.extra.push({ a: [0, 0], b: [3, 1], color: ORANGE, label: 'u' });
        await sc.hop(3, 1, 4, 4, { color: BLUE, keep: false }); st.extra.push({ a: [3, 1], b: [4, 4], color: BLUE, label: 'v', lx: 16, ly: 0 });
        await VM.say('Do u, then do v. The frog ends up at (4, 4).');
        st.extra.push({ a: [0, 0], b: [4, 4], color: PURPLE, width: 5, label: 'u + v', lx: -36, ly: 0 });
        await VM.say('The shortcut arrow is u + v = ⟨4, 4⟩. Add the across parts, 3 + 1, and the up parts, 1 + 3.');
        st.extra.push({ a: [0, 0], b: [1, 3], color: BLUE, dash: [7, 6], alpha: 0.6 }, { a: [1, 3], b: [4, 4], color: ORANGE, dash: [7, 6], alpha: 0.6 });
        await VM.say('Doing v first, then u, lands in the same spot. The two paths make a parallelogram.');
      } },
      { title: 'Stretching an arrow', run: async function (sc) {
        var st = { u: [2, 1], mode: 'scale', k: 1 };
        sc.overlay = arrowsPaint(st);
        await VM.say('Multiply an arrow by a number to stretch it. This is u = ⟨2, 1⟩.');
        await VM.tween(1500, function (k) { st.k = VM.roundTo(1 + 2 * k, 1); });
        await VM.say('3u = ⟨6, 3⟩: the same direction, 3 times as long.');
        await VM.tween(1500, function (k) { st.k = VM.roundTo(3 - 2.5 * k, 1); });
        await VM.say('Half of u, ½u, is half as long.');
        await VM.tween(1800, function (k) { st.k = VM.roundTo(0.5 - 2.5 * k, 1); });
        await VM.say('A negative number flips the arrow around: −2u points the other way.');
      } }
    ],
    question: function (level, sc) {
      var st = { mode: 'none', extra: [] };
      var setup = async function () { sc.clear(); sc.home(false); sc.guides = false; sc.overlay = arrowsPaint(st); sc.frog.visible = false; VM.requestDraw(); };
      function pairWrongs(a, b) {
        var w = [[b, a], [-a, b], [a, -b], [a + 1, b], [a, b - 1], [-b, -a]].map(function (p) { return VM.vec(p[0], p[1]); });
        return w.filter(function (s, i) { return s !== VM.vec(a, b) && w.indexOf(s) === i; });
      }
      if (level <= 1) {
        var a = VM.rint(1, 5), b = VM.rint(1, 4);
        var start = [VM.rint(-5, 0), VM.rint(-4, 0)];
        st.extra = [{ a: start, b: [start[0] + a, start[1] + b], color: ORANGE, label: '?' }];
        var sh = shuffled(VM.vec(a, b), VM.shuffle(pairWrongs(a, b)).slice(0, 3));
        return choiceQ('Which arrow is this?', sh.options, sh.right, { setup: setup,
          explain: async function () { st.components = true; st.u = [a, b]; st.extra[0].label = VM.vec(a, b); VM.requestDraw(); await VM.say(fmt(a) + ' across and ' + fmt(b) + ' up.'); } });
      }
      if (level === 2) {
        var u = [VM.pickNonZero(-3, 4), VM.pickNonZero(-3, 3)], v = [VM.pickNonZero(-3, 3), VM.pickNonZero(-3, 3)], s = add(u, v);
        st.extra = [{ a: [0, 0], b: u, color: ORANGE, label: 'u' }, { a: u, b: s, color: BLUE, label: 'v', lx: 16, ly: 0 }];
        var sh2 = shuffled(VM.vec(s[0], s[1]), VM.shuffle(pairWrongs(s[0], s[1]).concat([VM.vec(u[0] - v[0], u[1] - v[1])]).filter(function (x, i, arr) { return x !== VM.vec(s[0], s[1]) && arr.indexOf(x) === i; })).slice(0, 3));
        return choiceQ('u = ' + VM.vec(u[0], u[1]) + ' and v = ' + VM.vec(v[0], v[1]) + '. What is u + v?', sh2.options, sh2.right, { setup: setup,
          explain: async function () { st.extra.push({ a: [0, 0], b: s, color: PURPLE, width: 5, label: 'u + v', lx: -34, ly: 0 }); VM.requestDraw(); await VM.say('Across: ' + fmt(u[0]) + ' + ' + VM.fmtP(v[0]) + ' = ' + fmt(s[0]) + '. Up: ' + fmt(u[1]) + ' + ' + VM.fmtP(v[1]) + ' = ' + fmt(s[1]) + '.'); } });
      }
      if (level === 3) {
        var T = VM.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [0, 4, 4], [3, 0, 3]]);
        var sx = Math.random() < 0.5 ? -1 : 1, sy = Math.random() < 0.5 ? -1 : 1;
        var w = [T[0] * sx, T[1] * sy];
        st.u = w; st.components = true; st.mode = 'one';
        var q = VM.numericQuestion('How long is the arrow ' + VM.vec(w[0], w[1]) + '?', T[2], { neg: false });
        q.setup = async function () { await setup(); sc.homeBox = [-14, 14, -10, 10]; sc.home(false); };
        q.explain = async function () { await VM.say('√(' + fmt(w[0]) + '² + ' + fmt(w[1]) + '²) = √' + fmt(T[2] * T[2]) + ' = ' + fmt(T[2]) + '.'); };
        return q;
      }
      if (level === 4) {
        var uu = [VM.pickNonZero(-2, 2), VM.pickNonZero(-2, 2)], k = VM.pick([2, 3, -1, -2]);
        var right = VM.vec(k * uu[0], k * uu[1]);
        var wr = [VM.vec(k * uu[0], uu[1]), VM.vec(uu[0] + k, uu[1] + k), VM.vec(-k * uu[0], -k * uu[1]), VM.vec(k * uu[1], k * uu[0])].filter(function (x, i, arr) { return x !== right && arr.indexOf(x) === i; });
        var sh3 = shuffled(right, wr.slice(0, 3));
        st.extra = [{ a: [0, 0], b: uu, color: ORANGE, label: 'u' }];
        return choiceQ('u = ' + VM.vec(uu[0], uu[1]) + '. What is ' + (k === -1 ? '−u' : fmt(k) + 'u') + '?', sh3.options, sh3.right, { setup: setup,
          explain: async function () { st.extra.push({ a: [0, 0], b: [k * uu[0], k * uu[1]], color: PURPLE, width: 6, alpha: 0.7, label: right }); VM.requestDraw(); await VM.say('Multiply both parts by ' + fmt(k) + '.'); } });
      }
      var A = [VM.rint(-5, 1), VM.rint(-4, 1)], B = [VM.rint(-1, 5), VM.rint(-1, 4)];
      if (A[0] === B[0] && A[1] === B[1]) B = [B[0] + 2, B[1] + 1];
      var d = sub(B, A), rr = VM.vec(d[0], d[1]);
      var sh4 = shuffled(rr, pairWrongs(d[0], d[1]).concat([VM.vec(-d[0], -d[1]), VM.vec(B[0], B[1])]).filter(function (x, i, arr) { return x !== rr && arr.indexOf(x) === i; }).slice(0, 3));
      return choiceQ('Which arrow takes the frog from A ' + VM.pt(A[0], A[1]) + ' to B ' + VM.pt(B[0], B[1]) + '?', sh4.options, sh4.right, {
        setup: async function () { await setup(); sc.points = [{ x: A[0], y: A[1], label: 'A', color: PINK, guides: false }, { x: B[0], y: B[1], label: 'B', color: GREEN, guides: false }]; },
        explain: async function () { await sc.placeFrog(A[0], A[1]); await sc.hop(A[0], A[1], B[0], B[1], { color: PURPLE }); await VM.say('B minus A: ' + fmt(B[0]) + ' − ' + VM.fmtP(A[0]) + ' = ' + fmt(d[0]) + ' across, ' + fmt(B[1]) + ' − ' + VM.fmtP(A[1]) + ' = ' + fmt(d[1]) + ' up.'); } });
    }
  });

  // ================================================================ topic: Waves & Sound
  // (The wheel → sine wave part grew into the Trig tab.)
  var NOTES = [['C', 261.63, '#e03131'], ['D', 293.66, '#f08c00'], ['E', 329.63, '#2f9e44'], ['F', 349.23, '#1098ad'], ['G', 392.0, '#1c7ed6'], ['A', 440.0, '#7048e8'], ['B', 493.88, '#c2255c'], ['C′', 523.25, '#862e9c']];
  VM.NOTES = NOTES;
  function wave(A, f) { return function (ms) { return A * Math.sin(2 * PI * f * ms / 1000); }; }
  /** Draw a set of waves {A, f, color, name} (and their sum) on a ChartScene. */
  function soundView(sc, st) {
    sc.set({ box: st.box || [0, 12, -3.4, 3.4], xName: 'time (thousandths of a second)', yName: 'air push',
      paint: function (ctx, w, hh, s2) {
        var ws = st.waves || [], b = s2.box, fmax = 0;
        ws.forEach(function (wv) { fmax = Math.max(fmax, wv.f); });
        var n = Math.max(300, Math.min(8000, Math.ceil((b[1] - b[0]) * fmax / 1000 * 24))), dense = (b[1] - b[0]) * fmax / 1000 > 40;
        ws.forEach(function (wv) { s2.fn(ctx, wave(wv.A, wv.f), { n: n, color: wv.color, width: dense ? 1.2 : ws.length > 1 ? 2.5 : 4, alpha: dense ? 0.25 : ws.length > 1 && st.sum !== false ? 0.55 : 1 }); });
        if (ws.length > 1 && st.sum !== false) s2.fn(ctx, function (ms) { var t = 0; ws.forEach(function (wv) { t += wave(wv.A, wv.f)(ms); }); return t; }, { n: n, color: C.ink, width: dense ? 1.6 : 4 });
        if (ws.length === 2 && dense && st.sum !== false) {
          var df = Math.abs(ws[1].f - ws[0].f), env = function (ms) { return 2 * Math.abs(Math.cos(PI * df * ms / 1000)); };
          s2.fn(ctx, env, { n: 400, color: PINK, width: 3, dash: [9, 6] }); s2.fn(ctx, function (ms) { return -env(ms); }, { n: 400, color: PINK, width: 3, dash: [9, 6] });
        }
        if (st.mark != null) {
          ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = C.muted; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s2.sx(st.mark), s2.T); ctx.lineTo(s2.sx(st.mark), s2.T + s2.ph); ctx.stroke(); ctx.restore();
          ws.forEach(function (wv) { s2.dot(ctx, [st.mark, wave(wv.A, wv.f)(st.mark)], { color: wv.color, r: 6 }); });
        }
      },
      legend: function () {
        if (st.hide) return null;
        var ws = st.waves || [], out = ws.map(function (wv) { return { text: (wv.name ? wv.name + ':  ' : '') + 'y = ' + (wv.A === 1 ? '' : VM.sig(wv.A) + ' · ') + 'sin(2π · ' + Math.round(wv.f) + ' · t)   (' + Math.round(wv.f) + ' times a second)', color: wv.color }; });
        if (ws.length > 1 && st.sum !== false) out.push({ text: 'black: all of them added up', color: C.ink });
        if (ws.length === 2 && st.box && st.box[1] > 100 && st.sum !== false) out.push({ text: 'pink: the swell, ' + Math.abs(Math.round(ws[1].f - ws[0].f)) + ' times a second', color: PINK });
        return out;
      } });
  }
  function noteWaves(on) { return NOTES.filter(function (n) { return on[n[0]]; }).map(function (n) { return { A: 1, f: n[1], color: n[2], name: n[0] }; }); }
  VM.topics.push({
    id: 'waves', world: '2d', title: 'Waves & Sound', icon: '∿',
    forceReal: true,
    makeScene: function () { return new VM.ChartScene({ box: [0, 12, -3.4, 3.4] }); },
    explore: function (sc, panel) {
      var on = { C: true, E: true, G: true }, st = { waves: noteWaves(on) }, one = { A: 1, f: 300 }, beat = { f2: 444 };
      var rows = { notes: h('div', { class: 'row' }), one: h('div', { class: 'row' }), beats: h('div', { class: 'row' }) };
      NOTES.forEach(function (n) {
        rows.notes.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!!on[n[0]]), style: 'border-color:' + n[2], text: n[0], onclick: function (e) {
          on[n[0]] = !on[n[0]]; e.currentTarget.setAttribute('aria-pressed', String(on[n[0]]));
          st.waves = noteWaves(on); VM.requestDraw(); if (on[n[0]]) VM.playTones([n[1]], 0.7);
        } }));
      });
      rows.notes.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Play ♪', onclick: function () { VM.playTones(st.waves.map(function (wv) { return wv.f; }), 1.8); } }));
      rows.notes.appendChild(h('span', { class: 'kid', text: 'Each note is a wave; the black wave is what your ear hears.' }));
      rows.one.appendChild(VM.slider({ name: 'loudness (how tall)', value: 1, min: 0.25, max: 3, step: 0.25, dec: true, onInput: function (v) { one.A = v; st.waves = [{ A: v, f: one.f, color: PURPLE }]; VM.requestDraw(); } }).el);
      rows.one.appendChild(VM.slider({ name: 'pitch (times a second)', value: 300, min: 100, max: 1000, step: 10, onInput: function (v) { one.f = v; st.waves = [{ A: one.A, f: v, color: PURPLE }]; VM.requestDraw(); } }).el);
      rows.one.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Play ♪', onclick: function () { VM.playTones([one.f], 1.2, one.A / 1.5); } }));
      rows.beats.appendChild(VM.slider({ name: 'second note (times a second)', value: 444, min: 430, max: 450, step: 1, onInput: function (v) { beat.f2 = v; setMode('beats'); } }).el);
      rows.beats.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Play ♪', onclick: function () { VM.playTones([440, beat.f2], 3); } }));
      rows.beats.appendChild(h('span', { class: 'kid', text: 'Two notes almost the same: they drift in and out of step, so the sound swells and fades.' }));
      function setMode(m) {
        Object.keys(rows).forEach(function (k) { rows[k].hidden = k !== m; });
        st.box = m === 'beats' ? [0, 600, -2.4, 2.4] : [0, 12, -3.4, 3.4];
        st.waves = m === 'notes' ? noteWaves(on) : m === 'one' ? [{ A: one.A, f: one.f, color: PURPLE }] : [{ A: 1, f: 440, color: '#7048e8', name: 'A 440' }, { A: 1, f: beat.f2, color: '#e8590c', name: 'second' }];
        st.sum = true; soundView(sc, st);
      }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['notes', 'Notes & chords'], ['one', 'Louder & higher'], ['beats', 'Beats']], 'notes', setMode)));
      Object.keys(rows).forEach(function (k) { panel.appendChild(rows[k]); });
      setMode('notes');
    },
    chapters: [
      { title: 'Sound is a wave', run: async function (sc) {
        var st = { waves: [] }; soundView(sc, st);
        await VM.say('Sound is a wave: the air pushes back and forth very fast. Here is middle C, from the piano.');
        st.waves = noteWaves({ C: true }); VM.requestDraw(); VM.playTones([261.63], 1.4);
        await VM.say('It wiggles 261 times every second! The picture shows just 12 thousandths of a second.');
        await VM.say('Its shape is the sine wave from the Trig tab: y = sin(2π × 261 × t).');
        await VM.say('Now E, which wiggles faster…'); st.waves = noteWaves({ E: true }); VM.requestDraw(); VM.playTones([329.63], 1.2);
        await VM.say('…and G, faster still.'); st.waves = noteWaves({ G: true }); VM.requestDraw(); VM.playTones([392], 1.2);
      } },
      { title: 'Louder and softer', run: async function (sc) {
        var st = { waves: [{ A: 1, f: 300, color: PURPLE }] }; soundView(sc, st);
        await VM.say('A taller wave pushes the air harder: it sounds louder.'); VM.playTones([300], 1, 0.6);
        await VM.tween(1500, function (k) { st.waves[0].A = 1 + 1.8 * k; }); VM.playTones([300], 1, 1);
        await VM.say('A short wave is soft.');
        await VM.tween(1500, function (k) { st.waves[0].A = 2.8 - 2.4 * k; }); VM.playTones([300], 1, 0.2);
        await VM.say('The height of the wave is called its amplitude. It is the number in front: y = 0.4 sin(…).');
      } },
      { title: 'Higher and lower', run: async function (sc) {
        var st = { waves: [{ A: 1, f: 220, color: PURPLE, name: 'A 220' }] }; soundView(sc, st);
        await VM.say('More wiggles every second sounds higher. This A wiggles 220 times a second.'); VM.playTones([220], 1.2);
        st.waves = [{ A: 1, f: 440, color: '#e8590c', name: 'A 440' }]; VM.requestDraw();
        await VM.say('Twice as many wiggles, 440: the same note, one octave higher.'); VM.playTones([440], 1.2);
        st.waves = [{ A: 1, f: 880, color: '#c2255c', name: 'A 880' }]; VM.requestDraw();
        await VM.say('Double again, 880: another octave up. Every octave doubles the wiggles.'); VM.playTones([880], 1.2);
        st.waves = [{ A: 1, f: 220, color: PURPLE, name: 'A 220' }, { A: 1, f: 440, color: '#e8590c', name: 'A 440' }]; st.sum = false; VM.requestDraw();
        await VM.say('Notice: every time the lower one wiggles once, the higher one wiggles exactly twice. That is why octaves sound so good together.'); VM.playTones([220, 440], 1.6);
      } },
      { title: 'Chords: waves add up', run: async function (sc) {
        var st = { waves: noteWaves({ C: true, E: true, G: true }) }; soundView(sc, st);
        await VM.say('Play C, E and G together: the C major chord. The black wave is all three added up. That is the wave your ear really hears.'); VM.playTones([261.63, 329.63, 392], 2.2);
        await VM.sleep(1500);
        await VM.say('In Explore you can build your own chords and see their waves.');
      } },
      { title: 'Beats', run: async function (sc) {
        var st = { box: [0, 600, -2.4, 2.4], waves: [{ A: 1, f: 440, color: '#7048e8', name: 'A 440' }, { A: 1, f: 444, color: '#e8590c', name: 'second' }] }; soundView(sc, st);
        await VM.say('Two notes that are almost the same: 440 and 444 wiggles a second. Here is more than half a second.');
        VM.playTones([440, 444], 3);
        await VM.say('Sometimes their pushes line up and add, sometimes they cancel. The sound swells and fades: wah, wah, wah.');
        await VM.say('It swells 444 − 440 = 4 times a second. Musicians use beats to tune: when the beats stop, the notes match.');
      } }
    ],
    question: function (level, sc) {
      var st = { hide: true };
      var show = function (o) { return async function () { VM.setScene(sc); Object.assign(st, o); soundView(sc, st); }; };
      if (level <= 1) {
        var f1 = VM.pick([200, 250, 300]), f2 = f1 * 2;
        var sw = Math.random() < 0.5, ws = sw ? [{ A: 1, f: f2, color: '#c2255c', name: 'pink' }, { A: 1, f: f1, color: '#1c7ed6', name: 'blue' }] : [{ A: 1, f: f1, color: '#1c7ed6', name: 'blue' }, { A: 1, f: f2, color: '#c2255c', name: 'pink' }];
        return choiceQ('Which wave sounds higher?', ['The pink one', 'The blue one', 'They sound the same'], 0, { setup: show({ waves: ws, sum: false }),
          explain: async function () { VM.playTones([f1], 0.8); await VM.sleep(900); VM.playTones([f2], 0.8); await VM.say('The pink one wiggles faster, so it sounds higher.'); } });
      }
      if (level === 2) {
        var up = Math.random() < 0.5, base = VM.pick([220, 440, 330]), ans = up ? base * 2 : base / 2;
        var q = VM.numericQuestion('A note wiggles ' + base + ' times a second. The same note one octave ' + (up ? 'higher' : 'lower') + ' wiggles how many times a second?', ans, { neg: false });
        q.setup = show({ waves: [{ A: 1, f: base, color: PURPLE }], sum: false });
        q.explain = async function () { st.hide = false; VM.requestDraw(); await VM.say('An octave ' + (up ? 'up doubles' : 'down halves') + ' it: ' + ans + '.'); };
        return q;
      }
      if (level === 3) {
        var A = VM.pick([1.5, 2, 2.5, 3]);
        var q3 = VM.numericQuestion('How high does this wave reach (its amplitude)?', A, { neg: false });
        q3.setup = show({ waves: [{ A: A, f: 300, color: PURPLE }], sum: false });
        q3.explain = async function () { st.hide = false; VM.requestDraw(); await VM.say('Its peaks reach ' + fmt(A) + '. That is the number in front: y = ' + fmt(A) + ' sin(…).'); };
        return q3;
      }
      if (level === 4) {
        var n1 = VM.pick(NOTES.slice(0, 4)), n2 = VM.pick(NOTES.slice(4)), x0 = VM.roundTo(VM.rint(5, 95) / 10, 1);
        var a = VM.roundTo(Math.sin(2 * PI * n1[1] * x0 / 1000), 1), b = VM.roundTo(Math.sin(2 * PI * n2[1] * x0 / 1000), 1), sum = VM.roundTo(a + b, 1);
        var on = {}; on[n1[0]] = true; on[n2[0]] = true;
        var q5 = VM.numericQuestion('Two notes play together. At the marked moment, ' + n1[0] + ' pushes ' + fmt(a) + ' and ' + n2[0] + ' pushes ' + fmt(b) + '. How much does the chord push?', sum, { dec: true });
        q5.setup = show({ waves: noteWaves(on), sum: false, mark: x0 });
        q5.explain = async function () { st.sum = true; st.hide = false; VM.requestDraw(); await VM.say('Waves add: ' + fmt(a) + ' + ' + VM.fmtP(b) + ' = ' + fmt(sum) + '.'); };
        return q5;
      }
      var d = VM.pick([2, 3, 5, 6]), q6 = VM.numericQuestion('Two notes wiggle 440 and ' + (440 + d) + ' times a second. How many beats (swells) do you hear each second?', d, { neg: false });
      q6.setup = show({ box: [0, 1000, -2.4, 2.4], waves: [{ A: 1, f: 440, color: '#7048e8' }, { A: 1, f: 440 + d, color: '#e8590c' }], sum: true });
      q6.explain = async function () { VM.playTones([440, 440 + d], 2.5); await VM.say((440 + d) + ' − 440 = ' + d + ' beats a second. Count the swells in the black wave: one second shows ' + d + '.'); };
      return q6;
    }
  });

  // ================================================================ topic: Polar Flowers
  var POLAR = [
    { id: 'rose', name: 'Flower', P: { a: 3, n: 4 }, names: { a: 'size a', n: 'n' }, steps: { a: 0.5, n: 1 }, max: { a: 5, n: 9 }, min: { a: 0.5, n: 1 },
      r: function (t, P) { return P.a * Math.sin(P.n * t); }, text: function (P) { return 'r = ' + fmt(P.a) + ' sin(' + (P.n === 1 ? '' : fmt(P.n)) + 'θ)'; }, T: function () { return 2 * PI; } },
    { id: 'heart', name: 'Heart (cardioid)', P: { a: 2, b: 2 }, names: { a: 'a', b: 'b' }, steps: { a: 0.5, b: 0.5 }, max: { a: 4, b: 4 }, min: { a: 0, b: -4 },
      r: function (t, P) { return P.a + P.b * Math.sin(t); }, text: function (P) { return 'r = ' + fmt(P.a) + (P.b < 0 ? ' − ' + fmt(-P.b) : ' + ' + fmt(P.b)) + ' sin θ'; }, T: function () { return 2 * PI; } },
    { id: 'spiral', name: 'Spiral', P: { a: 0.5 }, names: { a: 'spread a' }, steps: { a: 0.1 }, max: { a: 1.5 }, min: { a: 0.1 },
      r: function (t, P) { return P.a * t; }, text: function (P) { return 'r = ' + fmt(P.a) + 'θ'; }, T: function () { return 4 * PI; } },
    { id: 'circle', name: 'Circle', P: { a: 3 }, names: { a: 'radius a' }, steps: { a: 0.5 }, max: { a: 5 }, min: { a: 0.5 },
      r: function (t, P) { return P.a; }, text: function (P) { return 'r = ' + fmt(P.a); }, T: function () { return 2 * PI; } }
  ];
  VM.POLAR = POLAR;
  function petals(n) { return n % 2 ? n : 2 * n; }
  function polarPaint(st) {
    return function (ctx, w, hh, sc) {
      var O = [0, 0];
      if (st.grid !== false) {
        for (var r = 1; r <= 7; r++) circle(ctx, sc, O, r, { color: 'rgba(112,72,232,0.16)', width: 1.2 });
        for (var k = 0; k < 12; k++) { var a = k * PI / 6; seg(ctx, sc, O, [7 * Math.cos(a), 7 * Math.sin(a)], { color: 'rgba(112,72,232,0.16)', width: 1.2 }); }
        ctx.font = VM.font(12, 700); ctx.fillStyle = 'rgba(112,72,232,0.7)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].forEach(function (d) { var a = rad(d); ctx.fillText(d + '°', X(sc, 6.4 * Math.cos(a)), Y(sc, 6.4 * Math.sin(a))); });
      }
      var c = st.curve;
      if (c) {
        var P = st.P, T = st.t == null ? c.T(P) : st.t, pts = [], n = Math.ceil(T / 0.01);
        for (var i = 0; i <= n; i++) { var t = T * i / n, rr = c.r(t, P); pts.push([rr * Math.cos(t), rr * Math.sin(t)]); }
        path(ctx, sc, pts, { color: st.color || PINK, width: 4 });
        if (st.t != null) {
          var r0 = c.r(T, P), tip = [r0 * Math.cos(T), r0 * Math.sin(T)];
          line(ctx, sc, O, [Math.cos(T), Math.sin(T)], { color: 'rgba(240,140,0,0.35)', width: 2 });
          seg(ctx, sc, O, tip, { color: ORANGE, width: 3.5 });
          dot(ctx, sc, tip, { color: PINK, r: 7 });
        }
        if (st.label !== false) {
          var plg = [{ text: c.text(P), color: st.color || PINK }];
          if (st.t != null) { var r1 = c.r(T, P); plg.push({ text: 'θ = ' + Math.round(deg(T)) + '°   r = ' + VM.sig(r1), color: ORANGE }); }
          VM.drawLegend(ctx, plg, 12, 12);
        }
      }
      (st.pts || []).forEach(function (p) {
        var q = [p.r * Math.cos(rad(p.deg)), p.r * Math.sin(rad(p.deg))];
        if (p.ray) { seg(ctx, sc, O, q, { color: ORANGE, width: 3.5 }); arc(ctx, sc, O, 0.7, 0, rad(p.deg), { color: GREEN, width: 3 }); }
        dot(ctx, sc, q, { color: p.color || PINK, r: 8 });
        if (p.label) label(ctx, sc, q, p.label, { color: p.color || PINK });
      });
    };
  }
  async function drawCurve(st, dur) { var T = st.curve.T(st.P); st.t = 0.001; await VM.tween(dur || 5000, function (k) { st.t = Math.max(0.001, T * k); }, VM.ease.lin); st.t = null; VM.requestDraw(); }

  VM.topics.push({
    id: 'polar', world: '2d', title: 'Polar Flowers', icon: '✿',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-6.6, 6.6, -6, 6] }); sc.guides = false; sc.gridAlpha = 0.35; return sc; },
    explore: function (sc, panel) {
      var st = { curve: POLAR[0], P: Object.assign({}, POLAR[0].P) };
      sc.overlay = polarPaint(st);
      var sliders = h('span', { class: 'row' }), eq = h('div', { class: 'eq' });
      function info() {
        eq.innerHTML = ''; eq.appendChild(document.createTextNode(st.curve.text(st.P)));
        if (st.curve.id === 'rose') eq.appendChild(h('span', { class: 'kid', text: petals(st.P.n) + ' petals' + (st.P.n % 2 ? ' (n is odd: n petals)' : ' (n is even: 2n petals)') }));
        else eq.appendChild(h('span', { class: 'kid', text: 'Turn the angle θ all the way around; walk out a distance r.' }));
        VM.requestDraw();
      }
      function build() {
        sliders.innerHTML = '';
        Object.keys(st.curve.P).forEach(function (k) {
          sliders.appendChild(VM.slider({ name: st.curve.names[k], value: st.P[k], min: st.curve.min[k], max: st.curve.max[k], step: st.curve.steps[k], dec: st.curve.steps[k] < 1,
            onInput: function (v) { st.P[k] = v; st.t = null; info(); } }).el);
        });
        info();
      }
      var drawBtn = h('button', { class: 'btn primary', type: 'button', text: 'Draw it ▶', onclick: function () { VM.newRun(); VM.guard(function () { return drawCurve(st); }); } });
      panel.appendChild(chipRow(POLAR, 'rose', function (c) { st.curve = c; st.P = Object.assign({}, c.P); st.t = null; build(); }));
      panel.appendChild(h('div', { class: 'row' }, sliders, drawBtn, toggle('Polar grid', true, function (on) { st.grid = on; VM.requestDraw(); })));
      panel.appendChild(h('div', { class: 'row' }, eq));
      build();
    },
    chapters: [
      { title: 'Angle and distance', run: async function (sc) {
        var st = { pts: [] };
        sc.overlay = polarPaint(st);
        await VM.say('Here is another way to say where a point is. Stand in the middle, like a lighthouse.');
        st.pts = [{ r: 0, deg: 0, ray: true }];
        await VM.say('First turn to an angle, measured from the right. Let’s turn 60 degrees…');
        await VM.tween(1500, function (k) { st.pts[0].deg = 60 * k; st.pts[0].r = 1; });
        await VM.say('…then walk out a distance of 4.');
        await VM.tween(1500, function (k) { st.pts[0].r = 1 + 3 * k; });
        st.pts[0].label = 'angle 60°, distance 4';
        await VM.say('Angle 60 degrees, distance 4. These are polar coordinates. The circles show distances, the spokes show angles.');
      } },
      { title: 'Drawing with a turning beam', run: async function (sc) {
        var st = { curve: POLAR[3], P: { a: 3 } };
        sc.overlay = polarPaint(st);
        await VM.say('Now let the beam turn all the way around, and let a rule decide the distance. If the distance is always 3…');
        await drawCurve(st, 4000);
        await VM.say('…we get a circle. Easy!');
        st.curve = POLAR[2]; st.P = { a: 0.5 }; st.color = BLUE;
        await VM.say('If the distance grows as we turn, r = 0.5θ…');
        await drawCurve(st, 6000);
        await VM.say('…we get a spiral, like a snail shell.');
      } },
      { title: 'Flower petals', run: async function (sc) {
        var st = { curve: POLAR[0], P: { a: 4, n: 2 } };
        sc.overlay = polarPaint(st);
        await VM.say('Let the distance wave in and out with sine: r = 4 sin(2θ).');
        await drawCurve(st, 6000);
        await VM.say('Four petals! When r goes below zero, the point jumps to the other side, so each petal gets a twin.');
        st.P = { a: 4, n: 3 };
        await VM.say('With 3 instead of 2…');
        await drawCurve(st, 5000);
        await VM.say('…three petals. An odd number gives that many petals. An even number gives twice as many.');
        st.P = { a: 4, n: 4 };
        await drawCurve(st, 5000);
        await VM.say('4 makes 8 petals.');
      } },
      { title: 'A heart', run: async function (sc) {
        var st = { curve: POLAR[1], P: { a: 2, b: 2 }, color: RED };
        sc.overlay = polarPaint(st);
        await VM.say('r = 2 + 2 sin θ. The distance starts at 2, grows to 4, and shrinks to 0.');
        await drawCurve(st, 6000);
        await VM.say('It makes a heart shape, called a cardioid. Cardio means heart.');
        await VM.tween(2500, function (k) { st.P = { a: 2 + 1.5 * k, b: 2 }; });
        await VM.say('Make a bigger than b and the point of the heart smooths into a dimple.');
        await VM.tween(2500, function (k) { st.P = { a: 3.5 - 2.5 * k, b: 2 }; });
        await VM.say('Make a smaller than b, and a little loop appears inside.');
      } }
    ],
    question: function (level, sc) {
      var st = { pts: [], curve: null };
      var setup = async function () { sc.clear(); sc.home(false); sc.overlay = polarPaint(st); VM.requestDraw(); };
      if (level <= 1) {
        var r = VM.rint(1, 5), d = VM.pick([0, 90, 180, 270, 45, 135]);
        st.pts = [{ r: r, deg: d, ray: true, label: '?' }];
        var q = VM.numericQuestion('This point is at angle ' + d + '°. How far is it from the middle?', r, { neg: false });
        q.setup = setup; q.explain = async function () { st.pts[0].label = 'distance ' + r; VM.requestDraw(); await VM.say('Count the circles: it is on circle ' + r + '.'); };
        return q;
      }
      if (level === 2) {
        var used = {}, pts = [];
        while (pts.length < 4) {
          var p = { r: VM.rint(1, 5), deg: VM.pick([0, 45, 90, 135, 180, 225, 270, 315]) };
          if (!used[p.r + ':' + p.deg]) { used[p.r + ':' + p.deg] = 1; pts.push(p); }
        }
        var names = ['A', 'B', 'C', 'D'], cols = [PINK, GREEN, BLUE, ORANGE], k = VM.rint(0, 3);
        st.pts = pts.map(function (p, i) { return { r: p.r, deg: p.deg, label: names[i], color: cols[i] }; });
        return choiceQ('Which point is at angle ' + pts[k].deg + '°, distance ' + pts[k].r + '?', names, k, { setup: setup,
          explain: async function () { st.pts[k].ray = true; VM.requestDraw(); await VM.say('Turn ' + pts[k].deg + ' degrees, walk out ' + pts[k].r + ': point ' + names[k] + '.'); } });
      }
      if (level <= 4) {
        var n = level === 3 ? VM.pick([1, 3, 5, 7]) : VM.pick([2, 4, 6]);
        st.curve = POLAR[0]; st.P = { a: 4, n: n }; st.hide = true;
        var q2 = VM.numericQuestion('How many petals will r = 4 sin(' + (n === 1 ? '' : n) + 'θ) have?', petals(n), { neg: false });
        q2.setup = async function () { await setup(); st.curve = null; VM.requestDraw(); };
        q2.explain = async function () { st.curve = POLAR[0]; st.P = { a: 4, n: n }; await drawCurve(st, 3000); await VM.say(n % 2 ? fmt(n) + ' is odd, so ' + fmt(n) + ' petals.' : fmt(n) + ' is even, so twice as many: ' + petals(n) + ' petals.'); };
        return q2;
      }
      var opts = [['rose', { a: 4, n: 2 }], ['rose', { a: 4, n: 3 }], ['heart', { a: 2, b: 2 }], ['spiral', { a: 0.4 }], ['circle', { a: 3 }], ['rose', { a: 4, n: 5 }]];
      var pick4 = VM.shuffle(opts).slice(0, 4), kk = VM.rint(0, 3);
      var curveOf = function (o) { return POLAR.filter(function (c) { return c.id === o[0]; })[0]; };
      var labels = pick4.map(function (o) { return curveOf(o).text(o[1]); });
      st.curve = curveOf(pick4[kk]); st.P = pick4[kk][1];
      return choiceQ('Which rule drew this?', labels, kk, { setup: setup, explain: async function () { await drawCurve(st, 3000); } });
    }
  });

  // ================================================================ topic: Spirographs
  function spiroPoint(mode, R, r, d, t) {
    if (mode === 'line') return [r * t - d * Math.sin(t), r - d * Math.cos(t)];
    if (mode === 'inside') { var k = (R - r) / r; return [(R - r) * Math.cos(t) + d * Math.cos(k * t), (R - r) * Math.sin(t) - d * Math.sin(k * t)]; }
    var k2 = (R + r) / r; return [(R + r) * Math.cos(t) - d * Math.cos(k2 * t), (R + r) * Math.sin(t) - d * Math.sin(k2 * t)];
  }
  function spiroPeriod(mode, R, r) {
    if (mode === 'line') return 4 * PI;
    var s = 10, g = gcd(R * s, r * s) / s;
    return 2 * PI * r / g;
  }
  /** The curve's equations, with the numbers filled in. */
  function spiroText(st) {
    var R = st.R, r = st.r, d = st.d, col = st.color || PURPLE, n = function (v) { return VM.sig(v, 3); };
    var term = function (c, fn, k) { return (c < 0 ? ' − ' : ' + ') + n(Math.abs(c)) + ' ' + fn + '(' + (Math.abs(k - 1) < 1e-9 ? '' : n(k)) + 't)'; };
    if (st.mode === 'line') return [{ text: 'x = ' + n(r) + 't − ' + n(d) + ' sin t', color: col }, { text: 'y = ' + n(r) + ' − ' + n(d) + ' cos t', color: col }];
    var A = st.mode === 'inside' ? R - r : R + r, k = A / r, sx = st.mode === 'inside' ? d : -d;
    return [{ text: 'x = ' + n(A) + ' cos t' + term(sx, 'cos', k), color: col }, { text: 'y = ' + n(A) + ' sin t' + term(-d, 'sin', k), color: col }];
  }
  function spiroPaint(st) {
    return function (ctx, w, hh, sc) {
      var R = st.R, r = st.r, d = st.d, m = st.mode, T = st.t == null ? spiroPeriod(m, R, r) : st.t;
      if (m === 'line') { seg(ctx, sc, [-20, 0], [40, 0], { color: C.muted, width: 3 }); }
      else circle(ctx, sc, [0, 0], R, { color: C.muted, width: 3, fill: 'rgba(102,112,133,0.05)' });
      var pts = [], n = Math.ceil(T / 0.01);
      for (var i = 0; i <= n; i++) pts.push(spiroPoint(m, R, r, d, T * i / n));
      path(ctx, sc, pts, { color: st.color || PURPLE, width: 3 });
      if (st.showWheel !== false) {
        var c = m === 'line' ? [r * T, r] : m === 'inside' ? [(R - r) * Math.cos(T), (R - r) * Math.sin(T)] : [(R + r) * Math.cos(T), (R + r) * Math.sin(T)];
        var pen = spiroPoint(m, R, r, d, T);
        circle(ctx, sc, c, r, { color: GREEN, width: 3, fill: 'rgba(43,138,62,0.08)' });
        seg(ctx, sc, c, pen, { color: NAVY, width: 3 });
        dot(ctx, sc, c, { color: GREEN, r: 4, stroke: false });
        dot(ctx, sc, pen, { color: RED, r: 7 });
      }
      if (!st.thumbs && st.label !== false) VM.drawLegend(ctx, spiroText(st), 12, 12);
      (st.thumbs || []).forEach(function (tb, k) {
        var W = Math.min(w, hh) * 0.42, cx = (k % 2 ? 0.72 : 0.28) * w, cy = (k < 2 ? 0.27 : 0.73) * hh, s = W / (2 * (tb.R + (tb.mode === 'outside' ? 2 * tb.r : 0)) + 1) * 0.95;
        var T2 = spiroPeriod(tb.mode, tb.R, tb.r);
        ctx.beginPath();
        for (var j = 0; j <= 1200; j++) { var p = spiroPoint(tb.mode, tb.R, tb.r, tb.d, T2 * j / 1200), px = cx + p[0] * s, py = cy - p[1] * s; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.strokeStyle = tb.color || PURPLE; ctx.lineWidth = 2.5; ctx.stroke();
        VM.bubble(ctx, tb.name, cx - W * 0.42, cy - W * 0.42, { size: 16 });
      });
    };
  }
  function spiroFit(sc, st) {
    if (st.mode === 'line') { sc.homeBox = [-1, 4 * PI * st.r + 1, -1.5, 2 * st.r + 2.5]; }
    else { var e = st.mode === 'inside' ? st.R + 0.6 : st.R + 2 * st.r + 0.6; sc.homeBox = [-e, e, -e, e]; }
    sc.home(false);
  }
  function lobes(st) { return st.mode === 'line' ? null : Math.round(st.R * 10 / gcd(st.R * 10, st.r * 10)); }
  async function spiroDraw(st, dur) { var T = spiroPeriod(st.mode, st.R, st.r); st.t = 0.001; await VM.tween(dur || Math.min(12000, 1800 * T / PI), function (k) { st.t = Math.max(0.001, T * k); }, VM.ease.lin); st.t = null; VM.requestDraw(); }

  VM.topics.push({
    id: 'spiro', world: '2d', title: 'Spirographs', icon: '❀',
    makeScene: function () { return new Paper({ home: [-7, 7, -6, 6] }); },
    explore: function (sc, panel) {
      var st = { mode: 'inside', R: 5, r: 3, d: 2.5 };
      sc.paint = spiroPaint(st);
      var eq = h('div', { class: 'eq' }), sl = h('span', { class: 'row' });
      function info() {
        eq.innerHTML = '';
        var L = lobes(st);
        eq.appendChild(document.createTextNode(st.mode === 'line' ? 'A wheel rolling on a road' : 'Ring ' + fmt(st.R) + ', wheel ' + fmt(st.r) + ' → ' + L + (L === 1 ? ' loop' : ' loops')));
        eq.appendChild(h('span', { class: 'kid', text: st.mode === 'line' ? 'Pen on the rim draws arches (a cycloid). Move the pen in or out!' : 'The pattern closes after the wheel’s teeth line up again: ring ÷ (biggest number dividing both).' }));
        VM.requestDraw();
      }
      function build() {
        sl.innerHTML = '';
        if (st.mode !== 'line') sl.appendChild(VM.slider({ name: 'ring R', value: st.R, min: 1, max: 9, step: VM.settings.real ? 0.5 : 1, dec: true, onInput: function (v) { st.R = v; st.t = null; spiroFit(sc, st); info(); } }).el);
        sl.appendChild(VM.slider({ name: 'wheel r', value: st.r, min: 0.5, max: 6, step: VM.settings.real ? 0.5 : 1, dec: true, onInput: function (v) { st.r = v; st.t = null; spiroFit(sc, st); info(); } }).el);
        sl.appendChild(VM.slider({ name: 'pen distance', value: st.d, min: 0, max: 6, step: 0.1, dec: true, onInput: function (v) { st.d = v; st.t = null; info(); } }).el);
        spiroFit(sc, st); info();
      }
      var drawBtn = h('button', { class: 'btn primary', type: 'button', text: 'Roll ▶', onclick: function () { VM.newRun(); VM.guard(function () { return spiroDraw(st); }); } });
      panel.appendChild(h('div', { class: 'row' }, segBtns([['inside', 'Roll inside'], ['outside', 'Roll outside'], ['line', 'Roll on a road']], 'inside', function (m) { st.mode = m; if (m === 'line') { st.r = Math.min(st.r, 2); st.d = st.r; } build(); }), drawBtn));
      panel.appendChild(h('div', { class: 'row' }, sl));
      panel.appendChild(h('div', { class: 'row' }, eq));
      build();
    },
    chapters: [
      { title: 'A wheel on a road', run: async function (sc) {
        var st = { mode: 'line', R: 0, r: 1, d: 1, t: 0.001 };
        sc.paint = spiroPaint(st); spiroFit(sc, st);
        await VM.say('Put a pen on the edge of a wheel and roll it along a road.');
        await spiroDraw(st, 7000);
        await VM.say('The pen draws arches. This curve is called a cycloid.');
        st.d = 0.5; st.color = BLUE;
        await VM.say('With the pen closer to the middle, the arches become gentle waves.');
        await spiroDraw(st, 5000);
        st.d = 1.6; st.color = PINK;
        await VM.say('With the pen sticking out past the rim, like a bike pedal, it draws little loops.');
        await spiroDraw(st, 5000);
      } },
      { title: 'Rolling inside a ring', run: async function (sc) {
        var st = { mode: 'inside', R: 6, r: 2, d: 2 };
        sc.paint = spiroPaint(st); spiroFit(sc, st);
        await VM.say('Now roll a small wheel around the inside of a big ring. The ring is 6, the wheel is 2.');
        await spiroDraw(st, 6000);
        await VM.say('6 ÷ 2 = 3, so the pen makes 3 points.');
        st.R = 5; st.r = 3; st.d = 2.5; st.color = PINK; spiroFit(sc, st);
        await VM.say('Ring 5 and wheel 3 don’t divide evenly. The wheel must go around several times before the pattern closes.');
        await spiroDraw(st, 9000);
        await VM.say('A 5-pointed star!');
      } },
      { title: 'Rolling outside', run: async function (sc) {
        var st = { mode: 'outside', R: 3, r: 1, d: 1 };
        sc.paint = spiroPaint(st); spiroFit(sc, st);
        await VM.say('Roll the wheel around the outside of the ring instead. Ring 3, wheel 1.');
        await spiroDraw(st, 6000);
        await VM.say('3 bumps, like a flower.');
        st.R = 2; st.r = 2; st.d = 2; st.color = RED; spiroFit(sc, st);
        await VM.say('When the wheel and the ring are the same size…');
        await spiroDraw(st, 5000);
        await VM.say('…the pen draws a heart: the same cardioid as in Polar Flowers!');
      } },
      { title: 'A straight line and an egg', run: async function (sc) {
        var st = { mode: 'inside', R: 4, r: 2, d: 2 };
        sc.paint = spiroPaint(st); spiroFit(sc, st);
        await VM.say('Here is a surprise. Make the wheel exactly half as big as the ring, and put the pen on its rim.');
        await spiroDraw(st, 5000);
        await VM.say('The pen goes back and forth in a perfectly straight line! Round wheels drawing a straight line.');
        st.d = 1; st.color = BLUE;
        await VM.say('Now move the pen inside the wheel…');
        await spiroDraw(st, 5000);
        await VM.say('…and it draws an ellipse, a stretched circle. We will meet ellipses again in Folding Shapes.');
      } }
    ],
    question: function (level, sc) {
      var st = { mode: 'inside', R: 6, r: 2, d: 2 };
      var setup = async function () { sc.paint = spiroPaint(st); spiroFit(sc, st); st.t = 0.001; st.showWheel = true; VM.requestDraw(); };
      var q;
      if (level <= 3) {
        if (level === 1) { var k = VM.rint(3, 6); st.r = VM.pick([1, 2]); st.R = k * st.r; st.d = st.r; st.mode = 'inside'; }
        else if (level === 2) { var k2 = VM.rint(1, 5); st.r = VM.pick([1, 2]); st.R = k2 * st.r; st.d = st.r; st.mode = 'outside'; }
        else { var pr = VM.pick([[5, 3], [5, 2], [7, 3], [7, 2], [8, 3], [7, 4], [9, 4]]); st.R = pr[0]; st.r = pr[1]; st.d = pr[1] * 0.8; st.mode = 'inside'; }
        var L = lobes(st);
        q = VM.numericQuestion('A wheel of size ' + fmt(st.r) + ' rolls ' + (st.mode === 'inside' ? 'inside' : 'outside') + ' a ring of size ' + fmt(st.R) + '. How many ' + (level === 3 ? 'points will the star have?' : 'points or bumps will the pen draw?'), L, { neg: false });
        q.setup = setup;
        q.explain = async function () { await spiroDraw(st, 4000); await VM.say(level === 3 ? 'The pattern closes after the wheel lines up again: ' + L + ' points.' : fmt(st.R) + ' ÷ ' + fmt(st.r) + ' = ' + L + '.'); };
        return q;
      }
      if (level === 4) {
        var sets = VM.shuffle([{ R: 6, r: 2 }, { R: 8, r: 2 }, { R: 5, r: 3 }, { R: 12, r: 2 }, { R: 7, r: 2 }]).slice(0, 4);   // 3, 4, 5, 6, 7 points
        sets.forEach(function (s, i) { s.name = 'ABCD'[i]; s.mode = 'inside'; s.d = s.r * 0.9; });
        var pick = VM.rint(0, 3);
        st.thumbs = sets; st.showWheel = false;
        return choiceQ('Which drawing came from ring ' + sets[pick].R + ' and wheel ' + sets[pick].r + '?', ['A', 'B', 'C', 'D'], pick, {
          setup: async function () { sc.paint = function (ctx, w, hh, s2) { spiroPaint({ mode: 'inside', R: 0, r: 1, d: 0, t: 0.001, showWheel: false, thumbs: sets })(ctx, w, hh, s2); }; sc.grid = false; VM.requestDraw(); },
          cleanup: function () { sc.grid = true; },
          explain: async function () { var L = Math.round(sets[pick].R / gcd(sets[pick].R, sets[pick].r)); await VM.say('Ring ' + sets[pick].R + ', wheel ' + sets[pick].r + ' makes ' + L + ' points: drawing ' + 'ABCD'[pick] + '.'); } });
      }
      var pen = VM.pick(['rim', 'inside']);
      st.mode = 'inside'; st.R = 4; st.r = 2; st.d = pen === 'rim' ? 2 : 1;
      var opts = ['A straight line', 'An ellipse (oval)', 'A circle', 'A 4-point star'];
      return choiceQ('The wheel is exactly half the ring, and the pen is ' + (pen === 'rim' ? 'on the rim' : 'half way to the rim') + '. What does it draw?', opts, pen === 'rim' ? 0 : 1, { setup: setup,
        explain: async function () { await spiroDraw(st, 4000); } });
    }
  });

  // ================================================================ topic: Folding Shapes (conics)
  function foldGeom(st, phi) {
    var D = st.D, Ap = [st.Ap.x, st.Ap.y];
    if (st.mode === 'line') {
      var Cl = [st.c0 + phi, st.k], Bf = [st.B.x, st.B.y], m = mid(Bf, Cl), dir = perp(sub(Cl, Bf));
      var P = meet(m, dir, Cl, [0, 1]);       // point on the crease above C
      return { A: Cl, Ap: Bf, m: m, dir: dir, P: P };
    }
    var A = [D[0] + st.R * Math.cos(phi), D[1] + st.R * Math.sin(phi)], mm = mid(A, Ap), dd = perp(sub(A, Ap));
    var Pc = meet(mm, dd, D, sub(A, D));
    return { A: A, Ap: Ap, m: mm, dir: dd, P: Pc };
  }
  function conicOutline(st) {
    var pts = [];
    if (st.mode === 'line') {
      var B = [st.B.x, st.B.y], k = st.k;
      for (var x = -12; x <= 12; x += 0.05) pts.push([x, ((x - B[0]) * (x - B[0]) + B[1] * B[1] - k * k) / (2 * (B[1] - k))]);
      return [pts];
    }
    var D = st.D, Ap = [st.Ap.x, st.Ap.y], c = len(sub(Ap, D)) / 2, a = st.R / 2, ctr = mid(D, Ap), ang = Math.atan2(Ap[1] - D[1], Ap[0] - D[0]);
    var ca = Math.cos(ang), sa = Math.sin(ang), rotp = function (p) { return [ctr[0] + p[0] * ca - p[1] * sa, ctr[1] + p[0] * sa + p[1] * ca]; };
    if (c < a) { var b = Math.sqrt(a * a - c * c); for (var t = 0; t <= 2 * PI + 0.01; t += 0.02) pts.push(rotp([a * Math.cos(t), b * Math.sin(t)])); return [pts]; }
    var bh = Math.sqrt(Math.max(0, c * c - a * a)), br = [], bl = [];
    for (var s = -2.6; s <= 2.6; s += 0.02) { br.push(rotp([a * Math.cosh(s), bh * Math.sinh(s)])); bl.push(rotp([-a * Math.cosh(s), bh * Math.sinh(s)])); }
    return [br, bl];
  }
  var shiftTxt = VM.shiftTxt;
  /** "ellipse: x²/a² + y²/b² = 1" with the numbers filled in (in its own turned axes if it is tilted). */
  function conicText(kind, ctr, a, b, ang) {
    var tilt = Math.abs(Math.sin(ang)) > 1e-6;
    if (kind === 'circle') return 'circle: ' + shiftTxt('x', ctr[0]) + '² + ' + shiftTxt('y', ctr[1]) + '² = ' + VM.sig(a * a);
    var xs = tilt ? 'x′' : shiftTxt('x', ctr[0]), ys = tilt ? 'y′' : shiftTxt('y', ctr[1]);
    return kind + ':  ' + xs + '²/' + VM.sig(a * a) + (kind === 'hyperbola' ? ' − ' : ' + ') + ys + '²/' + VM.sig(b * b) + ' = 1' + (tilt ? '   (turned ' + Math.round(deg(ang)) + '°)' : '');
  }
  function foldText(st) {
    if (st.mode === 'line') {
      var B = [st.B.x, st.B.y], k = st.k, p2 = 2 * (B[1] - k), c = (B[1] + k) / 2;
      return 'parabola:  y = ' + shiftTxt('x', B[0]) + '²/' + VM.sig(p2) + (Math.abs(c) < 1e-9 ? '' : c < 0 ? ' − ' + VM.sig(-c) : ' + ' + VM.sig(c));
    }
    if (st.mode === 'trammel') return conicText('ellipse', [0, 0], st.ta, st.tb, 0);
    var F1, F2, a;
    if (st.mode === 'string') { F1 = [st.F1.x, st.F1.y]; F2 = [st.F2.x, st.F2.y]; a = st.L / 2; }
    else { F1 = st.D; F2 = [st.Ap.x, st.Ap.y]; a = st.R / 2; }
    var c2 = len(sub(F2, F1)) / 2, ctr = mid(F1, F2), ang = Math.atan2(F2[1] - F1[1], F2[0] - F1[0]);
    if (c2 < 1e-9) return conicText('circle', ctr, a, a, 0);
    if (Math.abs(c2 - a) < 1e-9) return 'a straight line (on the edge between ellipse and hyperbola)';
    return c2 < a ? conicText('ellipse', ctr, a, Math.sqrt(a * a - c2 * c2), ang) : conicText('hyperbola', ctr, a, Math.sqrt(c2 * c2 - a * a), ang);
  }
  VM.foldText = foldText;
  function foldPaint(st) {
    return function (ctx, w, hh, sc) {
      var mode = st.mode;
      if (mode === 'circle' || mode === 'line') {
        if (mode === 'circle') { circle(ctx, sc, st.D, st.R, { color: GREEN, width: 3, fill: 'rgba(43,138,62,0.05)' }); dot(ctx, sc, st.D, { color: GREEN, r: 5 }); label(ctx, sc, st.D, 'D', { color: GREEN, dy: 20 }); }
        else seg(ctx, sc, [-30, st.k], [30, st.k], { color: GREEN, width: 3 });
        var n = st.folds || 0, span = mode === 'line' ? 16 : 2 * PI;
        for (var i = 0; i < n; i++) {
          var g = foldGeom(st, mode === 'line' ? -8 + span * i / 72 : span * i / 72);
          line(ctx, sc, g.m, g.dir, { color: 'rgba(194,37,92,0.35)', width: 1.3 });
        }
        if (st.outline) conicOutline(st).forEach(function (p) { path(ctx, sc, p, { color: PURPLE, width: 4, alpha: 0.85 }); });
        var g0 = foldGeom(st, st.phi);
        seg(ctx, sc, g0.A, g0.Ap, { color: C.muted, width: 2, dash: [5, 5] });
        line(ctx, sc, g0.m, g0.dir, { color: PINK, width: 3.5 });
        dot(ctx, sc, g0.A, { color: ORANGE, r: 7 }); label(ctx, sc, g0.A, mode === 'line' ? 'C' : 'A', { color: ORANGE });
        if (st.reveal && g0.P) {
          if (mode === 'circle') seg(ctx, sc, st.D, g0.A, { color: GREEN, width: 2, dash: [6, 5] });
          else seg(ctx, sc, g0.A, g0.P, { color: GREEN, width: 2.5 });
          seg(ctx, sc, g0.P, g0.Ap, { color: BLUE, width: 2.5 });
          if (mode === 'circle') seg(ctx, sc, g0.P, g0.A, { color: ORANGE, width: 2.5 });
          dot(ctx, sc, g0.P, { color: PURPLE, r: 7 }); label(ctx, sc, g0.P, 'P', { color: PURPLE, dy: -20 });
          var d1 = len(sub(g0.P, g0.Ap)), d2 = mode === 'circle' ? len(sub(g0.P, st.D)) : len(sub(g0.P, g0.A));
          VM.bubble(ctx, mode === 'circle' ? (len(sub(g0.Ap, st.D)) < st.R ? 'PD + PA′ = ' + fmt(VM.roundTo(d2, 1)) + ' + ' + fmt(VM.roundTo(d1, 1)) + ' = ' + fmt(VM.roundTo(d1 + d2, 1)) + ' (the radius!)' : '|PD − PA′| = ' + fmt(VM.roundTo(Math.abs(d2 - d1), 1)) + ' (the radius!)')
            : 'P to the point: ' + fmt(VM.roundTo(d1, 1)) + '   P to the line: ' + fmt(VM.roundTo(d2, 1)), w / 2, hh - 30, { size: 15, color: PURPLE });
        }
      } else if (mode === 'string') {
        var F1 = [st.F1.x, st.F1.y], F2 = [st.F2.x, st.F2.y], L = st.L, cc = len(sub(F2, F1)) / 2, a = L / 2;
        if (a > cc) {
          var ctr = mid(F1, F2), ang = Math.atan2(F2[1] - F1[1], F2[0] - F1[0]), b = Math.sqrt(a * a - cc * cc);
          var at = function (t) { var p = [a * Math.cos(t), b * Math.sin(t)]; return [ctr[0] + p[0] * Math.cos(ang) - p[1] * Math.sin(ang), ctr[1] + p[0] * Math.sin(ang) + p[1] * Math.cos(ang)]; };
          var pts = []; for (var t = 0; t <= st.phi + 0.001; t += 0.02) pts.push(at(t));
          path(ctx, sc, pts, { color: PURPLE, width: 4 });
          var P = at(st.phi);
          seg(ctx, sc, F1, P, { color: ORANGE, width: 3 }); seg(ctx, sc, P, F2, { color: BLUE, width: 3 });
          dot(ctx, sc, P, { color: RED, r: 7 });
          VM.bubble(ctx, fmt(VM.roundTo(len(sub(P, F1)), 1)) + ' + ' + fmt(VM.roundTo(len(sub(P, F2)), 1)) + ' = ' + fmt(L) + ' (the string)', w / 2, hh - 30, { size: 15, color: PURPLE });
        } else VM.bubble(ctx, 'The string is too short to reach around the pins!', w / 2, hh - 30, { size: 15, color: RED });
      } else if (mode === 'trammel') {
        var A2 = st.ta, B2 = st.tb, th = st.phi;
        seg(ctx, sc, [-12, 0], [12, 0], { color: C.muted, width: 6, alpha: 0.4 }); seg(ctx, sc, [0, -12], [0, 12], { color: C.muted, width: 6, alpha: 0.4 });
        var E1 = [(A2 + B2) * Math.cos(th), 0], E2 = [0, (A2 + B2) * Math.sin(th)], Pt = [A2 * Math.cos(th), B2 * Math.sin(th)];
        var tr = []; for (var s = 0; s <= th + 0.001; s += 0.02) tr.push([A2 * Math.cos(s), B2 * Math.sin(s)]);
        path(ctx, sc, tr, { color: PURPLE, width: 4 });
        seg(ctx, sc, E2, E1, { color: NAVY, width: 5 });
        dot(ctx, sc, E1, { color: GREEN, r: 8 }); dot(ctx, sc, E2, { color: GREEN, r: 8 }); dot(ctx, sc, Pt, { color: RED, r: 7 });
      }
      var curveShown = mode === 'trammel' || (mode === 'string' && st.L / 2 > len(sub([st.F2.x, st.F2.y], [st.F1.x, st.F1.y])) / 2) || st.outline;
      if (curveShown && st.label !== false) VM.drawLegend(ctx, [{ text: foldText(st), color: PURPLE }], 12, 12);
    };
  }
  function foldFit(sc, st) {
    sc.homeBox = st.mode === 'line' ? [-8, 8, -3.5, 8] : st.mode === 'trammel' ? [-7.5, 7.5, -6, 6] : [-7.5, 7.5, -6, 6];
    sc.home(false);
  }
  async function doFolds(st, dur) { st.folds = 0; await VM.tween(dur || 5000, function (k) { st.folds = Math.round(72 * k); st.phi = (st.mode === 'line' ? -8 + 16 * k : 2 * PI * k); }, VM.ease.lin); }
  function foldState(mode) {
    return { mode: mode, D: [0, 0], R: 5, Ap: { x: 2.5, y: 1 }, phi: 1.2, folds: 0, k: -2, c0: 0, B: { x: 0, y: 1.5 }, F1: { x: -3, y: 0 }, F2: { x: 3, y: 0 }, L: 10, ta: 4, tb: 2 };
  }

  VM.topics.push({
    id: 'fold', world: '2d', title: 'Folding Shapes', icon: '⌒',
    makeScene: function () { return new Paper({ home: [-7.5, 7.5, -6, 6] }); },
    explore: function (sc, panel) {
      var st = foldState('circle');
      sc.paint = foldPaint(st);
      var hint = h('div', { class: 'eq' }), sl = h('span', { class: 'row' });
      function handles() {
        sc.handles = [];
        var mv = function () { st.folds = 0; VM.requestDraw(); };
        if (st.mode === 'circle') { st.Ap = sc.handle(st.Ap.x, st.Ap.y, { label: 'A′', color: BLUE, onMove: mv }); }
        if (st.mode === 'line') { st.B = sc.handle(st.B.x, st.B.y, { label: 'point', color: BLUE, onMove: mv }); }
        if (st.mode === 'string') { st.F1 = sc.handle(st.F1.x, st.F1.y, { label: 'pin', color: C.ink, onMove: mv }); st.F2 = sc.handle(st.F2.x, st.F2.y, { label: 'pin', color: C.ink, onMove: mv }); }
      }
      var texts = {
        circle: 'Fold the paper so A lands on A′. The crease is pink. Drag A′ — inside the circle the creases make an ellipse; outside, a hyperbola.',
        line: 'Fold so the point C on the green line lands on the blue point. The creases make a parabola.',
        string: 'Two pins and a loop of string: keep the string tight and the pen draws an ellipse.',
        trammel: 'Slide the stick’s ends along the two grooves. The red point on the stick draws an ellipse.'
      };
      function build() {
        sl.innerHTML = '';
        if (st.mode === 'circle' || st.mode === 'line') {
          sl.appendChild(VM.slider({ name: st.mode === 'line' ? 'slide C' : 'move A around', value: 0, min: st.mode === 'line' ? -8 : 0, max: st.mode === 'line' ? 8 : 360, step: st.mode === 'line' ? 0.2 : 5, dec: true, onInput: function (v) { st.phi = st.mode === 'line' ? v : rad(v); VM.requestDraw(); } }).el);
          st.phi = st.mode === 'line' ? 0 : 0;
        }
        if (st.mode === 'string') sl.appendChild(VM.slider({ name: 'string length', value: st.L, min: 2, max: 14, step: 0.5, dec: true, onInput: function (v) { st.L = v; VM.requestDraw(); } }).el);
        if (st.mode === 'trammel') {
          sl.appendChild(VM.slider({ name: 'red point to one end', value: st.ta, min: 0.5, max: 6, step: 0.5, dec: true, onInput: function (v) { st.ta = v; VM.requestDraw(); } }).el);
          sl.appendChild(VM.slider({ name: 'to the other end', value: st.tb, min: 0.5, max: 6, step: 0.5, dec: true, onInput: function (v) { st.tb = v; VM.requestDraw(); } }).el);
        }
        hint.innerHTML = ''; hint.appendChild(h('span', { class: 'kid', text: texts[st.mode] }));
        handles(); foldFit(sc, st); st.folds = 0; st.outline = false; VM.requestDraw();
      }
      var go = h('button', { class: 'btn primary', type: 'button', text: 'Fold / draw ▶', onclick: function () {
        VM.newRun();
        VM.guard(async function () {
          if (st.mode === 'circle' || st.mode === 'line') await doFolds(st, 6000);
          else { st.phi = 0; await VM.tween(5000, function (k) { st.phi = 2 * PI * k; }, VM.ease.lin); }
        });
      } });
      panel.appendChild(h('div', { class: 'row' }, segBtns([['circle', 'Fold a circle'], ['line', 'Fold to a line'], ['string', 'Pins & string'], ['trammel', 'Sliding stick']], 'circle', function (m) { st.mode = m; build(); }), go));
      panel.appendChild(h('div', { class: 'row' }, sl,
        toggle('Show the curve', false, function (on) { st.outline = on; VM.requestDraw(); }),
        toggle('Show why', false, function (on) { st.reveal = on; VM.requestDraw(); })));
      panel.appendChild(h('div', { class: 'row' }, hint));
      st.phi = 0; st.mode = 'circle'; st.string = true;
      st.phi = 2 * PI; build(); st.phi = 1.2;
    },
    chapters: [
      { title: 'Fold a circle', run: async function (sc) {
        var st = foldState('circle'); sc.paint = foldPaint(st); foldFit(sc, st);
        await VM.say('Draw a circle on paper and mark a point A′ inside it. Pick a spot A on the circle.');
        await VM.say('Fold the paper so A lands right on A′, and crease it. The crease is the pink line.');
        await VM.say('Now do it again and again, all the way around the circle.');
        await doFolds(st, 7000);
        await VM.say('The creases outline an ellipse! You can do this with wax paper at the table.');
        st.reveal = true; st.phi = 1.2; st.folds = 72;
        await VM.say('Why? Each crease touches the ellipse at a point P. P is just as far from A as from A′, so P to D plus P to A′ is always the radius. That is what makes an ellipse.');
        st.outline = true; VM.requestDraw();
      } },
      { title: 'Fold to a line', run: async function (sc) {
        var st = foldState('line'); sc.paint = foldPaint(st); foldFit(sc, st);
        await VM.say('This time, draw a straight line and a point above it.');
        await VM.say('Fold so a spot C on the line lands on the point, and crease. Then slide C and fold again.');
        await doFolds(st, 7000);
        await VM.say('A parabola! The same U shape as y = x².');
        st.reveal = true; st.phi = 2.5;
        await VM.say('Each crease touches at a point P that is exactly as far from the dot as from the line.');
        st.outline = true; VM.requestDraw();
      } },
      { title: 'A point outside', run: async function (sc) {
        var st = foldState('circle'); st.R = 3; st.Ap = { x: 5, y: 0 };
        sc.paint = foldPaint(st); foldFit(sc, st);
        await VM.say('Back to the circle, but now the point A′ is outside it.');
        await doFolds(st, 7000);
        await VM.say('Two curves bending away from each other: a hyperbola.');
        st.outline = true; VM.requestDraw();
        await VM.say('Circle, ellipse, parabola and hyperbola: the same four curves you get by slicing a cone in the 3D tab!');
      } },
      { title: 'Two pins and a string', run: async function (sc) {
        var st = foldState('string'); st.phi = 0; sc.paint = foldPaint(st); foldFit(sc, st);
        sc.handles = [sc.handle(-3, 0, { label: 'pin' }), sc.handle(3, 0, { label: 'pin' })];
        await VM.say('Push two pins into a board. Tie a loop of string around them, and pull it tight with a pencil.');
        await VM.tween(6000, function (k) { st.phi = 2 * PI * k; }, VM.ease.lin);
        await VM.say('Keeping the string tight, the pencil draws an ellipse. The two distances always add up to the same string length.');
        await VM.say('Each pin is called a focus. Planets move around the sun on ellipses, with the sun at one focus!');
      } },
      { title: 'The sliding stick', run: async function (sc) {
        var st = foldState('trammel'); st.phi = 0; sc.paint = foldPaint(st); foldFit(sc, st);
        await VM.say('A stick has its ends in two grooves that cross. Slide it around.');
        await VM.tween(7000, function (k) { st.phi = 2 * PI * k; }, VM.ease.lin);
        await VM.say('A point on the stick draws an ellipse. This tool is over two thousand years old. It is called a trammel.');
      } }
    ],
    question: function (level, sc) {
      var st, q;
      if (level <= 1) {
        var m = VM.pick([['circle', 'ellipse'], ['line', 'parabola'], ['out', 'hyperbola']]);
        st = foldState(m[0] === 'out' ? 'circle' : m[0]);
        if (m[0] === 'out') { st.R = 3; st.Ap = { x: 5, y: 0 }; }
        st.folds = 72; st.phi = 1;
        var names = ['circle', 'ellipse', 'parabola', 'hyperbola'];
        return choiceQ('What shape do the folds outline?', names, names.indexOf(m[1]), { setup: async function () { sc.handles = []; sc.paint = foldPaint(st); foldFit(sc, st); VM.requestDraw(); },
          explain: async function () { st.outline = true; VM.requestDraw(); await VM.say('The creases hug ' + (m[1] === 'ellipse' ? 'an ellipse' : 'a ' + m[1]) + '.'); } });
      }
      if (level === 2) {
        var L = VM.rint(8, 14), a = VM.rint(2, L - 2);
        st = foldState('string'); st.L = L; st.phi = 1;
        q = VM.numericQuestion('The string is ' + L + ' long. The pencil is ' + a + ' from one pin. How far is it from the other pin?', L - a, { neg: false });
        q.setup = async function () { sc.handles = []; sc.paint = foldPaint(st); foldFit(sc, st); VM.requestDraw(); };
        q.explain = async function () { await VM.say('The two parts add up to the string: ' + L + ' − ' + a + ' = ' + (L - a) + '.'); };
        return q;
      }
      if (level === 3) {
        var dd = VM.rint(2, 9);
        st = foldState('line'); st.folds = 72; st.reveal = true; st.phi = 2;
        q = VM.numericQuestion('A point P on the parabola is ' + dd + ' away from the dot. How far is it from the line?', dd, { neg: false });
        q.setup = async function () { sc.handles = []; sc.paint = foldPaint(st); foldFit(sc, st); VM.requestDraw(); };
        q.explain = async function () { await VM.say('On a parabola, every point is just as far from the dot as from the line: ' + dd + '.'); };
        return q;
      }
      if (level === 4) {
        var R = VM.rint(6, 12), x = VM.rint(1, R - 1);
        st = foldState('circle'); st.folds = 72; st.reveal = true;
        q = VM.numericQuestion('The circle has radius ' + R + '. A point P on the ellipse is ' + x + ' from A′. How far is P from the center D?', R - x, { neg: false });
        q.setup = async function () { sc.handles = []; sc.paint = foldPaint(st); foldFit(sc, st); VM.requestDraw(); };
        q.explain = async function () { await VM.say('PD + PA′ is always the radius: ' + R + ' − ' + x + ' = ' + (R - x) + '.'); };
        return q;
      }
      var r = VM.rint(2, 6), pd = VM.rint(1, 8);
      st = foldState('circle'); st.R = 3; st.Ap = { x: 5, y: 0 }; st.folds = 72; st.reveal = true; st.phi = 0.6;
      q = VM.numericQuestion('For this hyperbola, P is always ' + r + ' farther from A′ than from D. If PD = ' + pd + ', what is PA′?', pd + r, { neg: false });
      q.setup = async function () { sc.handles = []; sc.paint = foldPaint(st); foldFit(sc, st); VM.requestDraw(); };
      q.explain = async function () { await VM.say(pd + ' + ' + r + ' = ' + (pd + r) + '. On a hyperbola, the difference of the two distances stays the same.'); };
      return q;
    }
  });

  // ================================================================ topic: Triangles
  function triInfo(A, B, Cc) {
    var a = len(sub(B, Cc)), b = len(sub(A, Cc)), c = len(sub(A, B));
    var ang = function (P, Q, R) { var u = sub(Q, P), v = sub(R, P); return deg(Math.acos(VM.clamp((u[0] * v[0] + u[1] * v[1]) / (len(u) * len(v) || 1), -1, 1))); };
    var area = Math.abs((B[0] - A[0]) * (Cc[1] - A[1]) - (Cc[0] - A[0]) * (B[1] - A[1])) / 2;
    var G = [(A[0] + B[0] + Cc[0]) / 3, (A[1] + B[1] + Cc[1]) / 3];
    var d = 2 * (A[0] * (B[1] - Cc[1]) + B[0] * (Cc[1] - A[1]) + Cc[0] * (A[1] - B[1]));
    var O = Math.abs(d) < 1e-9 ? null : [((A[0] * A[0] + A[1] * A[1]) * (B[1] - Cc[1]) + (B[0] * B[0] + B[1] * B[1]) * (Cc[1] - A[1]) + (Cc[0] * Cc[0] + Cc[1] * Cc[1]) * (A[1] - B[1])) / d,
      ((A[0] * A[0] + A[1] * A[1]) * (Cc[0] - B[0]) + (B[0] * B[0] + B[1] * B[1]) * (A[0] - Cc[0]) + (Cc[0] * Cc[0] + Cc[1] * Cc[1]) * (B[0] - A[0])) / d];
    var H = O ? [A[0] + B[0] + Cc[0] - 2 * O[0], A[1] + B[1] + Cc[1] - 2 * O[1]] : null;
    var p = a + b + c, I = [(a * A[0] + b * B[0] + c * Cc[0]) / p, (a * A[1] + b * B[1] + c * Cc[1]) / p];
    return { a: a, b: b, c: c, A: ang(A, B, Cc), B: ang(B, A, Cc), C: ang(Cc, A, B), area: area, G: G, O: O, H: H, I: I, r: 2 * area / p, R: O ? len(sub(O, A)) : 0 };
  }
  VM.triInfo = triInfo;
  function foot(P, A, B) { var d = sub(B, A), t = ((P[0] - A[0]) * d[0] + (P[1] - A[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1); return [A[0] + d[0] * t, A[1] + d[1] * t]; }
  function triPaint(st) {
    return function (ctx, w, hh, sc) {
      var A = st.P[0], B = st.P[1], Cc = st.P[2], T = triInfo(A, B, Cc), V = [A, B, Cc];
      ctx.beginPath(); V.forEach(function (p, i) { if (i) ctx.lineTo(X(sc, p[0]), Y(sc, p[1])); else ctx.moveTo(X(sc, p[0]), Y(sc, p[1])); }); ctx.closePath();
      ctx.fillStyle = 'rgba(28,126,214,0.10)'; ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 3.5; ctx.stroke();
      var show = st.show || {};
      if (show.medians) { for (var i = 0; i < 3; i++) seg(ctx, sc, V[i], mid(V[(i + 1) % 3], V[(i + 2) % 3]), { color: ORANGE, width: 2.5 }); dot(ctx, sc, T.G, { color: ORANGE, r: 7 }); label(ctx, sc, T.G, 'centroid', { color: ORANGE, dy: 22 }); }
      if (show.altitudes && T.H) {
        for (i = 0; i < 3; i++) { var f = foot(V[i], V[(i + 1) % 3], V[(i + 2) % 3]); seg(ctx, sc, V[i], f, { color: RED, width: 2.5 }); seg(ctx, sc, f, T.H, { color: RED, width: 1.5, dash: [4, 5] }); }
        dot(ctx, sc, T.H, { color: RED, r: 7 }); label(ctx, sc, T.H, 'orthocenter', { color: RED });
      }
      if (show.bisectors) { for (i = 0; i < 3; i++) seg(ctx, sc, V[i], T.I, { color: GREEN, width: 2.5 }); circle(ctx, sc, T.I, T.r, { color: GREEN, width: 2.5 }); dot(ctx, sc, T.I, { color: GREEN, r: 7 }); label(ctx, sc, T.I, 'incenter', { color: GREEN, dy: 22 }); }
      if (show.perp && T.O) {
        for (i = 0; i < 3; i++) { var m = mid(V[(i + 1) % 3], V[(i + 2) % 3]); seg(ctx, sc, m, T.O, { color: PURPLE, width: 2.5 }); }
        circle(ctx, sc, T.O, T.R, { color: PURPLE, width: 2.5 }); dot(ctx, sc, T.O, { color: PURPLE, r: 7 }); label(ctx, sc, T.O, 'circumcenter', { color: PURPLE });
      }
      if (show.euler && T.O && T.H) { line(ctx, sc, T.O, sub(T.H, T.O), { color: C.ink, width: 2, dash: [10, 6] }); [T.O, T.G, T.H].forEach(function (p, k) { dot(ctx, sc, p, { color: [PURPLE, ORANGE, RED][k], r: 7 }); }); }
      if (show.height) {
        var fh = foot(Cc, A, B); seg(ctx, sc, Cc, fh, { color: RED, width: 3, dash: [7, 5] });
        label(ctx, sc, mid(Cc, fh), 'height ' + fmt(VM.roundTo(len(sub(Cc, fh)), 2)), { color: RED, dx: 50, dy: 0 });
        label(ctx, sc, mid(A, B), 'base ' + fmt(VM.roundTo(T.c, 2)), { color: NAVY, dy: 22 });
        if (show.box) {
          var d = sub(B, A), n = [-d[1], d[0]], hgt = len(sub(Cc, fh)), nl = len(n) || 1; n = mul(n, hgt / nl * ((Cc[0] - A[0]) * n[0] + (Cc[1] - A[1]) * n[1] < 0 ? -1 : 1));
          path(ctx, sc, [A, B, add(B, n), add(A, n), A], { color: C.muted, width: 2, dash: [6, 5] });
        }
      }
      if (st.wedges) st.wedges(ctx, sc, T);
      var names = ['A', 'B', 'C'];
      V.forEach(function (p, k) {
        if (st.labels !== false) label(ctx, sc, p, names[k] + (st.angles ? '  ' + Math.round([T.A, T.B, T.C][k]) + '°' : ''), { color: NAVY, dy: p[1] >= (A[1] + B[1] + Cc[1]) / 3 ? -24 : 24 });
      });
    };
  }
  function wedgeStart(V, P1, P2, th) {
    var a1 = Math.atan2(P1[1] - V[1], P1[0] - V[0]), a2 = Math.atan2(P2[1] - V[1], P2[0] - V[0]);
    var d = ((a2 - a1) % (2 * PI) + 2 * PI) % (2 * PI);
    return d <= PI + 1e-9 ? a1 : a2;
  }
  var TRI_COL = ['rgba(232,89,12,0.55)', 'rgba(43,138,62,0.55)', 'rgba(112,72,232,0.55)'];

  VM.topics.push({
    id: 'triangles', world: '2d', title: 'Triangles', icon: '△',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-8, 8, -6, 6] }); sc.guides = false; return sc; },
    explore: function (sc, panel) {
      var st = { P: [[-4, -3], [5, -3], [1, 4]], show: {}, angles: true };
      sc.overlay = triPaint(st);
      var hs = st.P.map(function (p, i) { return { x: p[0], y: p[1], draggable: true, label: '', color: NAVY, r: 9, ring: true, guides: false, i: i }; });
      sc.points = hs;
      var eq = h('div', { class: 'eq' });
      function refresh() {
        st.P = hs.map(function (p) { return [p.x, p.y]; });
        var T = triInfo(st.P[0], st.P[1], st.P[2]);
        eq.innerHTML = '';
        eq.appendChild(document.createTextNode(Math.round(T.A) + '° + ' + Math.round(T.B) + '° + ' + Math.round(T.C) + '° = 180°'));
        eq.appendChild(h('span', { class: 'kid', text: 'sides ' + [T.a, T.b, T.c].map(function (v) { return fmt(VM.roundTo(v, 2)); }).join(', ') + '   ·   area ' + fmt(VM.roundTo(T.area, 2)) }));
        VM.requestDraw();
      }
      sc.onPointMove = refresh;
      var row = h('div', { class: 'row' });
      [['medians', 'Medians'], ['altitudes', 'Altitudes'], ['bisectors', 'Angle bisectors'], ['perp', 'Side bisectors'], ['euler', 'Euler line'], ['height', 'Base & height']].forEach(function (o) {
        row.appendChild(toggle(o[1], false, function (on) { st.show[o[0]] = on; VM.requestDraw(); }));
      });
      panel.appendChild(row);
      panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'kid', text: 'Drag the corners.' }), eq));
      refresh();
    },
    chapters: [
      { title: 'The angles add to 180°', run: async function (sc) {
        var st = { P: [[-5, -2], [4, -2], [-1, 4]], show: {}, angles: true };
        sc.overlay = triPaint(st);
        var T = triInfo(st.P[0], st.P[1], st.P[2]), V = st.P, th = [T.A, T.B, T.C].map(rad);
        var starts = [wedgeStart(V[0], V[1], V[2]), wedgeStart(V[1], V[0], V[2]), wedgeStart(V[2], V[0], V[1])];
        var Q = [0.5, -4.6], target = [0, th[0], th[0] + th[1]], k = 0;
        st.wedges = function (ctx, s2) {
          for (var i = 0; i < 3; i++) {
            var c = [VM.lerp(V[i][0], Q[0], k), VM.lerp(V[i][1], Q[1], k)], a0 = VM.lerp(starts[i], target[i] + (Math.abs(target[i] - starts[i]) > PI ? (starts[i] > target[i] ? 2 * PI : -2 * PI) : 0), k);
            sector(ctx, s2, c, 1.6, a0, a0 + th[i], TRI_COL[i]);
          }
          if (k > 0.99) seg(ctx, s2, [Q[0] - 3, Q[1]], [Q[0] + 3, Q[1]], { color: C.ink, width: 3 });
        };
        await VM.say('Every triangle has three angles. Let’s color them and tear them off.');
        await VM.tween(3500, function (kk) { k = kk; });
        await VM.say('Put them side by side. They make a perfectly straight line, a half turn: 180 degrees!');
        await VM.say('That works for every triangle. In Explore, drag the corners and watch the angles still add to 180.');
      } },
      { title: 'Medians: the balance point', run: async function (sc) {
        var st = { P: [[-5, -3], [5, -2], [0, 4]], show: {} };
        sc.overlay = triPaint(st);
        await VM.say('A median goes from a corner to the middle of the opposite side.');
        st.show.medians = true; VM.requestDraw();
        await VM.say('All three medians meet at one point, the centroid. A cardboard triangle balances perfectly on a pencil right there.');
      } },
      { title: 'Three more meeting points', run: async function (sc) {
        var st = { P: [[-5, -3], [5, -2], [-1, 4]], show: {} };
        sc.overlay = triPaint(st);
        st.show = { altitudes: true }; VM.requestDraw();
        await VM.say('Altitudes drop straight down from each corner to the opposite side. They meet at the orthocenter.');
        st.show = { bisectors: true }; VM.requestDraw();
        await VM.say('Angle bisectors cut each angle in half. They meet at the incenter, the middle of the biggest circle that fits inside.');
        st.show = { perp: true }; VM.requestDraw();
        await VM.say('Side bisectors stand straight up from the middle of each side. They meet at the circumcenter, the middle of the circle through all three corners.');
      } },
      { title: 'The Euler line', run: async function (sc) {
        var st = { P: [[-5, -3], [5, -2], [-1, 4]], show: { medians: true, altitudes: true, perp: true, euler: true } };
        sc.overlay = triPaint(st);
        await VM.say('Here is a secret about three of those points: the orthocenter, the centroid and the circumcenter.');
        await VM.say('They always lie on one straight line, called the Euler line, after Leonhard Euler.');
        var P0 = st.P[2].slice();
        await VM.tween(5000, function (k) { st.P[2] = [P0[0] + 3 * Math.sin(2 * PI * k), P0[1] + Math.sin(4 * PI * k)]; });
        await VM.say('Even as the triangle changes shape, they stay in a line.');
      } },
      { title: 'Area: half a box', run: async function (sc) {
        var st = { P: [[-4, -3], [4, -3], [1, 3]], show: { height: true } };
        sc.overlay = triPaint(st);
        await VM.say('How much space is inside a triangle? Pick a side as the base. Measure the height straight up to the far corner.');
        st.show.box = true; VM.requestDraw();
        await VM.say('The triangle is exactly half of the box with the same base and height.');
        await VM.say('Base 8, height 6. The box is 8 × 6 = 48, so the triangle is half: 24.');
      } }
    ],
    question: function (level, sc) {
      var st = { P: [[-4, -3], [5, -3], [1, 4]], show: {}, angles: false }, q;
      var setup = async function () { sc.clear(); sc.home(false); sc.overlay = triPaint(st); VM.requestDraw(); };
      if (level <= 1) {
        var a = VM.rint(4, 11) * 5, b = VM.rint(4, 11) * 5;
        if (a + b >= 170) b = 170 - a;
        q = VM.numericQuestion('Two angles of a triangle are ' + a + '° and ' + b + '°. What is the third angle?', 180 - a - b, { neg: false });
        q.setup = setup; q.explain = async function () { await VM.say('180 − ' + a + ' − ' + b + ' = ' + (180 - a - b) + '.'); };
        return q;
      }
      if (level === 2) {
        var base = VM.rint(2, 5) * 2, ht = VM.rint(2, 7);
        var x0 = -base / 2, apex = VM.rint(-3, 3);
        st.P = [[x0, -3], [x0 + base, -3], [apex, -3 + ht]]; st.show = { height: true };
        q = VM.numericQuestion('Base ' + base + ', height ' + ht + '. What is the triangle’s area?', base * ht / 2, { neg: false });
        q.setup = setup; q.explain = async function () { st.show.box = true; VM.requestDraw(); await VM.say('Half of ' + base + ' × ' + ht + ' = half of ' + (base * ht) + ' = ' + fmt(base * ht / 2) + '.'); };
        return q;
      }
      if (level === 3) {
        var kinds = [['medians', 'centroid'], ['altitudes', 'orthocenter'], ['bisectors', 'incenter'], ['perp', 'circumcenter']], k = VM.pick(kinds);
        st.show = {}; st.show[k[0]] = true; st.hideNames = true;
        var names = ['centroid', 'orthocenter', 'incenter', 'circumcenter'];
        return choiceQ('These ' + { medians: 'medians', altitudes: 'altitudes', bisectors: 'angle bisectors', perp: 'side bisectors' }[k[0]] + ' meet at a point. What is it called?', names, names.indexOf(k[1]), { setup: setup,
          explain: async function () { await VM.say('Where the ' + { medians: 'medians', altitudes: 'altitudes', bisectors: 'angle bisectors', perp: 'side bisectors' }[k[0]] + ' meet is the ' + k[1] + '.'); } });
      }
      if (level === 4) {
        var T3 = VM.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 6, 10], [4, 3, 5]]);
        st.P = [[-4, -3], [-4 + T3[0], -3], [-4, -3 + T3[1]]];
        q = VM.numericQuestion('A right triangle has legs ' + T3[0] + ' and ' + T3[1] + '. How long is the longest side?', T3[2], { neg: false });
        q.setup = async function () { await setup(); sc.homeBox = [-6, 10, -5, 11]; sc.home(false); };
        q.explain = async function () { await VM.say(T3[0] + '² + ' + T3[1] + '² = ' + (T3[0] * T3[0] + T3[1] * T3[1]) + ', and √' + (T3[0] * T3[0] + T3[1] * T3[1]) + ' = ' + T3[2] + '. That is the Pythagorean theorem.'); };
        return q;
      }
      var L = VM.pick([[8, 5, 60, 7], [5, 8, 60, 7], [8, 3, 60, 7], [3, 8, 60, 7], [15, 7, 60, 13], [3, 5, 120, 7], [5, 3, 120, 7], [7, 8, 120, 13]]);
      var ang = rad(L[2]);
      st.P = [[0, 0], [L[0], 0], [L[1] * Math.cos(ang), L[1] * Math.sin(ang)]];
      q = VM.numericQuestion('Two sides are ' + L[0] + ' and ' + L[1] + ', with a ' + L[2] + '° angle between them. How long is the third side? (c² = a² + b² − 2ab·cos C)', L[3], { neg: false });
      q.setup = async function () { await setup(); var xs = st.P.map(function (p) { return p[0]; }), ys = st.P.map(function (p) { return p[1]; }); sc.homeBox = [Math.min.apply(null, xs) - 2, Math.max.apply(null, xs) + 2, Math.min.apply(null, ys) - 2, Math.max.apply(null, ys) + 2]; sc.home(false); };
      q.explain = async function () { await VM.say('cos ' + L[2] + '° = ' + (L[2] === 60 ? '½' : '−½') + '. So c² = ' + (L[0] * L[0]) + ' + ' + (L[1] * L[1]) + (L[2] === 60 ? ' − ' : ' + ') + (L[0] * L[1]) + ' = ' + (L[3] * L[3]) + ', and c = ' + L[3] + '. This is the Law of Cosines.'); };
      return q;
    }
  });

  // ---------------------------------------------------------------- 2D tab order
  var ORDER2D = ['coords', 'moves', 'arrows', 'linear', 'machine', 'waves', 'polar', 'spiro', 'fold', 'triangles'];
  var twoD = VM.topics.filter(function (t) { return t.world === '2d'; });
  var others = VM.topics.filter(function (t) { return t.world !== '2d'; });
  twoD.sort(function (a, b) { var i = ORDER2D.indexOf(a.id), j = ORDER2D.indexOf(b.id); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  var firstNon1d = others.findIndex(function (t) { return t.world !== '1d'; });
  var ones = others.filter(function (t) { return t.world === '1d'; }), rest = others.filter(function (t) { return t.world !== '1d'; });
  VM.topics.length = 0;
  ones.concat(twoD, rest).forEach(function (t) { VM.topics.push(t); });
  void firstNon1d;
})();
