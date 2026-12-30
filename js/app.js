import { Chess } from '../vendor/chess.js';
import { Bord } from './bord.js';
import { THEMAS, themasVan } from './themas.js';
import * as T from './training.js';
import { toonInschatten, stop as stopInschatten, dashboard } from './inschatten.js';
import { toonMistschaak, stop as stopMist, mistStand } from './mistschaak.js';
import { lees, bewaar, geldig, leegProfiel } from './opslag.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nl = san => san.replace(/[NBRQ]/g, c => ({ N: 'P', B: 'L', R: 'T', Q: 'D' })[c]);
const KANT = { w: 'Wit', b: 'Zwart' };

let stellingen = [], stellingPerId = new Map();
let staat = lees(), puzzels = [], perId = new Map(), beurt = null, melding = null;
const ik = () => staat.profielen.find(p => p.id === staat.actief);
const kind = () => ik().soort === 'kind';
const filterVoorMij = () => (kind() ? T.kindFilter : () => true);
const bekend = id => perId.has(id);
const herhaalLijst = () => T.nuHerhalen(ik().herhaal, T.dagSleutel()).filter(bekend);
function opslaan() { if (!bewaar(staat)) meld('Opslaan lukt niet. Maak ruimte vrij op dit toestel en probeer het opnieuw.'); }

function meld(tekst, knop, doe) {
  clearTimeout(melding);
  const m = $('#melding');
  m.innerHTML = `<span>${esc(tekst)}</span>` + (knop ? `<button type="button">${esc(knop)}</button>` : '');
  m.hidden = false;
  if (knop) m.querySelector('button').onclick = () => { m.hidden = true; doe(); };
  melding = setTimeout(() => { m.hidden = true; }, knop ? 9000 : 5000);
}
function metTerug(tekst, wijzig) {
  const oud = structuredClone(staat);
  wijzig(); opslaan(); toon();
  meld(tekst, 'Ongedaan maken', () => { staat = oud; opslaan(); toon(); });
}

/* ---------- Oefenen ---------- */
function dagVanNu() {
  const p = ik(), nu = T.dagSleutel();
  if (!p.dag || p.dag.op !== nu || !p.dag.ids?.every(bekend)) {
    p.dag = { op: nu, ids: T.dagUitdaging(puzzels, p.rating, nu, p.gedaan, filterVoorMij()), klaar: {} };
    opslaan();
  }
  return p.dag;
}
function toonOefenen() {
  const p = ik(), dag = dagVanNu(), klaar = dag.ids.filter(id => id in dag.klaar).length, her = herhaalLijst();
  const themas = THEMAS.filter((t, i) => puzzels.some(z => z[4] & (1 << i) && filterVoorMij()(z)));
  $('#scherm').innerHTML = `
    <section class="vak dag">
      <h1>Uitdaging van vandaag</h1>
      <p>${klaar === dag.ids.length
        ? `Klaar: ${dag.ids.filter(id => dag.klaar[id]).length} van de ${dag.ids.length} in één keer goed. Morgen staan er drie nieuwe.`
        : `Drie puzzels, van makkelijk naar moeilijk. ${klaar ? `Nog ${dag.ids.length - klaar} te gaan.` : ''}`}</p>
      ${klaar < dag.ids.length ? `<button type="button" class="hoofd" data-doe="dag">${klaar ? 'Verder' : 'Begin'}</button>` : ''}
    </section>
    <section class="vak">
      <h2>Vrij oefenen</h2>
      <div class="lijst">
        <button type="button" data-doe="mix"><b>Door elkaar</b><span>Past zich aan jou aan</span></button>
        ${her.length ? `<button type="button" data-doe="herhaal"><b>Herhalen</b><span>${her.length} ${her.length === 1 ? 'puzzel' : 'puzzels'} die eerder misging${her.length === 1 ? '' : 'en'}</span></button>` : ''}
      </div>
    </section>
    <section class="vak breed">
      <h2>Op thema</h2>
      <div class="lijst themas">${themas.map(t =>
        `<button type="button" data-doe="thema" data-tag="${t.tag}"><b>${t.naam}</b><span>${t.uitleg}</span></button>`).join('')}</div>
    </section>`;
}

/* ---------- Puzzel spelen ---------- */
function volgende(modus) {
  const p = ik();
  let id;
  if (modus.soort === 'dag') { const d = dagVanNu(); id = d.ids.find(x => !(x in d.klaar)); }
  else if (modus.soort === 'herhaal') id = herhaalLijst()[0];
  else {
    const i = THEMAS.findIndex(t => t.tag === modus.tag), f = filterVoorMij();
    id = T.kiesPuzzel(puzzels, {
      doel: p.rating - 50, gedaan: p.gedaan, niet: beurt ? [beurt.p[0]] : [],
      filter: z => f(z) && (modus.soort !== 'thema' || z[4] & (1 << i))
    })?.[0];
  }
  if (!id) { beurt = null; location.hash = 'oefenen'; toon(); return; }
  start(perId.get(id), modus);
}
function start(p, modus) {
  if (beurt) clearTimeout(beurt.klok);
  const chess = new Chess(p[1]);
  beurt = { p, modus, chess, zetten: p[2].split(' '), i: 0, geteld: null, hulp: 0, klaar: false, gespeeld: [], tekst: '', soort: '', klok: 0, verschil: 0 };
  beurt.kant = chess.turn() === 'w' ? 'b' : 'w';
  if (location.hash !== '#speel') location.hash = 'speel'; else toon();
}
function toonSpeel() {
  if (!beurt) { location.hash = 'oefenen'; return; }
  $('#scherm').innerHTML = '<div class="tafel"><div id="bord"></div><div id="paneel" class="vak" aria-live="polite"></div></div>';
  const b = beurt;
  b.bord = new Bord($('#bord'), { opZet: zetVanMij });
  b.bord.zet(b.chess, { kant: b.kant, vrij: b.i > 0 && !b.klaar && b.chess.turn() === b.kant, laatste: b.laatste ?? [] });
  paneel();
  if (!b.klaar && b.chess.turn() !== b.kant) b.klok = setTimeout(() => antwoord(b), 600);
}
function speelZet(b, uci) {
  const z = b.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  b.i++; b.laatste = [z.from, z.to];
  if (b.i > 1) b.gespeeld.push(nl(z.san));
  return z;
}
function antwoord(b) {
  if (b !== beurt || b.klaar) return;
  speelZet(b, b.zetten[b.i]);
  b.bord.zet(b.chess, { vrij: true, laatste: b.laatste });
  paneel();
}
function zetVanMij(uci) {
  const b = beurt;
  if (!b || b.klaar || b.chess.turn() !== b.kant) return;
  let goed = uci === b.zetten[b.i];
  if (!goed) { // elke zet die mat geeft is ook goed
    const proef = new Chess(b.chess.fen());
    proef.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    goed = proef.isCheckmate();
  }
  if (!goed) {
    tel(b, false);
    b.tekst = 'Dit is niet de beste zet. Probeer het nog eens.'; b.soort = 'fout';
    b.bord.toonFout(uci.slice(2, 4)); paneel(); return;
  }
  speelZet(b, uci);
  b.wenk = false;
  const af = b.i >= b.zetten.length || b.chess.isCheckmate();
  b.bord.zet(b.chess, { vrij: false, laatste: b.laatste });
  if (af) return rondAf(b, true);
  b.tekst = 'Goed. Ga verder.'; b.soort = 'goed'; paneel();
  b.klok = setTimeout(() => antwoord(b), 500);
}
// Telt alleen de eerste uitkomst van een puzzel.
function tel(b, goed) {
  if (b.geteld !== null) return;
  b.geteld = goed;
  const p = ik(), id = b.p[0], nu = T.dagSleutel(), eerder = p.gedaan[id];
  const metHulp = goed && b.hulp > 0;
  if (!metHulp) {
    if (!eerder && b.modus.soort !== 'herhaal') {
      const oud = p.rating;
      p.rating = T.nieuweRating(oud, b.p[3], goed, p.aantal);
      b.verschil = p.rating - oud; p.aantal++;
      for (const t of themasVan(b.p[4])) {
        const r = p.thema[t.tag] ??= { goed: 0, totaal: 0 };
        r.totaal++; if (goed) r.goed++;
      }
    }
    p.herhaal = T.werkHerhalingBij(p.herhaal, id, goed, nu);
  } else if (p.herhaal[id]) p.herhaal = T.werkHerhalingBij(p.herhaal, id, false, nu);
  p.gedaan[id] = goed && !metHulp ? 1 : (eerder ?? 2);
  opslaan();
}
function rondAf(b, zelf) {
  tel(b, zelf); b.klaar = true;
  const p = ik();
  if (b.modus.soort === 'dag' && p.dag?.ids.includes(b.p[0])) {
    p.dag.klaar[b.p[0]] = b.geteld && !b.hulp;
    if (p.dag.ids.every(x => x in p.dag.klaar) && !p.dagen.includes(p.dag.op)) p.dagen.push(p.dag.op);
  }
  opslaan();
  b.soort = zelf ? 'goed' : '';
  b.tekst = !zelf ? 'Dit was de oplossing.'
    : b.geteld && !b.hulp ? 'Goed, in één keer.' : b.hulp ? 'Opgelost, met een hint.' : 'Opgelost.';
  paneel();
}
function paneel() {
  const b = beurt, el = $('#paneel');
  if (!b || !el) return;
  const thema = THEMAS.find(t => t.tag === b.modus.tag);
  const kop = { dag: 'Uitdaging van vandaag', herhaal: 'Herhalen', mix: 'Door elkaar' }[b.modus.soort] ?? thema.naam;
  const dag = b.modus.soort === 'dag' ? ik().dag : null;
  const meer = dag ? dag.ids.some(x => !(x in dag.klaar)) : b.modus.soort !== 'herhaal' || herhaalLijst().length > 0;
  el.innerHTML = `
    <p class="klein">${kop}${dag ? `, puzzel ${dag.ids.indexOf(b.p[0]) + 1} van ${dag.ids.length}` : ''}</p>
    <h1>${b.klaar ? b.tekst : `${KANT[b.kant]} is aan zet`}</h1>
    ${b.klaar ? '' : `<p class="${b.soort}">${b.tekst || (b.modus.soort === 'thema' ? thema.uitleg : 'Zoek de beste zet.')}</p>`}
    ${b.gespeeld.length ? `<p class="zetten">${b.gespeeld.map(esc).join(' &nbsp; ')}</p>` : ''}
    ${b.klaar ? `<dl><dt>Thema</dt><dd>${themasVan(b.p[4]).map(t => t.naam).join(', ')}</dd>
      ${kind() ? '' : `<dt>Moeilijkheid</dt><dd>${b.p[3]}</dd><dt>Jouw rating</dt><dd>${ik().rating}${b.verschil ? ` (${b.verschil > 0 ? '+' : '−'}${Math.abs(b.verschil)})` : ''}</dd>`}</dl>` : ''}
    <div class="knoppen">
      ${b.klaar
        ? `<button type="button" class="hoofd" data-doe="${meer ? 'volgende' : 'stop'}">${meer ? 'Volgende' : 'Klaar'}</button>
           <button type="button" data-doe="opnieuw">Nog eens bekijken</button>`
        : `<button type="button" data-doe="hint" ${b.hulp > 1 && b.wenk ? 'disabled' : ''}>${b.wenk ? 'Toon het veld' : 'Hint'}</button>
           <button type="button" data-doe="oplossing">Toon oplossing</button>`}
      ${b.klaar && meer ? '<button type="button" data-doe="stop">Stoppen</button>' : ''}
    </div>`;
}
function hint() {
  const b = beurt;
  if (!b || b.klaar || b.chess.turn() !== b.kant) return;
  const z = b.zetten[b.i], meer = b.wenk;
  b.hulp = Math.max(b.hulp, meer ? 2 : 1); b.wenk = true;
  b.tekst = meer ? 'Zet dit stuk naar het gemarkeerde veld.' : 'Speel met het gemarkeerde stuk.'; b.soort = '';
  b.bord.toonWenk(meer ? [z.slice(0, 2), z.slice(2, 4)] : [z.slice(0, 2)]);
  paneel();
}
function oplossing() {
  const b = beurt;
  if (!b || b.klaar) return;
  clearTimeout(b.klok); tel(b, false); b.klaar = true;
  b.tekst = 'De oplossing'; $('#paneel').querySelectorAll('button').forEach(k => { k.disabled = true; });
  const stap = () => {
    if (b !== beurt) return;
    if (b.i >= b.zetten.length) return rondAf(b, false);
    speelZet(b, b.zetten[b.i]);
    b.bord.zet(b.chess, { vrij: false, laatste: b.laatste });
    b.klok = setTimeout(stap, 800);
  };
  stap();
}
function opnieuw() { // alleen kijken; telt niet meer mee
  const b = beurt;
  b.chess = new Chess(b.p[1]); b.i = 0; b.gespeeld = []; b.laatste = [];
  b.tekst = 'De oplossing'; $('#paneel').querySelectorAll('button').forEach(k => { k.disabled = true; });
  const stap = () => {
    if (b !== beurt) return;
    if (b.i >= b.zetten.length) { b.tekst = 'Dit was de oplossing.'; return paneel(); }
    speelZet(b, b.zetten[b.i]);
    b.bord.zet(b.chess, { vrij: false, laatste: b.laatste });
    b.klok = setTimeout(stap, 900);
  };
  b.bord.zet(b.chess, { vrij: false, laatste: [] });
  b.klok = setTimeout(stap, 600);
}

/* ---------- Voortgang ---------- */
function toonVoortgang() {
  const p = ik(), rijen = THEMAS.filter(t => p.thema[t.tag]?.totaal);
  const her = Object.keys(p.herhaal).filter(bekend).length;
  $('#scherm').innerHTML = `
    <section class="vak">
      <h1>Voortgang van ${esc(p.naam)}</h1>
      <dl>
        ${p.soort === 'kind' ? '' : `<dt>Rating</dt><dd>${p.rating}</dd>`}
        <dt>Puzzels gemaakt</dt><dd>${Object.keys(p.gedaan).length}</dd>
        <dt>Dagen met een hele uitdaging</dt><dd>${p.dagen.length}</dd>
        ${her ? `<dt>Komt nog terug</dt><dd>${her}</dd>` : ''}
      </dl>
      ${p.soort === 'kind' ? '' : '<p class="klein">Deze rating geldt voor puzzels en is niet te vergelijken met een rating voor partijen.</p>'}
    </section>
    <section class="vak">
      <h2>In één keer goed</h2>
      ${rijen.length ? `<table><thead><tr><th>Thema</th><th>Goed</th><th>Deel</th></tr></thead><tbody>${rijen.map(t => {
        const r = p.thema[t.tag];
        return `<tr><td>${t.naam}</td><td>${r.goed} van ${r.totaal}</td><td>${Math.round(100 * r.goed / r.totaal)}%</td></tr>`;
      }).join('')}</tbody></table>` : '<p>Maak een paar puzzels, dan zie je hier per thema hoe het gaat.</p>'}
    </section>` + dashboard(p, stellingPerId) + mistStand(p);
}

/* ---------- Instellingen ---------- */
function toonInstellingen() {
  $('#scherm').innerHTML = `
    <section class="vak">
      <h1>Spelers</h1>
      ${staat.profielen.map(p => `<form class="speler" data-id="${esc(p.id)}">
        <label>Naam<input name="naam" value="${esc(p.naam)}" maxlength="30" required></label>
        <label>Stand<select name="soort"><option value="groot" ${p.soort === 'groot' ? 'selected' : ''}>Gewoon</option><option value="kind" ${p.soort === 'kind' ? 'selected' : ''}>Kinderstand</option></select></label>
        <label>Rating<input name="rating" type="number" min="300" max="2500" value="${p.rating}" required></label>
        ${staat.profielen.length > 1 ? '<button type="button" data-doe="weg">Verwijderen</button>' : ''}
      </form>`).join('')}
      <button type="button" data-doe="erbij">Speler toevoegen</button>
      <p class="klein">De kinderstand geeft makkelijke puzzels van één zet.</p>
    </section>
    <section class="vak">
      <h2>Reservekopie</h2>
      <p>Alles staat alleen op dit toestel. Met een reservekopie zet je het over naar een ander toestel.</p>
      <div class="knoppen"><button type="button" data-doe="kopie">Kopie opslaan</button>
      <label class="knop">Kopie inlezen<input type="file" id="inlezen" accept=".json,application/json"></label></div>
    </section>
    <section class="vak">
      <h2>Over Schaakoog</h2>
      <p>Eigenaar: Daniël Brandwijk. Vrije software onder de <a href="LICENSE">GPL-3.0</a>.</p>
      <p class="klein">Puzzels en stellingen: <a href="https://database.lichess.org/">Lichess-database</a> (CC0). Schaakcomputer: <a href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a> (GPL-3.0). Spelregels: <a href="vendor/chess.js-LICENSE.txt">chess.js</a> (BSD). Stukken: Colin M.L. Burnett (GPL).</p>
    </section>`;
}
function wijzigSpeler(form) {
  const p = staat.profielen.find(x => x.id === form.dataset.id), naam = form.naam.value.trim(), rating = Math.round(+form.rating.value);
  if (!naam || !(rating >= 300 && rating <= 2500)) { meld(!naam ? 'Vul een naam in.' : 'Kies een rating van 300 tot 2500.'); toonInstellingen(); return; }
  if (p.soort !== form.soort.value) p.dag = null;
  Object.assign(p, { naam, rating, soort: form.soort.value });
  opslaan(); spelerKeuze(); meld('Opgeslagen.');
}
async function leesIn(bestand) {
  let s;
  try { s = JSON.parse(await bestand.text()); } catch { s = null; }
  if (!geldig(s)) { meld('Dit is geen kopie van Schaakoog. Kies het bestand dat begint met "schaakoog".'); return; }
  metTerug('Kopie ingelezen.', () => { staat = s; beurt = null; });
}
function maakKopie() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(staat)], { type: 'application/json' }));
  a.download = `schaakoog-${T.dagSleutel()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Rondom ---------- */
function spelerKeuze() {
  $('#speler').innerHTML = staat.profielen.map(p => `<option value="${esc(p.id)}" ${p.id === staat.actief ? 'selected' : ''}>${esc(p.naam)}</option>`).join('');
}
function toon() {
  const pagina = location.hash.slice(1) || 'oefenen';
  if (beurt) { clearTimeout(beurt.klok); if (pagina !== 'speel') beurt = null; }
  if (pagina !== 'inschatten') stopInschatten();
  stopMist(); $('#scherm').onchange = null;
  spelerKeuze();
  document.querySelectorAll('nav a').forEach(a => {
    const aan = a.hash.slice(1) === (pagina === 'speel' ? 'oefenen' : pagina);
    if (aan) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('#scherm').className = pagina;
  ({ speel: toonSpeel, mistschaak: () => toonMistschaak({ el: $('#scherm'), ik, opslaan }), inschatten: () => toonInschatten({ el: $('#scherm'), ik, opslaan, stellingen }), voortgang: toonVoortgang, instellingen: toonInstellingen }[pagina] ?? toonOefenen)();
}
const DOE = {
  dag: () => volgende({ soort: 'dag' }), mix: () => volgende({ soort: 'mix' }), herhaal: () => volgende({ soort: 'herhaal' }),
  thema: k => volgende({ soort: 'thema', tag: k.dataset.tag }),
  volgende: () => volgende(beurt.modus), stop: () => { location.hash = 'oefenen'; },
  hint, oplossing, opnieuw, kopie: maakKopie,
  erbij: () => { staat.profielen.push(leegProfiel('Nieuwe speler', 'kind', 400)); opslaan(); toon(); const v = [...document.querySelectorAll('.speler input[name=naam]')].at(-1); v.focus(); v.select(); },
  weg: k => {
    const id = k.closest('form').dataset.id, p = staat.profielen.find(x => x.id === id);
    metTerug(`${p.naam} is verwijderd.`, () => {
      staat.profielen = staat.profielen.filter(x => x.id !== id);
      if (staat.actief === id) staat.actief = staat.profielen[0].id;
    });
  }
};
document.addEventListener('click', e => { const k = e.target.closest('[data-doe]'); if (k && !k.disabled) DOE[k.dataset.doe](k); });
document.addEventListener('change', e => {
  if (e.target.id === 'speler') { staat.actief = e.target.value; beurt = null; opslaan(); if (location.hash === '#speel') location.hash = 'oefenen'; else toon(); }
  else if (e.target.id === 'inlezen') { if (e.target.files[0]) leesIn(e.target.files[0]); e.target.value = ''; }
  else if (e.target.closest('.speler')) wijzigSpeler(e.target.closest('.speler'));
});
document.addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); });
addEventListener('hashchange', toon);
// Na middernacht staat er een nieuwe uitdaging klaar.
document.addEventListener('visibilitychange', () => { if (!document.hidden && puzzels.length && !beurt && !/instellingen|inschatten|mistschaak/.test(location.hash)) toon(); });

try {
  const haal = async b => { const r = await fetch(b); if (!r.ok) throw new Error(r.status); return r.json(); };
  [puzzels, stellingen] = await Promise.all([haal('data/puzzels.json'), haal('data/stellingen.json')]);
  stellingPerId = new Map(stellingen.map(s => [s[0], s]));
  perId = new Map(puzzels.map(p => [p[0], p]));
  toon();
} catch (fout) {
  console.error(fout);
  $('#scherm').innerHTML = '<section class="vak"><h1>De app laadt niet goed</h1><p>Maak één keer verbinding met internet en open de app opnieuw.</p></section>';
}
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
