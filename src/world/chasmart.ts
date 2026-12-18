/**
 * Runde 22 (nur Optik): Schlucht und Areal-Schleier natürlicher.
 * Rein (ohne DOM) und getestet: Pixel werden in ein RGBA-Feld gemalt, die Welt legt es nur noch in eine Leinwand.
 * - Schlucht: weicher, schräger Abgrund statt Treppe (Mittellinie zwischen den Reihen geglättet),
 *   ausgefranste Felskante, Tiefe von der Wand zur Mitte, ferne Schichten, seltene Glimmer.
 * - Areal: Farbschleier mit Flecken statt flacher Fläche, Dunkel zur Außenwand und zur Felslinie.
 */

/** kleiner deterministischer Hash 0 … 1 */
export function h01(a: number, b: number, s: number): number {
  let h = (a * 374761393 + b * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** weiches Wert-Rauschen 0 … 1 */
export function vnoise(x: number, y: number, s: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h01(x0, y0, s), b = h01(x0 + 1, y0, s), c = h01(x0, y0 + 1, s), d = h01(x0 + 1, y0 + 1, s);
  const top = a + (b - a) * sx, bot = c + (d - c) * sx;
  return top + (bot - top) * sy;
}

export interface PixelArt { x0: number; w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const WALL = [50, 38, 68], DEEP = [5, 2, 10], LEDGE = [60, 48, 74], LIP = [128, 106, 158];

/**
 * Mittellinie der Schlucht (in Pixeln) bei Höhe py. Runde 22b: über mehrere Reihen geglättet (Gauß, ±3 Reihen),
 * damit aus dem Reihen-Zickzack ein ruhiger Schwung wird; dazu ein langsames Mäandern.
 */
export function chasmCenter(cx: (row: number) => number, rows: number, B: number, py: number, seed = 0): number {
  const r = py / B - 0.5;
  let sum = 0, wsum = 0;
  for (let k = Math.floor(r) - 3; k <= Math.floor(r) + 4; k++) {
    const kk = Math.max(0, Math.min(rows - 1, k)), d = k - r;
    const wgt = Math.exp(-(d * d) / (2 * 1.3 * 1.3));
    sum += (cx(kk) + 1) * B * wgt; wsum += wgt;
  }
  return sum / wsum + (vnoise(py / 37, 7.5, seed + 61) - 0.5) * 6;
}

/**
 * Malt eine Schlucht (2 Zellen breit je Reihe, linke Spalte `cx(row)`).
 * Pixel außerhalb der Schlucht-Zellen bleiben durchsichtig, damit nie ein Block verdeckt wird.
 */
export function paintChasm(cx: (row: number) => number, rows: number, B: number, seed: number,
  open?: (cell: number, row: number) => boolean): PixelArt {
  let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < rows; y++) { lo = Math.min(lo, cx(y) - 1); hi = Math.max(hi, cx(y) + 2); }
  const w = (hi - lo + 1) * B, h = rows * B, data = new Uint8ClampedArray(w * h * 4);
  for (let py = 0; py < h; py++) {
    const row = Math.floor(py / B), c0 = cx(row);
    const mid = chasmCenter(cx, rows, B, py + 0.5, seed) - lo * B;
    // Breite atmet: mal enger, mal weiter
    const half = B * (0.52 + 0.26 * vnoise(py / 23, 1.5, seed + 71));
    // ausgefranste Kante: je Seite eigenes Rauschen, 1 … 5 px Felsrand
    const lipL = 1.5 + 3.5 * vnoise(py / 7, 0.5, seed + 11) + (h01(py, 1, seed) < 0.2 ? 1 : 0);
    const lipR = 1.5 + 3.5 * vnoise(py / 7, 3.5, seed + 23) + (h01(py, 2, seed) < 0.2 ? 1 : 0);
    // im Rahmen der Schlucht-Zellen dieser Reihe bleiben (mindestens 6 px Abgrund)
    const c0px = (c0 - lo) * B;
    let L = mid - half + lipL - 1, R = mid + half - lipR + 1;
    L = Math.max(L, c0px + 0.5 + lipL * 0.7); R = Math.min(R, c0px + 2 * B - 0.5 - lipR * 0.7);
    if (R - L < 6) { const m = Math.max(c0px + 4.5, Math.min(c0px + 2 * B - 4.5, (L + R) / 2)); L = m - 3; R = m + 3; }
    // 18.12. (Wunsch der Person: Abhang weniger abgehackt): an jedem Reihen-Sprung füllt ein schräger Felskeil die
    // Innenecke in der Nachbarzelle, so wird aus der Zell-Treppe ein Hang
    const fy = py - row * B + 0.5;
    const up = row > 0 ? cx(row - 1) : c0, dn = row < rows - 1 ? cx(row + 1) : c0;
    for (let px = 0; px < w; px++) {
      const cell = Math.floor(px / B) + lo;
      const o = (py * w + px) * 4, x = px + 0.5;
      if (cell === c0 - 1 || cell === c0 + 2) {
        if (open && open(cell, row)) continue;
        const left = cell === c0 - 1;
        const u = left ? c0 * B - (x + lo * B) : (x + lo * B) - (c0 + 2) * B;
        let v = Infinity;
        if (left ? up < c0 : up > c0) v = fy;
        if (left ? dn < c0 : dn > c0) v = Math.min(v, B - fy);
        const a = 7 + 4 * vnoise(py / 5, left ? 9.5 : 12.5, seed + 131);
        const gap = a - (u + v);
        if (!(gap > 0)) continue;
        const n = (h01(px >> 1, py >> 1, seed + 5) - 0.5) * 12;
        let c = LEDGE.map(q => (q + n) * 0.85);
        if (gap < 1.3 && h01(px >> 1, py >> 2, seed + 3) < 0.6) c = LIP.map((q, j) => q * 0.45 + c[j] * 0.55);
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
        continue;
      }
      if (cell !== c0 && cell !== c0 + 1) continue;
      const d = Math.min(x - L, R - x);
      let col: number[];
      if (d < 0) {
        // Runde 22c: grenzt die Nachbarzelle an eine offene Höhle, bleibt nur ein ausgefranster Felsrand stehen,
        // dahinter scheint die Höhle durch (sonst stünde dort eine dunkle Zell-Treppe)
        if (open) {
          const left = x < L, k = left ? 0 : 1;
          const nbOpen = (r: number) => r >= 0 && r < rows && open(left ? cx(r) - 1 : cx(r) + 2, r);
          // weicher Übergang zur Nachbarreihe: nahe der Reihengrenze zählt auch die offene Nachbarreihe
          const fy = py - row * B, bleed = 2 + 4 * vnoise(px / 5, row + k * 0.5, seed + 97);
          const isOpen = nbOpen(row) || (fy < bleed && nbOpen(row - 1)) || (B - 1 - fy < bleed && nbOpen(row + 1));
          if (isOpen) {
            const keep = 2.5 + 3.5 * vnoise(py / 6, 5.5 + k * 3, seed + 91) + (h01(py >> 1, 7 + k, seed) < 0.25 ? 1 : 0);
            if (-d > keep) continue;
          }
        }
        // Felsvorsprung: dunkles Gestein mit Körnung, helle Lippe direkt an der Kante
        const n = (h01(px >> 1, py >> 1, seed + 5) - 0.5) * 12 + (vnoise(px / 4, py / 3, seed + 6) > 0.6 ? 12 : 0) - (vnoise(px / 4, py / 3, seed + 6) < 0.25 ? 10 : 0);
        const shade = Math.max(0.55, 1 + d / 14);
        col = LEDGE.map(v => (v + n) * shade);
        if (d > -1.2 && h01(px >> 1, py >> 2, seed + 3) < 0.6) col = LIP.map((v, j) => v * 0.45 + col[j] * 0.55);
        else if (d < -1.2 && d > -2.5) col = col.map(v => v * 0.8);
        data[o + 3] = 255;
      } else {
        // Abgrund: an der Wand noch Fels zu ahnen, zur Mitte hin tief; Stufen mit Raster-Dither (Pixel-Look statt Unschärfe)
        const raw = Math.min(1, d / Math.max(2.5, Math.min(8, (R - L) / 2 - 0.5))) * (0.85 + 0.3 * vnoise(px / 5, py / 9, seed + 51));
        const lv = Math.min(1, raw) * 4, base = Math.floor(lv), fr = lv - base;
        const step = Math.min(4, base + (fr > BAYER[(py & 3) * 4 + (px & 3)] ? 1 : 0)) / 4;
        const strata = (vnoise(px / 9, py / 4, seed + 31) - 0.5) * 22 * (1 - step);
        const drip = (vnoise(px / 1.5, py / 22, seed + 41) > 0.72 ? 10 : 0) * (1 - step);
        col = WALL.map((v, j) => v + (DEEP[j] - v) * step + strata + drip);
        // seltene ferne Glimmer tief unten
        if (step >= 1 && h01(px, py, seed + 77) < 0.003) col = [110, 90, 150];
        data[o + 3] = 255;
      }
      data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2];
    }
  }
  return { x0: lo, w, h, data };
}

/**
 * Areal-Schleier in 4-px-Stufen (weich hochskaliert gezeichnet). `inside(cx, cy)` = Zelle gehört zum Areal,
 * `wall(cx, cy)` = Abstand (in Zellen) zu Außenwand/Felslinie. Gibt RGBA zurück, Zelle = `q` Pixel.
 */
export function paintVeil(cols: number, rows: number, q: number, tint: [number, number, number], seed: number,
  inside: (x: number, y: number) => boolean, wall: (x: number, y: number) => number): PixelArt {
  const w = cols * q, h = rows * q, data = new Uint8ClampedArray(w * h * 4);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = Math.floor(px / q), y = Math.floor(py / q);
    if (!inside(x, y)) continue;
    const u = (px + 0.5) / q, v = (py + 0.5) / q;
    // große Lichtflecken + kleine Wolken: nie zweimal gleich
    const n = 0.65 * vnoise(u / 7, v / 5, seed) + 0.35 * vnoise(u / 2.5, v / 2.5, seed + 9);
    const at = Math.max(0, 0.03 + 0.17 * Math.pow(n, 1.6));
    // Runde 22b: große Schatten-Wolken brechen das Wiederhol-Muster der Rückwand, Wand-Schatten mit ausgefranster Breite
    const sh = vnoise(u / 9, v / 7, seed + 17), shadow = sh > 0.55 ? Math.min(1, (sh - 0.55) / 0.25) * 0.38 : 0;
    const reach = 2 + 3.5 * vnoise(u / 3, v / 3, seed + 23);
    const dw = wall(u, v);
    const wd = dw < reach ? 0.42 * (1 - dw / reach) * (1 - dw / reach) : 0;
    const ad = wd + shadow - wd * shadow;
    const a = at + ad - at * ad;
    if (a <= 0.004) continue;
    const o = (py * w + px) * 4;
    for (let j = 0; j < 3; j++) data[o + j] = (tint[j] * at * (1 - ad) + 8 * ad) / a;
    data[o + 3] = Math.round(a * 255);
  }
  return { x0: 0, w, h, data };
}
