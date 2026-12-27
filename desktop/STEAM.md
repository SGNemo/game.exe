# Steam-Fassung: Stand und offene Punkte

Stand 23.12.2026. Bei Steam ist nichts angemeldet. Alles unter „Erst mit Steam-Konto“ wartet auf ein „los“ der Person.

## Bauen

- `npm run build`, dann `cd desktop && npm ci && npm run dist:steam`. Ergebnis: `desktop/release-steam/win-unpacked` mit `Kruemelbruch.exe`. Geht auf Windows und Linux.
- Auf GitHub: Actions → „Desktop-Version (Windows)“ → Run workflow, danach Artefakt `Kruemelbruch-Steam-Windows` (14 Tage).
- Setup, Portable und ihr Updater sind davon getrennt.

## Demo (bis 45 m)

- Bauen: `npm run build:demo`, dann `cd desktop && npm ci && npm run dist:demo`. Ergebnis: `desktop/release-demo/win-unpacked` mit `KruemelbruchDemo.exe`. Kein automatischer Build, nichts wird veröffentlicht.
- Im Browser ansehen: `npx vite --mode demo`. Regeln: `src/data/demo.ts`, Ende: `src/ui/demoende.ts`.
- Eigener Spielstand: `%APPDATA%\KruemelbruchDemo\spielstand.json`. Startet das volle Spiel zum ersten Mal auf demselben PC, übernimmt es diesen Stand von selbst. Auf einem anderen PC geht es über „Spielstand übertragen“.
- Kein Test-Menü, keine Stände aus dem vollen Spiel, kein F12. In den Dateien steckt trotzdem das ganze Spiel: Wer den Code umbaut, käme weiter.
- Für den Steam-Eintrag der Demo: eigene App-Nummer, Auto-Cloud mit Ordner `KruemelbruchDemo`.
- Noch ohne Link zur Wunschliste, die Steam-Seite gibt es noch nicht. Ist sie da, kommt der Knopf in `src/ui/demoende.ts` (Kasten `.de-box`).

## Fertig

| Punkt | Lösung |
|---|---|
| Updates | kein Updater in der Fassung, keine Update-Knöpfe im Spiel |
| Offline | Spiel, Schriften und Bilder liegen alle bei; kein Netzzugriff beim Start und Spielen (geprüft) |
| Spielstand | Datei `%APPDATA%\Kruemelbruch\spielstand.json`, alle 30 s und beim Beenden, dazu `vorher.json` als Sicherung |
| Alte Stände | gleicher Ordner wie Setup/Portable, der Stand ist beim ersten Start einfach da |
| Anderer PC | geänderte Datei wird beim Start übernommen; wurde an beiden gespielt, gilt der neuere, der andere liegt hinter „Alten Spielstand zurückholen“ |
| Fenster | erster Start Vollbild, Fenster ab 960×540, 1280×800 und 1280×720 geprüft |
| Tasten | F12 ist frei (Steam macht damit Bildschirmfotos), F11 und Alt+Enter schalten Vollbild |

## Erst mit Steam-Konto

1. **Cloud**: Auto-Cloud braucht laut Steamworks keinen Code. Eintragen: Root `WinAppDataRoaming`, Ordner `Kruemelbruch`, Muster `spielstand.json` (nicht `vorher.json`). Gleicht vor und nach jedem Spiel ab. Zu entscheiden: eigener Ordner je Steam-Konto (`{64BitSteamID}`) für PCs mit mehreren Spielern, das Spiel muss dafür die Steam-Nummer kennen.
2. **Overlay** (Shift+Tab): bei Electron heikel. Vorbereitet als Start-Option `--kb-overlay` (Grafik im Hauptprozess). Das Spiel startet damit; ob das Overlay erscheint, zeigt nur ein Test über Steam.
3. **Erfolge**: Anbindung über `steamworks.js` (verbreitet, wirkt wenig gepflegt) oder `steamworks-ffi-node` (neuer, Angaben nur vom Autor). Beide brauchen die App-Nummer und laufendes Steam. Aufruf gehört in `main.cjs`, das Spiel meldet über `preload.cjs` nur die Id. Die Liste steht in `src/data/erfolge.ts` (30 Stück, `id` = Name für Steam, Text deutsch, englisch in `src/lang/en/erfolge.json`). Beim Start alle Ids aus `s.ach` melden, danach jede neue in `melden` (`src/ui/erfolge.ts`). Fehlt noch: Bilder für Steam (je eins bunt und grau, Größe dann in Steamworks nachsehen).
4. **Hochladen** (SteamPipe) und Startdatei `Kruemelbruch.exe` eintragen.

## Steam Deck

- Die Windows-Fassung sollte über Proton laufen (ungetestet). Das ist einfacher als eine eigene Linux-Fassung, und der Cloud-Pfad bleibt gleich. Eine Linux-Fassung baut `npx electron-builder --config steam.config.cjs --linux`.
- Auflösung und Schrift: passt bei 1280×800; Steam verlangt mindestens 9 px hohe Schrift, die kleinste Spielschrift ist 12 px.
- **Fehlt: Controller.** Für „Verified“ muss alles mit den Tasten des Decks erreichbar sein, mit passenden Tasten-Bildern. Das Spiel kennt nur Maus und Tastatur. Mit Trackpad und Touch dürfte es spielbar sein, eher „Playable“ (Einschätzung).
- Texteingabe (Namen, Spielstand-Code, RESET) braucht die Bildschirmtastatur von Steam.

## Quellen

- https://partner.steamgames.com/doc/features/cloud
- https://partner.steamgames.com/doc/steamhardware/compat
- https://www.npmjs.com/package/steamworks.js
- https://dev.to/arty_prof/steamworks-ffi-node-a-steamworks-sdk-library-for-javascript-game-frameworks-15h1
