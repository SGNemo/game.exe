// Feste Maße der Spielwelt (Welt-Pixel; die Kamera skaliert sie auf den Bildschirm).
export const FIELD_GAP = 44;   // Platz zwischen Feld und Nagelbrett, in dem Kugeln fallen
export const PEG_DX = 24;
export const PEG_DY = 18;
export const PEG_R = 3;
export const BALL_R = 3.5;
export const BIN_H = 26;
/** Einwurf-Schiene über dem Brett: eine Fahrt hin und zurück in Sekunden, Weite als Anteil vom halben Brett. */
export const RAIL_PERIOD = 10;
export const RAIL_SPAN = 0.8;
export const SKY = 40;         // Platz über dem Feld für herumlaufende Krümel

/** Multiplikator eines Fachs: Mitte klein, Rand groß. */
export function binBase(k: number, count: number): number {
  const c = (count - 1) / 2;
  const t = Math.abs(k - c) / c;
  const m = 0.3 + 9.7 * Math.pow(t, 2.5);
  return m < 1 ? Math.round(m * 10) / 10 : Math.round(m);
}
