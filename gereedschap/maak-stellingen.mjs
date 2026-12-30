// Maakt data/stellingen.json uit (het begin van) het evaluatiebestand van Lichess (CC0).
// Gebruik: node gereedschap/maak-stellingen.mjs <pad naar lichess_db_eval.jsonl.zst>
import { createReadStream, writeFileSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Chess } from '../vendor/chess.js';
import { winstkans, groep, materiaal, kenmerken } from '../js/schatten.js';

// Per kant (wit of zwart in het voordeel) en per soort; samen 2.000, driekwart rustig.
const AANTAL = { gelijk: 700, beter: 700, gewonnen: 600 };
let s = 20261230;
const toeval = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function bekijk(regel) {
  const j = JSON.parse(regel);
  const e = j.evals.reduce((a, b) => (b.depth > a.depth ? b : a));
  if (e.depth < 30) return null;
  const pv = e.pvs[0];
  if (pv.cp === undefined || Math.abs(pv.cp) > 1200 || !pv.line) return null; // geen mat en geen uitgemaakte stand
  const bord = j.fen.split(' ')[0], tel = c => bord.split(c).length - 1;
  if (tel('Q') > 1 || tel('q') > 1 || ['R', 'r', 'B', 'b', 'N', 'n'].some(c => tel(c) > 2)) return null;
  const aantal = bord.replace(/[^a-z]/gi, '').length;
  if (aantal < 6 || Math.abs(materiaal(bord).verschil) > 12) return null;
  const fen = j.fen + ' 0 1';
  let c;
  try { c = new Chess(fen); } catch { return null; }
  if (c.isGameOver()) return null;
  const schaak = c.inCheck(), zetten = [];
  let eerste;
  for (let u of pv.line.split(' ').slice(0, 6)) {
    const van = u.slice(0, 2), st = c.get(van), doel = c.get(u.slice(2, 4));
    // Lichess noteert rokade als koning slaat eigen toren.
    if (st?.type === 'k' && doel?.color === st.color) u = van + (u[2] > van[0] ? 'g' : 'c') + van[1];
    let z;
    try { z = c.move({ from: van, to: u.slice(2, 4), promotion: u[4] }); } catch { return null; }
    eerste ??= z; zetten.push(u);
  }
  if (zetten.length < 4) return null;
  const tweede = e.pvs[1]?.cp;
  const scherp = schaak || !!eerste.captured || !!eerste.promotion || /[+#]/.test(eerste.san) ||
    (e.pvs[1] !== undefined && (tweede === undefined || Math.abs(tweede - pv.cp) >= 150));
  const id = createHash('sha1').update(j.fen).digest('base64url').slice(0, 7);
  return [id, fen, pv.cp, zetten.join(' '), scherp ? 1 : 0];
}

const bakken = new Map();
let n = 0, bruikbaar = 0;
const stroom = createReadStream(process.argv[2]).pipe(createZstdDecompress());
const regels = createInterface({ input: stroom });
const klaar = new Promise(r => { regels.on('error', r); regels.on('close', r); });
const MAX = 600000; // vast aantal regels, zodat dezelfde invoer dezelfde set geeft
regels.on('line', regel => {
  if (n >= MAX) return;
  if (++n === MAX) { regels.close(); stroom.destroy(); }
  if (n % 4) return;
  let x; try { x = bekijk(regel); } catch { return; } // afgebroken laatste regel
  if (!x) return;
  bruikbaar++;
  const kans = winstkans(x[2]);
  const sleutel = [groep(kans), kans >= 50 ? 'w' : 'b', x[4], kenmerken(x[1]).fase].join(':');
  let bak = bakken.get(sleutel); if (!bak) bakken.set(sleutel, (bak = { n: 0, items: [] }));
  bak.n++;
  if (bak.items.length < 400) bak.items.push(x);
  else { const j = Math.floor(toeval() * bak.n); if (j < 400) bak.items[j] = x; }
});
await klaar;
if (n < MAX) console.log('Let op: minder regels dan verwacht.');
const uit = new Map();
for (const [g, totaal] of Object.entries(AANTAL)) for (const kant of 'wb') for (const scherp of [0, 1]) {
  const deel = Math.round(totaal / 8), doel = scherp ? deel : totaal / 2 - deel;
  // Fasen om de beurt, zodat opening, middenspel en eindspel ongeveer even vaak voorkomen.
  const rij = ['Opening', 'Middenspel', 'Eindspel'].map(f => [...(bakken.get([g, kant, scherp, f].join(':'))?.items ?? [])]);
  let gekozen = 0, leeg = 0;
  for (let i = 0; gekozen < doel && leeg < 3; i++) {
    const x = rij[i % 3].pop();
    if (!x) { leeg++; continue; } leeg = 0;
    if (!uit.has(x[0])) { uit.set(x[0], x); gekozen++; }
  }
  console.log(g, kant, scherp ? 'scherp' : 'rustig', gekozen, '/', doel);
}
const lijst = [...uit.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
writeFileSync(new URL('../data/stellingen.json', import.meta.url), '[\n' + lijst.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log('gelezen', n, 'bruikbaar', bruikbaar, 'gekozen', lijst.length);
