// Runde 10: Fortschritt oben sichtbar machen. Reine Regeln (ohne Zeichnen), damit Tests sie prüfen können.
// - Oberwelt-Stufe 0..8: Die Oberwelt startet schlicht und wird mit der Tiefe des Laufs reicher (Berge, Wald,
//   ferne Siedlung, Polarlicht, Himmelslaternen, Ballon, Burg, Zeppelin, Sternwarte). Alles, was es vor Runde 10 gab, ist ab Stufe 2 da.
// - Oberwelt-Biom: Nach jedem Kernbruch zieht das Dorf weiter (Tal → Herbstwald → Schneeberge → Wüste → Küste → Kristalltal).
// Nur Optik: keine Werte im Spiel hängen daran.
import type { GameState } from '../state';

export interface SurfaceStage { at: number; name: string; text: string }
/** Ab welcher Rekordtiefe (Meter in diesem Lauf) welche Stufe kommt. */
export const SURFACE_STAGES: SurfaceStage[] = [
  { at: 0, name: 'Lichtung', text: 'Nur ein Schacht, ein paar Bäume und weite Berge.' },
  { at: 6, name: 'Lager', text: 'Der Wald rückt näher, die Lichterkette brennt.' },
  { at: 20, name: 'Weiler', text: 'Im Tal gehen die ersten fernen Lichter an, Blumen wachsen.' },
  { at: 40, name: 'Dorf', text: 'Am Horizont wächst eine Nachbar-Siedlung.' },
  { at: 80, name: 'Marktflecken', text: 'Nachts tanzt Polarlicht, Himmelslaternen steigen auf.' },
  { at: 120, name: 'Bergstadt', text: 'Ein Heißluftballon kommt zu Besuch.' },
  // Runde 10 (Grafik): späte Stufen für tiefe Läufe
  { at: 160, name: 'Burgstadt', text: 'Auf dem Hügel steht jetzt eine Burg mit wehenden Fahnen.' },
  { at: 220, name: 'Himmelshafen', text: 'Ein Zeppelin zieht seine Runden über dem Dorf.' },
  { at: 300, name: 'Sternwarte', text: 'Auf der Felsnadel schaut eine Sternwarte in den Himmel.' },
];
/** Wie viele Meter eine neue Stufe zum Einblenden braucht (weicher Übergang statt Sprung). */
export const STAGE_FADE = 4;

export interface SurfaceBiome {
  id: string; name: string; text: string;
  /** Sprite-Sheet der Berge (far/near) */
  sheet: string;
  /** Gras an der Kante: dunkel, hell, Spitzen */
  grass: [string, string, string];
  /** Himmel-Tönung [r,g,b] für oben und Horizont, Stärke 0..1 */
  tint: { hi: number[]; lo: number[]; k: number };
}

export const SURFACE_BIOMES: SurfaceBiome[] = [
  { id: 'tal', name: 'Lila Tal', text: 'Hier fing alles an.', sheet: 'mountains', grass: ['#2f6e4f', '#3f8a5c', '#6fc98a'], tint: { hi: [0, 0, 0], lo: [0, 0, 0], k: 0 } },
  { id: 'herbst', name: 'Herbstwald', text: 'Das Dorf zieht in einen bunten Herbstwald.', sheet: 'mountains_herbst', grass: ['#6a4a26', '#8a5a2a', '#d08a3a'], tint: { hi: [70, 30, 60], lo: [190, 100, 90], k: 0.35 } },
  { id: 'winter', name: 'Schneeberge', text: 'Das Dorf zieht hinauf in die Schneeberge.', sheet: 'mountains_winter', grass: ['#7f8cbc', '#b8c4e8', '#f6f8ff'], tint: { hi: [26, 30, 70], lo: [110, 130, 190], k: 0.4 } },
  { id: 'wueste', name: 'Rote Wüste', text: 'Das Dorf zieht zu den Tafelbergen der Wüste.', sheet: 'mountains_wueste', grass: ['#8a5a3a', '#a8804a', '#d0a060'], tint: { hi: [70, 26, 50], lo: [230, 130, 100], k: 0.4 } },
  { id: 'kueste', name: 'Sternenküste', text: 'Das Dorf zieht ans Meer, ein Leuchtturm wacht.', sheet: 'mountains_kueste', grass: ['#2e4a40', '#4a6a50', '#8ac8a0'], tint: { hi: [20, 34, 70], lo: [90, 140, 180], k: 0.35 } },
  { id: 'kristall', name: 'Kristalltal', text: 'Das Dorf zieht in ein Tal voller leuchtender Kristalle.', sheet: 'mountains_kristall', grass: ['#3a2e5e', '#5a4a8e', '#4ee0d0'], tint: { hi: [24, 20, 60], lo: [80, 180, 190], k: 0.35 } },
];

/** Runde 10: Tiere, die je Biom um das Dorf streifen (Sheet surface_animal, `<name>_walk`/`_idle`). */
export const BIOME_ANIMALS: Record<string, string[]> = {
  tal: ['reh', 'lamm'], herbst: ['eichhorn', 'wildschwein'], winter: ['steinbock', 'schneeeule'],
  wueste: ['kamel', 'eidechse'], kueste: ['krabbe', 'moewe'], kristall: ['kristallschaf', 'glimmerschnecke'],
};
/** Wie viele Tiere bei dieser Oberwelt-Stufe unterwegs sind (Lichtung: keins, dann eins mehr je Stufe, höchstens 6). */
export function animalCount(level: number): number {
  return Math.max(0, Math.min(6, Math.floor(level)));
}

/**
 * Biom des aktuellen Laufs: wechselt mit jedem Kernbruch, danach wieder von vorn.
 * Runde 10: am Wegweiser im Dorf kann man ein schon besuchtes Biom fest wählen (s.home.biome, bleibt für immer).
 */
export function surfaceBiome(s: Pick<GameState, 'kern'> & { home?: GameState['home'] }): SurfaceBiome {
  const n = Math.max(0, s.kern.count | 0);
  const pick = s.home?.biome;
  if (typeof pick === 'number' && biomeChoices(s).includes(pick)) return SURFACE_BIOMES[pick];
  return SURFACE_BIOMES[n % SURFACE_BIOMES.length];
}

/** Biome, an denen das Dorf schon war (Index in SURFACE_BIOMES): nach n Kernbrüchen die ersten n+1. */
export function biomeChoices(s: Pick<GameState, 'kern'>): number[] {
  const n = Math.min(SURFACE_BIOMES.length - 1, Math.max(0, s.kern.count | 0));
  return Array.from({ length: n + 1 }, (_, i) => i);
}

/** Stufe mit Nachkomma (für weiches Einblenden): 2,5 = Stufe 2 voll, Stufe 3 halb da. */
export function surfaceLevel(s: Pick<GameState, 'kern' | 'run'>): number {
  const d = Math.max(0, s.run.maxDepth || 0);
  let lvl = 0;
  for (let i = 1; i < SURFACE_STAGES.length; i++) {
    const t = (d - SURFACE_STAGES[i].at + STAGE_FADE) / STAGE_FADE;
    if (t <= 0) break;
    lvl = i - 1 + Math.min(1, t);
  }
  // Nach einem Umzug ist die Lichtung schon eingerichtet: Wald und Lichterkette gleich da (höchstens Stufe 2 geschenkt).
  return Math.max(lvl, Math.min(2, s.kern.count | 0));
}

/** Ganze Stufe (für Meldungen). */
export function surfaceStage(s: Pick<GameState, 'kern' | 'run'>): number {
  return Math.min(SURFACE_STAGES.length - 1, Math.floor(surfaceLevel(s) + 1e-9));
}

/** Wie weit ein Teil der Stufe `n` schon zu sehen ist (0..1). */
export function stageAlpha(level: number, n: number): number {
  return Math.max(0, Math.min(1, level - n + 1));
}

// ---------------- Dorf passt sich dem Biom an (nur Optik) ----------------
/** Farbregel: Pixel mit Farbton in [from0, from1] (Grad) und genug Sättigung bekommen Farbton `to`,
 *  Sättigung × sat, Helligkeit × light (+ add). Umriss (sehr dunkel) und Glanzlichter bleiben. */
export interface HueRule { from: [number, number]; to: number; sat?: number; light?: number; add?: number; maxSat?: number; minL?: number }
/** wall = Putz der Wohnhäuser, building = Gebäude (Dach + Putz + heller Stein), Runde 13. */
export interface BiomeLook { tree?: HueRule[]; tree_round?: HueRule[]; tree_blossom?: HueRule[]; roof?: HueRule[]; wall?: HueRule[]; building?: HueRule[] }

const LEAF: [number, number] = [150, 205];
const PINK: [number, number] = [295, 345];
const RED_ROOF: [number, number] = [315, 345];
const TEAL_ROOF: [number, number] = [185, 205];
/** Runde 13: heller Putz (Creme) und heller Stein (Flieder) an Häusern und Gebäuden; Fensterlicht ist zu bunt (maxSat). */
const PLASTER: [number, number] = [30, 46];
const LILAC_STONE: [number, number] = [248, 268];

/** Wie Bäume und Dächer im Dorf je Biom aussehen. Tal = Original. */
export const BIOME_LOOKS: Record<string, BiomeLook> = {
  tal: {},
  herbst: {
    tree: [{ from: LEAF, to: 26, sat: 1.7, light: 1.2 }],
    tree_round: [{ from: LEAF, to: 8, sat: 1.6, light: 1.1 }],
    tree_blossom: [{ from: PINK, to: 44, sat: 1.2, light: 1.05 }],
    roof: [{ from: RED_ROOF, to: 14, sat: 0.95 }, { from: TEAL_ROOF, to: 30, sat: 0.7, light: 1.05, maxSat: 0.7 }],
    wall: [{ from: PLASTER, to: 30, sat: 1.25, light: 0.95, maxSat: 0.62, minL: 0.42 }],
    building: [{ from: RED_ROOF, to: 14, sat: 0.95 }, { from: TEAL_ROOF, to: 30, sat: 0.7, light: 1.05, maxSat: 0.7 }, { from: PLASTER, to: 30, sat: 1.25, light: 0.95, maxSat: 0.62, minL: 0.42 }, { from: LILAC_STONE, to: 24, sat: 0.7, light: 0.98, maxSat: 0.5, minL: 0.34 }],
  },
  winter: {
    tree: [{ from: LEAF, to: 178, sat: 0.55, light: 1.05, add: 0.06 }],
    tree_round: [{ from: LEAF, to: 200, sat: 0.4, light: 1.1, add: 0.1 }],
    tree_blossom: [{ from: PINK, to: 225, sat: 0.25, light: 1.2, add: 0.12 }],
    roof: [{ from: RED_ROOF, to: 356, sat: 0.95 }, { from: TEAL_ROOF, to: 218, sat: 0.6, maxSat: 0.7 }],
    wall: [{ from: PLASTER, to: 218, sat: 0.7, light: 0.98, maxSat: 0.62, minL: 0.42 }],
    building: [{ from: RED_ROOF, to: 356, sat: 0.95 }, { from: TEAL_ROOF, to: 218, sat: 0.6, maxSat: 0.7 }, { from: PLASTER, to: 218, sat: 0.7, light: 0.98, maxSat: 0.62, minL: 0.42 }],
  },
  wueste: {
    tree: [{ from: LEAF, to: 72, sat: 0.75, light: 1.15 }],
    tree_round: [{ from: LEAF, to: 88, sat: 0.6, light: 1.05 }],
    tree_blossom: [{ from: PINK, to: 14, sat: 1.1 }],
    roof: [{ from: RED_ROOF, to: 18, sat: 0.95, light: 1.15 }, { from: TEAL_ROOF, to: 34, sat: 0.6, light: 1.35, maxSat: 0.7 }],
    wall: [{ from: PLASTER, to: 24, sat: 1.8, light: 0.84, maxSat: 0.62, minL: 0.42 }],
    building: [{ from: RED_ROOF, to: 18, sat: 0.95, light: 1.15 }, { from: TEAL_ROOF, to: 34, sat: 0.6, light: 1.35, maxSat: 0.7 }, { from: PLASTER, to: 24, sat: 1.8, light: 0.84, maxSat: 0.62, minL: 0.42 }, { from: LILAC_STONE, to: 28, sat: 1.25, light: 1.0, maxSat: 0.5, minL: 0.34 }],
  },
  kueste: {
    tree: [{ from: LEAF, to: 138, sat: 1.1, light: 1.05 }],
    tree_round: [{ from: LEAF, to: 118, sat: 1.0, light: 1.1 }],
    tree_blossom: [{ from: PINK, to: 205, sat: 0.8, light: 1.05 }],
    roof: [{ from: RED_ROOF, to: 212, sat: 0.9, light: 1.05 }, { from: TEAL_ROOF, to: 200, sat: 0.45, light: 1.35, maxSat: 0.7 }],
    wall: [{ from: PLASTER, to: 200, sat: 0.55, light: 1.04, maxSat: 0.62, minL: 0.42 }],
    building: [{ from: RED_ROOF, to: 212, sat: 0.9, light: 1.05 }, { from: TEAL_ROOF, to: 200, sat: 0.45, light: 1.35, maxSat: 0.7 }, { from: PLASTER, to: 200, sat: 0.55, light: 1.04, maxSat: 0.62, minL: 0.42 }, { from: LILAC_STONE, to: 212, sat: 0.8, light: 1.0, maxSat: 0.5, minL: 0.34 }],
  },
  kristall: {
    tree: [{ from: LEAF, to: 266, sat: 1.2, light: 1.1 }],
    tree_round: [{ from: LEAF, to: 176, sat: 1.6, light: 1.25 }],
    tree_blossom: [{ from: PINK, to: 172, sat: 1.1, light: 1.05 }],
    roof: [{ from: RED_ROOF, to: 276, sat: 1.0, light: 1.05 }, { from: TEAL_ROOF, to: 250, sat: 0.9, maxSat: 0.7 }],
    wall: [{ from: PLASTER, to: 285, sat: 0.7, light: 0.96, maxSat: 0.62, minL: 0.42 }],
    building: [{ from: RED_ROOF, to: 276, sat: 1.0, light: 1.05 }, { from: TEAL_ROOF, to: 250, sat: 0.9, maxSat: 0.7 }, { from: PLASTER, to: 285, sat: 0.7, light: 0.96, maxSat: 0.62, minL: 0.42 }],
  },
};

function rgb2hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h: number, s: number, l: number): [number, number, number] {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, hh = (((h % 360) + 360) % 360) / 360;
  const f = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(hh + 1 / 3) * 255), Math.round(f(hh) * 255), Math.round(f(hh - 1 / 3) * 255)];
}

/** Wendet die erste passende Regel an (null = Pixel bleibt). Rein, für Tests. */
export function recolorPixel(rules: HueRule[] | undefined, r: number, g: number, b: number): [number, number, number] | null {
  if (!rules?.length) return null;
  const [h, s, l] = rgb2hsl(r, g, b);
  if (s < 0.15 || l < 0.1 || l > 0.9) return null;
  for (const R of rules) {
    if (h < R.from[0] || h > R.from[1] || (R.maxSat !== undefined && s > R.maxSat) || (R.minL !== undefined && l < R.minL)) continue;
    return hsl2rgb(R.to, Math.min(1, s * (R.sat ?? 1)), Math.max(0, Math.min(0.92, l * (R.light ?? 1) + (R.add ?? 0))));
  }
  return null;
}

// ---------------- Wetter passend zum Biom (gleiche Wirkung, eigenes Aussehen) ----------------
export type WeatherStyle = 'sand' | 'blizzard' | 'leaves' | 'spray' | 'glitter' | 'seafog' | 'shimmer' | 'heavysnow' | 'frost';
export interface WeatherLook { name?: string; style?: WeatherStyle }
export const BIOME_WEATHER: Record<string, Record<string, WeatherLook>> = {
  herbst: { regen: { name: 'Herbstregen', style: 'leaves' }, sturm: { name: 'Herbststurm', style: 'leaves' } },
  winter: { schnee: { name: 'Dichter Schneefall', style: 'heavysnow' }, sturm: { name: 'Schneesturm', style: 'blizzard' }, nebel: { name: 'Eisnebel', style: 'frost' } },
  wueste: { sturm: { name: 'Sandsturm', style: 'sand' }, schnee: { name: 'Frostnacht in der Wüste', style: 'frost' } },
  kueste: { sturm: { name: 'Sturm über dem Meer', style: 'spray' }, nebel: { name: 'Seenebel', style: 'seafog' } },
  kristall: { schnee: { name: 'Kristallschnee', style: 'glitter' }, regen: { name: 'Glitzerregen', style: 'glitter' }, nebel: { name: 'Schimmernebel', style: 'shimmer' } },
};
export function weatherLook(biome: string | undefined, id: string): WeatherLook {
  return (biome && BIOME_WEATHER[biome]?.[id]) || {};
}
/** In der Wüste wird aus Regen oft ein Sandsturm (wie in den Schneebergen aus Regen Schnee). */
export const DESERT_SANDSTORM = 0.5;

// ---------------- Umzugs-Karawane ----------------
/** So lange (Sekunden) zieht die Karawane nach einem Kernbruch ins neue Biom ein. */
export const CARAVAN_TIME = 38;
