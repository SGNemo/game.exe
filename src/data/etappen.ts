// Runde 51 (Kritiker-Paket „Letzte Ebenen auflockern“, von der Person gewählt): große Ebenen haben sichtbare
// Etappen bei 25, 50 und 75 %. Wer eine erreicht, bekommt etwas Bonus-Erz: umso mehr, je länger die Etappe
// gedauert hat. Kurze Ebenen laufen still durch. Rein, ohne Zufall. Welt-Teil: updateEtappen in world/game.ts,
// Marken in ui/layerbar.ts.

/** Marken als geschaffter Anteil der Ebene. */
export const ETAPPEN = [0.25, 0.5, 0.75];
/** Erst ab Ebenen, die so tief beginnen (oben ist alles nach Sekunden vorbei). */
export const ETAPPE_AB = 40;
/** So viel der Etappen-Zeit gibt es als Einkommen dazu, höchstens ETAPPE_MAX Sekunden. */
export const ETAPPE_SHARE = 0.1;
export const ETAPPE_MAX = 60;
/** Erst wenn eine Etappe so lange gedauert hat, wird sie gefeiert (sonst nur die Marke). */
export const ETAPPE_FEIER = 90;

/** l = Ebene, n = geschaffte Etappen, t = Sekunden seit der letzten Marke. */
export interface EtappenState { l: number; n: number; t: number }

export const hatEtappen = (depth0: number): boolean => depth0 >= ETAPPE_AB;

/** Wie viele Marken sind bei diesem geschafften Anteil erreicht? */
export const etappenBei = (done: number, marken: readonly number[] = ETAPPEN): number => marken.filter(m => done >= m).length;

/** Ein Schritt. Gibt die Sekunden zurück, die die gerade geschaffte Etappe gedauert hat (0 = keine geschafft). */
export function stepEtappen(e: EtappenState, layer: number, done: number, dt: number, marken: readonly number[] = ETAPPEN): number {
  if (e.l !== layer) { e.l = layer; e.n = etappenBei(done, marken); e.t = 0; return 0; }
  e.t += dt;
  const n = etappenBei(done, marken);
  if (n <= e.n) return 0;
  const t = e.t;
  e.n = n; e.t = 0;
  return t;
}
/** Lohn in Sekunden Einkommen. */
export const etappenLohn = (sec: number): number => Math.min(ETAPPE_MAX, sec * ETAPPE_SHARE);
