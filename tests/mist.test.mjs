import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../vendor/chess.js';
import * as M from '../js/mist.js';
import { geldig, leegProfiel } from '../js/opslag.js';
import { kiesZet, verzin } from '../js/mist-computer.js';
const st = JSON.parse(readFileSync(new URL('../data/stellingen.json', import.meta.url)));
const rij = s => () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
const heeft = (fen, u) => !!M.zoek(M.vanFen(fen), u);

test('zetten kloppen met chess.js in 2.000 stellingen, na weglaten van zetten in schaak', () => {
  const wordtGeslagen = (s, v) => M.zetten({ ...s, ep: -1 }).some(z => z.naar === v);
  for (const [id, fen] of st) {
    const s = M.vanFen(fen);
    const mijn = M.zetten(s).filter(z => {
      const n = M.doe(s, z), k = n.b.indexOf(s.wit ? 'K' : 'k');
      if (wordtGeslagen(n, k)) return false;
      if (s.b[z.van].toLowerCase() === 'k' && Math.abs(z.naar - z.van) === 2) { // rokade: ook niet uit of door schaak
        const door = (z.van + z.naar) / 2, over = { ...s, wit: !s.wit, b: s.b.slice() };
        if (wordtGeslagen(over, z.van)) return false;
        over.b[door] = over.b[z.van]; over.b[z.van] = '';
        if (wordtGeslagen(over, door)) return false;
      }
      return true;
    }).map(M.tekst).sort();
    assert.deepEqual(mijn, new Chess(fen).moves({ verbose: true }).map(z => z.from + z.to + (z.promotion ?? '')).sort(), id);
  }
});
test('zicht aan het begin: vier rijen, de rest is mist', () => {
  const z = M.zicht(M.begin(), 'w');
  assert.equal(z.size, 32); assert.ok(z.has(M.veld('e4')) && !z.has(M.veld('e5')));
});
test('pion ziet schuin alleen een stuk dat hij kan slaan, en niets als hij vaststaat', () => {
  const z = (f, v) => M.zicht(M.vanFen(f), 'w').has(M.veld(v));
  assert.ok(z('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'd5')); assert.ok(!z('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'f5'));
  assert.ok(!z('4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1', 'e5'));
});
test('koning mag in schaak lopen, geslagen koning beëindigt het spel', () => {
  assert.ok(heeft('4k3/8/8/8/8/8/r7/4K3 w - - 0 1', 'e1e2'));
  const s = M.vanFen('4k3/8/8/8/8/8/8/4RK2 w - - 0 1'); assert.equal(M.doe(s, M.zoek(s, 'e1e8')).winnaar, 'w');
});
test('rokade, en passant en promotie', () => {
  let s = M.vanFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), n = M.doe(s, M.zoek(s, 'e1g1'));
  assert.equal(n.b[M.veld('f1')], 'R'); assert.equal(n.rok, 'kq');
  s = M.vanFen('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1'); n = M.doe(s, M.zoek(s, 'd7d5')); n = M.doe(n, M.zoek(n, 'e5d6'));
  assert.equal(n.b[M.veld('d5')], ''); assert.equal(n.geslagen, 'p');
  for (const p of 'qrbn') assert.ok(heeft('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a7a8' + p));
});
test('drie keer dezelfde stand is remise; onmogelijke zetten en zetten na afloop worden geweigerd', () => {
  const h = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(M.speelNa([...h, ...h]).uitslag.reden, 'herhaling');
  assert.equal(M.speelNa(['e2e5']), null); assert.equal(M.speelNa([{}]), null);
  const uit = ['e2e4', 'f7f6', 'd1h5', 'a7a6', 'h5e8'];
  assert.equal(M.speelNa(uit).uitslag.winnaar, 'w'); assert.equal(M.speelNa([...uit, 'a6a5']), null);
});
test('de computer speelt eerlijk: andere verborgen stand, zelfde waarneming, zelfde zet', () => {
  // Zwart zet in de mist a6 of h6; wit ziet daar niets van.
  const a = M.waarneming(M.speelNa(['g1f3', 'a7a6']).standen, 'w'), b = M.waarneming(M.speelNa(['g1f3', 'h7h6']).standen, 'w');
  assert.deepEqual(a, b);
  assert.equal(kiesZet(a, 'gewoon', rij(5)), kiesZet(b, 'gewoon', rij(5)));
  assert.ok(!JSON.stringify(a.geheugen).includes('p')); assert.deepEqual(a.vijand, {});
});
test('hele partijen: elke computerzet mag, verzonnen standen passen bij wat te zien is, en de partij eindigt', () => {
  for (let p = 0; p < 40; p++) {
    const t = rij(p + 1), lijst = []; let r = M.speelNa(lijst);
    while (!r.uitslag && lijst.length < 160) {
      const kant = r.standen.at(-1).wit ? 'w' : 'b', w = M.waarneming(r.standen, kant);
      if (lijst.length % 3 === 0) { const v = verzin(w, t), z = M.zicht(v, kant); assert.deepEqual([...z].sort((x, y) => x - y).filter(x => !w.zichtbaar.includes(x)), []); }
      lijst.push(kiesZet(w, 'makkelijk', t)); r = M.speelNa(lijst);
      assert.ok(r, lijst.at(-1));
    }
  }
});
test('MistBord verbergt stukken in de mist', () => {
  const b = new M.MistBord(M.begin(), 'w');
  assert.equal(b.get('e8'), undefined); assert.ok(b.mist('e8')); assert.equal(b.get('e1').type, 'k');
  assert.equal(new M.MistBord(M.begin()).get('e8').type, 'k'); assert.equal(new M.MistBord(M.begin(), 'b').moves({ square: 'e7' }).length, 0);
});
test('de computer springt met een pion niet over een verborgen stuk', () => {
  const s = M.vanFen('4k3/8/8/8/7R/4n3/4P3/K7 w - - 0 1'), w = M.waarneming([s], 'w');
  assert.ok(!w.zichtbaar.includes(M.veld('e3')) && w.zichtbaar.includes(M.veld('e4')));
  for (let i = 0; i < 60; i++) assert.ok(M.zoek(s, kiesZet(w, 'makkelijk', rij(i))));
});
test('reservekopie met Mistschaak wordt gecontroleerd', () => {
  const p = leegProfiel('Test', 'groot', 500), k = mist => geldig({ versie: 1, actief: p.id, profielen: [{ ...p, mist }] });
  assert.ok(k({ spel: null, stand: {} })); assert.ok(k({ spel: { kant: 'w', zetten: [] }, stand: { gewoon: { gewonnen: 1, verloren: 0, remise: 0 } } }));
  for (const f of [null, 5, {}, { spel: { kant: 'x', zetten: [] }, stand: {} }, { spel: null, stand: { gewoon: null } }]) assert.ok(!k(f));
});
