/**
 * Erdreich unter dem Dorf (Runde 47, nur Optik): ein durchgehendes Bild statt einzelner 16er-Kacheln.
 * Waagerecht umlaufend (Breite = Muster-Breite in rockPattern), unten franst die Erde in den Fels aus.
 * Rein und getestet: earthPixels() liefert die Pixel, gemalt wird in game.ts (rockPattern).
 */

/** So weit reicht die Erde mindestens/höchstens unter die Oberkante des Felds. */
export const EARTH_MIN = 11, EARTH_MAX = 19;

const hash = (a: number, b: number, s: number) => {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(s + 69069, 3266489917);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const hex = (s: string) => s.split(' ').map(c => parseInt(c, 16));
/** Farbleitern dunkel → hell: Mutterboden, Erde, Lehm. Die Tiefe dunkelt rockPattern danach noch ab. */
const SOIL = [
  hex('2b1c1e 412a26 56392e 6b4a39 836047'),
  hex('2e2022 45302c 5a4038 6d5044 826252'),
  hex('2c2230 40313f 54424f 675260 7c6672'),
];
const STONE = hex('241c30 453b58 655a78 877b98 aa9fb4');
const ROOT = hex('24140f 56361f 7d5330 a5744a');
const BONE = hex('2a2028 8a7a72 b8a894 dccfb4');
const GREEN = hex('1c3a34 2c5a44 41805a');

/** weiches, waagerecht umlaufendes Rauschen 0..1 (n Stützstellen je Umlauf) */
const wave = (x: number, w: number, n: number, s: number) => {
  const u = (x / w) * n, k = Math.floor(u), f = u - k, t = f * f * (3 - 2 * f);
  const at = (i: number) => hash(((i % n) + n) % n, 7, s);
  return at(k) + (at(k + 1) - at(k)) * t;
};

/** Kleine Funde in der Erde: Knochen, Schneckenhaus, Scherbe. Ziffern = Leiter BONE. */
const FINDS = [
  ['.33.....33.', '3323333332 2'.replace(' ', ''), '.2222222222', '.21.....21.'],
  ['..3332..', '.322222.', '.32332 2'.replace(' ', '1'), '.323122.', '.2322212', '..222211'],
  ['.3222.', '.2112.', '322221', '222221', '.2221.'],
];

/** Erdreich als 0xRRGGBB je Pixel, -1 = durchsichtig. w = Breite (läuft um), top = Höhe bis zur Feld-Oberkante. */
export function earthPixels(w: number, top: number, seed = 47): Int32Array {
  const h = top + EARTH_MAX, out = new Int32Array(w * h).fill(-1);
  const wrap = (x: number) => ((x % w) + w) % w;
  const set = (x: number, y: number, c: number) => { if (y >= 0 && y < h) { const i = y * w + wrap(x); if (out[i] >= 0) out[i] = c; } };
  // --- Schollen: verzogene Zellen, breiter als hoch; jede gehört ganz zu einer Schicht (keine gerade Grenze) ---
  const CW = 12, CH = 8, nx = Math.round(w / CW), cw = w / nx, ny = Math.ceil(h / CH) + 2;
  const px = new Float32Array(nx * ny), py = new Float32Array(nx * ny), lay = new Uint8Array(nx * ny), lift = new Int8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, r = hash(i, j, seed);
    px[k] = (i + 0.15 + 0.7 * r + (j % 2) * 0.5) * cw;
    py[k] = (j - 0.85 + 0.7 * hash(i, j, seed + 1)) * CH;
    const x = px[k], y = py[k] + (hash(i, j, seed + 2) - 0.5) * 5;
    lay[k] = y < 11 + wave(x, w, 7, seed + 3) * 9 ? 0 : y < 32 + wave(x, w, 5, seed + 4) * 16 ? 1 : 2;
    const q = hash(i, j, seed + 5);
    lift[k] = q < 0.2 ? -1 : q > 0.86 ? 1 : 0;
  }
  const bottom = (x: number) => top + EARTH_MIN + Math.round((EARTH_MAX - EARTH_MIN) * (0.65 * wave(x, w, 19, seed + 6) + 0.35 * wave(x, w, 61, seed + 7)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y >= bottom(x)) continue;
    const wx = x + (wave(x + y * 3, w, 48, seed + 8) - 0.5) * 5, wy = y + (wave(x * 1 + y * 5, w, 64, seed + 9) - 0.5) * 4;
    const ci = Math.floor(wx / cw), cj = Math.floor(wy / CH) + 1;
    let d1 = 1e9, d2 = 1e9, a = 0, ax = 0, ay = 0;
    for (let j = Math.max(0, cj - 1); j <= Math.min(ny - 1, cj + 2); j++) for (let i = ci - 2; i <= ci + 1; i++) {
      const im = ((i % nx) + nx) % nx, k = j * nx + im;
      const dx = wx - (px[k] + (i - im) * cw), dy = (wy - py[k]) * 1.5, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; a = k; ax = dx; ay = dy; } else if (d < d2) d2 = d;
    }
    // Licht von oben links, zarte Fuge, Krumen
    const gap = d2 - d1, n = hash(x, y, seed + 10), light = -(ax * 0.5 + ay) / (d1 + 2.5);
    let lv = 2 + lift[a];
    if (gap < 3.2) lv += light > 0.35 ? 1 : light < -0.3 ? -1 : 0;
    if (gap < 1.1 && light < 0.2) lv = Math.min(lv, 1) - (hash(a, 3, seed) < 0.45 ? 1 : 0);
    if (n < 0.05) lv--; else if (n > 0.965) lv++;
    out[y * w + x] = SOIL[lay[a]][Math.max(0, Math.min(4, lv))];
  }
  // --- Steine: in Grüppchen, nach unten mehr und größer ---
  const stone = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = -Math.ceil(ry) - 1; y <= ry + 1; y++) for (let x = -Math.ceil(rx) - 1; x <= rx + 1; x++) {
      const q = (x / rx) ** 2 + (y / ry) ** 2, rim = (x / (rx + 1)) ** 2 + (y / (ry + 1)) ** 2;
      if (rim > 1.02) continue;
      const l = -(x / rx) * 0.5 - (y / ry) * 0.85, lv = q > 1.02 ? 0 : l > 0.62 ? 4 : l > 0.1 ? 3 : l > -0.5 ? 2 : 1;
      set(Math.round(cx) + x, Math.round(cy) + y, STONE[lv]);
    }
  };
  for (let g = 0; g < w / 21; g++) {
    const gx = (g + hash(g, 1, seed + 20)) * 21, u = hash(g, 2, seed + 20), gy = 9 + (1 - u * u) * (top + EARTH_MIN - 15);
    const m = 1 + Math.floor(hash(g, 3, seed + 20) * 4), big = gy > top * 0.55 ? 1 : 0;
    for (let i = 0; i < m; i++) {
      const r = 1.3 + hash(g, i + 10, seed + 21) * (1.4 + big * 1.6) * (i ? 0.7 : 1);
      stone(gx + (hash(g, i, seed + 22) - 0.5) * 17, Math.min(top + EARTH_MIN - 5, gy + (hash(g, i, seed + 23) - 0.5) * 8), r * 1.35, r);
    }
  }
  // --- Wurzeln: dick am Boden, werden dünner und verzweigen sich ---
  const root = (x0: number, y0: number, len: number, dir: number, thick: number, s: number) => {
    let x = x0, y = y0;
    for (let k = 0; k < len; k++) {
      const t = 1 - k / len, wide = thick * t > 1.1 ? 2 : 1;
      const xi = Math.round(x), yi = Math.round(y);
      set(xi + wide, yi, ROOT[0]);
      for (let q = 0; q < wide; q++) set(xi + q, yi, ROOT[q === 0 && t > 0.35 ? 3 : t > 0.35 ? 2 : 1]);
      if (k > 3 && hash(k, s, seed + 30) < 0.12 && len > 9) root(x, y, len * t * 0.6, hash(k, s, seed + 31) < 0.5 ? -0.8 : 0.8, 1, s * 7 + k);
      x += dir * 0.6 + (hash(k >> 1, s, seed + 32) - 0.5) * 1.5;
      y += 1 - Math.min(0.55, Math.abs(dir) * 0.5);
    }
  };
  for (let g = 0; g < w / 30; g++) if (hash(g, 5, seed + 33) < 0.8) {
    const x = (g + hash(g, 6, seed + 33)) * 30;
    root(x, 1, 12 + hash(g, 7, seed + 33) * 24, (hash(g, 8, seed + 33) - 0.5) * 1.1, 1 + hash(g, 9, seed + 33) * 1.8, g + 1);
  }
  // --- selten ein Fund ---
  FINDS.forEach((rows, n) => {
    const fx = Math.round(((n + 0.2 + 0.6 * hash(n, 1, seed + 40)) / FINDS.length) * w), fy = Math.round(20 + hash(n, 2, seed + 40) * (top - 32));
    const at = (x: number, y: number) => { const c = rows[y]?.[x]; return c && c !== '.' ? Number(c) : 0; };
    for (let y = -1; y <= rows.length; y++) for (let x = -1; x <= 11; x++) {
      const v = at(x, y);
      if (v) set(fx + x, fy + y, BONE[v]);
      else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) set(fx + x, fy + y, BONE[0]);
    }
  });
  // --- Grasnarbe: Büschel hängen über die Kante ---
  for (let x = 0; x < w; x++) {
    const d = 2 + Math.floor(wave(x, w, 40, seed + 50) * 2.4 + hash(x, 1, seed + 51) * 1.6);
    for (let y = 0; y < d; y++) set(x, y, GREEN[y === d - 1 ? 0 : hash(x, y, seed + 52) < 0.35 ? 2 : 1]);
    set(x, d, SOIL[0][0]);
  }
  return out;
}

let memo: { key: string; cv: HTMLCanvasElement } | null = null;
/** Fertiges Erdreich-Bild (einmal gemalt). */
export function earthCanvas(w: number, top: number): HTMLCanvasElement {
  const key = `${w}|${top}`;
  if (memo?.key === key) return memo.cv;
  const p = earthPixels(w, top), cv = document.createElement('canvas');
  cv.width = w; cv.height = p.length / w;
  const c = cv.getContext('2d')!, im = c.createImageData(w, cv.height);
  for (let i = 0; i < p.length; i++) if (p[i] >= 0) { im.data[i * 4] = p[i] >> 16; im.data[i * 4 + 1] = (p[i] >> 8) & 255; im.data[i * 4 + 2] = p[i] & 255; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
  memo = { key, cv };
  return cv;
}
