// Weiche Krümel (Runde 29b, Test auf Wunsch der Person: Krümel mit noch mehr Stilbruch ausprobieren,
// der jetzige Stand bleibt Standard). Nur Optik, im Spiel gerechnet (keine extra Bilder im Download):
// jedes Krümel-Sheet (schon rund, res 2) wird noch einmal mit Scale2x vergrößert (res 4, glattere Kanten),
// bekommt weiches Volumen (Licht oben links, Schatten unten rechts aus der weichgezeichneten Silhouette)
// und eine zart auslaufende Außenkante. Gezeichnet wird geglättet (`smoothDraw`), nicht pixelgenau. Schalter `kb-kruemel-weich` in den Einstellungen (Grafik).

import { sheets, type Sheet } from './assets';

const KEY = 'kb-kruemel-weich';
const DARK = 52;           // Helligkeit, ab der ein Pixel als Umriss gilt (wie im Rund-Schritt)
const SHADE = 0.28;        // Schatten unten rechts
const LIGHT = 0.22;        // Licht oben links (Richtung warmes Creme)
const LIGHT_COL = [255, 240, 214];
const BLUR = 3;            // Weichheit des Volumens in Bild-Pixeln (bei res 4)
const EDGE = 0.55;         // Deckkraft der weichen Außenkante

let on = false;
try { on = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'; } catch { /* egal */ }
const originals = new Map<string, Sheet>();

export function softKruemelOn(): boolean { return on; }

export function wantsSoft(name: string): boolean {
  return name.startsWith('krumel') || name === 'ktool' || name === 'kwings';
}

/** Schalter: wirkt sofort auf alle geladenen Krümel-Sheets. */
export function setSoftKruemel(v: boolean): void {
  on = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* egal */ }
  if (v) { for (const name of Object.keys(sheets)) softenSheet(name); }
  else { for (const [name, sh] of originals) sheets[name] = sh; originals.clear(); }
}

/** Ersetzt ein geladenes Krümel-Sheet durch die weiche Fassung (wenn der Schalter an ist). */
export function softenSheet(name: string): void {
  if (!on || !wantsSoft(name) || originals.has(name)) return;
  const sh = sheets[name];
  if (!sh || !sh.custom || (sh.res ?? 1) !== 2 || typeof document === 'undefined') return;
  const img = soften(sh.img);
  if (!img) return;
  originals.set(name, sh);
  sheets[name] = { ...sh, img, res: 4, smoothDraw: true };
}

function soften(src: CanvasImageSource): HTMLCanvasElement | null {
  const w = (src as HTMLCanvasElement).width, h = (src as HTMLCanvasElement).height;
  if (!w || !h) return null;
  const c0 = document.createElement('canvas');
  c0.width = w; c0.height = h;
  const x0 = c0.getContext('2d')!;
  x0.drawImage(src, 0, 0);
  const a = x0.getImageData(0, 0, w, h).data;
  const W = w * 2, H = h * 2;
  const big = scale2x(a, w, h);

  // Silhouette und zwei versetzte, weichgezeichnete Fassungen für Licht/Schatten
  const sil = document.createElement('canvas');
  sil.width = W; sil.height = H;
  const sx = sil.getContext('2d')!;
  const sd = sx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const o = i * 4; sd.data[o] = sd.data[o + 1] = sd.data[o + 2] = 255; sd.data[o + 3] = big[o + 3] ? 255 : 0; }
  sx.putImageData(sd, 0, 0);
  const blurred = (dx: number, dy: number, r: number): Uint8ClampedArray => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.filter = `blur(${r}px)`;
    x.drawImage(sil, dx, dy);
    return x.getImageData(0, 0, W, H).data;
  };
  const b0 = blurred(0, 0, BLUR), bDn = blurred(BLUR, BLUR, BLUR), bUp = blurred(-BLUR, -BLUR, BLUR), soft = blurred(0, 0, 0.7);

  const out = sx.createImageData(W, H);
  const d = out.data;
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    const al = big[o + 3];
    if (!al) { d[o + 3] = Math.round(soft[o + 3] * EDGE); d[o] = 18; d[o + 1] = 12; d[o + 2] = 28; continue; }
    let r = big[o], g = big[o + 1], b = big[o + 2];
    if (0.3 * r + 0.59 * g + 0.11 * b >= DARK) {
      const blur = b0[o + 3] / 255;
      const light = Math.max(0, blur - bDn[o + 3] / 255), dark = Math.max(0, blur - bUp[o + 3] / 255);
      const k = 1 - SHADE * dark;
      r = r * k + (LIGHT_COL[0] - r) * LIGHT * light;
      g = g * k + (LIGHT_COL[1] - g) * LIGHT * light;
      b = b * k + (LIGHT_COL[2] - b) * LIGHT * light;
    }
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = al;
  }
  sx.putImageData(out, 0, 0);
  return sil;
}

/** Scale2x/EPX: Farben exakt verglichen, durchsichtig zählt als eine Farbe. */
function scale2x(a: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const key = new Uint32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    key[i] = a[o + 3] ? ((a[o] << 24) | (a[o + 1] << 16) | (a[o + 2] << 8) | a[o + 3]) >>> 0 : 0;
  }
  const W = w * 2, out = new Uint8ClampedArray(W * h * 2 * 4);
  const k = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : key[y * w + x];
  const put = (X: number, Y: number, sx: number, sy: number) => {
    const s = (sy * w + sx) * 4, t = (Y * W + X) * 4;
    if (!a[s + 3]) return;
    out[t] = a[s]; out[t + 1] = a[s + 1]; out[t + 2] = a[s + 2]; out[t + 3] = a[s + 3];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const A = k(x, y - 1), B = k(x + 1, y), C = k(x - 1, y), D = k(x, y + 1);
    const X = x * 2, Y = y * 2;
    if (C === A && C !== D && A !== B) put(X, Y, x, y - 1); else put(X, Y, x, y);
    if (A === B && A !== C && B !== D) put(X + 1, Y, x + 1, y); else put(X + 1, Y, x, y);
    if (D === C && D !== B && C !== A) put(X, Y + 1, x - 1, y); else put(X, Y + 1, x, y);
    if (B === D && B !== A && D !== C) put(X + 1, Y + 1, x, y + 1); else put(X + 1, Y + 1, x, y);
  }
  return out;
}
