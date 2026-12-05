/* Visual Math — the 3D tab.
 * Scene3D: a view you can turn (drag) and zoom (pinch) that draws points,
 * lines, flat faces and surfaces sorted far → near, with simple shading.
 * Topics: Points in Space, Slices & Maps, Surfaces, Building Dimensions.
 * (Two Inputs lives in vm-func.js and sits in this tab too.)
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt, h = VM.h;
  VM.topics = VM.topics || [];
  var AXC = ['#d9480f', '#2b8a3e', '#1c64c4'];          // x, y, z
  var PI = Math.PI;

  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function css(rgb, k, a) {
    k = k == null ? 1 : k;
    return 'rgba(' + Math.round(VM.clamp(rgb[0] * k, 0, 255)) + ',' + Math.round(VM.clamp(rgb[1] * k, 0, 255)) + ',' + Math.round(VM.clamp(rgb[2] * k, 0, 255)) + ',' + (a == null ? 1 : a) + ')';
  }
  /** Height colour: blue below zero, orange above. t in [-1, 1]. */
  VM.heatRGB = function (t) {
    t = VM.clamp(t, -1, 1);
    if (t >= 0) return [255 - 20 * t, 236 - 120 * t, 214 - 180 * t];
    t = -t; return [226 - 190 * t, 236 - 110 * t, 250 - 30 * t];
  };
  VM.hexRGB = hex; VM.css = css;
  function lerp3(a, b, t) { return [VM.lerp(a[0], b[0], t), VM.lerp(a[1], b[1], t), VM.lerp(a[2], b[2], t)]; }
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len3(a) { return Math.hypot(a[0], a[1], a[2]); }
  VM.v3 = { lerp: lerp3, sub: sub3, cross: cross, len: len3 };

  // ================================================================ Scene3D
  // The scene shows a WINDOW of the world: x in cx ± hx, y in cy ± hy, z in cz ± hz,
  // drawn in a fixed box. Zooming changes the window (like a graphing calculator),
  // so surfaces are re-drawn over more or less of the plane and the axes relabel.
  var U = 5;   // half-size of the drawing box across; up it is ±this.uz (opts.boxZ × U, default 0.75)
  function Scene3D(opts) {
    opts = opts || {};
    var self = this, R = opts.range || 5, UZ = this.uz = U * (opts.boxZ || 0.75);
    this.win0 = { cx: 0, cy: 0, cz: 0, hx: R, hy: R, hz: R * UZ / U / (opts.zScale || 1) };
    this.win = Object.assign({}, this.win0);
    this.view0 = { yaw: opts.yaw != null ? opts.yaw : -2.15, pitch: opts.pitch != null ? opts.pitch : 0.42 };
    this.yaw = this.view0.yaw; this.pitch = this.view0.pitch;
    this.lift = opts.lift || 0;
    this.render = null; this.overlay = null; this.onTap = null; this.hint = true; this.legend = null;
    this.cam = {
      zoomAt: function (px, py, f) {
        var w = self.win, k = VM.clamp(1 / f, 1e-4 / w.hx, 1e5 / w.hx);
        w.hx *= k; w.hy *= k; w.hz *= k;
      },
      panBy: function () {}
    };
  }
  /** `range` = half-width of the x/y window; setting it also sets the home window. */
  Object.defineProperty(Scene3D.prototype, 'range', {
    get: function () { return this.win.hx; },
    set: function (v) { var zs = this.win.hx / this.win.hz; this.win.hx = this.win.hy = v; this.win.hz = v / zs; this.win.cx = this.win.cy = this.win.cz = 0; this.win0 = Object.assign({}, this.win); }
  });
  /** `zScale` = how much taller z is drawn than x (1 = true shape). */
  Object.defineProperty(Scene3D.prototype, 'zScale', {
    get: function () { return this.win.hx * this.uz / (U * this.win.hz); },
    set: function (v) { this.win.hz = this.win.hx * this.uz / U / v; this.win0.hz = this.win0.hx * this.uz / U / v; }
  });
  /** Set the window from ranges; asHome makes it the reset window too. */
  Scene3D.prototype.setWindow = function (x0, x1, y0, y1, z0, z1, asHome) {
    this.win = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2 };
    if (asHome) this.win0 = Object.assign({}, this.win);
    VM.sceneChanged();
  };
  /** Current window as ranges. */
  Scene3D.prototype.box = function () {
    var w = this.win;
    return { x0: w.cx - w.hx, x1: w.cx + w.hx, y0: w.cy - w.hy, y1: w.cy + w.hy, z0: w.cz - w.hz, z1: w.cz + w.hz };
  };
  Scene3D.prototype.home = function (animate) {
    var self = this, a = { yaw: this.yaw, pitch: this.pitch, w: Object.assign({}, this.win) }, b = this.view0, w0 = this.win0;
    if (!animate) { this.yaw = b.yaw; this.pitch = b.pitch; this.win = Object.assign({}, w0); VM.sceneChanged(); return Promise.resolve(); }
    return VM.tween(600, function (k) {
      self.yaw = VM.lerp(a.yaw, b.yaw, k); self.pitch = VM.lerp(a.pitch, b.pitch, k);
      ['cx', 'cy', 'cz', 'hx', 'hy', 'hz'].forEach(function (q) { self.win[q] = VM.lerp(a.w[q], w0[q], k); });
      if (k >= 1) VM.sceneChanged();
    });
  };
  Scene3D.prototype.clear = function () { VM.requestDraw(); };
  /** Animate the view to (yaw, pitch). */
  Scene3D.prototype.turnTo = function (yaw, pitch, dur) {
    var self = this, y0 = this.yaw, p0 = this.pitch;
    while (yaw - y0 > PI) yaw -= 2 * PI;
    while (y0 - yaw > PI) yaw += 2 * PI;
    return VM.tween(dur || 900, function (k) { self.yaw = VM.lerp(y0, yaw, k); self.pitch = VM.lerp(p0, pitch, k); });
  };
  Scene3D.prototype.spin = function (turns, dur) {
    var self = this, y0 = this.yaw;
    return VM.tween(dur || 5000, function (k) { self.yaw = y0 + 2 * PI * turns * k; }, VM.ease.inOut);
  };
  Scene3D.prototype.dragStage = function (dx, dy) {
    this.yaw += dx * 0.01;
    this.pitch = VM.clamp(this.pitch + dy * 0.006, -0.1, PI / 2);
  };
  Scene3D.prototype.tap = function (px, py) { if (this.onTap) this.onTap(px, py); };
  Scene3D.prototype.frame = function (w, h) {
    // fit the whole window box, whichever way it is turned
    var cp = Math.cos(this.pitch), sp = Math.abs(Math.sin(this.pitch)), UZ = this.uz;
    var s = Math.min(w * 0.94 / (2 * U * Math.SQRT2), h * 1.06 / (2 * (UZ * cp + U * Math.SQRT2 * sp)));
    this._f = { s: s, cx: w / 2, cy: h / 2 + h * this.lift, cY: Math.cos(this.yaw), sY: Math.sin(this.yaw), cp: Math.cos(this.pitch), sp: Math.sin(this.pitch) };
    var f = this._f, V = [-f.cp * f.sY, -f.cp * f.cY, f.sp];
    var L = [V[0] + 0.35 * f.cY, V[1] - 0.35 * f.sY, V[2] + 0.7], n = len3(L);
    this._light = [L[0] / n, L[1] / n, L[2] / n];
  };
  /** World → box coordinates (the box is ±U across, ±UZ up). */
  Scene3D.prototype.B = function (x, y, z) { var w = this.win; return [(x - w.cx) * U / w.hx, (y - w.cy) * U / w.hy, (z - w.cz) * this.uz / w.hz]; };
  /** World (x, y, z) → screen {x, y, d}; d grows toward the viewer. */
  Scene3D.prototype.P = function (x, y, z) {
    var f = this._f, w = this.win;
    x = (x - w.cx) * U / w.hx; y = (y - w.cy) * U / w.hy; z = (z - w.cz) * this.uz / w.hz;
    var xr = x * f.cY - y * f.sY, yr = x * f.sY + y * f.cY;
    return { x: f.cx + xr * f.s, y: f.cy - (z * f.cp + yr * f.sp) * f.s, d: -yr * f.cp + z * f.sp };
  };
  /** Screen pixels per world unit along axis k (0 x, 1 y, 2 z). */
  Scene3D.prototype.ppu = function (k) { var w = this.win; return this._f.s * [U / w.hx, U / w.hy, this.uz / w.hz][k]; };
  Scene3D.prototype.draw = function (ctx, w, h) {
    this.frame(w, h);
    var items = [], labels = [];
    var r = new Render(this, items, labels);
    if (this.render) this.render(r, w, h);
    items.sort(function (a, b) { return a.d - b.d; });
    for (var i = 0; i < items.length; i++) items[i].draw(ctx);
    labels.forEach(function (l) {
      var p = l.p;
      VM.bubble(ctx, l.text, p.x + (l.o.dx || 0), p.y + (l.o.dy == null ? -24 : l.o.dy), { color: l.o.color || C.ink, size: l.o.size || 15, border: l.o.border });
    });
    if (this.overlay) this.overlay(ctx, w, h, this);
    var lg = typeof this.legend === 'function' ? this.legend() : this.legend;
    if (lg && lg.length) VM.drawLegend(ctx, lg, 12, 12);
    if (this.hint) {
      ctx.font = VM.font(14, 650); ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillText('Drag to turn • pinch or ± to zoom the window', 12, h - 8);
    }
  };
  VM.Scene3D = Scene3D;

  /** A small key in the corner: [{text, color}] — used to show each curve's equation. */
  /** Pop-up to type the 3D window (x, y, z ranges). */
  VM.windowPopup = function (sc) {
    var pop = VM.h('div', { class: 'popup-veil' }), box = VM.h('div', { class: 'popup-box' });
    box.appendChild(VM.h('div', { class: 'popup-title', text: 'Window' }));
    var grid = VM.h('div', { class: 'wingrid' });
    var b = sc.box(), vals = { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1 };
    function apply() { if (vals.x1 > vals.x0 && vals.y1 > vals.y0 && vals.z1 > vals.z0) sc.setWindow(vals.x0, vals.x1, vals.y0, vals.y1, vals.z0, vals.z1); }
    [['x', 'x0', 'x1'], ['y', 'y0', 'y1'], ['z', 'z0', 'z1']].forEach(function (row) {
      grid.appendChild(VM.h('span', { class: 'wl', text: row[0] + ' from' }));
      [row[1], row[2]].forEach(function (k, i) {
        var chip = VM.h('button', { class: 'sv', type: 'button', text: fmt(VM.roundTo(vals[k], 3)), onclick: function () {
          VM.keypadPopup({ title: row[0] + (i ? ' up to' : ' from'), neg: true, dec: true, onSubmit: function (v) { vals[k] = v; chip.textContent = fmt(v); apply(); } });
        } });
        grid.appendChild(chip);
        if (!i) grid.appendChild(VM.h('span', { class: 'wl', text: 'to' }));
      });
    });
    box.appendChild(grid);
    box.appendChild(VM.h('div', { class: 'row' },
      VM.h('button', { class: 'btn', type: 'button', text: 'Reset', onclick: function () { pop.remove(); sc.home(true); } }),
      VM.h('button', { class: 'btn primary', type: 'button', text: 'Done', onclick: function () { pop.remove(); } })));
    pop.appendChild(box);
    pop.addEventListener('click', function (e) { if (e.target === pop) pop.remove(); });
    function esc(e) { if (e.key === 'Escape' && document.body.contains(pop) && !document.querySelectorAll('.popup-veil')[1]) { pop.remove(); document.removeEventListener('keydown', esc); } }
    document.addEventListener('keydown', esc);
    document.body.appendChild(pop);
    return pop;
  };
  VM.windowButton = function (sc) { return VM.h('button', { class: 'btn', type: 'button', text: 'Window ⧉', onclick: function () { VM.windowPopup(typeof sc === 'function' ? sc() : sc); } }); };
  /** A "nice" step (1, 2, 5 × 10ⁿ) so marks are at least minPx apart. */
  VM.niceStep = function (ppu, minPx) {
    var raw = (minPx || 28) / ppu, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  };

  // ---------------------------------------------------------------- the renderer handed to scene.render
  function Render(sc, items, labels) { this.sc = sc; this.items = items; this.labels = labels; }
  Render.prototype.P = function (p) { return this.sc.P(p[0], p[1], p[2]); };
  Render.prototype.seg = function (a, b, o) {
    o = o || {};
    var pa = this.P(a), pb = this.P(b);
    this.items.push({ d: (pa.d + pb.d) / 2 + (o.bias || 0), draw: function (ctx) {
      ctx.save();
      if (o.alpha != null) ctx.globalAlpha = o.alpha;
      ctx.strokeStyle = o.color || C.ink; ctx.lineWidth = o.width || 2; ctx.lineCap = 'round';
      if (o.dash) ctx.setLineDash(o.dash);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      if (o.arrow && Math.hypot(pb.x - pa.x, pb.y - pa.y) > 10) { ctx.setLineDash([]); VM.arrowHead(ctx, pb.x, pb.y, Math.atan2(pb.y - pa.y, pb.x - pa.x), o.arrow === true ? 12 : o.arrow, o.color || C.ink); }
      ctx.restore();
    } });
  };
  /** Polyline; null entries break it. */
  Render.prototype.line = function (pts, o) {
    for (var i = 1; i < pts.length; i++) if (pts[i - 1] && pts[i]) this.seg(pts[i - 1], pts[i], o);
  };
  /** Flat face. o.rgb: [r,g,b] (shaded by the light), o.fill: css (unshaded), o.alpha, o.stroke. */
  Render.prototype.poly = function (pts, o) {
    o = o || {};
    var sc = this.sc, ps = pts.map(this.P, this), d = 0;
    ps.forEach(function (p) { d += p.d; }); d /= ps.length;
    var fill = o.fill;
    if (!fill) {
      var a = sc.B(pts[0][0], pts[0][1], pts[0][2]), b = sc.B(pts[1][0], pts[1][1], pts[1][2]), c = sc.B(pts[2][0], pts[2][1], pts[2][2]);
      var n = cross(sub3(b, a), sub3(c, a));
      var nl = len3(n) || 1, L = sc._light;
      var k = 0.58 + 0.5 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / nl);
      fill = css(o.rgb || [180, 180, 200], k, o.alpha);
    }
    this.items.push({ d: d + (o.bias || 0), draw: function (ctx) {
      ctx.beginPath();
      ps.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.stroke(); }
      else if (!o.alpha || o.alpha > 0.9) { ctx.strokeStyle = fill; ctx.lineWidth = 0.8; ctx.stroke(); }   // hide seams
    } });
  };
  Render.prototype.dot = function (p, o) {
    o = o || {};
    var q = this.P(p);
    this.items.push({ d: q.d + (o.bias == null ? 0.05 : o.bias), draw: function (ctx) {
      if (o.ring) VM.dot(ctx, q.x, q.y, (o.r || 8) + 6, 'rgba(255,255,255,0.6)', o.color || C.result);
      VM.dot(ctx, q.x, q.y, o.r || 8, o.color || C.result, o.stroke === false ? null : '#fff');
    } });
  };
  Render.prototype.label = function (p, text, o) { this.labels.push({ p: this.P(p), text: text, o: o || {} }); };
  /** Something drawn by hand at a 3D spot: fn(ctx, screenPoint). */
  Render.prototype.custom = function (p, fn, bias) {
    var q = this.P(p);
    this.items.push({ d: q.d + (bias || 0), draw: function (ctx) { fn(ctx, q); } });
  };
  Render.prototype.frog = function (p, facing, bias) {
    this.custom(p, function (ctx, q) { VM.drawFrog(ctx, q.x, q.y + 4, 34, facing || 1); }, bias == null ? 0.3 : bias);
  };
  /** Ground grid on z = 0, across the window. */
  Render.prototype.floor = function (n, o) {
    o = o || {};
    var col = o.color || '#e6dccb', sc = this.sc, b = sc.box();
    if (b.z0 > 0 || b.z1 < 0) return;
    var st = VM.niceStep(Math.min(sc.ppu(0), sc.ppu(1)), 22);
    for (var x = Math.ceil(b.x0 / st) * st; x <= b.x1 + 1e-9; x += st) this.seg([x, b.y0, 0], [x, b.y1, 0], { color: col, width: 1, bias: -50 });
    for (var y = Math.ceil(b.y0 / st) * st; y <= b.y1 + 1e-9; y += st) this.seg([b.x0, y, 0], [b.x1, y, 0], { color: col, width: 1, bias: -50 });
  };
  /** The three axes across the window, colour-coded, with numbered ticks. */
  Render.prototype.axes = function (o) {
    o = o || {};
    var sc = this.sc, self = this, b = sc.box();
    var lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
    var names = o.names || ['x', 'y', 'z'];
    [0, 1, 2].forEach(function (k) {
      if (o.only && o.only.indexOf(k) < 0) return;
      var from = Math.min(lo[k], 0), len = Math.max(hi[k], 0);
      if (o.neg === false) from = Math.max(0, lo[k]);
      if (o.grow != null && k === 2) { len *= o.grow; from *= o.grow; }
      var span = len - from, pieces = 10;
      for (var i = 0; i < pieces; i++) {
        var a = [0, 0, 0], c = [0, 0, 0];
        a[k] = from + span * i / pieces; c[k] = from + span * (i + 1) / pieces;
        self.seg(a, c, { color: AXC[k], width: 2.6, arrow: i === pieces - 1 ? 12 : false, bias: o.bias || 0 });
      }
      var tip = [0, 0, 0]; tip[k] = len + span * 0.07;
      if (span * sc.ppu(k) > 30 && (o.grow == null || o.grow > 0.3 || k < 2)) self.label(tip, names[k], { color: AXC[k], size: 16, dy: 0, border: '#d8cfbf' });
      if (o.ticks !== false) {
        var step = VM.niceStep(sc.ppu(k), 30);
        for (var v = Math.ceil(from / step) * step; v <= len - step * 0.4; v += step) {
          if (Math.abs(v) < step * 1e-6) continue;
          var p = [0, 0, 0]; p[k] = v;
          self.custom(p, (function (vv, kk) {
            var txt = fmt(VM.roundTo(vv, 6));
            return function (ctx, q) {
              ctx.fillStyle = AXC[kk]; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, 2 * PI); ctx.fill();
              if (o.numbers !== false) {
                ctx.font = VM.font(13, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(251,247,240,0.9)';
                var tx = q.x + (kk === 2 ? -16 : 0), ty = q.y + (kk === 2 ? 0 : 13);
                ctx.strokeText(txt, tx, ty); ctx.fillStyle = vv < 0 ? C.neg : C.ink; ctx.fillText(txt, tx, ty);
              }
            };
          })(v, k), o.bias || 0);
        }
      }
    });
  };
  /** Surface z = f(x, y) as shaded quads. o: {x0,x1,y0,y1,n, rgb | heat:zmax, alpha, mesh, upto} */
  Render.prototype.surf = function (f, o) {
    o = o || {};
    var bx = this.sc.box();
    var n = o.n || 24, x0 = o.x0 != null ? o.x0 : bx.x0, x1 = o.x1 != null ? o.x1 : bx.x1, y0 = o.y0 != null ? o.y0 : bx.y0, y1 = o.y1 != null ? o.y1 : bx.y1, dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    var zlo = bx.z0 - (bx.z1 - bx.z0) * 0.02, zhi = bx.z1 + (bx.z1 - bx.z0) * 0.02;
    if (o.heat === true) o.heat = Math.max(Math.abs(bx.z0), Math.abs(bx.z1));
    var Z = [];
    for (var i = 0; i <= n; i++) { Z.push([]); for (var j = 0; j <= n; j++) Z[i].push(f(x0 + i * dx, y0 + j * dy)); }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      var z00 = Z[i][j], z10 = Z[i + 1][j], z11 = Z[i + 1][j + 1], z01 = Z[i][j + 1];
      if (!isFinite(z00 + z10 + z11 + z01)) continue;
      var x = x0 + i * dx, y = y0 + j * dy, zm = (z00 + z10 + z11 + z01) / 4;
      if (o.clip !== false && (zm < zlo || zm > zhi)) continue;
      this.poly([[x, y, z00], [x + dx, y, z10], [x + dx, y + dy, z11], [x, y + dy, z01]],
        { rgb: o.heat ? VM.heatRGB(zm / o.heat) : o.rgb, alpha: o.alpha, stroke: o.mesh ? 'rgba(29,36,51,0.18)' : null });
    }
  };
  /** Parametric surface fn(u, v) → [x, y, z]. o: {u0,u1,v0,v1,nu,nv, rgb, alpha, mesh, colorFn(u,v,p)} */
  Render.prototype.param = function (fn, o) {
    var nu = o.nu || 24, nv = o.nv || 24, du = (o.u1 - o.u0) / nu, dv = (o.v1 - o.v0) / nv;
    var G = [];
    for (var i = 0; i <= nu; i++) { G.push([]); for (var j = 0; j <= nv; j++) G[i].push(fn(o.u0 + i * du, o.v0 + j * dv)); }
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) {
      var a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1];
      if (!a || !b || !c || !d) continue;
      var rgb = o.colorFn ? o.colorFn(o.u0 + (i + 0.5) * du, o.v0 + (j + 0.5) * dv, a) : o.rgb;
      // use a non-degenerate triangle for the normal
      var tri = len3(cross(sub3(b, a), sub3(d, a))) > 1e-9 ? [a, b, c, d] : [b, c, d, a];
      this.poly(tri, { rgb: rgb, alpha: o.alpha, stroke: o.mesh ? 'rgba(29,36,51,0.22)' : null });
    }
  };
  VM.Render3D = Render;

  /** Marching squares: segments where f(x, y) = c over [-R, R]² (or a box {x0,x1,y0,y1} as R). */
  VM.contour = function (f, R, n, c, Rx) {
    var bx = typeof R === 'object' ? R : { x0: -(Rx || R), x1: Rx || R, y0: -R, y1: R };
    var segs = [], X0 = bx.x0, dx = (bx.x1 - bx.x0) / n, Y0 = bx.y0, dy = (bx.y1 - bx.y0) / n, G = [];
    for (var i = 0; i <= n; i++) { G.push([]); for (var j = 0; j <= n; j++) G[i].push(f(X0 + i * dx, Y0 + j * dy) - c); }
    function lerpPt(x1, y1, v1, x2, y2, v2) { var t = v1 / (v1 - v2); return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      var x = X0 + i * dx, y = Y0 + j * dy;
      var v = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]];
      var P = [[x, y], [x + dx, y], [x + dx, y + dy], [x, y + dy]];
      var cut = [];
      for (var e = 0; e < 4; e++) {
        var a = v[e], b = v[(e + 1) % 4];
        if ((a < 0) !== (b < 0)) cut.push(lerpPt(P[e][0], P[e][1], a, P[(e + 1) % 4][0], P[(e + 1) % 4][1], b));
      }
      if (cut.length === 2) segs.push(cut);
      else if (cut.length === 4) { segs.push([cut[0], cut[1]]); segs.push([cut[2], cut[3]]); }
    }
    return segs;
  };

  // ---------------------------------------------------------------- small helpers (shared ones live in vm-core.js)
  var chipRow = VM.chipRow, toggle = VM.toggleBtn, choiceQ = VM.choiceQ, shuffled = VM.shuffled;
  function intStep() { return VM.settings.real ? 0.5 : 1; }
  function tri(p) { return '(' + fmt(p[0]) + ', ' + fmt(p[1]) + ', ' + fmt(p[2]) + ')'; }
  VM.tri = tri;

  // ================================================================ topic: Points in Space
  var DIRS = ['across (x)', 'along (y)', 'up (z)'];
  function guides(r, p, col) {
    var x = p[0], y = p[1], z = p[2];
    if (x && y) {
      r.seg([0, y, 0], [x, y, 0], { color: AXC[0], width: 2, dash: [5, 5], alpha: 0.85 });
      r.seg([x, 0, 0], [x, y, 0], { color: AXC[1], width: 2, dash: [5, 5], alpha: 0.85 });
    }
    if (z) {
      r.seg([x, y, 0], [x, y, z], { color: AXC[2], width: 2, dash: [5, 5], alpha: 0.85 });
      if (x || y) r.dot([x, y, 0], { r: 4, color: '#98a1b3', stroke: false, bias: 0 });
    }
  }
  function box(r, p, o) {
    o = o || {};
    var X = [0, p[0]], Y = [0, p[1]], Z = [0, p[2]], col = o.color || '#9aa3b5';
    var corners = [];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) corners.push([X[i], Y[j], Z[k], i, j, k]);
    corners.forEach(function (a) {
      corners.forEach(function (b) {
        var diff = Math.abs(a[3] - b[3]) + Math.abs(a[4] - b[4]) + Math.abs(a[5] - b[5]);
        if (diff === 1 && (a[3] + a[4] + a[5] < b[3] + b[4] + b[5])) r.seg(a.slice(0, 3), b.slice(0, 3), { color: col, width: 1.6, alpha: 0.9 });
      });
    });
    if (o.faces) {
      var f = o.faces;
      r.poly([[0, 0, 0], [p[0], 0, 0], [p[0], p[1], 0], [0, p[1], 0]], { fill: f, bias: -0.01 });
    }
  }
  function spaceRender(st) {
    return function (r) {
      var n = st.floor || 5;
      r.floor(n);
      if (st.planes) {
        var a = st.planes, b = r.sc.box();
        [[[0, b.y0, b.z0], [0, b.y1, b.z0], [0, b.y1, b.z1], [0, b.y0, b.z1]], [[b.x0, 0, b.z0], [b.x1, 0, b.z0], [b.x1, 0, b.z1], [b.x0, 0, b.z1]]].forEach(function (pl, i) {
          for (var u = 0; u < 4; u++) for (var v = 0; v < 4; v++) {
            var q = function (s, t) { return lerp3(lerp3(pl[0], pl[1], s), lerp3(pl[3], pl[2], s), t); };
            r.poly([q(u / 4, v / 4), q((u + 1) / 4, v / 4), q((u + 1) / 4, (v + 1) / 4), q(u / 4, (v + 1) / 4)], { fill: css(hex(AXC[i]), 1, 0.07 * a) });
          }
        });
      }
      r.axes({ len: n + 0.4, grow: st.zGrow, only: st.only });
      (st.trail || []).forEach(function (t) { r.seg(t[0], t[1], { color: AXC[t[2]], width: 4 }); });
      (st.pts || []).forEach(function (p) {
        if (p.box) box(r, p.v);
        if (p.guides !== false) guides(r, p.v);
        if (p.dist) {
          r.seg([0, 0, 0], [p.v[0], p.v[1], 0], { color: C.hop2, width: 3, dash: [7, 6] });
          r.seg([0, 0, 0], p.v, { color: C.hop2, width: 4.5, bias: 0.2 });
        }
        r.dot(p.v, { color: p.color || C.result, r: p.r || 9, ring: p.ring });
        if (p.label !== false) r.label(p.v, p.label || tri(p.v), { color: p.color || C.result, size: 15 });
      });
      if (st.extra) st.extra(r);
      if (st.frog && st.frog.visible) r.frog(st.frog.p, st.frog.facing);
    };
  }
  /** Frog walks from the origin: x first, then y, then up z. */
  async function walkFrog(sc, st, to, talk) {
    var f = st.frog = { p: [0, 0, 0], visible: true, facing: 1 };
    st.trail = [];
    var at = [0, 0, 0];
    for (var i = 0; i < 3; i++) {
      var d = to[i];
      if (!d) continue;
      if (talk) await VM.say(i < 2 ? (d > 0 ? 'Go ' + fmt(d) + ' ' : 'Go back ' + fmt(-d) + ' ') + DIRS[i] + '…' : (d > 0 ? 'then climb ' + fmt(d) + ' up.' : 'then go ' + fmt(-d) + ' down.'), { fast: true });
      var n = VM.isInt(d) && Math.abs(d) <= 7 ? Math.abs(d) : 1, step = d / n;
      for (var k = 0; k < n; k++) {
        var a = at.slice(), b = at.slice(); b[i] += step;
        var pa = sc.P(a[0], a[1], a[2]), pb = sc.P(b[0], b[1], b[2]);
        f.facing = pb.x >= pa.x ? 1 : -1;
        await VM.tween(i === 2 ? 360 : 330, (function (a, b, i) {
          return function (t) { f.p = lerp3(a, b, t); if (i < 2) f.p[2] += 1.4 * t * (1 - t); };
        })(a, b, i));
        st.trail.push([a, b, i]);
        at = b;
      }
    }
  }
  var QUADS = [[1, 2, 2, 3], [2, 3, 6, 7], [2, 4, 4, 6], [3, 4, 0, 5], [0, 3, 4, 5], [1, 4, 8, 9], [4, 4, 7, 9], [3, 6, 6, 9], [2, 6, 9, 11], [6, 6, 7, 11]];
  function signed(v) { return v.map(function (x) { return Math.random() < 0.5 ? -x : x; }); }
  function permute(v) { return VM.shuffle(v); }

  VM.topics.push({
    id: 'space', world: '3d', title: 'Points in Space', icon: '⬚',
    makeScene: function () { return new Scene3D({ range: 5.6, lift: 0.05, boxZ: 1 }); },
    explore: function (sc, panel) {
      var P = [2, 3, 4], st = { pts: [{ v: P, box: true }] }, showDist = false;
      sc.render = spaceRender(st);
      var eq = h('div', { class: 'eq' });
      function refresh() {
        st.frog = null; st.trail = [];
        st.pts = [{ v: P.slice(), box: true, dist: showDist }];
        eq.innerHTML = '';
        eq.appendChild(document.createTextNode(tri(P)));
        var d2 = P[0] * P[0] + P[1] * P[1] + P[2] * P[2], d = Math.sqrt(d2);
        eq.appendChild(h('span', { class: 'kid', text: showDist ? 'Distance from 0 = √(' + fmt(P[0]) + '² + ' + fmt(P[1]) + '² + ' + fmt(P[2]) + '²) = √' + fmt(d2) + (VM.isInt(d) ? ' = ' + fmt(d) : ' ≈ ' + fmt(VM.roundTo(d, 2))) : 'x across, y along, z up' }));
        VM.requestDraw();
      }
      var sl = ['x', 'y', 'z'].map(function (name, i) {
        return VM.slider({ name: name, value: P[i], min: -5, max: 5, step: intStep(), dec: function () { return VM.settings.real; }, onInput: function (v) { P[i] = v; refresh(); } });
      });
      var walk = h('button', { class: 'btn primary', type: 'button', text: 'Walk the frog there 🐸', onclick: function () {
        VM.newRun(); st.pts = [{ v: P.slice(), box: false, label: false, color: '#b9b2a6' }];
        VM.guard(async function () { await walkFrog(sc, st, P.slice(), true); st.pts = [{ v: P.slice(), box: true }]; VM.speakNow(tri(P)); VM.requestDraw(); });
      } });
      sc.onView = function () { var b = sc.box(); sl[0].setRange(Math.floor(b.x0), Math.ceil(b.x1)); sl[1].setRange(Math.floor(b.y0), Math.ceil(b.y1)); sl[2].setRange(Math.floor(b.z0), Math.ceil(b.z1)); };
      sc.onView();
      panel.appendChild(h('div', { class: 'row' }, sl[0].el, sl[1].el, sl[2].el));
      panel.appendChild(h('div', { class: 'row' }, walk, VM.windowButton(sc), toggle('How far from 0?', false, function (on) { showDist = on; refresh(); }), eq));
      refresh();
    },
    chapters: [
      { title: 'A third direction', run: async function (sc) {
        var st = { pts: [], only: [0, 1], zGrow: 0 };
        sc.render = spaceRender(st);
        sc.yaw = 0; sc.pitch = PI / 2;
        await VM.say('Here is the flat plane you know, seen from straight above: the x-axis and the y-axis.');
        st.pts = [{ v: [3, 2, 0] }];
        await VM.say('On a flat page, two numbers tell you where a point is. This one is (3, 2).');
        await VM.say('Now let’s tip the page so we can look at it from the side…');
        await sc.turnTo(-2.15, 0.42, 2200);
        st.only = null;
        await VM.say('Space has one more direction: up! We call it z.');
        await VM.tween(1500, function (k) { st.zGrow = k; });
        st.pts = [{ v: [3, 2, 0], color: '#b9b2a6', label: false }, { v: [3, 2, 4] }];
        await VM.say('So a point in space needs three numbers: x, y, and z. This point is 4 above the plane: (3, 2, 4).');
        await sc.spin(1, 6000);
      } },
      { title: 'Walking to a point', run: async function (sc) {
        var st = { pts: [] };
        sc.render = spaceRender(st);
        await VM.say('Let’s walk the frog to (3, 2, 4). We always go in order: x, then y, then z.');
        st.pts = [{ v: [3, 2, 4], color: '#b9b2a6', guides: false }];
        await walkFrog(sc, st, [3, 2, 4], true);
        st.pts = [{ v: [3, 2, 4], box: true }];
        await VM.say('Made it! The box shows all three numbers: 3 across, 2 along, 4 up.');
        await VM.say('Now somewhere with negative numbers: (−2, 3, −3).');
        st.pts = [{ v: [-2, 3, -3], color: '#b9b2a6', guides: false }];
        await walkFrog(sc, st, [-2, 3, -3], true);
        st.pts = [{ v: [-2, 3, -3], box: true }];
        await VM.say('Negative z means below the floor, like a basement.');
      } },
      { title: 'Eight rooms', run: async function (sc) {
        var st = { pts: [], planes: 0 };
        sc.render = spaceRender(st);
        await VM.say('In 2D, the two axes cut the plane into 4 quadrants.');
        await VM.say('In 3D, three flat walls meet at zero: the floor, and two walls standing up.');
        await VM.tween(1400, function (k) { st.planes = k; });
        await VM.say('They cut space into 8 rooms, called octants. Four rooms upstairs, four rooms downstairs.');
        var rooms = [[2, 2, 2], [-2, 2, 2], [-2, -2, 2], [2, -2, 2], [2, 2, -2], [-2, 2, -2], [-2, -2, -2], [2, -2, -2]];
        for (var i = 0; i < rooms.length; i++) {
          var v = rooms[i];
          st.pts = [{ v: v, label: '(' + v.map(function (a) { return a > 0 ? '+' : '−'; }).join(', ') + ')', color: v[2] > 0 ? C.pos : C.neg }];
          await VM.sleep(700);
        }
        await VM.say('Each room has its own pattern of plus and minus signs.');
        await sc.spin(1, 5000);
      } },
      { title: 'How far is it?', run: async function (sc) {
        var st = { pts: [], extra: null };
        sc.render = spaceRender(st);
        st.floor = 6;
        var P = [2, 3, 6];
        st.pts = [{ v: P, box: true }];
        await VM.say('How far is (2, 3, 6) from zero? We can’t just add the numbers. We go one step at a time.');
        st.extra = function (r) { r.seg([0, 0, 0], [2, 3, 0], { color: C.hop2, width: 4.5, bias: 0.3 }); r.label([1, 1.5, 0], '√13', { color: C.hop2, size: 14 }); };
        await VM.say('First, across the floor to (2, 3). That’s a right triangle: 2² + 3² = 13, so the floor distance is √13.');
        var base = st.extra;
        st.extra = function (r) { base(r); r.seg([0, 0, 0], P, { color: C.good, width: 5, bias: 0.4 }); r.label([1, 1.5, 3], '7', { color: C.good, size: 17 }); };
        await VM.say('Then straight up 6. Another right triangle! 13 + 6² = 13 + 36 = 49.');
        await VM.say('And √49 = 7. So the point is exactly 7 away. In one line: √(2² + 3² + 6²) = 7.');
        await sc.spin(1, 6000);
      } },
      { title: 'Around and up', run: async function (sc) {
        var st = { pts: [], extra: null };
        sc.render = spaceRender(st);
        var r0 = 3, th = 0, z = 0;
        st.extra = function (r) {
          var ring = [];
          for (var i = 0; i <= 48; i++) ring.push([r0 * Math.cos(2 * PI * i / 48), r0 * Math.sin(2 * PI * i / 48), 0]);
          r.line(ring, { color: '#c5bdaf', width: 1.6 });
          var arc = [];
          for (i = 0; i <= 24; i++) arc.push([1.1 * Math.cos(th * i / 24), 1.1 * Math.sin(th * i / 24), 0]);
          r.line(arc, { color: C.hop, width: 3 });
          var fl = [r0 * Math.cos(th), r0 * Math.sin(th), 0];
          r.seg([0, 0, 0], fl, { color: C.hop2, width: 3.5 });
          r.seg(fl, [fl[0], fl[1], z], { color: AXC[2], width: 3.5 });
          r.dot([fl[0], fl[1], z], { color: C.result });
        };
        await VM.say('There is another way to find a point. Walk out a distance r from the middle…');
        await VM.say('…turn around by an angle…');
        await VM.tween(1800, function (k) { th = 2.2 * k; });
        await VM.say('…and go up a height z.');
        await VM.tween(1400, function (k) { z = 3 * k; });
        await VM.say('Distance, angle, height. These are called cylindrical coordinates, because points at the same distance make a can.');
        st.extra = (function (base) { return function (r) {
          r.param(function (u, v) { return [r0 * Math.cos(u), r0 * Math.sin(u), v]; }, { u0: 0, u1: 2 * PI, v0: 0, v1: 3, nu: 36, nv: 4, rgb: [130, 170, 230], alpha: 0.35 });
          base(r);
        }; })(st.extra);
        await sc.spin(1, 6000);
      } }
    ],
    question: function (level, sc) {
      var st = { pts: [] }, P, q;
      var setup = function (range) {
        return async function () {
          sc.home(false); sc.range = range || 5.6; st.floor = Math.ceil((range || 5.6) - 0.6); sc.render = spaceRender(st); VM.requestDraw();
        };
      };
      if (level <= 1) {
        P = [VM.rint(1, 4), VM.rint(1, 4), VM.rint(1, 4)];
        var k = VM.rint(0, 2);
        st.pts = [{ v: P, box: true, label: '?' }];
        q = VM.numericQuestion('What is the ' + ['x', 'y', 'z'][k] + ' number of this point?', P[k]);
        q.setup = setup();
        q.explain = async function () { st.pts = [{ v: P, box: true }]; VM.requestDraw(); await VM.say('The point is ' + tri(P) + '. ' + ['x', 'y', 'z'][k] + ' is ' + fmt(P[k]) + '.'); };
        return q;
      }
      if (level === 2) {
        P = [VM.pickNonZero(-4, 4), VM.pickNonZero(-4, 4), VM.pickNonZero(-4, 4)];
        var wrongs = [[P[1], P[0], P[2]], [P[0], P[1], -P[2]], [-P[0], P[1], P[2]], [P[2], P[1], P[0]], [P[0], -P[1], P[2]]]
          .filter(function (w) { return tri(w) !== tri(P); }).map(tri)
          .filter(function (w, i, a) { return a.indexOf(w) === i; });
        var sh = shuffled(tri(P), VM.shuffle(wrongs).slice(0, 3));
        st.pts = [{ v: P, box: true, label: '?' }];
        return choiceQ('Where is this point?', sh.options, sh.right, { setup: setup(),
          explain: async function () { st.frog = null; st.pts = [{ v: P, color: '#b9b2a6', label: false, guides: false }]; await walkFrog(sc, st, P, true); st.pts = [{ v: P, box: true }]; } });
      }
      if (level === 3) {
        var pts = [], seen = {};
        while (pts.length < 4) {
          var v = [VM.rint(-3, 3), VM.rint(-3, 3), VM.rint(-3, 3)];
          if (!seen[tri(v)] && (v[0] || v[1] || v[2])) { seen[tri(v)] = 1; pts.push(v); }
        }
        var right = VM.rint(0, 3), names = ['A', 'B', 'C', 'D'], cols = [C.pos, C.good, C.neg, C.hop2];
        st.pts = pts.map(function (v, i) { return { v: v, label: names[i], color: cols[i], guides: false }; });
        return choiceQ('Which point is ' + tri(pts[right]) + '?', names, right, { setup: setup(),
          explain: async function () { st.pts = [{ v: pts[right], box: true, label: names[right] + ' ' + tri(pts[right]), color: cols[right] }]; VM.requestDraw(); await VM.say('Go ' + fmt(pts[right][0]) + ' across, ' + fmt(pts[right][1]) + ' along, ' + fmt(pts[right][2]) + ' up. That’s point ' + names[right] + '.'); } });
      }
      var Q = VM.pick(level === 4 ? QUADS.slice(0, 6) : QUADS);
      var d = signed(permute(Q.slice(0, 3)));
      if (level === 4) {
        P = d;
        st.pts = [{ v: P, box: true, dist: true }];
        q = VM.numericQuestion('How far is ' + tri(P) + ' from zero?', Q[3], { neg: false, dec: VM.settings.real });
        var rng = Math.max(5, Math.max.apply(null, P.map(Math.abs)) + 0.8);
        q.setup = setup(rng + 0.6);
        q.explain = async function () { await VM.say('√(' + P.map(function (a) { return fmt(a) + '²'; }).join(' + ') + ') = √' + fmt(Q[3] * Q[3]) + ' = ' + fmt(Q[3]) + '.'); };
        return q;
      }
      var A = [VM.rint(-2, 2), VM.rint(-2, 2), VM.rint(-1, 1)], B = [A[0] + d[0], A[1] + d[1], A[2] + d[2]];
      st.pts = [{ v: A, label: 'A ' + tri(A), color: C.pos, guides: false }, { v: B, label: 'B ' + tri(B), color: C.neg, guides: false }];
      st.extra = function (r) { r.seg(A, B, { color: C.hop2, width: 4, dash: [8, 6] }); };
      q = VM.numericQuestion('How far apart are A ' + tri(A) + ' and B ' + tri(B) + '?', Q[3], { neg: false, dec: VM.settings.real });
      var m = Math.max.apply(null, A.concat(B).map(Math.abs));
      q.setup = setup(m + 1.4);
      q.explain = async function () {
        var dd = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
        await VM.say('Subtract to get the steps: ' + dd.map(fmt).join(', ') + '. Then √(' + dd.map(function (a) { return fmt(a) + '²'; }).join(' + ') + ') = ' + fmt(Q[3]) + '.');
      };
      return q;
    }
  });

  // ================================================================ topic: Slices & Maps
  // A general explorer for z = f(x, y), after Dad's "Coordinate Finder f(x,y)":
  // slices at x = h and y = k cross at a point; each slice has a tangent line there;
  // the two lines make the tangent plane; a slice at any angle has a point you slide along it.
  var SURFS = [
    { id: 'xy', name: 'Twist', expr: 'x × y', label: 'x·y', f: function (x, y) { return x * y; }, R: 3 },
    { id: 'bowl', eq: function (P) { return 'z = ' + VM.sig(P.a) + '(x² + y²)'; },  name: 'Bowl', expr: 'x² + y²', label: 'x² + y²', f: function (x, y) { return x * x + y * y; }, R: 3 },
    { id: 'saddle', eq: function () { return 'z = (x² − y²)/3'; },  name: 'Saddle', expr: 'x² − y²', label: 'x² − y²', f: function (x, y) { return x * x - y * y; }, R: 3 },
    { id: 'egg', name: 'Egg crate', expr: 'sin x + sin y', label: 'sin x + sin y', f: function (x, y) { return Math.sin(x) + Math.sin(y); }, R: 6.3 },
    { id: 'rose', name: 'Rose', expr: '∛(x² sin x + y² sin y)', label: '∛(x²·sin x + y²·sin y)', f: function (x, y) { return Math.cbrt(x * x * Math.sin(x) + y * y * Math.sin(y)); }, R: 16, zr: [-8, 8], n: 64, rgb: [214, 52, 72], mesh: true }
  ];
  function zRange(f, R) {
    var lo = Infinity, hi = -Infinity;
    for (var i = 0; i <= 40; i++) for (var j = 0; j <= 40; j++) { var v = f(-R + 2 * R * i / 40, -R + 2 * R * j / 40); if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    if (!isFinite(lo)) { lo = -1; hi = 1; }
    return { lo: lo, hi: hi, max: Math.max(Math.abs(lo), Math.abs(hi)) || 1 };
  }
  /** A z window that holds heights lo..hi (and 0), rounded out to nice numbers. */
  function fitZ(lo, hi) {
    var z0 = Math.min(lo, 0), z1 = Math.max(hi, 0);
    if (!(z1 - z0 > 1e-9)) { z0 -= 1; z1 += 1; }
    var pad = 0.05 * (z1 - z0); z0 -= pad; z1 += pad;
    var step = VM.niceStep(10 / (z1 - z0), 1);
    return [Math.floor(z0 / step) * step, Math.ceil(z1 / step) * step];
  }
  VM.fitZ = fitZ;
  /** Window for the graph of f over [-R, R]²: VM.surfWindow(sc, f, R) or with a fixed z range. */
  VM.surfWindow = function (sc, f, R, zr) {
    if (!zr) { var z = zRange(f, R); zr = fitZ(Math.max(z.lo, -1e6), Math.min(z.hi, 1e6)); }
    sc.setWindow(-R, R, -R, R, zr[0], zr[1], true); sc.home(false);
  };
  VM.zRange = zRange;
  SURFS.forEach(function (s) { var z = zRange(s.f, s.R); s.zlo = z.lo; s.zhi = z.hi; s.zmax = z.max; if (!s.zr) s.zr = fitZ(z.lo, z.hi); });
  VM.SURFS = SURFS;
  var SLC = { x: '#e8590c', y: '#2b8a3e', a: '#7048e8', z: '#1c7ed6' };
  /** Show surface s in the scene: its window becomes the home window. */
  function useSurface(sc, s) { VM.surfWindow(sc, null, s.R, s.zr); }
  function partials(f, x, y, sc) { var e = 1e-4 * (sc ? sc.win.hx : 1); return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)]; }
  VM.partials = partials;
  function coefText(h, v) { h = VM.roundTo(h, 2); return h === 0 ? '0' : h === 1 ? v : h === -1 ? '−' + v : fmt(h) + v; }
  function sliceText(s, axis, h) {
    var other = axis === 'x' ? 'y' : 'x';
    h = VM.roundTo(h, 2);
    if (s.id === 'xy') return 'z = ' + coefText(h, other);
    if (s.id === 'bowl') return 'z = ' + other + '² + ' + fmt(VM.roundTo(h * h, 3));
    if (s.id === 'saddle') return axis === 'x' ? 'z = ' + fmt(VM.roundTo(h * h, 3)) + ' − y²' : 'z = x² − ' + fmt(VM.roundTo(h * h, 3));
    return 'z = f(' + (axis === 'x' ? fmt(h) + ', y' : 'x, ' + fmt(h)) + ')';
  }
  /** Where a line from (h, k) in direction (cx, sy) leaves the window: [tmin, tmax]. */
  function lineSpan(b, h, k, cx, sy) {
    var lo = -Infinity, hi = Infinity;
    [[cx, h, b.x0, b.x1], [sy, k, b.y0, b.y1]].forEach(function (q) {
      if (Math.abs(q[0]) < 1e-9) return;
      var t1 = (q[2] - q[1]) / q[0], t2 = (q[3] - q[1]) / q[0];
      lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    });
    return [lo, hi];
  }
  function sliceState(s) { return { s: s, sl: {}, h: 1, k: 1, ang: 45, p: 1, c: 1, P: {}, focus: 'x', finder: false, tangents: false, plane: false, contours: false }; }
  function fz(st) { var s = st.s, P = st.P; return s.own ? function (x, y) { return s.own.f(x, y, P); } : s.f; }
  /** Turn on only one slice (used by the demos and questions). */
  function knife(st, axis, v) { st.sl = {}; if (axis) { st.sl[axis] = true; st.focus = axis; st[{ x: 'h', y: 'k', a: 'p', z: 'c' }[axis]] = v; } }
  function slicesRender(st) {
    return function (r) {
      var s = st.s, sc = r.sc, b = sc.box(), f = fz(st), sl = st.sl;
      r.axes({ ticks: true, numbers: st.numbers !== false });
      if (st.surface !== false) r.surf(f, { n: s.n || 34, heat: !s.rgb, rgb: s.rgb, mesh: s.mesh, alpha: st.alpha });
      if (st.contours) {
        var step = VM.niceStep(9 / (b.z1 - b.z0), 1);
        for (var c = Math.ceil(b.z0 / step) * step; c <= b.z1; c += step) {
          VM.contour(f, b, 60, c).forEach(function (sg) { r.seg([sg[0][0], sg[0][1], c], [sg[1][0], sg[1][1], c], { color: 'rgba(29,36,51,0.55)', width: 1.3, bias: 0.35 }); });
        }
      }
      function plane(corner) { var N = 6; for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) r.poly([corner(i / N, j / N), corner((i + 1) / N, j / N), corner((i + 1) / N, (j + 1) / N), corner(i / N, (j + 1) / N)], { fill: st.planeFill || 'rgba(112,72,232,0.14)' }); }
      function curve(pt, t0, t1, col) { var pts = []; for (var i = 0; i <= 120; i++) { var p = pt(VM.lerp(t0, t1, i / 120)); pts.push(isFinite(p[2]) && p[2] >= b.z0 && p[2] <= b.z1 ? p : null); } r.line(pts, { color: col, width: 4.5, bias: 0.5 }); }
      var zl = b.z0, zh = b.z1;
      if (sl.x) { if (st.showPlane !== false) plane(function (u, v) { return [st.h, VM.lerp(b.y0, b.y1, u), VM.lerp(zl, zh, v)]; }); curve(function (t) { return [st.h, t, f(st.h, t)]; }, b.y0, b.y1, SLC.x); }
      if (sl.y) { if (st.showPlane !== false) plane(function (u, v) { return [VM.lerp(b.x0, b.x1, u), st.k, VM.lerp(zl, zh, v)]; }); curve(function (t) { return [t, st.k, f(t, st.k)]; }, b.x0, b.x1, SLC.y); }
      var ca = Math.cos(st.ang * PI / 180), sa = Math.sin(st.ang * PI / 180);
      var ox = sl.x ? st.h : 0, oy = sl.y ? st.k : 0;          // the angled slice goes through the found point (or the middle)
      if (sl.a) {
        var sp = lineSpan(b, ox, oy, ca, sa);
        if (sp[1] > sp[0]) {
          plane(function (u, v) { var t = VM.lerp(sp[0], sp[1], u); return [ox + t * ca, oy + t * sa, VM.lerp(zl, zh, v)]; });
          curve(function (t) { return [ox + t * ca, oy + t * sa, f(ox + t * ca, oy + t * sa)]; }, sp[0], sp[1], SLC.a);
          var q = [ox + st.p * ca, oy + st.p * sa]; q.push(f(q[0], q[1]));
          if (isFinite(q[2])) { r.dot(q, { color: PINKC, r: 8, bias: 1 }); r.label(q, '(' + VM.sig(q[0]) + ', ' + VM.sig(q[1]) + ', ' + VM.sig(q[2]) + ')', { color: PINKC, dy: 26 }); }
        }
      }
      if (sl.z) {
        plane(function (u, v) { return [VM.lerp(b.x0, b.x1, u), VM.lerp(b.y0, b.y1, v), st.c]; });
        VM.contour(f, b, 70, st.c).forEach(function (sg) { r.seg([sg[0][0], sg[0][1], st.c], [sg[1][0], sg[1][1], st.c], { color: SLC.z, width: 4, bias: 0.5 }); });
      }
      if (st.finder || st.tangents || st.plane) {
        var h = st.h, k = st.k, z0 = f(h, k);
        if (isFinite(z0)) {
          var g = partials(f, h, k, sc), L = 0.35 * Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2;
          if (st.plane) {
            var N = 4, Pz = function (x, y) { return z0 + g[0] * (x - h) + g[1] * (y - k); };
            for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) {
              var xa = h - L + 2 * L * i / N, xb = h - L + 2 * L * (i + 1) / N, ya = k - L + 2 * L * j / N, yb = k - L + 2 * L * (j + 1) / N;
              r.poly([[xa, ya, Pz(xa, ya)], [xb, ya, Pz(xb, ya)], [xb, yb, Pz(xb, yb)], [xa, yb, Pz(xa, yb)]], { fill: 'rgba(255,212,59,0.5)', bias: 0.3 });
            }
          }
          if (st.tangents || st.plane) {
            r.seg([h, k - L, z0 - g[1] * L], [h, k + L, z0 + g[1] * L], { color: SLC.x, width: 3, dash: [9, 6], bias: 0.8 });
            r.seg([h - L, k, z0 - g[0] * L], [h + L, k, z0 + g[0] * L], { color: SLC.y, width: 3, dash: [9, 6], bias: 0.8 });
            if (sl.a) { var da = g[0] * ca + g[1] * sa; r.seg([h - L * ca, k - L * sa, z0 - da * L], [h + L * ca, k + L * sa, z0 + da * L], { color: SLC.a, width: 3, dash: [9, 6], bias: 0.8 }); }
          }
          r.dot([h, k, z0], { color: '#1d2433', r: 9, bias: 1.2 });
          r.label([h, k, z0], '(' + VM.sig(h) + ', ' + VM.sig(k) + ', ' + VM.sig(z0) + ')', { color: '#1d2433' });
        }
      }
      if (st.pt) { r.dot(st.pt, { color: C.good }); r.label(st.pt, st.ptLabel || tri(st.pt.map(function (v) { return VM.roundTo(v, 2); })), { color: C.good }); }
    };
  }
  var PINKC = '#c2255c';
  function surfLabel(st) { var s = st.s; return 'z = ' + (s.own ? s.own.pretty(st.P) : s.label); }
  function slicesLegend(st) {
    return function () {
      var out = [{ text: surfLabel(st), color: '#d9480f' }], sl = st.sl, s = st.s;
      if (sl.x) out.push({ text: 'slice x = ' + VM.sig(st.h) + ':  ' + sliceText(s, 'x', st.h), color: SLC.x });
      if (sl.y) out.push({ text: 'slice y = ' + VM.sig(st.k) + ':  ' + sliceText(s, 'y', st.k), color: SLC.y });
      if (sl.a) out.push({ text: 'slice at ' + VM.sig(st.ang) + '°', color: SLC.a });
      if (sl.z) out.push({ text: 'slice at height z = ' + VM.sig(st.c), color: SLC.z });
      return out;
    };
  }
  /** Small graph of the slice in focus, bottom-right. */
  function sliceInset(st) {
    return function (ctx, w, hh, sc) {
      var k = st.focus, s = st.s, f = fz(st), b = sc.box();
      if (!k || !st.sl[k] || st.inset === false) return;
      var W = Math.min(300, w * 0.32), H = Math.min(210, hh * 0.38), x0 = w - W - 74, y0 = hh - H - 16;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.strokeStyle = '#d8cfbf'; ctx.lineWidth = 1.5;
      VM.roundRect(ctx, x0, y0, W, H, 12); ctx.fill(); ctx.stroke();
      var pad = 26, col = SLC[k];
      ctx.font = VM.font(14, 750); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      if (k === 'z') {
        var Rx = (b.x1 - b.x0) / 2, Ry = (b.y1 - b.y0) / 2, sc2 = Math.min((W - 2 * pad) / (2 * Rx), (H - 2 * pad - 14) / (2 * Ry)), cx = x0 + W / 2, cy = y0 + 14 + H / 2;
        var X = function (x) { return cx + (x - (b.x0 + b.x1) / 2) * sc2; }, Y = function (y) { return cy - (y - (b.y0 + b.y1) / 2) * sc2; };
        ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(b.x0), Y(0)); ctx.lineTo(X(b.x1), Y(0)); ctx.moveTo(X(0), Y(b.y0)); ctx.lineTo(X(0), Y(b.y1)); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        VM.contour(f, b, 70, st.c).forEach(function (sg) { ctx.beginPath(); ctx.moveTo(X(sg[0][0]), Y(sg[0][1])); ctx.lineTo(X(sg[1][0]), Y(sg[1][1])); ctx.stroke(); });
        ctx.fillText('Map at height ' + VM.sig(st.c), x0 + 10, y0 + 8);
      } else {
        var ca = Math.cos(st.ang * PI / 180), sa = Math.sin(st.ang * PI / 180), ox = st.sl.x ? st.h : 0, oy = st.sl.y ? st.k : 0;
        var span = k === 'x' ? [b.y0, b.y1] : k === 'y' ? [b.x0, b.x1] : lineSpan(b, ox, oy, ca, sa);
        var g = function (t) { return k === 'x' ? f(st.h, t) : k === 'y' ? f(t, st.k) : f(ox + t * ca, oy + t * sa); };
        var zl = b.z0, zh = b.z1;
        var gx = function (t) { return x0 + pad + (t - span[0]) / (span[1] - span[0]) * (W - 2 * pad); }, gy = function (z) { return y0 + H - pad + 4 - (z - zl) / (zh - zl || 1) * (H - 2 * pad - 18); };
        ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1.2; ctx.beginPath();
        if (zl <= 0 && zh >= 0) { ctx.moveTo(gx(span[0]), gy(0)); ctx.lineTo(gx(span[1]), gy(0)); }
        if (span[0] <= 0 && span[1] >= 0) { ctx.moveTo(gx(0), gy(zl)); ctx.lineTo(gx(0), gy(zh)); }
        ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y0 + 24, W, H - 24); ctx.clip();
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
        var pen = false;
        for (var i = 0; i <= 120; i++) { var t = VM.lerp(span[0], span[1], i / 120), z = g(t); if (!isFinite(z)) { pen = false; continue; } if (pen) ctx.lineTo(gx(t), gy(z)); else { ctx.moveTo(gx(t), gy(z)); pen = true; } }
        ctx.stroke();
        var mark = k === 'x' && (st.finder || st.tangents) ? st.k : k === 'y' && (st.finder || st.tangents) ? st.h : k === 'a' ? st.p : null;
        if (mark != null && isFinite(g(mark))) VM.dot(ctx, gx(mark), gy(g(mark)), 6, k === 'a' ? PINKC : '#1d2433', '#fff');
        ctx.restore();
        ctx.fillText(k === 'a' ? 'Slice at ' + VM.sig(st.ang) + '°' : 'Slice at ' + k + ' = ' + VM.sig(k === 'x' ? st.h : st.k) + ':  ' + sliceText(s, k, k === 'x' ? st.h : st.k), x0 + 10, y0 + 8);
        ctx.font = VM.font(12, 700); ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(k === 'x' ? 'y →' : k === 'y' ? 'x →' : 'along the slice →', x0 + W - 8, y0 + H - 4);
      }
      ctx.restore();
    };
  }
  function mapView(sc, on, dur) { return on ? sc.turnTo(0, PI / 2, dur || 1200) : sc.turnTo(-2.15, 0.5, dur || 1200); }
  function slicesScene(sc, st) { sc.render = slicesRender(st); sc.overlay = sliceInset(st); sc.legend = slicesLegend(st); }

  VM.topics.push({
    id: 'slices', world: '3d', title: 'Slices & Maps', icon: '◫',
    makeScene: function () { return new Scene3D({ range: 4.2, lift: 0.06, pitch: 0.5 }); },
    explore: function (sc, panel) {
      var own = { id: 'own', name: '✎ My own', own: null, R: 4, zr: [-4, 4], label: '' };
      var st = sliceState(SURFS[0]);
      st.sl = { x: true }; st.h = 1;
      slicesScene(sc, st);
      var eq = h('div', { class: 'eq' }), paramRow = h('div', { class: 'row' });
      function readout() {
        eq.innerHTML = '';
        var f = fz(st);
        if (st.finder || st.tangents || st.plane) {
          var z0 = f(st.h, st.k), g = partials(f, st.h, st.k, sc);
          eq.appendChild(document.createTextNode('At x = ' + VM.sig(st.h) + ', y = ' + VM.sig(st.k) + ':  z = ' + VM.sig(z0)));
          eq.appendChild(h('span', { class: 'kid', text: 'slope going along x: ' + VM.sig(g[0]) + '   ·   along y: ' + VM.sig(g[1]) + (st.sl.a ? '   ·   along ' + VM.sig(st.ang) + '°: ' + VM.sig(g[0] * Math.cos(st.ang * PI / 180) + g[1] * Math.sin(st.ang * PI / 180)) : '') }));
        } else eq.appendChild(h('span', { class: 'kid', text: 'Turn on two slices and the Point finder to find a point on the surface.' }));
        VM.requestDraw();
      }
      // sliders for each slice
      var S = {
        h: VM.slider({ name: 'x = h', value: 1, min: -3, max: 3, step: 0.1, dec: true, onInput: function (v) { st.h = v; st.focus = 'x'; readout(); } }),
        k: VM.slider({ name: 'y = k', value: 1, min: -3, max: 3, step: 0.1, dec: true, onInput: function (v) { st.k = v; st.focus = 'y'; readout(); } }),
        ang: VM.slider({ name: 'angle °', value: 45, min: 0, max: 360, step: 5, onInput: function (v) { st.ang = v; st.focus = 'a'; readout(); } }),
        p: VM.slider({ name: 'point along it', value: 1, min: -4, max: 4, step: 0.1, dec: true, onInput: function (v) { st.p = v; st.focus = 'a'; readout(); } }),
        c: VM.slider({ name: 'height z', value: 1, min: -9, max: 9, step: 0.1, dec: true, onInput: function (v) { st.c = v; st.focus = 'z'; readout(); } })
      };
      var holder = { x: h('span', { class: 'row' }, S.h.el), y: h('span', { class: 'row' }, S.k.el), a: h('span', { class: 'row' }, S.ang.el, S.p.el), z: h('span', { class: 'row' }, S.c.el) };
      function fitSliders() {
        var b = sc.box(), d = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2, st1 = VM.niceStep(200 / (b.x1 - b.x0), 1);
        S.h.setRange(b.x0, b.x1, st1); S.k.setRange(b.y0, b.y1, st1); S.p.setRange(-d, d, st1); S.c.setRange(b.z0, b.z1, VM.niceStep(200 / (b.z1 - b.z0), 1));
      }
      sc.onView = fitSliders;
      var sliceRow = h('div', { class: 'row' });
      [['x', 'Slice x = h'], ['y', 'Slice y = k'], ['a', 'Slice at an angle'], ['z', 'Slice at a height']].forEach(function (o) {
        var t = toggle(o[1], !!st.sl[o[0]], function (on) { st.sl[o[0]] = on; holder[o[0]].hidden = !on; if (on) st.focus = o[0]; readout(); });
        t.style.borderColor = SLC[o[0]];
        sliceRow.appendChild(t); sliceRow.appendChild(holder[o[0]]); holder[o[0]].hidden = !st.sl[o[0]];
      });
      function paramSliders(params) {
        paramRow.innerHTML = '';
        params.forEach(function (q) { if (st.P[q] == null) st.P[q] = 1; paramRow.appendChild(VM.slider({ name: q, value: st.P[q], min: -5, max: 5, step: 0.1, dec: true, onInput: function (v) { st.P[q] = v; readout(); } }).el); });
      }
      var box = VM.functionBox({ label: 'z =', two: true, value: 'sin(x)*cos(y)', examples: ['x*y', 'sin(x)*cos(y)', 'x^2/4 - y^2/4', 'sin(xy)', '8xy/(x^2 + y^2)', 'a*x + b*y', 'e^(-(x^2 + y^2)/4)*3'],
        onChange: function (fn) {
          if (!fn.ok) return;
          own.own = fn; paramSliders(fn.params);
          var z = zRange(function (x, y) { return fn.f(x, y, st.P); }, 4); own.zr = fitZ(Math.max(z.lo, -1e6), Math.min(z.hi, 1e6));
          if (st.s === own) { useSurface(sc, own); fitSliders(); }
          readout();
        } });
      box.el.hidden = true;
      panel.appendChild(chipRow(SURFS.concat([own]), 'xy', function (s) {
        st.s = s; box.el.hidden = s !== own; paramRow.hidden = s !== own;
        if (s === own) { var fn = box.current(); if (fn && fn.ok) { own.own = fn; paramSliders(fn.params); var z = zRange(function (x, y) { return fn.f(x, y, st.P); }, 4); own.zr = fitZ(Math.max(z.lo, -1e6), Math.min(z.hi, 1e6)); } }
        useSurface(sc, s); st.h = VM.clamp(st.h, -s.R, s.R); st.k = VM.clamp(st.k, -s.R, s.R); S.h.set(VM.roundTo(st.h, 1), true); S.k.set(VM.roundTo(st.k, 1), true);
        fitSliders(); readout();
      }));
      panel.appendChild(box.el); panel.appendChild(paramRow);
      panel.appendChild(sliceRow);
      panel.appendChild(h('div', { class: 'row' },
        toggle('Point finder', false, function (on) { st.finder = on; if (on) { st.sl.x = st.sl.y = true; holder.x.hidden = holder.y.hidden = false; syncToggles(); } readout(); }),
        toggle('Tangent lines', false, function (on) { st.tangents = on; readout(); }),
        toggle('Tangent plane', false, function (on) { st.plane = on; readout(); }),
        toggle('Map view (from above)', false, function (on) { st.contours = on; VM.newRun(); VM.guard(function () { return mapView(sc, on); }); }),
        VM.windowButton(sc)));
      function syncToggles() { Array.prototype.forEach.call(sliceRow.querySelectorAll(':scope > .btn'), function (b, i) { b.setAttribute('aria-pressed', String(!!st.sl[['x', 'y', 'a', 'z'][i]])); }); }
      panel.appendChild(h('div', { class: 'row' }, eq));
      useSurface(sc, SURFS[0]); fitSliders(); readout();
    },
    chapters: [
      { title: 'Slice it like bread', run: async function (sc) {
        var st = sliceState(SURFS[0]); slicesScene(sc, st); useSurface(sc, SURFS[0]);
        await VM.say('This surface is z = x times y. It twists like a potato chip.');
        await sc.spin(0.5, 3500);
        knife(st, 'x', -3);
        await VM.say('Let’s slice it like a loaf of bread, at x = −3, then slide the knife along.');
        await VM.tween(6000, function (k) { st.h = VM.roundTo(-3 + 6 * k, 1); }, VM.ease.lin);
        st.h = 2;
        await VM.say('Look at the small picture: every slice is a straight line! At x = 2 the slice is z = 2y.');
        st.h = -1;
        await VM.say('At x = −1 it is z = −y, a line going down. The knife’s number is the slope of the slice.');
      } },
      { title: 'Two slices find a point', run: async function (sc) {
        var st = sliceState(SURFS[0]); slicesScene(sc, st); useSurface(sc, SURFS[0]);
        st.sl = { x: true, y: true }; st.h = 2; st.k = -1; st.focus = 'x';
        await VM.say('This is Dad’s Coordinate Finder. One knife cuts at x = 2, the orange slice. Another cuts at y = −1, the green slice.');
        st.finder = true; VM.requestDraw();
        await VM.say('The two slices cross at exactly one point on the surface: x = 2, y = −1, and z = 2 × −1 = −2.');
        await VM.tween(5000, function (k) { st.h = VM.roundTo(2 * Math.cos(2 * PI * k), 1); st.k = VM.roundTo(-1 + 1.5 * Math.sin(2 * PI * k), 1); });
        await VM.say('Move the knives and the point moves over the surface. Two numbers in, one height out: that’s a function of two inputs.');
      } },
      { title: 'Tangent lines from slices', run: async function (sc) {
        var st = sliceState(SURFS[1]); slicesScene(sc, st); useSurface(sc, SURFS[1]);
        st.sl = { x: true, y: true }; st.h = 1; st.k = 1; st.finder = true; st.focus = 'x';
        await VM.say('Each slice is a curve, so each one has a tangent line at the point, just like in Slopes & Tangents.');
        st.tangents = true; VM.requestDraw();
        await VM.say('The orange dashed line is the slope going along y. The green dashed line is the slope going along x. For the bowl at (1, 1), both slopes are 2.');
        st.plane = true; st.showPlane = false; VM.requestDraw();
        await VM.say('Two lines through a point make a flat plane: the tangent plane. It just touches the bowl at that point.');
        await VM.tween(5000, function (k) { st.h = VM.roundTo(1.5 * Math.cos(2 * PI * k), 2); st.k = VM.roundTo(1.5 * Math.sin(2 * PI * k), 2); });
      } },
      { title: 'Smile one way, frown the other', run: async function (sc) {
        var st = sliceState(SURFS[2]); slicesScene(sc, st); useSurface(sc, SURFS[2]);
        await VM.say('This is a saddle: z = x² − y². A rider would sit right in the middle.');
        await sc.spin(0.5, 3500);
        knife(st, 'y', 0);
        await VM.say('Slice it along x, and you get a smile, a parabola opening up.');
        await VM.tween(3000, function (k) { st.k = VM.roundTo(2 * Math.sin(2 * PI * k), 1); });
        knife(st, 'x', 0);
        await VM.say('Slice it the other way, along y, and you get a frown, a parabola opening down.');
        await VM.tween(3000, function (k) { st.h = VM.roundTo(2 * Math.sin(2 * PI * k), 1); });
        await VM.say('The middle is the lowest point one way and the highest point the other way. That’s a saddle point.');
      } },
      { title: 'Contour lines: a hiking map', run: async function (sc) {
        var st = sliceState(SURFS[1]); slicesScene(sc, st); useSurface(sc, SURFS[1]);
        knife(st, 'z', 1);
        await VM.say('Here is a bowl, z = x² + y². Now we slice it flat, like a lake filling up.');
        await VM.tween(5000, function (k) { st.c = VM.roundTo(1 + 15 * k, 1); }, VM.ease.lin);
        st.c = 9;
        await VM.say('Every flat slice of the bowl is a circle. At height 9 the circle has radius 3, because 3² = 9.');
        knife(st, null); st.contours = true;
        await VM.say('Now draw many slices at once, and look from straight above.');
        await mapView(sc, true, 2000);
        await VM.say('This is a contour map, like a hiking map. Each ring is one height. Where the rings crowd together, the hill is steep.');
        await mapView(sc, false, 2000);
      } },
      { title: 'Zoom out: the rose', run: async function (sc) {
        var st = sliceState(SURFS[4]); st.contours = true; slicesScene(sc, st); useSurface(sc, SURFS[4]);
        await VM.say('Dad’s red rose: the cube root of x² sin x plus y² sin y, seen from −16 to 16.');
        await mapView(sc, true, 1800);
        await VM.say('From above, the contour lines curl like the petals of a rose.');
        await mapView(sc, false, 1800);
        await VM.say('Zooming changes the window. Zoom in close and it looks smooth and simple; zoom out and the pattern appears.');
        await VM.tween(2500, function (k) { var w = sc.win, z = VM.lerp(16, 4, k); w.hx = w.hy = z; w.hz = z / 2; });
        await VM.tween(2500, function (k) { var w = sc.win, z = VM.lerp(4, 16, k); w.hx = w.hy = z; w.hz = z / 2; });
        await sc.spin(0.5, 5000);
      } }
    ],
    question: function (level, sc) {
      var st = sliceState(SURFS[0]);
      var setup = function (opts) {
        return async function () {
          opts = opts || {};
          slicesScene(sc, st); useSurface(sc, st.s);
          if (opts.map) { sc.yaw = 0; sc.pitch = PI / 2; }
          VM.requestDraw();
        };
      };
      var q;
      if (level <= 1) {
        st.s = VM.pick([SURFS[0], SURFS[1]]);
        var x = VM.rint(-2, 3), y = VM.rint(-2, 3), v = st.s.f(x, y);
        st.pt = [x, y, v]; st.ptLabel = '(' + fmt(x) + ', ' + fmt(y) + ', ?)';
        q = VM.numericQuestion('On z = ' + st.s.expr + ', how high is the surface above (' + fmt(x) + ', ' + fmt(y) + ')?', v);
        q.setup = setup();
        q.explain = async function () { st.ptLabel = null; VM.requestDraw(); await VM.say('z = ' + VM.subst2(st.s.expr, x, y) + ' = ' + fmt(v) + '.'); };
        return q;
      }
      if (level === 2) {
        var hv = VM.pickNonZero(-3, 3);
        knife(st, 'x', hv);
        q = VM.numericQuestion('The knife cuts z = x·y at x = ' + fmt(hv) + '. The slice is a line. What is its slope?', hv);
        q.setup = setup();
        q.explain = async function () { await VM.say('At x = ' + fmt(hv) + ', z = ' + fmt(hv) + ' times y. So the slope is ' + fmt(hv) + '.'); };
        return q;
      }
      if (level === 3) {
        st.s = SURFS[2];
        var ax = VM.pick(['x', 'y']);
        knife(st, ax, VM.rint(-2, 2));
        var opts = ['A smile ∪ (opens up)', 'A frown ∩ (opens down)', 'A straight line'];
        var rightI = ax === 'y' ? 0 : 1;
        return choiceQ('This saddle is sliced at ' + ax + ' = ' + fmt(ax === 'x' ? st.h : st.k) + '. What shape is the slice?', opts, rightI, {
          setup: async function () { await setup()(); st.inset = false; },
          explain: async function () { st.inset = true; VM.requestDraw(); await VM.say(ax === 'y' ? 'With y fixed, z = x² minus a number: a smile.' : 'With x fixed, z = a number minus y²: a frown.'); } });
      }
      if (level === 4) {
        st.s = SURFS[0];
        var hx = VM.pickNonZero(-3, 3), ky = VM.pickNonZero(-3, 3);
        st.sl = { x: true, y: true }; st.h = hx; st.k = ky; st.finder = false;
        q = VM.numericQuestion('Slices at x = ' + fmt(hx) + ' and y = ' + fmt(ky) + ' cross on the surface z = x·y. How high is the point where they meet?', hx * ky);
        q.setup = setup();
        q.explain = async function () { st.finder = true; VM.requestDraw(); await VM.say(fmt(hx) + ' × ' + VM.fmtP(ky) + ' = ' + fmt(hx * ky) + '.'); };
        return q;
      }
      if (Math.random() < 0.5) {
        st.s = SURFS[1];
        var rr = VM.rint(1, 4);
        knife(st, 'z', rr * rr);
        q = VM.numericQuestion('Slice the bowl z = x² + y² at height ' + fmt(rr * rr) + '. The slice is a circle. What is its radius?', rr, { neg: false });
        q.setup = async function () { await setup()(); st.inset = false; };
        q.explain = async function () { st.inset = true; VM.requestDraw(); await VM.say('We need x² + y² = ' + fmt(rr * rr) + '. That is a circle of radius ' + fmt(rr) + ', because ' + fmt(rr) + '² = ' + fmt(rr * rr) + '.'); };
        return q;
      }
      st.s = VM.pick(SURFS.slice(0, 4)); st.contours = true;
      var names = SURFS.slice(0, 4).map(function (s) { return s.name + '  z = ' + s.label; });
      return choiceQ('This is a map seen from above. Which surface made it?', names, SURFS.indexOf(st.s), {
        setup: setup({ map: true }),
        explain: async function () { await mapView(sc, false, 1500); await sc.spin(0.5, 3000); } });
    }
  });

  // ================================================================ topic: Surfaces
  var SHAPES = [
    { id: 'sphere', eq: function (P) { return 'x² + y² + z² = ' + VM.sig(P.r * P.r); },  name: 'Ball (sphere)', rgb: [76, 141, 230], P: { r: 3 }, names: { r: 'radius' },
      fn: function (u, v, P) { return [P.r * Math.sin(u) * Math.cos(v), P.r * Math.sin(u) * Math.sin(v), P.r * Math.cos(u)]; }, u: [0, PI], v: [0, 2 * PI], nu: 18, nv: 32 },
    { id: 'ellipsoid', eq: function (P) { return 'x²/' + VM.sig(P.a * P.a) + ' + y²/' + VM.sig(P.b * P.b) + ' + z²/' + VM.sig(P.c * P.c) + ' = 1'; },  name: 'Egg (ellipsoid)', rgb: [240, 170, 60], P: { a: 4, b: 2.5, c: 2 }, names: { a: 'a (x)', b: 'b (y)', c: 'c (z)' },
      fn: function (u, v, P) { return [P.a * Math.sin(u) * Math.cos(v), P.b * Math.sin(u) * Math.sin(v), P.c * Math.cos(u)]; }, u: [0, PI], v: [0, 2 * PI], nu: 18, nv: 32 },
    { id: 'cylinder', eq: function (P) { return 'x² + y² = ' + VM.sig(P.r * P.r) + ',  z from −' + VM.sig(P.h) + ' to ' + VM.sig(P.h); },  name: 'Can (cylinder)', rgb: [120, 190, 120], P: { r: 2, h: 3 }, names: { r: 'radius', h: 'height' },
      fn: function (u, v, P) { return [P.r * Math.cos(u), P.r * Math.sin(u), v * P.h]; }, u: [0, 2 * PI], v: [-1, 1], nu: 32, nv: 6 },
    { id: 'cone', eq: function () { return 'x² + y² = z²'; },  name: 'Cone', rgb: [214, 120, 180], P: {},
      fn: function (u, v) { return [v * Math.cos(u), v * Math.sin(u), v]; }, u: [0, 2 * PI], v: [-3, 3], nu: 36, nv: 12 },
    { id: 'bowl', name: 'Bowl (paraboloid)', rgb: [240, 140, 90], P: { a: 0.5 }, names: { a: 'steepness' },
      fn: function (u, v, P) { return [v * Math.cos(u), v * Math.sin(u), P.a * v * v]; }, u: [0, 2 * PI], v: [0, 3], nu: 36, nv: 10 },
    { id: 'saddle', name: 'Saddle', rgb: [160, 120, 230], P: {},
      fn: function (u, v) { return [u, v, (u * u - v * v) / 3]; }, u: [-3, 3], v: [-3, 3], nu: 20, nv: 20 },
    { id: 'trough', eq: function () { return 'z = x²/3'; },  name: 'Trough', rgb: [90, 180, 200], P: {},
      fn: function (u, v) { return [u, v, u * u / 3]; }, u: [-3, 3], v: [-3, 3], nu: 20, nv: 8 },
    { id: 'tower', eq: function (P) { return 'x²/' + VM.sig(P.a * P.a) + ' + y²/' + VM.sig(P.a * P.a) + ' − z²/3.24 = 1'; },  name: 'Cooling tower', rgb: [150, 160, 175], P: { a: 1.2 }, names: { a: 'waist' },
      fn: function (u, v, P) { var c = Math.cosh(v); return [P.a * c * Math.cos(u), P.a * c * Math.sin(u), 1.8 * Math.sinh(v)]; }, u: [0, 2 * PI], v: [-1.3, 1.3], nu: 36, nv: 12 },
    { id: 'torus', eq: function (P) { return '(√(x² + y²) − ' + VM.sig(P.R) + ')² + z² = ' + VM.sig(P.r * P.r); },  name: 'Donut (torus)', rgb: [222, 150, 100], P: { R: 2.6, r: 1 }, names: { R: 'ring size', r: 'tube' },
      fn: function (u, v, P) { var w = P.R + P.r * Math.cos(v); return [w * Math.cos(u), w * Math.sin(u), P.r * Math.sin(v)]; }, u: [0, 2 * PI], v: [0, 2 * PI], nu: 40, nv: 18 }
  ];
  VM.SHAPES = SHAPES;
  function conicName(deg) { return deg === 0 ? 'Circle' : deg < 45 ? 'Ellipse' : deg === 45 ? 'Parabola' : 'Hyperbola'; }
  /** Cone x²+y²=z² cut by the plane z = c + m·x: returns polyline pieces. */
  function conicCut(c, m, lim) {
    var pieces = [], cur = [];
    for (var i = 0; i <= 360; i++) {
      var u = 2 * PI * i / 360, den = 1 - m * Math.cos(u), v = Math.abs(den) < 1e-9 ? Infinity : c / den;
      if (!isFinite(v) || Math.abs(v) > lim) { if (cur.length > 1) pieces.push(cur); cur = []; continue; }
      cur.push([v * Math.cos(u), v * Math.sin(u), v]);
    }
    if (cur.length > 1) pieces.push(cur);
    return pieces;
  }
  function surfRender(st) {
    return function (r) {
      var s = st.shape;
      r.sc.legend = s && s.eq ? [{ text: s.eq(st.P || s.P), color: 'rgb(' + s.rgb.join(',') + ')' }].concat(st.cut ? [{ text: 'slice: z = ' + VM.sig(st.cut.c) + (st.cut.deg ? ' + ' + VM.sig(Math.tan(st.cut.deg * PI / 180), 3) + 'x' : '') + '   →  ' + conicName(st.cut.deg), color: '#b08900' }] : []) : null;
      if (st.axes !== false) r.axes({ ticks: false });
      if (s) {
        var P = st.P || s.P, v1 = st.sweep != null ? VM.lerp(s.v[0], s.v[1], st.sweep) : s.v[1];
        var u1 = st.spin != null ? VM.lerp(s.u[0], s.u[1], st.spin) : s.u[1];
        r.param(function (u, v) { return s.fn(u, v, P); }, { u0: s.u[0], u1: u1, v0: s.v[0], v1: v1, nu: s.nu, nv: s.nv, rgb: s.rgb, alpha: st.alpha, mesh: st.grid && s.id !== 'sphere' && s.id !== 'ellipsoid' });
        if (st.grid && (s.id === 'sphere' || s.id === 'ellipsoid')) {
          for (var k = 1; k < 6; k++) { var uu = PI * k / 6, ring = []; for (var j = 0; j <= 48; j++) ring.push(s.fn(uu, 2 * PI * j / 48, P)); r.line(ring, { color: 'rgba(29,36,51,0.6)', width: 1.5, bias: 0.05 }); }
          for (k = 0; k < 12; k++) { var vv = 2 * PI * k / 12, mer = []; for (j = 0; j <= 24; j++) mer.push(s.fn(PI * j / 24, vv, P)); r.line(mer, { color: 'rgba(29,36,51,0.6)', width: 1.5, bias: 0.05 }); }
        }
      }
      if (st.cut) {
        var c = st.cut.c, m = Math.tan(st.cut.deg * PI / 180), L = 3.4, N = 6;
        var x0 = -L, x1 = L;
        if (Math.abs(m) > 1e-6) { var xa = (-3.4 - c) / m, xb = (3.4 - c) / m; x0 = Math.max(-L, Math.min(xa, xb)); x1 = Math.min(L, Math.max(xa, xb)); }
        for (var i = 0; i < N; i++) for (var j2 = 0; j2 < N; j2++) {
          var X = function (a) { return VM.lerp(x0, x1, a); }, Y = function (b) { return VM.lerp(-L, L, b); };
          var q = function (a, b) { return [X(a), Y(b), c + m * X(a)]; };
          r.poly([q(i / N, j2 / N), q((i + 1) / N, j2 / N), q((i + 1) / N, (j2 + 1) / N), q(i / N, (j2 + 1) / N)], { fill: 'rgba(255,212,59,0.28)' });
        }
        conicCut(c, m, 3.05).forEach(function (pc) { r.line(pc, { color: '#c92a2a', width: 4.5, bias: 2 }); });
      }
      if (st.extra) st.extra(r);
    };
  }
  function shapeById(id) { return SHAPES.filter(function (s) { return s.id === id; })[0]; }
  var RIDDLES = [
    ['Every slice straight across it is the same size circle.', 'cylinder'],
    ['Its slices are circles that grow steadily bigger, and it comes to a sharp point.', 'cone'],
    ['Every flat slice is a circle, and the biggest slice is right in the middle.', 'sphere'],
    ['Slice it one way and you get smiles; slice it the other way and you get frowns.', 'saddle'],
    ['Every slice along one direction is the very same parabola.', 'trough'],
    ['It has a hole in the middle, and some slices are two circles.', 'torus']
  ];

  VM.topics.push({
    id: 'surfaces', world: '3d', title: 'Surfaces', icon: '◉',
    makeScene: function () { return new Scene3D({ range: 4.6, lift: 0.02, pitch: 0.35, boxZ: 1 }); },
    explore: function (sc, panel) {
      var st = { shape: SHAPES[0], P: Object.assign({}, SHAPES[0].P), grid: true, alpha: null };
      sc.render = surfRender(st);
      var sliders = h('span', { class: 'row' }), cutRow = h('span', { class: 'row' }), nameEl = h('div', { class: 'eq' });
      function build() {
        sliders.innerHTML = ''; cutRow.innerHTML = '';
        var s = st.shape;
        Object.keys(s.P).forEach(function (k) {
          sliders.appendChild(VM.slider({ name: (s.names && s.names[k]) || k, value: st.P[k], min: 0.5, max: 4.5, step: 0.1, dec: true, onInput: function (v) { st.P[k] = v; VM.requestDraw(); } }).el);
        });
        st.cut = null; nameEl.textContent = '';
        if (s.id === 'cone') {
          st.cut = { c: 1.2, deg: 0 }; st.alpha = 0.55;
          nameEl.textContent = 'Circle';
          cutRow.appendChild(VM.slider({ name: 'tilt the slice (°)', value: 0, min: 0, max: 80, step: 5, onInput: function (v) { st.cut.deg = v; nameEl.textContent = conicName(v); VM.requestDraw(); } }).el);
          cutRow.appendChild(nameEl);
        } else st.alpha = null;
        VM.requestDraw();
      }
      panel.appendChild(chipRow(SHAPES, 'sphere', function (s) { st.shape = s; st.P = Object.assign({}, s.P); build(); }));
      panel.appendChild(h('div', { class: 'row' }, sliders, cutRow, toggle('Grid lines', true, function (on) { st.grid = on; VM.requestDraw(); })));
      build();
    },
    chapters: [
      { title: 'Slide a curve into 3D', run: async function (sc) {
        var tr = shapeById('trough'), st = { shape: tr, sweep: 0.02 };
        sc.render = surfRender(st);
        st.extra = function (r) { var c = []; for (var i = 0; i <= 40; i++) { var u = -3 + 6 * i / 40; c.push([u, VM.lerp(-3, 3, st.sweep), u * u / 3]); } r.line(c, { color: C.bad, width: 4, bias: 1 }); };
        await VM.say('Start with a curve you know from 2D: a parabola, lying in a wall.');
        await VM.say('Now slide it straight back. Its path paints a surface.');
        await VM.tween(4000, function (k) { st.sweep = Math.max(0.02, k); });
        await VM.say('That is a trough, like a rain gutter. Every slice of it is the same parabola.');
        await sc.spin(0.5, 4000);
      } },
      { title: 'Spin a curve', run: async function (sc) {
        var st = { shape: shapeById('cone'), spin: 0 };
        sc.render = surfRender(st);
        var tasks = [['cone', 'A straight line, spun around the up-axis, makes a cone.'], ['bowl', 'A parabola, spun around, makes a bowl.'], ['sphere', 'And half a circle, spun around, makes a ball!']];
        for (var i = 0; i < tasks.length; i++) {
          st.shape = shapeById(tasks[i][0]); st.P = st.shape.P; st.spin = 0.01;
          await VM.say(tasks[i][1]);
          await VM.tween(3200, function (k) { st.spin = Math.max(0.01, k); });
          await VM.sleep(600);
        }
        await VM.say('Spinning a curve is one of the best ways to build a 3D shape.');
      } },
      { title: 'Latitude and longitude', run: async function (sc) {
        var s = shapeById('sphere'), st = { shape: s, P: { r: 3 }, grid: false };
        sc.render = surfRender(st);
        await VM.say('Here is a ball, like the Earth.');
        st.grid = true;
        await VM.say('Rings going around are lines of latitude. Each one is a flat slice of the ball.');
        await VM.say('Lines from the top to the bottom are lines of longitude. They all meet at the poles.');
        var u0 = PI / 3, v0 = 0.8;
        st.extra = function (r) { var p = s.fn(u0, v0, st.P); r.dot(p, { color: C.bad }); r.label(p, 'you are here', { color: C.bad }); };
        await VM.say('Two angles, how far down and how far around, tell you any spot on the ball. That’s how maps of the Earth work.');
        await sc.spin(1, 6000);
      } },
      { title: 'Slicing a cone', run: async function (sc) {
        var st = { shape: shapeById('cone'), alpha: 0.5, cut: { c: 1.2, deg: 0 } };
        sc.render = surfRender(st);
        await VM.say('A double cone, like two ice cream cones touching at their tips. Let’s slice it with a flat plane.');
        await VM.say('Flat across: the slice is a circle.');
        st.extra = null;
        await VM.say('Tilt the plane a little: the circle stretches into an ellipse, an oval.');
        await VM.tween(2500, function (k) { st.cut.deg = Math.round(35 * k); });
        await VM.say('Tilt it exactly as steep as the cone: the curve never closes. It’s a parabola.');
        await VM.tween(1500, function (k) { st.cut.deg = Math.round(35 + 10 * k); });
        await VM.sleep(800);
        await VM.say('Tilt it more: the plane cuts both cones, and you get a hyperbola, with two pieces.');
        await VM.tween(1500, function (k) { st.cut.deg = Math.round(45 + 25 * k); });
        await VM.say('Circle, ellipse, parabola, hyperbola. These are the conic sections, the cone slices.');
        await sc.spin(0.5, 4000);
      } },
      { title: 'Stretch and bend', run: async function (sc) {
        var st = { shape: shapeById('sphere'), P: { a: 3, b: 3, c: 3 } };
        st.shape = shapeById('ellipsoid');
        sc.render = surfRender(st);
        await VM.say('A ball has the same size in every direction. Now stretch it.');
        await VM.tween(2000, function (k) { st.P = { a: 3 + 1.2 * k, b: 3 - 0.8 * k, c: 3 - 1.2 * k }; });
        await VM.say('That’s an ellipsoid, like an egg or a rugby ball.');
        st.shape = shapeById('torus'); st.P = { R: 2.6, r: 1 };
        await VM.say('Or bend a tube around into a ring: a donut. Mathematicians call it a torus.');
        await sc.spin(1, 6000);
      } }
    ],
    question: function (level, sc) {
      var st = { shape: null };
      var setup = async function () { sc.home(false); sc.render = surfRender(st); VM.requestDraw(); };
      if (level <= 1) {
        var pool = ['sphere', 'cylinder', 'cone', 'torus'].map(shapeById), s = VM.pick(pool);
        st.shape = s;
        return choiceQ('What shape is this?', pool.map(function (p) { return p.name; }), pool.indexOf(s), { setup: setup, explain: async function () { await sc.spin(0.5, 3000); } });
      }
      if (level <= 3) {
        var degs = level === 2 ? [0, 20, 30] : [0, 25, 45, 60, 70];
        var deg = VM.pick(degs);
        st.shape = shapeById('cone'); st.alpha = 0.5; st.cut = { c: 1.2, deg: deg };
        var names = level === 2 ? ['Circle', 'Ellipse'] : ['Circle', 'Ellipse', 'Parabola', 'Hyperbola'];
        return choiceQ('The flat plane slices the cone. What curve does it make?', names, names.indexOf(conicName(deg)), { setup: setup,
          explain: async function () { await VM.say(deg === 0 ? 'A flat slice straight across is a circle.' : deg < 45 ? 'A gentle tilt makes a closed oval: an ellipse.' : deg === 45 ? 'Tilted exactly as steep as the cone: a parabola.' : 'Steeper than the cone, it cuts both halves: a hyperbola.'); } });
      }
      if (level === 4) {
        var Q = VM.pick(QUADS.slice(0, 5)), v = signed(permute(Q.slice(0, 3))), miss = VM.rint(0, 2);
        st.shape = shapeById('sphere'); st.P = { r: 3 }; st.alpha = 0.45;
        var shown = v.map(function (a, i) { return i === miss ? '?' : fmt(a); });
        var q = VM.numericQuestion('A ball of radius ' + fmt(Q[3]) + ' is centered at 0. The point (' + shown.join(', ') + ') is on it, and ? is positive. What is ?', Math.abs(v[miss]), { neg: false });
        q.setup = setup;
        q.explain = async function () { await VM.say('On the ball, x² + y² + z² = ' + fmt(Q[3]) + '² = ' + fmt(Q[3] * Q[3]) + '. The missing number is ' + fmt(Math.abs(v[miss])) + '.'); };
        return q;
      }
      var rd = VM.pick(RIDDLES), opts = RIDDLES.map(function (x) { return shapeById(x[1]).name; });
      return choiceQ(rd[0] + ' Which surface is it?', opts, opts.indexOf(shapeById(rd[1]).name), { setup: async function () { st.shape = null; await setup(); },
        explain: async function () { st.shape = shapeById(rd[1]); VM.requestDraw(); await sc.spin(0.5, 3000); } });
    }
  });

  // ================================================================ topic: Building Dimensions
  var DVEC = [[1.9, 0], [0, 1.9], [0.95, 0.7], [-0.9, 0.45], [0.55, -0.95]];
  var DCOL = ['#d9480f', '#2b8a3e', '#1c64c4', '#ae3ec9', '#f59f00'];
  function counts(n) {
    function C2(a, b) { if (b < 0 || b > a) return 0; var r = 1; for (var i = 0; i < b; i++) r = r * (a - i) / (i + 1); return r; }
    return { corners: Math.pow(2, n), edges: n * Math.pow(2, n - 1) || 0, squares: n >= 2 ? C2(n, 2) * Math.pow(2, n - 2) : 0, cubes: n >= 3 ? C2(n, 3) * Math.pow(2, n - 3) : 0 };
  }
  VM.dimCounts = counts;
  function DimScene() {
    this.n = 3; this.t = 1; this.vecs = DVEC.map(function (v) { return v.slice(); }); this.turn = 0; this.unit = 60;
    this.zoomable = false; this.legend = true;
  }
  DimScene.prototype.home = function () {};
  DimScene.prototype.vec = function (i) {
    var v = this.vecs[i];
    if (i === 3 && this.turn) { var a = this.turn, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }
    return v;
  };
  DimScene.prototype.pos = function (bits, n, t) {
    var x = 0, y = 0;
    for (var i = 0; i < n; i++) if (bits & (1 << i)) { var v = this.vec(i), k = i === n - 1 ? t : 1; x += v[0] * k; y += v[1] * k; }
    return [x, y];
  };
  DimScene.prototype.draw = function (ctx, w, hh) {
    var n = this.n, t = this.t, self = this, N = 1 << n;
    this.unit = Math.min(w, hh) / 6.4;
    // centre the finished shape
    var xs = [], ys = [];
    for (var b = 0; b < N; b++) { var p = this.pos(b, n, 1); xs.push(p[0]); ys.push(p[1]); }
    var cxw = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cyw = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var u = this.unit, ox = w / 2 + 40, oy = hh / 2;
    function S(p) { return [ox + (p[0] - cxw) * u, oy - (p[1] - cyw) * u]; }
    // swept faces of the newest direction
    if (n >= 1 && t > 0) {
      var last = n - 1, vcol = DCOL[last];
      for (b = 0; b < N; b++) {
        if (b & (1 << last)) continue;
        for (var i = 0; i < last; i++) {
          if (b & (1 << i)) continue;
          var a0 = S(this.pos(b, n, t)), a1 = S(this.pos(b | (1 << i), n, t)), a2 = S(this.pos(b | (1 << i) | (1 << last), n, t)), a3 = S(this.pos(b | (1 << last), n, t));
          ctx.fillStyle = VM.css(VM.hexRGB(vcol), 1, 0.08);
          ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(a3[0], a3[1]); ctx.closePath(); ctx.fill();
        }
      }
    }
    // edges
    for (b = 0; b < N; b++) for (i = 0; i < n; i++) {
      if (b & (1 << i)) continue;
      var p0 = S(this.pos(b, n, t)), p1 = S(this.pos(b | (1 << i), n, t));
      ctx.strokeStyle = DCOL[i]; ctx.lineWidth = this.hl === i ? 5 : 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    for (b = 0; b < N; b++) { var q = S(this.pos(b, n, t)); VM.dot(ctx, q[0], q[1], n >= 4 ? 5 : 7, C.ink, '#fff'); }
    // direction legend
    if (this.legend) {
      var lx = 70, ly = hh - 90, lu = 26;
      ctx.font = VM.font(14, 750); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      this._tips = [];
      for (i = 0; i < Math.max(n, 1) && i < 5; i++) {
        var v = this.vec(i), tx = lx + v[0] * lu, ty = ly - v[1] * lu;
        ctx.strokeStyle = DCOL[i]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(tx, ty); ctx.stroke();
        VM.arrowHead(ctx, tx, ty, Math.atan2(ty - ly, tx - lx), 9, DCOL[i]);
        ctx.fillStyle = DCOL[i]; ctx.fillText(String(i + 1), tx + (tx - lx) * 0.35, ty + (ty - ly) * 0.35);
        this._tips.push({ i: i, x: tx, y: ty, lx: lx, ly: ly, lu: lu });
      }
      ctx.fillStyle = C.muted; ctx.font = VM.font(12, 650); ctx.textAlign = 'left';
      ctx.fillText('directions — drag the tips', 14, hh - 16);
    }
    var c = counts(n);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = VM.font(20, 800); ctx.fillStyle = C.ink;
    ctx.fillText(n + 'D:  ' + ['a point', 'a line', 'a square', 'a cube', 'a tesseract (4D cube)', 'a 5D cube'][n], 16, 14);
    ctx.font = VM.font(16, 700); ctx.fillStyle = C.muted;
    ctx.fillText(c.corners + ' corners · ' + c.edges + ' edges' + (n >= 2 ? ' · ' + c.squares + ' squares' : '') + (n >= 3 ? ' · ' + c.cubes + (c.cubes === 1 ? ' cube' : ' cubes') : ''), 16, 42);
  };
  DimScene.prototype.hit = function (px, py) {
    if (!this._tips) return null;
    for (var i = 0; i < this._tips.length; i++) { var tp = this._tips[i]; if (Math.hypot(tp.x - px, tp.y - py) < 22) return tp; }
    return null;
  };
  DimScene.prototype.drag = function (tp, px, py) {
    var v = [(px - tp.lx) / tp.lu, -(py - tp.ly) / tp.lu], L = Math.hypot(v[0], v[1]);
    if (L > 2.6) { v[0] *= 2.6 / L; v[1] *= 2.6 / L; }
    if (L < 0.3) return;
    if (tp.i === 3 && this.turn) { var a = -this.turn, c = Math.cos(a), s = Math.sin(a); v = [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }
    this.vecs[tp.i] = v;
  };
  async function grow(sc, n, dur) { sc.n = n; sc.t = 0; await VM.tween(dur || 2200, function (k) { sc.t = k; }); }

  VM.topics.push({
    id: 'dims', world: '3d', title: 'Building Dimensions', icon: '⧉',
    makeScene: function () { return new DimScene(); },
    explore: function (sc, panel) {
      var table = h('table', { class: 'dimtable' });
      function fill() {
        table.innerHTML = '';
        table.appendChild(h('tr', null, h('th', { text: '' }), h('th', { text: 'corners' }), h('th', { text: 'edges' }), h('th', { text: 'squares' }), h('th', { text: 'cubes' })));
        for (var k = 0; k <= 5; k++) {
          var c = counts(k);
          table.appendChild(h('tr', { class: k === sc.n ? 'on' : '' }, h('td', { text: k + 'D' }), h('td', { text: String(c.corners) }), h('td', { text: String(c.edges) }), h('td', { text: String(c.squares) }), h('td', { text: String(c.cubes) })));
        }
      }
      var chips = h('div', { class: 'row' });
      [0, 1, 2, 3, 4, 5].forEach(function (k) {
        chips.appendChild(h('button', { class: 'chip', type: 'button', 'data-n': k, 'aria-pressed': String(k === 3), text: k + 'D', onclick: function () { pick(k); } }));
      });
      function pick(k) {
        VM.newRun();
        Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-n') === String(k))); });
        sc.n = k; sc.t = 1; fill(); VM.requestDraw();
      }
      var slide = h('button', { class: 'btn primary', type: 'button', text: 'Slide into the next dimension ▶', onclick: function () {
        if (sc.n >= 5) pick(0);
        VM.newRun(); var k = sc.n + 1;
        Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-n') === String(k))); });
        VM.guard(async function () { await grow(sc, k); fill(); VM.speakNow(k + 'D: ' + counts(k).corners + ' corners and ' + counts(k).edges + ' edges.'); });
        fill();
      } });
      var turn = VM.slider({ name: 'turn the 4th direction', value: 0, min: 0, max: 360, step: 5, onInput: function (v) { sc.turn = v * PI / 180; VM.requestDraw(); } });
      panel.appendChild(h('div', { class: 'row' }, chips, slide));
      panel.appendChild(h('div', { class: 'row' }, turn.el, table));
      fill();
    },
    chapters: [
      { title: 'From a point to a line', run: async function (sc) {
        sc.n = 0; sc.t = 1; VM.requestDraw();
        await VM.say('A point has no size at all. It is zero-dimensional: 0D.');
        await VM.say('Slide the point in one direction. Its path is a line: 1D.');
        await grow(sc, 1);
        await VM.say('A line has 2 corners, its ends, and 1 edge.');
      } },
      { title: 'From a line to a square', run: async function (sc) {
        sc.n = 1; sc.t = 1; VM.requestDraw();
        await VM.say('Now copy the whole line and slide the copy in a new direction.');
        await grow(sc, 2);
        await VM.say('The old line, the new line, and the two paths the ends made: a square, 2D.');
        await VM.say('4 corners and 4 edges.');
      } },
      { title: 'From a square to a cube', run: async function (sc) {
        sc.n = 2; sc.t = 1; VM.requestDraw();
        await VM.say('Copy the square and slide it in a third direction.');
        await grow(sc, 3);
        await VM.say('A cube! 8 corners, 12 edges, and 6 square faces.');
        await VM.say('The blue edges are the paths the square’s corners made. One for each of its 4 corners.');
        sc.hl = 2; VM.requestDraw(); await VM.sleep(1500); sc.hl = null; VM.requestDraw();
      } },
      { title: 'Into the 4th dimension', run: async function (sc) {
        sc.n = 3; sc.t = 1; VM.requestDraw();
        await VM.say('We live in 3D, so there is no fourth direction we can point to. But the recipe still works!');
        await VM.say('Copy the cube and slide it in a fourth direction. We draw that direction in purple.');
        await grow(sc, 4, 2600);
        await VM.say('This is a tesseract, a 4D cube. It has 16 corners and 32 edges, and 8 cubes for its sides.');
        await VM.say('Watch the purple direction turn. The picture changes, like the shadow of a cube changes when you turn it.');
        await VM.tween(6000, function (k) { sc.turn = 2 * PI * k; }, VM.ease.inOut);
        sc.turn = 0;
      } },
      { title: 'The doubling pattern', run: async function (sc) {
        sc.n = 0; sc.t = 1; VM.requestDraw();
        for (var k = 1; k <= 5; k++) { await grow(sc, k, 1300); await VM.say(k + 'D: ' + counts(k).corners + ' corners.', { fast: true }); }
        await VM.say('Corners double every time: 1, 2, 4, 8, 16, 32. The copy brings just as many corners as the original.');
        await VM.say('Edges: the old edges, plus the copy’s edges, plus one new edge for every old corner. A cube: 12 + 12 + 8 = 32 edges in 4D.');
      } }
    ],
    question: function (level, sc) {
      var n, kind, ans, text;
      if (level <= 1) { n = VM.rint(2, 3); kind = VM.pick(['corners', 'edges']); }
      else if (level === 2) { n = 3; kind = VM.pick(['corners', 'edges', 'squares']); }
      else if (level === 3) { n = VM.rint(4, 5); kind = 'corners'; }
      else if (level === 4) { n = 4; kind = VM.pick(['edges', 'cubes']); }
      else { n = VM.pick([4, 5]); kind = VM.pick(['edges', 'squares']); }
      ans = counts(n)[kind];
      var shape = ['a point', 'a line', 'a square', 'a cube', 'a tesseract (4D cube)', 'a 5D cube'][n];
      text = 'How many ' + kind + ' does ' + shape + ' have?';
      var q = VM.numericQuestion(text, ans, { neg: false });
      q.setup = async function () { sc.n = level >= 3 ? n - 1 : n; sc.t = 1; sc.legend = false; VM.requestDraw(); };
      q.explain = async function () {
        sc.legend = true;
        if (level >= 3) await grow(sc, n, 1500); else { sc.n = n; VM.requestDraw(); }
        var c0 = counts(n - 1);
        if (kind === 'corners') await VM.say('Corners double each time: ' + c0.corners + ' × 2 = ' + ans + '.');
        else if (kind === 'edges') await VM.say('Old edges ' + c0.edges + ', the copy’s ' + c0.edges + ', plus ' + c0.corners + ' new ones from the corners: ' + ans + '.');
        else if (kind === 'squares') await VM.say('Old squares ' + c0.squares + ', the copy’s ' + c0.squares + ', plus one new square swept by each of the ' + c0.edges + ' old edges: ' + ans + '.');
        else await VM.say('Old cubes ' + c0.cubes + ', the copy’s ' + c0.cubes + ', plus one new cube swept by each of the ' + c0.squares + ' squares: ' + ans + '.');
      };
      return q;
    }
  });

  // Two Inputs (from vm-func.js) goes right after Points in Space.
  var two = VM.topics.filter(function (t) { return t.id === 'two'; })[0], space = VM.topics.filter(function (t) { return t.id === 'space'; })[0];
  if (two && space) { VM.topics.splice(VM.topics.indexOf(two), 1); VM.topics.splice(VM.topics.indexOf(space) + 1, 0, two); }
})();
