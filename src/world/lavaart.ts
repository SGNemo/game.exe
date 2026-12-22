/**
 * Lava-Fluss und erstarrte Basalt-Kruste als zusammenhängende Masse (Runde 52, nur Optik).
 * Vorher lag je Zelle dieselbe Kachel mit einer Lücke darunter: es sah aus wie eine Ziegelwand in der Luft.
 * Rein: Farbe je Pixel aus Welt-Lage und Nachbarn; Schollen (nächster und zweitnächster Kern) mit glühenden Fugen, dunkler Rand außen.
 */
const B = 16;
const LAVA = ['#1a0c12', '#3a1618', '#5a221c', '#7c3020', '#a84826', '#d8702e', '#f0a04a'];
const KRUSTE = ['#140e16', '#271c24', '#352830', '#463640', '#5c4850', '#7a4a38', '#a8603a'];
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL = { lava: LAVA.map(rgb), kruste: KRUSTE.map(rgb) };

function h2(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Nachbarn, die dazugehören: Bits N, O, S, W, NO, SO, SW, NW */
export const N = 1, O = 2, S = 4, W = 8, NO = 16, SO = 32, SW = 64, NW = 128;

/** Abstand eines Zellen-Pixels (0..15) zum Rand der Masse, mit runden Ecken. Rein. */
export function randAbstand(px: number, py: number, m: number): number {
  const l = px + 0.5, r = B - l, t = py + 0.5, b = B - t;
  let d = 99;
  if (!(m & N)) d = Math.min(d, t);
  if (!(m & S)) d = Math.min(d, b);
  if (!(m & W)) d = Math.min(d, l);
  if (!(m & O)) d = Math.min(d, r);
  const R = 5;
  for (const [dx, dy, a, c, e] of [[l, t, W, N, NW], [r, t, O, N, NO], [r, b, O, S, SO], [l, b, W, S, SW]] as const) {
    if (!(m & a) && !(m & c)) { if (dx < R && dy < R) d = Math.min(d, R - Math.hypot(R - dx, R - dy)); }
    else if ((m & a) && (m & c) && !(m & e)) d = Math.min(d, Math.hypot(dx, dy));
  }
  return d;
}

/** Farbstufe 0..6 an Welt-Pixel (wx, wy), -1 = nichts. `frame` läuft, die Schollen treiben langsam nach unten. Rein. */
export function lavaStufe(wx: number, wy: number, d: number, frame: number): number {
  d -= h2(wx >> 1, wy >> 1, 5) < 0.4 ? 1 : 0; // Kante leicht ausgefranst
  if (d < 0.5) return -1;
  if (d < 1.6) return 0;
  const y = wy - frame * 0.5, G = 7, gx = Math.floor(wx / G), gy = Math.floor(y / G);
  let a = 99, b = 99, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const kx = gx + i, ky = gy + j, q = Math.hypot((kx + 0.2 + 0.6 * h2(kx, ky, 1)) * G - wx, ((ky + 0.2 + 0.6 * h2(kx, ky, 2)) * G - y) * 1.25);
    if (q < a) { b = a; a = q; id = h2(kx, ky, 3); } else if (q < b) b = q;
  }
  const fuge = b - a;
  if (fuge < 0.9) return id > 0.6 ? 6 : 5;
  if (fuge < 1.9) return 4;
  return d < 3 ? 1 : id < 0.35 ? 1 : id < 0.75 ? 2 : 3;
}

/** Malt eine Zelle in ein RGBA-Feld (Breite `w`), linke obere Ecke bei (ox, oy); (wx, wy) = Welt-Lage der Zelle. */
export function paintLavaCell(data: Uint8ClampedArray, w: number, ox: number, oy: number, wx: number, wy: number, mask: number, frame: number, art: 'lava' | 'kruste') {
  const pal = PAL[art];
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    let s = lavaStufe(wx + x, wy + y, randAbstand(x, y, mask), frame);
    if (s < 0) continue;
    if (art === 'kruste' && s >= 5 && h2((wx + x) >> 2, (wy + y) >> 2, 9) > 0.3) s = 0; // erkaltet: nur noch einzelne Risse glimmen
    else if (art === 'kruste' && s === 4) s = 1;
    const c = pal[s], o = ((oy + y) * w + ox + x) * 4;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
  }
}
