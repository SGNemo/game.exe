/**
 * Runde 22, zweite Ambiente-Bewertung (nur Optik): zähe Blöcke und Eisen wirkten wie harte Fliesen
 * (Wellen-Ziegel, hellgraue Stahlplatten mit Nieten). Jetzt sitzen sie als Material im Gestein der Umgebung:
 *
 * - zäh: dicht gepresste, leicht wellige Schichten über dem Gestein. Die Linien laufen über Feld-Koordinaten,
 *   also ohne Bruch durch benachbarte zähe Blöcke, und zu anderen Nachbarn franst die Kante aus.
 * - Eisen: zwei bis drei Eisen-Knollen mit Metallglanz und ein paar Rost-Punkte im Gestein.
 *
 * Erkennbar bleiben beide (dunkle dichte Streifen bzw. graue Metall-Knollen, gesperrte Blöcke mit Schloss).
 * `materialPixels` ist rein (getestet), `materialCanvas` speichert fertige Bilder je Zelle zwischen.
 */
import { BLOCK } from './field';
import { raggedCut } from './blockblend';

const B = BLOCK;

/** Arten, die als Material im Gestein gemalt werden (statt als Kachel aus `block_kind`). */
export const NATURAL_KINDS: ReadonlySet<string> = new Set(['zaeh', 'eisen']);

function h3(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
/** Weiche Welle entlang der Feld-x-Koordinate (Periode 8 px, ±amp). */
function wave(X: number, row: number, amp: number): number {
  const P = 8, a = Math.floor(X / P), u = (X - a * P) / P, s = u * u * (3 - 2 * u);
  const n = (k: number) => (h3(k, row, 91) % 1001) / 500 - 1;
  return (n(a) * (1 - s) + n(a + 1) * s) * amp;
}

type RGBA = [number, number, number, number];
const ZAEH_LINE: RGBA = [16, 9, 26, 0.66];
const ZAEH_SOFT: RGBA = [16, 9, 26, 0.22];
// Runde 31 (Bewertung: „graue Platte“ am Nebelrand): helle Bänder und Grauton schwächer, damit zäh nicht als helle Fläche heraussticht
const ZAEH_HI: RGBA = [226, 216, 246, 0.11];
const ZAEH_TINT: RGBA = [40, 30, 58, 0.14];
const IRON_PAL: RGBA[] = [[96, 102, 124, 1], [146, 153, 176, 1], [192, 198, 218, 1], [234, 238, 248, 1]];
const IRON_EDGE: RGBA = [40, 34, 52, 0.95];
const IRON_SHINE: RGBA = [250, 252, 255, 1];
const IRON_SHEEN: RGBA = [170, 180, 210, 0.12];
const RUST: RGBA = [156, 84, 52, 0.85];

/** Farbe c (mit Deckkraft) über Pixel p des RGBA-Puffers legen. */
function over(px: Uint8ClampedArray, p: number, c: RGBA) {
  const a = c[3], ba = px[p + 3] / 255, oa = a + ba * (1 - a);
  if (oa <= 0) return;
  for (let k = 0; k < 3; k++) px[p + k] = Math.round((c[k] * a + px[p + k] * ba * (1 - a)) / oa);
  px[p + 3] = Math.round(oa * 255);
}

/**
 * Overlay-Pixel (16×16 RGBA) für Material `kind` in Zelle (gx, gy) des Feldes. Durchsichtig = Gestein darunter.
 * `mask`: Seiten zu Nachbarn anderer Art (SIDE_* aus blockblend) – dort franst das Material aus.
 */
export function materialPixels(kind: string, gx: number, gy: number, mask: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(B * B * 4);
  const seed = h3(gx, gy, 7);
  if (kind === 'zaeh') {
    // Schichten leicht schräg je Feld-Bereich, Abstand 4–5 px, wellig
    const slope = ((h3(gx >> 3, gy >> 3, 3) % 5) - 2) * 0.08;
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const X = gx * B + x, Y = gy * B + y, p = (y * B + x) * 4;
      over(px, p, ZAEH_TINT);
      const s = Y + X * slope + wave(X, Math.floor((Y + 2) / 9), 1.6);
      const band = ((Math.floor(s) % 5) + 5) % 5;
      if (band === 0) over(px, p, ZAEH_LINE);
      else if (band === 1) over(px, p, ZAEH_HI);
      else if (band === 3) over(px, p, ZAEH_SOFT);
      if (h3(X, Y, 13) % 29 === 0) over(px, p, ZAEH_LINE); // Körnung
    }
  } else if (kind === 'eisen') {
    for (let p = 0; p < px.length; p += 4) over(px, p, IRON_SHEEN);
    const n = 3 + (seed % 2);
    for (let k = 0; k < n; k++) {
      const hk = h3(gx * 7 + k, gy * 13 - k, 29);
      const cx = 3.5 + (hk % 90) / 10, cy = 3.5 + ((hk >>> 8) % 90) / 10;
      const r = 2.6 + ((hk >>> 16) % 15) / 10, sq = 0.75 + ((hk >>> 20) % 6) / 10; // leicht oval
      for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(B - 1, Math.ceil(cy + r + 1)); y++)
        for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(B - 1, Math.ceil(cx + r + 1)); x++) {
          const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / sq, d = Math.hypot(dx, dy);
          if (d > r) continue;
          const p = (y * B + x) * 4;
          if (d > r - 0.9) { over(px, p, IRON_EDGE); continue; }
          // Licht von oben links
          const l = 0.62 - (dx + dy) / (r * 2.2) - d / (r * 5);
          over(px, p, IRON_PAL[Math.max(0, Math.min(3, Math.floor(l * 4)))]);
        }
      const sx = Math.round(cx - r * 0.35 - 0.5), sy = Math.round(cy - r * 0.35 * sq - 0.5);
      if (sx >= 0 && sy >= 0 && sx < B && sy < B) over(px, (sy * B + sx) * 4, IRON_SHINE);
      // Rost am Rand der Knolle
      const ang = ((hk >>> 4) % 628) / 100, rx = Math.round(cx + Math.cos(ang) * (r + 0.6) - 0.5), ry = Math.round(cy + Math.sin(ang) * (r + 0.6) * sq - 0.5);
      if (rx >= 0 && ry >= 0 && rx < B && ry < B) over(px, (ry * B + rx) * 4, RUST);
    }
  }
  if (mask) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (raggedCut(x, y, mask, seed)) px[(y * B + x) * 4 + 3] = 0;
  return px;
}

const cache = new Map<string, HTMLCanvasElement>();
/** Fertiges Overlay-Bild je Zelle (zwischengespeichert). */
export function materialCanvas(kind: string, gx: number, gy: number, mask: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}|${gx}|${gy}|${mask}`;
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 4000) cache.clear();
  c = document.createElement('canvas');
  c.width = c.height = B;
  const x = c.getContext('2d')!;
  const img = x.createImageData(B, B);
  img.data.set(materialPixels(kind, gx, gy, mask));
  x.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}
