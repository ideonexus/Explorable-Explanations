/* Visual Math — the Trigonometry tab.
 * Pythagorean Theorem, Similar Triangles & Ratios, Unit Circle & Radians,
 * one section for each of the six functions (from Dad's Sketchpad trace
 * sketches: the segment that IS the function, the wheel that unrolls the
 * angle, period, range, asymptotes, connections), All Six on One Circle,
 * and Identities as Pictures.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt, h = VM.h, PI = Math.PI;
  var D = VM.draw2, toggle = VM.toggleBtn, choiceQ = VM.choiceQ, shuffled = VM.shuffled, segBtns = VM.segBtns;
  var path = D.path, seg = D.seg, line = D.line, circle = D.circle, dot = D.dot, label = D.label, arrow = D.arrow, arc = D.arc;
  var GREEN = '#2b8a3e', ORANGE = '#e8590c', PURPLE = '#7048e8', PINK = '#c2255c', NAVY = '#1c3d8f', GOLD = '#b08900';
  var CIRC = '#2f9e44';
  function rad(d) { return d * PI / 180; }
  function deg(r) { return r * 180 / PI; }
  function X(sc, x) { return sc.cam.sx(x); }
  function Y(sc, y) { return sc.cam.sy(y); }
  function poly(ctx, sc, pts, fill, stroke, width) {
    ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(X(sc, p[0]), Y(sc, p[1])); else ctx.moveTo(X(sc, p[0]), Y(sc, p[1])); }); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || 2; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function text(ctx, sc, p, t, o) {
    o = o || {}; ctx.save(); ctx.font = VM.font(o.size || 16, o.weight || 800); ctx.fillStyle = o.color || C.ink;
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
    if (o.halo !== false) { ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,253,249,0.9)'; ctx.strokeText(t, X(sc, p[0]) + (o.dx || 0), Y(sc, p[1]) + (o.dy || 0)); }
    ctx.fillText(t, X(sc, p[0]) + (o.dx || 0), Y(sc, p[1]) + (o.dy || 0)); ctx.restore();
  }
  /** A small square in the corner at P between directions u and v (unit vectors). */
  function rightMark(ctx, sc, P, u, v, s, color) {
    s = s || 0.12;
    path(ctx, sc, [[P[0] + u[0] * s, P[1] + u[1] * s], [P[0] + u[0] * s + v[0] * s, P[1] + u[1] * s + v[1] * s], [P[0] + v[0] * s, P[1] + v[1] * s]], { color: color || C.muted, width: 1.8 });
  }
  function unit(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; }

  // ---------------------------------------------------------------- the six functions
  var FN = {
    sin: { id: 'sin', name: 'sine', color: '#c92a2a', f: Math.sin, recip: 'csc', co: 'cos', period: 2 * PI },
    cos: { id: 'cos', name: 'cosine', color: '#1c7ed6', f: Math.cos, recip: 'sec', co: 'sin', period: 2 * PI },
    tan: { id: 'tan', name: 'tangent', color: '#2b8a3e', f: function (t) { var c = Math.cos(t); return Math.abs(c) < 1e-12 ? Infinity : Math.sin(t) / c; }, recip: 'cot', co: 'cot', period: PI },
    csc: { id: 'csc', name: 'cosecant', color: '#e8590c', f: function (t) { var s = Math.sin(t); return Math.abs(s) < 1e-12 ? Infinity : 1 / s; }, recip: 'sin', co: 'sec', period: 2 * PI },
    sec: { id: 'sec', name: 'secant', color: '#7048e8', f: function (t) { var c = Math.cos(t); return Math.abs(c) < 1e-12 ? Infinity : 1 / c; }, recip: 'cos', co: 'csc', period: 2 * PI },
    cot: { id: 'cot', name: 'cotangent', color: '#0c8599', f: function (t) { var s = Math.sin(t); return Math.abs(s) < 1e-12 ? Infinity : Math.cos(t) / s; }, recip: 'tan', co: 'tan', period: PI }
  };
  var ORDER = ['sin', 'cos', 'tan', 'csc', 'sec', 'cot'];
  VM.TRIG = FN;
  /** Round to a whole degree when we are within a hair of one (so 30° is exactly 30°). */
  function cleanT(t) { var d = deg(t), r = Math.round(d); return Math.abs(d - r) < 1e-7 ? rad(r) : t; }
  /** Exact value of a function at an angle in whole degrees, as text ("√3/2", "undefined"); null if not special. */
  var EXACT = [[0, '0'], [0.5, '½'], [Math.SQRT1_2, '√2/2'], [Math.sqrt(3) / 2, '√3/2'], [1, '1'], [1 / Math.sqrt(3), '√3/3'], [Math.sqrt(3), '√3'], [Math.SQRT2, '√2'], [2, '2'], [2 / Math.sqrt(3), '2√3/3']];
  function exactText(v) {
    if (!isFinite(v)) return 'not defined';
    var a = Math.abs(v);
    for (var i = 0; i < EXACT.length; i++) if (Math.abs(a - EXACT[i][0]) < 1e-9) return (v < 0 && a > 1e-9 ? '−' : '') + EXACT[i][1];
    return null;
  }
  VM.trigExact = function (fn, d) { var t = rad(d), v = FN[fn].f(t); if (Math.abs(v) > 1e12) v = Infinity; return exactText(VM.roundTo(v, 12)); };
  function valText(v) {
    if (!isFinite(v) || Math.abs(v) > 1e9) return 'not defined';
    var e = exactText(VM.roundTo(v, 12));
    return e ? (e.indexOf('√') >= 0 ? e + ' ≈ ' + VM.sig(v, 3) : e) : VM.sig(v, 3);
  }
  /** Angles as π fractions: π/6, 2π/3 … (or decimals). */
  function piText(t) {
    if (Math.abs(t) < 1e-9) return '0';
    var k = t / PI;
    for (var den = 1; den <= 12; den++) {
      var num = Math.round(k * den);
      if (Math.abs(k * den - num) < 1e-7 && [1, 2, 3, 4, 6, 12].indexOf(den) >= 0) {
        var g = gcd(Math.abs(num), den); num /= g; var dd = den / g;
        var top = (num === 1 ? '' : num === -1 ? '−' : fmt(num)) + 'π';
        return dd === 1 ? top : top + '/' + dd;
      }
    }
    return VM.sig(t, 3);
  }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  VM.piText = piText;
  function angleText(t) { var d = deg(t); return (Math.abs(d - Math.round(d)) < 1e-6 ? fmt(Math.round(d)) : VM.sig(d, 3)) + '° = ' + piText(t) + (piText(t).indexOf('π') >= 0 ? '' : ' radians'); }

  // ---------------------------------------------------------------- TrigScene: circle on the left, θ-graph on the right
  // θ is drawn at x = X0 + θ (one unit across = one radian), so the arc you turn is the
  // distance you move along the graph. In "unroll" mode the wheel slides along with it.
  var X0 = 1.8;
  function TrigScene(opts) {
    opts = opts || {};
    VM.Paper.call(this, { home: opts.home || [-1.75, X0 + 4 * PI + 0.4, -3.1, 3.1], grid: false });
    this.graphAxes = opts.graph !== false;
  }
  TrigScene.prototype = Object.create(VM.Paper.prototype);
  TrigScene.prototype.drag = function (hd, px, py) { if (hd.onDrag) hd.onDrag(this.cam.wx(px), this.cam.wy(py)); else VM.Paper.prototype.drag.call(this, hd, px, py); };
  VM.TrigScene = TrigScene;
  /** θ-axis with π marks, y-axis numbers, light grid. */
  function graphAxes(ctx, sc, o) {
    o = o || {};
    var x1 = X0 + (o.turns || 2) * 2 * PI + 0.25, yl = o.ylim || 3;
    ctx.save();
    ctx.strokeStyle = 'rgba(29,36,51,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var k = 1; X0 + k * PI / 2 <= x1; k++) { ctx.moveTo(X(sc, X0 + k * PI / 2), Y(sc, -yl)); ctx.lineTo(X(sc, X0 + k * PI / 2), Y(sc, yl)); }
    for (var y = -yl; y <= yl; y++) { if (!y) continue; ctx.moveTo(X(sc, X0), Y(sc, y)); ctx.lineTo(X(sc, x1), Y(sc, y)); }
    ctx.stroke();
    ctx.restore();
    arrow(ctx, sc, [X0 - 0.1, 0], [x1 + 0.2, 0], { color: C.axis, width: 2.2, head: 11 });
    seg(ctx, sc, [X0, -yl], [X0, yl], { color: C.axis, width: 2.2 });
    ctx.save(); ctx.font = VM.font(13, 750); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (k = 1; X0 + k * PI / 2 <= x1; k++) {
      var px = X(sc, X0 + k * PI / 2), py = Y(sc, 0) + 6;
      ctx.fillStyle = 'rgba(112,72,232,0.9)'; ctx.fillText(piText(k * PI / 2), px, py);
      ctx.fillStyle = C.muted; ctx.font = VM.font(11, 650); ctx.fillText(fmt(90 * k) + '°', px, py + 15); ctx.font = VM.font(13, 750);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.muted;
    for (y = -yl; y <= yl; y++) if (y) ctx.fillText(fmt(y), X(sc, X0) - 6, Y(sc, y));
    ctx.font = VM.font(15, 800); ctx.fillStyle = C.axis; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('θ', X(sc, x1 + 0.2) - 2, Y(sc, 0) - 6);
    ctx.restore();
  }
  /** Where things are on the circle (center c) for angle t. Infinite points are null. */
  function geo(t, c) {
    c = c || [0, 0];
    var co = Math.cos(t), si = Math.sin(t), ok = function (v) { return Math.abs(v) < 1e-9 ? null : v; };
    var cc = ok(co), ss = ok(si);
    return {
      c: c, A: [c[0] + co, c[1] + si], Xf: [c[0] + co, c[1]], Yf: [c[0], c[1] + si], Cp: [c[0] + 1, c[1]], F: [c[0], c[1] + 1],
      Dp: cc == null ? null : [c[0] + 1, c[1] + si / co], E: ss == null ? null : [c[0] + co / si, c[1] + 1]
    };
  }
  VM.trigGeo = geo;
  /** The segment that IS the function: [from, to] (null if it runs off to infinity). */
  function segOf(fn, g) {
    switch (fn) {
      case 'sin': return [g.Xf, g.A];
      case 'cos': return [g.c, g.Xf];
      case 'tan': return g.Dp && [g.Cp, g.Dp];
      case 'sec': return g.Dp && [g.c, g.Dp];
      case 'csc': return g.E && [g.c, g.E];
      case 'cot': return g.E && [g.F, g.E];
    }
  }
  /** The graph of fn from θ = a to b at x = X0 + θ, broken at the asymptotes. */
  function graphPts(fn, a, b, lim) {
    var pts = [], f = FN[fn].f, n = Math.max(2, Math.ceil(Math.abs(b - a) / 0.01)), prev = null;
    lim = lim || 3.6;
    for (var i = 0; i <= n; i++) {
      var t = VM.lerp(a, b, i / n), v = f(t);
      if (!isFinite(v) || Math.abs(v) > lim * 3) { pts.push(null); prev = null; continue; }
      if (prev != null && Math.abs(v - prev) > lim) pts.push(null);
      pts.push([X0 + t, v]); prev = v;
    }
    return pts;
  }
  function clampPt(p, L) { L = L || 40; return [VM.clamp(p[0], -L, L), VM.clamp(p[1], -L, L)]; }

  /**
   * The painter for the function sections and "All six".
   * st: {t, show: {sin: true, …}, roll, graph, full, stand, arc, quad, tri, ghost: [fn], key, from}
   */
  function trigPaint(st) {
    return function (ctx, w, hh, sc) {
      var t = st.t, shown = ORDER.filter(function (k) { return st.show[k]; });
      var c = st.roll ? [X0 + t, 0] : [0, 0], g = geo(t, c);
      if (st.graph !== false) graphAxes(ctx, sc, { turns: st.turns || 2 });
      // quadrant shading (signs)
      if (st.quad) {
        var qc = ['rgba(43,138,62,0.10)', 'rgba(232,89,12,0.10)', 'rgba(28,126,214,0.10)', 'rgba(112,72,232,0.10)'];
        for (var q = 0; q < 4; q++) D.sector(ctx, sc, c, 1.25, q * PI / 2, (q + 1) * PI / 2, qc[q]);
      }
      // full faint graphs, partner ghosts
      if (st.graph !== false) (st.ghost || []).forEach(function (k) { path(ctx, sc, graphPts(k, 0, (st.turns || 2) * 2 * PI), { color: FN[k].color, width: 2.5, dash: [7, 6], alpha: 0.6 }); });
      if (st.graph !== false) shown.forEach(function (k) {
        if (st.full) path(ctx, sc, graphPts(k, 0, (st.turns || 2) * 2 * PI), { color: FN[k].color, width: 2, alpha: 0.25 });
        path(ctx, sc, graphPts(k, st.from || 0, t), { color: FN[k].color, width: 4 });
      });
      // asymptote lines for the shown functions
      if (st.graph !== false && st.asym) shown.forEach(function (k) {
        var off = k === 'tan' || k === 'sec' ? PI / 2 : 0;
        if (k === 'sin' || k === 'cos') return;
        for (var a = off; a <= (st.turns || 2) * 2 * PI + 1e-9; a += PI) seg(ctx, sc, [X0 + a, -3], [X0 + a, 3], { color: FN[k].color, width: 1.6, dash: [4, 6], alpha: 0.7 });
      });
      // the circle with its axes
      seg(ctx, sc, [c[0] - 1.35, c[1]], [c[0] + 1.35, c[1]], { color: C.axis, width: 1.6 });
      seg(ctx, sc, [c[0], c[1] - 1.35], [c[0], c[1] + 1.35], { color: C.axis, width: 1.6 });
      circle(ctx, sc, c, 1, { color: CIRC, width: 3, fill: 'rgba(47,158,68,0.05)' });
      if (st.tri) similarTris(ctx, sc, g, st.tri);
      var needTanLine = st.show.tan || st.show.sec, needTopLine = st.show.csc || st.show.cot;
      if (needTanLine) seg(ctx, sc, [c[0] + 1, c[1] - 3.2], [c[0] + 1, c[1] + 3.2], { color: 'rgba(43,138,62,0.45)', width: 2 });
      if (needTopLine) seg(ctx, sc, [c[0] - 3.2, c[1] + 1], [c[0] + 3.2, c[1] + 1], { color: 'rgba(12,133,153,0.45)', width: 2 });
      // the angle: arc on the wheel; unrolled along the axis in roll mode
      if (st.arc !== false) {
        arc(ctx, sc, c, 1, 0, t, { color: ORANGE, width: 5, alpha: 0.85 });
        arc(ctx, sc, c, 0.25, 0, t, { color: ORANGE, width: 2.5 });
        if (st.roll && st.graph !== false) seg(ctx, sc, [X0, 0], [X0 + t, 0], { color: ORANGE, width: 5, alpha: 0.6 });
      }
      // the beam: from the center through A (and beyond) when a tangent-line function is shown
      if (needTanLine || needTopLine) {
        var far = [];
        if (st.show.sec || st.show.tan) { if (g.Dp) far.push(g.Dp); }
        if (st.show.csc || st.show.cot) { if (g.E) far.push(g.E); }
        far.forEach(function (p) { seg(ctx, sc, c, clampPt(p), { color: 'rgba(29,36,51,0.35)', width: 1.5, dash: [5, 5] }); });
      }
      seg(ctx, sc, c, g.A, { color: NAVY, width: 2.5 });
      // the six segments
      shown.forEach(function (k) {
        var s = segOf(k, g); if (!s) return;
        var a = clampPt(s[0]), b = clampPt(s[1]);
        seg(ctx, sc, a, b, { color: st.mono || FN[k].color, width: st.focus === k ? 7 : 5.5 });
        if (st.names !== false) { var m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nrm = unit(a, b); text(ctx, sc, m, k, { color: FN[k].color, size: 14, dx: -nrm[1] * 16, dy: -nrm[0] * 16 }); }
        if (k === 'tan' || k === 'sec') dot(ctx, sc, b, { color: FN[k].color, r: 5 });
        if (k === 'csc' || k === 'cot') dot(ctx, sc, b, { color: FN[k].color, r: 5 });
      });
      // stand each value up at the graph column and carry it over
      if (st.graph !== false && st.stand !== false) shown.forEach(function (k) { standUp(ctx, sc, k, t, g, st); });
      dot(ctx, sc, c, { color: C.ink, r: 4, stroke: false });
      if (st.key !== false) {
        var lg = [{ text: 'θ = ' + angleText(cleanT(t)), color: ORANGE }];
        shown.forEach(function (k) { lg.push({ text: k + ' θ = ' + (st.hide ? '?' : valText(FN[k].f(cleanT(t)))) + (st.graph !== false ? '      graph: y = ' + k + ' θ' : ''), color: FN[k].color }); });
        if (st.graph !== false) (st.ghost || []).forEach(function (k) { lg.push({ text: 'y = ' + k + ' θ (dashed)', color: FN[k].color }); });
        if (st.extraKey) lg = lg.concat(st.extraKey());
        VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
      }
      if (sc.angleHandle) { sc.angleHandle.x = g.A[0]; sc.angleHandle.y = g.A[1]; }
    };
  }
  /** Carry the value of fn over to the graph: straight across for sin and tan; swing it upright first for the others. */
  function standUp(ctx, sc, k, t, g, st) {
    var v = FN[k].f(t); if (!isFinite(v) || Math.abs(v) > 3.5) return;
    var gx = X0 + t, col = FN[k].color, c = g.c, tip;
    if (k === 'sin') tip = g.A;
    else if (k === 'tan') tip = g.Dp;
    else if (k === 'cot') {
      // swing F→E up about F, then slide it down to stand on the center line
      var E = g.E; if (!E) return;
      var top = [g.F[0], g.F[1] + v];
      arc(ctx, sc, g.F, Math.abs(v), v >= 0 ? 0 : PI, v >= 0 ? PI / 2 : 3 * PI / 2, { color: col, width: 1.6, dash: [4, 5], alpha: 0.8 });
      seg(ctx, sc, g.F, top, { color: col, width: 2, alpha: 0.35 });
      arrow(ctx, sc, top, [c[0], c[1] + v], { color: col, width: 1.6, dash: [4, 5], alpha: 0.7, head: 9 });
      seg(ctx, sc, c, [c[0], c[1] + v], { color: col, width: 3, alpha: 0.8 });
      tip = [c[0], c[1] + v];
    } else {
      // cos, sec, csc: swing about the center until it stands straight up (or down)
      var s = segOf(k, g); if (!s) return;
      var a0 = Math.atan2(s[1][1] - c[1], s[1][0] - c[0]), r = Math.abs(v), a1 = v >= 0 ? PI / 2 : -PI / 2;
      var da = a1 - a0; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
      if (r > 1e-6) arc(ctx, sc, c, r, a0, a0 + da, { color: col, width: 1.8, dash: [4, 5], alpha: 0.8 });
      seg(ctx, sc, c, [c[0], c[1] + v], { color: col, width: 3, alpha: 0.8 });
      tip = [c[0], c[1] + v];
    }
    if (Math.abs(tip[0] - gx) > 1e-6) seg(ctx, sc, tip, [gx, v], { color: col, width: 1.6, dash: [6, 5], alpha: 0.8 });
    if (st.roll) seg(ctx, sc, [gx, 0], [gx, v], { color: col, width: 3, alpha: 0.5 });
    dot(ctx, sc, [gx, v], { color: col, r: 6 });
  }
  /** The three similar right triangles of the unit circle: OXA (cos, sin, 1), OCD (1, tan, sec), OFE (cot, 1, csc). */
  function similarTris(ctx, sc, g, which) {
    var c = g.c;
    if (which.oxa) poly(ctx, sc, [c, g.Xf, g.A], 'rgba(201,42,42,0.13)', 'rgba(201,42,42,0.6)', 1.5);
    if (which.ocd && g.Dp && Math.abs(g.Dp[1]) < 30) poly(ctx, sc, [c, g.Cp, g.Dp], 'rgba(112,72,232,0.10)', 'rgba(112,72,232,0.6)', 1.5);
    if (which.ofe && g.E && Math.abs(g.E[0]) < 30) poly(ctx, sc, [c, g.F, g.E], 'rgba(232,89,12,0.10)', 'rgba(232,89,12,0.6)', 1.5);
  }

  /** A draggable handle on the circle that sets st.t (keeps turning past 360°). */
  function angleHandle(sc, st, onChange) {
    var hd = sc.handle(1, 0, { color: NAVY });
    hd.onDrag = function (x, y) {
      var c = st.roll ? [X0 + st.t, 0] : [0, 0], a = Math.atan2(y - c[1], x - c[0]);
      var d = a - st.t; d = d - 2 * PI * Math.round(d / (2 * PI));
      var nt = st.t + d, step = rad(VM.settings.real ? 1 : 5);
      nt = Math.round(nt / step) * step;
      st.t = VM.clamp(nt, 0, (st.turns || 2) * 2 * PI);
      if (onChange) onChange(st.t);
      VM.requestDraw();
    };
    sc.angleHandle = hd;
    return hd;
  }
  /** Angle slider in degrees plus quick-pick chips. */
  function angleControls(st, onChange, o) {
    o = o || {};
    var max = o.max || 720;
    var S = VM.slider({ name: 'angle θ (°)', value: Math.round(deg(st.t)), min: o.min || 0, max: max, step: 1, onInput: function (v) { st.t = rad(v); if (onChange) onChange(); VM.requestDraw(); } });
    var row = h('span', { class: 'row' }, S.el);
    (o.chips || [0, 30, 45, 60, 90, 120, 180, 270, 360]).forEach(function (d) {
      row.appendChild(h('button', { class: 'chip', type: 'button', text: d + '°', onclick: function () { st.t = rad(d); S.set(d, true); if (onChange) onChange(); VM.requestDraw(); } }));
    });
    return { el: row, sync: function () { S.set(Math.round(deg(st.t)), true); }, slider: S };
  }
  async function turn(st, from, to, dur) { await VM.tween(dur || 4000, function (k) { st.t = VM.lerp(from, to, k); }, VM.ease.lin); st.t = to; }

  // ================================================================ the six function sections
  var INFO = {
    sin: { what: 'the height of the point', seg: 'the red line from the x-axis straight up to the point', range: 'from −1 to 1', zeros: '0°, 180°, 360°', breaks: null,
      peak: 'It is biggest, 1, at 90° (the top) and smallest, −1, at 270° (the bottom).',
      links: ['csc θ = 1 / sin θ  (its reciprocal partner)', 'sin θ = cos(90° − θ)  (its co-function)', 'tan θ = sin θ / cos θ'] },
    cos: { what: 'how far across the point is', seg: 'the blue line along the x-axis, from the center to right under the point', range: 'from −1 to 1', zeros: '90°, 270°', breaks: null,
      peak: 'It is biggest, 1, at 0° (all the way right) and smallest, −1, at 180° (all the way left).',
      links: ['sec θ = 1 / cos θ  (its reciprocal partner)', 'cos θ = sin(90° − θ)  (the "co" in cosine)', 'cos(−θ) = cos θ  (a mirror image)'] },
    tan: { what: 'how high the beam reaches on the line touching the circle at (1, 0)', seg: 'the green piece of that touching line, from (1, 0) up to where the beam hits it', range: 'every number', zeros: '0°, 180°, 360°', breaks: '90°, 270°',
      peak: 'It has no biggest value: near 90° the beam is almost parallel to the line and hits it higher and higher.',
      links: ['tan θ = sin θ / cos θ  (the triangles are the same shape)', 'cot θ = 1 / tan θ  (its reciprocal partner)', 'tan θ = cot(90° − θ)'] },
    csc: { what: 'how long the beam is when it reaches the line along the top of the circle', seg: 'the orange beam from the center to the line across the top', range: '1 and up, or −1 and down', zeros: null, breaks: '0°, 180°, 360°',
      peak: 'It is never between −1 and 1: the beam to the top line is always at least as long as the radius.',
      links: ['csc θ = 1 / sin θ  (its reciprocal partner)', 'csc θ = sec(90° − θ)', '1 + cot²θ = csc²θ'] },
    sec: { what: 'how long the beam is when it reaches the line touching the circle at (1, 0)', seg: 'the purple beam from the center to the touching line on the right', range: '1 and up, or −1 and down', zeros: null, breaks: '90°, 270°',
      peak: 'It is never between −1 and 1: the beam is always at least as long as the radius.',
      links: ['sec θ = 1 / cos θ  (its reciprocal partner)', '1 + tan²θ = sec²θ', 'sec θ = csc(90° − θ)'] },
    cot: { what: 'how far across the beam reaches on the line along the top', seg: 'the teal piece of the top line, from (0, 1) over to where the beam hits it', range: 'every number', zeros: '90°, 270°', breaks: '0°, 180°, 360°',
      peak: 'It has no biggest value: near 0° the beam is almost flat and hits the top line far, far away.',
      links: ['cot θ = cos θ / sin θ = 1 / tan θ', 'cot θ = tan(90° − θ)', '1 + cot²θ = csc²θ'] }
  };
  var ICONS = { sin: '∿', cos: '∽', tan: '⟋', csc: '⌒', sec: '⟍', cot: '⟓' };
  var TITLES = { sin: 'Sine', cos: 'Cosine', tan: 'Tangent', csc: 'Cosecant', sec: 'Secant', cot: 'Cotangent' };
  function periodText(k) { return FN[k].period === PI ? '180° (π)' : '360° (2π)'; }
  function infoLine(k) {
    var I = INFO[k];
    return 'Repeats every ' + periodText(k) + '  ·  values: ' + I.range + (I.zeros ? '  ·  zero at ' + I.zeros + ' …' : '') + (I.breaks ? '  ·  breaks (asymptotes) at ' + I.breaks + ' …' : '');
  }
  function fnState(k, o) { var st = { t: rad(60), show: {}, roll: false, turns: 2, focus: k, asym: !!INFO[k].breaks }; st.show[k] = true; return Object.assign(st, o || {}); }
  function fnScene(sc, st, onChange) { sc.handles = []; sc.angleHandle = null; sc.paint = trigPaint(st); angleHandle(sc, st, onChange); VM.requestDraw(); }
  var SPECIAL = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];

  function makeFnTopic(k) {
    var F = FN[k], I = INFO[k], name = F.name, Name = TITLES[k];
    var partner = F.recip, co = F.co;
    VM.topics.push({
      id: k, world: 'trig', title: Name, icon: ICONS[k],
      makeScene: function () { return new TrigScene(); },
      explore: function (sc, panel) {
        var st = fnState(k);
        var ctl = angleControls(st, function () { st.from = Math.min(st.from || 0, st.t); });
        fnScene(sc, st, function () { ctl.sync(); });
        var play = h('button', { class: 'btn primary', type: 'button', text: 'Turn ▶', onclick: function () {
          VM.newRun(); st.from = 0; VM.guard(async function () { await VM.tween(9000, function (q) { st.t = 4 * PI * q; ctl.sync(); }, VM.ease.lin); });
        } });
        panel.appendChild(h('div', { class: 'row' }, ctl.el, play));
        var opts = h('div', { class: 'row' },
          toggle('Unroll the wheel (Dad’s trace)', false, function (on) { st.roll = on; VM.requestDraw(); }),
          toggle('Whole graph', false, function (on) { st.full = on; VM.requestDraw(); }),
          toggle('Partner: ' + partner + ' = 1/' + k, false, function (on) { setGhost(partner, on); }),
          toggle('Co-function: ' + co, false, function (on) { setGhost(co, on); }));
        if (I.breaks) opts.appendChild(toggle('Asymptotes', true, function (on) { st.asym = on; VM.requestDraw(); }));
        if (k === 'tan' || k === 'cot' || k === 'sec' || k === 'csc') opts.appendChild(toggle('Show sin and cos too', false, function (on) { st.show.sin = st.show.cos = on; VM.requestDraw(); }));
        panel.appendChild(opts);
        function setGhost(g, on) { st.ghost = (st.ghost || []).filter(function (x) { return x !== g; }); if (on) st.ghost.push(g); VM.requestDraw(); }
        panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'kid', text: Name + ' of θ is ' + I.what + '.  ' + infoLine(k) })));
        panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'kid', text: 'Connections:  ' + I.links.join('   ·   ') })));
      },
      chapters: fnChapters(k),
      question: function (level, sc) { return fnQuestion(k, level, sc); }
    });
  }
  function fnChapters(k) {
    var F = FN[k], I = INFO[k], name = F.name, Name = TITLES[k];
    return [
      { title: 'The segment that is ' + name, run: async function (sc) {
        var st = fnState(k, { t: 0, graph: false, stand: false });
        fnScene(sc, st); sc.homeBox = [-3.2, 3.6, -2.3, 2.6]; sc.home(false);
        await VM.say('A circle with radius 1. A point goes around it, turning by the angle θ, shown in orange.');
        if (k === 'tan' || k === 'sec') await VM.say('Here is a line that just touches the circle on the right side, at the point (1, 0). A line that touches a circle is called a tangent line, and that is where the name tangent comes from.');
        if (k === 'csc' || k === 'cot') await VM.say('Here is a line that just touches the circle along the top, at the point (0, 1).');
        await turn(st, 0, rad(60), 2500);
        await VM.say(Name + ' of θ is ' + I.what + ': ' + I.seg + '.');
        var v = VM.trigExact(k, 60);
        await VM.say('At 60 degrees, ' + name + ' is ' + (v.indexOf('√') >= 0 ? v + ', about ' + VM.sig(F.f(rad(60)), 3) : v) + '.');
        await turn(st, rad(60), rad(135), 3000);
        await VM.say('Keep turning, and the ' + name + ' changes.' + (k === 'sin' || k === 'cos' ? '' : ' Watch it stretch and flip.'));
        await turn(st, rad(135), rad(360), 5000);
      } },
      { title: 'Unroll the wheel: the ' + name + ' graph', run: async function (sc) {
        var st = fnState(k, { t: 0, roll: true });
        fnScene(sc, st); sc.home(false);
        await VM.say('This is how Dad drew it. The wheel slides along by exactly the distance the point travels around it, so the orange arc unrolls along the ground.');
        await VM.say('At every spot we stand the ' + name + ' up straight and mark its height.');
        await turn(st, 0, 2 * PI, 8000);
        await VM.say('One full turn is 2π, about 6.28 radii. ' + (F.period === PI ? 'But the ' + name + ' graph already repeated after half a turn, π.' : 'Then the ' + name + ' graph starts over.'));
        await turn(st, 2 * PI, 4 * PI, 7000);
        await VM.say('The graph of y = ' + k + ' θ repeats every ' + periodText(k).replace('(', '').replace(')', ', ') + 'forever.');
      } },
      { title: I.breaks ? 'Where it breaks' : 'Highest, lowest and zero', run: async function (sc) {
        var st = fnState(k, { t: 0, full: true, asym: !!I.breaks });
        fnScene(sc, st); sc.home(false);
        await VM.say(I.peak);
        if (I.zeros) await VM.say(Name + ' is zero at ' + I.zeros + ', and so on.');
        if (I.breaks) {
          var b = k === 'tan' || k === 'sec' ? 90 : 180;
          await turn(st, 0, rad(b - 1), 5000);
          await VM.say('Close to ' + b + ' degrees the beam ' + (k === 'tan' || k === 'sec' ? 'is almost straight up, nearly parallel to the touching line.' : 'is almost flat, nearly parallel to the top line.'));
          await VM.say('At exactly ' + b + ' degrees they never meet, so ' + name + ' is undefined there. The dashed line is called an asymptote: the graph gets closer and closer to it but never touches.');
          await turn(st, rad(b - 1), rad(b + 1), 1500);
          await VM.say('Just past it, the value jumps to the other side.');
          await turn(st, rad(b + 1), 2 * PI, 5000);
        } else {
          await turn(st, 0, 2 * PI, 7000);
          await VM.say('So its values stay ' + I.range + '. Never more than 1, because no point on the circle is farther than 1 from the middle.');
        }
      } },
      { title: 'Connections', run: async function (sc) {
        var st = fnState(k, { t: 0, full: true, asym: false, ghost: [F.recip] });
        fnScene(sc, st); sc.home(false);
        await VM.say('The dashed graph is ' + FN[F.recip].name + ', the partner of ' + name + '. Each is 1 divided by the other: ' + I.links[0].replace(/ {2}\(.*\)$/, '') + '.');
        await turn(st, 0, 2 * PI, 6000);
        await VM.say('Where one is 1 or −1, so is the other: they touch. Where one is zero, the other one breaks.');
        st.ghost = [F.co]; st.t = 0;
        await VM.say('Now the co-function, ' + FN[F.co].name + '. The "co" means complement: ' + (k === 'sin' || k === 'cos' ? 'cos θ = sin(90° − θ). Turning 90 degrees less, or a quarter turn the other way, gives the other function.' : I.links[{ tan: 2, cot: 1, sec: 2, csc: 1 }[k]] + '.'));
        await turn(st, 0, 2 * PI, 6000);
        await VM.say('All six are tied together like this. The section All Six on One Circle shows them at once.');
      } }
    ];
  }
  function fnQuestion(k, level, sc) {
    var F = FN[k], I = INFO[k], name = F.name;
    var st = fnState(k, { hide: true, graph: false, stand: false });
    var setup = function (o) { return async function () { Object.assign(st, o || {}); fnScene(sc, st); sc.homeBox = st.graph === false ? [-3.2, 3.6, -2.3, 2.6] : [-1.75, X0 + 4 * PI + 0.4, -3.1, 3.1]; sc.home(false); }; };
    var reveal = function (say) { return async function () { st.hide = false; VM.requestDraw(); await VM.say(say); }; };
    if (level <= 1) {
      var d = VM.pick([0, 90, 180, 270]), right = VM.trigExact(k, d);
      st.t = rad(d);
      var opts = ['0', '1', '−1', 'not defined'];
      return choiceQ('What is ' + k + ' ' + d + '°?', opts, opts.indexOf(right), { setup: setup(),
        explain: reveal(right === 'not defined' ? 'At ' + d + ' degrees the beam never reaches the line: ' + name + ' is not defined there (we say undefined).' : 'At ' + d + ' degrees, ' + name + ' is ' + right + '.') });
    }
    if (level === 2) {
      var d2 = VM.pick([30, 45, 60]), r2 = VM.trigExact(k, d2);
      st.t = rad(d2);
      var pool = ['½', '√2/2', '√3/2', '√3/3', '√3', '1', '2', '√2', '2√3/3'].filter(function (x) { return x !== r2; });
      var sh = shuffled(r2, VM.shuffle(pool).slice(0, 3));
      return choiceQ('What is ' + k + ' ' + d2 + '°?', sh.options, sh.right, { setup: setup(),
        explain: reveal(k + ' ' + d2 + '° = ' + r2 + ', about ' + VM.sig(F.f(rad(d2)), 3) + '.') });
    }
    if (level === 3) {
      var d3 = VM.pick([120, 135, 150, 210, 225, 240, 300, 315, 330]), v3 = F.f(rad(d3)), pos = v3 > 0;
      st.t = rad(d3);
      return choiceQ('At ' + d3 + '°, is ' + k + ' θ positive or negative?', ['positive', 'negative'], pos ? 0 : 1, { setup: setup(),
        explain: reveal(Math.floor(d3 / 90) + 1 === 2 ? 'In the second quarter the point is up and to the left.' + ' So ' + k + ' is ' + (pos ? 'positive.' : 'negative.') : Math.floor(d3 / 90) + 1 === 3 ? 'In the third quarter the point is down and to the left. So ' + k + ' is ' + (pos ? 'positive.' : 'negative.') : 'In the fourth quarter the point is down and to the right. So ' + k + ' is ' + (pos ? 'positive.' : 'negative.')) });
    }
    if (level === 4) {
      if (Math.random() < 0.5) {
        var po = ['every 360° (2π)', 'every 180° (π)', 'every 90° (π/2)', 'never'];
        return choiceQ('How often does the graph of y = ' + k + ' θ repeat?', po, F.period === PI ? 1 : 0, { setup: setup({ graph: true, full: true, t: 4 * PI, asym: !!I.breaks }),
          explain: reveal('It repeats every ' + periodText(k) + '.') });
      }
      var ro = ['from −1 to 1', 'every number', '1 and up, or −1 and down', 'only positive numbers'];
      return choiceQ('Which values does y = ' + k + ' θ take?', ro, ro.indexOf(I.range), { setup: setup({ graph: true, full: true, t: 4 * PI, asym: !!I.breaks }),
        explain: reveal(I.peak) });
    }
    var Q5 = {
      sin: [['csc θ = 2. What is sin θ?', 0.5, 'sin is 1 divided by csc: 1 ÷ 2 = 0.5.'], ['sin 30° = cos of what angle (in degrees)?', 60, 'sin θ = cos(90° − θ): 90 − 30 = 60.']],
      cos: [['cos θ = 0.25. What is sec θ?', 4, 'sec is 1 divided by cos: 1 ÷ 0.25 = 4.'], ['cos 20° = sin of what angle (in degrees)?', 70, 'cos θ = sin(90° − θ): 90 − 20 = 70.']],
      tan: [['sin θ = 0.6 and cos θ = 0.8. What is tan θ?', 0.75, 'tan = sin ÷ cos = 0.6 ÷ 0.8 = 0.75.'], ['tan θ = 4. What is cot θ?', 0.25, 'cot is 1 divided by tan: 1 ÷ 4 = 0.25.']],
      csc: [['sin θ = 0.2. What is csc θ?', 5, 'csc is 1 divided by sin: 1 ÷ 0.2 = 5.'], ['sin θ = 0.5. What is csc θ?', 2, '1 ÷ 0.5 = 2.']],
      sec: [['cos θ = 0.5. What is sec θ?', 2, 'sec is 1 divided by cos: 1 ÷ 0.5 = 2.'], ['tan θ = 0.75. What is sec θ? (Use 1 + tan² = sec².)', 1.25, '1 + 0.5625 = 1.5625, and its square root is 1.25.']],
      cot: [['tan θ = 0.5. What is cot θ?', 2, 'cot is 1 divided by tan: 1 ÷ 0.5 = 2.'], ['cos θ = 0.6 and sin θ = 0.8. What is cot θ?', 0.75, 'cot = cos ÷ sin = 0.6 ÷ 0.8 = 0.75.']]
    }[k];
    var pick = VM.pick(Q5);
    var q = VM.numericQuestion(pick[0], pick[1], { neg: false });
    q.setup = setup({ t: rad(VM.pick([25, 35, 50])), ghost: [F.recip], graph: false });
    q.explain = reveal(pick[2]);
    return q;
  }

  // ================================================================ topic: Pythagorean Theorem
  var SQC = { a: 'rgba(232,89,12,0.22)', b: 'rgba(28,126,214,0.22)', c: 'rgba(112,72,232,0.22)' };
  var SQL = { a: ORANGE, b: '#1c7ed6', c: PURPLE };
  /** Unit grid inside a square given by corner P and side vectors u, v (length L). */
  function sqGrid(ctx, sc, P, u, v, L) {
    var n = Math.floor(L + 1e-9);
    for (var i = 1; i <= n; i++) {
      if (i < L - 1e-9) {
        seg(ctx, sc, [P[0] + u[0] * i, P[1] + u[1] * i], [P[0] + u[0] * i + v[0] * L, P[1] + u[1] * i + v[1] * L], { color: 'rgba(29,36,51,0.18)', width: 1 });
        seg(ctx, sc, [P[0] + v[0] * i, P[1] + v[1] * i], [P[0] + v[0] * i + u[0] * L, P[1] + v[1] * i + u[1] * L], { color: 'rgba(29,36,51,0.18)', width: 1 });
      }
    }
  }
  function squaresPaint(ctx, sc, st) {
    var a = st.a, b = st.b, c = Math.hypot(a, b), O = [0, 0], B = [a, 0], Cc = [0, b];
    var nrm = [b / c, a / c];
    var sqA = [O, B, [a, -a], [0, -a]], sqB = [O, [-b, 0], [-b, b], Cc], sqC = [B, [B[0] + nrm[0] * c, B[1] + nrm[1] * c], [Cc[0] + nrm[0] * c, Cc[1] + nrm[1] * c], Cc];
    if (st.squares !== false) {
      poly(ctx, sc, sqA, SQC.a, SQL.a, 2); poly(ctx, sc, sqB, SQC.b, SQL.b, 2); poly(ctx, sc, sqC, SQC.c, SQL.c, 2);
      if (st.grid !== false) { sqGrid(ctx, sc, O, [1, 0], [0, -1], a); sqGrid(ctx, sc, O, [0, 1], [-1, 0], b); sqGrid(ctx, sc, B, [-a / c, b / c], nrm, c); }
      var cen = function (q) { return [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; };
      text(ctx, sc, cen(sqA), 'a² = ' + VM.sig(a * a), { color: SQL.a, size: 17 });
      text(ctx, sc, cen(sqB), 'b² = ' + VM.sig(b * b), { color: SQL.b, size: 17 });
      text(ctx, sc, cen(sqC), 'c² = ' + VM.sig(c * c), { color: SQL.c, size: 17 });
    }
    poly(ctx, sc, [O, B, Cc], 'rgba(255,212,59,0.55)', C.ink, 3);
    rightMark(ctx, sc, O, [1, 0], [0, 1], Math.min(0.35, a / 4, b / 4));
    text(ctx, sc, [a / 2, 0], 'a = ' + VM.sig(a), { color: SQL.a, dy: st.squares === false ? 16 : -14, size: 15 });
    text(ctx, sc, [0, b * 0.38], 'b = ' + VM.sig(b), { color: SQL.b, dx: st.squares === false ? -34 : 32, size: 15 });
    var off = st.squares === false ? 0.35 : 0.3 * Math.min(1, c / 3);
    text(ctx, sc, [a / 2 + nrm[0] * off, b / 2 + nrm[1] * off], 'c = ' + VM.sig(c), { color: SQL.c, size: 15 });
  }
  /** Proof 1: one big square, four triangles moved around; what's left over is c², then a² + b². */
  function proof1(ctx, sc, st) {
    var a = st.a, b = st.b, s = a + b, k = VM.ease.inOut(VM.clamp(st.k || 0, 0, 1));
    poly(ctx, sc, [[0, 0], [s, 0], [s, s], [0, s]], 'rgba(112,72,232,0.20)', C.ink, 3);
    var T = [
      { p: [[0, 0], [a, 0], [0, b]], d: [0, a], col: 'rgba(232,89,12,0.75)' },
      { p: [[a, 0], [s, 0], [s, a]], d: [0, 0], col: 'rgba(43,138,62,0.75)' },
      { p: [[s, a], [s, s], [b, s]], d: [-b, 0], col: 'rgba(28,126,214,0.75)' },
      { p: [[b, s], [0, s], [0, b]], d: [a, -b], col: 'rgba(194,37,92,0.75)' }
    ];
    T.forEach(function (t) { poly(ctx, sc, t.p.map(function (q) { return [q[0] + t.d[0] * k, q[1] + t.d[1] * k]; }), t.col, '#fff', 2); });
    if (k < 0.05) text(ctx, sc, [s / 2, s / 2], 'c²', { color: PURPLE, size: 26 });
    if (k > 0.95) { text(ctx, sc, [a / 2, a / 2], 'a²', { color: PURPLE, size: 24 }); text(ctx, sc, [a + b / 2, a + b / 2], 'b²', { color: PURPLE, size: 24 }); }
    VM.drawLegend(ctx, [{ text: 'big square: side a + b = ' + VM.sig(s), color: C.ink }, { text: 'the same four triangles, moved', color: ORANGE },
      { text: k < 0.5 ? 'leftover: c² = ' + VM.sig(a * a + b * b) : 'leftover: a² + b² = ' + VM.sig(a * a) + ' + ' + VM.sig(b * b), color: PURPLE }], 12, 12);
  }
  /** Proof 2 (Bhaskara's chair): a² and b² side by side; cut off two triangles and swing them up into c². */
  function proof2(ctx, sc, st) {
    var p = Math.min(st.a, st.b), q = Math.max(st.a, st.b), k = VM.ease.inOut(VM.clamp(st.k || 0, 0, 1)), phi = k * PI / 2;
    var T1 = [0, p], T2 = [p + q, q], Q = [q, 0];
    function rot(P, c, a) { var x = P[0] - c[0], y = P[1] - c[1]; return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)]; }
    poly(ctx, sc, [T1, Q, T2, [p, q], [p, p]], 'rgba(112,72,232,0.22)', null);
    poly(ctx, sc, [[0, 0], Q, T1].map(function (P) { return rot(P, T1, phi); }), 'rgba(232,89,12,0.7)', '#fff', 2);
    poly(ctx, sc, [Q, [p + q, 0], T2].map(function (P) { return rot(P, T2, -phi); }), 'rgba(43,138,62,0.7)', '#fff', 2);
    if (k < 0.5) {
      poly(ctx, sc, [[0, 0], [p, 0], [p, p], [0, p]], null, SQL.a, 2.5); poly(ctx, sc, [[p, 0], [p + q, 0], [p + q, q], [p, q]], null, SQL.b, 2.5);
      seg(ctx, sc, T1, Q, { color: C.ink, width: 2, dash: [6, 5] }); seg(ctx, sc, Q, T2, { color: C.ink, width: 2, dash: [6, 5] });
      text(ctx, sc, [p / 2, p * 0.72], 'a²', { color: SQL.a, size: 22 }); text(ctx, sc, [p + q / 2, q * 0.72], 'b²', { color: SQL.b, size: 22 });
    }
    if (k > 0.95) { poly(ctx, sc, [T1, Q, T2, [p, p + q]], null, PURPLE, 3); text(ctx, sc, [(p + q) / 2, (p + q) / 2], 'c²', { color: PURPLE, size: 26 }); }
    dot(ctx, sc, T1, { color: C.ink, r: 4 }); dot(ctx, sc, T2, { color: C.ink, r: 4 });
    VM.drawLegend(ctx, [{ text: 'a² + b² = ' + VM.sig(p * p) + ' + ' + VM.sig(q * q) + ' = ' + VM.sig(p * p + q * q), color: C.ink }, { text: 'cut two triangles, swing them up', color: ORANGE }, { text: 'same pieces → c² = ' + VM.sig(p * p + q * q), color: PURPLE }], 12, 12);
  }
  function plainAxes(ctx, sc, box) {
    seg(ctx, sc, [box[0], 0], [box[1], 0], { color: C.axis, width: 2 }); seg(ctx, sc, [0, box[2]], [0, box[3]], { color: C.axis, width: 2 });
    ctx.save(); ctx.font = VM.font(12, 700); ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (var x = Math.ceil(box[0]); x <= box[1]; x++) if (x) ctx.fillText(fmt(x), X(sc, x), Y(sc, 0) + 4);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var y = Math.ceil(box[2]); y <= box[3]; y++) if (y) ctx.fillText(fmt(y), X(sc, 0) - 5, Y(sc, y));
    ctx.restore();
  }
  function distPaint(ctx, sc, st) {
    var P = [st.P.x, st.P.y], Q = [st.Q.x, st.Q.y], R = [Q[0], P[1]], dx = Q[0] - P[0], dy = Q[1] - P[1], d = Math.hypot(dx, dy);
    plainAxes(ctx, sc, [-7, 7, -5, 5]);
    poly(ctx, sc, [P, R, Q], 'rgba(255,212,59,0.4)', null);
    seg(ctx, sc, P, R, { color: ORANGE, width: 4 }); seg(ctx, sc, R, Q, { color: '#1c7ed6', width: 4 }); seg(ctx, sc, P, Q, { color: PURPLE, width: 5 });
    if (Math.abs(dx) > 0.2 && Math.abs(dy) > 0.2) rightMark(ctx, sc, R, unit(R, P), unit(R, Q), 0.25);
    text(ctx, sc, [(P[0] + R[0]) / 2, P[1]], 'across ' + VM.sig(Math.abs(dx)), { color: ORANGE, dy: dy > 0 ? 16 : -16, size: 14 });
    text(ctx, sc, [R[0], (R[1] + Q[1]) / 2], 'up ' + VM.sig(Math.abs(dy)), { color: '#1c7ed6', dx: dx > 0 ? 34 : -34, size: 14 });
    VM.drawLegend(ctx, [{ text: 'distance = √(across² + up²)', color: PURPLE }, { text: '= √(' + VM.sig(dx * dx) + ' + ' + VM.sig(dy * dy) + ') = ' + (VM.isInt(VM.roundTo(d, 9)) ? fmt(VM.roundTo(d, 9)) : '√' + VM.sig(dx * dx + dy * dy) + ' ≈ ' + VM.sig(d, 3)), color: PURPLE }], 12, 12);
  }
  /** The Egyptian rope: 12 equal pieces, pulled tight into a 3-4-5 triangle. */
  function ropePaint(ctx, sc, st) {
    var k = VM.ease.inOut(VM.clamp(st.k || 0, 0, 1)), knots = [];
    for (var i = 0; i < 12; i++) {
      var ang = 2 * PI * i / 12 - PI / 2, circ = [1.5 + 1.9 * Math.cos(ang), 2 + 1.9 * Math.sin(ang)];
      var tri = i <= 3 ? [i, 0] : i <= 7 ? [3, i - 3] : [3 - 3 * (i - 7) / 5, 4 - 4 * (i - 7) / 5];
      knots.push([VM.lerp(circ[0], tri[0], k), VM.lerp(circ[1], tri[1], k)]);
    }
    path(ctx, sc, knots.concat([knots[0]]), { color: '#a0522d', width: 4 });
    knots.forEach(function (p) { dot(ctx, sc, p, { color: '#5c3d2e', r: 6 }); });
    if (k > 0.95) { rightMark(ctx, sc, [3, 0], [-1, 0], [0, 1], 0.3, PINK); text(ctx, sc, [1.5, 0], '3', { dy: 18 }); text(ctx, sc, [3, 2], '4', { dx: 18 }); text(ctx, sc, [1.5, 2], '5', { dx: -14, dy: -14 }); }
    VM.drawLegend(ctx, [{ text: '12 knots, equally spaced', color: '#a0522d' }, { text: '3 + 4 + 5 = 12, and 3² + 4² = 5²', color: PINK }], 12, 12);
  }
  function pyPaint(st) {
    return function (ctx, w, hh, sc) {
      if (st.mode === 'proof1') proof1(ctx, sc, st);
      else if (st.mode === 'proof2') proof2(ctx, sc, st);
      else if (st.mode === 'dist') distPaint(ctx, sc, st);
      else if (st.mode === 'rope') ropePaint(ctx, sc, st);
      else {
        squaresPaint(ctx, sc, st);
        if (st.key !== false) { var a2 = st.a * st.a, b2 = st.b * st.b; VM.drawLegend(ctx, [{ text: 'a² + b² = c²', color: C.ink }, { text: VM.sig(a2) + ' + ' + VM.sig(b2) + ' = ' + (st.hide ? '?' : VM.sig(a2 + b2)), color: PURPLE }, { text: 'c = ' + (st.hide ? '?' : (VM.isInt(VM.roundTo(Math.sqrt(a2 + b2), 9)) ? fmt(VM.roundTo(Math.sqrt(a2 + b2), 9)) : '√' + VM.sig(a2 + b2) + ' ≈ ' + VM.sig(Math.sqrt(a2 + b2), 3))), color: PURPLE }], 12, 12); }
      }
    };
  }
  function pyFit(sc, st) {
    var a = st.a, b = st.b, s = a + b;
    if (st.mode === 'proof1') sc.homeBox = [-0.6, s + 0.6, -0.6, s + 0.6];
    else if (st.mode === 'proof2') { var p = Math.min(a, b), q = Math.max(a, b); sc.homeBox = [-0.8, p + q + 0.8, -0.6, p + q + 0.6]; }
    else if (st.mode === 'dist') sc.homeBox = [-7.5, 7.5, -5.5, 5.5];
    else if (st.mode === 'rope') sc.homeBox = [-1, 4.5, -0.8, 4.6];
    else { var c = Math.hypot(a, b); sc.homeBox = [-b - 0.6, a + b + 0.6, -a - 0.6, Math.max(b, a) + Math.max(a, b) * 0.95 + 0.6]; }
    sc.home(false);
  }
  VM.topics.push({
    id: 'pythag', world: 'trig', title: 'Pythagorean Theorem', icon: '◩',
    makeScene: function () { return new VM.Paper({ home: [-5, 9, -4, 9] }); },
    explore: function (sc, panel) {
      var st = { mode: 'squares', a: 3, b: 4, k: 0, P: { x: -3, y: -2 }, Q: { x: 3, y: 6 } };
      sc.paint = pyPaint(st);
      var SA = VM.slider({ name: 'a', value: 3, min: 0.5, max: 8, step: 0.5, dec: true, onInput: function (v) { st.a = v; pyFit(sc, st); } });
      var SB = VM.slider({ name: 'b', value: 4, min: 0.5, max: 8, step: 0.5, dec: true, onInput: function (v) { st.b = v; pyFit(sc, st); } });
      var trip = h('span', { class: 'row' });
      [[3, 4], [6, 8], [5, 12], [8, 15], [1, 1], [1, 2]].forEach(function (t) { trip.appendChild(h('button', { class: 'chip', type: 'button', text: t[0] + ', ' + t[1], onclick: function () { st.a = t[0]; st.b = t[1]; SA.set(t[0], true); SB.set(t[1], true); pyFit(sc, st); } })); });
      var go = h('button', { class: 'btn primary', type: 'button', text: 'Move the pieces ▶', onclick: function () {
        VM.newRun(); var from = st.k > 0.5 ? 1 : 0; VM.guard(async function () { await VM.tween(3500, function (k) { st.k = from ? 1 - k : k; }); });
      } });
      var sizeRow = h('div', { class: 'row' }, SA.el, SB.el, trip, go);
      var distHint = h('div', { class: 'row' }, h('span', { class: 'kid', text: 'Drag the two points. The distance is the long side of a right triangle.' }));
      function setMode(m) {
        st.mode = m; st.k = 0; sc.handles = [];
        go.hidden = !(m === 'proof1' || m === 'proof2' || m === 'rope'); sizeRow.hidden = m === 'dist' || m === 'rope'; distHint.hidden = m !== 'dist';
        if (m === 'rope') sizeRow.hidden = false, SA.el.hidden = SB.el.hidden = trip.hidden = true; else SA.el.hidden = SB.el.hidden = trip.hidden = false;
        if (m === 'dist') { var hp = sc.handle(st.P.x, st.P.y, { color: PINK, label: 'P' }), hq = sc.handle(st.Q.x, st.Q.y, { color: GREEN, label: 'Q' }); st.P = hp; st.Q = hq; }
        pyFit(sc, st); VM.requestDraw();
      }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['squares', 'Squares on the sides'], ['proof1', 'Proof: four triangles'], ['proof2', 'Proof: swing two triangles'], ['dist', 'How far apart?'], ['rope', 'The knotted rope']], 'squares', setMode)));
      panel.appendChild(sizeRow); panel.appendChild(distHint);
      setMode('squares');
    },
    chapters: [
      { title: 'Squares on the sides', run: async function (sc) {
        var st = { mode: 'squares', a: 3, b: 4, squares: false }; sc.paint = pyPaint(st); sc.handles = []; pyFit(sc, st);
        await VM.say('A right triangle has one square corner. The two short sides are called legs, a and b. The long side across from the square corner is the hypotenuse, c.');
        st.squares = true; VM.requestDraw();
        await VM.say('Build a square on each side. Count the little squares: 9 on the side of 3, 16 on the side of 4, and 25 on the long side.');
        await VM.say('9 plus 16 is 25! The two small squares together have exactly the area of the big one. That is the Pythagorean theorem: a² + b² = c².');
        await VM.tween(3000, function (k) { st.b = VM.roundTo(4 + 4 * k, 1); pyFit(sc, st); });
        await VM.say('It works for every right triangle, even when the sides are not whole numbers.');
      } },
      { title: 'Proof: four triangles in a square', run: async function (sc) {
        var st = { mode: 'proof1', a: 3, b: 5, k: 0 }; sc.paint = pyPaint(st); sc.handles = []; pyFit(sc, st);
        await VM.say('Why is it true? Take a big square with side a + b, and four copies of the triangle in its corners. The purple space left in the middle is the square on c.');
        await VM.tween(4000, function (k) { st.k = k; });
        await VM.say('Slide the same four triangles into new places. Now the leftover space is a square a by a and a square b by b.');
        await VM.say('Same big square, same four triangles, so the leftover space must be the same: c² = a² + b².');
      } },
      { title: 'Proof: swing two triangles', run: async function (sc) {
        var st = { mode: 'proof2', a: 3, b: 5, k: 0 }; sc.paint = pyPaint(st); sc.handles = []; pyFit(sc, st);
        await VM.say('Here is another proof, nearly a thousand years old, from the Indian mathematician Bhaskara. Put the square on a next to the square on b.');
        await VM.say('Cut along the two dashed lines. Each cut is exactly as long as c.');
        await VM.tween(4500, function (k) { st.k = k; });
        await VM.say('Swing the two triangles up on their hinges, and the same pieces make one square with side c. So a² + b² = c².');
      } },
      { title: 'How far apart?', run: async function (sc) {
        var st = { mode: 'dist', P: { x: -3, y: -2 }, Q: { x: 3, y: 6 } }; sc.paint = pyPaint(st); sc.handles = []; pyFit(sc, st);
        await VM.say('How far is it from P to Q, straight across the map? Draw a right triangle: go across, then up.');
        await VM.say('Across is 6, up is 8. The distance is the hypotenuse: the square root of 36 + 64, which is the square root of 100: 10.');
        await VM.tween(3000, function (k) { st.Q.x = VM.roundTo(3 + 2 * k, 1); st.Q.y = VM.roundTo(6 - 6 * k, 1); });
        await VM.say('This is the distance formula. It is the Pythagorean theorem on a map.');
      } },
      { title: 'The knotted rope', run: async function (sc) {
        var st = { mode: 'rope', k: 0 }; sc.paint = pyPaint(st); sc.handles = []; pyFit(sc, st);
        await VM.say('A rope loop with 12 knots, all evenly spaced. Builders long ago used ropes like this.');
        await VM.tween(3500, function (k) { st.k = k; });
        await VM.say('Pull it tight into sides of 3, 4 and 5, and the corner between 3 and 4 is perfectly square, because 3² + 4² = 5². That is how to make a right angle with just a rope.');
        await VM.say('Other whole-number triples work too: 5, 12, 13 and 8, 15, 17.');
      } }
    ],
    question: function (level, sc) {
      var st = { mode: 'squares', a: 3, b: 4, hide: true };
      var setup = function () { return async function () { sc.handles = []; sc.paint = pyPaint(st); pyFit(sc, st); }; };
      var reveal = function (say) { return async function () { st.hide = false; VM.requestDraw(); await VM.say(say); }; };
      var T = VM.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]), q;
      if (level <= 1) {
        st.a = T[0]; st.b = T[1];
        q = VM.numericQuestion('The legs are ' + T[0] + ' and ' + T[1] + '. How long is the hypotenuse c?', T[2], { neg: false });
        q.setup = setup(); q.explain = reveal(T[0] + '² + ' + T[1] + '² = ' + (T[0] * T[0]) + ' + ' + (T[1] * T[1]) + ' = ' + (T[2] * T[2]) + ', and the square root is ' + T[2] + '.');
        return q;
      }
      if (level === 2) {
        st.a = T[0]; st.b = T[1];
        q = VM.numericQuestion('The hypotenuse is ' + T[2] + ' and one leg is ' + T[0] + '. How long is the other leg?', T[1], { neg: false });
        q.setup = setup(); q.explain = reveal(T[2] + '² − ' + T[0] + '² = ' + (T[2] * T[2]) + ' − ' + (T[0] * T[0]) + ' = ' + (T[1] * T[1]) + ', and the square root is ' + T[1] + '.');
        return q;
      }
      if (level === 3) {
        var a = VM.rint(1, 4), b = VM.rint(2, 5); st.a = a; st.b = b;
        q = VM.numericQuestion('The legs are ' + a + ' and ' + b + '. What is the area of the square on the hypotenuse (c²)?', a * a + b * b, { neg: false });
        q.setup = setup(); q.explain = reveal(a + '² + ' + b + '² = ' + (a * a) + ' + ' + (b * b) + ' = ' + (a * a + b * b) + '.');
        return q;
      }
      if (level === 4) {
        var P = { x: VM.rint(-6, -1), y: VM.rint(-4, 0) }, k = VM.pick([1, 2]), Tq = VM.pick([[3, 4, 5], [4, 3, 5]]);
        if (k === 2 && (P.y + Tq[1] * 2 > 5 || P.x + Tq[0] * 2 > 7)) k = 1;
        var Q = { x: P.x + Tq[0] * k, y: P.y + Tq[1] * k };
        var sd = { mode: 'dist', P: P, Q: Q };
        q = VM.numericQuestion('How far is it from P (' + P.x + ', ' + P.y + ') to Q (' + Q.x + ', ' + Q.y + ')?', Tq[2] * k, { neg: false });
        q.setup = async function () { sc.handles = []; sc.paint = function (ctx, w, hh, s2) { var dd = Object.assign({}, sd); distPaintQ(ctx, s2, dd, !q._shown); }; pyFit(sc, sd); };
        q.explain = async function () { q._shown = true; VM.requestDraw(); await VM.say('Across ' + (Tq[0] * k) + ', up ' + (Tq[1] * k) + '. The square root of ' + (Tq[0] * Tq[0] * k * k) + ' + ' + (Tq[1] * Tq[1] * k * k) + ' is ' + (Tq[2] * k) + '.'); };
        return q;
      }
      var tri = VM.pick([[5, 12, 13, true], [6, 8, 10, true], [4, 5, 6, false], [5, 6, 8, false], [7, 24, 25, true], [2, 3, 4, false]]);
      st.a = tri[0]; st.b = tri[1]; st.squares = false;
      return choiceQ('A triangle has sides ' + tri[0] + ', ' + tri[1] + ' and ' + tri[2] + '. Is it a right triangle?', ['yes', 'no'], tri[3] ? 0 : 1, { setup: setup(),
        explain: async function () { await VM.say(tri[0] + '² + ' + tri[1] + '² = ' + (tri[0] * tri[0] + tri[1] * tri[1]) + ', and ' + tri[2] + '² = ' + (tri[2] * tri[2]) + '. ' + (tri[3] ? 'They match, so it is a right triangle.' : 'They don’t match, so it is not.')); } });
    }
  });
  function distPaintQ(ctx, sc, st, hide) {
    if (!hide) return distPaint(ctx, sc, st);
    var P = [st.P.x, st.P.y], Q = [st.Q.x, st.Q.y];
    plainAxes(ctx, sc, [-7, 7, -5, 5]);
    dot(ctx, sc, P, { color: PINK, r: 8 }); dot(ctx, sc, Q, { color: GREEN, r: 8 });
    label(ctx, sc, P, 'P', { color: PINK }); label(ctx, sc, Q, 'Q', { color: GREEN });
    seg(ctx, sc, P, Q, { color: PURPLE, width: 3, dash: [7, 6] });
  }

  // ================================================================ topic: Similar Triangles & Ratios (SOH-CAH-TOA)
  var SIDE = { opp: '#c92a2a', adj: '#1c7ed6', hyp: PURPLE };
  function ratioPaint(st) {
    return function (ctx, w, hh, sc) {
      if (st.mode === 'tree') return treePaint(ctx, sc, st);
      var t = rad(st.deg), sizes = st.all ? [2, 4, 6, 8] : [st.size], O = [0, 0];
      seg(ctx, sc, [-0.5, 0], [10, 0], { color: C.axis, width: 1.5 });
      line(ctx, sc, O, [Math.cos(t), Math.sin(t)], { color: 'rgba(29,36,51,0.18)', width: 1.5 });
      sizes.forEach(function (L, i) {
        var B = [L, 0], A = [L, L * Math.tan(t)], focus = L === st.size, al = focus ? 1 : 0.35;
        poly(ctx, sc, [O, B, A], focus ? 'rgba(255,212,59,0.45)' : 'rgba(255,212,59,0.12)', null);
        var hi = st.ratio, wO = function (k) { return focus && (hi === 'sin' ? k !== 'adj' : hi === 'cos' ? k !== 'opp' : hi === 'tan' ? k !== 'hyp' : true) ? 6 : 3.5; };
        seg(ctx, sc, O, B, { color: SIDE.adj, width: wO('adj'), alpha: al }); seg(ctx, sc, B, A, { color: SIDE.opp, width: wO('opp'), alpha: al }); seg(ctx, sc, O, A, { color: SIDE.hyp, width: wO('hyp'), alpha: al });
        rightMark(ctx, sc, B, [-1, 0], [0, 1], 0.25);
        if (focus) {
          var opp = A[1], hyp = Math.hypot(L, opp);
          text(ctx, sc, [L / 2, 0], 'adjacent ' + VM.sig(L, 3), { color: SIDE.adj, dy: 16, size: 14 });
          text(ctx, sc, [L, opp / 2], 'opposite ' + VM.sig(opp, 3), { color: SIDE.opp, dx: 64, size: 14 });
          text(ctx, sc, [L / 2, opp / 2], 'hypotenuse ' + VM.sig(hyp, 3), { color: SIDE.hyp, dx: -58, dy: -14, size: 14 });
        }
      });
      arc(ctx, sc, O, 0.9, 0, t, { color: ORANGE, width: 3 }); text(ctx, sc, [1.2 * Math.cos(t / 2), 1.2 * Math.sin(t / 2)], 'θ', { color: ORANGE, size: 17 });
      var L0 = st.size, opp0 = L0 * Math.tan(t), hyp0 = Math.hypot(L0, opp0), hide = st.hide;
      var lg = [{ text: 'θ = ' + fmt(st.deg) + '°', color: ORANGE },
        { text: 'SOH  sin θ = opposite / hypotenuse = ' + VM.sig(opp0, 3) + ' / ' + VM.sig(hyp0, 3) + ' = ' + (hide ? '?' : VM.sig(opp0 / hyp0, 3)), color: st.ratio === 'sin' ? '#c92a2a' : C.muted },
        { text: 'CAH  cos θ = adjacent / hypotenuse = ' + VM.sig(L0, 3) + ' / ' + VM.sig(hyp0, 3) + ' = ' + (hide ? '?' : VM.sig(L0 / hyp0, 3)), color: st.ratio === 'cos' ? '#1c7ed6' : C.muted },
        { text: 'TOA  tan θ = opposite / adjacent = ' + VM.sig(opp0, 3) + ' / ' + VM.sig(L0, 3) + ' = ' + (hide ? '?' : VM.sig(opp0 / L0, 3)), color: st.ratio === 'tan' ? GREEN : C.muted }];
      if (st.key !== false) VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
    };
  }
  /** How tall is the tree? Stand back d, look up at angle θ: height = d × tan θ (+ eye height). */
  function treePaint(ctx, sc, st) {
    var d = st.dist, t = rad(st.deg), H = d * Math.tan(t), eye = st.eye || 0;
    seg(ctx, sc, [-1.5, 0], [d + 3, 0], { color: '#8d6e4f', width: 4 });
    var tx = d, top = eye + H;
    var r = Math.min(1.6, top * 0.14);
    seg(ctx, sc, [tx, 0], [tx, top - r], { color: '#8d5524', width: 9 });
    circle(ctx, sc, [tx, top - r], r, { color: null, fill: 'rgba(43,138,62,0.75)' });
    circle(ctx, sc, [tx - r * 0.8, top - 2 * r], r * 0.95, { color: null, fill: 'rgba(55,178,77,0.7)' });
    circle(ctx, sc, [tx + r * 0.8, top - 2 * r], r * 0.95, { color: null, fill: 'rgba(55,178,77,0.7)' });
    circle(ctx, sc, [tx, top - 2.6 * r], r, { color: null, fill: 'rgba(47,158,68,0.7)' });
    dot(ctx, sc, [tx, top], { color: PINK, r: 6 });
    seg(ctx, sc, [0, 0], [0, eye], { color: NAVY, width: 4 }); dot(ctx, sc, [0, eye], { color: NAVY, r: 7 });
    seg(ctx, sc, [0, eye], [tx, top], { color: ORANGE, width: 2.5, dash: [8, 6] });
    seg(ctx, sc, [0, eye], [tx, eye], { color: '#1c7ed6', width: 3 });
    seg(ctx, sc, [tx, eye], [tx, top], { color: '#c92a2a', width: 4 });
    arc(ctx, sc, [0, eye], 1, 0, t, { color: ORANGE, width: 3 });
    text(ctx, sc, [d / 2, eye], 'distance ' + VM.sig(d) + ' m', { color: '#1c7ed6', dy: 16, size: 14 });
    VM.drawLegend(ctx, [{ text: 'look up at ' + fmt(st.deg) + '°', color: ORANGE }, { text: 'height above your eyes = distance × tan θ', color: '#c92a2a' },
      { text: '= ' + VM.sig(d) + ' × ' + VM.sig(Math.tan(t), 3) + ' = ' + (st.hide ? '?' : VM.sig(H, 3) + ' m'), color: '#c92a2a' }], 12, 12, { size: 15 });
  }
  function ratioFit(sc, st) {
    if (st.mode === 'tree') { var top = st.dist * Math.tan(rad(st.deg)) + (st.eye || 0); sc.homeBox = [-2, st.dist + 3, -1, Math.max(4, top + 1.2)]; }
    else { var L = st.all ? 8 : st.size, top2 = L * Math.tan(rad(st.deg)); sc.homeBox = [-1, L + 2.5, -1.2, Math.max(3, Math.min(top2, 14) + 1)]; }
    sc.home(false);
  }
  VM.topics.push({
    id: 'ratios', world: 'trig', title: 'Similar Triangles & SOH-CAH-TOA', icon: '◺',
    makeScene: function () { return new VM.Paper({ home: [-1, 10, -1, 7] }); },
    explore: function (sc, panel) {
      var st = { mode: 'ratio', deg: 35, size: 4, all: false, ratio: 'sin', dist: 12, eye: 1.5 };
      sc.paint = ratioPaint(st);
      var A = VM.slider({ name: 'angle θ (°)', value: 35, min: 5, max: 80, step: 1, onInput: function (v) { st.deg = v; ratioFit(sc, st); } });
      var S = VM.slider({ name: 'size (adjacent)', value: 4, min: 1, max: 8, step: 0.5, dec: true, onInput: function (v) { st.size = v; ratioFit(sc, st); } });
      var Dd = VM.slider({ name: 'distance to the tree (m)', value: 12, min: 3, max: 30, step: 1, onInput: function (v) { st.dist = v; ratioFit(sc, st); } });
      var rrow = h('div', { class: 'row' }, S.el, toggle('Four sizes at once', false, function (on) { st.all = on; ratioFit(sc, st); }), segBtns([['sin', 'SOH: sine'], ['cos', 'CAH: cosine'], ['tan', 'TOA: tangent']], 'sin', function (r) { st.ratio = r; VM.requestDraw(); }));
      var trow = h('div', { class: 'row' }, Dd.el, h('span', { class: 'kid', text: 'Eyes 1.5 m above the ground. Add that to get the whole tree.' }));
      function setMode(m) { st.mode = m; rrow.hidden = m !== 'ratio'; trow.hidden = m !== 'tree'; if (m === 'tree' && st.deg > 70) { st.deg = 40; A.set(40, true); } ratioFit(sc, st); }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['ratio', 'Same shape, same ratios'], ['tree', 'How tall is the tree?']], 'ratio', setMode), A.el));
      panel.appendChild(rrow); panel.appendChild(trow);
      setMode('ratio');
    },
    chapters: [
      { title: 'Same shape, different size', run: async function (sc) {
        var st = { mode: 'ratio', deg: 35, size: 2, all: true, ratio: 'sin', key: false }; sc.paint = ratioPaint(st); ratioFit(sc, st);
        await VM.say('Here are four right triangles that all have the same angle θ. They are the same shape, just different sizes. Triangles like this are called similar.');
        await VM.say('The big one is just the small one zoomed in. Every side grew by the same amount.');
        await VM.tween(3000, function (k) { st.size = [2, 4, 6, 8][Math.min(3, Math.floor(k * 4))]; });
      } },
      { title: 'The ratios stay the same', run: async function (sc) {
        var st = { mode: 'ratio', deg: 35, size: 2, all: true, ratio: 'sin' }; sc.paint = ratioPaint(st); ratioFit(sc, st);
        await VM.say('Divide the side opposite the angle by the long side, the hypotenuse. For every one of these triangles you get the same number.');
        for (var L = 2; L <= 8; L += 2) { st.size = L; VM.requestDraw(); await VM.sleep(900); }
        await VM.say('So that number belongs to the angle, not to the triangle. It is called the sine of the angle.');
        await VM.tween(3000, function (k) { st.deg = Math.round(35 + 25 * k); });
        await VM.say('Change the angle and the number changes. That is why we can make a table, or a calculator button, for it.');
      } },
      { title: 'SOH CAH TOA', run: async function (sc) {
        var st = { mode: 'ratio', deg: 40, size: 5, all: false, ratio: 'sin' }; sc.paint = ratioPaint(st); ratioFit(sc, st);
        await VM.say('Three ratios, three names. SOH: sine is opposite over hypotenuse.');
        st.ratio = 'cos'; VM.requestDraw();
        await VM.say('CAH: cosine is adjacent over hypotenuse. Adjacent means the side next to the angle.');
        st.ratio = 'tan'; VM.requestDraw();
        await VM.say('TOA: tangent is opposite over adjacent. Say it like a word: SOH CAH TOA.');
        await VM.say('Notice: with a hypotenuse of 1, sine is just the opposite side, and cosine is just the adjacent side. That is the unit circle, coming next.');
      } },
      { title: 'How tall is the tree?', run: async function (sc) {
        var st = { mode: 'tree', deg: 40, dist: 12, eye: 1.5 }; sc.paint = ratioPaint(st); ratioFit(sc, st);
        await VM.say('You can measure a tree without climbing it. Stand 12 meters away and look up at the top: the angle is 40 degrees.');
        await VM.say('Tangent is opposite over adjacent. So the height above your eyes is the distance times the tangent of 40 degrees: 12 times about 0.84, about 10 meters.');
        await VM.say('Add your eye height, 1.5 meters, and the tree is about 11.6 meters tall.');
      } }
    ],
    question: function (level, sc) {
      var st = { mode: 'ratio', deg: 37, size: 4, all: false, ratio: 'sin', hide: true };
      var setup = async function () { sc.paint = ratioPaint(st); ratioFit(sc, st); };
      var reveal = function (say) { return async function () { st.hide = false; VM.requestDraw(); await VM.say(say); }; };
      if (level <= 1) {
        var which = VM.pick(['sin', 'cos', 'tan']), right = { sin: '3/5', cos: '4/5', tan: '3/4' }[which];
        st.ratio = which; st.deg = deg(Math.atan(3 / 4)); st.size = 4;
        var sh = shuffled(right, ['3/5', '4/5', '3/4', '4/3', '5/3'].filter(function (x) { return x !== right; }).slice(0, 3));
        return choiceQ('The sides are 3 (opposite), 4 (adjacent) and 5 (hypotenuse). What is ' + which + ' θ?', sh.options, sh.right, { setup: setup,
          explain: reveal({ sin: 'Opposite over hypotenuse: 3/5.', cos: 'Adjacent over hypotenuse: 4/5.', tan: 'Opposite over adjacent: 3/4.' }[which]) });
      }
      if (level === 2) {
        var k = VM.pick([2, 3, 4]), sd = VM.pick([[3, 'opposite'], [4, 'adjacent'], [5, 'hypotenuse']]);
        st.all = true; st.deg = deg(Math.atan(3 / 4)); st.size = 2;
        var q = VM.numericQuestion('A 3-4-5 triangle is zoomed in ' + k + ' times bigger. How long is its ' + sd[1] + ' side now?', sd[0] * k, { neg: false });
        q.setup = setup; q.explain = reveal('Every side grows ' + k + ' times: ' + sd[0] + ' × ' + k + ' = ' + (sd[0] * k) + '.');
        return q;
      }
      if (level === 3) {
        var r3 = VM.pick([['opposite over adjacent', 2], ['opposite over hypotenuse', 0], ['adjacent over hypotenuse', 1]]);
        st.hide = false;
        return choiceQ('Which ratio is ' + r3[0] + '?', ['sine', 'cosine', 'tangent'], r3[1], { setup: setup,
          explain: async function () { await VM.say('SOH CAH TOA: ' + ['sine', 'cosine', 'tangent'][r3[1]] + ' is ' + r3[0] + '.'); } });
      }
      if (level === 4) {
        var d4 = VM.pick([6, 8, 10, 12, 15, 20]);
        var s4 = { mode: 'tree', deg: 45, dist: d4, eye: 0, hide: true };
        var q4 = VM.numericQuestion('You stand ' + d4 + ' m from a tree and look up at its top at 45°. tan 45° = 1. How tall is the tree (from the ground, eyes at ground level)?', d4, { neg: false });
        q4.setup = async function () { sc.paint = ratioPaint(s4); ratioFit(sc, s4); };
        q4.explain = async function () { s4.hide = false; VM.requestDraw(); await VM.say('Height = distance × tan 45° = ' + d4 + ' × 1 = ' + d4 + ' meters. At 45 degrees the tree is as tall as you are far away.'); };
        return q4;
      }
      var hyp = VM.pick([4, 6, 10, 14, 20]);
      st.deg = 30; st.size = hyp * Math.cos(rad(30)); st.ratio = 'sin';
      var q5 = VM.numericQuestion('sin 30° = ½. The hypotenuse is ' + hyp + '. How long is the side opposite the 30° angle?', hyp / 2, { neg: false });
      q5.setup = setup; q5.explain = reveal('Opposite = hypotenuse × sin 30° = ' + hyp + ' × ½ = ' + (hyp / 2) + '.');
      return q5;
    }
  });

  // ================================================================ topic: Unit Circle & Radians
  var QUADC = ['rgba(43,138,62,0.10)', 'rgba(201,42,42,0.10)', 'rgba(43,138,62,0.10)', 'rgba(28,126,214,0.10)'];
  function unitPaint(st) {
    return function (ctx, w, hh, sc) {
      var t = st.t, O = [0, 0], g = geo(t, O);
      if (st.quad) {
        var names = [['All +', 'sin, cos, tan'], ['Sin +', 'cos −, tan −'], ['Tan +', 'sin −, cos −'], ['Cos +', 'sin −, tan −']], cols = [GREEN, '#c92a2a', GREEN, '#1c7ed6'];
        for (var q = 0; q < 4; q++) {
          D.sector(ctx, sc, O, 1.35, q * PI / 2, (q + 1) * PI / 2, QUADC[q]);
          var mid = q * PI / 2 + PI / 4; text(ctx, sc, [1.15 * Math.cos(mid), 1.15 * Math.sin(mid)], names[q][0], { color: cols[q], size: 16 }); text(ctx, sc, [1.15 * Math.cos(mid), 1.15 * Math.sin(mid)], names[q][1], { color: C.muted, size: 12, weight: 650, dy: 17 });
        }
      }
      seg(ctx, sc, [-1.45, 0], [1.45, 0], { color: C.axis, width: 1.8 }); seg(ctx, sc, [0, -1.35], [0, 1.35], { color: C.axis, width: 1.8 });
      [[1, 0, '1', 0, 14], [-1, 0, '−1', 0, 14], [0, 1, '1', -14, 0], [0, -1, '−1', -16, 0]].forEach(function (m) { text(ctx, sc, [m[0], m[1]], m[2], { color: C.muted, size: 12, dx: m[3], dy: m[4] }); });
      circle(ctx, sc, O, 1, { color: CIRC, width: 3, fill: 'rgba(47,158,68,0.04)' });
      var spokes = (st.s30 ? [30, 60, 120, 150, 210, 240, 300, 330] : []).concat(st.s45 ? [45, 135, 225, 315] : []).concat(st.s30 || st.s45 ? [0, 90, 180, 270] : []);
      spokes.forEach(function (d) {
        var p = [Math.cos(rad(d)), Math.sin(rad(d))];
        seg(ctx, sc, [-p[0] * 1.3, -p[1] * 1.3], [p[0] * 1.3, p[1] * 1.3], { color: 'rgba(28,61,143,0.25)', width: 1.3 });
        dot(ctx, sc, p, { color: '#e03131', r: 5 });
        if (st.labels) text(ctx, sc, [p[0] * 1.2, p[1] * 1.2], '(' + VM.trigExact('cos', d) + ', ' + VM.trigExact('sin', d) + ')', { color: NAVY, size: 11, weight: 700 });
      });
      if (st.wrap) {
        var n = Math.floor(st.wrap), cols2 = [ORANGE, PURPLE];
        for (var i = 0; i < n; i++) { arc(ctx, sc, O, 1, i, i + 1, { color: cols2[i % 2], width: 7 }); text(ctx, sc, [1.17 * Math.cos(i + 0.5), 1.17 * Math.sin(i + 0.5)], String(i + 1), { color: cols2[i % 2], size: 14 }); }
        if (st.wrap > n) arc(ctx, sc, O, 1, n, st.wrap, { color: cols2[n % 2], width: 7 });
        var tip = st.wrap - Math.floor(st.wrap), r0 = [Math.cos(st.wrap), Math.sin(st.wrap)];
        if (st.wrap < 2 * PI - 1e-6 && tip > 0) seg(ctx, sc, O, r0, { color: cols2[n % 2], width: 2, dash: [4, 4] });
      }
      if (st.special === 'eq') {
        var P60 = [0.5, Math.sqrt(3) / 2];
        poly(ctx, sc, [O, [1, 0], P60], 'rgba(255,212,59,0.35)', GOLD, 2.5);
        seg(ctx, sc, P60, [0.5, 0], { color: '#c92a2a', width: 3, dash: [6, 4] });
        text(ctx, sc, [0.25, 0], '½', { color: '#1c7ed6', dy: 14, size: 15 }); text(ctx, sc, [0.5, 0.43], '√3/2', { color: '#c92a2a', dx: 26, size: 15 });
        text(ctx, sc, [0.62, 0.3], 'all sides 1', { color: GOLD, dx: 52, dy: 18, size: 13 });
      }
      if (st.special === 'sq') {
        var P45 = [Math.SQRT1_2, Math.SQRT1_2];
        poly(ctx, sc, [O, [P45[0], 0], P45, [0, P45[1]]], 'rgba(255,212,59,0.3)', GOLD, 2.5);
        seg(ctx, sc, O, P45, { color: NAVY, width: 3 });
        text(ctx, sc, [P45[0] / 2, 0], '√2/2', { color: '#1c7ed6', dy: 14, size: 15 }); text(ctx, sc, [P45[0], P45[1] / 2], '√2/2', { color: '#c92a2a', dx: 28, size: 15 });
      }
      if (st.point !== false) {
        poly(ctx, sc, [O, g.Xf, g.A], 'rgba(255,212,59,0.3)', null);
        arc(ctx, sc, O, 1, 0, t, { color: ORANGE, width: 5, alpha: 0.9 }); arc(ctx, sc, O, 0.2, 0, t, { color: ORANGE, width: 2.5 });
        seg(ctx, sc, O, g.Xf, { color: '#1c7ed6', width: 5 }); seg(ctx, sc, g.Xf, g.A, { color: '#c92a2a', width: 5 }); seg(ctx, sc, O, g.A, { color: NAVY, width: 2.5 });
        if (!st.hide) label(ctx, sc, g.A, '(' + VM.sig(Math.cos(t), 3) + ', ' + VM.sig(Math.sin(t), 3) + ')', { color: NAVY, dy: Math.sin(t) >= 0 ? -24 : 26 });
      }
      if (st.key !== false) {
        var lg = [{ text: 'θ = ' + angleText(cleanT(t)), color: ORANGE }];
        if (st.point !== false) lg.push({ text: 'arc length = ' + VM.sig(t, 3) + ' (in radii)', color: ORANGE }, { text: 'across: cos θ = ' + (st.hide ? '?' : valText(Math.cos(cleanT(t)))), color: '#1c7ed6' }, { text: 'up: sin θ = ' + (st.hide ? '?' : valText(Math.sin(cleanT(t)))), color: '#c92a2a' });
        if (st.wrap) lg.push({ text: VM.sig(st.wrap, 3) + ' radius-lengths around', color: PURPLE });
        lg.push({ text: 'circle: x² + y² = 1', color: CIRC });
        VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
      }
      if (sc.angleHandle) { sc.angleHandle.x = g.A[0]; sc.angleHandle.y = g.A[1]; sc.angleHandle.hidden = st.point === false; }
    };
  }
  var UNIT_BOX = [-1.75, 1.75, -1.45, 1.45];
  function unitScene(sc, st, onChange) { sc.handles = []; sc.angleHandle = null; sc.paint = unitPaint(st); angleHandle(sc, st, onChange); sc.homeBox = UNIT_BOX; sc.home(false); }
  VM.topics.push({
    id: 'unit', world: 'trig', title: 'Unit Circle & Radians', icon: '◔',
    makeScene: function () { return new TrigScene({ home: UNIT_BOX }); },
    explore: function (sc, panel) {
      var st = { t: rad(40), turns: 1 };
      var ctl = angleControls(st, null, { max: 360, chips: [0, 30, 45, 60, 90, 135, 180, 210, 270, 330] });
      unitScene(sc, st, function () { ctl.sync(); });
      panel.appendChild(h('div', { class: 'row' }, ctl.el));
      panel.appendChild(h('div', { class: 'row' },
        toggle('30° and 60° spokes', false, function (on) { st.s30 = on; VM.requestDraw(); }),
        toggle('45° spokes', false, function (on) { st.s45 = on; VM.requestDraw(); }),
        toggle('Exact points', false, function (on) { st.labels = on; VM.requestDraw(); }),
        toggle('Signs in each quarter', false, function (on) { st.quad = on; VM.requestDraw(); }),
        h('button', { class: 'btn primary', type: 'button', text: 'Wrap the radius around ▶', onclick: function () {
          VM.newRun(); VM.guard(async function () { st.point = false; await VM.tween(7000, function (k) { st.wrap = 2 * PI * k; }, VM.ease.lin); await VM.sleep(1500); st.wrap = 0; st.point = true; VM.requestDraw(); });
        } })));
      panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'kid', text: 'A radian is the angle you turn when the arc is as long as the radius. Half a turn is π ≈ 3.14 radians; a whole turn is 2π.' })));
    },
    chapters: [
      { title: 'A circle with radius 1', run: async function (sc) {
        var st = { t: 0, turns: 1 }; unitScene(sc, st);
        await VM.say('This circle has radius 1. It is called the unit circle. A point starts on the right and turns around by the angle θ.');
        await turn(st, 0, rad(50), 2500);
        await VM.say('How far across is the point? That is the blue line: the cosine of θ. How far up? The red line: the sine of θ.');
        await VM.say('So the point is at (cos θ, sin θ). The yellow triangle has a hypotenuse of 1, so its sides are just the cosine and the sine.');
        await turn(st, rad(50), 2 * PI, 6000);
      } },
      { title: 'What is a radian?', run: async function (sc) {
        var st = { t: 0, turns: 1, point: false, wrap: 0 }; unitScene(sc, st);
        await VM.say('Take a piece of string as long as the radius, and lay it along the circle.');
        await VM.tween(1500, function (k) { st.wrap = k; });
        await VM.say('The angle it covers is one radian, about 57 degrees.');
        await VM.tween(4000, function (k) { st.wrap = 1 + (PI - 1) * k; }, VM.ease.lin);
        await VM.say('Half way around takes a bit more than 3 strings: exactly π, about 3.14. So 180 degrees is π radians.');
        await VM.tween(4000, function (k) { st.wrap = PI + PI * k; }, VM.ease.lin);
        await VM.say('All the way around is 2π, about 6.28 radius-lengths. Radians measure an angle by the distance traveled around the circle. That is why the graphs in this tab use them.');
      } },
      { title: 'Dad’s 30° and 60°', run: async function (sc) {
        var st = { t: rad(60), turns: 1, special: 'eq' }; unitScene(sc, st);
        await VM.say('At 60 degrees the triangle with the center and the point (1, 0) has all sides 1: an equilateral triangle.');
        await VM.say('So the point is exactly half way across: cos 60° = ½. Then Pythagoras gives the height: ½² + h² = 1, so h = √3/2, about 0.87.');
        st.special = null; st.s30 = true; st.labels = true; VM.requestDraw();
        await VM.say('Turn this triangle around the circle and you get all the 30 and 60 degree points: the same few numbers, ½ and √3/2, with plus and minus signs.');
        await turn(st, rad(60), rad(390), 6000);
      } },
      { title: 'Dad’s 45°', run: async function (sc) {
        var st = { t: rad(45), turns: 1, special: 'sq' }; unitScene(sc, st);
        await VM.say('At 45 degrees the point is just as far across as it is up. Call each x.');
        await VM.say('Pythagoras: x² + x² = 1, so x² = ½, and x = √2/2, about 0.71.');
        st.special = null; st.s45 = true; st.labels = true; VM.requestDraw();
        await VM.say('The four 45 degree points all use √2/2, with different signs.');
        await turn(st, rad(45), rad(405), 5000);
      } },
      { title: 'Signs around the circle', run: async function (sc) {
        var st = { t: rad(30), turns: 1, quad: true }; unitScene(sc, st);
        await VM.say('In the first quarter the point is right and up: sine, cosine and tangent are all positive.');
        await turn(st, rad(30), rad(135), 2500);
        await VM.say('In the second quarter it is left and up: only sine is positive.');
        await turn(st, rad(135), rad(225), 2500);
        await VM.say('Third quarter, left and down: sine and cosine are negative, so tangent, which divides them, is positive.');
        await turn(st, rad(225), rad(315), 2500);
        await VM.say('Fourth quarter, right and down: only cosine is positive. Some people remember it as All Students Take Calculus.');
      } }
    ],
    question: function (level, sc) {
      var st = { t: rad(30), turns: 1, hide: true };
      var setup = function () { return async function () { unitScene(sc, st); }; };
      if (level <= 1) {
        var d = VM.pick([30, 45, 60, 90, 180, 270, 360]), right = piText(rad(d));
        st.t = rad(d % 360);
        var pool = ['π/6', 'π/4', 'π/3', 'π/2', 'π', '3π/2', '2π', '2π/3'].filter(function (x) { return x !== right; });
        var sh = shuffled(right, VM.shuffle(pool).slice(0, 3));
        return choiceQ(d + '° is how many radians?', sh.options, sh.right, { setup: setup(),
          explain: async function () { await VM.say('180 degrees is π radians. So ' + d + ' degrees is ' + right + '.'); } });
      }
      if (level === 2) {
        var r = VM.pick([[PI / 6, 30], [PI / 4, 45], [PI / 3, 60], [PI / 2, 90], [2 * PI / 3, 120], [PI, 180], [3 * PI / 2, 270]]);
        st.t = r[0];
        var q = VM.numericQuestion(piText(r[0]) + ' radians is how many degrees?', r[1], { neg: false });
        q.setup = setup(); q.explain = async function () { st.hide = false; VM.requestDraw(); await VM.say('π radians is 180 degrees, so ' + piText(r[0]) + ' is ' + r[1] + ' degrees.'); };
        return q;
      }
      if (level === 3) {
        var d3 = VM.pick([30, 45, 60]), opts = ['(√3/2, ½)', '(√2/2, √2/2)', '(½, √3/2)', '(1, 0)'];
        st.t = rad(d3);
        return choiceQ('Where is the point at ' + d3 + '°? (across, up)', opts, d3 === 30 ? 0 : d3 === 45 ? 1 : 2, { setup: setup(),
          explain: async function () { st.hide = false; st.s30 = d3 !== 45; st.s45 = d3 === 45; st.labels = true; VM.requestDraw(); await VM.say('At ' + d3 + ' degrees the point is (cos ' + d3 + '°, sin ' + d3 + '°) = ' + opts[d3 === 30 ? 0 : d3 === 45 ? 1 : 2] + '.'); } });
      }
      if (level === 4) {
        var d4 = VM.pick([20, 70, 100, 160, 200, 250, 290, 340]), qi = Math.floor(d4 / 90);
        st.t = rad(d4);
        return choiceQ('Which quarter of the circle is ' + d4 + '° in?', ['first (0° to 90°)', 'second (90° to 180°)', 'third (180° to 270°)', 'fourth (270° to 360°)'], qi, { setup: setup(),
          explain: async function () { st.quad = true; VM.requestDraw(); await VM.say(d4 + ' degrees is between ' + (qi * 90) + ' and ' + (qi * 90 + 90) + '.'); } });
      }
      var fn = VM.pick(['sin', 'cos', 'tan']), d5 = VM.pick([120, 150, 210, 240, 300, 330]), v = FN[fn].f(rad(d5));
      st.t = rad(d5);
      return choiceQ('Is ' + fn + ' ' + d5 + '° positive or negative?', ['positive', 'negative'], v > 0 ? 0 : 1, { setup: setup(),
        explain: async function () { st.quad = true; st.hide = false; VM.requestDraw(); await VM.say('In that quarter, ' + fn + ' is ' + (v > 0 ? 'positive.' : 'negative.')); } });
    }
  });

  // ================================================================ topic: All Six on One Circle
  var SIX_BOX = [-1.9, 2.9, -1.45, 2.25];
  function sixScene(sc, st, onChange) { sc.handles = []; sc.angleHandle = null; sc.paint = trigPaint(st); angleHandle(sc, st, onChange); sc.homeBox = SIX_BOX; sc.home(false); }
  function allShow(on) { var o = {}; ORDER.forEach(function (k) { o[k] = on; }); return o; }
  VM.topics.push({
    id: 'allsix', world: 'trig', title: 'All Six on One Circle', icon: '✳',
    makeScene: function () { return new TrigScene({ home: SIX_BOX }); },
    explore: function (sc, panel) {
      var st = { t: rad(40), turns: 1, show: allShow(true), graph: false, stand: false, tri: null };
      var ctl = angleControls(st, null, { max: 360, chips: [0, 30, 45, 60, 90, 120, 135, 180, 225, 300] });
      sixScene(sc, st, function () { ctl.sync(); });
      var rot = h('button', { class: 'btn primary', type: 'button', text: 'Rotate ▶', onclick: function () { VM.newRun(); var t0 = st.t; VM.guard(async function () { await turn(st, t0, t0 + 2 * PI, 12000); st.t = t0; ctl.sync(); }); } });
      panel.appendChild(h('div', { class: 'row' }, ctl.el, rot));
      var row = h('div', { class: 'row' });
      ORDER.forEach(function (k) { var b = toggle(k + ' (' + FN[k].name + ')', true, function (on) { st.show[k] = on; VM.requestDraw(); }); b.style.borderColor = FN[k].color; b.style.color = FN[k].color; row.appendChild(b); });
      panel.appendChild(row);
      var tri = {};
      panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'label', text: 'Same-shape triangles:' }),
        toggle('OXA: cos, sin, 1', false, function (on) { tri.oxa = on; st.tri = tri; VM.requestDraw(); }),
        toggle('OCD: 1, tan, sec', false, function (on) { tri.ocd = on; st.tri = tri; VM.requestDraw(); }),
        toggle('OFE: cot, 1, csc', false, function (on) { tri.ofe = on; st.tri = tri; VM.requestDraw(); })));
    },
    chapters: [
      { title: 'Six segments, one angle', run: async function (sc) {
        var st = { t: rad(40), turns: 1, show: {}, graph: false, stand: false }; sixScene(sc, st);
        await VM.say('One angle, one circle of radius 1, and six lines. Each line’s length is one of the six trig functions.');
        for (var i = 0; i < 6; i++) {
          var k = ORDER[i]; st.show[k] = true; st.focus = k; VM.requestDraw();
          await VM.say({ sin: 'Sine: straight up from the x-axis to the point.', cos: 'Cosine: across, from the center to under the point.', tan: 'Tangent: up the line that touches the circle on the right, to where the beam hits it.', csc: 'Cosecant: the beam from the center to the line along the top.', sec: 'Secant: the beam from the center to the line on the right.', cot: 'Cotangent: along the top line, from the top of the circle to where the beam hits it.' }[k]);
        }
        st.focus = null; VM.requestDraw();
        await turn(st, rad(40), rad(70), 2500);
        await turn(st, rad(70), rad(20), 3000);
      } },
      { title: 'Three triangles, one shape', run: async function (sc) {
        var st = { t: rad(35), turns: 1, show: allShow(true), graph: false, stand: false, tri: { oxa: true } }; sixScene(sc, st);
        await VM.say('The small red triangle has sides cosine, sine, and 1.');
        st.tri = { oxa: true, ocd: true }; VM.requestDraw();
        await VM.say('The purple triangle has the same angle at the center, so it is the same shape, just bigger. Its sides are 1, tangent, and secant.');
        st.tri = { oxa: true, ocd: true, ofe: true }; VM.requestDraw();
        await VM.say('And the orange one, along the top, has sides cotangent, 1, and cosecant. Same shape again.');
        await VM.say('Because they are the same shape, their sides keep the same ratios. Every trig identity comes from these three triangles and Pythagoras.');
        await turn(st, rad(35), rad(60), 3000);
      } },
      { title: 'Why those names?', run: async function (sc) {
        var st = { t: rad(40), turns: 1, show: { tan: true, sec: true }, graph: false, stand: false }; sixScene(sc, st);
        await VM.say('Tangent comes from the Latin word for touching: it is measured on the line that touches the circle.');
        await VM.say('Secant comes from the Latin word for cutting: the beam line cuts right through the circle.');
        st.show = allShow(true); st.tri = { oxa: true }; VM.requestDraw();
        await VM.say('And "co" means complement. Cosine is the sine of the complementary angle, 90 degrees minus θ. Cotangent and cosecant are the tangent and secant measured from the top instead of the side.');
        await turn(st, rad(40), rad(50), 2000);
      } },
      { title: 'All the way around', run: async function (sc) {
        var st = { t: 0, turns: 1, show: allShow(true), graph: false, stand: false }; sixScene(sc, st);
        await VM.say('Watch all six as the angle goes all the way around. Lines flip to negative, and some shoot off to infinity and come back.');
        await turn(st, 0, 2 * PI, 14000);
        await VM.say('At 0 and 180 degrees, cotangent and cosecant run away. At 90 and 270, tangent and secant do.');
      } }
    ],
    question: function (level, sc) {
      var st = { t: rad(35), turns: 1, show: {}, graph: false, stand: false, hide: true };
      var setup = function () { return async function () { sixScene(sc, st); }; };
      var reveal = function (say) { return async function () { st.hide = false; st.mono = null; st.names = true; VM.requestDraw(); await VM.say(say); }; };
      if (level <= 1) {
        var k = VM.pick(ORDER); st.show = {}; st.show[k] = true; st.mono = PINK; st.names = false; st.t = rad(VM.pick([30, 35, 40, 55, 60]));
        return choiceQ('Which function is the thick pink line?', ORDER.map(function (x) { return FN[x].name; }), ORDER.indexOf(k), { setup: setup(),
          explain: reveal('It is the ' + FN[k].name + ': ' + INFO[k].seg + '.') });
      }
      if (level === 2) {
        var k2 = VM.pick(['tan', 'cot']); st.show = {}; st.show[k2] = true; st.t = rad(45);
        var q = VM.numericQuestion('At 45°, what is ' + k2 + ' θ?', 1, { neg: false });
        q.setup = setup(); q.explain = reveal('At 45 degrees the beam meets the line exactly 1 away: ' + k2 + ' 45° = 1.');
        return q;
      }
      if (level === 3) {
        var tp = VM.pick([[0.75, 1.25], [4 / 3, 5 / 3], [2.4, 2.6]]); st.show = { tan: true, sec: true }; st.tri = { ocd: true }; st.t = Math.atan(tp[0]);
        var q3 = VM.numericQuestion('In the purple triangle the legs are 1 and tan θ = ' + VM.sig(tp[0], 3) + '. How long is the secant (the long side)? Use Pythagoras.', VM.roundTo(tp[1], 2), { neg: false, dec: true });
        q3.check = function (v) { return Math.abs(v - tp[1]) < 0.011; };
        q3.setup = setup(); q3.explain = reveal('1 + tan² = sec²: 1 + ' + VM.sig(tp[0] * tp[0], 3) + ' = ' + VM.sig(tp[1] * tp[1], 3) + ', and the square root is ' + VM.sig(tp[1], 3) + '.');
        return q3;
      }
      if (level === 4) {
        var k4 = VM.pick(['sin', 'cos', 'tan']), partner = FN[k4].recip;
        var sh4 = shuffled(FN[partner].name, VM.shuffle(ORDER.filter(function (x) { return x !== k4 && x !== partner; }).map(function (x) { return FN[x].name; })).slice(0, 3));
        st.show = {}; st.show[k4] = true; st.show[partner] = true; st.t = rad(50);
        return choiceQ('Which function is 1 divided by ' + FN[k4].name + '?', sh4.options, sh4.right, { setup: setup(),
          explain: reveal(FN[partner].name + ' = 1 / ' + FN[k4].name + '. They are reciprocal partners.') });
      }
      var k5 = VM.pick([['sec', 60, 2, 'cos 60° = ½'], ['csc', 30, 2, 'sin 30° = ½'], ['sec', 45, Math.SQRT2, 'cos 45° = √2/2']]);
      st.show = {}; st.show[k5[0]] = true; st.show[FN[k5[0]].recip] = true; st.t = rad(k5[1]);
      var q5 = VM.numericQuestion(k5[3] + '. What is ' + k5[0] + ' ' + k5[1] + '°?' + (k5[2] === 2 ? '' : ' (2 decimals)'), VM.roundTo(k5[2], 2), { neg: false, dec: k5[2] !== 2 });
      q5.check = function (v) { return Math.abs(v - k5[2]) < 0.011; };
      q5.setup = setup(); q5.explain = reveal(k5[0] + ' is 1 divided by ' + FN[FN[k5[0]].recip].name + ': ' + VM.sig(k5[2], 3) + '.');
      return q5;
    }
  });

  // ================================================================ topic: Identities as Pictures
  /** Square built on segment PQ, on the side away from point R. */
  function squareOn(P, Q, R) {
    var d = [Q[0] - P[0], Q[1] - P[1]], n = [-d[1], d[0]];
    if (n[0] * (R[0] - P[0]) + n[1] * (R[1] - P[1]) > 0) n = [-n[0], -n[1]];
    return [P, Q, [Q[0] + n[0], Q[1] + n[1]], [P[0] + n[0], P[1] + n[1]]];
  }
  function centroid(q) { var x = 0, y = 0; q.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / q.length, y / q.length]; }
  var TRI3 = {
    oxa: { names: ['cos', 'sin', '1'], eq: 'sin²θ + cos²θ = 1', pts: function (g) { return [g.c, g.Xf, g.A]; }, legs: function (t) { return [Math.cos(t), Math.sin(t), 1]; }, col: '#c92a2a' },
    ocd: { names: ['1', 'tan', 'sec'], eq: '1 + tan²θ = sec²θ', pts: function (g) { return [g.c, g.Cp, g.Dp]; }, legs: function (t) { return [1, Math.tan(t), 1 / Math.cos(t)]; }, col: PURPLE },
    ofe: { names: ['1', 'cot', 'csc'], eq: '1 + cot²θ = csc²θ', pts: function (g) { return [g.c, g.F, g.E]; }, legs: function (t) { return [1, 1 / Math.tan(t), 1 / Math.sin(t)]; }, col: ORANGE }
  };
  function idPaint(st) {
    return function (ctx, w, hh, sc) {
      var m = st.mode;
      if (m === 'sum' || m === 'double') return sumPaint(ctx, sc, st);
      if (m === 'laws') return lawsPaint(ctx, sc, st);
      var t = st.t, O = [0, 0], g = geo(t, O);
      seg(ctx, sc, [-1.6, 0], [3.2, 0], { color: C.axis, width: 1.5 }); seg(ctx, sc, [0, -1.5], [0, 3.2], { color: C.axis, width: 1.5 });
      circle(ctx, sc, O, 1, { color: CIRC, width: 2.5, fill: 'rgba(47,158,68,0.04)' });
      var lg = [{ text: 'θ = ' + angleText(cleanT(t)), color: ORANGE }];
      arc(ctx, sc, O, 0.22, 0, t, { color: ORANGE, width: 2.5 });
      if (m === 'pyth') {
        var T = TRI3[st.sub], P = T.pts(g), L = T.legs(t);
        if (st.sub === 'ocd') seg(ctx, sc, [1, -0.5], [1, 3.2], { color: 'rgba(43,138,62,0.4)', width: 1.5 });
        if (st.sub === 'ofe') seg(ctx, sc, [-0.5, 1], [3.2, 1], { color: 'rgba(12,133,153,0.4)', width: 1.5 });
        var sides = [[P[0], P[1], P[2]], [P[1], P[2], P[0]], [P[0], P[2], P[1]]], cols = ['rgba(28,126,214,0.18)', 'rgba(201,42,42,0.18)', 'rgba(112,72,232,0.18)'];
        if (st.squares !== false) sides.forEach(function (sd, i) { var q = squareOn(sd[0], sd[1], sd[2]); poly(ctx, sc, q, cols[i], cols[i].replace('0.18', '0.7'), 1.5); text(ctx, sc, centroid(q), T.names[i] + '² = ' + VM.sig(L[i] * L[i], 3), { color: C.ink, size: 14 }); });
        poly(ctx, sc, P, 'rgba(255,212,59,0.55)', T.col, 3);
        rightMark(ctx, sc, P[1], unit(P[1], P[0]), unit(P[1], P[2]), 0.1);
        sides.forEach(function (sd, i) { var mm = [(sd[0][0] + sd[1][0]) / 2, (sd[0][1] + sd[1][1]) / 2]; text(ctx, sc, mm, T.names[i], { color: T.col, size: 15 }); });
        lg.push({ text: T.eq, color: T.col }, { text: VM.sig(L[0] * L[0], 3) + ' + ' + VM.sig(L[1] * L[1], 3) + ' = ' + (st.hide ? '?' : VM.sig(L[2] * L[2], 3)), color: T.col });
        if (st.sub === 'oxa') lg.push({ text: 'the Pythagorean theorem on the unit circle', color: C.muted });
      }
      if (m === 'recip') {
        var pairs = { sec: ['oxa', 'ocd', 'sec θ / 1 = 1 / cos θ', 'so  sec θ = 1 / cos θ'], tan: ['oxa', 'ocd', 'tan θ / 1 = sin θ / cos θ', 'so  tan θ = sin θ / cos θ'],
          csc: ['oxa', 'ofe', 'csc θ / 1 = 1 / sin θ', 'so  csc θ = 1 / sin θ'], cot: ['oxa', 'ofe', 'cot θ / 1 = cos θ / sin θ', 'so  cot θ = cos θ / sin θ'] }[st.sub];
        var A1 = TRI3[pairs[0]].pts(g), B1 = TRI3[pairs[1]].pts(g);
        if (pairs[1] === 'ocd') seg(ctx, sc, [1, -0.5], [1, 3.2], { color: 'rgba(43,138,62,0.4)', width: 1.5 }); else seg(ctx, sc, [-0.5, 1], [3.2, 1], { color: 'rgba(12,133,153,0.4)', width: 1.5 });
        poly(ctx, sc, B1, 'rgba(112,72,232,0.12)', TRI3[pairs[1]].col, 2.5);
        poly(ctx, sc, A1, 'rgba(201,42,42,0.18)', TRI3.oxa.col, 2.5);
        // the matching angle θ in the bigger triangle
        if (pairs[1] === 'ofe') { var E = g.E; arc(ctx, sc, E, 0.28, PI, PI + t, { color: ORANGE, width: 2.5 }); text(ctx, sc, [E[0] - 0.42, E[1] - 0.12], 'θ', { color: ORANGE, size: 14 }); }
        var nm = { sec: [['cos', A1[0], A1[1]], ['1', A1[0], A1[2]], ['1', B1[0], B1[1]], ['sec', B1[0], B1[2]]], tan: [['cos', A1[0], A1[1]], ['sin', A1[1], A1[2]], ['1', B1[0], B1[1]], ['tan', B1[1], B1[2]]],
          csc: [['sin', A1[1], A1[2]], ['1', A1[0], A1[2]], ['1', B1[0], B1[1]], ['csc', B1[0], B1[2]]], cot: [['sin', A1[1], A1[2]], ['cos', A1[0], A1[1]], ['1', B1[0], B1[1]], ['cot', B1[1], B1[2]]] }[st.sub];
        nm.forEach(function (n, i) { text(ctx, sc, [(n[1][0] + n[2][0]) / 2, (n[1][1] + n[2][1]) / 2], n[0], { color: i < 2 ? TRI3.oxa.col : TRI3[pairs[1]].col, size: 15 }); });
        lg.push({ text: 'same shape, so the same ratios:', color: C.ink }, { text: pairs[2], color: PURPLE }, { text: pairs[3] + (st.hide ? '' : ' = ' + VM.sig(FN[st.sub].f(t), 3)), color: PURPLE });
      }
      if (m === 'mirror') {
        var A = g.A, B;
        if (st.sub === 'co') { line(ctx, sc, O, [1, 1], { color: 'rgba(29,36,51,0.35)', width: 2, dash: [8, 6] }); B = [A[1], A[0]]; text(ctx, sc, [1.25, 1.25], 'mirror y = x', { color: C.muted, size: 13, dx: 30 }); }
        else { B = [A[0], -A[1]]; text(ctx, sc, [1.3, 0], 'mirror: the x-axis', { color: C.muted, size: 13, dy: -14, dx: 40 }); }
        poly(ctx, sc, [O, [A[0], 0], A], 'rgba(201,42,42,0.15)', '#c92a2a', 2);
        poly(ctx, sc, st.sub === 'co' ? [O, [0, B[1]], B] : [O, [B[0], 0], B], 'rgba(28,126,214,0.15)', '#1c7ed6', 2);
        seg(ctx, sc, A, B, { color: C.muted, width: 1.5, dash: [3, 4] });
        dot(ctx, sc, A, { color: NAVY, r: 7 }); dot(ctx, sc, B, { color: '#1c7ed6', r: 7 });
        if (st.sub === 'co') {
          arc(ctx, sc, O, 0.32, PI / 2 - t, PI / 2, { color: '#1c7ed6', width: 2.5 });
          label(ctx, sc, B, '90° − θ: (' + VM.sig(B[0], 2) + ', ' + VM.sig(B[1], 2) + ')', { color: '#1c7ed6' });
          lg.push({ text: 'the point at 90° − θ swaps across and up:', color: C.ink }, { text: 'cos(90° − θ) = sin θ', color: '#1c7ed6' }, { text: 'sin(90° − θ) = cos θ', color: '#1c7ed6' });
        } else {
          arc(ctx, sc, O, 0.32, -t, 0, { color: '#1c7ed6', width: 2.5 });
          label(ctx, sc, B, '−θ: (' + VM.sig(B[0], 2) + ', ' + VM.sig(B[1], 2) + ')', { color: '#1c7ed6', dy: 26 });
          lg.push({ text: 'turning backward flips only the height:', color: C.ink }, { text: 'cos(−θ) = cos θ   (cosine is even)', color: '#1c7ed6' }, { text: 'sin(−θ) = −sin θ   (sine is odd)', color: '#1c7ed6' });
        }
        label(ctx, sc, A, 'θ: (' + VM.sig(A[0], 2) + ', ' + VM.sig(A[1], 2) + ')', st.sub === 'co' && A[0] > A[1] ? { color: NAVY, dx: 70, dy: 0 } : st.sub === 'co' ? { color: NAVY, dx: -70, dy: 0 } : { color: NAVY });
      }
      if (st.key !== false) VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
      if (sc.angleHandle) { sc.angleHandle.x = g.A[0]; sc.angleHandle.y = g.A[1]; sc.angleHandle.hidden = false; }
    };
  }
  /** The angle-sum rectangle: a triangle with angle β stacked on a triangle with angle α. */
  function sumPaint(ctx, sc, st) {
    var a = rad(st.a), b = rad(st.mode === 'double' ? st.a : st.b), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    var O = [0, 0], P = [cb * ca, cb * sa], Q = [P[0] - sb * sa, P[1] + sb * ca], R1 = [P[0], 0], R2 = [P[0], Q[1]], R3 = [0, Q[1]];
    if (sc.angleHandle) sc.angleHandle.hidden = true;
    poly(ctx, sc, [O, R1, R2, R3], 'rgba(255,212,59,0.12)', 'rgba(29,36,51,0.5)', 2);
    poly(ctx, sc, [O, R1, P], 'rgba(28,126,214,0.15)', null); poly(ctx, sc, [P, R2, Q], 'rgba(201,42,42,0.15)', null); poly(ctx, sc, [O, Q, R3], 'rgba(112,72,232,0.12)', null);
    seg(ctx, sc, O, P, { color: '#1c7ed6', width: 4 }); seg(ctx, sc, P, Q, { color: '#c92a2a', width: 4 }); seg(ctx, sc, O, Q, { color: NAVY, width: 4 });
    rightMark(ctx, sc, P, unit(P, O), unit(P, Q), 0.06);
    arc(ctx, sc, O, 0.16, 0, a, { color: ORANGE, width: 3 }); arc(ctx, sc, O, 0.24, a, a + b, { color: GREEN, width: 3 });
    text(ctx, sc, [0.3 * Math.cos(a / 2), 0.3 * Math.sin(a / 2)], 'α', { color: ORANGE, size: 15 }); text(ctx, sc, [0.38 * Math.cos(a + b / 2), 0.38 * Math.sin(a + b / 2)], st.mode === 'double' ? 'α' : 'β', { color: GREEN, size: 15 });
    var B = st.mode === 'double' ? 'α' : 'β';
    var tl = function (p, s, o) { text(ctx, sc, p, s, Object.assign({ size: 13, weight: 750 }, o)); };
    tl([P[0] / 2, 0], 'cos α cos ' + B, { color: '#1c7ed6', dy: 14 });
    tl([P[0], P[1] / 2], 'sin α cos ' + B, { color: '#1c7ed6', align: 'left', dx: 8 });
    tl([P[0], (P[1] + Q[1]) / 2], 'cos α sin ' + B, { color: '#c92a2a', align: 'left', dx: 8 });
    tl([(Q[0] + R2[0]) / 2, Q[1]], 'sin α sin ' + B, { color: '#c92a2a', dy: -13 });
    tl([Q[0] / 2, Q[1]], 'cos(α + ' + B + ')', { color: NAVY, dy: -13 });
    tl([0, Q[1] / 2], 'sin(α + ' + B + ')', { color: NAVY, align: 'right', dx: -8 });
    tl([(P[0]) / 2 + 0.02, P[1] / 2 + 0.05], 'cos ' + B, { color: '#1c7ed6', dx: -22, dy: -10 });
    tl([(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], 'sin ' + B, { color: '#c92a2a', dx: -18, dy: -10 });
    tl([Q[0] / 2, Q[1] / 2], '1', { color: NAVY, dx: -10, dy: -10 });
    var s1 = Math.sin(a + b), c1 = Math.cos(a + b), lg;
    if (st.mode === 'double') lg = [{ text: 'α = β = ' + fmt(st.a) + '°', color: ORANGE }, { text: 'sin 2α = 2 sin α cos α = ' + (st.hide ? '?' : VM.sig(s1, 3)), color: NAVY }, { text: 'cos 2α = cos²α − sin²α = ' + (st.hide ? '?' : VM.sig(c1, 3)), color: NAVY }];
    else lg = [{ text: 'α = ' + fmt(st.a) + '°,  β = ' + fmt(st.b) + '°', color: ORANGE }, { text: 'left side = right side:', color: C.muted }, { text: 'sin(α + β) = sin α cos β + cos α sin β = ' + (st.hide ? '?' : VM.sig(s1, 3)), color: NAVY }, { text: 'top = bottom − piece:', color: C.muted }, { text: 'cos(α + β) = cos α cos β − sin α sin β = ' + (st.hide ? '?' : VM.sig(c1, 3)), color: NAVY }];
    if (st.key !== false) VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
  }
  function lawsPaint(ctx, sc, st) {
    if (sc.angleHandle) sc.angleHandle.hidden = true;
    var A = [st.A.x, st.A.y], B = [st.B.x, st.B.y], Cc = [st.C.x, st.C.y];
    var a = Math.hypot(B[0] - Cc[0], B[1] - Cc[1]), b = Math.hypot(Cc[0] - A[0], Cc[1] - A[1]), c = Math.hypot(A[0] - B[0], A[1] - B[1]);
    var ang = function (P, Q, R) { var u = unit(P, Q), v = unit(P, R); return Math.acos(VM.clamp(u[0] * v[0] + u[1] * v[1], -1, 1)); };
    var aA = ang(A, B, Cc), aB = ang(B, Cc, A), aC = ang(Cc, A, B);
    var area2 = (B[0] - A[0]) * (Cc[1] - A[1]) - (B[1] - A[1]) * (Cc[0] - A[0]);
    if (st.circ && Math.abs(area2) > 1e-6) {
      var d = 2 * area2, ux = ((A[0] * A[0] + A[1] * A[1]) * (B[1] - Cc[1]) + (B[0] * B[0] + B[1] * B[1]) * (Cc[1] - A[1]) + (Cc[0] * Cc[0] + Cc[1] * Cc[1]) * (A[1] - B[1])) / d;
      var uy = ((A[0] * A[0] + A[1] * A[1]) * (Cc[0] - B[0]) + (B[0] * B[0] + B[1] * B[1]) * (A[0] - Cc[0]) + (Cc[0] * Cc[0] + Cc[1] * Cc[1]) * (B[0] - A[0])) / d;
      var Rr = Math.hypot(A[0] - ux, A[1] - uy);
      circle(ctx, sc, [ux, uy], Rr, { color: GREEN, width: 2, dash: [7, 6], fill: 'rgba(43,138,62,0.04)' });
      seg(ctx, sc, [ux - Rr, uy], [ux + Rr, uy], { color: GREEN, width: 2, alpha: 0.6 }); text(ctx, sc, [ux, uy], 'diameter 2R = ' + VM.sig(2 * Rr, 3), { color: GREEN, size: 13, dy: -12 });
    }
    poly(ctx, sc, [A, B, Cc], 'rgba(255,212,59,0.35)', C.ink, 2.5);
    [[A, B, Cc, aA, 'A'], [B, Cc, A, aB, 'B'], [Cc, A, B, aC, 'C']].forEach(function (v) {
      var u = unit(v[0], v[1]), w2 = unit(v[0], v[2]), a0 = Math.atan2(u[1], u[0]), a1 = Math.atan2(w2[1], w2[0]), da = a1 - a0;
      while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
      arc(ctx, sc, v[0], 0.45, a0, a0 + da, { color: ORANGE, width: 2.5 });
      var mid = a0 + da / 2; text(ctx, sc, [v[0][0] + 0.85 * Math.cos(mid), v[0][1] + 0.85 * Math.sin(mid)], fmt(Math.round(deg(v[3]))) + '°', { color: ORANGE, size: 13 });
    });
    var ms = function (P, Q, s, col) { text(ctx, sc, [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], s, { color: col, size: 15 }); };
    ms(B, Cc, 'a = ' + (st.hide ? '?' : VM.sig(a, 3)), '#c92a2a'); ms(Cc, A, 'b = ' + VM.sig(b, 3), '#1c7ed6'); ms(A, B, 'c = ' + VM.sig(c, 3), PURPLE);
    var lg = st.law === 'cos'
      ? [{ text: 'Law of Cosines', color: C.ink }, { text: 'c² = a² + b² − 2ab·cos C', color: PURPLE }, { text: VM.sig(c * c, 3) + ' = ' + VM.sig(a * a, 3) + ' + ' + VM.sig(b * b, 3) + ' − ' + VM.sig(2 * a * b * Math.cos(aC), 3), color: PURPLE }, { text: aC > PI / 2 - 1e-3 && aC < PI / 2 + 1e-3 ? 'C is 90°: cos C = 0, so it is just Pythagoras!' : 'when C = 90° the extra part is 0: Pythagoras', color: C.muted }]
      : [{ text: 'Law of Sines', color: C.ink }, { text: 'a / sin A = ' + VM.sig(a / Math.sin(aA), 3), color: '#c92a2a' }, { text: 'b / sin B = ' + VM.sig(b / Math.sin(aB), 3), color: '#1c7ed6' }, { text: 'c / sin C = ' + VM.sig(c / Math.sin(aC), 3), color: PURPLE }, { text: 'all equal: the diameter of the circle through A, B, C', color: GREEN }];
    if (st.key !== false) VM.drawLegend(ctx, lg, 12, 12, { size: 15 });
  }
  var ID_BOX = [-1.9, 3.4, -1.6, 2.6];
  function idBox(st) {
    if (st.mode === 'pyth') return { oxa: [-1.5, 2.2, -1.3, 1.95], ocd: [-1.6, 2.6, -1.3, 2.6], ofe: [-1.4, 3.4, -1.9, 2.9] }[st.sub];
    if (st.mode === 'recip') return [-1.3, 2.5, -1.2, 1.9];
    if (st.mode === 'mirror') return [-1.6, 2.0, -1.45, 1.55];
    return ID_BOX;
  }
  function idScene(sc, st, onChange) {
    sc.handles = []; sc.angleHandle = null; sc.paint = idPaint(st);
    if (st.mode === 'laws') { st.A = sc.handle(st.A.x, st.A.y, { color: NAVY, label: 'A' }); st.B = sc.handle(st.B.x, st.B.y, { color: NAVY, label: 'B' }); st.C = sc.handle(st.C.x, st.C.y, { color: NAVY, label: 'C' }); sc.homeBox = st.box || [-1.5, 7.5, -1.8, 5.5]; }
    else if (st.mode === 'sum' || st.mode === 'double') sc.homeBox = [-0.75, 1.55, -0.3, 1.3];
    else { angleHandle(sc, st, onChange); sc.homeBox = idBox(st); }
    sc.home(false);
  }
  function idState(o) { return Object.assign({ mode: 'pyth', sub: 'oxa', t: rad(35), turns: 1, a: 30, b: 25, law: 'sin', circ: true, A: { x: 0, y: 0 }, B: { x: 6, y: 0 }, C: { x: 2, y: 3.5 } }, o || {}); }
  VM.topics.push({
    id: 'identities', world: 'trig', title: 'Identities as Pictures', icon: '≡',
    makeScene: function () { return new TrigScene({ home: ID_BOX }); },
    explore: function (sc, panel) {
      var st = idState();
      var ctl = angleControls(st, function () { st.t = VM.clamp(st.t, rad(5), rad(85)); }, { min: 5, max: 85, chips: [30, 45, 60] });
      var subRows = {
        pyth: segBtns([['oxa', 'sin² + cos² = 1'], ['ocd', '1 + tan² = sec²'], ['ofe', '1 + cot² = csc²']], 'oxa', function (v) { st.sub = v; VM.requestDraw(); }),
        recip: segBtns([['sec', 'sec = 1/cos'], ['csc', 'csc = 1/sin'], ['tan', 'tan = sin/cos'], ['cot', 'cot = cos/sin']], 'sec', function (v) { st.sub = v; VM.requestDraw(); }),
        mirror: segBtns([['co', 'Co-functions (90° − θ)'], ['neg', 'Even and odd (−θ)']], 'co', function (v) { st.sub = v; VM.requestDraw(); })
      };
      var SA = VM.slider({ name: 'α (°)', value: 30, min: 5, max: 60, step: 1, onInput: function (v) { st.a = v; VM.requestDraw(); } });
      var SB = VM.slider({ name: 'β (°)', value: 25, min: 5, max: 40, step: 1, onInput: function (v) { st.b = v; VM.requestDraw(); } });
      var sumRow = h('div', { class: 'row' }, SA.el, SB.el);
      var lawRow = h('div', { class: 'row' }, segBtns([['sin', 'Law of Sines'], ['cos', 'Law of Cosines']], 'sin', function (v) { st.law = v; VM.requestDraw(); }), toggle('Circle through A, B, C', true, function (on) { st.circ = on; VM.requestDraw(); }), h('span', { class: 'kid', text: 'Drag A, B and C.' }));
      var angRow = h('div', { class: 'row' }, ctl.el), subHolder = h('div', { class: 'row' });
      function setMode(m) {
        var keep = { a: st.a, b: st.b, t: st.t };
        st.mode = m; if (subRows[m]) st.sub = { pyth: 'oxa', recip: 'sec', mirror: 'co' }[m];
        subHolder.innerHTML = ''; if (subRows[m]) { subRows[m] = rebuildSeg(m); subHolder.appendChild(subRows[m]); }
        angRow.hidden = !(m === 'pyth' || m === 'recip' || m === 'mirror'); sumRow.hidden = !(m === 'sum' || m === 'double'); SB.el.hidden = m === 'double'; lawRow.hidden = m !== 'laws';
        Object.assign(st, keep);
        idScene(sc, st, function () { ctl.sync(); });
      }
      function rebuildSeg(m) {
        var items = { pyth: [['oxa', 'sin² + cos² = 1'], ['ocd', '1 + tan² = sec²'], ['ofe', '1 + cot² = csc²']], recip: [['sec', 'sec = 1/cos'], ['csc', 'csc = 1/sin'], ['tan', 'tan = sin/cos'], ['cot', 'cot = cos/sin']], mirror: [['co', 'Co-functions (90° − θ)'], ['neg', 'Even and odd (−θ)']] }[m];
        return segBtns(items, st.sub, function (v) { st.sub = v; sc.homeBox = idBox(st); sc.home(false); });
      }
      panel.appendChild(h('div', { class: 'row' }, segBtns([['pyth', 'Pythagorean'], ['recip', 'Reciprocal & quotient'], ['mirror', 'Mirrors'], ['sum', 'Adding angles'], ['double', 'Double angles'], ['laws', 'Any triangle']], 'pyth', setMode)));
      panel.appendChild(subHolder); panel.appendChild(angRow); panel.appendChild(sumRow); panel.appendChild(lawRow);
      setMode('pyth');
    },
    chapters: [
      { title: 'sin² + cos² = 1 is Pythagoras', run: async function (sc) {
        var st = idState({ squares: false }); idScene(sc, st);
        await VM.say('The little right triangle in the unit circle has legs cosine and sine, and a hypotenuse of 1.');
        st.squares = true; VM.requestDraw();
        await VM.say('Build squares on its sides. By Pythagoras, the two small squares add up to the big one, which is 1 × 1.');
        await VM.say('So sin² θ + cos² θ = 1, for every angle. It is the most used identity of all.');
        await turn(st, rad(35), rad(70), 3000);
      } },
      { title: 'Two more from the bigger triangles', run: async function (sc) {
        var st = idState({ sub: 'ocd' }); idScene(sc, st);
        await VM.say('The purple triangle has legs 1 and tangent, and the secant as its long side. Pythagoras again: 1 + tan² θ = sec² θ.');
        await turn(st, rad(35), rad(55), 2500);
        st.sub = 'ofe'; sc.homeBox = idBox(st); sc.home(false);
        await VM.say('And the orange one along the top: legs 1 and cotangent, long side cosecant. So 1 + cot² θ = csc² θ.');
        await turn(st, rad(55), rad(30), 2500);
      } },
      { title: 'Reciprocals from same-shape triangles', run: async function (sc) {
        var st = idState({ mode: 'recip', sub: 'sec' }); idScene(sc, st);
        await VM.say('The red triangle and the purple triangle have the same shape. In the red one, the long side divided by the bottom is 1 over cosine.');
        await VM.say('In the purple one, the same ratio is secant over 1. They must be equal, so secant is 1 divided by cosine.');
        st.sub = 'csc'; sc.homeBox = idBox(st); sc.home(false);
        await VM.say('The same idea with the orange triangle on top gives cosecant = 1 divided by sine. Notice the angle θ shows up again at the far corner.');
        await turn(st, rad(35), rad(55), 2500);
      } },
      { title: 'Tangent is sine over cosine', run: async function (sc) {
        var st = idState({ mode: 'recip', sub: 'tan' }); idScene(sc, st);
        await VM.say('In the red triangle, up divided by across is sine over cosine. In the purple triangle, up divided by across is tangent over 1.');
        await VM.say('Same shape, same ratio: tan θ = sin θ / cos θ.');
        st.sub = 'cot'; VM.requestDraw();
        await VM.say('And from the top triangle: cot θ = cos θ / sin θ.');
        await turn(st, rad(35), rad(65), 2500);
      } },
      { title: 'Mirrors: co-functions, even and odd', run: async function (sc) {
        var st = idState({ mode: 'mirror', sub: 'co' }); idScene(sc, st);
        await VM.say('Reflect the point in the diagonal line y = x. The new point is at 90 degrees minus θ, and its across and up have swapped.');
        await VM.say('So cos(90° − θ) = sin θ. That is what the "co" in cosine means: the sine of the complementary angle.');
        await turn(st, rad(35), rad(60), 2500);
        st.sub = 'neg'; VM.requestDraw();
        await VM.say('Now reflect in the x-axis: turning backward by θ. Across stays the same, up flips sign.');
        await VM.say('cos(−θ) = cos θ, so cosine is called even. sin(−θ) = −sin θ, so sine is called odd.');
      } },
      { title: 'Adding angles: the rectangle', run: async function (sc) {
        var st = idState({ mode: 'sum', a: 30, b: 25 }); idScene(sc, st);
        await VM.say('Stack a right triangle with angle β on top of one with angle α. The top triangle has hypotenuse 1, so its sides are cos β and sin β.');
        await VM.say('Fit a rectangle around them. Each little piece is a product, like cos α times cos β.');
        await VM.say('The left side is sin(α + β). The right side is made of two pieces. They are the same height, so sin(α + β) = sin α cos β + cos α sin β.');
        await VM.say('The top is cos(α + β). It is the bottom minus a little piece: cos(α + β) = cos α cos β − sin α sin β.');
        await VM.tween(3000, function (k) { st.a = Math.round(30 + 15 * k); st.b = Math.round(25 + 10 * k); });
      } },
      { title: 'Double angles', run: async function (sc) {
        var st = idState({ mode: 'double', a: 25 }); idScene(sc, st);
        await VM.say('Make both angles the same, α and α. Then α + α is 2α.');
        await VM.say('The rectangle says: sin 2α = 2 sin α cos α, and cos 2α = cos² α − sin² α.');
        await VM.tween(3000, function (k) { st.a = Math.round(25 + 15 * k); });
      } },
      { title: 'Law of Sines and Law of Cosines', run: async function (sc) {
        var st = idState({ mode: 'laws', law: 'sin' }); idScene(sc, st);
        await VM.say('These work for any triangle, not just right ones. Each side divided by the sine of the angle across from it gives the same number.');
        await VM.say('And that number is the diameter of the circle through all three corners. That is the Law of Sines.');
        st.law = 'cos'; VM.requestDraw();
        await VM.say('The Law of Cosines is Pythagoras with a correction: c² = a² + b² − 2ab cos C. When C is a right angle, cos C is 0 and it is just Pythagoras.');
        await VM.tween(2500, function (k) { st.C.x = VM.roundTo(2 + 4 * k, 1); st.C.y = VM.roundTo(3.5 - 0.5 * k, 1); });
      } }
    ],
    question: function (level, sc) {
      var st = idState({ hide: true });
      var setup = function () { return async function () { idScene(sc, st); }; };
      var reveal = function (say) { return async function () { st.hide = false; VM.requestDraw(); await VM.say(say); }; };
      if (level <= 1) {
        var d = VM.pick([20, 35, 50, 70]); st.t = rad(d);
        var q = VM.numericQuestion('For θ = ' + d + '°, what is sin²θ + cos²θ?', 1, { neg: false });
        q.setup = setup(); q.explain = reveal('Always 1: the two squares on the legs add up to the square on the radius, 1.');
        return q;
      }
      if (level === 2) {
        var p = VM.pick([[0.6, 0.8], [0.8, 0.6], [0.28, 0.96]]); st.t = Math.asin(p[0]);
        var q2 = VM.numericQuestion('sin θ = ' + fmt(p[0]) + ' and θ is less than 90°. What is cos θ?', p[1], { neg: false });
        q2.setup = setup(); q2.explain = reveal('cos² θ = 1 − ' + fmt(p[0]) + '² = ' + fmt(VM.roundTo(1 - p[0] * p[0], 4)) + ', so cos θ = ' + fmt(p[1]) + '.');
        return q2;
      }
      if (level === 3) {
        if (Math.random() < 0.5) {
          st.mode = 'mirror'; st.sub = 'co';
          var o3 = ['sin θ', 'cos θ', '−sin θ', 'tan θ'];
          return choiceQ('cos(90° − θ) equals…', o3, 0, { setup: setup(), explain: reveal('The mirror in y = x swaps across and up: cos(90° − θ) = sin θ.') });
        }
        st.mode = 'mirror'; st.sub = 'neg';
        var o4 = ['−sin θ', 'sin θ', 'cos θ', '−cos θ'];
        return choiceQ('sin(−θ) equals…', o4, 0, { setup: setup(), explain: reveal('Turning backward flips the height: sin(−θ) = −sin θ.') });
      }
      if (level === 4) {
        st.mode = 'sum'; st.a = 30; st.b = 25; st.hide = true;
        var o5 = ['sin α cos β + cos α sin β', 'sin α + sin β', 'cos α cos β − sin α sin β', 'sin α sin β + cos α cos β'];
        return choiceQ('Which one equals sin(α + β)?', o5, 0, { setup: setup(), explain: reveal('The left side of the rectangle equals the two pieces on the right: sin α cos β + cos α sin β.') });
      }
      var L = VM.pick([[5, 8, 60, 7], [3, 5, 120, 7], [16, 10, 60, 14], [7, 8, 120, 13], [8, 3, 60, 7]]);
      var ar = rad(L[2]), Cp = { x: L[1] * Math.cos(ar), y: L[1] * Math.sin(ar) };
      st.mode = 'laws'; st.law = 'cos'; st.circ = false; st.key = false;
      st.A = { x: 0, y: 0 }; st.B = { x: L[0], y: 0 }; st.C = { x: Cp.x, y: Cp.y };
      var xs = [0, L[0], Cp.x], pad = 0.18 * Math.max(L[0], L[1]);
      st.box = [Math.min.apply(null, xs) - pad, Math.max.apply(null, xs) + pad, -pad, Cp.y + pad];
      var q5 = VM.numericQuestion('Two sides are ' + L[0] + ' and ' + L[1] + ', with a ' + L[2] + '° angle between them. How long is the third side? (c² = a² + b² − 2ab·cos C, and cos ' + L[2] + '° = ' + (L[2] === 60 ? '½' : '−½') + ')', L[3], { neg: false });
      q5.setup = setup();
      q5.explain = async function () { await VM.say('c² = ' + (L[0] * L[0]) + ' + ' + (L[1] * L[1]) + (L[2] === 60 ? ' − ' : ' + ') + (L[0] * L[1]) + ' = ' + (L[3] * L[3]) + ', so c = ' + L[3] + '.'); };
      return q5;
    }
  });

  // ---------------------------------------------------------------- the six function sections, and the tab order
  ORDER.forEach(makeFnTopic);
  var TRIG_ORDER = ['pythag', 'ratios', 'unit', 'sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'allsix', 'identities'];
  var trig = VM.topics.filter(function (t) { return t.world === 'trig'; }), others = VM.topics.filter(function (t) { return t.world !== 'trig'; });
  trig.sort(function (a, b) { return TRIG_ORDER.indexOf(a.id) - TRIG_ORDER.indexOf(b.id); });
  var at = others.findIndex(function (t) { return t.world === '3d' || t.world === 'calc'; });
  VM.topics.length = 0;
  Array.prototype.push.apply(VM.topics, at < 0 ? others.concat(trig) : others.slice(0, at).concat(trig, others.slice(at)));
})();
