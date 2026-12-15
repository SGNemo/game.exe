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

### Für die Grafik-Runde: Expeditions-Sprites

Sheet `expedition`: `chasm` (Abgrund-Kachel 16×16, 2–3 Varianten, Staub), `chasm_edge_l`/`chasm_edge_r`, `rope_bridge` (Hängebrücke, 2 Zellen breit, mit Seilen), `scaffold` (Brücke im Bau, 4 Frames Fortschritt), `fog_wing` (Nebel über unerforschtem Stollen), `cache_ping` (geortete Fundstelle, 4 Frames Puls), `scan_wave`, `lift_cabin` (Förderkorb 16×10), `lift_wheel` (Umlenkrad, 4 Frames), `cog` (Zahnrad-Icon für HUD und Loot). Danach die Platzhalter in `src/world/expedition.ts` (`render`, `renderWing`, `renderLift`) gegen `drawSprite` tauschen.

### Für die Grafik-Runde: benötigte Tier-Sprites

Sheet `animal` (waagerechte Frame-Streifen, ca. 16×16, Füße unten mittig), je Tier die Animationen `<id>_idle` (2–4 Frames), `<id>_walk` (4 Frames), `<id>_happy` (2 Frames, Augen zu, Herzchen):
`hase` (Mooshase), `igel` (Kiesel-Igel), `maus` (Höhlenmaus), `frosch` (Tropfsteinfrosch), `fuchs` (Glimmfuchs, leuchtender Schwanz), `kauz` (Grottenkauz), `otter` (Quellotter), `kroete` (Kristallkröte), `panda` (Pandabärchen), `axolotl` (Obsidian-Axolotl), `drache` (Glutdrachen-Baby), `fohlen` (Sternenfohlen).
Dazu: `cage_block` (Käfig im Gestein), `cage_open` (Käfig mit Schloss, 3 Rüttel-Frames), `zoo_props` (Zaun, Tor, Schild „Tiergarten“, Teich, Futterkrippe, Heuballen), `heart` (Herz-Bläschen). Danach `drawAnimal` in `src/world/zoo.ts` gegen `drawSprite` tauschen.

## Grafik-Review (offen, nach Priorität)

Aus dem Pixel-Art-/Game-Design-Review (Dezember 2026). Teil 1, Phase A (Hintergrund-Biome), Phase B (HUD und Meldungen) und Phase C (Plinko und Kugeln) sind erledigt (siehe unten), das hier ist der Rest (Phase D):

- Dorf-Himmel: Sterne, Mond, Wolken, Tag/Nacht-Stimmung
- Leitern/Brücken ruhiger: im späten Spiel weniger Gitter-Wirkung (dunkler, dünner, nur wo nötig)
- Regler „Effekte“ (wenig / normal / viel) in den Einstellungen
- Ideen dazu (Höhlen): weicher Übergang zwischen zwei Höhlen-Arten (Raster-Kante statt harter Linie), seltene „Wunder“ im Hintergrund (Riesen-Skelett, versunkenes Schiff, schlafender Drache) als einmalige große Silhouette, Höhlen-Art färbt die Lo-Fi-Musik leicht (z. B. Hall in der Eishöhle), Wasserfläche mit Spiegelung im Glühwurm-See, eigener Lavafall für das Aschefeld, Höhlen-Arten nebeneinander statt nur untereinander
- Ideen dazu (HUD/Meldungen): Meldungs-Verlauf zum Nachlesen (Klick auf die Spur öffnet die letzten 30 Meldungen), Meldungs-Arten in den Einstellungen einzeln abschaltbar, eigener kurzer Ton je Meldungs-Art, großer Schriftzug auch für Kernbruch und Jackpot 777 (dafür Kern-Menü erst danach öffnen), HUD-Zahlen zählen sichtbar hoch (Zähl-Animation), Kästen links einklappbar (ein Klick = nur Erz sichtbar), Klick auf eine Meldung springt zur Stelle (z. B. Käfig, Monster)
- Ideen dazu: Krümel-Animationen fürs Klettern am Seil, Schatten auch für Monster, Karten-Album im neuen Karten-Look, animierte Kartenbilder, eigener Reiß-Sound je Pack-Sorte

## Später (Ideen, noch nicht eingeplant)

- Erfolge & Gems: echte Skin-Sprites (Hüte, Kostüme) statt Einfärbung, Gem-Sprite, Plinko-Kugel-Skins, Pack-Designs, Konfetti-Farben, Erfolge für Expedition/Tiergarten, tägliche Mini-Aufgaben mit Gems, Erfolgs-Vitrine im Dorf
- Tiergarten: Futter aus dem Untergrund (Pilze, Beeren) für mehr Freundschaft; Tier-Babys bei hoher Freundschaft; Tiere helfen mit (Maus sammelt Kugeln, Kauz findet Schätze, Otter bringt Holz); goldene Käfige mit Monster-Schlüssel (Jäger); Gehege-Ausbau (Teich, Kletterbaum, Höhle) als Dorf-Gebäude; saisonale/seltene Shiny-Tiere; Tier des Tages mit Extra-Bonus
- Reset/Freischalten: Vorschau „Als Nächstes freigeschaltet“ in der Ziel-Leiste; Automatik-Stufen (schneller kaufen, Budget-Regler); Erinnerung auch für Dorf-Baupläne und Holz; Kernbruch-Rückblick (Statistik des letzten Laufs mit Rekorden); Lauf-Herausforderungen (z. B. ohne Klicken) mit Bonus-Kernsplittern

- Worker: Teamwork-Boni, Karten-Fusion 3 gleiche → Shiny
- Dorf: Bewohner mit Jobs, Tag/Nacht, Dorffeste, Gebäude-Timer per Klick, Haus-Stil per Klick wählen
- Plinko: Doppelt oder nichts, Rubbellose, zweites Brett, 4. Walze
- Ideen dazu (Plinko-Look): Kugel-Speicher als sichtbarer Glas-Tank über dem Trichter (füllt sich mit bunten Kugeln), großer Treffer (×10-Fach und mehr) mit Lichtwelle über den ganzen Rahmen, Rahmen-Stile im Gem-Laden (Holz, Gold, Neon), Fächer-Zähler „Treffer in Folge“ mit kleiner Flamme, Nägel wackeln beim Treffer kurz, Spezial-Kugeln mit eigenem Schweif-Muster (Regenbogen-Band, Funken bei Bombe)
- Packs/Grafik: Sammelalbum mit Holo-Zähler, animierte Kartenbilder, Wetter
- Welt: Parallax-Höhlenebenen, Boni je Zone
- Monster: Boss-Monster je Zone (selten, große Beute), Monster-Nester in Höhlen, Fallen bauen (Holz + Glibber), Monster-Karten/Sammelalbum, Friedhof-Geister, die nachts spuken und helfen
- Expedition: Basislager-Plattform (Krümel schlafen unten statt im Dorf), Seilbahn zwischen den Stollen, besondere Expeditions-Ziele (Ruinen, Kristallhöhle, alter Bohrturm) mit eigener Karte, Tiefen-Scanner für Ultra-Punkte, Wasser/Gas-Taschen, die man erst sichern muss
- Desktop-Build (Tauri oder Electron, gleicher Code)

## Erledigt

- v1 (in main): Grafik-Grundstock, spielbarer Prototyp
- Runde 1: Fortschritt & Balancing (Phasen, Kernbruch), Worker & Upgrades, Dorf, Plinko & Glücksautomat, Packs & Grafik
- Runde 2: UI-Skalierung 1440p & Performance, Packs mit Karten-Level und Sets, neue Arbeiter & Klettern, Welt/Feld/Dorf, Grafik
- Runde 3, Grafik-Review Teil 1: Erz/Magma/Sonderblöcke leuchten und blinken und scheinen durch die Dunkelheit, warmes Fackellicht mit Funken, hellere Höhle, Kantenlicht an Höhlenrändern, Krümel stehen mit Schatten und Staub auf dem Boden (Seil im freien Schacht), Treffer-Wackeln und Volltreffer-Blitz, Pack reißt sichtbar auf (Riss wandert, Lasche fliegt weg, Papierfetzen), große gleich hohe Sprite-Karten ohne Kasten, Meldungen während des Öffnens ausgeblendet
- Grafik-Review Teil 2, Phase A (v0.4.1): 12 Höhlen-Arten statt 6 (je Zone zwei, nur Optik: Pilzgarten, Knochenbett, Glühwurm-See, Eishöhle, Sternenriss, Aschefeld sind neu; ab 130 m wechseln Magmakammer und Aschefeld alle 40 m), drei Parallaxe-Ebenen (ferne Felswand, mittlere Silhouetten, Deko vorn), kleine Animationen (Glühwürmchen, Lava-Blasen, Nebel, Schneeflocken, Kristall-Funkeln, Tropfen), Deko wirft farbiges Licht auf den Fels ringsum, 7 neue Deko-Teile, Hintergrund passt jetzt genau zum Gestein der Reihe
- Grafik-Review Teil 2, Phase B (v0.4.2): HUD kompakt (links ein Zahlen-Kasten für Erz, Splitter, Level, Ebene und Material statt fünf Kästen; kleine Knöpfe mit Text darunter; Krümel-Status als schmale Zeile; rechts nur noch zwei Knopf-Reihen), eigene Meldungs-Spur rechts oben (alle Meldungen samt Erfolgen an einem festen Platz, höchstens 4 gleichzeitig, gleiche werden gezählt „×2“, der Rest wartet), Schwebe-Texte gebündelt (viele kleine Zahlen werden zu einer großen, gleiche Rufe zu „KRIT! ×4“, Gemurmel ausgedünnt) mit festen Farben je Art (`src/world/fc.ts`), Zonen-Wechsel mit großem Schriftzug und kurzem Farbwechsel (neue Höhlen-Art nur als kleine Meldung)
- Grafik-Review Teil 2, Phase C (v0.4.3): Kugeln tragen die Farbe des abgebauten Erzes (auch Bernstein, Jade, Saphir, Rubin, Leerkristall, Sonnenstein) und ziehen einen kurzen Pixel-Schweif in ihrer Farbe; getroffene Nägel blitzen kurz als Pixel-Stern in der Farbe der Kugel; Nagelbrett mit Rahmen (Messing-Ecken, Lauflichter), gemusterter Rückwand und neuem Trichter, aus dem die Kugeln fallen; Fächer mit Trennwänden samt Knauf, beim Treffer füllt sich das Fach mit seiner Farbe, eine Lichtsäule steigt auf und die Zahl hüpft (`src/world/boardart.ts`)
