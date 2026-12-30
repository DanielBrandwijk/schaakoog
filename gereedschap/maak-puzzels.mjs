// Maakt data/puzzels.json uit het puzzelbestand van Lichess (CC0).
// Gebruik: node gereedschap/maak-puzzels.mjs <pad naar lichess_db_puzzle.csv.zst>
import { createReadStream, writeFileSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { THEMAS } from '../js/themas.js';

const LAAG = 400, HOOG = 2000;
const quotum = r => (r < 1200 ? 45 : 15);

// Vaste reeks toevalsgetallen, zodat dezelfde invoer dezelfde set geeft.
let s = 20261230;
const toeval = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const bakken = new Map();
const invoer = createReadStream(process.argv[2]).pipe(createZstdDecompress());
let gezien = 0;
for await (const regel of createInterface({ input: invoer, crlfDelay: Infinity })) {
  const v = regel.split(',');
  const rating = +v[3];
  if (!(rating >= LAAG && rating < HOOG)) continue;
  if (+v[4] > 90 || +v[5] < 90 || +v[6] < 300) continue;
  gezien++;
  const tags = v[7].split(' ');
  let masker = 0;
  THEMAS.forEach((t, i) => { if (tags.includes(t.tag)) masker |= 1 << i; });
  THEMAS.forEach((t, i) => {
    if (!(masker & (1 << i))) return;
    const sleutel = i + ':' + Math.floor(rating / 100);
    let bak = bakken.get(sleutel);
    if (!bak) bakken.set(sleutel, (bak = { n: 0, items: [] }));
    bak.n++;
    const item = [v[0], v[1], v[2], rating, masker];
    const max = quotum(rating);
    if (bak.items.length < max) bak.items.push(item);
    else { const j = Math.floor(toeval() * bak.n); if (j < max) bak.items[j] = item; }
  });
}
const uniek = new Map();
for (const bak of bakken.values()) for (const it of bak.items) uniek.set(it[0], it);
const lijst = [...uniek.values()].sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1));
writeFileSync(new URL('../data/puzzels.json', import.meta.url), '[\n' + lijst.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log('bruikbaar:', gezien, 'gekozen:', lijst.length);
THEMAS.forEach((t, i) => console.log(t.naam.padEnd(16),
  Array.from({ length: 16 }, (_, k) => bakken.get(i + ':' + (k + 4))?.items.length ?? 0).join(' ')));
