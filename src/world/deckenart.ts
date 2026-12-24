// Schlanke Fassung: Gestein der Steindecken als EIN zusammenhängendes Pixelbild (rein, ohne Leinwand, Test tests/deckenart.test.ts).
// Wucht = große Steinplatten mit Sprüngen, Knall = Kieselbeton mit Pulvernestern, Klang = Schiefer mit Kristallgruppen.
import type { Tag } from '../data/schlank';
import { runAll, type Job } from './slicejob';

/** Farbleiter je Sorte: 0 = Fuge … 6 = Lichtkante, dann Akzente (7 dunkel, 8 mittel, 9 hell) */
export const DECKEN_PAL: Record<Tag, string[]> = {
  wucht: ['#17101f', '#30263c', '#443850', '#574a60', '#6d5e6e', '#87767c', '#ab967f', '#1e1526', '#8a7258', '#c4a67c'],
  knall: ['#190d14', '#321b22', '#472629', '#5e3430', '#784638', '#945c44', '#b87a54', '#120a10', '#b8502c', '#f09a48'],
  klang: ['#0e1224', '#1a2440', '#243353', '#304466', '#3f5a7c', '#547694', '#7ea6b8', '#234a78', '#4a94c0', '#a8e4f0'],
};

const hs = (a: number, b: number, s: number) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const cl = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

/** Stufe je Pixel (0–9), Breite w, Höhe h, feste Saat. */
export const deckenPixel = (tag: Tag, w: number, h: number, seed: number): Uint8Array => runAll(deckenPixelJob(tag, w, h, seed));

/** Dasselbe in Häppchen (`yield` = hier darf unterbrochen werden): am Stück hielt eine breite Decke das Bild 50 bis 100 ms an. */
export function* deckenPixelJob(tag: Tag, w: number, h: number, seed: number): Job<Uint8Array> {
  const out = new Uint8Array(w * h);
  const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = v; };
  const get = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h ? out[y * w + x] : 0;
  if (tag === 'wucht') {
    // Gebrochener Fels: große, kantige, liegende Brocken (nächster Kern im verzogenen Raster), Licht oben links, Sprünge quer durch
    const RX = 27, RY = 13;
    // Kerne einmal ausrechnen statt 25-mal je Pixel (mit Rand, weil die Lage verzogen wird)
    const KX = -4, KY = -4, kw = Math.ceil(w / RX) + 9, kh = Math.ceil(h / RY) + 9, kern = new Float64Array(kw * kh * 2);
    for (let b = 0; b < kh; b++) for (let a = 0; a < kw; a++) {
      const gx = a + KX, gy = b + KY, p = (b * kw + a) * 2;
      kern[p] = (gx + 0.15 + hs(gx, gy, seed) * 0.7 + (gy & 1) * 0.5) * RX; kern[p + 1] = (gy + 0.15 + hs(gx, gy, seed + 1) * 0.7) * RY;
    }
    for (let y = 0; y < h; y++, yield) for (let x = 0; x < w; x++) {
      let d1 = 1e9, d2 = 1e9, ax = 0, ay = 0, bx = 0, by = 0, id = 0;
      const wx = x + Math.sin(y * 0.9 + seed) * 0.8, wy = y + Math.sin(x * 0.35 + seed) * 0.9, gx0 = Math.floor(wx / RX), gy0 = Math.floor(wy / RY);
      for (let gy = gy0 - 2; gy <= gy0 + 2; gy++) for (let gx = gx0 - 2; gx <= gx0 + 2; gx++) {
        const p = ((gy - KY) * kw + gx - KX) * 2, kx = kern[p], ky = kern[p + 1], u = (wx - kx) / 1.9, v = wy - ky, d = u * u + v * v;
        if (d < d1) { d2 = d1; bx = ax; by = ay; d1 = d; ax = kx; ay = ky; id = gx * 31 + gy * 977; } else if (d < d2) { d2 = d; bx = kx; by = ky; }
      }
      // Abstand zur Bruchkante und ihre Richtung (zum Nachbar-Brocken)
      const nx = (bx - ax) / 3.61, ny = by - ay, len = Math.hypot(nx, ny) || 1, rand = (d2 - d1) / (2 * len) , li = -(nx * 1.6 + ny) / len;
      const r = hs(x, y, seed + 11), base = 2 + Math.floor(hs(id, 3, seed) * 2.5);
      let v = base + (r > 0.94 ? 1 : r < 0.08 ? -1 : 0) + (hs(x >> 2, y >> 1, seed + 12) > 0.82 ? 1 : 0);
      if (rand < 0.6) v = 0; else if (rand < 1.8) v = base + (li > 0.25 ? 2 : li < -0.25 ? -1 : 0); else if (rand < 3 && r > 0.45) v = base + (li > 0.25 ? 1 : li < -0.25 ? -1 : 0);
      out[y * w + x] = cl(v, 0, 6);
    }
    for (let k = 0; k * 34 < w; k++) {
      if (hs(k, 20, seed) > 0.7) continue;
      let cx = k * 34 + Math.floor(hs(k, 21, seed) * 28);
      const oben = Math.floor(hs(k, 22, seed) * h * 0.4), len = 7 + Math.floor(hs(k, 23, seed) * h * 0.6), ri = hs(k, 24, seed) > 0.5 ? 1 : -1;
      for (let j = 0; j < len; j++) {
        set(cx, oben + j, 7); const n = get(cx + 1, oben + j); if (n > 0 && n < 6) set(cx + 1, oben + j, n + 1);
        if (hs(cx, j, seed + 25) > 0.5) { cx += hs(j, k, seed + 26) > 0.2 ? ri : -ri; set(cx, oben + j, 7); }
        if (j === (len >> 1)) for (let q = 1; q < 5; q++) set(cx - ri * q, oben + j + (q >> 1), 7);
      }
    }
  } else if (tag === 'knall') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = hs(x, y, seed); out[y * w + x] = r > 0.86 ? 2 : r < 0.2 ? 0 : 1; }
    // Kiesel dicht gepackt: groß zuerst, dann klein in die Lücken
    const da: [number, number, number, number][] = [];
    for (let k = 0; k < w * h / 14; k++) {
      if ((k & 63) === 63) yield;
      const gross = k < w * h / 60, rx = gross ? 5 + hs(k, 1, seed) * 5 : 2 + hs(k, 1, seed) * 2, ry = rx * (0.62 + hs(k, 2, seed) * 0.25);
      const cx = hs(k, 3, seed) * w, cy = ry * 0.6 + 1 + hs(k, 4, seed) * (h - ry * 1.2 - 2);
      if (da.some(([a, b, c, d]) => Math.abs(cx - a) < rx + c && Math.abs(cy - b) < ry + d && ((cx - a) / (rx + c + 0.6)) ** 2 + ((cy - b) / (ry + d + 0.6)) ** 2 < 1)) continue;
      da.push([cx, cy, rx, ry]);
      const nest = gross && hs(k, 5, seed) < 0.2, base = 3 + Math.floor(hs(k, 6, seed) * 2);
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d = u * u + v * v;
        if (d > 1) continue;
        if (nest) { // Pulvernest: schwarze Mulde, unten ein paar glimmende Körner
          const r = hs(x, y, seed + 31);
          set(x, y, d > 0.72 ? (v > 0.2 ? 4 : 0) : v > -0.1 && r > 0.9 ? 9 : v > -0.4 && r > 0.72 ? 8 : 7);
          continue;
        }
        const li = -u * 0.55 - v * 0.8, r = hs(x, y, seed + 32);
        set(x, y, d > 0.8 && li < -0.35 ? 1 : cl(Math.round(base + li * 2.1 + (r > 0.9 ? 1 : r < 0.12 ? -1 : 0)), 1, 6));
      }
    }
  } else {
    // Schiefer: dünne, schräge, wellige Lagen
    for (let y = 0; y < h; y++, yield) for (let x = 0; x < w; x++) {
      const s = y + Math.sin(x / 19 + seed) * 2.4 + Math.sin(x / 7.3 + seed * 2) * 0.8 + x * 0.09;
      const lage = Math.floor(s / 4.6), t = s / 4.6 - lage, r = hs(x, y, seed), b = hs(lage, x >> 5, seed + 41);
      let v = 2 + Math.floor(b * 2.4);
      if (t < 0.22) v += 2; else if (t > 0.8) v = 0;
      if (t > 0.3 && t < 0.7 && hs(x >> 2, lage, seed + 42) > 0.84) v += 1;
      if (r > 0.95) v += 1; else if (r < 0.07) v -= 1;
      out[y * w + x] = cl(v, 0, 6);
    }
    // Kristallgruppen: drei bis fünf Spitzen aus einer dunklen Mulde
    for (let gx = 0, n = 0; gx < w; gx += 34, n++) {
      if (hs(n, 1, seed + 50) < 0.25) continue;
      const gr = 0.6 + hs(n, 9, seed + 50) * 0.75, cx = gx + 5 + Math.floor(hs(n, 2, seed + 50) * 24), oben = hs(n, 3, seed + 50) > 0.6, cy = oben ? 3 : h - 4 - Math.floor(hs(n, 4, seed + 50) * 5), ri = oben ? 1 : -1;
      for (let y = -3; y <= 3; y++) for (let x = -9; x <= 9; x++) if ((x / 9) ** 2 + (y / 3.2) ** 2 <= 1) set(cx + x, cy + y, 0);
      for (let k = 0; k < 5; k++) {
        const ox = Math.round([0, -4, 4, -7, 7][k] * (0.6 + gr * 0.4)), hh = Math.round([13, 9, 8, 5, 5][k] * (0.75 + hs(n * 9 + k, 5, seed) * 0.4) * gr), nei = [0, -0.25, 0.25, -0.5, 0.5][k], br = k < 3 ? 2 : 1;
        for (let j = -1; j <= hh; j++) {
          const mx = cx + ox + Math.round(nei * j), hb = j > hh - br - 1 ? Math.max(0, hh - j) : br;
          for (let i = -hb - 1; i <= hb + 1; i++) {
            const y = cy + ri * j;
            if (y < 1 || y >= h - 1) continue;
            set(mx + i, y, Math.abs(i) === hb + 1 || j === hh ? 0 : i < 0 ? 9 : i === 0 ? 8 : 7);
          }
        }
      }
    }
  }
  // Ober- und Unterkante der ganzen Schicht: dunkler Rand, Lichtkante oben, Schatten unten
  for (let x = 0; x < w; x++) {
    out[x] = 0;
    if (get(x, 1) < 7) out[w + x] = hs(x >> 1, 7, seed) > 0.14 ? 6 : 4;
    if (get(x, 2) < 6 && hs(x, 8, seed) > 0.45) out[2 * w + x] = 5;
    for (let k = 1; k <= 3; k++) { const p = (h - k) * w + x; if (k === 1) out[p] = 0; else if (out[p] < 7) out[p] = cl(out[p] - 1, 0, 2); }
  }
  return out;
}
