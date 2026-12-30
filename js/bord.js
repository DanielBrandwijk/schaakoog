// Schaakbord: tikken of slepen, met toetsenbord te bedienen.
import { Chess } from '../vendor/chess.js';
const NAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };
const KLEUR = { w: 'witte', b: 'zwarte' };
const LETTERS = 'abcdefgh';

export class Bord {
  constructor(el, { opZet }) {
    this.el = el; this.opZet = opZet;
    this.chess = new Chess(); this.kant = 'w'; this.vrij = false;
    this.gekozen = null; this.laatste = []; this.wenk = []; this.fout = null;
    el.className = 'bord';
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Schaakbord');
    el.addEventListener('pointerdown', e => this.#neer(e));
    el.addEventListener('keydown', e => this.#toets(e));
    // Enter en spatie geven een klik zonder aanwijzer (detail 0); tikken loopt via pointerdown.
    el.addEventListener('click', e => { if (e.detail === 0) { const v = e.target.closest('[data-v]'); if (v) this.#kies(v.dataset.v); } });
    this.teken();
  }
  zet(chess, { kant = this.kant, vrij = this.vrij, laatste = this.laatste } = {}) {
    Object.assign(this, { chess, kant, vrij, laatste, gekozen: null, wenk: [], fout: null });
    this.teken();
  }
  toonWenk(velden) { this.wenk = velden; this.teken(); }
  toonFout(veld) { this.fout = veld; this.teken(); }

  teken() {
    const focus = this.el.contains(document.activeElement) ? document.activeElement.dataset.v : null;
    const doelen = this.gekozen ? this.chess.moves({ square: this.gekozen, verbose: true }).map(z => z.to) : [];
    const schaak = this.chess.inCheck() ? this.chess.findPiece({ type: 'k', color: this.chess.turn() })[0] : null;
    const stukjes = [];
    for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
      const kol = this.kant === 'w' ? k : 7 - k, rij = this.kant === 'w' ? 8 - r : r + 1;
      const v = LETTERS[kol] + rij, st = this.chess.get(v);
      const kl = ['veld', (kol + rij) % 2 ? 'donker' : 'licht'];
      if (this.laatste.includes(v)) kl.push('laatste');
      if (this.wenk.includes(v)) kl.push('wenk');
      if (this.gekozen === v) kl.push('gekozen');
      if (this.fout === v) kl.push('fout');
      if (schaak === v) kl.push('schaak');
      if (doelen.includes(v)) kl.push(st ? 'slaan' : 'doel');
      const mist = !!this.chess.mist?.(v);
      if (mist) kl.push('mist');
      const label = v + (mist ? ', mist' : st ? `, ${KLEUR[st.color]} ${NAAM[st.type]}` : ', leeg') + (doelen.includes(v) ? ', kan hierheen' : '');
      stukjes.push(`<button type="button" class="${kl.join(' ')}" data-v="${v}" aria-label="${label}" tabindex="${(focus ? focus === v : r === 7 && k === 0) ? 0 : -1}">` +
        (st ? `<img src="stukken/${st.color}${st.type.toUpperCase()}.svg" alt="" draggable="false">` : '') +
        (k === 0 ? `<span class="rij">${rij}</span>` : '') + (r === 7 ? `<span class="kolom">${LETTERS[kol]}</span>` : '') + '</button>');
    }
    this.el.innerHTML = stukjes.join('');
    if (focus) this.veld(focus)?.focus({ preventScroll: true });
  }
  veld(v) { return this.el.querySelector(`[data-v="${v}"]`); }
  #eigen(v) { const s = this.chess.get(v); return s && s.color === this.chess.turn(); }

  #kies(v) {
    if (!this.vrij || this.el.querySelector('.promotie')) return;
    this.fout = null;
    if (this.gekozen && this.gekozen !== v && this.#probeer(this.gekozen, v)) return;
    this.gekozen = this.#eigen(v) && this.gekozen !== v ? v : null;
    this.teken();
  }
  #probeer(van, naar) {
    const zetten = this.chess.moves({ square: van, verbose: true }).filter(z => z.to === naar);
    if (!zetten.length) return false;
    this.gekozen = null;
    if (zetten[0].promotion) this.#promotie(van, naar);
    else { this.teken(); this.opZet(van + naar); }
    return true;
  }
  #promotie(van, naar) {
    this.teken();
    const kleur = this.chess.turn(), d = document.createElement('div');
    d.className = 'promotie'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Kies een stuk');
    d.innerHTML = ['q', 'r', 'b', 'n'].map(t => `<button type="button" data-p="${t}" aria-label="${NAAM[t]}"><img src="stukken/${kleur}${t.toUpperCase()}.svg" alt=""></button>`).join('') +
      '<button type="button" data-p="" class="stil">Annuleren</button>';
    d.addEventListener('pointerdown', e => e.stopPropagation());
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.teken(); });
    d.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-p]'); if (!b) return;
      this.teken();
      if (b.dataset.p) this.opZet(van + naar + b.dataset.p);
    });
    this.el.append(d); d.querySelector('button').focus({ preventScroll: true });
  }
  #neer(e) {
    if (e.button) return;
    const knop = e.target.closest('[data-v]');
    if (!knop || !this.vrij) return;
    e.preventDefault();
    const van = knop.dataset.v;
    if (!this.#eigen(van)) { this.#kies(van); return; }
    const wasGekozen = this.gekozen === van;
    this.gekozen = van; this.fout = null; this.teken();
    const img = this.veld(van).querySelector('img'), x0 = e.clientX, y0 = e.clientY;
    let sleept = false;
    const beweeg = ev => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!sleept && Math.hypot(dx, dy) < 6) return;
      sleept = true; img.classList.add('sleept'); img.style.transform = `translate(${dx}px,${dy}px) scale(1.15)`;
    };
    const klaar = ev => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', beweeg); removeEventListener('pointerup', klaar); removeEventListener('pointercancel', klaar);
      if (!sleept) { if (wasGekozen) { this.gekozen = null; this.teken(); } return; }
      const doel = ev.type === 'pointerup' && document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest?.('[data-v]')).find(x => x && this.el.contains(x));
      if (!this.vrij || !doel || !this.#probeer(van, doel.dataset.v)) this.teken();
    };
    addEventListener('pointermove', beweeg); addEventListener('pointerup', klaar); addEventListener('pointercancel', klaar);
  }
  #toets(e) {
    const stap = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') { this.gekozen = null; this.teken(); return; }
    if (!stap) return;
    const alle = [...this.el.querySelectorAll('[data-v]')], i = alle.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    if ((stap === -1 && i % 8 === 0) || (stap === 1 && i % 8 === 7)) return;
    const n = alle[i + stap];
    if (n) { alle[i].tabIndex = -1; n.tabIndex = 0; n.focus(); }
  }
}
