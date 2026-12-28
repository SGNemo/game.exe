/** Runde 51: die Riesenwurzel im Wurzelwald als Pixelbild. Rein: Weg in Zellen → Farben je Pixel mit dunklem Rand. */
const RINDE = ['#1e1014', '#38201e', '#573426', '#7a4c30', '#a06a40', '#c48e58', '#e2b67c'];
const LAUB = ['#1f4426', '#346a30', '#569440', '#86be58', '#bce484'];
const OUT = '#120c1c', B = 16;

function h2(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Ecken zweimal abrunden (Chaikin), Enden bleiben */
function rund(p: [number, number][]): [number, number][] {
  for (let n = 0; n < 2 && p.length > 2; n++) {
    const q: [number, number][] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = p[i], [c, d] = p[i + 1];
      if (i) q.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25]);
      if (i < p.length - 2) q.push([a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
export interface WurzelBild { x: number; y: number; w: number; h: number; px: (string | null)[] }
/**
 * `path` = Zellen, `tip` 0..1 = wie weit die letzte Zelle schon erreicht ist, `bloom` = am Ende blüht die Spitze.
 * Lage `x`/`y` in Welt-Pixeln ab der linken oberen Feld-Ecke. Kommt von oben (aus dem Erdreich) ins Feld.
 */
export function wurzelBild(path: [number, number][], seed: number, tip = 1, bloom = false): WurzelBild {
  const at = (p: [number, number]): [number, number] => [p[0] * B + B / 2, p[1] * B + B / 2];
  const pts = path.map(at);
  pts.unshift([pts[0][0], pts[0][1] - B]);
  const e = pts.length - 1, a = pts[e - 1], z = pts[e];
  pts[e] = [a[0] + (z[0] - a[0]) * tip, a[1] + (z[1] - a[1]) * tip];
  const line = rund(pts);
  const xs = line.map(p => p[0]), ys = line.map(p => p[1]);
  const X = Math.floor(Math.min(...xs)) - 18, Y = Math.floor(Math.min(...ys)) - 4, w = Math.ceil(Math.max(...xs)) + 18 - X, h = Math.ceil(Math.max(...ys)) + 14 - Y;
  const px: (string | null)[] = new Array(w * h).fill(null);
  const set = (x: number, y: number, c: string) => { x = Math.round(x) - X; y = Math.round(y) - Y; if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
  // in halben Pixeln die Mitte entlang
  const mid: [number, number, number, number][] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, y0] = line[i], [x1, y1] = line[i + 1], L = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (let q = 0; q < L; q += 0.5) mid.push([x0 + (x1 - x0) * q / L, y0 + (y1 - y0) * q / L, (x1 - x0) / L, (y1 - y0) / L]);
  }
  const N = mid.length, dick = (n: number) => Math.min(5.6, 1.4 + (N - n) / 2 / 26) + Math.sin(n * 0.09 + seed) * 0.5;
  // kleine Seitenwurzeln und Blätter zuerst (liegen dahinter)
  for (let n = 20; n < N - 14; n += 30) {
    const [x, y, dx, dy] = mid[n], k = Math.floor(n / 30), s = k % 2 ? 1 : -1, len = 7 + h2(k, seed, 1) * 6;
    let ax = x, ay = y, vx = -dy * s + dx * 0.5, vy = dx * s + dy * 0.5;
    for (let q = 0; q < len + dick(n); q++) {
      ax += vx; ay += vy; vy += 0.05; vx += (h2(k, q, seed) - 0.5) * 0.3;
      set(ax, ay, RINDE[q < len * 0.6 ? 4 : 5]); set(ax, ay + 1, RINDE[2]);
    }
    if (h2(k, seed, 2) < 0.6) for (const [ox, oy, c] of [[0, 0, 2], [1, 0, 3], [0, -1, 3], [1, -1, 4], [-1, 0, 1], [-1, -1, 2], [0, 1, 1], [2, -1, 3], [1, 1, 0]] as const) set(ax + ox * s, ay + oy, LAUB[c]);
  }
  for (let n = 0; n < N; n++) {
    const [x, y, dx, dy] = mid[n], r = dick(n);
    for (let s = -r; s <= r; s += 0.5) {
      const q = s / r, nx = -dy, ny = dx, licht = -(nx * 0.55 + ny * 0.8) * q;
      let v = 3.1 + licht * 2.3 + (1 - Math.abs(q)) * 0.5;
      const ring = Math.round(s * 0.9);
      const f = h2(ring, Math.floor(n / 13 + h2(ring, 3, seed) * 5), seed); // Längsfasern der Rinde
      if (f > 0.76) v -= 1.5; else if (f < 0.16) v += 0.9;
      if (n > N - 12) v += 1; // junge, helle Spitze
      set(x + nx * s, y + ny * s, RINDE[Math.max(1, Math.min(6, Math.round(v)))]);
    }
  }
  if (bloom && N) {
    const [x, y] = mid[N - 1];
    for (const [ox, oy, c] of [[-5, 1, 1], [-4, 0, 3], [-3, 0, 2], [-4, 1, 2], [-3, 1, 1], [4, 0, 3], [5, 1, 1], [3, 0, 2], [3, 1, 1], [4, 1, 2], [0, 6, 1], [-1, 5, 2], [1, 5, 1], [0, 5, 3]] as const) set(x + ox, y + oy, LAUB[c]);
    for (const [ox, oy, c] of [[0, -2, '#f6b8cc'], [-2, 0, '#e58cac'], [2, 0, '#c05c86'], [0, 2, '#c05c86'], [-1, -1, '#fbd6e0'], [1, -1, '#f6b8cc'], [-1, 1, '#e58cac'], [1, 1, '#a84870'], [0, 0, '#ffd980'], [0, -1, '#fbd6e0'], [-1, 0, '#f6b8cc'], [1, 0, '#e58cac'], [0, 1, '#e58cac'], [-2, -1, '#f6b8cc'], [2, -1, '#e58cac'], [0, -3, '#fbd6e0'], [-2, 1, '#c05c86'], [2, 1, '#a84870']] as const) set(x + ox, y + oy, c);
  }
  // dunkler Rand
  const out = px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!px[i] && ((x && px[i - 1]) || (x < w - 1 && px[i + 1]) || (y && px[i - w]) || (y < h - 1 && px[i + w]))) out[i] = OUT;
  }
  return { x: X, y: Y, w, h, px: out };
}
