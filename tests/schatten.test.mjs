import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Chess } from '../vendor/chess.js';
import * as S from '../js/schatten.js';
import { leesScore } from '../js/motor.js';
import { geldig, leegProfiel } from '../js/opslag.js';
const st = JSON.parse(readFileSync(new URL('../data/stellingen.json', import.meta.url)));

test('voordeel naar winstkans: de vier rekenvoorbeelden', () => {
  for (const [c, k] of [[0, '50.0'], [100, '59.1'], [300, '75.1'], [-100, '40.9']]) assert.equal(S.winstkans(c).toFixed(1), k);
  assert.equal(S.winstkans('#3'), 100); assert.equal(S.winstkans('#-3'), 0);
});
test('score is 100 min het verschil', () => {
  assert.equal(S.score(50, 50), 100); assert.equal(S.score(0, 100), 0); assert.equal(S.score(70, 59.1), 89);
});
test('materiaal en kenmerken', () => {
  const b = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  assert.equal(S.materiaal(b).w, 39); assert.equal(S.materiaal(b).verschil, 0);
  assert.equal(S.materiaal('4k3/8/8/8/8/8/P7/R3K3 w - - 0 1').verschil, 6);
  assert.deepEqual(S.kenmerken(b), { fase: 'Opening', materiaal: 'Materiaal gelijk', dames: 'Met dames' });
});
test('set: 2.000 unieke stellingen, goed verdeeld, elke voortzetting is speelbaar', () => {
  assert.equal(st.length, 2000); assert.equal(new Set(st.map(s => s[0])).size, 2000); assert.equal(new Set(st.map(s => s[1])).size, 2000);
  const tel = {};
  for (const [id, fen, c, zetten] of st) {
    const k = S.winstkans(c), g = S.groep(k); tel[g] = (tel[g] ?? 0) + 1;
    const kant = g + (k >= 50 ? 'w' : 'b'); tel[kant] = (tel[kant] ?? 0) + 1;
    const b = new Chess(fen);
    for (const u of zetten.split(' ')) assert.doesNotThrow(() => b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), id);
  }
  assert.deepEqual([tel.gelijk, tel.beter, tel.gewonnen], [700, 700, 600]);
  for (const g of ['gelijk', 'beter', 'gewonnen']) assert.ok(Math.abs(tel[g + 'w'] - tel[g + 'b']) <= 4, g);
});
test('Stockfish wijst in gewonnen stellingen dezelfde kant aan als de opgeslagen waarde', { timeout: 40000 }, async () => {
  const proef = st.filter(s => Math.abs(s[2]) >= 500).filter((_, i) => i % 20 === 0).slice(0, 12);
  const p = spawn(process.execPath, [fileURLToPath(new URL('../vendor/stockfish/stockfish-19-lite-single.js', import.meta.url))]);
  const regels = createInterface({ input: p.stdout })[Symbol.asyncIterator]();
  const tot = async (woord, bij = () => {}) => { for (;;) { const { value, done } = await regels.next(); if (done) throw new Error('motor gestopt'); bij(value); if (value.startsWith(woord)) return; } };
  try {
    p.stdin.write('uci\nisready\n'); await tot('readyok');
    for (const [id, fen, c] of proef) {
      let l = null;
      p.stdin.write(`position fen ${fen}\ngo movetime 400\n`);
      await tot('bestmove', r => { l = leesScore(r, fen.split(' ')[1] === 'w') ?? l; });
      assert.equal(S.winstkans(l) > 50, S.winstkans(c) > 50, id);
    }
  } finally { p.kill(); }
});
test('dashboard: neiging, vergelijking met altijd 50 en soorten', () => {
  const kies = st.filter(s => S.groep(S.winstkans(s[2])) === 'gelijk').slice(0, 10), m = new Map(st.map(s => [s[0], s]));
  const o = S.overzicht([...kies.map(s => [s[0], 80, 'koning']), ['bestaat-niet', 10, 'koning']], m);
  assert.equal(o.aantal, 10); assert.ok(o.neiging > 24 && o.neiging < 36); assert.ok(o.altijd50 > 94);
  assert.ok(o.groepen.some(g => g.naam === 'Jouw reden: koning' && g.aantal === 10));
  assert.ok(S.overzicht(kies.map(s => [s[0], 20, 'koning']), m).neiging < -24);
  assert.equal(S.overzicht([], m).aantal, 0);
});
test('telopdracht: wit, zwart en gelijk komen alle drie voor', () => {
  for (const [t, w] of [[0.1, -1], [0.5, 0], [0.9, 1]]) {
    let n = 0; const s = S.kiesTelling(st, null, () => (n++ ? 0.5 : t));
    assert.equal(Math.sign(S.materiaal(s[1]).verschil), w);
  }
});
test('schaakcomputer: score altijd vanuit wit', () => {
  assert.equal(leesScore('info depth 9 score cp 35 nodes 1', true), 35);
  assert.equal(leesScore('info depth 9 score cp 35 nodes 1', false), -35);
  assert.equal(leesScore('info score mate 2', true), '#2'); assert.equal(leesScore('info score mate 2', false), '#-2');
  assert.equal(leesScore('info score mate -2', false), '#2'); assert.equal(leesScore('info score cp 9 lowerbound', true), null);
});
test('oude kopie zonder schattingen blijft geldig, foute schattingen niet', () => {
  const p = leegProfiel('Test', 'groot', 500), k = x => ({ versie: 1, actief: p.id, profielen: [{ ...p, ...x }] });
  assert.ok(geldig(k({}))); assert.ok(geldig(k({ schat: [['a', 50, 'koning']] })));
  assert.ok(!geldig(k({ schat: [['a', '<b>', 'koning']] }))); assert.ok(!geldig(k({ schat: 'x' })));
});
test('makkelijk: materiaal wijst de goede kant op, en alle drie de uitslagen komen voor', () => {
  const tel = { w: 0, b: 0, gelijk: 0 };
  for (const s of st) { const m = S.makkelijk(s); if (!m) continue;
    tel[m]++; const v = S.materiaal(s[1]).verschil;
    assert.ok(!s[4]); assert.equal(Math.sign(v), { w: 1, b: -1, gelijk: 0 }[m]); if (v) assert.equal(Math.sign(s[2]), Math.sign(v)); }
  console.log(tel);
  for (const k in tel) assert.ok(tel[k] >= 100, k + tel[k]);
  for (const [t, w] of [[0.1, 'w'], [0.5, 'b'], [0.9, 'gelijk']]) { let n = 0; assert.equal(S.makkelijk(S.kiesStelling(st, 'makkelijk', new Set(), null, () => (n++ ? 0.5 : t))), w); }
});
test('gemaakte stellingen komen pas terug als alles op is', () => {
  const twee = st.filter(s => !s[4]).slice(0, 2);
  assert.equal(S.kiesStelling(twee, 'rustig', new Set([twee[0][0]]), null)[0], twee[1][0]);
  assert.equal(S.kiesStelling(twee, 'rustig', new Set(twee.map(s => s[0])), twee[1][0])[0], twee[0][0]);
});
