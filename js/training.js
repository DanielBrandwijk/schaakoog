// Rekenwerk voor de uitdagingen. Geen scherm en geen opslag, zodat het los te testen is.
export const DAG = 86400000;
export const HERHAAL_NA = [1, 3, 7]; // dagen

export const verwacht = (ik, puzzel) => 1 / (1 + 10 ** ((puzzel - ik) / 400));

export function nieuweRating(rating, puzzel, goed, aantal) {
  const k = aantal < 20 ? 40 : 20;
  return Math.max(300, Math.min(2500, Math.round(rating + k * ((goed ? 1 : 0) - verwacht(rating, puzzel)))));
}

export const dagSleutel = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dagVerder(sleutel, dagen) {
  const [j, m, d] = sleutel.split('-').map(Number);
  return dagSleutel(new Date(j, m - 1, d + dagen, 12));
}

// Kiest een puzzel rond het doel. Al gemaakte puzzels pas als er niets nieuws meer is.
export function kiesPuzzel(puzzels, { doel, gedaan = {}, filter = () => true, niet = [], toeval = Math.random }) {
  const mag = puzzels.filter(p => filter(p) && !niet.includes(p[0]));
  if (!mag.length) return null;
  const nieuw = mag.filter(p => !gedaan[p[0]]);
  const bron = nieuw.length ? nieuw : mag;
  const dichtbij = [...bron].sort((a, b) => Math.abs(a[3] - doel) - Math.abs(b[3] - doel)).slice(0, 25);
  return dichtbij[Math.floor(toeval() * dichtbij.length)];
}

// Zelfde dag en zelfde rating geeft dezelfde drie puzzels.
export function dagUitdaging(puzzels, rating, sleutel, gedaan, filter) {
  let s = 0;
  for (const c of sleutel) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0;
  const toeval = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
  const uit = [];
  for (const verschil of [-150, 0, 120]) {
    const p = kiesPuzzel(puzzels, { doel: rating + verschil, gedaan, filter, niet: uit, toeval });
    if (p) uit.push(p[0]);
  }
  return uit;
}

// Foute puzzels komen terug na 1, 3 en 7 dagen; daarna zijn ze klaar.
export function werkHerhalingBij(herhaal, id, goed, vandaag) {
  const uit = { ...herhaal };
  if (!goed) uit[id] = { stap: 0, op: dagVerder(vandaag, HERHAAL_NA[0]) };
  else if (uit[id] && uit[id].op <= vandaag) {
    const stap = uit[id].stap + 1;
    if (stap >= HERHAAL_NA.length) delete uit[id];
    else uit[id] = { stap, op: dagVerder(vandaag, HERHAAL_NA[stap]) };
  }
  return uit;
}
export const nuHerhalen = (herhaal, vandaag) =>
  Object.keys(herhaal).filter(id => herhaal[id].op <= vandaag).sort((a, b) => herhaal[a].op < herhaal[b].op ? -1 : 1);

// Kinderstand: één zet, en weinig puzzelpunten.
export const kindFilter = p => p[3] < 700 && p[2].split(' ').length === 2;
