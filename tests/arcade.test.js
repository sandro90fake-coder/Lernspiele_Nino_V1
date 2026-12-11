/* Tests fuer shared/arcade.js. Start: node tests/arcade.test.js (keine Abhaengigkeiten). */
'use strict';
var assert = require('assert');
function store() { var d = {}; return { getItem: function (k) { return k in d ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); }, removeItem: function (k) { delete d[k]; }, _d: d }; }
global.localStorage = store(); global.sessionStorage = store();
var Arcade = require('../shared/arcade.js');
var passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } }
function reset() { global.localStorage = store(); global.sessionStorage = store(); }

(async function () {
  await t('Profil anlegen, Name und Alter werden geprueft', async function () {
    reset();
    assert.strictEqual((await Arcade.createProfile({ name: '  ', age: 5 })).ok, false);
    assert.strictEqual((await Arcade.createProfile({ name: 'X'.repeat(17), age: 5 })).ok, false);
    assert.strictEqual((await Arcade.createProfile({ name: 'Nino', age: 2 })).ok, false);
    assert.strictEqual((await Arcade.createProfile({ name: 'Nino', age: 5.5 })).ok, false);
    var r = await Arcade.createProfile({ name: ' Nino ', age: 5, avatar: Arcade.AVATARS[5] });
    assert.ok(r.ok); var p = Arcade.getActiveProfile();
    assert.strictEqual(p.name, 'Nino'); assert.strictEqual(Arcade.getAge(p), 5);
  });
  await t('Doppelter Name (ohne Gross/Klein) wird abgelehnt', async function () {
    reset(); await Arcade.createProfile({ name: 'Nino', age: 5 });
    var r = await Arcade.createProfile({ name: 'nino', age: 7 }); assert.strictEqual(r.ok, false);
  });
  await t('PIN: nur 4 Ziffern, Anmeldung sperrt und entsperrt', async function () {
    reset();
    assert.strictEqual((await Arcade.createProfile({ name: 'A', age: 6, pin: '12' })).ok, false);
    var r = await Arcade.createProfile({ name: 'A', age: 6, pin: '1234' }); assert.ok(r.ok);
    var pr = Arcade.loadProfiles()[r.id];
    assert.ok(pr.pinHash && pr.pinHash.indexOf('1234') < 0, 'PIN darf nicht im Klartext stehen');
    Arcade.logout(); assert.strictEqual(Arcade.getActiveProfile(), null);
    assert.strictEqual((await Arcade.login(r.id, '0000')).ok, false); assert.strictEqual(Arcade.getActiveProfile(), null);
    assert.strictEqual((await Arcade.login(r.id, '1234')).ok, true); assert.ok(Arcade.getActiveProfile());
    // neue Browser-Sitzung: Profil aktiv, aber gesperrt
    global.sessionStorage = store(); assert.strictEqual(Arcade.getActiveProfile(), null); assert.ok(Arcade.getLockedActive());
  });
  await t('PIN aendern, entfernen; Loeschen braucht PIN', async function () {
    reset(); var r = await Arcade.createProfile({ name: 'B', age: 8, pin: '1111' });
    assert.strictEqual((await Arcade.setPin(r.id, '9999', '2222')).ok, false);
    assert.ok((await Arcade.setPin(r.id, '1111', '2222')).ok);
    assert.strictEqual((await Arcade.verifyPin(r.id, '1111')), false); assert.strictEqual((await Arcade.verifyPin(r.id, '2222')), true);
    assert.strictEqual((await Arcade.deleteProfile(r.id, '0000')).ok, false);
    assert.ok((await Arcade.setPin(r.id, '2222', null)).ok); assert.strictEqual(Arcade.loadProfiles()[r.id].pinHash, null);
    assert.ok((await Arcade.deleteProfile(r.id)).ok); assert.strictEqual(Object.keys(Arcade.loadProfiles()).length, 0);
  });
  await t('Altes Profil ohne Alter wird uebernommen (Migration)', async function () {
    reset();
    localStorage.setItem('matheArcadeProfiles', JSON.stringify({ p_1: { id: 'p_1', name: 'Alt', avatar: '\u{1F600}', created: 1, games: { dino: { bestScore: 40, totalRight: 12, gamesPlayed: 2 } } } }));
    localStorage.setItem('matheArcadeActiveProfile', 'p_1');
    var p = Arcade.getActiveProfile(); assert.ok(p); assert.strictEqual(Arcade.getAge(p), null);
    assert.strictEqual(p.games.dino.bestScore, 40); assert.strictEqual(p.games.dino.maxLevel, 0);
    assert.strictEqual(Arcade.recommendedLevel('dino', 8), 1);
    assert.ok(Arcade.updateProfile('p_1', { age: 5 }).ok); assert.strictEqual(Arcade.getAge(Arcade.getActiveProfile()), 5);
  });
  await t('Kaputte Daten stuerzen nicht ab', async function () {
    reset(); localStorage.setItem('matheArcadeProfiles', '{kaputt'); assert.deepStrictEqual(Arcade.loadProfiles(), {});
    localStorage.setItem('matheArcadeProfiles', JSON.stringify({ a: null, b: 5, c: { name: '<b>x</b>', games: { dino: { bestScore: 'abc' } } } }));
    var all = Arcade.loadProfiles(); assert.strictEqual(Object.keys(all).length, 1); assert.strictEqual(all.c.games.dino.bestScore, 0);
    assert.strictEqual(Arcade.esc('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  });
  await t('Alter laeuft mit der Zeit weiter', async function () {
    var p = { age: 5, ageAt: Date.UTC(2026, 0, 1) };
    assert.strictEqual(Arcade.ageNow(p, Date.UTC(2026, 11, 31)), 5);
    assert.strictEqual(Arcade.ageNow(p, Date.UTC(2027, 0, 3)), 6);
    assert.strictEqual(Arcade.ageNow(p, Date.UTC(2029, 5, 1)), 8);
  });
  await t('Startlevel steigt mit dem Alter und bleibt im Bereich', async function () {
    Arcade.GAMES.forEach(function (g) {
      var prev = 0;
      for (var age = 3; age <= 14; age++) {
        var l = Arcade.startLevelForAge(g.id, age);
        assert.ok(l >= 1 && l <= g.levels, g.id + ' Alter ' + age + ' Level ' + l);
        assert.ok(l >= prev, g.id + ' nicht monoton'); prev = l;
      }
      assert.strictEqual(Arcade.startLevelForAge(g.id, g.minAge), 1, g.id + ' startet bei Mindestalter auf 1');
    });
    assert.strictEqual(Arcade.startLevelForAge('dino', null), 1);
  });
  await t('Passende Spiele stehen zuerst', async function () {
    var l5 = Arcade.gamesForAge(5).map(function (g) { return g.id; });
    assert.ok(l5.indexOf('dino') < l5.indexOf('einmaleins')); assert.ok(l5.indexOf('einmaleins') === l5.length - 1);
    assert.strictEqual(Arcade.fitFor('einmaleins', 5), 'young'); assert.strictEqual(Arcade.fitFor('dino', 10), 'old'); assert.strictEqual(Arcade.fitFor('dino', 5), 'ok');
  });
  await t('Ergebnis speichern: Bestwert, Level, Tages-Serie', async function () {
    reset(); await Arcade.createProfile({ name: 'C', age: 6 });
    assert.ok(Arcade.saveResult('auto', { score: 50, correct: 5, level: 4 }));
    assert.ok(Arcade.saveResult('auto', { score: 30, correct: 3, level: 2 }));
    var g = Arcade.getActiveProfile().games.auto;
    assert.deepStrictEqual([g.bestScore, g.totalRight, g.gamesPlayed, g.maxLevel], [50, 8, 2, 4]);
    assert.strictEqual(Arcade.getActiveProfile().stats.dayStreak, 1);
    assert.ok(Arcade.saveResult('auto', { score: 1, correct: 0, level: 99 })); assert.strictEqual(Arcade.getActiveProfile().games.auto.maxLevel, 10, 'Level wird auf Spielmaximum begrenzt');
    assert.strictEqual(Arcade.recommendedLevel('auto', 10), 10);
  });
  await t('Ohne Profil wird nichts gespeichert', async function () { reset(); assert.strictEqual(Arcade.saveResult('auto', { score: 5 }), false); });
  await t('Tagesserie: gestern erhoeht, Luecke setzt zurueck', async function () {
    reset(); var r = await Arcade.createProfile({ name: 'D', age: 7 });
    var all = JSON.parse(localStorage.getItem('matheArcadeProfiles')); var d = new Date(); d.setDate(d.getDate() - 1);
    var key = function (x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    all[r.id].stats = { lastDay: key(d), dayStreak: 4 }; localStorage.setItem('matheArcadeProfiles', JSON.stringify(all));
    Arcade.saveResult('dino', { score: 1, correct: 1, level: 1 }); assert.strictEqual(Arcade.getActiveProfile().stats.dayStreak, 5);
    d.setDate(d.getDate() - 5); all = JSON.parse(localStorage.getItem('matheArcadeProfiles')); all[r.id].stats = { lastDay: key(d), dayStreak: 9 }; localStorage.setItem('matheArcadeProfiles', JSON.stringify(all));
    Arcade.saveResult('dino', { score: 1, correct: 1, level: 1 }); assert.strictEqual(Arcade.getActiveProfile().stats.dayStreak, 1);
  });
  await t('Sichern und Wiederherstellen', async function () {
    reset(); await Arcade.createProfile({ name: 'E', age: 9, pin: '4321' }); Arcade.saveResult('uhrzeit', { score: 70, correct: 7, level: 3 });
    var dump = Arcade.exportData(); reset();
    var r = Arcade.importData(dump); assert.deepStrictEqual([r.ok, r.added, r.skipped], [true, 1, 0]);
    var id = Object.keys(Arcade.loadProfiles())[0]; assert.strictEqual((await Arcade.login(id, '4321')).ok, true);
    assert.strictEqual(Arcade.getActiveProfile().games.uhrzeit.bestScore, 70);
    var again = Arcade.importData(dump); assert.deepStrictEqual([again.added, again.skipped], [0, 1], 'kein Doppelimport');
    assert.strictEqual(Arcade.importData('quatsch').ok, false); assert.strictEqual(Arcade.importData('{"app":"x"}').ok, false);
  });
  await t('Speicher voll: Fehler wird gemeldet, nichts stuerzt ab', async function () {
    reset(); var ls = global.localStorage; ls.setItem = function () { throw new Error('quota'); };
    var r = await Arcade.createProfile({ name: 'F', age: 6 }); assert.strictEqual(r.ok, false); assert.strictEqual(Arcade.storageOk, false);
    reset();
  });
  console.log('\n' + passed + ' Tests bestanden' + (process.exitCode ? ', mit Fehlern' : '')); 
})();
