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
| krumel.png, krumel_<art>.png | 16×16 | idle, walk, hop, mine, cheer, fall, sleep, look (15 Frames; Arten: bohrer, saeger, sprenger, blitzer, hammer) |
| krumel_shiny.png, krumel_<art>_shiny.png | 16×16 | wie oben, Perlmutt-Teig mit Glitzer |
| block.png | 16×16 | stone, copper, crystal, stardust, core, gold, bomb, shard, hardstone, obsidian, treasure, ultra |
| block_crack.png | 16×16 | crack (3 Stufen, Overlay) |
| ball.png | 8×8 | wie block |
| peg.png | 6×6 | normal, lit, bonus, bonus_lit |
| ore.png | 8×8 | stone, copper, crystal, stardust, shard, relic, ultra |
| relic.png | 12×12 | chest, fossil, gear (Fundstücke) |
| ultra.png | 10×10 | shine (Ultra-Punkt, 4 Frames) |
| explosion.png | 24×24 | boom (6 Frames) |
| pack.png | 32×44 | closed, tear, open, opening |
| card_frame.png | 40×56 | common, rare, epic, legendary |

Die Grafik wird per Skript erzeugt: `python3 tools/make_sprites.py`
(braucht Pillow). Die animierte Stilprobe baut `python3 tools/build_preview.py`
nach `preview/index.html`.

Arbeiter-Arten mit Seltenheit und Fähigkeit stehen in `sprites.json` unter `workers`.
Alle Krümel schauen nach rechts; für Laufen nach links horizontal spiegeln.
