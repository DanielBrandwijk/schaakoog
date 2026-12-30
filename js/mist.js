// Spelregels van Mistschaak. Geen scherm en geen opslag.
// Je ziet je eigen stukken en de velden waar ze heen kunnen. Schaak bestaat niet; wie de koning slaat wint.
const L = 'abcdefgh';
export const naam = i => L[i & 7] + ((i >> 3) + 1);
export const veld = v => L.indexOf(v[0]) + (v[1] - 1) * 8;
const isWit = p => p < 'a';
const PAARD = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const RECHT = [[1, 0], [-1, 0], [0, 1], [0, -1]], SCHUIN = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ALLE = [...RECHT, ...SCHUIN];
const LIJN = { b: SCHUIN, r: RECHT, q: ALLE };

export function vanFen(fen) {
  const [bord, beurt, rok, ep, half] = fen.split(' '), b = Array(64).fill('');
  bord.split('/').forEach((r, y) => { let x = 0; for (const c of r) { if (c > '0' && c < '9') x += +c; else b[(7 - y) * 8 + x++] = c; } });
  return { b, wit: beurt === 'w', rok: rok === '-' ? '' : rok, ep: ep && ep !== '-' ? veld(ep) : -1, half: +half || 0 };
}
export const begin = () => vanFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

export function zetten(s, wit = s.wit) {
  const uit = [], b = s.b;
  const zet = (van, naar, promo) => uit.push({ van, naar, promo });
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || isWit(p) !== wit) continue;
    const x = i & 7, y = i >> 3, t = p.toLowerCase();
    if (t === 'p') {
      const d = wit ? 1 : -1, laatste = y + d === (wit ? 7 : 0);
      const pion = n => { if (laatste) for (const q of 'qrbn') zet(i, n, q); else zet(i, n); };
      if (y + d < 0 || y + d > 7) continue;
      const voor = i + 8 * d;
      if (!b[voor]) { pion(voor); if (y === (wit ? 1 : 6) && !b[voor + 8 * d]) zet(i, voor + 8 * d); }
      for (const dx of [-1, 1]) {
        if (x + dx < 0 || x + dx > 7) continue;
        const n = voor + dx;
        if ((b[n] && isWit(b[n]) !== wit) || (n === s.ep && wit === s.wit)) pion(n);
      }
    } else if (t === 'n' || t === 'k') {
      for (const [dx, dy] of t === 'n' ? PAARD : ALLE) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue;
        const n = ny * 8 + nx;
        if (!b[n] || isWit(b[n]) !== wit) zet(i, n);
      }
      if (t === 'k' && i === (wit ? 4 : 60)) {
        const r = wit ? 'R' : 'r';
        if (s.rok.includes(wit ? 'K' : 'k') && !b[i + 1] && !b[i + 2] && b[i + 3] === r) zet(i, i + 2);
        if (s.rok.includes(wit ? 'Q' : 'q') && !b[i - 1] && !b[i - 2] && !b[i - 3] && b[i - 4] === r) zet(i, i - 2);
      }
    } else for (const [dx, dy] of LIJN[t]) {
      for (let nx = x + dx, ny = y + dy; nx >= 0 && nx < 8 && ny >= 0 && ny < 8; nx += dx, ny += dy) {
        const n = ny * 8 + nx;
        if (!b[n]) { zet(i, n); continue; }
        if (isWit(b[n]) !== wit) zet(i, n);
        break;
      }
    }
  }
  return uit;
}
const HOEK = { 0: 'Q', 7: 'K', 56: 'q', 63: 'k', 4: 'KQ', 60: 'kq' };
export function doe(s, z) {
  const b = s.b.slice(), p = b[z.van], pion = p === 'P' || p === 'p';
  let geslagen = b[z.naar], op = z.naar, rok = s.rok;
  if (pion && z.naar === s.ep && !geslagen) { op = z.naar + (s.wit ? -8 : 8); geslagen = b[op]; b[op] = ''; }
  b[z.naar] = z.promo ? (s.wit ? z.promo.toUpperCase() : z.promo) : p; b[z.van] = '';
  if ((p === 'K' || p === 'k') && Math.abs(z.naar - z.van) === 2) {
    const kort = z.naar > z.van;
    b[z.van + (kort ? 1 : -1)] = b[z.van + (kort ? 3 : -4)]; b[z.van + (kort ? 3 : -4)] = '';
  }
  if (rok) for (const v of [z.van, z.naar]) for (const c of HOEK[v] ?? '') rok = rok.replace(c, '');
  return {
    b, wit: !s.wit, rok, ep: pion && Math.abs(z.naar - z.van) === 16 ? (z.van + z.naar) / 2 : -1,
    half: pion || geslagen ? 0 : s.half + 1, geslagen, op,
    winnaar: geslagen === 'k' ? 'w' : geslagen === 'K' ? 'b' : undefined
  };
}
export const tekst = z => naam(z.van) + naam(z.naar) + (z.promo ?? '');
export const zoek = (s, u) => zetten(s).find(z => tekst(z) === u);

export function zicht(s, kant) {
  const wit = kant === 'w', v = new Set();
  s.b.forEach((p, i) => { if (p && isWit(p) === wit) v.add(i); });
  for (const z of zetten(s, wit)) v.add(z.naar);
  return v;
}
const sleutel = s => s.b.map(x => x || '.').join('') + s.wit + s.rok + s.ep;

// Speelt een lijst zetten na. Geeft null als er een onmogelijke zet in staat.
export function speelNa(lijst) {
  const standen = [begin()], gezien = new Map([[sleutel(standen[0]), 1]]);
  let uitslag = null;
  for (const u of lijst) {
    const s = standen.at(-1), z = !uitslag && typeof u === 'string' && zoek(s, u);
    if (!z) return null;
    const n = doe(s, z), k = sleutel(n);
    n.zet = z; standen.push(n); gezien.set(k, (gezien.get(k) ?? 0) + 1);
    if (n.winnaar) uitslag = { winnaar: n.winnaar, reden: 'koning' };
    else if (gezien.get(k) >= 3) uitslag = { winnaar: null, reden: 'herhaling' };
    else if (n.half >= 100) uitslag = { winnaar: null, reden: 'vijftig' };
    else if (!zetten(n).length) uitslag = { winnaar: null, reden: 'vast' };
  }
  return { standen, uitslag };
}

// Alles wat een speler eerlijk kan weten, en niets meer. Dit is het enige wat de computer krijgt.
export function waarneming(standen, kant) {
  const wit = kant === 'w', geheugen = {}, rest = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  let zie;
  standen.forEach((s, n) => {
    zie = zicht(s, kant);
    if (n && s.geslagen) {
      if (s.wit !== wit) { const t = s.geslagen.toLowerCase(); if (rest[t] > 0) rest[t]--; else if (rest.p > 0) rest.p--; }
      else geheugen[s.op] = { p: '?', n };
    }
    for (const v in geheugen) if (zie.has(+v) && (!s.b[v] || isWit(s.b[v]) === wit)) delete geheugen[v];
    for (const v of zie) if (s.b[v] && isWit(s.b[v]) !== wit) geheugen[v] = { p: s.b[v].toLowerCase(), n };
  });
  const s = standen.at(-1), eigen = {}, vijand = {};
  for (const v of zie) if (s.b[v]) (isWit(s.b[v]) === wit ? eigen : vijand)[v] = s.b[v];
  for (const v in vijand) delete geheugen[v];
  return {
    kant, eigen, vijand, zichtbaar: [...zie].sort((a, b) => a - b), geheugen, rest, nr: standen.length - 1,
    rok: [...s.rok].filter(c => isWit(c) === wit).join(''),
    ep: s.ep >= 0 && s.wit === wit && zie.has(s.ep) ? s.ep : -1
  };
}

// Zelfde vorm als chess.js, zodat het gewone bord ermee kan werken. Zonder kant is alles te zien.
export class MistBord {
  constructor(stand, kant = null) { this.s = stand; this.kant = kant; this.zie = kant ? zicht(stand, kant) : null; }
  turn() { return this.s.wit ? 'w' : 'b'; }
  inCheck() { return false; }
  mist(v) { return !!this.zie && !this.zie.has(veld(v)); }
  get(v) { const p = this.s.b[veld(v)]; return !p || this.mist(v) ? undefined : { type: p.toLowerCase(), color: isWit(p) ? 'w' : 'b' }; }
  moves({ square }) {
    if (this.kant && this.kant !== this.turn()) return [];
    return zetten(this.s).filter(z => z.van === veld(square)).map(z => ({ from: square, to: naam(z.naar), promotion: z.promo }));
  }
}
