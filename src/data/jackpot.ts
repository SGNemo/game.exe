// Runde 43b (Kritiker-Runde, Wunsch der Person: wenige, aber große Gewinne, sichtbarer Jackpot, nichts verlieren,
// optional mit Gems spielen). Rein und getestet (tests/jackpot.test.ts).
// Der Topf zählt in Sekunden Einkommen, damit er im Early wie im Late gleich viel bedeutet und nie explodiert.
import type { GameState } from '../state';

/** Startwert nach jeder Auszahlung (Sekunden Einkommen). */
export const POT_BASE = 600;
/** Deckel (Sekunden Einkommen). */
export const POT_CAP = 3600;
/** Wächst mit der Spielzeit: so viele Sekunden je Minute (auch offline, gedeckelt). */
export const POT_PER_MIN = 6;
/** Automat ohne Gewinn wirft so viel in den Topf. */
export const POT_SLOT_MISS = 20;
/** Würfe ohne Pasch: Augen × so viel in den Topf statt kleiner Auszahlung. */
export const POT_DICE_PIP = 2;
/** Anteil am Topf je großem Treffer. */
export const POT_SHARE = { drilling: 0.5, sechser: 1, jackpot: 1 } as const;
/** Goldwurf: Gems je Wurf. Immer mindestens ein Pasch, ein Drittel Drilling. */
export const GOLD_COST = 40;
export const GOLD_TRIPLE = 1 / 3;

/** Aktueller Topf in Sekunden (alte Stände ohne Topf: Startwert). */
export function potSec(s: GameState): number {
  const p = s.gamble.pot;
  return p && p > 0 ? Math.min(POT_CAP, p) : POT_BASE;
}

/** Legt Sekunden in den Topf (gedeckelt), gibt den neuen Stand zurück. */
export function potAdd(s: GameState, sec: number): number {
  s.gamble.pot = Math.min(POT_CAP, potSec(s) + Math.max(0, sec));
  return s.gamble.pot;
}

/** Nimmt einen Anteil heraus; der Rest bleibt, aber nie unter dem Startwert. Gibt die Sekunden zurück. */
export function potTake(s: GameState, share: number): number {
  const p = potSec(s), out = p * Math.max(0, Math.min(1, share));
  s.gamble.pot = Math.max(POT_BASE, p - out);
  return out;
}

/** Offline/Zeit: Topf wächst mit der Spielzeit. */
export function potTime(s: GameState, sec: number) { potAdd(s, (Math.max(0, sec) / 60) * POT_PER_MIN); }

/** Goldwurf: drei Würfel, die ersten zwei immer gleich, der dritte mit GOLD_TRIPLE auch. */
export function goldDice(r: () => number): [number, number, number] {
  const a = 1 + Math.min(5, Math.floor(r() * 6));
  if (r() < GOLD_TRIPLE) return [a, a, a];
  let c = 1 + Math.min(4, Math.floor(r() * 5));
  if (c >= a) c++;
  return [a, a, c];
}

/** Gewinn-Leiter (Runde 43c): nach einem Pasch selbst weiter hoch. Stufen = Faktor auf den Pasch-Gewinn. */
export const LADDER = [1, 1.5, 2, 3, 5] as const;
/** Weiter klappt mit diesen Augen (4–6 = halbe Chance). Abrutschen kostet nur den Leiter-Bonus, der Pasch bleibt. */
export const LADDER_UP_MIN = 4;
/** So lange wartet die Leiter auf eine Wahl, dann wird der Stand genommen. */
export const LADDER_WAIT = 15;
/** Bonus (zusätzlich zum schon gezahlten Grundgewinn) auf Stufe `rung`. */
export function ladderBonus(base: number, rung: number): number {
  return base * (LADDER[Math.max(0, Math.min(LADDER.length - 1, rung))] - 1);
}
/** Sachpreis beim vollen Topf: erst das Goldkrümel-Aussehen (wenn noch nicht da), sonst ein Mythen-Pack. */
export function potPrize(hasGoldSkin: boolean): 'skin' | 'myth' { return hasGoldSkin ? 'myth' : 'skin'; }
