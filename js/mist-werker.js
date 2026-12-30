import { kiesZet } from './mist-computer.js';
onmessage = e => { const { nr, waarneming, niveau } = e.data; postMessage({ nr, zet: kiesZet(waarneming, niveau) }); };
