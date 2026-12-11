/* Mathe Arcade: gemeinsames Modul fuer Konten, Alter und Fortschritt.
 *
 * Alle Daten bleiben im Browser dieses Geraets (localStorage). Es gibt keinen Server.
 * Die PIN ist nur ein Wechselschutz zwischen Geschwistern, kein Passwortschutz.
 * Datenformat bleibt abwaertskompatibel zu den alten Profilen (Schluessel unveraendert).
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'matheArcadeProfiles';
  var ACTIVE_KEY = 'matheArcadeActiveProfile';
  var UNLOCK_KEY = 'matheArcadeUnlocked'; // sessionStorage: Profil-ID, fuer die die PIN schon eingegeben wurde
  var MIN_AGE = 3, MAX_AGE = 99;

  var AVATARS = [
    '\u{1F600}', '\u{1F601}', '\u{1F602}', '\u{1F606}', '\u{1F60E}',
    '\u{1F9B8}', '\u{1F9B9}', '\u{1F9D1}', '\u{1F466}', '\u{1F467}',
    '\u{1F476}', '\u{1F9D2}', '\u{1F9D3}', '\u{1F9D4}', '\u{1F9D5}',
    '\u{1F436}', '\u{1F431}', '\u{1F43B}', '\u{1F984}', '\u{1F996}'
  ];

  /* Alle Spiele. minAge/maxAge: fuer dieses Alter ist das Spiel gedacht. levels: Anzahl Level. */
  var GAMES = [
    { id: 'dino',      title: 'Dino Zahlen-Jagd',          href: 'dino-zahlen-jagd.html',      minAge: 3, maxAge: 6,  levels: 8 },
    { id: 'farben',    title: 'Farben-Zauber',             href: 'farben-spiel.html',          minAge: 3, maxAge: 6,  levels: 10 },
    { id: 'formen',    title: 'Formen-Fabrik',             href: 'formen-fabrik.html',         minAge: 3, maxAge: 6,  levels: 6 },
    { id: 'monstertruck', title: 'Monster Truck Mathe',    href: 'monster-truck-mathe.html',   minAge: 4, maxAge: 7,  levels: 3 },
    { id: 'orte',      title: 'Wo gehört das hin?',   href: 'orte-spiel.html',            minAge: 4, maxAge: 7,  levels: 8 },
    { id: 'muster',    title: 'Muster-Zug',                href: 'muster-zug.html',            minAge: 4, maxAge: 8,  levels: 8 },
    { id: 'lesen',     title: 'Superhelden Lese-Abenteuer', href: 'superhelden-lesen.html',    minAge: 5, maxAge: 8,  levels: 8 },
    { id: 'uhrzeit',   title: 'Uhrzeiten-Held',            href: 'uhrzeit-spiel.html',         minAge: 5, maxAge: 9,  levels: 8 },
    { id: 'auto',      title: 'Auto Mathe-Rennen',         href: 'auto-mathe-rennen.html',     minAge: 6, maxAge: 10, levels: 10 },
    { id: 'einmaleins', title: 'Einmaleins-Rakete',        href: 'einmaleins-rakete.html',     minAge: 7, maxAge: 11, levels: 10 }
  ];

  var Arcade = { AVATARS: AVATARS, GAMES: GAMES, MIN_AGE: MIN_AGE, MAX_AGE: MAX_AGE, storageOk: true };
  var picked = {}; // gewaehltes Startlevel pro Spiel (nur fuer diese Seite)

  /* ---------- kleine Helfer ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function todayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function dayNumber(key) { // Tage seit 1970 fuer "YYYY-MM-DD" (zeitzonenfrei)
    var p = key.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function findGame(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  /* ---------- Speicher (alles mit try/catch: Safari privat, volle Platte usw.) ---------- */
  function readAll() {
    try {
      var raw = JSON.parse(global.localStorage.getItem(STORAGE_KEY));
      return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) { return {}; }
  }
  function writeAll(all) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      Arcade.storageOk = true;
      return true;
    } catch (e) { Arcade.storageOk = false; return false; }
  }
  function getActiveId() {
    try { return global.localStorage.getItem(ACTIVE_KEY) || null; } catch (e) { return null; }
  }
  function setActiveId(id) {
    try { global.localStorage.setItem(ACTIVE_KEY, id || ''); } catch (e) { Arcade.storageOk = false; }
  }
  function getUnlocked() {
    try { return global.sessionStorage.getItem(UNLOCK_KEY) || null; } catch (e) { return null; }
  }
  function setUnlocked(id) {
    try {
      if (id) global.sessionStorage.setItem(UNLOCK_KEY, id); else global.sessionStorage.removeItem(UNLOCK_KEY);
    } catch (e) { /* ohne sessionStorage faellt die PIN-Abfrage bei jeder Seite neu an */ }
  }

  /* Altes oder kaputtes Profil in ein gueltiges Format bringen. */
  function normalize(p, id) {
    if (!p || typeof p !== 'object') return null;
    var out = {
      id: String(p.id || id),
      name: String(p.name == null ? '' : p.name).slice(0, 16),
      avatar: AVATARS.indexOf(p.avatar) >= 0 ? p.avatar : (typeof p.avatar === 'string' && p.avatar ? p.avatar.slice(0, 4) : AVATARS[0]),
      created: Number(p.created) || Date.now(),
      age: null, ageAt: null,
      pinHash: typeof p.pinHash === 'string' ? p.pinHash : null,
      pinSalt: typeof p.pinSalt === 'string' ? p.pinSalt : null,
      games: {},
      stats: { lastDay: null, dayStreak: 0 }
    };
    if (!out.name.trim()) out.name = 'Spieler';
    var age = Math.round(Number(p.age));
    if (isFinite(age) && age >= MIN_AGE && age <= MAX_AGE) { out.age = age; out.ageAt = Number(p.ageAt) || out.created; }
    if (!out.pinHash || !out.pinSalt) { out.pinHash = null; out.pinSalt = null; }
    var g = (p.games && typeof p.games === 'object') ? p.games : {};
    Object.keys(g).forEach(function (k) {
      var e = g[k] || {};
      out.games[k] = {
        bestScore: Math.max(0, Number(e.bestScore) || 0),
        totalRight: Math.max(0, Number(e.totalRight) || 0),
        gamesPlayed: Math.max(0, Number(e.gamesPlayed) || 0),
        maxLevel: Math.max(0, Number(e.maxLevel) || 0),
        lastPlayed: Number(e.lastPlayed) || 0
      };
    });
    if (p.stats && typeof p.stats === 'object') {
      out.stats.lastDay = typeof p.stats.lastDay === 'string' ? p.stats.lastDay : null;
      out.stats.dayStreak = Math.max(0, Number(p.stats.dayStreak) || 0);
    }
    return out;
  }

  function loadProfiles() {
    var raw = readAll(), out = {};
    Object.keys(raw).forEach(function (id) {
      var p = normalize(raw[id], id);
      if (p) out[p.id] = p;
    });
    return out;
  }

  /* ---------- Alter ---------- */
  /* Das Alter wird einmal eingegeben und laeuft danach selbst weiter (volle Jahre seit Eingabe). */
  function ageNow(p, now) {
    if (!p || p.age == null) return null;
    var years = Math.floor(((now || Date.now()) - p.ageAt) / (365.25 * 86400000));
    return clamp(p.age + Math.max(0, years), MIN_AGE, MAX_AGE);
  }
  function startLevelForAge(gameId, age) {
    var g = findGame(gameId);
    if (!g || age == null) return 1;
    var span = g.maxAge - g.minAge + 1;
    var frac = (age - g.minAge) / span;
    if (frac <= 0) return 1;
    return clamp(1 + Math.floor(frac * g.levels * 0.6), 1, g.levels);
  }
  /* Passt das Spiel zum Alter? 'ok', 'young' (Spiel ist eher fuer Aeltere), 'old' (eher fuer Juengere) */
  function fitFor(gameId, age) {
    var g = findGame(gameId);
    if (!g || age == null) return 'ok';
    if (age < g.minAge - 1) return 'young';
    if (age > g.maxAge + 1) return 'old';
    return 'ok';
  }
  /* Sortierung fuer die Startseite: passende Spiele zuerst, nach Naehe zur Altersmitte. */
  function gamesForAge(age) {
    var list = GAMES.slice();
    if (age == null) return list;
    list.sort(function (a, b) {
      var fa = fitFor(a.id, age) === 'ok' ? 0 : 1, fb = fitFor(b.id, age) === 'ok' ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return Math.abs(age - (a.minAge + a.maxAge) / 2) - Math.abs(age - (b.minAge + b.maxAge) / 2);
    });
    return list;
  }

  /* ---------- PIN ---------- */
  function fnv(str) { // Notloesung, wenn crypto.subtle fehlt (z.B. file:// in manchen Browsern)
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return 'f1:' + h.toString(16);
  }
  function hashPin(pin, salt) {
    var text = 'mathearcade:' + salt + ':' + pin;
    try {
      if (global.crypto && global.crypto.subtle && global.TextEncoder) {
        return global.crypto.subtle.digest('SHA-256', new global.TextEncoder().encode(text)).then(function (buf) {
          var bytes = new Uint8Array(buf), hex = '';
          for (var i = 0; i < bytes.length; i++) hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
          return 's2:' + hex;
        });
      }
    } catch (e) { /* weiter zur Notloesung */ }
    return Promise.resolve(fnv(text));
  }
  function validPin(pin) { return /^\d{4}$/.test(String(pin)); }
  function randomSalt() {
    var s = '';
    try {
      var a = new Uint8Array(8); global.crypto.getRandomValues(a);
      for (var i = 0; i < a.length; i++) s += a[i].toString(16);
    } catch (e) { s = String(Math.random()).slice(2, 12) + Date.now().toString(16); }
    return s;
  }
  function verifyPin(id, pin) {
    var p = loadProfiles()[id];
    if (!p) return Promise.resolve(false);
    if (!p.pinHash) return Promise.resolve(true);
    return hashPin(String(pin), p.pinSalt).then(function (h) { return h === p.pinHash; });
  }

  /* ---------- Konten ---------- */
  function validateName(name) {
    var n = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (!n) return { ok: false, error: 'Bitte einen Namen eingeben.' };
    if (n.length > 16) return { ok: false, error: 'Der Name darf höchstens 16 Zeichen haben.' };
    return { ok: true, value: n };
  }
  function validateAge(age) {
    var a = Number(age);
    if (!isFinite(a) || Math.floor(a) !== a || a < MIN_AGE || a > MAX_AGE) {
      return { ok: false, error: 'Bitte ein Alter zwischen ' + MIN_AGE + ' und ' + MAX_AGE + ' wählen.' };
    }
    return { ok: true, value: a };
  }
  function nameTaken(profiles, name, exceptId) {
    var low = name.toLowerCase();
    return Object.keys(profiles).some(function (id) { return id !== exceptId && profiles[id].name.toLowerCase() === low; });
  }

  /* data: {name, age, avatar, pin (optional)} -> Promise<{ok, id | error}> */
  function createProfile(data) {
    var n = validateName(data.name); if (!n.ok) return Promise.resolve(n);
    var a = validateAge(data.age); if (!a.ok) return Promise.resolve(a);
    var profiles = loadProfiles();
    if (nameTaken(profiles, n.value, null)) return Promise.resolve({ ok: false, error: 'Diesen Namen gibt es schon. Bitte einen anderen wählen.' });
    var hasPin = data.pin != null && data.pin !== '';
    if (hasPin && !validPin(data.pin)) return Promise.resolve({ ok: false, error: 'Die PIN besteht aus genau 4 Ziffern.' });
    var id = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var p = normalize({ id: id, name: n.value, avatar: data.avatar, created: Date.now(), age: a.value, ageAt: Date.now() }, id);
    var done = function () {
      var all = readAll(); all[id] = p;
      if (!writeAll(all)) return { ok: false, error: 'Speichern nicht möglich. Ist der Browser im privaten Modus?' };
      setActiveId(id); setUnlocked(id);
      return { ok: true, id: id };
    };
    if (!hasPin) return Promise.resolve(done());
    p.pinSalt = randomSalt();
    return hashPin(String(data.pin), p.pinSalt).then(function (h) { p.pinHash = h; return done(); });
  }

  /* patch: {name, age, avatar} (alles optional) */
  function updateProfile(id, patch) {
    var all = readAll(), profiles = loadProfiles();
    if (!profiles[id]) return { ok: false, error: 'Profil nicht gefunden.' };
    var p = profiles[id];
    if (patch.name != null) {
      var n = validateName(patch.name); if (!n.ok) return n;
      if (nameTaken(profiles, n.value, id)) return { ok: false, error: 'Diesen Namen gibt es schon.' };
      p.name = n.value;
    }
    if (patch.age != null) {
      var a = validateAge(patch.age); if (!a.ok) return a;
      p.age = a.value; p.ageAt = Date.now();
    }
    if (patch.avatar != null) p.avatar = patch.avatar;
    all[id] = p;
    return writeAll(all) ? { ok: true } : { ok: false, error: 'Speichern nicht möglich.' };
  }

  /* PIN setzen, aendern oder entfernen (newPin = null). Hat das Profil schon eine PIN, muss oldPin stimmen. */
  function setPin(id, oldPin, newPin) {
    var profiles = loadProfiles(), p = profiles[id];
    if (!p) return Promise.resolve({ ok: false, error: 'Profil nicht gefunden.' });
    if (newPin != null && newPin !== '' && !validPin(newPin)) return Promise.resolve({ ok: false, error: 'Die PIN besteht aus genau 4 Ziffern.' });
    return verifyPin(id, oldPin).then(function (good) {
      if (!good) return { ok: false, error: 'Die alte PIN stimmt nicht.' };
      var all = readAll();
      if (newPin == null || newPin === '') {
        p.pinHash = null; p.pinSalt = null; all[id] = p;
        return writeAll(all) ? { ok: true } : { ok: false, error: 'Speichern nicht möglich.' };
      }
      p.pinSalt = randomSalt();
      return hashPin(String(newPin), p.pinSalt).then(function (h) {
        p.pinHash = h; all[id] = p;
        return writeAll(all) ? { ok: true } : { ok: false, error: 'Speichern nicht möglich.' };
      });
    });
  }

  /* Anmelden: bei PIN-Profil muss die PIN stimmen. */
  function login(id, pin) {
    var p = loadProfiles()[id];
    if (!p) return Promise.resolve({ ok: false, error: 'Profil nicht gefunden.' });
    return verifyPin(id, pin).then(function (good) {
      if (!good) return { ok: false, error: 'Falsche PIN. Versuch es nochmal.' };
      setActiveId(id); setUnlocked(id);
      return { ok: true };
    });
  }
  function logout() { setActiveId(''); setUnlocked(null); }

  /* Loeschen: bei PIN-Profil nur mit richtiger PIN. */
  function deleteProfile(id, pin) {
    return verifyPin(id, pin).then(function (good) {
      if (!good) return { ok: false, error: 'Falsche PIN.' };
      var all = readAll(); delete all[id];
      writeAll(all);
      if (getActiveId() === id) logout();
      return { ok: true };
    });
  }
  function deleteEverything() {
    try { global.localStorage.removeItem(STORAGE_KEY); global.localStorage.removeItem(ACTIVE_KEY); } catch (e) { /* nichts */ }
    setUnlocked(null);
  }

  /* Aktives Profil: nur wenn es existiert und (ohne PIN oder in dieser Sitzung entsperrt) ist. */
  function getActiveProfile() {
    var id = getActiveId(); if (!id) return null;
    var p = loadProfiles()[id]; if (!p) return null;
    if (p.pinHash && getUnlocked() !== id) return null;
    return p;
  }
  /* Aktive ID auch wenn noch gesperrt (fuer die Hinweise "bitte PIN eingeben"). */
  function getLockedActive() {
    var id = getActiveId(); if (!id) return null;
    var p = loadProfiles()[id];
    return (p && p.pinHash && getUnlocked() !== id) ? p : null;
  }
  function getAge(p) { return ageNow(p || getActiveProfile()); }

  /* ---------- Fortschritt ---------- */
  /* res: {score, correct, level}. Gibt true zurueck, wenn gespeichert wurde. */
  function saveResult(gameId, res) {
    var p = getActiveProfile(); if (!p) return false;
    var all = readAll();
    var g = p.games[gameId] || { bestScore: 0, totalRight: 0, gamesPlayed: 0, maxLevel: 0, lastPlayed: 0 };
    var score = Math.max(0, Math.round(Number(res && res.score) || 0));
    var correct = Math.max(0, Math.round(Number(res && res.correct) || 0));
    var gm = findGame(gameId);
    var level = Math.max(0, Math.round(Number(res && res.level) || 0));
    if (gm) level = Math.min(level, gm.levels);
    g.bestScore = Math.max(g.bestScore, score);
    g.totalRight += correct;
    g.gamesPlayed += 1;
    g.maxLevel = Math.max(g.maxLevel, level);
    g.lastPlayed = Date.now();
    p.games[gameId] = g;
    var today = todayKey();
    if (p.stats.lastDay !== today) {
      var gap = p.stats.lastDay ? dayNumber(today) - dayNumber(p.stats.lastDay) : null;
      p.stats.dayStreak = (gap === 1) ? p.stats.dayStreak + 1 : 1;
      p.stats.lastDay = today;
    }
    all[p.id] = p;
    return writeAll(all);
  }
  function totals(p) {
    var t = { score: 0, right: 0, played: 0 };
    Object.keys(p.games).forEach(function (k) {
      t.score += p.games[k].bestScore; t.right += p.games[k].totalRight; t.played += p.games[k].gamesPlayed;
    });
    return t;
  }

  /* Empfohlenes Startlevel: Alter bestimmt die Basis, bereits erreichte Level werden fortgesetzt. */
  function recommendedLevel(gameId, total) {
    var p = getActiveProfile();
    var gm = findGame(gameId);
    var max = total || (gm ? gm.levels : 1);
    if (!p) return 1;
    var base = startLevelForAge(gameId, ageNow(p));
    var reached = p.games[gameId] ? p.games[gameId].maxLevel : 0;
    return clamp(Math.max(base, reached), 1, max);
  }
  function startLevel(gameId, total) {
    var max = total || (findGame(gameId) ? findGame(gameId).levels : 1);
    if (picked[gameId] != null) return clamp(picked[gameId], 1, max);
    return recommendedLevel(gameId, max);
  }

  /* ---------- Sichern und Wiederherstellen ---------- */
  function exportData() {
    return JSON.stringify({ app: 'matheArcade', version: 2, exported: new Date().toISOString(), profiles: readAll() });
  }
  /* Fuegt Profile aus einer Sicherung hinzu. Vorhandene mit gleicher ID bleiben unveraendert. */
  function importData(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'Die Datei ist keine gültige Sicherung.' }; }
    if (!data || data.app !== 'matheArcade' || !data.profiles || typeof data.profiles !== 'object') {
      return { ok: false, error: 'Die Datei ist keine Mathe-Arcade-Sicherung.' };
    }
    var all = readAll(), added = 0, skipped = 0;
    Object.keys(data.profiles).forEach(function (id) {
      var p = normalize(data.profiles[id], id);
      if (!p) return;
      var taken = Object.keys(all).some(function (k) { return k !== p.id && normalize(all[k], k).name.toLowerCase() === p.name.toLowerCase(); });
      if (all[p.id] || taken) { skipped++; return; }
      all[p.id] = p; added++;
    });
    if (!writeAll(all)) return { ok: false, error: 'Speichern nicht möglich.' };
    return { ok: true, added: added, skipped: skipped };
  }

  /* ---------- Profil-Anzeige und Startlevel-Auswahl in den Spielen ---------- */
  function injectStyle() {
    if (document.getElementById('arc-style')) return;
    var s = document.createElement('style'); s.id = 'arc-style';
    s.textContent =
      '.arc-badge{display:flex;align-items:center;gap:12px;justify-content:center;margin:0 auto 10px;max-width:420px;padding:10px 14px;border-radius:16px;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.2);color:inherit;text-align:left}' +
      '.arc-badge .arc-av{font-size:2.2rem;line-height:1}.arc-badge .arc-name{font-weight:800;font-size:1.05rem}.arc-badge .arc-sub{font-size:.8rem;opacity:.8;font-weight:700}' +
      '.arc-warn{max-width:420px;margin:0 auto 10px;padding:10px 14px;border-radius:12px;background:rgba(255,200,0,.14);border:1.5px solid rgba(255,200,0,.5);font-size:.9rem;font-weight:700;text-align:center;color:inherit}' +
      '.arc-warn a{color:inherit;text-decoration:underline;font-weight:900}' +
      '.arc-level{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 auto 12px;max-width:420px;font-weight:800;color:inherit}' +
      '.arc-level button{width:48px;height:48px;border-radius:14px;border:2px solid rgba(255,255,255,.4);background:rgba(255,255,255,.1);color:inherit;font-size:1.5rem;font-weight:900;cursor:pointer;touch-action:manipulation}' +
      '.arc-level button:disabled{opacity:.35;cursor:default}.arc-level output{min-width:5.5em;text-align:center;font-size:1.05rem}' +
      '.arc-level small{display:block;font-size:.72rem;opacity:.8;font-weight:700}';
    document.head.appendChild(s);
  }
  /* Zeichnet Profil und Level-Auswahl in das Element mit der ID elId. */
  function renderBadge(elId, gameId, total) {
    var el = document.getElementById(elId); if (!el) return;
    injectStyle();
    var gm = findGame(gameId), max = total || (gm ? gm.levels : 1);
    var p = getActiveProfile();
    if (!p) {
      var locked = getLockedActive();
      el.innerHTML = '<div class="arc-warn">&#9888; ' +
        (locked ? 'Dieses Profil ist mit einer PIN geschützt.' : 'Kein Profil, Punkte werden nicht gespeichert.') +
        '<br><a href="index.html">Auf der Startseite ' + (locked ? 'anmelden' : 'Profil anlegen') + '</a></div>';
      return;
    }
    var age = ageNow(p), g = p.games[gameId] || {};
    var sub = (g.bestScore > 0 ? '⭐ Bestpunktzahl: ' + g.bestScore : 'Noch nicht gespielt') + (age != null ? ' · ' + age + ' Jahre' : '');
    var html = '<div class="arc-badge"><div class="arc-av">' + esc(p.avatar) + '</div><div><div class="arc-name">' + esc(p.name) + '</div><div class="arc-sub">' + esc(sub) + '</div></div></div>';
    if (age == null) {
      html += '<div class="arc-warn">Das Alter fehlt noch. <a href="index.html">Auf der Startseite ergänzen</a>, dann wählt das Spiel das passende Level.</div>';
    }
    if (max > 1) html += '<div class="arc-level" id="arc-level-' + esc(gameId) + '"></div>';
    el.innerHTML = html;
    if (max > 1) mountLevelPicker(gameId, max);
  }
  function mountLevelPicker(gameId, max) {
    var box = document.getElementById('arc-level-' + gameId); if (!box) return;
    var rec = recommendedLevel(gameId, max);
    if (picked[gameId] == null) picked[gameId] = rec;
    function draw() {
      var v = picked[gameId];
      box.innerHTML = '<button type="button" aria-label="Level niedriger" ' + (v <= 1 ? 'disabled' : '') + '>&minus;</button>' +
        '<output aria-live="polite">Start-Level ' + v + '<small>' + (v === rec ? 'passend für dich' : 'empfohlen: ' + rec) + '</small></output>' +
        '<button type="button" aria-label="Level höher" ' + (v >= max ? 'disabled' : '') + '>+</button>';
      var b = box.querySelectorAll('button');
      b[0].onclick = function () { picked[gameId] = clamp(picked[gameId] - 1, 1, max); draw(); };
      b[1].onclick = function () { picked[gameId] = clamp(picked[gameId] + 1, 1, max); draw(); };
    }
    draw();
  }

  /* ---------- Oeffentliche API ---------- */
  Arcade.esc = esc;
  Arcade.findGame = findGame;
  Arcade.loadProfiles = loadProfiles;
  Arcade.getActiveId = getActiveId;
  Arcade.getActiveProfile = getActiveProfile;
  Arcade.getLockedActive = getLockedActive;
  Arcade.createProfile = createProfile;
  Arcade.updateProfile = updateProfile;
  Arcade.setPin = setPin;
  Arcade.login = login;
  Arcade.logout = logout;
  Arcade.deleteProfile = deleteProfile;
  Arcade.deleteEverything = deleteEverything;
  Arcade.verifyPin = verifyPin;
  Arcade.validateName = validateName;
  Arcade.validateAge = validateAge;
  Arcade.ageNow = ageNow;
  Arcade.getAge = getAge;
  Arcade.startLevelForAge = startLevelForAge;
  Arcade.fitFor = fitFor;
  Arcade.gamesForAge = gamesForAge;
  Arcade.saveResult = saveResult;
  Arcade.totals = totals;
  Arcade.recommendedLevel = recommendedLevel;
  Arcade.startLevel = startLevel;
  Arcade.exportData = exportData;
  Arcade.importData = importData;
  Arcade.renderBadge = renderBadge;
  Arcade._normalize = normalize;
  Arcade._dayNumber = dayNumber;

  global.Arcade = Arcade;
  if (typeof module !== 'undefined' && module.exports) module.exports = Arcade;
})(typeof window !== 'undefined' ? window : globalThis);
