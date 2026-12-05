/* Visual Math — a small, safe math expression reader for "My own" functions.
 *
 *   VM.parseExpr('2x^2 - 3x + 1')  ->  { ok, f(x, params), params: [], pretty, error }
 *
 * Understands numbers, x, + − × ÷ * / ^, parentheses, |…| for distance from 0,
 * √, ², ³, π, sqrt abs sin cos tan, implicit multiplication (2x, 3(x+1), ax).
 * Any other single letter (a, b, c, k…) becomes a parameter the app turns
 * into a slider. Nothing typed is ever run as code.
 */
(function () {
  'use strict';
  var FUNCS = { sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan,
    sec: function (v) { return 1 / Math.cos(v); }, csc: function (v) { return 1 / Math.sin(v); }, cot: function (v) { return 1 / Math.tan(v); },
    ln: Math.log, log: function (v) { return Math.log(v) / Math.LN10; }, exp: Math.exp,
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan };
  // longest first, so "arcsin" wins over "sin" and "exp" over the constant e
  var WORDS = ['arcsin', 'arccos', 'arctan', 'sqrt', 'abs', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'exp', 'log', 'ln', 'pi'];
  var WORD_RE = new RegExp(WORDS.join('|'), 'g');
  var MAX_PARAMS = 4;

  function tokenize(src) {
    var s = String(src)
      .replace(/^\s*(y|z|f\s*\(\s*x\s*(,\s*y\s*)?\))\s*=/i, '')
      .replace(/asin/g, 'arcsin').replace(/acos/g, 'arccos').replace(/atan/g, 'arctan')
      .replace(/[×·⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/√/g, ' sqrt ');
    var toks = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (!m) throw err('I can’t read the number near “' + s.slice(i, i + 4) + '”');
        toks.push({ t: 'num', v: parseFloat(m[1]) }); i += m[1].length; continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        var w = /^[a-zA-Z]+/.exec(s.slice(i))[0];
        i += w.length;
        var lw = w.toLowerCase();
        if (lw.replace(WORD_RE, '').length > 2) throw err('I don’t know the word “' + w + '”. Use x and single letters like a, b, c.');
        // split words like "ax" or "xsin" into known words and single letters
        while (lw.length) {
          var hit = null;
          WORDS.forEach(function (k) { if (!hit && lw.indexOf(k) === 0) hit = k; });
          if (hit) { toks.push(hit === 'pi' ? { t: 'num', v: Math.PI, pi: true } : { t: 'fn', v: hit }); lw = lw.slice(hit.length); }
          else if (lw[0] === 'e') { toks.push({ t: 'num', v: Math.E, e: true }); lw = lw.slice(1); }
          else { toks.push(lw[0] === 'x' ? { t: 'x' } : { t: 'par', v: lw[0] }); lw = lw.slice(1); }
        }
        continue;
      }
      if ('+-*/^()|'.indexOf(c) >= 0) { toks.push({ t: c }); i++; continue; }
      throw err('I don’t know the symbol “' + c + '”');
    }
    return toks;
  }
  function err(msg) { var e = new Error(msg); e.friendly = true; return e; }

  function parse(toks) {
    var pos = 0, absDepth = 0;
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function startsPrimary(tk) {
      if (!tk) return false;
      return tk.t === 'num' || tk.t === 'x' || tk.t === 'par' || tk.t === 'fn' || tk.t === '(' || (tk.t === '|' && absDepth === 0);
    }
    function expr() {
      var a = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        var op = next().t;
        if (!peek()) throw err('Something is missing after “' + (op === '-' ? '−' : op) + '”');
        a = { t: op, a: a, b: term() };
      }
      return a;
    }
    function term() {
      var a = unary();
      for (;;) {
        var tk = peek();
        if (tk && (tk.t === '*' || tk.t === '/')) {
          next();
          if (!peek()) throw err('Something is missing after “' + (tk.t === '*' ? '×' : '÷') + '”');
          a = { t: tk.t, a: a, b: unary() };
        } else if (startsPrimary(tk)) {
          a = { t: '*', a: a, b: unary(), implicit: true };
        } else break;
      }
      return a;
    }
    function unary() {
      var tk = peek();
      if (tk && (tk.t === '-' || tk.t === '+')) { next(); var u = unary(); return tk.t === '-' ? { t: 'neg', a: u } : u; }
      return power();
    }
    function power() {
      var base = primary();
      if (peek() && peek().t === '^') {
        next();
        if (!peek()) throw err('What power? Put a number after ^');
        return { t: '^', a: base, b: unary() };
      }
      return base;
    }
    function primary() {
      var tk = next();
      if (!tk) throw err('Something is missing at the end');
      if (tk.t === 'num') return { t: 'num', v: tk.v, pi: tk.pi, e: tk.e };
      if (tk.t === 'x') return { t: 'x' };
      if (tk.t === 'par') return { t: 'par', v: tk.v };
      if (tk.t === 'fn') {
        var arg = (peek() && peek().t === '(') ? primary() : power();
        return { t: 'fn', v: tk.v, a: arg };
      }
      if (tk.t === '(') {
        if (peek() && peek().t === ')') throw err('Put something inside the ( )');
        var e = expr();
        if (!peek() || peek().t !== ')') throw err('Add a closing )');
        next();
        return { t: 'paren', a: e };
      }
      if (tk.t === '|') {
        absDepth++;
        var inner = expr();
        if (!peek() || peek().t !== '|') throw err('Add a closing |');
        next(); absDepth--;
        return { t: 'fn', v: 'abs', a: inner, bars: true };
      }
      if (tk.t === ')') throw err('There’s an extra )');
      throw err('Something is missing before “' + tk.t + '”');
    }
    if (!toks.length) throw err('Type a function, like 2x + 1');
    var tree = expr();
    if (pos < toks.length) {
      var t = toks[pos].t;
      throw err(t === ')' ? 'There’s an extra )' : t === '|' ? 'There’s an extra |' : 'I got stuck near the end');
    }
    return tree;
  }

  function evaluate(n, x, P) {
    switch (n.t) {
      case 'num': return n.v;
      case 'x': return x;
      case 'par': return P[n.v] != null ? P[n.v] : 1;
      case 'paren': return evaluate(n.a, x, P);
      case 'neg': return -evaluate(n.a, x, P);
      case '+': return evaluate(n.a, x, P) + evaluate(n.b, x, P);
      case '-': return evaluate(n.a, x, P) - evaluate(n.b, x, P);
      case '*': return evaluate(n.a, x, P) * evaluate(n.b, x, P);
      case '/': return evaluate(n.a, x, P) / evaluate(n.b, x, P);
      case '^': return Math.pow(evaluate(n.a, x, P), evaluate(n.b, x, P));
      case 'fn': return FUNCS[n.v](evaluate(n.a, x, P));
    }
    return NaN;
  }

  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  var PREC = { '+': 1, '-': 1, neg: 2, '*': 3, '/': 3, '^': 5 };
  /** Pretty text: 2x² − 3x + 1, using the parameter values if given. */
  function pretty(n, P, parentPrec) {
    parentPrec = parentPrec || 0;
    var s, p = PREC[n.t] || 9;
    switch (n.t) {
      case 'num': s = n.pi ? 'π' : n.e ? 'e' : VM.fmt(n.v); break;
      case 'x': s = 'x'; break;
      case 'par': s = (P && P[n.v] != null) ? VM.fmt(P[n.v]) : n.v; break;
      case 'paren': return '(' + pretty(n.a, P, 0) + ')';
      case 'neg': s = '−' + pretty(n.a, P, 3); break;
      case '+': case '-':
        var L = pretty(n.a, P, 1), R = pretty(n.b, P, 2), minus = n.t === '-';
        if (isZero(n.b, P) || R === '0') { s = L; break; }
        if (isZero(n.a, P) || L === '0') { s = minus ? '−' + R : R; break; }
        if (R.charAt(0) === '−') { R = R.slice(1); minus = !minus; }
        s = L + (minus ? ' − ' : ' + ') + R; break;
      case '*':
        var lv = numeric(n.a, P) ? value(n.a, P) : null;
        var right = pretty(n.b, P, 4), startsVar = /^[(xa-z√|π]/i.test(right);
        if (lv === 0) { s = '0'; break; }
        if (lv === 1) { s = right; break; }
        if (lv === -1) { s = '−' + right; break; }
        var left = pretty(n.a, P, 3);
        var tight = (lv != null || /^[0-9.πa-wyz]+$/i.test(left)) && startsVar;
        if (tight && /^(sin|cos|tan)/.test(right)) s = left + ' ' + right;
        else s = tight ? left + right : left + ' × ' + right;
        break;
      case '/': s = pretty(n.a, P, 3) + ' ÷ ' + pretty(n.b, P, 4); break;
      case '^':
        var base = pretty(n.a, P, 6);
        if (n.b.t === 'x') { s = base + 'ˣ'; break; }
        var ev = numeric(n.b, P) ? value(n.b, P) : null;
        var ex = ev != null && VM.isInt(ev) ? String(ev) : null;
        s = ex != null && /^[0-9-]+$/.test(ex) ? base + ex.split('').map(function (c) { return SUP[c]; }).join('') : base + '^(' + pretty(n.b, P, 0) + ')';
        break;
      case 'fn':
        if (n.bars) return '|' + pretty(n.a, P, 0) + '|';
        s = (n.v === 'sqrt' ? '√' : n.v) + (n.a.t === 'paren' ? pretty(n.a, P, 0) : '(' + pretty(n.a, P, 0) + ')');
        break;
    }
    return p < parentPrec ? '(' + s + ')' : s;
  }

  /** Is this node a plain number once parameter values are filled in? */
  function numeric(n, P) { return n.t === 'num' || (n.t === 'par' && !!P && P[n.v] != null) || (n.t === 'neg' && numeric(n.a, P)); }
  function value(n, P) { return n.t === 'num' ? n.v : n.t === 'par' ? P[n.v] : -value(n.a, P); }
  function isZero(n, P) { return numeric(n, P) && value(n, P) === 0; }

  function collect(n, set) {
    if (!n) return;
    if (n.t === 'par') set[n.v] = true;
    collect(n.a, set); collect(n.b, set);
  }

  /** maxParams: how many letters besides x are allowed (default 4, for typed functions). */
  VM.parseExpr = function (src, maxParams) {
    var MAXP = maxParams || MAX_PARAMS;
    try {
      var tree = parse(tokenize(src));
      var set = {}; collect(tree, set);
      var params = Object.keys(set).sort();
      if (params.length > MAXP) return { ok: false, error: 'That’s a lot of letters! Use at most ' + MAXP + ' besides x.' };
      return {
        ok: true, params: params, tree: tree,
        f: function (x, P) { var v = evaluate(tree, x, P || {}); return isFinite(v) ? v : NaN; },
        pretty: function (P) { return pretty(tree, P, 0); }
      };
    } catch (e) {
      return { ok: false, error: e.friendly ? e.message : 'I can’t read that yet.' };
    }
  };

  /**
   * A "type your own function" box with math keys (works with or without a keyboard).
   * opts: {label: 'y =', two: true for f(x, y), value, examples: [...], onChange(fn)}
   * fn: {ok, text, pretty, params (letters that become sliders), f(x, y, P)} or {ok:false, error}
   */
  VM.functionBox = function (opts) {
    var text = opts.value || '';
    var disp = VM.h('div', { class: 'expr-display' }), msg = VM.h('div', { class: 'expr-msg' });
    function set(t, quiet) {
      text = t;
      disp.textContent = t === '' ? ' ' : t.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
      var r = VM.parseExpr(t, 7), out;
      if (r.ok) {
        var params = r.params.filter(function (k) { return !(opts.two && k === 'y'); });
        out = { ok: true, text: t, params: params, pretty: function (P) { return r.pretty(P); },
          f: function (x, y, P) { var Q = Object.assign({}, P || {}); if (opts.two) Q.y = y; return r.f(x, Q); } };
        msg.textContent = (opts.two ? 'Drawing z = ' : 'Graphing y = ') + r.pretty() + (params.length ? '   — your letters became sliders' : '');
        msg.className = 'expr-msg ok';
      } else {
        out = { ok: false, error: r.error, text: t };
        msg.textContent = t.trim() === '' ? 'Type a function with the keys.' : r.error; msg.className = 'expr-msg';
      }
      if (!quiet && opts.onChange) opts.onChange(out);
      return out;
    }
    var NUM = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', 'π', '+'];
    var SYM = opts.two ? ['x', 'y', '^', '(', ')', '√', 'sin', 'cos', 'ln', 'e', 'a', '⌫', 'clear']
      : ['x', '^', '(', ')', '√', '|', 'sin', 'cos', 'ln', 'e', 'a', '⌫', 'clear'];
    var keyMap = { '÷': '/', '×': '*', '−': '-', 'π': 'pi', '√': 'sqrt(', 'sin': 'sin(', 'cos': 'cos(', 'ln': 'ln(' };
    function pad(list) {
      var g = VM.h('div', { class: 'mathkeys' });
      list.forEach(function (k) {
        g.appendChild(VM.h('button', { type: 'button', 'data-k': k, class: (k === 'x' || k === 'y') ? 'xkey' : '', text: k === 'clear' ? 'Clear' : k, onclick: function () {
          if (k === '⌫') set(text.replace(/(sqrt\(|sin\(|cos\(|ln\(|pi|.)$/, ''));
          else if (k === 'clear') set('');
          else set(text + (keyMap[k] || k));
        } }));
      });
      return g;
    }
    var ex = VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: 'Try:' }));
    (opts.examples || []).forEach(function (e) {
      var pr = VM.parseExpr(e, 7);
      ex.appendChild(VM.h('button', { class: 'chip', type: 'button', text: pr.ok ? pr.pretty() : e, onclick: function () { set(e); } }));
    });
    var el = VM.h('div', { class: 'own-area' },
      VM.h('div', { class: 'own-left' }, VM.h('div', { class: 'row' }, VM.h('span', { class: 'label', text: opts.label || 'y =' }), disp), msg, ex),
      VM.h('div', { class: 'mathpads' }, pad(NUM), pad(SYM)));
    function onKey(e) {
      if (!document.body.contains(el)) { document.removeEventListener('keydown', onKey); return; }
      if (el.hidden || (el.parentNode && el.parentNode.hidden)) return;
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (e.key === 'Backspace') { set(text.slice(0, -1)); e.preventDefault(); }
      else if (e.key.length === 1 && /[0-9a-z+\-*/^().| ]/i.test(e.key)) set(text + e.key);
    }
    document.addEventListener('keydown', onKey);
    var first = set(text, true);
    return { el: el, set: set, get: function () { return text; }, current: function () { return VM.parseExpr(text, 7).ok ? set(text, true) : first; } };
  };
})();
