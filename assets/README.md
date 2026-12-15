# Grafik (Pixel-Art)

Alle Sprites sind 1:1-Pixel-PNGs mit Transparenz. Im Spiel ganzzahlig skalieren
(Vorschlag 4x) und mit `imageSmoothingEnabled = false` zeichnen.

- `sprites/*.png`: Spritesheets als waagerechte Streifen gleich großer Frames.
- `sprites.json`: pro Sheet `frameW`, `frameH`, `frames` und `animations`
  (Name -> `frames` + `fps`). Einzelne Varianten (z. B. Blocksorten) sind
  Animationen mit einem Frame.
- `palette.json`: alle Farben als Hex.

| Datei | Frame | Animationen / Varianten |
|---|---|---|
| krumel.png, krumel_<art>.png | 16×16 | idle, walk, hop, mine, cheer, fall, sleep, look, tired, rest, place (Fackel aufstellen); Varianten idle_2/_3, walk_2/_3, mine_2/_3, cheer_2/_3, sleep_2, tired_2 (pro Krümel und Aktion zufällig wählen). Arten: bohrer, saeger, sprenger, blitzer, hammer, maulwurf, fackler, sammler |
| krumel_shiny.png, krumel_<art>_shiny.png | 16×16 | wie oben, Perlmutt-Teig mit Glitzer |
| block.png | 16×16 | Schichten grass, dirt, loam, stone, hardstone, obsidian, magma (je 6 Varianten, fps 0 = zufällig wählen); Erze coal, copper, iron, crystal, gold, emerald, stardust, shard jeweils mit _poor und _rich; core, bomb, laser, coin, treasure, ultra |
| block_giga.png | 32×32 | stone, hardstone, obsidian, coal, copper, iron, crystal, gold, emerald, stardust, shard |
| env.png | 32×32 | house_a, house_b, house_c, tree, tree_round, tree_blossom, lamp, well, fence, sign, bench, smoke, tavern, smithy, stall, campfire (4 Frames, 9 fps), shaft (Schacht-Eingang mit Förderturm), barrel, crate, house_a_dark/house_b_dark/house_c_dark (niemand drin), plot (Baufeld) (unten bündig) |
| village.png | 320×96 | day (kachelbarer Hintergrund: Berge, Hügel, ferne Lichter) |
| block_crack.png / block_giga_crack.png | 16×16 / 32×32 | crack (4 Stufen, Overlay) |
| mountains.png | 480×128 | far (Gipfel mit Schnee), near (Waldhügel mit Lichtern); kachelbar, unten bündig, für Parallaxe |
| cave_wall.png | 16×16 | dirt, loam, stone, hardstone, obsidian, magma (je 3 Varianten, fps 0): dunkle Rückwand in ausgegrabenen Stellen |
| cave_deco.png | 16×16 | roots, mushroom, crystal_small, bones, cobweb, puddle, beam, pickaxe: Deko auf der Rückwand (Pilze, Kristalle, Pfütze leuchten im Code) |
| shaft_wall.png | 16×16 | wood (3 Varianten, fps 0), ladder, post, beam, bedrock (2 Varianten, fps 0, unabbaubarer Fels unterm Dorf) |
| zzz.png | 12×12 | float: über einem Haus, in dem jemand schläft |
| block_lock.png | 16×16 | deny (3 Frames, 10 fps): Overlay, wenn ein Block für die Arbeiter noch zu hart ist (rot blinken + Schloss); dazu im Code ein roter Glow |
| ball.png | 8×8 | wie block |
| peg.png | 6×6 | normal, lit, bonus, bonus_lit |
| ore.png | 8×8 | stone, coal, copper, iron, crystal, gold, emerald, stardust, shard, coin, relic, ultra |
| relic.png | 16×16 | chest, fossil, gear (je 2 Frames, leuchtend) |
| ultra.png | 14×14 | shine (4 Frames, leuchtend) |
| explosion.png | 24×24 | boom (6 Frames) |
| laser_beam.png | 16×8 | beam (kachelbar, 3 Frames) |
| torch.png | 8×16 | burn |
| rays.png | 48×48 | spin (Lichtstrahlen fürs Pack) |
| pack.png | 32×44 | closed, shine, tear, open, opening |
| card_frame.png / card_back.png | 40×56 | common, rare, epic, legendary / back |
| krumel_geist/_frost/_trommler/_glueck/_wirbel/_schatz (+ _shiny) | 16×16 | wie krumel, dazu je eine Extra-Animation: phase, cast, drum, jackpot, spin, sniff |
| fx_frost.png | 16×16 | ice (Eis-Overlay auf einem Block) |
| peg.png (Runde 1) | 6×6 | zusätzlich gold, split, bumper, lucky, portal (4 Frames), multi, je mit _lit |
| ball.png (Runde 1) | 8×8 | zusätzlich giant, rainbow (6 Frames), lucky |
| slot_machine.png | 64×48 | idle, spin, win; Symbolfenster mittig bei x = 15 / 29 / 43, y = 21 (vom Frame-Ursprung oben links) |
| slot_symbols.png | 12×12 | ore, shard, ball, clover, star, seven |
| bin_fire.png / bin_jackpot.png | 16×16 | burn / glow |
| env.png (Runde 1) | 32×32 | library, storehouse, bakery, windmill (+ windmill_blades, 4 Frames, an dieselbe Stelle), bank, cardshop, observatory, belltower (+ belltower_ring, 4 Frames), steam; alle Gebäude auch _dark |
| env_tall.png | 32×48 | house_a_2 … house_c_3 (Ausbaustufen 2 und 3, Fachwerk), je _dark; unten bündig |
| villager.png | 12×12 | idle, walk, idle_b, walk_b, idle_c, walk_c |
| firefly.png | 4×4 | glow |
| ore.png (Runde 1) | 8×8 | zusätzlich bread |
| pack.png (Runde 1) | 32×44 | alle Animationen auch als _gold, _holo, _moon (Pack-Sorten) |
| card_holo.png | 40×56 | holo (6 Frames, Regenbogen-Folie als Overlay) |
| sparkle.png | 8×8 | twinkle (6 Frames), star |
| cave_deco.png (Runde 1) | 16×16 | zusätzlich lantern, gems_teal, gems_pink, stalactite, vine, minecart, rails, skull, glowworms, fossil_shell, crystal_big, barrel_old, mushroom_big, candle, web_spider, gold_vein |
| flora.png | 16×16 | tuft, tuft_tall, flower_pink, flower_gold, flower_blue, rock, bush, shroom_red, reeds, clover_patch (Oberfläche, unten bündig) |

Jedes Sheet aus `sprites.json` lädt das Spiel automatisch (`hasSheet` / `hasAnim` prüfen).
Neue Sprites der Iterationsrunde 1 stehen in `tools/sprites_round1.py`.

Die Grafik wird per Skript erzeugt: `python3 tools/make_sprites.py`
(braucht Pillow). Die animierte Stilprobe baut `python3 tools/build_preview.py`
nach `preview/index.html`.

Arbeiter-Arten mit Seltenheit und Fähigkeit stehen in `sprites.json` unter `workers`.
Alle Krümel schauen nach rechts; für Laufen nach links horizontal spiegeln.
