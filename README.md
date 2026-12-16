# Krümelbruch

Idle-/Incremental-Spiel: Ein Krümel-Schwarm baut einen riesigen Würfel ab, die Blöcke fallen als Kugeln durch ein Nagelbrett und werden zu Erz. Booster-Packs bringen Karten mit Upgrades, neuen Krümel-Arten, Nägeln und Kugel-Effekten.

Läuft im Browser (TypeScript + Canvas) und als Windows-Desktop-Spiel (Electron, Ordner `desktop/`).

## Spielen

**Im Browser, ohne Installation:** https://kruemelbruch.nemo-adhd-helper.workers.dev/ (immer der neueste Stand von `develop`).

**Als Windows-Spiel:** https://github.com/SGNemo/game.exe/releases/tag/desktop-develop – `Kruemelbruch-…-portable.exe` herunterladen und starten (oder `…-Setup.exe` zum Installieren). Windows warnt beim ersten Start, weil die Datei nicht signiert ist: „Weitere Informationen“ → „Trotzdem ausführen“. F11 oder Alt+Enter schaltet zwischen Vollbild und Fenster. Der Spielstand liegt in `%APPDATA%\Krümelbruch` und bleibt bei Updates erhalten.

### Lokal (ein Befehl)

**Windows:** `Spiel-starten.bat` doppelklicken. Beim ersten Mal wird Node.js angeboten (falls es fehlt) und alles Nötige installiert; danach öffnet sich das Spiel im Browser.
**Mac:** `spiel-starten.command` doppelklicken. **Überall:** `npm start`.

Den Code holt man sich von GitHub: grüner Knopf „Code“ → „Download ZIP“ (Branch `develop` für den neuesten Stand), entpacken, Startdatei doppelklicken. Zum Beenden das schwarze Fenster schließen.

## Entwickeln

```bash
npm start        # installiert bei Bedarf und öffnet das Spiel (http://localhost:5173)
npm run dev      # nur den Entwicklungsserver starten
npm run check    # TypeScript prüfen
npm test         # Unit-Tests
npm run build    # fertige Dateien in dist/
```

Regeln, Ablauf und Struktur stehen in [CLAUDE.md](CLAUDE.md), offene Pläne in [ROADMAP.md](ROADMAP.md).

## Website (Cloudflare)

`wrangler.jsonc` beschreibt eine statische Cloudflare-Website (Workers mit statischen Dateien aus `dist/`). Einrichtung einmalig im Cloudflare-Dashboard, ohne Geheimnisse im Repo: Workers & Pages → Erstellen → Repository importieren → `SGNemo/game.exe`, Branch `develop`, Build-Befehl `npm run build`, Deploy-Befehl `npx wrangler deploy`. Eingerichtet am 2026-12-15: Cloudflare baut bei jedem Merge in `develop` neu.

**Spielen im Browser:** https://kruemelbruch.nemo-adhd-helper.workers.dev/

## Aufbau

- `src/world/field.ts`: das Abbau-Feld (tiefer = härter), wächst mit Upgrades, baut sich nach komplettem Abbau tiefer neu auf.
- `src/world/game.ts`: Krümel und ihre Fähigkeiten, Kugel-Speicher, Nagelbrett-Physik, Effekte, Kamera.
- `src/world/plinko.ts` und `src/data/plinko.ts`: Plinko-Ausbau mit Spezial-Nägeln (Sprung, Klee, Portal, Kugelregen), Spezial-Kugeln (Riesen, Regenbogen, Würfel), heißen Fächern, wanderndem Jackpot-Fach, Kugel-Fieber und dem Glücksautomaten neben dem Brett.
- `src/world/monsters.ts` und `src/data/monsters.ts`: Monster im Untergrund (je Zone eine Art), Krümel fliehen oder landen eine Weile auf dem Friedhof im Dorf, Jäger-Krümel jagen Monster, besiegte Monster geben Glibber (`s.mats.glibber`, Material z. B. für Trampoline).
- `src/data/`: Upgrades, Karten, Fundstücke und Ultra-Laden. Zahlen zum Balancing stehen hier und in `src/stats.ts`.
- `src/ui/`: Upgrade-Leiste, Packs-Menü, Schätze-Menü.
- `assets/`: Pixel-Art. `assets/sprites.json` beschreibt Frames und Animationen; fehlt eine Datei, zeichnet das Spiel einen Platzhalter.

Mit `ASSETS_DIR=/pfad/zu/assets npm run build` lässt sich ein anderer Grafik-Ordner einbauen.
