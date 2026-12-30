export const THEMAS = [
  { tag: 'mateIn1', naam: 'Mat in 1', uitleg: 'Zet de koning in één zet mat.' },
  { tag: 'mateIn2', naam: 'Mat in 2', uitleg: 'Mat in twee zetten.' },
  { tag: 'mateIn3', naam: 'Mat in 3', uitleg: 'Mat in drie zetten.' },
  { tag: 'fork', naam: 'Vork', uitleg: 'Eén stuk valt twee stukken tegelijk aan.' },
  { tag: 'pin', naam: 'Penning', uitleg: 'Een stuk kan niet weg, omdat er iets belangrijkers achter staat.' },
  { tag: 'hangingPiece', naam: 'Stuk winnen', uitleg: 'Een stuk staat niet of te weinig gedekt.' },
  { tag: 'endgame', naam: 'Eindspel', uitleg: 'Er staan nog maar weinig stukken op het bord.' }
];
export const themasVan = masker => THEMAS.filter((_, i) => masker & (1 << i));
