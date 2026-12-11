/* Tests fuer shared/questions.js. Start: node tests/questions.test.js */
'use strict';
var assert = require('assert');
var Q = require('../shared/questions.js');
function mul(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
Q.setRng(mul(7));
var passed = 0, N = 3000;
function t(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } }

function common(q, ctx) {
  assert.ok(q.prompt && q.say && q.key, ctx + ' prompt/say/key fehlt');
  assert.ok(q.options.length >= 3 && q.options.length <= 4, ctx + ' Optionen: ' + q.options.length);
  var vals = q.options.map(function (o) { return o.value; });
  assert.strictEqual(new Set(vals).size, vals.length, ctx + ' doppelte Optionen ' + vals);
  assert.strictEqual(vals.filter(function (v) { return v === q.answer; }).length, 1, ctx + ' Antwort nicht genau einmal dabei');
  q.options.forEach(function (o) { assert.ok(o.html || o.text, ctx + ' Option ohne Inhalt'); assert.ok(o.label, ctx + ' Option ohne Label'); });
  assert.ok(q.cols >= 3 && q.cols <= 4);
}

t('Formen: alle Level, Grundregeln', function () {
  for (var lv = 1; lv <= 6; lv++) for (var i = 0; i < N; i++) common(Q.formen(lv), 'formen L' + lv);
});
t('Formen: Quadrat und Rechteck nie zusammen (Level 2)', function () {
  for (var i = 0; i < N; i++) { var q = Q.formen(2), v = q.options.map(function (o) { return o.value; }); assert.ok(!(v.indexOf('quadrat') >= 0 && v.indexOf('rechteck') >= 0)); }
});
t('Formen: Prompt nennt die gesuchte Form, Ecken stimmen, Zaehlen stimmt, Aussenseiter ist einzigartig', function () {
  for (var i = 0; i < N; i++) {
    var a = Q.formen(1); assert.ok(a.prompt.indexOf(Q.SHAPES[a.answer].name) > 0);
    var c = Q.formen(4); assert.strictEqual(c.answer, Q.SHAPES[c.meta.shape].corners);
    var z = Q.formen(5); assert.strictEqual(z.meta.items.filter(function (x) { return x === z.meta.target; }).length, z.answer); assert.ok(z.answer >= 1);
    var o = Q.formen(6), sh = o.meta.shapes, odd = sh[o.answer];
    assert.strictEqual(sh.filter(function (x) { return x === odd; }).length, 1); assert.strictEqual(new Set(sh).size, 2);
  }
});
t('Muster: alle Level, Grundregeln', function () {
  for (var lv = 1; lv <= 8; lv++) for (var i = 0; i < N; i++) common(Q.muster(lv), 'muster L' + lv);
});
t('Muster: Antwort setzt das Muster fort (Level 1-4, 7)', function () {
  [1, 2, 3, 4, 7].forEach(function (lv) {
    for (var i = 0; i < N; i++) {
      var q = Q.muster(lv), m = q.meta;
      m.seq.forEach(function (id, k) { assert.strictEqual(id, m.unit[k % m.unit.length], 'Level ' + lv + ' Position ' + k); });
      assert.strictEqual(m.seq[m.hole], q.answer);
      if (lv <= 2) assert.strictEqual(new Set(m.unit).size, 2); if (lv === 4) assert.strictEqual(new Set(m.unit).size, 3);
    }
  });
});
t('Muster: Zahlenreihen haben konstante Schrittweite und die Antwort ist das naechste Glied', function () {
  [5, 6].forEach(function (lv) {
    for (var i = 0; i < N; i++) {
      var q = Q.muster(lv), v = q.meta.vals;
      for (var k = 1; k < v.length; k++) assert.strictEqual(v[k] - v[k - 1], q.meta.step);
      assert.strictEqual(q.answer, v[4]); assert.ok(v.every(function (x) { return x >= 0; }), 'negative Zahl in ' + v);
      if (lv === 5) assert.ok(Math.abs(q.meta.step) <= 2);
    }
  });
});
t('Muster Level 8: Farbe (Takt 2) und Form (Takt 3) laufen getrennt', function () {
  for (var i = 0; i < N; i++) {
    var q = Q.muster(8), m = q.meta;
    m.seq.forEach(function (id, k) { var p = id.split('|'); assert.strictEqual(p[0], m.shapes[k % 3]); assert.strictEqual(p[1], m.colors[k % 2]); });
    assert.strictEqual(m.seq[6], q.answer);
  }
});
t('Einmaleins: alle Level, Grundregeln', function () {
  for (var lv = 1; lv <= 10; lv++) for (var i = 0; i < N; i++) common(Q.einmaleins(lv), 'einmaleins L' + lv);
});
t('Einmaleins: Rechnung stimmt, Reihen passen zum Level', function () {
  for (var lv = 1; lv <= 10; lv++) for (var i = 0; i < N; i++) {
    var q = Q.einmaleins(lv), m = q.meta;
    if (m.op === 'mul') assert.strictEqual(m.x * m.y, q.answer);
    else if (m.op === 'div') { assert.strictEqual(m.prod % m.t, 0); assert.strictEqual(m.prod / m.t, q.answer); }
    else assert.strictEqual(q.answer * m.t, m.prod);
    if (lv < 10) { assert.strictEqual(m.op, 'mul'); assert.ok(lv === 9 ? m.t >= 2 && m.t <= 10 : Q.TABLES[lv - 1].indexOf(m.t) >= 0, 'Reihe ' + m.t + ' in Level ' + lv); }
    assert.ok(q.options.every(function (o) { return o.value >= 1; }));
  }
});
t('Einmaleins Level 1 enthaelt nur die 2er-Reihe', function () {
  for (var i = 0; i < 500; i++) { var m = Q.einmaleins(1).meta; assert.ok(m.x === 2 || m.y === 2); }
});
t('Zahlen-Optionen: auch an den Raendern genug verschiedene Werte', function () {
  for (var a = 0; a <= 9; a++) { var o = Q.numberOptions(a, 4, 0, 9, []); assert.strictEqual(o.length, 4); assert.ok(o.every(function (x) { return x.value >= 0 && x.value <= 9; })); }
});
t('Aufgaben-HTML enthaelt keine unerwarteten Skripte', function () {
  for (var i = 0; i < 300; i++) ['formen', 'muster', 'einmaleins'].forEach(function (g) { for (var lv = 1; lv <= 6; lv++) { var q = Q[g](lv), h = q.visual + q.options.map(function (o) { return o.html || ''; }).join(''); assert.ok(!/<script|onerror|javascript:/i.test(h)); } });
});
console.log('\n' + passed + ' Tests bestanden' + (process.exitCode ? ', mit Fehlern' : ''));
