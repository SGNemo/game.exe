// Das Abbau-Feld: ein Block-Raster, das von oben (und von den Seiten) abgebaut wird.
// Je tiefer eine Reihe, desto härter und wertvoller. Ist alles weg, wächst eine neue, tiefere Ebene von unten nach.
import { DEMO, demoHard } from '../data/demo';
import { deckeAt, SLIM, slimHp } from '../data/schlank';
import { rhythmHp } from '../data/rhythm';
import { ZONES, type ZoneOre } from '../data/zones';
import { BLOCK_KINDS, BLOCK_KIND_IDS, isBlockKind, nestCount, type BlockKind } from '../data/blocks';
import { placeGoal, placePockets, reachOk, type Goal, type Pocket } from './expgen';
import { AREAL_BY_ID } from '../data/areale';
import { bandTint, geoFor, lensAt, softNoise, strataShift, type Geo } from './geology';
import { fixKnolle, GEODE_H, GEODE_W, geodeCells, geodeHash, type GeodeArt, type Knolle } from '../data/geode';
import { findGroups, formIsFree, pickShape, FORM_MIN, SHAPES } from './oreforms';
import { nestGrow, rawSpecialSum, specialBoost, specialScale } from '../data/specialcap';
export const BLOCK = 16;
/** Schacht unter dem Dorf: so breit (Blöcke) und so tief (Reihen Erdreich bis zum Feld). */
export const SHAFT_COLS = 5;
export const SHAFT_ROWS = 4;
export const GROUND_Y = -SHAFT_ROWS * BLOCK;

export type Rock = 'grass' | 'dirt' | 'loam' | 'stone' | 'hardstone' | 'obsidian' | 'magma';
/** Erze, die als Adern im ganzen Feld vorkommen (freigeschaltet über das Upgrade „Neue Erze“). */
export const VEIN_ORES = ['coal', 'copper', 'iron', 'crystal', 'gold', 'emerald', 'stardust'] as const;
export const BASE_ORE_TIERS = 2;
export type VeinOre = typeof VEIN_ORES[number];
export type Ore = Rock | VeinOre | ZoneOre;
export const ORE_VALUE: Record<string, number> = { coal: 1.5, copper: 2, iron: 3, crystal: 4, gold: 7, emerald: 10, stardust: 14, ...Object.fromEntries(ZONES.map(z => [z.ore, z.value])) };
const ROCK_ORDER: Rock[] = ['dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma'];
/** Zone (0..5) einer Tiefe, wie die Biome in scenery.ts. */
export function zoneIndex(depth: number): number { return Math.max(0, ROCK_ORDER.indexOf(oreAt(depth))); }
/** Das eigene Erz der Zone in dieser Tiefe (Bernstein, Jade, Saphir, Rubin, Leerkristall, Sonnenstein). */
export function zoneOreAt(depth: number): ZoneOre { return ZONES[zoneIndex(depth)].ore; }
export const ORE_NAME: Record<VeinOre, string> = { coal: 'Kohle', copper: 'Kupfer', iron: 'Eisen', crystal: 'Kristall', gold: 'Gold-Erz', emerald: 'Smaragd', stardust: 'Sternenstaub' };
const ORE_WEIGHT: Record<VeinOre, number> = { coal: 1.2, copper: 1, iron: 0.8, crystal: 0.6, gold: 0.4, emerald: 0.28, stardust: 0.2 };
export type Special = '' | 'gold' | 'bomb' | 'shard' | 'laser' | 'coin' | 'treasure' | 'ultra' | 'tree' | 'cage' | 'amber' | 'burrow' | 'curio' | 'urdruse' | 'rubble' | 'crust' | BlockKind;
/** Sonderblöcke kommen in kleinen Nestern (natürlicher Zufall): Nest-Größe min..max je Art. */
// Runde 11c: Sonderblöcke kleiner, oft auch einzeln (Menge über die Chancen gleich)
const SPECIAL_NEST: Record<string, [number, number]> = { gold: [1, 2], bomb: [1, 3], shard: [1, 2], laser: [1, 1], coin: [1, 3], treasure: [1, 1] };
/** Runde 49: diese Blöcke darf eine Riesen-Geode überdecken (alles Wertvolle bleibt). */
const GEODE_OVER = new Set<string>(['zaeh', 'urgestein', 'coin', 'bomb']);
/** Baum in einer Höhle: weicher als Gestein, gibt Holz statt Erz. */
export const TREE_HP = 0.6;
/** Erz-Dichte: 0 = dünn (wenig Loot), 1 = normal, 2 = dick (viel Loot, etwas härter). */
export type Density = 0 | 1 | 2;
export const DENSITY_VALUE = [0.5, 1, 3];
export const DENSITY_HP = [0.8, 1, 1.5];
export const DENSITY_ANIM = ['_poor', '', '_rich'];
/** Giga-Block (2x2): gemeinsame HP und Wert gegenüber 4 Einzelblöcken. */
export const GIGA_HP = 1.5;
export const GIGA_VALUE = 3; // pro Zelle, also ×12 gegenüber einem Einzelblock (Runde 11c: seltener, dafür reicher)
/**
 * Runde 11c (Wunsch der Person: weniger Belohnungsblöcke, mehr normale Blöcke): nur noch dieser Anteil der Erz-Adern,
 * dafür ist jeder Erz-Block um VEIN_RICH reicher. Erz je Feld bleibt so im Schnitt gleich (etwas weniger).
 */
export const VEIN_SHARE = 0.6;
export const VEIN_RICH = 1.55;

export interface FieldSave {
  cols: number;
  rows: number;
  layer: number;     // wievielte Ebene (0 = erste)
  depth0: number;    // Tiefe der obersten Reihe
  hp: number[];      // Rest-HP, -1 = abgebaut
  special: string[];
  density?: number[];
  vein?: string[];   // Erz-Ader pro Zelle ('' = Gestein)
  torches?: number[];
  link?: number[];   // Giga-Blöcke: Index des Ankers (oben links), sonst -1
  kb?: number;       // Runde 45: tiefster Kern beim Erzeugen (Härte-Verlauf, data/rhythm.ts)
  span?: number;     // so viele Meter ist die Ebene tief (ältere Stände: = rows)
  solid?: number[];  // unabbaubarer Fels (Zellen-Index)
  build?: number[];  // Aufbauten je Zelle (0 = nichts, 1 Leiter, 2 Brücke, 3 Trampolin)
  marks?: number[];  // markierte Blöcke
  exp?: WingSave;    // Expedition: Seitenstollen, Schluchten, Brücken, Fundstellen
  ort?: { id: string; cave: string; hp: number }; // Runde 48: Gegend der Stollenkarte
  seed?: number;     // Zufalls-Saat für die Optik (welliger Gesteins-Übergang)
  geode?: Knolle;    // Runde 49: Riesen-Geode (data/geode.ts)
  shp?: number[];    // Runde 19: gesetzte Erz-Formen als Paare [Zelle, Form-Nummer, …] (nur diese verbinden sich)
  edge?: number[];   // Runde 11d: Zellen außerhalb der unregelmäßigen Feldform (Erdreich, wie Fels)
  spb?: number;      // Runde 36: wie viel stärker Ding-Sonderblöcke wirken (gedeckelter Anteil, data/specialcap.ts)
  pk?: number;       // Runde 30: meiste zählende Blöcke dieser Ebene (für die Ebenen-Leiste „noch X %“)
}

/** Expedition im Feld: Seitenstollen links/rechts hinter einer Schlucht (Spalten am inneren Rand). */
export interface WingSave {
  wl: number; wr: number;     // Spalten je Seite inkl. Schlucht
  loot: number;               // Loot-Faktor im Seitenstollen
  open: [boolean, boolean];   // Brücke fertig (links, rechts)
  bRow: [number, number];     // Reihe der Brücke im Bau / fertig (-1 = keine)
  bProg: [number, number];    // Bau-Fortschritt in s
  caches: number[];           // versteckte Fundstellen (Zellen)
  scanned: number[];          // davon schon geortet
  goal?: Goal | null;         // Expeditions-Ziel im Seitenstollen (Runde 6)
  pockets?: Pocket[];         // Wasser-/Gastaschen (gesperrt, bis gesichert)
  /** Runde 17: Versatz der Schlucht je Reihe (links, rechts), nur nach außen in den Stollen. Fehlt = gerade (alte Stände). */
  cs?: [number[], number[]];
  /** Runde 17: Areal-Art links/rechts (data/areale.ts). Fehlt = alter Seitenstollen (oben offen). */
  ar?: [string, string];
}
/** Schlucht-Breite in Spalten (siehe data/expedition.ts CHASM_W) */
export const CHASM = 2;
/** Runde 31: freistehende Fels-Inseln unter so vielen Zellen werden an Wand/Boden/Fels angebunden oder entfernt */
export const ISLAND_MIN = 6;
/** höchstens so viele Zellen Fels als Brücke zur Wand/zum Boden */
export const ISLAND_LINK = 2;
/** Seitenstollen sind etwas härter */
export const WING_HP_MULT = 1.3;

/** Aufbauten der Krümel in offenen Zellen (aus Holz). */
export const LADDER = 1, BRIDGE = 2, TRAMPOLINE = 3;
/** build-Wert: nachgewachsener Baum auf einem alten Stumpf (zählt nicht für „Ebene geschafft“). 4 = Stumpf (world/build.ts) */
export const REGROWN = 5;

/** Wie viel Struktur ein Feld bekommt (aus Upgrades und Ebene). */
export interface Structure { rock: boolean; caves: number; trees: number }

/**
 * Härte und Wert. Seit Runde 3 hängt die Härte an der Tiefe jeder Reihe (stetig, keine ×1000-Stufe
 * zwischen zwei Ebenen mehr). Mit SIM_LAYERHP (Simulation) gilt die alte Regel: Tiefe der obersten Reihe, nach unten bis ×2.
 * Wert wächst langsamer als Härte.
 */
export const VALUE_GROWTH = 1.03;
/**
 * Härte-Wachstum pro Meter je Zone (Balancing Runde 3): tiefere Zonen werden pro Meter schneller härter.
 * So kann die Stärke, die tiefere Upgrade-Stufen freischalten, nicht davonlaufen (vorher: Schneeball ab ~75 m).
 * Grenzen wie oreAt: Wurzelwerk, Lehmgrube, Tropfsteinhöhle, Kristallgrotte (ab Runde 51 bei 66 m geteilt), Obsidian, Magma.
 */
export const HP_ZONE_DEPTH = [0, 10, 24, 40, 66, 80, 130, 160];
export const HP_ZONE_GROWTH: number[] = (() => {
  const env = (globalThis as { SIM_HPZ?: string }).SIM_HPZ;
  if (env) return String(env).split(',').map(Number);
  const g = Number((globalThis as { SIM_HPG?: number }).SIM_HPG);
  // Runde 9 (Early länger): bis 40 m 1,2 je Meter (vorher 1,14/1,16/1,18), dafür 40-80 m sanfter (1,182 statt 1,22),
  // sodass die Härte bei 80 m genau wie vorher ist. Mid und Late bleiben unverändert.
  // Runde 39b (Wunsch der Person: Wand bei 56 m weg): 40-80 m nur 1,15 je Meter (die letzten Reihen einer Ebene waren
  // ~5× härter als die ersten, dort stand alles still), dafür 80-130 m 1,225; ab 130 m etwas härter als vorher (×1,4).
  // Runde 42: ab 130 m 1,17 statt 1,2 je Meter (Wand bei ~138 m vor dem 1. Kernbruch, Spielweise faul bis 117 min).
  // Runde 43: ab 160 m (erst nach dem 1. Kernbruch erreichbar) 1,13 statt 1,17 je Meter: Wände von 50–85 min nach dem
  // 5.–7. Kernbruch, die Kern-Kraft wuchs langsamer als die Härte (jeder Kernbruch legt den Kern 15–20 m tiefer).
  // Runde 51: im ersten Lauf dauerten die drei Ebenen von 37 bis 67 m je 40–55 min, die danach nur noch 10. Jetzt 40-66 m
  // 1,128 (vorher 1,15), 66-80 m 1,235 und 80-130 m 1,2129, sodass die Härte ab 130 m genau wie vorher ist.
  return g ? HP_ZONE_DEPTH.map(() => g) : [1.2, 1.2, 1.2, 1.128, 1.235, 1.2129, 1.17, 1.11];
})();
const HP_LOG_AT: number[] = (() => {
  // log(Härte) am Anfang jeder Zone
  const out = [0];
  for (let z = 1; z < HP_ZONE_DEPTH.length; z++) out.push(out[z - 1] + (HP_ZONE_DEPTH[z] - HP_ZONE_DEPTH[z - 1]) * Math.log(HP_ZONE_GROWTH[z - 1]));
  return out;
})();
export function hpAt(depth: number): number {
  let z = HP_ZONE_DEPTH.length - 1;
  while (z > 0 && depth < HP_ZONE_DEPTH[z]) z--;
  return 2 * Math.exp(HP_LOG_AT[z] + (depth - HP_ZONE_DEPTH[z]) * Math.log(HP_ZONE_GROWTH[z]));
}
/** Härte-Anstieg innerhalb einer Ebene: oberste Reihe ×1, unterste ×2. */
export function rowRamp(y: number, rows: number): number {
  return 1 + y / Math.max(1, rows - 1);
}
export function valueAt(depth: number): number {
  return Math.pow(VALUE_GROWTH, depth) * (1 + 0.25 * Math.floor(depth / 10));
}
/** Gestein je Tiefe (die Erze kommen als Adern dazu). */
export function oreAt(depth: number): Rock {
  if (depth < 10) return 'dirt'; // Gras gibt es nur oben im Dorf
  if (depth < 24) return 'loam';
  if (depth < 40) return 'stone';
  if (depth < 80) return 'hardstone';
  if (depth < 130) return 'obsidian';
  return 'magma';
}

export interface SpecialChances {
  gold: number; bomb: number; shard: number; laser: number; coin: number; treasure: number; giga: number;
  /** Adern pro 100 Zellen und wie viele Erzsorten freigeschaltet sind (1..4) */
  veins: number; oreTiers: number;
  /** Fels, Höhlen und Bäume (fehlt = keine Struktur) */
  structure?: Structure;
  /** Expedition: Spalten je Seite inkl. Schlucht (0 = keine), Loot-Faktor dort, Zahl versteckter Fundstellen */
  wing?: number; wingLoot?: number; caches?: number;
  /** Anteil der Adern aus dem Zonen-Erz der Tiefe (Runde 3, fehlt = keine) */
  zoneShare?: number;
  /** Block-Arten (zähe und gesperrte Blöcke, data/blocks.ts): Mengen-Faktor (fehlt/0 = keine) */
  blocks?: number;
  /** Ultra-Punkte verstecken (Runde 5: erst nach der Freischaltung; fehlt = ja) */
  ultra?: boolean;
  /** Expedition 2 (Runde 6): Ziel im Seitenstollen, Wasser-/Gastaschen, Extra-Ultra-Punkte */
  goal?: string; pockets?: { wasser: number; gas: number }; ultraExtra?: number;
  /** Runde 17: Areal-Arten links/rechts hinter den Schluchten (data/areale.ts), je Lauf neu */
  areas?: [string, string];
  /** Runde 45: tiefster Kern bisher (Härte-Verlauf späterer Läufe, data/rhythm.ts) */
  best?: number;
  /** Runde 48: Gegend der Stollenkarte (data/stollenkarte.ts): Höhlen-Aussehen und Härte der ganzen Ebene */
  ort?: { id: string; cave: string; hp: number };
}

export class Field {
  /** Runde 48: Gegend der Stollenkarte (fehlt = keine) */
  ort: { id: string; cave: string; hp: number } | undefined;
  /** Runde 36: Ding-Sonderblöcke wirken so viel stärker, wie ihr Anteil beim Erzeugen gedeckelt wurde. */
  spBoost = 1;
  hp: number[] = [];
  maxHp: number[] = [];
  special: Special[] = [];
  density: Density[] = [];
  vein: ('' | VeinOre | ZoneOre)[] = [];
  link: number[] = [];
  /**
   * Runde 19 (Wunsch der Person): große Erz-Formen. Je Zelle die Nummer ihrer Form in `forms` (-1 = keine).
   * Wird aus dem Erz-Bild abgeleitet (nicht gespeichert): gleiche Erz-Blöcke ab FORM_MIN, die zusammenhängen.
   * Eine Form muss erst freigegraben werden (`open`), dann teilt sie sich die Härte und zersplittert am Stück.
   */
  form: Int32Array = new Int32Array(0);
  /** Runde 19: aus welcher gesetzten Form (Erzeugung) eine Erz-Zelle stammt (-1 = keine). Nur diese verbinden sich. */
  shape: Int32Array = new Int32Array(0);
  private shapeNext = 0;
  forms: { cells: number[]; open: boolean }[] = [];
  /** Runde 49: Riesen-Geode dieser Ebene (data/geode.ts) und ihre Nummer in `forms` (-1 = offen oder keine) */
  knolle?: Knolle;
  knolleForm = -1;
  /** Erz-Bild hat sich geändert: Formen beim nächsten Zugriff neu bestimmen */
  formDirty = true;
  flash: number[] = [];
  exposed: boolean[] = [];
  /** Unabbaubarer Fels: zählt als geschlossen, kann nie abgebaut werden. */
  solid: boolean[] = [];
  /** Runde 11d: außerhalb der unregelmäßigen Feldform (zählt wie Fels, wird wie das Erdreich außen gezeichnet) */
  edge: Uint8Array = new Uint8Array(0);
  /** Aufbauten in offenen Zellen: Leiter, Brücke, Trampolin */
  build: number[] = [];
  /** markierte Blöcke (Krümel graben dorthin) */
  marks: number[] = [];
  /** Gesperrte Block-Arten, die gerade offen sind (Werkzeug gekauft, Schlüssel da). Setzt das Spiel. */
  openKinds: Set<string> = new Set(BLOCK_KIND_IDS);
  /** Zufalls-Saat für die Optik */
  seed = 0;
  alive = 0;
  /** Runde 30: höchste Zahl zählender Blöcke dieser Ebene (nur Anzeige: Ebenen-Leiste „noch X %“). */
  peak = 0;
  appear = 1; // 0..1 Aufbau von unten nach oben
  /** Expedition: Seitenstollen, Schluchten, Brücken, Fundstellen */
  wing: WingSave = { wl: 0, wr: 0, loot: 1, open: [false, false], bRow: [-1, -1], bProg: [0, 0], caches: [], scanned: [] };
  /**
   * So viele Meter Tiefe deckt die Ebene ab. Ein größeres Feld hat mehr Reihen, aber nicht mehr Meter:
   * „Größeres Feld“ gibt mehr Blöcke (Loot, AoE), macht aber keine Tiefen-Sprünge (Balancing Runde 3).
   */
  span: number;
  /** Runde 45: tiefster Kern bisher beim Erzeugen (bestimmt den Härte-Verlauf, data/rhythm.ts) */
  best = 0;
  /** Härte in dieser Tiefe, in diesem Lauf */
  hpOf(depth: number): number { if (DEMO) depth += demoHard.m; return hpAt(depth) * rhythmHp(depth, this.best, hpAt) * (SLIM ? slimHp(depth) : 1); }

  constructor(public cols: number, public rows: number, public layer: number, public depth0: number, chances?: SpecialChances, save?: FieldSave, span?: number) {
    this.span = Math.max(1, Math.min(rows, save?.span ?? span ?? rows));
    this.best = save ? save.kb ?? 0 : chances?.best ?? 0;
    this.ort = save ? save.ort : chances?.ort;
    this.seed = save ? save.seed ?? (depth0 * 7919 + 17) % 100000 : Math.floor(Math.random() * 100000);
    const n = cols * rows;
    this.shape = new Int32Array(n).fill(-1);
    if (save?.shp) for (let k = 0; k + 1 < save.shp.length; k += 2) if (save.shp[k] >= 0 && save.shp[k] < n) { this.shape[save.shp[k]] = save.shp[k + 1]; this.shapeNext = Math.max(this.shapeNext, save.shp[k + 1] + 1); }
    for (let i = 0; i < n; i++) {
      this.special.push((save ? save.special[i] ?? '' : '') as Special);
      this.density.push((save?.density ? save.density[i] ?? 1 : 1) as Density);
      this.vein.push((save?.vein ? save.vein[i] ?? '' : '') as '' | VeinOre | ZoneOre);
      this.link.push(save?.link ? save.link[i] ?? -1 : -1);
      this.flash.push(0);
      this.solid.push(false);
      this.build.push(save?.build ? save.build[i] || 0 : 0);
    }
    if (save?.solid) for (const i of save.solid) if (i >= 0 && i < n) this.solid[i] = true;
    this.edge = new Uint8Array(n);
    if (save?.edge) for (const i of save.edge) if (i >= 0 && i < n && this.solid[i]) this.edge[i] = 1;
    if (save?.marks) this.marks = save.marks.filter(i => i >= 0 && i < n);
    if (save?.torches) this.torches = save.torches.filter(i => i >= 0 && i < n);
    if (save?.exp) {
      const e = save.exp;
      this.wing = { wl: e.wl | 0, wr: e.wr | 0, loot: e.loot || 1, open: [!!e.open?.[0], !!e.open?.[1]], bRow: [e.bRow?.[0] ?? -1, e.bRow?.[1] ?? -1], bProg: [e.bProg?.[0] || 0, e.bProg?.[1] || 0],
        caches: (e.caches || []).filter(i => i >= 0 && i < n), scanned: (e.scanned || []).filter(i => i >= 0 && i < n),
        goal: e.goal && Array.isArray(e.goal.cells) ? { ...e.goal, cells: e.goal.cells.filter(i => i >= 0 && i < n) } : null,
        pockets: (e.pockets || []).filter(p => Array.isArray(p.cells)).map(p => ({ ...p, cells: p.cells.filter(i => i >= 0 && i < n) })),
        cs: Array.isArray(e.cs) && Array.isArray(e.cs[0]) && Array.isArray(e.cs[1]) ? [e.cs[0].map(v => v | 0), e.cs[1].map(v => v | 0)] : undefined,
        ar: Array.isArray(e.ar) && AREAL_BY_ID[e.ar[0]] && AREAL_BY_ID[e.ar[1]] ? [e.ar[0], e.ar[1]] : undefined };
    }
    if (save?.spb && save.spb > 1 && isFinite(save.spb)) this.spBoost = save.spb;
    if (!save && chances) {
      this.spBoost = specialBoost(rawSpecialSum(chances));
      this.placeSpecials(chances, () => true);
      this.paintVeins(chances, () => true);
      this.placeGiga(chances.giga, () => true);
      if (chances.ultra !== false) this.placeUltra(chances.ultraExtra || 0);
      if (chances.blocks) { this.placeBlocks(chances.blocks, () => true); this.fixReach(); }
      if (chances.structure) this.carve(chances.structure, () => true);
      if (chances.wing) {
        // Runde 11d: Seitenstollen links und rechts verschieden breit (zusammen gleich breit wie vorher)
        const w = chances.wing, d = Math.max(-2, Math.min(2, Math.round((Math.random() - 0.5) * 5)));
        const dd = Math.max(-(w - CHASM - 3), Math.min(w - CHASM - 3, d));
        this.makeWings(w + dd, w - dd, chances, () => true);
      }
      if (chances.structure?.rock) { this.shapeEdges(() => true); this.tidyIslands(() => true); }
      this.sealEnclosed(() => true);
      this.placeCaches(chances.caches || 0, () => true);
      if (chances.goal && this.wing.wl) placeGoal(this, chances.goal, this.caveCells, this.goalSide(chances.goal));
      if (chances.pockets) placePockets(this, chances.pockets, this.caveCells);
      if (SLIM) this.paintDecke(() => true);
    }
    this.syncPockets();
    for (let i = 0; i < n; i++) {
      const max = this.calcMax(i);
      this.maxHp.push(max);
      this.hp.push(save ? save.hp[i] ?? max : max);
    }
    if (!save) for (const i of this.caveCells) this.hp[i] = -1;
    this.caveCells = [];
    if (save?.geode) this.knolle = fixKnolle(save.geode, cols, rows);
    this.buildForms();
    this.countAlive();
    // alter Spielstand ohne pk: abgebaute zählende Zellen dazurechnen (Höhlen zählen dann kurz mit, nur Anzeige)
    if (save) this.peak = Math.max(this.alive, save.pk ?? this.alive + this.minedCount());
    this.refreshExposed();
    if (!save) this.appear = 0;
  }

  /**
   * Sonderblöcke mit natürlichem Zufall: statt jede Zelle einzeln zu würfeln, gibt es kleine Nester
   * (Münzen und Bomben zu 2-4, Gold zu 1-3 ...). Die erwartete Menge bleibt wie beim Einzel-Würfeln.
   */
  private placeSpecials(c: SpecialChances, ok: (i: number) => boolean) {
    const cells: number[] = [];
    for (let i = 0; i < this.special.length; i++) if (ok(i)) cells.push(i);
    if (!cells.length) return;
    // Runde 36: Ding-Sonderblöcke zusammen gedeckelt (data/specialcap.ts), dafür in größeren Nestern
    const raw = rawSpecialSum(c), scale = specialScale(raw), grow = nestGrow(raw);
    for (const k of ['treasure', 'gold', 'bomb', 'laser', 'coin', 'shard'] as const) {
      const capped = k !== 'treasure';
      const [a0, b0] = SPECIAL_NEST[k];
      const a = capped ? Math.round(a0 * grow) : a0, b = capped ? Math.round(b0 * grow) : b0;
      const exp = (cells.length * c[k] * (capped ? scale : 1)) / ((a + b) / 2);
      const nests = Math.floor(exp) + (Math.random() < exp - Math.floor(exp) ? 1 : 0);
      for (let n = 0; n < nests; n++) {
        const start = cells[Math.floor(Math.random() * cells.length)];
        this.growNest(start, a + Math.floor(Math.random() * (b - a + 1)), i => ok(i) && !this.special[i], i => { this.special[i] = k; });
      }
    }
  }

  /** Lässt ein Nest von start aus wachsen (Nachbarn, leicht zufällig), bis size Zellen gesetzt sind. */
  private growNest(start: number, size: number, can: (i: number) => boolean, put: (i: number) => void): number {
    if (!can(start)) return 0;
    const done: number[] = [];
    const front = [start];
    while (front.length && done.length < size) {
      const i = front.splice(Math.floor(Math.random() * front.length), 1)[0];
      if (done.includes(i) || !can(i)) continue;
      put(i); done.push(i);
      for (const j of this.neighbors(i)) if (!done.includes(j)) front.push(j);
    }
    return done.length;
  }

  /**
   * Zähe und gesperrte Blöcke (data/blocks.ts) als Nester ab ihrer Tiefe. Nicht in den obersten zwei Reihen,
   * nicht auf Sonderblöcken, Giga-Blöcken oder in der Schlucht.
   */
  private placeBlocks(scale: number, ok: (i: number) => boolean) {
    for (const k of BLOCK_KIND_IDS) {
      const def = BLOCK_KINDS[k];
      const cand: number[] = [];
      for (let i = 0; i < this.special.length; i++) if (ok(i) && this.y(i) >= 2 && this.rowDepth(this.y(i)) >= def.minDepth) cand.push(i);
      if (!cand.length) continue;
      const nests = nestCount({ ...def, per100: def.per100 * scale }, cand.length);
      const can = (i: number) => ok(i) && this.y(i) >= 2 && !this.special[i] && this.link[i] < 0 && !this.solid[i] && this.rowDepth(this.y(i)) >= def.minDepth;
      for (let n = 0; n < nests; n++) {
        const size = def.cluster[0] + Math.floor(Math.random() * (def.cluster[1] - def.cluster[0] + 1));
        this.growNest(cand[Math.floor(Math.random() * cand.length)], size, can, i => { this.special[i] = k; this.vein[i] = ''; this.density[i] = 1; });
      }
    }
  }

  /**
   * Glücksader (Glücksautomat): ab start werden bis zu size normale Gesteins-Blöcke zu einer dicken Ader
   * dieses Erzes. Rest-HP bleibt anteilig erhalten. Gibt die Zahl der Zellen zurück.
   */
  paintLucky(start: number, size: number, ore: VeinOre | ZoneOre): number {
    return this.growNest(start, size, i => this.isAlive(i) && !this.solid[i] && !this.special[i] && this.link[i] < 0, i => {
      const fr = this.hp[i] / this.maxHp[i];
      this.vein[i] = ore; this.density[i] = 2; this.flash[i] = 1; this.formDirty = true;
      this.maxHp[i] = this.calcMax(i);
      this.hp[i] = Math.max(0.01, this.maxHp[i] * fr);
    });
  }

  /** Art eines zähen/gesperrten Blocks ('' = keiner). */
  kindOf(i: number): BlockKind | '' { const sp = this.special[this.anchor(i)]; return isBlockKind(sp) ? sp : ''; }
  /** Gesperrt: braucht ein Werkzeug oder einen Schlüssel, der fehlt. */
  isLocked(i: number): boolean { return this.kindLocked(i) || this.formClosed(i); }
  /** gesperrt wegen Block-Art oder ungesicherter Tasche (ohne Erz-Formen, die nur noch nicht freigegraben sind) */
  kindLocked(i: number): boolean { if (this.pocketLock[i]) return true; const k = this.kindOf(i); return !!k && !!BLOCK_KINDS[k].need && !this.openKinds.has(k); }

  // ---------------- Runde 19: Erz-Formen ----------------
  /** Schlüssel einer Zelle für Formen: gleiches Erz, lebendig, kein Sonderblock/Giga/Fels */
  private formKey(i: number): string {
    const v = this.vein[i];
    return v && this.shape[i] >= 0 && this.hp[i] > 0 && !this.solid[i] && !this.special[i] && this.link[i] < 0 ? `${this.shape[i]}|${v}` : '';
  }
  /** Formen neu bestimmen (nach Erzeugen, Laden, Wachsen oder wenn sich das Erz-Bild geändert hat). Freie bleiben frei. */
  buildForms() {
    const n = this.cols * this.rows;
    const was = this.forms, wasForm = this.form;
    this.form = new Int32Array(n).fill(-1);
    this.forms = [];
    this.formDirty = false;
    if (this.hp.length !== n) return;
    for (const cells of findGroups(this.cols, this.rows, i => this.formKey(i), FORM_MIN)) {
      const id = this.forms.length;
      // schon vorher frei (gleiche Zellen gehörten zu einer freien Form)? Dann bleibt sie frei
      const old = wasForm.length === n ? wasForm[cells[0]] : -1;
      const keepOpen = old >= 0 && was[old]?.open === true;
      this.forms.push({ cells, open: keepOpen });
      for (const c of cells) this.form[c] = id;
    }
    // Runde 49: die geschlossene Riesen-Geode ist eine große Form (gleiche Regeln: erst freigraben, dann bricht sie am Stück)
    this.knolleForm = -1;
    const kn = this.knolle && !this.knolle.auf ? this.knolleCells().filter(c => this.hp[c] > 0 && !this.solid[c]) : [];
    if (kn.length) {
      const old = wasForm.length === n ? wasForm[kn[0]] : -1;
      this.knolleForm = this.forms.length;
      this.forms.push({ cells: kn, open: old >= 0 && was[old]?.open === true });
      for (const c of kn) this.form[c] = this.knolleForm;
    }
    for (let id = 0; id < this.forms.length; id++) if (!this.forms[id].open) this.forms[id].open = this.formFree(id);
  }
  /** Alle Zellen der Riesen-Geode (auch schon abgebaute) */
  knolleCells(): number[] { return this.knolle ? geodeCells(this.knolle.x, this.knolle.y).map(([x, y]) => this.at(x, y)) : []; }
  /**
   * Riesen-Geode in ein frisches Feld setzen: im Hauptfeld neben dem Schacht, wo am wenigsten im Weg ist. Ohne rnd(),
   * der Platz kommt aus der Saat. Gibt false zurück, wenn kein Platz frei ist (dann eben in einer späteren Ebene).
   */
  plantGeode(art: GeodeArt): boolean {
    const form = geodeCells(0, 0);
    let best = Infinity, bx = 0, by = 0;
    for (let y = 3; y + GEODE_H < this.rows; y++) for (let x = 1; x + GEODE_W < this.cols; x++) {
      let cost = geodeHash(this.seed, y * 211 + x) * 7 + Math.max(0, 6 - y) + Math.abs(x + 4 - Math.floor(this.cols / 2)) * 0.12;
      for (const [dx, dy] of form) {
        if (cost >= best) break; // wird nur teurer
        const cx = x + dx, cy = y + dy, i = this.at(cx, cy), sp = this.special[i];
        if (this.inShaft(cx) || this.sideOf(i) || this.isChasm(i) || this.edge[i] || this.link[i] >= 0 || this.build[i] || this.pocketLock[i]
          || (sp && !GEODE_OVER.has(sp))) { cost = Infinity; break; }
        if (this.solid[i] || !(this.hp[i] > 0)) cost += 0.9;
        else if (sp || this.shape[i] >= 0) cost += 0.35;
      }
      if (cost < best) { best = cost; bx = x; by = y; }
    }
    if (!Number.isFinite(best)) return false;
    this.knolle = { x: bx, y: by, art, seed: this.seed, picks: [] };
    for (const i of this.knolleCells()) {
      this.solid[i] = false; this.special[i] = ''; this.vein[i] = ''; this.shape[i] = -1; this.density[i] = 1;
      this.maxHp[i] = this.hp[i] = this.calcMax(i);
    }
    this.formDirty = true;
    this.buildForms();
    this.countAlive();
    this.refreshExposed();
    return true;
  }
  /** Form der Zelle (-1 = keine) */
  formOf(i: number): number {
    if (this.formDirty) this.buildForms();
    return i >= 0 && i < this.form.length ? this.form[i] : -1;
  }
  /** Zelle gehört zu einer Form, die noch nicht freigegraben ist */
  formClosed(i: number): boolean {
    const id = this.formOf(i);
    return id >= 0 && !this.forms[id].open;
  }
  /** Ist genug vom Rand der Form weg? Fels, Gesperrtes und andere Formen stehen nicht im Weg. */
  private formFree(id: number): boolean {
    return formIsFree(this.forms[id].cells, this.cols, this.rows, j => this.isOpen(j) || this.solid[j] || this.kindLocked(j) || (this.form[j] >= 0 && this.form[j] !== id) || !this.counts(j));
  }
  /** Formen, die gerade frei geworden sind (das Spiel zeigt sie an und leert die Liste) */
  formsFreed: number[] = [];
  private checkForms(cells: number[]) {
    if (this.formDirty) return;
    for (const c of cells) for (const j of this.neighbors(c)) {
      const id = this.form[j];
      if (id >= 0 && !this.forms[id].open && this.formFree(id)) { this.forms[id].open = true; this.formsFreed.push(id); }
    }
    // Sicherheitsnetz: steht nur noch Erz in geschlossenen Formen, sind alle frei (sonst hinge die Ebene)
    if (this.alive > 0) {
      let closed = 0;
      for (const fm of this.forms) if (!fm.open) for (const c of fm.cells) if (this.hp[c] > 0 && this.counts(c)) closed++;
      if (closed && closed >= this.alive) for (let id = 0; id < this.forms.length; id++) if (!this.forms[id].open) { this.forms[id].open = true; this.formsFreed.push(id); }
    }
  }
  /**
   * Runde 47: Eine geschlossene Form kann quer im Schacht liegen (Bot: 2 h fest bei 12 m). Freigraben ging dann nicht,
   * weil man nur an die Form selbst herankam. Kommt vom Eingang aus kein einziger abbaubarer Block mehr in Reichweite,
   * gehen die Formen auf, an denen man steht. Gibt true zurück, wenn sich etwas geöffnet hat.
   */
  openBlockingForms(): boolean {
    if (this.formDirty) this.buildForms();
    const seen = new Uint8Array(this.cols * this.rows), q: number[] = [], hit = new Set<number>();
    /** true = hier kann man graben */
    const look = (i: number): boolean => {
      if (seen[i]) return false;
      seen[i] = 1;
      if (this.isOpen(i)) { q.push(i); return false; }
      if (!this.isAlive(i) || this.solid[i]) return false;
      if (!this.isLocked(i)) return true;
      if (this.formClosed(i) && !this.kindLocked(i)) hit.add(this.form[i]);
      return false;
    };
    for (let x = 0; x < this.cols; x++) {
      if (this.inShaft(x) ? look(x) : this.isEntry(x) && this.isOpen(x) && look(x)) return false;
    }
    for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (look(j)) return false;
    for (const id of hit) { this.forms[id].open = true; this.formsFreed.push(id); }
    return hit.size > 0;
  }
  /** Form löst sich auf (sie zersplittert): gibt ihre lebenden Zellen zurück, die danach einzeln brechen */
  dissolveForm(id: number): number[] {
    const fm = this.forms[id];
    if (!fm) return [];
    for (const c of fm.cells) this.form[c] = -1;
    const cells = fm.cells.filter(c => this.hp[c] > 0);
    fm.cells = []; fm.open = true;
    return cells;
  }
  /** Zellen ungesicherter Wasser-/Gastaschen (gesperrt) */
  pocketLock: Uint8Array = new Uint8Array(0);
  /** Taschen-Sperre neu berechnen (nach Laden/Sichern). */
  syncPockets() {
    this.pocketLock = new Uint8Array(this.cols * this.rows);
    for (const p of this.wing.pockets || []) if (!p.secured) for (const c of p.cells) this.pocketLock[c] = 1;
  }
  /** Tasche gesichert: Zellen werden abbaubar (und zählen ab jetzt zur Ebene). */
  securePocket(p: Pocket) {
    p.secured = true;
    this.syncPockets();
    this.countAlive();
  }
  /** Härte, wie ein Krümel sie empfindet: zähe Blöcke schrecken nicht ab (sie sind nur langwierig). */
  /** Schlanke Fassung: Nummer der Steindecke in dieser Zelle (-1 = keine, nur im Hauptfeld). */
  decke(i: number): number { return SLIM && !this.solid[i] && (!this.wing.wl || this.sideOf(i) === 0) ? deckeAt(this.depth(i)) : -1; }
  /** Decke in dieser Reihe (-1 = keine), ohne nach den Zellen zu sehen. */
  deckeReihe(y: number): number { return deckeAt(this.rowDepth(y)); }
  /** Schlanke Fassung: eine Decke ist eine geschlossene Schicht, ohne Löcher, Adern und Sonderblöcke. */
  private paintDecke(ok: (i: number) => boolean) {
    const band = (i: number) => deckeAt(this.depth(i)) >= 0 && (!this.wing.wl || this.sideOf(i) === 0);
    for (let i = 0; i < this.special.length; i++) {
      const l = this.link[i];
      if (l >= 0 && (band(i) || band(l)) && (ok(i) || ok(l))) { this.special[l] = ''; for (let j = 0; j < this.link.length; j++) if (this.link[j] === l) this.link[j] = -1; }
      if (!ok(i) || !band(i) || this.edge[i]) continue;
      this.special[i] = ''; this.vein[i] = ''; this.density[i] = 1; this.shape[i] = -1; this.solid[i] = false; this.build[i] = 0;
    }
    this.caveCells = this.caveCells.filter(i => !(band(i) && ok(i)));
    this.formDirty = true;
  }
  effHp(i: number): number { const a = this.anchor(i), k = this.kindOf(a); return k ? this.maxHp[a] / BLOCK_KINDS[k].reachDiv : this.maxHp[a]; }
  /** Werkzeug gekauft / Schlüssel bekommen: neue offene Arten setzen. Gibt true zurück, wenn sich etwas geändert hat. */
  setOpenKinds(open: Set<string>): boolean {
    if (open.size === this.openKinds.size && [...open].every(k => this.openKinds.has(k))) return false;
    this.openKinds = open;
    this.sealUnreachable();
    this.countAlive();
    return true;
  }

  private calcMax(i: number): number { return this.calcBase(i) * (this.ort?.hp ?? 1); }
  private calcBase(i: number): number {
    if (this.solid[i]) return Infinity;
    if (this.special[i] === 'tree') return this.hpOf(this.depth0) * TREE_HP;
    const kind = this.special[i];
    if (isBlockKind(kind)) return this.hpOf(this.rowDepth(this.y(i))) * BLOCK_KINDS[kind].hp * (this.sideOf(i) ? WING_HP_MULT : 1);
    const a = this.link[i];
    const j = a >= 0 ? a : i;
    const h = ((globalThis as { SIM_LAYERHP?: number }).SIM_LAYERHP ? this.hpOf(this.depth0) * rowRamp(this.y(j), this.rows) : this.hpOf(this.rowDepth(this.y(j)))) * (this.vein[j] ? DENSITY_HP[this.density[j]] * (1 + ORE_VALUE[this.vein[j]] * 0.05) : 1)
      * (this.sideOf(j) ? WING_HP_MULT : 1);
    return a >= 0 ? h * 4 * GIGA_HP : h;
  }

  /**
   * Erz-Adern mit natürlichem Zufall (Runde 5):
   * - Erz-Provinzen: das Feld ist grob in Gebiete (ca. 10x7 Zellen) geteilt, jedes hat ein Lieblings-Erz.
   *   Zwei von drei Adern nehmen das Erz ihres Gebiets, so liegen gleiche Erze beieinander.
   * - Drei Formen: Ader (lange, gewundene Spur), Nest (dicker Klumpen), Schicht (flaches, welliges Band).
   * Die Menge Erz-Zellen bleibt ungefähr wie vorher (ca. 6-7 Zellen je Ader). Tiefer = seltenere Erze häufiger.
   */
  private paintVeins(c: SpecialChances, ok: (i: number) => boolean) {
    const veins = Math.max(1, Math.round((this.cols * this.rows * c.veins * VEIN_SHARE) / 100));
    const ores = VEIN_ORES.slice(0, Math.max(1, Math.min(VEIN_ORES.length, c.oreTiers)));
    const pickOre = (y: number): VeinOre => {
      const deep = this.rowDepth(y) / 40;
      let tot = 0;
      const w = ores.map((o, r) => { const ww = ORE_WEIGHT[o] * (1 + deep * r); tot += ww; return ww; });
      let pick = Math.random() * tot;
      for (let k = 0; k < ores.length; k++) { pick -= w[k]; if (pick <= 0) return ores[k]; }
      return ores[0];
    };
    // Provinzen: grobes Raster, je Feld ein Lieblings-Erz
    const PW = 10, PH = 7;
    const pc = Math.ceil(this.cols / PW), pr = Math.ceil(this.rows / PH);
    const prov: VeinOre[] = [];
    for (let py = 0; py < pr; py++) for (let px = 0; px < pc; px++) prov.push(pickOre(Math.min(this.rows - 1, py * PH + (PH >> 1))));
    // Provinz-Grenzen leicht verwackeln, damit keine geraden Kanten entstehen
    const provAt = (x: number, y: number) => {
      const jx = x + Math.round(Math.sin(y * 0.7 + this.seed) * 2), jy = y + Math.round(Math.cos(x * 0.6 + this.seed) * 2);
      return prov[clampN(Math.floor(jy / PH), 0, pr - 1) * pc + clampN(Math.floor(jx / PW), 0, pc - 1)];
    };
    for (let v = 0; v < veins; v++) {
      const x = Math.floor(Math.random() * this.cols), y = Math.floor(Math.random() * this.rows);
      let ore: VeinOre | ZoneOre = Math.random() < 0.67 ? provAt(x, y) : pickOre(y);
      if (c.zoneShare && Math.random() < c.zoneShare) ore = zoneOreAt(this.rowDepth(y));
      const rr = Math.random();
      // Runde 11: etwas weniger arme Adern, weil die Ränder jetzt auslaufen (gleicher Erz-Wert im Schnitt)
      const d: Density = rr < 0.255 ? 2 : rr < 0.53 ? 0 : 1;
      // Runde 11: Erz ist innen dichter und läuft am Rand aus (Kern reicher, Enden ärmer)
      const put = (i: number, dd: number = d) => { if (i >= 0 && ok(i) && !this.special[i]) { this.density[i] = clampN(dd, 0, 2) as Density; this.vein[i] = ore; } };
      const g = this.geo;
      const shape = Math.random();
      if (shape >= 0.08 && shape < 0.36) {
        // Runde 19 (Wunsch der Person): bewusst gesetzte Form aus der Bibliothek (1x2, L, 2x2, Plus … selten Herz, Krone, Pilz)
        const sh = pickShape(Math.random);
        const w = Math.max(...sh.cells.map(c => c[0])), h = Math.max(...sh.cells.map(c => c[1]));
        const ox = x - (w >> 1), oy = y - (h >> 1);
        // große Formen sind außen etwas ärmer (Erz je Feld bleibt wie vorher)
        // Runde 21 (Wunsch der Person „eher seltener verbunden“): kleine Formen liegen oft nur lose nebeneinander
        const rare = SHAPES.find(q => q.id === sh.id)?.rare;
        const sid = rare || Math.random() < 0.4 ? this.shapeNext++ : -1;
        sh.cells.forEach(([cx, cy], k) => {
          const i = this.at(ox + cx, oy + cy);
          put(i, k >= 4 && (k & 1) ? d - 1 : d);
          if (sid >= 0 && i >= 0 && this.vein[i] === ore) this.shape[i] = sid;
        });
      } else if (shape < 0.18) {
        // Runde 11c: Einzelfund, nur ein oder zwei Erz-Blöcke mitten im Gestein
        put(this.at(x, y), d + (d < 2 ? 1 : 0));
        if (Math.random() < 0.35) put(this.at(x + (Math.random() < 0.5 ? -1 : 1), y), d);
      } else if (shape < 0.42) {
        // Nest: dicker Klumpen, innen reich, außen arm (wächst von innen nach außen)
        const size = (d === 2 ? 3 : 4) + Math.floor(Math.random() * 4);
        let k = 0;
        this.growNest(this.at(x, y), size, i => ok(i) && !this.special[i], i => { put(i, k === 0 ? d + 1 : k >= size - 2 ? d - 1 : d); k++; });
      } else if (shape < 0.6) {
        // Schicht: folgt den schrägen, welligen Gesteins-Schichten, in der Mitte etwas dicker
        const len = 5 + Math.floor(Math.random() * (d === 2 ? 4 : 7));
        const dir = Math.random() < 0.5 ? -1 : 1;
        const s0 = strataShift(g, this.xc(x), y);
        for (let s = 0; s < len; s++) {
          const xx = x + s * dir;
          const yy = Math.round(y + s0 - strataShift(g, this.xc(xx), y));
          const mid = s > len * 0.3 && s < len * 0.7;
          put(this.at(xx, yy), s === 0 || s === len - 1 ? d - 1 : mid && Math.random() < 0.3 ? d + 1 : d);
          if (mid && Math.random() < 0.3) put(this.at(xx, yy + 1), d - 1);
        }
      } else {
        // Ader: schlägt in der Kluft-Richtung des Feldes durchs Gestein, leicht gewunden, manchmal mit Abzweig
        // Runde 20 (Wunsch der Person: Erz verbunden, natürlich): die ganze Ader ist eine Form (feine Ader-Zeichnung, bricht am Stück)
        // Runde 21 (Wunsch der Person „natürlicher, seltener verbunden, auch mal einzelne nebeneinander“):
        // nur ein Teil der Adern ist verbunden, und auch die reißen ab und zu ab (lose Blöcke, neues Stück)
        let sid = Math.random() < 0.3 ? this.shapeNext++ : -1;
        const putS = (i: number, dd: number) => {
          put(i, dd);
          if (sid < 0 || i < 0 || this.vein[i] !== ore) return;
          const r = Math.random();
          if (r < 0.12) return; // dieser Block bleibt lose
          if (r < 0.22) sid = this.shapeNext++; // Ader reißt ab, ab hier ein neues Stück
          this.shape[i] = sid;
        };
        const len = 4 + Math.floor(Math.random() * (d === 2 ? 4 : 8));
        const walk = (x0: number, y0: number, ang: number, n: number, dd: number) => {
          let xx = x0, yy = y0, ex = 0, ey = 0;
          const cx = Math.abs(Math.cos(ang)), cy = Math.abs(Math.sin(ang)), sx = Math.cos(ang) < 0 ? -1 : 1, sy = Math.sin(ang) < 0 ? -1 : 1;
          for (let s = 0; s < n; s++) {
            ex += cx + (Math.random() - 0.5) * 0.5; ey += cy + (Math.random() - 0.5) * 0.5;
            if (ex >= ey) { xx += sx; ex -= 1; } else { yy += sy; ey -= 1; }
            putS(this.at(xx, yy), s === n - 1 ? dd - 1 : dd);
          }
        };
        const ang = g.vein + (Math.random() - 0.5) * 0.6;
        const half = Math.floor(len / 2);
        // von der Mitte aus in beide Richtungen: die Mitte ist am dicksten
        putS(this.at(x, y), d + (d < 2 && Math.random() < 0.5 ? 1 : 0));
        walk(x, y, ang, half, d);
        walk(x, y, ang + Math.PI, len - half - 1, d);
        if (len >= 7 && Math.random() < 0.35) walk(x, y, ang + (Math.random() < 0.5 ? -0.8 : 0.8), 2 + Math.floor(Math.random() * 2), d - 1);
      }
    }
  }

  /** Giga-Blöcke: 2x2 Zellen teilen sich HP, geben viel mehr Loot. */
  private placeGiga(chance: number, ok: (i: number) => boolean) {
    if (chance <= 0) return;
    const tries = Math.round(this.cols * this.rows * chance);
    for (let n = 0; n < tries; n++) {
      const x = Math.floor(Math.random() * (this.cols - 1)), y = Math.floor(Math.random() * (this.rows - 1));
      const cells = [this.at(x, y), this.at(x + 1, y), this.at(x, y + 1), this.at(x + 1, y + 1)];
      if (cells.some(c => c < 0 || !ok(c) || this.link[c] >= 0 || this.special[c] === 'ultra' || this.special[c] === 'treasure' || isBlockKind(this.special[c]))) continue;
      for (const c of cells) { this.link[c] = cells[0]; this.special[c] = ''; this.density[c] = this.density[cells[0]]; this.vein[c] = this.vein[cells[0]]; }
    }
  }

  /** beim Erzeugen ausgehöhlte Zellen (werden nach dem HP-Setzen geöffnet) */
  private caveCells: number[] = [];

  /** Zählt abbaubare Blöcke (ohne Fels). */
  /** Sicherheitsnetz: zählende Blöcke, die kein Krümel je erreicht (ganz in Fels), werden zu Fels.
   *  Sonst hängt die Ebene für immer (alte Spielstände, seltene Feld-Formen). Schluchten zählen als begehbar. */
  sealUnreachable(): number {
    const W = this.cols, N = W * this.rows;
    const pass = (i: number) => !this.solid[i] || this.isChasm(i);
    const seen = new Uint8Array(N), q: number[] = [];
    for (let x = 0; x < W && x < N; x++) if (pass(x)) { seen[x] = 1; q.push(x); }
    for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
    let n = 0;
    for (let i = 0; i < N; i++) if (!seen[i] && this.hp[i] > 0 && !this.solid[i]) {
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; this.maxHp[i] = Infinity; n++;
    }
    if (n) { this.refreshExposed(); this.countAlive(); }
    return n;
  }

  /** Runde 39b (Wand bei 56 m): Blöcke, die nach dem Erzeugen ganz in Fels eingeschlossen sind, waren unerreichbar,
   *  zählten aber für „Ebene geschafft“. Erst das Sicherheitsnetz nach 30 min Stillstand machte sie zu Fels.
   *  Jetzt werden sie gleich beim Erzeugen Fels (gleicher Weg wie sealUnreachable). Gibt die Anzahl zurück. */
  sealEnclosed(ok: (i: number) => boolean): number {
    const W = this.cols, N = W * this.rows;
    const pass = (i: number) => !this.solid[i] || this.isChasm(i);
    const seen = new Uint8Array(N), q: number[] = [];
    for (let x = 0; x < W && x < N; x++) if (pass(x)) { seen[x] = 1; q.push(x); }
    for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
    let n = 0;
    for (let i = 0; i < N; i++) if (!seen[i] && !this.solid[i] && ok(i)) {
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; n++;
    }
    this.sealedAtGen += n;
    return n;
  }
  /** Runde 41: Beim Verbreitern (ungerade Zahl neuer Spalten) rutscht die Mitte um eine Spalte; alter Fels
   *  neben dem alten Hauptschacht lag dann im neuen. Er wird frei: alte Zellen werden offen (Rückgabe),
   *  neue normale Blöcke. Der Förderkorb kommt so immer bis ganz unten. */
  private clearShaft(fresh: boolean[]): number[] {
    const mid = Math.floor(this.cols / 2), opened: number[] = [];
    for (let y = 0; y < this.rows; y++) for (let x = mid - 2; x <= mid + 2; x++) {
      const i = this.at(x, y);
      if (i < 0 || !this.solid[i] || this.isChasm(i)) continue;
      this.solid[i] = false; this.edge[i] = 0; this.special[i] = ''; this.vein[i] = '';
      if (!fresh[i]) { this.hp[i] = Infinity; opened.push(i); }
    }
    return opened;
  }
  /** Runde 41 (Wand bei 56/67 m kam wieder): Blöcke, an die Krümel auch durch Graben nicht herankommen, weil nur
   *  Schlucht, Fels oder gesperrte Blöcke (Werkzeug fehlt, Taschen) dazwischen liegen. Oft ein Stück Seitenstollen,
   *  das an die Schlucht grenzt, aber durch Fels von der Brücke getrennt ist. Solche Blöcke zählten für die Ebene,
   *  die Ebene endete erst mit dem Einsturz nach 45 min. Weg = von oben durch alles Nicht-Feste, das nicht gesperrt
   *  ist (geschlossene Erz-Formen zählen als Weg, sie öffnen sich beim Freigraben). Seitenstollen ohne fertige Brücke
   *  bleiben unberührt. Gibt die Anzahl versiegelter Zellen zurück. */
  sealStuck(): number {
    const W = this.cols, N = W * this.rows;
    const pass = (i: number) => !this.solid[i] && !this.kindLocked(i);
    const seen = new Uint8Array(N), q: number[] = [];
    for (let x = 0; x < W && x < N; x++) if (pass(x)) { seen[x] = 1; q.push(x); }
    for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
    const keep = new Uint8Array(N);
    for (const c of this.wing.goal?.cells || []) if (c >= 0 && c < N) keep[c] = 1;
    // Runde 42: ein Expeditions-Ziel, das nur an der Schlucht lag (Bot "oft" 104 min fest bei 114 m), bekommt
    // einen Gang durch den Fels zum nächsten erreichbaren Feld, statt die Ebene für immer offen zu halten.
    const lost = (this.wing.goal?.cells || []).filter(c => c >= 0 && c < N && !seen[c] && this.hp[c] > 0 && !this.solid[c] && this.wing.open[this.sideOf(c) < 0 ? 0 : 1]);
    if (lost.length && this.tunnelTo(lost, seen) > 0) return this.sealStuck();
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (seen[i] || keep[i] || this.solid[i] || !(this.hp[i] > 0) || !this.counts(i)) continue;
      const sd = this.sideOf(i);
      if (sd !== 0 && !this.wing.open[sd < 0 ? 0 : 1]) continue;
      // Runde 49: auch Riesenbrocken (2x2) versiegeln, ein eingeklemmter hielt die Ebene 46 min offen (Bot, 78 m)
      if (this.link[i] >= 0) for (const c of this.cellsOf(i)) this.link[c] = -1;
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; this.maxHp[i] = Infinity; n++;
    }
    if (n) { this.formDirty = true; this.refreshExposed(); this.countAlive(); }
    return n;
  }
  /** Runde 42: kürzester Weg von `from` durch Fels (keine Schlucht, keine Areal-Außenlinie) zu einer Zelle aus `seen`; der Fels darauf wird zu normalen Blöcken. */
  private tunnelTo(from: number[], seen: Uint8Array): number {
    const N = this.cols * this.rows, prev = new Int32Array(N).fill(-2), q: number[] = [];
    for (const c of from) { prev[c] = -1; q.push(c); }
    const hpRef = Math.min(...from.map(c => this.maxHp[c]).filter(v => isFinite(v) && v > 0), Infinity);
    let end = -1;
    for (let h = 0; h < q.length && end < 0; h++) for (const j of this.neighbors(q[h])) {
      if (prev[j] !== -2) continue;
      if (seen[j]) { prev[j] = q[h]; end = j; break; }
      const rock = this.solid[j] && !this.isChasm(j) && !this.arealLine(j);
      if (!rock && (this.solid[j] || this.kindLocked(j))) continue;
      prev[j] = q[h]; q.push(j);
    }
    if (end < 0) return 0;
    let n = 0;
    for (let i = prev[end]; i >= 0; i = prev[i]) if (this.solid[i]) {
      this.solid[i] = false; this.edge[i] = 0; this.vein[i] = ''; this.special[i] = '';
      if (isFinite(hpRef)) { this.maxHp[i] = hpRef; this.hp[i] = hpRef; } else if (!isFinite(this.maxHp[i])) this.hp[i] = 0;
      n++;
    }
    if (n) { this.formDirty = true; this.refreshExposed(); this.countAlive(); }
    return n;
  }
  /** Zähler für Tests/Bot: so viele Zellen hat sealEnclosed versiegelt. */
  sealedAtGen = 0;

  /** Sicherheitsnetz: die letzten zählenden Blöcke werden zu Fels (die Ebene gilt dann als geschafft). */
  collapseRest(): number {
    let n = 0;
    for (let i = 0; i < this.hp.length; i++) if (this.hp[i] > 0 && !this.solid[i] && this.counts(i)) {
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; this.maxHp[i] = Infinity; n++;
    }
    if (n) { this.refreshExposed(); this.countAlive(); }
    return n;
  }

  countAlive() {
    let n = 0;
    for (let i = 0; i < this.hp.length; i++) if (this.hp[i] > 0 && !this.solid[i] && this.counts(i)) n++;
    this.alive = n;
    if (n > this.peak) this.peak = n;
  }
  /** Abgebaute Zellen, die zur Ebene zählen würden (Schätzung für alte Spielstände). */
  private minedCount(): number {
    let n = 0;
    for (let i = 0; i < this.hp.length; i++) if (this.hp[i] <= 0 && !this.solid[i] && !this.build[i] && this.counts(i)) n++;
    return n;
  }
  /** Runde 30: Anteil der Ebene, der noch fehlt (0..1), für die Ebenen-Leiste. */
  get leftShare(): number { return this.peak > 0 ? Math.min(1, this.alive / this.peak) : 0; }

  // ---------------- Expedition: Seitenstollen und Schluchten ----------------
  /** Spalte x: 0 = Hauptfeld, -1/1 = Seitenstollen links/rechts, -2/2 = Schlucht links/rechts. */
  side(x: number, y: number): number {
    const { wl, wr } = this.wing;
    if (wl) { const c = this.chasmX(0, y); if (x < c) return -1; if (x < c + CHASM) return -2; }
    if (wr) { const c = this.chasmX(1, y); if (x >= c + CHASM) return 1; if (x >= c) return 2; }
    return 0;
  }
  /** Seite einer Zelle (siehe side) */
  sideOf(i: number): number { return this.side(this.x(i), this.y(i)); }
  /** Runde 17 (Wunsch der Person: keine geraden Schluchten): linke Spalte der Schlucht k in Reihe y. */
  chasmX(k: 0 | 1, y: number): number {
    const a = this.wing.cs?.[k];
    const sh = a && a.length ? a[Math.max(0, Math.min(a.length - 1, y))] : 0;
    return k === 0 ? this.wing.wl - CHASM + sh : this.cols - this.wing.wr + sh;
  }
  isChasm(i: number) { const s = this.sideOf(i); return s === -2 || s === 2; }
  /** Zählt Block i für „Ebene geschafft“? Seitenstollen erst, wenn ihre Brücke gebaut wird. */
  counts(i: number): boolean {
    if (this.kindLocked(i)) return false;
    if (this.build[i] === REGROWN) return false;
    const s = this.sideOf(i);
    if (s === 0) return true;
    if (s === -2 || s === 2) return false;
    const k = s < 0 ? 0 : 1;
    return this.wing.open[k] || this.wing.bRow[k] >= 0;
  }
  /** Linke/rechte Spalte des Hauptfeldes (für Seile und Schacht) */
  get mainCols() { return this.cols - this.wing.wl - this.wing.wr; }
  get mainLeft() { return this.left + this.wing.wl * BLOCK; }
  get mainWidth() { return this.mainCols * BLOCK; }

  /** Seitenstollen anlegen: Schlucht-Spalten werden zu Abgrund (wie Fels), dahinter reicher Loot. */
  private makeWings(wl: number, wr: number, c: SpecialChances, ok: (i: number) => boolean) {
    if (this.cols - wl - wr < 8) return;
    this.wing.wl = wl; this.wing.wr = wr; this.wing.loot = c.wingLoot || 2;
    this.wing.cs = [chasmProfile(this.rows, this.seed + 101, wl - CHASM), chasmProfile(this.rows, this.seed + 202, wr - CHASM).map(v => -v)];
    if (c.areas && AREAL_BY_ID[c.areas[0]] && AREAL_BY_ID[c.areas[1]]) this.wing.ar = [c.areas[0], c.areas[1]];
    if (this.wing.ar) this.arealRooms(ok);
    this.paintChasm(ok);
    // Seitenstollen: mehr und dickere Erzadern, je ein Schatz
    const inWing = (i: number) => ok(i) && (this.sideOf(i) === -1 || this.sideOf(i) === 1);
    this.paintVeins({ ...c, veins: c.veins * 1.6 + 2 }, i => inWing(i) && !this.solid[i]);
    for (const s of [-1, 1]) {
      const cand: number[] = [];
      for (let i = 0; i < this.solid.length; i++) if (inWing(i) && this.sideOf(i) === s && !this.solid[i] && !this.special[i] && this.link[i] < 0 && this.y(i) >= 2 && !this.caveCells.includes(i)) cand.push(i);
      const extra = this.wing.ar ? AREAL_BY_ID[this.wing.ar[s < 0 ? 0 : 1]].treasure : 0;
      for (let n = 0; n <= extra && cand.length; n++) this.special[cand.splice(Math.floor(Math.random() * cand.length), 1)[0]] = 'treasure';
    }
    if (this.wing.ar) { this.arealNests(ok); this.closeAreale(ok); }
  }

  // ---------------- Runde 17: Areale hinter den Schluchten ----------------
  /** Areal-Art (data/areale.ts) der Seite s (-1/1) */
  arealOf(s: number) { const a = this.wing.ar; return a && (s === -1 || s === 1) ? AREAL_BY_ID[a[s < 0 ? 0 : 1]] : undefined; }
  /** Höhlen-Art (Id) für die Optik einer Zelle im Areal, sonst '' */
  /** Runde 48: Seitenhöhle, nach der die ganze Ebene aussieht ('' = keine) */
  get ortCave(): string { return this.ort?.cave ?? ''; }
  arealCave(x: number, y: number): string { const sd = this.side(x, y); return this.arealOf(sd)?.cave ?? ''; }
  /** Seite, auf der ein Ziel landen soll: dort, wo die Areal-Art es bevorzugt (sonst zufällig) */
  private goalSide(kind: string): -1 | 1 | undefined {
    const l = this.arealOf(-1)?.goal === kind, r = this.arealOf(1)?.goal === kind;
    return l && !r ? -1 : r && !l ? 1 : undefined;
  }
  /** offene Kammern im Areal (mit Bäumen auf dem Boden), breiter als hoch */
  private arealRooms(ok: (i: number) => boolean) {
    const rr = Math.random, H = this.rows;
    for (const s of [-1, 1]) {
      const a = this.arealOf(s)!;
      for (let n = 0; n < a.rooms; n++) {
        const inSide = (i: number) => i >= 0 && ok(i) && this.sideOf(i) === s && this.y(i) >= 2 && this.y(i) < H - 2 && this.link[i] < 0 && this.special[i] !== 'treasure';
        const cand: number[] = [];
        for (let i = 0; i < this.solid.length; i++) if (inSide(i)) cand.push(i);
        if (!cand.length) break;
        const size = 4 + Math.floor(rr() * 5);
        const cells: number[] = [], front = [cand[Math.floor(rr() * cand.length)]];
        while (front.length && cells.length < size) {
          const i = front.splice(Math.floor(rr() * front.length), 1)[0];
          if (cells.includes(i) || !inSide(i)) continue;
          cells.push(i);
          for (const j of this.neighbors(i)) if (!cells.includes(j) && (this.y(j) === this.y(i) || rr() < 0.35)) front.push(j);
        }
        if (cells.length < 3) continue;
        for (const i of cells) { this.solid[i] = false; this.special[i] = ''; this.vein[i] = ''; if (!this.caveCells.includes(i)) this.caveCells.push(i); }
        const floor = cells.filter(i => { const b = this.at(this.x(i), this.y(i) + 1), u = this.at(this.x(i), this.y(i) - 1); return b >= 0 && !cells.includes(b) && u >= 0 && cells.includes(u); });
        for (let t = 0; t < a.trees && floor.length; t++) {
          const i = floor.splice(Math.floor(rr() * floor.length), 1)[0];
          this.special[i] = 'tree';
          this.caveCells = this.caveCells.filter(c => c !== i);
        }
      }
    }
  }
  /** Kristall- und Gold-Nester je Areal-Art */
  private arealNests(ok: (i: number) => boolean) {
    const rr = Math.random;
    for (const s of [-1, 1]) {
      const a = this.arealOf(s)!;
      const free = (i: number) => i >= 0 && ok(i) && this.sideOf(i) === s && !this.solid[i] && !this.special[i] && this.link[i] < 0 && this.y(i) >= 2 && !this.caveCells.includes(i);
      const grow = (n: number, paint: (i: number) => void) => {
        for (let k = 0; k < n; k++) {
          const cand: number[] = [];
          for (let i = 0; i < this.solid.length; i++) if (free(i)) cand.push(i);
          if (!cand.length) return;
          const front = [cand[Math.floor(rr() * cand.length)]], done: number[] = [];
          while (front.length && done.length < 3 + Math.floor(rr() * 3)) {
            const i = front.shift()!;
            if (done.includes(i) || !free(i)) continue;
            done.push(i); paint(i);
            for (const j of this.neighbors(i)) if (rr() < 0.7) front.push(j);
          }
        }
      };
      grow(a.crystals, i => { this.vein[i] = 'crystal'; this.density[i] = 2; });
      grow(a.gold, i => { this.special[i] = 'gold'; });
    }
  }
  /**
   * Areal abschließen (Wunsch der Person): oben und unten eine Felslinie, außen immer mindestens eine Spalte
   * Fels (die Außenwand franst in shapeEdges weiter aus). Betreten nur über die Brücke aus der Mitte.
   */
  private closeAreale(ok: (i: number) => boolean) {
    for (let i = 0; i < this.solid.length; i++) {
      if (!ok(i)) continue;
      const sd = this.sideOf(i);
      if (sd !== -1 && sd !== 1) continue;
      const x = this.x(i), y = this.y(i);
      const line = y === 0 || y === this.rows - 1;
      const wall = sd === -1 ? x === 0 : x === this.cols - 1;
      if (!line && !wall) continue;
      if (this.link[i] >= 0) for (const c of this.cellsOf(i)) this.link[c] = -1;
      this.caveCells = this.caveCells.filter(c => c !== i);
      this.wing.caches = this.wing.caches.filter(c => c !== i);
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; this.build[i] = 0;
    }
    this.fixReach();
  }

  /** Schlucht-Spalten: Abgrund (zählt wie Fels), Giga-Blöcke darin werden aufgelöst. */
  private paintChasm(ok: (i: number) => boolean) {
    for (let i = 0; i < this.solid.length; i++) {
      if (!ok(i) || !this.isChasm(i)) continue;
      if (this.link[i] >= 0) for (const c of this.cellsOf(i)) this.link[c] = -1;
      this.caveCells = this.caveCells.filter(c => c !== i);
      this.solid[i] = true; this.special[i] = ''; this.vein[i] = ''; this.build[i] = 0;
    }
    this.fixReach();
  }

  /** Versteckte Fundstellen: normale Blöcke, die beim Abbau Zahnräder und Bonus-Erz geben (Scanner ortet sie). */
  private placeCaches(n: number, ok: (i: number) => boolean) {
    const wingN = this.wing.wl ? 2 : 0;
    const pick = (want: (i: number) => boolean, count: number) => {
      const cand: number[] = [];
      for (let i = 0; i < this.solid.length; i++) if (ok(i) && want(i) && !this.solid[i] && !this.special[i] && this.y(i) >= 2 && !this.caveCells.includes(i) && !this.wing.caches.includes(i)) cand.push(i);
      for (let k = 0; k < count && cand.length; k++) this.wing.caches.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
    };
    pick(i => this.sideOf(i) === 0, n);
    pick(i => this.sideOf(i) === -1, wingN + (this.arealOf(-1)?.caches ?? 0));
    pick(i => this.sideOf(i) === 1, wingN + (this.arealOf(1)?.caches ?? 0));
  }

  /** Brücke über die Schlucht in Reihe y fertig: Abgrund-Zellen werden begehbar (Brücke). */
  openBridge(side: 0 | 1, y: number) {
    const w = this.wing;
    const c = this.chasmX(side, y), xs = [c, c + 1];
    for (const x of xs) {
      const i = this.at(x, y);
      if (i < 0) continue;
      this.solid[i] = false; this.hp[i] = -1; this.maxHp[i] = 1; this.build[i] = BRIDGE; this.special[i] = '';
    }
    w.open[side] = true; w.bRow[side] = y; w.bProg[side] = 0;
    this.countAlive();
    this.refreshExposed();
    this.sealStuck();
  }


  /** Begehbar: abgebaut (oder Höhle) und kein Fels. */
  isOpen(i: number) { return i >= 0 && i < this.hp.length && this.hp[i] <= 0 && !this.solid[i]; }
  /** Abbaubarer Block (lebt und ist kein Fels). */
  isMinable(i: number) { return this.isAlive(i) && !this.solid[i] && !this.isLocked(i); }

  /**
   * Feld-Struktur mit kontrolliertem Zufall: Felsinseln, Felsbänder mit engen Durchgängen,
   * Höhlen mit Bäumen. Die obersten 2 Reihen bleiben frei, Schätze und Giga-Blöcke werden nicht überdeckt.
   * Am Ende wird geprüft, dass jede Zelle von oben erreichbar bleibt (sonst wird Fels wieder entfernt).
   */
  private carve(st: Structure, ok: (i: number) => boolean) {
    const W = this.cols, H = this.rows, rr = Math.random;
    // Runde 17: im Hauptschacht (mittlere Spalten) nie Fels, sonst bleibt der Förderkorb hängen
    const mid = Math.floor(W / 2);
    const free = (i: number) => i >= 0 && ok(i) && this.y(i) >= 2 && !this.special[i] && this.link[i] < 0 && Math.abs(this.x(i) - mid) > 2;
    const g = this.geo;
    /** Reihe, in der die Schicht von (x0, y0) an Spalte x liegt */
    const follow = (x0: number, y0: number, x: number) => Math.round(y0 + strataShift(g, this.xc(x0), y0) - strataShift(g, this.xc(x), y0));
    if (st.rock && H >= 8) {
      const vein0 = this.vein.slice(); // Runde 22: Erz entfernter Mini-Felsen zurückgeben
      // Felsinseln: flache Klumpen entlang der Schichten (wie harte Bänke im Gestein), die man umgraben muss
      const islands = Math.round((W * H) / 85);
      for (let n = 0; n < islands; n++) {
        const x0 = Math.floor(rr() * W), y0 = 2 + Math.floor(rr() * (H - 2));
        const len = 3 + Math.floor(rr() * 7);
        let x = x0, dy = 0;
        const dir = rr() < 0.5 ? -1 : 1;
        for (let s = 0; s < len; s++) {
          const y = clampN(follow(x0, y0, x) + dy, 2, H - 1);
          const i = this.at(x, y);
          if (free(i)) { this.solid[i] = true; this.vein[i] = ''; }
          if (rr() < 0.7) x = clampN(x + dir, 0, W - 1); else dy += rr() < 0.5 ? -1 : 1;
          dy = clampN(dy, -1, 1);
        }
      }
      // Runde 22 (Wunsch der Person: mehr unzerstörbarer Fels, mit dem etwas passiert): große Felsbrocken,
      // 3-6 breit und 2-3 hoch, oben flach (Platz für Dinge obendrauf), Ecken unten abgerundet
      const boulders = Math.round((W * H) / 170);
      for (let n = 0; n < boulders; n++) {
        const bw = 3 + Math.floor(rr() * 4), bh = 2 + (rr() < 0.4 ? 1 : 0);
        const x0 = Math.floor(rr() * Math.max(1, W - bw)), y0 = 3 + Math.floor(rr() * Math.max(1, H - 4 - bh));
        for (let dy = 0; dy < bh; dy++) for (let dx = 0; dx < bw; dx++) {
          if (dy === bh - 1 && (dx === 0 || dx === bw - 1) && rr() < 0.7) continue;
          const i = this.at(x0 + dx, y0 + dy);
          if (free(i)) { this.solid[i] = true; this.vein[i] = ''; }
        }
      }
      // Felsbänder mit engen Gängen: harte Schicht, die der Neigung folgt, mit 1-2 schmalen Lücken
      const bands = H >= 14 ? 1 + Math.floor(H / 16) : 0;
      for (let n = 0; n < bands; n++) {
        const y = 4 + Math.floor(rr() * (H - 7));
        const x0 = Math.floor(rr() * W * 0.3), x1 = W - 1 - Math.floor(rr() * W * 0.3);
        const gaps: number[] = [];
        const ng = 1 + (x1 - x0 > 16 ? 1 : 0);
        for (let g2 = 0; g2 < ng; g2++) gaps.push(x0 + 2 + Math.floor(rr() * Math.max(1, x1 - x0 - 4)));
        let thick = rr() < 0.4 ? 2 : 1;
        for (let x = x0; x <= x1; x++) {
          // die Bank wird mal dicker, mal dünner (wie eine echte Gesteinsschicht)
          if (rr() < 0.15) thick = clampN(thick + (rr() < 0.5 ? -1 : 1), 1, 2);
          if (gaps.some(g2 => Math.abs(g2 - x) <= 0)) continue;
          const yy = follow(x0, y, x);
          if (yy < 3 || yy > H - 2) continue;
          for (let t = 0; t < thick; t++) { const i = this.at(x, yy + t); if (free(i)) { this.solid[i] = true; this.vein[i] = ''; } }
        }
      }
      // Runde 22: Felsvorsprünge an der Seitenwand (hängen an der Wand statt frei zu schweben)
      const ledges = 1 + Math.floor(H / 8);
      for (let n = 0; n < ledges; n++) {
        const y = 3 + Math.floor(rr() * Math.max(1, H - 5)), left = rr() < 0.5;
        let x = left ? 0 : W - 1;
        while (x >= 0 && x < W && this.side(x, y) !== 0) x += left ? 1 : -1;
        if (x < 0 || x >= W) continue;
        const len = 3 + Math.floor(rr() * 4), thick = rr() < 0.4 ? 2 : 1;
        for (let t = 0; t < thick; t++) for (let k = 0; k < len - t * 2; k++) {
          const i = this.at(x + (left ? k : -k), y + t);
          if (free(i)) { this.solid[i] = true; this.vein[i] = ''; }
        }
      }
      // Runde 22: winzige frei schwebende Felsstücke (unter 4 Zellen, ohne Halt an Wand/Rand/anderem Fels) wieder entfernen
      const seen = new Uint8Array(W * H);
      for (let s0 = 0; s0 < W * H; s0++) {
        if (seen[s0] || !this.solid[s0] || !ok(s0) || this.edge[s0] || this.isChasm(s0)) continue;
        const comp = [s0];
        seen[s0] = 1;
        let anchored = false;
        for (let h = 0; h < comp.length; h++) {
          const i = comp[h], x = this.x(i), y = this.y(i);
          if (x === 0 || x === W - 1 || y === H - 1 || this.side(x, y) !== 0) anchored = true;
          for (const j of this.neighbors(i)) {
            if (!this.solid[j] || seen[j]) continue;
            if (!ok(j) || this.edge[j] || this.isChasm(j)) { anchored = true; continue; }
            seen[j] = 1; comp.push(j);
          }
        }
        if (!anchored && comp.length < 4) for (const i of comp) { this.solid[i] = false; this.vein[i] = vein0[i]; }
      }
    }
    // Höhlen: offene Taschen im Feld, erst durch Graben erreichbar. Unregelmäßig und eher breit als hoch
    // (wie ausgewaschene Hohlräume), auf dem Höhlenboden wachsen Bäume.
    for (let n = 0; n < st.caves; n++) {
      if (H < 6) break;
      const size = 3 + Math.floor(rr() * 6) + (rr() < 0.25 ? 2 : 0);
      const cx = 1 + Math.floor(rr() * Math.max(1, W - 4)), cy = Math.max(3, Math.floor(H * 0.35 + rr() * (H * 0.65 - 3)));
      const okCave = (i: number) => i >= 0 && ok(i) && this.y(i) >= 3 && this.y(i) < H - 1 && this.special[i] !== 'ultra' && this.special[i] !== 'treasure' && this.special[i] !== 'tree' && this.link[i] < 0 && !this.caveCells.includes(i);
      const cells: number[] = [];
      const front = [this.at(cx, cy)];
      while (front.length && cells.length < size) {
        const i = front.splice(Math.floor(rr() * front.length), 1)[0];
        if (cells.includes(i) || !okCave(i)) continue;
        cells.push(i);
        for (const j of this.neighbors(i)) {
          // waagerecht wächst die Höhle gern, nach oben und unten seltener
          if (cells.includes(j)) continue;
          if (this.y(j) === this.y(i) || rr() < 0.4) front.push(j);
        }
      }
      if (cells.length < 3) continue;
      for (const i of cells) { this.solid[i] = false; this.special[i] = ''; this.vein[i] = ''; this.caveCells.push(i); }
      // Bäume auf dem Boden: Zelle unten in der Höhle, darüber offen (Krone), darunter fester Boden
      const floor = cells.filter(i => {
        const below = this.at(this.x(i), this.y(i) + 1), above = this.at(this.x(i), this.y(i) - 1);
        return below >= 0 && !cells.includes(below) && above >= 0 && cells.includes(above);
      });
      for (let t = 0; t < st.trees && floor.length; t++) {
        const i = floor.splice(Math.floor(rr() * floor.length), 1)[0];
        this.special[i] = 'tree';
        this.caveCells = this.caveCells.filter(c => c !== i);
      }
    }
    this.fixReach();
  }

  /**
   * Runde 11d (Wunsch der Person: nicht immer das gleiche Rechteck): unregelmäßige Feldform. Am linken und rechten
   * Rand und unten greift das Erdreich in weichen Buchten ins Feld (0-3 Spalten, unten 0-2 Reihen). Erst ab Fels (wie die Felsbänke). Dafür ist das
   * Feld um EDGE_PAD Spalten breiter (game.fieldCols), die Blockzahl bleibt im Schnitt gleich. Die obersten Reihen
   * bleiben frei (Einstieg). Mit Seitenstollen nur der untere Rand im Hauptfeld, Stollen und Schlucht bleiben gerade.
   */
  private shapeEdges(ok: (i: number) => boolean) {
    if (this.cols < EDGE_MIN_COLS || this.rows < 8) return;
    const wing = !!(this.wing.wl || this.wing.wr);
    const m = edgeMargins(this.cols, this.rows, this.seed);
    const c = Math.floor(this.cols / 2);
    for (let i = 0; i < this.solid.length; i++) {
      if (!ok(i)) continue;
      const x = this.x(i), y = this.y(i);
      // Runde 17: auch die Außenwand der Seitenstollen franst aus (mindestens 3 Spalten Stollen bleiben)
      // Areale: Außenwand immer mindestens 1 Spalte, auch ganz oben (oben ist eh die Felslinie)
      const ar = this.wing.ar ? 1 : 0, raw = (v: number) => ar ? Math.min(4, v + 1) : v;
      const left = wing ? (this.wing.cs ? Math.min(raw(ar ? m.rawL[y] : m.left[y]), this.chasmX(0, y) - 3) : 0) : m.left[y];
      const right = wing ? (this.wing.cs ? Math.min(raw(ar ? m.rawR[y] : m.right[y]), this.cols - this.chasmX(1, y) - CHASM - 3) : 0) : m.right[y];
      const sd = this.side(x, y);
      // der Hauptschacht in der Mitte bleibt frei, damit der Förderkorb bis ganz unten fahren kann
      const bottom = sd !== -2 && sd !== 2 && (!wing || sd === 0 || this.wing.cs) && Math.abs(x - c) > 2 && y >= this.rows - m.bottom[x];
      const out = x < left || x >= this.cols - right || bottom;
      if (!out) continue;
      const sp = this.special[i];
      if (sp && sp !== 'gold' && sp !== 'coin' && sp !== 'bomb' && sp !== 'laser' && sp !== 'shard' && !isBlockKind(sp)) continue; // Schätze, Ultra, Käfige ... bleiben
      if (this.link[i] >= 0) for (const c of this.cellsOf(i)) this.link[c] = -1;
      this.caveCells = this.caveCells.filter(c => c !== i);
      this.solid[i] = true; this.edge[i] = 1; this.special[i] = ''; this.vein[i] = ''; this.build[i] = 0;
    }
    this.fixReach();
  }

  /**
   * Runde 31 (Bewertung: in ausgegrabenen Höhlen schweben Mini-Inseln aus Fels): kleine Fels-Stücke ohne Halt
   * (kein Feldrand, Boden, Buchten-Fels, Schlucht oder alter Fels) bekommen eine kurze Fels-Brücke zur Wand/zum Boden
   * bzw. zu verankertem Fels, sonst werden sie zu normalen Blöcken. Brücken nur durch leere Steinblöcke (kein Erz,
   * kein Sonderblock, nicht im Hauptschacht), danach wird die Erreichbarkeit geprüft und Übriggebliebenes entfernt.
   */
  tidyIslands(ok: (i: number) => boolean, link = true) {
    const W = this.cols, H = this.rows, N = W * H, mid = Math.floor(W / 2);
    const rock = (i: number) => this.solid[i] && !this.isChasm(i);
    const fixed = (i: number) => !ok(i) || !!this.edge[i] || this.arealLine(i);
    const border = (i: number) => { const x = this.x(i); return x === 0 || x === W - 1 || this.y(i) === H - 1; };
    // verankert: Fels, der (über Fels) an Rand, Buchten, Schlucht, Areal-Linie oder altem Fels hängt
    const anch = new Uint8Array(N), q: number[] = [];
    for (let i = 0; i < N; i++) if (this.solid[i] && (this.isChasm(i) || fixed(i) || border(i))) { anch[i] = 1; q.push(i); }
    for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (!anch[j] && rock(j)) { anch[j] = 1; q.push(j); }
    const fill = (i: number) => ok(i) && !this.solid[i] && !this.special[i] && !this.vein[i] && this.link[i] < 0 && this.y(i) >= 2
      && Math.abs(this.x(i) - mid) > 2 && !this.caveCells.includes(i) && !this.isChasm(i);
    const seen = new Uint8Array(N);
    let filled = false;
    for (let s0 = 0; s0 < N; s0++) {
      if (seen[s0] || anch[s0] || !rock(s0)) continue;
      const comp = [s0]; seen[s0] = 1;
      for (let h = 0; h < comp.length; h++) for (const j of this.neighbors(comp[h])) if (!seen[j] && rock(j) && !anch[j]) { seen[j] = 1; comp.push(j); }
      if (comp.length >= ISLAND_MIN) continue;
      let path: number[] | null = null;
      if (link) {
        // kürzeste Brücke (Breitensuche über leere Steinblöcke), unten zuerst, damit es eher wie ein Pfeiler aussieht
        const from = new Map<number, number>(), front: number[] = [];
        for (const c of comp) for (const j of [this.at(this.x(c), this.y(c) + 1), ...this.neighbors(c)])
          if (j >= 0 && !from.has(j) && fill(j)) { from.set(j, -1); front.push(j); }
        let depth = 1, hit = -1;
        while (front.length && depth <= ISLAND_LINK && hit < 0) {
          const next: number[] = [];
          for (const i of front) {
            if (border(i) || this.neighbors(i).some(j => anch[j])) { hit = i; break; }
            for (const j of this.neighbors(i)) if (!from.has(j) && fill(j)) { from.set(j, i); next.push(j); }
          }
          front.length = 0; front.push(...next); depth++;
        }
        if (hit >= 0) { path = []; for (let i = hit; i >= 0; i = from.get(i)!) path.push(i); }
      }
      if (path) {
        for (const i of path) { this.solid[i] = true; this.build[i] = 0; }
        for (const i of [...comp, ...path]) anch[i] = 1;
        filled = true;
      } else for (const i of comp) { this.solid[i] = false; this.vein[i] = ''; }
    }
    if (filled) { this.fixReach(); this.tidyIslands(ok, false); }
  }

  /** Jede Nicht-Fels-Zelle muss von oben erreichbar sein; sonst Fels an ihrem Rand entfernen. */
  private fixReach() {
    const W = this.cols, N = W * this.rows;
    for (let round = 0; round < 12; round++) {
      // gesperrte Blöcke zählen hier wie Fels: alles dahinter muss auch ohne Werkzeug erreichbar sein
      const wall = (i: number) => this.solid[i] || this.lockable(i);
      // 1) von oben ohne Schlucht: Hauptfeld (und alte, oben offene Stollen)
      const seen = new Uint8Array(N), q: number[] = [];
      for (let x = 0; x < W; x++) if (!wall(x)) { seen[x] = 1; q.push(x); }
      for (let h = 0; h < q.length; h++) for (const j of this.neighbors(q[h])) if (!seen[j] && !wall(j)) { seen[j] = 1; q.push(j); }
      // 2) Runde 17: Areale hinter der Schlucht sind oben zu und nur über eine Brücke erreichbar: Schlucht zählt dort als Weg
      const seen2 = seen.slice(), q2: number[] = [];
      if (this.wing.wl) for (let i = 0; i < N; i++) if (this.isChasm(i)) { seen2[i] = 1; q2.push(i); }
      for (let h = 0; h < q2.length; h++) for (const j of this.neighbors(q2[h])) if (!seen2[j] && !wall(j) && Math.abs(this.sideOf(j)) === 1) { seen2[j] = 1; q2.push(j); }
      let changed = false;
      for (let i = 0; i < N; i++) {
        if (this.solid[i]) continue;
        const sd = this.sideOf(i), ok = Math.abs(sd) === 1 ? seen2 : seen;
        if (ok[i]) continue;
        // Runde 9 (Bot "billig" hing bei 46 m): ein gesperrter Block ganz in Fels zählt nach dem Werkzeug-Kauf
        // für "Ebene geschafft", war aber unerreichbar. Er braucht einen erreichbaren Nachbarn.
        if (wall(i) && this.neighbors(i).some(j => ok[j])) continue;
        for (const j of this.neighbors(i)) {
          if (this.solid[j] && !this.isChasm(j) && !this.arealLine(j)) { this.solid[j] = false; this.edge[j] = 0; changed = true; }
          else if (this.lockable(j)) { this.special[j] = ''; changed = true; }
        }
      }
      if (!changed) return;
    }
  }

  /** Runde 17: Felslinie oben/unten und äußerste Wand eines Areals (bleiben immer stehen) */
  private arealLine(i: number) { const x = this.x(i), y = this.y(i); return !!this.wing.ar && (y === 0 || y === this.rows - 1 || x === 0 || x === this.cols - 1) && Math.abs(this.sideOf(i)) === 1; }

  /** Block-Art, die (irgendwann) gesperrt sein kann */
  private lockable(i: number) { const k = this.special[i]; return isBlockKind(k) && !!BLOCK_KINDS[k].need; }

  /** Alle Zellen, die zum selben Block gehören (1 oder 4). */
  cellsOf(i: number): number[] {
    const a = this.link[i];
    if (a < 0) return [i];
    const x = this.x(a), y = this.y(a);
    return [a, this.at(x + 1, y), this.at(x, y + 1), this.at(x + 1, y + 1)];
  }
  /** Anker eines Blocks (bei Giga oben links). */
  anchor(i: number) { return this.link[i] >= 0 ? this.link[i] : i; }
  isGiga(i: number) { return this.link[i] >= 0; }

  /** Ultra-Punkte: wenige pro Feld, versteckt in der unteren Hälfte. */
  private placeUltra(extra = 0) {
    const count = 1 + extra + Math.floor((this.cols * this.rows) / 400);
    for (let k = 0; k < count; k++) {
      const y = Math.floor(this.rows / 2 + Math.random() * (this.rows / 2));
      const x = Math.floor(Math.random() * this.cols);
      this.special[y * this.cols + x] = 'ultra';
    }
  }

  get ultraLeft(): number {
    let n = 0;
    for (let i = 0; i < this.special.length; i++) if (this.special[i] === 'ultra' && this.hp[i] > 0) n++;
    return n;
  }

  x(i: number) { return i % this.cols; }
  y(i: number) { return Math.floor(i / this.cols); }
  /** Tiefe (Meter) einer Reihe: die Reihen teilen sich die Meter der Ebene. */
  rowDepth(y: number) { return this.depth0 + Math.floor((y * this.span) / this.rows); }
  depth(i: number) { return this.rowDepth(this.y(i)); }
  /** Sichtbares Material: Erz der Ader, sonst Gestein nach Tiefe. */
  ore(i: number): Ore { return this.vein[this.anchor(i)] || this.rock(i); }
  /**
   * Gestein einer Zelle mit weichem Übergang (nur Optik): an Zonen-Grenzen greift das Gestein der
   * Nachbar-Zone in welligen Zungen ein paar Meter hinüber, statt einer geraden Linie.
   */
  rock(i: number): Rock {
    this.ensureGeo();
    const r = this.rockOf[i];
    if (r) return r;
    if (!(i >= 0 && i < this.tintOf.length)) return oreAt(this.depth(i));
    this.calcGeo(i);
    return this.rockOf[i]!;
  }
  /** Helligkeit eines Gesteins-Blocks nach Schicht (nur Optik, -0,14 … +0,1). */
  tint(i: number): number { this.rock(i); return this.tintOf[i] || 0; }
  /** Geologie dieses Feldes (Schichten, Verwerfung, Linsen, Kluft-Richtung) aus der Saat. */
  get geo(): Geo { return geoFor(this.seed); }
  /** Spalte relativ zur Feld-Mitte (bleibt beim Vergrößern ungefähr gleich). */
  xc(x: number): number { return x - Math.floor(this.cols / 2); }
  private rockOf: (Rock | undefined)[] = [];
  private tintOf: Float32Array = new Float32Array(0);
  private geoKey: number[] = [];
  /**
   * Gestein und Helligkeit je Zelle (Runde 11): Zonen-Grenzen folgen den schrägen, welligen Schichten,
   * dazu Linsen aus Nachbar-Gestein und helle/dunkle Bänder. Wird gemerkt, bis das Feld wächst.
   * Runde 45 (Leistung): je Zelle erst gerechnet, wenn sie gebraucht wird (sonst ein Hänger bei jedem Wachsen).
   */
  private ensureGeo() {
    // schneller Vergleich ohne Text (wird für jeden Block in jedem Bild gefragt)
    const k = this.geoKey;
    if (k[0] === this.cols && k[1] === this.rows && k[2] === this.seed && k[3] === this.depth0 && k[4] === this.span) return;
    this.geoKey = [this.cols, this.rows, this.seed, this.depth0, this.span];
    const n = this.cols * this.rows;
    this.rockOf = new Array(n);
    this.tintOf = new Float32Array(n);
  }
  private calcGeo(i: number) {
    if (SLIM && deckeAt(this.depth(i)) >= 0) { // Steindecke: eine geschlossene Schicht aus dem Gestein zwei Zonen tiefer
      this.rockOf[i] = ROCK_ORDER[Math.min(ROCK_ORDER.length - 1, ROCK_ORDER.indexOf(oreAt(this.depth(i))) + 2)];
      this.tintOf[i] = 0;
      return;
    }
    const g = this.geo, mPerRow = this.span / this.rows;
    const x = this.x(i), y = this.y(i), xc = this.xc(x);
    // Runde 11b: Übergang folgt den Schichten und greift in weichen Zungen und Flecken über (Rauschen)
    const off = clampN(strataShift(g, xc, y) * Math.max(0.5, mPerRow) + softNoise(xc, this.depth(i), ZONE_NOISE_SEED) * 4.2, -6, 6);
    let rock = oreAt(Math.max(0, this.depth(i) + Math.round(off) + rockGrain(x, y, this.seed)));
    const l = lensAt(g, xc, y);
    if (l && l.step) {
      // Linse aus dem Gestein direkt über oder unter der Zone dieser Tiefe (nie zwei Zonen weit weg)
      const k = ROCK_ORDER.indexOf(oreAt(this.depth(i))) + l.step;
      if (k >= 0 && k < ROCK_ORDER.length) rock = ROCK_ORDER[k];
    }
    this.rockOf[i] = rock;
    if (l && !l.step) { this.tintOf[i] = 0.13; return; }
    this.tintOf[i] = bandTint(g, xc, y, this.seed);
  }
  /** Loot eines (ganzen) Blocks inkl. Dichte; Giga-Blöcke geben ×8. */
  value(i: number) {
    const a = this.anchor(i);
    const v = this.vein[a];
    const k = this.special[a];
    return valueAt(this.depth(a)) * (v ? ORE_VALUE[v] * DENSITY_VALUE[this.density[a]] * VEIN_RICH : 1) * (this.link[i] >= 0 ? 4 * GIGA_VALUE : 1) * (isBlockKind(k) ? BLOCK_KINDS[k].value : 1)
      * (this.wing.wl && this.sideOf(a) ? this.wing.loot : 1);
  }
  isAlive(i: number) { return i >= 0 && i < this.hp.length && this.hp[i] > 0; }
  at(x: number, y: number) { return x < 0 || y < 0 || x >= this.cols || y >= this.rows ? -1 : y * this.cols + x; }

  private nbs: (readonly number[])[] = [];
  private nbCols = -1;
  private nbRows = -1;
  /** Nachbarn links, rechts, oben, unten. Runde 45: je Feldgröße einmal gerechnet und geteilt (nicht verändern!). */
  neighbors(i: number): readonly number[] {
    if (this.nbCols !== this.cols || this.nbRows !== this.rows) { this.nbCols = this.cols; this.nbRows = this.rows; this.nbs = []; }
    return this.nbs[i] ?? (this.nbs[i] = this.calcNeighbors(i));
  }
  private calcNeighbors(i: number): number[] {
    const x = this.x(i), y = this.y(i), out: number[] = [];
    let j = this.at(x - 1, y); if (j >= 0) out.push(j);
    j = this.at(x + 1, y); if (j >= 0) out.push(j);
    j = this.at(x, y - 1); if (j >= 0) out.push(j);
    j = this.at(x, y + 1); if (j >= 0) out.push(j);
    return out;
  }

  /** Schacht mitten im Dorf (SHAFT_COLS breit): nur hier kommt man von oben ins Feld. */
  inShaft(x: number) { const c = Math.floor(this.cols / 2); return x >= c - 2 && x <= c + 2; }
  /** Kletterseile: Spalten, in denen ein schmaler Seil-Schacht durchs Erdreich ins Feld führt (Upgrade „Kletterseile“). */
  ropeCols: number[] = [];
  /** Kommt man in Spalte x von oben ins Feld? (Hauptschacht oder Kletterseil) */
  isEntry(x: number) { return this.inShaft(x) || this.ropeCols.includes(x); }
  /** Seil-Spalten für eine Upgrade-Stufe: 1 = beide Ränder, 2 = + Viertel, 3 = + Achtel. */
  static ropeColsFor(cols: number, lvl: number): number[] {
    if (lvl <= 0) return [];
    const fr = lvl >= 3 ? [0, 1 / 8, 1 / 4, 3 / 8, 5 / 8, 3 / 4, 7 / 8, 1] : lvl >= 2 ? [0, 1 / 4, 3 / 4, 1] : [0, 1];
    const c = Math.floor(cols / 2), out: number[] = [];
    for (const q of fr) {
      const x = Math.min(cols - 1, Math.round(q * (cols - 1)));
      if (x >= c - 3 && x <= c + 3) continue; // nicht direkt neben den Hauptschacht
      if (!out.includes(x)) out.push(x);
    }
    return out;
  }
  setRopes(cols: number[]) {
    if (cols.length === this.ropeCols.length && cols.every((v, i) => v === this.ropeCols[i])) return false;
    this.ropeCols = cols;
    this.refreshExposed();
    return true;
  }
  get shaftX0() { return this.left + (Math.floor(this.cols / 2) - 2) * BLOCK; }
  get shaftX1() { return this.shaftX0 + SHAFT_COLS * BLOCK; }
  /** Fackeln, die Krümel in dunklen Gängen aufgestellt haben (Zellen-Index). */
  torches: number[] = [];

  /** Freiliegend: unter dem Schacht oder ein Nachbar ist schon weg (Seiten und Oberfläche sind Erdreich/Dorf). */
  calcExposed(i: number): boolean {
    if (!this.isAlive(i) || this.solid[i]) return false;
    if (this.y(i) === 0 && this.isEntry(this.x(i))) return true;
    return this.neighbors(i).some(j => this.isOpen(j));
  }
  refreshExposed() {
    this.exposed = this.hp.map((_, i) => this.calcExposed(i));
  }

  /** Seite, an der ein Krümel stehen kann (oben bevorzugt). */
  openSide(i: number): [number, number] {
    const x = this.x(i), y = this.y(i);
    const up = y === 0 ? this.isEntry(x) : this.isOpen(this.at(x, y - 1));
    if (up && Math.random() < 0.75) return [0, -1];
    const opts: [number, number][] = [];
    if (up) opts.push([0, -1]);
    if (x > 0 && this.isOpen(this.at(x - 1, y))) opts.push([-1, 0]);
    if (x < this.cols - 1 && this.isOpen(this.at(x + 1, y))) opts.push([1, 0]);
    if (y < this.rows - 1 && this.isOpen(this.at(x, y + 1))) opts.push([0, 1]);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : [0, -1];
  }

  /** Schaden auf einen Block (bei Giga auf alle 4 Zellen gemeinsam). Gibt true zurück, wenn er zerbricht. */
  damage(i: number, dmg: number): boolean {
    if (this.solid[i] || this.isLocked(i)) return false;
    const fid = this.formOf(i);
    if (fid >= 0) {
      // Runde 19: Erz-Form teilt sich die Härte (Summe aller Blöcke); jeder Block zeigt denselben Rest (Risse wachsen gemeinsam)
      const fm = this.forms[fid];
      let hp = 0, max = 0;
      for (const c of fm.cells) { hp += Math.max(0, this.hp[c]); max += this.maxHp[c]; }
      const left = hp - dmg, fr = Math.max(0, left / max);
      for (const c of fm.cells) { this.hp[c] = Math.max(1e-9, this.maxHp[c] * fr); this.flash[c] = 1; }
      return left <= 0;
    }
    const cells = this.cellsOf(i);
    const hp = this.hp[cells[0]] - dmg;
    for (const c of cells) { this.hp[c] = hp; this.flash[c] = 1; }
    return hp <= 0;
  }

  kill(i: number) {
    if (this.solid[i]) return;
    for (const c of this.cellsOf(i)) {
      if (this.hp[c] === -1 && this.exposed[c] === false) continue;
      if (this.counts(c)) this.alive--;
      this.hp[c] = -1;
      this.exposed[c] = false;
    }
    for (const c of this.cellsOf(i)) for (const j of this.neighbors(c)) this.exposed[j] = this.calcExposed(j);
    // eine Zelle einer Form brach einzeln weg (Ereignis, Sprengung): Formen neu bestimmen
    if (!this.formDirty && this.form[i] >= 0) this.formDirty = true;
    else this.checkForms(this.cellsOf(i));
  }

  /**
   * Zonen-Ereignisse (Runde 3): eine offene Zelle wird wieder zu einem Block (Geröll beim Einsturz,
   * Basalt-Kruste nach dem Lava-Fluss). Gibt false zurück, wenn die Zelle nicht frei ist.
   */
  revive(i: number, hp: number, special: Special): boolean {
    if (!this.isOpen(i) || this.build[i] || this.link[i] >= 0) return false;
    this.hp[i] = hp; this.maxHp[i] = hp;
    this.special[i] = special; this.vein[i] = ''; this.density[i] = 1; this.flash[i] = 1;
    // Runde 45 (Wand bei 226/232/245 m): Lava-Kruste und Geröll fallen auch in Seitenstollen ohne Brücke. Dort zählt
    // nichts zur Ebene; zählten sie hier trotzdem hoch, blieb am Ende ein Rest stehen, den es gar nicht gibt.
    if (this.counts(i)) { this.alive++; if (this.alive > this.peak) this.peak = this.alive; }
    this.formDirty = true;
    this.exposed[i] = this.calcExposed(i);
    for (const j of this.neighbors(i)) this.exposed[j] = this.calcExposed(j);
    return true;
  }

  /** Ein Baumstumpf (offene Zelle) treibt neu aus: wieder ein Baum, der Holz gibt, aber nicht zur Ebene zählt. */
  regrowTree(i: number): boolean {
    if (i < 0 || i >= this.hp.length || this.hp[i] > 0 || this.solid[i] || this.link[i] >= 0) return false;
    this.special[i] = 'tree'; this.vein[i] = ''; this.density[i] = 1; this.flash[i] = 1;
    this.build[i] = REGROWN;
    this.maxHp[i] = this.hp[i] = this.calcMax(i);
    this.exposed[i] = this.calcExposed(i);
    for (const j of this.neighbors(i)) this.exposed[j] = this.calcExposed(j);
    return true;
  }

  /** Während des Aufbaus: ist Block i schon nachgewachsen? */
  built(i: number): boolean {
    if (this.appear >= 1) return true;
    return (this.rows - 1 - this.y(i)) / this.rows < this.appear * 1.02;
  }

  /** Feld vergrößern: neue Spalten links und rechts, neue Reihen unten. Bisheriger Fortschritt bleibt. */
  resize(cols: number, rows: number, chances: SpecialChances) {
    // Mit Seitenstollen bleibt die Breite: neue Spalten landeten früher in den Stollen, das Hauptfeld wuchs nie
    // und jedes Neuberechnen vergrößerte das Feld wieder (endlos breit, Spiel wurde langsam und hing fest).
    if (this.wing.wl || this.wing.wr) cols = this.cols;
    if (cols <= this.cols && rows <= this.rows) return;
    cols = Math.max(cols, this.cols);
    rows = Math.max(rows, this.rows);
    const addL = Math.floor((cols - this.cols) / 2);
    const old = { hp: this.hp, special: this.special, density: this.density, vein: this.vein, link: this.link, solid: this.solid, build: this.build, edge: this.edge, cols: this.cols, rows: this.rows };
    const remap = (oi: number) => Math.floor(oi / old.cols) * cols + (oi % old.cols) + addL;
    if (this.knolle) this.knolle.x += addL;
    const oldShape = this.shape;
    this.shape = new Int32Array(cols * rows).fill(-1);
    for (let oi = 0; oi < oldShape.length; oi++) if (oldShape[oi] >= 0) { const ni = remap(oi); if (ni >= 0 && ni < this.shape.length && (oi % old.cols) + addL < cols) this.shape[ni] = oldShape[oi]; }
    // mit Seitenstollen: neue Spalten wachsen außen an die Stollen, die Schlucht bleibt, wo sie ist
    if (this.wing.wl) { this.wing.wl += addL; this.wing.wr += cols - old.cols - addL; }
    // neue Reihen: Schlucht-Verlauf weiterführen (gleiche Saat, die alten Reihen bleiben, wie sie sind)
    if (this.wing.cs && rows > old.rows) {
      const [l, r] = this.wing.cs;
      this.wing.cs = [extendProfile(l, rows, this.seed + 101, this.wing.wl - CHASM, 1), extendProfile(r, rows, this.seed + 202, this.wing.wr - CHASM, -1)];
    }
    this.cols = cols;
    this.rows = rows;
    this.hp = []; this.maxHp = []; this.special = []; this.flash = []; this.density = []; this.vein = []; this.link = []; this.solid = []; this.build = [];
    const fresh: boolean[] = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const ox = x - addL;
        const oi = y * old.cols + ox;
        // alter Rand (Erdreich der Feldform) liegt nach dem Wachsen innen: wird neu erzeugt
        // Runde 17: die alte Fels-Unterkante eines Areals wird beim Wachsen nach unten neu erzeugt (liegt jetzt mitten drin)
        const oldLine = !!this.wing.ar && rows > old.rows && y === old.rows - 1 && old.solid[oi] && Math.abs(this.side(x, y)) === 1;
        const keep = ox >= 0 && ox < old.cols && y < old.rows && !old.edge[oi] && !oldLine;
        fresh.push(!keep);
        this.flash.push(keep ? 0 : 1);
        this.special.push(keep ? old.special[oi] : '');
        this.density.push(keep ? old.density[oi] : 1);
        this.vein.push(keep ? old.vein[oi] : '');
        this.link.push(keep && old.link[oi] >= 0 ? remap(old.link[oi]) : -1);
        this.hp.push(keep ? old.hp[oi] : 0);
        this.solid.push(keep ? old.solid[oi] : false);
        this.build.push(keep ? old.build[oi] : 0);
      }
    this.edge = new Uint8Array(cols * rows);
    this.torches = this.torches.map(remap);
    this.marks = this.marks.map(remap);
    this.wing.caches = this.wing.caches.map(remap);
    this.wing.scanned = this.wing.scanned.map(remap);
    if (this.wing.goal) this.wing.goal.cells = this.wing.goal.cells.map(remap);
    for (const p of this.wing.pockets || []) p.cells = p.cells.map(remap);
    this.placeSpecials(chances, i => fresh[i]);
    this.paintVeins(chances, i => fresh[i]);
    this.placeGiga(chances.giga, i => fresh[i]);
    if (chances.blocks) this.placeBlocks(chances.blocks, i => fresh[i]);
    if (chances.structure) this.carve({ ...chances.structure, caves: Math.round(chances.structure.caves * 0.5) }, i => fresh[i]);
    if (this.wing.wl) this.paintChasm(i => fresh[i]);
    else if (chances.blocks) this.fixReach();
    if (this.wing.ar) this.closeAreale(i => fresh[i]);
    if (chances.structure?.rock) { this.shapeEdges(i => fresh[i]); this.tidyIslands(i => fresh[i]); }
    if (SLIM) this.paintDecke(i => fresh[i]);
    const opened = this.clearShaft(fresh);
    this.sealEnclosed(i => fresh[i]);
    for (let i = 0; i < this.hp.length; i++) {
      this.maxHp.push(this.calcMax(i));
      if (fresh[i]) this.hp[i] = this.maxHp[i];
      // fixReach kann beim Wachsen alten Fels öffnen: der hatte unendliche HP und wäre sonst nie abbaubar (Hänger)
      else if (!this.solid[i] && this.hp[i] > 0 && !Number.isFinite(this.hp[i])) this.hp[i] = this.maxHp[i];
    }
    for (const i of this.caveCells) this.hp[i] = -1;
    for (const i of opened) this.hp[i] = -1;
    this.caveCells = [];
    // Taschen dürfen nach dem Wachsen nichts abschneiden, sonst fallen die ungesicherten weg
    if (this.wing.pockets?.length && !reachOk(this, new Set(this.wing.pockets.filter(p => !p.secured).flatMap(p => p.cells))))
      this.wing.pockets = this.wing.pockets.filter(p => p.secured);
    this.syncPockets();
    this.buildForms();
    this.countAlive();
    this.refreshExposed();
  }

  // Welt-Koordinaten: Feld mittig über x = 0, oben bei y = 0
  get left() { return -(this.cols * BLOCK) / 2; }
  get width() { return this.cols * BLOCK; }
  get height() { return this.rows * BLOCK; }
  center(i: number): [number, number] {
    return [this.left + this.x(i) * BLOCK + BLOCK / 2, this.y(i) * BLOCK + BLOCK / 2];
  }
  indexAt(wx: number, wy: number): number {
    return this.at(Math.floor((wx - this.left) / BLOCK), Math.floor(wy / BLOCK));
  }

  toSave(): FieldSave {
    return {
      cols: this.cols, rows: this.rows, layer: this.layer, depth0: this.depth0, span: this.span, kb: this.best || undefined,
      hp: this.hp.map(h => (h > 0 ? Math.round(h * 100) / 100 : -1)), special: this.special,
      density: this.density, vein: this.vein, link: this.link, torches: this.torches,
      solid: this.solid.flatMap((v, i) => (v ? [i] : [])),
      build: this.build.some(b => b) ? this.build : undefined,
      marks: this.marks,
      exp: this.wing.wl || this.wing.caches.length || this.wing.pockets?.length ? this.wing : undefined,
      seed: this.seed,
      edge: this.edge.some(v => v) ? [...this.edge].flatMap((v, i) => (v ? [i] : [])) : undefined,
      shp: this.shape.some(v => v >= 0) ? [...this.shape].flatMap((v, i) => (v >= 0 ? [i, v] : [])) : undefined,
      spb: this.spBoost > 1 ? Math.round(this.spBoost * 1000) / 1000 : undefined,
      pk: this.peak || undefined,
      geode: this.knolle,
      ort: this.ort,
    };
  }
}

function clampN(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }

/** Runde 11d: unregelmäßige Feldform. So viele Spalten ist ein neues Feld breiter (ab EDGE_MIN_COLS), der Rand nimmt sie wieder weg. */
export const EDGE_PAD = 2;
export const EDGE_MIN_COLS = 16;

/** Rand-Buchten je Reihe (links/rechts) und je Spalte (unten), rein aus der Saat: weiche Wellen, 0-3 bzw. 0-2 Zellen. */
export function edgeMargins(cols: number, rows: number, seed: number): { left: number[]; right: number[]; bottom: number[]; rawL: number[]; rawR: number[] } {
  const prof = (n: number, s: number, base: number, amp: number, max: number) =>
    Array.from({ length: n }, (_, k) => clampN(Math.round(base + softNoise(k, s * 13.7, seed + s, 4.5) * amp), 0, max));
  const left = prof(rows, 1, 1.05, 2.6, 3), right = prof(rows, 2, 1.05, 2.6, 3), bottom = prof(cols, 3, 0.45, 2.2, 2);
  // oben bleibt der Einstieg frei: die ersten Reihen höchstens wenig eingerückt
  const rawL = left.slice(), rawR = right.slice();
  for (let y = 0; y < rows; y++) { const cap = Math.max(0, y - 2); left[y] = Math.min(left[y], cap); right[y] = Math.min(right[y], cap); }
  return { left, right, bottom, rawL, rawR };
}

/** Feste Saat für das Übergangs-Rauschen: gleich für alle Ebenen, damit die Zungen an der Ebenen-Grenze weiterlaufen. */
export const ZONE_NOISE_SEED = 1777;

/** Körnung am Gesteins-Übergang: einzelne Blöcke greifen einen Meter hinüber. */
export function rockGrain(x: number, y: number, seed: number): number {
  const h = (((x * 73856093) ^ (y * 19349663) ^ seed) >>> 0) % 100;
  return h < 12 ? -1 : h > 88 ? 1 : 0;
}

/** Welliger Versatz (in Metern, etwa -3..3) für den Gesteins-Übergang: glatte Wellen plus etwas Körnung. */
export function rockWobble(x: number, y: number, seed: number): number {
  const w = Math.sin(x * 0.31 + seed * 0.001) * 1.6 + Math.sin(x * 0.83 + seed * 0.0037 + y * 0.2) * 0.9;
  const h = (((x * 73856093) ^ (y * 19349663) ^ seed) >>> 0) % 100;
  return Math.round(w + (h < 12 ? -1 : h > 88 ? 1 : 0));
}

/**
 * Runde 17 (Wunsch der Person: Schluchten nicht mehr gerade): Versatz der Schlucht je Reihe, 0 bis -4 (nach außen,
 * in den Stollen hinein, damit Hauptfeld, Seile und Schacht nie kleiner werden). Kontrollierter Zufall: weiche Welle
 * aus der Saat, höchstens 1 Spalte Sprung je Reihe (die Schlucht bleibt durchgehend), die ersten 2 Reihen gerade.
 * inner = Stollen-Breite ohne Schlucht; mindestens 3 Spalten Stollen bleiben.
 */
export function chasmProfile(rows: number, seed: number, inner: number): number[] {
  return extendProfile([], rows, seed, inner, 1);
}

/** Profil auf `rows` Reihen verlängern (die vorhandenen bleiben). sign = -1 für die rechte Seite (Werte 0..2). */
export function extendProfile(have: number[], rows: number, seed: number, inner: number, sign: 1 | -1): number[] {
  const out = have.slice(0, rows);
  // breite Stollen dürfen stärker schwingen (bis 4 Spalten), schmale weniger
  const lo = -Math.max(0, Math.min(4, inner - 3));
  for (let y = out.length; y < rows; y++) {
    if (y < 2) { out.push(0); continue; }
    const want = clampN(Math.round(lo / 2 + softNoise(y, 3.3, seed, 3.5) * (1.2 - lo * 0.55)), lo, 0);
    const prev = sign * (out[y - 1] ?? 0);
    out.push(sign * clampN(want, prev - 1, prev + 1) || 0);
  }
  return out;
}
