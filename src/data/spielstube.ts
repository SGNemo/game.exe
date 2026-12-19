// Runde 25 (Wunsch der Person: Glücksspiel-Raum unten gemütlich machen): wo die Möbel der Spielstube stehen.
// Rein und getestet (tests/spielstube.test.ts). Gezeichnet wird in src/world/spielstube.ts, nur Optik.

/** Breite der Teile am Boden (Pixel im Sheet `stube`, Teil sitzt unten mittig im 48x40-Rahmen). */
/** (Sprite-Pixel; in der Welt × STUBE_SCALE) */
export const STUBE_W = { kiosk: 40, sofa: 40, armchair: 22, table: 20, floorlamp: 14, plant: 18, piano: 36 } as const;
export type StubeItem = keyof typeof STUBE_W;
/** Die Stube ist doppelt so groß gemalt wie die Welt (wie der Glücksautomat daneben). */
export const STUBE_SCALE = 2;
/** So viel breiter wird die Halle je Seite, damit die Stube Platz hat. */
export const STUBE_PAD = 120;
/** Abstand zwischen zwei Möbeln. */
const GAP = 6;
/** Platz für den Musikanten neben dem Klavier (Sprite-Pixel). */
export const PIANIST = 16;

export interface Placed { id: StubeItem; x: number }

/**
 * Stellt Möbel von `from` aus in Richtung `dir` (1 = nach rechts, -1 = nach links) bis höchstens `to`.
 * Passt ein Teil nicht mehr, wird es übersprungen (kleinere dahinter dürfen noch). x = Mitte des Teils.
 */
export function lineUp(items: StubeItem[], from: number, to: number, dir: 1 | -1): Placed[] {
  const out: Placed[] = [];
  let at = from;
  for (const id of items) {
    const w = STUBE_W[id] * STUBE_SCALE;
    const end = at + dir * w;
    if (dir > 0 ? end > to : end < to) continue;
    out.push({ id, x: Math.round(at + dir * w / 2) });
    // hinter dem Klavier steht der Musikant
    at = end + dir * (GAP + (id === 'piano' ? PIANIST * STUBE_SCALE : 0));
  }
  return out;
}

/**
 * Ganze Stube: rechts vom Brett zuerst die Los-Bude (gleich neben dem Brett, dort holt man die Lose), dann die
 * Sitzecke; links (zwischen Wand und Automat) Klavier und Pflanze. Klavier wandert nach rechts, wenn links kein
 * Platz ist. `innerL/innerR` = Boden-Grenzen der Halle, `leftEnd` = linke Kante von Automat bzw. Brett.
 */
export function stubeLayout(innerL: number, innerR: number, boardR: number, leftEnd: number): Placed[] {
  const left = lineUp(['piano', 'plant', 'floorlamp'], leftEnd - 8, innerL, -1);
  const right: StubeItem[] = ['kiosk', 'floorlamp', 'sofa', 'table', 'armchair', 'plant'];
  if (!left.some(p => p.id === 'piano')) right.splice(2, 0, 'piano');
  const r = lineUp(right, boardR + 10, innerR, 1);
  // Lampe und Pflanze nicht doppelt
  const seen = new Set(r.map(p => p.id));
  return [...r, ...left.filter(p => !seen.has(p.id))];
}

/** Wie viele Gäste in der Stube sitzen: wächst mit dem Glücksspiel-Fortschritt (0 … 4). */
export function stubeGuests(steps: boolean[]): number {
  return Math.min(4, steps.filter(Boolean).length);
}
