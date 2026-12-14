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
| krumel.png, krumel_<art>.png | 16×16 | idle, walk, hop, mine, cheer, fall, sleep, look, tired, rest (Arten: bohrer, saeger, sprenger, blitzer, hammer) |
| krumel_shiny.png, krumel_<art>_shiny.png | 16×16 | wie oben, Perlmutt-Teig mit Glitzer |
| block.png | 16×16 | Schichten grass, dirt, loam, stone, hardstone, obsidian, magma (je 3 Varianten, fps 0 = zufällig wählen); Erze coal, copper, iron, crystal, gold, emerald, stardust, shard jeweils mit _poor und _rich; core, bomb, laser, coin, treasure, ultra |
| block_giga.png | 32×32 | stone, hardstone, obsidian, coal, copper, iron, crystal, gold, emerald, stardust, shard |
| env.png | 32×32 | house_a, house_b, house_c, tree, tree_round, tree_blossom, lamp, well, fence, sign, bench, smoke, tavern, smithy, stall, campfire (4 Frames, 9 fps), shaft (Schacht-Eingang mit Förderturm), barrel, crate (unten bündig) |
| village.png | 320×96 | day (kachelbarer Hintergrund: Berge, Hügel, ferne Lichter) |
| block_crack.png / block_giga_crack.png | 16×16 / 32×32 | crack (4 Stufen, Overlay) |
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

Die Grafik wird per Skript erzeugt: `python3 tools/make_sprites.py`
(braucht Pillow). Die animierte Stilprobe baut `python3 tools/build_preview.py`
nach `preview/index.html`.

Arbeiter-Arten mit Seltenheit und Fähigkeit stehen in `sprites.json` unter `workers`.
Alle Krümel schauen nach rechts; für Laufen nach links horizontal spiegeln.
