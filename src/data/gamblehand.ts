// Runde 43 (Wunsch der Person: Glücksspiel unten soll lange von Hand laufen, damit man mitfiebert, und erst spät
// automatisch werden; mehr Dopamin). Rein und getestet (tests/gamblehand.test.ts).
// Glücksautomat-Münzen und Würfelbecher spielen bis zum `HAND_UNTIL_KERN`-ten Kernbruch nur, wenn man selbst klickt.
// Wer länger weg ist (`AWAY_PLAY_SEC` ohne Eingabe) oder einen vollen Vorrat hat, dem spielt ein Gast (`guestPlays`),
// lässt aber die letzten Münzen und Würfe liegen.
// Ohne Grafik (Bot) spielt es immer sofort: der Bot steht für einen Spieler, der klickt (Balancing bleibt gleich).

import type { GameState } from '../state';

/** Ab so vielen Kernbrüchen spielen Stammgäste von selbst (Automatik spät im Spiel). */
export const HAND_UNTIL_KERN = 3;
/**
 * So lange ohne Eingabe, dann spielt ein Gast für dich (Sekunden). Runde 46 (Kritiker-Bewertung, Wunsch der Person):
 * vorher 2 Minuten, da verpasste man die spannenden Momente schon beim kurzen Wegschauen.
 */
export const AWAY_PLAY_SEC = 900;
/** Ist der Vorrat voll, kommt der Gast schon nach so vielen Sekunden ohne Eingabe (damit nichts verfällt). */
export const FULL_AWAY_SEC = 120;
/** So viele Münzen lässt der Gast am Automaten für dich liegen. */
export const LEAVE_COINS = 3;
/** So viele Würfe lässt der Gast im Becher für dich liegen (Becher fasst `WURF_CAP`). */
export const LEAVE_DICE = 2;

/**
 * Runde 46: Darf der Gast gerade einmal spielen? `stock` = wartende Münzen bzw. Würfe, `cap` = voller Vorrat.
 * Bot und Stammgäste (spät im Spiel) spielen alles. Sonst nur nach `AWAY_PLAY_SEC` ohne Eingabe oder bei vollem
 * Vorrat nach `FULL_AWAY_SEC`, und immer bleiben die letzten `leave` für dich liegen.
 */
export function guestPlays(s: GameState, awaySec: number, headless: boolean, stock: number, cap: number, leave: number): boolean {
  if (stock <= 0) return false;
  if (headless || gambleAutoOn(s)) return true;
  if (stock <= leave) return false;
  return awaySec >= AWAY_PLAY_SEC || (stock >= cap && awaySec >= FULL_AWAY_SEC);
}

export function gambleAutoOn(s: GameState): boolean { return (s.kern?.count || 0) >= HAND_UNTIL_KERN; }

/** Darf gerade jemand anderes spielen? (Bot immer, spät immer, sonst nur wenn du weg bist) */
export function mayAutoPlay(s: GameState, awaySec: number, headless: boolean): boolean {
  return headless || gambleAutoOn(s) || awaySec >= AWAY_PLAY_SEC;
}

/** Wie viele Münzen bei einem Gewinn aus dem Gerät springen (nur Optik). Stufe 0 = nichts. */
export function coinBurst(tier: number): number {
  return tier <= 0 ? 0 : [0, 7, 16, 28, 44][Math.min(4, tier)];
}

/** Beinahe-Treffer am Automaten: die ersten beiden gleich (die dritte Walze drehte länger), der dritte nicht – knapp am Drilling vorbei. */
export function slotNearMiss(reels: readonly string[], tier: number): boolean {
  return tier <= 1 && reels.length >= 3 && reels[0] === reels[1] && reels[2] !== reels[0];
}

/** Würfel: Reihenfolge, in der die drei Würfel liegen bleiben (Anteil der Wurf-Zeit). Bei Pasch dreht der dritte länger. */
export function diceStops(dice: readonly number[]): [number, number, number] {
  return dice[0] === dice[1] ? [0.42, 0.55, 0.86] : [0.42, 0.55, 0.68];
}
/** Wurf-Dauer in Sekunden: mit Spannung (die ersten zwei gleich) länger. */
export function diceSecs(dice: readonly number[]): number { return dice[0] === dice[1] ? 3.4 : 2.4; }

/** Glückssträhne: Gewinne hintereinander (nur Anzeige). Text ab 2. */
export function streakText(n: number): string { return n >= 2 ? `${n}er-Serie!` : ''; }
