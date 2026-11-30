/* Visual Math — app shell: 1D / 2D / 3D / Calculus toggle with pop-up topic menus, the
 * settings menu, and the challenge engine (levels 1–5, stars, saved progress).
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var h = VM.h, fmt = VM.fmt;

  VM.DIMS = [
    { id: '1d', title: '1D', name: 'One dimension' },
    { id: '2d', title: '2D', name: 'Two dimensions' },
    { id: 'trig', title: 'Trig', name: 'Trigonometry' },
    { id: '3d', title: '3D', name: 'Three dimensions' },
    { id: 'calc', title: 'Calculus', name: 'Calculus' }
  ];
  var WORLD_THEME = { '1d': 'line', '2d': 'plane', trig: 'trig', '3d': 'space', calc: 'calc' };
  var MODES = ['explore', 'watch', 'challenge'];
  var MODE_NAMES = { explore: 'Explore', watch: 'Watch', challenge: 'Challenge' };
  var FUNC_TOPICS = { linear: 1, machine: 1 };
  var progress = VM.store.get('progress', {});

  function topicsOf(dim) { return VM.topics.filter(function (t) { return t.world === dim; }); }
  function topicById(id) { return VM.topics.filter(function (t) { return t.id === id; })[0]; }
  function prog(id) { return progress[id] || (progress[id] = { level: 1, stars: 0, streak: 0, misses: 0 }); }
  function saveProgress() { VM.store.set('progress', progress); renderStars(); }
  function renderStars() {
    var total = 0;
    for (var k in progress) total += progress[k].stars || 0;
    $('stars').textContent = '★ ' + total;
  }

  // ---------------------------------------------------------------- navigation state (migrates older saves)
  var nav = VM.store.get('nav', {});
  function normalize() {
    var t = topicById(nav.topic);
    if (!t) t = topicsOf(nav.dim === '2d' || nav.world === 'plane' || nav.world === 'func' ? '2d' : '1d')[0];
    nav.topic = t.id; nav.dim = t.world;
    if (MODES.indexOf(nav.mode) < 0) nav.mode = 'explore';
    nav.last = nav.last || {};
    nav.last[nav.dim] = { topic: nav.topic, mode: nav.mode };
    delete nav.world;
  }

  // ---------------------------------------------------------------- header
  function renderDims() {
    var el = $('dims'); el.innerHTML = '';
    var topic = topicById(nav.topic);
    VM.DIMS.forEach(function (d) {
      var active = d.id === nav.dim;
      var b = h('button', { class: 'dim' + (active ? ' active' : ''), type: 'button', 'data-dim': d.id, 'aria-haspopup': 'true', title: d.name },
        h('span', { class: 'd', text: d.title }),
        active ? h('span', { class: 'where', text: topic.title + ' · ' + MODE_NAMES[nav.mode] }) : null,
        h('span', { class: 'caret', text: '▾' }));
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (active) { toggleMenu(b, d.id); return; }
        var last = nav.last[d.id] || { topic: topicsOf(d.id)[0].id, mode: nav.mode };
        go(last.topic, last.mode);
        openMenu($('dims').querySelector('.dim.active'), d.id);
      });
      el.appendChild(b);
    });
  }
  function renderSettings() {
    Array.prototype.forEach.call($('numberMode').children, function (b) {
      b.setAttribute('aria-pressed', String((b.getAttribute('data-v') === 'real') === !!VM.settings.real));
    });
    renderStars();
  }

  // ---------------------------------------------------------------- pop-up menus
  var openFor = null;
  function closeMenus() { $('menu').hidden = true; $('gearMenu').hidden = true; openFor = null; }
  function place(menu, anchor, alignRight) {
    var r = anchor.getBoundingClientRect();
    menu.style.top = (r.bottom + 6) + 'px';
    if (alignRight) { menu.style.left = 'auto'; menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px'; }
    else { menu.style.right = 'auto'; menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)) + 'px'; }
  }
  function toggleMenu(anchor, dim) { if (openFor === dim && !$('menu').hidden) closeMenus(); else openMenu(anchor, dim); }
  function openMenu(anchor, dim) {
    closeMenus();
    var menu = $('menu'); menu.innerHTML = '';
    menu.appendChild(h('div', { class: 'menu-head', text: VM.DIMS.filter(function (d) { return d.id === dim; })[0].name }));
    topicsOf(dim).forEach(function (t) {
      var current = t.id === nav.topic, p = prog(t.id);
      var modes = h('span', { class: 'mt-modes' });
      MODES.forEach(function (m) {
        modes.appendChild(h('button', { type: 'button', class: (current && m === nav.mode) ? 'on' : '', 'data-topic': t.id, 'data-mode': m, text: MODE_NAMES[m],
          onclick: function (e) { e.stopPropagation(); closeMenus(); go(t.id, m); } }));
      });
      var row = h('div', { class: 'menu-row' + (current ? ' current' : ''), 'data-topic': t.id },
        h('button', { class: 'mt-title', type: 'button', onclick: function (e) { e.stopPropagation(); closeMenus(); go(t.id, current ? nav.mode : 'explore'); } },
          h('span', { class: 'mt-icon', text: t.icon }),
          h('span', null, h('span', { class: 'mt-name', text: t.title }), h('small', { text: 'Level ' + p.level + (p.stars ? '  ·  ★ ' + p.stars : '') }))),
        modes);
      menu.appendChild(row);
    });
    menu.hidden = false;
    place(menu, anchor, false);
    openFor = dim;
  }
  function openGear() {
    var menu = $('gearMenu');
    if (!menu.hidden) { closeMenus(); return; }
    closeMenus();
    menu.innerHTML = '';
    function seg(label, key, options) {
      var s = h('div', { class: 'seg' });
      options.forEach(function (o) {
        s.appendChild(h('button', { type: 'button', 'aria-pressed': String(VM.settings[key] === o[0]), text: o[1], onclick: function (e) {
          e.stopPropagation(); VM.setSetting(key, o[0]);
          Array.prototype.forEach.call(s.children, function (b, i) { b.setAttribute('aria-pressed', String(options[i][0] === VM.settings[key])); });
        } }));
      });
      return h('div', { class: 'gear-row' }, h('span', { class: 'label', text: label }), s);
    }
    menu.appendChild(seg('Functions are written', 'notation', [['y', 'y = 2x + 1'], ['f', 'f(x) = 2x + 1']]));
    menu.appendChild(seg('Voice', 'mute', [[false, '🔊 On'], [true, '🔇 Off']]));
    menu.hidden = false;
    place(menu, $('gear'), true);
  }
  function wireHeader() {
    Array.prototype.forEach.call($('numberMode').children, function (b) {
      b.addEventListener('click', function () { var real = b.getAttribute('data-v') === 'real'; if (real !== !!VM.settings.real) VM.setSetting('real', real); });
    });
    $('gear').addEventListener('click', function (e) { e.stopPropagation(); openGear(); });
    document.addEventListener('pointerdown', function (e) {
      if (!e.target.closest || (!e.target.closest('.menu') && !e.target.closest('.dim') && !e.target.closest('#gear'))) closeMenus();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
    window.addEventListener('resize', closeMenus);
    VM.on('settings', function (ev) {
      renderSettings();
      if (ev.key === 'mute' && VM.settings.mute) { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
      if (ev.quiet) return;
      if (ev.key === 'real' || (ev.key === 'notation' && nav.dim !== '1d')) enter();
    });
  }

  // ---------------------------------------------------------------- modes
  var scene = null;
  function go(topicId, mode) {
    nav.topic = topicId; nav.mode = mode;
    enter();
  }
  function enter() {
    VM.newRun();
    normalize();
    VM.store.set('nav', nav);
    var topic = topicById(nav.topic);
    document.body.setAttribute('data-world', FUNC_TOPICS[topic.id] ? 'func' : WORLD_THEME[topic.world]);
    renderDims(); renderSettings();
    var panel = $('panel'); panel.innerHTML = '';
    scene = topic.makeScene();
    VM.setScene(scene);
    $('toast').hidden = true;
    if (nav.mode === 'explore') topic.explore(scene, panel);
    else if (nav.mode === 'watch') watchMode(topic, panel);
    else challengeMode(topic, panel);
    VM.requestDraw();
  }
  VM.enter = enter;
  VM._prog = prog;   // used by the UI tests to jump to a level
  VM.go = go;

  function watchMode(topic, panel) {
    var list = h('div', { class: 'chapters' }), extra = h('div', { class: 'row' });
    panel.appendChild(list); panel.appendChild(extra);
    VM.caption('Pick a demo to watch. Each one shows and tells.');
    var lastGroup = null;
    topic.chapters.forEach(function (ch, i) {
      if (ch.group && ch.group !== lastGroup) list.appendChild(h('div', { class: 'chapter-group', text: ch.group }));
      lastGroup = ch.group || null;
      list.appendChild(h('button', { class: 'chapter' + (ch.group ? ' grouped' : ''), type: 'button', 'data-i': i, 'aria-pressed': 'false',
        onclick: function () { play(i); } }, h('span', { class: 'play', text: '▶' }), h('span', { text: (i + 1) + '. ' + ch.title })));
    });
    function play(i) {
      VM.newRun();
      Array.prototype.forEach.call(list.querySelectorAll('.chapter'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-i') === String(i))); });
      extra.innerHTML = '';
      scene = topic.makeScene();
      VM.setScene(scene);
      var run = VM.runId;
      VM.guard(function () { return topic.chapters[i].run(scene, extra); }).then(function () {
        if (!VM.alive(run)) return;
        if (i + 1 < topic.chapters.length) {
          extra.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Next: ' + topic.chapters[i + 1].title + ' ▶', onclick: function () { play(i + 1); } }));
        } else {
          extra.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Try the challenge ★', onclick: function () { go(topic.id, 'challenge'); } }));
        }
        extra.appendChild(h('button', { class: 'btn', type: 'button', text: 'Watch again ⟲', onclick: function () { play(i); } }));
      });
    }
    VM.playChapter = play;
  }

  var PRAISE = ['Correct!', 'Yes!', 'Nice!', 'Exactly!', 'You got it!', 'Great thinking!'];
  function challengeMode(topic, panel) {
    var p = prog(topic.id);
    var head = h('div', { class: 'challenge-head' }), prompt = h('div', { class: 'prompt' }), answer = h('div', { class: 'answer' });
    panel.appendChild(head); panel.appendChild(prompt); panel.appendChild(answer);
    function renderHead() {
      head.innerHTML = '';
      var dots = h('span', { class: 'level-dots' });
      for (var i = 1; i <= 5; i++) dots.appendChild(h('i', { class: i <= p.level ? 'on' : '' }));
      head.appendChild(h('span', { class: 'level', text: 'Level ' + p.level }));
      head.appendChild(dots);
      head.appendChild(h('span', { class: 'streak', text: (p.streak ? '🔥 ' + p.streak + ' in a row  ' : '') + '★ ' + p.stars }));
      head.appendChild(h('span', { class: 'spacer' }));
      head.appendChild(h('span', { class: 'hint', text: '3 right in a row = next level' }));
    }
    renderHead();
    var run = VM.runId;
    if (topic.forceReal) scene.real = true;
    VM.guard(async function () {
      for (var n = 0; n < 1000; n++) {
        VM.check(run);
        var q = topic.question(p.level, scene);
        VM._q = q; VM._qCount = (VM._qCount || 0) + 1;
        prompt.textContent = q.text; answer.innerHTML = '';
        VM.caption(null);
        if (q.setup) await q.setup();
        VM.speakNow(q.spoken || q.text);
        var ans, type = q.input.type;
        if (type === 'number') ans = await VM.askNumber(answer, q.input);
        else if (type === 'choice') ans = await VM.askChoice(answer, q.input.options);
        else if (type === 'tap') {
          answer.appendChild(h('div', { class: 'hint', text: 'Tap the picture above. You can pinch to zoom first.' }));
          var t = await VM.askTap(); ans = q.fromTap(t.px, t.py);
        } else ans = await q.ask(answer, scene);
        var ok = !!q.check(ans);
        if (q.after) q.after(ans, ok);
        if (type === 'choice') {
          VM.markChoice(answer, ans, ok);
          if (!ok) q.input.options.forEach(function (o, i) { if (q.check(i)) VM.markChoice(answer, i, true); });
        }
        VM.requestDraw();
        if (ok) {
          p.stars++; p.streak++; p.misses = 0;
          var levelUp = false;
          if (p.streak >= 3 && p.level < 5) { p.level++; p.streak = 0; levelUp = true; }
          saveProgress(); renderHead();
          var word = VM.pick(PRAISE);
          VM.toast('★ ' + word, 'good');
          VM.speakNow(word);
          await VM.sleep(1100);
          if (levelUp) { VM.toast('Level up! Level ' + p.level, 'info', 1500); VM.speakNow('Level up! Level ' + p.level); await VM.sleep(1500); }
        } else {
          p.streak = 0; p.misses++;
          if (p.misses >= 2 && p.level > 1) { p.level--; p.misses = 0; }
          saveProgress(); renderHead();
          VM.toast('Not quite', 'bad');
          var yours = type === 'number' ? 'You said ' + fmt(ans) + '. ' : '';
          prompt.textContent = yours + 'The answer is ' + q.answerText + '. Watch why:';
          answer.querySelectorAll('button, input').forEach(function (b) { b.disabled = true; });
          await VM.say('Not quite. The answer is ' + q.answerText + '.');
          if (q.explain) await q.explain();
          await new Promise(function (res) {
            answer.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Next question ▶', onclick: res }));
          });
        }
        if (q.cleanup) q.cleanup();
        VM.check(run);
      }
    });
  }

  // ---------------------------------------------------------------- start
  function start() {
    VM.initStage();
    wireHeader();
    // URL hash like #2d/coords/watch jumps straight there (handy for testing)
    var m = /^#(\w+)\/(\w+)(?:\/(\w+))?/.exec(location.hash || '');
    if (m && topicById(m[2])) { nav.topic = m[2]; if (MODES.indexOf(m[3]) >= 0) nav.mode = m[3]; }
    enter();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
