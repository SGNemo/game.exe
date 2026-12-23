# STIL.md – gemeinsamer Stil-Leitfaden

Gilt für jede neue oder geänderte Grafik, jedes Fenster und jeden Effekt. Bei Widerspruch gewinnt der Wunsch der Person: **klare Pixel-Art mit dunklem Rand, viele Details, süß und cozy, eher gemütlich und dunkel.** Beim Neuzeichnen darf nie Detail verloren gehen.

## 1. Vorbilder

Vor dem Zeichnen ansehen und danebenlegen. Neues muss daneben gleich gut aussehen.

| Bereich | Vorbild (Sheet) |
|---|---|
| Gebäude | Musik-Box, Forscherhaus, Förderturm, Taverne (`env_grand`, `env_pracht`) |
| Stein, Metall | Krümel-Statue (`kstatue`), Rahmen des großen Automaten (`slot_gross`) |
| Innenraum | Kiosk der Spielstube, Hausblick (`haus_innen`) |
| Mine | Felskulisse mit Ofen und Kristallen (`motifart.ts`, `topart.ts`) |
| Figuren | Krümel, Tiere `tier_<id>`, Bosse `boss_<id>` und `weltboss_<welt>` |
| Große Icons (Karten, Fenster) | Karten-Icons der Stollenkarte (`karte_icon`, 26×26) |
| Kleine Icons (Kaufmenü, Leisten) | die einfachen 12×12-Icons im Sheet `ui_icons` |

## 2. Sprites und Welt

- **Raster:** 1 gemalter Pixel = 1 Welt-Pixel. Einzelne Dinge nie größer oder kleiner skalieren als ihre Nachbarn. Kein Weichzeichnen, keine doppelt feinen Pixel.
- **Rand:** Figuren, Gebäude und Dinge haben ringsum einen 1 Pixel breiten dunklen Rand, `#120c1c`. Nur ferner Hintergrund hat keinen Rand und ist dunkler und matter als der Vordergrund.
- **Licht:** von oben links. Je Material eine Leiter aus 4 bis 7 Tönen; Schatten kippen Richtung Lila, Licht Richtung Warm.
- **Struktur:** größere Flächen zeigen ihr Material (Holz: Maserung, Stein: Risse und Körnung, Fell: Striche). Keine leere einfarbige Fläche, kein weicher Verlauf, kein Schachbrett-Raster auf großen Flächen.
- **Farben:** Grund dunkles Lila, dazu warmes Licht (Laterne, Fenster). Kräftige Farben nur klein: Erz, Kristall, Magie. Kein reines Weiß und keine hellen Bonbon-Flächen; hellster Ton ist ein warmes Creme (`#fff2c8`).
- **Halt:** nichts schwebt. Anbauten brauchen Stützen, Dinge am Boden einen Schatten oder Kontakt.
- **Linien, Ringe, Blitze:** über `drawPixelLine` und `drawPixelRing` aus `src/world/pixelfx.ts`, nie `lineTo`, `arc` oder `strokeRect`.
- **Leuchten:** ruhig und klein, ohne Blinken und ohne weiße Blitze. Ausnahme (Wunsch der Person, Runde 56): kleine, warme Treffer-Blitze beim Hacken (`src/world/blitz.ts`), jeder geht nur einmal an und klingt aus.
- **Text in der Welt:** Silkscreen über `outlined()` aus `src/world/label.ts`. Nichts darf darüberliegen, und jede Angabe steht nur einmal im Bild.
- **Anspielungen:** nur als eigene Parodie, nie eine fremde Figur oder ein fremdes Ding fast 1:1.

## 3. Fenster und Knöpfe

- **Farben nur über Variablen** aus `:root` in `src/style.css` (`--panel`, `--panel2`, `--line`, `--line2`, `--ink`, `--dim`, `--neon`, `--ore`, `--ok` …). So passen auch die Farbthemen aus dem Gem-Laden.
- **Bedeutung der Farben:** Lila = ausgewählt. Gold = kaufbar, lohnt sich oder Hauptknopf. Grün = geschafft oder an. Grau = geht gerade nicht. Seltenheits- und Erzfarben nur für genau diese.
- **Ausgewählt sieht überall gleich aus:** Rahmen `--neon`, Grund `--sel`, Schatten `--sel-shadow`. Das gilt für Reiter, Filter, Mengen-Knöpfe und Unterkategorien.
- **Balken:** ein Stil, `background: var(--stripe) <Farbe>` in einer Rinne `--track`. Farben: `--c-prog` läuft, `--c-goal` Ziel, `--c-full` Sammeln oder voll.
- **Kästen:** `--notch` und `--bevel`, Rahmen `--line`, Farbe höchstens als Streifen links. Kein `border-radius`, keine weichen Scheine (`box-shadow: 0 0 …`) außer sehr dezent an einem goldenen Ruf.
- **Schrift:** Silkscreen für Titel und Knöpfe, Pixelify Sans für Fließtext, Tiny5 für Ziffern. Silkscreen nur in 12, 16, 24 oder 32 px (× `--ui`): nur dann ist jeder Schrift-Pixel auf 2560×1440 gleich groß, 13 oder 18 px wirken krumm. Fließtext 12, 14, 16, 18, 22 px. Nichts kleiner als 12.
- **Zeichen:** Pixel-Icons statt Emoji oder Schriftzeichen (★ ✕ ♪ 🔒 …). Icons haben einen dunklen Rand und Licht oben links.
- **Kleine Icons bleiben simpel** (Wunsch der Person, 23.12.: feine 24×24-Icons im Kaufmenü „sehen schrecklich aus“): ein Ding, klare Form, 12×12 im normalen Raster, wenige Farben, dunkler Rand. „Mehr Detail“ gilt für Sprites in der Welt und große Bilder, nicht für kleine Icons im Kaufmenü.
- **Abstände:** 4, 8, 12 oder 16 px (× `--ui`).

## 4. Prüfen vor dem Merge

1. Alt und neu in gleicher Größe nebeneinander ansehen. Weniger Detail, blasser oder unruhiger heißt: alte Fassung behalten.
2. Im Spiel auf 2560×1440 ansehen, nah und weit herausgezoomt, neben einem Vorbild aus Abschnitt 1.
3. `npm run build && npm run bildtest`; bei Effekten, Meldungen oder HUD auch `npm run klarheit`; für Fenster `tools/ui-bilder.mjs`.
4. Neue Sprites in eine eigene Datei `tools/sprites_<thema>.py`, die nur ihre eigenen Sheets schreibt. Bei Konflikten in `assets/sprites.json` neu erzeugen, nicht von Hand mischen.
