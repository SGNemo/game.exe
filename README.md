# Krümelbruch

Idle-/Incremental-Spiel: Ein Krümel-Schwarm baut einen riesigen Würfel ab, die Blöcke fallen als Kugeln durch ein Nagelbrett und werden zu Erz. Booster-Packs bringen Karten mit Upgrades, neuen Krümel-Arten, Nägeln und Kugel-Effekten.

Läuft im Browser (TypeScript + Canvas) und wird später als Desktop-App verpackt.

## Spielen und entwickeln

```bash
npm install
npm run dev      # startet das Spiel unter http://localhost:5173
npm test         # Unit-Tests
npm run build    # fertige Dateien in dist/
```

## Aufbau

- `src/world/field.ts`: das Abbau-Feld (tiefer = härter), wächst mit Upgrades, baut sich nach komplettem Abbau tiefer neu auf.
- `src/world/game.ts`: Krümel und ihre Fähigkeiten, Kugel-Speicher, Nagelbrett-Physik, Effekte, Kamera.
- `src/world/plinko.ts` und `src/data/plinko.ts`: Plinko-Ausbau mit Spezial-Nägeln (Sprung, Klee, Portal, Kugelregen), Spezial-Kugeln (Riesen, Regenbogen, Würfel), heißen Fächern, wanderndem Jackpot-Fach, Kugel-Fieber und dem Glücksautomaten neben dem Brett.
- `src/data/`: Upgrades, Karten, Fundstücke und Ultra-Laden. Zahlen zum Balancing stehen hier und in `src/stats.ts`.
- `src/ui/`: Upgrade-Leiste, Packs-Menü, Schätze-Menü.
- `assets/`: Pixel-Art. `assets/sprites.json` beschreibt Frames und Animationen; fehlt eine Datei, zeichnet das Spiel einen Platzhalter.

Mit `ASSETS_DIR=/pfad/zu/assets npm run build` lässt sich ein anderer Grafik-Ordner einbauen.
