# CLAUDE.md – Regeln für Krümelbruch

Wird in jedem Thread geladen, deshalb **kurz halten (unter 14 KB)**: nur was für fast jede Aufgabe gilt. Technik steht in `docs/technik/` und wird nur gelesen, wenn die Aufgabe sie berührt (Tabelle unten). Offene Wünsche und Pläne: [ROADMAP.md](ROADMAP.md).

## Das Spiel heute

- Idle-/Incremental-Spiel in Pixel-Art: Krümel graben sich unter einem Dorf in die Tiefe, Blöcke werden zu Kugeln, die durch ein Nagelbrett fallen und Erz bringen, Booster-Packs geben Karten. Läuft von selbst, ab und zu klicken lohnt sich.
- **Hauptspiel ist seit 0.10.426 die schlanke Fassung** (`SLIM`, Regeln in `src/data/schlank.ts`): sieben Steindecken als Wände vor jeder Neuheit, Werkbank, Ziel „Weckt den Ur-Krümel“, Träume ab Lauf 2. Vorgaben: wenige Systeme, echte Entscheidungen, klares Ziel, erst erklären, dann freischalten.
- Das **große Spiel** ist nur noch die alte Fassung hinter einem Knopf im Hauptmenü. Dort gilt: nichts ändern (Beweis `npm run bot:gleich`), aber es muss weiter laufen. Neues Upgrade, neue Karte und neue Freischaltung sind in der schlanken Fassung nur dabei, wenn man sie in `schlank.ts` einträgt.
- **Bot, Tests und Demo rechnen ohne Schalter das große Spiel.** Fürs Hauptspiel `SCHLANK=1` davor setzen.
- Ziele: 1. Kernbruch aktiv etwa 4 h, nebenbei etwa 6 h, Dauer nicht vom Glück abhängig, erste 15 bis 30 min ruhig, Wände ja, aber nicht zu hart. 10 bis 30 h für die erste Version.
- Plattform: Browser und Windows (Electron, `desktop/`), später Steam.

## Zusammenarbeit

- Die Person gibt nur Anweisungen und Feedback, sie programmiert und zeichnet nicht. Claude macht Code **und** Grafik.
- **Deutsch**, einfache Worte, auch im Spiel. Die Person spielt auf 2560×1440: Text und UI müssen dort groß genug sein.
- Runde: Themen vorschlagen oder wählen → parallele Threads je Bereich → Leistungs- und Balancing-Check → ein Ergebnis-Post mit Änderungen und Test-Link. Jeder Thread bleibt in seinem Bereich.
- Am Ende: neue Technik-Regel in die passende Datei in `docs/technik/` (kurz, ohne Rundennummern und Vorgeschichte), offene Wünsche in ROADMAP.md. Fertiges steht nur im Changelog.

## Git und Versionen

- `main` gehört der Person: **nie auf main pushen oder dorthin mergen**. Eigener Branch von `develop`, PR gegen `develop`. Kein Force-Push, keine Geheimnisse, keine `node_modules`, keine WAV-Originale, keine Bildschirmfotos der Person im Repo.
- Vor jedem PR: `npm run check && npm test`. Claude merged eigene PRs selbst in `develop`, wenn der GitHub-Check `pruefung` grün ist (Rot heißt Ursache beheben, nie einen Test abschalten). Der Cloudflare-Check auf PR-Branches ist immer rot und zählt nicht.
- **Jeder PR, den der Spieler merkt, ist eine Patch-Version**: direkt vor dem Merge `develop` in den Branch holen, Version von `develop` + 1 in `package.json` und `package-lock.json`, dazu die Changelog-Datei `changelog/<version>/<thema>.md`. War ein anderer Thread schneller: Nummer und Ordner anpassen (gleiche Nummer gibt keinen Git-Konflikt, also nachsehen). Reine Doku oder Werkzeuge: keine Version, kein Changelog.
- Changelog: erste Zeile `# Kurzer Titel`, danach `- Satz in einfachem Deutsch, was der Spieler merkt`. Keine Code-Namen, keine Pfade, Easter Eggs nie verraten.

## Pflicht-Checks je Änderung

| Änderung | Vor dem Merge |
|---|---|
| Alles | `npm run check && npm test` |
| Etwas wird gezeichnet | `npm run build && npm run bildtest` (beide Licht-Stufen), Bilder nah und kritisch ansehen, vorher [STIL.md](STIL.md) lesen |
| Effekte, Meldungen, HUD | `npm run build && npm run klarheit -- --out=<ordner>` |
| Zahlen oder Spiel-Logik | `npm run szenario -- --schnell --vergleich=origin/develop`, Hauptspiel: `SCHLANK=1 npm run turbo -- --strats=aktiv,nebenbei,klug --seeds=6 --hours=14 --weiter`; nach größerem Balancing `npm run teststaende` |
| „Am Spiel nichts geändert“ | `npm run bot:gleich -- --vergleich=origin/develop` |
| Leistung | `tools/leistung.mjs`, `tools/leistung-bild.mjs` (Optik gleich) |
| `desktop/` | Hülle einmal wirklich starten (`xvfb-run`) |
| Neuer oder geänderter Text | `npm run texte` (tote Schlüssel der englischen Fassung) |

Weitere Befehle: `npm run dev` (Spiel lokal, Test-Menü F9 oder `?debug`), `npm run build`, `npm run bot -- --strat=klug --hours=10`. Alle Optionen: [befehle.md](docs/technik/befehle.md).

## Code in Kürze

- `src/main.ts` Start, HUD, Schleife · `src/state.ts` Spielstand · `src/stats.ts` alle Werte zusammengerechnet · `src/data/` Zahlen und Regeln (rein, mit Tests) · `src/world/` Welt und Zeichnen (`game.ts`, `field.ts`, `plinko.ts`, `village.ts` …) · `src/ui/` Fenster · `src/lang/en/` Englisch · `tools/` Bot, Messung, Sprite-Generator (Python) · `assets/` Bilder.
- Code und Texte sind deutsch. Englisch setzt das Bauen ein; Begriffe aus [WORTLISTE.md](WORTLISTE.md).

## Harte Fallen

- **Alte Spielstände müssen weiter laden**: neues Feld in `deserialize` absichern, nie die Dateien in `tools/altstaende/` anpassen. Unverträgliche Änderung = `SAVE_VERSION` hoch.
- **Der Bot muss wiederholbar bleiben**: Spiel-Logik nur mit `rnd()`, nie `Math.random`, `Date` oder `performance.now()`. Reine Optik ohne `rnd()` und nur mit Grafik (`!headless`). Zeitgeber müssen auch mit 0,2-s-Schritten stimmen (Rest mitnehmen).
- **Erz-Explosion**: neue unbegrenzte Multiplikatoren ln(Effekt)/ln(Kosten) ≤ 0,1; Bonus-Erz mit `addOre(..., true)`; Kugelregen gibt mehr Kugeln, nie teurere; Schaden als `st.dmg × N`. Vor Erz-Käufen `canSpend`, bei Material `hasMatsFor`.
- Härte immer über `Field.hpOf(tiefe)`, Krümel zählen mit `crewSize()`, Kern-Tiefe mit `kernDepth(s)`, Namen mit `displayName`, Erz-Texte mit `oreTxt`.
- **Zeichnen**: ganze Pixel, kein Weichzeichnen, kein Blinken, keine Weiß-Flächen; keine neue Leinwand je Bild oder Block; große Bilder in Häppchen (`slicejob.ts`); keine Grafikkarten-Abfragen je Bild. Was nach dem Nebel gezeichnet wird, prüft `game.fogAt`.
- Töne nie direkt an `master` hängen (Effekte `sfxBus`, Musik `musicBus`), Effekte leiser als Musik.
- Bei Steam nichts anmelden, bezahlen oder einrichten ohne „los“ der Person.

## Spieler-Wünsche, die immer gelten

- So wenig wie nötig tun müssen; nichts Wichtiges verpassen, nur weil man wegschaut. Weggehen wird belohnt.
- Klare Pixel-Art mit dunklem Rand, detailreich, süß, gemütlich, eher dunkel. Nie glatt, billig oder nach KI. Beim Neuzeichnen darf nie Detail verloren gehen.
- Nicht hektisch: weniger gleichzeitig, dafür mehr Wirkung.
- Kino-Modus nur bei echter Abwesenheit, jede Eingabe beendet ihn. Offene Fenster und selbst eingeworfene Kugeln zählen als aktiv.
- Unfertiges eher nach hinten im Spiel, keine WIP-Liste.
- Upgrade-Leiste links, HUD rechts, neue Knöpfe dort einsortieren. Solange ein Pack offen ist, keine Meldungen.

## Technik-Dateien (nur bei Bedarf, am besten erst mit `grep` suchen)

| Datei in `docs/technik/` | Wofür |
|---|---|
| [schlank.md](docs/technik/schlank.md) | **Hauptspiel**: Decken, Werkbank, Träume, Ur-Krümel, Vorarbeit, Teststände |
| [befehle.md](docs/technik/befehle.md) | alle Befehle, Mess-Werkzeuge, Prüf-Sperre |
| [balancing.md](docs/technik/balancing.md) | Balancing-Regeln, Bot-Umgebung, Spielzeit-Modell |
| [code-ueberblick.md](docs/technik/code-ueberblick.md) | was in welcher Datei liegt, Spielstand, Version, Changelog im Einzelnen |
| [untergrund.md](docs/technik/untergrund.md) | Gestein, Erze, Höhlen, Rückwand, Nebel, Wasser |
| [zeichnen-leistung.md](docs/technik/zeichnen-leistung.md) | Licht, Pixel-Effekte, Bildfehler-Regeln, Leistung |
| [grafik-pipeline.md](docs/technik/grafik-pipeline.md) | Sprites erzeugen, Icons, Zeichen |
| [dorf.md](docs/technik/dorf.md) | Häuser, Gebäude, Himmel, Wetter, Feste, Forscherhaus |
| [kruemel-tiere-monster.md](docs/technik/kruemel-tiere-monster.md) | Krümel-Arten, Helden, Tiergarten, Monster, Portale |
| [plinko-stube.md](docs/technik/plinko-stube.md) | Nagelbrett, Kugeln, Spielstube, Glücksspiele |
| [karten-belohnung.md](docs/technik/karten-belohnung.md) | Packs, Karten, Erfolge, Boni, Wucht |
| [kuriositaeten.md](docs/technik/kuriositaeten.md) | Easter Eggs: Regeln und Liste |
| [ui-tutorial.md](docs/technik/ui-tutorial.md) | Fenster, Hauptmenü, Meldungen, Laden, Tipps |
| [klang.md](docs/technik/klang.md) | Musik, Songs, Effekte |
| [spaetes-spiel.md](docs/technik/spaetes-spiel.md) | Freischalt-Takt, Kernbruch, Automatik, Weltenbruch (fast nur großes Spiel) |
| [desktop-steam.md](docs/technik/desktop-steam.md) | Website, Windows-Version, Updates, Steam, Demo, Englisch |
| [../ideen.md](docs/ideen.md) | gesammelte alte Ideen |
