// Wand-Brecher (Runde 22, Wunsch der Person): lädt sich nebenbei auf, solange es nicht tiefer geht,
// und gibt dann einen kurzen Abbau-Schub plus etwas Erz. Rein und testbar; Welt-Teil in world/game.ts (updateStall).
// Runde 32 (Wand nach dem 4. Kernbruch): Er wächst mit der Wand. Jeder weitere Schub an derselben Wand ist
// stärker und länger (BREAKER_STEPS), bis es wieder eine Weile ohne Wand vorangeht (BREAKER_CALM).

/** Erst nach so vielen Sekunden ohne neuen Tiefenrekord beginnt das Laden (normales Spiel merkt nichts). */
export const BREAKER_WAIT = 300;
/** So lange lädt der Brecher danach, bis er zum ersten Mal auslöst (weitere Stufen laden schneller, siehe BREAKER_STEPS). */
export const BREAKER_CHARGE = 600;
/** Schub je Stufe an derselben Wand: Kraft ×mult für sec Sekunden (hebt auch, welche Blöcke sie schaffen). */
export const BREAKER_STEPS: { mult: number; sec: number; charge: number }[] = [
  { mult: 2, sec: 180, charge: 600 },
  { mult: 3, sec: 240, charge: 420 },
  { mult: 5, sec: 300, charge: 300 },
  { mult: 8, sec: 360, charge: 240 },
];
/** Runde 43 (Wand nach dem 5./6. Kernbruch, 57–64 min): ab dieser Stufe misst der Brecher die Wand und wird so stark,
 * dass der leichteste freie Block in Reichweite kommt (mal ADAPT_PAD), höchstens ADAPT_MAX. Die festen Stufen bleiben
 * die Untergrenze, also ändert sich bei kleinen Wänden nichts. */
export const ADAPT_FROM = 3;
/** Runde 45: nach dem 1. Kernbruch schon ab Stufe 2 (ganze Ebenen liegen dort auf einmal weit über der Reichweite,
 * die Wand dauerte sonst immer mindestens ~35 min). */
export const ADAPT_FROM_KERN = 2;
export const adaptFrom = (kerns: number): number => (kerns > 0 ? ADAPT_FROM_KERN : ADAPT_FROM);
export const ADAPT_PAD = 2;
export const ADAPT_MAX = 1e6;
/** Schub einer Stufe: fest oder, ab ADAPT_FROM, so viel wie die Wand braucht. `need` = härtester nötiger Faktor (≤ 1 = nichts). */
export function adaptMult(lvl: number, stepMult: number, need: number, from = ADAPT_FROM): number {
  if (lvl < from || !(need > 0) || !isFinite(need)) return stepMult;
  const m = Math.min(ADAPT_MAX, need * ADAPT_PAD);
  if (m <= stepMult) return stepMult;
  const p = Math.pow(10, Math.floor(Math.log10(m)));
  return Math.ceil(m / p) * p; // runde Zahl für die Meldung (×20, ×300 …)
}
/** Alter Name: Schub der ersten Stufe. */
export const BREAKER_MULT = BREAKER_STEPS[0].mult;
export const BREAKER_SEC = BREAKER_STEPS[0].sec;
/** Dazu Erz wie so viele Sekunden Einkommen (Bonus-Erz). */
export const BREAKER_ORE_SECS = 90;
/** So lange ohne Wand (kein Laden), dann fängt der Brecher wieder bei Stufe 1 an. */
export const BREAKER_CALM = 900;

export interface Breaker { charge: number; boost: number; fired: number; lvl: number; calm: number; mult: number }
export const newBreaker = (): Breaker => ({ charge: 0, boost: 0, fired: 0, lvl: 0, calm: 0, mult: 1 });

/** Ein Schritt. Gibt true zurück, wenn der Brecher gerade auslöst (dann steht die Stufe in b.lvl, 1 = erste). */
export function stepBreaker(b: Breaker, dt: number, stallSec: number): boolean {
  if (b.boost > 0) { b.boost = Math.max(0, b.boost - dt); if (b.boost <= 0) b.mult = 1; return false; }
  if (stallSec < BREAKER_WAIT) {
    b.charge = 0;
    b.calm += dt;
    if (b.calm >= BREAKER_CALM) b.lvl = 0;
    return false;
  }
  b.calm = 0;
  b.charge += dt;
  const step = BREAKER_STEPS[Math.min(b.lvl, BREAKER_STEPS.length - 1)];
  if (b.charge < step.charge) return false;
  b.lvl = Math.min(b.lvl + 1, BREAKER_STEPS.length);
  b.charge = 0; b.boost = step.sec; b.mult = step.mult; b.fired++;
  return true;
}
/** Kraft-Faktor gerade jetzt. */
export const breakerMult = (b: Breaker): number => (b.boost > 0 ? b.mult : 1);
/** Ladung 0..1 (für Anzeigen). */
export const breakerShare = (b: Breaker): number => Math.min(1, b.charge / BREAKER_STEPS[Math.min(b.lvl, BREAKER_STEPS.length - 1)].charge);
