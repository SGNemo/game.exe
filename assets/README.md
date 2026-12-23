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

## Runde 8 „Jeder Lauf anders“ (`tools/sprites_round10.py`)

Fehlt ein Sheet oder eine Animation, zeichnet der Code einen Platzhalter (`hasAnim`-Check). `fps 0` = Varianten (Spiel wählt per Hash oder per Frame-Index).

| Sheet | Frame | Animationen |
|---|---|---|
| ui_icons (Runde 8) | 12×12 | challenge, ch_tempo, ch_nopack, ch_solo, ch_dunkel, ch_hart, ch_monster, ch_done, daily, daily_done, streak, auto_up, wx_rain, wx_snow, wx_fog, wx_star, wx_sun, chain, recap, fame, portrait (je auch _glow) |
| challenge_badge | 24×24 | tempo, nopack, solo, dunkel, hart, monster, flag, chain (Bronze-Schild mit Symbol), done (6, Gold mit Glanz), locked |
| daily_card | 32×40 | open (Zettel mit 4 Kästchen), done (grüner Haken-Stempel), new (4, goldener Rand blinkt) |
| daily_chest | 24×24 | closed (4, wippt/funkelt), open (6, Deckel auf, Strahlen) |
| streak_flame | 16×16 | small, mid, big (blau) je 4 Frames |
| auto_badge | 12×12 | idle (5 Frames, fps 0 = Stufe 1–5: Bronze, Silber, Gold, Lila, Diamant), tier_1 … tier_5, spin_1 (4), spin_5 (6), off |
| auto_levelup | 32×32 | burst (8): Zahnrad wächst Bronze → Lila mit Strahlen |
| weather | 8×8 | rain_a/b/c, rain (fps 0), splash (4), snow_a/b/c, flakes (fps 0), snow (4, große Flocke dreht), stardust (4, Sternenstaub-Brocken #ffe38a), leaf_green/leaf_red/leaf_gold (4), drip (5, Dachtropfen) |
| weather_ground | 32×8 | puddle_a/b/c, puddle (fps 0), ripple (4), snow_a/b/c, snow (fps 0, Schneedecke), snowcap_a/b/c, snowcap (fps 0, Schneehaube oben auf 32er-Gebäude) |
| weather_fog | 128×32 | fog_1/2/3, fog (fps 0): waagerecht kachelbare Nebelbänder (Raster-Pixel, im Code einfärben/transparent) |
| weather_cloud | 64×24 | rain_1/2/3 (dunkle Regenwolken), snow_1/2 (helle Schneewolken) |
| sky (Runde 8) | 24×24 | shooting_gold (8, goldene Wunsch-Sternschnuppe), wish (4, Funkel-Ring beim Wünschen) |
| env (Runde 8) | 32×32 | snowman, umbrella |
| story_chest | 16×16 | closed (4, leises Funkeln), open (6, Deckel auf, Licht strömt), opened (letzter Frame) |
| chain_fx | 32×32 | spin (6, goldenes Kettenglied dreht), snap (6, Glied bricht mit Funken), ring (8, Regenbogen-Kombo-Ring), next (6, drei Pfeile) |
| chain_badge | 20×11 | x2 … x9 (Metall → Bronze → Gold → Lila → Pink → Regenbogen) |
| chain_step | 10×10 | empty, done (Glied), active (4, Puls) |
| event_fx | 16×16 | drop_cave (6, Tropfen von der Decke), steam (6), glimmer (6, Glücks-Funkeln) |
| recap_icons | 16×16 | depth, time, ore, blocks, boss, pack, jackpot, record, hero (je 1 Frame, fps 0, mit Leuchtrand) |
| recap_frame | 16×16 | tl, top, tr, left, mid, right, bl, bottom, br: 9-Slice-Rahmen (dunkelviolett, Goldkante, Kern-Steine in den Ecken) |
| recap_ribbon | 96×20 | ribbon, shine (8): Samtband für die Überschrift |
| recap_core | 48×48 | spin (8): gesprengter Kern mit kreisenden Splittern |
| recap_seal | 32×32 | idle, shine (5): Kernbruch-Siegel |
| ruhmeshalle | 48×40 | idle (4, Fackeln flackern), dark (Nacht/ungebaut): Marmor-Halle mit goldenem Krümel-Standbild, Boden unten mittig |
| fame_plaque | 16×16 | idle (6, Glanz), still: Ehren-Medaille mit Bändern |
| fame_statue | 16×24 | stone, bronze, gold (4, Glitzern): Krümel-Standbild auf Sockel |
| portrait_frame | 24×28 | wood, silver, gold, legend (6, Regenbogen): Innenfläche 16×20 ab x=4, y=4 ist durchsichtig |
| portrait_bg | 16×20 | bg_a … bg_f, bg (fps 0): Hintergrund hinter dem Krümel im Porträt |
| name_plate | 48×10 | wood, brass, silver, gold, legend (6): Namensschild, Schrift kommt im Code |
| fame_deco | 24×12 | laurel, ribbon, stars (über einem Porträt) |
| fame_wall | 32×32 | wall (Tapete), floor (Parkett), carpet (Läufer): kachelbar fürs Ruhmeshallen-Fenster |
| cave_tree (Runde 8) | 16×32 | tree_d (rosa), tree_e (orange) |
| grave (Runde 8) | 12×14 | 3 Moos-Varianten in der Zufalls-Gruppe grave |
| house_deco (Runde 8) | 16×16 | deco_flowerbox_snow, deco_chime (4, Windspiel), deco_rainbarrel |
| cave_deco (Runde 8) | 16×16 | coral_pink, coral_teal (je 2 Varianten, fps 0), shell_big, starfish, kelp (4), clam_pearl (4), bubbles (5) |
| biome_bg / biome_mid | 64×64 / 256×192 | bg_koralle_1/_2, mid_koralle: neue Seitenhöhle „Korallengrotte“ (Gestein hardstone, neben dem Jadegarten) |

## Runde 9 „Gemütlich, Ruhm und Endgame“ (`tools/sprites_round11.py`, Galerie: `python3 tools/build_gallery_round9.py` -> `preview/runde9.html`)

Fehlt ein Sheet oder eine Animation, zeichnet der Code einen Platzhalter (`hasAnim`-Check). `fps 0` = Varianten.

| Sheet | Frame | Animationen |
|---|---|---|
| fame_wing | 32×40 | left, right (je 4, Fenster flackern): Seitenflügel, Boden unten bündig wie ruhmeshalle, Hallenseite ohne Säule; tower (4, Stern funkelt): schmaler Turm mittig mit goldener Kuppel |
| fame_banner | 8×20 | erster, meister, grossmeister, legende (Regenbogen), boss, held, kernbrecher (je 4, weht): Stange oben, Symbol drauf |
| fame_pedestal | 24×12 | stone, bronze, gold, legend (6, Regenbogen-Leiste schimmert) |
| fame_fx | 32×48 | spotlight (6, Lichtkegel mit Staub, halbtransparent), confetti (8, einmal abspielen) |
| cozy | 16×16 | lantern_hang (4), string_lights (4), candle_jar (4), flower_pot (fps 0, 4 Varianten), cat_sleep (4), mug_steam (4), firefly_jar (4), birds_wire (4), wind_spinner (4), mushroom_lamp (4), depth_sign (fps 0, 2; Schriftfläche x 2–13, y 4–10), roots_hang (fps 0, 4), grass_lip (fps 0, 4) |
| cozy_big | 32×32 | campfire (6), lantern_line (4, Lichterkette zwischen zwei Pfosten), tea_stand (4), bench_lamp (4), bonfire_seats (6, Feuer mit Baumstamm-Sitzen) |
| light_glow | 32×32 | warm, cool, pink, moss, core, void (je 4, pulsiert): weicher Halo zum additiven Zeichnen |
| cave_deco (Runde 9) | 16×16 | lantern_wall (4), miner_tent, tea_kettle (4), rug (fps 0, 2), bookshelf, hammock (4), root_lamp (4), round_door, round_window (4), honey_pot, jar_shelf (3); Kern-Zonen: core_crystal (fps 0, 2), core_vent (4), void_rift (4), void_shard (4) |
| biome_bg / biome_mid | 64×64 / 256×192 | bg_stube_1/_2, mid_stube: neue Seitenhöhle „Wurzelstube“ (Erde, neben der Moosgrotte); bg_kern_1/_2, mid_kern (Glutkern), bg_leere_1/_2, mid_leere (Die Leere) |
| plinko2_frame / plinko2_funnel / plinko2_post | 16×16 / 96×32 / 8×34 | wie plinko_frame/_funnel/_post, in Kern-Farben (Tiefbrett) |
| peg (Runde 9) | 6×6 | bell, bell_lit, core, core_lit, void, void_lit, star, star_lit |
| board2_bins | 16×16 | mult, coin, ticket, bell (4, schwingt), trapdoor (fps 0: 0 = zu, 1 = offen) |
| slot_reel4 | 22×48 | idle (2), spin (3), win (2): vierte Walze LINKS am Glücksautomaten, Fenster mittig x 11, y 21 (innen 12×14) |
| slot_symbols (Runde 9) | 12×12 | x2, x3, crown, free, blank |
| endgame_icons | 16×16 | kern_shard, board2, infinity, crown_core, void_eye, ascend, core_heart, star_forge (je auch _glow) |

## Kuriositäten (Easter Eggs, `tools/sprites_round12.py`)

| Sheet | Frame | Inhalt |
|---|---|---|
| `curio` | 16×16 | je Kuriosität eine Animation (Name = id in `src/data/curios.ts`), 2 Frames: normal / kurzes Glitzern (Röhren, Lämpchen, Klinge blinken): frageblock, holzschwert, zischblock, handtuch, kruemelibur, leuchtstab, muecke, ring, zeitkondensator, goetze, kuchen, teil3, zweikugeln, zeitkabine |

## Runde 10: Oberwelt-Biome und -Stufen (`tools/sprites_oberwelt.py`)

| Sheet | Frame | Inhalt |
|---|---|---|
| `mountains_herbst` / `_winter` / `_wueste` / `_kueste` / `_kristall` | 480×128 | wie `mountains` (= Tal): `far` (Gipfel, Tafelberge, Inseln mit Meer, Kristall-Türme) und `near` (Herbstwald, verschneiter Tannenwald, Dünen mit Kakteen, Strandhafer mit Palmen, Kristall-Büschel), kachelbar, unten bündig |
| `skyline` | 480×128 | `mid_tal`, `mid_herbst`, `mid_winter`, `mid_wueste`, `mid_kueste`, `mid_kristall`: ferne Siedlung (Mühle/Kirche, Scheunen/Silo, Chalets, Lehmhäuser/Turm, Leuchtturm/Hafen, Kristall-Türme), Fenster flackern langsam |
| `surface_deco` | 16×16 | `<biom>_<n>` (fps 0): Bodendeko je Biom (Blumen, Pilze, Laub, Kürbis, Schneehaufen, Kaktus, Knochen, Muschel, Seestern, Kristalle) |
| `sky_extra` | 32×32 | `balloon` (Heißluftballon, Flamme flackert), `lantern` (Himmelslaterne) |

## Runde 10 Grafik: Kern-Gestein, Endgame-Höhlen, Uhrwerkhalle, Tiere, späte Oberwelt (`tools/sprites_round13.py`, Galerie: `python3 tools/build_gallery_round10.py` -> `preview/runde10.html`)

| Sheet | Frame | Inhalt |
|---|---|---|
| block (Runde 10) | 16×16 | deep_kern, deep_stern, deep_leere, deep_urfeuer, deep_herz, deep_jenseits (je fps 0, 4 Varianten): Magma-Gestein je Kern-Schicht ab 200 m (`deepRock` in `world/scenery.ts`) |
| biome_bg / biome_mid | 64×64 / 256×192 | bg_stern/urfeuer/herz/jenseits_1/_2 + mid_*: Höhlen Sternenader (250 m), Urfeuer (350 m), Weltenherz (400 m), Jenseits (500 m, im Wechsel mit der Leere); bg_uhr_1/_2, mid_uhr: Seitenhöhle „Uhrwerkhalle“ (obsidian) |
| cave_deco (Runde 10) | 16×16 | star_geode (fps 0, 2), star_lantern (4), ember_flower (4), fire_pillar (4), core_spire (4), heart_vein (4), heart_root (fps 0, 2), heart_beat (4), prism (6), halo_ring (4), void_jelly (4), void_arch; Uhrwerk: gear_big (4), gear_small (4), pendulum (4), clock_face (4), steam_pipe (4), cog_pile, brass_lamp (4), cuckoo (6) |
| surface_animal | 24×22 | je Tier `<name>_walk` (4) und `<name>_idle` (4: normal, Schwanz, Blinzeln, Grasen): reh, lamm, eichhorn, wildschwein, steinbock, schneeeule, kamel, eidechse, krabbe, moewe, kristallschaf, glimmerschnecke (Zuordnung `BIOME_ANIMALS` in `data/surface.ts`), schauen nach rechts |
| surface_late | 96×80 | castle (4, Fahnen/Fenster, Oberwelt-Stufe 6), observatory (4, Teleskop schwenkt, Stufe 8), unten bündig |
| sky_zeppelin | 64×32 | zeppelin (4, Propeller, Positionslicht; Stufe 7), Nase nach rechts |
| env_wide | 48×40 | greenhouse (4), greenhouse_bloom (4, beim Dorffest), wishwell (4), townhall (4, Uhr dreht sich): Dorf-Gebäude aus Runde 10, unten bündig, gezeichnet bei y = -20 (`drawProp` in `world/village.ts`) |

## Runde 11 Polish: Dorf detailreicher (`tools/sprites_round14.py`, Vorschau: `python3 tools/sprites_round14.py` -> /tmp/env_detail.png)

| Sheet | Frame | Inhalt |
|---|---|---|
| env_detail | 48×40 | tavern, smithy, stall, campfire, well, library, storehouse, bakery, windmill (Flügel im Bild), bank, cardshop, observatory, belltower, belltower_ring – je 4 Bilder, unten bündig, gezeichnet bei y = -20 |
| env_small | 24×32 | lamp (flackert), bench, sign, fence, barrel, crate – Dorf-Deko, gezeichnet bei y = -16 |
| house_parts2 | 32×16 | house_base/mid/roof_<a–h> (+ _dark): detailreichere Wohnhäuser, gleiche Namen wie house_parts |

## Runde 11 Polish: Dorf weiter verschönern (`tools/sprites_dorf2.py`, Vorschau: `python3 tools/sprites_dorf2.py` -> /tmp/dorf2_*.png)

Nur Optik; die alten Fassungen bleiben als Rückfall. Laub der Bäume nur in `leaf*`/`blossom*`-Farbtönen, damit die Biom-Umfärbung greift.

| Sheet | Frame | Inhalt |
|---|---|---|
| env_tree | 40×48 | tree_0..2, tree_round_0..2, tree_blossom_0..2 – je 4 Bilder Wiegen, Variante fest je Platz (`village.drawTree`), gezeichnet bei y = -24 |
| friedhof_bg | 80×44 | idle: Hintergrund des Friedhofs (Weide, Mauer, Zaun, Torbogen, Gruft, Rabe), gezeichnet bei y = -22 |
| zoo_bg | 136×48 | idle: Hintergrund des Tiergartens (Stall, Zaun, Torbogen ohne Schrift, Hundehütte, Vogelhaus, Baum, Pumpe), gezeichnet bei y = -24 |
| env_spot | 32×48 | woodpile, garden_patch, notice_board, notice_board_fest, maypole, signpost – gezeichnet bei y = -24 (Scheite und Maibaum-Bänder macht der Code) |

## Runde 12: große Funktionsgebäude (`tools/sprites_grand.py`, Vorschau: `python3 tools/sprites_grand.py` -> /tmp/env_grand.png)

Gleiche Sprache für alle Gebäude mit Upgrades: Steinsockel mit Goldkante, Wimpel in der Schildfarbe, leuchtendes Wappen. Das Spiel nimmt das Sheet vor `env_detail` (`grand()` in `world/village.ts`, 62 px breit, y = -28).

| Sheet | Frame | Inhalt |
|---|---|---|
| env_grand | 64×56 | campfire, tavern, well, bakery, smithy, stall, storehouse, belltower (+ belltower_ring), library, windmill (Flügel drehen), bank, cardshop, observatory, greenhouse (+ greenhouse_bloom), wishwell, townhall – je 4 Bilder |
## Runde 11 Grafik „Nur Optik“ (`tools/sprites_round16.py`)

| Sheet | Frame | Inhalt |
|---|---|---|
| peg_kind | 10×10 | Nagel-Arten je Nagel-Level (Name klein aus `PEG_KINDS`): kupfer, bronze, holz (Lv 1 Nieten), silber, eisen, zinn (Lv 2 Schrauben/Mutter), gold, rotgold, messing (Lv 3 gefasst mit Rahmen), smaragd, saphir, rubin, amethyst (Lv 4 Edelsteine mit Schein, 4 Bilder Glanz), kristall, sternen, regenbogen, nebel (Lv 5, animiert); je `<id>_lit` beim Treffer |
| peg | 6×6 | zusätzlich blitz, blitz_lit (Blitz-Nagel Typ 8) |
| ball | 8×8 | zusätzlich schatz (4), komet (4), komet_hot (4, ab 3 Treffern) |
| balloon | 16×32 | rot, blau, gelb, gruen, lila (je 4, schaukelt; Körper-Mitte = Frame-Mitte) |
| bin_bonus | 16×16 | gold (Münzstapel), mystery (Geschenk), je 4 |
| ui_icons | 12×12 | gear, up_sternpeg, up_blitzpeg, up_schatzball, up_kometball, up_binevent (je auch _glow) |
| pack | 32×44 | alle `*_holo`-Animationen auch als `*_regen` (Regenbogen-Pack) |

## Krümel-Gesichter (Runde 12, `tools/sprites_kruemel_gesicht.py`, läuft als letztes)

| Sheet | Größe | Inhalt |
|---|---|---|
| alle krumel*-Sheets (auch Skins, Shiny) | wie bisher | Bäckchen; Gefühle je Animation (freudig: cheer/dance/jackpot/wave/juggle/snack/kick, angestrengt: mine/attack/belly/climb/rope, müde: tired/rest/sleep, erschrocken: fall); neu `scared`, `flee`, `walk_tired`; neuer `walk`/`walk_3` (6 Bilder); Spitzhacke in `mine*` für flitzer, knirps, riese, schatz |

## Runde 12 Grafik: Wunder, Expeditions-Ziele, Gestein und Erze (`tools/sprites_wunder.py`, `tools/sprites_fels.py`, Maler `tools/wpaint.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `wonder` | 160×96, 8 Spalten | alle 13 Wunder `wonder_<id>` und goldene Fassung `wonder_<id>_gold` (fps 0, Bild wählt `wonderFrame()` in `src/world/wonders.ts`). Leuchtpunkte passen zu `lights` in `src/data/wonders.ts` |
| `expedition2` | 16×16 | neu `goal_grotte` (Muschel, Koralle, Tang, Seestern) und `goal_bohrturm` (Gerüst, Zahnrad, Bohrkopf, Kiste), je 4 Varianten |
| `block` | 16×16 | Gestein dirt/loam/stone/hardstone/obsidian/magma je 16 Varianten, `deep_<schicht>` je 8, Adern-Erze `<erz>[_poor/_rich]` je 4 auf ihrem Stamm-Gestein. Für den randlosen Fels gemalt: eine klare Grundfarbe, Merkmale nur innen |
| `zone_ore` | 16×16 | Zonen-Erze je 4 Varianten auf ihrem Stamm-Gestein |
| `ore_rock` | 16×16, 64 Spalten | Erz im Gestein drumherum: `<erz>[_poor/_rich]@<gestein>` (13 Erze × 3 Dichten × 12 Gesteine inkl. `deep_*`, je 3 Varianten). Spiel: `oreRockAnim` in `src/world/game.ts` |

Neues Wunder: Funktion in `sprites_wunder.py` + Eintrag in `WONDERS` (dort und in `src/data/wonders.ts`). Neues Erz oder Gestein: in `ORES`/`ROCKS` von `sprites_fels.py` ergänzen, dann gibt es alle Paare automatisch.

## Runde 13 Grafik (`tools/sprites_monster2.py`, `tools/sprites_idle2.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `monster_<id>` (alle 12) | 20×18 | neu: idle (6, Atmen/Blinzeln), move (6), attack (6, Ausholen + Zuschlagen), hurt (2), die (5, verweht als Funken). Ersetzt die 16×14-Bilder aus Runde 3/12 |
| `boss_<id>` | 32×28 (obere 6) / 40×36 (Wächter) | eigene Boss-Bilder in voller Auflösung, gleiche Animationen, mit Boss-Merkmalen. Krone/Name/Balken zeichnet das Spiel |
| `krumel*` (alle) | 16×16 | + yawn, scratch, shake, hum (aus dem Ruhe-Bild, auch Skins/Shiny) |
| `villager` | 12×12 | + stretch, look, yawn, wave, hum, sweep je Stil (`_b`, `_c`) |

Neues Monster: Maler-Funktion in `sprites_monster2.py` (20×18-Grundraster, `B` = Boss-Stufe) + Eintrag in `MONSTERS`/`PAINT`.

## Runde 15 Glücksrad (`tools/sprites_gluecksrad.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `gluecksrad` | 56×56 | `stand` (4, 3 fps): Stand mit goldenem Lämpchen-Ring (reihum sanft heller), Wimpel-Kette, Pult, Zirkus-Bühne. Das Rad (Radius 15, Mitte x 28 / y 22) und den Zeiger malt das Spiel Pixel für Pixel (`src/world/wheel.ts`) |

## Runde 45 Winterfest (`tools/sprites_winterfest.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `winter` | 16×16 | Varianten (fps 0, Boden unten): `orn_0`–`orn_11` Anhänger, `gift_0`–`3`, Mützen `hat_0`–`3` (Krümel) und `cap_0`–`3` (Bewohner), `wreath`, `bow`, `star`/`star_dim`, `drift_0`–`2`, `cane` |
| `winter_moment` | 28×28 | Runde 49: `sack`, `kiste` (Raketen), `lok`, `wagen_0/1`, `schwein` |
| `winter_tree` | 64×80 | `tree`: Winterfest-Baum mit Goldketten |
| `winter_stand` | 44×32 | `stand`: Punsch-Bude |

## Runde 47 (`tools/sprites_statue47.py`, `sprites_halle47.py`, `sprites_automat47.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `kstatue` | 48×56 | Krümel-Denkmal mit Sockel: `stone`, `bronze`, `gold` (Boden unten) |
| `slot_gross` | 64×80 | großer Automat: `idle`, `spin`, `frei`, `win` |
| `slot_hebel` | 12×56 | Hebel dazu: `oben`, `unten` |

Neu gemalt mit gleichen Namen: `fame_statue`, `ruhmeshalle`, `fame_wing`, `slot_machine`, `slot_reel4`.

`stube` (Runde 47, `tools/sprites_stube47.py`): Bude, Lampe, Pflanze, Regal und Plakate mit gleichen Namen neu gemalt.

`los_papier`, `los_treffer`, `scratch_cover` (Runde 47, `tools/sprites_los47.py`): Rubbellos neu gemalt.

## Runde 48 (`tools/sprites_tiergarten48.py`)

| Sheet | Größe | Inhalt |
|---|---|---|
| `park` | 72×60 | Tiergarten-Gebiet: `barn` (Stall), `gate` (Torbogen, Schrift setzt das Spiel) |
| `park_small` | 28×16 | `fence` (24 breit, kachelbar), `bed_0..2`, `bowls`, `sack` |

Neu gemalt mit gleichen Namen: `zoo_deco`, `cage`.

Weiter in `tools/sprites_monster48.py` (alle `boss_*`, `monster_*` außer klein Wurm/Krabbe) und `tools/sprites_mine48.py` (`cave_tree`, `rescue`, `expedition2`, `grave`, `grave_fresh`, `friedhof_props` Laterne, `monster_nest`, `trap`): gleiche Namen und Größen, neu gemalt.

`wurm`, `karte_icon` (Runde 48, `tools/sprites_kernlauf48.py`): Grabwurm in vier Arten (Kopf von der Seite, unten, oben, Ruhe, Fressen, Ringe, Schwanz) und Bilder für Stollenkarte und Kernbruch-Vorschau.

`ortding` (Runde 51, `tools/sprites_ortding51.py`, 32×32): das eigene Ding jeder Gegend der Stollenkarte: Goldkäfer (sitzend, fliegend), Gelege, Sporenpilz, Runenstein, Pulverfass, Kristallblume, Teekessel (leer, voll), Runen-Truhe.

`klangstein`, `klang_icon` (Runde 49, `tools/sprites_mitte49.py`): vier Klangsteine 16×24 (`idle0..3`, `ring0..3` beim Herzschlag, Boden unten) und das Bild für den Knopf.

`geode` (Runde 49, `tools/sprites_geode49.py`): Riesen-Geode 144×112 (9×7 Blöcke), je Art `zu_<art>` (3 Bilder: heile, rissig, fast offen) und `auf_<art>`. `geode_kristall`: Kristalle 22×30 (`<art>0..2`, `<art>_herz`, Boden unten). Arten citrin, tuerkis, amethyst, rosen.

Runde 49: `tools/sprites_mine49.py` (`camp` ganz, `expedition` lift_cabin/lift_wheel, `build` trampoline, `block_kind` tresor, `story_chest`): gleiche Namen und Größen, neu gemalt.

Runde 49: `tools/sprites_forscher49.py`: `forscher` (Forscherhaus, 104×60), `forscher_ding` (Kiste, goldene Kiste, Rucksack, 16×16), `reisekiste` (36×32, zu/auf), `reiseziel` (72×44, ein Bild je Ziel). `tools/sprites_skins49.py`: Körperfarben der Sheets `krumel_skin_*`.

Runde 53: `tools/sprites_kleinkram53.py` (`cage` 18×18, `kwings` 28×14, `powerup` 18×18, `rope` 5×16, `bin_fire` 18×18, `animal` 32×36 aus `tier_<id>`): gleiche Namen, dunkler Rand, mehr Licht und Schatten.

Runde 54: `tools/sprites_gaeste54.py`: `gast54` (32×32: Schatzkreuz, Fundkiste zu/auf, Knackkugel in 4 Stufen), `gast_icon` (26×26: Bilder für das Kernbruch-Fenster).
