/**
 * Runde 35 (nur Optik, Wunsch: Rückwand wirkt nicht wie Tapete): Silhouetten und Motive im Hintergrund
 * stehen nicht mehr gleichmäßig verteilt, sondern in Gruppen mit großen Lücken dazwischen.
 * Rein (ohne Spiel-Zustand, ohne `rnd()`) und getestet: `tests/rueckwand35.test.ts`.
 */

function hh(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Weiches Rauschen 0..1 über ein grobes Gitter (Maschen `size` Einheiten): benachbarte Orte haben ähnliche Werte. */
export function clusterNoise(x: number, y: number, size: number, salt: number): number {
  const gx = x / size, gy = y / size, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = smooth(gx - x0), fy = smooth(gy - y0);
  const a = hh(x0, y0, salt), b = hh(x0 + 1, y0, salt), c = hh(x0, y0 + 1, salt), d = hh(x0 + 1, y0 + 1, salt);
  // zweite, feinere Lage gegen zu glatte, rautenförmige Flecken
  const g2x = x / (size * 0.5) + 17.3, g2y = y / (size * 0.5) + 9.1, x1 = Math.floor(g2x), y1 = Math.floor(g2y);
  const ex = smooth(g2x - x1), ey = smooth(g2y - y1);
  const e = hh(x1, y1, salt + 1), f = hh(x1 + 1, y1, salt + 1), g = hh(x1, y1 + 1, salt + 1), h = hh(x1 + 1, y1 + 1, salt + 1);
  const n1 = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  const n2 = (e + (f - e) * ex) * (1 - ey) + (g + (h - g) * ex) * ey;
  return n1 * 0.72 + n2 * 0.28;
}

/**
 * Schwelle, ab der ein Ort in einer Gruppe liegt: Anteil `share` (0..1) aller Orte. Das Rauschen ist um 0,5
 * gehäuft, deshalb eine gemessene Tabelle statt `1 - share`.
 */
const QUANT: [number, number][] = [[0, 1], [0.1, 0.722], [0.2, 0.652], [0.3, 0.597], [0.4, 0.548], [0.5, 0.501], [0.6, 0.454], [0.8, 0.35], [1, 0]];
export function clusterCut(share: number): number {
  const s = Math.max(0, Math.min(1, share));
  for (let i = 1; i < QUANT.length; i++) {
    const [s0, c0] = QUANT[i - 1], [s1, c1] = QUANT[i];
    if (s <= s1) return c0 + ((s - s0) / (s1 - s0)) * (c1 - c0);
  }
  return 0;
}

/** Liegt der Ort (x, y) in einer Gruppe? Gruppen sind etwa `size` groß, insgesamt etwa `share` aller Orte. */
export function inCluster(x: number, y: number, size: number, share: number, salt: number): boolean {
  return clusterNoise(x, y, size, salt) >= clusterCut(share);
}

/** Wie tief im Inneren einer Gruppe (0 = Rand, 1 = Mitte): dort stehen die Dinge dichter. */
export function clusterCore(x: number, y: number, size: number, share: number, salt: number): number {
  const cut = clusterCut(share), n = clusterNoise(x, y, size, salt);
  return n < cut ? 0 : Math.min(1, (n - cut) / Math.max(0.05, 0.85 - cut));
}

export interface Stamp { x: number; y: number; piece: number; flip: boolean }

/** Platz-Raster der Silhouetten (Welt-Pixel in der Parallaxe-Ebene) und Gruppen-Größe in Rastern. */
export const STAMP_CELL_W = 120, STAMP_CELL_H = 104, STAMP_GROUP = 2.2, STAMP_SHARE = 0.4;

/**
 * Silhouetten-Plätze im Rechteck (x0..x1, y0..y1) der Parallaxe-Ebene: je Raster höchstens eine,
 * nur in Gruppen, in der Mitte einer Gruppe dichter, Lage im Raster verwackelt (kein fester Takt).
 * `sizes` = Breite/Höhe je Silhouetten-Teil.
 */
export function planStamps(x0: number, y0: number, x1: number, y1: number, sizes: [number, number][], salt: number): Stamp[] {
  const out: Stamp[] = [];
  if (!sizes.length) return out;
  const W = STAMP_CELL_W, H = STAMP_CELL_H;
  // ein Raster mehr ringsum: große Teile ragen in die Nachbarschaft
  for (let cy = Math.floor(y0 / H) - 1; cy <= Math.floor(y1 / H) + 1; cy++)
    for (let cx = Math.floor(x0 / W) - 1; cx <= Math.floor(x1 / W) + 1; cx++) {
      const core = clusterCore(cx, cy, STAMP_GROUP, STAMP_SHARE, salt);
      if (core <= 0) continue;
      if (hh(cx, cy, salt + 7) > 0.6 + 0.4 * core) continue;
      const piece = Math.floor(hh(cx, cy, salt + 8) * sizes.length);
      const [pw, ph] = sizes[piece];
      const jx = hh(cx, cy, salt + 9), jy = hh(cx, cy, salt + 10);
      const x = Math.round(cx * W + (pw < W ? jx * (W - pw) : (W - pw) / 2 + (jx - 0.5) * 30));
      const y = Math.round(cy * H + (ph < H ? jy * (H - ph) : (H - ph) / 2 + (jy - 0.5) * 24));
      if (x > x1 || y > y1 || x + pw < x0 || y + ph < y0) continue;
      out.push({ x, y, piece, flip: hh(cx, cy, salt + 11) < 0.5 });
    }
  return out;
}

/**
 * Teile einer Silhouetten-Kachel: zusammenhängende sichtbare Pixel (8er-Nachbarschaft), nahe Teile
 * (Abstand bis `gap`) zusammengefasst. Gibt Rechtecke [x, y, w, h] zurück. `alpha` = Deckkraft je Pixel (Länge w*h).
 */
export function findPieces(alpha: ArrayLike<number>, w: number, h: number, gap = 6, minArea = 6): [number, number, number, number][] {
  const lab = new Int32Array(w * h).fill(-1);
  const boxes: [number, number, number, number, number][] = [];
  const st: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (alpha[i] <= 8 || lab[i] >= 0) continue;
    const id = boxes.length;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
    st.push(i); lab[i] = id;
    while (st.length) {
      const j = st.pop()!, x = j % w, y = (j - x) / w;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const k = Y * w + X;
        if (lab[k] < 0 && alpha[k] > 8) { lab[k] = id; st.push(k); }
      }
    }
    boxes.push([x0, y0, x1, y1, n]);
  }
  // nahe Rechtecke zusammenfassen, bis sich nichts mehr ändert
  let merged = true;
  while (merged) {
    merged = false;
    for (let a = 0; a < boxes.length && !merged; a++)
      for (let b = a + 1; b < boxes.length; b++) {
        const A = boxes[a], B = boxes[b];
        if (A[0] - gap <= B[2] && B[0] - gap <= A[2] && A[1] - gap <= B[3] && B[1] - gap <= A[3]) {
          boxes[a] = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3]), A[4] + B[4]];
          boxes.splice(b, 1);
          merged = true;
          break;
        }
      }
  }
  return boxes.filter(b => b[4] >= minArea).map(([x0, y0, x1, y1]) => [x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
}

/** Ein Silhouetten-Teil: Rechteck (x darf über die Kachel-Breite hinausgehen, dann läuft es links weiter) und welche Seiten abgeschnitten sind. */
export interface Piece { x: number; y: number; w: number; h: number; top: boolean; bottom: boolean; side: boolean }

/**
 * Runde 49: Teile einer Silhouetten-Kachel ohne abgeschnittene Splitter. Die Kachel läuft links und rechts weiter:
 * was über die Naht ragt, bleibt EIN Teil (vorher blieb am Rand z. B. ein einzelner heller Strich übrig). Teile, die
 * oben oder unten an der Kachel enden, sind dort abgeschnitten; `cutFade` lässt sie weich auslaufen.
 */
export function tilePieces(alpha: ArrayLike<number>, w: number, h: number): Piece[] {
  const two = new Uint8Array(w * 2 * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w * 2; x++) two[y * w * 2 + x] = alpha[y * w + x % w];
  const out: Piece[] = [];
  for (const [x, y, pw, ph] of findPieces(two, w * 2, h)) {
    const end = (yy: number) => ({ top: yy <= 1, bottom: y + ph >= h - 1 });
    if (pw >= w * 0.9) { // läuft durch die ganze Kachel (Hügel, Nebelstreifen): eine Kachel breit, seitlich auslaufend
      if (!out.some(p => p.side && p.y === y)) out.push({ x: 0, y, w, h: ph, ...end(y), side: true });
    } else if (x > 0 && x <= w) out.push({ x, y, w: pw, h: ph, ...end(y), side: false });
  }
  return out;
}

/** So viele Pixel läuft ein abgeschnittenes Ende aus. */
export const CUT_FADE = 22;
/** Deckkraft 0..1 eines Teils am Punkt (x, y) seines Rechtecks: an abgeschnittenen Enden weich auf 0. Rein. */
export function cutFade(p: Piece, x: number, y: number): number {
  const len = Math.min(CUT_FADE, p.h * 0.45), soft = (d: number, l: number) => { const u = Math.max(0, Math.min(1, d / l)); return u * u * (3 - 2 * u); };
  let a = 1;
  if (p.top) a *= soft(y, len);
  if (p.bottom) a *= soft(p.h - 1 - y, len);
  if (p.side) a *= soft(Math.min(x, p.w - 1 - x), 40);
  return a;
}
