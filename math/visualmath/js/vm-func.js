/* Visual Math — World 3: functions.
 * Topics: Function Machine, Lines & Slopes, Two Inputs (z = f(x, y)).
 * Notation follows the y = / f(x) = switch in the top bar.
 */
(function () {
  'use strict';
  var C = VM.colors, fmt = VM.fmt;
  VM.topics = VM.topics || [];

  // ---------------------------------------------------------------- notation helpers
  /** "2x + 1", "x − 4", "−x", "3", "0.5x" */
  VM.linExpr = function (m, b) {
    var s = '';
    if (m !== 0) s = (m === 1 ? '' : m === -1 ? '−' : fmt(m)) + 'x';
    if (b !== 0 || m === 0) {
      if (s) s += (b < 0 ? ' − ' : ' + ') + fmt(Math.abs(b));
      else s = fmt(b);
    }
    return s;
  };
  VM.fx = function (expr) { return (VM.settings.notation === 'f' ? 'f(x) = ' : 'y = ') + expr; };
  VM.yName = function () { return VM.settings.notation === 'f' ? 'f(x)' : 'y'; };
  VM.zName = function () { return VM.settings.notation === 'f' ? 'f(x, y)' : 'z'; };
  VM.fxy = function (expr) { return (VM.settings.notation === 'f' ? 'f(x, y) = ' : 'z = ') + expr; };
  function at(x) { return VM.settings.notation === 'f' ? 'f(' + fmt(x) + ')' : 'y'; }

  function lin(m, b, kid) {
    return { m: m, b: b, kid: kid, expr: VM.linExpr(m, b), f: function (x) { return VM.roundTo(m * x + b, 6); } };
  }
  var RULES = [
    lin(1, 3, 'add 3'),
    lin(2, 0, 'double it'),
    lin(2, 1, 'double it, then add 1'),
    lin(-1, 0, 'turn it around (× −1)'),
    lin(1, -4, 'take away 4'),
    lin(3, -2, 'times 3, then take away 2'),
    { kid: 'times itself', expr: 'x²', f: function (x) { return VM.roundTo(x * x, 6); } }
  ];
  VM.RULES = RULES;

  function machineEl() {
    var inp = VM.h('div', { class: 'io', text: 'x' }), box = VM.h('div', { class: 'box', text: '' }), out = VM.h('div', { class: 'io', text: VM.yName() });
    var el = VM.h('div', { class: 'machine' }, inp, VM.h('span', { class: 'arrow', text: '→' }), box, VM.h('span', { class: 'arrow', text: '→' }), out);
    return { el: el, inp: inp, box: box, out: out };
  }
  function ioTable() {
    var t = VM.h('table', { class: 'io-table' });
    var r1 = VM.h('tr', null, VM.h('th', { text: 'x' })), r2 = VM.h('tr', null, VM.h('th', { text: VM.yName() }));
    t.appendChild(r1); t.appendChild(r2);
    return {
      el: t,
      add: function (x, y) {
        for (var i = 1; i < r1.children.length; i++) if (r1.children[i].textContent === fmt(x)) return;
        if (r1.children.length > 12) { r1.removeChild(r1.children[1]); r2.removeChild(r2.children[1]); }
        r1.appendChild(VM.h('td', { text: fmt(x) })); r2.appendChild(VM.h('td', { text: fmt(y) }));
      },
      clear: function () { while (r1.children.length > 1) { r1.removeChild(r1.lastChild); r2.removeChild(r2.lastChild); } }
    };
  }
  /** Feed x through the machine and plot the point. */
  async function feed(sc, m, rule, x, table, opts) {
    opts = opts || {};
    var y = rule.f(x);
    m.inp.textContent = fmt(x); m.inp.classList.add('live'); m.out.textContent = '?'; m.out.classList.remove('live');
    if (!isFinite(y)) {
      await VM.sleep(opts.fast ? 150 : 350);
      m.out.textContent = '—'; m.out.classList.add('live');
      return NaN;
    }
    await VM.sleep(opts.fast ? 150 : 350);
    m.box.classList.remove('busy'); void m.box.offsetWidth; m.box.classList.add('busy');
    await VM.sleep(opts.fast ? 250 : 520);
    m.out.textContent = fmt(y); m.out.classList.add('live');
    if (table) table.add(x, y);
    var p = sc.points.filter(function (q) { return q.x === x; })[0];
    if (!p) p = sc.point(x, y, { color: C.hop2, guides: false });
    var xs = sc.points.map(function (q) { return [q.x, q.y]; });
    var cam = sc.cam, w = VM.stage.w, h = VM.stage.h;
    if (cam.sx(x) < 30 || cam.sx(x) > w - 30 || cam.sy(y) < 40 || cam.sy(y) > h - 30) await sc.show(xs, 600, 8);
    return y;
  }

  // ================================================================ shared function-machine pieces
  function slopeOverlay(sc, m, b) {
    return function (ctx) {
      var cam = sc.cam, s = cam.s;
      if (s < 18 || !isFinite(m) || !isFinite(b)) return;
      var x0 = cam.sx(0), y0 = cam.sy(b), x1 = cam.sx(1), y1 = cam.sy(b + m);
      ctx.save(); ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.strokeStyle = C.hop; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
      ctx.strokeStyle = '#1c7ed6'; ctx.beginPath(); ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.font = VM.font(15, 750); ctx.textBaseline = 'middle';
      ctx.fillStyle = C.hop; ctx.textAlign = 'center'; ctx.fillText('1 right', (x0 + x1) / 2, y0 + (m >= 0 ? 16 : -16));
      if (m !== 0) { ctx.fillStyle = '#1c7ed6'; ctx.textAlign = 'left'; ctx.fillText((m > 0 ? 'up ' : 'down ') + coefText(Math.abs(m)), x1 + 8, (y0 + y1) / 2); }
      ctx.restore();
      VM.dot(ctx, x0, y0, 8, C.result, '#fff');
      VM.bubble(ctx, 'y-intercept (0, ' + coefText(b) + ')', x0 - 92, y0 - 24, { color: C.result, size: 15 });
    };
  }
  /** 2 → "2", 0.5 → "0.5", 1/3 → "1/3" (fractions only when the decimal would repeat). */
  function coefText(v) {
    if (Math.abs(VM.roundTo(v, 3) - v) < 1e-9) return fmt(v);
    var nf = VM.nearFraction(v, 1e-9, 12);
    return nf ? (nf.p < 0 ? '−' : '') + Math.abs(nf.p) + '/' + nf.q : fmt(VM.roundTo(v, 3));
  }
  /** Like VM.linExpr but shows repeating coefficients as fractions: x/3 + 1, (2/3)x. */
  function linExprNice(m, b) {
    var mt = coefText(m);
    if (mt.indexOf('/') < 0 && coefText(b).indexOf('/') < 0) return VM.linExpr(VM.roundTo(m, 6), VM.roundTo(b, 6));
    var s = '';
    if (m !== 0) {
      var nf = VM.nearFraction(Math.abs(m), 1e-9, 12);
      if (nf && nf.p === 1) s = (m < 0 ? '−' : '') + 'x/' + nf.q;
      else s = (m < 0 ? '−' : '') + '(' + coefText(Math.abs(m)) + ')x';
      if (mt.indexOf('/') < 0) s = VM.linExpr(m, 0);
    }
    if (b !== 0 || m === 0) s = s ? s + (b < 0 ? ' − ' : ' + ') + coefText(Math.abs(b)) : coefText(b);
    return s;
  }
  VM.linExprNice = linExprNice;
  function redrawPoints(sc, f, xs, table) {
    sc.points = [];
    if (table) table.clear();
    xs.forEach(function (x) {
      var y = f(x);
      if (!isFinite(y)) return;
      y = VM.roundTo(y, 4);
      sc.point(x, y, { color: C.hop2, guides: false });
      if (table) table.add(x, y);
    });
    VM.requestDraw();
  }

  // ================================================================ topic: Linear Functions
  var OPN = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  /** Compose one or two steps like [['*', 2], ['+', 1]] into y = m x + b. */
  function composeSteps(steps) {
    var m = 1, b = 0;
    for (var i = 0; i < steps.length; i++) {
      var op = steps[i][0], n = steps[i][1];
      if (op === '+') b += n;
      else if (op === '-') b -= n;
      else if (op === '*') { m *= n; b *= n; }
      else { if (n === 0) return null; m /= n; b /= n; }
    }
    return { m: VM.roundTo(m, 9), b: VM.roundTo(b, 9) };
  }
  VM.composeSteps = composeSteps;
  function stepsKid(steps) {
    return steps.map(function (s) { return OPN[s[0]] + ' ' + VM.fmtP(s[1]); }).join(', then ');
  }
  function stepsRule(steps) {
    var c = composeSteps(steps);
    if (!c) return null;
    return { m: c.m, b: c.b, kid: stepsKid(steps), expr: linExprNice(c.m, c.b), f: function (x) { return VM.roundTo(c.m * x + c.b, 6); } };
  }
  VM.stepsRule = stepsRule;

  VM.topics.push({
    id: 'linear', world: '2d', title: 'Linear Functions', icon: '╱',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-8, 8, -8, 8] }); sc.yName = VM.yName(); return sc; },
    explore: function (sc, panel) {
      var tools = VM.h('div', { class: 'row' }), area = VM.h('div');
      panel.appendChild(tools); panel.appendChild(area);
      function pick(tool) {
        VM.newRun();
        Array.prototype.forEach.call(tools.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tool') === tool)); });
        area.innerHTML = ''; sc.clear(); sc.overlay = null; sc.frog.visible = false;
        if (tool === 'ops') opsTool(sc, area); else slopeTool(sc, area);
      }
      [['ops', 'Build with + − × ÷'], ['slope', 'Slope & y-intercept']].forEach(function (t) {
        tools.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-tool': t[0], 'aria-pressed': 'false', text: t[1], onclick: function () { pick(t[0]); } }));
      });
      pick('ops');
    },
    chapters: [
      { title: 'The function machine', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = stepsRule([['+', 3]]);
        m.box.textContent = rule.kid;
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        await VM.say('A function is like a machine. A number goes in, the machine follows its rule, and a number comes out.');
        await VM.say('This machine’s rule is: add 3.');
        for (var x = 1; x <= 3; x++) {
          var y = await feed(sc, m, rule, x, table);
          await VM.say('In goes ' + x + '. Out comes ' + fmt(y) + '.', { fast: true });
        }
        await VM.say('Every input gives exactly one output. We call the input x and the output ' + VM.yName() + '. Each pair becomes a point on the plane.');
      } },
      { title: 'Doubling makes a line', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = stepsRule([['*', 2]]);
        m.box.textContent = rule.kid;
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        await VM.say('New rule: times 2. Let’s feed it lots of numbers, negatives too.');
        for (var x = -3; x <= 3; x++) await feed(sc, m, rule, x, table, { fast: true });
        await VM.say('Look! The points line up perfectly.');
        var g = { f: rule.f, label: VM.fx(rule.expr), color: C.hop2, t: 0 };
        sc.graphs.push(g);
        await VM.tween(1500, function (k) { g.t = k; });
        await VM.say('Connect them and we get a straight line. Rules made from + − × ÷ make straight lines. They are called linear functions.');
      } },
      { title: 'Two steps: × 2, then + 1', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = stepsRule([['*', 2], ['+', 1]]);
        m.box.textContent = rule.kid;
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        await VM.say('A machine can do two steps: times 2, then add 1.');
        for (var x = -3; x <= 3; x++) await feed(sc, m, rule, x, table, { fast: true });
        var g = { f: rule.f, label: VM.fx('2x + 1'), color: C.hop2, t: 0 };
        sc.graphs.push(g);
        await VM.tween(1400, function (k) { g.t = k; });
        await VM.say('Its graph is the line ' + VM.fx('2x + 1') + '.');
        await VM.say('Some people write f(x) instead of y. Then f(3) = 7 means: put 3 in, get 7 out. Switch between them in the ⚙ menu.');
      } },
      { title: 'Dividing makes it gentler', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = stepsRule([['/', 2]]);
        m.box.textContent = rule.kid;
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        await VM.say('What about dividing by 2?');
        for (var x = -4; x <= 4; x += 2) await feed(sc, m, rule, x, table, { fast: true });
        var g = { f: rule.f, label: VM.fx('x/2'), color: C.hop2, t: 0 };
        sc.graphs.push(g);
        await VM.tween(1400, function (k) { g.t = k; });
        sc.overlay = slopeOverlay(sc, 0.5, 0); VM.requestDraw();
        await VM.say('Another line, but gentler. For every 1 step right, it only goes up one half.');
      } },
      { group: 'Lines and slopes', title: 'Slope: how steep', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { m: 0 };
        var g = { f: function (x) { return st.m * x; }, color: C.hop2 };
        sc.graphs = [g];
        sc.overlay = function (ctx) { slopeOverlay(sc, VM.roundTo(st.m, 2), 0)(ctx); };
        await VM.say('Here is a flat line, ' + VM.fx('0') + ': every input gives 0.');
        for (var mm = 1; mm <= 3; mm++) {
          var from = st.m;
          await VM.tween(1100, function (k) { st.m = VM.lerp(from, mm, k); });
          st.m = mm; g.label = VM.fx(VM.linExpr(mm, 0));
          await VM.say('Times ' + mm + ': for every 1 step right, the line goes up ' + mm + '.', { fast: true });
        }
        await VM.say('The times number is called the slope. A bigger slope is a steeper hill.');
      } },
      { group: 'Lines and slopes', title: 'Negative slope goes downhill', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { m: 2 };
        var g = { f: function (x) { return st.m * x; }, color: C.hop2 };
        sc.graphs = [g]; sc.overlay = function (ctx) { slopeOverlay(sc, VM.roundTo(st.m, 2), 0)(ctx); };
        await VM.say('What if the slope is negative? Watch the line tip over.');
        await VM.tween(2200, function (k) { st.m = VM.lerp(2, -2, k); });
        g.label = VM.fx('−2x');
        await VM.say('Now each step right goes down 2. A negative slope means downhill.');
      } },
      { group: 'Lines and slopes', title: 'The y-intercept slides it', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { b: 0 };
        var g = { f: function (x) { return x + st.b; }, color: C.hop2 };
        sc.graphs = [g]; sc.overlay = function (ctx) { slopeOverlay(sc, 1, VM.roundTo(st.b, 2))(ctx); };
        await VM.say('The plus number slides the whole line up or down without changing its steepness.');
        await VM.tween(1400, function (k) { st.b = 4 * k; });
        await VM.tween(1800, function (k) { st.b = VM.lerp(4, -3, k); });
        g.label = VM.fx('x − 3');
        await VM.say('It’s where the line crosses the ' + VM.yName() + '-axis, so it is called the y-intercept. Slope and y-intercept tell you everything about a line!');
      } },
      { group: 'Lines and slopes', title: 'Lines vs. curves', run: async function (sc) {
        sc.clear(); sc.home(false);
        var a = { f: function (x) { return 2 * x; }, color: C.hop2, label: VM.fx('2x'), t: 0 };
        var c = { f: function (x) { return x * x; }, color: '#c2255c', label: VM.fx('x²'), labelX: -2.4, t: 0 };
        sc.graphs = [a, c];
        await VM.tween(1200, function (k) { a.t = k; });
        await VM.say('A line has the same steepness everywhere.');
        await VM.tween(1400, function (k) { c.t = k; });
        await VM.say('A curve changes steepness as it goes. You can build curves in the Function Machine. Measuring steepness at every spot of a curve is what calculus is about!');
      } }
    ],
    question: function (level, sc) {
      var real = sc.real;
      var setup = async function () { sc.clear(); sc.overlay = null; sc.home(false); sc.yName = VM.yName(); };
      var steps;
      if (level === 1) steps = [[VM.pick(['+', '*']), VM.rint(1, 5)]];
      else if (level === 2) { var op = VM.pick(['+', '-', '*', '/']); steps = [[op, op === '/' ? VM.pick([2, 3, 4]) : VM.rint(1, 6)]]; }
      else steps = [['*', VM.pickNonZero(-4, 4)], [VM.pick(['+', '-']), VM.rint(1, 6)]];
      var rule = stepsRule(steps);
      var kind = level === 1 ? 'output' : level === 2 ? VM.pick(['output', 'input']) :
        level === 3 ? VM.pick(['output', 'guess', 'read']) : level === 4 ? VM.pick(['slope', 'which', 'match', 'guess']) : VM.pick(['match', 'which', 'read', 'guess', 'input']);
      var x = level <= 1 ? VM.rint(0, 6) : VM.rint(-5, 6);
      if (steps[0][0] === '/') x = steps[0][1] * VM.rint(-3, 4);
      var y = rule.f(x);
      var notF = VM.settings.notation === 'f';
      if (kind === 'output') {
        var q = VM.numericQuestion(notF ? 'f(x) = ' + rule.expr + '.   What is f(' + fmt(x) + ')?' : 'Rule: ' + rule.kid + '.   In goes ' + fmt(x) + '. What comes out?', y);
        q.setup = setup;
        q.explain = async function () { sc.point(x, y, { color: C.good, ring: true }); await VM.say('In goes ' + fmt(x) + '. ' + rule.kid + '. Out comes ' + fmt(y) + '.'); };
        return q;
      }
      if (kind === 'input') {
        var qi = VM.numericQuestion('Rule: ' + rule.kid + '.   Out came ' + fmt(y) + '. What went in?', x);
        qi.setup = setup;
        qi.explain = async function () { sc.point(x, y, { color: C.good, ring: true }); await VM.say('Work backwards: undo each step. ' + fmt(x) + ' goes in and ' + fmt(y) + ' comes out.'); };
        return qi;
      }
      if (kind === 'guess') {
        var xs = [0, 1, 2, 3];
        var others = [stepsRule([['*', steps[0][1] + 1], steps[1] || ['+', 0]]), stepsRule([['+', Math.abs(steps[0][1]) + 1]]), stepsRule([['*', -steps[0][1] || 2], steps[1] || ['+', 1]])];
        var opts = [rule];
        others.forEach(function (o) { if (o && opts.every(function (r) { return r.expr !== o.expr; }) && opts.length < 4) opts.push(o); });
        opts = VM.shuffle(opts);
        return {
          text: 'Which rule made these points?   ' + xs.map(function (v) { return VM.pt(v, rule.f(v)); }).join('  '),
          input: { type: 'choice', options: opts.map(function (r) { return VM.fx(r.expr); }) },
          setup: async function () { await setup(); xs.forEach(function (v) { sc.point(v, rule.f(v), { color: C.hop2, guides: false }); }); await sc.show(xs.map(function (v) { return [v, rule.f(v)]; }), 600, 8); },
          check: function (i) { return opts[i] === rule; }, answerText: VM.fx(rule.expr),
          explain: async function () {
            var g = { f: rule.f, color: C.good, label: VM.fx(rule.expr), t: 0 };
            sc.graphs.push(g); await VM.tween(1000, function (k) { g.t = k; });
            await VM.say('The rule is ' + rule.kid + '. Check: put 2 in, get ' + fmt(rule.f(2)) + '.');
          }
        };
      }
      var m = level <= 3 ? VM.rint(-3, 3) : VM.rint(-4, 4), b = VM.rint(-5, 5);
      if (real && level >= 5) m = VM.pick([0.5, -0.5, 1.5]);
      var f = function (t) { return m * t + b; };
      var showLine = function () { sc.graphs = [{ f: f, color: C.hop2 }]; };
      if (kind === 'read') {
        var rx = VM.rint(-3, 4), ry = f(rx);
        var qr = VM.numericQuestion('On this line, what is ' + (notF ? 'f(' + fmt(rx) + ')' : 'y') + ' when x = ' + fmt(rx) + '?', ry);
        qr.setup = async function () { await setup(); showLine(); };
        qr.explain = async function () { sc.point(rx, ry, { color: C.good, ring: true }); await VM.say('Go to x = ' + fmt(rx) + ', then up or down to the line: ' + fmt(ry) + '.'); };
        return qr;
      }
      if (kind === 'slope') {
        var qs = VM.numericQuestion('For every 1 step right, how much does this line go up? (down is negative)', m);
        qs.setup = async function () { await setup(); showLine(); };
        qs.explain = async function () { sc.overlay = slopeOverlay(sc, m, b); VM.requestDraw(); await VM.say('1 step right, ' + (m >= 0 ? 'up ' : 'down ') + fmt(Math.abs(m)) + '. The slope is ' + fmt(m) + '.'); };
        return qs;
      }
      if (kind === 'which') {
        var right = VM.fx(VM.linExpr(m, b)), wopts = [right];
        [[m, -b], [-m, b], [b, m], [m + 1, b], [m, b + 2]].forEach(function (p) { var e = VM.fx(VM.linExpr(p[0], p[1])); if (wopts.indexOf(e) < 0 && wopts.length < 4) wopts.push(e); });
        wopts = VM.shuffle(wopts);
        return { text: 'Which equation is this line?', input: { type: 'choice', options: wopts },
          setup: async function () { await setup(); showLine(); },
          check: function (i) { return wopts[i] === right; }, answerText: right,
          explain: async function () { sc.overlay = slopeOverlay(sc, m, b); VM.requestDraw(); await VM.say('It crosses at (0, ' + fmt(b) + ') and has slope ' + fmt(m) + ': ' + right + '.'); } };
      }
      return {
        text: 'Move the sliders to match the dashed line.',
        input: { type: 'custom' },
        setup: async function () { await setup(); sc.graphs = [{ f: f, color: C.muted, dashed: true, width: 5 }]; },
        ask: function (container) {
          return new Promise(function (res) {
            var um = 0, ub = 0;
            sc.graphs.push({ f: function (t) { return um * t + ub; }, color: C.hop2 });
            var M = VM.slider({ name: 'slope', value: 0, min: -5, max: 5, dec: true, onInput: function (v) { um = v; VM.requestDraw(); } });
            var B = VM.slider({ name: 'y-intercept', value: 0, min: -8, max: 8, dec: true, onInput: function (v) { ub = v; VM.requestDraw(); } });
            container.appendChild(VM.h('div', { class: 'row' }, M.el, B.el,
              VM.h('button', { class: 'btn primary', type: 'button', text: 'Check ✓', onclick: function () { res([um, ub]); } })));
            VM.requestDraw();
          });
        },
        check: function (a) { return Math.abs(a[0] - m) < 1e-9 && Math.abs(a[1] - b) < 1e-9; },
        answerText: VM.fx(VM.linExpr(m, b)), _answer: [m, b],
        explain: async function () { sc.overlay = slopeOverlay(sc, m, b); VM.requestDraw(); await VM.say('The dashed line crosses at (0, ' + fmt(b) + ') with slope ' + fmt(m) + '.'); }
      };
    }
  });

  /** Linear Functions explore: build a rule from one or two operations. */
  function opsTool(sc, area) {
    var steps = [['*', 2], ['+', 1]], two = true, fed = [], busy = false, graphOn = false;
    var m = machineEl(), table = ioTable(), eq = VM.h('div', { class: 'eq' });
    var stepRows = [];
    function rule() { return stepsRule(two ? steps : [steps[0]]); }
    function refresh() {
      var r = rule();
      stepRows[1].row.hidden = !two;
      addBtn.textContent = two ? '− Remove step 2' : '+ Add a second step';
      eq.innerHTML = '';
      if (!r) {
        m.box.textContent = 'can’t ÷ 0'; eq.appendChild(document.createTextNode('Dividing by 0 has no answer.'));
        sc.points = []; sc.graphs = []; table.clear(); VM.requestDraw(); return;
      }
      m.box.textContent = r.kid;
      eq.appendChild(document.createTextNode(VM.fx(r.expr)));
      eq.appendChild(VM.h('span', { class: 'kid', text: 'Rule: ' + r.kid + (two ? '   (slope ' + coefText(r.m) + ', y-intercept ' + coefText(r.b) + ')' : '') }));
      redrawPoints(sc, r.f, fed, table);
      sc.graphs = graphOn ? [{ f: r.f, color: C.hop2, label: VM.fx(r.expr) }] : [];
      VM.requestDraw();
    }
    function stepRow(i, label) {
      var ops = VM.h('div', { class: 'ops' });
      var S = VM.slider({ name: 'number', value: steps[i][1], min: -10, max: 10, dec: true, onInput: function (v) { steps[i][1] = v; refresh(); } });
      ['+', '-', '*', '/'].forEach(function (o) {
        ops.appendChild(VM.h('button', { type: 'button', 'data-op': o, 'aria-pressed': String(steps[i][0] === o), text: OPN[o], onclick: function () {
          steps[i][0] = o;
          Array.prototype.forEach.call(ops.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === o)); });
          refresh();
        } }));
      });
      var row = VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: label }), ops, S.el);
      return { row: row, slider: S };
    }
    stepRows.push(stepRow(0, 'Step 1'));
    stepRows.push(stepRow(1, 'then'));
    var addBtn = VM.h('button', { class: 'btn', type: 'button', onclick: function () { two = !two; refresh(); } });
    var X = VM.slider({ name: 'x', value: 3, min: -10, max: 10, dec: true });
    function go(xs) {
      if (busy || !rule()) return; busy = true; VM.newRun();
      VM.guard(async function () {
        for (var i = 0; i < xs.length; i++) {
          if (fed.indexOf(xs[i]) < 0) fed.push(xs[i]);
          var y = await feed(sc, m, rule(), xs[i], table, { fast: xs.length > 1 });
          if (xs.length === 1) VM.speakNow('In goes ' + fmt(xs[0]) + '. Out comes ' + fmt(y) + '.');
        }
      }).then(function () { busy = false; });
    }
    var gbtn = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false', text: 'Draw the whole line', onclick: function () {
      graphOn = !graphOn; gbtn.setAttribute('aria-pressed', String(graphOn)); refresh(); } });
    area.appendChild(VM.h('div', { class: 'row' }, stepRows[0].row, stepRows[1].row));
    area.appendChild(VM.h('div', { class: 'row' }, addBtn, m.el, X.el,
      VM.h('button', { class: 'btn primary', type: 'button', text: 'Feed it ▶', onclick: function () { go([X.get()]); } }),
      VM.h('button', { class: 'btn', type: 'button', text: 'Feed −3 to 3', onclick: function () { go([-3, -2, -1, 0, 1, 2, 3]); } }), gbtn));
    area.appendChild(VM.h('div', { class: 'row' }, eq, table.el));
    refresh();
  }

  /** Linear Functions explore: slope and y-intercept sliders. */
  function slopeTool(sc, area) {
    var m = 2, b = 1;
    var eq = VM.h('div', { class: 'eq' });
    function redraw() {
      sc.graphs = [{ f: function (x) { return m * x + b; }, color: C.hop2, label: VM.fx(linExprNice(m, b)) }];
      sc.overlay = slopeOverlay(sc, m, b);
      eq.innerHTML = ''; eq.appendChild(document.createTextNode(VM.fx(linExprNice(m, b))));
      eq.appendChild(VM.h('span', { class: 'kid', text: 'slope ' + coefText(m) + ': for every 1 step right, ' + (m >= 0 ? 'up ' : 'down ') + coefText(Math.abs(m)) + '.  y-intercept ' + coefText(b) + ': it crosses the ' + VM.yName() + '-axis at (0, ' + coefText(b) + ').' }));
      VM.requestDraw();
    }
    var M = VM.slider({ name: 'slope', value: m, min: -5, max: 5, dec: true, onInput: function (v) { m = v; redraw(); } });
    var B = VM.slider({ name: 'y-intercept', value: b, min: -8, max: 8, dec: true, onInput: function (v) { b = v; redraw(); } });
    function preset(mm, bb) { m = mm; b = bb; M.set(mm, true); B.set(bb, true); redraw(); }
    area.appendChild(VM.h('div', { class: 'row' }, M.el, B.el));
    area.appendChild(VM.h('div', { class: 'row' },
      VM.h('button', { class: 'chip', type: 'button', text: 'flat', onclick: function () { preset(0, 2); } }),
      VM.h('button', { class: 'chip', type: 'button', text: 'gentle', onclick: function () { preset(0.5, 0); } }),
      VM.h('button', { class: 'chip', type: 'button', text: 'steep', onclick: function () { preset(4, -2); } }),
      VM.h('button', { class: 'chip', type: 'button', text: 'downhill', onclick: function () { preset(-2, 3); } }), eq));
    redraw();
  }

  // ================================================================ topic: Function Machine (general)
  var FAMILIES = [
    { id: 'parabola', name: 'Parabola', tpl: 'a*x^2 + b*x + c', P: { a: 1, b: 0, c: -2 }, names: { a: 'a (stretch)', b: 'b', c: 'c (up/down)' } },
    { id: 'cubic', name: 'Cubic', tpl: 'a*x^3 + b*x^2 + c*x + d', P: { a: 1, b: 0, c: -3, d: 0 }, names: { a: 'a', b: 'b', c: 'c', d: 'd' } },
    { id: 'v', name: 'V-shape', tpl: 'a*|x - h| + k', P: { a: 1, h: 0, k: -1 }, names: { a: 'a (stretch)', h: 'h (left/right)', k: 'k (up/down)' } },
    { id: 'wave', name: 'Wave', tpl: 'a*sin(b*x)', P: { a: 2, b: 1 }, names: { a: 'a (height)', b: 'b (squeeze)' } },
    { id: 'growth', name: 'Growth', tpl: 'a*b^x', P: { a: 1, b: 2 }, names: { a: 'a (start)', b: 'b (times each step)' }, mins: { b: 0 } },
    { id: 'line', name: 'Line', tpl: 'm*x + b', P: { m: 2, b: 1 }, names: { m: 'slope m', b: 'y-intercept b' } },
    { id: 'poly5', name: 'Wiggly (degree 5)', tpl: 'a*x^5 + b*x^4 + c*x^3 + d*x^2 + g*x + h', P: { a: 0.1, b: 0, c: -1.2, d: 0, g: 2.5, h: 0 },
      names: { a: 'a (x⁵)', b: 'b (x⁴)', c: 'c (x³)', d: 'd (x²)', g: 'g (x)', h: 'h' }, steps: { a: 0.05, b: 0.05, c: 0.1, d: 0.1, g: 0.5, h: 0.5 } },
    { id: 'shift', name: 'Shift & stretch', P: { a: 1, b: 1, c: 0, d: 0 }, shift: true,
      names: { a: 'a (stretch up)', b: 'b (squeeze sideways)', c: 'c (slide right)', d: 'd (slide up)' } }
  ];
  FAMILIES.forEach(function (fam) { if (fam.tpl) fam.parsed = VM.parseExpr(fam.tpl, 6); });
  /** Parent curves for Shift & stretch: y = a·f(b(x − c)) + d. */
  var PARENTS = [
    { id: 'sq', name: 'x²', g: function (u) { return u * u; }, show: function (i) { return i === 'x' ? 'x²' : '(' + i + ')²'; } },
    { id: 'abs', name: '|x|', g: Math.abs, show: function (i) { return '|' + i + '|'; } },
    { id: 'cube', name: 'x³', g: function (u) { return u * u * u; }, show: function (i) { return i === 'x' ? 'x³' : '(' + i + ')³'; } },
    { id: 'sin', name: 'sin x', g: Math.sin, show: function (i) { return i === 'x' ? 'sin x' : 'sin(' + i + ')'; } },
    { id: 'exp', name: '2ˣ', g: function (u) { return Math.pow(2, u); }, show: function (i) { return i === 'x' ? '2ˣ' : '2^(' + i + ')'; } },
    { id: 'sqrt', name: '√x', g: function (u) { return u < 0 ? NaN : Math.sqrt(u); }, show: function (i) { return i === 'x' ? '√x' : '√(' + i + ')'; } }
  ];
  VM.PARENTS = PARENTS;
  function shiftRule(par, P) {
    var inner = 'x';
    if (P.c) inner = 'x ' + (P.c > 0 ? '− ' + fmt(P.c) : '+ ' + fmt(-P.c));
    if (P.b !== 1) inner = P.b === 0 ? '0' : (P.b === -1 ? '−' : fmt(P.b)) + (P.c ? '(' + inner + ')' : inner);
    var core = par.show(inner);
    var sep = /^[0-9]/.test(core) ? '·' : core.indexOf('sin') === 0 ? ' ' : '';
    var expr = P.a === 0 ? fmt(P.d) : (P.a === 1 ? '' : P.a === -1 ? '−' : fmt(P.a) + sep) + core + (P.d ? (P.d > 0 ? ' + ' + fmt(P.d) : ' − ' + fmt(-P.d)) : '');
    return { kid: expr, expr: expr, f: function (x) { var v = P.a * par.g(P.b * (x - P.c)) + P.d; return isFinite(v) ? VM.roundTo(v, 6) : NaN; } };
  }
  VM.shiftRule = shiftRule;
  VM.FAMILIES = FAMILIES;
  var EXAMPLES = ['x^2 - 4', 'x^3 - 3x', '2(x + 1)', '|x| - 2', 'a*x^2 + c', 'sin(x) + x/2'];

  function familyRule(fam, P) {
    return { kid: fam.parsed.pretty(P), expr: fam.parsed.pretty(P), f: function (x) { var v = fam.parsed.f(x, P); return isFinite(v) ? VM.roundTo(v, 6) : NaN; } };
  }

  VM.topics.push({
    id: 'machine', world: '2d', title: 'Function Machine', icon: '⚙',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-7, 7, -6, 8] }); sc.yName = VM.yName(); return sc; },
    explore: function (sc, panel) {
      var fam = FAMILIES[0], P = Object.assign({}, fam.P), own = null, ownText = 'x^2 - 4', fed = [], busy = false;
      var m = machineEl(), table = ioTable(), eq = VM.h('div', { class: 'eq' });
      var chips = VM.h('div', { class: 'row' }), sliders = VM.h('div', { class: 'row' }), ownArea = VM.h('div');
      var parent = PARENTS[0], parentRow = VM.h('div', { class: 'row' });
      PARENTS.forEach(function (pr) {
        parentRow.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-p': pr.id, 'aria-pressed': String(pr === parent), text: 'f(x) = ' + pr.name, onclick: function () {
          parent = pr;
          Array.prototype.forEach.call(parentRow.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === pr.id)); });
          refresh();
        } }));
      });
      function current() {
        if (fam.shift) return shiftRule(parent, P);
        if (fam.id !== 'own') return familyRule(fam, P);
        if (!own || !own.ok) return null;
        return { kid: own.pretty(P), expr: own.pretty(P), f: function (x) { var v = own.f(x, P); return isFinite(v) ? VM.roundTo(v, 6) : NaN; } };
      }
      function refresh() {
        var r = current();
        eq.innerHTML = '';
        if (!r) { m.box.textContent = '?'; sc.graphs = []; sc.points = []; table.clear(); VM.requestDraw(); return; }
        m.box.textContent = r.kid;
        eq.appendChild(document.createTextNode(VM.fx(r.expr)));
        redrawPoints(sc, r.f, fed, table);
        sc.graphs = [{ f: r.f, color: C.hop2, label: VM.fx(r.expr) }];
        if (fam.shift) sc.graphs.unshift({ f: function (x) { var v = parent.g(x); return isFinite(v) ? v : NaN; }, color: C.muted, dashed: true, width: 3 });
        VM.requestDraw();
      }
      function buildSliders(names, labels, mins, steps) {
        sliders.innerHTML = '';
        names.forEach(function (k) {
          if (P[k] == null) P[k] = 1;
          var S = VM.slider({ name: (labels && labels[k]) || k, value: P[k], min: mins && mins[k] != null ? mins[k] : -5, max: 5, step: (steps && steps[k]) || 0.5, dec: true,
            onInput: function (v) { P[k] = v; refresh(); } });
          sliders.appendChild(S.el);
        });
      }
      function pickFamily(f) {
        VM.newRun(); busy = false;
        fam = f;
        Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === f.id)); });
        ownArea.hidden = f.id !== 'own'; parentRow.hidden = !f.shift;
        if (f.id === 'own') { P = {}; setOwn(ownText); }
        else { P = Object.assign({}, f.P); buildSliders(Object.keys(f.P), f.names, f.mins, f.steps); refresh(); }
      }
      FAMILIES.concat([{ id: 'own', name: '✎ My own' }]).forEach(function (f) {
        chips.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-f': f.id, 'aria-pressed': 'false', text: f.name, onclick: function () { pickFamily(f); } }));
      });
      // ---- my own function: display + math keys
      var disp = VM.h('div', { class: 'expr-display' }), msg = VM.h('div', { class: 'expr-msg' });
      function setOwn(text) {
        ownText = text;
        disp.textContent = text === '' ? ' ' : text.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
        var r = VM.parseExpr(text);
        if (r.ok) {
          own = r; msg.textContent = 'Graphing ' + VM.fx(r.pretty()) + (r.params.length ? '   — your letters became sliders' : '');
          msg.className = 'expr-msg ok';
          r.params.forEach(function (k) { if (P[k] == null) P[k] = 1; });
          buildSliders(r.params);
        } else {
          msg.textContent = r.error; msg.className = 'expr-msg';
          if (text.trim() === '') { own = null; sliders.innerHTML = ''; }
        }
        refresh();
      }
      var NUMPAD = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', 'π', '+'];
      var SYMPAD = ['x', '^', '(', ')', '√', '|', 'sin', '⌫', 'a', 'b', 'c', 'clear'];
      var keyMap = { '÷': '/', '×': '*', '−': '-', 'π': 'pi', '√': 'sqrt(', 'sin': 'sin(' };
      function pad(list) {
        var g = VM.h('div', { class: 'mathkeys' });
        list.forEach(function (k) {
          g.appendChild(VM.h('button', { type: 'button', 'data-k': k, class: k === 'x' ? 'xkey' : '', text: k === 'clear' ? 'Clear' : k, onclick: function () {
            if (k === '⌫') setOwn(ownText.replace(/(sqrt\(|sin\(|pi|.)$/, ''));
            else if (k === 'clear') setOwn('');
            else setOwn(ownText + (keyMap[k] || k));
          } }));
        });
        return g;
      }
      var keys = VM.h('div', { class: 'mathpads' }, pad(NUMPAD), pad(SYMPAD));
      var ex = VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: 'Try:' }));
      EXAMPLES.forEach(function (e) { ex.appendChild(VM.h('button', { class: 'chip', type: 'button', text: VM.parseExpr(e).pretty(), onclick: function () { P = {}; setOwn(e); } })); });
      ownArea.className = 'own-area';
      ownArea.appendChild(VM.h('div', { class: 'own-left' },
        VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: VM.yName() + ' =' }), disp), msg, ex));
      ownArea.appendChild(keys);
      function onKey(e) {
        if (fam.id !== 'own' || !document.body.contains(disp)) { document.removeEventListener('keydown', onKey); return; }
        if (e.key === 'Backspace') { setOwn(ownText.slice(0, -1)); e.preventDefault(); }
        else if (e.key.length === 1 && /[0-9a-z+\-*/^().| ]/i.test(e.key)) setOwn(ownText + e.key);
      }
      document.addEventListener('keydown', onKey);
      // ---- machine
      var X = VM.slider({ name: 'x', value: 2, min: -10, max: 10, dec: true });
      function go(xs) {
        var r = current();
        if (busy || !r) return; busy = true; VM.newRun();
        VM.guard(async function () {
          for (var i = 0; i < xs.length; i++) {
            if (fed.indexOf(xs[i]) < 0) fed.push(xs[i]);
            var y = await feed(sc, m, r, xs[i], table, { fast: xs.length > 1 });
            if (xs.length === 1) VM.speakNow('In goes ' + fmt(xs[0]) + '. Out comes ' + (isFinite(y) ? fmt(y) : 'nothing') + '.');
          }
        }).then(function () { busy = false; });
      }
      panel.appendChild(chips);
      panel.appendChild(ownArea);
      panel.appendChild(parentRow);
      panel.appendChild(sliders);
      panel.appendChild(VM.h('div', { class: 'row' }, m.el, X.el,
        VM.h('button', { class: 'btn primary', type: 'button', text: 'Feed it ▶', onclick: function () { go([X.get()]); } }),
        VM.h('button', { class: 'btn', type: 'button', text: 'Feed −3 to 3', onclick: function () { go([-3, -2, -1, 0, 1, 2, 3]); } }),
        VM.h('button', { class: 'btn', type: 'button', text: 'Clear points', onclick: function () { fed = []; refresh(); } })));
      panel.appendChild(VM.h('div', { class: 'row' }, eq, table.el));
      pickFamily(fam);
    },
    chapters: [
      { title: 'Beyond straight lines', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = familyRule(FAMILIES[0], { a: 1, b: 0, c: 0 });
        m.box.textContent = 'times itself';
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        await VM.say('This machine multiplies a number by itself: x times x, written x².');
        for (var x = -3; x <= 3; x++) await feed(sc, m, rule, x, table, { fast: true });
        await sc.show([[-3.5, 0], [3.5, 10]], 600);
        var g = { f: rule.f, label: VM.fx('x²'), color: '#c2255c', t: 0 };
        sc.graphs.push(g);
        await VM.tween(1600, function (k) { g.t = k; });
        await VM.say('Not a line! It makes a U-shaped curve called a parabola. Notice −3 and 3 both give 9.');
      } },
      { title: 'Stretch, squash and flip', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { a: 1 }, g = { f: function (x) { return st.a * x * x; }, color: '#c2255c' };
        sc.graphs = [g];
        var lab = function () { g.label = VM.fx(FAMILIES[0].parsed.pretty({ a: VM.roundTo(st.a, 1), b: 0, c: 0 })); };
        lab();
        await VM.say('Put a number a in front: a times x². Watch what a does.');
        await VM.tween(1500, function (k) { st.a = VM.lerp(1, 3, k); lab(); });
        await VM.say('A bigger a stretches the parabola up: it gets skinnier.');
        await VM.tween(1500, function (k) { st.a = VM.lerp(3, 0.5, k); lab(); });
        await VM.say('A small a squashes it: wider and flatter.');
        await VM.tween(1800, function (k) { st.a = VM.lerp(0.5, -1, k); lab(); });
        await VM.say('A negative a flips it upside down, like the turn-around on the number line!');
      } },
      { title: 'Slide it up and down', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { c: 0 }, g = { f: function (x) { return x * x + st.c; }, color: '#c2255c' };
        sc.graphs = [g];
        var lab = function () { g.label = VM.fx(FAMILIES[0].parsed.pretty({ a: 1, b: 0, c: VM.roundTo(st.c, 0) })); };
        lab();
        await VM.say('Adding a number c slides the whole parabola up or down.');
        await VM.tween(1400, function (k) { st.c = 3 * k; lab(); });
        await VM.tween(1800, function (k) { st.c = VM.lerp(3, -4, k); lab(); });
        sc.point(-2, 0, { color: C.good }); sc.point(2, 0, { color: C.good });
        await VM.say('Now it crosses the x-axis at −2 and 2. Those are the x’s that give 0: (−2)² − 4 = 0 and 2² − 4 = 0.');
      } },
      { title: 'Waves', run: async function (sc) {
        sc.clear(); sc.home(false);
        var st = { a: 1, b: 1 }, g = { f: function (x) { return st.a * Math.sin(st.b * x); }, color: '#1c7ed6' };
        sc.graphs = [g];
        var lab = function () { g.label = VM.fx(FAMILIES[3].parsed.pretty({ a: VM.roundTo(st.a, 1), b: VM.roundTo(st.b, 1) })); };
        lab();
        await VM.say('Some functions go up and down forever, like waves on water or sound. This one is called sine.');
        await VM.tween(1500, function (k) { st.a = VM.lerp(1, 3, k); lab(); });
        await VM.say('The number a makes the waves taller.');
        await VM.tween(1500, function (k) { st.b = VM.lerp(1, 2.5, k); lab(); });
        await VM.say('The number b squeezes them closer together.');
      } },
      { title: 'Growing fast', run: async function (sc, panel) {
        var m = machineEl(), table = ioTable(), rule = familyRule(FAMILIES[4], { a: 1, b: 2 });
        m.box.textContent = 'double, x times';
        panel.appendChild(VM.h('div', { class: 'row' }, m.el, table.el));
        sc.home(false);
        await VM.say('This machine starts at 1 and doubles x times. That’s 2 to the power x.');
        for (var x = 0; x <= 4; x++) await feed(sc, m, rule, x, table, { fast: true });
        await sc.show([[-3, 0], [5, 18]], 700);
        var g = { f: rule.f, label: VM.fx('2ˣ'), color: C.hop, t: 0 };
        sc.graphs.push(g);
        await VM.tween(1500, function (k) { g.t = k; });
        await VM.say('1, 2, 4, 8, 16… It grows slowly at first, then faster and faster. That is called exponential growth.');
      } },
      { title: 'Shift and stretch any curve', run: async function (sc) {
        sc.clear(); sc.home(false);
        var P = { a: 1, b: 1, c: 0, d: 0 }, par = PARENTS[0], g = { color: C.hop2 };
        var ghost = { f: par.g, color: C.muted, dashed: true, width: 3 };
        function upd() { var r = shiftRule(par, { a: VM.roundTo(P.a, 1), b: VM.roundTo(P.b, 1), c: VM.roundTo(P.c, 1), d: VM.roundTo(P.d, 1) }); g.f = r.f; g.label = VM.fx(r.expr); }
        upd(); sc.graphs = [ghost, g];
        await VM.say('Four numbers can move any curve around: y = a times f of b times x minus c, plus d. The dashed curve is the original.');
        await VM.tween(1500, function (k) { P.c = 3 * k; upd(); });
        await VM.say('c slides it right. Careful: x minus 3 moves it right, not left!');
        await VM.tween(1500, function (k) { P.d = -2 * k; upd(); });
        await VM.say('d slides it up or down.');
        await VM.tween(1500, function (k) { P.a = 1 - 1.5 * k; upd(); });
        await VM.say('a stretches it up and down; a negative a flips it over.');
        par = PARENTS[3]; P = { a: 1, b: 1, c: 0, d: 0 }; ghost.f = par.g; upd(); sc.show([[-7, -3], [7, 3]], 700);
        await VM.say('It works for every curve. Here is the sine wave.');
        await VM.tween(1800, function (k) { P.b = 1 + 2 * k; upd(); });
        await VM.say('b squeezes it sideways: the waves come 3 times as often.');
        await VM.tween(1500, function (k) { P.a = 1 + k; P.d = 1 * k; upd(); });
        await VM.say('Taller with a, higher with d. Try it yourself in Explore with Shift & stretch.');
      } },
      { title: 'Make your own', run: async function (sc, panel) {
        sc.clear(); sc.home(false);
        var disp = VM.h('div', { class: 'expr-display', text: ' ' });
        panel.appendChild(VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: VM.yName() + ' =' }), disp));
        await VM.say('In Explore, choose My own and type any function you like. Watch: x cubed minus 3x.');
        var text = 'x^3 - 3x', g = { f: function () { return NaN; }, color: C.hop2 };
        sc.graphs = [g];
        for (var i = 1; i <= text.length; i++) {
          var part = text.slice(0, i), r = VM.parseExpr(part);
          disp.textContent = part.replace(/-/g, '−');
          if (r.ok) { g.f = (function (rr) { return function (x) { return rr.f(x, {}); }; })(r); g.label = VM.fx(r.pretty()); }
          VM.requestDraw();
          await VM.sleep(380);
        }
        await VM.say('The graph appears as you type. If you use a letter like a or c, it becomes a slider you can drag!');
      } }
    ],
    question: function (level, sc) {
      var setup = async function () { sc.clear(); sc.overlay = null; sc.home(false); sc.yName = VM.yName(); };
      var kinds = [['output'], ['output', 'family'], ['output', 'family', 'zero'], ['family', 'match', 'output'], ['match', 'zero', 'family', 'output']][level - 1];
      var kind = VM.pick(kinds);
      var notF = VM.settings.notation === 'f';
      if (kind === 'output') {
        var opts = level <= 1 ? [[0, { a: 1, b: 0, c: 0 }], [2, { a: 1, h: 0, k: 0 }]] :
          level <= 3 ? [[0, { a: 1, b: 0, c: VM.rint(-4, 4) }], [2, { a: VM.pick([1, 2]), h: VM.rint(-2, 2), k: VM.rint(-3, 3) }], [4, { a: 1, b: 2 }]] :
          [[0, { a: VM.pick([1, 2, -1]), b: VM.rint(-3, 3), c: VM.rint(-4, 4) }], [1, { a: 1, b: 0, c: VM.rint(-3, 3), d: 0 }], [4, { a: VM.pick([1, 3]), b: VM.pick([2, 3]) }]];
        var pick = VM.pick(opts), fam = FAMILIES[pick[0]], rule = familyRule(fam, pick[1]);
        var x = fam.id === 'growth' ? VM.rint(0, 4) : VM.rint(level <= 1 ? 0 : -4, 4), y = rule.f(x);
        var q = VM.numericQuestion((notF ? 'f(x) = ' : 'y = ') + rule.expr + '.   What comes out when x = ' + fmt(x) + '?', y);
        q.setup = setup;
        q.explain = async function () {
          sc.graphs = [{ f: rule.f, color: C.hop2, label: VM.fx(rule.expr) }];
          sc.point(x, y, { color: C.good, ring: true });
          await sc.show([[x, y], [x - 3, 0], [x + 3, 0]], 600, 8);
          await VM.say('Put ' + fmt(x) + ' in place of x: you get ' + fmt(y) + '.');
        };
        return q;
      }
      if (kind === 'family') {
        var choices = [FAMILIES[5], FAMILIES[0], FAMILIES[2], FAMILIES[3], FAMILIES[4]];
        var target = VM.pick(choices);
        var P = Object.assign({}, target.P);
        if (target.id === 'parabola') P = { a: VM.pick([1, 0.5, -1]), b: 0, c: VM.rint(-3, 2) };
        if (target.id === 'v') P = { a: VM.pick([1, 2, -1]), h: VM.rint(-2, 2), k: VM.rint(-2, 2) };
        if (target.id === 'line') P = { m: VM.pickNonZero(-2, 2), b: VM.rint(-3, 3) };
        var fr = familyRule(target, P);
        var labels = choices.map(function (c) { return c.name; });
        return {
          text: 'What kind of function made this graph?', input: { type: 'choice', options: labels },
          setup: async function () { await setup(); sc.graphs = [{ f: fr.f, color: C.hop2 }]; },
          check: function (i) { return choices[i] === target; }, answerText: target.name,
          explain: async function () { sc.graphs[0].label = VM.fx(fr.expr); VM.requestDraw(); await VM.say('It is a ' + target.name.toLowerCase() + ': ' + VM.fx(fr.expr) + '.'); }
        };
      }
      if (kind === 'zero') {
        var r0 = VM.rint(1, level >= 5 ? 5 : 3), k = r0 * r0;
        var rz = familyRule(FAMILIES[0], { a: 1, b: 0, c: -k });
        var qz = VM.numericQuestion('The parabola ' + VM.fx(rz.expr) + ' crosses the x-axis at two points. What is the positive x?', r0);
        qz.setup = async function () { await setup(); sc.graphs = [{ f: rz.f, color: '#c2255c' }]; await sc.show([[-r0 - 2, -k], [r0 + 2, 4]], 600, 8); };
        qz.explain = async function () { sc.point(r0, 0, { color: C.good, ring: true }); sc.point(-r0, 0, { color: C.good }); await VM.say(fmt(r0) + ' times ' + fmt(r0) + ' is ' + fmt(k) + ', so ' + fmt(r0) + '² − ' + fmt(k) + ' = 0. The other crossing is ' + fmt(-r0) + '.'); };
        return qz;
      }
      // match a parabola with sliders
      var ta = VM.pick([1, 2, -1, 0.5]), tc = VM.rint(-4, 3);
      var tf = function (t) { return ta * t * t + tc; };
      return {
        text: 'Move the sliders to match the dashed parabola.',
        input: { type: 'custom' },
        setup: async function () { await setup(); sc.graphs = [{ f: tf, color: C.muted, dashed: true, width: 5 }]; },
        ask: function (container) {
          return new Promise(function (res) {
            var ua = 1, uc = 0;
            sc.graphs.push({ f: function (t) { return ua * t * t + uc; }, color: '#c2255c' });
            var A = VM.slider({ name: 'a (stretch)', value: 1, min: -3, max: 3, step: 0.5, dec: true, onInput: function (v) { ua = v; VM.requestDraw(); } });
            var Cc = VM.slider({ name: 'c (up/down)', value: 0, min: -6, max: 6, step: 1, dec: true, onInput: function (v) { uc = v; VM.requestDraw(); } });
            container.appendChild(VM.h('div', { class: 'row' }, A.el, Cc.el,
              VM.h('button', { class: 'btn primary', type: 'button', text: 'Check ✓', onclick: function () { res([ua, uc]); } })));
            VM.requestDraw();
          });
        },
        check: function (a) { return Math.abs(a[0] - ta) < 1e-9 && Math.abs(a[1] - tc) < 1e-9; },
        answerText: VM.fx(FAMILIES[0].parsed.pretty({ a: ta, b: 0, c: tc })), _answer: [ta, tc],
        explain: async function () { await VM.say('The dashed curve is ' + VM.fx(FAMILIES[0].parsed.pretty({ a: ta, b: 0, c: tc })) + ': a sets how stretched it is, c sets how high it sits.'); }
      };
    }
  });

  // ================================================================ topic: Two Inputs
  var RULES2 = [
    { expr: 'x + y', f: function (x, y) { return x + y; } },
    { expr: 'x − y', f: function (x, y) { return x - y; } },
    { expr: '2x + y', f: function (x, y) { return 2 * x + y; } },
    { expr: 'x × y', f: function (x, y) { return x * y; } },
    { expr: 'x² + y²', f: function (x, y) { return x * x + y * y; } }
  ];
  var N = 4;   // grid runs from -N to N
  function heatColor(v, max, alpha) {
    var t = VM.clamp(v / (max || 1), -1, 1);
    var a = alpha == null ? 1 : alpha;
    if (t >= 0) return 'rgba(' + Math.round(255 - 20 * t) + ',' + Math.round(247 - 140 * t) + ',' + Math.round(240 - 190 * t) + ',' + a + ')';
    t = -t;
    return 'rgba(' + Math.round(250 - 210 * t) + ',' + Math.round(248 - 120 * t) + ',' + Math.round(250 - 40 * t) + ',' + a + ')';
  }
  function maxAbs(rule) {
    var m = 0;
    for (var i = -N; i <= N; i++) for (var j = -N; j <= N; j++) m = Math.max(m, Math.abs(rule.f(i, j)));
    return m || 1;
  }
  /** Underlay painting each grid square's colour (numbers are drawn by gridNumbers). */
  function revealed(state) {
    var total = (2 * N + 1) * (2 * N + 1);
    return Math.floor((state.reveal == null ? 1 : state.reveal) * total + 1e-9);
  }
  function gridUnderlay(state) {
    return function (ctx, w, h, sc) {
      var cam = sc.cam, rule = state.rule, mx = maxAbs(rule), s = cam.s;
      var smooth = sc.real && state.smooth;
      if (smooth) {
        var cell = 6;
        for (var px = 0; px < w; px += cell) for (var py = 0; py < h; py += cell) {
          var x = cam.wx(px + cell / 2), y = cam.wy(py + cell / 2);
          if (Math.abs(x) > N + 0.5 || Math.abs(y) > N + 0.5) continue;
          ctx.fillStyle = heatColor(rule.f(x, y), mx); ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        }
      }
      var order = 0, shown = revealed(state);
      for (var j = N; j >= -N; j--) for (var i = -N; i <= N; i++) {
        if (++order > shown) continue;
        var x0 = cam.sx(i - 0.5), y0 = cam.sy(j + 0.5);
        if (!smooth) { ctx.fillStyle = heatColor(rule.f(i, j), mx); ctx.fillRect(x0 + 1, y0 + 1, s - 2, s - 2); }
        else { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, s - 1, s - 1); }
      }
    };
  }
  /** Overlay: the number in each square (with a white halo so axes don't hide it) and the highlight. */
  function gridNumbers(state) {
    return function (ctx, w, h, sc) {
      var cam = sc.cam, rule = state.rule, s = cam.s;
      var order = 0, shown = revealed(state);
      if (s >= 26) {
        ctx.font = VM.font(Math.min(22, s * 0.42), 750); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        for (var j = N; j >= -N; j--) for (var i = -N; i <= N; i++) {
          if (++order > shown) continue;
          if (state.hide && state.hide(i, j)) continue;
          var t = fmt(rule.f(i, j)), cx = cam.sx(i), cy = cam.sy(j) + 1;
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.strokeText(t, cx, cy);
          ctx.fillStyle = C.ink; ctx.fillText(t, cx, cy);
        }
      }
      if (state.hl) {
        ctx.strokeStyle = C.result; ctx.lineWidth = 4;
        ctx.strokeRect(cam.sx(state.hl[0] - 0.5) + 1, cam.sy(state.hl[1] + 0.5) + 1, s - 2, s - 2);
        if (state.hlLabel) VM.bubble(ctx, state.hlLabel, cam.sx(state.hl[0]), cam.sy(state.hl[1] + 0.5) - 20, { color: C.result, size: 16 });
      }
    };
  }
  function useGrid(sc, state) { sc.underlay = gridUnderlay(state); sc.overlay = gridNumbers(state); sc.gridAlpha = 0; sc.guides = false; }

  /** Simple orthographic 3D view of z = f(x, y): bars (whole numbers) or a surface (real). */
  function Iso3DScene(state) {
    var self = this;
    this.state = state; this.yaw = -2.15; this.pitch = 0.62; this.zoom = 1; this.grow = 1;
    this.cam = { zoomAt: function (px, py, f) { self.zoom = VM.clamp(self.zoom * f, 0.4, 3); }, panBy: function () {} };
    this.pannable = true;
  }
  Iso3DScene.prototype.home = function () { this.yaw = -2.15; this.pitch = 0.62; this.zoom = 1; VM.requestDraw(); };
  Iso3DScene.prototype.dragStage = function (dx, dy) { this.yaw += dx * 0.01; this.pitch = VM.clamp(this.pitch + dy * 0.004, 0.15, 1.35); };
  Iso3DScene.prototype.draw = function (ctx, w, h) {
    var self = this, st = this.state, rule = st.rule, mx = maxAbs(rule);
    var s = Math.min(w, h) / (2 * N + 3) * 0.95 * this.zoom;
    var cy0 = h * 0.6, cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    var hs = (N * 0.78 / mx) * this.grow;    // height scale: tallest ≈ 0.78 N
    function P(x, y, z) {
      var xr = x * cosY - y * sinY, yr = x * sinY + y * cosY;
      return { x: w / 2 + xr * s, y: cy0 - yr * s * sp - z * hs * s * cp, d: -yr };   // +y points away: right-handed
    }
    function poly(pts, fill, stroke) {
      ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    }
    // floor
    ctx.lineWidth = 1; ctx.strokeStyle = '#e2d9c8';
    for (var i = -N - 0.5; i <= N + 0.5; i++) {
      var a = P(i, -N - 0.5, 0), b = P(i, N + 0.5, 0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      a = P(-N - 0.5, i, 0); b = P(N + 0.5, i, 0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    var labels = [];
    function axis(x1, y1, z1, x2, y2, z2, label) {
      var p = P(x1, y1, z1), q = P(x2, y2, z2);
      ctx.strokeStyle = C.axis; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      VM.arrowHead(ctx, q.x, q.y, Math.atan2(q.y - p.y, q.x - p.x), 11, C.axis);
      var len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      labels.push([label, q.x + (q.x - p.x) / len * 18, q.y + (q.y - p.y) / len * 18]);
    }
    axis(-N - 1, 0, 0, N + 1.2, 0, 0, 'x');
    axis(0, -N - 1, 0, 0, N + 1.2, 0, 'y');
    // objects sorted far → near
    var items = [];
    if (this.state.surface) {
      var step = 0.5;
      for (var x = -N; x < N; x += step) for (var y = -N; y < N; y += step) {
        (function (x, y) {
          var zs = [rule.f(x, y), rule.f(x + step, y), rule.f(x + step, y + step), rule.f(x, y + step)];
          var c = P(x + step / 2, y + step / 2, 0).d;
          items.push({ d: c, draw: function () {
            poly([P(x, y, zs[0]), P(x + step, y, zs[1]), P(x + step, y + step, zs[2]), P(x, y + step, zs[3])],
              heatColor((zs[0] + zs[1] + zs[2] + zs[3]) / 4, mx), 'rgba(29,36,51,0.25)');
          } });
        })(x, y);
      }
    } else {
      for (var bx = -N; bx <= N; bx++) for (var by = -N; by <= N; by++) {
        (function (x, y) {
          var v = rule.f(x, y), r = 0.36;
          items.push({ d: P(x, y, 0).d, draw: function () {
            var top = Math.max(v, 0), bot = Math.min(v, 0);
            var col = heatColor(v, mx), side = heatColor(v * 1.25, mx), dark = 'rgba(29,36,51,0.35)';
            var faces = [
              { n: [1, 0], pts: [[x + r, y - r], [x + r, y + r]] }, { n: [-1, 0], pts: [[x - r, y + r], [x - r, y - r]] },
              { n: [0, 1], pts: [[x + r, y + r], [x - r, y + r]] }, { n: [0, -1], pts: [[x - r, y - r], [x + r, y - r]] }
            ];
            faces.forEach(function (fc) {
              var toward = -(fc.n[0] * sinY + fc.n[1] * cosY);    // + = faces the viewer
              if (toward <= 0 || top === bot) return;
              poly([P(fc.pts[0][0], fc.pts[0][1], bot), P(fc.pts[1][0], fc.pts[1][1], bot), P(fc.pts[1][0], fc.pts[1][1], top), P(fc.pts[0][0], fc.pts[0][1], top)], side, dark);
            });
            poly([P(x - r, y - r, top), P(x + r, y - r, top), P(x + r, y + r, top), P(x - r, y + r, top)], col, dark);
            if (st.hl && st.hl[0] === x && st.hl[1] === y) {
              var c = P(x, y, top); VM.bubble(ctx, st.hlLabel || fmt(v), c.x, c.y - 22, { color: C.result, size: 15 });
            }
          } });
        })(bx, by);
      }
    }
    items.sort(function (a, b) { return a.d - b.d; });
    items.forEach(function (it) { it.draw(); });
    axis(0, 0, 0, 0, 0, mx * 1.05, VM.zName());
    labels.forEach(function (l) { VM.bubble(ctx, l[0], l[1], l[2], { size: 16, color: C.axis, border: '#cfc6b6' }); });
    ctx.font = VM.font(15, 650); ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('Drag to turn it around • pinch to zoom', 14, h - 28);
  };
  VM.Iso3DScene = Iso3DScene;

  VM.topics.push({
    id: 'two', world: '3d', title: 'Two Inputs', icon: '▦',
    makeScene: function () { var sc = new VM.PlaneScene({ home: [-5.6, 5.6, -5.8, 5.2] }); sc.guides = false; sc.labelBox = [-N - 0.5, N + 0.5, -N - 0.5, N + 0.5]; return sc; },
    explore: function (sc, panel) {
      var state = { rule: RULES2[0], smooth: true };
      useGrid(sc, state);
      var iso = new Iso3DScene(state), view = 'grid';
      var info = VM.h('div', { class: 'eq' });
      function describe() {
        info.innerHTML = '';
        info.appendChild(document.createTextNode(VM.fxy(state.rule.expr)));
        info.appendChild(VM.h('span', { class: 'kid', text: view === 'grid' ? 'Every square gets its own number. Tap a square.' : 'Each number became a height.' }));
      }
      var chips = VM.h('div', { class: 'row' });
      RULES2.forEach(function (r, i) {
        chips.appendChild(VM.h('button', { class: 'chip', type: 'button', 'data-i': i, 'aria-pressed': i === 0 ? 'true' : 'false', text: r.expr, onclick: function () {
          state.rule = r; state.hl = null;
          Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-i') === String(i) ? 'true' : 'false'); });
          describe(); VM.requestDraw();
        } }));
      });
      var vg = VM.h('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', text: 'Grid of numbers', onclick: function () { setView('grid'); } });
      var v3 = VM.h('button', { class: 'btn primary', type: 'button', 'aria-pressed': 'false', text: 'Lift into 3D ▲', onclick: function () { setView('3d'); } });
      function setView(v) {
        view = v; vg.setAttribute('aria-pressed', String(v === 'grid')); v3.setAttribute('aria-pressed', String(v === '3d'));
        state.surface = sc.real;
        VM.newRun();
        if (v === '3d') { VM.setScene(iso); iso.grow = 0; VM.guard(function () { return VM.tween(1200, function (k) { iso.grow = k; }); }); }
        else VM.setScene(sc);
        describe();
      }
      sc.onTapPoint = function (x, y) {
        var i = Math.round(x), j = Math.round(y);
        if (Math.abs(i) > N || Math.abs(j) > N) return;
        var v = state.rule.f(i, j);
        state.hl = [i, j];
        state.hlLabel = (VM.settings.notation === 'f' ? 'f(' + fmt(i) + ', ' + fmt(j) + ') = ' : 'x = ' + fmt(i) + ', y = ' + fmt(j) + ' → z = ') + fmt(v);
        VM.speakNow(subst(state.rule.expr, i, j) + ' = ' + fmt(v));
      };
      panel.appendChild(chips);
      panel.appendChild(VM.h('div', { class: 'row' }, vg, v3, info));
      describe();
    },
    chapters: [
      { title: 'Two inputs, one output', run: async function (sc) {
        var state = { rule: RULES2[0], reveal: 0, smooth: false };
        useGrid(sc, state);
        await VM.say('So far every rule had one input, x. Now the machine takes two inputs: x and y.');
        await VM.say('The rule is ' + VM.fxy('x + y') + '. Put in x = 2 and y = 3, and out comes 5.');
        state.reveal = 1 / 81; state.hl = [2, 3]; state.hlLabel = '2 + 3 = 5';
        await VM.sleep(400);
        await VM.say('So the square at (2, 3) gets the number 5. Let’s fill in every square.');
        state.hl = null;
        await VM.tween(3500, function (k) { state.reveal = k; }, VM.ease.lin);
        await VM.say('Every point on the plane gets its own number. Red squares are big numbers, blue squares are negative.');
      } },
      { title: 'Patterns in the colors', run: async function (sc) {
        var state = { rule: RULES2[0], smooth: false };
        useGrid(sc, state);
        await VM.say('Look at the squares that say 2. They make a slanted line!');
        state.hide = function (i, j) { return i + j !== 2; };
        VM.requestDraw();
        await VM.say('All the points where x + y = 2 line up. Mapmakers draw lines like this to show hills. They are called contour lines.');
        state.hide = null; VM.requestDraw();
      } },
      { title: 'Lift it into 3D', run: async function (sc) {
        var state = { rule: RULES2[0], smooth: false };
        var iso = new Iso3DScene(state);
        VM.setScene(iso); iso.grow = 0;
        await VM.say('Now let’s turn each number into a height. Big numbers become tall towers. Negative numbers dig down.');
        await VM.tween(2000, function (k) { iso.grow = k; });
        await VM.say('This is ' + VM.fxy('x + y') + ' in three dimensions. Watch it turn.');
        var y0 = iso.yaw;
        await VM.tween(5000, function (k) { iso.yaw = y0 + 2 * Math.PI * k; }, VM.ease.inOut);
        await VM.say('Two inputs, x and y, make the floor. The output, ' + VM.zName() + ', is the height. You can drag to turn it yourself in Explore.');
      } },
      { title: 'A bowl', run: async function (sc) {
        var state = { rule: RULES2[4], smooth: false, surface: true };
        var iso = new Iso3DScene(state);
        VM.setScene(iso); iso.grow = 0;
        await VM.say('Here is ' + VM.fxy('x² + y²') + '. It makes a smooth bowl.');
        await VM.tween(1800, function (k) { iso.grow = k; });
        var y0 = iso.yaw;
        await VM.tween(4500, function (k) { iso.yaw = y0 + Math.PI * k; });
        await VM.say('The bottom of the bowl is at (0, 0), where the output is 0. One day, calculus will tell you exactly how steep the bowl is at every spot.');
      } }
    ],
    question: function (level, sc) {
      var pool = level <= 1 ? [RULES2[0]] : level === 2 ? RULES2.slice(0, 2) : level === 3 ? RULES2.slice(0, 4) : RULES2;
      var rule = VM.pick(pool);
      var lim = level <= 2 ? 3 : N;
      var i = VM.rint(level <= 1 ? 0 : -lim, lim), j = VM.rint(level <= 1 ? 0 : -lim, lim), v = rule.f(i, j);
      var kind = level <= 2 ? 'value' : level === 3 ? VM.pick(['value', 'find']) : VM.pick(['value', 'which', 'find']);
      var state = { rule: rule, smooth: false };
      useGrid(sc, state);
      var setup = async function () { sc.clear(); sc.home(false); state.hl = null; state.hlLabel = null; };
      if (kind === 'value') {
        state.hide = function (a, b) { return a === i && b === j; };
        var q = VM.numericQuestion(VM.fxy(rule.expr) + '.   What number goes in the square at ' + VM.pt(i, j) + '?', v);
        q.setup = async function () { await setup(); state.hl = [i, j]; state.hlLabel = '?'; };
        q.explain = async function () { state.hide = null; state.hlLabel = subst(rule.expr, i, j) + ' = ' + fmt(v); VM.requestDraw(); await VM.say(state.hlLabel); };
        return q;
      }
      if (kind === 'find') {
        var target = v;
        state.hide = function () { return true; };
        return {
          text: 'Tap a square where ' + rule.expr + ' = ' + fmt(target) + '.', input: { type: 'tap' },
          setup: setup,
          fromTap: function (px, py) { return [Math.round(sc.cam.wx(px)), Math.round(sc.cam.wy(py))]; },
          check: function (p) { return Math.abs(p[0]) <= N && Math.abs(p[1]) <= N && rule.f(p[0], p[1]) === target; },
          answerText: VM.pt(i, j) + ' is one', _answer: [i, j],
          after: function (p, ok) { state.hide = null; state.hl = p; state.hlLabel = (ok ? '✓ ' : '') + fmt(rule.f(p[0], p[1])); VM.requestDraw(); },
          explain: async function () { state.hide = function (a, b) { return rule.f(a, b) !== target; }; state.hl = [i, j]; state.hlLabel = fmt(target); VM.requestDraw(); await VM.say('These squares all make ' + fmt(target) + '.'); }
        };
      }
      var options = VM.shuffle(VM.shuffle(RULES2.filter(function (r) { return r !== rule; })).slice(0, 3).concat([rule]));
      return {
        text: 'Which rule made this grid of numbers?', input: { type: 'choice', options: options.map(function (r) { return VM.fxy(r.expr); }) },
        setup: setup, check: function (k) { return options[k] === rule; }, answerText: VM.fxy(rule.expr),
        explain: async function () { state.hl = [1, 2]; state.hlLabel = subst(rule.expr, 1, 2) + ' = ' + fmt(rule.f(1, 2)); VM.requestDraw(); await VM.say('Check one square: at (1, 2), ' + state.hlLabel + '.'); }
      };
    }
  });
  function fmtNeg(v) { return v < 0 ? '(' + fmt(v) + ')' : fmt(v); }
  /** Put numbers into a two-input rule: subst('2x + y', 3, -1) -> '2 × 3 + (−1)'. */
  function subst(expr, i, j) {
    return expr.replace(/(\d)x/g, '$1 \u00d7 x').replace(/x/g, fmtNeg(i)).replace(/y/g, fmtNeg(j));
  }
  VM.subst2 = subst;
})();
