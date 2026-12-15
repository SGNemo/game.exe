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
}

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
  { id: 'drache', name: 'Glutdrachen-Baby', from: 145, rarity: 'legendary', bonus: 'dmg', per: 0.08, col: ['#ff7a4a', '#9a2a1a', '#ffe36a'], shape: 'big', desc: 'niest kleine Funken' },
  { id: 'fohlen', name: 'Sternenfohlen', from: 160, rarity: 'legendary', bonus: 'shard', per: 0.1, col: ['#e0d8ff', '#8a7ac8', '#ffd166'], shape: 'big', desc: 'hinterlässt Sternenstaub, wo es trabt' },
];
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
}
export const newZoo = (): ZooState => ({ animals: {}, freed: 0, pets: 0, pending: [] });

export function readZoo(data: unknown): ZooState {
  const z = (data && typeof data === 'object' ? data : {}) as Partial<ZooState>;
  const animals: Record<string, number> = {};
  for (const [k, v] of Object.entries(z.animals || {})) if (ANIMAL_BY_ID[k] && Number(v) > 0) animals[k] = Math.floor(Number(v));
  return {
    animals,
    freed: Number(z.freed) || 0,
    pets: Number(z.pets) || 0,
    pending: Array.isArray(z.pending) ? z.pending.filter(id => typeof id === 'string' && ANIMAL_BY_ID[id]) : [],
  };
}

/** Welche Tiere in dieser Tiefe in einem Käfig stecken können. */
export function animalsAt(depth: number): AnimalDef[] {
  return ANIMALS.filter(a => depth >= a.from);
}

/**
 * Würfelt ein Tier für einen Käfig in dieser Tiefe. Arten, die man noch nicht hat, kommen
 * deutlich häufiger (neue Tiere sind der Dopamin-Moment); seltene Käfige (Expedition) heben die Seltenheit.
 */
export function rollAnimal(depth: number, have: Record<string, number>, rare = false, r: () => number = Math.random): AnimalDef {
  const pool = animalsAt(depth);
  if (!pool.length) return ANIMALS[0];
  const w = pool.map(a => RARITY_WEIGHT[a.rarity] * (rare && a.rarity !== 'common' ? 3 : 1) * (have[a.id] ? 1 : 2.5));
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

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
];

const freed = (s: GameState) => s.zoo?.freed || 0;
Object.assign(BUILD_REQ, {
  dietrich: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  kaefigspur: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  leckerli: { text: 'erstes Tier befreit', ok: (s: GameState) => freed(s) >= 1 },
  tierpfleger: { text: '3 Tiere befreit', ok: (s: GameState) => freed(s) >= 3 },
});

// ---------------- Dauerhafte Boni ----------------
export interface ZooStats {
  oreMult: number; dmgMult: number; speedMult: number; shardMult: number; xpMult: number;
  lockTime: number; cageMult: number; petBuff: number; petDur: number; keeperEvery: number;
}

/** Summe der Tier-Boni: je Art Bonus × Freundschafts-Stufe (gedeckelt, da es nur wenige Arten gibt). */
export function zooBonus(z: ZooState | undefined): Record<ZooBonus, number> {
  const out: Record<ZooBonus, number> = { ore: 0, dmg: 0, speed: 0, shard: 0, xp: 0 };
  if (!z) return out;
  for (const a of ANIMALS) out[a.bonus] += a.per * friendLevel(z.animals[a.id] || 0);
  return out;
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
  };
}
