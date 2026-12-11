/* Quiz-Engine fuer die neuen Spiele. Erwartet shared/arcade.js (Profil, Alter, Speichern).
 *
 * QuizGame.init({
 *   gameId, title, emoji, subtitle, levels, rounds, levelNames:[...],
 *   make: function (level) -> Aufgabe (siehe shared/questions.js)
 * });
 */
(function (global) {
  'use strict';
  var MUTE_KEY = 'mathArcadeMuted';
  var PRAISE = ['Super', 'Klasse', 'Richtig', 'Toll gemacht', 'Genau', 'Wow'];
  var cfg, S, timer = null, voice = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return global.Arcade.esc(s); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function T(ms) { return ms * (typeof global.__timeScale === 'number' ? global.__timeScale : 1); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  var reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Ton ---------- */
  function muted() { try { return global.localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; } }
  function setMuted(v) { try { global.localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch (e) { /* ohne Speicher gilt es nur bis zum Neuladen */ } S.muted = v; }
  function pickVoice() {
    try {
      var vs = global.speechSynthesis.getVoices();
      voice = vs.find(function (v) { return /^de[-_]CH/i.test(v.lang); }) || vs.find(function (v) { return /^de/i.test(v.lang); }) || null;
    } catch (e) { /* kein Sprachausgabe-Modul */ }
  }
  function speak(text) {
    if (S.muted) return;
    try {
      var s = global.speechSynthesis; if (!s) return;
      if (!voice) pickVoice();
      s.cancel();
      var u = new global.SpeechSynthesisUtterance(text);
      u.lang = voice ? voice.lang : 'de-DE'; if (voice) u.voice = voice;
      u.rate = 0.88; u.pitch = 1.1; s.speak(u);
    } catch (e) { /* Sprachausgabe ist nur ein Extra */ }
  }
  var actx = null;
  function tone(f, t0, dur, type, vol) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.14, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function sfx(kind) {
    if (S.muted) return;
    try {
      actx = actx || new (global.AudioContext || global.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      if (kind === 'ok') [523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.09, 0.18); });
      else if (kind === 'no') tone(196, t, 0.25, 'sawtooth', 0.07);
      else if (kind === 'level') [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + i * 0.12, 0.26); });
    } catch (e) { /* ohne Ton weiterspielen */ }
  }
  function soundIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>' +
      (S.muted ? '<path d="M3 3L21 21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' : '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>') + '</svg>';
  }
  function drawSound() {
    var b = $('btnSound'); if (!b) return;
    b.innerHTML = soundIcon(); b.setAttribute('aria-pressed', String(S.muted));
    b.setAttribute('aria-label', S.muted ? 'Ton ist aus. Einschalten' : 'Ton ist an. Ausschalten');
  }

  /* ---------- Aufbau ---------- */
  function build() {
    document.title = cfg.title;
    $('app').innerHTML =
      '<section id="sStart" class="screen active">' +
        '<a class="back" href="index.html">&larr; Startseite</a>' +
        '<div class="center"><div class="big-emoji" aria-hidden="true">' + cfg.emoji + '</div><h1>' + esc(cfg.title) + '</h1><p>' + esc(cfg.subtitle) + '</p>' +
        '<div id="profileBadge"></div><button class="btn" id="btnStart" type="button">Los geht’s!</button></div>' +
      '</section>' +
      '<section id="sGame" class="screen">' +
        '<header class="hud"><a class="btn ghost icon" href="index.html" aria-label="Zur Startseite">&times;</a>' +
        '<div class="chip level"><span id="hudLevel"></span><span class="dots" id="hudDots" aria-hidden="true"></span></div>' +
        '<div class="chip">⭐ <b id="hudScore">0</b></div><div class="chip">Serie <b id="hudStreak">0</b></div>' +
        '<button class="btn ghost icon" id="btnSound" type="button"></button></header>' +
        '<div class="progress" aria-hidden="true"><div id="bar"></div></div>' +
        '<div class="stage"><div class="prompt"><h2 id="prompt" tabindex="-1"></h2><button class="btn ghost icon" id="btnSay" type="button" aria-label="Aufgabe vorlesen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>' +
        '<div class="visual" id="visual"></div><div class="opts" id="opts"></div><div class="feedback" id="feedback" aria-hidden="true"></div></div>' +
      '</section>' +
      '<section id="sWin" class="screen"><div class="center"><div class="big-emoji" aria-hidden="true" id="winEmoji"></div><h1 id="winTitle" tabindex="-1"></h1>' +
        '<div class="stars" id="winStars" role="img"></div><div class="record" id="winRecord" hidden>Neuer Rekord!</div>' +
        '<div class="stats"><div class="stat"><span>Punkte</span><b id="stScore">0</b></div><div class="stat"><span>Gleich richtig</span><b id="stFirst">0</b></div>' +
        '<div class="stat"><span>Beste Serie</span><b id="stStreak">0</b></div><div class="stat"><span>Gelöst</span><b id="stSolved">0</b></div></div>' +
        '<div class="stack"><button class="btn" id="btnAgain" type="button">Nochmal spielen</button><a class="btn ghost" href="index.html">Zur Startseite</a></div></div></section>' +
      '<div class="overlay" id="luOverlay" role="dialog" aria-modal="true" aria-labelledby="luTitle"><div class="box"><div class="big-emoji" aria-hidden="true">\u{1F389}</div><h2 id="luTitle"></h2><p id="luText"></p><button class="btn" id="btnNext" type="button">Weiter</button></div></div>' +
      '<div id="fx" aria-hidden="true"></div><div id="live" class="sr-only" aria-live="polite"></div>';
  }
  function show(id) {
    ['sStart', 'sGame', 'sWin'].forEach(function (s) { $(s).classList.toggle('active', s === id); });
    global.scrollTo(0, 0);
  }
  function say(t) { $('live').textContent = t; }
  function setFeedback(text, kind) { var f = $('feedback'); f.textContent = text; f.className = 'feedback' + (kind ? ' ' + kind : ''); if (text) say(text); }

  /* ---------- Spielablauf ---------- */
  function totalRounds() { return (cfg.levels - S.startLevel + 1) * cfg.rounds; }
  function doneRounds() { return (S.level - S.startLevel) * cfg.rounds + S.round; }
  function levelName(l) { return (cfg.levelNames && cfg.levelNames[l - 1]) || ('Level ' + l); }

  function updateHud() {
    $('hudLevel').textContent = 'Level ' + S.level + ' · ' + levelName(S.level);
    $('hudScore').textContent = S.score; $('hudStreak').textContent = S.streak;
    var d = $('hudDots'); d.innerHTML = '';
    for (var i = 0; i < cfg.rounds; i++) { var e = document.createElement('i'); e.className = i < S.round ? 'on' : (i === S.round && !S.locked ? 'cur' : ''); d.appendChild(e); }
    $('bar').style.width = Math.round(100 * doneRounds() / totalRounds()) + '%';
  }
  function start() {
    clearTimeout(timer);
    S.startLevel = clamp(global.Arcade.startLevel(cfg.gameId, cfg.levels), 1, cfg.levels);
    S.level = S.startLevel; S.round = 0; S.score = 0; S.firstTry = 0; S.solved = 0; S.streak = 0; S.bestStreak = 0; S.used = {};
    var p = global.Arcade.getActiveProfile(); S.name = p ? p.name : '';
    show('sGame'); next();
  }
  function makeUnique() {
    var q = null;
    for (var i = 0; i < 40; i++) { q = cfg.make(S.level); if (!S.used[S.level + ':' + q.key] && q.key !== S.lastKey) break; }
    S.lastKey = q.key;
    S.used[S.level + ':' + q.key] = true;
    return q;
  }
  function next() {
    if (S.round >= cfg.rounds) {
      if (S.level < cfg.levels) return levelUp();
      return win();
    }
    var q = S.q = makeUnique();
    S.attempts = 0; S.locked = false;
    $('prompt').textContent = q.prompt;
    $('visual').innerHTML = q.visual || '';
    var box = $('opts'); box.innerHTML = ''; box.className = 'opts cols-' + q.cols;
    q.options.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'opt ' + q.kind;
      b.setAttribute('aria-label', o.label);
      if (o.html) b.innerHTML = o.html; else b.textContent = o.text;
      b.onclick = function () { answer(o.value, b); };
      b.dataset.value = String(o.value);
      box.appendChild(b);
    });
    setFeedback('', '');
    updateHud();
    speak(q.say);
  }
  function lockAll() { Array.prototype.forEach.call(document.querySelectorAll('.opt'), function (b) { b.disabled = true; }); }
  function burst(el) {
    if (reduced) return;
    var r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, fx = $('fx');
    for (var i = 0; i < 9; i++) {
      var p = document.createElement('span'); p.className = 'spark'; p.textContent = '★';
      var a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 90;
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px'); p.style.setProperty('--dy', Math.round(Math.sin(a) * d - 25) + 'px');
      fx.appendChild(p); setTimeout(function (n) { return function () { n.remove(); }; }(p), 900);
    }
  }
  function answer(value, btn) {
    if (S.locked || !S.q) return;
    S.attempts++;
    if (value === S.q.answer) {
      S.locked = true;
      var first = S.attempts === 1;
      if (first) { S.streak++; S.firstTry++; S.bestStreak = Math.max(S.bestStreak, S.streak); }
      S.solved++;
      var pts = first ? 10 + (S.streak >= 3 ? 5 : 0) : 5; S.score += pts;
      lockAll(); btn.classList.add('right');
      var msg = pick(PRAISE) + (S.name ? ', ' + S.name : '') + '!';
      setFeedback(msg + '  +' + pts, 'good'); sfx('ok'); speak(msg); burst(btn);
      resolve(1700);
    } else {
      S.streak = 0; btn.classList.add('wrong'); btn.disabled = true; sfx('no');
      if (S.attempts >= 2) {
        S.locked = true; lockAll();
        var right = document.querySelector('.opt[data-value="' + String(S.q.answer) + '"]'); if (right) right.classList.add('right');
        setFeedback('Das ist die richtige Antwort. Weiter geht’s!', 'bad'); speak('Das ist die richtige Antwort.');
        resolve(2600);
      } else {
        setFeedback('Fast! Versuch es nochmal.', 'bad'); speak('Fast! Versuch es nochmal.');
        updateHud();
      }
    }
  }
  function resolve(ms) { S.round++; updateHud(); clearTimeout(timer); timer = setTimeout(next, T(ms)); }

  function levelUp() {
    var done = S.level; S.q = null;
    $('luTitle').textContent = 'Level ' + done + ' geschafft!';
    $('luText').textContent = 'Als Nächstes: Level ' + (done + 1) + ', ' + levelName(done + 1) + '.';
    $('luOverlay').classList.add('show'); sfx('level');
    speak('Level ' + done + ' geschafft' + (S.name ? ', ' + S.name : '') + '!');
    $('btnNext').focus();
  }
  function closeLevelUp() { $('luOverlay').classList.remove('show'); S.level++; S.round = 0; next(); }

  function win() {
    S.q = null;
    var prev = global.Arcade.getActiveProfile(), before = prev && prev.games[cfg.gameId] ? prev.games[cfg.gameId].bestScore : 0;
    var saved = global.Arcade.saveResult(cfg.gameId, { score: S.score, correct: S.solved, level: S.level });
    var ratio = S.firstTry / totalRounds(), rating = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
    $('winEmoji').textContent = rating === 3 ? '\u{1F3C6}' : rating === 2 ? '\u{1F31F}' : '\u{1F44D}';
    $('winTitle').textContent = rating === 3 ? 'Super gemacht' + (S.name ? ', ' + S.name : '') + '!' : rating === 2 ? 'Stark gespielt' + (S.name ? ', ' + S.name : '') + '!' : 'Geschafft' + (S.name ? ', ' + S.name : '') + '!';
    var st = $('winStars'); st.innerHTML = ''; st.setAttribute('aria-label', rating + ' von 3 Sternen');
    for (var i = 0; i < 3; i++) { var s = document.createElement('i'); s.textContent = '★'; if (i >= rating) s.className = 'off'; st.appendChild(s); }
    $('winRecord').hidden = !(saved && S.score > before);
    $('stScore').textContent = S.score; $('stFirst').textContent = S.firstTry + ' von ' + totalRounds();
    $('stStreak').textContent = S.bestStreak; $('stSolved').textContent = S.solved + ' von ' + totalRounds();
    sfx('level'); speak($('winTitle').textContent);
    show('sWin'); $('winTitle').focus();
  }

  function init(config) {
    cfg = config;
    S = { muted: muted(), level: 1, startLevel: 1, round: 0, score: 0, streak: 0, bestStreak: 0, firstTry: 0, solved: 0, attempts: 0, locked: true, q: null, used: {}, name: '' };
    build();
    global.Arcade.renderBadge('profileBadge', cfg.gameId, cfg.levels);
    drawSound();
    $('btnStart').onclick = start;
    $('btnAgain').onclick = function () { show('sStart'); global.Arcade.renderBadge('profileBadge', cfg.gameId, cfg.levels); };
    $('btnNext').onclick = closeLevelUp;
    $('btnSay').onclick = function () { if (S.q) speak(S.q.say); };
    $('btnSound').onclick = function () { setMuted(!S.muted); if (S.muted) { try { global.speechSynthesis.cancel(); } catch (e) { /* nichts */ } } drawSound(); if (!S.muted) sfx('ok'); };
    try { if (global.speechSynthesis) { global.speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } } catch (e) { /* nichts */ }
  }

  global.QuizGame = { init: init, state: function () { return S; } };
})(window);
