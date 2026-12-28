// Belohnungen: Spieler-Level (XP aus dem Abbau, Level-Up = Pack), Krümel-Level, Teamwork, Powerups.
// Nur Zahlen, Formeln und Upgrade-Texte. Die Laufzeit (Kugeln, Powerups im Feld) steht in world/rewards.ts.
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

// ---------------- Spieler-Level ----------------
/** XP, die man von Level lvl auf lvl+1 braucht (lvl startet bei 1). Am Anfang schnell, dann langsamer. Runde 9: Basis 220 statt 150 (Laden kommt langsamer). Gesamt-Balancing Runde 34: 300 (viele neue Tempo-Systeme; Spieler-Level ist der Taktgeber, Härte gleicht Stillstands-XP aus).
 *  Runde 49: ab Level XP_LATE_LV ×XP_LATE, damit auch „immer das Billigste kaufen“ etwa 4 h bis zum ersten Kernbruch braucht (Anfang unverändert). */
export const XP_LATE_LV = 8;
export const XP_LATE = 1.2;
export function xpNeed(lvl: number): number {
  return Math.round(300 * Math.pow(1.5, lvl - 1) * (lvl >= XP_LATE_LV ? XP_LATE : 1));
}
/** XP für einen abgebauten Block in dieser Tiefe (Meter). Tiefere Blöcke bringen mehr. */
export function blockXp(depth: number): number {
  return 1 + depth / 100;
}
/** Extra-XP für besondere Blöcke */
export const SPECIAL_XP: Record<string, number> = { gold: 2, coin: 2, shard: 2, bomb: 1.5, laser: 1.5, treasure: 10, ultra: 20, giga: 4 };

/** Packs für ein Level-Up: jedes Level eins, jedes 5. Level zwei, jedes 10. drei. */
export function levelPacks(lvl: number): number {
  return lvl % 10 === 0 ? 3 : lvl % 5 === 0 ? 2 : 1;
}

/** Fügt XP hinzu und gibt zurück, welche Level neu erreicht wurden. */
export function addXp(p: PlayerXp, n: number): number[] {
  const ups: number[] = [];
  p.xp += n;
  p.total += n;
  while (p.xp >= xpNeed(p.lvl)) {
    p.xp -= xpNeed(p.lvl);
    p.lvl++;
    ups.push(p.lvl);
  }
  return ups;
}
export interface PlayerXp { lvl: number; xp: number; total: number }
export const newPlayerXp = (): PlayerXp => ({ lvl: 1, xp: 0, total: 0 });

// ---------------- Krümel-Level ----------------
export const KRUMEL_MAX_LVL = 60;
/** Krümel-XP, die ein Krümel insgesamt für Level lvl braucht (Level 1 = 0 XP). */
export function krumelXpFor(lvl: number): number {
  // Summe von 10 × 1.3^(l-1) für l = 1 .. lvl-1
  return lvl <= 1 ? 0 : (10 * (Math.pow(1.3, lvl - 1) - 1)) / 0.3;
}
export function krumelLevel(xp: number): number {
  let l = 1;
  while (l < KRUMEL_MAX_LVL && xp >= krumelXpFor(l + 1)) l++;
  return l;
}
/** Schaden-Bonus durch Krümel-Level: +3 % je Level (gedeckelt über KRUMEL_MAX_LVL). */
export const krumelLvlMult = (lvl: number) => 1 + 0.03 * (lvl - 1);

/** Ränge: ab diesem Level gibt es das Abzeichen über dem Kopf. */
export const RANKS: { lvl: number; name: string; color: string; anim: string }[] = [
  { lvl: 5, name: 'Lehrling', color: '#d9935a', anim: 'bronze' },
  { lvl: 10, name: 'Geselle', color: '#d8e0ec', anim: 'silver' },
  { lvl: 20, name: 'Meister', color: '#ffd166', anim: 'gold' },
  { lvl: 35, name: 'Großmeister', color: '#8ae8ff', anim: 'diamond' },
  { lvl: 50, name: 'Legende', color: '#ff8af0', anim: 'rainbow' },
];
export function rankOf(lvl: number): number {
  let r = -1;
  for (let i = 0; i < RANKS.length; i++) if (lvl >= RANKS[i].lvl) r = i;
  return r;
}

// ---------------- Powerups ----------------
export type PowerKind = 'ore' | 'dmg' | 'xp' | 'balls' | 'shards' | 'luck';
export interface PowerDef { id: PowerKind; name: string; desc: (p: number) => string; color: string; rgb: string; weight: number; minLvl: number }
/** p = Stärke-Faktor (1 = Grundstufe) */
export const POWERS: PowerDef[] = [
  { id: 'dmg', name: 'Turbo-Hacke', desc: p => `Abbau ${x(powerValue('dmg', p))}`, color: '#ff9a4a', rgb: '255,154,74', weight: 30, minLvl: 0 },
  { id: 'ore', name: 'Erz-Rausch', desc: p => `Erz-Wert der Blöcke ${x(powerValue('ore', p))}`, color: '#ffd166', rgb: '255,209,102', weight: 28, minLvl: 0 },
  { id: 'xp', name: 'XP-Fieber', desc: p => `XP ${x(powerValue('xp', p))}`, color: '#7aff9a', rgb: '122,255,154', weight: 22, minLvl: 0 },
  { id: 'balls', name: 'Kugel-Regen', desc: p => `${pct(Math.min(1, powerValue('balls', p)))} Chance auf eine Extra-Kugel je Block`, color: '#8ac8ff', rgb: '138,200,255', weight: 18, minLvl: 2 },
  { id: 'shards', name: 'Splitter-Sturm', desc: p => `Splitter ${x(powerValue('shards', p))}`, color: '#ff8ad0', rgb: '255,138,208', weight: 12, minLvl: 4 },
  { id: 'luck', name: 'Glücksklee', desc: p => `${pct(powerValue('luck', p))} der Blöcke sind Glücksfunde`, color: '#9aff6a', rgb: '154,255,106', weight: 10, minLvl: 6 },
];
export const POWER_BY_ID = Object.fromEntries(POWERS.map(p => [p.id, p])) as Record<PowerKind, PowerDef>;
const x = (v: number) => '×' + fmt(v);

/** Wirkung eines Powerups bei Stärke p (p = 1 + 0.15 je Upgrade-Stufe, Mega ×2) */
export function powerValue(id: PowerKind, p: number): number {
  switch (id) {
    case 'dmg': return 1 + 1 * p;      // ×2
    case 'ore': return 1 + 1 * p;      // ×2
    case 'xp': return 1 + 1 * p;       // ×2
    case 'balls': return 0.5 * p;      // 50 % Extra-Kugel
    case 'shards': return 1 + 1 * p;   // ×2
    case 'luck': return 0.05 * p;      // 5 % Glücksfunde
  }
}

/** Powerups sollen besonders bleiben: auch voll ausgebaut wirkt jede Sorte nur einen Teil der Zeit. */
export const puEvery = (l: number) => 60 * Math.pow(0.92, l);
export const puDur = (l: number) => 15 * (1 + 0.1 * l);

/** Runde 53: selbst geschnappte Powerups halten länger (Faktor auf die Dauer). */
export const PU_HAND = 2;

export interface RewardStats {
  puEvery: number;   // Sekunden zwischen zwei Powerups im Feld
  puDur: number;     // Wirkdauer in s
  puPower: number;   // Stärke-Faktor
  puLife: number;    // so lange bleibt ein Powerup liegen
  puMega: number;    // Chance auf Mega-Powerup (doppelte Stärke)
  puMax: number;     // so viele liegen höchstens gleichzeitig
  team: number;      // Teamwork: Schaden-Bonus je helfendem Nachbarn (max 3)
  kxpMult: number;   // Krümel-XP-Faktor
  xpMult: number;    // Spieler-XP-Faktor
  luckyBlock: number; // Grund-Chance auf Glücksfund je Block
}

export function rewardStats(L: (id: string) => number): RewardStats {
  return {
    puEvery: puEvery(L('puoft')),
    puDur: puDur(L('pudauer')),
    puPower: 1 + 0.1 * L('pustark'),
    puLife: 35 + 3 * L('puoft'),
    puMega: 0.04 + 0.02 * L('pumega'),
    puMax: 2 + Math.floor(L('puoft') / 4),
    team: 0.05 + 0.03 * L('teamgeist'),
    kxpMult: 1 + 0.25 * L('lehrmeister'),
    xpMult: 1 + 0.1 * L('wissbegier'),
    luckyBlock: 0.002 + 0.001 * L('wissbegier'),
  };
}

// Alle mit Höchststufe (Balancing-Regel: keine neuen unbegrenzten Multiplikatoren).
export const REWARD_UPGRADES: UpgradeDef[] = [
  { id: 'teamgeist', name: 'Teamgeist', group: 'Krümel', baseCost: 300, growth: 2.6, max: 10, unlockOre: 150,
    effect: l => `+${pct(0.05 + 0.03 * l)} Schaden je Krümel, der am selben Fleck mitgräbt (bis 3)` },
  { id: 'lehrmeister', name: 'Lehrmeister', group: 'Krümel', baseCost: 500, growth: 2.5, max: 12, unlockOre: 300,
    effect: l => `Krümel lernen ${x(1 + 0.25 * l)} schneller (Krümel-Level: +3 % Schaden je Level)` },
  { id: 'wissbegier', name: 'Wissbegier', group: 'Powerups', baseCost: 400, growth: 2.7, max: 10, unlockOre: 250,
    effect: l => `Spieler-XP ${x(1 + 0.1 * l)}, Glücksfunde ${pct(0.002 + 0.001 * l)}` },
  { id: 'puoft', name: 'Powerup-Quelle', group: 'Powerups', baseCost: 200, growth: 2.4, max: 8, unlockOre: 100,
    effect: l => `etwa alle ${fmt(puEvery(l))} s ein Powerup, bis ${2 + Math.floor(l / 4)} gleichzeitig` },
  { id: 'pudauer', name: 'Powerup-Dauer', group: 'Powerups', baseCost: 350, growth: 2.5, max: 10, unlockOre: 200,
    effect: l => `Powerups wirken ${fmt(puDur(l))} s` },
  { id: 'pustark', name: 'Powerup-Stärke', group: 'Powerups', baseCost: 600, growth: 2.8, max: 10, unlockOre: 400,
    effect: l => `Powerups ${pct(0.1 * l)} stärker` },
  { id: 'pumega', name: 'Mega-Powerups', group: 'Powerups', baseCost: 1500, growth: 3, max: 8, unlockOre: 1000,
    effect: l => `${pct(0.04 + 0.02 * l)} der Powerups sind Mega (doppelt stark)` },
];
