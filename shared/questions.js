/* Aufgaben-Generatoren fuer die neuen Spiele: Formen-Fabrik, Muster-Zug, Einmaleins-Rakete.
 * Reine Funktionen ohne DOM-Zugriff, deshalb mit Node testbar (tests/questions.test.js).
 *
 * Eine Aufgabe sieht so aus:
 *   { key, prompt, say, visual (HTML-Text, optional), cols, kind, answer, options:[{value, html|text, label}] }
 */
(function (global) {
  'use strict';

  var rng = Math.random;
  function setRng(f) { rng = f; }
  function ri(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }

  var INK = '#1b2a41';
  var COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f78c1f'];

  /* Zahlen-Optionen: genau n verschiedene Werte, Antwort ist dabei, alle im Bereich lo..hi.
   * near: bevorzugte Ablenker (z.B. Nachbarn in der Reihe), der Rest wird mit Zahlen aus der Naehe aufgefuellt. */
  function numberOptions(answer, n, lo, hi, near) {
    var set = [answer], seen = {};
    seen[answer] = true;
    function add(v) { if (set.length < n && v >= lo && v <= hi && !seen[v] && v === Math.round(v)) { seen[v] = true; set.push(v); } }
    shuffle(near || []).forEach(add);
    for (var d = 1; set.length < n && d < 40; d++) { shuffle([answer - d, answer + d]).forEach(add); }
    return shuffle(set).map(function (v) { return { value: v, text: String(v), label: String(v) }; });
  }

  /* ================= Formen-Fabrik ================= */
  var SHAPES = {
    kreis:    { name: 'Kreis',    art: 'der', plural: 'Kreise',     corners: 0 },
    quadrat:  { name: 'Quadrat',  art: 'das', plural: 'Quadrate',   corners: 4 },
    rechteck: { name: 'Rechteck', art: 'das', plural: 'Rechtecke',  corners: 4 },
    dreieck:  { name: 'Dreieck',  art: 'das', plural: 'Dreiecke',   corners: 3 },
    oval:     { name: 'Oval',     art: 'das', plural: 'Ovale',      corners: 0 },
    raute:    { name: 'Raute',    art: 'die', plural: 'Rauten',     corners: 4 },
    fuenfeck: { name: 'Fünfeck',  art: 'das', plural: 'Fünfecke',  corners: 5 },
    sechseck: { name: 'Sechseck', art: 'das', plural: 'Sechsecke',  corners: 6 },
    stern:    { name: 'Stern',    art: 'der', plural: 'Sterne',     corners: 10 },
    herz:     { name: 'Herz',     art: 'das', plural: 'Herzen',     corners: 0 }
  };
  function poly(n, r, cx, cy, rot) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = rot + i * 2 * Math.PI / n;
      pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }
  function starPts() {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? 44 : 19, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (52 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }
  var SHAPE_BODY = {
    kreis:    '<circle cx="50" cy="50" r="40"',
    quadrat:  '<rect x="14" y="14" width="72" height="72" rx="4"',
    rechteck: '<rect x="5" y="27" width="90" height="46" rx="4"',
    dreieck:  '<polygon points="50,10 92,86 8,86"',
    oval:     '<ellipse cx="50" cy="50" rx="45" ry="28"',
    raute:    '<polygon points="50,6 90,50 50,94 10,50"',
    fuenfeck: '<polygon points="' + poly(5, 43, 50, 54, -Math.PI / 2) + '"',
    sechseck: '<polygon points="' + poly(6, 43, 50, 50, 0) + '"',
    stern:    '<polygon points="' + starPts() + '"',
    herz:     '<path d="M50 88 C10 58 8 28 28 20 C40 15 48 22 50 30 C52 22 60 15 72 20 C92 28 90 58 50 88 Z"'
  };
  function shapeSvg(id, color, size) {
    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' +
      SHAPE_BODY[id] + ' fill="' + color + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/></svg>';
  }

  var FORMEN_LEVELS = [
    { type: 'find', pool: ['kreis', 'quadrat', 'dreieck'], n: 3 },
    { type: 'find', pool: ['kreis', 'quadrat', 'dreieck', 'rechteck', 'oval', 'stern', 'herz'], n: 4 },
    { type: 'name', pool: ['kreis', 'quadrat', 'dreieck', 'rechteck', 'oval', 'stern', 'herz'], n: 3 },
    { type: 'corners', pool: ['dreieck', 'quadrat', 'rechteck', 'fuenfeck', 'sechseck', 'raute', 'kreis'], n: 4 },
    { type: 'count', pool: ['kreis', 'quadrat', 'dreieck', 'stern', 'herz'], n: 4 },
    { type: 'odd', pool: ['kreis', 'quadrat', 'dreieck', 'rechteck', 'oval', 'raute', 'stern', 'herz', 'fuenfeck', 'sechseck'], n: 4 }
  ];

  function formen(level) {
    var L = FORMEN_LEVELS[Math.max(0, Math.min(FORMEN_LEVELS.length - 1, level - 1))], t = L.type, i;
    if (t === 'find') {
      var ids = sample(L.pool, L.n);
      // Quadrat und Rechteck nie zusammen, das verwirrt kleine Kinder.
      if (ids.indexOf('quadrat') >= 0 && ids.indexOf('rechteck') >= 0) {
        var spare = L.pool.filter(function (x) { return ids.indexOf(x) < 0 && x !== 'quadrat' && x !== 'rechteck'; });
        ids[ids.indexOf('rechteck')] = pick(spare);
      }
      var target = pick(ids), cols = shuffle(COLORS);
      var opts = ids.map(function (id, k) { return { value: id, html: shapeSvg(id, cols[k], 84), label: SHAPES[id].name }; });
      return { key: 'f' + t + target + ids.slice().sort().join(''), kind: 'visual', cols: opts.length, prompt: 'Wo ist ' + SHAPES[target].art + ' ' + SHAPES[target].name + '?',
               say: 'Wo ist ' + SHAPES[target].art + ' ' + SHAPES[target].name + '?', visual: '', answer: target, options: opts, meta: { target: target } };
    }
    if (t === 'name') {
      var id = pick(L.pool), color = pick(COLORS);
      var names = sample(L.pool.filter(function (x) { return x !== id; }), L.n - 1).concat([id]);
      return { key: 'fn' + id + color, kind: 'text', cols: L.n, prompt: 'Wie heißt diese Form?', say: 'Wie heißt diese Form?',
               visual: shapeSvg(id, color, 150), answer: id,
               options: shuffle(names).map(function (x) { return { value: x, text: SHAPES[x].name, label: SHAPES[x].name }; }) };
    }
    if (t === 'corners') {
      var sid = pick(L.pool), c = SHAPES[sid].corners;
      return { key: 'fc' + sid, kind: 'number', cols: 4, prompt: 'Wie viele Ecken hat ' + SHAPES[sid].art + ' ' + SHAPES[sid].name + '?',
               say: 'Wie viele Ecken hat ' + SHAPES[sid].art + ' ' + SHAPES[sid].name + '?', visual: shapeSvg(sid, pick(COLORS), 150),
               answer: c, options: numberOptions(c, 4, 0, 8, [3, 4, 5, 6, 0]), meta: { shape: sid } };
    }
    if (t === 'count') {
      var types = sample(L.pool, 3), tid = types[0], cnt = ri(1, 5), items = [];
      for (i = 0; i < cnt; i++) items.push(tid);
      for (i = 0; i < ri(3, 5); i++) items.push(pick(types.slice(1)));
      items = shuffle(items);
      var svg = items.map(function (x) { return shapeSvg(x, pick(COLORS), 56); }).join('');
      return { key: 'fz' + tid + cnt + items.length + types.join(''), kind: 'number', cols: 4, prompt: 'Wie viele ' + SHAPES[tid].plural + '?', say: 'Wie viele ' + SHAPES[tid].plural + ' siehst du?',
               visual: '<div class="shape-scene">' + svg + '</div>', answer: cnt, options: numberOptions(cnt, 4, 0, 9, [cnt - 1, cnt + 1, cnt + 2]), meta: { target: tid, items: items } };
    }
    // odd: drei gleiche Formen, eine passt nicht
    var two = sample(L.pool, 2), same = two[0], other = two[1], oddIdx = ri(0, 3), cc = shuffle(COLORS);
    var oo = [], oddShapes = [];
    for (i = 0; i < 4; i++) oddShapes.push(i === oddIdx ? other : same);
    for (i = 0; i < 4; i++) oo.push({ value: i, html: shapeSvg(i === oddIdx ? other : same, cc[i], 84), label: 'Form ' + (i + 1) });
    return { key: 'fo' + same + other + oddIdx, kind: 'visual', cols: 4, prompt: 'Welche Form passt nicht?', say: 'Welche Form passt nicht zu den anderen?',
             visual: '', answer: oddIdx, options: oo, meta: { shapes: oddShapes } };
  }

  /* ================= Muster-Zug ================= */
  var SYMS = ['kreis', 'quadrat', 'dreieck', 'stern'];
  function token(shape, color) { return { shape: shape, color: color, id: shape + '|' + color }; }
  function tokenSvg(t, size) { return shapeSvg(t.shape, t.color, size); }
  function wagon(t, hole) {
    var inner = hole ? '<span class="wagon-q">?</span>' : tokenSvg(t, 46);
    return '<div class="wagon' + (hole ? ' hole' : '') + '"><div class="wagon-body">' + inner + '</div><div class="wheels"><i></i><i></i></div></div>';
  }
  function numWagon(v, hole) {
    return '<div class="wagon num' + (hole ? ' hole' : '') + '"><div class="wagon-body"><span class="wagon-n">' + (hole ? '?' : v) + '</span></div><div class="wheels"><i></i><i></i></div></div>';
  }
  function train(parts) { return '<div class="train"><div class="loco" aria-hidden="true"><span></span></div>' + parts.join('') + '</div>'; }

  function repeatPattern(unit, len) { var out = []; for (var i = 0; i < len; i++) out.push(unit[i % unit.length]); return out; }
  function tokenOptions(correct, pool, n) {
    var others = shuffle(pool.filter(function (t) { return t.id !== correct.id; })).slice(0, n - 1);
    return shuffle([correct].concat(others)).map(function (t) { return { value: t.id, html: tokenSvg(t, 70), label: t.shape }; });
  }
  var MUSTER_NAMES = { kreis: 'Kreis', quadrat: 'Quadrat', dreieck: 'Dreieck', stern: 'Stern' };

  function muster(level) {
    var lv = Math.max(1, Math.min(8, level)), cols, shapes, a, b, c, unit, seq, hidden, i, pool, tok;
    cols = shuffle(COLORS);
    shapes = shuffle(SYMS);
    if (lv <= 4) {
      var kind = lv === 1 ? 'AB-color' : lv === 2 ? 'AB-shape' : lv === 3 ? 'AAB' : 'ABC';
      if (kind === 'AB-color') { a = token('kreis', cols[0]); b = token('kreis', cols[1]); unit = [a, b]; pool = [a, b, token('kreis', cols[2])]; }
      else if (kind === 'AB-shape') { a = token(shapes[0], cols[0]); b = token(shapes[1], cols[0]); unit = [a, b]; pool = [a, b, token(shapes[2], cols[0])]; }
      else if (kind === 'AAB') { a = token(shapes[0], cols[0]); b = token(shapes[1], cols[1]); unit = [a, a, b]; pool = [a, b, token(shapes[2], cols[2])]; }
      else { a = token(shapes[0], cols[0]); b = token(shapes[1], cols[1]); c = token(shapes[2], cols[2]); unit = [a, b, c]; pool = [a, b, c, token(shapes[3], cols[3])]; }
      var shown = lv >= 3 ? unit.length * 2 : 5;
      seq = repeatPattern(unit, shown + 1);
      var correct = seq[shown];
      var parts = seq.slice(0, shown).map(function (t) { return wagon(t, false); }); parts.push(wagon(null, true));
      return { key: 'm' + kind + unit.map(function (t) { return t.id; }).join(','), kind: 'visual', cols: pool.length, prompt: 'Was kommt als Nächstes?', say: 'Was kommt als Nächstes?',
               visual: train(parts), answer: correct.id, options: tokenOptions(correct, pool, pool.length),
               meta: { unit: unit.map(function (t) { return t.id; }), seq: seq.map(function (t) { return t.id; }), hole: shown } };
    }
    if (lv === 5 || lv === 6) {
      var step = lv === 5 ? pick([1, 1, 2]) : pick([2, 3, 5, 10]);
      var down = lv === 6 && rng() < 0.35;
      var start = down ? ri(step * 6, step * 6 + 10) : ri(1, lv === 5 ? 8 : 12);
      var s = down ? -step : step, vals = [];
      for (i = 0; i < 5; i++) vals.push(start + s * i);
      var ans = vals[4];
      var vis = vals.slice(0, 4).map(function (v) { return numWagon(v, false); }); vis.push(numWagon(null, true));
      return { key: 'mn' + start + ',' + s, kind: 'number', cols: 4, prompt: 'Welche Zahl kommt als Nächstes?', say: 'Welche Zahl kommt als Nächstes?',
               visual: train(vis), answer: ans, options: numberOptions(ans, 4, 0, 120, [ans + Math.abs(s), ans - Math.abs(s), ans + 1, ans - 1]), meta: { vals: vals, step: s } };
    }
    if (lv === 7) {
      a = token(shapes[0], cols[0]); b = token(shapes[1], cols[1]); c = token(shapes[2], cols[2]);
      unit = rng() < 0.5 ? [a, b, c] : [a, a, b];
      seq = repeatPattern(unit, 8);
      hidden = ri(3, 5);
      var correct7 = seq[hidden];
      var parts7 = seq.map(function (t, k) { return wagon(t, k === hidden); });
      pool = [a, b, c, token(shapes[3], cols[3])];
      return { key: 'mh' + unit.map(function (t) { return t.id; }).join(',') + hidden, kind: 'visual', cols: 4, prompt: 'Welches Teil fehlt?', say: 'Welches Teil fehlt im Zug?',
               visual: train(parts7), answer: correct7.id, options: tokenOptions(correct7, pool, 4),
             meta: { unit: unit.map(function (t) { return t.id; }), seq: seq.map(function (t) { return t.id; }), hole: hidden } };
    }
    // Level 8: Farbe und Form laufen im eigenen Takt
    var colU = [cols[0], cols[1]], shU = [shapes[0], shapes[1], shapes[2]];
    seq = [];
    for (i = 0; i < 7; i++) seq.push(token(shU[i % 3], colU[i % 2]));
    var correct8 = seq[6];
    var parts8 = seq.slice(0, 6).map(function (t) { return wagon(t, false); }); parts8.push(wagon(null, true));
    var d1 = token(correct8.shape, colU[(6 + 1) % 2]), d2 = token(shU[(6 + 1) % 3], correct8.color), d3 = token(shU[(6 + 2) % 3], colU[(6 + 1) % 2]);
    return { key: 'mz' + colU.join('') + shU.join(''), kind: 'visual', cols: 4, prompt: 'Was kommt als Nächstes?', say: 'Was kommt als Nächstes? Achte auf Farbe und Form.',
             visual: train(parts8), answer: correct8.id, options: shuffle([correct8, d1, d2, d3]).map(function (t) { return { value: t.id, html: tokenSvg(t, 70), label: t.shape }; }),
             meta: { seq: seq.map(function (t) { return t.id; }), hole: 6, colors: colU, shapes: shU } };
  }

  /* ================= Einmaleins-Rakete ================= */
  var TABLES = [[2], [10, 5], [3], [4], [6], [7], [8], [9], [2, 3, 4, 5, 6, 7, 8, 9, 10], null];
  var ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  function eqOptions(ans, table) {
    var near = [ans + table, ans - table, ans + 1, ans - 1, ans + 10, ans - 10, ans + 2 * table];
    return numberOptions(ans, 4, 1, 100, near);
  }
  function einmaleins(level) {
    var lv = Math.max(1, Math.min(10, level)), tabs = TABLES[lv - 1];
    var kind = 'mul';
    if (lv === 10) kind = pick(['mul', 'div', 'missing', 'div', 'missing']);
    var t = tabs ? pick(tabs) : pick(ALL_TABLES), b = ri(1, 10), ans, text, say;
    if (kind === 'mul') {
      var swap = rng() < 0.5; var x = swap ? b : t, y = swap ? t : b;
      ans = t * b; text = x + ' × ' + y + ' = ?'; say = x + ' mal ' + y;
      return { key: 'e' + x + 'x' + y, kind: 'number', cols: 4, prompt: 'Wie viel ist ' + x + ' × ' + y + '?', say: 'Wie viel ist ' + say + '?', visual: '<div class="equation">' + text + '</div>', answer: ans, options: eqOptions(ans, t), meta: { op: 'mul', x: x, y: y, t: t } };
    }
    if (kind === 'div') {
      var prod = t * b; ans = b; text = prod + ' : ' + t + ' = ?'; say = prod + ' geteilt durch ' + t;
      return { key: 'ed' + prod + ':' + t, kind: 'number', cols: 4, prompt: 'Wie viel ist ' + prod + ' : ' + t + '?', say: 'Wie viel ist ' + say + '?', visual: '<div class="equation">' + text + '</div>', answer: ans, options: numberOptions(ans, 4, 1, 12, [ans + 1, ans - 1, ans + 2, t]), meta: { op: 'div', prod: prod, t: t } };
    }
    var first = rng() < 0.5; ans = b; var prod2 = t * b;
    text = first ? '? × ' + t + ' = ' + prod2 : t + ' × ? = ' + prod2;
    return { key: 'em' + (first ? 'f' : 's') + t + 'x' + prod2, kind: 'number', cols: 4, prompt: 'Welche Zahl fehlt?', say: (first ? 'Fragezeichen mal ' + t : t + ' mal Fragezeichen') + ' gleich ' + prod2 + '. Welche Zahl fehlt?',
             visual: '<div class="equation">' + text + '</div>', answer: ans, options: numberOptions(ans, 4, 1, 12, [ans + 1, ans - 1, ans + 2, ans - 2]), meta: { op: 'missing', t: t, prod: prod2 } };
  }

  var Questions = {
    setRng: setRng, formen: formen, muster: muster, einmaleins: einmaleins,
    SHAPES: SHAPES, FORMEN_LEVELS: FORMEN_LEVELS, TABLES: TABLES, numberOptions: numberOptions, shapeSvg: shapeSvg
  };
  global.Questions = Questions;
  if (typeof module !== 'undefined' && module.exports) module.exports = Questions;
})(typeof window !== 'undefined' ? window : globalThis);
