// Ruhiger Bildschirm (Runde 46, Kritiker-Paket 5 der Person): häufige Meldungen landen nur im Verlauf.
// Rein und ohne Importe: entscheidet je Meldung, ob sie in der Spur rechts oben erscheint.
// - `keep` (große Funde, Jackpots, Freischaltungen) erscheint immer.
// - gleiche Meldung (Zahlen egal) innerhalb von `CALM_SAME` Sekunden: nur Verlauf.
// - mehr als `CALM_MAX` Meldungen in `CALM_WINDOW` Sekunden: der Rest nur Verlauf.

export const CALM_SAME = 60;
export const CALM_WINDOW = 20;
export const CALM_MAX = 5;

/** Schlüssel einer Meldung: Text ohne Zahlen, damit „Ebene 12/13 geschafft“ gleich zählen. */
export function calmKey(text: string): string {
  return text.replace(/[\d.,%+×]+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
}

export class CalmLane {
  private shown: { t: number; key: string }[] = [];

  /** true = in der Spur zeigen (und merken), false = nur in den Verlauf. `now` in Sekunden. */
  pass(text: string, now: number, keep = false): boolean {
    this.shown = this.shown.filter(e => now - e.t < CALM_SAME);
    const key = calmKey(text);
    if (!keep) {
      if (this.shown.some(e => e.key === key)) return false;
      if (this.shown.filter(e => now - e.t < CALM_WINDOW).length >= CALM_MAX) return false;
    }
    this.shown.push({ t: now, key });
    return true;
  }
}
