# Roadmap

Lebende Liste. **Jede Iterationsrunde pflegt sie**: Erledigtes nach „Erledigt“ verschieben, neue Wünsche der Person und Ideen der Threads ergänzen. Siehe [CLAUDE.md](CLAUDE.md) für den Ablauf.

## Dauerthemen (in jeder Runde ein paar davon)

- Mehr Upgrades, mehr Worker (Krümel-Arten), mehr Zufall, mehr Gamble
- Mehr und längere Spielzeit, klare Phasen Early / Mid / Late mit verändertem Spielstil
- Mehr Dopaminhits: alles Mögliche belohnen (Zahlen, Glanz, Konfetti, Sounds)
- Mehr Animationen, mehr Block- und Umgebungsdetail, mehr Varianten gleicher Dinge
- Mehr Plinko, mehr Dorf-Upgrades und Anlaufstellen, mehr Häuser
- Packs mit mehr Dopamin (Animation, Farben, Rarity)
- Permanente Lo-Fi-Musik: mehr Tracks, nahtlos ineinander übergehend
- Angenehmes Early Game
- Tiergarten: mehr Tiere, neue Befreiungs-Arten, mehr zum Anschauen und Streicheln
- **Leistung / flüssig** (seit 16.12., Wunsch der Person, eigener Dauer-Thread „Spiel flüssiger laufen lassen“): jede Runde messen (`tools/leistung.mjs --wer`, späte Stände `late3`), die größten Zeichen-Brocken zusammenfassen oder zwischenspeichern. Stand 0.10.103: Bildrate-Regler (Standard 60), Sparen bei inaktivem Fenster, Partikel/Nagel-Blitze/Kreide-Markierungen gebündelt, Rinne und Stollen-Nebel zwischengespeichert. Offen (nach Größe): Kugeln bei sehr vielen Kugeln (je eine Bild-Kopie, >800 im Late), Dorf-Kleinkram (Fenster, Glanz-Sterne, Ausbaustufen, je Haus viele Rechtecke → stempeln), Licht-Ebene (viele Lichtpunkte), Fächer am Nagelbrett, Schwebe-Zahlen als fertige Bildchen, Kachel-Neubau beim Kamera-Sprung.

## Krümelbruch ist jetzt die schlanke Fassung (v0.10.426)

- Entscheidung der Person (27.12.): Die schlanke Fassung ist das normale Spiel, danach wird drum herum abgestimmt. Das große Spiel bleibt als alte Fassung im Hauptmenü, alte Spielstände beider Fassungen bleiben
- Fertig: sieben Steindecken als Wände vor jeder Neuheit, Werkbank mit wenigen Plätzen, kleiner Laden, Ziel „Weckt den Ur-Krümel“, Geschenke, Träume ab Lauf 2, Belohnung fürs Wiederkommen
- Offen: Abstimmung der Spielzeiten, Demo (zeigt noch das große Spiel bis 45 m), englische Texte (rund ein Drittel), Test auf echter Grafikkarte, Klang anhören
- Erfolge (v0.10.428): 30 neue ohne Gems-Laden, Ids taugen für Steam. Später dazu: Helden, Sternenbild, Kuriositäten, Grabwurm, sobald es die im Hauptspiel gibt; Bilder für Steam
- Aus dem großen Spiel könnte später zurückkommen (einzeln, erst nach dem ersten Kernbruch): Kuriositäten, Stuben- und Helden-Krümel zum Finden, Sternenhimmel, Grabwurm als Werkzeug oder Traum. Lieber weg lassen: Boni-Wahl (Werkbank ersetzt sie), Automatik-Reiter, Reisen, Stollenkarte, Weltenbruch

## Runde 56: Neues Licht in der Mine (v0.10.424)

- Fertig: warmer und kalter Farbverlauf, Relief auf dem Gestein, gestufter Lichtabfall, Leucht-Pixel, Treffer-Blitze und Funken als Licht, Hall und Riss-Ton beim Hacken
- Ideen: Relief auch für Krümel und Bauten, eigener Farbverlauf je Welt

## Runde 55: Repo später privat, Updates laufen weiter (v0.10.421)

- Fertig: Desktop-Version holt Updates als kleines Paket von einer nicht verlinkten Adresse, ohne GitHub. Reihenfolge fürs Umstellen: `desktop/PRIVAT.md`

## Runde 55: Desktop-Version für Steam vorbereitet (v0.10.416)

- Fertig: eigene Steam-Fassung ohne Updater, Spielstand als Datei für Steam Cloud, läuft ganz ohne Internet, passt auf 1280×800. Stand und offene Punkte: `desktop/STEAM.md`
- Ohne Konto noch möglich: Steuerung mit Controller (wichtigster Punkt für das Steam Deck)
- Erst mit Steam-Konto und „los“ der Person: Hochladen, Cloud, Overlay, Steam-Erfolge, Test auf dem Steam Deck

## Runde 54: Lauf 6 bis 8 mit Eigenem (fertig, v0.10.413)
- Schatzkreuz (Lauf 6), Knackkugel (Lauf 7), Echo-Krümel (Lauf 8): klein, von selbst, Klick bringt mehr. Kernbruch-Fenster zeigt, was im nächsten Lauf unterwegs kommt.
- Ideen: Lauf 9 und 10, seltene goldene Knackkugel, Echo mit den Lieblings-Krümeln des alten Laufs.

## Runde 51: Stollenkarte, jede Gegend mit Eigenem (fertig)
- Fertig: Goldkäfer, Monster-Eier, Sporenpilze, Runen-Truhe, Pulverfässer mit Lunte, Kristallblumen, Teekessel und Riesenwurzel. Alles läuft von selbst, ein Klick bringt mehr. Auf der Karte steht, wofür die Gegend gerade gut ist.
- Ideen: seltene Doppel-Gegend mit zwei Dingen, ein Andenken je Gegend, Gegenden nur in neuen Welten.

## Runde 51: Klicks, die sich lohnen (fertig, v0.10.344)
- Fertig: Klangsteine, Grabwurm und Weltenkraft halb so oft, dafür doppelt so stark; von Hand noch einmal deutlich mehr. Geoden-Kristalle von Hand dreimal so viel, die Geode wartet kurz auf dich.
- Fertig: Dorfrunde, ein Krümel mit Korb holt Drehungen, Wünsche, Geschenke und Kisten auf einen Klick ab.
- Idee: Dorfrunde auch für das Festgeschenk am Ballon; eigener Korb-Krümel mit Namen, der mit jeder Runde Erfahrung sammelt.

## Runde 45: Rhythmus und Automatik ab Lauf 3 (fertig, v0.10.317)

- Fertig: jeder Kernbruch schaltet eine Automatik für immer frei (Wahl im Kernbruch-Fenster), oben zäher und unten leichter (`data/rhythm.ts`), drei neue Tiefen-Käufe ab 165 m, Bremse auch nach dem Weltenbruch.
- Ideen: Rückenwind an den neuen Verlauf anpassen, weitere Tiefen-Käufe ab 250 m.

## Runde 51: Neues besser verteilt (fertig)

- Stunde 1 bis 3 war zu voll. Sternenhimmel kommt kurz vor dem 1. Kernbruch, Portale, Glücksrad, Doppelt oder nichts, Wunschbrunnen, Meister-Siegel, Vitrine und Denkmäler in Lauf 2 bis 5.
- Alte Spielstände behalten alles, was schon da war.

## Runde 49: Expedition, Kuriositäten, Erfolge (fertig, v0.10.336)

- [x] Forscher-Reisen statt Aufträgen, Forscherhaus im Dorf, Ausstellungs-Regal für Kuriositäten, Geschenk je 20 Erfolge, Farben der Gem-Skins repariert.
- Ideen: kleine Begebenheit unterwegs (Postkarte vom Trupp), Andenken je Ziel fürs Regal.

## Runde 49: Mitte des Spiels (40 m bis zum 1. Kernbruch)

Gemessen (Turbo, klug/oft): bis 70 m kommt oft etwas Neues, danach nur noch Sägewerk (75 m) und „Kern in Sicht“ (100 m), dann 50 bis 60 min nichts bis zum Kernbruch.
- Fertig: **Der Kern schlägt** ab 32 m über dem Kern (108 m im 1. Lauf). Herzschlag alle 2 min, Klangsteine ins Feld stellen, beim Schlag bricht alles dazwischen; dritter Stein bei 120 m, vierter bei 131 m. In jedem Lauf.
- Fertig: **Riesen-Geode** ab 72 m, danach alle paar Ebenen. Große Knolle im Fels freigraben, sie bricht am Stück auf, dann drei von sechs Kristallen wählen. Der Herzkristall glimmt doppelt.
- Ideen für die Geode: seltene Doppel-Geode, Sammelregal für die vier Herzkristalle, Tier oder Fossil im Inneren.
- Ideen dazu: besondere Klangsteine (z. B. Echo = schlägt zweimal), Muster der alten Bergleute nachstellen, Kern antwortet beim Kernbruch auf die Zahl der eigenen Schläge.

## Runde 49: Basislager und Bauten in der Mine (fertig, v0.10.330)

- [x] Basislager (alle Stufen), Förderkorb mit Seilrad, Trampolin, Tresor, Truhe, Eisen-Blöcke und Erz-Rutsche neu gemalt.
- Alt geblieben, weil das Alte besser war: Leiter, Steg, Zahnrad. Noch offen: Pfützen, Zaun und Schild am Tiergarten im Dorf.

## Runde 48: Grafik in Mine, Monster, Tiergarten (fertig, v0.10.324)
- [x] Tiergarten-Gebiet, Tiergarten-Deko und Käfige neu gemalt (v0.10.321)
- [x] Bosse, Monster und Gräber mit mehr Tiefe
- [x] Schwache Dinge in der Mine (Höhlenbäume, Wasser-/Gastaschen, Bernstein, Tierbau, Expeditions-Ziele)
- Kandidaten für später: Eisen- und Tresor-Blöcke, Förderkorb-Kabine, Trampolin, Teile des Basislagers.

## Runde 49: Welten auch oben (fertig)

- Himmel, ferne Landschaft, Dorfrand und Häuser sehen in jeder der fünf Welten anders aus, dazu eine Meldung beim Ankommen.
- Ideen: eigene Tiere und Besucher je Welt oben, Gebäude-Farben je Welt, kleine Ankunfts-Szene nach dem Weltenbruch.

## Runde 48: Jeder Kernbruch bringt etwas zum Spielen (fertig)

- Lauf 3: Grabwurm (losschicken, füttern). Lauf 4: Tiefbrett geschenkt. Lauf 5: Stollenkarte (Weg nach unten wählen). Vorschau im Kernbruch-Fenster.
- Ideen: Wurm-Eier als Fundstück, besondere Gegenden nur in neuen Welten, Boss am Ende einer Etappe, Meister-Siegel und Denkmäler ähnlich spielbar machen.

## Runde 47: Jede Welt spielt sich anders (fertig, v0.10.313)

- Kritiker-Paket 3: Feld sieht in jeder Welt anders aus, jede Welt hat eine eigene Regel, der erste Weltenbruch schaltet die Weltenkraft frei.
- Ideen: Upgrades für die Weltenkraft in der Kristallgrotte, eigene Musik je Welt, Bot-Szenario nach dem Weltenbruch.

## Runde 47: Schwache alte Mechaniken überarbeitet (fertig, v0.10.311)

- **Dorfbrett** ersetzt Tagesaufgaben und Bewohner-Bitten (zweimal dieselbe Mechanik): Bitten laufen von selbst mit, Geschenk anklicken oder abwarten, jede fünfte füllt eine Dorfkiste (1 aus 3).
- **Wunschbrunnen**: selbst Erz, Kugeln, Splitter oder Tempo wünschen (vorher stiller Zufall alle 20 min), früher und billiger zu bauen.
- **Sternenbilder**: Reihenfolge wählen, jede Nacht leuchtet ein volles Bild über dem Dorf mit starkem Bonus, Wunschstern zum Anklicken.
- Angesehen und gut gelassen: Expedition, Portale, Basislager, Kuriositäten, Sammelalbum, Glücksrad.
- Lauf-Herausforderungen sind jetzt **schwere Lauf-Themen** (fertig): eine einzige Wahl nach dem Kernbruch, vierte Karte mit Regel, je geschaffter Stufe +10 % Kernsplitter in diesem Lauf. Alte Sterne, Titel und laufende Regeln bleiben.

## Runde 47: Schwächste Grafiken neu gemalt (fertig, v0.10.312)

- Fertig: Krümel-Statue, kleine Statuen, Ruhmeshalle, kleiner und großer Glücksautomat (v0.10.309).
- Fertig: Fels um die Spielstube, Beschriftungen und Kleinmöbel der Stube (v0.10.310).
- Fertig: Rubbellos und Erdreich unter dem Dorf (v0.10.312).

## Runde 49: Heiligabend und Silvester im Dorf (fertig, v0.10.331)

- Bescherung am Winterfest-Baum (ab 24.12.) und ruhiges Feuerwerk mit Jahreszahl (ab 31.12.), beides bis 6.1. nachholbar.
- Idee für später: weitere Jahreszeiten-Feste nach demselben Muster.

## Runde 45: Winterfest im Dorf (fertig, v0.10.300)

- Fertig: Baum mit zwölf Anhängern, Geschenke, Punsch-Bude, Lichterketten, Mützen, Punschabend; 15.12. bis 6.1. nach echtem Datum, in den Einstellungen auch immer an.
- Ideen: weitere Jahreszeiten-Feste nach demselben Muster (Frühling, Sommer, Kürbisfest im Oktober).

## Runde 3 (läuft, gestartet 2026-12-15)

- Testen & Ruleset: Start mit einem Befehl, Website (Cloudflare), CLAUDE.md + ROADMAP.md, vollständiger Reset, Kino-Modus nur bei echter Abwesenheit
- Holz & Bauen: Bäume in Höhlen fällen, Brücken, Leitern, später Trampoline; unabbaubare Flächen / enge Gänge, dafür größeres Feld; Blöcke markieren (Arbeiter fokussieren oder bohren dorthin)
- Monster & Friedhof: Arbeiter fliehen, können sterben, Friedhof mit eigenen Upgrades, Angriffs-Arbeiter (fertig: 6 Monster-Arten je Zone, Jäger-Krümel, Friedhof, Glibber)
- Krümel-XP & Belohnungen: XP auch beim Abbau, Level-Up gibt ein Pack, Powerups auf dem Feld (Dauer/Stärke upgradebar)
- Zonen & Balancing: Zonen-Ereignisse und -Erze, erster Kernbruch zu früh
- Grafik: Füße für Arbeiter, Loot in Blöcken besser sichtbar, Sprites für die anderen Bereiche

## Runde 4 (läuft, gestartet 2026-12-15)

- Tiergarten (fertig, Platzhalter-Grafik): ab 70 m Käfig-Blöcke im Feld; Krümel knacken das Schloss von selbst, ein Klick rüttelt mit; das Tier hüpft ins Dorf. Tiergarten am rechten Dorfrand (ab 50 m als leerer Vorgeschmack), Tiere laufen herum, Herz-Bläschen = will gestreichelt werden (Streichel-Glück: mehr Erz für eine Weile). 12 Arten in 4 Seltenheiten, jede gibt einen kleinen dauerhaften Bonus, der mit Freundschaft (mehr Tiere derselben Art) wächst. Tiere bleiben über den Kernbruch. Klick auf den Garten (neben ein Tier) öffnet die Sammlung. Upgrades (Dorf-Reiter): Dietrich-Set, Käfig-Spur, Leckerli-Dose, Tierpfleger (streichelt von selbst). Für die Expedition: `game.zoo.spawnCage(x, y, tiefe, selten)`.
- Reset ohne Frust & Freischalten (fertig): Funktionen erscheinen nacheinander (Dorf, Nagelbrett-Ausbau, Packs nach Ebene 1, Schätze, Ultra, Glücksspiel, Nachtschicht), Feld und Plinko starten klein, Klicken schwächer (Hammerschlag gedeckelt, Dauerklicken über 5/s bringt nichts). Nach jedem Kernbruch: neue Gratis-Automatik (8 Stück), Erinnerung (alte Stufen kosten ein Viertel), Rückenwind.
- Expedition (fertig, Platzhalter-Grafik; ab 30 m freigeschaltet, Reiter Krümel → „Expedition“): **Seitenstollen** links und rechts hinter einer **Schlucht** (Upgrade „Seitenstollen“, ab der nächsten Ebene, Loot dort ×2,25–3, je ein Schatz). Erreichen Krümel die Schlucht, bauen sie eine **Hängebrücke** aus Holz (ab Ebene 3 auch **Zahnräder**); fehlt Material, zeigt ein Schild, was fehlt. Die Ebene wartet, bis eine begonnene Brücke fertig ist. **Fundstellen** (versteckt in jedem Feld) geben Zahnräder und Bonus-Erz; der **Schatz-Scanner** schickt Pulse von einem Krümel aus und ortet sie (geortet = ×3, Krümel graben gezielt hin). **Förderkorb**: Aufzug im Hauptschacht (Bau einmal je Lauf: 12 Holz + 2 Zahnräder), fährt mit dem Schacht nach unten, Krümel fahren darin schneller. Ab 70 m liegt hinter einer neuen Brücke manchmal ein seltener Tier-Käfig. Laser enden an der Schlucht; tiefe Ketten-/Laser-Reaktionen laufen im nächsten Bild weiter (vorher Absturz möglich).

## Runde 9: Endgame für Grinder, Tiefbrett, vierte Walze (fertig, v0.9.0)

Auftrag: langfristige Ziele nach mehreren Kernbrüchen (Richtung 100+ h) ohne Early/Mid zu ändern, zweites Plinko-Brett und 4. Walze als späte Freischaltung.
- **Tiefer Kern** (Kern-Baum Stufe 2, Freischaltung `tiefkern` ab 3. Kernbruch; `needKern`/`needUp` in `KERN_UPS`, `kernUpOpen`): Tiefen-Echo (Rückenwind bis 80 % der Rekordtiefe), Tiefbrett, Breite Falltür (1/3/5 Fächer), Glockengießer, Vierte Walze (ab 5. Kernbruch). Alles gedeckelt, Bot und Kern-Gärtner kaufen nur Offenes.
- **Tiefbrett** (`src/world/deepboard.ts`, Regeln `DEEP_BINS` usw. in `src/data/endgame.ts`): hängt unter dem ersten Brett, das Mittel-Fach (×0,3) wird zur Falltür. Glocken-Nägel (Ton je Spalte, +6 % je Treffer, max 5), 7 Preis-Fächer ×1,5–×3, Münze (alle 15 s höchstens), Rubbellos (alle 90 s höchstens), Glocken-Fach lädt den Glockenschlag (Goldregen ins erste Brett). Gewinne laufen durch `capPlinko`.
- **Vierte Walze** (`prizeFor4`, `rollSym4` in `data/plinko.ts`, Anzeige links am Automaten): leer/×2/×3/Freispiel/Krone. Krone = Joker (Paar → Drilling, Drilling → Vierling: ×4, +1 Pack, +2 Kernsplitter). Vierling kein Doppelt oder nichts.
- **Meister-Siegel** (`SEALS`, Freischaltung `meister` ab 2. Kernbruch, Abschnitt im Kern-Menü `ui/endgame.ts`): 24 lange Ziele (Tiefe 200–600 m, 3–30 Kernbrüche, Tiefbrett, Vierlinge, Herausforderungs-Stufen, Blitzlauf < 45 min, Level 75/100). Je Siegel einmalig Kernsplitter und +3 % Kernsplitter (gedeckelt durch die Liste). Neuer Teil `meister` im Spielfortschritt.
- **Kern-Schichten** (`STRATA`): Glutmantel 200, Sternenader 250, Die Leere 300, Urfeuer 350, Weltenherz 400, Jenseits 500 m, großer Schriftzug beim ersten Mal. Zwei neue Höhlen-Arten (`kern` ab 200 m, `leere` ab 300 m im Wechsel alle 50 m) mit Sprites aus der Grafik-Runde 9.
- Ideen dazu: Kern-Schichten mit eigener Block-Art (z. B. Kernglas), Tiefbrett-Nägel aus `core`/`void`/`star` als Spezial-Nägel (Kern-Nagel lädt Glocke doppelt), drittes Brett „Sternenbrett“ für Siegel-Sammler, Vierling-Galerie im Album, Meister-Titel im Gem-Laden für viele Siegel, Glockenspiel-Melodie, wenn eine Kugel 5 Glocken in Folge trifft.

## Dauerthema: Kuriositäten (Easter Eggs)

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

## Runde 15: Tiergarten mit neuen Tieren und Pflege (fertig, v0.10.54)

- Fünf neue Tiere mit eigenen Sprites (`tools/sprites_tiergarten3.py`): Grubendachs, Wurzel-Eichhörnchen, Glitzer-Waschbär (im Bau), Bernstein-Libelle, Urzeit-Gecko (im Bernstein). Feld `via` in `ANIMALS`, zählen nicht für 100 % (`BASE_ANIMALS`).
- Neue Befreiungs-Arten: Feld-Sonderblöcke `amber`/`burrow` (`rollRescue`, `RESCUE_FROM`), offener Bernstein mit Rissen, Bau mit Lockfutter (`LURE_FOOD`, ohne Futter langsamer `SHY_SPEED`).
- Pflege: Wunsch-Bläschen (Ball, Bürste, Leckerli, `WISH_*`), Pflege-Punkte `z.care` (alle `CARE_PER` = +1 Freundschaft), Tierpfleger erfüllt liegen gebliebene Wünsche (`keeperWish`). Gehege-Deko als Upgrades Spielzeugkiste/Kletterbaum/Kuschelhöhle (Sheet `zoo_deco`), Eichhörnchen als Helfer (Nüsse = Futter).
- Ideen: Babys wachsen heran, Tier-Fotograf, Lieblingsfutter je Art, Gehege-Ausbau als Gebäude, Tier des Tages, mehr Wunsch-Arten (Baden, Kuscheln), Bernstein mit Urzeit-Pflanzen als Kuriosität.

## Runde 13: Krümel-Portale für große Felder (fertig, v0.10.x)
- Wunsch der Person: bei großem Feld sollen Krümel nicht ewig laufen/fliegen. Freischaltung „Krümel-Portale“ erst, wenn das Feld groß ist (ab 900 Zellen im Hauptfeld, Tipp dazu). Upgrade im Reiter Bauen: Steinbogen oben im Schacht + 1–5 schwebende Ringe im Feld, Sprung 1,4 s → 0,9 s.
- Wirkung (Bot, 4 Saaten): vor dem 1. Kernbruch kaum, nach dem Kernbruch ca. +15 % Tempo.
- Ideen: Portal-Netz auf der Expeditions-Karte, Ringe per Klick versetzen, Portal-Ereignis (Wirbel spuckt Erz aus), eigener Ton, Krümel winken beim Durchgehen, Portal in Seitenstollen/Basislager.

## Runde 15: Leben & Glück – drei neue Krümel-Arten (fertig, v0.10.x)
- Pilz-Krümel (Karte ab 60 m Rekord): pflanzt Pilze an freie Block-Seiten (aufrecht, hängend oder als Baumpilz), die wachsen und dann platzen; mit Glück keimt nebenan ein neuer Pilz (höchstens 2 Generationen). Goldener Glückspilz leuchtet. Upgrade „Sporenregen“.
- Imker-Krümel (ab 100 m): 2–6 Bienen fliegen zu Blöcken in der Nähe und knabbern sie an, ohne Arbeit summen sie um den Imker. Upgrade „Bienenstock“.
- Spiegel-Krümel (ab 170 m, also nach dem 1. Kernbruch): macht die Fähigkeit einer anderen Art im Schwarm nach (Bombe, Blitz, Speer, Sternschnuppe, Schattensprung, Pilz …), ohne Vorbild ein Spiegel-Biss. Upgrade „Spiegelglanz“.
- Set „Glücksbringer“ (alle drei): Schaden +5 %, seltene Karten +5 % je Stufe.
- Ideen dazu: Bienenstock im Dorf (Honig als Material), Pilzgarten-Höhle, Spiegel zeigt kurz das Sprite der gespiegelten Art, Pilz + Glut = Rauchpilz.

## Tiefen-Krümel: neue Arten für Mid/Late/Endgame (fertig, v0.10.0)
- Fünf Arten, Karte erst ab Rekordtiefe in Packs (`minDepth`, `DEEP_KINDS` in `data/cards.ts`): Kristall 45 m (Resonanz auf gleiches Erz ringsum), Glut 80 m (Brand, springt beim Zerbrechen weiter, max 60 Glutnester), Lanze 120 m (Speer durch eine Reihe), Stern 200 m (Sternschnuppe 3×3), Schatten 300 m (springt zu fernem freien Block, Aufprall auf Ziel + Nachbarn).
- Upgrades (alle gedeckelt): Klangkristall, Glutkern, Wurfarm, Sternbild, Schattensprung. Set „Tiefenvolk“. Sprites `tools/sprites_round15.py` (läuft direkt nach Runde 2, damit Füße/Seil/Skins dazukommen).
- Ideen dazu: Tiefen-Krümel-Begegnung im Feld (verirrter Krümel will gerettet werden), Kombos zwischen Arten (Glut + Frost = Dampf-Explosion, Kristall + Stern = Sternklang), eigene Laute je Art, Lanze trifft Monster, Schatten nur nachts stärker.

## Runde 10: Fortschritt oben sichtbar machen (fertig, v0.10.0)
- Wunsch der Person: Von Early bis Late muss sich optisch mehr verändern; anfangs ruhiger, später anderer Hintergrund, Dorf wächst, Ambiente wird schöner. Nichts Bestehendes verlieren.
- Oberwelt-Stufen 0–5 nach Rekordtiefe des Laufs (`SURFACE_STAGES` in `src/data/surface.ts`, weich über `STAGE_FADE` m): Lichtung (0 m: nur weite Berge, wenige Sterne/Wolken, blasser Himmel) → Lager (6 m: Wald, Lichterkette) → Weiler (20 m: alter Dorf-Hintergrund, Blumen/Bodendeko, Sternschnuppen) → Dorf (40 m: ferne Nachbar-Siedlung) → Marktflecken (80 m: Polarlicht, Himmelslaternen) → Bergstadt (120 m: Heißluftballon). Alles von vor Runde 10 ist ab Stufe 2 wieder da.
- Oberwelt-Biome nach Kernbruch (`SURFACE_BIOMES`, Kernbrüche % 6): Lila Tal → Herbstwald → Schneeberge → Rote Wüste → Sternenküste → Kristalltal. Eigene Berge, ferne Siedlung, Himmels-Tönung, Gras-Farbe, Bodendeko, Treibgut (Blätter, Pulverschnee, Funken), Meer-Glitzern. Nach einem Umzug startet die Oberwelt bei Stufe 1–2.
- Code: `src/world/surface.ts` (`game.surface`, Meldungen „Die Oberwelt wächst“ / „Das Dorf zieht weiter“), Hooks in `sky.ts` (Tönung, Sterne, Wolken) und `ambience.ts` (Gras, Lichterkette). Testen: `?oberwelt=0..5&biom=0..5` oder Test-Menü „Oberwelt“.
- Ideen: Dorf-Bäume und Häuser je Biom einfärben (Herbstlaub, Schnee auf Dächern), Biom selbst wählen (Wegweiser nach dem Kernbruch), Umzugs-Animation (Krümel-Karawane), Hauptmenü-Szene im aktuellen Biom, mehr Stufen für den Late-Run (Burg am Berg, Zeppelin, Sternwarte), Leuchtturm-Lichtkegel, Tiere je Biom in der Oberwelt.

## Runde 10: Dorf wächst mit Häusern (fertig, v0.10.0)
- Haus-Stil per Klick: Info-Blase am Haus hat Knöpfe ◀ / Stil ▶ / Zufall (`village.setStyle`, gespeichert in `s.home.styles`, bleibt über den Kernbruch). Knöpfe in der Info-Blase allgemein: `info(p).buttons` (`InfoButton` in `world/village.ts`, Anzeige `ui/buildinginfo.ts`).
- „Häuser ausbauen“ bis Stufe 5 (`HOUSE_TIERS`: Hütten … Herrenhäuser, Schlösschen; `SHOP_TIERS` Lv 10/14/17). Sichtbar am Haus (`drawTier`): Schornstein mit Rauch, Vordach, Garten mit Zaun, Fahne + Balkon, goldene Spitze + Lichterkette.
- Neue Gebäude (gezeichnet in `drawFallback`, Sprite `env/<id>` würde automatisch genommen): Gewächshaus (Feste stärker/öfter, `festPower`/`festGapMult`, Bauplan 3 Feste, Lv 14), Wunschbrunnen (alle 20→8 min Zufalls-Geschenk `wishRoll`: Erz, Kugel-Regen, Splitter, 5 % Pack; Bauplan Brunnen 4 + 60 m, Lv 15), Rathaus (alle Dorf-Zeitgeber +8 %/Stufe, Bauplan 18 Häuser + Glockenturm, Lv 17).
- Wegweiser im Dorf nach dem 1. Kernbruch: Biom fest wählen (nur besuchte, `biomeChoices`) oder „Weiterziehen“ (`s.home.biome`, `surfaceBiome`).
- Ideen: Sprites für Gewächshaus/Wunschbrunnen/Rathaus/Wegweiser beim Grafik-Thread, Stil für alle Häuser auf einmal, Haus-Farbe wählen, zweite Dorf-Ebene am Hügel, Wanderhändler/Nachtmarkt, Bewohner-Namen, Fest-Erfolge, Wunschbrunnen-Erfolge.

## Feedback nach Runde 9: Dorf mit Bewegung und Wetter (fertig, v0.9.0)

- Wunsch der Person: „etwas mehr Bewegung oben im Dorf, Rauch/Feuer/Wolken, mehr Events (Sturm, Regen, Donner, Schnee)“. Reine Optik, nur Gewitter bringt etwas Bonus-Erz.
- `src/world/villagefx.ts` (`game.villageFx`, nur Optik, im Turbo/Bot aus): Rauchfahnen aus Schornsteinen (Häuser, Bäckerei, Schmiede, Taverne), Funken vom Lagerfeuer, Blätter/Blüten im Wind, Vogelschwärme (Tag) und Fledermäuse (Nacht), Schmetterlinge, Fähnchen auf dem rechten Lichterketten-Pfosten, Schnee auf Dächern/Bäumen (Oberkante des Sprites ausgemessen, `topProfile`), Schneemann am Lagerfeuer, Pfützen (`weather.wet`), Schirme der Bewohner (Sprite `env/umbrella`).
- Wetter (`src/world/weather.ts`, Zahlen `WEATHER` in `src/data/stories.ts`): Wind `weather.wind` (−1..1, Böen, Richtung wechselt) treibt Rauch, Blätter, Regen und Schnee. Neu **Sturm** (Ereignisse ×1,15, ziehende dunkle Wolken, Windstreifen) und **Gewitter** (starker Regen, Blitz alle 9–22 s mit Blitz-Erz = 1,5 s Erz-Rate als Bonus-Erz, Donner über `thunder()` in `src/ambsound.ts`, Regenbogen danach möglich). Test: `game.weather.set('gewitter')`, `game.weather.strike()`.
- Ideen dazu: Wetter je Oberwelt-Biom (Winter-Biom = mehr Schnee, Wüste = Sandsturm, Küste = Möwen), Blitz trifft den Glockenturm/Blitzableiter als eigenes Gebäude, Wäscheleine flattert, Wetterfahne auf dem Dach, Hagel, Jahreszeiten mit Herbstlaub, Nebel am Morgen, Regen tropft durch den Schacht, Bewohner bauen den Schneemann sichtbar, Pfützen-Spiegelung der Lichter, Windräder drehen schneller im Sturm.

## Runde 9: Early Game kleiner und langsamer (fertig, v0.9.0)

Feedback der Person: 60 Plinko-Kugeln am Anfang zu viel, eine Kugel soll mehr Wirkung haben; Feld wird zu schnell groß; immer noch zu viele Upgrades am Anfang; zu viele Automatiken kommen von selbst; AFK-Zeit soll weniger wert sein als aktive Zeit.
- Feld: Start 10 × 6, je Ebene +3 Spalten/+2 Reihen (volle 48 × 28 ab ~Ebene 11), Meter je Ebene `2 + 0,9 × Ebene` (max 12), „Größeres Feld“ +2/+1 je Stufe. Werte in `data/upgrades.ts` (`fieldColsFor`, `fieldRowsFor`, `layerSpanFor`). Gebiets-Pack je `PACK_METERS` (12 m) statt je Ebene, Kern-Packs je Ebene erst ab Ebenen mit ≥ 10 m (`fieldCleared` in `world/game.ts`).
- Plinko: `BALL_BUNDLE` (3) Blöcke = 1 Kugel mit dem Wert aller drei (`bundleBall` in `world/game.ts`), Speicher-Basis `STORE_BASE` 12 statt 60, jede Landung mit Ring + Funken in der Kugel-Farbe. Nagelbrett-Freischaltung nach 60 Kugeln.
- Laden: `SHOP_LEVEL`/`SHOP_TIERS` (data/shop.ts) 1–3 Level später, kleinere erste Ausbau-Stufen; `xpNeed` Basis 220 statt 150; im ersten Lauf kostet ein Upgrade ×1,5 je Laden-Level (`levelPrice` in data/upgrades.ts, nach dem 1. Kernbruch aus).
- Automatiken verdienen: Kugel-Trichter ab Lv 7, Kugel-Quelle (Ausbau) ab Lv 3, Nachtschicht-Freischaltung nach 90 min (`OFFLINE_PLAYSEC`), Packs ab 20 m (`PACKS_DEPTH`), Bauen ab 10 m, Dorf ab Lv 5.
- AFK (`data/afk.ts`): offline 30 % + 7 % je Nachtschicht (vorher 50 % + 10 %), Willkommens-Regen 15 % statt 25 %. Spiel offen, aber 10 min ohne Eingabe: Krümel-Kraft ×0,6, sie gähnen sichtbar, eine Meldung sagt es; jede Eingabe weckt sie (`game.markActive()`, im Bot bei jedem Reinschauen).
- Härte: bis 40 m 1,2 je Meter, 40–80 m 1,182 – bei 80 m genau so hart wie vorher, Mid/Late unverändert. (Erst 1,21/1,1727 probiert: Langlauf-Bot hing 7 h bei 46 m fest, weil ohne Abbau kein Level kam und die Laden-Stufen zu blieben.)
- Gegen Sackgassen: ab 10 min ohne neue Tiefe tröpfelt Spieler-XP (8 % eines Levels pro Minute, `stallXp`/`STALL_XP_AFTER` in world/rewards.ts). Erster Versuch je Gratis-Kugel ab 90 s war viel zu stark (Level 250 nach 4 h). Trödeln (AFK) senkt nur den Schaden, nicht die Reichweite (`reachPower` in world/game.ts).
- Bot (Seeds 1–3, bis 6 h): klug/billig 40 m nach ~50–60 min, 54 m nach ~2 h, 65 m nach ~3 h (vorher 40 m nach ~40 min, 48 m nach 1 h, Explosion ab ~1,5 h); faul 40 m nach ~1,5 h; pendler (30 min da, 2,5 h weg) 40 m nach ~2,9 h. Weiche Wände von 30–40 min bei ~52 m und ~65 m, keine Sackgasse.
- Ideen dazu: Feld-Wachstum als kleine Animation (neue Spalten „wachsen“ an), Kugel-Bündel sichtbar (drei kleine Kugeln verschmelzen im Trichter), Zuschauer-Bonus-Anzeige („Krümel geben Gas, weil du zuschaust“), Trichter als Belohnung für ein Ziel statt im Laden, AFK-Grenze in den Einstellungen.
## Runde 9: Gemütliche Atmosphäre und Weltdesign (fertig, v0.9.0, neues Dauerthema)

- Wunsch der Person: „cozy Atmosphäre verbessern, Ambiente und Worlddesign“. Reine Optik und Ton, kein Gameplay. Code: `src/world/ambience.ts` (`game.ambience`), Ton `src/ambsound.ts`.
- Licht-Ebene: eigenes Canvas `#glowlayer` (halbe Auflösung, `mix-blend-mode: screen`) über der Dunkelheit: warmes Licht an Fackeln, Lagerfeuer, Lampen, Fenstern, Lichterketten, Krümel-Laternen; Höhlen-Deko (`scenery.colLights`) in ihrer Farbe; Staub im Licht ohne Partikel-Objekte. Kostet < 0,1 ms je Bild.
- Fehler behoben: `#dark` war so breit wie das ganze Fenster, gezeichnet aber für die Spielfläche ohne Upgrade-Leiste, dadurch saßen alle Lichtinseln seitlich verschoben. `fit()` in `main.ts` setzt jetzt die CSS-Breite von `#dark`/`#glowlayer`.
- Farbstimmung: Farbe der Dunkel-Ebene folgt der Höhle in der Bildmitte (`Biome.tint`) bzw. Tag/Dämmerung/Nacht über dem Dorf, weich überblendet (`ambience.darkFill()`).
- Lichtstrahlen in den Schacht (Tag golden, Nacht kühl) mit Staub. Übergang Dorf→Untergrund: Grasüberhang, Wurzeln, Steinchen, Lichterkette über dem Schacht.
- Tiefen-Schilder alle 5 m an beiden Feldrändern (`signRows`), Rastplätze der Krümel in freien Zellen (`restAt`, `REST_KINDS`, etwa jede 26. Bodenzelle; leuchtende hellen die Dunkelheit auf). Sprites aus Sheet `cozy` (Grafik-Thread Runde 9), sonst Pixel-Platzhalter im Code.
- Umgebungs-Geräusche (`setAmbience`, ~4× pro Sekunde): Wind, Vögel, Grillen, Regen, Feuerknistern, Tropfen mit Echo, Brummen, Lava-Blubbern. Eigener Bus direkt am Master mit Regler „Umgebung“ (`kb-vol-amb`, Standard 50 %, gemischt ×0,32: leiser als Musik und Effekte). Hauptmenü spielt Nacht am Lagerfeuer.
- Ideen dazu: Licht-Sprites `light_glow` statt Verläufen; Wasserfall-Rauschen und Leuchtfische am See; Regen tropft durch den Schacht; Rastplätze wachsen mit der Zeit (Hängematte, Zelt, Teekessel); Krümel setzen sich in Pausen an Rastplätze; Glühwürmchen im Dorf nur im Sommer/Jahreszeiten; Nebelschwaden am Boden bei Nebel-Wetter; Zonen-eigene Ambient-Klänge (Kristall-Klingeln, Geister-Hauchen); Kamera-Tiefe ändert Musik-Tonart.

## Runde 13: Tiergarten, Ruhmeshalle, Friedhof verschönert (fertig, v0.10.40)

- Nur Optik, `src/world/placelife.ts` (`village.places`): Besucher-Krümel (Art aus dem eigenen Schwarm) an allen drei Orten, Blumen ablegen an Statuen/Gräbern (gedeckelt, welken), Tauben auf der Halle (`doveState`), Hausmeister am Morgen, Laternen/Fensterlicht nachts, Tierpfleger mit Heu (`keeperPos`, nur mit Upgrade), Schmetterlinge, Glühwürmchen, Wiesenblumen, Teich-Wellen, Kerzen und Nebel am Friedhof, Geistchen der Zurückgekehrten. Tiere (`zoo.ts` `wander`/`arrive2`): trinken am Teich, spielen zu zweit, Babys folgen der Mama. Läuft ohne Grafik nicht (Bot unverändert).
- Ideen dazu: Bank im Tiergarten mit sitzenden Besuchern, Tier-Fotograf, Gedenktafel mit Namen am Friedhof, Ehren-Fest bei 10/25/50 Einträgen mit Besucher-Ansturm, Regen-Schirme für Besucher, Tiere schauen Besuchern nach.

## Runde 9: Ruhmeshalle ausgebaut (fertig, v0.9.0)

Wunsch der Person: „Ruhmeshalle gefällt mir gut, ausbauen/verschönern.“
- Dorf (`world/village.ts`, `drawHall`, Aufbau `hallParts`): Halle wächst mit Einträgen (`HALL_STAGES` 4/8/12 in `data/fame.ts`): linker Flügel, rechter Flügel, Turm (Sprite `fame_wing`). Fahnenmasten mit Bannern der häufigsten Ehren (`fame_banner`), Statuen der drei Besten davor (`fame_statue` Gold/Bronze/Stein). Neuer Eintrag: Konfetti und Glanz an der Halle (`village.hallParty`, aus `rewards.fameToast`).
- Fenster (`ui/fame.ts`): Halle mit Tapete und Teppich, Staub im Licht, Podest mit Statuen der Top 3 (Krümel-Form in Gold/Bronze/Stein auf `fame_pedestal`), Galerie mit Porträts im Lichtkegel (`fame_fx` spotlight) und Namensschild (`name_plate`).
- Lebenslauf je Krümel (Klick auf Bild): Level, Blöcke seit der Ehrung, tiefster Abbau, Lieblings-Erz, Bosse, Läufe als Held, Taten nach Lauf. Daten in `FameEntry` (`blocks`, `deep`, `fav`, `log`, gezählt in `world/rewards.ts onBreak` über `fameDig`).
- Umbenennen: `renameFame`/`displayName` (eigener Name `nick` im Eintrag, gilt überall über `game.nameOf`).
- Vorbilder-Bonus: +1 % Schaden je Geehrtem, höchstens +10 % (`fameDmg`, Teil `fame` in `dmgParts`). Turbo: vor dem 1. Kernbruch 1–3 Einträge, kaum spürbar.
- Kernbruch-Rückblick: Ehrungs-Szene (alle in diesem Lauf Geehrten verbeugen sich auf Sockeln, Konfetti; `honoredInRun`) und Vergleich mit dem Vorlauf (▲/▼ unter jeder Kachel).
- Ideen dazu: Krümel auch außerhalb der Halle umbenennen (Klick auf Krümel); Rückblick als Bild speichern; Halle innen begehbar (eigene Szene mit laufenden Besuchern); Ehren-Fest im Dorf bei 10/25/50 Einträgen; Gedenktafel für Krümel, die ein Monster erwischt hat (Friedhof ↔ Halle); Momente auch für volle Album-Seiten, Fusionen und Expeditions-Ziele; Porträt-Hintergrund nach Lieblings-Erz.

## Runde 9: Automatik Stück für Stück freischalten (fertig, v0.9.0)

Wunsch der Person: „Automatisierungs-Upgrades Stück für Stück freischalten, generelles Upgrade 0/1 fürs Automatisieren und dann Verbesserungen, beides anders markiert als normale Upgrades.“
- Eigener Reiter „Automatik“ (türkis, Zahnrad) mit den Gruppen `Automatik` (Schalter, max 1, Schild „⚙ AUTO“, gekauft = AN/AUS-Knopf über `s.autoOff`) und `Automatik-Ausbau` (gedeckelte Verbesserungen, Schild „⚙ AUSBAU“). Code: `src/data/autoshop.ts` (`AUTO_UPGRADES`, `AUTO_SWITCH`), Sichtbarkeit `autoVisible` in `data/upgrades.ts` (Felder `needUnlock`, `needUp`, `needAnyAuto`, `autoOf`), Laden-Level in `data/shop.ts`.
- Schalter: Kugel-Trichter (Lv 7), Krümel-Werber (9), Brett-Meister (10), Pack-Bote (11), Bautrupp (12), Feld-Planer (13), Monster-Wache (14), Verwalter (15). Ausbau: Trichter-Takt (5 Stufen, Kosten wie früher Trichter 2–6), Flinke Helfer (Takt ×0,88 je Stufe, max 4).
- Integration ohne Doppel: Die Kernbruch-Automatiken bleiben dauerhaft (`autoPermanent`); ihr Schalter verschwindet dann. Im Laden gekaufte laufen nur in diesem Lauf (`autoBought`, Stufe 1, Kern-Stufen Lehrling–Großmeister nur für dauerhafte). `automationsActive` statt `automationsOwned` in `game.automate`. Kern-Gärtner gibt es nur dauerhaft.
- Trichter: alte Stufen 2–6 werden beim Laden in `trichter_takt` umgezogen (`state.ts`). Abschalten über `s.autoOff.trichter`.
- Ideen dazu: Budget-Regler je Automatik (nur bis x % des Erzes), „Kluge Automatik“ (bestes Preis-Leistung statt billigstes), Rubbel-Automatik, Automatik-Werkstatt im Dorf mit kleinen Zahnrad-Krümeln, eigenes Sprite-Icon `ui_icons/gear`.

## Runde 9: Hauptmenü und Pack-Fenster (fertig, v0.9.0)

- Hauptmenü (Wunsch der Person: „aktuell startet das Spiel direkt“): `src/ui/menu.ts` + `menu.css`. `main.ts` wartet nach `loadAssets()` auf `showMainMenu(save)` und startet erst dann. Szene im eigenen Canvas (Pixel-Größe ≈ 270 Szenen-Pixel hoch): Sterne, Sternschnuppe, Mond, Wolken, Berge und Dorf-Hügel in Parallaxe, Dorfplatz mit Häusern, Laterne, Lagerfeuer, schlafendem Krümel, spazierenden Krümeln, Glühwürmchen; darunter der aufgeschnittene Würfel mit drei grabenden Krümeln (Block bricht, Funken, wächst nach). Mit Ruhmeshalle-Einträgen steht die Ruhmeshalle am Dorfrand.
- Knöpfe: Weiterspielen (Karte mit Level, Tiefe, Spielzeit, Kernbrüchen, „zuletzt vor …“), Neues Spiel (Bestätigung, Code kopieren, alter Stand landet in `kruemelbruch-backup`, „Alten Spielstand zurückholen“ im Menü), Ruhmeshalle (startet das Spiel und öffnet die Halle, sobald andere Fenster zu sind), Einstellungen (Ton, Lautstärken, UI-Größe, Effekte), Was ist neu, Vollbild. Enter = Weiterspielen. Musik startet im Menü mit dem ersten Klick, das laufende Stück steht unten rechts. Im Spiel: Einstellungen → „Hauptmenü“.
- Fehler behoben: Klick auf Packs öffnete das Fenster an der alten Scroll-Stelle (unten im Album). `openModal`/`closeModal` setzen die Scroll-Stelle zurück.
- Ideen dazu: Menü-Szene passend zur Tageszeit/Wetter des Spielstands; eigene Krümel (Skins, Helden, Tiere) im Menü zeigen; mehrere Spielstände (Plätze 1–3); Menü-Titel-Musik als eigenes Stück; „Direkt weiterspielen“-Schalter für Tester; Jahreszeiten-Deko im Menü.

## Runde 8: Kernbruch-Rückblick, Automatik-Stufen, Ruhmeshalle (fertig, v0.8.0)

- Kernbruch-Rückblick (`src/data/recap.ts`, Fenster `src/ui/recap.ts`, Aussehen `src/ui/recap.css` – in `main.ts` geladen, damit der Bot ohne CSS läuft): Jeder Lauf merkt sich beim Start einen Schnappschuss (`s.run.t0`, `s.run.crew0`) und sammelt beste Momente mit `noteMoment(s, icon, text, score)` (höchstens 6; Boss, legendäre/epische Karte, Jackpot, Riesenbrocken, befreites Tier, Shiny-Krümel, Rang Meister+). `doKernbruch` ruft `finishRun` auf: Rückblick mit Zahlen, Held des Laufs (meiste Krümel-Erfahrung), Kernbrecher (tiefster Krümel), Rekorde (`s.kern.rec`) und Lauf-Chronik (`s.kern.hist`, letzte 30). Im Kern-Menü: Lauf-Chronik zum Nachlesen.
- Automatik-Stufen (`data/unlocks.ts`, `s.autoLvl`): Stufe 1–5 (Lehrling bis Großmeister), Kosten 3/6/12/24 Kernsplitter. Takt 1,5 s → 0,5 s, Rabatt 3 % je Stufe in den eigenen Reitern (höchstens 12 %, über `costMult(s, u)`), Pack-Bote +1 Pack je Kernbruch und Stufe, Kern-Gärtner +3 % Kernsplitter je Stufe. Bot kauft sie mit (billigstes zuerst).
- Krümel-Namen (`data/names.ts`): fest je Spielstand (`s.nameSeed`), Art und Platz im Schwarm; `game.nameOf(k)`.
- Ruhmeshalle (`data/fame.ts`, `s.fame`, Fenster `ui/fame.ts`, Dorf-Gebäude in `world/village.ts`): Freischaltung `ruhm` nach dem ersten Kernbruch oder dem ersten Meister. Gründe: Der Erste, Meister/Großmeister/Legende (Level 20/35/50), Bosstöter, Held des Laufs, Kernbrecher. Porträt mit Rahmen je Ehre, Beiname nach der seltensten Ehre.

## Runde 8: Jeder Lauf anders – Lauf-Herausforderungen und Tagesaufgaben (fertig, v0.8.0)

- Tagesaufgaben ab 34 m (Freischaltung `daily`, Knopf „Aufgaben“): 3 Ziele pro Tag (Ortszeit), gemessen als Zuwachs eines Zählers (Blöcke, Kugeln, Ebenen, Erz, Spielzeit, Markierungen, Monster, Streicheln, Lose, Packs). Tempo-Ziele richten sich nach dem eigenen Schnitt (ca. 15 Min Spielen). Belohnung sofort (Erz, Pack, Los oder Gems, höchstens 1 Pack pro Tag aus Aufgaben), alle drei = Tages-Truhe. Keine Serie, keine Strafe; einmal am Tag tauschen. Code: `data/daily.ts`, `ui/daily.ts`.
- (seit Runde 47 schwere Lauf-Themen) Lauf-Herausforderungen nach dem 1. Kernbruch (Freischaltung `chal`, früher im Kern-Menü): 6 Regeln (Kleiner Trupp, Steinhart, Magere Adern, Nacktes Brett, Zeltlager, Handarbeit). Wahl im frischen Lauf sofort, sonst für den nächsten Lauf. Stufen bei 60/100/140/170/200 m, ohne Rückenwind, je Stufe einmalig Kernsplitter (1–6) und Gems (5–30), gesamt gedeckelt. Titel „Mutprobe“, „Regelbrecher“ (nur verdienbar, `EARN_TITLES`), „Fleißbiene“ für 7 volle Tage. Code: `data/challenges.ts`, HUD-Zeile und Kern-Abschnitt in `ui/daily.ts`. Bot: `CHAL=stein npm run bot -- …` spielt jeden Lauf nach dem 1. Kernbruch mit der Regel.
- Ideen: wöchentliche Herausforderung mit wechselnder Regel-Kombination; Regeln kombinieren (zwei Regeln = doppelte Belohnung); eigene Rangliste je Regel (beste Tiefe); Tagesaufgaben-Kalender mit Stempeln (rein optisch); Aufgabe des Tages passend zur Zone; Herausforderungs-Abzeichen am Krümel-Hut (Grafik).

## Runde 7: Vorfreude & Belohnungsgefühl (fertig, v0.7.0)

- Vorschau-Kasten unter dem Ziel: „LV n“ zeigt, was das nächste Level bringt (Packs, neu im Laden, neue Ausbau-Stufen, neue Powerup-Sorten; bringt es nichts, das nächste Level mit Neuem); „Bald“ zeigt die Freischaltung, die am nächsten dran ist, mit Leiste (danach die nächste Kernbruch-Automatik). Kurz vor dem Level-Up leuchtet er („gleich!“). Code: `data/preview.ts` (`UNLOCK_NEED` braucht je neue Freischaltung eine Zeile, Test prüft das), `ui/preview.ts`.
- Upgrade-Leiste: „NEU“ für neue Upgrades im Laden, goldener Glanz „NEUE STUFE“ bei Stufe II/III …, Punkt am Reiter; weg nach Drüberfahren oder Kauf (gespeichert in `kb-shop-seen`).
- Kleine Dopamin-Momente ohne Zahlen-Boni (`ui/juice.ts`): Kauf-Funken + „MAX!“, Erz-Zähler-Pop bei 1K/10K/100K …, Pixel-Feuerwerk bei Meilensteinen und jedem 5. Level (`game.rewards.onCelebrate`), Level-Zahl/Pack-Zähler/Erfolge-Knopf hüpfen. Folgt Regler „Effekte“ und reduzierter Bewegung.
- Ideen dazu: Meilenstein-Vorschau („noch 12 Blöcke bis …“), Kombo-Zähler bei schnellen Käufen, Set-Fortschritt im Vorschau-Kasten („1 Karte fehlt“), kleine Fanfare-Variationen je Level, Feuerwerk auch über dem Dorf als echte Welt-Partikel.

## Runde 7: Glück & Sammeln – Fusion, Erz-Album, Vitrine (fertig, v0.7.0)

- **Karten-Fusion** (ab 28 m und 20 Packs): je 3 freie Kopien (alles über der ersten Karte) → 1 Fusion; Kopien und Karten-Level bleiben (`s.fused`, `data/fusion.ts`). Shiny-Sterne bei 1/3/8/20/50 Fusionen, je Stern Schaden +0,2 % (gedeckelt, max. ~+40 %), Set ganz in Shiny ×1,2 (`SET_SHINY_MULT` in `data/sets.ts`). Album: Fusions-Kasten, Knopf je Karte, „Alle fusionieren“; große Animation auf der Pack-Bühne (`ui/fusion.ts`), Zähler am Pack-Knopf. Der Bot fusioniert mit.
- **Erz-Album** (ab 22 m + 10 Brocken Zonen-Erz, HUD-Knopf „Album“): je Zone 8 Sticker (`STICKERS` in `data/zones.ts`: erster Fund, Sammel-Stufen 1–5, 1 und 5 Riesenbrocken `s.zoneGiga`). Volle Seite = +1 Sammel-Stufe (`ALBUM_PAGE_BONUS`). Meldung bei neuem Sticker (`world/zones.ts`). UI `ui/collect.ts`.
- **Erfolgs-Vitrine** (nach 8 Erfolgen, Reiter im Erfolge-Fenster): Pokal je Kategorie in der Farbe der besten Stufe, Medaillen-Wand nach Datum, Glanzstücke (Platin/Diamant). 16 neue Erfolge (Shiny, Sterne, Shiny-Sets, Sticker, Album-Seiten).
- Ideen dazu: Vitrine als Dorf-Gebäude (Krümel bestaunen Pokale), Shiny-Helden mit goldener Aura im Dorf, Fusion auch für Fundstücke, Album-Seiten für Wunder/Tiere/Monster, Sticker-Tausch gegen Gems, seltene „Glitzer-Sticker“ mit Zufall, Fusions-Kette mit Kombo-Bonus.

## Runde 8: Höhlen-Geschichten & Wetter (fertig, v0.8.0)

- Ereignis-Ketten: endet ein Zonen-Ereignis, startet mit 25 % (Upgrade „Höhlen-Geschichten“ bis 60 %) eine Geschichte aus 3 Kapiteln, z. B. Einsturz → Quelle → Sporenflug. Am Ende fällt eine Truhe ins Feld (Erz-Rate × 60 s als Bonus-Erz, Splitter, 50 % Rubbellos; Klick öffnet sofort). 6 Geschichten, je nach Zone (`STORIES` in `src/data/stories.ts`, Welt `src/world/stories.ts`, `game.stories.begin('quelle')` zum Testen). Während einer Geschichte wartet der normale Ereignis-Zeitgeber. Gezählt in `s.stories` (bleibt für immer), Erfolge „Es war einmal …“ und „Alle Geschichten“.
- Wetter im Dorf (`WEATHER` in `src/data/stories.ts`, `src/world/weather.ts`, Test `game.weather.set('regen')`): Klar, Regen (Erz +5 %), Schnee (Schaden +5 %, bleibt liegen), Nebel (Ereignisse ×1,25 schneller), Sternschnuppen-Nacht (nur nachts, Sternenstaub landet im Dorf, sammelt sich selbst, Klick = ×3) und Regenbogen nach Regen am Tag (Erz +10 %). Wetter wechselt alle 2–5 Min, blendet 8 s ein und aus. Sprites vom Grafik-Thread werden automatisch genommen: `story_chest` (closed/open), `weather` (snow, stardust).
- Ideen dazu: Geschichten mit Entscheidung (zwei Wege, anderer Schluss), Geschichten-Buch zum Nachlesen, seltene Gold-Truhe, Gewitter mit Blitz, der einen Block sprengt, Wetter wirkt in die Höhle (Regen tropft durch den Schacht), Jahreszeiten, Krümel mit Regenschirm/Schal, Wetter-Vorhersage am Dorf-Brett, Sternbilder aus gesammeltem Sternenstaub.

## Runde 6: Expedition 2 (fertig)

- Basislager (Zelte + Lagerfeuer unten im Schacht, Krümel schlafen dort; Plätze = Anteil der Dorf-Betten), Seilbahn (Gondel über dem Feld, schneller quer, Stollen-Loot höher), Expeditions-Ziele im Seitenstollen (Pilzgrotte, Alte Ruine, Kristallhöhle, ab 80 m Verlassenes Lager; Sammlung bleibt für immer und zählt zu 100 %), Tiefen-Scanner (ortet Ultra-Punkte, ab Stufe 3 mehr davon), Wasser-/Gastaschen (gesperrt bis Pumpe/Lüfter gebaut), neues Material Leuchtkristalle, Expeditions-Karte (Knopf ⌖).
- Runde 13 (0.10.38): Basislager-Ausbau umgesetzt: Lagerhöhle im Erdreich mit Lagerfeuer, Kochstelle, Schlafplätzen, Werkbank (je 3 Stufen, Erz + Stein/Glibber/Zahnräder/Kristall), Lager-Krümel als Deko, Klick aufs Lager öffnet den Ausbau. Ideen: Lager-Krümel mit Namen, Wäscheleine/Pilzbeet, Lager-Ereignis „Geschichten am Feuer“, zweites Lager tiefer.
- Ideen dazu: Ziele mit eigener Mini-Ebene (Teleport in eine kleine Sonderkarte), Lagerfeuer-Geschichten im Basislager, Seilbahn transportiert Erz-Kugeln sichtbar, Unterwasser-Grotte hinter gesicherten Wassertaschen, Gas-Explosion als Ereignis (nur Optik, kein Schaden), Expeditions-Erfolge, Karten-Symbole für Monster und Käfige, Forscher-Krümel als eigene Art.

### Expeditions-Sprites (erledigt in Runde 5, Sheets `expedition` + `chasm`)

Sheet `expedition`: `chasm` (Abgrund-Kachel 16×16, 2–3 Varianten, Staub), `chasm_edge_l`/`chasm_edge_r`, `rope_bridge` (Hängebrücke, 2 Zellen breit, mit Seilen), `scaffold` (Brücke im Bau, 4 Frames Fortschritt), `fog_wing` (Nebel über unerforschtem Stollen), `cache_ping` (geortete Fundstelle, 4 Frames Puls), `scan_wave`, `lift_cabin` (Förderkorb 16×10), `lift_wheel` (Umlenkrad, 4 Frames), `cog` (Zahnrad-Icon für HUD und Loot). Danach die Platzhalter in `src/world/expedition.ts` (`render`, `renderWing`, `renderLift`) gegen `drawSprite` tauschen.

### Tier-Sprites (erledigt in Runde 5, Sheets `animal`, `cage`, `zoo_props`, `zoo_heart`)

Sheet `animal` (waagerechte Frame-Streifen, ca. 16×16, Füße unten mittig), je Tier die Animationen `<id>_idle` (2–4 Frames), `<id>_walk` (4 Frames), `<id>_happy` (2 Frames, Augen zu, Herzchen):
`hase` (Mooshase), `igel` (Kiesel-Igel), `maus` (Höhlenmaus), `frosch` (Tropfsteinfrosch), `fuchs` (Glimmfuchs, leuchtender Schwanz), `kauz` (Grottenkauz), `otter` (Quellotter), `kroete` (Kristallkröte), `panda` (Pandabärchen), `axolotl` (Obsidian-Axolotl), `drache` (Glutdrachen-Baby), `fohlen` (Sternenfohlen).
Dazu: `cage_block` (Käfig im Gestein), `cage_open` (Käfig mit Schloss, 3 Rüttel-Frames), `zoo_props` (Zaun, Tor, Schild „Tiergarten“, Teich, Futterkrippe, Heuballen), `heart` (Herz-Bläschen). Danach `drawAnimal` in `src/world/zoo.ts` gegen `drawSprite` tauschen.

## Runde 7: Glück & Sammeln

- Rubbellose und Doppelt oder nichts (fertig, Platzhalter-Bilder aus dem Glücksautomaten, eigene Sprites `scratch_symbols`/`scratch_ticket` beim Grafik-Thread bestellt): Lose ab 38 m (Freischaltung `rubbel`), Knopf „Lose“ im HUD, freirubbeln mit gedrückter Maus, 3×3-Feld, drei gleiche gewinnen, jedes Los gewinnt. Quellen: jedes Level-Up, Stern-Paar am Glücksautomaten (vorher Splitter), Upgrade „Los-Fach“ (Jackpot-Fach, mit Pause). Höchstens 12 Lose auf Vorrat. Doppelt oder nichts ab 60 m (Freischaltung `doppelt`): nach selbst gedrehten Automaten-Gewinnen, Rubbellosen und am Ende jedes Kugel-Fiebers (Fieber-Topf), fair 50:50, bis ×8, ohne Antwort nach 12 s genommen.

## Grafik-Review (Ideen für später)

Das Pixel-Art-/Game-Design-Review (Dezember 2026) ist mit Teil 1 und den Phasen A bis D erledigt (siehe unten). Übrig sind nur Ideen:

- Ideen dazu (Höhlen): eigener Lavafall für das Aschefeld. Erledigt in Runde 6 (v0.6.0): weiche Übergänge, Seitenhöhlen nebeneinander, Wunder im Hintergrund, Glühwurm-See mit Spiegelung, Höhlen-Klang.
- Neue Höhlen-Ideen (Runde 6): Wunder-Album (alle gefundenen Wunder ansehen, Erfolg „Alle Wunder“), Wunder mit kleiner Wirkung (Drache wärmt: Krümel schneller in der Nähe), Wasser im See fließt in neu gegrabene Gänge, Wasserfall-Deko zwischen zwei Ebenen, Seitenhöhlen mit eigenen Fundstücken oder Tieren, wandernde Leuchtfische im See, Höhlen-Klang auch für Effekte (Tropf-Hall), sehr seltene „goldene“ Wunder-Variante.
- Ideen dazu (HUD/Meldungen): Meldungs-Verlauf zum Nachlesen (Klick auf die Spur öffnet die letzten 30 Meldungen), Meldungs-Arten in den Einstellungen einzeln abschaltbar, eigener kurzer Ton je Meldungs-Art, großer Schriftzug auch für Kernbruch und Jackpot 777 (dafür Kern-Menü erst danach öffnen), HUD-Zahlen zählen sichtbar hoch (Zähl-Animation), Kästen links einklappbar (ein Klick = nur Erz sichtbar), Klick auf eine Meldung springt zur Stelle (z. B. Käfig, Monster)
- Ideen dazu (Karten): Album-Karte anklicken für große Ansicht mit allen Stufen, seltene Karten mit Glanz-Folie (Regenbogen-Schimmer), Set-Rahmen ums Album wenn ein Set voll ist
- Ideen dazu (Welt): Wetter im Dorf (Regen, Schnee, Glühwürmchen in der Nacht), Dorf-Fenster leuchten nachts und gehen morgens aus, Krümel schlafen nachts kurz am Lagerfeuer, Mondphasen (Vollmond = kleines Ereignis), Sternbilder als Erfolge, Uhrzeit-Anzeige im HUD mit Sonne/Mond, eigene Regler für Leuchten/Partikel/Wackeln einzeln, Monster-Schatten wächst beim Sprung

## Balancing (dauerhafter Thread, ab Runde 4)

- Erledigt Runde 4: Bot mit 10 Spielweisen, Kugel-Quelle, Tipp bei Stillstand, Spielfortschritt in %. Erster Bericht: `tools/bot-report.md`.
- Befund Runde 4: kluge Spieler schaffen den Kernbruch schon nach ca. 1 h (Ziel 4–5 h): 0 bis 100 m in 15 Min, dann Wand bei 120–140 m. Faule Spieler hängen bei ca. 135 m fest. Karten und Fundstücke sind nach wenigen Stunden voll (zu viele Gratis-Packs).
- Runde 5/6 erledigt: Zonen tiefer, Meter doppelt so lang, Krümel früh öfter müde, starke Upgrades steiler, Schwarm-Geist mit Wurzel der Krümel-Zahl, Ultra ×1,5, Fundstücke seltener, Glücksautomat ohne Pack-Flut, Härte je Zone sanfter (1,14–1,24 pro Meter), über der Tiefen-Grenze teuer aber immer kaufbar.
- Runde 6 Nachtrag: Erz-Dämpfer (`ORE_EXP` 0,7), Härte ab 80 m sanfter (1,19/1,20), Kern je Kernbruch 10 m tiefer.
- Messung (Bot, Saaten 2-3): erster Kernbruch Dauerspieler 2–3,5 h, „oft“ (10 Min pro Stunde, ca. 1 h aktiv) 5–6 h, „pendler“ (30 Min alle 3 h, ca. 1,5 h aktiv) 9 h, „feierabend“ (45 Min pro Tag) nach 17 h bei 134 m. Danach Läufe von 30 Min wachsend auf über 3 h. 50 % kurz nach dem ersten Kernbruch, 75 % nach 9–12 h.
- Offen: Wand bei 120–135 m (je 30–60 Min Stillstand, mit Erz vom Weggehen lösbar); einmaliger Bot-Hänger bei 78 m nach dem Kernbruch (nicht wieder aufgetreten); Erfolge zu 80 % beim ersten Kernbruch; Spielfortschritt springt beim ersten Kernbruch auf ca. 45 %.

## Später (Ideen, noch nicht eingeplant)

- Erfolge & Gems: Skin-Sprites auch für die anderen Krümel-Arten (bisher nur der normale Krümel), Gem-Sprite, Plinko-Kugel-Skins, Pack-Designs, Konfetti-Farben, Erfolge für Expedition/Tiergarten, Erfolgs-Vitrine auch als Dorf-Gebäude
- Tiergarten: Gehege-Ausbau (Teich, Kletterbaum, Höhle) als Dorf-Gebäude mit Platz für mehr Tiere; Tier des Tages mit Extra-Bonus; saisonale Tiere; Babys wachsen nach einer Weile zu Großen heran; Lieblingsfutter je Art (doppelte Freundschaft); Helfer für die übrigen Tiere (Fuchs leuchtet dunkle Gänge aus, Frosch fängt Fledermäuse, Motte lockt XP-Kugeln an); Shiny-Vitrine; Tier-Fotoalbum
- Reset/Freischalten: Budget-Regler für Automatiken (z. B. nur bis 50 % des Erzes ausgeben); Erinnerung auch für Dorf-Baupläne und Holz
- Rückblick & Ruhmeshalle (Ideen aus Runde 8, Rest nach Runde 9): Rückblick als Bild teilen/speichern; Krümel außerhalb der Halle umbenennen; Momente auch für volle Album-Seiten, Fusionen und Expeditions-Ziele

- Worker: Teamwork-Boni
- Dorf: Bewohner mit Jobs, Tag/Nacht, Dorffeste, Gebäude-Timer per Klick, Haus-Stil per Klick wählen
- Plinko-Spaß (Runde 10, fertig, Platzhalter-Grafik, Code `data/plinkofun.ts` + `world/plinkofun.ts` als `game.px.fun`): Schatz-Kugeln (öffnen sich im Fach), Sternen-Nägel (gehen ab und zu auf, erster Treffer ×6, dann aus), Kometen-Kugeln (+20 % je Nagel, Fach glüht nach), Blitz-Nägel (laden 10 Treffer, Blitz auf bis zu 4 Kugeln ×1,5), Fächer-Überraschung (Goldfach ×3, ?-Fach, Glücks-Ballon zum Abschießen, Kugelschauer), Serien im selben Fach (mit Pause). Erfolge Sterntreffer/Ballons. Ideen: Sprites `peg` star/blitz, `ball` schatz/komet, Ballon-Sheet; Ballon-Arten (Gold-Ballon mit Pack), Sternbild-Bonus (alle Sterne nacheinander treffen), Komet als Ereignis mit Einschlag-Krater, Serien-Anzeige über dem Fach, Glücksrad-Fach
- Glück, umgesetzt in 0.10.x (Person: „Rubbellose useless, Automat zu klein“): Gold-Lose (15 %, ×2, große Preise öfter), Doppel-Gewinn (zwei Drillinge auf einem Los), Automaten-Münzen als Los-Gewinn, Los-Gewinne etwa verdoppelt; großer Automat per Upgrade „Automat-Ausbau“ (ab Lv 14 und 30 m): 3 Reihen, 3/5 Gewinnlinien, Bonus-Runde mit Freispielen (3 Sterne).
- Glück (Ideen): Zonen-Lose mit Zonen-Erz, 4×4-Los, Automat-Verlauf der letzten Gewinne, Wild-Symbol am großen Automaten, Lose als Pack-Karte, Rubbel-Automatik (Lauf-Automatik, die Lose langsam selbst aufrubbelt), Doppelt oder nichts mit Glücks-Münzen statt 50:50 (Karte/Upgrade für einen Versuch mit Netz), Fieber-Topf mit Zielmarken (Topf voll = Bonus-Kugelregen), Verlauf der letzten Gewinne am Automaten
- Ideen dazu (Plinko-Look): Kugel-Speicher als sichtbarer Glas-Tank über dem Trichter (füllt sich mit bunten Kugeln), großer Treffer (×10-Fach und mehr) mit Lichtwelle über den ganzen Rahmen, Rahmen-Stile im Gem-Laden (Holz, Gold, Neon), Fächer-Zähler „Treffer in Folge“ mit kleiner Flamme, Nägel wackeln beim Treffer kurz, Spezial-Kugeln mit eigenem Schweif-Muster (Regenbogen-Band, Funken bei Bombe)
- Packs/Grafik: Sammelalbum mit Holo-Zähler, animierte Kartenbilder, Wetter
- Welt: Parallax-Höhlenebenen, Boni je Zone
- Monster: Monster-Sammelalbum (gesehene Arten und Bosse mit Trophäen im Dorf), Friedhof-Geister, die nachts spuken und helfen, Boss-Angriffe mit kleinen Mustern (Stampfen, Schleim-Pfützen, die nur bremsen), Fallen-Arten (Netz, Wippe, Glibber-Kanone), Nest-Eier ausbrüten zu zahmen Monstern
- Expedition: Basislager-Plattform (Krümel schlafen unten statt im Dorf), Seilbahn zwischen den Stollen, besondere Expeditions-Ziele (Ruinen, Kristallhöhle, alter Bohrturm) mit eigener Karte, Tiefen-Scanner für Ultra-Punkte, Wasser/Gas-Taschen, die man erst sichern muss
- Desktop: Auto-Update über GitHub Releases, Mac/Linux-Build

## Erledigt

- Tiefe Höhlen detailreicher (Runde 15, v0.10.56, nur Optik): ab der Eishöhle eigene Rückwand-Motive und Silhouetten (Eissäulen, Glas-Obelisken, Sternspalten, Lava-Rinnen, Aschebäume, Sternbilder, Schwebe-Inseln, Aderbäume, Lichtringe), eigene Kanten statt Moos (Eiszapfen, Glasspitzen, Glutnähte, Aschewehen, Sternkristalle, Ranken, Prismen-Gras) und ruhige Animationen (Schmelzwasser- und Lava-Tropfen, wandernder Glanz, atmende Glut). Ideen: Asche/Urfeuer/Leere noch kräftiger, Hitzeflimmern als Verzerrung, Eis-Nordlicht an der Decke, Zonen-Übergangsbänder mit Mischkanten, Block-Oberflächen je Zone (Frost auf Fels, Glutrisse).
- Erste Desktop-Version (v0.10.0): Windows-Spiel mit Electron (`desktop/`), portable .exe + Installer per GitHub Action, Vorab-Release `desktop-develop` nach jedem Merge in develop, F11/Alt+Enter Vollbild, Spielstand lokal in `%APPDATA%\Krümelbruch`
- Schneller testen (Runde 8, Wunsch der Person „Simulieren dauert zu lange“): `npm run turbo` = Schnell-Check mit Kurzbericht (Level-, Tiefen-, Kernbruch- und Freischalt-Zeiten, Wände, Bugs), Bot ohne Optik und mit groben Zeitschritten, die dasselbe Spiel ergeben (Abgleich mit 60 Bildern/s in CLAUDE.md). Test-Menü im Browser (lokal oder `?debug`, Taste F9): Zeitraffer bis ×1000 und Sprung zu +10 min / +1 h / 40 m / Kern / nach dem Kernbruch, spielt dabei selbst wie der Bot „klug“.
- Ideen dazu: Spielstand-Schnappschüsse je Phase zum Laden im Test-Menü; Turbo-Bericht als Verlauf über Runden (Vergleich mit dem letzten Bericht); Wegsuche der Krümel cachen (kostet in der Simulation am meisten)

- Monster und Tiergarten für Mid und Late (v0.10.0, Dauerthema): je Kern-Schicht eine Monster-Art (`deep` in `data/monsters.ts`), Wächter `WARDENS` (Boss einer Tiefen-Art: Auftritt mit Grollen + Lichtsäule `WARDEN_INTRO`, Brüllen `roar` push/call/sparks, ×1,5 Leben/Beute, goldener Käfig mit dem Tier der Schicht, sicher einmal je Lauf nach `WARDEN_BLOCKS` Blöcken: `wardenDue`/`markWarden`, `s.monster.wardenRun`/`wardens`), 6 Tiere der Kern-Schichten (`deep`, zählen nicht für 100 %: `BASE_ANIMALS`, in ihrer Schicht ×6 `DEEP_HOME_BOOST`), Tiere schlafen nachts (`asleep`, Nachteulen `NIGHT_ANIMALS`), Leuchten nachts `NIGHT_GLOW`, Lieblingstiere je Biom `BIOME_FAVS` (Streicheln ×1,5 Dauer), Erfolge `warden`. Sprites `tools/sprites_round17.py`.
- Ideen dazu: Wächter-Trophäen im Dorf (Vitrine mit allen Bezwungenen), Wächter-Muster mit Ausweichen (Schatten am Boden vor dem Stampfen), Tiere träumen (Gedankenblase mit Futter), Babys der Tiefen-Tiere, Tiergarten-Nachtlicht/Laternen, Tier-Besuch bei Krümel-Häusern, Monster-Sammelalbum mit Wächter-Seite.

- Runde 6, Monster und Tiergarten (v0.6.0): seltener Boss je Monster-Art (`BOSS_*` in `data/monsters.ts`, doppelt groß mit Krone, erschreckt nur; Beute: Glibber, Erz, Pack, Tresor-Schlüssel, Tierfutter, ab 70 m goldener Käfig), Monster-Nester auf Höhlenböden (`Monsters.nests`, wachen bei Krümeln auf, brüten 4–6 Monster, Jäger/Klick zerstören), Klebefallen aus Holz + Glibber (Upgrades `fallenbau`, `klebglibber`, `trophaee`). Tiergarten: Futter (`s.zoo.food`, Fund beim Graben, Bäume = Beeren), Füttern an der Krippe, Freundschafts-Punkte `friendPoints` (Tiere + Babys + Shiny ×3 + Fütterungen/8), Tierbabys ab Freundschaft 3, Shiny-Tiere (1/25, golden), Helfer-Tiere `HELPERS` (Maus Kugeln, Kauz Schätze/Splitter, Otter Holz, Maulwurf buddelt, Igel pikst Monster), 4 neue Tiere (Maulwurf, Lichtmotte, Moos-Schildkröte, Kristall-Luchs), Upgrades `futtersuche`, `kinderstube`, `tierhelfer`, neue Erfolge

- Runde 5, UI aufräumen (v0.5.0): 7 kleinere Upgrade-Reiter (erscheinen erst, wenn sie etwas zeigen), kompaktere Zeilen, keine WIP-Liste; rechts oben eine Knopfreihe, Zoom/Markieren rechts unten; Meldungen warten, solange ein Pack offen ist; Karten auf 1280×720 größer; Effekte leiser als Musik mit eigenen Reglern; Kamera freier (mehr Himmel, weiter rauszoomen, freier Rand); Changelog-System „Was ist neu“ (`changelog/<version>/<thema>.md`)
- Ideen dazu (UI): Upgrade-Leiste per Ziehen am Rand verbreitern; Tooltips statt langer Wirkungs-Texte (noch kompakter); Klick auf Status-Zahl springt zu so einem Krümel; Ziel-Leiste und Krümel-Status in den Zahlen-Kasten links oben einklappen; Meldungs-Verlauf (letzte 20 Meldungen zum Nachlesen); Changelog-Fenster mit kleinen Bildern/GIFs; Lautstärke je Sound-Art (Packs, Plinko, Krümel)
- Runde 5, Grafik nach Fable (v0.5.0): Seil-Klettern Hand über Hand (`rope`, `rope_idle` in allen krumel-Sheets), Schatten für Dorfbewohner und Tiere, eigener Reiß-Sound je Pack-Sorte (`packSfx(name, pitch, kind)`), Erdschichten 10 / Erze 4 / Zonen-Erze 3 Bild-Varianten, Block-Arten `block_kind` (zaeh, urgestein, eisen, panzer, glut, tresor, lock) + Slot-Symbol `key`, echte Tier-Sprites (12 Tiere, Käfige, Tiergarten-Deko), Expeditions-Sprites (Abgrund, Nebel, Gerüst, Fundstelle, Förderkorb), Gem-Skins als echte Sprites mit Hut (`krumel_skin_<id>`). Galerie: `preview/runde5.html`.

- v1 (in main): Grafik-Grundstock, spielbarer Prototyp
- Runde 1: Fortschritt & Balancing (Phasen, Kernbruch), Worker & Upgrades, Dorf, Plinko & Glücksautomat, Packs & Grafik
- Runde 2: UI-Skalierung 1440p & Performance, Packs mit Karten-Level und Sets, neue Arbeiter & Klettern, Welt/Feld/Dorf, Grafik
- Runde 3, Grafik-Review Teil 1: Erz/Magma/Sonderblöcke leuchten und blinken und scheinen durch die Dunkelheit, warmes Fackellicht mit Funken, hellere Höhle, Kantenlicht an Höhlenrändern, Krümel stehen mit Schatten und Staub auf dem Boden (Seil im freien Schacht), Treffer-Wackeln und Volltreffer-Blitz, Pack reißt sichtbar auf (Riss wandert, Lasche fliegt weg, Papierfetzen), große gleich hohe Sprite-Karten ohne Kasten, Meldungen während des Öffnens ausgeblendet
- Grafik-Review Teil 2, Phase A (v0.4.1): 12 Höhlen-Arten statt 6 (je Zone zwei, nur Optik: Pilzgarten, Knochenbett, Glühwurm-See, Eishöhle, Sternenriss, Aschefeld sind neu; ab 130 m wechseln Magmakammer und Aschefeld alle 40 m), drei Parallaxe-Ebenen (ferne Felswand, mittlere Silhouetten, Deko vorn), kleine Animationen (Glühwürmchen, Lava-Blasen, Nebel, Schneeflocken, Kristall-Funkeln, Tropfen), Deko wirft farbiges Licht auf den Fels ringsum, 7 neue Deko-Teile, Hintergrund passt jetzt genau zum Gestein der Reihe
- Grafik-Review Teil 2, Phase B (v0.4.2): HUD kompakt (links ein Zahlen-Kasten für Erz, Splitter, Level, Ebene und Material statt fünf Kästen; kleine Knöpfe mit Text darunter; Krümel-Status als schmale Zeile; rechts nur noch zwei Knopf-Reihen), eigene Meldungs-Spur rechts oben (alle Meldungen samt Erfolgen an einem festen Platz, höchstens 4 gleichzeitig, gleiche werden gezählt „×2“, der Rest wartet), Schwebe-Texte gebündelt (viele kleine Zahlen werden zu einer großen, gleiche Rufe zu „KRIT! ×4“, Gemurmel ausgedünnt) mit festen Farben je Art (`src/world/fc.ts`), Zonen-Wechsel mit großem Schriftzug und kurzem Farbwechsel (neue Höhlen-Art nur als kleine Meldung)
- Grafik-Review Teil 2, Phase C (v0.4.3): Kugeln tragen die Farbe des abgebauten Erzes (auch Bernstein, Jade, Saphir, Rubin, Leerkristall, Sonnenstein) und ziehen einen kurzen Pixel-Schweif in ihrer Farbe; getroffene Nägel blitzen kurz als Pixel-Stern in der Farbe der Kugel; Nagelbrett mit Rahmen (Messing-Ecken, Lauflichter), gemusterter Rückwand und neuem Trichter, aus dem die Kugeln fallen; Fächer mit Trennwänden samt Knauf, beim Treffer füllt sich das Fach mit seiner Farbe, eine Lichtsäule steigt auf und die Zahl hüpft (`src/world/boardart.ts`)
- Grafik-Review Teil 2, Phase D (v0.4.4): Dorf-Himmel mit Tag und Nacht (ein Tag dauert 10 Minuten, die Nacht ist länger): Sterne, Mond, Sonne, Wolken, Sternschnuppen, Abend- und Morgenrot (`src/world/sky.ts`); Leitern und Brücken dünner und dunkler, dichte Leitern nebeneinander halb durchsichtig (keine Gitter-Wirkung mehr); Regler „Effekte“ (Wenig / Normal / Viel) in den Einstellungen für Leuchten, Partikel und Bildwackeln (`src/world/fx.ts`, Schlüssel `kb-fx`); Krümel zeigen die Kletter-Animation auch am Seil; Monster haben einen Pixel-Schatten; Karten-Album im neuen Karten-Look, unbekannte Karten als „???“; Kartenbilder bewegen sich (Sprite-Animation oder sanftes Wippen mit Glanz)
