// Plinko-Spaß (Runde 10, Thread "Plinko und Glücksspiel ausbauen"): neue Spezial-Nägel und -Kugeln,
// seltene Fächer-Überraschungen und Serien. Nur Zahlen und Zufalls-Tabellen (ohne Grafik, testbar).
//
// Regeln: alles selten und gedeckelt. Wert-Multiplikatoren laufen über den Plinko-Deckel (capPlinko),
// Sofort-Erz ist immer „Sekunden Einkommen“ (Bonus-Erz, zählt nicht in die Rate), Splitter über slotShards.
import type { Prize } from './plinko';

// ---------------- Sternen-Nägel ----------------
/** So viele Nägel sind Sternen-Nägel (je Stufe einer). */
export const starPegs = (l: number) => Math.max(0, Math.min(5, l));
/** Ein Stern „geht auf“ und leuchtet so lange. Nur dann zählt ein Treffer. */
export const STAR_LIT = 6;
/** Pause zwischen zwei Aufgängen eines Sterns (Sekunden, je Stern zufällig zwischen min und max). */
export function starGap(l: number): [number, number] { return [Math.max(45, 80 - 5 * l), Math.max(90, 130 - 6 * l)]; }
/**
 * Treffer auf einen leuchtenden Stern: Kugelwert ×STAR_MULT (einmal je Kugel). Danach geht der Stern aus.
 * So gibt es höchstens einen Sterntreffer je Aufgang, egal wie viele Kugeln fallen (Wirtschaft bleibt ruhig).
 */
export const STAR_MULT = 6;

// ---------------- Blitz-Nägel ----------------
export const blitzPegs = (l: number) => Math.max(0, Math.min(5, l));
/** Nach so vielen Treffern entlädt sich ein Blitz-Nagel. */
export const BLITZ_CHARGE = 10;
/** Der Blitz springt auf so viele Kugeln im Brett (die nächsten). */
export const blitzTargets = (l: number) => Math.min(4, 1 + Math.ceil(l / 2));
/** Jede getroffene Kugel wird einmal ×BLITZ_MULT wert. */
export const BLITZ_MULT = 1.5;

// ---------------- Schatz-Kugeln ----------------
export const schatzChance = (l: number) => Math.min(0.03, 0.005 * l);
/** Erz aus einer Schatz-Kugel: so viele Durchschnitts-Kugeln wert (wächst mit den Kugeln, nicht mit der Kugel-Menge). */
export const TREASURE_ORE_BALLS = 10;
/** Ballon und ?-Fach: Erz als Sekunden Einkommen (selten, alle paar Minuten). */
export const EVENT_ORE_SECS = 20;
/** Ballon: kleine Chance auf ein ganzes Booster-Pack. */
export const BALLOON_PACK = 0.04;

/** Was in einer Schatz-Kugel (oder einem Ballon, einem ?-Fach) steckt. */
export type Treasure = Prize | { kind: 'coin' };
interface TreasureRow { w: number; prize: Treasure; name: string }
export const TREASURE: TreasureRow[] = [
  { w: 38, prize: { kind: 'ore', secs: 20 }, name: 'Erz' },
  { w: 22, prize: { kind: 'coin' }, name: 'Automaten-Münze' },
  { w: 16, prize: { kind: 'shards', packFrac: 0.08 }, name: 'Splitter' },
  { w: 12, prize: { kind: 'balls', n: 5 }, name: 'Kugeln' },
  { w: 9, prize: { kind: 'ticket', n: 1 }, name: 'Rubbellos' },
  { w: 3, prize: { kind: 'key', n: 1 }, name: 'Schlüssel' },
];
const TREASURE_W = TREASURE.reduce((a, t) => a + t.w, 0);
export function rollTreasure(r: () => number = Math.random): Treasure {
  let v = r() * TREASURE_W;
  for (const t of TREASURE) { v -= t.w; if (v < 0) return t.prize; }
  return TREASURE[0].prize;
}

// ---------------- Kometen-Kugeln ----------------
export const kometChance = (l: number) => Math.min(0.03, 0.006 * l);
/** Jeder Nagel-Treffer macht den Kometen heißer: +20 %, höchstens 5-mal. */
export const KOMET_STEP = 1.2;
export const KOMET_HITS = 5;
/** Wo der Komet einschlägt, glüht das Fach so lange nach (wie ein heißes Fach). */
export const KOMET_GLUT = 10;
export const GLUT_MULT = 3;

// ---------------- Fächer-Überraschungen ----------------
export type BinEventKind = 'gold' | 'mystery' | 'balloon' | 'schauer';
export const BIN_EVENTS: { kind: BinEventKind; w: number; name: string }[] = [
  { kind: 'gold', w: 35, name: 'Goldenes Fach' },
  { kind: 'mystery', w: 28, name: 'Fragezeichen-Fach' },
  { kind: 'balloon', w: 25, name: 'Glücks-Ballon' },
  { kind: 'schauer', w: 12, name: 'Kugelschauer' },
];
const EVENT_W = BIN_EVENTS.reduce((a, e) => a + e.w, 0);
export function rollBinEvent(r: () => number = Math.random): BinEventKind {
  let v = r() * EVENT_W;
  for (const e of BIN_EVENTS) { v -= e.w; if (v < 0) return e.kind; }
  return 'gold';
}
/** Mittlerer Abstand zwischen zwei Überraschungen (Sekunden), ±30 % Zufall. */
export const binEventEvery = (l: number) => l <= 0 ? Infinity : Math.max(75, 170 - 15 * l);
export const GOLD_DUR = 20;
export const GOLD_MULT = 3;
export const MYSTERY_DUR = 40;
export const BALLOON_DUR = 28;
/** Ballon: so groß (Radius in Pixeln) */
export const BALLOON_R = 7;
/** Kugelschauer: so viele Extra-Kugeln mit je diesem Anteil des Durchschnitts-Kugelwerts */
export const SCHAUER_N = 6;
export const SCHAUER_VALUE = 0.6;

// ---------------- Serien (gleiches Fach mehrmals hintereinander) ----------------
/** Ab so vielen Kugeln hintereinander im selben Fach gibt es eine kleine Belohnung. */
export const STREAK_MIN = 4;
/** Serien-Belohnung: Sekunden Einkommen je Kugel in der Serie ab STREAK_MIN. */
export const streakSecs = (n: number) => n < STREAK_MIN ? 0 : 3 + 2 * (n - STREAK_MIN);
/** Pause nach einer Serien-Belohnung (Sekunden), sonst wäre das bei vielen Kugeln ein Dauer-Bonus. */
export const STREAK_PAUSE = 60;
/** Ab dieser Länge gibt es zusätzlich eine Automaten-Münze. */
export const STREAK_COIN = 6;

// ---------------- Nagel-Level (Wunsch der Person: längeres Brett soll etwas bringen) ----------------
/**
 * Jeder Nagel sammelt Treffer und steigt im Level. Jeder Treffer auf einen Nagel mit Level L macht die Kugel
 * um PEG_LV_BONUS × L wertvoller (zusammengezählt, nicht multipliziert). Mehr Reihen = mehr Treffer = mehr Erz.
 * Gedeckelt über PEG_LV_MAX und den Plinko-Deckel (capPlinko). Gilt erst ab der Freischaltung „Nagelbrett-Ausbau“.
 */
export const PEG_LV_XP = [20, 80, 250, 700, 1800];
export const PEG_LV_MAX = PEG_LV_XP.length;
export const PEG_LV_BONUS = 0.01;
/** Level eines Nagels mit so vielen Treffern. */
export function pegLevel(xp: number): number {
  let l = 0;
  while (l < PEG_LV_MAX && xp >= PEG_LV_XP[l]) l++;
  return l;
}
/** Wert-Faktor einer Kugel nach Treffern mit dieser Level-Summe. */
/** Höchstens ×PEG_LV_CAP, auch wenn eine Kugel durch Sprung-Nägel/Portale sehr viele Nägel trifft (Absprache Balancing-Thread). */
export const PEG_LV_CAP = 2;
export const pegLvMult = (lvSum: number) => Math.min(PEG_LV_CAP, 1 + PEG_LV_BONUS * lvSum);
/**
 * Nagel-Arten je Level (Wunsch der Person: Nagel selbst ändert die Farbe, dann Umrandung, dann Leuchten, mit Zufall).
 * Beim Aufstieg würfelt jeder Nagel fest (aus seinem Platz) eine Art seiner Stufe. Nur Optik, der Bonus hängt am Level.
 */
export interface PegKind { name: string; color: string; edge: string }
export const PEG_KINDS: PegKind[][] = [
  [],
  [{ name: 'Kupfer', color: '#e08a50', edge: '#8a4a28' }, { name: 'Bronze', color: '#c8874a', edge: '#7a4a20' }, { name: 'Holz', color: '#c89a68', edge: '#6a4a2a' }],
  [{ name: 'Silber', color: '#e8eef8', edge: '#8a96b0' }, { name: 'Eisen', color: '#a8b8d0', edge: '#5a6680' }, { name: 'Zinn', color: '#d0d0c0', edge: '#7a7a6a' }],
  [{ name: 'Gold', color: '#ffd25a', edge: '#fff2b0' }, { name: 'Rotgold', color: '#ffa080', edge: '#ffe0d0' }, { name: 'Messing', color: '#e8c060', edge: '#fff0b0' }],
  [{ name: 'Smaragd', color: '#4cff8c', edge: '#c8ffd8' }, { name: 'Saphir', color: '#5a8cff', edge: '#c8d8ff' }, { name: 'Rubin', color: '#ff4a6a', edge: '#ffc8d0' }, { name: 'Amethyst', color: '#c07aff', edge: '#ecd0ff' }],
  [{ name: 'Kristall', color: '#8af4ff', edge: '#ffffff' }, { name: 'Sternen', color: '#fff3a0', edge: '#ffffff' }, { name: 'Regenbogen', color: 'rainbow', edge: '#ffffff' }, { name: 'Nebel', color: '#e08aff', edge: '#ffffff' }],
];
/** Feste Wahl der Art je Nagel-Platz und Level (gleich nach dem Neuladen). */
export function pegKind(key: string, lv: number): PegKind | null {
  const list = PEG_KINDS[Math.min(lv, PEG_KINDS.length - 1)];
  if (!list || !list.length) return null;
  let h = 2166136261 ^ lv;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return list[(h >>> 0) % list.length];
}
