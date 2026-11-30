/* Visual Math — World 2: the coordinate plane.
 * PlaneScene: zoomable grid with axes (the y-axis can "rise" from the
 * x-axis), points, shapes, arrows, graphs and the frog.
 * Topics: Coordinates, Moves & Mirrors.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt;
  VM.topics = VM.topics || [];

  function PlaneScene(opts) {
    opts = opts || {};
    this.cam = new VM.Camera2D();
    this.real = !!(opts.forceReal || VM.settings.real);
    this.homeBox = opts.home || [-10, 10, -7, 7];
    this.points = []; this.polys = []; this.arrows = []; this.graphs = []; this.notes = []; this.hops = [];
    this.frog = { x: 0, y: 0, visible: false, facing: 1, lift: 0, arc: null, t: 0, squash: 1 };
    this.yAngle = 90;          // degrees; 0 = y-axis lying on the x-axis, 90 = upright
    this.gridAlpha = 1;
    this.showY = true;
    this.quadrants = false;
    this.guides = true;
    this.underlay = null;      // function(ctx, w, h, scene) drawn under the grid lines
    this.overlay = null;       // drawn after everything else
    this.onTapPoint = null; this.onPointMove = null;
    this.yName = 'y'; this.xName = 'x';
    this.home(false);
  }
  PlaneScene.prototype.home = function (animate) {
    var b = this.homeBox;
    if (animate) return this.cam.flyTo(b[0], b[1], b[2], b[3], 600, 0.92);
    this.cam.fit(b[0], b[1], b[2], b[3], 0.92);
  };
  PlaneScene.prototype.onResize = function () { if (!this._fitted) { this.home(false); this._fitted = true; } };
  PlaneScene.prototype.clear = function () {
    this.points = []; this.polys = []; this.arrows = []; this.graphs = []; this.notes = []; this.hops = [];
    this.frog.arc = null; VM.requestDraw();
  };
  PlaneScene.prototype.ticks = function (lo, hi) {
    return VM.ticks(lo, hi, this.cam.s, { integerOnly: !this.real, minPx: 12, charPx: 8.5, padPx: 14 });
  };
  PlaneScene.prototype.snap = function (v) {
    if (!this.real) return Math.round(v);
    var step = Math.pow(10, Math.ceil(Math.log10(16 / this.cam.s)));
    if (step * this.cam.s > 60 && step >= 0.5) step = 0.5;
    return VM.roundTo(Math.round(v / step) * step, Math.max(0, -Math.floor(Math.log10(step))));
  };
  PlaneScene.prototype.onView = function () {};

  // ---------------------------------------------------------------- drawing
  PlaneScene.prototype.draw = function (ctx, w, h) {
    var cam = this.cam, self = this;
    var X0 = cam.sx(0), Y0 = cam.sy(0);
    if (this.quadrants && this.yAngle >= 90) {
      var qs = [
        [X0, 0, w - X0, Y0, 'rgba(232,89,12,0.08)', 'Quadrant 1   (+, +)', 1, -1],
        [0, 0, X0, Y0, 'rgba(112,72,232,0.08)', 'Quadrant 2   (−, +)', -1, -1],
        [0, Y0, X0, h - Y0, 'rgba(28,100,196,0.08)', 'Quadrant 3   (−, −)', -1, 1],
        [X0, Y0, w - X0, h - Y0, 'rgba(43,138,62,0.08)', 'Quadrant 4   (+, −)', 1, 1]
      ];
      qs.forEach(function (q) {
        ctx.fillStyle = q[4]; ctx.fillRect(q[0], q[1], q[2], q[3]);
        var cx = VM.clamp(X0 + q[6] * 150, 110, w - 110), cy = VM.clamp(Y0 + q[7] * 70, 90, h - 40);
        ctx.font = VM.font(17, 750); ctx.fillStyle = 'rgba(29,36,51,0.55)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(q[5], cx, cy);
      });
    }
    if (this.underlay) this.underlay(ctx, w, h, this);
    var tx = this.ticks(cam.wx(0), cam.wx(w)), ty = this.ticks(cam.wy(h), cam.wy(0));
    // grid
    if (this.gridAlpha > 0) {
      ctx.save(); ctx.globalAlpha = this.gridAlpha;
      [[tx, true], [ty, false]].forEach(function (pair) {
        var t = pair[0], vertical = pair[1];
        t.list.forEach(function (tk) {
          if (tk.v === 0) return;
          var major = tk.label;
          ctx.strokeStyle = major ? '#ddd3c2' : '#efe8dc';
          ctx.lineWidth = major ? 1.4 : 1;
          ctx.beginPath();
          if (vertical) { var x = cam.sx(tk.v); ctx.moveTo(x, 0); ctx.lineTo(x, h); }
          else { var y = cam.sy(tk.v); ctx.moveTo(0, y); ctx.lineTo(w, y); }
          ctx.stroke();
        });
      });
      ctx.restore();
    }
    // x-axis
    ctx.strokeStyle = C.axis; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, Y0); ctx.lineTo(w, Y0); ctx.stroke();
    VM.arrowHead(ctx, w - 3, Y0, 0, 13, C.axis);
    ctx.font = VM.font(20, 800); ctx.fillStyle = C.axis; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(this.xName, w - 10, Y0 - 10);
    var labY = VM.clamp(Y0 + 8, 6, h - 24), box = this.labelBox;
    if (box) labY = cam.sy(box[2]) + 6;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    tx.list.forEach(function (tk) {
      var x = cam.sx(tk.v);
      if (box && (tk.v < box[0] || tk.v > box[1])) return;
      ctx.strokeStyle = C.axis; ctx.lineWidth = tk.label ? 2 : 1;
      var len = tk.label ? 6 : 3;
      ctx.beginPath(); ctx.moveTo(x, Y0 - len); ctx.lineTo(x, Y0 + len); ctx.stroke();
      if (tk.label && (tk.v !== 0 || box) && x > 14 && x < w - 30) {
        ctx.font = VM.font(15, 650); ctx.fillStyle = tk.v < 0 ? C.neg : C.ink;
        ctx.fillText(fmt(tk.v, tx.labelDec), x, labY);
      }
    });
    // y-axis (possibly rising)
    if (this.showY) this.drawYAxis(ctx, w, h, ty);
    // origin label
    if (!this.labelBox && X0 > -20 && X0 < w + 20 && Y0 > -20 && Y0 < h + 20) {
      ctx.font = VM.font(15, 800); ctx.fillStyle = C.ink; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('0', X0 - 5, Y0 + 5);
    }
    // graphs
    this.graphs.forEach(function (g) { self.drawGraph(ctx, w, h, g); });
    // shapes
    this.polys.forEach(function (p) {
      if (!p.pts.length) return;
      ctx.save();
      ctx.beginPath();
      p.pts.forEach(function (q, i) { var x = cam.sx(q[0]), y = cam.sy(q[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.closePath();
      if (p.dashed) ctx.setLineDash([8, 6]);
      ctx.globalAlpha = p.alpha == null ? 1 : p.alpha;
      ctx.fillStyle = p.fill || 'rgba(112,72,232,0.25)'; ctx.fill();
      ctx.strokeStyle = p.stroke || C.hop2; ctx.lineWidth = 3; ctx.stroke();
      ctx.setLineDash([]);
      if (p.tip != null) {
        var tp = p.pts[p.tip];
        VM.dot(ctx, cam.sx(tp[0]), cam.sy(tp[1]), 7, p.stroke || C.hop2, '#fff');
        if (p.tipLabel !== false) VM.bubble(ctx, VM.pt(tp[0], tp[1]), cam.sx(tp[0]), cam.sy(tp[1]) - 26, { color: p.stroke || C.hop2, size: 15 });
      }
      ctx.restore();
    });
    // hop arcs
    this.hops.forEach(function (hp) { self.drawHop(ctx, hp); });
    // arrows
    this.arrows.forEach(function (a) {
      var x1 = cam.sx(a.x1), y1 = cam.sy(a.y1), x2 = cam.sx(VM.lerp(a.x1, a.x2, a.t == null ? 1 : a.t)), y2 = cam.sy(VM.lerp(a.y1, a.y2, a.t == null ? 1 : a.t));
      ctx.strokeStyle = a.color || C.hop; ctx.lineWidth = a.width || 3.5; ctx.lineCap = 'round';
      if (a.dashed) ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      if (Math.hypot(x2 - x1, y2 - y1) > 12) VM.arrowHead(ctx, x2, y2, Math.atan2(y2 - y1, x2 - x1), 12, a.color || C.hop);
      if (a.label && (a.t == null || a.t >= 1)) VM.bubble(ctx, a.label, (x1 + x2) / 2 + (a.lx || 0), (y1 + y2) / 2 + (a.ly || -18), { color: a.color || C.hop, size: 15 });
    });
    // points (labels move up out of the frog's way)
    var fr = this.frog, frogP = (fr.visible && !fr.arc) ? [cam.sx(fr.x), cam.sy(fr.y)] : null;
    this.points.forEach(function (p) {
      var x = cam.sx(p.x), y = cam.sy(p.y);
      var ly = p.ly || -28;
      if (frogP && Math.hypot(frogP[0] - x, frogP[1] - y) < 30) ly = Math.min(ly, -64);
      if (self.guides && p.guides !== false) {
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = p.color || C.result; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Y0); ctx.moveTo(x, y); ctx.lineTo(X0, y); ctx.stroke(); ctx.restore();
      }
      if (p.ring) VM.dot(ctx, x, y, 14, 'rgba(255,255,255,0.6)', p.color || C.result);
      VM.dot(ctx, x, y, p.r || 8, p.color || C.result, '#fff');
      var lab = p.label === undefined ? VM.pt(p.x, p.y) : p.label;
      if (lab) VM.bubble(ctx, lab, x + (p.lx || 0), y + ly, { color: p.color || C.result, size: p.size || 16 });
    });
    this.notes.forEach(function (n) {
      VM.bubble(ctx, n.text, n.px != null ? n.px : cam.sx(n.x), n.py != null ? n.py : cam.sy(n.y), { color: n.color || C.ink, size: n.size || 17 });
    });
    // frog
    var f = this.frog;
    if (f.visible) {
      var fx, fy;
      if (f.arc) { var pp = this.hopPoint(f.arc, f.t); fx = pp.x; fy = pp.y; }
      else { fx = cam.sx(f.x); fy = cam.sy(f.y) - f.lift; }
      VM.drawFrog(ctx, fx, fy + 4, 36, f.facing, { squash: f.squash });
    }
    if (this.overlay) this.overlay(ctx, w, h, this);
  };
  PlaneScene.prototype.drawYAxis = function (ctx, w, h, ty) {
    var cam = this.cam, X0 = cam.sx(0), Y0 = cam.sy(0), ang = this.yAngle * Math.PI / 180;
    var L = Math.max(w, h) * 2;
    var ux = Math.cos(ang), uy = -Math.sin(ang);      // screen direction of +y
    ctx.strokeStyle = C.axis; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(X0 - ux * L, Y0 - uy * L); ctx.lineTo(X0 + ux * L, Y0 + uy * L); ctx.stroke();
    if (this.yAngle >= 89.9) {
      VM.arrowHead(ctx, X0, 3, -Math.PI / 2, 13, C.axis);
      ctx.font = VM.font(20, 800); ctx.fillStyle = C.axis; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(this.yName, X0 + 10, 6);
    }
    var labX = VM.clamp(X0 - 8, 30, w - 6);
    var lo = cam.wy(h), hi = cam.wy(0);
    if (this.yAngle < 89.9) { var r = (cam.wx(w) - cam.wx(0)); lo = -r; hi = r; ty = this.ticks(lo, hi); }
    ty.list.forEach(function (tk) {
      if (tk.v === 0) return;
      var d = tk.v * cam.s, x = X0 + ux * d, y = Y0 + uy * d;
      var len = tk.label ? 6 : 3;
      ctx.strokeStyle = C.axis; ctx.lineWidth = tk.label ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(x - uy * len, y + ux * len); ctx.lineTo(x + uy * len, y - ux * len); ctx.stroke();
      var box = this.labelBox;
      if (box && this.yAngle >= 89.9 && (tk.v < box[2] || tk.v > box[3])) return;
      if (tk.label && y > 30 && y < h - 10 && x > -20 && x < w + 20) {
        ctx.font = VM.font(15, 650); ctx.fillStyle = tk.v < 0 ? C.neg : C.ink;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        if (this.yAngle >= 89.9) ctx.fillText(fmt(tk.v, ty.labelDec), box ? cam.sx(box[0]) - 8 : labX, y);
        else { ctx.textAlign = 'center'; ctx.fillText(fmt(tk.v, ty.labelDec), x - uy * 16 - 6 * ux, y + ux * 16); }
      }
    }, this);
  };
  PlaneScene.prototype.drawGraph = function (ctx, w, h, g) {
    var cam = this.cam;
    ctx.save();
    ctx.strokeStyle = g.color || C.hop2; ctx.lineWidth = g.width || 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (g.dashed) ctx.setLineDash([10, 8]);
    if (g.alpha != null) ctx.globalAlpha = g.alpha;
    var x0 = g.from != null ? Math.max(cam.sx(g.from), 0) : 0, x1 = g.to != null ? Math.min(cam.sx(g.to), w) : w;
    var upto = g.t == null ? 1 : g.t;
    x1 = x0 + (x1 - x0) * upto;
    ctx.beginPath();
    var pen = false, lastY = null;
    for (var px = x0; px <= x1 + 0.5; px += 2) {
      var x = cam.wx(Math.min(px, x1)), y = g.f(x);
      if (!isFinite(y)) { pen = false; continue; }
      var py = cam.sy(y);
      if (py < -h || py > 2 * h || (lastY != null && Math.abs(py - lastY) > h)) { pen = false; lastY = py; continue; }
      if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
      lastY = py;
    }
    ctx.stroke();
    ctx.restore();
    if (g.label && upto >= 1) {
      var lx = g.labelX != null ? g.labelX : cam.wx(w * 0.78), ly = g.f(lx);
      if (isFinite(ly)) VM.bubble(ctx, g.label, cam.sx(lx), VM.clamp(cam.sy(ly) - 26, 30, h - 30), { color: g.color || C.hop2, size: 17 });
    }
  };
  PlaneScene.prototype.hopPoint = function (hp, t) {
    var cam = this.cam, x1 = cam.sx(hp.x1), y1 = cam.sy(hp.y1), x2 = cam.sx(hp.x2), y2 = cam.sy(hp.y2);
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    var nx = dy / len, ny = -dx / len;        // left normal: "up" for a rightward hop
    if (dx < 0 && Math.abs(dy) < 1) { nx = -nx; ny = -ny; }
    var hgt = Math.min(len * 0.38, 90) * (hp.flat ? 0.4 : 1);
    var b = 4 * hgt * t * (1 - t);
    return { x: VM.lerp(x1, x2, t) + nx * b, y: VM.lerp(y1, y2, t) + ny * b };
  };
  PlaneScene.prototype.drawHop = function (ctx, hp) {
    ctx.save(); ctx.strokeStyle = hp.color || C.hop; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    var end = hp.t == null ? 1 : hp.t;
    for (var i = 0; i <= 24; i++) { var p = this.hopPoint(hp, end * i / 24); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
    ctx.stroke();
    if (hp.label && end >= 1) {
      var m = this.hopPoint(hp, 0.5);
      ctx.font = VM.font(14, 750); ctx.fillStyle = hp.color || C.hop; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(hp.label, m.x, m.y - 4);
    }
    ctx.restore();
  };

  // ---------------------------------------------------------------- interaction
  PlaneScene.prototype.hit = function (px, py) {
    var cam = this.cam;
    for (var i = this.points.length - 1; i >= 0; i--) {
      var p = this.points[i];
      if (p.draggable && Math.hypot(cam.sx(p.x) - px, cam.sy(p.y) - py) < 26) return p;
    }
    return null;
  };
  PlaneScene.prototype.drag = function (p, px, py) {
    p.x = this.snap(this.cam.wx(px)); p.y = this.snap(this.cam.wy(py));
    if (this.onPointMove) this.onPointMove(p);
  };
  PlaneScene.prototype.tap = function (px, py) {
    if (this.onTapPoint) this.onTapPoint(this.snap(this.cam.wx(px)), this.snap(this.cam.wy(py)), px, py);
  };

  // ---------------------------------------------------------------- animation helpers
  PlaneScene.prototype.point = function (x, y, opts) {
    var p = Object.assign({ x: x, y: y }, opts || {});
    this.points.push(p); VM.requestDraw();
    return p;
  };
  PlaneScene.prototype.show = function (pts, dur, minSpan) {
    minSpan = minSpan || 8;
    var xs = pts.map(function (p) { return p[0]; }).concat([0]), ys = pts.map(function (p) { return p[1]; }).concat([0]);
    var x0 = Math.min.apply(null, xs) - 1, x1 = Math.max.apply(null, xs) + 1, y0 = Math.min.apply(null, ys) - 1, y1 = Math.max.apply(null, ys) + 1.6;
    if (x1 - x0 < minSpan) { var cx = (x0 + x1) / 2; x0 = cx - minSpan / 2; x1 = cx + minSpan / 2; }
    if (y1 - y0 < minSpan * 0.6) { var cy = (y0 + y1) / 2; y0 = cy - minSpan * 0.3; y1 = cy + minSpan * 0.3; }
    return this.cam.flyTo(x0, x1, y0, y1, dur == null ? 700 : dur, 0.86);
  };
  PlaneScene.prototype.placeFrog = function (x, y) {
    var f = this.frog;
    f.visible = true; f.arc = null; f.x = x; f.y = y; f.lift = 80;
    return VM.tween(300, function (k) { f.lift = 80 * (1 - k); }, VM.ease.out);
  };
  PlaneScene.prototype.hop = function (x1, y1, x2, y2, opts) {
    opts = opts || {};
    var f = this.frog, hp = { x1: x1, y1: y1, x2: x2, y2: y2, t: 0, label: opts.label, color: opts.color, flat: opts.flat };
    if (opts.keep !== false) this.hops.push(hp);
    f.visible = true; f.arc = hp; f.t = 0;
    if (x2 !== x1) f.facing = x2 > x1 ? 1 : -1;
    var dist = Math.hypot(x2 - x1, y2 - y1) * this.cam.s;
    return VM.tween(opts.dur || VM.clamp(240 + dist * 1.0, 280, 850), function (k) { hp.t = k; f.t = k; }).then(function () {
      f.arc = null; f.x = x2; f.y = y2; VM.requestDraw();
    });
  };
  /** Frog walks from where it is: along x first, then along y. */
  PlaneScene.prototype.walkTo = async function (x, y, opts) {
    opts = opts || {};
    var f = this.frog, sx = f.x, sy = f.y;
    var dx = VM.roundTo(x - sx, 6), dy = VM.roundTo(y - sy, 6);
    async function leg(axis, d) {
      if (d === 0) return;
      var n = Math.abs(d), unit = VM.isInt(d) && n <= 10, step = VM.sign(d);
      if (unit) {
        for (var i = 1; i <= n; i++) {
          var nx = axis === 'x' ? f.x + step : f.x, ny = axis === 'y' ? f.y + step : f.y;
          await this.hop(f.x, f.y, nx, ny, { label: String(i), dur: opts.dur || 300, color: axis === 'x' ? C.hop : C.cool || '#1c7ed6', flat: axis === 'y' });
        }
      } else {
        await this.hop(f.x, f.y, axis === 'x' ? x : f.x, axis === 'y' ? y : f.y, { label: (d > 0 ? '+' : '') + fmt(d), color: axis === 'x' ? C.hop : '#1c7ed6', flat: axis === 'y' });
      }
    }
    if (opts.say) await VM.say(dx === 0 ? 'Don’t move across.' : (dx > 0 ? 'Go ' + fmt(dx) + ' to the right' : 'Go ' + fmt(-dx) + ' to the left') + ' along x…', { fast: true, silent: !opts.say });
    await leg.call(this, 'x', dx);
    if (opts.say) await VM.say(dy === 0 ? 'Don’t move up or down.' : (dy > 0 ? '…then ' + fmt(dy) + ' up' : '…then ' + fmt(-dy) + ' down') + ' along y.', { fast: true });
    await leg.call(this, 'y', dy);
  };
  PlaneScene.prototype.riseY = async function (dur) {
    var self = this;
    this.showY = true; this.yAngle = 0; this.gridAlpha = 0;
    await VM.tween(dur || 1800, function (k) { self.yAngle = 90 * k; });
    await VM.tween(700, function (k) { self.gridAlpha = k; });
  };
  /** Animate a shape: mode 'move' (dx, dy), 'flipX' (over x-axis), 'flipY', 'turn' (half-turn). */
  PlaneScene.prototype.transform = function (poly, mode, dx, dy, dur) {
    var start = poly.pts.map(function (p) { return p.slice(); });
    return VM.tween(dur || 1300, function (k) {
      poly.pts = start.map(function (p) {
        if (mode === 'move') return [p[0] + dx * k, p[1] + dy * k];
        if (mode === 'flipX') return [p[0], p[1] * Math.cos(Math.PI * k)];
        if (mode === 'flipY') return [p[0] * Math.cos(Math.PI * k), p[1]];
        var a = Math.PI * k, c = Math.cos(a), s = Math.sin(a);
        return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
      });
    }).then(function () {
      poly.pts = poly.pts.map(function (p) { return [VM.roundTo(p[0], 6), VM.roundTo(p[1], 6)]; });
    });
  };
  VM.PlaneScene = PlaneScene;

  VM.quadrantOf = function (x, y) {
    if (x === 0 || y === 0) return 0;
    return x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3);
  };
  var QNAMES = ['on an axis', 'Quadrant 1 (top right)', 'Quadrant 2 (top left)', 'Quadrant 3 (bottom left)', 'Quadrant 4 (bottom right)'];

  // ================================================================ topic: Coordinates
  VM.topics.push({
    id: 'coords', world: '2d', title: 'Coordinates', icon: '✛',
    makeScene: function () { return new PlaneScene(); },
    explore: function (sc, panel) {
      var info = VM.h('div', { class: 'eq', text: 'Tap the grid to drop a point. Drag points to move them.' });
      var q = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false', text: 'Quadrants', onclick: function () {
        sc.quadrants = !sc.quadrants; q.setAttribute('aria-pressed', String(sc.quadrants)); VM.requestDraw(); } });
      var g = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', text: 'Guide lines', onclick: function () {
        sc.guides = !sc.guides; g.setAttribute('aria-pressed', String(sc.guides)); VM.requestDraw(); } });
      var walk = VM.h('button', { class: 'btn primary', type: 'button', text: 'Frog, walk there ▶', onclick: function () {
        var p = sc.points[sc.points.length - 1];
        if (!p) { info.textContent = 'Drop a point first.'; return; }
        VM.newRun();
        VM.guard(async function () {
          sc.hops = [];
          await sc.placeFrog(0, 0);
          await sc.walkTo(p.x, p.y);
          VM.speakNow(VM.pt(p.x, p.y) + ': ' + fmt(p.x) + ' across, ' + fmt(p.y) + ' up.');
        });
      } });
      var clr = VM.h('button', { class: 'btn', type: 'button', text: 'Clear', onclick: function () { sc.clear(); sc.frog.visible = false; info.textContent = 'Tap the grid to drop a point.'; } });
      panel.appendChild(VM.h('div', { class: 'row' }, walk, q, g, clr));
      panel.appendChild(VM.h('div', { class: 'row' }, info));
      function describe(p) {
        var qd = VM.quadrantOf(p.x, p.y);
        info.textContent = VM.pt(p.x, p.y) + ':  ' + fmt(Math.abs(p.x)) + (p.x < 0 ? ' left, ' : ' right, ') + fmt(Math.abs(p.y)) + (p.y < 0 ? ' down' : ' up') + '  —  ' + QNAMES[qd];
      }
      sc.onTapPoint = function (x, y) {
        if (sc.points.length >= 8) sc.points.shift();
        var p = sc.point(x, y, { draggable: true, color: VM.pick([C.result, C.hop, '#1c7ed6', C.good, '#c2255c']) });
        describe(p); VM.speakNow(VM.pt(x, y));
      };
      sc.onPointMove = describe;
    },
    chapters: [
      { title: 'A second number line', run: async function (sc) {
        sc.clear(); sc.showY = false; sc.gridAlpha = 0; sc.home(false);
        await VM.say('Here is our number line. It only goes left and right.');
        await VM.say('Now a second number line rises straight up through zero…');
        await sc.riseY(2200);
        await VM.say('The across line is called x. The up-and-down line is called y. Together they make a flat world called a plane.');
      } },
      { title: 'Finding a point', run: async function (sc) {
        sc.clear(); sc.home(false);
        await sc.placeFrog(0, 0);
        await VM.say('Every point has two numbers, like (3, 2). The first number says how far across. The second says how far up.');
        await sc.walkTo(3, 2, { say: true });
        sc.point(3, 2, { color: C.result });
        await VM.say('Here is (3, 2).');
        await VM.say('Negative numbers go the other way. Let’s find (−4, −2).');
        sc.hops = []; await sc.placeFrog(0, 0);
        await sc.walkTo(-4, -2, { say: true });
        sc.point(-4, -2, { color: '#1c7ed6' });
        await VM.say('Negative x is left. Negative y is down.');
      } },
      { title: 'Order matters', run: async function (sc) {
        sc.clear(); sc.home(false);
        sc.point(2, 5, { color: C.result }); sc.point(5, 2, { color: C.hop });
        await VM.say('(2, 5) and (5, 2) use the same numbers, but they are different places!');
        await VM.say('Always across first, then up. Like walking along the hallway before taking the elevator.');
      } },
      { title: 'Four quadrants', run: async function (sc) {
        sc.clear(); sc.home(false); sc.quadrants = true; VM.requestDraw();
        await VM.say('The two axes cut the plane into four parts called quadrants.');
        await VM.say('Quadrant 1 is top right: x and y are both positive. Then we go around counterclockwise: 2, 3, and 4.');
        sc.point(-3, 4, { color: C.result });
        await VM.say('(−3, 4) is in Quadrant 2: negative x, positive y.');
      } },
      { title: 'Between the grid lines', run: async function (sc) {
        sc.real = true; sc.clear(); sc.home(false);
        await sc.placeFrog(0, 0);
        await VM.say('Points don’t have to sit on grid lines. Here is (2.5, 1.5).');
        await sc.walkTo(2.5, 1.5);
        sc.point(2.5, 1.5);
        await sc.cam.flyTo(1, 4, 0.5, 2.6, 1400);
        await VM.say('Halfway between 2 and 3 across, and halfway between 1 and 2 up. Zoom in and there are always more points in between.');
      } }
    ],
    question: function (level, sc) {
      var real = sc.real;
      var R = function (n) { var v = VM.rint(-n, n); return (real && level >= 5) ? v + VM.pick([0, 0.5]) : v; };
      var x, y;
      if (level === 1) { x = VM.rint(1, 6); y = VM.rint(1, 5); }
      else { do { x = R(level >= 3 ? 9 : 6); y = R(level >= 3 ? 6 : 5); } while (x === 0 || y === 0); }
      var kind = level === 1 ? VM.pick(['plot', 'name']) :
        level === 2 ? VM.pick(['plot', 'name', 'plot']) :
        level === 3 ? VM.pick(['plot', 'name', 'quadrant']) :
        VM.pick(['treasure', 'plot', 'quadrant', 'name']);
      var setup = async function () { sc.clear(); sc.frog.visible = false; sc.quadrants = false; sc.home(false); };
      var explain = async function () { sc.hops = []; await sc.placeFrog(0, 0); await sc.walkTo(x, y, { say: true }); sc.point(x, y, { color: C.good, ring: true }); };
      if (kind === 'plot') {
        return { text: 'Tap the point ' + VM.pt(x, y), input: { type: 'tap' }, setup: setup,
          fromTap: function (px, py) { return [sc.snap(sc.cam.wx(px)), sc.snap(sc.cam.wy(py))]; },
          check: function (p) { return Math.abs(p[0] - x) < 0.26 && Math.abs(p[1] - y) < 0.26; },
          answerText: VM.pt(x, y), _answer: [x, y],
          after: function (p, ok) { sc.point(p[0], p[1], { color: ok ? C.good : C.bad }); },
          explain: explain };
      }
      if (kind === 'name') {
        var right = VM.pt(x, y), opts = [right];
        [VM.pt(y, x), VM.pt(-x, y), VM.pt(x, -y), VM.pt(-x, -y), VM.pt(x + 1, y)].forEach(function (o) { if (opts.indexOf(o) < 0 && opts.length < 4) opts.push(o); });
        opts = VM.shuffle(opts);
        return { text: 'What are the coordinates of this point?', input: { type: 'choice', options: opts },
          setup: async function () { await setup(); sc.point(x, y, { label: '?', color: C.result }); },
          check: function (i) { return opts[i] === right; }, answerText: right, explain: explain };
      }
      if (kind === 'quadrant') {
        var qd = VM.quadrantOf(x, y), qopts = [QNAMES[1], QNAMES[2], QNAMES[3], QNAMES[4]];
        return { text: 'Which quadrant is ' + VM.pt(x, y) + ' in?', input: { type: 'choice', options: qopts },
          setup: setup, check: function (i) { return i + 1 === qd; }, answerText: QNAMES[qd],
          explain: async function () { sc.quadrants = true; await explain(); } };
      }
      // treasure hunt
      return {
        text: 'A treasure is hidden on a grid point. Tap to dig! I’ll tell you which way to go.',
        input: { type: 'custom' },
        setup: setup,
        ask: async function (container) {
          var tries = 0, hint = VM.h('div', { class: 'prompt', text: 'Dig anywhere to start.' });
          container.appendChild(hint);
          while (tries < 6) {
            var t = await VM.askTap();
            var gx = Math.round(sc.cam.wx(t.px)), gy = Math.round(sc.cam.wy(t.py));
            tries++;
            if (gx === x && gy === y) { sc.point(gx, gy, { label: '💎 ' + VM.pt(gx, gy), color: C.good, ring: true }); return true; }
            sc.point(gx, gy, { label: VM.pt(gx, gy), color: C.muted, r: 6, guides: false });
            var dx = x - gx, dy = y - gy, parts = [];
            if (dx) parts.push(fmt(Math.abs(dx)) + (dx > 0 ? ' right' : ' left'));
            if (dy) parts.push(fmt(Math.abs(dy)) + (dy > 0 ? ' up' : ' down'));
            hint.textContent = 'Not here. From ' + VM.pt(gx, gy) + ' go ' + parts.join(' and ') + '.  (' + (6 - tries) + ' digs left)';
            VM.speakNow('Go ' + parts.join(' and '));
          }
          return false;
        },
        check: function (found) { return found; }, answerText: VM.pt(x, y), _answer: [x, y],
        explain: async function () { sc.point(x, y, { label: '💎 ' + VM.pt(x, y), color: C.good, ring: true }); await VM.say('The treasure was at ' + VM.pt(x, y) + '.'); }
      };
    }
  });

  // ================================================================ topic: Moves & Mirrors
  var HOUSE = [[1, 1], [4, 1], [4, 3], [2.5, 5], [1, 3]];
  VM.topics.push({
    id: 'moves', world: '2d', title: 'Sliding & Reflections', icon: '⇆',
    makeScene: function () { return new PlaneScene({ home: [-9, 9, -7, 7] }); },
    explore: function (sc, panel) {
      var shape = { pts: HOUSE.map(function (p) { return p.slice(); }), tip: 3 };
      sc.polys.push(shape);
      var busy = false, info = VM.h('div', { class: 'eq', text: 'The dot marks the roof tip. Watch its coordinates change.' });
      var preview = { pts: [], dashed: true, alpha: 0.5, fill: 'rgba(240,140,0,0.08)', stroke: C.hop };
      function showPreview() {
        if (busy) return;
        var dx = DX.get(), dy = DY.get(), tip = shape.pts[3];
        preview.pts = shape.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; });
        sc.polys = (dx || dy) ? [preview, shape] : [shape];
        sc.arrows = (dx || dy) ? [{ x1: tip[0], y1: tip[1], x2: tip[0] + dx, y2: tip[1] + dy, dashed: true, label: 'slide (' + fmt(dx) + ', ' + fmt(dy) + ')' }] : [];
        VM.requestDraw();
      }
      var DX = VM.slider({ name: 'x: right (+) or left (−)', value: 3, min: -10, max: 10, dec: function () { return sc.real; }, onInput: showPreview });
      var DY = VM.slider({ name: 'y: up (+) or down (−)', value: -2, min: -10, max: 10, dec: function () { return sc.real; }, onInput: showPreview });
      function act(mode) {
        if (busy) return;
        busy = true; VM.newRun();
        var before = shape.pts[3].slice();
        VM.guard(async function () {
          var ghost = { pts: shape.pts.map(function (p) { return p.slice(); }), dashed: true, alpha: 0.35, fill: 'rgba(0,0,0,0.03)', stroke: C.muted };
          sc.polys = [ghost, shape]; sc.arrows = [];
          if (mode === 'move') {
            var dx = DX.get(), dy = DY.get();
            sc.arrows.push({ x1: before[0], y1: before[1], x2: before[0] + dx, y2: before[1] + dy, label: 'slide (' + fmt(dx) + ', ' + fmt(dy) + ')' });
            await sc.transform(shape, 'move', dx, dy);
          } else await sc.transform(shape, mode, 0, 0);
          var a = shape.pts[3];
          var why = { move: 'add the slide to each number', flipX: 'y changes sign, x stays', flipY: 'x changes sign, y stays', turn: 'both numbers change sign' }[mode];
          info.textContent = 'Tip: ' + VM.pt(before[0], before[1]) + ' → ' + VM.pt(a[0], a[1]) + '   (' + why + ')';
          VM.speakNow(VM.pt(before[0], before[1]) + ' becomes ' + VM.pt(a[0], a[1]));
        }).then(function () { busy = false; });
      }
      panel.appendChild(VM.h('div', { class: 'row' }, DX.el, DY.el,
        VM.h('button', { class: 'btn primary', type: 'button', text: 'Slide ▶', onclick: function () { act('move'); } })));
      panel.appendChild(VM.h('div', { class: 'row' },
        VM.h('button', { class: 'btn', type: 'button', text: 'Reflect over the x-axis ↕', onclick: function () { act('flipX'); } }),
        VM.h('button', { class: 'btn', type: 'button', text: 'Reflect over the y-axis ↔', onclick: function () { act('flipY'); } }),
        VM.h('button', { class: 'btn', type: 'button', text: 'Half turn around 0 ↻', onclick: function () { act('turn'); } }),
        VM.h('button', { class: 'btn', type: 'button', text: 'Reset', onclick: function () { VM.newRun(); busy = false; shape.pts = HOUSE.map(function (p) { return p.slice(); }); sc.polys = [shape]; sc.arrows = []; showPreview(); } })));
      panel.appendChild(VM.h('div', { class: 'row' }, info));
      showPreview();
    },
    chapters: [
      { title: 'Sliding is adding', run: async function (sc) {
        sc.clear(); sc.home(false);
        var p = sc.point(2, 3);
        await VM.say('Here is the point (2, 3). Let’s slide it 4 to the right and 1 down.');
        sc.arrows.push({ x1: 2, y1: 3, x2: 6, y2: 2, t: 0, label: 'slide (4, −1)' });
        var arw = sc.arrows[0];
        await VM.tween(1200, function (k) { arw.t = k; p.x = 2 + 4 * k; p.y = 3 - k; });
        p.x = 6; p.y = 2;
        await VM.say('It lands on (6, 2). Add 4 to x: 2 + 4 = 6. Add −1 to y: 3 + (−1) = 2. Sliding is adding!');
      } },
      { title: 'Reflect over the x-axis', run: async function (sc) {
        sc.clear(); sc.home(false);
        var shape = { pts: HOUSE.map(function (p) { return p.slice(); }), tip: 3 };
        sc.polys = [{ pts: HOUSE.map(function (p) { return p.slice(); }), dashed: true, alpha: 0.35, stroke: C.muted, fill: 'rgba(0,0,0,0.03)' }, shape];
        await VM.say('A reflection is a mirror image. The x-axis is the mirror: watch the house reflect over it.');
        await sc.transform(shape, 'flipX', 0, 0, 1800);
        await VM.say('The tip went from (2.5, 5) to (2.5, −5). x stays the same, y changes sign.');
      } },
      { title: 'Reflect over the y-axis', run: async function (sc) {
        sc.clear(); sc.home(false);
        var shape = { pts: HOUSE.map(function (p) { return p.slice(); }), tip: 3 };
        sc.polys = [{ pts: HOUSE.map(function (p) { return p.slice(); }), dashed: true, alpha: 0.35, stroke: C.muted, fill: 'rgba(0,0,0,0.03)' }, shape];
        await VM.say('Now reflect over the y-axis.');
        await sc.transform(shape, 'flipY', 0, 0, 1800);
        await VM.say('(2.5, 5) became (−2.5, 5). This time x changes sign. It’s the number-line opposite, in 2D!');
      } },
      { title: 'Half turn around zero', run: async function (sc) {
        sc.clear(); sc.home(false);
        var shape = { pts: HOUSE.map(function (p) { return p.slice(); }), tip: 3 };
        sc.polys = [{ pts: HOUSE.map(function (p) { return p.slice(); }), dashed: true, alpha: 0.35, stroke: C.muted, fill: 'rgba(0,0,0,0.03)' }, shape];
        await VM.say('Spin the house half a turn around zero…');
        await sc.transform(shape, 'turn', 0, 0, 2200);
        await VM.say('Both numbers changed sign: (2.5, 5) became (−2.5, −5). Remember multiplying by −1 turned the frog around? This is the same idea in two directions at once.');
      } }
    ],
    question: function (level, sc) {
      var x = VM.pickNonZero(-5, 5), y = VM.pickNonZero(-4, 4);
      var kind = level <= 2 ? 'move' : VM.pick(['move', 'flipX', 'flipY', level >= 4 ? 'turn' : 'flipX']);
      var dx = VM.pickNonZero(-4, 4), dy = level === 1 ? 0 : VM.rint(-4, 4);
      var tx, ty, text, kidWhy;
      if (kind === 'move') { tx = x + dx; ty = y + dy; text = 'Slide ' + VM.pt(x, y) + ' by (' + fmt(dx) + ', ' + fmt(dy) + '). Tap where it lands.'; }
      else if (kind === 'flipX') { tx = x; ty = -y; text = 'Reflect ' + VM.pt(x, y) + ' over the x-axis. Tap where it lands.'; }
      else if (kind === 'flipY') { tx = -x; ty = y; text = 'Reflect ' + VM.pt(x, y) + ' over the y-axis. Tap where it lands.'; }
      else { tx = -x; ty = -y; text = 'Give ' + VM.pt(x, y) + ' a half turn around 0. Tap where it lands.'; }
      return {
        text: text, input: { type: 'tap' },
        setup: async function () { sc.clear(); sc.home(false); sc.point(x, y, { color: C.ink }); },
        fromTap: function (px, py) { return [Math.round(sc.cam.wx(px)), Math.round(sc.cam.wy(py))]; },
        check: function (p) { return p[0] === tx && p[1] === ty; }, answerText: VM.pt(tx, ty), _answer: [tx, ty],
        after: function (p, ok) { sc.point(p[0], p[1], { color: ok ? C.good : C.bad }); },
        explain: async function () {
          var shape = { pts: [[x, y]], tip: 0, tipLabel: false };
          sc.polys = [shape];
          if (kind === 'move') sc.arrows.push({ x1: x, y1: y, x2: tx, y2: ty, label: '(' + fmt(dx) + ', ' + fmt(dy) + ')' });
          await sc.transform(shape, kind, dx, dy, 1200);
          sc.point(tx, ty, { color: C.good, ring: true });
          await VM.say(VM.pt(x, y) + ' lands on ' + VM.pt(tx, ty) + '.');
        }
      };
    }
  });
})();
