// Wand-Brecher (Runde 22, Wunsch der Person): lädt sich nebenbei auf, solange es nicht tiefer geht,
// und gibt dann einen kurzen Abbau-Schub plus etwas Erz. Rein und testbar; Welt-Teil in world/game.ts (updateStall).

/** Erst nach so vielen Sekunden ohne neuen Tiefenrekord beginnt das Laden (normales Spiel merkt nichts). */
export const BREAKER_WAIT = 300;
/** So lange lädt der Brecher danach, bis er auslöst. */
export const BREAKER_CHARGE = 600;
/** Schub: Krümel-Kraft ×BREAKER_MULT für BREAKER_SEC Sekunden (hebt auch, welche Blöcke sie schaffen). */
export const BREAKER_MULT = 2;
export const BREAKER_SEC = 180;
/** Dazu Erz wie so viele Sekunden Einkommen (Bonus-Erz). */
export const BREAKER_ORE_SECS = 90;

export interface Breaker { charge: number; boost: number; fired: number }
export const newBreaker = (): Breaker => ({ charge: 0, boost: 0, fired: 0 });

/** Ein Schritt. Gibt true zurück, wenn der Brecher gerade auslöst. */
export function stepBreaker(b: Breaker, dt: number, stallSec: number): boolean {
  if (b.boost > 0) { b.boost = Math.max(0, b.boost - dt); return false; }
  if (stallSec < BREAKER_WAIT) { b.charge = 0; return false; }
  b.charge += dt;
  if (b.charge < BREAKER_CHARGE) return false;
  b.charge = 0; b.boost = BREAKER_SEC; b.fired++;
  return true;
}
/** Kraft-Faktor gerade jetzt. */
export const breakerMult = (b: Breaker): number => (b.boost > 0 ? BREAKER_MULT : 1);
/** Ladung 0..1 (für Anzeigen). */
export const breakerShare = (b: Breaker): number => Math.min(1, b.charge / BREAKER_CHARGE);
