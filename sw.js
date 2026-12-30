const VERSIE = 'schaakoog-v4';
const stukken = [...'wb'].flatMap(k => [...'KQRBNP'].map(s => `stukken/${k}${s}.svg`));
const BESTANDEN = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'LICENSE', 'js/app.js', 'js/bord.js', 'js/themas.js', 'js/training.js', 'js/opslag.js', 'js/schatten.js', 'js/inschatten.js', 'js/motor.js',
  'js/mist.js', 'js/mist-computer.js', 'js/mist-werker.js', 'js/mistschaak.js',
  'vendor/chess.js', 'vendor/chess.js-LICENSE.txt', 'data/puzzels.json', 'data/stellingen.json',
  'vendor/stockfish/stockfish-19-lite-single.js', 'vendor/stockfish/stockfish-19-lite-single.wasm', 'vendor/stockfish/Copying.txt', 'icons/icoon.svg', 'icons/icoon-192.png', 'icons/icoon-512.png', ...stukken];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSIE)
  .then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(n => Promise.all(n.filter(x => x.startsWith('schaakoog-') && x !== VERSIE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
