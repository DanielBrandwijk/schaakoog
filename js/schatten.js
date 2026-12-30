// Rekenwerk voor "Wie staat er beter?". Geen scherm en geen opslag.
export const WAARDE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const REDENEN = [['materiaal', 'Materiaal'], ['koning', 'Koning'], ['actief', 'Actieve stukken'], ['pionnen', 'Pionnen']];

// c is het voordeel voor wit in honderdsten van een pion; '#3' of '#-3' is mat.
export function winstkans(c) {
  if (typeof c === 'string') return c.startsWith('#-') ? 0 : 100;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}
export const score = (schatting, kans) => Math.round(100 - Math.abs(schatting - kans));

export function materiaal(fen) {
  const uit = { w: 0, b: 0, stukken: { w: {}, b: {} } };
  for (const t of fen.split(' ')[0]) {
    const s = t.toLowerCase(); if (!(s in WAARDE)) continue;
    const k = t === s ? 'b' : 'w';
    uit[k] += WAARDE[s]; uit.stukken[k][s] = (uit.stukken[k][s] ?? 0) + 1;
  }
  return { ...uit, verschil: uit.w - uit.b };
}
// Alleen kenmerken die op het bord na te tellen zijn.
export function kenmerken(fen) {
  const bord = fen.split(' ')[0], groot = (bord.match(/[nbrq]/gi) ?? []).length;
  return {
    fase: groot <= 6 ? 'Eindspel' : groot >= 13 ? 'Opening' : 'Middenspel',
    materiaal: materiaal(fen).verschil === 0 ? 'Materiaal gelijk' : 'Materiaal ongelijk',
    dames: /q/i.test(bord) ? 'Met dames' : 'Zonder dames'
  };
}
export const groep = kans => (kans >= 45 && kans <= 55 ? 'gelijk' : kans >= 25 && kans <= 75 ? 'beter' : 'gewonnen');

// Makkelijk: rustig, en het materiaal wijst de goede kant op. Geeft 'w', 'b', 'gelijk' of null.
export function makkelijk([, fen, waarde, , scherp]) {
  if (scherp) return null;
  const m = materiaal(fen).verschil, kans = winstkans(waarde), g = groep(kans);
  if (m === 0) return g === 'gelijk' ? 'gelijk' : null;
  return g !== 'gelijk' && (m > 0) === (kans > 50) ? (m > 0 ? 'w' : 'b') : null;
}
export const SOORTEN = [['makkelijk', 'Makkelijk'], ['rustig', 'Rustig'], ['scherp', 'Scherp'], ['alles', 'Alles']];
export function kiesStelling(stellingen, soort, gedaan, vorige, toeval = Math.random) {
  const pak = l => {
    const nieuw = l.filter(x => !gedaan.has(x[0])), bron = nieuw.length ? nieuw : l.filter(x => x[0] !== vorige);
    return bron[Math.floor(toeval() * bron.length)];
  };
  if (soort === 'makkelijk') { // wit beter, zwart beter en gelijk komen even vaak voor
    const wil = ['w', 'b', 'gelijk'][Math.floor(toeval() * 3)];
    return pak(stellingen.filter(x => makkelijk(x) === wil));
  }
  return pak(stellingen.filter(x => soort === 'alles' || !!x[4] === (soort === 'scherp')));
}

// antwoorden: [id, schatting, reden]; stellingen: Map van id naar [id, fen, waarde, zetten, scherp]
export function overzicht(antwoorden, stellingen) {
  const rijen = antwoorden.filter(a => stellingen.has(a[0])).map(([id, schatting, reden]) => {
    const s = stellingen.get(id), kans = winstkans(s[2]);
    return { schatting, reden, kans, verschil: schatting - kans, ...kenmerken(s[1]), soort: s[4] ? 'Scherp' : 'Rustig' };
  });
  const gem = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  const groepen = [];
  const naam = Object.fromEntries(REDENEN);
  for (const [veld, titel] of [['fase', ''], ['materiaal', ''], ['dames', ''], ['soort', ''], ['reden', 'Jouw reden: ']]) {
    for (const w of new Set(rijen.map(r => r[veld]))) {
      const deel = rijen.filter(r => r[veld] === w);
      if (deel.length >= 5) groepen.push({ naam: veld === 'reden' ? titel + naam[w].toLowerCase() : w, aantal: deel.length, ernaast: gem(deel.map(r => Math.abs(r.verschil))) });
    }
  }
  return {
    aantal: rijen.length,
    score: gem(rijen.map(r => 100 - Math.abs(r.verschil))),
    altijd50: gem(rijen.map(r => 100 - Math.abs(50 - r.kans))),
    neiging: gem(rijen.map(r => r.verschil)), // boven nul: te optimistisch voor wit
    groepen: groepen.sort((a, b) => b.ernaast - a.ernaast)
  };
}
// Kinderstand: weinig stukken, en even vaak wit meer, zwart meer en gelijk.
export function kiesTelling(stellingen, vorige, toeval = Math.random) {
  const wil = Math.floor(toeval() * 3) - 1;
  const mag = stellingen.filter(s => s[0] !== vorige && (s[1].split(' ')[0].match(/[a-z]/gi) ?? []).length <= 14 && Math.sign(materiaal(s[1]).verschil) === wil);
  return mag[Math.floor(toeval() * mag.length)];
}
