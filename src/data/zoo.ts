// Tiergarten (Runde 4): Ab dem späten Mid Game stecken Tiere in Käfigen im Untergrund.
// Die Krümel graben den Käfig frei und knacken das Schloss von selbst (ein Klick hilft mit).
// Befreite Tiere ziehen für immer in den Tiergarten beim Dorf: anschauen, streicheln, kleiner Bonus.
// Tiere bleiben über den Kernbruch. Jede Art gibt einen kleinen dauerhaften Bonus, der mit
// „Freundschaft“ (weitere befreite Tiere derselben Art) wächst. Grafik: vorerst Platzhalter (siehe ROADMAP.md).
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import type { UpgradeDef } from './upgrades';
import { BUILD_REQ } from './village';

/** Ab dieser Tiefe (m) tauchen Käfige auf: spätes Mid Game (Mid ab 40 m, Kernbruch ab 140 m). */
export const ZOO_DEPTH = 70;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ZooBonus = 'ore' | 'dmg' | 'speed' | 'shard' | 'xp';

export interface AnimalDef {
  id: string;
  name: string;
  /** Tiefe (m), ab der es in Käfigen stecken kann */
  from: number;
  rarity: Rarity;
  bonus: ZooBonus;
  /** Bonus je Freundschafts-Stufe (0.03 = +3 %) */
  per: number;
  /** Platzhalter-Grafik: Körper, Schatten/Ohren, Akzent; Form */
  col: [string, string, string];
  shape: 'hop' | 'round' | 'long' | 'bird' | 'shell' | 'big';
  /** kurzer Text für die Sammlung */
  desc: string;
  /** Runde 12: Tier einer Kern-Schicht (ab 200 m); zählt nicht für den Spielfortschritt „alle Tiere“ */
  deep?: boolean;
  /** Runde 15: steckt nicht im Käfig, sondern im Bernstein oder als scheues Tier in einem Bau (zählt nicht für 100 %) */
  via?: 'amber' | 'burrow';
  /** Runde 41: seltenes Tier aus einem Sternenkäfig (spätes Mid/Late, zählt nicht für 100 %) */
  late?: boolean;
}
/** Runde 15: wie ein Tier im Untergrund festsitzt. */
export type RescueKind = 'cage' | 'amber' | 'burrow';
export const viaOf = (a: AnimalDef): RescueKind => a.via || 'cage';

export const ANIMALS: AnimalDef[] = [
  { id: 'hase', name: 'Mooshase', from: 70, rarity: 'common', bonus: 'speed', per: 0.02, col: ['#c8b8a0', '#8a7a68', '#ff9ad0'], shape: 'hop', desc: 'hoppelt im Kreis und mampft Moos' },
  { id: 'igel', name: 'Kiesel-Igel', from: 70, rarity: 'common', bonus: 'dmg', per: 0.02, col: ['#8a6a50', '#4a3a2a', '#ffd8b0'], shape: 'round', desc: 'rollt sich zusammen, wenn man ihn kitzelt' },
  { id: 'maus', name: 'Höhlenmaus', from: 70, rarity: 'common', bonus: 'ore', per: 0.02, col: ['#a8a0b8', '#6a6278', '#ffb0c8'], shape: 'round', desc: 'sammelt Krümel, die die Krümel verlieren' },
  { id: 'frosch', name: 'Tropfsteinfrosch', from: 76, rarity: 'common', bonus: 'xp', per: 0.03, col: ['#7ad07a', '#3a8a4a', '#fff27a'], shape: 'hop', desc: 'quakt im Takt der Musik' },
  { id: 'fuchs', name: 'Glimmfuchs', from: 86, rarity: 'rare', bonus: 'ore', per: 0.03, col: ['#ff9a4a', '#b0582a', '#fff0d8'], shape: 'long', desc: 'sein Schwanz leuchtet im Dunkeln' },
  { id: 'kauz', name: 'Grottenkauz', from: 92, rarity: 'rare', bonus: 'shard', per: 0.04, col: ['#9a8ac8', '#5a4a8a', '#ffe36a'], shape: 'bird', desc: 'schläft tagsüber auf dem Zaunpfosten' },
  { id: 'otter', name: 'Quellotter', from: 98, rarity: 'rare', bonus: 'speed', per: 0.03, col: ['#7a5a40', '#4a3424', '#d8c0a0'], shape: 'long', desc: 'hält beim Schlafen Pfötchen' },
  { id: 'kroete', name: 'Kristallkröte', from: 104, rarity: 'rare', bonus: 'dmg', per: 0.03, col: ['#7ae8ff', '#3a8ab0', '#ffffff'], shape: 'shell', desc: 'trägt einen kleinen Kristall auf dem Rücken' },
  { id: 'panda', name: 'Pandabärchen', from: 116, rarity: 'epic', bonus: 'ore', per: 0.05, col: ['#f4f0ff', '#2a2438', '#9aff9a'], shape: 'big', desc: 'purzelt gern den Hügel runter' },
  { id: 'axolotl', name: 'Obsidian-Axolotl', from: 124, rarity: 'epic', bonus: 'xp', per: 0.06, col: ['#ff9ad0', '#b0508a', '#c89aff'], shape: 'long', desc: 'lächelt immer, egal was passiert' },
  // Runde 6: weitere Tiere
  { id: 'maulwurf', name: 'Tunnel-Maulwurf', from: 80, rarity: 'common', bonus: 'speed', per: 0.02, col: ['#5a5060', '#2e2836', '#ff9ab0'], shape: 'round', desc: 'gräbt im Tiergarten kleine Hügel und hilft unten mit' },
  { id: 'motte', name: 'Lichtmotte', from: 90, rarity: 'rare', bonus: 'xp', per: 0.04, col: ['#f0e8d0', '#b0a080', '#ffe36a'], shape: 'bird', desc: 'flattert immer zur hellsten Laterne' },
  { id: 'schildkroete', name: 'Moos-Schildkröte', from: 110, rarity: 'rare', bonus: 'ore', per: 0.03, col: ['#6ab05a', '#3a6a3a', '#e0a0ff'], shape: 'shell', desc: 'auf ihrem Panzer wächst ein kleiner Pilz' },
  { id: 'luchs', name: 'Kristall-Luchs', from: 132, rarity: 'epic', bonus: 'dmg', per: 0.05, col: ['#b0c8ff', '#6a6ab0', '#7ae8ff'], shape: 'long', desc: 'seine Pinselohren glitzern wie Kristall' },
  { id: 'drache', name: 'Glutdrachen-Baby', from: 145, rarity: 'legendary', bonus: 'dmg', per: 0.08, col: ['#ff7a4a', '#9a2a1a', '#ffe36a'], shape: 'big', desc: 'niest kleine Funken' },
  { id: 'fohlen', name: 'Sternenfohlen', from: 160, rarity: 'legendary', bonus: 'shard', per: 0.1, col: ['#e0d8ff', '#8a7ac8', '#ffd166'], shape: 'big', desc: 'hinterlässt Sternenstaub, wo es trabt' },
  // Runde 41 (Wunsch der Person): seltene Tiere aus Sternenkäfigen, nur ab spätem Mid
  { id: 'mondhase', name: 'Mondhäschen', from: 150, rarity: 'epic', bonus: 'xp', per: 0.04, col: ['#e0e8ff', '#7a86c0', '#ffe9a0'], shape: 'hop', desc: 'auf der Stirn schimmert ein kleiner Mond', late: true },
  { id: 'nebelfuchs', name: 'Nebelfuchs', from: 185, rarity: 'epic', bonus: 'shard', per: 0.04, col: ['#b8a0e8', '#5a4890', '#f4ecff'], shape: 'long', desc: 'sein Schwanz zieht kleine Nebelfäden hinter sich her', late: true },
  { id: 'goldeule', name: 'Goldfeder-Eule', from: 230, rarity: 'legendary', bonus: 'ore', per: 0.04, col: ['#ffd27a', '#a8742a', '#fff4c8'], shape: 'bird', desc: 'jede Nacht verliert sie eine goldene Feder', late: true },
  // Runde 12: je Kern-Schicht ein Tier (auch in den Käfigen der Wächter)
  { id: 'glutferkel', name: 'Glutferkel', from: 200, rarity: 'rare', bonus: 'ore', per: 0.02, col: ['#ff9a6a', '#a8402a', '#ffe36a'], shape: 'round', desc: 'wälzt sich am liebsten in warmer Asche', deep: true },
  { id: 'sternkatze', name: 'Sternenkätzchen', from: 250, rarity: 'epic', bonus: 'xp', per: 0.03, col: ['#3a3a7a', '#1e1a48', '#ffd25a'], shape: 'long', desc: 'im Fell funkeln kleine Sterne, nachts ist es wach', deep: true },
  { id: 'leerqualle', name: 'Leere-Qualle', from: 300, rarity: 'epic', bonus: 'shard', per: 0.03, col: ['#c8a8ff', '#6a4ab0', '#f0e8ff'], shape: 'bird', desc: 'schwebt lautlos und schläft nie', deep: true },
  { id: 'phoenix', name: 'Phönix-Küken', from: 350, rarity: 'legendary', bonus: 'dmg', per: 0.04, col: ['#ff6a4a', '#b02a2a', '#ffd27a'], shape: 'bird', desc: 'zündet beim Gähnen kleine Flämmchen', deep: true },
  { id: 'weltenhirsch', name: 'Weltenhirsch-Kitz', from: 400, rarity: 'legendary', bonus: 'speed', per: 0.03, col: ['#e8c0d8', '#9a5a8a', '#7aff9a'], shape: 'big', desc: 'auf seinem Geweih sprießen winzige Blätter', deep: true },
  { id: 'himmelswal', name: 'Himmelswal-Baby', from: 500, rarity: 'legendary', bonus: 'ore', per: 0.04, col: ['#9ad8ff', '#3a6aa8', '#ffffff'], shape: 'big', desc: 'singt ganz leise, wenn es satt ist', deep: true },
  // Runde 15: scheue Tiere im Bau (mit Tierfutter anlocken) und Tiere im Bernstein
  { id: 'dachs', name: 'Grubendachs', from: 72, rarity: 'common', bonus: 'dmg', per: 0.02, col: ['#a8a4b8', '#2e2a3a', '#f4f0e8'], shape: 'round', desc: 'brummelt im Schlaf und gräbt sich gern ein', via: 'burrow' },
  { id: 'eichhorn', name: 'Wurzel-Eichhörnchen', from: 78, rarity: 'common', bonus: 'speed', per: 0.02, col: ['#d8743a', '#8a3a1a', '#ffe0b0'], shape: 'hop', desc: 'versteckt Nüsse und vergisst die Hälfte', via: 'burrow' },
  { id: 'waschbaer', name: 'Glitzer-Waschbär', from: 96, rarity: 'rare', bonus: 'shard', per: 0.03, col: ['#9a98a8', '#3a3448', '#ffd25a'], shape: 'round', desc: 'wäscht alles, was glänzt, im Teich', via: 'burrow' },
  { id: 'libelle', name: 'Bernstein-Libelle', from: 84, rarity: 'rare', bonus: 'xp', per: 0.03, col: ['#ffb04a', '#a0581a', '#7ae8ff'], shape: 'bird', desc: 'hat Millionen Jahre geschlafen und ist putzmunter', via: 'amber' },
  { id: 'gecko', name: 'Urzeit-Gecko', from: 118, rarity: 'epic', bonus: 'ore', per: 0.04, col: ['#5ad0a0', '#1e7a5a', '#ffd25a'], shape: 'long', desc: 'klebt an jeder Wand, sogar an Wolken', via: 'amber' },
];
const WEIBLICH = new Set(['maus', 'kroete', 'motte', 'schildkroete', 'goldeule', 'leerqualle', 'libelle']);
const SAECHLICH = new Set(['panda', 'drache', 'fohlen', 'mondhase', 'glutferkel', 'sternkatze', 'phoenix', 'weltenhirsch', 'himmelswal', 'eichhorn']);
/** „Noch ein Mooshase“, „Noch eine Höhlenmaus“. */
export const tierEin = (a: AnimalDef) => `${WEIBLICH.has(a.id) ? 'eine' : 'ein'} ${a.name}`;
/** „Ein goldener Mooshase“, „Eine goldene Höhlenmaus“, „Ein goldenes Pandabärchen“. */
export const tierGolden = (a: AnimalDef) => `${WEIBLICH.has(a.id) ? 'Eine goldene' : SAECHLICH.has(a.id) ? 'Ein goldenes' : 'Ein goldener'} ${a.name}`;
/** „Mooshase-Baby“; heißt das Tier schon Baby, Küken oder Kitz, bleibt der Name. */
export const tierBaby = (a: AnimalDef) => (/-(Baby|Küken|Kitz)$/.test(a.name) ? a.name : `${a.name}-Baby`);
/** Tiere für den Spielfortschritt „alle Tiere“ (ohne Kern-Schichten und ohne die Runde-15-Tiere aus Bau/Bernstein). */
export const BASE_ANIMALS = ANIMALS.filter(a => !a.deep && !a.via && !a.late);

// ---------------- Runde 12: kleine Tiergarten-Momente ----------------
/** Nachtaktive Tiere: schlafen tagsüber, sind nachts wach (alle anderen schlafen nachts). */
export const NIGHT_ANIMALS = new Set(['kauz', 'motte', 'sternkatze', 'fuchs', 'waschbaer', 'dachs']);
/** Tiere, die nie schlafen. */
export const NO_SLEEP = new Set(['leerqualle']);
/** Tiere, die nachts leuchten (RGB). */
export const NIGHT_GLOW: Record<string, string> = {
  fuchs: '255,190,110', motte: '255,240,170', sternkatze: '255,226,122', leerqualle: '200,170,255', phoenix: '255,140,90', himmelswal: '160,220,255',
};
/** Schläft das Tier gerade? night = 0 (Tag) … 1 (tiefe Nacht). */
export function asleep(id: string, night: number): boolean {
  if (NO_SLEEP.has(id)) return false;
  return NIGHT_ANIMALS.has(id) ? night < 0.15 : night > 0.7;
}
/** Lieblingstiere je Biom der Oberwelt: hüpfen dort fröhlicher, Streicheln wirkt länger. */
export const BIOME_FAVS: Record<string, string[]> = {
  tal: ['hase', 'frosch', 'maus', 'eichhorn'],
  herbst: ['igel', 'fuchs', 'maulwurf', 'glutferkel', 'eichhorn', 'dachs'],
  winter: ['otter', 'luchs', 'kauz', 'leerqualle'],
  wueste: ['kroete', 'drache', 'schildkroete', 'phoenix', 'gecko'],
  kueste: ['otter', 'axolotl', 'himmelswal', 'frosch', 'waschbaer', 'libelle'],
  kristall: ['kroete', 'luchs', 'fohlen', 'sternkatze', 'motte', 'weltenhirsch'],
};
/** Streicheln eines Lieblingstiers im eigenen Biom: so viel länger wirkt das Streichel-Glück. */
export const FAV_PET_DUR = 1.5;
export const ANIMAL_BY_ID: Record<string, AnimalDef> = Object.fromEntries(ANIMALS.map(a => [a.id, a]));

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 1, rare: 0.4, epic: 0.15, legendary: 0.05 };
export const RARITY_NAME: Record<Rarity, string> = { common: 'Gewöhnlich', rare: 'Selten', epic: 'Episch', legendary: 'Legendär' };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#d8d0e8', rare: '#7ac8ff', epic: '#c89aff', legendary: '#ffd166' };
export const BONUS_NAME: Record<ZooBonus, string> = { ore: 'Erz', dmg: 'Schaden', speed: 'Tempo', shard: 'Pack-Splitter', xp: 'XP' };

/** Freundschaft: Stufe aus der Zahl befreiter Tiere einer Art (1, 3, 6, 10, 15 → Stufe 1..5). */
export const FRIEND_STEPS = [1, 3, 6, 10, 15];
export function friendLevel(count: number): number {
  let l = 0;
  for (const c of FRIEND_STEPS) if (count >= c) l++;
  return l;
}

/** Spielstand des Tiergartens (bleibt für immer, auch über den Kernbruch). */
export interface ZooState {
  /** befreite Tiere je Art */
  animals: Record<string, number>;
  /** insgesamt befreit, insgesamt gestreichelt */
  freed: number;
  pets: number;
  /** Käfige, die schon offen im Feld standen, als das Spiel geschlossen wurde: werden beim Laden befreit */
  pending: string[];
  /** Runde 6: Tierfutter (Beeren, Pilze, Moos aus dem Untergrund), Fütterungen je Art, Tierbabys je Art, Shiny-Tiere je Art */
  food: number;
  fed: Record<string, number>;
  babies: Record<string, number>;
  shiny: Record<string, number>;
  /** wie oft Tiere mitgeholfen haben */
  helped: number;
  /** Runde 15: erfüllte Wünsche (Pflege-Punkte) je Art und insgesamt */
  care: Record<string, number>;
  wishes: number;
  /** Runde 28 (nur Optik): erwachsen gewordene Babys je Art und Wachs-Zeit (s) des ältesten Babys. Zählt nicht für Freundschaft. */
  grown: Record<string, number>;
  growT: Record<string, number>;
}
export const newZoo = (): ZooState => ({ animals: {}, freed: 0, pets: 0, pending: [], food: 0, fed: {}, babies: {}, shiny: {}, helped: 0, care: {}, wishes: 0, grown: {}, growT: {} });

/** Runde 28: so lange (Spielzeit, s) braucht ein Tierbaby, bis es erwachsen ist. */
export const GROW_SEC = 40 * 60;

/** Noch kleine Babys einer Art. */
export function babiesLeft(z: ZooState, id: string): number {
  return Math.max(0, (z.babies[id] || 0) - (z.grown?.[id] || 0));
}

/** Wie weit das älteste Baby einer Art gewachsen ist (0..1). */
export function growProgress(z: ZooState, id: string): number {
  return babiesLeft(z, id) > 0 ? Math.min(1, (z.growT?.[id] || 0) / GROW_SEC) : 0;
}

/** Lässt Babys wachsen; gibt die Arten zurück, bei denen eins erwachsen wurde. Ändert keine Spielwerte. */
export function stepGrow(z: ZooState, dt: number): string[] {
  const out: string[] = [];
  z.grown ??= {}; z.growT ??= {};
  for (const id of Object.keys(z.babies)) {
    if (babiesLeft(z, id) <= 0) { delete z.growT[id]; continue; }
    const t = (z.growT[id] || 0) + dt;
    if (t >= GROW_SEC) { z.growT[id] = t - GROW_SEC; z.grown[id] = (z.grown[id] || 0) + 1; out.push(id); if (babiesLeft(z, id) <= 0) delete z.growT[id]; }
    else z.growT[id] = t;
  }
  return out;
}

function readCounts(o: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (ANIMAL_BY_ID[k] && Number(v) > 0) out[k] = Math.floor(Number(v));
  return out;
}

function readTimes(o: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (ANIMAL_BY_ID[k] && Number(v) > 0) out[k] = Math.min(GROW_SEC, Number(v));
  return out;
}

export function readZoo(data: unknown): ZooState {
  const z = (data && typeof data === 'object' ? data : {}) as Partial<ZooState>;
  const animals: Record<string, number> = {};
  for (const [k, v] of Object.entries(z.animals || {})) if (ANIMAL_BY_ID[k] && Number(v) > 0) animals[k] = Math.floor(Number(v));
  return {
    animals,
    freed: Number(z.freed) || 0,
    pets: Number(z.pets) || 0,
    pending: Array.isArray(z.pending) ? z.pending.filter(id => typeof id === 'string' && ANIMAL_BY_ID[id]) : [],
    food: Math.max(0, Math.floor(Number(z.food) || 0)),
    fed: readCounts(z.fed),
    babies: readCounts(z.babies),
    shiny: readCounts(z.shiny),
    helped: Number(z.helped) || 0,
    care: readCounts(z.care),
    wishes: Math.max(0, Math.floor(Number(z.wishes) || 0)),
    grown: readCounts(z.grown),
    growT: readTimes(z.growT),
  };
}

// ---------------- Runde 6: Futter, Babys, Shiny ----------------
/** So oft füttern gibt einen Freundschafts-Punkt (wie ein weiteres befreites Tier). */
export const FEED_PER = 8;
/** Ein Shiny-Tier zählt so viel wie so viele normale. */
export const SHINY_POINTS = 3;
/** Chance auf ein Shiny-Tier je befreitem Tier (und je Baby). */
export const SHINY_CHANCE = 1 / 25;
/** Tierbabys: ab dieser Freundschafts-Stufe, höchstens so viele je Art; Chance je Fütterung. */
export const BABY_LEVEL = 3;
export const BABY_MAX = 3;
export const babyChance = (l: number) => 0.05 + 0.025 * l;
/** Futter-Fund: Chance je abgebautem Block (Bäume geben immer Beeren). */
export const foodChance = (l: number) => 0.004 * (1 + 0.35 * l);
/** Sekunden zwischen zwei Fütterungen an der Krippe. */
export const FEED_EVERY = 10;

/**
 * Freundschafts-Punkte einer Art: befreite Tiere + Babys + Shiny-Extra + Fütterungen.
 * Ohne befreites Tier zählt nichts.
 */
export function friendPoints(z: ZooState | undefined, id: string): number {
  if (!z) return 0;
  const n = z.animals[id] || 0;
  if (!n) return 0;
  return n + (z.babies?.[id] || 0) + (SHINY_POINTS - 1) * (z.shiny?.[id] || 0) + Math.floor((z.fed?.[id] || 0) / FEED_PER) + Math.floor((z.care?.[id] || 0) / CARE_PER);
}

/** Helfer-Tiere: was sie tun und wie oft (s, bei Freundschaft 1; schneller mit mehr Freundschaft und dem Upgrade Tierhelfer). */
export interface HelperDef { id: string; every: number; text: string }
export const HELPERS: HelperDef[] = [
  { id: 'maus', every: 45, text: 'bringt verlorene Kugeln zum Nagelbrett' },
  { id: 'kauz', every: 110, text: 'fliegt in den Untergrund und findet Schätze' },
  { id: 'otter', every: 60, text: 'bringt Treibholz aus der Quelle' },
  { id: 'maulwurf', every: 50, text: 'buddelt unten ein paar Blöcke mit' },
  { id: 'igel', every: 70, text: 'rollt zu Monstern und pikst sie' },
  { id: 'eichhorn', every: 80, text: 'sammelt Nüsse als Tierfutter' },
];
export const HELPER_BY_ID: Record<string, HelperDef> = Object.fromEntries(HELPERS.map(h => [h.id, h]));
export function helperEvery(h: HelperDef, lvl: number, up: number): number {
  return h.every * Math.pow(0.88, Math.max(0, lvl - 1)) * Math.pow(0.9, up);
}

/** Welche Tiere in dieser Tiefe in einem Käfig stecken können. */
export function animalsAt(depth: number, via: RescueKind = 'cage'): AnimalDef[] {
  return ANIMALS.filter(a => depth >= a.from && viaOf(a) === via);
}

/**
 * Würfelt ein Tier für einen Käfig in dieser Tiefe. Arten, die man noch nicht hat, kommen
 * deutlich häufiger (neue Tiere sind der Dopamin-Moment); seltene Käfige (Expedition) heben die Seltenheit.
 */
export function rollAnimal(depth: number, have: Record<string, number>, rare = false, r: () => number = Math.random, via: RescueKind = 'cage'): AnimalDef {
  let pool = animalsAt(depth, via);
  if (!pool.length) pool = animalsAt(depth);
  // Runde 41: Sternenkäfig-Tiere nur selten (seltene Käfige immer, wenn es eins gibt)
  const lates = pool.filter(a => a.late);
  if (lates.length) pool = rare || r() < LATE_CHANCE ? lates : pool.filter(a => !a.late);
  if (!pool.length) return ANIMALS[0];
  // Runde 12: Tiere der aktuellen Kern-Schicht kommen dort deutlich öfter (Tiere je Zone)
  const w = pool.map(a => RARITY_WEIGHT[a.rarity] * (rare && a.rarity !== 'common' ? 3 : 1) * (have[a.id] ? 1 : 2.5) * (a.deep && depth - a.from < DEEP_HOME ? DEEP_HOME_BOOST : 1));
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

/** Runde 41: Chance je normalem Käfig (ab der Tiefe des ersten Sternenkäfig-Tiers) auf einen Sternenkäfig. */
export const LATE_CHANCE = 0.1;

/** Runde 12: Tiere einer Kern-Schicht kommen in den ersten so vielen Metern ab ihrer Schicht so viel öfter. */
export const DEEP_HOME = 120;
export const DEEP_HOME_BOOST = 6;

// ---------------- Runde 15: Bernstein und scheue Tiere im Bau ----------------
/** Ab dieser Tiefe kann statt eines Käfigs ein Bernstein bzw. ein Tierbau im Feld stecken (= flachstes Tier dieser Art). */
export const RESCUE_FROM: Record<'amber' | 'burrow', number> = {
  amber: Math.min(...ANIMALS.filter(a => a.via === 'amber').map(a => a.from)),
  burrow: Math.min(...ANIMALS.filter(a => a.via === 'burrow').map(a => a.from)),
};
/** Chance je Käfig-Platz, dass es ein Bernstein bzw. ein Bau wird. */
export const AMBER_CHANCE = 0.18;
export const BURROW_CHANCE = 0.2;
/** Würfelt die Art eines Käfig-Platzes in dieser Tiefe. */
export function rollRescue(depth: number, r: () => number = Math.random): RescueKind {
  const x = r();
  if (depth >= RESCUE_FROM.amber && x < AMBER_CHANCE) return 'amber';
  if (depth >= RESCUE_FROM.burrow && x >= 1 - BURROW_CHANCE) return 'burrow';
  return 'cage';
}
/** Scheue Tiere: so viel Tierfutter legen die Krümel als Lockfutter hin; mit Futter kommen sie so viel schneller heraus. */
export const LURE_FOOD = 3;
export const LURE_SPEED = 3;
/** Ohne Lockfutter trauen sie sich nur so schnell heraus (Anteil vom Käfig-Tempo). */
export const SHY_SPEED = 0.45;

// ---------------- Runde 15: Wünsche und Pflege ----------------
export type WishKind = 'ball' | 'brush' | 'treat';
export const WISH_KINDS: WishKind[] = ['ball', 'brush', 'treat'];
export const WISH_NAME: Record<WishKind, string> = { ball: 'will spielen', brush: 'will gebürstet werden', treat: 'will ein Leckerli' };
/** So viele erfüllte Wünsche geben einen Freundschafts-Punkt. */
export const CARE_PER = 4;
/** Sekunden zwischen zwei Wünschen (Spielzeugkiste macht es öfter), so lange wartet ein Wunsch, höchstens so viele gleichzeitig. */
export const wishEvery = (l: number) => 50 * Math.pow(0.85, l);
export const WISH_LIFE = 45;
export const WISH_MAX = 2;
/** Kletterbaum: Chance, dass ein erfüllter Wunsch doppelt zählt. */
export const doubleCare = (l: number) => 0.2 * l;
/** Kuschelhöhle: Baby-Chance ×. */
export const caveBaby = (l: number) => 1 + 0.25 * l;
/** Tierpfleger: Chance, einen liegen gebliebenen Wunsch noch selbst zu erfüllen. */
export const keeperWish = (l: number) => Math.min(0.8, 0.1 * l);

/** Wie viele Käfige ein neues Feld bekommt (Erwartungswert, Rest per Zufall). */
export function cagesPerField(depth: number, spur: number): number {
  if (depth < ZOO_DEPTH) return 0;
  return Math.min(3, 0.55 + 0.2 * spur + (depth - ZOO_DEPTH) / 200);
}

// ---------------- Upgrades (Reiter Dorf, Gruppe Tiergarten) ----------------
export const lockTime = (l: number) => 14 * Math.pow(0.85, l);
export const petBuff = (l: number) => 0.25 + 0.05 * l;
export const petDur = (l: number) => 20 + 4 * l;
export const keeperEvery = (l: number) => (l ? Math.max(6, 30 - 3 * l) : 0);

export const ZOO_UPGRADES: UpgradeDef[] = [
  { id: 'dietrich', name: 'Dietrich-Set', group: 'Tiergarten', baseCost: 2e6, growth: 3, max: 8, unlockOre: 0, depthStep: 0,
    effect: l => `Krümel knacken Käfig-Schlösser in ${fmt(lockTime(l))} s` },
  { id: 'kaefigspur', name: 'Käfig-Spur', group: 'Tiergarten', baseCost: 4e6, growth: 3.5, max: 6, unlockOre: 0, depthStep: 0,
    effect: l => `mehr Käfige im Untergrund (+${l * 20} %)` },
  { id: 'leckerli', name: 'Leckerli-Dose', group: 'Tiergarten', baseCost: 3e6, growth: 3.2, max: 10, unlockOre: 0, depthStep: 0,
    effect: l => `Streicheln: alles Erz +${pct(petBuff(l))} für ${petDur(l)} s` },
  { id: 'tierpfleger', name: 'Tierpfleger', group: 'Tiergarten', baseCost: 8e6, growth: 3.5, max: 8, unlockOre: 0, depthStep: 0,
    effect: l => l ? `ein Dorfbewohner streichelt alle ${keeperEvery(l)} s ein Tier` : 'ein Dorfbewohner streichelt die Tiere für dich' },
  // Runde 6
  { id: 'futtersuche', name: 'Futtersuche', group: 'Tiergarten', baseCost: 5e6, growth: 3.2, max: 6, unlockOre: 0, depthStep: 0,
    effect: l => `Krümel finden ${pct(foodChance(l) / foodChance(0))} so oft Tierfutter beim Graben` },
  { id: 'kinderstube', name: 'Kinderstube', group: 'Tiergarten', baseCost: 1.2e7, growth: 3.5, max: 5, unlockOre: 0, depthStep: 0,
    effect: l => `beim Füttern ${pct(babyChance(l))} Chance auf ein Tierbaby (ab Freundschaft ${BABY_LEVEL})` },
  // Runde 15: Gehege-Deko
  { id: 'spielkiste', name: 'Spielzeugkiste', group: 'Tiergarten', baseCost: 6e6, growth: 3.5, max: 3, unlockOre: 0, depthStep: 0,
    effect: l => `Tiere wünschen sich alle ${fmt(wishEvery(l))} s etwas (Ball, Bürste, Leckerli)` },
  { id: 'kletterbaum', name: 'Kletterbaum', group: 'Tiergarten', baseCost: 9e6, growth: 3.6, max: 3, unlockOre: 0, depthStep: 0,
    effect: l => `erfüllte Wünsche zählen mit ${pct(doubleCare(l))} Chance doppelt` },
  { id: 'kuschelhoehle', name: 'Kuschelhöhle', group: 'Tiergarten', baseCost: 1.5e7, growth: 3.8, max: 3, unlockOre: 0, depthStep: 0,
    effect: l => `Tierbabys ${pct(caveBaby(l) - 1)} öfter, Tiere schlafen in der Höhle` },
  { id: 'tierhelfer', name: 'Fleißige Tiere', group: 'Tiergarten', baseCost: 1e7, growth: 3.4, max: 6, unlockOre: 0, depthStep: 0,
    effect: l => `Helfer-Tiere (Maus, Kauz, Otter, Maulwurf, Igel, Eichhörnchen) arbeiten ${pct(1 - Math.pow(0.9, l))} schneller` },
];

const freed = (s: GameState) => s.zoo?.freed || 0;
Object.assign(BUILD_REQ, {
  dietrich: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  kaefigspur: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  leckerli: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  tierpfleger: { text: '3 Tiere befreit', ok: (s: GameState) => freed(s) >= 3 },
  futtersuche: { text: 'erstes Tier gefüttert', ok: (s: GameState) => Object.keys(s.zoo?.fed || {}).length > 0 },
  kinderstube: { text: 'eine Art auf Freundschaft 3', ok: (s: GameState) => ANIMALS.some(a => friendLevel(friendPoints(s.zoo, a.id)) >= BABY_LEVEL) },
  spielkiste: { text: 'erster Wunsch erfüllt', ok: (s: GameState) => (s.zoo?.wishes || 0) >= 1 },
  kletterbaum: { text: '5 Wünsche erfüllt', ok: (s: GameState) => (s.zoo?.wishes || 0) >= 5 },
  kuschelhoehle: { text: 'erstes Tierbaby', ok: (s: GameState) => Object.values(s.zoo?.babies || {}).some(n => n > 0) },
  tierhelfer: { text: 'ein Helfer-Tier im Tiergarten', ok: (s: GameState) => HELPERS.some(h => (s.zoo?.animals[h.id] || 0) > 0) },
});

// ---------------- Dauerhafte Boni ----------------
export interface ZooStats {
  oreMult: number; dmgMult: number; speedMult: number; shardMult: number; xpMult: number;
  lockTime: number; cageMult: number; petBuff: number; petDur: number; keeperEvery: number;
  foodChance: number; babyChance: number; helperUp: number;
  wishEvery: number; doubleCare: number; keeperWish: number; toys: number; tree: number; cave: number;
}

/** Summe der Tier-Boni: je Art Bonus × Freundschafts-Stufe (gedeckelt, da es nur wenige Arten gibt). */
export function zooBonus(z: ZooState | undefined): Record<ZooBonus, number> {
  const out: Record<ZooBonus, number> = { ore: 0, dmg: 0, speed: 0, shard: 0, xp: 0 };
  if (!z) return out;
  for (const a of ANIMALS) out[a.bonus] += a.per * friendLevel(friendPoints(z, a.id));
  return out;
}

/**
 * Runde 30 (Wunsch der Person: man wusste nicht, dass Tiere etwas bringen): Bonus einer Art in Worten,
 * z. B. „Erz +4 %“ (mindestens Stufe 1, damit auch ein neues Tier zeigt, was es gibt).
 */
export function animalBonusText(z: ZooState | undefined, id: string): string {
  const a = ANIMAL_BY_ID[id];
  if (!a) return '';
  return `${BONUS_NAME[a.bonus]} +${pct(a.per * Math.max(1, friendLevel(friendPoints(z, id))))}`;
}
/** Alle Tier-Boni zusammen in Worten („Erz +6 % · Tempo +3 %“), leer ohne Tiere. */
export function zooBonusText(z: ZooState | undefined): string {
  const b = zooBonus(z);
  return (Object.keys(BONUS_NAME) as ZooBonus[]).filter(k => b[k] > 0).map(k => `${BONUS_NAME[k]} +${pct(b[k])}`).join(' · ');
}

/** Runde 38: kurz fürs Schild im Dorf: größter Tier-Bonus und wie viele es noch gibt („Erz +6 % (+2)“). */
export function zooBonusShort(z: ZooState | undefined): string {
  const b = zooBonus(z);
  const ks = (Object.keys(BONUS_NAME) as ZooBonus[]).filter(k => b[k] > 0).sort((x, y) => b[y] - b[x]);
  if (!ks.length) return '';
  return `${BONUS_NAME[ks[0]]} +${pct(b[ks[0]])}${ks.length > 1 ? ` (+${ks.length - 1})` : ''}`;
}

export function zooStats(s: GameState, L: (id: string) => number): ZooStats {
  const b = zooBonus(s.zoo);
  return {
    oreMult: 1 + b.ore, dmgMult: 1 + b.dmg, speedMult: 1 + b.speed, shardMult: 1 + b.shard, xpMult: 1 + b.xp,
    lockTime: lockTime(L('dietrich')),
    cageMult: 1 + 0.2 * L('kaefigspur'),
    petBuff: petBuff(L('leckerli')),
    petDur: petDur(L('leckerli')),
    keeperEvery: keeperEvery(L('tierpfleger')),
    foodChance: foodChance(L('futtersuche')),
    babyChance: babyChance(L('kinderstube')) * caveBaby(L('kuschelhoehle')),
    helperUp: L('tierhelfer'),
    wishEvery: wishEvery(L('spielkiste')),
    doubleCare: doubleCare(L('kletterbaum')),
    keeperWish: keeperWish(L('tierpfleger')),
    toys: L('spielkiste'), tree: L('kletterbaum'), cave: L('kuschelhoehle'),
  };
}
