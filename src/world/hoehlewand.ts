/**
 * Runde 51 (Wunsch der Person: „Berge und Bäume sind immer noch in der Mine zu sehen“): Die Rückwand soll überall
 * wie Höhle aussehen (Fels, Schichten, Tropfsteine), nie wie Landschaft mit Hügeln, Horizont, Bäumen oder Himmel.
 * Rein, damit testbar. Vergleich mit dem alten Aussehen: `?hoehle=0` bzw. `game.scenery.caveOnly = false`.
 */

/**
 * Silhouetten-Kacheln, die als Ganzes Landschaft oder Himmel zeigen: Aschefeld (Hügel mit toten Bäumen),
 * Sternenader (Sternbilder), Leere (schwebende Inseln mit Blitzen). Diese fallen ganz weg.
 */
export const SKY_MIDS: ReadonlySet<string> = new Set(['asche', 'stern', 'leere']);

/** Ab diesem Anteil der Kachelbreite ist ein flaches Teil am Boden eine Hügelkette. */
export const WIDE_SHARE = 0.55;
/** So flach (Höhe/Breite) muss ein breites Boden-Teil sein, um als Hügel zu gelten (Korallenriff bleibt). */
export const FLAT_SHARE = 0.45;

/**
 * Darf ein ausgeschnittenes Silhouetten-Teil in der Höhle stehen? `side` = läuft durch die ganze Kachel
 * (Hügel, Wellen, Horizont), `bottom` = steht auf dem unteren Kachelrand.
 */
export function cavePiece(midId: string, p: { w: number; h: number; side?: boolean; bottom?: boolean }, tileW: number): boolean {
  if (SKY_MIDS.has(midId)) return false;
  if (p.side) return false;
  return !(p.bottom && p.w > tileW * WIDE_SHARE && p.h < p.w * FLAT_SHARE);
}

/** Ein hängender Tropfstein bzw. ein Kegel vom Boden: Mitte x, Breite am Ansatz, Länge. */
export type Drip = [x: number, w: number, len: number];

/**
 * Tropfsteine je Kachel-Variante (rein, fest je Variante): nichts ragt über den linken/rechten Rand,
 * sonst gäbe es Nähte zwischen zwei Kacheln nebeneinander.
 */
export function dripSpots(v: number, n: number, W: number, minLen: number, maxLen: number, salt: number, hash: (a: number, b: number, c: number) => number): Drip[] {
  const out: Drip[] = [], slot = W / n;
  for (let k = 0; k < n; k++) {
    const w = 3 + Math.floor(hash(v, k, salt) * 6), len = minLen + Math.floor(hash(v, k, salt + 1) * (maxLen - minLen));
    const x = Math.round(k * slot + w + hash(v, k, salt + 2) * Math.max(1, slot - 2 * w));
    out.push([Math.min(W - w - 2, Math.max(w + 2, x)), w, len]);
  }
  return out;
}

/** Breite eines Tropfsteins in Zeile j (0 = Ansatz), läuft zur Spitze schmal aus. Rein. */
export function dripWidth(w: number, len: number, j: number): number {
  return Math.max(1, Math.round(w * (1 - j / len) ** 0.9));
}

/** Ansatz blendet über so viele Pixel ein: die Kachel stößt oben und unten ohne gerade Kante an die nächste Reihe. */
export const ROOT_FADE = 12;
export function rootFade(j: number): number { return Math.min(1, (j + 1) / ROOT_FADE); }
