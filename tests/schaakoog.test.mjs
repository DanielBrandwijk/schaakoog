import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Chess } from '../vendor/chess.js';
import * as T from '../js/training.js';
import { THEMAS } from '../js/themas.js';
import { geldig, leegProfiel } from '../js/opslag.js';
const puzzels = JSON.parse(readFileSync(new URL('../data/puzzels.json', import.meta.url)));
const speel = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

test('elke puzzel is van begin tot eind te spelen en mat is echt mat', () => {
  const mat = { mateIn1: 2, mateIn2: 4, mateIn3: 6 };
  for (const [id, fen, zetten, , masker] of puzzels) {
    const c = new Chess(fen), z = zetten.split(' ');
    assert.equal(z.length % 2, 0, id);
    for (const u of z) assert.doesNotThrow(() => speel(c, u), id);
    THEMAS.forEach((t, i) => { if (masker & (1 << i) && mat[t.tag]) { assert.equal(z.length, mat[t.tag], id); assert.ok(c.isCheckmate(), id); } });
  }
});
test('geen dubbele puzzels, elk thema heeft er genoeg rond 500', () => {
  assert.equal(new Set(puzzels.map(p => p[0])).size, puzzels.length);
  THEMAS.forEach((t, i) => assert.ok(puzzels.filter(p => p[4] & (1 << i) && p[3] < 800).length >= 40, t.naam));
  assert.ok(puzzels.filter(T.kindFilter).length >= 60);
});
test('rokade kort en lang, en niet door schaak', () => {
  const m = f => new Chess(f).moves();
  assert.ok(m('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').includes('O-O'));
  assert.ok(m('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').includes('O-O-O'));
  assert.ok(!m('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1').includes('O-O'));
});
test('en passant haalt de pion weg', () => {
  const c = new Chess('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1'); c.move('d5'); speel(c, 'e5d6');
  assert.equal(c.get('d5'), undefined);
});
test('promotie naar alle vier de stukken', () => {
  for (const s of 'qrbn') { const c = new Chess('8/P6k/8/8/8/8/8/K7 w - - 0 1'); speel(c, 'a7a8' + s); assert.equal(c.get('a8').type, s); }
});
test('pat is remise en geen mat', () => {
  const c = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.ok(c.isStalemate() && c.isDraw() && !c.isCheckmate());
});
test('rating stijgt bij goed, daalt bij fout en blijft binnen de grenzen', () => {
  assert.equal(T.nieuweRating(500, 500, true, 0), 520);
  assert.equal(T.nieuweRating(500, 500, false, 0), 480);
  assert.equal(T.nieuweRating(500, 500, true, 50), 510);
  assert.equal(T.nieuweRating(300, 300, false, 0), 300);
});
test('kiest rond het doel, geen gemaakte puzzels, en geeft null als er niets is', () => {
  const p = T.kiesPuzzel(puzzels, { doel: 500 });
  assert.ok(Math.abs(p[3] - 500) < 100);
  const twee = puzzels.slice(0, 2);
  assert.equal(T.kiesPuzzel(twee, { doel: 500, gedaan: { [twee[0][0]]: 1 } })[0], twee[1][0]);
  assert.equal(T.kiesPuzzel(puzzels, { doel: 500, filter: () => false }), null);
});
test('daguitdaging: drie verschillende, dezelfde op één dag, anders op de volgende', () => {
  const d = s => T.dagUitdaging(puzzels, 500, s, {}, () => true);
  assert.equal(new Set(d('2026-12-30')).size, 3);
  assert.deepEqual(d('2026-12-30'), d('2026-12-30'));
  assert.notDeepEqual(d('2026-12-30'), d('2026-12-31'));
});
test('foute puzzel komt terug na 1, 3 en 7 dagen en is dan klaar', () => {
  let h = T.werkHerhalingBij({}, 'x', false, '2026-12-30');
  assert.deepEqual(h.x, { stap: 0, op: '2026-12-31' });
  assert.deepEqual(T.nuHerhalen(h, '2026-12-30'), []);
  h = T.werkHerhalingBij(h, 'x', true, '2026-12-31'); assert.equal(h.x.op, '2027-01-03');
  h = T.werkHerhalingBij(h, 'x', true, '2027-01-03'); assert.equal(h.x.op, '2027-01-10');
  assert.deepEqual(T.werkHerhalingBij(h, 'x', true, '2027-01-10'), {});
});
test('reservekopie wordt gecontroleerd', () => {
  const p = leegProfiel('Test', 'groot', 500);
  assert.ok(geldig({ versie: 1, actief: p.id, profielen: [p] }));
  for (const fout of [null, {}, [], { versie: 1, actief: 'weg', profielen: [p] }, { versie: 1, actief: p.id, profielen: [{ ...p, gedaan: null }] }]) assert.ok(!geldig(fout));
});
test('alle bestanden voor gebruik zonder internet bestaan', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const [, b] of sw.matchAll(/'([\w./-]+\.\w+)'/g)) assert.ok(existsSync(new URL('../' + b, import.meta.url)), b);
});
