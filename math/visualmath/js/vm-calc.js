/* Visual Math — the Calculus tab.
 * Slopes & Tangents, Growth & e, Area Under a Curve, Best Paths (fence,
 * lifeguard/Snell, touching curves), Curvature (kissing circles, the helix
 * and its dancing frame), Tangent Planes & Gradient, Change over Time
 * (spring, ball in the air, growth, rabbits & foxes, attractors, the Lorenz butterfly).
 * Several are rebuilt from Dad's Sketchpad / Graphing Calculator demos.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt, h = VM.h, PI = Math.PI;
  var D = VM.draw2, chipRow = VM.chipRow, toggle = VM.toggleBtn, choiceQ = VM.choiceQ, shuffled = VM.shuffled, segBtns = VM.segBtns;
  var GREEN = '#2b8a3e', RED = '#c92a2a', ORANGE = '#e8590c', BLUE = '#1c7ed6', PURPLE = '#7048e8', PINK = '#c2255c', NAVY = '#1c3d8f', BROWN = '#a0522d';
  function r2(v) { return fmt(VM.roundTo(v, 2)); }
  function deriv(f, x) { var e = 1e-4; return (f(x + e) - f(x - e)) / (2 * e); }
  VM.deriv = deriv;
  function simpson(f, a, b, n) { n = n || 600; var hh = (b - a) / n, s = f(a) + f(b); for (var i = 1; i < n; i++) s += f(a + i * hh) * (i % 2 ? 4 : 2); return s * hh / 3; }
  VM.integrate = simpson;
  function plane(home, real) { var sc = new VM.PlaneScene({ home: home, forceReal: real !== false }); sc.guides = false; return sc; }
  /** A small graph drawn in a corner box (screen space). */
  function inset(ctx, w, hh, o) {
    var W = o.W || Math.min(300, w * 0.32), H = o.H || Math.min(200, hh * 0.38), x0 = o.left ? 14 : w - W - 74, y0 = o.top ? 14 : hh - H - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = '#d8cfbf'; ctx.lineWidth = 1.5;
    VM.roundRect(ctx, x0, y0, W, H, 12); ctx.fill(); ctx.stroke();
    var pad = 24, gx = function (x) { return x0 + pad + (x - o.x0) / (o.x1 - o.x0) * (W - 2 * pad); }, gy = function (y) { return y0 + H - pad + 2 - (y - o.y0) / (o.y1 - o.y0) * (H - 2 * pad - 18); };
    ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(gx(o.x0), gy(Math.max(o.y0, 0))); ctx.lineTo(gx(o.x1), gy(Math.max(o.y0, 0)));
    ctx.moveTo(gx(Math.max(o.x0, 0)), gy(o.y0)); ctx.lineTo(gx(Math.max(o.x0, 0)), gy(o.y1)); ctx.stroke();
    (o.curves || []).forEach(function (cv) {
      ctx.strokeStyle = cv.color || PURPLE; ctx.lineWidth = cv.width || 2.5; ctx.beginPath();
      var pen = false;
      for (var i = 0; i <= 120; i++) { var x = VM.lerp(cv.from != null ? cv.from : o.x0, cv.to != null ? cv.to : o.x1, i / 120), y = cv.f(x); if (!isFinite(y)) { pen = false; continue; } var py = VM.clamp(gy(y), y0 - 5, y0 + H + 5); if (pen) ctx.lineTo(gx(x), py); else { ctx.moveTo(gx(x), py); pen = true; } }
      ctx.stroke();
    });
    (o.pts || []).forEach(function (p) { VM.dot(ctx, gx(p[0]), gy(p[1]), p[3] || 6, p[2] || RED, '#fff'); });
    ctx.font = VM.font(13, 750); ctx.fillStyle = o.titleColor || C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(o.title || '', x0 + 10, y0 + 7);
    if (o.xlabel) { ctx.font = VM.font(12, 700); ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(o.xlabel, x0 + W - 8, y0 + H - 3); }
    ctx.restore();
  }
  VM.inset = inset;

  /** Visible x range of a plane scene. */
  function viewX(sc) { return [sc.cam.wx(0), sc.cam.wx(VM.stage.w)]; }
  /** A good box for y = f(x) over [x0, x1]: ignores spikes near asymptotes, always shows y = 0. */
  function fitBox(f, x0, x1) {
    var ys = [];
    for (var i = 0; i <= 240; i++) { var y = f(VM.lerp(x0, x1, i / 240)); if (isFinite(y)) ys.push(y); }
    if (!ys.length) return [x0, x1, -5, 5];
    ys.sort(function (a, b) { return a - b; });
    var lo = Math.min(0, ys[Math.floor(ys.length * 0.04)]), hi = Math.max(0, ys[Math.ceil(ys.length * 0.96) - 1]);
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    var pad = 0.1 * (hi - lo);
    return [x0, x1, lo - pad, hi + pad];
  }
  VM.fitBox = fitBox;
  /** "My own" y = f(x): a function box plus sliders for extra letters. */
  function ownCurve(opts) {
    var P = {}, cur = null, paramRow = h('div', { class: 'row' });
    function use(fn) {
      cur = fn; paramRow.innerHTML = '';
      fn.params.forEach(function (q) { if (P[q] == null) P[q] = 1; paramRow.appendChild(VM.slider({ name: q, value: P[q], min: -5, max: 5, step: 0.1, dec: true, onInput: function (v) { P[q] = v; if (opts.onParam) opts.onParam(); VM.requestDraw(); } }).el); });
    }
    var box = VM.functionBox({ label: 'y =', value: opts.value, examples: opts.examples, onChange: function (fn) { if (fn.ok) { use(fn); if (opts.onChange) opts.onChange(); } } });
    var c0 = box.current(); if (c0 && c0.ok) use(c0);
    var el = h('div', {}, box.el, paramRow); el.hidden = true;
    return { el: el, f: function (x) { return cur ? cur.f(x, 0, P) : NaN; }, text: function () { return cur ? cur.pretty(P) : ''; } };
  }
  VM.ownCurve = ownCurve;
  function curveText(c) { return typeof c.text === 'function' ? c.text() : c.text != null ? String(c.text) : c.name ? c.name.replace(/^.*?y = /, '') : '?'; }

  // ================================================================ topic: Slopes & Tangents
  var CURVES = [
    { id: 'coaster', name: 'Roller coaster', text: '0.08x⁴ − 0.9x² + 0.25x + 3', f: function (x) { return 0.08 * Math.pow(x, 4) - 0.9 * x * x + 0.25 * x + 3; }, box: [-3.8, 3.8, -1.2, 7.4], a: -1.5 },
    { id: 'parabola', name: 'y = x²', f: function (x) { return x * x; }, box: [-3.6, 3.6, -1.5, 10], a: 1, text: 'x²' },
    { id: 'cubic', name: 'y = x³/4 − 2x', f: function (x) { return x * x * x / 4 - 2 * x; }, box: [-4.5, 4.5, -6, 6], a: 2 },
    { id: 'wave', name: 'y = 2 sin x', f: function (x) { return 2 * Math.sin(x); }, box: [-6.6, 6.6, -3.2, 3.2], a: 1 },
    { id: 'growth', name: 'y = 2ˣ', f: function (x) { return Math.pow(2, x); }, box: [-3.5, 3.8, -1.2, 10], a: 1 }
  ];
  function slopeColor(m) { return Math.abs(m) < 1e-6 ? C.muted : m > 0 ? GREEN : RED; }
  function slopeWord(m) { return Math.abs(m) < 1e-6 ? '  (flat!)' : Math.abs(m) < 0.05 ? (m > 0 ? '  (barely uphill)' : '  (barely downhill)') : m > 0 ? '  (uphill)' : '  (downhill)'; }
  /** "y = m(x − a) + b" for the tangent line. */
  function lineText(m, a, b) {
    var t = 'y = ';
    if (Math.abs(m) < 1e-12) return t + VM.sig(b);
    t += (m === 1 ? '' : m === -1 ? '−' : VM.sig(m)) + VM.shiftTxt('x', a);
    if (Math.abs(b) > 1e-12) t += (b < 0 ? ' − ' + VM.sig(-b) : ' + ' + VM.sig(b));
    return t;
  }
  VM.lineText = lineText;
  function slopePaint(st) {
    return function (ctx, w, hh, sc) {
      var f = st.c.f, a = st.a, P = [a, f(a)], m = deriv(f, a);
      if (st.trace && st.trace.length > 1) D.path(ctx, sc, st.trace, { color: ORANGE, width: 3.5 });
      if (st.secant) {
        var Q = [a + st.h, f(a + st.h)], ms = (Q[1] - P[1]) / (Q[0] - P[0] || 1e-9);
        D.line(ctx, sc, P, [1, ms], { color: BLUE, width: 2.5, dash: [9, 6] });
        D.dot(ctx, sc, Q, { color: BLUE, r: 7 }); D.label(ctx, sc, Q, 'Q', { color: BLUE, dy: 22 });
      }
      if (st.tangent !== false) {
        D.line(ctx, sc, P, [1, m], { color: slopeColor(m), width: 3.5 });
        if (st.triangle !== false) { D.seg(ctx, sc, P, [a + 1, P[1]], { color: C.muted, width: 2, dash: [4, 4] }); D.seg(ctx, sc, [a + 1, P[1]], [a + 1, P[1] + m], { color: slopeColor(m), width: 2.5, dash: [4, 4] }); }
      }
      if (st.normal) D.line(ctx, sc, P, [-m, 1], { color: PURPLE, width: 2, dash: [6, 6] });
      if (st.cart) {
        var px = sc.cam.sx(P[0]), py = sc.cam.sy(P[1]), ang = -Math.atan2(m * sc.cam.s, sc.cam.s);
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
        ctx.fillStyle = '#e03131'; VM.roundRect(ctx, -22, -26, 44, 20, 6); ctx.fill();
        ctx.fillStyle = '#1d2433'; [-13, 13].forEach(function (x) { ctx.beginPath(); ctx.arc(x, -5, 5, 0, 2 * PI); ctx.fill(); });
        ctx.restore();
      }
      D.dot(ctx, sc, P, { color: PINK, r: 8 });
      var lg = [{ text: 'y = ' + curveText(st.c), color: PURPLE }];
      if (st.label !== false) {
        if (st.tangent !== false) lg.push({ text: 'slope at x = ' + VM.sig(a) + ':  ' + VM.sig(m) + slopeWord(m), color: slopeColor(m) === C.muted ? C.ink : slopeColor(m) }, { text: 'tangent: ' + lineText(m, a, P[1]), color: slopeColor(m) === C.muted ? C.ink : slopeColor(m) });
        if (st.secant) { var Q2 = [a + st.h, f(a + st.h)]; lg.push({ text: 'secant slope to Q: ' + VM.sig((Q2[1] - P[1]) / (st.h || 1e-9)), color: BLUE }); }
        if (st.dgraph) lg.push({ text: 'slope graph (dashed)', color: ORANGE });
      }
      VM.drawLegend(ctx, lg, 12, 12);
      (st.marks || []).forEach(function (mk) { D.dot(ctx, sc, [mk.x, f(mk.x)], { color: mk.color || NAVY, r: 8 }); D.label(ctx, sc, [mk.x, f(mk.x)], mk.label, { color: mk.color || NAVY }); });
    };
  }
  function useCurve(sc, st, c) {
    st.c = c; sc.homeBox = c.box; sc.home(false);
    sc.graphs = [{ f: c.f, color: PURPLE, width: 4 }];
    if (st.dgraph) sc.graphs.push({ f: function (x) { return deriv(c.f, x); }, color: ORANGE, width: 3, dashed: true, label: 'slope graph' });
    VM.requestDraw();
  }
  async function ride(st, from, to, dur, trace) {
    st.trace = trace ? [] : null;
    await VM.tween(dur, function (k) {
      st.a = VM.lerp(from, to, k);
      if (trace) st.trace.push([st.a, deriv(st.c.f, st.a)]);
    }, VM.ease.lin);
  }

  VM.topics.push({
    id: 'slope', world: 'calc', title: 'Slopes & Tangents', icon: '⟋',
    makeScene: function () { return plane(CURVES[0].box); },
    explore: function (sc, panel) {
      var st = { c: CURVES[0], a: CURVES[0].a, h: 1.5 };
      sc.overlay = slopePaint(st);
      var oc = ownCurve({ value: '2^x', examples: ['2^x', 'ln(x)', 'x^3 - 3x', 'sin(x)/x', 'sqrt(x)', '1/x', 'a*x^2 + b*x'],
        onChange: function () { if (st.c === own) { own.box = fitBox(oc.f, -5, 5); useCurve(sc, st, own); sync(); } }, onParam: function () { sync(); } });
      var own = { id: 'own', name: '✎ My own', f: function (x) { return oc.f(x); }, text: oc.text, box: [-5, 5, -2, 10], a: 1 };
      var hp = { x: st.a, y: st.c.f(st.a), draggable: true, label: '', color: PINK, r: 9, ring: true, guides: false };
      var A = VM.slider({ name: 'x of the point', value: st.a, min: -4, max: 4, step: 0.1, dec: true, onInput: function (v) { st.a = v; sync(); } });
      function sync() { hp.x = st.a; hp.y = st.c.f(st.a); sc.points = [hp]; VM.requestDraw(); }
      sc.onPointMove = function () { var v = viewX(sc); st.a = VM.clamp(hp.x, v[0], v[1]); A.set(VM.roundTo(st.a, 2), true); sync(); };
      sc.onView = function () { var v = viewX(sc); A.setRange(v[0], v[1], VM.niceStep(300 / (v[1] - v[0]), 1)); };
      var Hs = VM.slider({ name: 'gap to Q', value: st.h, min: 0.01, max: 3, step: 0.01, dec: true, onInput: function (v) { st.h = v; VM.requestDraw(); } });
      Hs.el.hidden = true;
      var zoomBtn = h('button', { class: 'btn', type: 'button', text: 'Zoom in on the point 🔍', onclick: function () {
        VM.newRun(); var P = [st.a, st.c.f(st.a)];
        VM.guard(function () { return sc.cam.flyTo(P[0] - 0.15, P[0] + 0.15, P[1] - 0.1, P[1] + 0.1, 2500); });
        VM.speakNow('Up close, the curve looks straight. That straight line is the tangent.');
      } });
      var rideBtn = h('button', { class: 'btn primary', type: 'button', text: 'Ride ▶', onclick: function () {
        VM.newRun(); st.cart = st.c.id === 'coaster';
        var v = viewX(sc), lo = Math.max(v[0], st.c.box[0]), hi = Math.min(v[1], st.c.box[1]), pad = 0.03 * (hi - lo);
        VM.guard(async function () { await ride(st, lo + pad, hi - pad, 6000, true); A.set(VM.roundTo(st.a, 2), true); sync(); });
      } });
      panel.appendChild(chipRow(CURVES.concat([own]), 'coaster', function (c) { st.trace = null; st.cart = false; oc.el.hidden = c !== own; if (c === own) own.box = fitBox(oc.f, -5, 5); useCurve(sc, st, c); st.a = c.a; A.set(c.a, true); sync(); }));
      panel.appendChild(oc.el);
      panel.appendChild(h('div', { class: 'row' }, A.el, rideBtn, zoomBtn, h('button', { class: 'btn', type: 'button', text: 'Back out ⤢', onclick: function () { sc.home(true); } })));
      panel.appendChild(h('div', { class: 'row' },
        toggle('Second point Q (secant)', false, function (on) { st.secant = on; Hs.el.hidden = !on; VM.requestDraw(); }), Hs.el,
        toggle('Normal line', false, function (on) { st.normal = on; VM.requestDraw(); }),
        toggle('Slope graph', false, function (on) { st.dgraph = on; useCurve(sc, st, st.c); })));
      useCurve(sc, st, st.c); sync();
    },
    chapters: [
      { title: 'How steep is a hill?', run: async function (sc) {
        var st = { c: CURVES[0], a: -3.2, triangle: true };
        useCurve(sc, st, CURVES[0]); sc.overlay = slopePaint(st);
        await VM.say('A straight line has one steepness everywhere: its slope. But a roller coaster is steep in some places and flat in others.');
        st.cart = true;
        await ride(st, -3.2, 3.2, 6000);
        await VM.say('The line that just touches the track at a point is called the tangent line. Its slope tells how steep the track is right there.');
        await VM.say('Green means uphill, red means downhill. Gray means flat, like the top of a hill.');
      } },
      { title: 'Zoom in until it’s straight', run: async function (sc) {
        var st = { c: CURVES[1], a: 1, tangent: false };
        useCurve(sc, st, CURVES[1]); sc.overlay = slopePaint(st);
        await VM.say('Here is y = x². Let’s zoom in closer and closer at the point x = 1.');
        await sc.cam.flyTo(0.5, 1.5, 0.4, 1.6, 2000);
        await sc.cam.flyTo(0.9, 1.1, 0.88, 1.12, 2000);
        await sc.cam.flyTo(0.99, 1.01, 0.988, 1.012, 2000);
        await VM.say('Up close, the curve looks like a straight line! The slope of that line is the slope of the curve at that point.');
        st.tangent = true; VM.requestDraw();
        await sc.home(true);
        await VM.say('That straight line is the tangent. At x = 1, the slope of y = x² is 2.');
      } },
      { title: 'Secants become tangents', run: async function (sc) {
        var st = { c: CURVES[1], a: 1, h: 2, secant: true, tangent: true };
        useCurve(sc, st, CURVES[1]); sc.overlay = slopePaint(st);
        await VM.say('A secant line goes through two points on the curve, P and Q. Its slope is rise over run: easy to measure.');
        await VM.say('Now slide Q toward P…');
        await VM.tween(5000, function (k) { st.h = 2 * Math.pow(1 - k, 2) + 0.01; });
        await VM.say('The secant turns into the tangent, and its slope gets closer and closer to 2. Calculus is the math of what happens when the gap shrinks to nothing.');
      } },
      { title: 'The slope graph', run: async function (sc) {
        var st = { c: CURVES[3], a: -6 };
        useCurve(sc, st, CURVES[3]); sc.overlay = slopePaint(st);
        await VM.say('As the point travels along the wave, let’s draw its slope in orange.');
        await ride(st, -6.2, 6.2, 9000, true);
        await VM.say('The slopes make their own wave! Where the purple wave is flat, at the tops and bottoms, the orange slope graph crosses zero.');
        await VM.say('The slope graph has a name: the derivative.');
      } },
      { title: 'Tops and bottoms are flat', run: async function (sc) {
        var st = { c: CURVES[2], a: -3.5 };
        useCurve(sc, st, CURVES[2]); sc.overlay = slopePaint(st);
        await ride(st, -3.5, -1.633, 2500);
        await VM.say('At the top of a hill the tangent is flat: slope 0.');
        await ride(st, -1.633, 1.633, 3000);
        await VM.say('At the bottom of a valley, flat again. To find the highest or lowest point, look for slope 0. That is how calculus solves “best” problems.');
      } }
    ],
    question: function (level, sc) {
      var st = { c: CURVES[0], a: 0 }, q;
      var setup = function (c) { return async function () { sc.clear(); useCurve(sc, st, c || st.c); sc.overlay = slopePaint(st); VM.requestDraw(); }; };
      if (level <= 1) {
        var opts = [[-3.3, 'downhill'], [-2.2, 'uphill'], [0.139, 'flat'], [-2.438, 'flat'], [1.2, 'downhill'], [2.6, 'uphill']];
        var pk = VM.pick(opts);
        st.a = pk[0]; st.tangent = false; st.label = false; st.triangle = false;
        var names = ['uphill', 'downhill', 'flat'];
        return choiceQ('At the pink point, is the roller coaster going uphill, downhill, or flat (moving right)?', names, names.indexOf(pk[1]), { setup: setup(CURVES[0]),
          explain: async function () { st.tangent = true; st.label = true; VM.requestDraw(); await VM.say('The tangent line shows it: ' + pk[1] + '.'); } });
      }
      if (level === 2) {
        var x1 = VM.rint(-3, 0), x2 = x1 + VM.rint(1, 4), y1 = VM.rint(-3, 3), rise = VM.pick([-6, -4, -2, 2, 4, 6, 3, -3]), y2 = y1 + rise;
        q = VM.numericQuestion('A line goes through (' + x1 + ', ' + y1 + ') and (' + x2 + ', ' + fmt(y2) + '). What is its slope?', rise / (x2 - x1), { dec: !VM.isInt(rise / (x2 - x1)) });
        q.setup = async function () { sc.clear(); sc.overlay = null; sc.homeBox = [-5, 6, -7, 9]; sc.home(false); sc.graphs = [{ f: function (x) { return y1 + rise / (x2 - x1) * (x - x1); }, color: PURPLE }]; sc.points = [{ x: x1, y: y1, color: PINK, guides: false }, { x: x2, y: y2, color: PINK, guides: false }]; };
        q.explain = async function () { await VM.say('Rise ' + fmt(rise) + ' over run ' + fmt(x2 - x1) + ' = ' + fmt(rise / (x2 - x1)) + '.'); };
        return q;
      }
      if (level === 3) {
        var flatX = [-2.438, 0.139, 2.299];   // where the coaster is flat
        var good = VM.pick(flatX), others = [-3.4, -1.2, 1.1, 3.3, 3.8, -0.9].filter(function (x) { return Math.abs(x - good) > 0.5; });
        var xs = VM.shuffle([good].concat(VM.shuffle(others).slice(0, 3)));
        var real = xs.map(function (x) { return x === good ? x : x; }), labs = ['A', 'B', 'C', 'D'];
        // exact flat spots
        var gx = good;
        real[xs.indexOf(good)] = gx;
        st.a = 0; st.tangent = false; st.label = false; st.triangle = false; st.hideP = true;
        st.marks = real.map(function (x, i) { return { x: x, label: labs[i], color: [PINK, GREEN, BLUE, ORANGE][i] }; });
        return choiceQ('At which point is the roller coaster flat (slope 0)?', labs, xs.indexOf(good), {
          setup: async function () { await setup(CURVES[0])(); st.a = -9; },
          explain: async function () { st.a = gx; st.tangent = true; st.label = true; VM.requestDraw(); await VM.say('A flat tangent: the top of a hill or the bottom of a valley.'); } });
      }
      if (level === 4) {
        var p1 = VM.rint(-2, 2), gap = VM.rint(1, 3), p2 = p1 + gap, m = (p2 * p2 - p1 * p1) / gap;
        st.a = p1; st.secant = true; st.h = gap; st.tangent = false; st.label = false; st.triangle = false;
        q = VM.numericQuestion('On y = x², what is the slope of the secant line from x = ' + p1 + ' to x = ' + p2 + '?', m);
        q.setup = setup(CURVES[1]);
        q.explain = async function () { await VM.say('Rise: ' + fmt(p2 * p2) + ' − ' + fmt(p1 * p1) + ' = ' + fmt(p2 * p2 - p1 * p1) + '. Run: ' + gap + '. Slope ' + fmt(m) + '.'); };
        return q;
      }
      var a5 = VM.rint(-3, 4), sl = VM.roundTo(2 * a5 + 0.1, 1);
      st.a = a5; st.secant = true; st.h = 0.1; st.label = false; st.tangent = false;
      q = VM.numericQuestion('On y = x², the secant from x = ' + a5 + ' to x = ' + fmt(a5 + 0.1) + ' has slope ' + fmt(sl) + '. Shrink the gap to nothing. What is the tangent’s slope at x = ' + a5 + '?', 2 * a5);
      q.setup = setup(CURVES[1]);
      q.explain = async function () { st.tangent = true; st.label = true; VM.requestDraw(); await VM.say('The extra 0.1 comes from the gap. With no gap, the slope is ' + fmt(2 * a5) + '. For y = x², the slope is always 2 times x.'); };
      return q;
    }
  });

  // ================================================================ topic: Growth & e
  var E = Math.E;
  function stepsPaint(st) {
    return function (ctx, w, hh, sc) {
      var n = st.n, pts = [], v = 1;
      D.seg(ctx, sc, [0, E], [1.25, E], { color: PINK, width: 2, dash: [8, 6] }); D.label(ctx, sc, [1.12, E], 'e ≈ 2.718', { color: PINK, dy: -16 });
      D.seg(ctx, sc, [0, 2], [1.25, 2], { color: C.muted, width: 1.5, dash: [4, 6] });
      if (n > 400) { for (var i = 0; i <= 200; i++) { var x = i / 200; pts.push([x, Math.pow(1 + 1 / n, n * x)]); } D.path(ctx, sc, pts, { color: GREEN, width: 4 }); v = Math.pow(1 + 1 / n, n); }
      else {
        pts.push([0, 1]);
        for (var k = 0; k < n; k++) { var nv = v * (1 + 1 / n); pts.push([(k + 1) / n, v]); pts.push([(k + 1) / n, nv]); v = nv; }
        D.path(ctx, sc, pts, { color: GREEN, width: n > 60 ? 2.5 : 4 });
        if (n <= 24) for (k = 0; k <= n; k++) D.dot(ctx, sc, [k / n, Math.pow(1 + 1 / n, k)], { color: GREEN, r: 5 });
      }
      D.dot(ctx, sc, [1, v], { color: PURPLE, r: 8 });
      VM.drawLegend(ctx, [{ text: 'grow 1/' + n + ' of what you have, ' + n + (n === 1 ? ' time' : ' times'), color: GREEN }, { text: '(1 + 1/' + n + ')' + supNum(n) + ' = ' + (st.label === false ? '?' : VM.sig(v, 6)), color: PURPLE }], 12, 12);
    };
  }
  function supNum(n) { var S = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }; return String(n).split('').map(function (c) { return S[c]; }).join(''); }
  function expPaint(st) {
    return function (ctx, w, hh, sc) {
      var b = st.b, f = function (x) { return Math.pow(b, x); }, x0 = st.x, y0 = f(x0), m = deriv(f, x0);
      D.line(ctx, sc, [x0, y0], [1, m], { color: ORANGE, width: 3 });
      D.seg(ctx, sc, [x0, 0], [x0, y0], { color: BLUE, width: 3, dash: [6, 5] });
      D.dot(ctx, sc, [x0, y0], { color: PINK, r: 8 });
      var ratio = m / y0, isE = Math.abs(b - E) < 0.006;
      if (st.label !== false) VM.drawLegend(ctx, [{ text: 'y = ' + (isE ? 'eˣ' : VM.sig(b, 3) + 'ˣ'), color: PURPLE },
        { text: 'at x = ' + VM.sig(x0) + ':  height ' + VM.sig(y0) + '   slope ' + VM.sig(m), color: ORANGE },
        { text: 'slope ÷ height = ' + VM.sig(ratio, 4) + (isE ? '   ★ slope = height!' : ''), color: isE ? PINK : C.ink }], 12, 12);
    };
  }
  VM.topics.push({
    id: 'e', world: 'calc', title: 'Growth & e', icon: 'e',
    makeScene: function () { return plane([-0.15, 1.3, -0.25, 3.2]); },
    explore: function (sc, panel) {
      var st = { n: 4, b: 2, x: 1 };
      var rowSteps = h('div', { class: 'row' }), rowExp = h('div', { class: 'row' });
      var N = VM.slider({ name: 'steps in a year n', value: 4, min: 1, max: 100, step: 1, onInput: function (v) { st.n = v; VM.requestDraw(); } });
      rowSteps.appendChild(N.el);
      [1, 2, 4, 12, 52, 365, 10000].forEach(function (n) { rowSteps.appendChild(h('button', { class: 'chip', type: 'button', text: n === 12 ? '12 (months)' : n === 52 ? '52 (weeks)' : n === 365 ? '365 (days)' : String(n), onclick: function () { st.n = n; N.set(Math.min(n, 100), true); VM.requestDraw(); } })); });
      var B = VM.slider({ name: 'base b', value: 2, min: 1.5, max: 4, step: 0.01, dec: true, onInput: function (v) { st.b = v; graph(); } });
      var Xs = VM.slider({ name: 'x', value: 1, min: -2, max: 2, step: 0.1, dec: true, onInput: function (v) { st.x = v; VM.requestDraw(); } });
      sc.onView = function () { if (!rowExp.hidden) { var v = viewX(sc); Xs.setRange(v[0], v[1], VM.niceStep(300 / (v[1] - v[0]), 1)); } };
      function graph() { sc.graphs = [{ f: function (x) { return Math.pow(st.b, x); }, color: PURPLE, width: 4 }]; VM.requestDraw(); }
      rowExp.appendChild(B.el); rowExp.appendChild(Xs.el);
      [['2', 2], ['3', 3], ['e', E]].forEach(function (o) { rowExp.appendChild(h('button', { class: 'chip', type: 'button', text: 'b = ' + o[0], onclick: function () { st.b = o[1]; B.set(VM.roundTo(o[1], 5), true); graph(); } })); });
      function setMode(m) {
        rowSteps.hidden = m !== 'steps'; rowExp.hidden = m !== 'exp';
        if (m === 'steps') { sc.graphs = []; sc.homeBox = [-0.15, 1.3, -0.25, 3.2]; sc.home(false); sc.overlay = stepsPaint(st); }
        else { sc.homeBox = [-3, 3, -1, 8]; sc.home(false); sc.overlay = expPaint(st); graph(); sc.onView(); }
        VM.requestDraw();
      }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['steps', 'Growing in steps'], ['exp', 'Its own slope']], 'steps', setMode),
        h('span', { class: 'kid', text: 'Start with 1. Grow 100% in a year, in n equal steps.' })));
      panel.appendChild(rowSteps); panel.appendChild(rowExp);
      setMode('steps');
    },
    chapters: [
      { title: 'Doubling once', run: async function (sc) {
        var st = { n: 1 }; sc.overlay = stepsPaint(st);
        await VM.say('You have 1 dollar, and a bank promises to grow it by 100% in one year. 100% means it doubles.');
        await VM.say('After one year, 1 becomes 2.');
      } },
      { title: 'Growing in smaller steps', run: async function (sc) {
        var st = { n: 1 }; sc.overlay = stepsPaint(st);
        await VM.say('What if the bank grows it twice a year, 50% each time? 1 becomes 1.5, then 1.5 grows by half again: 2.25. More than 2!');
        st.n = 2; VM.requestDraw(); await VM.sleep(1500);
        await VM.say('Four times a year, 25% each time: about 2.44.');
        st.n = 4; VM.requestDraw(); await VM.sleep(1500);
        await VM.say('Every month: about 2.61. Every day: about 2.715.');
        st.n = 12; VM.requestDraw(); await VM.sleep(1500); st.n = 365; VM.requestDraw(); await VM.sleep(1500);
        await VM.say('More steps give more money, but it never gets past a certain number.');
      } },
      { title: 'The magic number e', run: async function (sc) {
        var st = { n: 365 }; sc.overlay = stepsPaint(st);
        await VM.say('Grow in a million tiny steps, and you get 2.71828… It goes on forever without repeating, just like π.');
        st.n = 1000000; VM.requestDraw();
        await VM.say('This number is called e. It is the most natural way to grow: growing all the time, a little bit every instant.');
      } },
      { title: 'A curve that is its own slope', run: async function (sc) {
        var st = { b: 2, x: 1 }; sc.homeBox = [-3, 3, -1, 8]; sc.home(false); sc.overlay = expPaint(st);
        var g = { f: function (x) { return Math.pow(st.b, x); }, color: PURPLE, width: 4 };
        sc.graphs = [g];
        await VM.say('Here is y = 2ˣ. At every point, compare the height and the slope. For 2ˣ, the slope is a bit smaller than the height: about 0.69 times.');
        await VM.tween(2500, function (k) { st.x = VM.lerp(1, -1, k); });
        await VM.say('For 3ˣ, the slope is a bit bigger than the height.');
        await VM.tween(2000, function (k) { st.b = VM.lerp(2, 3, k); st.x = VM.lerp(-1, 1, k); });
        await VM.say('Somewhere between 2 and 3 there must be a base where the slope is exactly the height…');
        await VM.tween(2500, function (k) { st.b = VM.lerp(3, E, k); });
        await VM.say('…and it is e! y = eˣ is its own slope, everywhere. That is why e shows up all over nature and science.');
        await VM.tween(3000, function (k) { st.x = VM.lerp(1, -1.5, k); });
      } }
    ],
    question: function (level, sc) {
      var q;
      var setup = async function () { sc.clear(); sc.graphs = []; sc.homeBox = [-0.15, 1.3, -0.25, 3.2]; sc.home(false); sc.overlay = stepsPaint({ n: 1 }); VM.requestDraw(); };
      if (level <= 1) {
        var k = VM.rint(2, 5), start = VM.rint(1, 3);
        q = VM.numericQuestion('Start with ' + start + ' and double it ' + k + ' times. What do you get?', start * Math.pow(2, k), { neg: false });
        q.setup = setup; q.explain = async function () { var s = start, parts = [start]; for (var i = 0; i < k; i++) { s *= 2; parts.push(s); } await VM.say(parts.join(', ') + '.'); };
        return q;
      }
      if (level === 2) {
        var n = VM.pick([2, 4]), v = Math.pow(1 + 1 / n, n);
        q = VM.numericQuestion('Grow 1 in ' + n + ' steps of ' + (100 / n) + '% each. What is (1 + 1/' + n + ')' + supNum(n) + '? Round to 2 decimals.', VM.roundTo(v, 2), { neg: false, dec: true });
        q.check = function (x) { return Math.abs(x - v) < 0.006; };
        var s2 = { n: n, label: false };
        q.setup = async function () { await setup(); sc.overlay = stepsPaint(s2); };
        q.explain = async function () { s2.label = true; VM.requestDraw(); await VM.say(n === 2 ? '1.5 × 1.5 = 2.25.' : '1.25 × 1.25 × 1.25 × 1.25 ≈ 2.44.'); };
        return q;
      }
      if (level === 3) {
        var a = VM.pick([2, 4, 10]), b = a * VM.pick([10, 100]);
        var opts = ['(1 + 1/' + a + ')' + supNum(a), '(1 + 1/' + b + ')' + supNum(b), 'They are equal'];
        return choiceQ('Which grows to more: ' + opts[0] + ' or ' + opts[1] + '?', opts, 1, { setup: setup,
          explain: async function () { await VM.say('More, smaller steps always give a bit more: ' + fmt(VM.roundTo(Math.pow(1 + 1 / a, a), 3)) + ' versus ' + fmt(VM.roundTo(Math.pow(1 + 1 / b, b), 3)) + '.'); } });
      }
      if (level === 4) {
        var o4 = ['2.72', '3.14', '1.41', '2.00'];
        var sh = shuffled('2.72', o4.slice(1));
        return choiceQ('Growing 100% in millions of tiny steps gives the number e. About how big is e?', sh.options, sh.right, { setup: async function () { await setup(); sc.overlay = stepsPaint({ n: 1000000 }); },
          explain: async function () { await VM.say('e ≈ 2.718. (3.14 is π, and 1.41 is √2.)'); } });
      }
      var y = VM.rint(2, 9);
      q = VM.numericQuestion('On y = eˣ the slope always equals the height. At the point where the height is ' + y + ', what is the slope?', y, { neg: false });
      q.setup = async function () { sc.clear(); sc.homeBox = [-3, 3, -1, 10]; sc.home(false); q._st = { b: E, x: Math.log(y), label: false }; sc.overlay = expPaint(q._st); sc.graphs = [{ f: Math.exp, color: PURPLE, width: 4 }]; VM.requestDraw(); };
      q.explain = async function () { q._st.label = true; VM.requestDraw(); await VM.say('Slope = height = ' + y + '.'); };
      return q;
    }
  });

  // ================================================================ topic: Area Under a Curve
  var AFUN = [
    { id: 'flat', name: 'Steady speed  y = 3', text: '3', f: function () { return 3; }, a: 0, b: 4 },
    { id: 'ramp', name: 'Speeding up  y = x', text: 'x', f: function (x) { return x; }, a: 0, b: 4 },
    { id: 'sq', name: 'y = x²', f: function (x) { return x * x; }, a: 0, b: 3 },
    { id: 'hill', name: 'Hill  y = 4 − x²/4', f: function (x) { return 4 - x * x / 4; }, a: -4, b: 4 },
    { id: 'wave', name: 'y = sin x + 2', f: function (x) { return Math.sin(x) + 2; }, a: 0, b: 6.28 }
  ];
  function rectSum(f, a, b, n, rule) {
    var w = (b - a) / n, s = 0;
    for (var i = 0; i < n; i++) { var x = a + i * w + (rule === 'left' ? 0 : rule === 'right' ? w : w / 2); s += f(x) * w; }
    return s;
  }
  VM.rectSum = rectSum;
  function areaPaint(st) {
    return function (ctx, w, hh, sc) {
      var f = st.fn.f, a = st.a, b = st.b, n = st.n, wd = (b - a) / n;
      if (st.exact) {
        ctx.beginPath(); ctx.moveTo(sc.cam.sx(a), sc.cam.sy(0));
        for (var i = 0; i <= 120; i++) { var x = VM.lerp(a, b, i / 120); ctx.lineTo(sc.cam.sx(x), sc.cam.sy(f(x))); }
        ctx.lineTo(sc.cam.sx(b), sc.cam.sy(0)); ctx.closePath(); ctx.fillStyle = 'rgba(194,37,92,0.18)'; ctx.fill();
      }
      if (st.rects !== false) for (i = 0; i < n; i++) {
        var x0 = a + i * wd, xs = x0 + (st.rule === 'left' ? 0 : st.rule === 'right' ? wd : wd / 2), y = f(xs);
        var px = sc.cam.sx(x0), pw = wd * sc.cam.s, py = sc.cam.sy(Math.max(y, 0)), ph = Math.abs(y) * sc.cam.s;
        ctx.fillStyle = 'rgba(28,126,214,0.25)'; ctx.fillRect(px, py, pw, ph);
        if (pw > 3) { ctx.strokeStyle = 'rgba(28,126,214,0.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, pw, ph); }
      }
      var S = rectSum(f, a, b, n, st.rule), A = simpson(f, a, b);
      var lg = [{ text: 'y = ' + curveText(st.fn), color: PINK }];
      if (st.rects !== false) lg.push({ text: n + (n === 1 ? ' rectangle: ' : ' rectangles: ') + (st.label !== false ? VM.sig(S) : '?'), color: BLUE });
      if (st.exact) lg.push({ text: 'true area from ' + VM.sig(a) + ' to ' + VM.sig(b) + ': ' + (st.label !== false ? VM.sig(A) : '?'), color: PINK });
      VM.drawLegend(ctx, lg, 12, 12);
    };
  }
  function useArea(sc, st, fn) {
    st.fn = fn; st.a = fn.a; st.b = fn.b;
    var bx = fitBox(fn.f, fn.a, fn.b);
    sc.homeBox = [Math.min(-0.8, fn.a - 0.8), fn.b + 0.8, Math.min(-1, bx[2]), bx[3] + 1]; sc.home(false);
    sc.graphs = [{ f: fn.f, color: PINK, width: 4 }];
    VM.requestDraw();
  }
  VM.topics.push({
    id: 'area', world: 'calc', title: 'Area Under a Curve', icon: '∫',
    makeScene: function () { return plane([-0.8, 4.8, -1, 5]); },
    explore: function (sc, panel) {
      var st = { fn: AFUN[2], a: 0, b: 3, n: 6, rule: 'left', exact: false };
      sc.overlay = areaPaint(st);
      var lim = h('span', { class: 'row' }), SA = null, SB = null;
      function build() {
        lim.innerHTML = '';
        SA = VM.slider({ name: 'from a', value: st.a, min: -6, max: 6, step: 0.5, dec: true, onInput: function (v) { st.a = v; VM.requestDraw(); } });
        SB = VM.slider({ name: 'to b', value: st.b, min: -6, max: 7, step: 0.5, dec: true, onInput: function (v) { st.b = v; VM.requestDraw(); } });
        lim.appendChild(SA.el); lim.appendChild(SB.el); sc.onView();
      }
      sc.onView = function () { if (!SA) return; var v = viewX(sc), stp = VM.niceStep(300 / (v[1] - v[0]), 1); SA.setRange(v[0], v[1], stp); SB.setRange(v[0], v[1], stp); };
      var oc = ownCurve({ value: '1/x', examples: ['1/x', 'e^(-x^2)', 'sqrt(x)', 'x^3 - x', 'sin(x)', 'a*x + b'],
        onChange: function () { if (st.fn === own) { useArea(sc, st, own); build(); } } });
      var own = { id: 'own', name: '✎ My own', f: function (x) { return oc.f(x); }, text: oc.text, a: 1, b: 4 };
      var N = VM.slider({ name: 'rectangles n', value: 6, min: 1, max: 60, step: 1, onInput: function (v) { st.n = v; VM.requestDraw(); } });
      panel.appendChild(chipRow(AFUN.concat([own]), 'sq', function (fn) { oc.el.hidden = fn !== own; useArea(sc, st, fn); build(); }));
      panel.appendChild(oc.el);
      panel.appendChild(h('div', { class: 'row' }, lim, N.el));
      panel.appendChild(h('div', { class: 'row' }, segBtns([['left', 'Left corners'], ['mid', 'Middles'], ['right', 'Right corners']], 'left', function (r) { st.rule = r; VM.requestDraw(); }),
        toggle('True area', false, function (on) { st.exact = on; VM.requestDraw(); }),
        h('button', { class: 'btn primary', type: 'button', text: 'More and more ▶', onclick: function () {
          VM.newRun(); VM.guard(async function () { for (var n = 1; n <= 60; n = n < 10 ? n + 1 : n + 10) { st.n = n; N.set(n, true); VM.requestDraw(); await VM.sleep(n < 10 ? 450 : 650); } });
        } })));
      useArea(sc, st, AFUN[2]); build();
    },
    chapters: [
      { title: 'Distance is an area', run: async function (sc) {
        var st = { fn: AFUN[0], n: 1, rule: 'left' }; useArea(sc, st, AFUN[0]); sc.overlay = areaPaint(st);
        await VM.say('A bike rides at a steady 3 meters every second, for 4 seconds. How far does it go? 3 × 4 = 12 meters.');
        await VM.say('On a speed graph, that is the area of this rectangle: 3 tall and 4 wide. The area under a speed graph is the distance traveled!');
      } },
      { title: 'Speeding up', run: async function (sc) {
        var st = { fn: AFUN[1], n: 1, rule: 'left', rects: false, exact: true }; useArea(sc, st, AFUN[1]); sc.overlay = areaPaint(st);
        await VM.say('Now the bike speeds up: its speed is y = x. After 4 seconds it goes 4 meters every second.');
        await VM.say('The area under the line is a triangle, half of a 4 by 4 square: 8 meters.');
      } },
      { title: 'Curvy tops: thin rectangles', run: async function (sc) {
        var st = { fn: AFUN[2], n: 3, rule: 'left' }; useArea(sc, st, AFUN[2]); sc.overlay = areaPaint(st);
        await VM.say('What about a curve, like y = x² from 0 to 3? There is no simple shape. So we fill it with rectangles.');
        await VM.say('3 rectangles miss a lot.');
        for (var n = 6; n <= 48; n *= 2) { st.n = n; VM.requestDraw(); await VM.say(n + ' rectangles: ' + r2(rectSum(AFUN[2].f, 0, 3, n, 'left')) + '.', { fast: true }); }
        st.exact = true; VM.requestDraw();
        await VM.say('The thinner they get, the closer they come to the true area: exactly 9.');
      } },
      { title: 'The integral', run: async function (sc) {
        var st = { fn: AFUN[3], n: 40, rule: 'mid', exact: true }; useArea(sc, st, AFUN[3]); sc.overlay = areaPaint(st);
        await VM.say('Adding up infinitely many, infinitely thin rectangles is called integrating. Mathematicians write it with a tall S, for sum: ∫.');
        await VM.say('Slopes, from the first topic, and areas, from this one, are the two big ideas of calculus. And amazingly, each one undoes the other.');
      } },
      { title: 'Stacking slices: a ball’s volume', run: async function () {
        var R = 3, st = { n: 4 };
        var s3 = new VM.Scene3D({ range: 4.2, pitch: 0.35, boxZ: 1 });
        s3.render = function (r) {
          r.axes({ len: 3.8, ticks: false });
          var n = st.n, dz = 2 * R / n;
          for (var i = 0; i < n; i++) {
            var z0 = -R + i * dz, zm = z0 + dz / 2, rr = Math.sqrt(Math.max(0, R * R - zm * zm));
            r.param(function (u, v) { return [rr * Math.cos(u), rr * Math.sin(u), z0 + v * dz]; }, { u0: 0, u1: 2 * PI, v0: 0, v1: 1, nu: 28, nv: 1, rgb: [76, 141, 230] });
            r.param(function (u, v) { return [v * rr * Math.cos(u), v * rr * Math.sin(u), z0 + dz]; }, { u0: 0, u1: 2 * PI, v0: 0, v1: 1, nu: 28, nv: 1, rgb: [120, 170, 240] });
          }
          if (st.ball) r.param(function (u, v) { return [R * Math.sin(u) * Math.cos(v), R * Math.sin(u) * Math.sin(v), R * Math.cos(u)]; }, { u0: 0, u1: PI, v0: 0, v1: 2 * PI, nu: 16, nv: 28, rgb: [240, 140, 90], alpha: 0.35 });
        };
        s3.overlay = function (ctx, w) {
          var n = st.n, dz = 2 * R / n, V = 0;
          for (var i = 0; i < n; i++) { var zm = -R + (i + 0.5) * dz; V += PI * (R * R - zm * zm) * dz; }
          VM.bubble(ctx, n + ' slices: volume ≈ ' + r2(V) + '     ball: 4/3 × π × 3³ ≈ ' + r2(4 / 3 * PI * 27), w / 2, 24, { color: NAVY, size: 16 });
        };
        VM.setScene(s3);
        await VM.say('Integrals work in 3D too. How much space is inside a ball of radius 3? Slice it like a loaf, into flat round slices.');
        await VM.say('Each slice is almost a short can, and we know a can’s volume: the circle’s area times its thickness.');
        for (var n = 8; n <= 32; n *= 2) { st.n = n; VM.requestDraw(); await VM.say(n + ' slices.', { fast: true }); }
        st.ball = true; VM.requestDraw();
        await VM.say('Add up thinner and thinner slices and you get the ball’s exact volume: four thirds times π times the radius cubed, about 113.');
        await s3.spin(0.5, 4000);
      } }
    ],
    question: function (level, sc) {
      var st = { fn: AFUN[0], n: 1, rule: 'left', label: false }, q;
      var setup = function (fn) { return async function () { sc.clear(); useArea(sc, st, fn); st.a = st.qa != null ? st.qa : fn.a; st.b = st.qb != null ? st.qb : fn.b; sc.overlay = areaPaint(st); VM.requestDraw(); }; };
      var reveal = function (q) { var ex = q.explain; q.explain = async function () { st.label = true; VM.requestDraw(); if (ex) await ex(); }; return q; };
      if (level <= 1) {
        var v = VM.rint(2, 6), t = VM.rint(2, 6);
        var fn = { f: function () { return v; }, a: 0, b: t, text: String(v) };
        q = VM.numericQuestion('A bike goes ' + v + ' meters every second for ' + t + ' seconds. How far does it go?', v * t, { neg: false });
        q.setup = setup(fn); q.explain = async function () { await VM.say(v + ' × ' + t + ' = ' + (v * t) + '. The rectangle’s area.'); };
        return reveal(q);
      }
      if (level === 2) {
        var b = VM.rint(1, 4) * 2;
        st.rects = false; st.exact = true; st.qb = b;
        q = VM.numericQuestion('What is the area under y = x from 0 to ' + b + '?', b * b / 2, { neg: false });
        q.setup = setup(AFUN[1]); q.explain = async function () { await VM.say('A triangle: half of ' + b + ' × ' + b + ' = ' + (b * b / 2) + '.'); };
        return reveal(q);
      }
      if (level === 3) {
        var nn = VM.rint(2, 4);
        st.n = nn; st.rule = 'left'; st.qb = nn;
        var S = 0, parts = []; for (var i = 0; i < nn; i++) { S += i * i; parts.push(i * i); }
        q = VM.numericQuestion('Under y = x² from 0 to ' + nn + ', ' + nn + ' rectangles 1 wide use the left corners. What is their total area?', S, { neg: false });
        q.setup = setup(AFUN[2]); q.explain = async function () { await VM.say('Heights ' + parts.join(', ') + ', each 1 wide: ' + parts.join(' + ') + ' = ' + S + '.'); };
        return reveal(q);
      }
      if (level === 4) {
        var lo = VM.rint(1, 3), hi = lo + VM.rint(1, 3) * 2;
        st.rects = false; st.exact = true; st.qa = lo; st.qb = hi;
        q = VM.numericQuestion('What is the area under y = x from ' + lo + ' to ' + hi + '? (A trapezoid!)', (hi * hi - lo * lo) / 2, { neg: false });
        q.setup = setup(AFUN[1]); q.explain = async function () { await VM.say('Big triangle ' + fmt(hi * hi / 2) + ' minus small triangle ' + fmt(lo * lo / 2) + ' = ' + fmt((hi * hi - lo * lo) / 2) + '.'); };
        return reveal(q);
      }
      var rule = VM.pick(['left', 'right']);
      st.n = 6; st.rule = rule; st.exact = true;
      var opts = ['Too small', 'Too big', 'Exactly right'];
      return reveal(choiceQ('y = x² is rising. Rectangles using the ' + rule + ' corners: is their total too small, too big, or exactly the true area?', opts, rule === 'left' ? 0 : 1, { setup: setup(AFUN[2]),
        explain: async function () { await VM.say(rule === 'left' ? 'On a rising curve, the left corner is the lowest point of each strip, so the rectangles fit under: too small.' : 'The right corner is the highest point of each strip, so the rectangles poke above: too big.'); } }));
    }
  });

  // ================================================================ topic: Best Paths
  function fencePaint(st) {
    return function (ctx, w, hh, sc) {
      var P = st.P, x = st.w, y = P / 2 - x, A = x * y;
      var s = Math.min(w * 0.4 / (P / 2), hh * 0.7 / (P / 2)), ox = 40, oy = hh * 0.85;
      ctx.fillStyle = 'rgba(43,138,62,0.18)'; ctx.fillRect(ox, oy - y * s, x * s, y * s);
      ctx.strokeStyle = BROWN; ctx.lineWidth = 5; ctx.strokeRect(ox, oy - y * s, x * s, y * s);
      ctx.font = VM.font(16, 750); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(r2(x) + ' m', ox + x * s / 2, oy + 6); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(r2(y) + ' m', ox + x * s + 8, oy - y * s / 2);
      ctx.textAlign = 'center'; ctx.fillText('area ' + r2(A) + ' m²', ox + x * s / 2, oy - y * s / 2);
      var pts = [[x, A]]; if (st.best) pts.push([P / 4, P * P / 16, GREEN, 7]);
      inset(ctx, w, hh, { W: Math.min(360, w * 0.42), H: Math.min(260, hh * 0.6), top: true, x0: 0, x1: P / 2, y0: 0, y1: P * P / 16 * 1.15, title: 'area for each width', xlabel: 'width →', curves: [{ f: function (t) { return t * (P / 2 - t); }, color: GREEN }], pts: pts });
      VM.bubble(ctx, P + ' m of fence', w / 2 - 60, 24, { color: BROWN, size: 16 });
    };
  }
  function lifeguard(st) {
    var A = st.A, B = st.B, p = st.p, run = Math.hypot(p - A[0], A[1]), swim = Math.hypot(B[0] - p, B[1]);
    return { run: run, swim: swim, t: run / st.v1 + swim / st.v2 };
  }
  function bestP(st) { var best = 0, bt = Infinity; for (var p = -12; p <= 12; p += 0.01) { var t = Math.hypot(p - st.A[0], st.A[1]) / st.v1 + Math.hypot(st.B[0] - p, st.B[1]) / st.v2; if (t < bt) { bt = t; best = p; } } return best; }
  function lifePaint(st) {
    return function (ctx, w, hh, sc) {
      var cam = sc.cam, y0 = cam.sy(0);
      ctx.fillStyle = 'rgba(250,220,150,0.55)'; ctx.fillRect(0, 0, w, y0);
      ctx.fillStyle = 'rgba(80,150,230,0.30)'; ctx.fillRect(0, y0, w, hh - y0);
      ctx.font = VM.font(14, 750); ctx.fillStyle = 'rgba(29,36,51,0.6)'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText('sand: run ' + st.v1 + ' m/s', 14, 50); ctx.textBaseline = 'bottom'; ctx.fillText('water: swim ' + st.v2 + ' m/s', 14, hh - 34);
      var A = st.A, B = st.B, P = [st.p, 0], L = lifeguard(st);
      if (st.straight) D.seg(ctx, sc, A, B, { color: C.muted, width: 2, dash: [6, 6] });
      if (st.angles) {
        D.seg(ctx, sc, [st.p, 3], [st.p, -3], { color: C.muted, width: 1.5, dash: [4, 4] });
        var a1 = Math.atan2(A[1], A[0] - st.p), a2 = Math.atan2(B[1], B[0] - st.p);
        D.arc(ctx, sc, P, 1.2, Math.min(PI / 2, a1), Math.max(PI / 2, a1), { color: ORANGE, width: 3 });
        D.arc(ctx, sc, P, 1.2, Math.min(-PI / 2, a2), Math.max(-PI / 2, a2), { color: BLUE, width: 3 });
      }
      D.seg(ctx, sc, A, P, { color: ORANGE, width: 4 }); D.seg(ctx, sc, P, B, { color: BLUE, width: 4 });
      D.dot(ctx, sc, A, { color: RED, r: 9 }); D.label(ctx, sc, A, 'lifeguard', { color: RED });
      D.dot(ctx, sc, B, { color: NAVY, r: 9 }); D.label(ctx, sc, B, 'swimmer', { color: NAVY, dy: 24 });
      D.dot(ctx, sc, P, { color: PURPLE, r: 7 });
      var bp = bestP(st), lo = -10, hi = 10;
      var T = function (q) { return Math.hypot(q - A[0], A[1]) / st.v1 + Math.hypot(B[0] - q, B[1]) / st.v2; };
      var pts = [[st.p, L.t]]; if (st.best) pts.push([bp, T(bp), GREEN, 7]);
      inset(ctx, w, hh, { x0: lo, x1: hi, y0: T(bp) * 0.85, y1: T(bp) * 1.6, title: 'time for each crossing point', xlabel: 'crossing point →', curves: [{ f: T, color: PURPLE }], pts: pts });
      VM.bubble(ctx, 'run ' + r2(L.run / st.v1) + ' s + swim ' + r2(L.swim / st.v2) + ' s = ' + r2(L.t) + ' s', w / 2, 24, { color: PURPLE, size: 16 });
    };
  }
  function touchPaint(st) {
    return function (ctx, w, hh, sc) {
      var S = st.S;
      [4, 9, 16, 25, 36, 49].forEach(function (c) { var pts = []; for (var x = 0.3; x <= 14; x += 0.05) pts.push([x, c / x]); D.path(ctx, sc, pts, { color: Math.abs(c - S * S / 4) < 0.01 ? GREEN : 'rgba(112,72,232,0.45)', width: Math.abs(c - S * S / 4) < 0.01 ? 4 : 2 }); D.label(ctx, sc, [Math.sqrt(c) * 1.9, c / (Math.sqrt(c) * 1.9)], 'xy = ' + c, { color: PURPLE, size: 12, dy: -12 }); });
      D.seg(ctx, sc, [0, S], [S, 0], { color: ORANGE, width: 4 });
      var x = st.q, y = S - x;
      D.dot(ctx, sc, [x, y], { color: RED, r: 8 }); D.label(ctx, sc, [x, y], r2(x) + ' × ' + r2(y) + ' = ' + r2(x * y), { color: RED });
      if (st.best) { D.dot(ctx, sc, [S / 2, S / 2], { color: GREEN, r: 8 }); }
      VM.bubble(ctx, 'x + y = ' + fmt(S) + '. Make x × y as big as you can.', w / 2, 24, { color: ORANGE, size: 16 });
    };
  }
  VM.topics.push({
    id: 'best', world: 'calc', title: 'Best Paths', icon: '⛳',
    makeScene: function () { return new VM.Paper({ home: [-12, 12, -8, 8], grid: false }); },
    explore: function (sc, panel) {
      var st = { P: 20, w: 3, A: [-6, 5], B: [6, -4], p: 0, v1: 5, v2: 2, S: 10, q: 2, best: false };
      var rows = { fence: h('div', { class: 'row' }), life: h('div', { class: 'row' }), touch: h('div', { class: 'row' }) };
      var W = VM.slider({ name: 'width (m)', value: 3, min: 0.5, max: 9.5, step: 0.5, dec: true, onInput: function (v) { st.w = Math.min(v, st.P / 2 - 0.1); VM.requestDraw(); } });
      rows.fence.appendChild(VM.slider({ name: 'fence length (m)', value: 20, min: 8, max: 40, step: 2, onInput: function (v) { st.P = v; st.w = Math.min(st.w, v / 2 - 0.5); VM.requestDraw(); } }).el);
      rows.fence.appendChild(W.el);
      rows.life.appendChild(VM.slider({ name: 'cross the shore at', value: 0, min: -10, max: 10, step: 0.1, dec: true, onInput: function (v) { st.p = v; VM.requestDraw(); } }).el);
      rows.life.appendChild(VM.slider({ name: 'run speed', value: 5, min: 1, max: 8, step: 0.5, dec: true, onInput: function (v) { st.v1 = v; VM.requestDraw(); } }).el);
      rows.life.appendChild(VM.slider({ name: 'swim speed', value: 2, min: 1, max: 8, step: 0.5, dec: true, onInput: function (v) { st.v2 = v; VM.requestDraw(); } }).el);
      rows.life.appendChild(toggle('Angles', false, function (on) { st.angles = on; VM.requestDraw(); }));
      rows.touch.appendChild(VM.slider({ name: 'x + y =', value: 10, min: 4, max: 14, step: 1, onInput: function (v) { st.S = v; st.q = Math.min(st.q, v); VM.requestDraw(); } }).el);
      rows.touch.appendChild(VM.slider({ name: 'x', value: 2, min: 0, max: 14, step: 0.5, dec: true, onInput: function (v) { st.q = Math.min(v, st.S); VM.requestDraw(); } }).el);
      function setMode(m) {
        Object.keys(rows).forEach(function (k) { rows[k].hidden = k !== m; });
        if (m === 'touch') { var ps = new VM.PlaneScene({ home: [-1, 14, -1, 12], forceReal: true }); ps.guides = false; ps.overlay = touchPaint(st); VM.setScene(ps); }
        else { sc.homeBox = [-12, 12, -8, 8]; VM.setScene(sc); sc.home(false); sc.paint = m === 'fence' ? fencePaint(st) : lifePaint(st); }
        VM.requestDraw();
      }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['fence', 'Biggest pen'], ['life', 'Lifeguard'], ['touch', 'Where curves touch']], 'fence', setMode),
        toggle('Show the best', false, function (on) { st.best = on; VM.requestDraw(); })));
      panel.appendChild(rows.fence); panel.appendChild(rows.life); panel.appendChild(rows.touch);
      setMode('fence');
    },
    chapters: [
      { title: 'The biggest pen', run: async function (sc) {
        var st = { P: 20, w: 1 }; sc.paint = fencePaint(st);
        await VM.say('A farmer has 20 meters of fence for a rectangle pen. Which shape holds the most sheep?');
        await VM.say('A skinny pen, 1 by 9, has area 9. Let’s try wider ones.');
        await VM.tween(4500, function (k) { st.w = VM.lerp(1, 9, k); }, VM.ease.lin);
        await VM.say('The area goes up, then down. The best is in the middle, where the graph is flat at the top.');
        st.w = 5; st.best = true; VM.requestDraw();
        await VM.say('A 5 by 5 square: area 25. Flat top, slope 0, best answer: that is calculus finding the best.');
      } },
      { title: 'The lifeguard', run: async function (sc) {
        var st = { A: [-6, 5], B: [6, -4], p: 0, v1: 5, v2: 2, straight: true }; sc.paint = lifePaint(st);
        await VM.say('A lifeguard runs fast on sand but swims slowly. Where should she enter the water to reach the swimmer soonest?');
        st.p = 0.67; VM.requestDraw();
        await VM.say('Going straight at the swimmer is shortest, but not fastest: too much slow swimming.');
        await VM.tween(4000, function (k) { st.p = VM.lerp(-6, 8, k); });
        var bp = bestP(st);
        await VM.tween(1500, function (k) { st.p = VM.lerp(8, bp, k); });
        st.best = true; VM.requestDraw();
        await VM.say('The fastest path runs farther along the sand and swims a shorter way. The time graph is flat right at the best spot.');
      } },
      { title: 'Light takes the fastest path', run: async function (sc) {
        var st = { A: [-6, 5], B: [6, -4], v1: 5, v2: 3.5, angles: true, best: true }; st.p = bestP(st); sc.paint = lifePaint(st);
        await VM.say('Light does the same thing! Light is slower in water than in air, so it bends where it enters the water.');
        await VM.say('That is why a straw in a glass of water looks broken. The bending rule is called Snell’s law.');
      } },
      { title: 'Where curves touch', run: async function () {
        var st = { S: 10, q: 1 };
        var ps = new VM.PlaneScene({ home: [-1, 14, -1, 12], forceReal: true }); ps.guides = false; ps.overlay = touchPaint(st); VM.setScene(ps);
        await VM.say('Two numbers add up to 10. How big can their product be? Each purple curve shows one product: x × y = 4, 9, 16…');
        await VM.tween(4000, function (k) { st.q = VM.lerp(1, 9, k); }, VM.ease.lin);
        st.q = 5; st.best = true; VM.requestDraw();
        await VM.say('The best is 5 × 5 = 25, exactly where a product curve just touches the orange line. This trick is named after Lagrange.');
      } }
    ],
    question: function (level, sc) {
      var q;
      if (level <= 2) {
        var P = VM.rint(4, 12) * 2;
        if (level === 1) {
          var w = VM.rint(1, P / 2 - 1);
          q = VM.numericQuestion('A pen uses ' + P + ' m of fence and is ' + w + ' m wide. What is its area?', w * (P / 2 - w), { neg: false });
          q.setup = async function () { VM.setScene(sc); sc.paint = fencePaint({ P: P, w: w }); VM.requestDraw(); };
          q.explain = async function () { await VM.say('The other side is ' + P + ' ÷ 2 − ' + w + ' = ' + (P / 2 - w) + '. Area ' + w + ' × ' + (P / 2 - w) + ' = ' + (w * (P / 2 - w)) + '.'); };
          return q;
        }
        P = VM.pick([12, 16, 20, 24]);
        var best = P / 4, wrongs = [1, 2, best - 1, best + 2, P / 2 - 1].filter(function (x, i, a) { return x !== best && x > 0 && x < P / 2 && a.indexOf(x) === i; });
        var sh = shuffled(String(best), VM.shuffle(wrongs).slice(0, 3).map(String));
        return choiceQ('Which width gives the biggest pen with ' + P + ' m of fence?', sh.options.map(function (s) { return s + ' m'; }), sh.right, {
          setup: async function () { VM.setScene(sc); sc.paint = fencePaint({ P: P, w: 1 }); VM.requestDraw(); },
          explain: async function () { sc.paint = fencePaint({ P: P, w: best, best: true }); VM.requestDraw(); await VM.say('A square: ' + best + ' by ' + best + '.'); } });
      }
      if (level === 3) {
        var run = VM.pick([10, 15, 20, 30]), swim = VM.pick([4, 6, 8, 12]), v1 = 5, v2 = 2;
        q = VM.numericQuestion('The lifeguard runs ' + run + ' m at 5 m/s, then swims ' + swim + ' m at 2 m/s. How many seconds does it take?', run / v1 + swim / v2, { neg: false });
        q.setup = async function () { VM.setScene(sc); sc.paint = lifePaint({ A: [-6, 5], B: [6, -4], p: 1, v1: 5, v2: 2 }); VM.requestDraw(); };
        q.explain = async function () { await VM.say(run + ' ÷ 5 = ' + fmt(run / 5) + ', and ' + swim + ' ÷ 2 = ' + fmt(swim / 2) + '. Together ' + fmt(run / v1 + swim / v2) + ' seconds.'); };
        return q;
      }
      if (level === 4) {
        var opts = ['Straight at the swimmer', 'Run farther on the sand, swim less', 'Swim as much as possible'];
        return choiceQ('Running is faster than swimming. Which path gets the lifeguard there soonest?', opts, 1, {
          setup: async function () { VM.setScene(sc); sc.paint = lifePaint({ A: [-6, 5], B: [6, -4], p: 0.67, v1: 5, v2: 2, straight: true }); VM.requestDraw(); },
          explain: async function () { var st = { A: [-6, 5], B: [6, -4], v1: 5, v2: 2, best: true }; st.p = bestP(st); sc.paint = lifePaint(st); VM.requestDraw(); await VM.say('Spend more time where you are fast.'); } });
      }
      var S = VM.pick([6, 8, 10, 12, 14]);
      q = VM.numericQuestion('Two numbers add up to ' + S + '. What is the biggest their product can be?', S * S / 4, { neg: false });
      q.setup = async function () { var ps = new VM.PlaneScene({ home: [-1, 14, -1, 12], forceReal: true }); ps.guides = false; ps.overlay = touchPaint({ S: S, q: 1 }); VM.setScene(ps); };
      q.explain = async function () { await VM.say('Split it evenly: ' + (S / 2) + ' × ' + (S / 2) + ' = ' + (S * S / 4) + '.'); };
      return q;
    }
  });

  // ================================================================ topic: Curvature
  var PCURVES = [
    { id: 'parabola', name: 'Parabola', text: 'y = x²/2', P: function (t) { return [t, t * t / 2]; }, t0: -3, t1: 3, box: [-5, 5, -1.5, 6] },
    { id: 'ellipse', name: 'Ellipse', text: 'x²/16 + y²/4 = 1', P: function (t) { return [4 * Math.cos(t), 2 * Math.sin(t)]; }, t0: 0, t1: 2 * PI, box: [-6, 6, -4.5, 4.5] },
    { id: 'wave', name: 'Wave', text: 'y = 2 sin x', P: function (t) { return [t, 2 * Math.sin(t)]; }, t0: -6, t1: 6, box: [-7, 7, -4.5, 4.5] },
    { id: 'spiral', name: 'Spiral', text: 'r = 0.35θ (a spiral)', P: function (t) { return [0.35 * t * Math.cos(t), 0.35 * t * Math.sin(t)]; }, t0: 1, t1: 4 * PI, box: [-5.5, 5.5, -5, 5] }
  ];
  function frame2(c, t) {
    var e = 1e-3, p = c.P(t), a = c.P(t - e), b = c.P(t + e);
    var d1 = [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e)], d2 = [(b[0] - 2 * p[0] + a[0]) / (e * e), (b[1] - 2 * p[1] + a[1]) / (e * e)];
    var sp = Math.hypot(d1[0], d1[1]) || 1e-9, k = (d1[0] * d2[1] - d1[1] * d2[0]) / Math.pow(sp, 3);
    var T = [d1[0] / sp, d1[1] / sp], N = [-T[1], T[0]];
    if (k < 0) N = [-N[0], -N[1]];
    var R = Math.abs(k) > 1e-6 ? 1 / Math.abs(k) : Infinity;
    return { p: p, T: T, N: N, k: Math.abs(k), R: R, c: isFinite(R) ? [p[0] + N[0] * R, p[1] + N[1] * R] : null };
  }
  VM.frame2 = frame2;
  function curvPaint(st) {
    return function (ctx, w, hh, sc) {
      var c = st.c, pts = [];
      for (var i = 0; i <= 400; i++) pts.push(c.P(VM.lerp(c.t0, c.t1, i / 400)));
      D.path(ctx, sc, pts, { color: NAVY, width: 4 });
      if (st.evolute) { var ev = []; for (i = 0; i <= 400; i++) { var fr0 = frame2(c, VM.lerp(c.t0, c.t1, i / 400)); ev.push(fr0.c && fr0.R < 30 ? fr0.c : null); } D.path(ctx, sc, ev, { color: 'rgba(112,72,232,0.5)', width: 2 }); }
      var f = frame2(c, st.t), u = 60 / sc.cam.s, vw = (sc.cam.wx(VM.stage.w) - sc.cam.wx(0));
      if (f.c && f.R < vw) { D.circle(ctx, sc, f.c, f.R, { color: PURPLE, width: 3, fill: 'rgba(112,72,232,0.07)' }); D.seg(ctx, sc, f.p, f.c, { color: PURPLE, width: 2, dash: [6, 5] }); D.dot(ctx, sc, f.c, { color: PURPLE, r: 5 }); }
      D.arrow(ctx, sc, f.p, [f.p[0] + u * f.T[0], f.p[1] + u * f.T[1]], { color: ORANGE, width: 3.5 });
      D.arrow(ctx, sc, f.p, [f.p[0] + u * f.N[0], f.p[1] + u * f.N[1]], { color: BLUE, width: 3.5 });
      D.dot(ctx, sc, f.p, { color: PINK, r: 8 });
      (st.marks || []).forEach(function (m) { var q = c.P(m.t); D.dot(ctx, sc, q, { color: m.color, r: 8 }); D.label(ctx, sc, q, m.label, { color: m.color }); });
      var clg = [{ text: typeof c.text === 'function' ? 'y = ' + c.text() : c.text || '', color: NAVY }];
      if (st.label !== false) clg.push({ text: 'curvature ' + (f.k < 1e-9 ? '0 (straight)' : VM.sig(f.k)), color: PURPLE }, { text: 'kissing circle radius ' + (!isFinite(f.R) || f.R > 1e9 ? '∞' : VM.sig(f.R)), color: PURPLE });
      if (clg[0].text) VM.drawLegend(ctx, clg, 12, 12);
    };
  }
  function helixScene(st) {
    var sc = new VM.Scene3D({ range: 4.2, pitch: 0.35, boxZ: 1 });
    sc.render = function (r) {
      var a = 2, b = 0.35, H = function (t) { return [a * Math.cos(t), a * Math.sin(t), b * t - 3]; };
      var pts = []; for (var i = 0; i <= 300; i++) pts.push(H(4 * PI * i / 300 - 0.0));
      r.axes({ len: 3.6, ticks: false });
      r.line(pts, { color: NAVY, width: 3.5 });
      var t = st.t, p = H(t), L = Math.hypot(a, b);
      var T = [-a * Math.sin(t) / L, a * Math.cos(t) / L, b / L], N = [-Math.cos(t), -Math.sin(t), 0], B = VM.v3.cross(T, N);
      var s = 1.3, add3 = function (u, v, k) { return [u[0] + v[0] * k, u[1] + v[1] * k, u[2] + v[2] * k]; };
      if (st.cube) {
        var corners = []; for (var x = 0; x < 2; x++) for (var y = 0; y < 2; y++) for (var z = 0; z < 2; z++) corners.push(add3(add3(add3(p, T, x * s * 0.7), N, y * s * 0.7), B, z * s * 0.7));
        [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]].forEach(function (e) { r.seg(corners[e[0]], corners[e[1]], { color: 'rgba(29,36,51,0.5)', width: 1.8 }); });
      }
      r.seg(p, add3(p, T, s), { color: ORANGE, width: 4, arrow: 11, bias: 1 });
      r.seg(p, add3(p, N, s), { color: BLUE, width: 4, arrow: 11, bias: 1 });
      r.seg(p, add3(p, B, s), { color: GREEN, width: 4, arrow: 11, bias: 1 });
      r.dot(p, { color: PINK });
      r.label(add3(p, T, s * 1.25), 'T', { color: ORANGE, dy: 0 }); r.label(add3(p, N, s * 1.25), 'N', { color: BLUE, dy: 0 }); r.label(add3(p, B, s * 1.25), 'B', { color: GREEN, dy: 0 });
    };
    return sc;
  }
  VM.topics.push({
    id: 'curvature', world: 'calc', title: 'Curvature', icon: '⤾',
    makeScene: function () { return plane(PCURVES[0].box); },
    explore: function (sc, panel) {
      var st = { c: PCURVES[0], t: 1, cube: true };
      sc.overlay = curvPaint(st);
      var T = null, tBox = h('span');
      function build() {
        tBox.innerHTML = '';
        T = VM.slider({ name: 'move along the curve', value: VM.roundTo(st.t, 1), min: st.c.t0, max: VM.roundTo(st.c.t1, 1), step: 0.05, dec: true, onInput: function (v) { st.t = v; VM.requestDraw(); } });
        tBox.appendChild(T.el);
      }
      var hsc = null;
      var oc = ownCurve({ value: 'x^3/3 - x', examples: ['x^3/3 - x', 'e^x', 'cos(x)', 'x^4/8', 'sqrt(9 - x^2)', 'a*x^2'],
        onChange: function () { if (st.c && st.c.id === 'own') setMode('own'); } });
      function ownP(t) { return [t, oc.f(t)]; }
      function setMode(m) {
        oc.el.hidden = m !== 'own';
        if (m === 'own') {
          var bx = fitBox(oc.f, -5, 5);
          st.c = { id: 'own', text: oc.text, P: ownP, t0: -5, t1: 5, box: bx }; st.t = 1; VM.setScene(sc); sc.homeBox = bx; sc.home(false); build();
          sc.onView = function () { var v = viewX(sc); st.c.t0 = v[0]; st.c.t1 = v[1]; if (T) T.setRange(v[0], v[1], VM.niceStep(300 / (v[1] - v[0]), 1)); };
          sc.onView();
        } else if (m === 'helix') { hsc = hsc || helixScene(st); st.t = 2; VM.setScene(hsc); st.c = { t0: 0, t1: 4 * PI }; build(); }
        else { sc.onView = function () {}; st.c = PCURVES.filter(function (c) { return c.id === m; })[0]; st.t = (st.c.t0 + st.c.t1) / 2 + 0.6; VM.setScene(sc); sc.homeBox = st.c.box; sc.home(false); build(); }
        VM.requestDraw();
      }
      var play = h('button', { class: 'btn primary', type: 'button', text: 'Travel ▶', onclick: function () {
        VM.newRun(); var a = st.c.t0, b = st.c.t1;
        VM.guard(async function () { await VM.tween(8000, function (k) { st.t = VM.lerp(a, b, k); }, VM.ease.lin); });
      } });
      panel.appendChild(h('div', { class: 'row' }, segBtns(PCURVES.map(function (c) { return [c.id, c.name]; }).concat([['own', '✎ My own y ='], ['helix', 'Spiral staircase (3D)']]), 'parabola', setMode), play));
      panel.appendChild(oc.el);
      panel.appendChild(h('div', { class: 'row' }, tBox, toggle('Path of the centers', false, function (on) { st.evolute = on; VM.requestDraw(); }),
        h('span', { class: 'kid', text: 'Orange: the way you are going. Blue: the way you are turning. Purple: the circle that fits best.' })));
      setMode('parabola');
    },
    chapters: [
      { title: 'How curvy is a road?', run: async function (sc) {
        var st = { c: PCURVES[1], t: 0.2 }; sc.homeBox = PCURVES[1].box; sc.home(false); sc.overlay = curvPaint(st);
        await VM.say('Drive around this oval track. Orange shows where you are heading, blue shows which way you are turning.');
        await VM.tween(6000, function (k) { st.t = VM.lerp(0.2, 2 * PI + 0.2, k); }, VM.ease.lin);
        await VM.say('The purple circle is the circle that fits the road best right here. A small circle means a sharp turn; a big circle means a gentle bend.');
      } },
      { title: 'The kissing circle', run: async function (sc) {
        var st = { c: PCURVES[0], t: -3 }; sc.overlay = curvPaint(st);
        await VM.say('Mathematicians call it the osculating circle. Osculate means to kiss! It hugs the curve as closely as any circle can.');
        await VM.tween(7000, function (k) { st.t = VM.lerp(-3, 3, k); }, VM.ease.inOut);
        await VM.say('On the parabola, the circle is smallest at the bottom: that is where it bends most.');
      } },
      { title: 'Curvature is one over the radius', run: async function (sc) {
        var st = { c: PCURVES[3], t: 1.5, evolute: false }; sc.homeBox = PCURVES[3].box; sc.home(false); sc.overlay = curvPaint(st);
        await VM.say('Curvature is a number for how sharply a curve turns: 1 divided by the radius of the kissing circle.');
        await VM.say('A circle of radius 2 has curvature one half. A huge circle has tiny curvature. A straight line has curvature 0.');
        await VM.tween(6000, function (k) { st.t = VM.lerp(1.5, 4 * PI, k); }, VM.ease.lin);
        await VM.say('On this spiral, the turns get gentler as it grows: the kissing circles get bigger and bigger.');
      } },
      { title: 'A spiral staircase', run: async function () {
        var st = { t: 0, cube: true }; var hs = helixScene(st); VM.setScene(hs);
        await VM.say('In 3D, a curve can turn and also twist. This is a helix, like a spiral staircase or a spring.');
        await VM.say('At each point we carry three arrows: T for where we are going, N for which way we are turning, and B for up out of the turn.');
        await VM.tween(9000, function (k) { st.t = 4 * PI * k; }, VM.ease.lin);
        await VM.say('Together they make a little cube that dances along the curve. Mathematicians call it the moving frame.');
      } }
    ],
    question: function (level, sc) {
      var st = { c: PCURVES[0], t: 0 }, q;
      var setup = async function () { VM.setScene(sc); sc.clear(); sc.homeBox = st.c.box; sc.home(false); sc.overlay = curvPaint(st); VM.requestDraw(); };
      if (level <= 1) {
        var r1 = VM.rint(1, 3), r2v = r1 + VM.rint(2, 4), sharpFirst = Math.random() < 0.5;
        var opts = ['The circle with radius ' + (sharpFirst ? r1 : r2v), 'The circle with radius ' + (sharpFirst ? r2v : r1)];
        return choiceQ('Two round tracks. Which one makes the sharper turn?', opts, sharpFirst ? 0 : 1, { setup: async function () {
          VM.setScene(sc); sc.clear(); sc.homeBox = [-9, 9, -7, 7]; sc.home(false);
          sc.overlay = function (ctx, w, hh, s2) { D.circle(ctx, s2, [-4.5, 0], r1, { color: PURPLE, width: 4 }); D.circle(ctx, s2, [4, 0], r2v, { color: BLUE, width: 4 }); D.label(ctx, s2, [-4.5, r1], 'radius ' + r1, { color: PURPLE }); D.label(ctx, s2, [4, r2v], 'radius ' + r2v, { color: BLUE }); };
          VM.requestDraw(); },
          explain: async function () { await VM.say('The smaller circle turns more sharply.'); } });
      }
      if (level === 2 || level === 4) {
        var R = level === 2 ? VM.pick([1, 2, 4, 5, 10]) : VM.pick([0.5, 0.25, 0.2]);
        var ans = level === 2 ? 1 / R : 1 / R;
        q = VM.numericQuestion(level === 2 ? 'A circle has radius ' + R + '. What is its curvature (1 ÷ radius)?' : 'A curve has curvature ' + fmt(R) + '. How big is its kissing circle’s radius?', ans, { neg: false, dec: !VM.isInt(ans) });
        q.setup = async function () { VM.setScene(sc); sc.clear(); var rr = level === 2 ? R : 1 / R; sc.homeBox = [-rr - 1, rr + 1, -rr - 1, rr + 1]; sc.home(false); sc.overlay = function (ctx, w, hh, s2) { D.circle(ctx, s2, [0, 0], rr, { color: PURPLE, width: 4 }); }; VM.requestDraw(); };
        q.explain = async function () { await VM.say('1 ÷ ' + fmt(R) + ' = ' + fmt(ans) + '.'); };
        return q;
      }
      if (level === 3) {
        var ts = VM.shuffle([0, -2.2, 1.6, 2.8]), labs = ['A', 'B', 'C', 'D'];
        st.t = -9; st.label = false;
        st.marks = ts.map(function (t, i) { return { t: t, label: labs[i], color: [PINK, GREEN, BLUE, ORANGE][i] }; });
        return choiceQ('Where does this parabola turn most sharply?', labs, ts.indexOf(0), { setup: setup,
          explain: async function () { st.t = 0; st.label = true; VM.requestDraw(); await VM.say('At the bottom, the kissing circle is smallest: the sharpest turn.'); } });
      }
      return choiceQ('What is the curvature of a perfectly straight road?', ['0', '1', 'Infinite', 'It depends on its length'], 0, {
        setup: async function () { VM.setScene(sc); sc.clear(); sc.homeBox = [-6, 6, -4, 4]; sc.home(false); sc.overlay = function (ctx, w, hh, s2) { D.seg(ctx, s2, [-8, -1], [8, 1], { color: NAVY, width: 4 }); }; VM.requestDraw(); },
        explain: async function () { await VM.say('A straight road never turns: curvature 0. Its kissing circle would be infinitely big.'); } });
    }
  });

  // ================================================================ topic: Tangent Planes & Gradient
  var GSURF = [
    { id: 'hill', name: 'Hill', label: '4·e^(−(x² + y²)/6)', f: function (x, y) { return 4 * Math.exp(-(x * x + y * y) / 6); }, R: 4 },
    { id: 'two', name: 'Two hills', label: '3·e^(−((x − 1.6)² + y²)/2) + 2·e^(−((x + 1.6)² + (y − 1)²)/1.5)', f: function (x, y) { return 3 * Math.exp(-((x - 1.6) * (x - 1.6) + y * y) / 2) + 2 * Math.exp(-((x + 1.6) * (x + 1.6) + (y - 1) * (y - 1)) / 1.5); }, R: 4 },
    { id: 'sinxy', name: 'Ripples', label: 'sin(x·y)', f: function (x, y) { return Math.sin(x * y); }, R: 2.6, n: 40 },
    { id: 'ramp', name: 'Ramp', label: 'x/2 + y/3', f: function (x, y) { return x / 2 + y / 3; }, R: 3 },
    { id: 'saddle', name: 'Saddle', label: '(x² − y²)/4', f: function (x, y) { return (x * x - y * y) / 4; }, R: 3 }
  ];
  function gsurfPrep(s) { var z = VM.zRange(s.f, s.R); s.zlo = z.lo; s.zhi = z.hi; s.zmax = z.max; s.zr = VM.fitZ(z.lo, z.hi); return s; }
  GSURF.forEach(gsurfPrep);
  function grad(f, x, y) { var e = 1e-4; return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)]; }
  VM.grad = grad;
  function gfun(st) { var s = st.s; return s.own ? function (x, y) { return s.own.f(x, y, st.P || {}); } : s.f; }
  function gradRender(st) {
    return function (r) {
      var s = st.s, f = gfun(st), b = r.sc.box(), W = Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2;
      r.axes({ ticks: true });
      r.surf(f, { n: s.n || 30, heat: true, alpha: st.alpha });
      if (st.contours) {
        var step = VM.niceStep(9 / (b.z1 - b.z0), 1);
        for (var c = Math.ceil(b.z0 / step) * step; c <= b.z1; c += step) VM.contour(f, b, 50, c).forEach(function (sg) { r.seg([sg[0][0], sg[0][1], c], [sg[1][0], sg[1][1], c], { color: 'rgba(29,36,51,0.5)', width: 1.2, bias: 0.35 }); });
      }
      if (st.field) {
        for (var i = -3; i <= 3; i++) for (var j = -3; j <= 3; j++) {
          var x = (b.x0 + b.x1) / 2 + i * W / 3.5, y = (b.y0 + b.y1) / 2 + j * W / 3.5, g = grad(f, x, y), L = Math.hypot(g[0], g[1]);
          if (!(L > 1e-6)) continue;
          var k = 0.13 * W, z = f(x, y);
          r.seg([x, y, z], [x + g[0] / L * k, y + g[1] / L * k, f(x + g[0] / L * k, y + g[1] / L * k)], { color: PINK, width: 2.5, arrow: 8, bias: 0.6 });
        }
      }
      var x0 = st.x, y0 = st.y, z0 = f(x0, y0), gv = grad(f, x0, y0);
      if (!isFinite(z0)) return;
      var hw = 0.22 * W;
      if (st.plane !== false) {
        var Pz = function (x, y) { return z0 + gv[0] * (x - x0) + gv[1] * (y - y0); };
        for (var a = 0; a < 3; a++) for (var bb = 0; bb < 3; bb++) {
          var xa = x0 - hw + 2 * hw * a / 3, xb = x0 - hw + 2 * hw * (a + 1) / 3, ya = y0 - hw + 2 * hw * bb / 3, yb = y0 - hw + 2 * hw * (bb + 1) / 3;
          r.poly([[xa, ya, Pz(xa, ya)], [xb, ya, Pz(xb, ya)], [xb, yb, Pz(xb, yb)], [xa, yb, Pz(xa, yb)]], { fill: 'rgba(255,212,59,0.55)', bias: 0.25 });
        }
        r.seg([x0 - hw, y0, Pz(x0 - hw, y0)], [x0 + hw, y0, Pz(x0 + hw, y0)], { color: '#d9480f', width: 3, bias: 0.4 });
        r.seg([x0, y0 - hw, Pz(x0, y0 - hw)], [x0, y0 + hw, Pz(x0, y0 + hw)], { color: GREEN, width: 3, bias: 0.4 });
      }
      var gl = Math.hypot(gv[0], gv[1]);
      if (st.arrow !== false && gl > 1e-9) { var kk = 0.3 * W; r.seg([x0, y0, z0], [x0 + gv[0] / gl * kk, y0 + gv[1] / gl * kk, f(x0 + gv[0] / gl * kk, y0 + gv[1] / gl * kk)], { color: PINK, width: 5, arrow: 13, bias: 0.8 }); }
      if (st.path && st.path.length > 1) r.line(st.path.map(function (p) { return [p[0], p[1], f(p[0], p[1])]; }), { color: NAVY, width: 3.5, bias: 0.7 });
      r.dot([x0, y0, z0], { color: NAVY, r: 8, bias: 0.9 });
      if (st.showPt !== false) r.label([x0, y0, z0], '(' + VM.sig(x0) + ', ' + VM.sig(y0) + ', ' + VM.sig(z0) + ')', { color: NAVY });
    };
  }
  function gradLegend(st) {
    return function () {
      var s = st.s, out = [{ text: 'z = ' + (s.own ? s.own.pretty(st.P || {}) : s.label), color: '#d9480f' }];
      if (st.plane !== false) {
        var f = gfun(st), g = grad(f, st.x, st.y), z0 = f(st.x, st.y);
        out.push({ text: 'tangent plane: z = ' + VM.sig(z0) + ' ' + sgnTerm(g[0], VM.shiftTxt('x', st.x)) + ' ' + sgnTerm(g[1], VM.shiftTxt('y', st.y)), color: '#b08900' });
      }
      if (st.arrow !== false) out.push({ text: 'gradient (uphill arrow)', color: PINK });
      return out;
    };
  }
  function sgnTerm(c, v) { return (c < 0 ? '− ' : '+ ') + VM.sig(Math.abs(c)) + v; }
  function gradScene(sc, st) { sc.render = gradRender(st); sc.legend = gradLegend(st); }
  function gradInfo(st) {
    var g = grad(gfun(st), st.x, st.y);
    return 'slope going along x: ' + VM.sig(g[0]) + '   along y: ' + VM.sig(g[1]) + '   steepest climb: ' + VM.sig(Math.hypot(g[0], g[1]));
  }
  async function rollDown(st, sc, steps) {
    var f = gfun(st), b = sc.box(), W = Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2;
    st.path = [[st.x, st.y]];
    for (var i = 0; i < (steps || 140); i++) {
      var g = grad(f, st.x, st.y), L = Math.hypot(g[0], g[1]);
      if (!(L > 0.003 * (b.z1 - b.z0) / W)) break;
      var stp = 0.06 * W / Math.max(L * W / (b.z1 - b.z0) * 4, 1);
      var nx = VM.clamp(st.x - stp * g[0] / L, b.x0, b.x1), ny = VM.clamp(st.y - stp * g[1] / L, b.y0, b.y1);
      await VM.tween(45, (function (ax, ay) { return function (k) { st.x = VM.lerp(ax, nx, k); st.y = VM.lerp(ay, ny, k); }; })(st.x, st.y), VM.ease.lin);
      st.path.push([st.x, st.y]);
      if (nx <= b.x0 || nx >= b.x1 || ny <= b.y0 || ny >= b.y1) break;
    }
  }
  VM.topics.push({
    id: 'gradient', world: 'calc', title: 'Tangent Planes & Gradient', icon: '⛰',
    makeScene: function () { return new VM.Scene3D({ range: 4, pitch: 0.55 }); },
    explore: function (sc, panel) {
      var own = { id: 'own', name: '✎ My own', own: null, R: 4 };
      var st = { s: GSURF[0], x: 1.5, y: -1, contours: false, P: {} };
      gradScene(sc, st);
      var info = h('div', { class: 'eq' });
      var hint = function () { info.innerHTML = ''; info.appendChild(h('span', { class: 'kid', text: gradInfo(st) })); VM.requestDraw(); };
      var Xs = VM.slider({ name: 'x', value: 1.5, min: -4, max: 4, step: 0.1, dec: true, onInput: function (v) { st.x = v; st.path = null; hint(); } });
      var Ys = VM.slider({ name: 'y', value: -1, min: -4, max: 4, step: 0.1, dec: true, onInput: function (v) { st.y = v; st.path = null; hint(); } });
      sc.onView = function () { var b = sc.box(), stp = VM.niceStep(200 / (b.x1 - b.x0), 1); Xs.setRange(b.x0, b.x1, stp); Ys.setRange(b.y0, b.y1, stp); };
      var roll = h('button', { class: 'btn primary', type: 'button', text: 'Roll a ball downhill ●', onclick: function () { VM.newRun(); VM.guard(async function () { await rollDown(st, sc); Xs.set(VM.roundTo(st.x, 2), true); Ys.set(VM.roundTo(st.y, 2), true); hint(); }); } });
      var paramRow = h('div', { class: 'row' });
      function paramSliders(params) {
        paramRow.innerHTML = '';
        params.forEach(function (q) { if (st.P[q] == null) st.P[q] = 1; paramRow.appendChild(VM.slider({ name: q, value: st.P[q], min: -5, max: 5, step: 0.1, dec: true, onInput: function (v) { st.P[q] = v; hint(); } }).el); });
      }
      function useOwn(fn) { own.own = fn; paramSliders(fn.params); VM.surfWindow(sc, function (x, y) { return fn.f(x, y, st.P); }, own.R); }
      var box = VM.functionBox({ label: 'z =', two: true, value: 'x^2/4 + y^2/4 - 2', examples: ['x^2/4 + y^2/4 - 2', 'sin(x)*cos(y)', 'x*y/3', 'e^(-(x^2 + y^2)/4)*3', 'a*x + b*y', 'ln(x^2 + y^2 + 1)'],
        onChange: function (fn) { if (!fn.ok) return; if (st.s === own) { useOwn(fn); st.path = null; } else own.own = fn; hint(); } });
      box.el.hidden = true; paramRow.hidden = true;
      panel.appendChild(chipRow(GSURF.concat([own]), 'hill', function (s) {
        st.s = s; box.el.hidden = paramRow.hidden = s !== own;
        if (s === own) { var fn = box.current(); if (fn && fn.ok) useOwn(fn); }
        else VM.surfWindow(sc, null, s.R, s.zr);
        st.x = VM.clamp(st.x, -s.R, s.R); st.y = VM.clamp(st.y, -s.R, s.R); Xs.set(VM.roundTo(st.x, 2), true); Ys.set(VM.roundTo(st.y, 2), true); st.path = null; hint();
      }));
      panel.appendChild(box.el); panel.appendChild(paramRow);
      panel.appendChild(h('div', { class: 'row' }, Xs.el, Ys.el, roll));
      panel.appendChild(h('div', { class: 'row' },
        toggle('Tangent plane', true, function (on) { st.plane = on; VM.requestDraw(); }),
        toggle('Uphill arrows everywhere', false, function (on) { st.field = on; VM.requestDraw(); }),
        toggle('Map view', false, function (on) { st.contours = on; VM.newRun(); VM.guard(function () { return on ? sc.turnTo(0, PI / 2, 1200) : sc.turnTo(-2.15, 0.55, 1200); }); }),
        VM.windowButton(sc), info));
      VM.surfWindow(sc, null, GSURF[0].R, GSURF[0].zr);
      hint();
    },
    chapters: [
      { title: 'Flat up close', run: async function (sc) {
        var st = { s: GSURF[0], x: 1.5, y: -1, plane: false, arrow: false };
        gradScene(sc, st); VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('Here is a smooth hill. Pick a spot on it.');
        await VM.say('Zoom in close enough and any smooth surface looks flat, just like a curve looks straight.');
        st.plane = true; VM.requestDraw();
        await VM.say('The yellow square is the tangent plane: the flat piece that touches the hill at that spot. Its equation is in the corner.');
        await VM.tween(4000, function (k) { st.x = 1.5 * Math.cos(2 * PI * k); st.y = -1 + 1.5 * Math.sin(2 * PI * k); });
        await VM.say('It tilts as we move. At the very top it is perfectly flat.');
        await VM.tween(1500, function (k) { st.x = VM.lerp(1.5, 0, k); st.y = VM.lerp(-1, 0, k); });
      } },
      { title: 'Which way is uphill?', run: async function (sc) {
        var st = { s: GSURF[0], x: 1.8, y: -0.8, arrow: false };
        gradScene(sc, st); VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('On the tangent plane, the orange line shows the slope if you walk in the x direction. The green line, in the y direction.');
        await VM.say('Those are just slices, like in Slices & Maps. Each has its own slope.');
        st.arrow = true; VM.requestDraw();
        await VM.say('Put the two slopes together into an arrow and it points straight uphill: the steepest way up. It is called the gradient.');
        await VM.tween(4000, function (k) { st.x = 1.8 * Math.cos(2 * PI * k); st.y = 1.8 * Math.sin(2 * PI * k); });
      } },
      { title: 'Arrows across the map', run: async function (sc) {
        var st = { s: GSURF[1], x: 0, y: -1.5, contours: true, field: true, plane: false };
        gradScene(sc, st); VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('Here are two hills with uphill arrows everywhere.');
        await sc.turnTo(0, PI / 2, 2000);
        await VM.say('From above, each arrow crosses the contour lines at a right angle. Uphill is always straight across the lines, never along them.');
        await VM.sleep(1500);
        await sc.turnTo(-2.15, 0.55, 2000);
      } },
      { title: 'A ball rolls downhill', run: async function (sc) {
        var st = { s: GSURF[4], x: 0.3, y: 2.6, plane: false };
        gradScene(sc, st); VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('A ball always rolls the opposite way of the gradient: straight downhill. On this saddle, watch it.');
        await rollDown(st, sc);
        st.s = GSURF[1]; st.x = 0.2; st.y = 2.5; st.path = null; VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('Computers use this same idea to learn: they take little steps downhill to find the lowest error. It is called gradient descent.');
        st.s = GSURF[0]; st.x = 3; st.y = 1; st.path = null; VM.surfWindow(sc, null, st.s.R, st.s.zr);
        await VM.say('Climbing up the gradient instead finds the top of a hill.');
      } }
    ],
    question: function (level, sc) {
      var q;
      function show(st) { return async function () { VM.setScene(sc); gradScene(sc, st); VM.surfWindow(sc, null, st.s.R, st.s.zr); VM.requestDraw(); }; }
      if (level <= 3) {
        var a = VM.pickNonZero(-4, 4), b = VM.pickNonZero(-4, 4);
        if (level === 3 && Math.abs(a) === Math.abs(b)) a = a * 2;
        var s = gsurfPrep({ id: 'q', f: function (x, y) { return a * x + b * y; }, R: 3, label: fmt(a) + 'x ' + (b < 0 ? '− ' + fmt(-b) : '+ ' + fmt(b)) + 'y' });
        var st = { s: s, x: 0, y: 0, arrow: level === 3 ? false : true, showPt: false };
        if (level <= 2) {
          var dir = level === 1 ? 'x' : VM.pick(['x', 'y']), ans = dir === 'x' ? a : b;
          q = VM.numericQuestion('The ramp is z = ' + VM.linExpr(a, 0).replace(/x$/, 'x') + (b < 0 ? ' − ' + (b === -1 ? '' : fmt(-b)) : ' + ' + (b === 1 ? '' : fmt(b))) + 'y. Take one step in the ' + dir + ' direction. How much does z change?', ans);
          q.setup = show(st); q.explain = async function () { await VM.say('The number in front of ' + dir + ' is the slope that way: ' + fmt(ans) + '.'); };
          return q;
        }
        var dirs = [['east (+x)', [1, 0]], ['west (−x)', [-1, 0]], ['north (+y)', [0, 1]], ['south (−y)', [0, -1]]];
        var bestI = 0, bestV = -Infinity; dirs.forEach(function (d, i) { var v = d[1][0] * a + d[1][1] * b; if (v > bestV) { bestV = v; bestI = i; } });
        return choiceQ('Which way climbs fastest on z = ' + s.label + '?', dirs.map(function (d) { return d[0]; }), bestI, { setup: show(st),
          explain: async function () { st.arrow = true; VM.requestDraw(); await VM.say('The biggest slope is ' + (bestI < 2 ? 'in x: ' + fmt(a) : 'in y: ' + fmt(b)) + '. The gradient points that way.'); } });
      }
      if (level === 4) {
        var opts = ['Uphill, along the gradient', 'Downhill, opposite the gradient', 'Along a contour line'];
        var st4 = { s: GSURF[0], x: 2, y: 1 };
        return choiceQ('A ball is let go on a hill. Which way does it start to roll?', opts, 1, { setup: show(st4),
          explain: async function () { await rollDown(st4, sc, 60); await VM.say('Straight downhill: the opposite of the gradient.'); } });
      }
      var tr = VM.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [4, 3, 5]]);
      var st5 = { s: gsurfPrep({ f: function (x, y) { return tr[0] * x + tr[1] * y; }, R: 2, label: tr[0] + 'x + ' + tr[1] + 'y' }), x: 0, y: 0, showPt: false };
      q = VM.numericQuestion('On the ramp z = ' + tr[0] + 'x + ' + tr[1] + 'y, how steep is the steepest way up? (Hint: √(' + tr[0] + '² + ' + tr[1] + '²))', tr[2], { neg: false });
      q.setup = show(st5);
      q.explain = async function () { await VM.say('√(' + (tr[0] * tr[0]) + ' + ' + (tr[1] * tr[1]) + ') = ' + tr[2] + '. The gradient arrow is like the long side of a right triangle.'); };
      return q;
    }
  });

  // ================================================================ ChartScene
  // A science-style graph: its own x and y scales, numbered axes with names, an optional
  // side strip (left) for a picture that moves with the graph (a spring, a ball).
  function ChartScene(o) {
    o = o || {}; var self = this;
    this.box0 = (o.box || [0, 10, 0, 10]).slice(); this.box = this.box0.slice();
    this.xName = o.xName || 'x'; this.yName = o.yName || 'y'; this.side = o.side || 0;
    this.paint = null; this.sidePaint = null; this.legend = null;
    this.pw = 100; this.ph = 100; this.T = 14; this.B = 50; this.Rm = 92;
    this.cam = {
      zoomAt: function (px, py, f) { var b = self.box, x = self.wx(px), y = self.wy(py); f = 1 / f; b[0] = x + (b[0] - x) * f; b[1] = x + (b[1] - x) * f; b[2] = y + (b[2] - y) * f; b[3] = y + (b[3] - y) * f; },
      panBy: function (dx, dy) { var b = self.box, kx = (b[1] - b[0]) / self.pw, ky = (b[3] - b[2]) / self.ph; b[0] -= dx * kx; b[1] -= dx * kx; b[2] += dy * ky; b[3] += dy * ky; }
    };
  }
  ChartScene.prototype.set = function (o) {
    if (o.box) { this.box0 = o.box.slice(); this.box = o.box.slice(); }
    if (o.xName) this.xName = o.xName; if (o.yName) this.yName = o.yName;
    this.side = o.side || 0; this.paint = o.paint || null; this.sidePaint = o.sidePaint || null; this.legend = o.legend || null;
    VM.sceneChanged();
  };
  ChartScene.prototype.home = function () { this.box = this.box0.slice(); VM.sceneChanged(); return Promise.resolve(); };
  ChartScene.prototype.clear = function () { VM.requestDraw(); };
  ChartScene.prototype.left = function () { return this.side + 70; };
  ChartScene.prototype.sx = function (x) { var b = this.box; return this.left() + (x - b[0]) / (b[1] - b[0]) * this.pw; };
  ChartScene.prototype.sy = function (y) { var b = this.box; return this.T + this.ph - (y - b[2]) / (b[3] - b[2]) * this.ph; };
  ChartScene.prototype.wx = function (px) { var b = this.box; return b[0] + (px - this.left()) / this.pw * (b[1] - b[0]); };
  ChartScene.prototype.wy = function (py) { var b = this.box; return b[2] + (this.T + this.ph - py) / this.ph * (b[3] - b[2]); };
  ChartScene.prototype.path = function (ctx, pts, o) {
    o = o || {}; ctx.save(); ctx.strokeStyle = o.color || PURPLE; ctx.lineWidth = o.width || 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (o.alpha != null) ctx.globalAlpha = o.alpha; if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); var pen = false;
    for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (!p || !isFinite(p[1])) { pen = false; continue; } var X = this.sx(p[0]), Y = VM.clamp(this.sy(p[1]), -1e4, 1e4); if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; } }
    ctx.stroke(); ctx.restore();
  };
  ChartScene.prototype.fn = function (ctx, f, o) { o = o || {}; var b = this.box, x0 = o.from != null ? Math.max(o.from, b[0]) : b[0], x1 = o.to != null ? Math.min(o.to, b[1]) : b[1], n = o.n || 300, pts = []; for (var i = 0; i <= n; i++) { var x = VM.lerp(x0, x1, i / n); pts.push([x, f(x)]); } this.path(ctx, pts, o); };
  ChartScene.prototype.dot = function (ctx, p, o) { o = o || {}; VM.dot(ctx, this.sx(p[0]), this.sy(p[1]), o.r || 7, o.color || PINK, '#fff'); };
  ChartScene.prototype.draw = function (ctx, w, hh) {
    var L = this.left(), b = this.box, self = this;
    this.pw = Math.max(60, w - L - this.Rm); this.ph = Math.max(60, hh - this.T - this.B);
    var X0 = L, X1 = L + this.pw, Y0 = this.T + this.ph, Y1 = this.T;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(X0, Y1, this.pw, this.ph);
    var sxs = VM.niceStep(this.pw / (b[1] - b[0]), 70), sys = VM.niceStep(this.ph / (b[3] - b[2]), 40);
    var dec = function (st) { return Math.max(0, -Math.floor(Math.log10(st) + 1e-9)); };
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(29,36,51,0.08)'; ctx.beginPath();
    for (var x = Math.ceil(b[0] / sxs) * sxs; x <= b[1] + 1e-9; x += sxs) { ctx.moveTo(this.sx(x), Y0); ctx.lineTo(this.sx(x), Y1); }
    for (var y = Math.ceil(b[2] / sys) * sys; y <= b[3] + 1e-9; y += sys) { ctx.moveTo(X0, this.sy(y)); ctx.lineTo(X1, this.sy(y)); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(29,36,51,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
    if (b[2] < 0 && b[3] > 0) { ctx.moveTo(X0, this.sy(0)); ctx.lineTo(X1, this.sy(0)); }
    if (b[0] < 0 && b[1] > 0) { ctx.moveTo(this.sx(0), Y0); ctx.lineTo(this.sx(0), Y1); }
    ctx.stroke();
    ctx.strokeStyle = C.axis; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X0, Y1); ctx.lineTo(X0, Y0); ctx.lineTo(X1, Y0); ctx.stroke();
    ctx.font = VM.font(13, 700); ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (x = Math.ceil(b[0] / sxs) * sxs; x <= b[1] + 1e-9; x += sxs) ctx.fillText(fmt(VM.roundTo(x, dec(sxs) + 1)), this.sx(x), Y0 + 6);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (y = Math.ceil(b[2] / sys) * sys; y <= b[3] + 1e-9; y += sys) ctx.fillText(fmt(VM.roundTo(y, dec(sys) + 1)), X0 - 7, this.sy(y));
    ctx.font = VM.font(15, 800); ctx.fillStyle = C.axis; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(this.xName, X0 + this.pw / 2, hh - 4);
    ctx.save(); ctx.translate(this.side + 14, Y1 + this.ph / 2); ctx.rotate(-PI / 2); ctx.textBaseline = 'top'; ctx.fillText(this.yName, 0, 0); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(X0, Y1, this.pw, this.ph); ctx.clip();
    if (this.paint) this.paint(ctx, w, hh, this);
    ctx.restore();
    if (this.side && this.sidePaint) {
      ctx.fillStyle = 'rgba(240,235,225,0.6)'; ctx.fillRect(0, Y1, this.side, this.ph);
      this.sidePaint(ctx, this.side, this);
    }
    var lg = typeof this.legend === 'function' ? this.legend() : this.legend;
    if (lg && lg.length) VM.drawLegend(ctx, lg, X1 - 6, Y1 + 6, { right: true, size: 15 });
    ctx.restore();
  };
  VM.ChartScene = ChartScene;

  // ================================================================ topic: Change over Time
  function rk4(fn, y, dt) {
    var k1 = fn(y), y2 = y.map(function (v, i) { return v + dt / 2 * k1[i]; }), k2 = fn(y2), y3 = y.map(function (v, i) { return v + dt / 2 * k2[i]; }), k3 = fn(y3), y4 = y.map(function (v, i) { return v + dt * k3[i]; }), k4 = fn(y4);
    return y.map(function (v, i) { return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); });
  }
  VM.rk4 = rk4;
  /** Follow the rule fn from each start: [[p0, p1, …], …], n points dt apart. */
  function flows(fn, starts, dt, n) { return starts.map(function (p) { var out = [], y = p.slice(); for (var i = 0; i < n; i++) { out.push(y); y = rk4(fn, y, dt); } return out; }); }
  VM.flows = flows;
  function springSeries(k, c, x0, T) { var out = [], y = [x0, 0], dt = 0.02; for (var t = 0; t <= T + 1e-9; t += dt) { out.push([t, y[0], y[1]]); y = rk4(function (s) { return [s[1], -k * s[0] - c * s[1]]; }, y, dt); } return out; }
  VM.springSeries = springSeries;
  var LV = { a: 1.0, b: 0.1, c: 1.5, d: 0.075 };
  function lvSeries(R0, F0, T) { var out = [], y = [R0, F0], dt = 0.01; for (var t = 0; t <= T; t += dt) { out.push([t, y[0], y[1]]); y = rk4(function (s) { return [LV.a * s[0] - LV.b * s[0] * s[1], -LV.c * s[1] + LV.d * s[0] * s[1]]; }, y, dt); } return out; }
  VM.lvSeries = lvSeries;
  var LORENZ = function (s) { return [10 * (s[1] - s[0]), s[0] * (28 - s[2]) - s[1], s[0] * s[1] - 8 / 3 * s[2]]; };
  function lorenz(p0, n) { return flows(LORENZ, [p0], 0.008, n)[0]; }
  VM.lorenz = lorenz;
  var G = 9.8;
  function ballInfo(v0, h0) { var tl = (v0 + Math.sqrt(v0 * v0 + 2 * G * h0)) / G; return { tl: tl, top: h0 + v0 * v0 / (2 * G), ttop: v0 / G, vl: v0 - G * tl }; }
  VM.ballInfo = ballInfo;
  var FLOWC = ['#c2255c', '#e8590c', '#f08c00', '#2b8a3e', '#0c8599', '#1c7ed6', '#5f3dc4', '#862e9c', '#d6336c', '#37b24d', '#1971c2', '#e67700'];
  var ATTR = {
    point: { name: 'Settles to a point', box: [-4.2, 4.2, -4.2, 4.2], fn: function (s) { return [s[1], -s[0] - 0.7 * s[1]]; }, dt: 0.03, n: 520,
      eq: ['position changes by the speed:  x′ = v', 'speed changes:  v′ = −x − 0.7·v   (a spring with friction)'] },
    loop: { name: 'Settles to a loop', box: [-4.5, 4.5, -4.5, 4.5], fn: function (s) { return [s[1], (1 - s[0] * s[0]) * s[1] - s[0]]; }, dt: 0.025, n: 700,
      eq: ['x′ = v', 'v′ = (1 − x²)·v − x   (a pushed swing)'] }
  };
  function attrStarts(id) {
    var out = [], i;
    if (id === 'point') for (i = 0; i < 12; i++) out.push([3.6 * Math.cos(2 * PI * i / 12), 3.6 * Math.sin(2 * PI * i / 12)]);
    else { for (i = 0; i < 8; i++) out.push([4 * Math.cos(2 * PI * i / 8 + 0.3), 4 * Math.sin(2 * PI * i / 8 + 0.3)]); for (i = 0; i < 4; i++) out.push([0.15 * Math.cos(PI * i / 2), 0.15 * Math.sin(PI * i / 2)]); }
    return out;
  }
  function lorenzStarts() { var out = [], seed = 7; var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (var i = 0; i < 12; i++) out.push([-22 + 44 * rnd(), -28 + 56 * rnd(), 2 + 46 * rnd()]); return out; }

  // ---- painters
  function springPaints(st) {
    st.ser = st.ser || springSeries(st.ks, st.c, st.x0, 20);
    var at = function () { return st.ser[st.t == null ? st.ser.length - 1 : Math.min(st.ser.length - 1, Math.max(0, Math.round(st.t / 0.02)))]; };
    return {
      paint: function (ctx, w, hh, sc) {
        var p = at();
        sc.path(ctx, st.ser.filter(function (q) { return q[0] <= p[0] + 1e-9; }).map(function (q) { return [q[0], q[1]]; }), { color: PURPLE, width: 3.5 });
        if (st.showSpeed) sc.path(ctx, st.ser.filter(function (q) { return q[0] <= p[0] + 1e-9; }).map(function (q) { return [q[0], q[2]]; }), { color: BLUE, width: 2.5, dash: [8, 6] });
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(194,37,92,0.5)'; ctx.beginPath(); ctx.moveTo(sc.left(), sc.sy(p[1])); ctx.lineTo(sc.sx(p[0]), sc.sy(p[1])); ctx.stroke(); ctx.restore();
        sc.dot(ctx, [p[0], p[1]], { color: PINK });
      },
      sidePaint: function (ctx, W, sc) {
        var p = at(), bx = W / 2, top = sc.T + 6, yb = sc.sy(p[1]);
        ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx - 26, top); ctx.lineTo(bx + 26, top); ctx.stroke();
        ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(bx, top);
        for (var i = 1; i <= 14; i++) ctx.lineTo(bx + (i % 2 ? 11 : -11), top + (yb - 16 - top) * i / 14);
        ctx.lineTo(bx, yb - 16); ctx.stroke();
        ctx.fillStyle = PINK; VM.roundRect(ctx, bx - 22, yb - 16, 44, 32, 8); ctx.fill();
        ctx.restore();
      },
      legend: function () {
        var p = at();
        return [{ text: 'speed changes by:  −' + VM.sig(st.ks) + ' × position' + (st.c ? ' − ' + VM.sig(st.c) + ' × speed' : ''), color: PURPLE },
          { text: 't = ' + VM.sig(p[0], 2) + ' s   position ' + VM.sig(p[1], 2) + (st.showSpeed ? '   speed ' + VM.sig(p[2], 2) : ''), color: PINK }].concat(st.showSpeed ? [{ text: 'speed (dashed)', color: BLUE }] : []);
      }
    };
  }
  function springView(sc, st) { var P = springPaints(st); sc.set({ box: [0, 20, -Math.max(3, st.x0 * 1.3), Math.max(3, st.x0 * 1.3)], xName: 'time t (seconds)', yName: 'position x (cm)', side: 90, paint: P.paint, sidePaint: P.sidePaint, legend: P.legend }); }

  function ballPaints(st) {
    var I = ballInfo(st.v0, st.h0), y = function (t) { return st.h0 + st.v0 * t - G / 2 * t * t; }, v = function (t) { return st.v0 - G * t; };
    st.I = I;
    var now = function () { return st.t == null ? I.ttop * 0.6 : Math.min(st.t, I.tl); };
    return {
      paint: function (ctx, w, hh, sc) {
        var t = now(), upto = st.t == null ? I.tl : t;
        sc.fn(ctx, y, { color: PURPLE, width: 4, from: 0, to: upto });
        if (st.show.v) sc.fn(ctx, v, { color: BLUE, width: 3, from: 0, to: upto });
        if (st.show.a) sc.fn(ctx, function () { return -G; }, { color: RED, width: 3, from: 0, to: upto });
        if (st.slopes) {
          var d = 0.12 * (sc.box[1] - sc.box[0]);
          sc.path(ctx, [[t - d, y(t) - v(t) * d], [t + d, y(t) + v(t) * d]], { color: BLUE, width: 2.5, dash: [7, 5] });
          if (st.show.v) sc.path(ctx, [[t - d, v(t) + G * d], [t + d, v(t) - G * d]], { color: RED, width: 2.5, dash: [7, 5] });
        }
        sc.dot(ctx, [t, y(t)], { color: PURPLE });
        if (st.show.v) sc.dot(ctx, [t, v(t)], { color: BLUE });
        if (st.show.a) sc.dot(ctx, [t, -G], { color: RED });
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(112,72,232,0.45)'; ctx.beginPath(); ctx.moveTo(sc.left(), sc.sy(y(t))); ctx.lineTo(sc.sx(t), sc.sy(y(t))); ctx.stroke(); ctx.restore();
      },
      sidePaint: function (ctx, W, sc) {
        var t = now(), yy = sc.sy(y(t)), g0 = sc.sy(0);
        ctx.save();
        ctx.fillStyle = '#8ce99a'; ctx.fillRect(0, g0, W, 6);
        ctx.fillStyle = '#f08c00'; ctx.beginPath(); ctx.arc(W / 2, yy - 10, 10, 0, 2 * PI); ctx.fill();
        ctx.strokeStyle = 'rgba(112,72,232,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(W / 2, sc.sy(I.top) - 10); ctx.lineTo(W / 2, g0); ctx.stroke();
        ctx.restore();
      },
      legend: function () {
        var t = now(), y1 = Math.abs(y(t)) < 1e-9 ? 0 : y(t), out = [{ text: 'height:  y = ' + VM.sig(st.h0) + ' + ' + VM.sig(st.v0) + 't − 4.9t²', color: PURPLE }];
        if (st.show.v) out.push({ text: 'speed:  v = ' + VM.sig(st.v0) + ' − 9.8t   (slope of the height)', color: BLUE });
        if (st.show.a) out.push({ text: 'acceleration:  a = −9.8   (slope of the speed)', color: RED });
        out.push({ text: 't = ' + VM.sig(t, 2) + ' s   height ' + VM.sig(y1, 3) + ' m' + (st.show.v ? '   speed ' + VM.sig(v(t), 3) + ' m/s' : ''), color: C.ink });
        return out;
      }
    };
  }
  function ballView(sc, st) {
    var P = ballPaints(st), I = st.I, lo = st.show.a ? -G - 2 : st.show.v ? I.vl - 2 : -2, hi = Math.max(I.top, st.show.v ? st.v0 : 0) + 3;
    sc.set({ box: [0, I.tl * 1.08, Math.min(-2, lo), hi], xName: 'time t (seconds)', yName: st.show.v ? 'height (m) · speed (m/s) · acceleration' : 'height (m)', side: 70, paint: P.paint, sidePaint: P.sidePaint, legend: P.legend });
  }

  var GROW = {
    exp: { name: 'Exponential', rule: function (st) { return function (t, P) { return st.r * P; }; }, eq: function (st) { return ['growth each year = ' + VM.sig(st.r) + ' × P', 'P = ' + VM.sig(st.P0) + ' · e^(' + VM.sig(st.r) + 't)']; } },
    log: { name: 'Logistic (with a limit)', rule: function (st) { return function (t, P) { return st.r * P * (1 - P / st.K); }; }, eq: function (st) { return ['growth each year = ' + VM.sig(st.r) + ' × P × (1 − P/' + VM.sig(st.K) + ')', 'levels off at the limit ' + VM.sig(st.K)]; } }
  };
  function growSeries(st, T) { var f = GROW[st.g].rule(st), out = [], y = [st.P0], dt = 0.02; for (var t = 0; t <= T + 1e-9; t += dt) { out.push([t, y[0]]); y = rk4(function (s) { return [f(t, s[0])]; }, y, dt); if (y[0] > 1e7) break; } return out; }
  function growPaints(st) {
    var T = 12, ser = growSeries(st, T);
    var at = function () { return ser[st.t == null ? ser.length - 1 : Math.min(ser.length - 1, Math.round(st.t / 0.02))]; };
    return {
      paint: function (ctx, w, hh, sc) {
        var f = GROW[st.g].rule(st), b = sc.box;
        if (st.field) {
          var nx = 18, ny = 12, ux = sc.pw / (b[1] - b[0]), uy = sc.ph / (b[3] - b[2]);
          ctx.save(); ctx.strokeStyle = 'rgba(29,36,51,0.35)'; ctx.lineWidth = 1.6; ctx.beginPath();
          for (var i = 0; i <= nx; i++) for (var j = 0; j <= ny; j++) {
            var t = VM.lerp(b[0], b[1], (i + 0.5) / (nx + 1)), P = VM.lerp(b[2], b[3], (j + 0.5) / (ny + 1)), m = f(t, P);
            var dx = ux, dy = -m * uy, L = Math.hypot(dx, dy), X = sc.sx(t), Y = sc.sy(P);
            ctx.moveTo(X - dx / L * 9, Y - dy / L * 9); ctx.lineTo(X + dx / L * 9, Y + dy / L * 9);
          }
          ctx.stroke(); ctx.restore();
        }
        var p = at();
        if (st.g === 'log') { ctx.save(); ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(43,138,62,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sc.left(), sc.sy(st.K)); ctx.lineTo(sc.left() + sc.pw, sc.sy(st.K)); ctx.stroke(); ctx.restore(); }
        sc.path(ctx, ser.filter(function (q) { return q[0] <= p[0] + 1e-9; }), { color: PURPLE, width: 4 });
        var m = f(p[0], p[1]), d = 0.08 * (b[1] - b[0]);
        sc.path(ctx, [[p[0] - d, p[1] - m * d], [p[0] + d, p[1] + m * d]], { color: ORANGE, width: 3 });
        sc.dot(ctx, p, { color: PINK });
      },
      legend: function () {
        var p = at(), m = GROW[st.g].rule(st)(p[0], p[1]), e = GROW[st.g].eq(st);
        return [{ text: e[0], color: PURPLE }, { text: e[1], color: st.g === 'log' ? GREEN : PURPLE }, { text: 'year ' + VM.sig(p[0], 2) + ':  P = ' + VM.sig(p[1], 3) + ', growing ' + VM.sig(m, 3) + ' a year (orange slope)', color: ORANGE }].concat(st.field ? [{ text: 'slope field: the rule’s slope everywhere', color: C.muted }] : []);
      },
      ser: ser
    };
  }
  function growView(sc, st) {
    var P = growPaints(st), hi = st.g === 'log' ? Math.max(st.K, st.P0) * 1.15 : Math.min(1e6, P.ser[P.ser.length - 1][1]) * 1.05;
    sc.set({ box: [0, 12, 0, Math.max(hi, 10)], xName: 'time t (years)', yName: 'how many: P', paint: P.paint, legend: P.legend });
  }

  function lvPaints(st) {
    var ser = st.ser = lvSeries(st.R0, st.F0, 30);
    var at = function () { return ser[st.t == null ? ser.length - 1 : Math.min(ser.length - 1, Math.round(st.t / 0.01))]; };
    return {
      paint: function (ctx, w, hh, sc) {
        var p = at(), part = ser.filter(function (q) { return q[0] <= p[0] + 1e-9; });
        if (st.loop) {
          sc.path(ctx, part.map(function (q) { return [q[1], q[2]]; }), { color: PURPLE, width: 3 });
          var eqR = LV.c / LV.d, eqF = LV.a / LV.b;
          VM.dot(ctx, sc.sx(eqR), sc.sy(eqF), 5, C.muted, null);
          sc.dot(ctx, [p[1], p[2]], { color: PINK });
        } else {
          sc.path(ctx, part.map(function (q) { return [q[0], q[1]]; }), { color: BLUE, width: 3.5 });
          sc.path(ctx, part.map(function (q) { return [q[0], q[2]]; }), { color: ORANGE, width: 3.5 });
          sc.dot(ctx, [p[0], p[1]], { color: BLUE }); sc.dot(ctx, [p[0], p[2]], { color: ORANGE });
        }
      },
      legend: function () {
        var p = at();
        return [{ text: 'rabbits change by:  ' + VM.sig(LV.a) + '·R − ' + VM.sig(LV.b) + '·R·F   (now ' + Math.round(p[1]) + ')', color: BLUE },
          { text: 'foxes change by:  −' + VM.sig(LV.c) + '·F + ' + VM.sig(LV.d) + '·R·F   (now ' + Math.round(p[2]) + ')', color: ORANGE },
          { text: 'year ' + VM.sig(p[0], 2), color: C.ink }];
      }
    };
  }
  function lvView(sc, st) {
    var P = lvPaints(st), mR = 0, mF = 0; st.ser.forEach(function (q) { mR = Math.max(mR, q[1]); mF = Math.max(mF, q[2]); });
    if (st.loop) sc.set({ box: [0, mR * 1.1, 0, mF * 1.15], xName: 'rabbits R', yName: 'foxes F', paint: P.paint, legend: P.legend });
    else sc.set({ box: [0, 30, 0, Math.max(mR, mF) * 1.12], xName: 'time t (years)', yName: 'how many animals', paint: P.paint, legend: P.legend });
  }

  function attrPaints(st) {
    var A = ATTR[st.att], paths = st.paths = flows(A.fn, attrStarts(st.att), A.dt, A.n);
    return {
      paint: function (ctx, w, hh, sc) {
        var k = st.k == null ? A.n - 1 : st.k, TL = 70;
        paths.forEach(function (pp, i) {
          if (st.k == null) sc.path(ctx, pp, { color: FLOWC[i % FLOWC.length], width: 1.8, alpha: 0.45 });
          else sc.path(ctx, pp.slice(Math.max(0, k - TL), k + 1), { color: FLOWC[i % FLOWC.length], width: 2.6 });
          sc.dot(ctx, pp[k], { color: FLOWC[i % FLOWC.length], r: 6 });
        });
      },
      legend: function () { var k = st.k == null ? A.n - 1 : st.k; return [{ text: A.eq[0], color: C.ink }, { text: A.eq[1], color: C.ink }, { text: 't = ' + VM.sig(k * A.dt, 2) + '   ' + paths.length + ' starting points', color: C.muted }]; }
    };
  }
  function attrView(sc, st) { var P = attrPaints(st); sc.set({ box: ATTR[st.att].box, xName: 'position x', yName: 'speed v', paint: P.paint, legend: P.legend }); }

  function lorenzScene(st) {
    var sc = new VM.Scene3D({ yaw: -0.45, pitch: 0.18, boxZ: 0.9 });
    sc.setWindow(-25, 25, -30, 30, 0, 52, true);
    sc.render = function (r) {
      r.axes({ ticks: true });
      var paths = st.paths3, n = paths[0].length, k = st.k == null ? n - 1 : st.k, TL = 140, stp = 2;
      paths.forEach(function (pp, i) {
        var col = FLOWC[i % FLOWC.length];
        if (st.k == null) { if (i < 5) for (var j = 4; j < n; j += 4) r.seg(pp[j - 4], pp[j], { color: col, width: 1.3, alpha: 0.5 }); }
        else for (var j2 = Math.max(stp, k - TL); j2 <= k; j2 += stp) r.seg(pp[j2 - stp], pp[j2], { color: col, width: 2.2 });
        r.dot(pp[k], { color: col, r: 6 });
      });
    };
    sc.legend = function () {
      var n = st.paths3[0].length, k = st.k == null ? n - 1 : st.k;
      return [{ text: 'x′ = 10(y − x)', color: C.ink }, { text: 'y′ = x(28 − z) − y', color: C.ink }, { text: 'z′ = x·y − 8z/3', color: C.ink }, { text: 't = ' + VM.sig(k * 0.008, 2) + '   ' + st.paths3.length + ' starting points', color: C.muted }];
    };
    return sc;
  }

  VM.topics.push({
    id: 'change', world: 'calc', title: 'Change over Time', icon: '↻',
    makeScene: function () { return new ChartScene({ box: [0, 20, -3.5, 3.5] }); },
    explore: function (sc, panel) {
      var st = { ks: 2, c: 0.2, x0: 2.5, v0: 15, h0: 2, show: { v: true, a: true }, slopes: true, g: 'exp', r: 0.4, P0: 10, K: 100, field: false, R0: 30, F0: 5, loop: false, att: 'point' };
      var rows = { spring: h('div', { class: 'row' }), ball: h('div', { class: 'row' }), grow: h('div', { class: 'row' }), attr: h('div', { class: 'row' }) };
      var mode = 'spring', growKind = 'exp', attKind = 'point', lsc = null, dur = 8000;
      function view(keepView) {
        VM.newRun(); st.t = null; st.k = null;
        if (mode === 'spring') { st.ser = springSeries(st.ks, st.c, st.x0, 20); springView(sc, st); VM.setScene(sc); }
        if (mode === 'ball') { ballView(sc, st); VM.setScene(sc); }
        if (mode === 'grow') { if (growKind === 'lv') lvView(sc, st); else { st.g = growKind; growView(sc, st); } VM.setScene(sc); }
        if (mode === 'attr') {
          if (attKind === 'lorenz') { st.paths3 = st.paths3 || flows(LORENZ, lorenzStarts(), 0.008, 2600); lsc = lsc || lorenzScene(st); VM.setScene(lsc); }
          else { st.att = attKind; attrView(sc, st); VM.setScene(sc); }
        }
        VM.requestDraw();
      }
      function play() {
        view();
        VM.guard(async function () {
          if (mode === 'spring') await VM.tween(9000, function (k) { st.t = 20 * k; }, VM.ease.lin);
          else if (mode === 'ball') await VM.tween(Math.max(3000, st.I.tl * 1000), function (k) { st.t = st.I.tl * k; }, VM.ease.lin);
          else if (mode === 'grow') await VM.tween(8000, function (k) { st.t = (growKind === 'lv' ? 30 : 12) * k; }, VM.ease.lin);
          else { var n = attKind === 'lorenz' ? st.paths3[0].length : ATTR[attKind].n; await VM.tween(attKind === 'lorenz' ? 16000 : 9000, function (k) { st.k = Math.min(n - 1, Math.floor((n - 1) * k)); }, VM.ease.lin); await VM.sleep(1500); st.k = null; }
          VM.requestDraw();
        });
      }
      rows.spring.appendChild(VM.slider({ name: 'stiffness', value: 2, min: 0.5, max: 8, step: 0.5, dec: true, onInput: function (v) { st.ks = v; view(); } }).el);
      rows.spring.appendChild(VM.slider({ name: 'friction', value: 0.2, min: 0, max: 2, step: 0.1, dec: true, onInput: function (v) { st.c = v; view(); } }).el);
      rows.spring.appendChild(toggle('Show the speed too', false, function (on) { st.showSpeed = on; VM.requestDraw(); }));
      rows.ball.appendChild(VM.slider({ name: 'throw speed (m/s)', value: 15, min: 1, max: 30, step: 1, onInput: function (v) { st.v0 = v; view(); } }).el);
      rows.ball.appendChild(VM.slider({ name: 'start height (m)', value: 2, min: 0, max: 30, step: 1, onInput: function (v) { st.h0 = v; view(); } }).el);
      rows.ball.appendChild(toggle('Speed', true, function (on) { st.show.v = on; view(); }));
      rows.ball.appendChild(toggle('Acceleration', true, function (on) { st.show.a = on; view(); }));
      rows.ball.appendChild(toggle('Slope lines', true, function (on) { st.slopes = on; VM.requestDraw(); }));
      var gExtra = { exp: h('span', { class: 'row' }), log: h('span', { class: 'row' }), lv: h('span', { class: 'row' }) };
      gExtra.exp.appendChild(VM.slider({ name: 'growth rate r', value: 0.4, min: 0.05, max: 1, step: 0.05, dec: true, onInput: function (v) { st.r = v; view(); } }).el);
      gExtra.exp.appendChild(VM.slider({ name: 'start P', value: 10, min: 1, max: 50, step: 1, onInput: function (v) { st.P0 = v; view(); } }).el);
      gExtra.log.appendChild(VM.slider({ name: 'limit K', value: 100, min: 20, max: 300, step: 10, onInput: function (v) { st.K = v; view(); } }).el);
      gExtra.lv.appendChild(VM.slider({ name: 'start rabbits', value: 30, min: 5, max: 60, step: 1, onInput: function (v) { st.R0 = v; view(); } }).el);
      gExtra.lv.appendChild(VM.slider({ name: 'start foxes', value: 5, min: 1, max: 30, step: 1, onInput: function (v) { st.F0 = v; view(); } }).el);
      gExtra.lv.appendChild(toggle('Loop picture', false, function (on) { st.loop = on; view(); }));
      var fieldT = toggle('Slope field', false, function (on) { st.field = on; VM.requestDraw(); });
      function setGrow(g) { growKind = g; gExtra.exp.hidden = g === 'lv'; gExtra.log.hidden = g !== 'log'; gExtra.lv.hidden = g !== 'lv'; fieldT.hidden = g === 'lv'; view(); }
      rows.grow.appendChild(segBtns([['exp', 'Exponential'], ['log', 'With a limit'], ['lv', 'Rabbits & foxes']], 'exp', setGrow));
      rows.grow.appendChild(gExtra.exp); rows.grow.appendChild(gExtra.log); rows.grow.appendChild(gExtra.lv); rows.grow.appendChild(fieldT);
      rows.attr.appendChild(segBtns([['point', 'Settles to a point'], ['loop', 'Settles to a loop'], ['lorenz', 'Butterfly (3D)']], 'point', function (a) { attKind = a; view(); }));
      rows.attr.appendChild(h('span', { class: 'kid', text: 'Many starting points, one rule. Press Play: where do they end up?' }));
      function setMode(m) { mode = m; Object.keys(rows).forEach(function (k) { rows[k].hidden = k !== m; }); if (m === 'grow') setGrow(growKind); else view(); }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['spring', 'Spring'], ['ball', 'Ball in the air'], ['grow', 'Growth'], ['attr', 'Attractors']], 'spring', setMode),
        h('button', { class: 'btn primary', type: 'button', text: 'Play ▶', onclick: play })));
      Object.keys(rows).forEach(function (k) { panel.appendChild(rows[k]); });
      setMode('spring');
    },
    chapters: [
      { title: 'A spring bounces', run: async function (sc) {
        var st = { ks: 2, c: 0, x0: 2.5, t: 0 }; springView(sc, st);
        await VM.say('Pull a weight on a spring down and let go. The spring pulls it back, it overshoots, and back again.');
        await VM.tween(7000, function (k) { st.t = 20 * k; }, VM.ease.lin);
        await VM.say('Time goes to the right, and the weight’s position goes up and down. Drawn over time, it is a sine wave!');
        st.c = 0.35; st.ser = null; st.t = 0; springView(sc, st);
        await VM.say('With friction, each bounce is a little smaller, until it rests.');
        await VM.tween(7000, function (k) { st.t = 20 * k; }, VM.ease.lin);
        await VM.say('The rule is about change: how fast the speed changes depends on how far the spring is stretched. A rule about change is called a differential equation.');
      } },
      { title: 'Up and down: speed is a slope', run: async function (sc) {
        var st = { v0: 15, h0: 2, show: { v: false, a: false }, slopes: false, t: 0 }; ballView(sc, st);
        await VM.say('Throw a ball straight up at 15 meters per second. The purple curve is its height over time.');
        await VM.tween(3200, function (k) { st.t = st.I.tl * k; }, VM.ease.lin);
        st.slopes = true; st.t = 0.4; VM.requestDraw();
        await VM.say('How fast is the height changing? That’s the slope of the height curve: the dashed blue line. It is the ball’s speed.');
        await VM.tween(3200, function (k) { st.t = st.I.tl * k; }, VM.ease.lin);
        st.show.v = true; ballView(sc, st); st.t = st.I.tl;
        await VM.say('Graph that slope at every moment and you get the speed: a straight line going down. At the very top, the speed is zero, and the height curve is flat.');
        st.show.a = true; ballView(sc, st); st.t = 1;
        await VM.say('And the slope of the speed line? Always minus 9.8. That is gravity: every second it takes away 9.8 meters per second of speed. Each graph is the slope of the one before.');
      } },
      { title: 'Growing: faster and faster, then a limit', run: async function (sc) {
        var st = { g: 'exp', r: 0.4, P0: 10, K: 100, field: false, t: 0 }; growView(sc, st);
        await VM.say('Rabbits on a big empty island: the more rabbits, the more babies. The growth each year is 0.4 times how many there are.');
        await VM.tween(6000, function (k) { st.t = 12 * k; }, VM.ease.lin);
        await VM.say('Faster and faster! The orange slope keeps getting steeper. This is exponential growth.');
        st.g = 'log'; st.t = 0; growView(sc, st);
        await VM.say('But food runs out. Now the island can feed only 100 rabbits, the green line.');
        await VM.tween(6000, function (k) { st.t = 12 * k; }, VM.ease.lin);
        await VM.say('Growth slows down near the limit and levels off. This S shape is called logistic growth.');
        st.field = true; st.t = null; VM.requestDraw();
        await VM.say('The little lines show the rule’s slope everywhere. Start anywhere, follow the slopes, and you trace the curve. That picture is called a slope field.');
      } },
      { title: 'Rabbits and foxes', run: async function (sc) {
        var st = { R0: 30, F0: 5, loop: false, t: 0 }; lvView(sc, st);
        await VM.say('Rabbits have babies, so rabbits grow. Foxes eat rabbits, so with many rabbits, foxes grow.');
        await VM.tween(8000, function (k) { st.t = 30 * k; }, VM.ease.lin);
        await VM.say('Too many foxes, and the rabbits run short. Then the foxes go hungry and shrink, and the rabbits bounce back. Around and around.');
        st.loop = true; st.t = null; lvView(sc, st);
        await VM.say('Plot rabbits across and foxes up, and the story becomes a loop that repeats forever.');
      } },
      { title: 'Attractors: where things end up', run: async function (sc) {
        var st = { att: 'point', k: 0 }; attrView(sc, st);
        await VM.say('Twelve springs, each starting in a different place. Across is position, up is speed.');
        await VM.tween(8000, function (k) { st.k = Math.floor((ATTR.point.n - 1) * k); }, VM.ease.lin);
        await VM.say('With friction, every one of them spirals into the middle: resting. A place that pulls everything in is called an attractor.');
        st.att = 'loop'; st.k = 0; attrView(sc, st);
        await VM.say('This swing gets a push when it is slow and a brake when it is fast. Start it big or small…');
        await VM.tween(9000, function (k) { st.k = Math.floor((ATTR.loop.n - 1) * k); }, VM.ease.lin);
        await VM.say('…and every start ends on the same loop. This attractor is a loop, like a heartbeat.');
        var st3 = { paths3: flows(LORENZ, lorenzStarts(), 0.008, 2600), k: 0 };
        var ls = lorenzScene(st3); VM.setScene(ls);
        await VM.say('Now Edward Lorenz’s rule for swirling air, in 3D. Twelve starting points, scattered all over.');
        await VM.tween(15000, function (k) { st3.k = Math.floor(2599 * k); }, VM.ease.lin);
        await VM.say('They all get pulled onto the same two-winged shape: the butterfly. It is a strange attractor: they never settle down and never repeat, but they never leave the wings.');
        await ls.spin(0.5, 5000);
        VM.setScene(sc);
      } },
      { title: 'The butterfly effect', run: async function (sc) {
        var st = { paths3: [lorenz([1, 1, 1], 4000), lorenz([1.001, 1, 1], 4000)], k: 0 };
        var ls = lorenzScene(st); VM.setScene(ls);
        await VM.say('Two starting points, almost exactly the same: they differ by one thousandth.');
        await VM.tween(15000, function (k) { st.k = Math.floor(3999 * k); }, VM.ease.lin);
        await VM.say('At first they move together. Then they split apart completely, though both stay on the butterfly.');
        await VM.say('A tiny change at the start makes a huge change later. That is the butterfly effect, and it is why weather is hard to predict far ahead.');
        VM.setScene(sc);
      } }
    ],
    question: function (level, sc) {
      var q;
      if (level <= 1) {
        var x0 = VM.rint(2, 5);
        var st = { ks: 2, c: 0, x0: x0 };
        q = VM.numericQuestion('A spring with no friction is pulled ' + x0 + ' cm below the middle and let go. How far above the middle does it go?', x0, { neg: false });
        q.setup = async function () { VM.setScene(sc); st.t = 0.01; springView(sc, st); st.x0 = -x0; st.ser = springSeries(2, 0, -x0, 20); VM.requestDraw(); };
        q.explain = async function () { await VM.tween(4000, function (k) { st.t = 20 * k; }, VM.ease.lin); await VM.say('With no friction, it swings just as far the other way: ' + x0 + ' cm.'); };
        return q;
      }
      if (level === 2) {
        var rate = VM.rint(2, 9), mins = VM.rint(3, 9);
        q = VM.numericQuestion('A tank fills at ' + rate + ' liters per minute. How much water after ' + mins + ' minutes?', rate * mins, { neg: false });
        q.setup = async function () {
          VM.setScene(sc);
          sc.set({ box: [0, 10, 0, Math.max(20, rate * 10)], xName: 'time (minutes)', yName: 'water (liters)', paint: function (ctx, w, hh, s2) { s2.fn(ctx, function (t) { return rate * t; }, { color: BLUE, width: 4, from: 0, to: mins }); },
            legend: [{ text: 'water = ' + rate + ' × time', color: BLUE }] });
        };
        q.explain = async function () { await VM.say('Rate times time: ' + rate + ' × ' + mins + ' = ' + (rate * mins) + ' liters. The rate is the slope of the line.'); };
        return q;
      }
      if (level === 3) {
        if (Math.random() < 0.5) {
          var opts = ['The rabbits go down', 'The rabbits go up', 'Nothing changes'];
          var stl = { R0: 30, F0: 5, loop: false };
          return choiceQ('When there are lots of foxes, what happens to the rabbits?', opts, 0, { setup: async function () { VM.setScene(sc); lvView(sc, stl); },
            explain: async function () { await VM.say('Foxes eat rabbits, so the rabbits go down, and later the hungry foxes go down too.'); } });
        }
        var s0 = VM.pick([2, 3, 5, 10]), yrs = VM.rint(2, 4), sg = { g: 'exp', r: Math.LN2, P0: s0 };
        q = VM.numericQuestion('Rabbits on an island double every year. There are ' + s0 + ' now. How many after ' + yrs + ' years?', s0 * Math.pow(2, yrs), { neg: false });
        q.setup = async function () { VM.setScene(sc); sg.t = null; growView(sc, sg); sc.set({ box: [0, yrs + 1, 0, s0 * Math.pow(2, yrs + 1) * 1.1], xName: 'time t (years)', yName: 'how many: P', paint: sc.paint, legend: [{ text: 'doubling every year', color: PURPLE }] }); };
        q.explain = async function () { var seq = [s0]; for (var i = 0; i < yrs; i++) seq.push(seq[i] * 2); await VM.say(seq.join(', ') + '. Doubling is exponential growth.'); };
        return q;
      }
      if (level === 4) {
        var v0 = VM.pick([10, 20, 30, 40]);
        var sb = { v0: v0, h0: 0, show: { v: true, a: false }, slopes: true, t: 0.2 };
        q = VM.numericQuestion('A ball is thrown straight up at ' + v0 + ' meters per second. Gravity takes away about 10 m/s of speed every second. After how many seconds does it stop going up?', v0 / 10, { neg: false, dec: true });
        q.setup = async function () { VM.setScene(sc); ballView(sc, sb); };
        q.explain = async function () { sb.t = sb.I.ttop; VM.requestDraw(); await VM.say(v0 + ' ÷ 10 = ' + (v0 / 10) + ' seconds. At the top the speed is zero, so the height curve is flat there: its slope is zero.'); };
        return q;
      }
      if (Math.random() < 0.5) {
        var sa = { att: 'point', k: null };
        return choiceQ('Every one of these springs spirals into the middle and stays there. What do we call a place like the middle?', ['An attractor', 'A starting point', 'A slope field', 'A tangent'], 0, {
          setup: async function () { VM.setScene(sc); attrView(sc, sa); },
          explain: async function () { sa.k = 0; await VM.tween(5000, function (k) { sa.k = Math.floor((ATTR.point.n - 1) * k); }, VM.ease.lin); await VM.say('A place that pulls everything toward it is an attractor.'); } });
      }
      var sl3 = { paths3: [lorenz([1, 1, 1], 4000), lorenz([1.001, 1, 1], 4000)], k: 300 };
      return choiceQ('Two points start on the butterfly only 0.001 apart. Much later, where are they?', ['Far apart, but both still on the butterfly', 'Still right together', 'Both stopped in the middle', 'Flown away to infinity'], 0, {
        setup: async function () { VM.setScene(lorenzScene(sl3)); },
        explain: async function () { await VM.tween(6000, function (k) { sl3.k = Math.floor(VM.lerp(300, 3999, k)); }, VM.ease.lin); await VM.say('They split apart but stay on the wings: the butterfly effect.'); } });
    }
  });
})();
