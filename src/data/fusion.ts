// Runde 7 "Glück & Sammeln": Karten-Fusion. Drei gleiche Karten verschmelzen zu einer Shiny-Version.
// Die Kopien bleiben für das Karten-Level gezählt (kein Level-Verlust, kein Frust); die Fusion verbraucht nur
// die "freien" Kopien (alles über der ersten Karte, die immer im Album bleibt).
// Shiny-Karten sammeln Sterne (Stufen bei 1, 3, 8, 20, 50 Fusionen) und geben einen kleinen, gedeckelten Bonus.
import type { GameState } from '../state';
import { pct } from '../format';
import { CARDS, CARD_BY_ID } from './cards';
import { SET_SHINY_MULT, SETS, type SetDef } from './sets';

/** So viele freie Kopien braucht eine Fusion. */
export const FUSE_COST = 3;
/** Fusionen je Karte für Stern 1..5. */
export const SHINY_STEPS = [1, 3, 8, 20, 50];
export const SHINY_MAX = SHINY_STEPS.length;
/** Schaden je Shiny-Stern über alle Karten (gedeckelt: höchstens Kartenzahl × 5 Sterne). */
export const SHINY_DMG_PER_STAR = 0.005;
/** Set ganz in Shiny (jede Karte mindestens 1 Stern): Set-Bonus +20 %. */
export const SHINY_SET_BONUS = SET_SHINY_MULT - 1;

export const fusedOf = (s: GameState, id: string) => s.fused?.[id] || 0;

/** Freie Kopien einer Karte: alles über der ersten Karte, minus schon verschmolzene. */
export function spareCopies(s: GameState, id: string): number {
  return Math.max(0, (s.cardCopies[id] || 0) - 1 - FUSE_COST * fusedOf(s, id));
}
/** Wie viele Fusionen gerade möglich sind. */
export function fusable(s: GameState, id: string): number {
  return Math.floor(spareCopies(s, id) / FUSE_COST);
}
/** Sterne einer Shiny-Karte aus der Zahl der Fusionen (0 = noch keine Shiny). */
export function shinyStars(fused: number): number {
  let n = 0;
  while (n < SHINY_MAX && fused >= SHINY_STEPS[n]) n++;
  return n;
}
/** Fortschritt zum nächsten Stern. */
export function shinyProgress(fused: number): { stars: number; have: number; next: number; frac: number } {
  const stars = shinyStars(fused);
  if (stars >= SHINY_MAX) return { stars, have: fused, next: 0, frac: 1 };
  const lo = stars ? SHINY_STEPS[stars - 1] : 0, hi = SHINY_STEPS[stars];
  return { stars, have: fused, next: hi, frac: (fused - lo) / (hi - lo) };
}

export interface FuseResult { id: string; n: number; before: number; after: number; starsBefore: number; starsAfter: number }

/** Verschmilzt bis zu n-mal (Standard: alles, was geht). */
export function fuse(s: GameState, id: string, n = Infinity): FuseResult | null {
  const k = Math.min(n, fusable(s, id));
  if (!CARD_BY_ID[id] || k <= 0) return null;
  if (!s.fused) s.fused = {};
  const before = fusedOf(s, id);
  s.fused[id] = before + k;
  return { id, n: k, before, after: before + k, starsBefore: shinyStars(before), starsAfter: shinyStars(before + k) };
}
/** Alle möglichen Fusionen auf einmal. */
export function fuseAll(s: GameState): FuseResult[] {
  const out: FuseResult[] = [];
  for (const c of CARDS) { const r = fuse(s, c.id); if (r) out.push(r); }
  return out;
}
/** Karten, die gerade fusionieren können. */
export function fusableCount(s: GameState): number {
  return CARDS.filter(c => fusable(s, c.id) > 0).length;
}

export function totalStars(fused: Record<string, number> | undefined): number {
  let n = 0;
  for (const c of CARDS) n += shinyStars(fused?.[c.id] || 0);
  return n;
}
export const MAX_STARS = () => CARDS.length * SHINY_MAX;
/** Shiny-Karten (mindestens ein Stern). */
export function shinyCards(fused: Record<string, number> | undefined): number {
  return CARDS.filter(c => (fused?.[c.id] || 0) > 0).length;
}

/** Ist ein Set ganz in Shiny? */
export function setAllShiny(st: SetDef, fused: Record<string, number> | undefined): boolean {
  return st.cards.every(id => (fused?.[id] || 0) > 0);
}
export const shinySets = (fused: Record<string, number> | undefined) => SETS.filter(st => setAllShiny(st, fused)).length;

/** Glanz-Bonus für stats.ts: Schaden-Faktor. */
export function shinyDmg(fused: Record<string, number> | undefined): number {
  return 1 + SHINY_DMG_PER_STAR * totalStars(fused);
}
export function shinyText(fused: Record<string, number> | undefined): string {
  return `Glanz: Schaden +${pct(SHINY_DMG_PER_STAR * totalStars(fused))}`;
}
