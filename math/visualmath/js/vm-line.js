/* Visual Math — World 1: the number line.
 * LineScene draws a zoomable number line with hops, markers, spans and the
 * frog, and knows how to animate + − × ÷. Four topics use it:
 * Hops, Times & Share, Below Zero, Zoom In.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt, fmtP = VM.fmtP;
  VM.topics = VM.topics || [];

  // ================================================================ scene
  function LineScene(opts) {
    opts = opts || {};
    this.cam = new VM.Camera1D();
    this.real = !!(opts.forceReal || VM.settings.real);
    this.fractions = false;
    this.tint = !!opts.tint;
    this.homeRange = opts.home || [-10, 10];
    this.hops = []; this.markers = []; this.spans = []; this.bubbles = [];
    this.frog = { v: 0, lift: 0, facing: 1, visible: false, arc: null, t: 0, squash: 1, mirror: 1 };
    this.mirror = 1;           // hops/markers are drawn at v * mirror (turn-around animation)
    this.onTapValue = null;
    this.onMarkerMove = null;
    this.showReadout = !!opts.readout;
    this.home(false);
  }
  LineScene.prototype.y0 = function () {
    var h = VM.stage.h;
    return Math.round(VM.clamp(h * 0.66, Math.min(150, h - 60), h - 70));
  };
  LineScene.prototype.home = function (animate) {
    if (animate) return this.cam.flyTo(this.homeRange[0], this.homeRange[1], 600, 0.9);
    this.cam.fit(this.homeRange[0], this.homeRange[1], 0.9);
  };
  LineScene.prototype.onResize = function () { if (!this._fitted) { this.home(false); this._fitted = true; } };
  LineScene.prototype.clear = function () {
    this.hops = []; this.markers = []; this.spans = []; this.bubbles = [];
    this.mirror = 1; this.frog.arc = null; this.frog.mirror = 1;
    VM.requestDraw();
  };
  LineScene.prototype.ticks = function () {
    return VM.ticks(this.cam.lo(), this.cam.hi(), this.cam.s, { integerOnly: !this.real });
  };
  /** Snap a value to what a finger can reasonably pick at this zoom. */
  LineScene.prototype.snap = function (v) {
    if (!this.real) return Math.round(v);
    var t = this.ticks(), step = t.step;
    if (step * this.cam.s < 14) step *= 10;
    return VM.roundTo(Math.round(v / step) * step, Math.max(0, -Math.round(Math.log10(step))));
  };
  LineScene.prototype.onView = function () {
    if (!this.showReadout) return;
    var t = this.ticks();
    if (!this.real) VM.readout('Integers only');
    else VM.readout('Smallest ticks: ' + VM.tickName(t.step));
  };

  // ---------------------------------------------------------------- drawing
  LineScene.prototype.draw = function (ctx, w, h) {
    var cam = this.cam, y0 = this.y0(), self = this, m = this.mirror;
    // warm/cold sides
    if (this.tint) {
      var x0 = VM.clamp(cam.x(0), 0, w);
      ctx.fillStyle = 'rgba(28,100,196,0.07)'; ctx.fillRect(0, 0, x0, h);
      ctx.fillStyle = 'rgba(232,89,12,0.06)'; ctx.fillRect(x0, 0, w - x0, h);
      ctx.font = VM.font(15, 700); ctx.textBaseline = 'alphabetic';
      if (x0 > 120) { ctx.fillStyle = C.neg; ctx.textAlign = 'left'; ctx.fillText(w < 600 ? '← colder' : '← colder: negative numbers', 14, h - 18); }
      if (w - x0 > 120) { ctx.fillStyle = C.pos; ctx.textAlign = 'right'; ctx.fillText(w < 600 ? 'warmer →' : 'warmer: positive numbers →', w - 70, h - 18); }
    }
    // spans (below the line)
    this.spans.forEach(function (sp) {
      var xa = cam.x(sp.a * m), xb = cam.x(VM.lerp(sp.a, sp.b, sp.t == null ? 1 : sp.t) * m);
      var y = y0 + 58 + (sp.lane || 0) * 30;
      ctx.strokeStyle = sp.color || C.hop2; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y); ctx.stroke();
      ctx.lineWidth = 2.5;
      [xa, xb].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke(); });
      if (sp.label && (sp.t == null || sp.t >= 1)) VM.bubble(ctx, sp.label, (xa + xb) / 2, y + 22, { color: sp.color || C.hop2, size: 16 });
    });
    // the line
    ctx.strokeStyle = C.axis; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, y0); ctx.lineTo(w - 6, y0); ctx.stroke();
    VM.arrowHead(ctx, w - 4, y0, 0, 14, C.axis); VM.arrowHead(ctx, 4, y0, Math.PI, 14, C.axis);
    // ticks
    var t = this.ticks();
    var kTop = t.kMin + 3;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    t.list.forEach(function (tk) {
      var x = cam.x(tk.v);
      if (x < 4 || x > w - 4) return;
      var rank = Math.min(tk.k, kTop) - t.kMin;           // 0..3
      var whole = tk.k >= 0;
      var len = 5 + rank * 4 + (whole ? 3 : 0);
      ctx.strokeStyle = whole ? C.axis : '#8c93a3';
      ctx.lineWidth = whole ? 2.5 : 1.5;
      ctx.beginPath(); ctx.moveTo(x, y0 - len); ctx.lineTo(x, y0 + len); ctx.stroke();
      if (tk.label) {
        var big = whole || rank >= 2;
        ctx.font = VM.font(big ? 18 : 15, tk.v === 0 ? 800 : (big ? 650 : 550));
        ctx.fillStyle = tk.v < 0 ? C.neg : (tk.v > 0 ? (self.tint ? C.pos : C.ink) : C.ink);
        ctx.fillText(fmt(tk.v, t.labelDec), x, y0 + 18);
      }
    });
    // fractions overlay
    if (this.fractions && this.real) this.drawFractions(ctx, y0, w);
    if (this.fracLayer && this.real) this.drawFractionLayer(ctx, y0, w, h);
    // whole-number gaps
    if (!this.real && cam.s > w * 0.3) {
      var a = Math.floor(cam.lo()), b;
      for (; a < cam.hi(); a++) {
        b = a + 1;
        var xa = cam.x(a), xb = cam.x(b);
        if (xb - xa > 220 && xb > 0 && xa < w) {
          var mid = VM.clamp((Math.max(xa, 0) + Math.min(xb, w)) / 2, 150, w - 150);
          VM.bubble(ctx, 'No integers live between ' + fmt(a) + ' and ' + fmt(b), mid, y0 - 70, { size: 16, color: C.muted, border: '#d0c8b8' });
        }
      }
    }
    // hops
    var maxH = Math.max(24, y0 - 92);
    this.hops.forEach(function (hp) {
      var xa = cam.x(hp.a * m), xb = cam.x(hp.b * m);
      var hh = VM.clamp(Math.abs(xb - xa) * 0.42, 12, maxH) * (hp.lane ? 0.6 : 1);
      VM.drawArc(ctx, xa, xb, y0, hh, hp.t, hp.color || C.hop, hp.width || 3.5, hp.dashed);
      if (hp.label != null && hp.t >= 1) {
        var small = Math.abs(xb - xa) < 46;
        ctx.font = VM.font(small ? 14 : 17, 750);
        ctx.fillStyle = hp.color || C.hop;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(hp.label, (xa + xb) / 2, y0 - hh - 4);
      }
    });
    // markers (labels move up out of the frog's way)
    var fr = this.frog, frogX = (fr.visible && !fr.arc) ? cam.x(fr.v * (fr.noMirror ? 1 : m)) : null;
    this.markers.forEach(function (mk) {
      var x = cam.x(mk.v * (mk.noMirror ? 1 : m));
      if (x < -40 || x > w + 40) return;
      if (mk.ring) VM.dot(ctx, x, y0, 13, 'rgba(255,255,255,0.6)', mk.color || C.result);
      VM.dot(ctx, x, y0, mk.r || 8, mk.color || C.result, '#fff');
      var high = mk.high || 34;
      if (frogX != null && Math.abs(frogX - x) < 30 && high < 74) high = 74;
      if (mk.label) VM.bubble(ctx, mk.label, x, mk.below ? y0 + 64 : y0 - high, { color: mk.color || C.result, size: mk.size || 17 });
    });
    // bubbles (free notes)
    this.bubbles.forEach(function (b) {
      VM.bubble(ctx, b.text, b.x != null ? b.x : cam.x(b.v), b.y != null ? b.y : y0 - (b.dy || 120), { color: b.color || C.ink, size: b.size || 18 });
    });
    // frog
    var f = this.frog;
    if (f.visible) {
      var fx, fy;
      if (f.arc) {
        var xa2 = cam.x(f.arc.a * m), xb2 = cam.x(f.arc.b * m);
        var hh2 = VM.clamp(Math.abs(xb2 - xa2) * 0.42, 12, maxH) * (f.arc.lane ? 0.6 : 1);
        var p = VM.arcPoint(xa2, xb2, y0, hh2, f.t);
        fx = p.x; fy = p.y;
      } else { fx = cam.x(f.v * (f.noMirror ? 1 : m)); fy = y0 - f.lift; }
      VM.drawFrog(ctx, fx, fy - 2, 40, f.facing * (f.mirror || 1), { squash: f.squash });
    }
  };
  LineScene.prototype.drawFractions = function (ctx, y0, w) {
    var cam = this.cam;
    var defs = [
      { d: 2, color: C.half, names: { 1: '½' }, dy: 0 },
      { d: 3, color: C.third, names: { 1: '⅓', 2: '⅔' }, dy: 26 },
      { d: 4, color: C.quarter, names: { 1: '¼', 3: '¾' }, dy: 52 }
    ];
    var lo = cam.lo(), hi = cam.hi();
    defs.forEach(function (def) {
      if (cam.s / def.d < 30) return;
      var i0 = Math.ceil(lo * def.d), i1 = Math.floor(hi * def.d);
      for (var i = i0; i <= i1; i++) {
        var j = ((i % def.d) + def.d) % def.d;
        if (j === 0 || !def.names[j]) continue;       // skip whole numbers and 2/4 (= 1/2)
        var v = i / def.d, x = cam.x(v), y = y0 - 22 - def.dy;
        ctx.strokeStyle = def.color; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y0); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        VM.dot(ctx, x, y0, 5, def.color);
        ctx.font = VM.font(18, 800); ctx.fillStyle = def.color; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        var whole = Math.trunc(v), lab = (whole !== 0 ? (v < 0 ? '−' + Math.abs(whole) : whole) : (v < 0 ? '−' : '')) + def.names[v < 0 ? def.d - j : j];
        ctx.fillText(lab, x, y);
      }
    });
  };

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  VM.gcd = gcd;
  /** Draw a fraction (mixed number when bigger than 1) centred at x, top at y. Returns its width. */
  function drawFrac(ctx, p, q, x, y, color, measureOnly) {
    var neg = p < 0, whole = Math.floor(Math.abs(p) / q), num = Math.abs(p) - whole * q;
    var lead = (neg ? '−' : '') + (whole ? String(whole) : '');
    ctx.font = VM.font(18, 750);
    var lw = lead ? ctx.measureText(lead).width + 2 : 0;
    ctx.font = VM.font(14, 750);
    var fw = Math.max(ctx.measureText(String(num)).width, ctx.measureText(String(q)).width) + 4;
    var w = lw + fw;
    if (measureOnly) return w;
    var x0 = x - w / 2;
    ctx.fillStyle = color; ctx.textBaseline = 'middle';
    if (lead) { ctx.font = VM.font(18, 750); ctx.textAlign = 'left'; ctx.fillText(lead, x0, y + 17); }
    ctx.font = VM.font(14, 750); ctx.textAlign = 'center';
    var fx = x0 + lw + fw / 2;
    ctx.fillText(String(num), fx, y + 8);
    ctx.fillRect(fx - fw / 2 + 1, y + 16, fw - 2, 2);
    ctx.fillText(String(q), fx, y + 27);
    return w;
  }
  VM.drawFrac = drawFrac;
  /**
   * Fractions under the decimals: simplest fractions first (halves, thirds,
   * quarters…), each placed only where it has room, so zooming in reveals more.
   */
  LineScene.prototype.drawFractionLayer = function (ctx, y0, w, h) {
    var cam = this.cam, lo = cam.lo(), hi = cam.hi(), s = cam.s;
    var top = y0 + 44, rowH = 40;
    var rows = Math.max(0, Math.min(2, Math.floor((h - top - 8) / rowH)));
    if (!rows) return;
    var placed = [];
    for (var r = 0; r < rows; r++) placed.push([]);
    var color = '#2f7d32';
    ctx.font = VM.font(13, 700); ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('fractions', 8, top - 2);
    // denominators up to 12: the fractions she meets (halves … twelfths); more appear as you zoom in
    for (var q = 2; q <= 12; q++) {
      if (s / q < 30) break;
      var p0 = Math.ceil(lo * q), p1 = Math.floor(hi * q);
      if (p1 - p0 > 300) continue;
      for (var p = p0; p <= p1; p++) {
        if (gcd(p, q) !== 1) continue;
        var x = cam.x(p / q);
        if (x < 70 || x > w - 70) continue;
        var fw = drawFrac(ctx, p, q, x, 0, color, true) + 10;
        for (var row = 0; row < rows; row++) {
          var free = placed[row].every(function (iv) { return x + fw / 2 < iv[0] || x - fw / 2 > iv[1]; });
          if (!free) continue;
          placed[row].push([x - fw / 2, x + fw / 2]);
          var ty = top + row * rowH;
          ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.setLineDash([2, 3]); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x, y0 + 6); ctx.lineTo(x, ty); ctx.stroke(); ctx.restore();
          VM.dot(ctx, x, y0, 3.5, color);
          drawFrac(ctx, p, q, x, ty, color);
          break;
        }
      }
    }
  };
  /** Closest simple fraction to v (denominator ≤ maxQ) within tol, or null. */
  VM.nearFraction = function (v, tol, maxQ) {
    maxQ = maxQ || 12;
    for (var q = 2; q <= maxQ; q++) {
      var p = Math.round(v * q);
      if (Math.abs(p / q - v) <= tol && gcd(p, q) === 1) return { p: p, q: q };
    }
    return null;
  };
  VM.fracText = function (p, q) {
    var neg = p < 0, whole = Math.floor(Math.abs(p) / q), num = Math.abs(p) - whole * q;
    return (neg ? '−' : '') + (whole ? whole + ' and ' : '') + num + '/' + q;
  };

  // ---------------------------------------------------------------- interaction
  LineScene.prototype.hit = function (px, py) {
    var y0 = this.y0(), cam = this.cam;
    for (var i = this.markers.length - 1; i >= 0; i--) {
      var mk = this.markers[i];
      if (mk.draggable && Math.abs(cam.x(mk.v) - px) < 26 && Math.abs(py - y0) < 40) return mk;
    }
    return null;
  };
  LineScene.prototype.drag = function (mk, px) {
    mk.v = this.snap(this.cam.v(px));
    if (this.onMarkerMove) this.onMarkerMove(mk);
  };
  LineScene.prototype.tap = function (px, py) {
    if (this.onTapValue) this.onTapValue(this.snap(this.cam.v(px)), px, py);
  };

  // ---------------------------------------------------------------- animation helpers
  LineScene.prototype.marker = function (v, opts) {
    var mk = Object.assign({ v: v }, opts || {});
    this.markers.push(mk); VM.requestDraw();
    return mk;
  };
  LineScene.prototype.span = function (a, b, opts) {
    var sp = Object.assign({ a: a, b: b, t: 1 }, opts || {});
    this.spans.push(sp); VM.requestDraw();
    return sp;
  };
  LineScene.prototype.growSpan = function (a, b, opts, dur) {
    var sp = this.span(a, b, Object.assign({}, opts, { t: 0 }));
    return VM.tween(dur || 500, function (k) { sp.t = k; }).then(function () { return sp; });
  };
  LineScene.prototype.show = function (values, dur, minSpan) {
    var r = rangeFor(values, minSpan || 10);
    if (VM.instant) {
      // live slider redraws: keep the view still unless something would fall off screen
      var lo = this.cam.lo(), hi = this.cam.hi(), pad = (hi - lo) * 0.06;
      var fits = values.every(function (v) { return v > lo + pad && v < hi - pad; });
      if (fits && (hi - lo) < (r[1] - r[0]) * 4) return Promise.resolve();
    }
    return this.cam.flyTo(r[0], r[1], dur == null ? 700 : dur, 0.86);
  };
  LineScene.prototype.placeFrog = function (v, facing) {
    var f = this.frog;
    f.visible = true; f.arc = null; f.v = v; f.facing = facing || f.facing || 1; f.mirror = 1;
    f.lift = 90;
    return VM.tween(320, function (k) { f.lift = 90 * (1 - k); }, VM.ease.out).then(function () { return squash(f); });
  };
  function squash(f) {
    return VM.tween(160, function (k) { f.squash = 1 - 0.18 * Math.sin(Math.PI * k); }, VM.ease.lin);
  }
  /** Frog hops from a to b along an arc, leaving the arc drawn. */
  LineScene.prototype.hop = function (a, b, opts) {
    opts = opts || {};
    var f = this.frog, arc = { a: a, b: b, t: 0, label: opts.label, color: opts.color, dashed: opts.dashed, lane: opts.lane };
    if (opts.keep !== false) this.hops.push(arc);
    if (!opts.noFrog) f.visible = true;
    if (opts.facing) f.facing = opts.facing;
    if (!opts.noFrog) { f.arc = arc; f.t = 0; }
    var dur = opts.dur || VM.clamp(260 + Math.abs(this.cam.x(b) - this.cam.x(a)) * 1.1, 300, 900);
    return VM.tween(dur, function (k) { arc.t = k; f.t = k; }, VM.ease.inOut).then(function () {
      if (!opts.noFrog) { f.arc = null; f.v = b; }
      VM.requestDraw();
      return opts.noFrog ? null : squash(f);
    });
  };
  /** Animate everything (hops, markers, frog) turning around through zero. */
  LineScene.prototype.turnAround = function (dur) {
    var self = this, f = this.frog;
    return VM.tween(dur || 1300, function (k) {
      self.mirror = Math.cos(Math.PI * k);
      f.mirror = self.mirror < 0 ? -1 : 1;
    });
  };
  /** Bake the mirror into the objects so later steps start from a clean state. */
  LineScene.prototype.bakeMirror = function () {
    var m = this.mirror;
    if (m === 1) return;
    this.hops.forEach(function (h) { h.a *= m; h.b *= m; });
    this.markers.forEach(function (mk) { if (!mk.noMirror) mk.v *= m; });
    this.spans.forEach(function (s) { s.a *= m; s.b *= m; });
    this.frog.v *= m; this.frog.facing *= this.frog.mirror; this.frog.mirror = 1;
    this.mirror = 1;
  };

  /** A range covering the values with a little air, always at least minSpan wide. */
  function rangeFor(values, minSpan) {
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    var span = hi - lo;
    if (lo > 0 && lo < span * 0.8 + 3) lo = 0;            // keep zero in view when it's close
    if (hi < 0 && -hi < span * 0.8 + 3) hi = 0;
    span = hi - lo;
    var pad = Math.max(span * 0.1, minSpan >= 1 ? 1 : minSpan * 0.1);
    lo -= pad; hi += pad;
    if (hi - lo < minSpan) { var c = (lo + hi) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
    return [lo, hi];
  }
  VM.rangeFor = rangeFor;

  // ---------------------------------------------------------------- the four operations
  var OPS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  VM.OPS = OPS;
  VM.eqText = function (a, op, b) { return fmt(a) + ' ' + OPS[op] + ' ' + fmtP(b); };

  /** Result of a ÷ b as shown to the child. */
  VM.divide = function (a, b, real) {
    if (b === 0) return { undef: true, text: 'undefined' };
    var q = a / b;
    if (real || !VM.isInt(a) || !VM.isInt(b)) {
      var exact = Math.abs(VM.roundTo(q, 3) - q) < 1e-9;
      return { q: q, text: exact ? fmt(q) : fmt(VM.roundTo(q, 3)) + '…', exact: exact };
    }
    var n = Math.trunc(q), r = VM.roundTo(a - n * b, 6);
    return { q: n, r: r, text: r === 0 ? fmt(n) : fmt(n) + ' R ' + fmt(r), exact: r === 0 };
  };

  /**
   * Animate a op b on the scene. opts.narrate: talk through it.
   * Returns the numeric result (or the divide() object for ÷).
   */
  LineScene.prototype.operate = async function (a, op, b, opts) {
    opts = opts || {};
    var run = VM.runId, self = this, say = opts.narrate ? VM.say : function () { return Promise.resolve(); };
    this.clear(); this.frog.visible = false; this.frog.mirror = 1;
    if (op === '+' || op === '-') return this.animAddSub(a, op, b, say, run);
    if (op === '*') return this.animMul(a, b, say, run);
    return this.animDiv(a, b, say, run);
  };

  LineScene.prototype.animAddSub = async function (a, op, b, say, run) {
    var delta = op === '+' ? b : -b, res = VM.roundTo(a + delta, 6);
    var facing = op === '+' ? 1 : -1;
    await this.show([a, res]);
    this.marker(a, { label: 'start ' + fmt(a), color: C.ink, r: 6 });
    await this.placeFrog(a, facing);
    await say('Start at ' + fmt(a) + '.', { fast: true });
    var backwards = b < 0;
    if (op === '+') await say(backwards ? 'Adding a negative: the frog faces right but hops backwards!' : 'Adding means hopping to the right.');
    else await say(backwards ? 'Taking away a negative: the frog faces left, then hops backwards, to the right!' : 'Taking away means turning around and hopping left.');
    var dir = VM.sign(delta), n = Math.abs(b);
    if (VM.isInt(b) && n >= 1 && n <= 12 && this.cam.s * 1 >= 18) {
      var pos = a, dur = VM.clamp(2600 / n, 230, 430);
      for (var i = 1; i <= n; i++) {
        await this.hop(pos, pos + dir, { label: String(i), dur: dur });
        pos += dir;
      }
    } else if (n !== 0) {
      await this.hop(a, res, { label: (delta >= 0 ? '+' : '−') + fmt(Math.abs(delta)) });
    }
    await this.growSpan(a, res, { label: (delta >= 0 ? '+' : '−') + fmt(Math.abs(delta)), color: C.hop2 });
    this.marker(res, { label: '= ' + fmt(res), ring: true, high: 74 });
    await say(VM.eqText(a, op, b) + ' = ' + fmt(res));
    return res;
  };

  LineScene.prototype.animMul = async function (a, b, say, run) {
    var res = VM.roundTo(a * b, 6), count = Math.abs(a);
    var full = Math.floor(count + 1e-9), part = VM.roundTo(count - full, 6);
    await this.show(a < 0 ? [0, res, -res] : [0, res, b]);
    this.marker(0, { label: 'start 0', color: C.ink, r: 6 });
    await this.placeFrog(0, b < 0 ? -1 : 1);
    if (a === 0) { await say('Zero hops: the frog never leaves 0. ' + VM.eqText(a, '*', b) + ' = 0'); this.marker(0, { label: '= 0', ring: true, high: 74 }); return 0; }
    if (b === 0) {
      await say(fmt(count) + ' hops of size 0... the frog jumps up and down in place!');
      for (var z = 0; z < Math.min(full, 6); z++) { await bounce(this.frog); }
      this.marker(0, { label: '= 0', ring: true, high: 74 });
      await say(VM.eqText(a, '*', b) + ' = 0');
      return 0;
    }
    await say(fmt(a) + ' × ' + fmtP(b) + ' means ' + fmt(count) + ' hops of ' + fmt(b) + (a < 0 ? ', then turn around' : '') + '.');
    var pos = 0, many = full > 25;
    if (many) {
      await this.hop(0, VM.roundTo(full * b, 6), { label: fmt(full) + ' hops of ' + fmt(b) });
      pos = VM.roundTo(full * b, 6);
    } else {
      var dur = VM.clamp(3200 / Math.max(full, 1), 260, 650);
      for (var i = 1; i <= full; i++) {
        await this.hop(pos, VM.roundTo(pos + b, 6), { label: String(i), dur: dur });
        pos = VM.roundTo(pos + b, 6);
      }
    }
    if (part > 0) {
      var end = VM.roundTo(pos + part * b, 6);
      await this.hop(pos, end, { label: fmt(part) + ' hop', color: C.hop2, dashed: true });
      pos = end;
    }
    if (a < 0) {
      this.marker(pos, { label: fmt(pos), color: C.muted, r: 5 });
      await say('The count is negative, so turn the whole thing around through zero!');
      await this.turnAround(1300);
      this.bakeMirror();
      pos = -pos;
    }
    this.marker(res, { label: '= ' + fmt(res), ring: true, high: 74 });
    await say(VM.eqText(a, '*', b) + ' = ' + fmt(res));
    return res;
  };

  LineScene.prototype.animDiv = async function (a, b, say, run) {
    var d = VM.divide(a, b, this.real);
    if (d.undef) {
      await this.show([0, a]);
      this.marker(a, { label: 'goal ' + fmt(a), color: C.ink, ring: true });
      await this.placeFrog(0, 1);
      await say('How many hops of size 0 does it take to reach ' + fmt(a) + '?');
      for (var z = 1; z <= 5; z++) { this.bubbles = [{ v: 0, text: String(z), dy: 100, color: C.hop }]; await bounce(this.frog); }
      this.bubbles = [];
      await say(a === 0 ? 'Any number of zero hops works, so there is no single answer.' : 'The frog never gets anywhere! Dividing by zero has no answer. Mathematicians call it undefined.');
      return d;
    }
    var q = a / b, count = Math.abs(q), full = Math.floor(count + 1e-9);
    var negCount = q < 0;
    var step = VM.sign(a) * Math.abs(b);             // each hop moves toward a
    await this.show([0, a]);
    this.marker(a, { label: 'goal ' + fmt(a), color: C.ink, ring: true });
    await this.placeFrog(0, b < 0 ? -1 : 1);
    await say('How many hops of ' + fmt(b) + ' get from 0 to ' + fmt(a) + '?');
    if (negCount) await say('The hops point the other way, so the frog hops backwards and we count them as negative.');
    var pos = 0, many = full > 25;
    if (many) {
      await this.hop(0, VM.roundTo(full * step, 6), { label: (negCount ? '−' : '') + fmt(full) + ' hops' });
      pos = VM.roundTo(full * step, 6);
    } else {
      var dur = VM.clamp(3200 / Math.max(full, 1), 260, 650);
      for (var i = 1; i <= full; i++) {
        await this.hop(pos, VM.roundTo(pos + step, 6), { label: (negCount ? '−' : '') + i, dur: dur });
        pos = VM.roundTo(pos + step, 6);
      }
    }
    var left = VM.roundTo(a - pos, 6);
    if (left !== 0) {
      if (this.real || !VM.isInt(a) || !VM.isInt(b)) {
        var part = VM.roundTo(Math.abs(left / b), 3);
        await this.hop(pos, a, { label: fmt(part) + ' hop', color: C.hop2, dashed: true });
      } else {
        await say('One more hop would go past ' + fmt(a) + '. The ' + fmt(Math.abs(left)) + ' left over is the remainder.');
        await this.hop(pos, a, { label: 'R ' + fmt(left), color: C.bad, dashed: true, noFrog: true });
      }
    }
    this.marker(a, { label: VM.eqText(a, '/', b) + ' = ' + d.text, ring: true, below: true });
    this.markers = this.markers.filter(function (mk) { return !(mk.v === a && mk.color === C.ink); });
    await say(VM.eqText(a, '/', b) + ' = ' + d.text);
    return d;
  };
  function bounce(f) {
    return VM.tween(380, function (k) { f.lift = 46 * Math.sin(Math.PI * k); }, VM.ease.lin);
  }

  VM.LineScene = LineScene;

  // ================================================================ shared explore UI
  /**
   * Equation bar with sliders: [first] [ops] [second] [Go] = result.
   * Dragging a slider redraws the answer instantly; Go plays the animation.
   */
  var SLIDER_NAMES = { '+': ['start', 'hop'], '-': ['start', 'hop'], '*': ['how many hops', 'hop size'], '/': ['goal', 'hop size'] };
  function equationExplore(sc, panel, ops, defaults, limit, host) {
    var op = ops[0], busy = false;
    var res = VM.h('div', { class: 'equals', text: '= ?' });
    var dec = function () { return sc.real; };
    var A = VM.slider({ name: SLIDER_NAMES[op][0], value: defaults[0], min: -limit, max: limit, dec: dec, onInput: function () { live(); } });
    var B = VM.slider({ name: SLIDER_NAMES[op][1], value: defaults[1], min: -limit, max: limit, dec: dec, onInput: function () { live(); } });
    function rename() {
      A.el.querySelector('.sname').textContent = SLIDER_NAMES[op][0];
      B.el.querySelector('.sname').textContent = SLIDER_NAMES[op][1];
    }
    var opBtns = VM.h('div', { class: 'ops' });
    ops.forEach(function (o) {
      opBtns.appendChild(VM.h('button', { type: 'button', 'data-op': o, 'aria-pressed': o === op ? 'true' : 'false', text: OPS[o],
        onclick: function () {
          op = o; rename();
          Array.prototype.forEach.call(opBtns.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-op') === o ? 'true' : 'false'); });
          live();
        } }));
    });
    var go = VM.h('button', { class: 'btn primary go', type: 'button', text: 'Go ▶', onclick: run });
    host = host || panel;
    host.appendChild(VM.h('div', { class: 'row' }, A.el, opBtns, B.el));
    host.appendChild(VM.h('div', { class: 'row' }, go, res,
      VM.h('span', { class: 'hint', text: 'Drag the sliders and watch the line. Go plays it hop by hop. Tap a number to type it.' })));
    function show(r) { res.textContent = '= ' + (typeof r === 'object' ? r.text : fmt(r)); }
    function live() {
      if (busy) return;
      VM.newRun();
      VM.guard(function () { return VM.runInstant(async function () { show(await sc.operate(A.get(), op, B.get())); }); });
    }
    function run() {
      VM.newRun();
      busy = true; go.disabled = true;
      VM.guard(async function () {
        var r = await sc.operate(A.get(), op, B.get(), { narrate: false });
        show(r);
        VM.speakNow(VM.eqText(A.get(), op, B.get()) + ' = ' + (typeof r === 'object' ? r.text : fmt(r)));
      }).then(function () { busy = false; go.disabled = false; });
    }
    sc.onTapValue = function (v) { if (!busy) A.set(v); };
    live();
    return { A: A, B: B, run: run };
  }

  // ================================================================ question helpers
  function pickNonZero(lo, hi) { var v; do { v = VM.rint(lo, hi); } while (v === 0); return v; }
  function realize(v, real, level) {
    if (!real || level < 3) return v;
    var tenths = VM.pick(level >= 4 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [5]);
    return VM.roundTo(v + (v < 0 ? -1 : 1) * tenths / 10, 1);
  }
  function numericQuestion(text, answer, opts) {
    opts = opts || {};
    return Object.assign({
      text: text,
      input: { type: 'number', neg: opts.neg != null ? opts.neg : true, dec: opts.dec != null ? opts.dec : !VM.isInt(answer) },
      check: function (v) { return Math.abs(v - answer) < 1e-6; },
      answerText: fmt(answer),
      _answer: answer
    }, opts.extra || {});
  }
  VM.numericQuestion = numericQuestion;
  VM.pickNonZero = pickNonZero;

  // ---------------------------------------------------------------- negative-number question kinds (shared)
  function compareQ(sc, a, b) {
    var bigger = Math.max(a, b), labels = [fmt(a), fmt(b)];
    return {
      text: 'Which is bigger?', input: { type: 'choice', options: labels },
      check: function (i) { return [a, b][i] === bigger; }, answerText: fmt(bigger),
      setup: async function () { sc.clear(); sc.frog.visible = false; await sc.show([a, b, 0]); },
      explain: async function () {
        sc.marker(a, { label: fmt(a), color: C.ink }); sc.marker(b, { label: fmt(b), color: C.ink });
        sc.marker(bigger, { label: 'bigger', color: C.good, ring: true, high: 70 });
        await VM.say(fmt(bigger) + ' is farther right, so it is bigger.');
      }
    };
  }
  function oppositeQ(sc, v) {
    var q = numericQuestion('What is the opposite of ' + fmt(v) + '?', -v);
    q.setup = async function () { sc.clear(); sc.frog.visible = false; await sc.show([v, -v]); sc.marker(v, { label: fmt(v), color: v < 0 ? C.neg : C.pos }); };
    q.explain = async function () { await sc.hop(v, -v, { label: 'mirror', color: C.hop2, noFrog: true, dashed: true }); sc.marker(-v, { label: fmt(-v), color: C.good, ring: true }); await VM.say('Same distance from zero, other side: ' + fmt(-v) + '.'); };
    return q;
  }
  function distanceQ(sc, d) {
    var q = numericQuestion('How far is ' + fmt(d) + ' from 0?   |' + fmt(d) + '| = ?', Math.abs(d));
    q.setup = async function () { sc.clear(); sc.frog.visible = false; await sc.show([d, 0]); sc.marker(d, { label: fmt(d), color: d < 0 ? C.neg : C.pos }); };
    q.explain = async function () { await sc.growSpan(0, d, { label: fmt(Math.abs(d)) + ' steps' }, 800); await VM.say('Count the steps from zero: ' + fmt(Math.abs(d)) + '. Distance is never negative.'); };
    return q;
  }
  function tempQ(sc, start, drop) {
    var end = VM.roundTo(start - drop, 6);
    var q = numericQuestion('It is ' + fmt(start) + '°. It gets ' + fmt(drop) + '° colder. What temperature is it now?', end);
    q.setup = async function () { sc.clear(); await sc.show([start, end, 0]); await sc.placeFrog(start, -1); };
    q.explain = async function () { await sc.operate(start, '-', drop, { narrate: true }); };
    return q;
  }

  // ================================================================ topic: Addition/Subtraction
  VM.topics.push({
    id: 'hops', world: '1d', title: 'Addition/Subtraction', icon: '±',
    makeScene: function () { return new LineScene({ tint: true }); },
    explore: function (sc, panel) {
      var tools = VM.h('div', { class: 'row' }), area = VM.h('div');
      panel.appendChild(tools); panel.appendChild(area);
      var TOOLS = [['eq', 'Add & subtract'], ['opposite', 'Opposites'], ['distance', 'Distance from 0'], ['compare', 'Which is bigger?']];
      function pick(tool) {
        VM.newRun();
        Array.prototype.forEach.call(tools.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tool') === tool)); });
        area.innerHTML = ''; sc.clear(); sc.frog.visible = false; sc.onTapValue = null;
        if (tool === 'eq') { equationExplore(sc, panel, ['+', '-'], [3, -5], 20, area); return; }
        negativeTool(sc, area, tool);
      }
      TOOLS.forEach(function (t) {
        tools.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-tool': t[0], 'aria-pressed': 'false', text: t[1], onclick: function () { pick(t[0]); } }));
      });
      pick('eq');
    },
    chapters: [
      { title: 'Adding hops right', run: async function (sc) {
        sc.clear(); sc.home(false); sc.frog.visible = false;
        await VM.say('This is a number line. Numbers get bigger as you go right.');
        await sc.operate(3, '+', 4, { narrate: true });
        await VM.say('Adding is hopping to the right.');
      } },
      { title: 'Taking away hops left', run: async function (sc) {
        await sc.operate(9, '-', 5, { narrate: true });
        await VM.say('Taking away is hopping to the left.');
      } },
      { title: 'Hopping past zero', run: async function (sc) {
        await VM.say('What if we take away more than we have? Let’s try 2 − 5.');
        await sc.operate(2, '-', 5, { narrate: true });
        await VM.say('We hopped right past zero! Numbers to the left of zero are negative numbers.');
      } },
      { group: 'Negative Numbers', title: 'Below zero', run: async function (sc) {
        sc.clear(); sc.home(false);
        await VM.say('Think of a thermometer lying on its side. Zero is freezing. Warmer is to the right, colder is to the left.');
        await sc.placeFrog(3, -1);
        await VM.say('It is 3 degrees. Now it gets colder, one degree at a time.');
        var pos = 3;
        for (var i = 0; i < 7; i++) { await sc.hop(pos, pos - 1, { dur: 320 }); pos--; }
        sc.marker(-4, { label: '−4°', color: C.neg, ring: true });
        await VM.say('Now it is −4 degrees: four degrees below zero. Numbers below zero are negative.');
      } },
      { group: 'Negative Numbers', title: 'Opposites', run: async function (sc) {
        sc.clear(); sc.home(false); sc.frog.visible = false;
        sc.marker(5, { label: '5', color: C.pos });
        await VM.say('Here is 5. Its opposite is the same distance from zero, on the other side.');
        await sc.hop(5, -5, { label: 'mirror', color: C.hop2, noFrog: true, dashed: true });
        sc.marker(-5, { label: '−5', color: C.neg });
        await VM.say('5 and −5 are opposites. Zero is the mirror in the middle. Add them and you get 0.');
      } },
      { group: 'Negative Numbers', title: 'Distance from zero', run: async function (sc) {
        sc.clear(); sc.home(false); sc.frog.visible = false;
        sc.marker(-6, { label: '−6', color: C.neg });
        await VM.say('How far is −6 from zero?');
        await sc.growSpan(0, -6, { label: '|−6| = 6' }, 900);
        await VM.say('6 steps. Distance is never negative. We write it with bars: |−6| = 6.');
      } },
      { group: 'Negative Numbers', title: 'Which is bigger?', run: async function (sc) {
        sc.clear(); sc.home(false); sc.frog.visible = false;
        sc.marker(-2, { label: '−2', color: C.neg }); sc.marker(-7, { label: '−7', color: C.neg });
        await VM.say('Which is bigger: −2 or −7? Seven looks bigger, but watch the line.');
        sc.marker(-2, { label: 'bigger', color: C.good, ring: true, high: 70 });
        await VM.say('The number farther right is always bigger. −2 is warmer than −7, so −2 > −7.');
      } },
      { group: 'Negative Numbers', title: 'Adding a negative', run: async function (sc) {
        await sc.operate(5, '+', -3, { narrate: true });
        await VM.say('Adding −3 lands in the same place as taking away 3.');
        await sc.operate(-2, '+', -4, { narrate: true });
        await VM.say('Starting below zero and adding a negative takes you even farther left.');
      } },
      { group: 'Negative Numbers', title: 'Taking away a negative', run: async function (sc) {
        await sc.operate(2, '-', -3, { narrate: true });
        await VM.say('Taking away a negative is the same as adding. Two backwards make a forwards!');
        await sc.operate(-6, '-', -2, { narrate: true });
        await VM.say('−6 − (−2) = −4: taking away −2 moves you 2 to the right.');
      } }
    ],
    question: function (level, sc) {
      var real = sc.real, a, b, op;
      var R = function (lo, hi) { var v = VM.rint(lo, hi); return (real && level >= 4) ? VM.roundTo(v + (v < 0 ? -1 : 1) * VM.rint(1, 9) / 10, 1) : v; };
      var kinds = [
        ['land', 'land', 'tap', 'compare'],
        ['land', 'missing', 'opposite', 'compare', 'tap'],
        ['land', 'tap', 'distance', 'temp', 'missing'],
        ['land', 'missing', 'temp', 'compare', 'land'],
        ['land', 'missing', 'compare', 'temp', 'land']
      ][level - 1];
      var kind = VM.pick(kinds);
      if (kind === 'compare') {
        var x, y;
        if (level === 1) { x = R(1, 9); y = -R(1, 9); }
        else { x = -R(1, 15); do { y = -R(1, 15); } while (y === x); }
        if (level >= 4 && Math.random() < 0.5) y = R(-3, 3);
        if (x === y) y = x - 1;
        if (Math.random() < 0.5) { var t = x; x = y; y = t; }
        return compareQ(sc, x, y);
      }
      if (kind === 'opposite') return oppositeQ(sc, R(1, 12) * VM.pick([1, -1]));
      if (kind === 'distance') return distanceQ(sc, -R(1, 15));
      if (kind === 'temp') return tempQ(sc, R(-5, 8), R(3, 12));
      if (level === 1) { a = VM.rint(0, 10); b = VM.rint(1, 6); op = VM.pick(['+', '-']); }
      else if (level === 2) { a = VM.rint(-10, 10); b = VM.rint(1, 9); op = VM.pick(['+', '-']); }
      else if (level === 3) { a = VM.rint(-12, 12); b = pickNonZero(-9, 9); op = VM.pick(['+', '-']); }
      else if (level === 4) { a = VM.rint(-20, 20); b = pickNonZero(-12, 12); op = VM.pick(['+', '-']); }
      else { a = VM.rint(-50, 50); b = pickNonZero(-25, 25); op = VM.pick(['+', '-']); }
      a = realize(a, real, level); b = realize(b, real, level);
      var res = VM.roundTo(op === '+' ? a + b : a - b, 6);
      var setup = async function () { sc.clear(); await sc.show([a, res]); sc.marker(a, { label: 'start ' + fmt(a), color: C.ink, r: 6 }); await sc.placeFrog(a, op === '+' ? 1 : -1); };
      var explain = async function () { await sc.operate(a, op, b, { narrate: true }); };
      if (kind === 'missing') {
        var q = numericQuestion('What number is missing?  ' + fmt(a) + ' ' + OPS[op] + ' ? = ' + fmt(res), b, { dec: !VM.isInt(b) });
        q.setup = async function () { await setup(); sc.marker(res, { label: 'land on ' + fmt(res), color: C.result, ring: true }); };
        q.explain = explain;
        return q;
      }
      if (kind === 'tap') {
        return {
          text: 'Tap where the frog lands:  ' + VM.eqText(a, op, b),
          input: { type: 'tap' }, setup: setup,
          fromTap: function (px) { return sc.snap(sc.cam.v(px)); },
          check: function (v) { return Math.abs(v - res) < (real ? 0.051 : 0.5); },
          answerText: fmt(res), _answer: res,
          after: function (v, ok) { sc.marker(v, { label: fmt(v), color: ok ? C.good : C.bad, r: 7 }); },
          explain: explain
        };
      }
      var q2 = numericQuestion('Where does the frog land?  ' + VM.eqText(a, op, b) + ' = ?', res);
      q2.setup = setup; q2.explain = explain;
      return q2;
    }
  });

  /** Explore tools for negative numbers: opposites, distance from 0, comparing. */
  function negativeTool(sc, area, tool) {
    var first = null;
    var info = VM.h('div', { class: 'eq', text: tool === 'compare' ? 'Tap two numbers on the line.' : 'Tap a number on the line.' });
    area.appendChild(VM.h('div', { class: 'row' }, info));
    sc.onTapValue = function (v) {
      VM.newRun();
      VM.guard(async function () {
        if (tool === 'opposite') {
          sc.clear();
          sc.marker(v, { label: fmt(v), color: v < 0 ? C.neg : C.pos });
          if (v === 0) { info.textContent = '0 is its own opposite!'; VM.speakNow(info.textContent); return; }
          await sc.hop(v, -v, { label: 'mirror', color: C.hop2, noFrog: true, dashed: true });
          sc.marker(-v, { label: fmt(-v), color: -v < 0 ? C.neg : C.pos });
          info.textContent = fmt(v) + ' and ' + fmt(-v) + ' are opposites: same distance from 0, other side.';
          VM.speakNow(info.textContent);
        } else if (tool === 'distance') {
          sc.clear();
          sc.marker(v, { label: fmt(v), color: v < 0 ? C.neg : C.pos });
          await sc.growSpan(0, v, { label: '|' + fmt(v) + '| = ' + fmt(Math.abs(v)) });
          info.textContent = fmt(v) + ' is ' + fmt(Math.abs(v)) + ' steps from 0. That distance is written |' + fmt(v) + '|.';
          VM.speakNow(fmt(v) + ' is ' + fmt(Math.abs(v)) + ' steps from zero.');
        } else {
          if (first == null || sc.markers.length >= 2) { sc.clear(); first = v; sc.marker(v, { label: 'A = ' + fmt(v), color: C.ink }); info.textContent = 'Now tap a second number.'; return; }
          var b = v, a = first; first = null;
          sc.marker(b, { label: 'B = ' + fmt(b), color: C.ink });
          var rel = a < b ? ' < ' : a > b ? ' > ' : ' = ';
          if (a !== b) sc.marker(Math.max(a, b), { label: 'bigger', color: C.good, ring: true, high: 70 });
          info.textContent = fmt(a) + rel + fmt(b) + (a === b ? '' : '   The one farther right is bigger.');
          VM.speakNow(fmt(a) + rel + fmt(b));
        }
      });
    };
  }

  // ================================================================ topic: Multiplication/Division
  VM.topics.push({
    id: 'times', world: '1d', title: 'Multiplication/Division', icon: '×',
    makeScene: function () { return new LineScene({ home: [-15, 15], tint: true }); },
    explore: function (sc, panel) { equationExplore(sc, panel, ['*', '/'], [3, -4], 12); },
    chapters: [
      { title: 'Times is equal hops', run: async function (sc) {
        await sc.operate(3, '*', 4, { narrate: true });
        await VM.say('3 hops of 4 is the same as 4 + 4 + 4.');
      } },
      { title: 'Sharing counts hops', run: async function (sc) {
        await sc.operate(12, '/', 4, { narrate: true });
        await VM.say('Dividing asks: how many hops of 4 fit into 12? Three!');
      } },
      { title: 'Leftovers', run: async function (sc) {
        var was = sc.real; sc.real = false;
        await sc.operate(14, '/', 4, { narrate: true });
        sc.real = true;
        await VM.say('With real numbers we can take part of a hop instead.');
        await sc.operate(14, '/', 4, { narrate: true });
        await VM.say('The last hop is half a hop, so 14 ÷ 4 = 3.5.');
        sc.real = was;
      } },
      { title: 'Dividing by zero', run: async function (sc) {
        await sc.operate(6, '/', 0, { narrate: true });
      } },
      { group: 'Negative Numbers', title: 'Hops of a negative size', run: async function (sc) {
        await VM.say('What does 3 × −4 mean? 3 hops, each of size −4. A negative hop points left.');
        await sc.operate(3, '*', -4, { narrate: true });
        await VM.say('Three hops of −4 land on −12.');
      } },
      { group: 'Negative Numbers', title: 'A negative count: turn around', run: async function (sc) {
        await sc.operate(-3, '*', 4, { narrate: true });
        await VM.say('A negative number of hops means: do the hops, then turn the whole thing around through zero.');
      } },
      { group: 'Negative Numbers', title: 'Negative × negative', run: async function (sc) {
        await VM.say('Now −3 × −4: hops of −4 go left, then the negative count turns everything around.');
        await sc.operate(-3, '*', -4, { narrate: true });
        await VM.say('Two turnarounds face forward again. A negative times a negative is positive!');
      } },
      { group: 'Negative Numbers', title: 'Dividing with negatives', run: async function (sc) {
        await sc.operate(-12, '/', 4, { narrate: true });
        await VM.say('Hops of 4 point right, but the goal is on the left, so we count backwards hops: −3.');
        await sc.operate(-12, '/', -4, { narrate: true });
        await VM.say('Hops of −4 point left, toward −12. Forward hops count as positive: 3.');
      } },
      { group: 'Negative Numbers', title: 'The sign rules', run: async function (sc) {
        sc.clear(); sc.frog.visible = false; sc.home(false);
        var rows = [['3 × 4 = 12', 'positive × positive = positive'], ['3 × −4 = −12', 'positive × negative = negative'],
          ['−3 × 4 = −12', 'negative × positive = negative'], ['−3 × −4 = 12', 'negative × negative = positive']];
        for (var i = 0; i < rows.length; i++) {
          sc.bubbles.push({ text: rows[i][0] + '   (' + rows[i][1] + ')', x: VM.stage.w / 2, y: 150 + i * 44, size: 18, color: i % 3 === 0 ? C.good : C.neg });
          VM.requestDraw();
          await VM.say(rows[i][0] + '.', { fast: true });
        }
        await VM.say('Same signs make a positive. Different signs make a negative. Division follows the same rules.');
      } }
    ],
    question: function (level, sc) {
      var real = sc.real, a, b, kind;
      if (level === 1) { a = VM.rint(1, 5); b = VM.rint(1, 5) * (Math.random() < 0.3 ? -1 : 1); kind = VM.pick(['product', 'product', 'tap']); }
      else if (level === 2) { a = VM.rint(2, 10) * (Math.random() < 0.3 ? -1 : 1); b = pickNonZero(-10, 10); kind = VM.pick(['product', 'quotient', 'missing', 'signs']); }
      else if (level === 3) { a = VM.rint(2, 9) * VM.pick([1, -1]); b = VM.rint(2, 9) * VM.pick([1, 1, -1]); kind = VM.pick(['remainder', 'product', 'quotient', 'signs']); }
      else if (level === 4) { a = pickNonZero(-9, 9); b = pickNonZero(-9, 9); kind = VM.pick(['product', 'quotient', 'missing', 'remainder', 'signs']); }
      else { a = pickNonZero(-12, 12); b = pickNonZero(-12, 12); kind = VM.pick(['product', 'quotient', 'decimal', 'signs']); }
      if (kind === 'decimal' && !real) kind = 'quotient';
      var prod = a * b;
      var setup0 = async function () { sc.clear(); await sc.show(a < 0 ? [0, prod, -prod] : [0, prod]); sc.marker(0, { label: 'start 0', color: C.ink, r: 6 }); await sc.placeFrog(0, b < 0 ? -1 : 1); };
      if (kind === 'signs') {
        var big = level >= 4 ? 13 : 9, x = VM.rint(2, big) * VM.pick([1, -1]), y = VM.rint(2, big) * VM.pick([1, -1]);
        var opx = VM.pick(['*', '/']), val = opx === '*' ? x * y : x / y, pos = val > 0;
        var shown = opx === '*' ? VM.eqText(x, '*', y) : VM.eqText(x * y, '/', y);
        if (opx === '/') { val = x; pos = x > 0; }
        return {
          text: 'No need to work it out: is ' + shown + ' positive or negative?', input: { type: 'choice', options: ['Positive', 'Negative'] },
          check: function (i) { return (i === 0) === pos; }, answerText: pos ? 'Positive' : 'Negative',
          setup: async function () { sc.clear(); sc.frog.visible = false; sc.home(false); },
          explain: async function () {
            await VM.say((pos ? 'Same signs make a positive' : 'Different signs make a negative') + ': ' + shown + ' = ' + fmt(opx === '*' ? x * y : x) + '.');
          }
        };
      }
      if (kind === 'product' || kind === 'tap') {
        if (real && level >= 4) a = VM.pick([1.5, 2.5, 0.5, 3.5]) * VM.sign(a || 1);
        prod = VM.roundTo(a * b, 6);
        var ex = async function () { await sc.operate(a, '*', b, { narrate: true }); };
        if (kind === 'tap') {
          return { text: 'Tap where ' + VM.eqText(a, '*', b) + ' lands', input: { type: 'tap' }, setup: setup0,
            fromTap: function (px) { return sc.snap(sc.cam.v(px)); },
            check: function (v) { return Math.abs(v - prod) < 0.5; }, answerText: fmt(prod), _answer: prod,
            after: function (v, ok) { sc.marker(v, { label: fmt(v), color: ok ? C.good : C.bad, r: 7 }); }, explain: ex };
        }
        var qp = numericQuestion(VM.eqText(a, '*', b) + ' = ?', prod);
        qp.setup = setup0; qp.explain = ex;
        return qp;
      }
      if (kind === 'missing') {
        var qm = numericQuestion(fmt(a) + ' × ? = ' + fmt(prod) + '   (how big is each hop?)', b);
        qm.setup = async function () { await setup0(); sc.marker(prod, { label: fmt(prod), ring: true }); };
        qm.explain = async function () { await sc.operate(a, '*', b, { narrate: true }); };
        return qm;
      }
      var dividend = prod, divisor = b;
      var divSetup = async function () { sc.clear(); await sc.show([0, dividend]); sc.marker(dividend, { label: 'goal ' + fmt(dividend), color: C.ink, ring: true }); await sc.placeFrog(0, divisor < 0 ? -1 : 1); };
      if (kind === 'decimal') {
        dividend = VM.roundTo(b * (Math.abs(a) + 0.5) * VM.sign(a), 6);
        var qd = numericQuestion(VM.eqText(dividend, '/', divisor) + ' = ?', dividend / divisor, { dec: true });
        qd.setup = divSetup;
        qd.explain = async function () { await sc.operate(dividend, '/', divisor, { narrate: true }); };
        return qd;
      }
      if (kind === 'remainder') {
        if (Math.abs(b) < 2) { b = 2 * VM.sign(b || 1); divisor = b; }
        var extra = VM.rint(1, Math.abs(b) - 1);
        dividend = a * b + VM.sign(a * b || 1) * extra;
        var wasReal = sc.real;
        var d = VM.divide(dividend, divisor, false);
        var opts = [d.text];
        [fmt(d.q + 1) + ' R ' + fmt(d.r), fmt(d.q) + ' R ' + fmt(d.r + VM.sign(d.r || 1)), fmt(d.q - 1) + ' R ' + fmt(d.r), fmt(-d.q) + ' R ' + fmt(d.r)]
          .forEach(function (o) { if (opts.indexOf(o) < 0 && opts.length < 4) opts.push(o); });
        opts = VM.shuffle(opts);
        return {
          text: VM.eqText(dividend, '/', divisor) + ' = ?   (with a remainder)',
          input: { type: 'choice', options: opts },
          check: function (i) { return opts[i] === d.text; }, answerText: d.text,
          setup: async function () { sc.real = false; await divSetup(); },
          explain: async function () { await sc.operate(dividend, '/', divisor, { narrate: true }); },
          cleanup: function () { sc.real = wasReal; }
        };
      }
      var qq = numericQuestion(VM.eqText(dividend, '/', divisor) + ' = ?', dividend / divisor);
      qq.setup = divSetup;
      qq.explain = async function () { await sc.operate(dividend, '/', divisor, { narrate: true }); };
      return qq;
    }
  });

  // ================================================================ topic: Integers & Real Numbers
  VM.topics.push({
    id: 'zoom', world: '1d', title: 'Integers & Real Numbers', icon: '½',
    makeScene: function () { var sc = new LineScene({ home: [-3, 6], readout: true }); sc.fracLayer = true; return sc; },
    explore: function (sc, panel) {
      var kind = VM.h('div', { class: 'seg' });
      function setReal(r) {
        sc.real = r; VM.setSetting('real', r, { quiet: true });
        Array.prototype.forEach.call(kind.children, function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-v') === 'real') === r)); });
        sc.markers = []; sc.onView(); VM.requestDraw();
        info.textContent = r ? 'Real numbers: every point on the line. Fractions appear under the decimals as you zoom in.' : 'Integers: …, −2, −1, 0, 1, 2, … Zoom in: nothing lives between them.';
      }
      kind.appendChild(VM.h('button', { type: 'button', 'data-v': 'int', text: 'Integers', onclick: function () { setReal(false); } }));
      kind.appendChild(VM.h('button', { type: 'button', 'data-v': 'real', text: 'Real numbers', onclick: function () { setReal(true); } }));
      var fr = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', text: 'Fractions', onclick: function () {
        sc.fracLayer = !sc.fracLayer; fr.setAttribute('aria-pressed', String(sc.fracLayer)); VM.requestDraw(); } });
      var gap = VM.h('button', { class: 'btn', type: 'button', text: 'Look between 2 and 3', onclick: function () { VM.newRun(); VM.guard(function () { return sc.cam.flyTo(1.9, 3.1, 1100, 0.95); }); } });
      var deeper = VM.h('button', { class: 'btn primary', type: 'button', text: 'Zoom in 10×', onclick: function () {
        VM.newRun(); var c = sc.cam.c, span = (sc.cam.hi() - sc.cam.lo()) / 10;
        VM.guard(function () { return sc.cam.flyTo(c - span / 2, c + span / 2, 900, 1); });
      } });
      var back = VM.h('button', { class: 'btn', type: 'button', text: 'Zoom out', onclick: function () { VM.newRun(); VM.guard(function () { return sc.home(true); }); } });
      var info = VM.h('div', { class: 'eq' });
      panel.appendChild(VM.h('div', { class: 'row' }, kind, fr, gap, deeper, back));
      panel.appendChild(VM.h('div', { class: 'row' }, info));
      setReal(sc.real);
      sc.onTapValue = function (v) {
        sc.markers = [];
        var t = sc.ticks(), nf = sc.real ? VM.nearFraction(v, t.step * 0.6, 16) : null;
        var label = fmt(v) + (nf ? ' = ' + VM.fracText(nf.p, nf.q).replace(' and ', ' ') : '');
        sc.marker(v, { label: label, color: C.result, ring: true });
        info.textContent = 'You tapped ' + fmt(v) + (nf ? ', which is the fraction ' + VM.fracText(nf.p, nf.q) : '') + (VM.isInt(v) ? ' (an integer).' : '.');
        VM.speakNow(fmt(v) + (nf ? ', ' + VM.fracText(nf.p, nf.q) : ''));
      };
    },
    chapters: [
      { title: 'Integers', run: async function (sc) {
        sc.real = false; sc.clear(); sc.home(false);
        await VM.say('These are the integers: the whole numbers, 1, 2, 3, and so on, their negatives, and zero.');
        await sc.placeFrog(-3, 1);
        var p = -3;
        for (var i = 0; i < 6; i++) { await sc.hop(p, p + 1, { dur: 300, label: fmt(p + 1) }); p++; }
        await VM.say('They are evenly spaced, one step apart, and they go on forever in both directions.');
      } },
      { title: 'Integers have gaps', run: async function (sc) {
        sc.real = false; sc.clear(); sc.frog.visible = false; sc.home(false);
        await VM.say('What is between 2 and 3? Let’s zoom in and look.');
        await sc.cam.flyTo(1.9, 3.1, 1500, 0.95);
        await VM.say('With only integers, nothing at all! Just an empty gap.');
      } },
      { title: 'Real numbers fill the gaps', run: async function (sc) {
        sc.real = false; sc.clear(); sc.frog.visible = false; sc.fracLayer = false;
        await sc.cam.flyTo(1.9, 3.1, 400, 0.95);
        await VM.say('Now switch on the real numbers…');
        sc.real = true; VM.requestDraw();
        await VM.say('The gap fills up! Real numbers are every single point on the line: 2.1, 2.2, 2.5, 2.75, and so many more.');
        sc.fracLayer = true; VM.requestDraw();
        await VM.say('And look underneath: fractions! 2½ sits right under 2.5. A fraction and a decimal can be the same number.');
      } },
      { title: 'Fractions under the decimals', run: async function (sc) {
        sc.real = true; sc.fracLayer = true; sc.clear(); sc.frog.visible = false;
        await sc.cam.flyTo(-0.08, 1.08, 900, 0.95);
        await VM.say('Here is 0 to 1. Under 0.5 is ½. Under 0.25 is ¼, and under 0.75 is ¾.');
        await VM.say('As we zoom in, more fractions appear: thirds, fifths, eighths…');
        await sc.cam.flyTo(0.18, 0.52, 1600, 0.95);
        sc.marker(1 / 3, { label: '⅓ = 0.333…', color: C.result, high: 80 });
        await VM.say('⅓ sits at 0.333… The threes go on forever! Some fractions never stop as decimals.');
      } },
      { title: 'Deeper and deeper', run: async function (sc) {
        sc.real = true; sc.fracLayer = true; sc.clear(); sc.frog.visible = false;
        await sc.cam.flyTo(1.9, 3.1, 600, 0.95);
        await VM.say('Let’s zoom between 2.7 and 2.8.');
        await sc.cam.flyTo(2.69, 2.81, 1600, 0.95);
        await VM.say('Hundredths! 2.71, 2.72, 2.73… Each tenth is cut into 10 smaller pieces.');
        await sc.cam.flyTo(2.739, 2.751, 1600, 0.95);
        await VM.say('Thousandths: 2.741, 2.742… We could keep zooming forever. Between any two real numbers there are always more.');
      } },
      { title: 'Numbers that aren’t fractions', run: async function (sc) {
        sc.real = true; sc.fracLayer = true; sc.clear(); sc.frog.visible = false;
        await sc.cam.flyTo(0.8, 3.4, 900, 0.95);
        sc.marker(Math.SQRT2, { label: '√2 = 1.41421…', color: C.result, high: 80 });
        sc.marker(Math.PI, { label: 'π = 3.14159…', color: C.hop, high: 80 });
        await VM.say('Some real numbers are not fractions at all. √2 is the number that times itself makes 2.');
        await VM.say('Its decimal digits go on forever and never repeat, so no fraction lands exactly on it. π is like that too.');
        await sc.cam.flyTo(1.4135, 1.4149, 1800, 0.95);
        await VM.say('However far we zoom, the fractions only get closer. That’s what makes real numbers bigger than fractions.');
      } }
    ],
    forceReal: true,
    question: function (level, sc) {
      sc.real = true; sc.fracLayer = false;
      var kinds = [['isint', 'find', 'read'], ['frac', 'bigger', 'tapfrac', 'isint'], ['find', 'between', 'frac', 'read'],
        ['find', 'between', 'read', 'bigger', 'tapfrac'], ['find', 'between', 'frac', 'isint', 'read']][level - 1];
      var kind = VM.pick(kinds);
      var dec = level <= 2 ? 1 : (level === 3 ? VM.pick([1, 2]) : 2);
      var base = level >= 4 ? VM.rint(-5, 5) : VM.rint(0, 4);
      var target = VM.roundTo(base + VM.rint(1, Math.pow(10, dec) - 1) / Math.pow(10, dec), dec);
      if (VM.isInt(target)) target = VM.roundTo(target + Math.pow(10, -dec), dec);
      var tol = 0.5 * Math.pow(10, -dec) + 1e-9;
      // [numerator, denominator, name, decimal, common mix-ups]
      var FR = [[1, 2, '½', '0.5', ['0.12', '1.2', '0.2']], [1, 4, '¼', '0.25', ['0.14', '1.4', '0.4']], [3, 4, '¾', '0.75', ['0.34', '3.4', '0.43']],
        [1, 5, '⅕', '0.2', ['0.15', '1.5', '0.5']], [1, 10, '1/10', '0.1', ['0.11', '1.1', '0.01']], [1, 8, '⅛', '0.125', ['0.18', '1.8', '0.8']],
        [1, 3, '⅓', '0.333…', ['0.13', '0.3', '3.3']], [2, 3, '⅔', '0.666…', ['0.23', '0.6', '2.3']]];
      if (kind === 'isint') {
        var pool = level <= 1 ? [VM.rint(-9, 9), VM.rint(1, 9) + 0.5, VM.rint(-9, 9)] : [VM.rint(-20, 20), -VM.rint(1, 9) - 0.5, VM.rint(0, 5) + 0.25, VM.rint(-20, 20)];
        var n = VM.pick(pool), isInt = VM.isInt(n);
        return {
          text: 'Is ' + fmt(n) + ' an integer?', input: { type: 'choice', options: ['Yes, an integer', 'No, but it is a real number'] },
          check: function (i) { return (i === 0) === isInt; }, answerText: isInt ? 'Yes, an integer' : 'No, but it is a real number',
          setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(Math.floor(n) - 3, Math.floor(n) + 4, 600, 0.95); },
          explain: async function () {
            sc.marker(n, { label: fmt(n), color: isInt ? C.good : C.hop, ring: true, high: 60 });
            await VM.say(isInt ? fmt(n) + ' is a whole number, or the negative of one, so it is an integer.' : fmt(n) + ' sits between ' + fmt(Math.floor(n)) + ' and ' + fmt(Math.floor(n) + 1) + ', in the gap, so it is not an integer. It is still a real number.');
          }
        };
      }
      if (kind === 'find') {
        return {
          text: 'Find ' + fmt(target) + ' on the line and tap it.' + (dec >= 2 ? ' (Zoom in!)' : ''),
          input: { type: 'tap' },
          setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(base - 1, base + 2, 700, 0.95); },
          fromTap: function (px) { return sc.cam.v(px); },
          check: function (v) { return Math.abs(v - target) <= tol; }, answerText: fmt(target), _answer: target,
          after: function (v, ok) { sc.marker(sc.snap(v), { label: fmt(sc.snap(v)), color: ok ? C.good : C.bad, r: 6 }); },
          explain: async function () {
            await sc.cam.flyTo(target - 12 * Math.pow(10, -dec), target + 12 * Math.pow(10, -dec), 1200, 0.95);
            sc.marker(target, { label: fmt(target), color: C.good, ring: true, high: 60 });
            await VM.say('Here is ' + fmt(target) + '.');
          }
        };
      }
      if (kind === 'read') {
        var qr = numericQuestion('What number is the frog sitting on?', target, { dec: true });
        qr.setup = async function () { sc.clear(); await sc.cam.flyTo(target - 6 * Math.pow(10, -dec), target + 6 * Math.pow(10, -dec), 800, 0.95); await sc.placeFrog(target, 1); };
        qr.explain = async function () { sc.marker(target, { label: fmt(target), color: C.good, ring: true, high: 70 }); await VM.say('The frog is on ' + fmt(target) + '. Count the small ticks from the last labeled number.'); };
        return qr;
      }
      if (kind === 'bigger') {
        var x = VM.roundTo(VM.rint(1, 9) / 10, 1), y = VM.roundTo(x - 0.1 + VM.rint(1, 9) / 100, 2);
        if (level >= 4) { x = -x; y = -y; }
        if (Math.random() < 0.5) { var tt = x; x = y; y = tt; }
        var big = Math.max(x, y);
        return {
          text: 'Which is bigger?', input: { type: 'choice', options: [fmt(x), fmt(y)] },
          check: function (i) { return [x, y][i] === big; }, answerText: fmt(big),
          setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(Math.min(x, y) - 0.08, Math.max(x, y) + 0.08, 700, 0.9); },
          explain: async function () {
            sc.marker(x, { label: fmt(x), color: C.ink }); sc.marker(y, { label: fmt(y), color: C.ink, below: true });
            sc.marker(big, { label: 'bigger', color: C.good, ring: true, high: 80 });
            await VM.say(fmt(big) + ' is farther right. Compare tenths first, then hundredths.');
          }
        };
      }
      if (kind === 'frac') {
        var f = VM.pick(level <= 2 ? FR.slice(0, 5) : FR);
        var opts = VM.shuffle([f[3]].concat(f[4]));
        return {
          text: 'Which decimal is the same number as ' + f[2] + '?', input: { type: 'choice', options: opts },
          check: function (i) { return opts[i] === f[3]; }, answerText: f[3],
          setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(-0.08, 1.08, 600, 0.95); },
          explain: async function () {
            sc.fracLayer = true; VM.requestDraw();
            sc.marker(f[0] / f[1], { label: f[2] + ' = ' + f[3], color: C.good, ring: true, high: 80 });
            await VM.say(f[2] + ' sits right on ' + f[3] + '. Look under the decimals to see the fractions.');
          }
        };
      }
      if (kind === 'tapfrac') {
        var g = VM.pick(level >= 4 ? FR : FR.slice(0, 3)), whole = VM.rint(0, 2), fv = whole + g[0] / g[1];
        var name = (whole ? whole : '') + g[2];
        return {
          text: 'Tap where ' + name + ' is on the line.', input: { type: 'tap' },
          setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(-0.2, 3.2, 700, 0.95); },
          fromTap: function (px) { return sc.cam.v(px); },
          check: function (v) { return Math.abs(v - fv) <= 0.07; }, answerText: name, _answer: fv,
          after: function (v, ok) { sc.marker(v, { label: ok ? '✓' : '?', color: ok ? C.good : C.bad, r: 6 }); },
          explain: async function () { sc.fracLayer = true; VM.requestDraw(); sc.marker(fv, { label: name, color: C.good, ring: true, high: 80 }); await VM.say(name + ' is here. Look at the fractions under the decimals.'); }
        };
      }
      var lo = VM.roundTo(Math.floor(target * Math.pow(10, dec)) / Math.pow(10, dec), dec), hi = VM.roundTo(lo + Math.pow(10, -dec), dec);
      return {
        text: 'Name any number between ' + fmt(lo) + ' and ' + fmt(hi) + '.',
        input: { type: 'number', neg: lo < 0, dec: true },
        check: function (v) { return v > lo + 1e-12 && v < hi - 1e-12; }, _answer: VM.roundTo((lo + hi) / 2, dec + 1),
        answerText: fmt(VM.roundTo((lo + hi) / 2, dec + 1)) + ' (or many others!)',
        setup: async function () { sc.clear(); sc.frog.visible = false; await sc.cam.flyTo(lo - Math.pow(10, -dec), hi + Math.pow(10, -dec), 700, 0.95); sc.marker(lo, { label: fmt(lo), color: C.ink }); sc.marker(hi, { label: fmt(hi), color: C.ink }); },
        after: function (v, ok) { if (ok) sc.marker(v, { label: fmt(v), color: C.good, ring: true, high: 70 }); },
        explain: async function () {
          await sc.cam.flyTo(lo - 0.1 * Math.pow(10, -dec), hi + 0.1 * Math.pow(10, -dec), 1200, 0.95);
          await VM.say('Zoom in and the gap is full of numbers, like ' + fmt(VM.roundTo((lo + hi) / 2, dec + 1)) + '.');
        }
      };
    }
  });
})();
