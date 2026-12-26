// Untergrund-Szenerie: 12 Höhlen-Arten je Tiefe (Wurzelwerk bis Aschefeld) mit eigener Deko,
// drei Parallaxe-Ebenen, Farbstimmung, farbigem Licht und kleinen Animationen.
// Deko ist kontrollierter Zufall: das Feld ist in Regionen geteilt, jede Region hat ein Thema
// (z. B. „Alte Mine“ oder „Kristallnest“) und eine Dichte; Dinge hängen nur an Decken,
// stehen nur auf Böden und kleben nur an Wänden.
import { cavePiece } from './hoehlewand';
import { cutFade, tilePieces, planStamps } from './bgclusters';
import { areaDensity, campShare, familyOf, keeps, lampShare, themeIndex, type Family } from './decotheme';
import { drawFish } from './cavelife';
import { FX } from './fx';
import { drawSprite, hasAnim, hasSheet, sheets } from '../assets';
import { BLOCK, oreAt, type Rock } from './field';
import { webGlint } from './cozy';
import { glow, glowMany } from './glow';
import type { Game } from './game';
import { CaveMap, SUB, bleedMap } from './cavemix';
/** Wie kräftig die Nachbar-Farbe direkt an einer Höhlen-Grenze ist (Runde 22). */
const BLEED_A = 0.32;

import { Wonders } from './wonders';
import { BackWall } from './backwall';
import { CALM_TONE, calmRows } from './deepcalm';
import { outlined } from './label';

export type Mount = 'hang' | 'floor' | 'wall';
interface Theme { name: string; hang: string[]; floor: string[]; wall: string[] }
type PKind = 'dust' | 'spore' | 'drip' | 'glint' | 'ash' | 'ember' | 'firefly' | 'bubble' | 'mist' | 'flake';

/**
 * Eine Höhlen-Art. Die 6 Zonen (Spiel-Logik: Gestein, Zonen-Erz, Ereignisse) bleiben, jede Zone hat
 * aber zwei Höhlen-Arten nach Tiefe, damit sich der Untergrund öfter verändert (nur Optik).
 */
export interface Biome {
  rock: Rock;
  name: string;
  /** Kürzel: Rückwand `bg_<id>_1/_2` (Sheet biome_bg) und Mittel-Ebene `mid_<mid>` (Sheet biome_mid) */
  id: string; mid: string;
  /** ab dieser Tiefe (m) */
  from: number;
  /** Farbschleier über der Rückwand (rgb) und wie stark */
  tint: string; tintA: number;
  particle: PKind; pColor: string;
  /** zusätzliche kleine Animationen: Glühwürmchen, Lava-Blasen, Nebel, Flocken … */
  amb: PKind[];
  themes: Theme[];
  /** Seitenhöhlen: eigene Sprites fehlen noch? Dann Rückwand/Silhouette dieser Höhlen-Art nehmen (eingefärbt) */
  bg?: string; midAlt?: string;
  /** Klang der Musik hier: Hall (0..1), Echo (0..1), Helligkeit (1 = normal, kleiner = dumpfer) */
  mood?: [number, number, number];
}

export const CAVES: Biome[] = [
  { rock: 'dirt', name: 'Wurzelwerk', id: 'dirt', mid: 'wurzel', from: 0, tint: '90,60,40', tintA: 0.2, particle: 'dust', pColor: '200,170,130', amb: [],
    themes: [
      { name: 'Wurzeln', hang: ['roots', 'roots_hang', 'vine', 'roots'], floor: ['mushroom', 'puddle'], wall: ['worm', 'roots'] },
      { name: 'Krabbelgang', hang: ['cobweb', 'roots_hang'], floor: ['bones', 'puddle', 'moss_patch'], wall: ['worm', 'worm'] },
    ] },
  { rock: 'dirt', name: 'Pilzgarten', id: 'pilz', mid: 'pilz', from: 5, tint: '150,60,150', tintA: 0.16, particle: 'spore', pColor: '255,150,230', amb: ['firefly'],
    themes: [
      { name: 'Pilznest', hang: ['roots', 'cobweb'], floor: ['mushroom', 'mushroom_glow', 'giant_shroom', 'moss_patch'], wall: ['worm'] },
      { name: 'Riesenpilze', hang: ['roots_hang', 'vine'], floor: ['giant_shroom', 'mushroom_big', 'mushroom_glow'], wall: ['roots'] },
    ] },
  { rock: 'loam', name: 'Lehmgrube', id: 'loam', mid: 'lehm', from: 10, tint: '150,90,60', tintA: 0.18, particle: 'dust', pColor: '220,170,120', amb: [],
    themes: [
      { name: 'Alte Mine', hang: ['beam', 'lantern'], floor: ['rails', 'minecart', 'barrel_old', 'pickaxe', 'rails'], wall: ['beam', 'lantern'] },
      { name: 'Töpferhöhle', hang: ['roots', 'cobweb'], floor: ['clay_pot', 'candle', 'clay_pot'], wall: ['candle'] },
      { name: 'Krümel-Rast', hang: ['roots_hang', 'lantern'], floor: ['miner_tent', 'tea_kettle', 'rug', 'candle'], wall: ['lantern_wall', 'bookshelf'] },
    ] },
  { rock: 'loam', name: 'Knochenbett', id: 'knochen', mid: 'knochen', from: 17, tint: '170,150,120', tintA: 0.12, particle: 'dust', pColor: '230,220,190', amb: ['mist'],
    themes: [
      { name: 'Knochenfeld', hang: ['roots', 'cobweb'], floor: ['bones', 'skull', 'ribs', 'bones_pile'], wall: ['fossil_fish', 'fossil_shell'] },
      { name: 'Urtier', hang: ['cobweb'], floor: ['ribs', 'ribs', 'skull', 'candle'], wall: ['fossil_shell', 'fossil_fish'] },
    ] },
  { rock: 'stone', name: 'Tropfsteinhöhle', id: 'stone', mid: 'tropf', from: 24, tint: '70,90,150', tintA: 0.18, particle: 'drip', pColor: '140,200,255', amb: ['mist'],
    themes: [
      { name: 'Tropfsteine', hang: ['stalactite', 'stalactite', 'drip'], floor: ['stalagmite', 'puddle', 'puddle'], wall: [] },
      { name: 'Spinnennest', hang: ['web_spider', 'cobweb'], floor: ['skull', 'bones', 'bones_pile'], wall: ['cobweb'] },
      { name: 'Verlassene Mine', hang: ['lantern', 'beam'], floor: ['rails', 'minecart', 'pickaxe'], wall: ['beam'] },
      { name: 'Bergmanns-Lager', hang: ['hammock', 'lantern'], floor: ['miner_tent', 'tea_kettle', 'barrel_old', 'rug'], wall: ['lantern_wall'] },
    ] },
  { rock: 'stone', name: 'Glühwurm-See', id: 'see', mid: 'see', from: 32, tint: '40,150,150', tintA: 0.16, particle: 'drip', pColor: '150,255,235', amb: ['firefly', 'firefly', 'mist'],
    themes: [
      { name: 'Glühwürmchen-Grotte', hang: ['glowworms', 'glowworms', 'stalactite'], floor: ['mushroom_big', 'mushroom_glow', 'puddle', 'lily'], wall: ['crystal_small'] },
      { name: 'Seeufer', hang: ['glowworms', 'drip'], floor: ['lily', 'lily', 'puddle', 'moss_patch'], wall: [] },
    ] },
  { rock: 'hardstone', name: 'Kristallgrotte', id: 'hardstone', mid: 'kristall', from: 40, tint: '120,80,200', tintA: 0.2, particle: 'glint', pColor: '190,150,255', amb: [],
    themes: [
      { name: 'Kristallnest', hang: ['stalactite', 'crystal_cluster'], floor: ['crystal_big', 'crystal_small', 'gems_teal', 'crystal_cluster'], wall: ['gems_pink', 'gems_teal'] },
      { name: 'Geoden', hang: ['glowworms'], floor: ['geode', 'gems_pink', 'crystal_small'], wall: ['gold_vein', 'geode'] },
      { name: 'Goldader', hang: ['lantern'], floor: ['rails', 'minecart', 'gems_teal'], wall: ['gold_vein', 'gold_vein'] },
    ] },
  { rock: 'hardstone', name: 'Eishöhle', id: 'eis', mid: 'eis', from: 60, tint: '90,150,230', tintA: 0.18, particle: 'flake', pColor: '220,245,255', amb: ['glint', 'mist'],
    themes: [
      { name: 'Eiszapfen', hang: ['icicle', 'icicle', 'stalactite'], floor: ['ice_block', 'crystal_big', 'stalagmite'], wall: ['gems_teal'] },
      { name: 'Frostnest', hang: ['icicle'], floor: ['ice_block', 'ice_block', 'crystal_small', 'bones'], wall: ['crystal_small'] },
    ] },
  { rock: 'obsidian', name: 'Obsidian-Tiefen', id: 'obsidian', mid: 'obsidian', from: 80, tint: '150,60,200', tintA: 0.22, particle: 'ash', pColor: '200,160,230', amb: [],
    themes: [
      { name: 'Glasspitzen', hang: ['stalactite'], floor: ['obsidian_shard', 'obsidian_shard', 'crystal_big'], wall: ['gems_pink'] },
      { name: 'Violette Schlote', hang: ['glowworms'], floor: ['purple_vent', 'gems_pink'], wall: ['gems_pink'] },
      { name: 'Urzeit', hang: ['cobweb'], floor: ['skull', 'fossil_shell', 'bones'], wall: ['fossil_fish', 'fossil_shell'] },
    ] },
  { rock: 'obsidian', name: 'Sternenriss', id: 'riss', mid: 'riss', from: 105, tint: '90,70,220', tintA: 0.16, particle: 'glint', pColor: '220,200,255', amb: ['firefly', 'mist'],
    themes: [
      { name: 'Sternsplitter', hang: ['glowworms'], floor: ['star_shard', 'star_shard', 'obsidian_shard'], wall: ['gems_pink'] },
      { name: 'Leere', hang: [], floor: ['star_shard', 'purple_vent', 'geode'], wall: ['geode'] },
    ] },
  { rock: 'magma', name: 'Magmakammer', id: 'magma', mid: 'magma', from: 130, tint: '220,80,40', tintA: 0.24, particle: 'ember', pColor: '255,150,60', amb: ['bubble', 'bubble'],
    themes: [
      { name: 'Lavaseen', hang: ['stalactite'], floor: ['lava_pool', 'ember_vent', 'lava_pool'], wall: ['gold_vein'] },
      { name: 'Goldschmelze', hang: ['stalactite'], floor: ['lava_pool', 'gems_teal'], wall: ['gold_vein', 'gold_vein'] },
    ] },
  { rock: 'magma', name: 'Aschefeld', id: 'asche', mid: 'asche', from: 170, tint: '120,90,100', tintA: 0.2, particle: 'ash', pColor: '210,190,200', amb: ['ember', 'mist'],
    themes: [
      { name: 'Aschehaufen', hang: ['stalactite'], floor: ['ash_pile', 'ash_pile', 'skull', 'ember_vent'], wall: [] },
      { name: 'Glutreste', hang: [], floor: ['ash_pile', 'bones_pile', 'ember_vent', 'lava_pool'], wall: ['gold_vein'] },
    ] },
  // Runde 9 (Endgame): Kern-Schichten ab 200 m (nur Optik, Gestein bleibt Magma; Namen wie STRATA in data/endgame.ts)
  { rock: 'magma', name: 'Glutmantel', id: 'kern', mid: 'kern', from: 200, tint: '255,90,60', tintA: 0.22, particle: 'ember', pColor: '255,170,90', amb: ['bubble', 'ember'], mood: [0.15, 0.05, 0.6],
    themes: [
      { name: 'Kernglut', hang: ['stalactite'], floor: ['core_vent', 'core_crystal', 'lava_pool'], wall: ['gold_vein'] },
      { name: 'Herzkammer', hang: [], floor: ['core_crystal', 'core_crystal', 'core_vent'], wall: ['gold_vein'] },
      { name: 'Glutnadeln', hang: ['stalactite'], floor: ['core_spire', 'ember_flower', 'core_vent', 'core_spire'], wall: ['gold_vein'] },
    ] },
  { rock: 'magma', name: 'Die Leere', id: 'leere', mid: 'leere', from: 300, tint: '150,100,255', tintA: 0.2, particle: 'glint', pColor: '200,170,255', amb: ['firefly', 'mist'], mood: [0.7, 0.45, 1.1],
    themes: [
      { name: 'Sternenstaub', hang: [], floor: ['void_shard', 'void_rift', 'star_shard'], wall: [] },
      { name: 'Stille', hang: [], floor: ['void_rift', 'void_shard'], wall: [] },
      { name: 'Schwebende Quallen', hang: ['void_jelly'], floor: ['void_arch', 'void_shard', 'void_rift'], wall: [] },
    ] },
  // Runde 10 (Grafik): eigene Höhlen für die übrigen Kern-Schichten (Namen wie STRATA in data/endgame.ts)
  { rock: 'magma', name: 'Sternenader', id: 'stern', mid: 'stern', from: 250, tint: '90,90,200', tintA: 0.2, particle: 'glint', pColor: '255,226,122', amb: ['firefly'], mood: [0.55, 0.3, 1.1],
    themes: [
      { name: 'Sternbilder', hang: ['star_lantern'], floor: ['star_geode', 'star_shard', 'star_geode'], wall: ['gold_vein'] },
      { name: 'Goldadern', hang: ['star_lantern', 'stalactite'], floor: ['star_geode', 'gems_teal'], wall: ['gold_vein', 'gold_vein'] },
    ] },
  { rock: 'magma', name: 'Urfeuer', id: 'urfeuer', mid: 'urfeuer', from: 350, tint: '255,60,50', tintA: 0.24, particle: 'ember', pColor: '255,200,140', amb: ['ember', 'ember'], mood: [0.12, 0.05, 0.55],
    themes: [
      { name: 'Flammensäulen', hang: ['stalactite'], floor: ['fire_pillar', 'ember_flower', 'lava_pool'], wall: ['gold_vein'] },
      { name: 'Glutwiese', hang: [], floor: ['ember_flower', 'ember_flower', 'fire_pillar', 'ember_vent'], wall: [] },
    ] },
  { rock: 'magma', name: 'Weltenherz', id: 'herz', mid: 'herz', from: 400, tint: '255,90,180', tintA: 0.2, particle: 'spore', pColor: '255,170,220', amb: ['firefly', 'mist'], mood: [0.35, 0.2, 0.75],
    themes: [
      { name: 'Herzschlag', hang: ['heart_vein'], floor: ['heart_beat', 'heart_root', 'heart_root'], wall: ['heart_vein'] },
      { name: 'Adergeflecht', hang: ['heart_vein', 'heart_vein'], floor: ['heart_root', 'heart_beat'], wall: ['heart_vein'] },
    ] },
  { rock: 'magma', name: 'Jenseits', id: 'jenseits', mid: 'jenseits', from: 500, tint: '120,220,255', tintA: 0.18, particle: 'glint', pColor: '220,250,255', amb: ['firefly', 'mist'], mood: [0.8, 0.5, 1.2],
    themes: [
      { name: 'Prismen', hang: ['halo_ring'], floor: ['prism', 'prism', 'void_shard'], wall: [] },
      { name: 'Lichtringe', hang: ['halo_ring', 'void_jelly'], floor: ['prism', 'void_arch'], wall: [] },
    ] },
];

/**
 * Seitenhöhlen (Runde 6): liegen als Taschen neben der Haupthöhle derselben Zone (nie als eigene Tiefe),
 * in den Seitenstollen der Expedition besonders oft. Je Zone eine oder zwei (Runde 9: Wurzelstube).
 */
export const SIDE_CAVES: Biome[] = [
  { rock: 'dirt', name: 'Moosgrotte', id: 'moos', mid: 'moos', bg: 'pilz', midAlt: 'wurzel', from: 0, tint: '70,160,80', tintA: 0.22, particle: 'spore', pColor: '160,255,150', amb: ['firefly'], mood: [0.12, 0, 0.85],
    themes: [
      { name: 'Moospolster', hang: ['vine', 'roots_hang', 'vine'], floor: ['moss_patch', 'moss_patch', 'mushroom_glow', 'lily'], wall: ['roots'] },
      { name: 'Farnwinkel', hang: ['vine', 'glowworms'], floor: ['moss_patch', 'mushroom', 'puddle'], wall: ['worm'] },
    ] },
  { rock: 'loam', name: 'Bernsteinhöhle', id: 'bernstein', mid: 'bernstein', bg: 'loam', midAlt: 'lehm', from: 0, tint: '240,150,40', tintA: 0.22, particle: 'glint', pColor: '255,190,90', amb: ['mist'], mood: [0.2, 0.08, 0.8],
    themes: [
      { name: 'Harztropfen', hang: ['drip', 'roots_hang'], floor: ['fossil_shell', 'candle', 'gold_vein'], wall: ['fossil_fish', 'gold_vein'] },
      { name: 'Urzeit-Falle', hang: ['cobweb'], floor: ['bones', 'fossil_shell', 'candle'], wall: ['fossil_fish', 'fossil_shell'] },
    ] },
  { rock: 'stone', name: 'Flüsterhalle', id: 'halle', mid: 'halle', bg: 'stone', midAlt: 'tropf', from: 0, tint: '120,120,190', tintA: 0.18, particle: 'dust', pColor: '200,200,255', amb: ['mist', 'mist'], mood: [0.6, 0.15, 0.95],
    themes: [
      { name: 'Kerzensaal', hang: ['lantern', 'cobweb'], floor: ['candle', 'candle', 'stalagmite', 'clay_pot'], wall: ['candle', 'beam'] },
      { name: 'Säulengang', hang: ['stalactite', 'lantern'], floor: ['stalagmite', 'skull', 'candle'], wall: ['beam'] },
    ] },
  { rock: 'hardstone', name: 'Jadegarten', id: 'jade', mid: 'jade', bg: 'hardstone', midAlt: 'kristall', from: 0, tint: '60,210,140', tintA: 0.2, particle: 'glint', pColor: '120,255,190', amb: ['firefly'], mood: [0.35, 0.1, 1.1],
    themes: [
      { name: 'Jadeblüten', hang: ['glowworms', 'vine'], floor: ['gems_teal', 'mushroom_glow', 'moss_patch', 'crystal_small'], wall: ['gems_teal'] },
      { name: 'Grüne Adern', hang: ['crystal_cluster'], floor: ['gems_teal', 'geode', 'lily'], wall: ['gems_teal', 'gems_teal'] },
    ] },
  { rock: 'obsidian', name: 'Geisterhöhle', id: 'geist', mid: 'geist', bg: 'obsidian', midAlt: 'riss', from: 0, tint: '170,210,255', tintA: 0.16, particle: 'mist', pColor: '200,230,255', amb: ['firefly', 'mist'], mood: [0.55, 0.3, 0.9],
    themes: [
      { name: 'Spukgruft', hang: ['cobweb', 'web_spider'], floor: ['skull', 'candle', 'bones_pile'], wall: ['candle', 'cobweb'] },
      { name: 'Irrlichter', hang: ['glowworms'], floor: ['candle', 'ribs', 'skull'], wall: ['fossil_fish'] },
    ] },
  { rock: 'magma', name: 'Schwefelquellen', id: 'schwefel', mid: 'schwefel', bg: 'asche', midAlt: 'magma', from: 0, tint: '220,220,60', tintA: 0.2, particle: 'ash', pColor: '240,240,120', amb: ['bubble', 'mist'], mood: [0.15, 0.05, 0.65],
    themes: [
      { name: 'Gelbe Krusten', hang: ['stalactite'], floor: ['ember_vent', 'gold_vein', 'puddle'], wall: ['gold_vein'] },
      { name: 'Dampflöcher', hang: ['drip'], floor: ['purple_vent', 'ember_vent', 'ash_pile'], wall: ['gold_vein'] },
    ] },
  { rock: 'stone', name: 'Schatzgrotte', id: 'schatz', mid: 'schatz', bg: 'stone', midAlt: 'tropf', from: 0, tint: '255,190,70', tintA: 0.2, particle: 'glint', pColor: '255,220,120', amb: ['firefly'], mood: [0.4, 0.2, 1.05],
    themes: [
      { name: 'Münzberge', hang: ['coin_garland', 'stalactite'], floor: ['coin_pile', 'coin_pile', 'chest_old', 'idol'], wall: ['gold_vein', 'gold_vein'] },
      { name: 'Glücksnest', hang: ['coin_garland', 'glowworms'], floor: ['clover_glow', 'card_lost', 'coin_pile', 'clover_glow'], wall: ['gold_vein', 'gems_pink'] },
    ] },
  { rock: 'hardstone', name: 'Korallengrotte', id: 'koralle', mid: 'koralle', bg: 'koralle', midAlt: 'see', from: 0, tint: '60,170,220', tintA: 0.2, particle: 'glint', pColor: '170,240,255', amb: ['firefly', 'mist'], mood: [0.55, 0.3, 0.95],
    themes: [
      { name: 'Korallenriff', hang: ['drip', 'glowworms'], floor: ['coral_pink', 'coral_teal', 'kelp', 'starfish'], wall: ['gems_teal'] },
      { name: 'Perlenbank', hang: ['drip'], floor: ['clam_pearl', 'shell_big', 'bubbles', 'kelp', 'coral_pink'], wall: ['gems_teal', 'gems_pink'] },
    ] },
  { rock: 'dirt', name: 'Wurzelstube', id: 'stube', mid: 'stube', bg: 'stube', midAlt: 'wurzel', from: 0, tint: '255,170,90', tintA: 0.16, particle: 'spore', pColor: '255,210,140', amb: ['firefly'], mood: [0.1, 0, 0.8],
    themes: [
      { name: 'Wohnstube', hang: ['root_lamp', 'roots_hang', 'root_lamp'], floor: ['rug', 'bookshelf', 'honey_pot', 'tea_kettle'], wall: ['round_window', 'round_door', 'lantern_wall'] },
      { name: 'Vorratskammer', hang: ['root_lamp', 'hammock'], floor: ['honey_pot', 'jar_shelf', 'clay_pot', 'candle'], wall: ['jar_shelf', 'round_window'] },
    ] },
  // Runde 10: alte Maschinenhalle neben den Obsidian-Tiefen
  { rock: 'obsidian', name: 'Uhrwerkhalle', id: 'uhr', mid: 'uhr', bg: 'obsidian', midAlt: 'obsidian', from: 0, tint: '230,170,80', tintA: 0.18, particle: 'dust', pColor: '255,220,150', amb: ['mist'], mood: [0.45, 0.25, 0.9],
    themes: [
      { name: 'Zahnradwerk', hang: ['pendulum', 'brass_lamp'], floor: ['gear_big', 'cog_pile', 'gear_small', 'steam_pipe'], wall: ['clock_face', 'gear_small'] },
      { name: 'Uhrmacherstube', hang: ['brass_lamp', 'pendulum'], floor: ['cog_pile', 'steam_pipe', 'candle'], wall: ['cuckoo', 'clock_face'] },
    ] },
];
/** Alle Höhlen-Arten: erst die 12 nach Tiefe, dann die Seitenhöhlen. */
export const ALL_CAVES: Biome[] = [...CAVES, ...SIDE_CAVES];

/** Klang je Höhlen-Art (Hall, Echo, Helligkeit), z. B. viel Hall in der Eishöhle, dumpf in der Magmakammer. */
const MOOD: Record<string, [number, number, number]> = {
  dirt: [0.05, 0, 0.9], pilz: [0.15, 0.2, 0.95], loam: [0.1, 0, 0.85], knochen: [0.3, 0.12, 0.85], stone: [0.35, 0.15, 1],
  see: [0.45, 0.3, 1.05], hardstone: [0.4, 0.12, 1.15], eis: [0.65, 0.2, 1.2], obsidian: [0.3, 0.1, 0.8], riss: [0.5, 0.35, 1.1],
  magma: [0.1, 0, 0.6], asche: [0.2, 0.05, 0.7],
};
// Runde 9: Kern-Deko leuchtet
const KERN_GLOW: Record<string, [string, number]> = { core_crystal: ['255,120,80', 11], core_vent: ['255,150,60', 12], void_rift: ['180,120,255', 13], void_shard: ['200,170,255', 9] };
// Runde 10: Deko der neuen Kern-Höhlen und der Uhrwerkhalle leuchtet
const DEEP_GLOW: Record<string, [string, number]> = {
  core_spire: ['255,140,70', 8], ember_flower: ['255,90,60', 9], fire_pillar: ['255,160,80', 14], star_lantern: ['255,226,122', 12], star_geode: ['255,226,122', 9],
  heart_beat: ['255,106,180', 13], heart_vein: ['255,106,180', 7], heart_root: ['255,140,200', 8], prism: ['200,240,255', 11], halo_ring: ['220,250,255', 12],
  void_jelly: ['200,170,255', 11], brass_lamp: ['255,201,103', 13],
};
export function caveMood(b: Biome): [number, number, number] { return b.mood ?? MOOD[b.id] ?? [0.1, 0, 1]; }

/** Die 6 Zonen: jeweils die erste Höhlen-Art ihres Gesteins (Namen wie ZONES in data/zones.ts). */
export const BIOMES: Biome[] = CAVES.filter((c, i) => CAVES.findIndex(o => o.rock === c.rock) === i);

const BY_ROCK: Record<string, number> = Object.fromEntries(BIOMES.map((b, i) => [b.rock, i]));
export function biomeIndex(depth: number): number { return BY_ROCK[oreAt(depth)] ?? 0; }
export function biomeAt(depth: number): Biome { return BIOMES[biomeIndex(depth)]; }

/** Ab hier wechseln sich Magmakammer und Aschefeld ab (alle 40 m). */
const LATE_FROM = 130, LATE_STEP = 40;
/** Index der Magmakammer (danach Aschefeld); Runde 9: dahinter die Kern-Schichten Glutmantel und Leere. */
export const LATE_CAVE = CAVES.findIndex(c => c.id === 'magma');
const KERN_CAVE = CAVES.findIndex(c => c.id === 'kern');
/** Runde 9/10: ab 200 m die Kern-Schichten (Glutmantel, Sternenader, Leere, Urfeuer, Weltenherz, Jenseits). */
const KERN_FROM = 200, VOID_STEP = 50;
/** Runde 10: Höhle je Kern-Schicht (tiefste zuerst). */
const DEEP_CAVES: [number, string][] = [[500, 'jenseits'], [400, 'herz'], [350, 'urfeuer'], [300, 'leere'], [250, 'stern'], [200, 'kern']];
const CAVE_ID: Record<string, number> = Object.fromEntries(CAVES.map((c, i) => [c.id, i]));
/** Runde 10: eigenes Gestein je Kern-Schicht (Block-Animation `deep_<id>`, nur Optik; null über 200 m). */
export function deepRock(depth: number): string | null {
  for (const [d, id] of DEEP_CAVES) if (depth >= d) return 'deep_' + (id === 'kern' ? 'kern' : id);
  return null;
}
/** Höhlen-Art einer Tiefe. Wächst mit der Tiefe; unten wechseln sich je zwei ab. */
export function caveIndex(depth: number): number {
  if (depth >= KERN_FROM) {
    // Runde 10: jede Kern-Schicht hat ihre Höhle; im Jenseits zeigt sich alle 50 m wieder die Leere
    for (const [d, id] of DEEP_CAVES) if (depth >= d) {
      if (id === 'jenseits' && Math.floor((depth - d) / VOID_STEP) & 1) return CAVE_ID.leere;
      return CAVE_ID[id];
    }
    return KERN_CAVE;
  }
  if (depth >= LATE_FROM) return LATE_CAVE + (Math.floor((depth - LATE_FROM) / LATE_STEP) & 1);
  let i = 0;
  while (i + 1 < CAVES.length && depth >= CAVES[i + 1].from) i++;
  return i;
}
export function caveAt(depth: number): Biome { return CAVES[caveIndex(depth)]; }

/** Leuchtende Deko: Farbe (rgb) und Radius. */
const GLOW: Record<string, [string, number]> = {
  lantern: ['255,177,74', 14], candle: ['255,200,120', 12], mushroom: ['63,240,220', 9], mushroom_glow: ['120,255,200', 10], mushroom_big: ['255,79,180', 10], shroom: ['63,240,220', 8],
  crystal_small: ['189,107,255', 9], gems_teal: ['63,240,220', 9], gems_pink: ['255,79,180', 9], crystal_big: ['150,200,255', 11],
  crystal_cluster: ['170,140,255', 11], glowworms: ['196,255,248', 10], gold_vein: ['255,208,77', 9], coin_pile: ['255,208,77', 10], chest_old: ['255,190,80', 9], idol: ['255,208,77', 8], clover_glow: ['120,255,140', 10], geode: ['200,120,255', 10],
  lava_pool: ['255,120,40', 16], ember_vent: ['255,150,60', 12], purple_vent: ['200,90,255', 12], obsidian_shard: ['180,90,255', 7],
  ...KERN_GLOW,
  ...DEEP_GLOW,
  giant_shroom: ['255,110,210', 12], lily: ['120,255,220', 9], star_shard: ['200,170,255', 13], icicle: ['150,220,255', 5], ice_block: ['150,220,255', 9], ash_pile: ['255,130,60', 7],
};

/** Deterministischer Hash (gleiches Feld = gleiche Deko, auch nach Neuladen). */
export function hash(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0);
}
const REGION = 6;

/** Runde 35: kuratierte Themen an/aus (`?themen=0`). */
export const THEMES_ON = { on: typeof location === 'undefined' || !/[?&]themen=0/.test(location.search) };
/** Feste Zahl je Höhlen-Art, damit zwei Arten nicht dieselben Leit-Themen-Bänder haben. */
export function caveSalt(b: Biome): number { let h = 7; for (const ch of b.id) h = (h * 31 + ch.charCodeAt(0)) | 0; return h & 0xffff; }
/** Familie des Deko-Themas an (x, Tiefe) in Höhle b (für Laternen, Lager, Dinge auf dem Fels). */
export function familyAt(b: Biome, x: number, depth: number): Family {
  if (!THEMES_ON.on || !b.themes.length) return 'wohnlich';
  return familyOf(b.themes[themeIndex(b.themes.length, x, depth, caveSalt(b))].name);
}

export interface DecoPick { kind: string; mount: Mount; theme: string }

/**
 * Was an Zelle i (wenn sie frei ist) als Deko sitzt. solid(x, y) sagt, ob dort Fels ist.
 * Kontrollierter Zufall: Region bestimmt Thema und Dichte, die Lage (Decke, Boden, Wand) bestimmt die Liste.
 */
export function decoAt(cols: number, rows: number, depth0: number, x: number, y: number, solid: (x: number, y: number) => boolean, has: (k: string) => boolean = () => true, depthOf?: (y: number) => number, caveOf?: (x: number, y: number) => Biome): DecoPick | null {
  const depth = depth0 + y;
  // Runde 35: Dichte und Thema je großem Bereich (kuratiert statt bunt gemischt), Vergleich `?themen=0`
  const curated = THEMES_ON.on;
  const rx = Math.floor(x / REGION), ry = Math.floor((depth) / REGION);
  const rh = hash(rx, ry, 7);
  const dens = curated ? areaDensity(x, depth) : [0.08, 0.14, 0.2, 0.28, 0.38][rh % 5];
  const h = hash(x, depth, 3);
  if ((h % 1000) / 1000 >= dens) return null;
  // Abstand halten: keine zwei Deko-Teile direkt nebeneinander in einer Reihe
  if (x > 0 && (hash(x - 1, depth, 3) % 1000) / 1000 < dens && (h & 1)) return null;
  const b = caveOf ? caveOf(x, y) : caveAt(depthOf ? depthOf(y) : depth);
  const theme = curated ? b.themes[themeIndex(b.themes.length, x, depth, caveSalt(b))] : b.themes[(rh >>> 4) % b.themes.length];
  const up = y === 0 || solid(x, y - 1), down = y === rows - 1 || solid(x, y + 1);
  const side = solid(x - 1, y) || solid(x + 1, y) || x === 0 || x === cols - 1;
  const opts: [Mount, string[]][] = [];
  if (down) opts.push(['floor', theme.floor]);
  if (up) opts.push(['hang', theme.hang]);
  if (side && theme.wall.length) opts.push(['wall', theme.wall]);
  if (!opts.length) return null;
  const [mount, list0] = opts[(h >>> 10) % opts.length];
  const list = list0.filter(has);
  if (!list.length) return null;
  return { kind: list[(h >>> 14) % list.length], mount, theme: theme.name };
}

interface SPart { x: number; y: number; vx: number; vy: number; life: number; max: number; k: PKind; c: string; seed: number }

/** Parallaxe: so viel der Kamerabewegung macht die Ebene mit (0 = klebt an der Welt, 1 = klebt am Bildschirm). */
const PAR_FAR = 0.3, PAR_MID = 0.14;
/** Runde 22: wie kräftig das Kachel-Muster der fernen Rückwand über ihrer Grundfarbe liegt (vorher 1). */
export const FAR_DETAIL = 0.5;
/** Runde 22: Anteil der Silhouetten-Kacheln, die frei bleiben (gegen Tapeten-Muster). */
export const MID_GAP = 0.45;
/** Höchstens so viele gleichzeitig (große oder leuchtende Teilchen sind teurer als Staub). */
const MAX_OF: Partial<Record<PKind, number>> = { mist: 7, firefly: 16, bubble: 8 };
/** Kristalle und Eis funkeln ab und zu. */
const SPARKLY = new Set(['crystal_small', 'crystal_big', 'crystal_cluster', 'gems_teal', 'gems_pink', 'geode', 'icicle', 'ice_block', 'star_shard', 'gold_vein', 'obsidian_shard', 'coin_pile', 'idol', 'card_lost']);

export class Scenery {
  private parts: SPart[] = [];
  private count: Partial<Record<PKind, number>> = {};
  private pats = new Map<string, HTMLCanvasElement>();
  private spawnAcc = 0;
  /** farbige Lichter dieses Bildes (Deko, Glühwürmchen, Lava-Blasen): x, y, Farbe, Radius */
  /** farbige Lichter dieses Bildes (auch für die warme Licht-Ebene in ambience.ts) */
  colLights: [number, number, string, number][] = [];

  /** Welche Höhlen-Art wo zu sehen ist (weiche Übergänge, Seitenhöhlen), je Feld einmal gerechnet */
  readonly map = new CaveMap();
  readonly wonders: Wonders;
  /** Runde 22: Relief/Schatten/Tropfsteine über der Rückwand (`?wand=0`). */
  readonly wall = new BackWall();
  private moodT = 0;

  constructor(private g: Game) { this.wonders = new Wonders(g); }

  /** Höhlen-Art einer Zelle des aktuellen Feldes (mit weichen Übergängen und Seitenhöhlen). */
  caveCell(x: number, y: number): Biome { return ALL_CAVES[this.map.sync(this.g.field).cell(x, y)]; }
  /** Runde 35: kuratierte Themen an/aus (für Vergleichsbilder; sonst `?themen=0`). */
  setThemes(on: boolean) { THEMES_ON.on = on; }
  /** Runde 35: Familie des Deko-Themas an Feld-Zelle (x, y). */
  family(x: number, y: number): Family { return familyAt(this.caveCell(x, y), x, this.g.field.depth0 + y); }
  /** Runde 35: Darf hier ein Krümel-Lager stehen (nur wo es zum Thema passt)? */
  campOk(x: number, y: number): boolean { return !this.g.rockscape?.sceneNear(x, y, 1) && keeps(campShare(this.family(x, y)), x, this.g.field.depth0 + y, 1); }
  /** Runde 35: Darf hier eine Wandlaterne hängen? */
  lampOk(x: number, y: number): boolean { return keeps(lampShare(this.family(x, y)), x, this.g.field.depth0 + y, 2); }

  /** Bekannte Deko-Sprites (neue Namen aus der Grafik-Runde 2 erst, wenn sie da sind). */
  has = (k: string) => (hasSheet('cave_deco') && hasAnim('cave_deco', k)) || FALLBACK.has(k);

  /** Neue Zone erreicht? Dann ein Banner (einmal pro Lauf und Zone). */
  update(dt: number) {
    const g = this.g, f = g.field;
    const zone = biomeIndex(Math.max(0, (g.s.run?.maxDepth ?? g.s.totals.maxDepth) - 1));
    if (g.s.village.zone === undefined) g.s.village.zone = zone; // beim Laden kein Banner
    const seen = g.s.village.zone;
    if (zone > seen) {
      g.s.village.zone = zone;
      const b = BIOMES[zone];
      g.splash = { label: 'Neue Zone', text: b.name, sub: 'neue Deko, neue Stimmung, neue Schätze', color: `rgb(${b.pColor})`, life: 3.6, max: 3.6 };
      g.s.village.cave = caveIndex(Math.max(0, (g.s.run?.maxDepth ?? g.s.totals.maxDepth) - 1));
    }
    // neue Höhlen-Art innerhalb der Zone: nur eine kleine Meldung
    const cave = caveIndex(Math.max(0, (g.s.run?.maxDepth ?? g.s.totals.maxDepth) - 1));
    if (g.s.village.cave === undefined) g.s.village.cave = cave;
    if (cave !== g.s.village.cave) {
      if (cave > g.s.village.cave || cave >= LATE_CAVE) g.rewards?.toast({ text: `Neue Höhle: ${CAVES[cave].name}`, sub: `Zone ${BIOMES[zone].name}`, life: 4.2, color: `rgb(${CAVES[cave].pColor})`, quiet: g.calmStart() });
      g.s.village.cave = cave;
    }
    this.wonders.update(dt);
    this.updateMood(dt);
    if (g.headless) return; // Turbo-Sim: Höhlen-Partikel sind reine Optik
    // Partikel je Höhlen-Art in sichtbaren, freien Zellen
    const t = g.time;
    const cnt: Partial<Record<PKind, number>> = {};
    let n = 0;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      switch (p.k) {
        case 'drip': p.vy += 160 * dt; if (p.life < 0.05 && p.max > 0) this.splash(p); break;
        case 'spore': case 'dust': p.vx = Math.sin(t * 0.8 + p.seed * 9) * 4; break;
        case 'flake': p.vx = Math.sin(t * 1.3 + p.seed * 9) * 6; break;
        case 'ember': p.vx += (Math.random() - 0.5) * 30 * dt; break;
        case 'firefly':
          // gemütliches Herumschwirren: zwei überlagerte Schwingungen je Tier
          p.vx = Math.sin(t * 0.7 + p.seed * 40) * 7 + Math.sin(t * 1.9 + p.seed * 13) * 4;
          p.vy = Math.cos(t * 0.9 + p.seed * 23) * 5 + Math.sin(t * 2.3 + p.seed * 7) * 2;
          break;
      }
      cnt[p.k] = (cnt[p.k] || 0) + 1;
      this.parts[n++] = p;
    }
    this.parts.length = n;
    this.count = cnt;
    this.spawnAcc += dt * 16;
    const view = this.view();
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.parts.length > 130 || !view) continue;
      const cx = view.c0 + Math.floor(Math.random() * (view.c1 - view.c0 + 1));
      const cy = view.r0 + Math.floor(Math.random() * (view.r1 - view.r0 + 1));
      const i = f.at(cx, cy);
      if (i < 0 || f.isAlive(i)) continue;
      const b = this.caveCell(cx, cy);
      // zwei von drei Teilchen sind die Grundstimmung, der Rest die besonderen Animationen
      const k = b.amb.length && Math.random() < 0.34 ? b.amb[Math.floor(Math.random() * b.amb.length)] : b.particle;
      if ((this.count[k] || 0) >= (MAX_OF[k] ?? 999) * FX.count) continue;
      const x = f.left + cx * BLOCK + Math.random() * BLOCK, y = cy * BLOCK + Math.random() * BLOCK;
      const before = this.parts.length;
      this.spawn(k, b.pColor, x, y, cy, cx);
      if (this.parts.length > before) this.count[k] = (this.count[k] || 0) + 1;
    }
  }

  /**
   * Musik passt sich der Höhle in der Bildmitte an (Hall in der Eishöhle, dumpf in der Magmakammer …)
   * und meldet beim ersten Blick in eine Seitenhöhle deren Namen.
   */
  private updateMood(dt: number) {
    this.moodT -= dt;
    if (this.moodT > 0) return;
    this.moodT = 0.6;
    const g = this.g, f = g.field;
    const cx = Math.floor((g.camX - f.left) / BLOCK), cy = Math.floor(g.camY / BLOCK);
    const inside = g.camY > 0 && cx >= -4 && cx < f.cols + 4;
    const b = inside ? this.caveCell(Math.max(0, Math.min(f.cols - 1, cx)), Math.max(0, Math.min(f.rows - 1, cy))) : null;
    const m = b ? caveMood(b) : [0.06, 0, 1] as [number, number, number];
    // erst beim Spielen laden (der Ton-Teil braucht den Browser, Tests laufen ohne)
    if (!g.headless) void import('../sfx').then(x => x.setCaveMood(m), () => {});
    // Seitenhöhle im Bild, an einer offenen Stelle? Dann einmalig ein Hinweis
    const v = this.view();
    if (!v) return;
    const seen = (g.s.wonders ??= {});
    for (let n = 0; n < 24; n++) {
      const x = v.c0 + Math.floor(Math.random() * (v.c1 - v.c0 + 1)), y = v.r0 + Math.floor(Math.random() * (v.r1 - v.r0 + 1));
      const i = f.at(x, y);
      if (i < 0 || f.hp[i] > 0) continue;
      const c = this.caveCell(x, y);
      if (!SIDE_CAVES.includes(c) || seen[`cave:${c.id}`]) continue;
      seen[`cave:${c.id}`] = Date.now();
      g.rewards.toast({ text: `Seitenhöhle entdeckt: ${c.name}`, sub: 'eine eigene kleine Welt neben dem Hauptstollen', color: `rgb(${c.pColor})`, quiet: g.calmStart() });
      break;
    }
  }

  private spawn(k: PKind, c: string, x: number, y: number, cy: number, cx: number) {
    const f = this.g.field;
    const seed = Math.random();
    const free = (xx: number, yy: number) => { const j = f.at(xx, yy); return j >= 0 && !f.isAlive(j); };
    switch (k) {
      case 'drip': {
        // Tropfen fallen nur von der Decke
        if (cy > 0 && free(cx, cy - 1)) return;
        let fall = 1; // wie viele freie Zellen darunter
        while (fall < 8 && cy + fall < f.rows && free(cx, cy + fall)) fall++;
        const yy = cy * BLOCK + 1, dist = fall * BLOCK - 2;
        this.parts.push({ x, y: yy, vx: 0, vy: 0, life: Math.sqrt(2 * dist / 160) + 0.4, max: 1, k, c, seed });
        break;
      }
      case 'bubble': {
        // Lava-Blasen steigen nur aus dem Boden
        if (cy < f.rows - 1 && free(cx, cy + 1)) return;
        this.parts.push({ x, y: (cy + 1) * BLOCK - 8, vx: 0, vy: 0, life: 0.9, max: 0.9, k, c: '255,140,50', seed });
        break;
      }
      case 'mist': {
        const life = 12 + Math.random() * 10;
        this.parts.push({ x, y: (cy + 0.5) * BLOCK + (Math.random() - 0.5) * 6, vx: (seed < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5), vy: 0, life, max: life, k, c, seed });
        break;
      }
      case 'firefly': { const life = 7 + Math.random() * 6; this.parts.push({ x, y, vx: 0, vy: 0, life, max: life, k, c, seed }); break; }
      case 'flake': { const life = 4 + Math.random() * 3; this.parts.push({ x, y, vx: 0, vy: 5 + Math.random() * 5, life, max: life, k, c, seed }); break; }
      case 'ember': this.parts.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 14, life: 1.5 + Math.random() * 2, max: 3.5, k, c: '255,150,60', seed }); break;
      case 'ash': this.parts.push({ x, y, vx: (Math.random() - 0.5) * 4, vy: 4 + Math.random() * 5, life: 2 + Math.random() * 2, max: 4, k, c, seed }); break;
      case 'glint': this.parts.push({ x, y, vx: 0, vy: 0, life: 0.6 + Math.random() * 0.6, max: 1.2, k, c, seed }); break;
      default: this.parts.push({ x, y, vx: 0, vy: k === 'spore' ? -4 : -1.5 - Math.random() * 2, life: 2.5 + Math.random() * 3, max: 1, k, c, seed });
    }
  }

  private splash(p: SPart) {
    p.max = 0;
    for (let n = 0; n < 3; n++) this.parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.3, max: 0, k: 'glint', c: p.c, seed: 0 });
  }

  /** Sichtbarer Zellbereich des Feldes. */
  private view(): { c0: number; c1: number; r0: number; r1: number } | null {
    const g = this.g, f = g.field;
    const [wx0, wy0] = g.toWorld(0, 0), [wx1, wy1] = g.toWorld(g.viewW, g.viewH);
    const c0 = Math.max(0, Math.floor((wx0 - f.left) / BLOCK) - 1), c1 = Math.min(f.cols - 1, Math.floor((wx1 - f.left) / BLOCK) + 1);
    const r0 = Math.max(0, Math.floor(wy0 / BLOCK) - 1), r1 = Math.min(f.rows - 1, Math.floor(wy1 / BLOCK) + 1);
    return c0 > c1 || r0 > r1 ? null : { c0, c1, r0, r1 };
  }

  /** Lichtpunkte der leuchtenden Deko dieses Bildes (x, y, Radius): der Dunkel-Pass in game.ts hellt dort auf. */
  lights: [number, number, number][] = [];

  // ---------------- Zeichnen ----------------
  /**
   * Hinter den Blöcken, drei Ebenen mit Parallaxe: ferne Felswand, mittlere Silhouetten
   * (Tropfsteine, Säulen, Kristalle …) und vorn die Deko, die fest an der Welt sitzt.
   */
  renderBack(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = this.view();
    this.lights.length = 0;
    this.colLights.length = 0;
    if (!v) return;
    // ganze Bildschirm-Pixel, sonst flimmern die Kacheln beim Scrollen
    const snap = (n: number) => Math.round(n * g.zoom) / g.zoom;
    // Höhlen-Karte in 4-px-Teilen: gleiche Höhlen-Art je Zeile zu Streifen, gleiche Streifen untereinander zu Rechtecken
    const map = this.map.sync(f);
    const sc0 = v.c0 * SUB, sc1 = (v.c1 + 1) * SUB, sr0 = v.r0 * SUB, sr1 = (v.r1 + 1) * SUB, P = BLOCK / SUB;
    const rects = new Map<number, [number, number, number, number][]>();
    let prev: number[] = [];
    const runsOf = (sy: number) => {
      const out: number[] = [];
      let st = sc0, cv = map.sub(sc0, sy);
      for (let sx = sc0 + 1; sx <= sc1; sx++) {
        const c2 = sx < sc1 ? map.sub(sx, sy) : -1;
        if (c2 !== cv) { out.push(st, sx, cv); st = sx; cv = c2; }
      }
      return out;
    };
    let startY = sr0;
    for (let sy = sr0; sy <= sr1; sy++) {
      const runs = sy < sr1 ? runsOf(sy) : [];
      const same = runs.length === prev.length && runs.every((n, k) => n === prev[k]);
      if (!same) {
        for (let k = 0; k < prev.length; k += 3) {
          const list = rects.get(prev[k + 2]) ?? [];
          list.push([f.left + prev[k] * P, startY * P, (prev[k + 1] - prev[k]) * P, (sy - startY) * P]);
          rects.set(prev[k + 2], list);
        }
        prev = runs; startY = sy;
      }
    }
    const midOk = g.zoom >= 0.5;
    // Runde 22: ferne Rückwand je Feld einmal gemalt (weiche Grenzen, Relief, Schatten am Fels) statt Kacheln je Höhle
    if (!g.headless && this.calmOn) this.syncCalm(map);
    this.wall.calmSat = !g.headless && this.calmOn && this.calmRows ? this.calmRows.sat : null;
    this.wall.toneTag = g.weltLook.id; // Runde 47: Aussehen je Welt
    this.wall.toneFn ??= (c, w, h) => g.weltLook.paintWall(c, w, h);
    this.wall.toneCol = g.weltLook.look;
    const farOf = (ci: number) => this.layer(ALL_CAVES[ci], 'far', true);
    const baked = !g.headless && this.wall.render(f, map, farOf);
    // Runde 54: neue Ebene, Bild noch nicht fertig → ruhige Fläche ohne Treppen; danach blendet das Bild samt Ferne ein
    const wait = !g.headless && this.wall.on && !baked, fade = baked ? this.wall.fade : 1;
    if (wait || fade < 1) {
      this.wall.quick(ctx, f, map, farOf, f.left + v.c0 * BLOCK, v.r0 * BLOCK, (v.c1 - v.c0 + 1) * BLOCK, (v.r1 - v.r0 + 1) * BLOCK);
      if (this.calmOn) this.renderCalm(ctx, v, 'sat');
    }
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * fade;
    if (baked) this.wall.draw(ctx, f);
    if (wait) rects.clear();
    for (const [ci, list] of rects) {
      const cave = ALL_CAVES[ci];
      const far = baked ? null : this.layer(cave, 'far');
      // Taschen (kleine Flächen) ohne Silhouetten und ferne Kulisse: deren harte Kanten sähe man sonst als Treppe
      const pocket = baked && !this.wall.major.has(ci);
      const mid = midOk && !pocket ? this.layer(cave, 'mid') : null;
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      ctx.save();
      ctx.beginPath();
      // ein halbes Pixel Überlapp, sonst blitzen feine Nähte zwischen zwei Höhlen-Arten
      for (const [x, y, w, h] of list) { ctx.rect(x - 0.25, y - 0.25, w + 0.5, h + 0.5); bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x + w); by1 = Math.max(by1, y + h); }
      ctx.clip();
      if (baked) { /* schon im Rückwand-Bild */ }
      else if (far) tile(ctx, far, snap(f.left + g.camX * PAR_FAR), snap(g.camY * PAR_FAR), bx0, by0, bx1 - bx0, by1 - by0, false);
      else { ctx.fillStyle = `rgba(${cave.tint},${cave.tintA})`; ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0); }
      // weit rausgezoomt erkennt man die Silhouetten nicht mehr: dann sparen wir sie uns
      if (mid) {
        if (this.wall.on && this.groupsOn) { if (!baked) this.midGroups(ctx, mid, snap(f.left + g.camX * PAR_MID), snap(g.camY * PAR_MID), bx0, by0, bx1 - bx0, by1 - by0, cave.from, ci); }
        else if (this.wall.on) tileSparse(ctx, mid, snap(f.left + g.camX * PAR_MID), snap(g.camY * PAR_MID), bx0, by0, bx1 - bx0, by1 - by0, cave.from);
        else tile(ctx, mid, snap(f.left + g.camX * PAR_MID), snap(g.camY * PAR_MID), bx0, by0, bx1 - bx0, by1 - by0, false);
      }
      // Runde 16: ferne Kulisse der tiefsten Höhlen (Aschefeld, Urfeuer, Leere)
      const soft = baked ? this.wall.soft.get(ci) : undefined;
      if (!pocket && !soft) g.deepVista.paint(ctx, cave.id, bx0, by0, bx1 - bx0, by1 - by0);
      ctx.restore();
      if (mid && baked && this.wall.on && this.groupsOn) this.midGroups(ctx, mid, snap(f.left + g.camX * PAR_MID), snap(g.camY * PAR_MID), bx0 - BLOCK, by0 - BLOCK, bx1 - bx0 + BLOCK * 2, by1 - by0 + BLOCK * 2, cave.from, ci, soft);
      // Runde 48: mit derselben weichen Kante wie die Rückwand statt an den 4-px-Teilen abgeschnitten (graue Klötze)
      if (!pocket && soft) g.deepVista.paint(ctx, cave.id, bx0 - BLOCK, by0 - BLOCK, bx1 - bx0 + BLOCK * 2, by1 - by0 + BLOCK * 2, soft);
    }
    ctx.globalAlpha = ga;
    // die gemalte Rückwand hat schon weiche Grenzen; der Farbsaum gäbe dort nur helle Ränder
    // (auch nicht für die paar Bilder, bis die gemalte Rückwand einer neuen Ebene fertig ist: ~200 ms für nichts)
    if (!this.wall.on) this.renderBleed(ctx, map);
    this.renderHaze(ctx, v);
    if (!g.lite) this.g.deepDetail.renderBack(ctx);
    this.wonders.render(ctx, this.colLights, this.lights);
    if (!g.headless && this.calmOn) this.renderCalm(ctx, v, baked || wait ? 'dim' : 'all');
    this.renderDeco(ctx, v);
  }

  /** Runde 35: Silhouetten in Gruppen mit Lücken statt Kachel-Takt (`?gruppen=0` oder `game.scenery.groupsOn = false` zum Vergleich). */
  groupsOn = typeof location === 'undefined' || !/[?&]gruppen=0/.test(location.search);
  /** Runde 51: Rückwand überall Höhle (keine Hügel, Horizonte, Bäume, Himmel). Vergleich `?hoehle=0`. */
  caveOnly = typeof location === 'undefined' || !/[?&]hoehle=0/.test(location.search);
  private pieces = new Map<string, { c: HTMLCanvasElement[]; sizes: [number, number][] }>();
  private midTmp: HTMLCanvasElement | null = null;

  /** Teile einer Silhouetten-Kachel (Brustkorb, Eisnadel-Bündel …) einzeln ausgeschnitten, einmal je Kachel und Welt. */
  private piecesOf(mid: HTMLCanvasElement, ci: number) {
    const look = this.g.weltLook.look, key = ci + '|' + this.g.weltLook.id + '|' + this.caveOnly;
    let P = this.pieces.get(key);
    if (P) return P;
    const w = mid.width, h = mid.height, d = mid.getContext('2d')!.getImageData(0, 0, w, h).data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3];
    P = { c: [], sizes: [] };
    for (const p of tilePieces(alpha, w, h)) {
      if (this.caveOnly && !cavePiece(ALL_CAVES[ci].mid, p, w)) continue;
      const c = document.createElement('canvas');
      c.width = p.w; c.height = p.h;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(mid, -p.x, -p.y); x.drawImage(mid, w - p.x, -p.y);
      const im = x.getImageData(0, 0, p.w, p.h);
      // Runde 49: in einer neuen Welt tragen auch die fernen Umrisse deren Farbe (vorher blaue Kristalle in der Goldwelt)
      if (look) {
        x.globalCompositeOperation = 'color'; x.globalAlpha = look.wallA; x.fillStyle = look.wall;
        x.fillRect(0, 0, p.w, p.h);
        const to = x.getImageData(0, 0, p.w, p.h).data;
        for (let i = 0; i < to.length; i += 4) if (im.data[i + 3]) { im.data[i] = to[i]; im.data[i + 1] = to[i + 1]; im.data[i + 2] = to[i + 2]; }
        x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      }
      for (let yy = 0; yy < p.h; yy++) for (let xx = 0; xx < p.w; xx++) { const o = (yy * p.w + xx) * 4 + 3; if (im.data[o]) im.data[o] *= cutFade(p, xx, yy); }
      x.putImageData(im, 0, 0);
      P.c.push(c); P.sizes.push([p.w, p.h]);
    }
    this.pieces.set(key, P);
    return P;
  }

  /** `soft`: weiche Fläche dieser Höhlen-Art; Teile an der Grenze laufen damit aus statt an den 4-px-Teilen abgeschnitten zu sein. */
  private midGroups(ctx: CanvasRenderingContext2D, mid: HTMLCanvasElement, ox: number, oy: number, x: number, y: number, w: number, h: number, salt: number, ci: number, soft?: HTMLCanvasElement) {
    const P = this.piecesOf(mid, ci), f = this.g.field, map = this.map, u = BLOCK / SUB;
    for (const s of planStamps(x - ox, y - oy, x + w - ox, y + h - oy, P.sizes, 520 + salt)) {
      const c = P.c[s.piece];
      const X = ox + s.x, Y = oy + s.y, cw = c.width, ch = c.height;
      let whole = !soft;
      if (soft) {
        // liegt das Teil ganz in dieser Höhlen-Art? Dann reicht das fertige Bild
        const a = Math.floor((X - f.left) / u) - 2, b = Math.ceil((X + cw - f.left) / u) + 2, t0 = Math.floor(Y / u) - 2, t1 = Math.ceil((Y + ch) / u) + 2;
        whole = a >= 0 && t0 >= 0 && b < map.w && t1 < map.h;
        for (let j = t0; whole && j <= t1; j += 2) for (let i = a; i <= b; i += 2) if (map.data[j * map.w + i] !== ci) { whole = false; break; }
      }
      if (!whole && soft) {
        const tmp = this.midTmp ??= document.createElement('canvas');
        if (tmp.width < cw || tmp.height < ch) { tmp.width = Math.max(tmp.width, cw); tmp.height = Math.max(tmp.height, ch); }
        const q = tmp.getContext('2d')!, k = soft.width / f.width;
        q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.imageSmoothingEnabled = false;
        if (s.flip) q.setTransform(-1, 0, 0, 1, cw, 0);
        q.drawImage(c, 0, 0);
        q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.imageSmoothingEnabled = true;
        q.drawImage(soft, f.left - X, -Y, soft.width / k, soft.height / k);
        ctx.drawImage(tmp, 0, 0, cw, ch, X, Y, cw, ch);
      } else if (s.flip) { ctx.save(); ctx.translate(X + cw, Y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore(); }
      else ctx.drawImage(c, X, Y);
    }
  }

  /** Runde 28: ruhige Stimmung der tiefen Höhlen (`?tiefe=0` oder `game.scenery.calmOn = false` zum Vergleich). */
  calmOn = typeof location === 'undefined' || !/[?&]tiefe=0/.test(location.search);
  private calmKey = '';
  private calmRows: { sat: Float32Array; dim: Float32Array } | null = null;
  /** Je Reihe ein Wert (Mittel der Höhlen-Arten der Reihe, weich über Nachbar-Reihen), als senkrechter Verlauf gemalt: keine Kanten. */
  private syncCalm(map: CaveMap) {
    const f = this.g.field;
    if (this.calmKey !== map.key || !this.calmRows) {
      this.calmKey = map.key;
      this.calmRows = calmRows(map, f.rows, r => f.rowDepth(r), ci => ALL_CAVES[ci].id);
      this.wall.calmTag = map.key;
    }
  }
  /** `dim`: die Entsättigung steckt schon im Rückwand-Bild (Leistung), dann hier nur noch das Abdunkeln (`multiply`, billig). */
  private renderCalm(ctx: CanvasRenderingContext2D, v: { c0: number; c1: number; r0: number; r1: number }, part: 'all' | 'sat' | 'dim') {
    const f = this.g.field;
    if (!this.calmRows) return;
    const { sat, dim } = this.calmRows;
    const r0 = Math.max(0, v.r0 - 2), r1 = Math.min(f.rows - 1, v.r1 + 2);
    let any = false;
    for (let r = r0; r <= r1; r++) if (sat[r] >= 0.01 || dim[r] >= 0.01) { any = true; break; }
    if (!any) return;
    const y0 = r0 * BLOCK, y1 = (r1 + 1) * BLOCK, x0 = f.left + v.c0 * BLOCK, w = (v.c1 - v.c0 + 1) * BLOCK;
    const grad = (vals: Float32Array, col: string) => {
      const gr = ctx.createLinearGradient(0, y0, 0, y1);
      for (let r = r0; r <= r1; r++) gr.addColorStop(Math.max(0, Math.min(1, ((r + 0.5) * BLOCK - y0) / (y1 - y0))), `rgba(${col},${vals[r].toFixed(3)})`);
      return gr;
    };
    const op = ctx.globalCompositeOperation;
    if (part !== 'dim') {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = grad(sat, '128,128,128');
      ctx.fillRect(x0, y0, w, y1 - y0);
    }
    if (part !== 'sat') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = grad(dim, CALM_TONE);
      ctx.fillRect(x0, y0, w, y1 - y0);
    }
    ctx.globalCompositeOperation = op;
  }


  /** Vergleich ohne weichen Übergang: `?saum=0` oder `game.scenery.bleedOn = false`. */
  bleedOn = typeof location === 'undefined' || !/[?&]saum=0/.test(location.search);
  private bleedKey = '';
  private bleedCv: HTMLCanvasElement | null = null;
  /**
   * Runde 22: weicher Farbübergang an jeder Grenze zweier Höhlen-Arten (auch Seitenhöhlen). Eine kleine Leinwand
   * mit 1 Pixel je 4-px-Teil (je Feld einmal gemalt) wird weich hochskaliert über die Rückwand gelegt: die Farbe
   * der Nachbar-Art läuft ein paar Pixel über die Grenze, so stoßen zwei Flächen nicht mehr hart aneinander.
   */
  private renderBleed(ctx: CanvasRenderingContext2D, map: CaveMap) {
    const g = this.g, f = g.field;
    if (g.headless || !this.bleedOn || typeof document === 'undefined') return;
    if (this.bleedKey !== map.key || !this.bleedCv) {
      this.bleedKey = map.key;
      const { other, near } = bleedMap(map);
      const c = this.bleedCv ?? document.createElement('canvas');
      c.width = map.w; c.height = map.h;
      const x = c.getContext('2d')!, img = x.createImageData(map.w, map.h), d = img.data;
      const tints = ALL_CAVES.map(o => o.tint.split(',').map(Number));
      for (let i = 0; i < other.length; i++) {
        if (other[i] < 0) continue;
        const o = tints[other[i]], r = o[0], gg = o[1], b = o[2];
        d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b;
        d[i * 4 + 3] = Math.round(255 * BLEED_A * near[i] * near[i]);
      }
      x.putImageData(img, 0, 0);
      this.bleedCv = c;
    }
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.bleedCv, f.left, 0, f.cols * BLOCK, f.rows * BLOCK);
    ctx.imageSmoothingEnabled = sm;
  }

  /** Weicher Farbschleier über der Grenze zweier Höhlen-Arten (die Grenze selbst ist schon ausgefranst). */
  private renderHaze(ctx: CanvasRenderingContext2D, v: { c0: number; c1: number; r0: number; r1: number }) {
    const f = this.g.field;
    const x0 = f.left + v.c0 * BLOCK, w = (v.c1 - v.c0 + 1) * BLOCK;
    const reach = Math.max(2, (f.rows / f.span) * 3) * BLOCK;
    for (let r = Math.max(1, v.r0 - 6); r <= Math.min(f.rows - 1, v.r1 + 6); r++) {
      const a = caveIndex(f.rowDepth(r - 1)), b = caveIndex(f.rowDepth(r));
      if (a === b) continue;
      const y = r * BLOCK, A = CAVES[a], B = CAVES[b];
      const gr = ctx.createLinearGradient(0, y - reach, 0, y + reach);
      gr.addColorStop(0, `rgba(${A.tint},0)`);
      gr.addColorStop(0.4, `rgba(${A.tint},0.1)`);
      gr.addColorStop(0.6, `rgba(${B.tint},0.1)`);
      gr.addColorStop(1, `rgba(${B.tint},0)`);
      ctx.fillStyle = gr;
      ctx.fillRect(x0, y - reach, w, reach * 2);
    }
  }

  /**
   * Glühwurm-See: auf dem Boden offener Gänge steht Wasser. Lichter darüber (Glühwürmchen, leuchtende Deko,
   * Wunder) spiegeln sich wackelnd darin, Krümel ziehen beim Waten kleine Ringe.
   */
  private renderLake(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = this.view(), t = g.time;
    if (!v) return;
    // 26.12.: dieselben Seen wie `game.water`, damit ein See beim Auslaufen nicht kurz verschwindet und neue langsam volllaufen
    const runs = g.water.lakes() ?? this.lakeRuns(v.r0, v.r1);
    for (let n = 0; n < runs.length; n += 3) {
      const y = runs[n], x = runs[n + 1], e = runs[n + 2];
      if (y < v.r0 || y > v.r1 || g.water.lakeFill(y, x) < 0.15) continue;
      if (e >= v.c0 && x <= v.c1) this.drawWater(ctx, f.left + x * BLOCK, f.left + (e + 1) * BLOCK, (y + 1) * BLOCK, e - x + 1, t, g.water.lakeFill(y, x));
    }
  }

  /**
   * Seen im Glühwurm-See zwischen den Reihen r0..r1: je See drei Zahlen (Reihe, erste Spalte, letzte Spalte).
   * Runde 11: Wasser nur in echten Mulden. Fester Boden = sichtbarer Fels: keine Schlucht, kein Baum,
   * kein noch nicht aufgebauter Block. Und links und rechts muss eine Wand stehen, sonst schwebt das Wasser
   * über einer Kante (Spanne über den ganzen Feldrand prüfen, nicht nur im Bild).
   * Runde 21: auch von `game.water` benutzt (verschwindet ein See, fließt sein Wasser ab).
   */
  lakeRuns(r0: number, r1: number): number[] {
    const f = this.g.field, out: number[] = [];
    const solid = (x: number, y: number) => {
      const j = f.at(x, y);
      if (j < 0) return true;
      if (f.solid[j]) return !f.isChasm(j);
      return f.hp[j] > 0 && f.built(j) && f.special[j] !== 'tree';
    };
    const open = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && f.hp[j] <= 0 && !f.solid[j]; };
    for (let y = Math.max(0, r0); y <= Math.min(r1, f.rows - 2); y++) {
      let x = 0;
      while (x < f.cols) {
        const wet = (xx: number) => xx < f.cols && open(xx, y) && solid(xx, y + 1) && this.caveCell(xx, y).id === 'see';
        if (!wet(x)) { x++; continue; }
        let e = x;
        while (wet(e + 1)) e++;
        if (solid(x - 1, y) && solid(e + 1, y)) out.push(y, x, e);
        x = e + 1;
      }
    }
    return out;
  }

  private drawWater(ctx: CanvasRenderingContext2D, x0: number, x1: number, bottom: number, len: number, t: number, fill = 1) {
    const lvl = Math.min(BLOCK, Math.max(1, Math.round((5 + Math.min(4, len)) * fill))), top = bottom - lvl, w = x1 - x0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, top, w, lvl);
    ctx.clip();
    const gr = ctx.createLinearGradient(0, top, 0, bottom);
    gr.addColorStop(0, 'rgba(30,110,120,0.55)');
    gr.addColorStop(1, 'rgba(10,30,50,0.75)');
    ctx.fillStyle = gr;
    ctx.fillRect(x0, top, w, lvl);
    // Spiegelbilder: alles Leuchtende über dem Wasser, gestaucht und wackelnd
    for (const [lx, ly, col, r] of this.colLights) {
      if (ly >= top || top - ly > 72 || lx < x0 - 10 || lx > x1 + 10 || r <= 0) continue;
      const ry = top + 1 + (top - ly) * 0.18, wob = Math.sin(t * 2.6 + ly * 0.7) * 1.2;
      const a = 0.55 * (1 - (top - ly) / 80);
      glow(ctx, lx + wob, ry, Math.max(2, r * 0.45), col, a, 'lin');
      ctx.fillStyle = `rgba(${col},${a})`;
      ctx.fillRect(Math.round(lx + wob - 2), Math.round(ry), 4, 1);
    }
    // glitzernde Oberfläche
    for (let x = x0; x < x1; x += 2) {
      const k = Math.sin(x * 0.35 + t * 1.7) + Math.sin(x * 0.13 - t * 0.9);
      if (k > 0.6) { ctx.fillStyle = `rgba(170,255,240,${0.25 + 0.2 * (k - 0.6)})`; ctx.fillRect(x, top, 2, 1); }
    }
    drawFish(ctx, x0, x1, top, bottom, t, false); // Runde 11: Leuchtfische
    ctx.restore();
    ctx.fillStyle = 'rgba(150,255,235,0.18)';
    ctx.fillRect(x0, top, w, 1);
    drawFish(ctx, x0, x1, top, bottom, t, true);
    this.g.snug.drawMist(ctx, x0, x1, top, t); // Runde 18: Nebelschwaden über dem See
    // Krümel im Wasser: kleine Ringe
    for (const k of this.g.krumel) {
      if (k.x < x0 || k.x > x1 || Math.abs(k.y - bottom) > 12) continue;
      const ph = (t * 0.8 + (k.x * 0.013) % 1) % 1;
      ctx.strokeStyle = `rgba(170,255,240,${0.4 * (1 - ph)})`;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.ellipse(k.x, top + 0.5, 2 + ph * 7, 0.6 + ph * 1.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Vor den Blöcken: farbiges Licht der Deko auf dem Fels, Partikel, Namen der Höhlen-Arten am Rand. */
  renderFront(ctx: CanvasRenderingContext2D) {
    const f = this.g.field, t = this.g.time;
    const fx = hasSheet('cave_fx'), mistOk = hasSheet('cave_mist');
    for (const p of this.parts) {
      const a = Math.min(1, p.life * 2);
      switch (p.k) {
        case 'drip': ctx.fillStyle = `rgba(${p.c},${0.8 * a})`; ctx.fillRect(p.x, p.y, 1, 2); break;
        case 'glint': {
          const s = Math.sin((p.life / Math.max(0.01, p.max || 1)) * Math.PI);
          ctx.fillStyle = `rgba(${p.c},${0.9 * s})`; ctx.fillRect(p.x, p.y, 1, 1);
          if (s > 0.7) { ctx.fillRect(p.x - 1, p.y, 3, 1); ctx.fillRect(p.x, p.y - 1, 1, 3); }
          break;
        }
        case 'ember': ctx.fillStyle = `rgba(${p.c},${0.9 * a})`; ctx.fillRect(p.x, p.y, 1, 1); break;
        case 'firefly': {
          // blinkt langsam, wirft einen kleinen farbigen Schein
          const fade = Math.min(1, p.life, p.max - p.life);
          const on = (0.45 + 0.55 * Math.max(0, Math.sin(t * 2.2 + p.seed * 50))) * fade;
          if (fx) drawSprite(ctx, 'cave_fx', 'firefly', t + p.seed * 5, p.x, p.y, { alpha: 0.5 + 0.5 * on, smooth: true });
          else { ctx.fillStyle = `rgba(${p.c},${on})`; ctx.fillRect(p.x, p.y, 1, 1); }
          glow(ctx, p.x, p.y, 7, p.c, 0.5 * on, 'lin');
          this.colLights.push([p.x, p.y, p.c, 7 * on]);
          this.lights.push([p.x, p.y, 8 * on]);
          break;
        }
        case 'bubble': {
          const k = 1 - p.life / p.max;
          if (fx) drawSprite(ctx, 'cave_fx', 'bubble', 0, p.x, p.y, { frame: Math.min(4, Math.floor(k * 5)) });
          else { ctx.fillStyle = `rgba(${p.c},${1 - k})`; ctx.fillRect(p.x - 1, p.y + 4 - k * 4, 3, 2); }
          this.colLights.push([p.x, p.y + 4, p.c, 6 + 6 * k]);
          break;
        }
        case 'mist': {
          if (!mistOk) break;
          const fade = Math.min(1, p.life / 3, (p.max - p.life) / 3);
          drawSprite(ctx, 'cave_mist', p.seed < 0.5 ? 'mist_1' : 'mist_2', 0, p.x, p.y, { alpha: 0.1 * fade, tint: `rgb(${p.c})`, flip: p.seed * 4 % 1 < 0.5 });
          break;
        }
        case 'flake':
          if (fx) drawSprite(ctx, 'cave_fx', 'flake', t + p.seed * 3, p.x, p.y, { alpha: 0.8 * a });
          else { ctx.fillStyle = `rgba(${p.c},${0.8 * a})`; ctx.fillRect(p.x, p.y, 1, 1); }
          break;
        default:
          ctx.fillStyle = `rgba(${p.c},${(p.k === 'spore' ? 0.6 : 0.35) * a})`;
          ctx.fillRect(p.x, p.y, 1, 1);
      }
    }
    this.renderLake(ctx);
    // farbiges Licht: liegt über den Blöcken, färbt also den Fels ringsum (Runde 49: immer alle. Vorher bei vielen nur
    // jedes zweite, beim Scrollen wechselte dann, welche an waren, und die Lichter sprangen)
    glowMany(ctx, this.colLights, 0.16, 3.2);
    // Grenze zwischen zwei Höhlen-Arten: Name am linken Rand
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'right';
    ctx.font = '6px Silkscreen, monospace';
    for (let r = 1; r < f.rows; r++) {
      const a = caveIndex(f.rowDepth(r - 1)), b = caveIndex(f.rowDepth(r));
      if (a === b) continue;
      const y = r * BLOCK;
      const bm = CAVES[b];
      ctx.fillStyle = `rgba(${bm.pColor},${0.5 + 0.2 * Math.sin(t * 2)})`;
      ctx.fillRect(f.left - 10, y, 6, 1);
      // Runde 49: unter der Tiefen-Zahl (alle 5 Reihen), sonst liegen beide Schriften übereinander
      outlined(ctx, bm.name, f.left - 12, r % 5 === 0 ? y : r % 5 === 1 ? y + 5 : y - 1);
    }
    ctx.textAlign = 'left';
  }

  /** Deko in sichtbaren, freien Zellen (nur der sichtbare Ausschnitt wird geprüft). */
  private renderDeco(ctx: CanvasRenderingContext2D, v: { c0: number; c1: number; r0: number; r1: number }) {
    const g = this.g, f = g.field, t = g.time;
    const solid = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && f.hp[j] > 0; };
    const depthOf = (y: number) => f.rowDepth(y);
    const caveOf = (x: number, y: number) => this.caveCell(x, y);
    const lights = this.colLights;
    const own = hasSheet('cave_deco'), fx = hasSheet('cave_fx');
    for (let y = v.r0; y <= v.r1; y++)
      for (let x = v.c0; x <= v.c1; x++) {
        const i = y * f.cols + x;
        if (f.hp[i] > 0 || this.g.rockscape?.sceneNear(x, y, 0)) continue; // Runde 36b: Szene hat den Platz
        const d = decoAt(f.cols, f.rows, f.depth0, x, y, solid, this.has, depthOf, caveOf);
        if (!d) continue;
        const cx = f.left + x * BLOCK + BLOCK / 2, cy = y * BLOCK + BLOCK / 2;
        const h = hash(x, f.depth0 + y, 5);
        const flip = (h & 2) > 0 && d.kind !== 'rails';
        if (own && hasAnim('cave_deco', d.kind)) {
          // fps 0 = Bild-Varianten (Runde 7): fest per Hash eine wählen
          const va = sheets.cave_deco?.animations[d.kind];
          drawSprite(ctx, 'cave_deco', d.kind, t + (h % 97) / 13, cx, cy, { flip, frame: va && va.fps === 0 && va.frames.length > 1 ? (h >>> 3) % va.frames.length : undefined });
        }
        else drawFallback(ctx, d.kind, d.mount, cx, cy, t + h, flip);
        if ((d.kind === 'cobweb' || d.kind === 'web_spider') && g.zoom >= 0.9) webGlint(ctx, cx, cy, h, t, flip); // Runde 12: leiser Schimmer
        const gl = GLOW[d.kind];
        // Runde 22: in der ruhigen Tiefe leuchtet nur jede zweite Deko und etwas kleiner (sonst Konfetti aus Lichthöfen)
        if (gl && (!g.calm || (h >>> 5) % 2 === 0)) lights.push([cx, cy + (d.mount === 'hang' ? -4 : 4), gl[0], (gl[1] + 2 * Math.sin(t * (d.kind === 'candle' ? 9 : 2) + i)) * (g.calm ? 0.8 : 1)]);
        // Kristalle, Eis und Gold funkeln kurz auf
        if (fx && SPARKLY.has(d.kind)) {
          const ph = (t * 0.45 + (h % 1000) / 1000) % 1;
          if (ph < 0.09) drawSprite(ctx, 'cave_fx', 'sparkle', 0, cx - 4 + (h >>> 4) % 9, cy - 3 + (h >>> 8) % 8, { frame: Math.floor(ph / 0.09 * 4) });
        }
      }
    for (const [gx, gy, col, r] of lights) {
      glow(ctx, gx, gy, r, col, 0.42, 'lin');
      this.lights.push([gx, gy, r]);
    }
  }

  /**
   * Fertig gemischte Kachel je Höhlen-Art. 'far': Felswand aus zwei Kachel-Varianten, abgedunkelt und
   * in der Farbe der Höhle; 'mid': die durchsichtige Silhouetten-Ebene. Animierte Kacheln (Lavafall) je Frame.
   */
  private layer(cave: Biome, layer: 'far' | 'mid', still = false): HTMLCanvasElement | null {
    const sheet = layer === 'far' ? 'biome_bg' : 'biome_mid';
    if (!hasSheet(sheet) || typeof document === 'undefined') return null;
    // Seitenhöhlen ohne eigene Sprites leihen sich die einer verwandten Höhle (eingefärbt)
    const bgId = hasAnim(sheet, `bg_${cave.id}_1`) || !cave.bg ? cave.id : cave.bg;
    const anim = layer === 'far' ? `bg_${bgId}_1` : hasAnim(sheet, `mid_${cave.mid}`) || !cave.midAlt ? `mid_${cave.mid}` : `mid_${cave.midAlt}`;
    const a = sheets[sheet].animations[anim];
    if (!a) return null;
    const fr = still ? 0 : a.frames.length > 1 ? Math.floor(this.g.time * a.fps) % a.frames.length : 0;
    const key = `${layer}|${cave.id}|${fr}|${this.wall.on ? 1 : 0}`;
    if (this.pats.has(key)) return this.pats.get(key)!;
    const c = document.createElement('canvas');
    const x = c.getContext('2d')!;
    if (layer === 'far') {
      c.width = 512; c.height = 256;
      x.imageSmoothingEnabled = false;
      const calm = this.wall.on;
      // Runde 22 (Rückwand ruhiger): Kachel-Reihen versetzt und gespiegelt, damit keine durchgehenden Streifen entstehen
      const t = calm ? document.createElement('canvas') : c, tx2 = calm ? t.getContext('2d')! : x;
      t.width = 512; t.height = 256; tx2.imageSmoothingEnabled = false;
      for (let ty = 0; ty < 4; ty++) {
        const shift = calm ? (hash(ty, cave.from, 14) % 8) * 8 + 16 : 0;
        for (let tx = 0; tx < 8; tx++) {
          const v2 = `bg_${bgId}_${1 + (hash(tx, ty, 13 + cave.from) & 1)}`;
          const flip = calm && (hash(tx, ty, 15 + cave.from) & 2) === 2;
          for (const wrap of calm ? [0, -512] : [0])
            drawSprite(tx2, sheet, hasAnim(sheet, v2) ? v2 : anim, 0, tx * 64 + 32 + shift + wrap, ty * 64 + 32, { frame: fr, flip });
        }
      }
      if (calm) {
        // Grundfarbe = Mittel der Kacheln, Muster nur noch halb so kräftig darüber
        const px = tx2.getImageData(0, 0, 512, 256).data;
        let r = 0, gg = 0, b = 0, n = 0;
        for (let i = 0; i < px.length; i += 16) { const a = px[i + 3]; r += px[i] * a; gg += px[i + 1] * a; b += px[i + 2] * a; n += a; }
        n = Math.max(1, n);
        x.fillStyle = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
        x.fillRect(0, 0, 512, 256);
        x.globalAlpha = FAR_DETAIL;
        x.drawImage(t, 0, 0);
        x.globalAlpha = 1;
      }
      // dunkler legen, damit Blöcke und Krümel davor gut lesbar bleiben, dann der Farbschleier der Höhle
      x.fillStyle = 'rgba(8,4,18,0.45)';
      x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = `rgba(${cave.tint},${cave.tintA})`;
      x.fillRect(0, 0, c.width, c.height);
    } else {
      const sh = sheets[sheet];
      c.width = sh.frameW; c.height = sh.frameH;
      x.imageSmoothingEnabled = false;
      x.globalAlpha = 0.65;
      drawSprite(x, sheet, anim, 0, c.width / 2, c.height / 2, { frame: 0 });
      // geliehene Silhouette in der Farbe der Seitenhöhle
      if (anim !== `mid_${cave.mid}`) {
        x.globalAlpha = 1;
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = `rgba(${cave.tint},0.45)`;
        x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = 'source-over';
      }
    }
    this.pats.set(key, c);
    return c;
  }
}

/** Füllt das Rechteck (x, y, w, h) mit der Kachel c, verschoben um (ox, oy). Wenige große Bilder sind schneller als ein Muster. */
function tile(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, ox: number, oy: number, x: number, y: number, w: number, h: number, clip = true) {
  const tw = c.width, th = c.height;
  if (clip) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }
  for (let ty = oy + Math.floor((y - oy) / th) * th; ty < y + h; ty += th)
    for (let tx = ox + Math.floor((x - ox) / tw) * tw; tx < x + w; tx += tw) ctx.drawImage(c, tx, ty);
  if (clip) ctx.restore();
}

/** Silhouetten-Kacheln mit Lücken und gespiegelt (fest je Kachel-Platz), damit kein Tapeten-Muster entsteht. */
function tileSparse(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, ox: number, oy: number, x: number, y: number, w: number, h: number, salt: number) {
  const tw = c.width, th = c.height;
  for (let ty = oy + Math.floor((y - oy) / th) * th; ty < y + h; ty += th)
    for (let tx = ox + Math.floor((x - ox) / tw) * tw; tx < x + w; tx += tw) {
      const hh = hash(Math.round((tx - ox) / tw), Math.round((ty - oy) / th), 520 + salt);
      if ((hh % 1000) / 1000 < MID_GAP) continue;
      if (hh & 4096) {
        ctx.save(); ctx.translate(tx + tw, ty); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore();
      } else ctx.drawImage(c, tx, ty);
    }
}

/** Deko ohne Sprite: einfache Pixel-Formen. */
const FALLBACK = new Set(['mushroom', 'shroom', 'crystal_small', 'roots', 'roots_hang', 'bones', 'worm', 'stalagmite', 'stalactite', 'drip', 'clay_pot',
  'crystal_cluster', 'geode', 'obsidian_shard', 'lava_pool', 'ember_vent', 'purple_vent', 'fossil_fish', 'candle', 'puddle', 'cobweb']);

function drawFallback(ctx: CanvasRenderingContext2D, kind: string, mount: Mount, x: number, y: number, t: number, flip: boolean) {
  const s = flip ? -1 : 1;
  const px = (dx: number, dy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + (s > 0 ? dx : -dx - w), y + dy, w, h); };
  const pulse = 0.6 + 0.3 * Math.sin(t * 2);
  switch (kind) {
    case 'mushroom': case 'shroom':
      px(-3, 5, 1, 3, '#5a3a5a'); px(-5, 3, 5, 2, `rgba(255,120,220,${pulse})`); px(2, 6, 1, 2, '#5a3a5a'); px(1, 5, 3, 1, `rgba(120,240,220,${pulse})`); break;
    case 'crystal_small': case 'crystal_cluster':
      px(1, 2, 2, 6, `rgba(110,230,255,${pulse})`); px(3, 4, 2, 4, `rgba(190,140,255,${pulse})`); px(-2, 5, 2, 3, `rgba(110,230,255,${pulse})`); break;
    case 'roots': case 'roots_hang':
      px(-3, -8, 1, 7, '#3a2a2a'); px(-2, -2, 1, 3, '#3a2a2a'); px(2, -8, 1, 5, '#4a3328'); px(3, -4, 1, 2, '#4a3328'); break;
    case 'bones':
      px(-4, 6, 7, 1, '#7a6a7a'); px(-4, 5, 1, 3, '#7a6a7a'); px(2, 5, 1, 3, '#7a6a7a'); break;
    case 'worm': {
      const w = Math.round(Math.sin(t * 3));
      px(mount === 'wall' ? -7 : -3, w, 4, 1, '#c87a8a'); px(mount === 'wall' ? -4 : 0, w - 1, 1, 1, '#e8a0b0'); break;
    }
    case 'stalagmite': px(-2, 2, 4, 6, '#2a2a40'); px(-1, -1, 2, 3, '#34344e'); break;
    case 'stalactite': px(-2, -8, 4, 5, '#2a2a40'); px(-1, -3, 2, 3, '#34344e'); break;
    case 'drip': px(0, -8, 1, 2, `rgba(140,200,255,${pulse})`); break;
    case 'clay_pot': px(-2, 3, 5, 5, '#a8603a'); px(-1, 2, 3, 1, '#c07848'); px(-1, 5, 3, 1, '#7a4028'); break;
    case 'geode': px(-3, 3, 6, 5, '#3a3048'); px(-2, 4, 4, 3, `rgba(200,120,255,${pulse})`); break;
    case 'obsidian_shard': px(-1, 1, 2, 7, '#2a1440'); px(1, 3, 2, 5, '#3a1a58'); px(0, 1, 1, 2, `rgba(200,120,255,${pulse})`); break;
    case 'lava_pool': px(-6, 6, 12, 2, `rgba(255,${100 + 40 * Math.sin(t * 3)},40,0.95)`); px(-4, 5, 8, 1, '#ff9a3a'); break;
    case 'ember_vent': px(-2, 5, 4, 3, '#3a1a14'); px(-1, 4, 2, 1, `rgba(255,150,60,${pulse})`); break;
    case 'purple_vent': px(-2, 5, 4, 3, '#2a1a3a'); px(-1, 4, 2, 1, `rgba(200,90,255,${pulse})`); break;
    case 'fossil_fish': px(-7, -2, 5, 1, '#8a7a6a'); px(-6, -3, 1, 3, '#8a7a6a'); px(-4, -3, 1, 3, '#8a7a6a'); break;
    case 'candle': px(0, 4, 2, 4, '#e8d8c0'); px(0, 2 + Math.round(Math.sin(t * 9)), 2, 2, '#ffb44a'); break;
    case 'puddle': px(-5, 7, 10, 1, `rgba(90,140,220,${0.5 + 0.2 * Math.sin(t)})`); break;
    case 'cobweb': px(-7, -8, 6, 1, 'rgba(200,200,220,0.35)'); px(-7, -8, 1, 6, 'rgba(200,200,220,0.35)'); px(-6, -7, 4, 4, 'rgba(200,200,220,0.12)'); break;
  }
}
