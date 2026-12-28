// Runde 48 (Nagelbrett mit mehr Abwechslung): seltene Sonderkugeln mit eigenem Verhalten.
// - Laternen-Kugel: schwebt langsam durchs Brett, leuchtet die Nägel ringsum warm an und wird mit jedem Nagel etwas mehr wert.
//   Klick auf sie = „hell“: der Zuwachs je Nagel verdoppelt sich für den Rest des Falls.
// - Igel-Kugel: rollt sich ein und hüpft höher. Nach dem Landen rollt sie sich auf und läuft ein paar Fächer weit,
//   sammelt dort Kugelwerte ein (Bonus-Erz). Klick auf den laufenden Igel = er läuft zwei Fächer weiter.
// Beide kommen nach einer festen Zeit (kein Zufall je Kugel): viele Kugeln machen sie nicht häufiger und kosten nichts.
// Nur Zahlen und reine Hilfen (testbar). Welt-Teil: world/sonderkugeln.ts (game.px.sonder).

export const LATERNE_MAX = 4;
export const IGEL_MAX = 4;

/** Sekunden bis zur nächsten Laternen-Kugel (0 = keine). */
export const laterneEvery = (l: number) => (l > 0 ? 80 - 12 * (Math.min(LATERNE_MAX, l) - 1) : 0);
/** Sekunden bis zur nächsten Igel-Kugel (0 = keine). */
export const igelEvery = (l: number) => (l > 0 ? 95 - 13 * (Math.min(IGEL_MAX, l) - 1) : 0);

/** Laterne: Zuwachs je getroffenem Nagel (Anteil des Grundwerts). */
export const laterneStep = (l: number) => 0.15 + 0.05 * Math.min(LATERNE_MAX, l);
/** Laterne: höchstens so viel Zuwachs insgesamt (Anteil des Grundwerts), also Endwert höchstens ×(1 + Deckel). */
export const laterneCap = (l: number) => 1 + 0.5 * Math.min(LATERNE_MAX, l);
/** Schwerkraft und Höchsttempo der Laterne (normale Kugel: 380 / 420). */
export const LATERNE_GRAV = 95;
export const LATERNE_VMAX = 62;
/** Klick: Zuwachs je Nagel mal so viel. */
export const LATERNE_HELL = 2;

/** Wert nach einem Nagel-Treffer: Grundwert v0, aktueller Zuwachs `gain` (Anteil), `hell` = angeklickt. */
export function laterneGain(gain: number, l: number, hell: boolean): number {
  const g = Math.max(0, gain) + laterneStep(l) * (hell ? LATERNE_HELL : 1);
  return Math.min(laterneCap(l), g);
}

/** Igel: so viele Fächer läuft er nach dem Landen (ohne das Fach, in dem er landet). */
export const igelWalk = (l: number) => 2 + Math.min(IGEL_MAX, l);
/** Klick auf den laufenden Igel: so viele Fächer mehr (einmal). */
export const IGEL_EXTRA = 2;
/** Igel: Anteil eines Kugelwerts je Fach (mal Fach-Faktor), als Bonus-Erz. */
export const IGEL_SHARE = 0.6;
/** Igel hüpft an Nägeln höher (zusätzlicher Schwung nach oben). */
export const IGEL_HOP = 35;
/** Laufzeit je Fach (nur Optik). */
export const IGEL_STEP_SEC = 0.55;

/**
 * Welche Fächer der Igel abläuft: von `start` aus in die Richtung, in der mehr zu holen ist (Summe der Fach-Faktoren
 * auf den nächsten `n` Fächern), am Rand dreht er um. Gibt die Fächer in Lauf-Reihenfolge zurück (ohne `start`).
 */
export function igelPath(start: number, n: number, mults: readonly number[]): number[] {
  const count = mults.length;
  if (count <= 1 || n <= 0) return [];
  const sum = (dir: number) => { let s = 0, k = start; for (let i = 0; i < n; i++) { k += dir; if (k < 0 || k >= count) break; s += mults[k]; } return s; };
  let dir = sum(1) >= sum(-1) ? 1 : -1;
  const out: number[] = [];
  let k = start;
  for (let i = 0; i < n; i++) {
    if (k + dir < 0 || k + dir >= count) dir = -dir;
    k += dir;
    out.push(k);
  }
  return out;
}

/** Bonus-Erz, das der Igel in einem Fach einsammelt. */
export function igelPay(avgBall: number, binMult: number): number {
  const v = IGEL_SHARE * Math.max(1, avgBall) * Math.max(0, binMult);
  return isFinite(v) ? v : 0;
}

/**
 * Zeitgeber für eine Sonderkugel: Rest wird mitgenommen (stimmt auch bei groben Schritten), höchstens eine wartet.
 * Gibt den neuen Stand zurück: `t` Sekunden seit der letzten, `ready` = die nächste eingeworfene Kugel wird besonders.
 */
export function stepTimer(t: number, every: number, dt: number): { t: number; ready: boolean } {
  if (!(every > 0)) return { t: 0, ready: false };
  const n = Math.min(every, Math.max(0, t) + Math.max(0, dt));
  return { t: n, ready: n >= every };
}

// Runde 52 (Wunsch der Person: man soll vorher sehen, wann eine Sonderkugel kommt, um bereit zu sein)
/** So viele Sekunden vorher kommt die sanfte Ankündigung (Schild glimmt auf, Meldung, wenn man woanders ist). */
export const SOON_SEC = 8;
/** Meldung nur, wenn jemand da ist: höchstens so lange ohne Eingabe. */
export const SOON_AWAY_MAX = 90;

/** Stand eines Zeitgebers für die Anzeige: Rest in Sekunden, Anteil 0–1, bald, bereit (wartet auf die nächste Kugel). */
export function timerView(t: number, every: number): { left: number; frac: number; soon: boolean; ready: boolean } {
  if (!(every > 0)) return { left: 0, frac: 0, soon: false, ready: false };
  const tt = Math.min(every, Math.max(0, t));
  const left = every - tt;
  return { left, frac: tt / every, soon: left <= SOON_SEC, ready: left <= 0 };
}

/** Restzeit kurz und lesbar: „0:42“, „1:05“, bereit = „gleich“. */
export function leftText(left: number): string {
  if (!(left > 0)) return 'gleich';
  const s = Math.ceil(left);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
