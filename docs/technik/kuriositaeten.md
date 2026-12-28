# Kuriositäten (Easter Eggs)

Technik-Notizen und Liste, nur bei Bedarf lesen (neue Anspielung oder Fundort). Regeln und Übersicht: [CLAUDE.md](../../CLAUDE.md).

- Kuriositäten (Easter Eggs, Dauerthema): `src/data/curios.ts` (Liste `CURIOS`, Fundorte dig/level/kern/ambient/sky/plinko, seit Runde 14 auch portal/camp/cosmos/jukebox/wonder über Hooks `game.curios.onPortal/onWonder/onWish` und eigene Zeitgeber `EVENT_EVERY` je Ort, nur mit Grafik (`!headless`), Fortsetzungen über `after` + `curioReady`, Seltenheit `CURIO_GAP`/`CURIO_FIELD_CHANCE`, Bonus gedeckelt), `src/world/curios.ts` (`game.curios`), Kabinett `src/ui/curios.ts` im Erz-Album, Sprites `tools/sprites_round12.py` (Sheet `curio`; ab Runde 38 neue Bilder in `tools/sprites_kurios38.py`, nur das Sheet neu schreiben: `add_round12` aufrufen, `curio.png` + Eintrag in sprites.json). Runde 38: Fundorte `click` (versteckte Klick-Reaktion `poke: 'krumel'|'moon'`, `game.curios.poke` ganz vorn in `game.click`, nimmt den Klick nie weg) und `date` (`days` 'MM-TT' oder 'fr13', liegt neben der Statue; zählen nicht für „alle“: `CURIO_MAIN`/`CURIO_DATES`). Sechs Stücke (?-Block, Zischblock, Fangkugel, Mampfkeks, Atemhelm, Herz-Würfel; Person 23.12.: iconic und nah am Vorbild, nur kleiner Krümel-Witz) seit Runde 55 aus `tools/sprites_hommagen55.py`; Hommagen nie in Steam-Bildern oder Trailern zeigen. Nur Parodie mit eigenen Sprites/Texten, selten, eher Mid/Late, im Changelog nie spoilern. Liste umgesetzt/Ideen in ROADMAP.md.

Wunsch der Person (2026-12-15): augenzwinkernde Anspielungen auf bekannte Filme, Serien und Spiele, kleine Anekdoten, Items/Ambiente, die sich übers ganze Spiel verteilen (beim Freigraben, bei Meilensteinen, zufällig im Ambiente), vor allem Mid bis Late. **Nicht spammen**: nur manchmal schmunzeln. Nur Parodie: eigene Pixel-Sprites und eigene Texte, keine Original-Logos, -Grafiken, -Musik, -Figuren oder 1:1-Zitate. Bestehende in späteren Runden verbessern (z. B. Folge-Funde), neue ergänzen.

- Code: Daten/Regeln `src/data/curios.ts` (`CURIOS`, Abstand `CURIO_GAP` 20 min Spielzeit, Chance je Feld (Ebene) `CURIO_FIELD_CHANCE` 0,35, feste Tiefen kommen immer, Bonus +0,5 % Schaden je Stück, max. +8 %), Welt `src/world/curios.ts` (`game.curios`: Block `Field.special 'curio'`, Meilensteine, Zeitkabine), Kabinett `src/ui/curios.ts` (Knopf im Erz-Album), Sprites `tools/sprites_round12.py` (Sheet `curio`, 16×16, 2 Frames). Spielstand `s.curio` bleibt für immer. Test: `tests/kuriositaeten.test.ts`. Neue Kuriosität = Eintrag in `CURIOS` + Sprite gleichen Namens + Zeile hier.
- Changelog nie spoilern (keine Namen der Anspielungen).

**Umgesetzt (v0.9.0, 14 Stück):**

| Kuriosität | Anspielung | Wo |
|---|---|---|
| ?-Block | Super Mario | Block ab 25 m |
| Holzschwert vom Alten | Zelda („allein gefährlich“) | Block ab 30 m |
| Zischender Block | Minecraft (Creeper) | Block ab 35 m |
| Ordentliches Handtuch | Per Anhalter durch die Galaxis (42) | Block genau auf 42 m |
| Krümelibur | Excalibur / Schwert im Stein | Block ab 45 m |
| Summender Leuchtstab | Star Wars | Block ab 60 m |
| Mücke im Bernstein | Jurassic Park | Block ab 70 m |
| Ein schlichter Ring | Herr der Ringe | Block ab 80 m |
| Zeit-Kondensator | Zurück in die Zukunft (88) | Block genau auf 88 m |
| Goldener Götze | Indiana Jones | Block ab 100 m |
| Der versprochene Kuchen | Portal | Spieler-Level 20 |
| Kiste „Teil 3“ | Half-Life 3 | Spieler-Level 30 |
| Rote und blaue Kugel | Matrix | nach dem 1. Kernbruch |
| Blaue Zeitkabine | Doctor Who | Ambiente: taucht ab 50 m selten ~45 s im Stollen auf, nur per Klick (Bot findet sie nie) |

**Runde 10 (v0.10.0, +11, jetzt 25):** neue Fundorte `sky` (nachts am Mond, `game.sky.moon`) und `plinko` (rollt über das Nagelbrett), Fortsetzungen über `after` (erst nach dem Vorgänger; im Kabinett „Fortsetzung von …“).

| Kuriosität | Anspielung | Wo |
|---|---|---|
| Glimmendes Rastfeuer | Dark Souls (Leuchtfeuer) | Block ab 110 m |
| Rot-weiße Kugel | Pokémon (Fangball) | Block ab 120 m |
| Langer Viererstein | Tetris | Block ab 150 m |
| Schwarze Platte | 2001 (Monolith) | Block ab 200 m (Glutmantel) |
| Gefräßiger Kreis | Pac-Man | Nagelbrett, ab 90 m Rekord, ~alle 45 min Zuschauen, 14 s, nur per Klick |
| Fahrrad vor dem Mond | E.T. | Nachthimmel, ab 110 m Rekord, ~alle 35 min wenn der Mond im Bild ist, 12 s, nur per Klick |
| Planwagen-Tagebuch | Oregon Trail | nach dem 3. Kernbruch (Karawane) |
| Hand aus dem See | Excalibur / Dame im See | nach dem 2. Kernbruch, Fortsetzung von Krümelibur |
| Schwarzer Atemhelm | Star Wars („Ich bin dein Vater“) | Block ab 150 m, Fortsetzung von Leuchtstab |
| Ring in der Glut | Herr der Ringe (Schicksalsberg) | Block ab 130 m, Fortsetzung vom Ring |
| Kiste „Teil 3, wirklich“ | Half-Life 3 | Spieler-Level 45, Fortsetzung von „Teil 3“ |

**Runde 14 (+6, jetzt 31):** Fundorte an den neuen Orten, nur wer zuschaut (Bot findet sie nie, Balancing bleibt gleich). Je Ort ~alle 30 min Zuschauen (`EVENT_EVERY`, nur Sitzung), mind. 10 min nach dem letzten Fund. Außerdem kein Blinken mehr: Zeitkabine blendet weich ein, Kuriositäten-Block leuchtet sanft, Sprites glitzern nur noch selten (kein Aufblitzen).

| Kuriosität | Anspielung | Wo |
|---|---|---|
| Würfel mit Herz | Portal (Begleiter-Würfel) | `portal`: ein Krümel bringt ihn beim Ring-Sprung mit, ab 90 m Rekord |
| Ball mit Gesicht | Cast Away (Volleyball) | `camp`: steht ~40 s im ausgebauten Basislager am Feuer (Klick oder ein Krümel holt ihn), ab 60 m |
| Winziger Planet mit Rose | Der kleine Prinz | `cosmos`: schwebt 18 s durchs All, ab 2 vollen Sternenbildern, nur per Klick |
| Platte, die dich nie aufgibt | Rickroll | `jukebox`: Wunsch-Stück an der Musik-Box (34 %, ab 6 gesammelten Stücken) |
| Großes X am Boden | Indiana Jones 3 („X ist nie die Stelle“) | `wonder`: neben einem frisch freigelegten Wunder, ab 4 Wunder-Arten |
| Kiste „Teil 4“ | Half-Life 3 (zum dritten Mal) | nach dem 5. Kernbruch, Fortsetzung von „Teil 3, wirklich“ |

**Runde 38 (+13, jetzt 44, davon 7 Kalender-Funde):** neue Fundorte `click` (versteckte Klick-Reaktionen, `game.curios.poke` aus `game.click`, nimmt den Klick nie weg) und `date` (nur an bestimmten Tagen neben der Statue, `dateCurios`, Klick oder 25 s im Bild = gefunden). Kalender-Funde zählen nicht für „alle“ (eigener Abschnitt im Kabinett, Erfolg „Rot im Kalender“). Sprites `tools/sprites_kurios38.py` (aus `add_round12`). Nur mit Grafik, Bot unverändert (bis auf die 2 neuen Block-Funde ab 170 m). Test `tests/kurios38.test.ts`.

| Kuriosität | Anspielung | Wo |
|---|---|---|
| Abgewetzte Arbeitsmütze | Warcraft-Bauer („Hör auf zu piksen“) | `click`: denselben Krümel 8× schnell anklicken, ab 60 m |
| Rakete im Mondauge | Méliès, Die Reise zum Mond | `click`: Mond 7× anklicken (nachts), ab 80 m |
| Goldenes Ticket | Charlie und die Schokoladenfabrik | `dig` ab 170 m |
| Schlitten mit Rosenknospe | Citizen Kane („Rosebud“) | `dig` ab 240 m |
| Eiliges Kaninchen | Alice im Wunderland | `ambient` ab 140 m (wie Zeitkabine) |
| Gebäck-Katze | Nyan Cat | `sky` ab 160 m (am Mond vorbei) |
| Rentier mit Leuchtnase | Rudolph | `date` 18.–26.12., ab 40 m |
| Glücksschwein | Neujahr | `date` 1.1. |
| Papierfisch | Aprilscherz (Poisson d'avril) | `date` 1.4. |
| Vierblättriges Kleeblatt + Goldtopf | St. Patrick's Day | `date` 17.3. |
| Schalttag-Frosch | Schalttag (leap frog) | `date` 29.2. |
| Der Große Kürbis | Halloween / Die Peanuts | `date` 31.10. |
| Schwarze Katze | Freitag, der 13. | `date` jeder Freitag, der 13. |

**Ideen für später (verbessern und neu):**

- Folge-Funde (Loop): Zeitkabine besucht später das Dorf, Würfel mit Herz bekommt einen Kuchen (Portal-Paar), Fangkugel-Fortsetzung (Tierpfleger-Abzeichen), Rastfeuer in jedem Biom.
- Ambiente: Geisterchen jagen den Gefräßigen Kreis, Röhre mit grünem Rohrstück an der Feldkante, ein Monolith im Sternenhimmel (2001), Sternschnuppe mit „Kirby“-Gesicht, kleine Stadtmusikanten-Pyramide aus Tieren im Tiergarten.
- Meilensteine: 1.000.000 Blöcke „Ein Ring, sie zu knechten“ … (Erfolg), Level 64 Retro-Konsole, 9 ¾ m Bahnsteig-Schild (Harry Potter), Wochentag Freitag der 13. (Hockey-Maske am Friedhof, nur Deko).
- Dorf-Deko: Krümel mit Hut und Peitsche bewacht den Götzen im Dorf, Handtuch hängt an der Wäscheleine, Holzschwert über der Tür der Schmiede.
- Kabinett als Gebäude im Dorf (Vitrine mit den Fundstücken), Kuriositäten in der Ruhmeshalle des Finders erwähnen.
