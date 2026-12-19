// Runde 29: Gebäude im Dorf leuchten mehr (nur Optik, Wunsch der Person: Gebäude zu sehr im Hintergrund).
// Die warmen Fenster-Pixel der Gebäude-Sprites werden einmal gesucht (rein: findWarm/clusters, Test tests/gebaeudelicht.test.ts);
// abends glühen sie sanft nach (additiv, kein Blinken) und werfen einen weichen Schein, am Schild hängt ein Laternchen.
import { sheets } from '../assets';

/** Ist ein Pixel ein warmes, helles Fenster/Licht? (Gelb bis Orange, deckend) */
export function isWarm(r: number, g: number, b: number, a: number): boolean {
  return a > 200 && r >= 215 && g >= 150 && b <= 150 && r - b >= 90;
}

/** Warme Pixel eines Bildes (RGBA, w×h) als Liste [x, y]. */
export function findWarm(data: ArrayLike<number>, w: number, h: number): [number, number][] {
  const out: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (isWarm(data[i], data[i + 1], data[i + 2], data[i + 3])) out.push([x, y]);
  }
  return out;
}

/** Fasst benachbarte Pixel (8er-Nachbarschaft) zu Lichtern zusammen: Mitte x/y und Anzahl. Kleine Krümel (< min) fallen weg. */
export function clusters(px: [number, number][], min = 2): [number, number, number][] {
  const key = (x: number, y: number) => x * 4096 + y;
  const left = new Set(px.map(([x, y]) => key(x, y)));
  const out: [number, number, number][] = [];
  for (const [sx, sy] of px) {
    if (!left.has(key(sx, sy))) continue;
    left.delete(key(sx, sy));
    const st = [[sx, sy]];
    let n = 0, mx = 0, my = 0;
    while (st.length) {
      const [x, y] = st.pop()!;
      n++; mx += x; my += y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const k = key(x + dx, y + dy);
        if (left.has(k)) { left.delete(k); st.push([x + dx, y + dy]); }
      }
    }
    if (n >= min) out.push([mx / n, my / n, n]);
  }
  return out;
}

/** Abendlicht 0..1 aus dem Tageslicht: ab der Dämmerung, nachts voll; am Tag ein Hauch, damit die Gebäude nicht verschwinden. */
export function windowGlow(day: number): number {
  const n = Math.max(0, Math.min(1, (0.85 - day) / 0.6));
  return 0.12 + 0.88 * n * n * (3 - 2 * n);
}

export interface BldLight {
  /** Bild nur aus den warmen Pixeln (Frame-Größe), zum additiven Nachglühen */
  mask: HTMLCanvasElement;
  /** Lichter relativ zur Frame-Mitte: dx, dy, Anzahl Pixel */
  spots: [number, number, number][];
  fw: number; fh: number;
}

const cache = new Map<string, BldLight | null>();

/** Fenster-Licht eines Sheets/Anim (erstes Bild), einmal berechnet. null ohne Grafik oder ohne warme Pixel. */
export function bldLight(sheet: string, anim: string): BldLight | null {
  const k = sheet + '|' + anim;
  if (cache.has(k)) return cache.get(k)!;
  let res: BldLight | null = null;
  const sh = sheets[sheet], a = sh?.animations[anim];
  if (sh && a && typeof document !== 'undefined') {
    try {
      const r = sh.res ?? 1, fw = sh.frameW, fh = sh.frameH, fi = a.frames[0];
      const c = document.createElement('canvas');
      c.width = fw; c.height = fh;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.imageSmoothingEnabled = false;
      x.drawImage(sh.img, (fi % sh.cols) * fw * r, Math.floor(fi / sh.cols) * fh * r, fw * r, fh * r, 0, 0, fw, fh);
      const img = x.getImageData(0, 0, fw, fh);
      const px = findWarm(img.data, fw, fh);
      if (px.length) {
        const m = document.createElement('canvas');
        m.width = fw; m.height = fh;
        const mx = m.getContext('2d')!;
        const out = mx.createImageData(fw, fh);
        for (const [px0, py0] of px) {
          const i = (py0 * fw + px0) * 4;
          out.data[i] = 255; out.data[i + 1] = 196; out.data[i + 2] = 110; out.data[i + 3] = 255;
        }
        mx.putImageData(out, 0, 0);
        res = { mask: m, spots: clusters(px).map(([cx, cy, n]) => [cx + 0.5 - fw / 2, cy + 0.5 - fh / 2, n]), fw, fh };
      }
    } catch { res = null; }
  }
  cache.set(k, res);
  return res;
}
