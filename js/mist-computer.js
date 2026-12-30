// Tegenstander voor Mistschaak. Krijgt alleen een waarneming, nooit de echte stand.
// Hij verzint een aantal mogelijke standen die daarbij passen en kiest de zet die gemiddeld het beste is.
import { zetten, doe, tekst } from './mist.js';

export const NIVEAUS = {
  makkelijk: { naam: 'Makkelijk', standen: 1, diep: 1, ruis: 260 },
  gewoon: { naam: 'Gewoon', standen: 3, diep: 2, ruis: 80 },
  moeilijk: { naam: 'Moeilijk', standen: 30, diep: 2, ruis: 0 }
};
const WAARDE = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 3000 };
const BEGIN = { p: [48, 49, 50, 51, 52, 53, 54, 55], n: [57, 62], b: [58, 61], r: [56, 63], q: [59], k: [60] };

export function verzin(w, toeval) {
  const wit = w.kant === 'w', b = Array(64).fill(''), rest = { ...w.rest };
  const zet = (v, t) => { b[v] = wit ? t : t.toUpperCase(); if (rest[t] > 0) rest[t]--; else if (rest.p > 0) rest.p--; };
  for (const v in w.eigen) b[v] = w.eigen[v];
  for (const v in w.vijand) zet(v, w.vijand[v].toLowerCase());
  const dicht = new Set(w.zichtbaar), vast = [], d = wit ? 8 : -8;
  for (const v in w.eigen) if (w.eigen[v].toLowerCase() === 'p') {
    const voor = +v + d, x = v & 7;
    if (voor < 0 || voor > 63) continue;
    if (!dicht.has(voor)) vast.push(voor); // pion kan niet vooruit: daar staat iets
    else if (!b[voor] && (v >> 3) === (wit ? 1 : 6) && !dicht.has(voor + d)) vast.push(voor + d);
    if (x > 0) dicht.add(voor - 1); if (x < 7) dicht.add(voor + 1); // anders was dat stuk te zien
  }
  const mag = (v, t) => !b[v] && !dicht.has(v) && !(t === 'p' && (v < 8 || v > 55));
  const kies = (v, zonder = '') => {
    const pot = Object.entries(rest).flatMap(([t, n]) => (zonder.includes(t) || !mag(v, t) ? [] : Array(n).fill(t)));
    return pot[Math.floor(toeval() * pot.length)];
  };
  // Eerst de velden waar zeker iets staat, met het stuk dat daar het laatst gezien is als dat kan.
  for (const v of vast) if (!b[v] && !dicht.has(v)) {
    const g = w.geheugen[v]?.p;
    zet(v, g && g !== '?' && rest[g] > 0 && mag(v, g) ? g : kies(v, 'k') ?? kies(v) ?? 'q');
  }
  const oud = Object.entries(w.geheugen).sort((a, c) => c[1].n - a[1].n);
  for (const [v, { p, n }] of oud) {
    if (toeval() > Math.exp(-(w.nr - n) / 14)) continue;
    const t = p === '?' ? kies(+v, 'k') : p;
    if (t && rest[t] > 0 && mag(+v, t)) zet(+v, t);
  }
  const thuis = Math.exp(-w.nr / 40);
  for (const t of 'kqrbnp') {
    const plek = BEGIN[t].map(v => (wit ? v : v ^ 56));
    while (rest[t] > 0) {
      let vrij = plek.filter(v => mag(v, t));
      if (!vrij.length || toeval() > (t === 'k' ? 0.4 + thuis * 0.6 : t === 'p' ? 0.35 + thuis * 0.6 : thuis)) {
        vrij = [];
        for (let v = 0; v < 64; v++) if (mag(v, t)) {
          const ver = wit ? v >> 3 : 7 - (v >> 3); // 7 is de eigen achterste rij van de tegenstander
          for (let i = ver >= 4 ? (t === 'k' ? 8 : 3) : 1; i--;) vrij.push(v);
        }
      }
      if (!vrij.length) break;
      zet(vrij[Math.floor(toeval() * vrij.length)], t);
    }
  }
  return { b, wit, rok: w.rok, ep: w.ep, half: 0 };
}
const MIDDEN = Array.from({ length: 64 }, (_, i) => 6 - Math.abs((i & 7) - 3.5) - Math.abs((i >> 3) - 3.5));
function waarde(s) {
  let som = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i]; if (!p) continue;
    const w = p < 'a', t = p.toLowerCase(), y = w ? i >> 3 : 7 - (i >> 3);
    let v = WAARDE[t];
    if (t === 'p') v += y * y * 2 + MIDDEN[i] * 2; else if (t === 'n' || t === 'b') v += MIDDEN[i] * 6 + (y ? 12 : 0); else if (t === 'k') v -= y * 25; else v += MIDDEN[i];
    som += w ? v : -v;
  }
  return s.wit ? som : -som;
}
const WINST = 2500; // begrensd, zodat één verzonnen stand niet alles bepaalt
function reken(s, diep, a, b, slag) {
  if (s.winnaar) return -WINST;
  let beste = -WINST;
  if (diep <= 0) { beste = waarde(s); if (beste >= b || slag <= 0) return beste; a = Math.max(a, beste); }
  const lijst = zetten(s).filter(z => diep > 0 || s.b[z.naar]);
  const w = z => (s.b[z.naar] ? WAARDE[s.b[z.naar].toLowerCase()] * 10 - WAARDE[s.b[z.van].toLowerCase()] : -1e5);
  lijst.sort((x, y) => w(y) - w(x));
  for (const z of lijst) {
    const v = -reken(doe(s, z), diep - 1, -b, -a, diep > 0 ? slag : slag - 1);
    if (v > beste) beste = v;
    if (v > a) a = v;
    if (a >= b) break;
  }
  return beste;
}
export function kiesZet(w, niveau, toeval = Math.random) {
  const n = NIVEAUS[niveau] ?? NIVEAUS.gewoon;
  const kaal = { b: Array(64).fill(''), wit: w.kant === 'w', rok: w.rok, ep: w.ep, half: 0 };
  for (const v in w.eigen) kaal.b[v] = w.eigen[v];
  for (const v in w.vijand) kaal.b[v] = w.vijand[v];
  // Alleen zetten naar velden die echt te zien zijn; een pion voor een mistveld kan niet vooruit.
  const zie = new Set(w.zichtbaar), kan = zetten(kaal).filter(z => zie.has(z.naar) && (!z.promo || z.promo === 'q') &&
    (kaal.b[z.van].toLowerCase() !== 'p' || Math.abs(z.naar - z.van) !== 16 || zie.has((z.van + z.naar) / 2)));
  if (!kan.length) return null;
  const raak = kan.find(z => kaal.b[z.naar].toLowerCase() === 'k');
  if (raak) return tekst(raak);
  const punten = kan.map(() => 0);
  for (let i = 0; i < n.standen; i++) {
    const s = verzin(w, toeval);
    kan.forEach((z, j) => { punten[j] -= reken(doe(s, z), n.diep - 1, -1e6, 1e6, 3) / n.standen; });
  }
  let beste = 0, top = -Infinity;
  punten.forEach((p, j) => { const v = p + toeval() * (n.ruis + 6); if (v > top) { top = v; beste = j; } });
  return tekst(kan[beste]);
}
