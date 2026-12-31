// Scherm van Mistschaak: tegen de computer of met z'n tweeën op één toestel.
import * as M from './mist.js';
import { NIVEAUS } from './mist-computer.js';
import { Bord } from './bord.js';

const KANT = { w: 'Wit', b: 'Zwart' }, ANDER = { w: 'b', b: 'w' };
const STUK = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };
const HET = { n: 'het' };
let app = null, bord = null, werker = null, vraagNr = 0, vers = true, kijk = null, zeker = false, klok = 0;
let blik = null; // tijdens het spel: de stand waar je naar terugkijkt, of null voor nu

const data = () => (app.ik().mist ??= { spel: null, stand: {} });
const partij = spel => (spel ? M.speelNa(spel.zetten) : null);
const klaarMet = (spel, r) => (spel.opgegeven ? { winnaar: ANDER[spel.opgegeven], reden: 'opgegeven' } : r.uitslag);
const paneel = html => { const e = app.el.querySelector('#paneel'); e.innerHTML = html; return e; };
const plaatje = p => `<img src="stukken/${p < 'a' ? 'w' : 'b'}${p.toUpperCase()}.svg" alt="${STUK[p.toLowerCase()]}">`;

export function stop() { clearTimeout(klok); vraagNr++; zeker = false; bord = null; app = null; }
export function toonMistschaak(context) {
  app = context;
  const d = data();
  if (d.spel && !partij(d.spel)) { d.spel = null; app.opslaan(); }
  if (vers && d.spel?.modus === 'samen' && !klaarMet(d.spel, partij(d.spel))) d.spel.fase = 'dek';
  vers = false; kijk = null;
  teken();
}
function teken() {
  clearTimeout(klok); blik = null;
  const spel = data().spel;
  if (!spel) return start();
  const r = partij(spel), eind = klaarMet(spel, r);
  if (!eind && spel.modus === 'samen' && spel.fase === 'dek') return dek(r);
  app.el.innerHTML = '<div class="tafel"><div id="bord"></div><div id="paneel" class="vak"></div></div>';
  bord = new Bord(app.el.querySelector('#bord'), { opZet: zetVanMij });
  if (eind) return na(r, eind);
  speel(r);
  if (spel.modus === 'computer' && r.standen.at(-1).wit !== (spel.kant === 'w')) computer(spel, r);
}

/* ---------- Nieuw spel ---------- */
function start() {
  const d = data(), k = d.keuze ?? { modus: 'computer', niveau: 'makkelijk', kleur: 'w' };
  const groep = (naam, titel, opties) => `<fieldset class="drie" data-groep="${naam}"><legend>${titel}</legend>${opties.map(([w, t]) =>
    `<label class="keus"><input type="radio" name="${naam}" value="${w}" ${k[naam] === w ? 'checked' : ''}>${t}</label>`).join('')}</fieldset>`;
  app.el.innerHTML = `<section class="vak" id="paneel"><h1>Mistschaak</h1>
      ${groep('modus', 'Tegen wie?', [['computer', 'De computer'], ['samen', 'Samen op dit toestel']])}
      <div id="alleen" ${k.modus === 'samen' ? 'hidden' : ''}>
      ${groep('niveau', 'Niveau', Object.entries(NIVEAUS).map(([w, n]) => [w, n.naam]))}
      ${groep('kleur', 'Jij speelt met', [['w', 'Wit'], ['b', 'Zwart'], ['x', 'Verrassing']])}</div>
      <button type="button" class="hoofd" id="begin">Begin</button></section>
    <section class="vak"><h2>Zo werkt het</h2><ul>
      <li>Je ziet alleen je eigen stukken en de velden waar ze heen kunnen. De rest is mist.</li>
      <li>Je wint door de koning te slaan. Schaak wordt niet gemeld, dus let zelf op.</li>
      <li>Je koning mag op een aangevallen veld komen, ook bij de rokade.</li>
      <li>Kan een pion niet vooruit? Dan staat er iets voor.</li>
      <li>Met Vorige zet kijk je terug naar wat je eerder zag. Een zet terugnemen kan niet.</li></ul></section>`;
  app.el.onchange = e => { if (e.target.name === 'modus') app.el.querySelector('#alleen').hidden = e.target.value === 'samen'; };
  app.el.querySelector('#begin').onclick = () => {
    const w = n => app.el.querySelector(`[name=${n}]:checked`).value;
    const keuze = { modus: w('modus'), niveau: w('niveau'), kleur: w('kleur') };
    app.el.onchange = null;
    d.keuze = keuze;
    d.spel = { modus: keuze.modus, niveau: keuze.niveau, kant: keuze.kleur === 'x' ? (Math.random() < 0.5 ? 'w' : 'b') : keuze.kleur, zetten: [], fase: 'zet', opgegeven: null };
    kijk = null; app.opslaan(); teken();
  };
}

/* ---------- Spelen ---------- */
function dek(r) {
  const k = r.standen.at(-1).wit ? 'w' : 'b';
  app.el.innerHTML = `<section class="vak dek" id="paneel"><h1>${KANT[k]} is aan de beurt</h1>
    <p>Geef het toestel aan ${KANT[k].toLowerCase()}. ${KANT[ANDER[k]]} kijkt even weg.</p>
    <button type="button" class="hoofd" id="toon">Ik ben ${KANT[k].toLowerCase()}, toon het bord</button></section>`;
  app.el.querySelector('#toon').onclick = () => { data().spel.fase = 'zet'; app.opslaan(); teken(); };
}
function speel(r) {
  const spel = data().spel, s = r.standen.at(-1), beurt = s.wit ? 'w' : 'b';
  const samen = spel.modus === 'samen';
  const ik = !samen ? spel.kant : spel.fase === 'klaar' ? ANDER[beurt] : beurt;
  const mag = beurt === ik, nu = r.standen.length - 1;
  if (blik !== null) return terugblik(r, ik, nu);
  const zicht = new M.MistBord(s, ik);
  const laatste = s.zet ? [s.zet.van, s.zet.naar].map(M.naam).filter(v => !zicht.mist(v)) : [];
  bord.zet(zicht, { kant: ik, vrij: mag, laatste });
  // Alleen wat deze speler zelf weet: het eigen verlies en de eigen vangst.
  const laatsteVanAnder = mag ? s : r.standen.at(-2);
  const weg = laatsteVanAnder?.zet && laatsteVanAnder.geslagen && (laatsteVanAnder.wit === (ik === 'w')) ? laatsteVanAnder : null;
  const slag = r.standen.filter(x => x.geslagen), mijn = slag.filter(x => (x.geslagen < 'a') === (ik === 'b')), kwijt = slag.filter(x => (x.geslagen < 'a') === (ik === 'w'));
  const rij = (t, l) => (l.length ? `<dt>${t}</dt><dd class="vangst">${l.map(x => plaatje(x.geslagen)).join('')}</dd>` : '');
  const e = paneel(`
    <p class="klein">${samen ? 'Samen op dit toestel' : `Tegen de computer, ${(NIVEAUS[spel.niveau] ?? NIVEAUS.gewoon).naam.toLowerCase()}`}</p>
    <h1 aria-live="polite">${samen ? (mag ? `${KANT[ik]} is aan zet` : 'Je zet is gedaan') : mag ? `Jij bent aan zet met ${KANT[ik].toLowerCase()}` : 'De computer denkt na'}</h1>
    ${weg ? `<p class="fout">Je bent ${HET[weg.geslagen.toLowerCase()] ?? 'de'} ${STUK[weg.geslagen.toLowerCase()]} op ${M.naam(weg.op)} kwijt.</p>` : ''}
    <dl>${rij('Geslagen', mijn)}${rij('Verloren', kwijt)}</dl>
    ${stappen(nu, nu)}
    <div class="knoppen">${samen && !mag ? '<button type="button" class="hoofd" id="door">Beurt doorgeven</button>'
      : zeker ? '<button type="button" id="weg">Ja, ik geef op</button><button type="button" id="blijf">Verder spelen</button>'
        : mag ? '<button type="button" id="opgeven">Opgeven</button>' : ''}</div>`);
  const op = (id, f) => { const k = e.querySelector(id); if (k) k.onclick = f; };
  stapKnoppen(e, r, nu, nu);
  op('#door', () => { spel.fase = 'dek'; app.opslaan(); teken(); });
  op('#opgeven', () => { zeker = true; speel(r); }); op('#blijf', () => { zeker = false; speel(r); });
  op('#weg', () => { zeker = false; spel.opgegeven = beurt; eindig(); });
}
// Terugkijken tijdens het spel: alleen wat deze speler toen zelf zag, dus er lekt niets uit de mist.
const stappen = (n, laatste) => (laatste ? `<div class="knoppen"><button type="button" id="terug" ${n ? '' : 'disabled'}>Vorige zet</button><button type="button" id="vooruit" ${n < laatste ? '' : 'disabled'}>Volgende zet</button></div>` : '');
function stapKnoppen(e, r, n, laatste) {
  const ga = (id, naar) => {
    const k = e.querySelector(id);
    if (k) k.onclick = () => {
      zeker = false; blik = naar >= laatste ? null : naar; speel(r);
      const zelfde = app.el.querySelector(id), ander = app.el.querySelector(id === '#terug' ? '#vooruit' : '#terug');
      (zelfde && !zelfde.disabled ? zelfde : ander)?.focus({ preventScroll: true });
    };
  };
  ga('#terug', n - 1); ga('#vooruit', n + 1);
}
function terugblik(r, ik, laatste) {
  const s = r.standen[blik], zicht = new M.MistBord(s, ik);
  bord.zet(zicht, { kant: ik, vrij: false, laatste: s.zet ? [s.zet.van, s.zet.naar].map(M.naam).filter(v => !zicht.mist(v)) : [] });
  const wie = !s.zet ? 'Het begin van het spel.' : s.wit === (ik === 'w') ? 'Na de zet van de tegenstander.' : 'Na jouw zet.';
  const e = paneel(`<p class="klein">Zet ${blik} van ${laatste}</p><h1>Je kijkt terug</h1><p>${wie} Je ziet wat je toen zag.</p>
    ${stappen(blik, laatste)}
    <button type="button" class="hoofd" id="nu">Terug naar nu</button>`);
  stapKnoppen(e, r, blik, laatste);
  e.querySelector('#nu').onclick = () => { blik = null; speel(r); };
}
function zetVanMij(uci) {
  const spel = data().spel;
  zeker = false; spel.zetten.push(uci);
  if (spel.modus === 'samen') spel.fase = 'klaar';
  naZet();
}
function naZet() {
  const spel = data().spel;
  if (partij(spel).uitslag) return eindig();
  app.opslaan(); teken();
}
function eindig() {
  const d = data(), spel = d.spel, u = klaarMet(spel, partij(spel));
  if (spel.modus === 'computer') {
    const t = d.stand[spel.niveau] ??= { gewonnen: 0, verloren: 0, remise: 0 };
    t[!u.winnaar ? 'remise' : u.winnaar === spel.kant ? 'gewonnen' : 'verloren']++;
  }
  app.opslaan(); teken();
}
function computer(spel, r) {
  const nr = ++vraagNr, sinds = Date.now();
  const mis = x => {
    console.error(x); werker?.terminate(); werker = null;
    if (nr === vraagNr && app) { paneel('<h1>De computer reageert niet</h1><button type="button" class="hoofd" id="weer">Probeer opnieuw</button>').querySelector('#weer').onclick = teken; }
  };
  try { werker ??= new Worker('js/mist-werker.js', { type: 'module' }); } catch (x) { return mis(x); }
  werker.onerror = mis;
  werker.onmessage = e => {
    if (e.data.nr !== nr) return;
    klok = setTimeout(() => {
      if (nr !== vraagNr || !app || data().spel !== spel) return;
      if (!M.zoek(r.standen.at(-1), e.data.zet)) return mis(new Error('Ongeldige zet ' + e.data.zet));
      spel.zetten.push(e.data.zet); naZet();
    }, Math.max(0, 700 - (Date.now() - sinds)));
  };
  werker.postMessage({ nr, niveau: spel.niveau, waarneming: M.waarneming(r.standen, ANDER[spel.kant]) });
}

/* ---------- Terugkijken ---------- */
function na(r, u) {
  const spel = data().spel, laatste = r.standen.length - 1, samen = spel.modus === 'samen';
  kijk ??= { n: laatste, wie: 'alles' };
  const s = r.standen[kijk.n], wie = kijk.wie === 'alles' ? null : kijk.wie;
  bord.zet(new M.MistBord(s, wie), { kant: wie ?? (samen ? 'w' : spel.kant), vrij: false, laatste: s.zet && !wie ? [s.zet.van, s.zet.naar].map(M.naam) : [] });
  const kop = !u.winnaar ? 'Remise' : samen ? `${KANT[u.winnaar]} wint` : u.winnaar === spel.kant ? 'Je wint!' : 'De computer wint';
  const reden = { koning: 'De koning is geslagen.', herhaling: 'Drie keer dezelfde stand.', vijftig: 'Vijftig zetten zonder slagzet of pionzet.', vast: 'Er is geen zet meer mogelijk.',
    opgegeven: samen ? `${KANT[ANDER[u.winnaar]]} gaf op.` : 'Je gaf op.' }[u.reden];
  const e = paneel(`<h1>${kop}</h1><p>${reden}</p>
    <button type="button" class="hoofd" id="nieuw">Nieuw spel</button>
    <h2>Terugkijken</h2>
    <p>Zet ${kijk.n} van ${laatste}</p>
    <div class="knoppen"><button type="button" id="terug" ${kijk.n ? '' : 'disabled'}>Vorige zet</button><button type="button" id="vooruit" ${kijk.n < laatste ? '' : 'disabled'}>Volgende zet</button></div>
    <label class="regel">Toon <select id="wie">${[['alles', 'Alles'], ['w', 'Wat wit zag'], ['b', 'Wat zwart zag']].map(([w, t]) => `<option value="${w}" ${w === kijk.wie ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`);
  e.querySelector('#terug').onclick = () => { kijk.n--; na(r, u); };
  e.querySelector('#vooruit').onclick = () => { kijk.n++; na(r, u); };
  e.querySelector('#wie').onchange = ev => { kijk.wie = ev.target.value; na(r, u); };
  e.querySelector('#nieuw').onclick = () => { data().spel = null; kijk = null; app.opslaan(); teken(); };
}

export function mistStand(p) {
  const rijen = Object.entries(NIVEAUS).filter(([k]) => p.mist?.stand?.[k]);
  if (!rijen.length) return '';
  return `<section class="vak breed"><h2>Mistschaak tegen de computer</h2><table><thead><tr><th>Niveau</th><th>Gewonnen</th><th>Verloren</th><th>Remise</th></tr></thead><tbody>${rijen.map(([k, n]) => {
    const t = p.mist.stand[k]; return `<tr><td>${n.naam}</td><td>${+t.gewonnen}</td><td>${+t.verloren}</td><td>${+t.remise}</td></tr>`;
  }).join('')}</tbody></table></section>`;
}
