const SLEUTEL = 'schaakoog-v1';

export const leegProfiel = (naam, soort, rating) => ({
  id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
  naam, soort, rating, aantal: 0, gedaan: {}, herhaal: {}, thema: {}, dag: null, dagen: []
});

export function lees() {
  try {
    const s = JSON.parse(localStorage.getItem(SLEUTEL));
    if (geldig(s)) return s;
  } catch { /* beschadigd of leeg: opnieuw beginnen */ }
  const p = leegProfiel('Daniël', 'groot', 500);
  return { versie: 1, actief: p.id, profielen: [p] };
}

export function bewaar(staat) {
  try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); return true; } catch { return false; }
}

const isObject = x => x && typeof x === 'object' && !Array.isArray(x);
export function geldig(s) {
  return isObject(s) && s.versie === 1 && Array.isArray(s.profielen) && s.profielen.length > 0 &&
    s.profielen.every(p => isObject(p) && typeof p.id === 'string' && typeof p.naam === 'string' &&
      (p.soort === 'groot' || p.soort === 'kind') && Number.isFinite(p.rating) && Number.isFinite(p.aantal) &&
      isObject(p.gedaan) && isObject(p.herhaal) && isObject(p.thema) && Array.isArray(p.dagen)) &&
    s.profielen.some(p => p.id === s.actief);
}
