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

## Iterationsrunde 2 (`tools/sprites_round2.py`)

| Datei | Frame | Animationen / Varianten |
|---|---|---|
| krumel_riese (+_shiny) | 24×24 | Standard-Set (idle, walk, hop, mine, cheer, fall, sleep, look, tired, rest, climb, sit, stretch) + mine_2; Grubenhelm, Holzhammer über Kopf |
| krumel_flitzer (+_shiny) | 16×16 | Standard-Set + run (Staubwölkchen, Stirnband) |
| krumel_knirps (+_shiny) | 16×16 | Standard-Set + tease (Zunge raus); Körper ca. 8×7 px |
| krumel_dicker (+_shiny) | 20×16 | Standard-Set + belly; mine = Sprung + Bauchplatscher |
| krumel_glieder (+_shiny) | 16×28 | Standard-Set + stare; dünne, zu lange Arme/Beine, menschliche Augen |
| alle alten krumel*-Sheets | 16×16 | zusätzlich climb (4 Frames, an der **rechten** Wand, für links spiegeln), sit (6), stretch (6) |
| rope / rope_top | 3×16 / 8×8 | rope (senkrecht kachelbar) / top (Haken) |
| hero | 16×16 | koenig_, hexe_, ritter_, drache_ je walk, idle, sit, sleep, wave (goldene Aura) |
| house_parts | 32×16 | house_base_X, house_mid_X, house_roof_X (+ _dark) für Stile a–f (a/b Putz, c Ziegel-Laden, d Fachwerk, e Pilzhaus, f Steinhaus). Stapeln: base unten, beliebig viele mid, roof oben |
| house_deco | 16×16 | deco_flowerbox, deco_laundry, deco_sign, deco_cat (Schwanz wackelt), lock_sign, deco_antenna, deco_birdhouse, deco_lantern, deco_pumpkin, deco_mailbox, deco_ivy |
| env (Runde 2) | 32×32 | build_scaffold (Baugerüst mit Plane) |
| biome_bg | 64×64 | bg_dirt/loam/stone/hardstone/obsidian_1/_2, bg_magma_1/_2 (4 Frames Lavafall); deckend, in beide Richtungen kachelbar |
| cave_deco (Runde 2) | 16×16 | worm, roots_hang, clay_pot, fossil_fish, stalagmite, geode, crystal_cluster, obsidian_shard, purple_vent, mushroom_glow, bones_pile, moss_patch; animiert drip, lava_pool, ember_vent |
| ball_dropper | 32×32 | idle (Lampe blinkt), drop (Kugel fällt unten raus, Ausgang bei x=15, y=31) |
| fx_shockwave | 48×48 | wave (5 Frames) |
| relic (Runde 2) | 16×16 | zahn, muenze, feder, kleeblatt, nagel, kompass, laterne, sanduhr, wuerfel, krone, herz, auge |
| rarity_frame | 20×20 | common, uncommon, rare, epic, legendary (4 Frames Glanz); Relikt-Icon (16×16) bei Versatz 2,2 |
| badge | 14×8 | Level-Plakette je Seltenheit (Zahl schreibt der Code) |
| card_frame (Runde 2) | 40×56 | zusätzlich uncommon |
| ui_icons | 12×12 | krumel, damage, speed, sleep, crit, luck, house, building, click, ore, field, block, special, light, store, drop, peg, ball, bin, pack, offline, gamble, slot, dazu power, aoe, capacity, depth, coin, auto, card, relic, climb, wood, sword, grave, core, time, magnet, xp, plinko, village, set, level, worker; jedes auch als `<name>_glow` |
| ui_frame | 24×24 | 9-Slice (Rand 8): panel, panel_inset, button, button_hover, button_press, button_off, button_gold, tab, tab_on, tooltip, header |
| ui_bar | 24×8 | 9-Slice (Rand 3): bar_bg, bar_fill, bar_gold, bar_pink, bar_green |
| ui_small | 12×12 | check, cross, arrow_up, arrow_down, arrow_right, lock, plus, dot, star, new |
| pack (Runde 2) | 32×44 | tearline (6 Frames, Riss mit Funken an der Oberkante), flap (abgerissene Lasche); beides auch _gold, _holo, _moon |
| fx_burst | 48×48 | common, uncommon, rare, epic, legendary (je 6 Frames; mehr Strahlen und Funken je Seltenheit) |
| confetti | 4×4 | pink, gold, teal, violet, moss, sky, white, clay (je 4 Frames Drehung) |
| card_flip | 40×56 | flip (Rückseite dreht weg, Lichtkante) |

## Iterationsrunde 3 (`tools/sprites_round3.py`, Galerie: `python3 tools/build_gallery_round3.py` -> `preview/runde3.html`)

| Datei | Frame | Animationen / Varianten |
|---|---|---|
| alle krumel*-Sheets (außer glieder, geist) | wie bisher | jetzt mit sichtbaren Füßen (Schuhe) in jedem Frame; Laufen trippelt gegenläufig. Körper steht 1 px höher |
| cave_tree | 16×32 | tree_a (türkis, Leuchtpilz), tree_b (lila), tree_c (grün), je 4 Frames Wiegen; stump. Stamm unten, Krone ragt in die Zelle darüber |
| build | 16×16 | ladder (senkrecht stapelbar), bridge (waagerecht reihbar, Seilgeländer), trampoline, trampoline_bounce (4) |
| bedrock | 16×16 | rock_a … rock_d, rock (fps 0 = zufällig): unabbaubarer Fels im Feld, kachelbar |
| mark | 12×12 | flag (4 Frames): Markier-Fähnchen auf einem Block |
| wood | 8×8 | log |
| monster_schleim/_wurm/_fledermaus/_krabbe/_kaefer/_schnecke | 16×14 | idle (4), move (4), hurt (1, weiß blitzen), die (4, verblasst mit Sternchen) |
| krumel_jaeger (+_shiny) | 16×16 | Standard-Set (alle mit Schwert) + attack, attack_2, climb, sit, stretch |
| grave | 12×14 | cross, round, plank, shroom; grave (fps 0 = zufällig) |
| grave_fresh | 12×14 | fresh |
| friedhof_props | 16×20 | fence, gate, lantern, willow |
| ghost_krumel | 12×12 | float (4) |
| item_glibber | 8×8 | glibber |
| powerup | 16×16 | ore, dmg, xp, balls, shards, luck (je 6 Frames, schwebende Blase), pop (6, Einsammeln) |
| xp | 8×8 | orb (4) |
| rank_badge | 8×8 | bronze, silver, gold, diamond, rainbow; lvl (alle 5 als Frames) |
| loot | 10×10 | ball, chest, ultra, gold, shard, bomb (je 4 Frames, schwebt und leuchtet) |
| loot_glint | 16×16 | glint (6): Overlay für Blöcke mit Inhalt (goldene Ecken + Glanzstreifen) |
| fx_levelup | 32×32 | burst (8) |
| zone_ore | 16×16 | bernstein, jade, saphir, rubin, leerkristall, sonnenstein je _poor, normal, _rich |
| zone_ore_giga | 32×32 | dieselben sechs Namen |
| ore (Runde 3) | 8×8 | zusätzlich bernstein, jade, saphir, rubin, leerkristall, sonnenstein |
| fx_rubble | 16×16 | fall (6): Einsturz-Steine mit Staub |
| fx_crystal_rain | 8×8 | fall (4) |
| lava_flow | 16×16 | flow (4), waagerecht kachelbar |
| fx_event | 16×16 | rubble / lava_cool (je 3 Varianten, fps 0; einzeln rubble_a… / lava_cool_a…), spore (4), spring (4), rift (4) |
| ui_icons (Runde 3) | 12×12 | wood, ladder, bridge, trampoline, mark, axe, friedhof, monster, xp, powerup, ev_quake, ev_crystal, ev_lava, ev_spore, ev_spring, ev_rift, zone_ore (je auch _glow) |

## Grafik-Review Teil 2, Phase A (`tools/sprites_round4.py`): Höhlen-Arten

| Sheet | Frame | Animationen |
|---|---|---|
| biome_bg (Phase A) | 64×64 | zusätzlich bg_pilz, bg_knochen, bg_see, bg_eis, bg_riss, bg_asche je _1/_2 (deckend, kachelbar): ferne Parallaxe-Ebene |
| biome_mid | 256×192 | mid_wurzel, mid_pilz, mid_lehm, mid_knochen, mid_tropf, mid_see, mid_kristall, mid_eis, mid_obsidian, mid_riss, mid_magma, mid_asche: durchsichtig, kachelbar, mittlere Parallaxe-Ebene (große Silhouetten) |
| cave_fx | 16×16 | firefly (4), bubble (5, Lava-Blase wächst und platzt), sparkle (4, Kristall-Funkeln), flake (2) |
| cave_mist | 64×16 | mist_1, mist_2: weiße Nebelschwaden aus Raster-Pixeln, werden im Code eingefärbt und fast durchsichtig gezeichnet |
| cave_deco (Phase A) | 16×16 | zusätzlich icicle, ice_block, ribs; animiert giant_shroom (2), lily (4), star_shard (4), ash_pile (2) |
| ball (Phase C) | 8×8 | zusätzlich bernstein, jade, saphir, rubin, leerkristall, sonnenstein (Kugeln der Zonen-Erze) |
| plinko_frame | 16×16 | tl, top, tr, left, right, bl, bottom, br (Rahmen-Balken 8 px breit, Ecken mit Messing-Kappe), back (Rückwand-Kachel, leicht durchsichtig) |
| plinko_funnel | 96×32 | idle, lit (Leucht-Band am Auslauf, wenn Kugeln rollen): Trichter mittig über dem Brett |
| plinko_post | 8×34 | normal, lit: Trennwand zwischen zwei Fächern mit Knauf |
| sky (Phase D) | 24×24 | moon, sun, shooting (5, Sternschnuppe): Himmel über dem Dorf (`src/world/sky.ts`) |
| sky_cloud | 64×24 | night_1..3, day_1..3 (Wolken für Nacht und Tag) |
| build (Phase D) | 16×16 | zusätzlich ladder_slim, bridge_slim (dünner und dunkler; werden statt ladder/bridge gezeichnet) |

Die 12 Höhlen-Arten stehen in `CAVES` (`src/world/scenery.ts`): je Zone zwei (Wurzelwerk/Pilzgarten, Lehmgrube/Knochenbett, Tropfsteinhöhle/Glühwurm-See, Kristallgrotte/Eishöhle, Obsidian-Tiefen/Sternenriss, Magmakammer/Aschefeld). Neue Höhlen-Art = Eintrag in `CAVES` + `bg_<id>_1/_2` + `mid_<mid>`.

## Runde 7 „Glück & Sammeln“ (`tools/sprites_round9.py`)

Fehlt ein Sheet oder eine Animation, zeichnet der Code einen Platzhalter (`hasAnim`-Check), daher dürfen Threads schon vorher bauen.

| Sheet | Frame | Animationen |
|---|---|---|
| card_shiny | 40×56 | shiny (8, fps 12): goldig-regenbogen Glitzerfolie mit wanderndem Glanzstreifen und Sternen, halbtransparent über die Karte legen · border (6): Regenbogen-Rand · sparkle (6): nur Sterne · badge: Shiny-Stern rechts oben |
| card_fusion | 64×64 | fuse (16, fps 14): 3 Karten kreisen, Blitz (Frame 9–10), Strahlenkranz mit neuer Shiny-Karte · ready (4): 3 gestapelte Karten mit pulsierendem Ring (Fusion möglich) |
| album_slot | 40×56 | slot_empty (gestrichelt mit ?), slot_locked (Schloss), slot_new (4, goldener Puls), slot_shiny (6, Regenbogen-Strichel) |
| album_book | 64×48 | closed (Ledereinband, Goldecken, Karten-Emblem), open (zwei Seiten mit Mini-Plätzen), turn (4, Seite blättert) |
| album_deco | 8×8 | corner_tl, corner_tr, corner_bl, corner_br (Fotoecken gold), tape, pin, star, heart |
| album_sticker | 20×20 | frame (weißer, gezackter Sticker-Rand), empty (gestrichelter Platz) |
| vitrine | 48×64 | idle (6, Glanz wandert übers Glas), empty: Holz-Vitrine mit 2 Böden |
| vitrine_shelf | 96×12 | wood: Holzbrett mit Messing-Haltern, waagerecht kachelbar |
| vitrine_dome | 24×24 | dome (4): Glasglocke auf Holzsockel (z. B. Shiny-Tier, Lieblingskarte) |
| trophy | 24×24 | bronze, silber, gold, platin, diamant (je 4 Frames Glitzern), leer (dunkler Umriss) |
| scratch_ticket | 64×40 | bronze, silber, gold, holo (6): Rubbellos; drei Felder 14×14 bei x = 6, 25, 44 und y = 17 |
| scratch_cover | 14×14 | cover, cover_gold (je 3 Varianten, fps 0): Rubbelschicht für ein Feld |
| scratch_symbols | 14×14 | kleeblatt, muenze, stern, krone, herz, sieben, diamant, pack, kugel, gem, niete · win (4): goldener Gewinn-Rahmen über dem Feld |
| scratch_fx | 8×8 | dust (4): Rubbel-Krümel fallen |
| scratch_coin | 12×12 | idle, scratch (4): Rubbel-Münze als Zeiger |
| double_coin | 24×24 | spin (12, fps 16): Münzwurf, idle (4, Glitzern), win („x2“-Seite), lose (gesprungene, traurige Seite) |
| double_button | 48×20 | idle, hover, press, off, glow (4): roter Knopf „x2 ?“ mit Münze |
| ui_icons (Runde 7) | 12×12 | next_level, gift, mystery, unlock_soon, next_pack, next_shop, tier2, fusion, album, scratch, double, shiny (je auch _glow) |
| tier_badge | 16×9 | I (Bronze), II (Silber), III (Gold), IV (Lila), V (6, Regenbogen): Stufen-Schild |
| tier_glow | 24×24 | glow (8, fps 10): umlaufender Goldglanz für Upgrades der Stufe II+ (über das Icon-Feld legen) |
| block (Runde 7) | 16×16 | je Gesteinsschicht 4 weitere Varianten (Kiesel, Haarrisse, Glimmer, Muschel/Wurzel) |
| block_kind (Runde 7) | 16×16 | zaeh, urgestein, eisen, panzer, glut, tresor je eine 4. Variante |
| cave_deco (Runde 7) | 16×16 | Varianten (fps 0, Spiel wählt per Hash): mushroom, mushroom_big, mushroom_glow, crystal_small, crystal_big, crystal_cluster, gems_teal, gems_pink, geode, clay_pot, lantern, moss_patch, obsidian_shard, barrel_old, candle, stalagmite, bones, skull · neu: coin_pile, chest_old, clover_glow (4), card_lost, idol, coin_garland (3, hängt) |
| biome_bg / biome_mid | 64×64 / 256×192 | bg_schatz_1/_2, mid_schatz: neue Seitenhöhle „Schatzgrotte“ (Gestein stone, neben der Flüsterhalle) |
