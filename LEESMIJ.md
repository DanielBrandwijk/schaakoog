# Schaakoog
Schaakapp om te oefenen met uitdagingen. Eigenaar: Daniël Brandwijk. Licentie: GPL-3.0.

- Starten: `python -m http.server 8270 --bind 127.0.0.1`, daarna http://localhost:8270
- Online: https://danielbrandwijk.github.io/schaakoog/ (bijwerken met `git push`)
- Testen: `npm test`
- Nieuwe versie: verhoog `VERSIE` in `sw.js`
- Puzzels opnieuw maken: `node gereedschap/maak-puzzels.mjs <lichess_db_puzzle.csv.zst>` (bestand van https://database.lichess.org/, CC0)
- Stellingen opnieuw maken: `node gereedschap/maak-stellingen.mjs <lichess_db_eval.jsonl.zst>` (de eerste 150 MB is genoeg)
- `vendor/stockfish/`: Stockfish.js 19.0.1, lichte versie, ongewijzigd, GPL-3.0; broncode op https://github.com/nmrugg/stockfish.js/tree/v19.0.1
- `vendor/chess.js`: versie 1.4.0, BSD-2-Clause. `stukken/`: Colin M.L. Burnett, GPLv2+
- Mistschaak: regels in `js/mist.js`, tegenstander in `js/mist-computer.js` (krijgt alleen wat hij zelf mag zien)
