// Runde 39 (Nagelbrett mit mehr spielerischer Tiefe): Zielfach.
// Der Spieler wählt per Klick ein Fach als Ziel. Kugeln dort zählen mehr, und jeder Treffer füllt die Treffer-Leiste.
// Ist sie voll, gibt es einen „Volltreffer“: ein paar Kugelwerte mal dem Fach-Faktor als Bonus-Erz.
// Entscheidung: Mitte = oft kleine Volltreffer, Rand = selten große (heiße Fächer, Glocken, Jackpot verschieben das).
// Nur Zahlen und reine Hilfen (testbar). Welt-Teil: world/zielfach.ts (game.px.ziel).
//
// Balancing: alles begrenzt (max 5 Stufen), Volltreffer als Bonus-Erz (zählt nicht in die Erz-Rate) und in
// Kugelwerten `avgBall`, nie mehr als ZIEL_BURST_MAX Kugeln. Ohne Klick (Bot) ist das Ziel das mittlere Fach.

export const ZIEL_MAX = 5;
/** Wert-Faktor für Kugeln im Zielfach. */
export const zielMult = (l: number) => (l > 0 ? 1.15 + 0.07 * Math.min(ZIEL_MAX, l) : 1);
/** Treffer bis zum Volltreffer. */
export const zielNeed = (l: number) => Math.max(8, 16 - Math.min(ZIEL_MAX, l));
/** Volltreffer: so viele Kugelwerte (mal Fach-Faktor). */
export const zielBurst = (l: number) => Math.min(ZIEL_BURST_MAX, 2 + Math.ceil(Math.min(ZIEL_MAX, l) / 2));
export const ZIEL_BURST_MAX = 5;

/** Welches Fach ist das Ziel? -1 (nichts gewählt) = Mitte; immer im Brett. */
export function zielBin(chosen: number, binCount: number): number {
  if (binCount <= 0) return 0;
  if (!(chosen >= 0)) return Math.floor(binCount / 2);
  return Math.min(binCount - 1, Math.floor(chosen));
}

/** Ein Treffer im Zielfach: neuer Zähler und ob es ein Volltreffer war. */
export function zielHit(n: number, l: number): { n: number; full: boolean } {
  const need = zielNeed(l);
  const k = Math.max(0, n) + 1;
  return k >= need ? { n: 0, full: true } : { n: k, full: false };
}

/** Bonus-Erz eines Volltreffers: Kugelwerte × Fach-Faktor (Fach-Faktor ohne „Bessere Fächer“, die steckt in base). */
export function zielBurstOre(l: number, avgBall: number, binMult: number): number {
  const v = zielBurst(l) * Math.max(1, avgBall) * Math.max(0, binMult);
  return isFinite(v) ? v : 0;
}
