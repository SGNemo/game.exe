// Runde 37 (Wunsch der Person): Full-Art-Karten. Jede Karte hat eine seltene Variante mit vollflächigem Bild.
// Nur Sammeln und Optik, keine Wirkung aufs Spiel. Der Zug ist fest aus Pack-Nummer, Platz und Karte gerechnet
// (kein Math.random), damit Bot und Balancing genau gleich bleiben.
import type { GameState } from '../state';
import { CARDS } from './cards';

/** Chance je gezogener Karte (bei ~5–7 Karten je Pack etwa jedes 30.–40. Pack eine). */
export const FULLART_CHANCE = 0.005;

/** Fester Wert 0..1 aus Pack-Nummer, Platz im Pack und Karten-Id. */
export function fullArtRoll(packNo: number, slot: number, id: string): number {
  let h = 2166136261 ^ Math.imul(packNo, 0x9e3779b1) ^ Math.imul(slot + 1, 0x85ebca6b);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export const isFullArtPull = (packNo: number, slot: number, id: string) => fullArtRoll(packNo, slot, id) < FULLART_CHANCE;

export const fullArtOf = (s: GameState, id: string) => s.fullArt?.[id] || 0;
export const fullArtOwned = (s: GameState) => CARDS.filter(c => fullArtOf(s, c.id) > 0).length;

/** Merkt eine gezogene Full-Art-Karte. Gibt true, wenn es die erste dieser Karte ist. */
export function addFullArt(s: GameState, id: string): boolean {
  if (!s.fullArt) s.fullArt = {};
  const first = !s.fullArt[id];
  s.fullArt[id] = (s.fullArt[id] || 0) + 1;
  return first;
}
