// Maakt fotoproef/stellingen.json en fotoproef/blad.html: 16 momenten uit één partij van Stockfish tegen zichzelf.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from '../vendor/chess.js';
const pad = p => fileURLToPath(new URL('../' + p, import.meta.url));
const p = spawn(process.execPath, [pad('vendor/stockfish/stockfish-19-lite-single.js')]);
const regels = createInterface({ input: p.stdout })[Symbol.asyncIterator]();
const tot = async w => { for (;;) { const { value, done } = await regels.next(); if (done) throw new Error('motor gestopt'); if (value.startsWith(w)) return value; } };
p.stdin.write('uci\nsetoption name Skill Level value 6\nisready\n'); await tot('readyok');
const past = c => { // past het in één gewoon schaakspel?
  const max = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }, tel = {};
  for (const s of c.board().flat()) if (s) { const k = s.color + s.type; tel[k] = (tel[k] ?? 0) + 1; if (tel[k] > max[s.type]) return false; }
  return true;
};
let gekozen;
for (let poging = 0; poging < 12 && !gekozen; poging++) {
  const c = new Chess(), fens = [c.fen()];
  while (!c.isGameOver() && fens.length < 220) {
    p.stdin.write(`position fen ${c.fen()}\ngo nodes 6000\n`);
    const u = (await tot('bestmove')).split(' ')[1];
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (!past(c)) break;
    fens.push(c.fen());
  }
  const stukken = f => f.split(' ')[0].replace(/[^a-z]/gi, '').length;
  const eind = fens.findIndex(f => stukken(f) <= 12), laatste = eind > 0 ? eind : fens.length - 1;
  if (stukken(fens[laatste]) > 13 || laatste < 60) continue;
  gekozen = Array.from({ length: 16 }, (_, i) => fens[Math.round(6 + i * (laatste - 6) / 15)]);
}
p.kill();
if (!gekozen) throw new Error('Geen geschikte partij gevonden; probeer opnieuw');
const BEGIN = new Chess().fen();
const HOEK = ['recht achter wit', 'schuin links achter wit', 'recht achter zwart', 'schuin rechts achter wit'];
const begin = ['links achter wit (hoek a1)', 'rechts achter wit (hoek h1)', 'links achter zwart (hoek h8)', 'rechts achter zwart (hoek a8)'];
const lijst = [...begin.map(h => ({ fen: BEGIN, vanaf: h })), ...gekozen.map((fen, i) => ({ fen, vanaf: HOEK[i % 4] }))].map((x, i) => ({ nr: i + 1, ...x }));
writeFileSync(pad('fotoproef/stellingen.json'), JSON.stringify(lijst, null, 1));
const svg = Object.fromEntries([...'KQRBNP'].flatMap(s => [[s, 'w' + s], [s.toLowerCase(), 'b' + s]]).map(([k, n]) => [k, 'data:image/svg+xml;base64,' + readFileSync(pad(`stukken/${n}.svg`)).toString('base64')]));
const velden = fen => fen.split(' ')[0].replace(/\d/g, d => ' '.repeat(+d)).replaceAll('/', '');
const bord = (fen, vorig) => `<div class="b">${[...velden(fen)].map((c, i) => `<i class="${(i + (i >> 3)) % 2 ? 'd' : 'l'}${vorig && velden(vorig)[i] !== c ? ' n' : ''}">${c === ' ' ? '' : `<img src="${svg[c]}">`}${i % 8 === 0 ? `<s>${8 - (i >> 3)}</s>` : ''}${i > 55 ? `<u>${'abcdefgh'[i - 56]}</u>` : ''}</i>`).join('')}</div>`;
writeFileSync(pad('fotoproef/blad.html'), `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Schaakoog fotoproef</title><style>
@page{size:A4;margin:12mm}body{font:11pt/1.4 "Segoe UI",sans-serif;color:#2C2C2A;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:18pt;color:#085041;margin:0 0 3mm}li{margin-bottom:1.5mm}.r{display:grid;grid-template-columns:1fr 1fr;gap:6mm 8mm}.p{break-before:page}
.v{break-inside:avoid}.v p{margin:0 0 1.5mm}.v b{font-size:13pt;color:#085041}
.b{display:grid;grid-template-columns:repeat(8,1fr);width:78mm;border:1px solid #2C2C2A}i{position:relative;aspect-ratio:1;font-style:normal}.l{background:#fff}.d{background:#cfe6dc}
.n{box-shadow:inset 0 0 0 .7mm #378ADD}img{width:100%;display:block}s,u{position:absolute;font-size:6pt;text-decoration:none;color:#085041}s{left:.4mm;top:0}u{right:.4mm;bottom:0}</style>
<h1>Schaakoog: fotoproef</h1><ol>
<li>Maak de foto's in de volgorde van de nummers, 1 tot en met 20, één foto per nummer. Mislukt er een, verwijder die dan meteen.</li>
<li>Zorg dat het hele bord met alle vier de hoeken in beeld is. Houd de telefoon rechtop, op ongeveer 50 cm.</li>
<li>Wissel het licht af: een deel bij daglicht, een deel bij lamplicht. Schrijf op bij welk nummer je wisselt: ______</li>
<li>Bij elk nummer staat waar jij staat. Veld a1 ligt altijd linksvoor bij wit en is donker.</li>
<li>Een blauw randje betekent: hier is iets veranderd sinds de vorige stelling.</li></ol>
<h2 style="font-size:13pt;color:#085041">Foto 1 tot en met 4: de beginstelling</h2><div class="r"><div class="v">${bord(BEGIN)}</div><ol>${begin.map(h => `<li>Sta ${h}.</li>`).join('')}</ol></div>
${[4, 8, 12, 16].map(k => `<div class="r p">${lijst.slice(k, k + 4).map((x, j) => `<div class="v"><p><b>Foto ${x.nr}</b><br>Sta ${x.vanaf}.</p>${bord(x.fen, lijst[k + j - 1].fen)}</div>`).join('')}</div>`).join('')}</html>`);
console.log(lijst.map(x => x.nr + ' ' + x.fen.split(' ')[0] + ' ' + x.fen.split(' ')[0].replace(/[^a-z]/gi, '').length).join('\n'));
process.exit(0);
