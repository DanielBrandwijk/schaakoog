// Stockfish in een eigen werker. Geeft het voordeel altijd vanuit wit.
let werker = null, bezig = null, rij = Promise.resolve();

function begin() {
  if (werker) return werker;
  werker = new Promise((klaar, mis) => {
    const w = new Worker('vendor/stockfish/stockfish-19-lite-single.js');
    const klok = setTimeout(() => mis(new Error('Schaakcomputer start niet')), 20000);
    w.onmessage = e => {
      const r = String(e.data);
      if (r === 'uciok') w.postMessage('isready');
      else if (r === 'readyok') { clearTimeout(klok); klaar(w); }
      else bezig?.(r);
    };
    w.onerror = e => { clearTimeout(klok); w.terminate(); mis(e); };
    w.postMessage('uci');
  });
  werker.catch(() => { werker = null; });
  return werker;
}
export function leesScore(regel, wit) {
  const m = /\bscore (cp|mate) (-?\d+)/.exec(regel);
  if (!m || /\b(upper|lower)bound\b/.test(regel)) return null;
  const v = +m[2] * (wit ? 1 : -1);
  if (m[1] === 'cp') return v;
  return (wit ? +m[2] > 0 : +m[2] <= 0) ? '#' + Math.abs(v) : '#-' + Math.abs(v);
}
export function bereken(fen, ms = 700) {
  const taak = rij.then(async () => {
    const w = await begin(), wit = fen.split(' ')[1] === 'w';
    return new Promise((klaar, mis) => {
      let laatste = null;
      const klok = setTimeout(() => { bezig = null; w.terminate(); werker = null; mis(new Error('Geen antwoord')); }, ms + 10000);
      bezig = r => {
        if (r.startsWith('info')) laatste = leesScore(r, wit) ?? laatste;
        else if (r.startsWith('bestmove')) { clearTimeout(klok); bezig = null; klaar({ waarde: laatste, zet: r.split(' ')[1] }); }
      };
      w.postMessage('position fen ' + fen); w.postMessage('go movetime ' + ms);
    });
  });
  rij = taak.catch(() => {});
  return taak;
}
