# CLAUDE.md – Ruleset für Krümelbruch

Diese Datei ist das Gedächtnis des Projekts. Wer (Mensch oder Claude) neu einsteigt, liest zuerst sie und [ROADMAP.md](ROADMAP.md). So kann die Person jederzeit aufhören und später weitermachen.

## Ziel und Konzept

- **Krümelbruch**: Idle-/Incremental-Spiel für viel „ADHS-Futter“: ständig passiert etwas auf dem Bildschirm, man muss fast nichts tun, klickt ab und zu rein.
- Kern: Ein Schwarm Krümel-Arbeiter baut einen riesigen Block-Würfel unter einem Dorf ab. Abgebaute Blöcke werden zu Kugeln, die durch ein Plinko-Nagelbrett fallen und zu Erz werden. Booster-Packs bringen Karten (Upgrades, neue Krümel-Arten, Nägel, Kugel-Effekte) – Glück und Gamble sind zentral.
- Phasen: Frühe Stollen → Tiefe Schächte (ab 40 m) → Kernzeit (nach dem ersten Kernbruch, Prestige). Ziel: ~5 h bis zum ersten Kernbruch, 10–30 h für die erste Version, langfristig 100+ h.
- Stil: Pixel-Art, cozy Lo-Fi, dunkle Lila-Palette mit Neon-Erzen und warmem Fackellicht (Vorbilder: Gnorp Apologue, Tower Wizard, All Hail the Orb, A Thousand Cloys, 10 Million Pixels).
- Plattform: Browser zuerst; Desktop-Version für Windows (Electron-Hülle um denselben Code, Ordner `desktop/`, siehe „Desktop-Version“).

## Rollen

- Die Person gibt nur Anweisungen und Feedback; sie programmiert und zeichnet nicht. Claude macht Code **und** Grafik.
- Sprache mit der Person: **Deutsch**, einfache Worte. Spieltexte ebenfalls Deutsch.
- Die Person spielt auf 2560×1440: Text und UI müssen dort groß genug sein.

## Iterationsablauf (endlos, bis die Person zufrieden ist)

1. **Vorschlag**: Der Projekt-Chat (Koordinator) schlägt vor, was diese Runde parallel verbessert oder ergänzt wird – immer mit ein paar Dauerthemen (siehe ROADMAP.md).
2. **Klärung** mit der Person, dann **parallele Threads je Bereich** (z. B. Grafik/Sprites, Upgrades/Worker, Balancing, Plinko, Packs, Dorf, Welt, UI/Technik). Jeder Thread bleibt in seinem Bereich und stimmt Überschneidungen per Nachricht ab. Sprites bestellt man beim Grafik-Thread mit exakten Namen.
3. **Ergebnis**: Nach der Runde ein Post, was sich geändert hat, Test-Link, und was als Nächstes kommen könnte.
4. **ROADMAP.md pflegen**: Jede Runde verschiebt Erledigtes und trägt neue Wünsche/Ideen ein.

Wenn ein Wechsel in ein neues Projekt sinnvoll wäre, schlägt Claude das vor.

## Git-Regeln

- `main` gehört der Person: **nie auf main pushen oder dorthin mergen**. Die Person merged develop → main selbst.
- Arbeit immer auf einem eigenen Branch, abgezweigt von `develop`; PR gegen `develop`.
- Claude darf eigene PRs selbst in `develop` mergen, wenn `npm run check` und `npm test` grün sind. Vorher `develop` in den Branch holen und Konflikte lösen.
- Keine Geheimnisse (Tokens, Passwörter) ins Repo.

## Changelog (Pflicht bei jedem Update)

- Jede Änderung, die der Spieler merkt, bekommt einen Changelog-Eintrag. Das Spiel zeigt nach einem Update automatisch „Was ist neu“ (einmal pro Version, Einstellungen → „Was ist neu?“ zeigt alles).
- **Jeder Thread schreibt seine eigene Datei** (keine Merge-Konflikte): `changelog/<version>/<thema>.md`, z. B. `changelog/0.5.0/ui.md`. Ordner = Version aus `package.json` (pro Runde hochzählen: Runde 5 = 0.5.0).
- Format: erste Zeile `# Kurzer Titel`, danach Stichpunkte `- Satz in einfachem Deutsch, was der Spieler merkt`. Keine Code-Namen, keine Dateipfade. Ein Test (`tests/changelog.test.ts`) prüft das Format.
- Der Ergebnis-Post einer Runde nimmt dieselben Punkte als Changelog für die Person.
- Code: `src/data/changelog.ts` (liest alle Dateien per `import.meta.glob`), `src/ui/changelog.ts` (Fenster, gesehene Version in `kb-seen-version`).

## Befehle

| Befehl | Wofür |
|---|---|
| `npm start` bzw. Doppelklick `Spiel-starten.bat` (Windows) / `spiel-starten.command` (Mac) | Installiert bei Bedarf und öffnet das Spiel im Browser |
| `npm run dev` | Entwicklungsserver (http://localhost:5173) |
| `npm run check` | TypeScript prüfen |
| `npm test` | Unit-Tests (vitest) |
| `npm run build` | Fertige Dateien nach `dist/` |
| `npm run bot -- --strat=klug --hours=10 --out=verlauf.txt` | **Text-Simulation**: ein Bot spielt das echte Spiel ohne Grafik ca. 30–100× so schnell und schreibt einen lesbaren Verlauf (`--detail` zeigt jeden Kauf und Tipp, `--stopkern` endet nach dem 1. Kernbruch) |
| `npm run bot:alle -- 10 2` | Alle 13 Spielweisen (klug, billig, zufall, geizig, faul, ahnungslos, nurkruemel, nurplinko, klicker, nopacks und die Sitzungs-Spieler pendler, oft, feierabend mit „davon aktiv“) parallel, Bericht nach `tools/bot-report.md`: Zeit bis 40 m / Kern / Kernbruch / 25–100 %, Stillstände, Bugs |
| `npm run turbo` | **Schnell-Check (Standard für Balancing-Tests)**: klug, billig, faul, oft × 2 Läufe bis zum 1. Kernbruch (höchstens 8 h), parallel ohne Optik in 0,2-s-Schritten. Kurzbericht nach `tools/turbo-report.md`: Zeit bis Level 3/5/8/10/15, 10–140 m, Kernbruch, **wann welche Freischaltung kommt**, Wände, Bugs. Optionen: `--strats=klug,faul --seeds=3 --hours=20 --weiter` (nach dem Kernbruch weiter), `--dt=0.0167` (genau wie das Spiel bei 60 Bildern/s, langsamer) |
| Test-Menü im Browser | Nur lokal (`npm start`/`npm run dev`) oder mit `?debug` hinter der Adresse; Taste **F9** blendet es aus/ein. Zeitraffer ×10/×60/×300/×1000 und Springen (+10 min, +1 h, bis 40 m, bis Kern, bis nach dem Kernbruch); „spielt selbst“ kauft dabei wie der Bot „klug“. Code: `src/ui/debug.ts` |
| `npx tsx tools/sim.ts [Stunden] [Check-Sekunden]` | ältere Balancing-Simulation (Diagnose: HITPROF, DIAG) |
| `python3 tools/make_sprites.py` | Alle Sprites neu erzeugen |
| `npm run build`, dann `cd desktop && npm install && npm start` | Desktop-Version lokal starten (Electron) |
| `cd desktop && npm run dist:win` | Windows-.exe bauen (auf Windows; sonst macht das die GitHub Action) |

Vor jedem PR: `npm run check && npm test`. Bei sichtbaren Änderungen kurz im Browser (Playwright) prüfen.

## Code-Struktur

- `src/ui/menu.ts` (+ `menu.css`): Hauptmenü vor dem Spielstart (Pixel-Szene, Weiterspielen/Neues Spiel mit Sicherung `kruemelbruch-backup`, Ruhmeshalle, Einstellungen, Was ist neu). `main.ts` wartet auf `showMainMenu()`.
- `src/main.ts`: Start, HUD, Einstellungen (inkl. vollständigem Reset), Eingabe, Speichern, Spielschleife.
- `src/state.ts`: Spielstand, Speichern/Laden (`localStorage`, Schlüssel `kruemelbruch-*` und `kb-*`), Offline-Fortschritt, `wipeAll()`.
- Spielstand übertragen (Website ↔ Desktop): `src/savefile.ts` (rein: Datei `.kruemel` mit Kopf, Code `KB1-…`, alte Base64-Codes, prüft Version: neuere `SAVE_VERSION` wird abgelehnt, ältere über `deserialize` migriert) und Fenster `src/ui/savexfer.ts` (Hauptmenü + Einstellungen; vor dem Überschreiben Rückfrage, alter Stand → `BACKUP_KEY`). **Neues Spielstand-Feld, das alte Stände nicht kennen = in `deserialize` absichern**; bei inkompatiblen Änderungen `SAVE_VERSION` hochzählen.
- `src/version.ts`: Versionsnummer (aus `package.json` + Build-Zeit, von `vite.config.ts` eingesetzt), Update-Hinweis über `version.json`, Cache-Schutz (`bust()` für Sprites, `_headers` für Cloudflare). Pro Runde die Version in `package.json` hochzählen (Runde 4 = 0.4.0, Runde 5 = 0.5.0).
- `src/music.ts`: prozedurale Lo-Fi-Musik (Abspielen, nahtlose Übergänge, Abwandlung je Durchgang, Stimmungs-Filter). Stücke und Auswahl in `src/data/music.ts` (Runde 10): **neues Stück = Eintrag in `TRACKS` mit `tags`** (Höhlen-Id, Biom-Id, Wetter, dorf/hoehle, tag/abend/nacht, tief). `world/ambience.ts` meldet den Ort per `setMusicMood`; passt das Stück lange nicht, kommt der Übergang früher. Gehörte Stücke `kb-music-heard`, Schalter „Musik folgt dem Ort“ `kb-music-follow`.
- `src/stats.ts`: alle Werte aus Upgrades/Karten zusammengerechnet.
- `src/world/`: `game.ts` (Krümel, Kamera inkl. Kino-Modus, Effekte), `field.ts` (Abbau-Feld), `plinko.ts`, `boardart.ts` (Aussehen des Nagelbretts: Rahmen, Trichter, Fächer; Kugel-Farben in `BALL_COLOR` in `plinko.ts`), `village.ts`, `scenery.ts` (12 Höhlen-Arten + 6 Kern-Schichten in `CAVES` nach Tiefe + 10 Seitenhöhlen in `SIDE_CAVES`, Kern-Gestein je Schicht `deepRock`, Parallaxe, Deko, Partikel, Glühwurm-See mit Spiegelung, Höhlen-Klang `caveMood` → `setCaveMood` in `sfx.ts`), `cavemix.ts` (welche Höhlen-Art wo: weiche, ausgefranste Übergänge und Seitenhöhlen-Taschen, rein und getestet; `CaveMap` je Feld in 4-px-Teilen, `game.scenery.caveCell(x, y)`), `wonders.ts` (seltene Wunder im Hintergrund, feste Plätze alle 24 m, Sheet `wonder`, entdeckt in `s.wonders`), `heroes.ts`, `aoe.ts`, `monsters.ts` (Monster, Jäger, Friedhof, Bosse, Nester in Höhlen, Klebefallen), `zoo.ts` (Tiergarten: Käfige im Untergrund, befreite Tiere im Dorf, Streicheln, Futter/Krippe, Tierbabys, Shiny-Tiere, Helfer-Tiere unterwegs), `expedition.ts` (Seitenstollen hinter Schluchten, Hängebrücken, Schatz-Scanner, Förderkorb; Zahlen in `data/expedition.ts`, Feld-Teil in `Field.wing`; Expedition 2 aus Runde 6 in `expedition2.ts` als `game.expedition.plus`: Basislager `toCamp`/`wakeCamp` mit `k.house = CAMP_HOUSE`, Seilbahn, Ziele `wing.goal`, Tiefen-Scanner, Taschen `wing.pockets` (gesperrt über `Field.pocketLock`), Erzeugung in `expgen.ts`, Karte in `ui/expmap.ts`, Ziel-Sammlung `s.expLog` bleibt für immer), `rewards.ts` (XP-Kugeln, Spieler- und Krümel-Level, Teamwork, Powerups, Meilensteine, Loot-Anzeige), `layout.ts`, `glow.ts`, `sky.ts` (Dorf-Himmel: Tag/Nacht, Sterne, Mond, Sonne, Wolken), `ambience.ts` (Runde 9, `game.ambience`: Licht-Ebene `#glowlayer` über der Dunkelheit, Farbstimmung je Zone/Tageszeit, Lichtstrahlen, Tiefen-Schilder, Rastplätze, Mischung der Umgebungs-Geräusche aus `src/ambsound.ts` mit eigenem Regler `kb-vol-amb`; neue Lichtquelle mit Farbe = in `renderLight` ergänzen), `fx.ts` (Regler „Effekte“ Wenig/Normal/Viel: Stärke von Leuchten, Partikeln, Bildwackeln in `FX`; gespeichert als `kb-fx`).
- Block-Arten (Runde 5): `src/data/blocks.ts` (Zahlen: zähe Blöcke `zaeh`/`urgestein` mit `reachDiv`, damit Krümel dranbleiben; gesperrte `eisen`/`panzer`/`glut` brauchen Werkzeug-Upgrades `tool_*`; `tresor` braucht einen Schlüssel `s.gamble.keys` aus dem Glücksautomaten), `src/world/blocks.ts` (`game.blocks`: Sperren synchronisieren, Erst-Fund-Hinweis, Werkzeug-Fieber, Glücksader, Zeichnen, Sprite-Sheet `block_kind`). Feld-Teil: `Field.kindOf/isLocked/effHp/setOpenKinds/paintLucky`. Gesperrte Blöcke zählen nicht für „Ebene geschafft“ und `fixReach` behandelt sie wie Fels (kein Hardstuck).
- Natürlicher Zufall im Feld: Sonderblöcke in Nestern (`placeSpecials`/`growNest`), Erz-Provinzen mit Adern/Nestern/Schichten (`paintVeins`), welliger Gesteins-Übergang nur als Optik (`Field.rock`, `rockWobble`, Saat `seed` im Spielstand).
- Meldungen: `game.banner = {…}` oder `game.rewards.toast({…})` landen beide in der Meldungs-Spur rechts oben (`#lane`, `src/ui/rewards.ts`: stapelt, zählt gleiche, Warteschlange). Großer Schriftzug nur für den Zonen-Wechsel: `game.splash`. Schwebe-Texte: `game.float(…)` für Text, `game.floatNum(…)` für Zahlen (werden gebündelt); Farben aus `FC` in `src/world/fc.ts` (feste Farbe je Art).
- `src/data/`: Zahlen und Inhalte (Upgrades, Karten, Packs, Sets, Fundstücke, Plinko, Dorf, Monster/Friedhof, Fortschritt/Phasen). Balancing-Zahlen stehen hier.
- `src/ui/`: Upgrade-Leiste (`upgrades.ts`, Reiter Krümel / Spezial / Feld / Bauen / Kampf / Dorf / Plinko in `TABS`; ein Reiter erscheint erst, wenn er etwas zeigt; neue Upgrade-Gruppe = in `TABS` einem Reiter zuordnen und in `CATS` Name/Icon geben, sonst landet sie unter „Feld“), Krümel-Status (`status.ts`), Packs-Szene, Schätze, Fortschritt, Anzeige-Einstellungen, Erfolge & Gem-Laden (`achievements.ts` + `achievements.css`).
- Erfolge: `src/data/achievements.ts` (neuer Erfolg = Eintrag in `ACHIEVEMENTS`, Stufen-Reihen per `series()`), Gem-Laden: `src/data/cosmetics.ts` (Skins, UI-Themes, Titel). `s.ach`, `s.gems`, `s.look` bleiben für immer (auch über Kernbruch).
- `src/data/unlocks.ts`: Freischalten Stück für Stück (`s.unlocked`, Reihenfolge in `UNLOCKS`, Upgrade-Gruppen hinter Freischaltungen in `GROUP_UNLOCK`; neue Freischaltung = Eintrag in `UNLOCKS` und `UNLOCK_VERSION` hochzählen, dann bekommen alte Spielstände sie still). Runde 5: Start ohne Krümel/Haus/Bewohner mit `START_ORE` (`data/progress.ts`), Klick markiert nur noch (keine Klick-Upgrades), erstes Monster gibt ein Pack mit sicherem Jäger (`s.packPromise`) und Reset ohne Frust: Lauf-Automatiken (eine neue je Kernbruch, abschaltbar in `s.autoOff`), Erinnerung (`s.kern.mem`, alte Stufen kosten ein Viertel), Rückenwind (Laufstart ×3 bis halbe Rekordtiefe). HUD-Teil: `src/ui/unlocks.ts`.
- Laden Stück für Stück (Runde 6): `src/data/shop.ts` (`SHOP_LEVEL` = ab welchem Spieler-Level ein Upgrade im Laden steht, `SHOP_TIERS` = Ausbau-Stufen: Höchststufe wächst mit dem Level; volle Stufe verschwindet aus dem Laden und kommt als „Stufe II“ wieder). **Neues Upgrade = Eintrag in `SHOP_LEVEL`**, sonst steht es ab Level 1 im Laden. Spieler-XP gibt es ab Spielstart; Level-Ups vor der Pack-Freischaltung melden „Neu im Laden“ (`src/data/shopnews.ts`). Dorf ab `DORF_LEVEL`/`DORF_KRUMEL`, Erfolge ab `ERFOLGE_DEPTH` (`data/unlocks.ts`). Krümel-Fokus (gleiches Erz, angefangene Blöcke, kein Gedränge): `focusScore` in `world/game.ts`. Willkommens-Kugelregen nach Abwesenheit: `RAIN_*` in `state.ts`, `game.rainBalls`.
- Vorfreude (Runde 7): Vorschau-Kasten unter dem Ziel (`ui/preview.ts`, Inhalt aus `data/preview.ts`: `nextLevelPreview`, `unlockSoon`; **neue Freischaltung = auch eine Zeile in `UNLOCK_NEED`**). Belohnungs-Momente nur Optik in `ui/juice.ts` (Feuerwerk, Zähler-Pop, Kauf-Funken; Anlässe über `game.rewards.onCelebrate`). „NEU“/„NEUE STUFE“ in der Upgrade-Leiste über `kb-shop-seen`.
- Sammeln (Runde 7): Karten-Fusion `src/data/fusion.ts` (`s.fused`, Sterne, Glanz-Bonus; Kopien/Level bleiben) + `src/ui/fusion.ts` (Bühne, Knöpfe im Album), Erz-Album (`STICKERS`/`albumTotal` in `data/zones.ts`, Riesenbrocken `s.zoneGiga`), HUD-Knopf „Album“ und Erfolgs-Vitrine in `src/ui/collect.ts` + `collect.css` (Vitrine = Reiter im Erfolge-Fenster). `s.fused` und `s.zoneGiga` bleiben für immer.
- Packs (Runde 10): Glückszähler `s.packPity` (`PITY_EPIC`/`PITY_LEG`, `applyPity`), Sammel-Geschenke je n-tem Pack (`PACK_GIFTS`, `giftFor`), Regenbogen-Pack `regen` (Optik = Holo-Sprite mit Farbwechsel), Set-Feier (`PackResult.sets`, `celebrateSets`), Farb-Aufstieg beim Aufdecken in `dealCards`. Zahlen in `src/data/packs.ts`, Bühne in `src/ui/packs.ts`.
- Dorfleben (Runde 6): `src/data/villagelife.ts` (Jobs `JOBS`, Dorffeste `FESTS`, Anlaufstellen `SPOTS`), `src/world/villagelife.ts` (`village.life`: Jobs vergeben und ablaufen lassen, nachts heim + Nachtwächter, Feste mit Feuerwerk; Fest-Schub über `village.speedMult/dmgMult/oreBoost`), Info-Blase beim Klick auf ein Gebäude `src/ui/buildinginfo.ts` (Inhalt aus `village.info(p)`; neues Gebäude mit Zeitgeber = dort einen Countdown ergänzen).
- Dorf Runde 10: Haus-Stil per Klick (`s.home.styles`, `village.styleOf/setStyle`), Biom-Wahl am Wegweiser (`s.home.biome`, `biomeChoices` in `data/surface.ts`), Ausbaustufen am Haus (`HOUSE_TIERS`, `drawTier`), Gewächshaus/Wunschbrunnen/Rathaus in `data/village.ts`. **Info-Blase mit Knöpfen**: `village.info(p)` gibt `buttons` zurück. Neues Gebäude = `VILLAGE_UPGRADES` + `BUILDINGS` + `SLOTS` + `BUILD_REQ` + `SHOP_LEVEL` + Zeichnung (`drawFallback` oder Sprite `env/<id>`).
- Rückblick & Ruhmeshalle (Runde 8): `src/data/recap.ts` (Lauf-Schnappschuss, `noteMoment` für beste Momente – neue Highlights dort melden, Rekorde, Chronik), `src/data/fame.ts` + `src/data/names.ts` (Ruhmeshalle, Krümel-Namen), Fenster `src/ui/recap.ts`, `src/ui/fame.ts`. Runde 9: Halle wächst im Dorf (`hallParts` in `world/village.ts`, Stufen `HALL_STAGES`), Lebenslauf/Umbenennen im Eintrag (`nick`, `log`, `fameDig`); **Krümel-Namen immer über `displayName(s, kind, slot)` bzw. `game.nameOf(k)`**, nie direkt `krumelName` (sonst fehlt der eigene Name). Vorbilder-Bonus `fameDmg` ist gedeckelt (max +10 %). Automatik-Stufen in `src/data/unlocks.ts` (`autoLevel`, `autoDiscount`, alles gedeckelt). Runde 9: Automatik auch im Laden (Reiter „Automatik“, `src/data/autoshop.ts`): Schalter 0/1 je Automatik (`autoOf`, kommt über `SHOP_LEVEL`), Ausbau-Upgrades in Gruppe `Automatik-Ausbau`; dauerhafte (Kernbruch) vs. in diesem Lauf gekaufte: `autoPermanent`/`autoBought`/`automationsActive`. Neue Automatik = Eintrag in `AUTOMATIONS` + Schalter in `AUTO_UPGRADES` + `SHOP_LEVEL`.
- Höhlen-Geschichten & Wetter (Runde 8): Zahlen/Texte `src/data/stories.ts` (`STORIES` = Ereignis-Ketten, `WEATHER`), Welt `src/world/stories.ts` (`game.stories`: beobachtet `zones.active`, startet Folge-Ereignisse, Truhe am Ende; solange `busy`, wartet der normale Ereignis-Zeitgeber) und `src/world/weather.ts` (`game.weather`: Wetter über dem Dorf, Wirkung über `oreMult`/`dmgMult`/`eventMult`, Sternenstaub zum Anklicken). Wirkungen leicht und zeitlich begrenzt halten. Test im Browser: `game.stories.begin('quelle')`, `game.weather.set('regen')`. Wind (`weather.wind`), Sturm, Gewitter (Blitz-Erz, Donner `thunder()` in `ambsound.ts`). Bewegung im Dorf (Rauch, Funken, Blätter, Vögel, Fähnchen, Schnee auf Dächern, Pfützen, Schirme) nur Optik in `src/world/villagefx.ts` (`game.villageFx`).
- Oberwelt (Runde 10): `src/data/surface.ts` (Stufen `SURFACE_STAGES` nach Rekordtiefe, Biome `SURFACE_BIOMES` je Kernbruch, nur Optik) und `src/world/surface.ts` (`game.surface`: Berge/ferne Siedlung/Bodendeko/Polarlicht/Laternen/Ballon; Runde 10: Tiere je Biom `BIOME_ANIMALS`, Burg/Zeppelin/Sternwarte ab Stufe 6-8). Neue Oberwelt-Deko an eine Stufe hängen (`PART_STAGE`), damit das Early schlicht bleibt. Sprites `tools/sprites_oberwelt.py`. Testen: `?oberwelt=N&biom=N`.
- Kuriositäten (Easter Eggs, Dauerthema): `src/data/curios.ts` (Liste `CURIOS`, Fundorte dig/level/kern/ambient/sky/plinko, Fortsetzungen über `after` + `curioReady`, Seltenheit `CURIO_GAP`/`CURIO_FIELD_CHANCE`, Bonus gedeckelt), `src/world/curios.ts` (`game.curios`), Kabinett `src/ui/curios.ts` im Erz-Album, Sprites `tools/sprites_round12.py` (Sheet `curio`). Nur Parodie mit eigenen Sprites/Texten, selten, eher Mid/Late, im Changelog nie spoilern. Liste umgesetzt/Ideen in ROADMAP.md.
- `tests/`: vitest-Tests; `tools/`: Sprite-Generator, Vorschau-Galerien, Simulation, Start-Skript.

## Grafik-Pipeline

- Sprites werden per Python erzeugt: `tools/make_sprites.py` (ruft `sprites_round1.py`, `sprites_round2.py` … auf). Neue Runde = neue Datei `tools/sprites_roundN.py`. Achtung: Datei-Nummer ≠ Spiel-Runde (`sprites_round9.py` = Runde 7, `sprites_round10.py` = Runde 8). Deko (`cave_deco`) mit `fps: 0` sind Varianten, die das Spiel fest per Hash wählt. Liste aller Sheets je Runde: `assets/README.md`.
- Bild-Varianten: Animationen mit `fps: 0` sind Varianten, das Spiel wählt pro Block fest zufällig eine (block, zone_ore, block_kind, chasm). Gem-Skins: Sheet `<art-sheet>_skin_<id>` (z. B. `krumel_skin_gold`, `krumel_bohrer_skin_gold`) ersetzt bei jeder Krümel-Art die Einfärbung. Sheets mit `"lazy": true` in sprites.json (Skins der anderen Arten, `M.LAZY` im Generator) lädt das Spiel erst bei Bedarf über `ensureSheet()` in `src/assets.ts`. Ein Sheet hat immer nur eine Framegröße; kleinere Teile sitzen mittig im Frame.
- Ausgabe: `assets/sprites/*.png` (waagerechte Frame-Streifen) + `assets/sprites.json` (frameW, frameH, animations). `loadAssets` lädt jedes Sheet aus sprites.json automatisch; fehlt ein Sprite, zeichnet das Spiel einen Platzhalter. Übersicht: `assets/README.md`.
- Dorf-Polish (Runde 11, `tools/sprites_round14.py`): detailreiche Gebäude im Sheet `env_detail` (48×40, `drawProp` in `world/village.ts` nimmt sie vor `env`; Schornstein-Lage `DETAIL_CHIMNEY` → `village.chimney(p)`), kleine Deko `env_small` (24×32: lamp, bench, sign, fence, barrel, crate), Wohnhäuser `house_parts2` (32×16, gleiche Namen wie `house_parts`, `drawHouse` nimmt es zuerst). Die alten `env`-Fassungen bleiben als Rückfall im Sheet.
- Lesbarkeit (Runde 11): kleinste UI-Schrift 12 px (× UI-Faktor), Nebentext-Farbe `--dim` heller (auch in den Themes in `data/cosmetics.ts`), Schrift in der Spielwelt mit Umriss über `outlined()` aus `src/world/label.ts`.
- Pixel-Regeln: ganzzahlig skalieren, `imageSmoothingEnabled = false`, keine runden Ecken in der UI (`--notch`, `.px-box`).

## Balancing-Regeln

- Neue unbegrenzte Multiplikatoren: ln(Effekt)/ln(Kostenwachstum) ≤ 0,1, Summe aller < ~0,6 (ein Test erzwingt das).
- Bonus-Erz (Zinsen, Automat) mit `addOre(..., true)`, zählt nicht in `oreRate`.
- Neue Arbeiter: Schaden als `st.dmg × N`, keine eigene DPS.
- Nach größeren Änderungen den Bot laufen lassen (`npm run bot:alle`). Zahlen-Fragen an den Balancing-Thread.
- Spielfortschritt („100 %“): `src/data/completion.ts`. Neuer Spielbereich = neuer Teil in `COMPLETION_PARTS`.
- Glück (Runde 7): Rubbellose und Doppelt oder nichts. Regeln und Zahlen `src/data/luck.ts` (Gewinn-Tabelle `TICKET_PRIZES`, `MAX_TICKETS`, Los-Fach-Pause `losCooldown`, `DON_CHANCE` = fair 0,5), Welt `src/world/luck.ts` (`game.luck`: Lose, Angebot `offer`, Fieber-Topf `feverCut`), Fenster `src/ui/luck.ts`. Doppelt oder nichts nur für zählbare Gewinne (`Payout`), immer Erwartungswert 1, und wer nicht antwortet, behält den Gewinn.
- Runde 8: Lauf-Herausforderungen (`src/data/challenges.ts`) machen einen Lauf nur schwerer, Belohnung je Regel und Stufe nur einmal (`s.chal.best`). Neue Regel = Eintrag in `CHALLENGES` (Felder `lockGroups`, `krumelCap`, `dmgMult`, `oreMult`, `noAuto`; Wirkung in `stats.ts`, `groupUnlocked`, `hardMax`, `automationOn`). Tagesaufgaben (`src/data/daily.ts`): höchstens 3 + Truhe pro Tag, Erz als Sekunden-Einkommen, keine Serien/Strafen. Fenster und HUD: `src/ui/daily.ts`.
- Nie festhängen: Kugel-Quelle (`springEvery`/`springValue` in `data/plinko.ts`, schneller bei Stillstand), Tipp „Warum geht's nicht weiter?“ (`data/hints.ts`, Anzeige `ui/hint.ts`), Berater für das beste Upgrade (`data/advisor.ts`, auch vom Bot genutzt).
- Turbo-Sim (Runde 8): Der Bot läuft ohne Optik (`game.headless`: keine Partikel, Schwebe-Texte, Kamera, Stimmen; `--optik` schaltet sie wieder an) und mit wählbarer Schrittweite `--dt` (Standard 1/30 s, `npm run turbo` 0,2 s). Damit grobe Schritte dasselbe Spiel ergeben, rechnet `game.update` bei `dt > 1/40` Kugeln in 1/30-s-Teilschritten, Laufen in 1/60-s-Teilen, mehrere Bisse pro Schritt mit Rest, und die Wegsuche bekommt pro Sekunde so viel Budget wie bei 60 Bildern/s. **Neue Zeitgeber in `update(dt)` so schreiben, dass auch dt = 0,2 s stimmt** (Rest mitnehmen statt auf 0 setzen, oder in Teilschritten). Abgleich (je 4 Läufe „klug“): echtes Spiel (60 Bilder/s) 40 m nach ~30 min, Kernbruch ~2,2 h; Turbo ~34 min / ~2,5 h; alter Bot (1/30 s) lag ~30 % langsamer (40 min / 2,9 h).
- Bot-Umgebung: `STEP`, `OVERCAP`, `HPZ=1.14,1.16,…` (Härte je Zone), `NOSPRING=1`, `DIAG=1` (Werte je Ebene), `DIAG=2` (jede Minute, inkl. Schaden-Faktoren `dmgParts`), `PACKSRC=1` (woher Packs und Splitter kommen).
- Spielzeit-Modell (Person, Runde 5): ca. 12 h Gesamtzeit, davon nur 1–6 h aktiv, Rest idle. Weggehen wird belohnt. Wände ja, aber nie hart: über der Tiefen-Grenze (`levelCost`) kostet die erste Stufe ×`OVERCAP`, jede weitere zusätzlich ×Wachstum².
- Erz-Dämpfer: `ORE_EXP` (0,7) in `src/stats.ts` – Wert × Erz × Fächer wirken zusammen nur hoch 0,7 (die Effekt-Texte zeigen die rohen Werte). Kern-Tiefe steigt je Kernbruch um `KERN_STEP` (10 m), immer `kernDepth(s)` statt `KERN_DEPTH` benutzen.
- Endgame (Runde 9): Tiefer Kern (Kern-Upgrades mit `needKern`/`needUp`, immer mit `max`; prüfen mit `kernUpOpen`), Tiefbrett (`src/world/deepboard.ts`, Zahlen in `src/data/endgame.ts`, Gewinne über `game.capPlinko`, Münzen/Lose mit Pause), vierte Walze (`prizeFor4`), Meister-Siegel (`SEALS`, Bonus nur auf Kernsplitter: `sealKernMult`). Neue Endgame-Ziele = Eintrag in `SEALS`; Endgame-Stand in `s.meister` (`meister(s)` legt ihn an).
- Plinko-Spaß (Runde 10): `src/data/plinkofun.ts` (Zahlen, Schatz-Tabelle `TREASURE`, Überraschungen `BIN_EVENTS`) und `src/world/plinkofun.ts` (`game.px.fun`: Sternen-Nägel Typ 7, Blitz-Nägel Typ 8, Schatz-/Kometen-Kugeln, Goldfach/?-Fach/Ballon/Kugelschauer, Serien). Seltenheit über Deckel, nicht über Kugel-Menge: ein Sterntreffer je Aufgang, Kugel-Schätze zahlen in Kugelwerten (`TREASURE_ORE_BALLS`), Serien mit Pause. Test im Browser: `game.px.fun.startEvent('balloon')`.
- Größter Hebel gegen Explosionen: Erz darf nie im Überfluss sein. Neue Erz-Multiplikatoren sparsam, Gewinne mit festem Pack-Anteil (z. B. Glücksautomat) wachsen langsamer als der Pack-Preis (`slotShards`).

## Testen und Website

- Lokal: siehe Befehle oben, ein Doppelklick reicht.
- **Website (Haupt-Testlink):** https://kruemelbruch.nemo-adhd-helper.workers.dev/ – Cloudflare Workers Builds baut automatisch bei jedem Merge in `develop` (Worker-Name `kruemelbruch`, muss zu `wrangler.jsonc` passen).
- Zusätzlicher Test-Link (Claude-Artifact, privat): https://claude.ai/artifact/9PKG39HHiM7LHy4TWhVtXZ – nach jeder Runde mit dem Build von `develop` aktualisieren.

## Desktop-Version (Windows)

- **Electron** statt Tauri: gleiches Chromium wie im Test-Browser (Canvas, WebAudio, Pixel-Schrift verhalten sich überall gleich), kein Rust-Toolchain nötig, Build per GitHub Action auf `windows-latest`. Nachteil: größere Datei (~80 MB), egal für ein Spiel.
- Code: `desktop/main.cjs` (Fenster, Tasten, eigenes Protokoll), `desktop/prepare.mjs` (kopiert `dist/` nach `desktop/app/` und übernimmt die Version aus `package.json`), `desktop/package.json` (electron-builder: portable .exe + Setup.exe), Symbol `desktop/build/icon.png` (`python3 desktop/make_icon.py`).
- **Spiel-Code bleibt unverändert**: Die Hülle lädt das fertige `dist/` über `app://kruemel/`. Feste Herkunft = `localStorage` (Spielstand) liegt dauerhaft in `%APPDATA%\Krümelbruch` und bleibt bei Updates und Neuinstallation erhalten. Nur eine Instanz gleichzeitig (sonst überschreiben sich Spielstände).
- Tasten: **F11** oder **Alt+Enter** = Vollbild/Fenster (Erststart im Vollbild, danach wie zuletzt; Fenstergröße in `fenster.json`), **F12** = Entwicklerwerkzeuge. Der Vollbild-Knopf im Spiel funktioniert ebenfalls.
- Build: `.github/workflows/desktop.yml`. Jeder Push auf `develop` ersetzt das Vorab-Release **`desktop-develop`** (fester Link: https://github.com/SGNemo/game.exe/releases/tag/desktop-develop). Tag `v*` = richtiges Release. Von Hand: Actions → „Desktop-Version (Windows)“ → Run workflow. Die .exe ist nicht signiert: Windows SmartScreen fragt beim ersten Start („Weitere Informationen“ → „Trotzdem ausführen“).
- Ideen: Auto-Update (electron-updater über GitHub Releases), Steam-Version (Steamworks, Erfolge), Mac/Linux-Build. Spielstand umziehen: Hauptmenü → „Spielstand übertragen“ (Datei oder Code).

## Spieler-Wünsche, die immer gelten

- So wenig wie nötig tun müssen; alles läuft automatisch.
- Kino-Modus (Kamera folgt Krümeln) nur bei echter Abwesenheit; jede Eingabe beendet ihn. Offene Menüs/Pack-Szene und selbst eingeworfene Kugeln, die noch rollen, zählen als aktiv.
- Unfertiges kommt eher nach hinten im Spiel (Runde 5). Keine WIP-Liste mehr in der Upgrade-Leiste; nur wo es wirklich hilft, darf etwas als „(WIP)“ sichtbar sein.
- Sounds: nah = Krümel-Töne (nur einige), fern = ruhige Lo-Fi-Musik.
- Soundeffekte sind immer leiser als die Musik: alle Effekte laufen über `sfxBus` in `src/sfx.ts` (Regler „Effekte“, `kb-vol-sfx`), die Musik über `musicBus` (Regler „Musik“, `kb-vol-music`). Neue Sounds nie direkt an `master` hängen.
- Solange ein Pack offen ist, zeigt das Spiel keine Meldungen; sie warten und kommen danach (`packOpen()` in `src/ui/rewards.ts`).
- UI-Ordnung: links oben Ressourcen/Knöpfe/Ziel, rechts oben eine Knopfreihe (Ansicht, Vollbild, Einstellungen, Leiste), rechts unten am Spielfeld Zoom/Markieren (`#camctl`), Meldungen rechts oben darunter. Neue Knöpfe dort einsortieren, nicht frei über das Bild verteilen.
- Kamera: `bounds()` ist die Spielwelt (mit extra Himmel `CAM_SKY`), `looseBounds()` der freie Rand, in dem die Kamera nicht zurückfedert; Zoom geht bis `ZOOM_MIN` raus.
