/**
 * Runde 34 „Spielecke“ (Wunsch der Person): Krümel arbeiten nicht mehr alle gleichzeitig. Ab und zu machen sie eine
 * Spielpause (Ball, Wippe, Fangen) und sind dafür stärker. Rein und getestet, ohne Importe aus der Welt.
 *
 * Neutral gerechnet: Ein Krümel spielt `PLAY_SEC` nach je `PLAY_WORK` Sekunden Arbeit (laufen + graben), also 1/4 der Zeit.
 * Die Stärke hilft nur beim Graben, nicht beim Laufen zum nächsten Block (im Bot ~40-50 % der Arbeitszeit). Erster Versuch
 * 1/3 Spielzeit und ×1,5 war im Szenario-Check 17-24 % langsamer; mit 1/4 und ×1,8: 0,75 / (0,45 + 0,55 / 1,8) ≈ 1.
 * Gesamt-Balancing nach Runde 34: im Turbo war ×1,8 doch der größte Tempo-Schub (1. Kernbruch −0,3 bis −0,6 h), jetzt ×1,5
 * (rechnerisch ~0,92) und erst ab 8 Krümeln, damit das Early wie vorher bleibt.
 */

/** So lange spielt ein Krümel (s, ±15 %). */
export const PLAY_SEC = 12;
/** So lange arbeitet er zwischen zwei Spielpausen (s, ±20 %). */
export const PLAY_WORK = 36;
/** Stärke beim Graben, solange die Spielecke offen ist (ab `PLAY_MIN_CREW` Krümeln). */
export const PLAY_MULT = 1.5;
/** Erst ab so vielen Krümeln gibt es Spielpausen: allein spielt es sich schlecht, und das Early bleibt wie es ist. */
export const PLAY_MIN_CREW = 8;
/** So weit (Zellen, gleiche Reihe, offener Weg) läuft ein Krümel zur nächsten Spielecke. */
export const PLAY_REACH = 6;
/** Ungefähr jede wievielte passende Stelle ohne Lager daneben eine Spielecke hat. */
export const PLAY_EVERY = 3;
/** Lauftempo zur Spielecke (px/s). */
export const PLAY_WALK = 34;

/** Gibt es gerade Spielpausen? */
export function playOn(crew: number): boolean {
  return crew >= PLAY_MIN_CREW;
}

/** Stärke-Faktor beim Graben. */
export function playMult(crew: number): number {
  return playOn(crew) ? PLAY_MULT : 1;
}

/** Erz je Stunde im Vergleich zu ohne Spielpausen (rein rechnerisch, ohne Gedränge). 1 = neutral.
 *  `dig` = Anteil der Arbeitszeit, in der gegraben wird (der Rest ist Laufen, das die Stärke nicht schneller macht). */
export function playBalance(dig = 0.55, work = PLAY_WORK, play = PLAY_SEC, mult = PLAY_MULT): number {
  return work / (work + play) / ((1 - dig) + dig / mult);
}

function hash(a: number, b: number, c: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Spielecke an Zelle (x, y)? Drei offene Zellen nebeneinander mit Boden darunter und Luft darüber (Platz für die Wippe),
 * fest je Ort. `nearCamp` = ein Lager liegt in der Nähe: dort steht fast immer eine.
 * Nie zwei direkt nebeneinander (die linke gewinnt).
 */
export function playSpotAt(x: number, y: number, depth: number, free: (x: number, y: number) => boolean, rows: number, nearCamp = false): boolean {
  if (y < 1 || y >= rows) return false;
  const roll = (xx: number) => hash(xx, depth, 341) * (nearCamp ? 1 : PLAY_EVERY) < 1;
  if (!roll(x)) return false;
  const floor = (xx: number) => y >= rows - 1 || !free(xx, y + 1);
  for (let d = -1; d <= 1; d++) if (!free(x + d, y) || !floor(x + d)) return false;
  if (!free(x, y - 1)) return false;
  for (let d = 1; d <= 2; d++) if (roll(x - d) && free(x - d - 1, y) && free(x - d, y) && free(x - d + 1, y)) return false;
  return true;
}

/** Rolle in einer Spielecke je Platz in der Reihe: 0/1 Wippe, 2/3 Ball, ab 4 Fangen. */
export type PlayRole = 'wippe' | 'ball' | 'fangen';
export function playRole(n: number): PlayRole {
  return n < 2 ? 'wippe' : n < 4 ? 'ball' : 'fangen';
}

/** Platz (x-Abstand zur Mitte der Spielecke, px) je Platz in der Reihe; Fangen läuft über die Zeit hin und her. */
export function playSlot(n: number, t: number): number {
  if (n === 0) return -12;
  if (n === 1) return 12;
  if (n === 2) return -28;
  if (n === 3) return 28;
  // Fangen: Paare laufen eine Acht um die Spielecke, der Fänger ein Stück hinterher
  const pair = Math.floor((n - 4) / 2), chaser = (n - 4) % 2 === 1;
  const ph = t * 0.9 + pair * 2.1 - (chaser ? 0.55 : 0);
  return Math.sin(ph) * (24 + pair * 4);
}

/** Wippe: Neigung -1..1 (negativ = linke Seite unten). Mit zwei Krümeln schaukelt sie, mit einem bleibt sie auf seiner Seite. */
export function seesawTilt(left: boolean, right: boolean, t: number, seed = 0): number {
  if (left && right) {
    const s = Math.sin(t * 2.2 + seed);
    return Math.sign(s) * Math.min(1, Math.abs(s) * 1.6);
  }
  if (left) return -1;
  if (right) return 1;
  return seed % 2 < 1 ? -1 : 1;
}

/**
 * Ball zwischen zwei Krümeln: Anteil des Wegs (0..1, hin und zurück) und Höhe des Bogens (px über der Wurfhöhe).
 * Eine Runde (hin + zurück) dauert `period` s.
 */
export function ballArc(t: number, period = 2.4, high = 10): { q: number; h: number; dir: 1 | -1 } {
  const p = ((t / period) % 1 + 1) % 1;
  const dir: 1 | -1 = p < 0.5 ? 1 : -1;
  const u = p < 0.5 ? p * 2 : (p - 0.5) * 2;
  return { q: dir > 0 ? u : 1 - u, h: Math.sin(u * Math.PI) * high, dir };
}
