// Runde 45 (Kritiker-Paket „Rhythmus ab Lauf 3“, von der Person gewählt): in späteren Läufen rannte man in ~10 min bis
// kurz vor den alten Rekord und wartete dann über eine Stunde an den letzten Ebenen (Bot: 0-220 m in 12 min, 220-260 m
// in 60 min). Karten und Kern-Baum machen oben alles zu Butter: die Härte liegt dort 1e8-fach unter der Kraft.
// Deshalb wird der Härte-Verlauf bis zum alten Rekord flacher: oben zäher, am Rekord genau wie immer. Rein, ohne Welt.

/** Bis hier bleibt jeder Laufstart leicht, ab RISE_TO wirkt der Verlauf ganz. */
export const RISE_FROM = 10;
export const RISE_TO = 60;
/** Ab diesem Anteil des Rekords ist die Härte wie immer. Runde 51: bis kurz hinter den Rekord (vorher 0,9), damit sich
 * die Zeit auf die letzten Ebenen verteilt statt auf eine einzige. */
export const EVEN_SHARE = 1.05;
const env = Number((globalThis as { SIM_RH?: string }).SIM_RH);
/** So stark wird der Abstand zur Härte am Rekord zusammengedrückt (0 = gar nicht, 1 = überall so hart wie dort). */
export const FLATTEN = Number.isFinite(env) ? env : 0.75;

/** Härte-Faktor in `depth` m, wenn der tiefste Kern bisher bei `best` m lag (0 = erster Lauf). `hp` = normale Härte. */
export function rhythmHp(depth: number, best: number, hp: (d: number) => number): number {
  const even = best * EVEN_SHARE;
  if (!(best > 0) || depth <= RISE_FROM || depth >= even) return 1;
  const t = Math.min(1, (depth - RISE_FROM) / (RISE_TO - RISE_FROM));
  return Math.pow(hp(even) / hp(depth), FLATTEN * t * t * (3 - 2 * t));
}

/** So viel vom Rekord der alten Welten bremst nach einem Weltenbruch mit: schneller als vorher, aber kein Durchrennen. */
export const WELT_SHARE = 0.7;
/** Rekord, an dem sich der Verlauf ausrichtet: tiefster Kern dieser Welt, mindestens ein Teil der alten. */
export function rhythmBest(s: { kern: { best: number }; welt?: { tief?: number } }): number {
  return Math.max(s.kern.best, (s.welt?.tief || 0) * WELT_SHARE);
}
