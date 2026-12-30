// Scherm "Wie staat er beter?" en de telopdracht van de kinderstand.
import { Chess } from '../vendor/chess.js';
import { Bord } from './bord.js';
import * as S from './schatten.js';
import { bereken } from './motor.js';

const KANT = { w: 'Wit', b: 'Zwart' };
const nl = san => san.replace(/[NBRQ]/g, c => ({ N: 'P', B: 'L', R: 'T', Q: 'D' })[c]);
const pct = x => `${Math.round(x)}%`;
const punten = n => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const MEERVOUD = { q: ['dame', 'dames'], r: ['toren', 'torens'], b: ['loper', 'lopers'], n: ['paard', 'paarden'], p: ['pion', 'pionnen'] };
let nu = null, app = null;

export function stop() { nu = null; }
export function toonInschatten(context) {
  app = context;
  const p = app.ik();
  if (!nu || nu.speler !== p.id || nu.kind !== (p.soort === 'kind')) kies();
  else teken();
}
function kies() {
  const p = app.ik(), kind = p.soort === 'kind', vorige = nu?.s[0];
  let s;
  if (kind) s = S.kiesTelling(app.stellingen, vorige);
  else {
    const soort = p.schatSoort ?? 'rustig', gedaan = new Set((p.schat ?? []).map(a => a[0]));
    const mag = app.stellingen.filter(x => soort === 'alles' || !!x[4] === (soort === 'scherp'));
    const nieuw = mag.filter(x => !gedaan.has(x[0])), bron = nieuw.length ? nieuw : mag.filter(x => x[0] !== vorige);
    s = bron[Math.floor(Math.random() * bron.length)];
  }
  nu = { s, speler: p.id, kind, schatting: 50, reden: null, klaar: false, stap: 0, proef: null };
  teken();
}
const beginKant = () => nu.s[1].split(' ')[1];

function teken() {
  app.el.innerHTML = '<div class="tafel"><div id="bord"></div><div id="paneel" class="vak"></div></div>';
  nu.bord = new Bord(app.el.querySelector('#bord'), { opZet: probeer });
  bordBij(); (nu.kind ? kindPaneel : nu.klaar ? uitslag : vraag)();
}
function bordBij() {
  const c = new Chess(nu.s[1]);
  let laatste = [];
  if (nu.proef) for (const u of nu.proef.zetten) { const z = speel(c, u); laatste = [z.from, z.to]; }
  else for (const u of nu.s[3].split(' ').slice(0, nu.stap)) { const z = speel(c, u); laatste = [z.from, z.to]; }
  nu.chess = c;
  nu.bord.zet(c, { kant: 'w', vrij: !!nu.proef, laatste });
}
const speel = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const paneel = html => { const e = app.el.querySelector('#paneel'); e.innerHTML = html; return e; };

/* ---------- Schatten ---------- */
const schatTekst = x => (x === 50 ? 'Gelijk' : x > 50 ? `Wit ${x}%` : `Zwart ${100 - x}%`);
function vraag() {
  const soort = app.ik().schatSoort ?? 'rustig';
  const e = paneel(`
    <div class="vraagkop"><h1>Wie staat er beter?</h1><p>${KANT[beginKant()]} is aan zet</p></div>
    <div class="schuif"><output id="stand">${schatTekst(nu.schatting)}</output>
      <input type="range" id="schatting" min="0" max="100" value="${nu.schatting}" aria-label="Schatting" aria-valuetext="${schatTekst(nu.schatting)}">
      <div class="uiteinden"><span>Zwart wint</span><span>Wit wint</span></div></div>
    <fieldset><legend>Belangrijkste reden</legend>${S.REDENEN.map(([k, n]) =>
      `<label class="keus"><input type="radio" name="reden" value="${k}" ${nu.reden === k ? 'checked' : ''}>${n}</label>`).join('')}</fieldset>
    <button type="button" class="hoofd" id="kijk" ${nu.reden ? '' : 'disabled'}>Bekijk de uitslag</button>
    <label class="klein regel">Stellingen <select id="soort">${[['rustig', 'Rustig'], ['scherp', 'Scherp'], ['alles', 'Allebei']].map(([k, n]) => `<option value="${k}" ${k === soort ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`);
  e.querySelector('#schatting').oninput = ev => {
    nu.schatting = +ev.target.value; const t = schatTekst(nu.schatting);
    e.querySelector('#stand').textContent = t; ev.target.setAttribute('aria-valuetext', t);
  };
  e.querySelectorAll('[name=reden]').forEach(r => { r.onchange = () => { nu.reden = r.value; e.querySelector('#kijk').disabled = false; }; });
  e.querySelector('#soort').onchange = ev => { app.ik().schatSoort = ev.target.value; app.opslaan(); kies(); };
  e.querySelector('#kijk').onclick = () => {
    const p = app.ik();
    nu.klaar = true; (p.schat ??= []).push([nu.s[0], nu.schatting, nu.reden]); app.opslaan(); uitslag();
  };
}
function uitslag() {
  const kans = S.winstkans(nu.s[2]), m = S.materiaal(nu.s[1]).verschil, zetten = nu.s[3].split(' ');
  const c = new Chess(nu.s[1]), namen = zetten.map(u => nl(speel(c, u).san));
  const mat = m === 0 ? 'Gelijk' : `${KANT[m > 0 ? 'w' : 'b']} ${punten(Math.abs(m))} meer`;
  const e = paneel(`
    <h1>${S.score(nu.schatting, kans)} van de 100 punten</h1>
    <div class="balk" role="img" aria-label="Winstkans voor wit ${pct(kans)}, jouw schatting ${pct(nu.schatting)}">
      <div class="wit" style="width:${kans}%"></div><i style="left:${nu.schatting}%"></i></div>
    <dl><dt>Winstkans wit</dt><dd>${pct(kans)}</dd><dt>Jouw schatting</dt><dd>${pct(nu.schatting)}</dd>
      <dt>Materiaal</dt><dd>${mat}</dd><dt>Jouw reden</dt><dd>${Object.fromEntries(S.REDENEN)[nu.reden]}</dd></dl>
    <button type="button" class="hoofd" id="nieuw">Volgende stelling</button>
    ${nu.proef ? proefHtml() : `
    <h2>Beste voortzetting</h2>
    <p class="voortzetting">${namen.map((n, i) => `<button type="button" data-stap="${i + 1}" ${nu.stap === i + 1 ? 'aria-current="step"' : ''}>${n}</button>`).join('')}</p>
    <div class="knoppen"><button type="button" id="terug" ${nu.stap ? '' : 'disabled'}>Vorige zet</button><button type="button" id="vooruit" ${nu.stap < zetten.length ? '' : 'disabled'}>Volgende zet</button><button type="button" id="zelf">Zelf proberen</button></div>`}
    <p class="klein">Winstkans telt remise als half mee. De computer geeft geen reden; alleen het materiaal is na te tellen.</p>`);
  const naar = n => { nu.stap = n; bordBij(); uitslag(); };
  e.querySelectorAll('[data-stap]').forEach(k => { k.onclick = () => naar(+k.dataset.stap); });
  const op = (id, f) => { const k = e.querySelector(id); if (k) k.onclick = f; };
  op('#terug', () => naar(nu.stap - 1)); op('#vooruit', () => naar(nu.stap + 1)); op('#nieuw', kies);
  op('#zelf', () => { nu.proef = { zetten: zetten.slice(0, nu.stap), namen: namen.slice(0, nu.stap), uit: null }; bordBij(); reken(); });
  op('#zetterug', () => { nu.proef.zetten.pop(); nu.proef.namen.pop(); bordBij(); reken(); });
  op('#stopproef', () => { nu.proef = null; bordBij(); uitslag(); });
}
function proefHtml() {
  const f = nu.proef, c = nu.chess;
  const eind = c.isCheckmate() ? 'Schaakmat.' : c.isStalemate() ? 'Pat: remise.' : c.isDraw() ? 'Remise.' : '';
  return `<h2>Zelf proberen</h2>
    <p>${eind || `${KANT[c.turn()]} is aan zet. Zet voor beide kanten.`}</p>
    ${f.namen.length ? `<p class="zetten">${f.namen.join(' &nbsp; ')}</p>` : ''}
    ${eind ? '' : `<p aria-live="polite">${f.fout ? 'De schaakcomputer start niet. Sluit de app en open hem opnieuw.' : f.uit === null ? 'Rekent…' : `Winstkans wit nu: <b>${pct(S.winstkans(f.uit))}</b>`}</p>`}
    <p class="klein">Korte berekening op dit toestel. Kan iets afwijken van de winstkans hierboven.</p>
    <div class="knoppen"><button type="button" id="zetterug" ${f.zetten.length ? '' : 'disabled'}>Zet terug</button><button type="button" id="stopproef">Stop met proberen</button></div>`;
}
function probeer(uci) {
  if (!nu?.proef) return;
  const z = speel(nu.chess, uci);
  nu.proef.zetten.push(uci); nu.proef.namen.push(nl(z.san)); bordBij(); reken();
}
async function reken() {
  const f = nu.proef, n = f.nr = (f.nr ?? 0) + 1;
  f.uit = null; f.fout = false; uitslag();
  if (nu.chess.isGameOver()) return;
  try { const r = await bereken(nu.chess.fen()); if (nu?.proef === f && f.nr === n) f.uit = r.waarde; }
  catch (x) { console.error(x); f.fout = true; }
  if (nu?.proef === f && f.nr === n && app.el.querySelector('#paneel')) uitslag();
}

/* ---------- Kinderstand ---------- */
function kindPaneel() {
  const m = S.materiaal(nu.s[1]), goed = m.verschil > 0 ? 'w' : m.verschil < 0 ? 'b' : 'g';
  const optel = k => Object.keys(MEERVOUD).filter(s => m.stukken[k][s]).map(s => { const n = m.stukken[k][s]; return `${n} ${MEERVOUD[s][n > 1 ? 1 : 0]}: ${n * S.WAARDE[s]}`; }).join('<br>') || 'alleen de koning: 0';
  const e = paneel(nu.klaar ? `
    <h1>${nu.antwoord === goed ? 'Goed geteld!' : 'Kijk nog eens mee'}</h1>
    <div class="telling"><div><h2>Wit: ${m.w}</h2><p>${optel('w')}</p></div><div><h2>Zwart: ${m.b}</h2><p>${optel('b')}</p></div></div>
    <p>${goed === 'g' ? 'Ze hebben evenveel.' : `${KANT[goed]} heeft ${punten(Math.abs(m.verschil))} meer.`}</p>
    <button type="button" class="hoofd" id="nieuw">Volgende</button>` : `
    <h1>Wie heeft meer punten?</h1>
    <p class="waarden">${['p', 'n', 'b', 'r', 'q'].map(s => `<span><img src="stukken/w${s.toUpperCase()}.svg" alt="${MEERVOUD[s][0]}">${S.WAARDE[s]}</span>`).join('')}</p>
    <p>De koning telt niet mee.</p>
    <div class="knoppen">${[['w', 'Wit'], ['g', 'Evenveel'], ['b', 'Zwart']].map(([k, n]) => `<button type="button" data-kies="${k}">${n}</button>`).join('')}</div>`);
  e.querySelectorAll('[data-kies]').forEach(k => {
    k.onclick = () => {
      const t = app.ik().tel ??= { goed: 0, totaal: 0 };
      nu.antwoord = k.dataset.kies; nu.klaar = true; t.totaal++; if (nu.antwoord === goed) t.goed++;
      app.opslaan(); kindPaneel();
    };
  });
  const v = e.querySelector('#nieuw'); if (v) v.onclick = kies;
}

/* ---------- Voortgang ---------- */
export function dashboard(p, perId) {
  if (p.soort === 'kind') return p.tel?.totaal ? `<section class="vak"><h2>Punten tellen</h2><p>${p.tel.goed} van de ${p.tel.totaal} goed.</p></section>` : '';
  const o = S.overzicht(p.schat ?? [], perId);
  if (!o.aantal) return '';
  const n = Math.round(Math.abs(o.neiging));
  const neiging = o.aantal < 10 ? `Na 10 stellingen zie je hier of je te optimistisch bent. Nog ${10 - o.aantal} te gaan.`
    : n < 3 ? 'Je bent niet duidelijk te optimistisch voor wit of zwart.'
      : `Je bent te optimistisch voor ${o.neiging > 0 ? 'wit' : 'zwart'}: gemiddeld ${n} procentpunt.`;
  return `<section class="vak breed"><h2>Wie staat er beter?</h2>
    <p>${neiging}</p>
    <dl><dt>Stellingen</dt><dd>${o.aantal}</dd><dt>Gemiddelde score</dt><dd>${Math.round(o.score)}</dd><dt>Score als je altijd "gelijk" kiest</dt><dd>${Math.round(o.altijd50)}</dd></dl>
    ${o.groepen.length ? `<table><thead><tr><th>Soort stelling</th><th>Aantal</th><th>Gemiddeld ernaast</th></tr></thead><tbody>${o.groepen.map(g =>
      `<tr><td>${g.naam}</td><td>${g.aantal}</td><td>${Math.round(g.ernaast)}</td></tr>`).join('')}</tbody></table>
    <p class="klein">Een soort verschijnt vanaf 5 stellingen. Opening: minstens 13 van de 14 grote stukken. Eindspel: hooguit 6. Rustig: geen schaak, geen slagzet als beste zet en geen enkele zet die er ver bovenuit steekt.</p>` : ''}</section>`;
}
