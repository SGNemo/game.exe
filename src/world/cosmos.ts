// Runde 12: Sternenhimmel über dem Dorf. Über dem Tag/Nacht-Himmel (sky.ts) wird es dunkel: Sterne, Nebel,
// Planeten und die Sternenbilder aus data/cosmos.ts. Volle Sternenbilder lassen mehr im All erscheinen
// (Monde, Galaxie, Komet, Krümel-Astronaut ...). Regeln und Zahlen: data/cosmos.ts, Fenster: ui/cosmos.ts.
import { drawSprite, hasAnim } from '../assets';
import {
  AUTO_PLACE, completedCount, CONSTELLATIONS, earnStars, isComplete, litIn, nextSlot, nightPick, placeStar, type StarGain, WISHSTAR_CLICK, WISHSTAR_IDLE,
} from '../data/cosmos';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { outlined } from './label';
import { dayPhase, daylight, starsOut } from './sky';
import { runAll, sliceValue, type Job } from './slicejob';

/** Oberkante des Tag/Nacht-Verlaufs (wie SKY_H in sky.ts): darüber beginnt das All. */
export const SPACE_Y = GROUND_Y - 300;
/** So hoch reicht das All über SPACE_Y (Welt-Pixel). */
export const COSMOS_H = 600;
/** Raster-Einheit der Sternenbilder in Welt-Pixeln. */
const U = 10;
/** Lage der Sternenbilder: Abstand zur Mitte (x) und Höhe über SPACE_Y (y). Zickzack in zwei Reihen. */
const SPOTS: [number, number][] = [[-420, 150], [-160, 215], [100, 160], [360, 225], [-320, 385], [-50, 445], [210, 390], [470, 455]];
const SPACE = [9, 5, 22];
/** Breite des Nebel-Bilds (wiederholt sich nach rechts) */
const NEB_W = 1500;
/** Deckkraft je Bild beim Einblenden (gut eine Sekunde bei 60 Bildern). */
const FADE_STEP = 0.015;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;

// ---------------- Wertrauschen für Nebel ----------------
/**
 * Eckwerte des Rauschens je Saat (Runde 50): ein Nebel-Bild fragt Millionen Mal dieselben paar tausend Ecken ab,
 * nachschlagen statt neu rechnen. Gilt für Ecken von -32 bis 95, Rest wird gerechnet. Nach dem Malen geleert.
 */
const CORNERS = new Map<number, Float64Array>();
let cornerSeed = NaN, cornerTab: Float64Array;
function corner(a: number, b: number, seed: number) {
  if (a < -32 || a > 95 || b < -32 || b > 95) return hash(a * 57.3 + b * 131.7 + seed * 17.1);
  if (seed !== cornerSeed) {
    let t = CORNERS.get(seed);
    if (!t) CORNERS.set(seed, t = new Float64Array(128 * 128).fill(-1));
    cornerSeed = seed; cornerTab = t;
  }
  const k = (b + 32) * 128 + a + 32, v = cornerTab[k];
  return v >= 0 ? v : (cornerTab[k] = hash(a * 57.3 + b * 131.7 + seed * 17.1));
}
function dropCorners() { CORNERS.clear(); cornerSeed = NaN; }
function vnoise(x: number, y: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const p = corner(ix, iy, seed), q = corner(ix, iy + 1, seed);
  const a = p + (corner(ix + 1, iy, seed) - p) * sx;
  const b = q + (corner(ix + 1, iy + 1, seed) - q) * sx;
  return a + (b - a) * sy;
}
const fbm = (x: number, y: number, seed: number) => vnoise(x, y, seed) * 0.55 + vnoise(x * 2.1, y * 2.1, seed + 3) * 0.3 + vnoise(x * 4.3, y * 4.3, seed + 7) * 0.15;

/**
 * Nebel-Bild (gekachelt nach rechts), Runde 31 neu gemalt (Bewertung: grobes Punktraster, wirkte leer):
 * 1 Welt-Pixel je Pixel, weiche verwirbelte Wolken mit Staubbahnen, Farbe in Stufen von dunklem Rand zu hellerem
 * Kern (Pixel-Art-Stufen statt Halbton-Raster, Raster nur fein an den Stufenkanten), dazu fest eingemalte feine
 * Sterne mit einem schrägen Milchstraßen-Band und kleinen Sternhaufen. Einmal gemalt, danach nur ein Bild.
 */
export function makeNebula(w: number, h: number, extra: boolean): HTMLCanvasElement { return runAll(nebulaJob(w, h, extra)); }
/** Dasselbe in Häppchen (Runde 50: am Stück hielt es das Spiel beim Start über eine Sekunde an). */
function* nebulaJob(w: number, h: number, extra: boolean): Job<HTMLCanvasElement> {
  const [c, x] = canvas(w, h);
  const img = x.createImageData(w, h), d = img.data;
  const { dens, cw, ch } = yield* nebulaField(w, h, extra);
  for (let j = 0; j < h; j++) { yield; for (let i = 0; i < w; i++) {
    // Dichte weich aus dem halben Raster, dann in Stufen (feines Raster nur an den Stufenkanten)
    const fx = Math.min(cw - 1.001, i / 2), fy = Math.min(ch - 1.001, j / 2);
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    let best = -1, a = 0;
    for (let L = 0; L < NEB_LAYERS.length; L++) {
      const f = dens[L];
      if (!f) continue;
      const k = iy * cw + ix;
      const v = (f[k] * (1 - ax) + f[k + 1] * ax) * (1 - ay) + (f[k + cw] * (1 - ax) + f[k + cw + 1] * ax) * ay;
      if (v > a) { a = v; best = L; }
    }
    if (best < 0) continue;
    const lv = Math.floor(a * NEB_STEPS + (dith(i, j) - 0.5) * 0.3);
    if (lv <= 0) continue;
    const ramp = NEB_LAYERS[best].ramp, col = ramp[Math.min(ramp.length - 1, lv - 1)];
    const o = (j * w + i) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = NEB_ALPHA[Math.min(NEB_ALPHA.length - 1, lv)];
  } }
  yield* bakeStars(d, w, h, dens, cw);
  yield;
  x.putImageData(img, 0, 0);
  dropCorners();
  return c;
}

/** Nebel-Schichten: Farbleiter vom Rand zum Kern (gemütlich gedämpft, kein Weiß). */
const NEB_LAYERS: { ramp: number[][]; seed: number }[] = [
  { seed: 1, ramp: [[74, 40, 120], [104, 52, 150], [146, 70, 172], [190, 96, 186], [224, 136, 196]] }, // Lila-Rosa
  { seed: 12, ramp: [[30, 60, 110], [38, 92, 140], [56, 128, 164], [90, 168, 186], [140, 200, 206]] }, // Blaugrün
  { seed: 23, ramp: [[110, 70, 60], [150, 96, 70], [196, 132, 84], [230, 172, 110], [250, 206, 150]] }, // Gold (ab 7 Sternenbildern)
];
const NEB_STEPS = 5;
const NEB_ALPHA = [0, 44, 68, 92, 114, 134];

/** Dichte je Schicht auf halbem Raster (nahtlos nach rechts), 0..1. Rein bis auf das Rauschen. */
function* nebulaField(w: number, h: number, extra: boolean) {
  const cw = Math.ceil(w / 2) + 1, ch = Math.ceil(h / 2) + 1;
  const dens: (Float32Array | null)[] = [];
  const wrap = (u: number, v: number, sd: number, f: (x: number, y: number, s: number) => number, sx: number, sy: number) =>
    f(u * sx, v * sy, sd) * (1 - u) + f((u - 1) * sx, v * sy, sd) * u;
  const fbm4 = (x: number, y: number, sd: number) => fbm(x, y, sd) * 0.85 + vnoise(x * 9.1, y * 9.1, sd + 13) * 0.15;
  for (let L = 0; L < NEB_LAYERS.length; L++) {
    if (L === 2 && !extra) { dens.push(null); continue; }
    const f = new Float32Array(cw * ch), sd = NEB_LAYERS[L].seed;
    for (let j = 0; j < ch; j++) { yield; for (let i = 0; i < cw; i++) {
      const u = Math.min(1, (i * 2) / w), v = (j * 2) / h;
      // verwirbelt: Lage leicht verschoben, damit Fäden und Bögen entstehen statt runder Flecken
      const wx = (wrap(u, v, sd + 40, fbm, 3, 2) - 0.5) * 0.12, wy = (wrap(u, v, sd + 50, fbm, 3, 2) - 0.5) * 0.18;
      const uu = Math.min(1, Math.max(0, u + wx)), vv = v + wy;
      const n = wrap(uu, vv, sd, fbm4, 5, 2.6);
      const lane = wrap(uu, vv, sd + 70, fbm, 11, 6); // dunkle Staubbahnen
      const fade = Math.min(1, v * 4) * Math.min(1, (1 - v) * 2.4);
      const body = (n - (L === 0 ? 0.43 : 0.5)) * (L === 0 ? 2.5 : 2.3);
      f[j * cw + i] = Math.max(0, Math.min(1, body * fade - Math.max(0, lane - 0.6) * 1.6));
    } }
    dens.push(f);
  }
  return { dens, cw, ch };
}

/** Feine Sterne fest ins Nebel-Bild: Grundschicht, schräges Milchstraßen-Band, Haufen; im Nebel etwas mehr. */
function* bakeStars(d: Uint8ClampedArray, w: number, h: number, dens: (Float32Array | null)[], cw: number) {
  const put = (i: number, j: number, col: number[], a: number) => {
    if (i < 0 || j < 0 || i >= w || j >= h) return;
    const o = (j * w + i) * 4, oa = d[o + 3] / 255, na = a + oa * (1 - a);
    for (let q = 0; q < 3; q++) d[o + q] = Math.round((col[q] * a + d[o + q] * oa * (1 - a)) / Math.max(0.001, na));
    d[o + 3] = Math.round(na * 255);
  };
  const COLS = [[220, 214, 255], [255, 226, 240], [196, 228, 255], [255, 236, 196]];
  const at = (i: number, j: number) => { const f = dens[0]; return f ? f[Math.floor(j / 2) * cw + Math.floor(i / 2)] : 0; };
  const n = Math.round((w * h) / 210);
  for (let s = 0; s < n; s++) {
    if (s % 400 === 0) yield;
    const i = Math.floor(hash(s * 3.1 + 5) * w), j = Math.floor(hash(s * 7.7 + 9) * h);
    const v = j / h, fade = Math.min(1, v * 4) * Math.min(1, (1 - v) * 3);
    // Milchstraße: Band als sanfte Welle durchs Bild (nahtlos nach rechts, weil periodisch über die Breite)
    const bandY = h * (0.52 + 0.24 * Math.cos((i / w) * Math.PI * 2));
    const band = Math.exp(-(((j - bandY) / (h * 0.11)) ** 2));
    const keep = 0.32 + 0.68 * band + at(i, j) * 0.5;
    if (hash(s * 1.9 + 2) > keep * fade) continue;
    const b = hash(s * 5.3 + 1);
    const col = COLS[s % 4 === 0 ? 1 + (s >> 2) % 3 : 0];
    put(i, j, col, 0.18 + 0.5 * b * b);
    if (b > 0.985) { put(i - 1, j, col, 0.22); put(i + 1, j, col, 0.22); put(i, j - 1, col, 0.22); put(i, j + 1, col, 0.22); }
  }
  // ein paar kleine Sternhaufen
  for (let k = 0; k < 7; k++) {
    const cx = hash(k * 13.3 + 400) * w, cy = h * (0.2 + hash(k * 7.1 + 410) * 0.55);
    for (let s = 0; s < 34; s++) {
      const r = Math.abs(hash(k * 50 + s * 1.3 + 3) - 0.5) * 2 * 26, a = hash(k * 50 + s * 2.7 + 8) * Math.PI * 2;
      put(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.7), COLS[(s + k) % 4], 0.2 + 0.35 * hash(k * 9 + s));
    }
  }
}

interface PlanetOpts { r: number; pal: number[][]; bands?: number; ring?: number[]; craters?: number; seed: number }
/** Pixel-Planet mit Licht von links oben, Raster-Schattierung, optional Bänder, Krater und Ring. */
function makePlanet(o: PlanetOpts): HTMLCanvasElement {
  const ringW = o.ring ? Math.round(o.r * 0.9) : 0;
  const W = 2 * (o.r + ringW) + 2, H = 2 * o.r + 2;
  const [c, x] = canvas(W, H);
  const cx = W / 2, cy = H / 2;
  const ringPx = (front: boolean) => {
    if (!o.ring) return;
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const dx = (i + 0.5 - cx) / (o.r + ringW), dy = (j + 0.5 - cy) / ((o.r + ringW) * 0.28);
      const e = dx * dx + dy * dy, inner = (o.r * 1.15) / (o.r + ringW);
      if (e > 1 || e < inner * inner) continue;
      if ((j + 0.5 < cy) === front) continue; // hintere Hälfte zuerst, vordere nach dem Planeten
      const band = Math.floor(Math.sqrt(e) * 7) % 2;
      x.fillStyle = rgb(o.ring); x.globalAlpha = band ? 0.85 : 0.55; x.fillRect(i, j, 1, 1);
    }
    x.globalAlpha = 1;
  };
  ringPx(false);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const dx = (i + 0.5 - cx) / o.r, dy = (j + 0.5 - cy) / o.r, e = dx * dx + dy * dy;
    if (e > 1) continue;
    const nz = Math.sqrt(1 - e);
    let l = (-dx * 0.55 - dy * 0.5 + nz * 0.67) * 0.85 + 0.2;
    if (o.bands) l += Math.sin((dy + vnoise(i * 0.15, j * 0.6, o.seed) * 0.25) * o.bands) * 0.12;
    if (o.craters) for (let k = 0; k < o.craters; k++) {
      const kx = hash(o.seed + k) * 1.4 - 0.7, ky = hash(o.seed + k + 40) * 1.4 - 0.7, kr = 0.12 + hash(o.seed + k + 80) * 0.14;
      const q = Math.hypot(dx - kx, dy - ky);
      if (q < kr) l -= q > kr * 0.6 ? -0.08 : 0.14;
    }
    const idx = Math.max(0, Math.min(o.pal.length - 1, Math.floor(l * o.pal.length + (dith(i, j) - 0.5) * 0.9)));
    x.fillStyle = rgb(o.pal[idx]); x.fillRect(i, j, 1, 1);
  }
  ringPx(true);
  return c;
}

/** Spiralgalaxie aus Pixel-Punkten. */
function makeGalaxy(): HTMLCanvasElement {
  const [c, x] = canvas(70, 34);
  for (let arm = 0; arm < 2; arm++) for (let t = 0; t < 6.4; t += 0.035) {
    const r = 2 + t * 4.6, a = t + arm * Math.PI + (hash(t * 99 + arm) - 0.5) * 0.35;
    const px = Math.round(35 + Math.cos(a) * r), py = Math.round(17 + Math.sin(a) * r * 0.42);
    x.globalAlpha = Math.max(0.12, 0.9 - t * 0.12) * (0.5 + hash(t * 7 + arm * 3) * 0.5);
    x.fillStyle = t < 1.4 ? '#fff2d8' : hash(t * 13) < 0.3 ? '#ffb8e8' : '#b8d4ff';
    x.fillRect(px, py, 1, 1);
  }
  x.globalAlpha = 1; x.fillStyle = '#fffbe8'; x.fillRect(33, 16, 4, 2); x.fillRect(34, 15, 2, 4);
  return c;
}

/** Kleine Raumstation: Mittelteil mit zwei Sonnensegeln. */
function makeStation(): HTMLCanvasElement {
  const [c, x] = canvas(26, 12);
  x.fillStyle = '#3d5a9e'; x.fillRect(0, 3, 9, 6); x.fillRect(17, 3, 9, 6);
  x.fillStyle = '#6f93d8'; for (let i = 0; i < 9; i += 3) { x.fillRect(i, 3, 2, 6); x.fillRect(17 + i, 3, 2, 6); }
  x.fillStyle = '#c9c2d8'; x.fillRect(9, 5, 8, 2); x.fillRect(11, 2, 4, 8);
  x.fillStyle = '#ffffff'; x.fillRect(12, 3, 2, 1);
  x.fillStyle = '#ff6a6a'; x.fillRect(13, 0, 1, 2);
  return c;
}

// ---------------- Tiefes All über dem Nebel (Runde 36) ----------------
/** Höhe des tiefen Alls über dem Nebel (Welt-Pixel); das Bild überlappt den Nebel unten um DEEP_OVER. */
export const DEEP_H = 820;
const DEEP_OVER = 140;
/** Ferne Schleier im tiefen All: kühler und viel blasser als der Nebel darunter. */
const DEEP_LAYERS = [
  { seed: 51, ramp: [[34, 30, 84], [48, 42, 110], [66, 58, 134]] }, // Tiefblau
  { seed: 63, ramp: [[56, 28, 78], [78, 40, 104], [100, 56, 126]] }, // Pflaume
];
const DEEP_ALPHA = [0, 40, 60, 80];

/**
 * Tiefes All (Runde 36, Wunsch der Person: oben war es leer): fern und ruhig, ein Bild, nahtlos nach rechts.
 * Blasse ferne Schleier in wenigen Stufen, dichtes feines Sternenfeld (nach oben dünner), kleine ferne Galaxien
 * als Pixel-Ellipsen und lockere Sternhaufen. Unten weich in den Nebel, oben weich ins leere Schwarz.
 */
export function makeDeepSky(w: number, h: number): HTMLCanvasElement { return runAll(deepSkyJob(w, h)); }
function* deepSkyJob(w: number, h: number): Job<HTMLCanvasElement> {
  const [c, x] = canvas(w, h);
  const img = x.createImageData(w, h), d = img.data;
  const fadeAt = (v: number) => Math.min(1, v / 0.35) * Math.min(1, (1 - v) / 0.22); // v = 0 oben, 1 unten
  // ferne Schleier auf Viertel-Raster, bilinear, dann in Stufen
  const q = 4, cw = Math.ceil(w / q) + 1, ch = Math.ceil(h / q) + 1;
  const wrap = (u: number, v: number, sd: number) => fbm(u * 4, v * 3, sd) * (1 - u) + fbm((u - 1) * 4, v * 3, sd) * u;
  const fields: Float32Array[] = [];
  for (const L of DEEP_LAYERS) {
    const f = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++) { yield; for (let i = 0; i < cw; i++) {
      const u = Math.min(1, (i * q) / w), v = Math.min(1, (j * q) / h);
      const wy = (wrap(u, v, L.seed + 9) - 0.5) * 0.2;
      const n = wrap(u, Math.max(0, Math.min(1, v + wy)), L.seed);
      f[j * cw + i] = Math.max(0, Math.min(1, (n - 0.5) * 2.6 * fadeAt(v)));
    } }
    fields.push(f);
  }
  for (let j = 0; j < h; j++) { yield; for (let i = 0; i < w; i++) {
    const fx = Math.min(cw - 1.001, i / q), fy = Math.min(ch - 1.001, j / q);
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy, k = iy * cw + ix;
    let best = -1, a = 0;
    for (let L = 0; L < fields.length; L++) {
      const f = fields[L];
      const v = (f[k] * (1 - ax) + f[k + 1] * ax) * (1 - ay) + (f[k + cw] * (1 - ax) + f[k + cw + 1] * ax) * ay;
      if (v > a) { a = v; best = L; }
    }
    if (best < 0) continue;
    const lv = Math.floor(a * 3 + (dith(i, j) - 0.5) * 0.3);
    if (lv <= 0) continue;
    const col = DEEP_LAYERS[best].ramp[Math.min(2, lv - 1)], o = (j * w + i) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = DEEP_ALPHA[Math.min(3, lv)];
  } }
  const put = (i: number, j: number, col: number[], a: number) => {
    i = ((i % w) + w) % w;
    if (j < 0 || j >= h) return;
    const o = (j * w + i) * 4, oa = d[o + 3] / 255, na = a + oa * (1 - a);
    for (let k = 0; k < 3; k++) d[o + k] = Math.round((col[k] * a + d[o + k] * oa * (1 - a)) / Math.max(0.001, na));
    d[o + 3] = Math.round(na * 255);
  };
  const COLS = [[200, 200, 240], [236, 214, 240], [184, 214, 248], [244, 226, 196]];
  // feines Sternenfeld: viele schwache, nach oben dünner
  const n = Math.round((w * h) / 150);
  for (let s = 0; s < n; s++) {
    if (s % 400 === 0) yield;
    const i = Math.floor(hash(s * 4.3 + 61) * w), j = Math.floor(hash(s * 6.1 + 67) * h);
    const v = j / h, keep = Math.min(1, v / 0.5) * Math.min(1, (1 - v) / 0.25);
    if (hash(s * 2.3 + 71) > keep) continue;
    const b = hash(s * 3.7 + 73);
    put(i, j, COLS[s % 5 === 0 ? 1 + (s >> 3) % 3 : 0], 0.1 + 0.36 * b * b);
  }
  // ferne Galaxien: kleine Ellipsen aus Pixeln, heller Kern, schräg; alle verschieden
  for (let g = 0; g < 9; g++) {
    const gx = hash(g * 11.3 + 500) * w, gy = h * (0.12 + hash(g * 5.9 + 510) * 0.62);
    const rx = 5 + hash(g * 3.1 + 520) * 9, ry = rx * (0.18 + hash(g * 2.7 + 530) * 0.4);
    const ang = (hash(g * 8.3 + 540) - 0.5) * 1.6, ca = Math.cos(ang), sa = Math.sin(ang);
    const tone = COLS[1 + (g % 3)], dim = 0.6 + 0.4 * fadeAt(gy / h);
    for (let yy = -Math.ceil(rx); yy <= rx; yy++) for (let xx = -Math.ceil(rx); xx <= rx; xx++) {
      const u = (xx * ca + yy * sa) / rx, v = (-xx * sa + yy * ca) / ry, e = u * u + v * v;
      if (e > 1) continue;
      const lv = Math.floor((1 - e) * 3 + (dith(xx + 8, yy + 8) - 0.5) * 0.6);
      if (lv <= 0) continue;
      put(Math.round(gx + xx), Math.round(gy + yy), lv >= 3 ? [250, 240, 220] : tone, (0.08 + lv * 0.09) * dim);
    }
  }
  // lockere Sternhaufen
  for (let k = 0; k < 6; k++) {
    const cx = hash(k * 17.9 + 600) * w, cy = h * (0.25 + hash(k * 9.3 + 610) * 0.5);
    for (let s = 0; s < 26; s++) {
      const r = (hash(k * 40 + s * 1.7 + 4) ** 1.6) * 22, a = hash(k * 40 + s * 3.1 + 9) * Math.PI * 2;
      put(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.8), COLS[(s + k) % 4], 0.16 + 0.3 * hash(k * 7 + s));
    }
  }
  yield;
  x.putImageData(img, 0, 0);
  dropCorners();
  return c;
}

/** Dunkler Rand um alles Gemalte (Pixel-Stil wie im restlichen Spiel). */
function outline(src: HTMLCanvasElement, col = '#140a26'): HTMLCanvasElement {
  const [c, x] = canvas(src.width + 2, src.height + 2);
  const sd = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < src.width && j < src.height && sd[(j * src.width + i) * 4 + 3] > 90;
  x.fillStyle = col;
  for (let j = -1; j <= src.height; j++) for (let i = -1; i <= src.width; i++) {
    if (solid(i, j)) continue;
    if (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1)) x.fillRect(i + 1, j + 1, 1, 1);
  }
  x.drawImage(src, 1, 1);
  return c;
}

/** Pixel-Bild aus Zeichen-Zeilen ('.' = leer). */
function pixelArt(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const [c, x] = canvas(rows[0].length, rows.length);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return outline(c);
}
const ROCK_PAL = { a: '#3a3048', b: '#584a68', c: '#7a6a8a', d: '#a090ac' };
const ROCKS = [
  ['..bbb.', '.bccbb', 'bcdcab', 'bccbaa', '.baaa.'],
  ['.bb.', 'bcdb', 'bcca', '.aa.'],
  ['...bbb..', '.bbccbb.', 'bccdccba', 'bcccbbaa', '.bbbaaa.', '..aaa...'],
  ['bb.', 'cdb', 'baa'],
  ['.bbb', 'bccb', 'bcba', 'baa.'],
];
/** Verlorene Spitzhacke treibt durchs All (kleiner Gruß aus der Mine). */
const PICK = ['.aaaaa..', 'a.....a.', '...b....', '...b....', '...b....', '...b....', '...c....'];
const PICK_PAL = { a: '#b8bccc', b: '#9a6838', c: '#6e4626' };
/** Alter kleiner Satellit mit Antenne. */
const SAT = ['....d....', '....c....', 'bbb.a.bbb', 'bebbaabeb', 'bbb.a.bbb', '...a.a...'];
const SAT_PAL = { a: '#c8bcd0', b: '#3c5690', e: '#6c8cc8', c: '#8a8298', d: '#ffd890' };

/** Runde 47: der Wunschstern fällt so lange (s) und bleibt bis WISH_STAY liegen. */
const WISH_FALL = 1.6, WISH_STAY = 150;

/** Wunschstern als Pixel-Bild (Gesicht wie ein kleiner Krümel). */
const WISH_ART = [
  '......k......',
  '.....kck.....',
  '.....kck.....',
  '....kcbck....',
  'kkkkkcbbkkkkk',
  'kccccbbbbbbak',
  '.kcbbkbbkbak.',
  '..kcbkbbkak..',
  '..kbbbbbbak..',
  '..kbbbbbbak..',
  '.kbbbakabbak.',
  '.kbaakk.kaak.',
  '.kkkk.....kk.',
];
const WISH_PAL: Record<string, string> = { k: '#3a2414', a: '#d8923a', b: '#ffcf5e', c: '#fff0b0' };

interface Fly { t: number; ci: number; si: number; x0: number; y0: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; c: string }

export class Cosmos {
  /** Lichtpunkte für die Dunkel-Ebene [x, y, Radius, Stärke] */
  lights: [number, number, number, number][] = [];
  /** Fenster öffnen (setzt ui/cosmos.ts) */
  onOpen: (() => void) | null = null;
  private checkT = 0.5;
  private pendT = 0;
  private fly: Fly[] = [];
  private sparks: Spark[] = [];
  private neb: HTMLCanvasElement | null = null;
  private nebExtra = false;
  /** Runde 50: Nebel und tiefes All entstehen in Häppchen und blenden dann weich ein (kein Halt beim Start). */
  private nebJob: Job<HTMLCanvasElement> | null = null;
  private deepJob: Job<HTMLCanvasElement> | null = null;
  private nebA = 0;
  private deepA = 0;
  private deep: HTMLCanvasElement | null = null;
  private art: Record<string, HTMLCanvasElement> = {};
  private cometT = 8;
  private comet: { t: number; y: number; dir: number } | null = null;
  /** Zuletzt gesetzter Stern blitzt kurz auf: [ci, si, Zeit] */
  private flash: [number, number, number] | null = null;

  /** Runde 47: war es beim letzten Schritt Nacht? null = gerade geladen */
  private wasNight: boolean | null = null;
  /** Runde 47: Wunschstern im Dorf (fällt einmal je Nacht): Ziel x, Zeit seit dem Start (s) */
  private wish: { x: number; t: number } | null = null;

  constructor(private g: Game) {}

  get open() { return isUnlocked(this.g.s, 'sterne'); }

  /** Weltmitte über der Spielwelt. */
  centerX() { const b = this.g.bounds(); return (b.x0 + b.x1) / 2; }
  /** Breite: Sternenbilder rücken bei schmaler Welt zusammen. */
  private spread() { const b = this.g.bounds(); return Math.max(0.55, Math.min(1.35, (b.x1 - b.x0) / 1150)); }
  /** Welt-Position von Stern si in Sternenbild ci. */
  starPos(ci: number, si: number): [number, number] {
    const c = CONSTELLATIONS[ci], [dx, dy] = SPOTS[ci % SPOTS.length];
    const w = Math.max(...c.pts.map(p => p[0])), h = Math.max(...c.pts.map(p => p[1]));
    const p = c.pts[si];
    return [this.centerX() + dx * this.spread() + (p[0] - w / 2) * U, SPACE_Y - dy + (p[1] - h / 2) * U];
  }
  /** Mitte und halbe Größe eines Sternenbilds (für Klick und Beschriftung). */
  box(ci: number): { x: number; y: number; hw: number; hh: number } {
    const c = CONSTELLATIONS[ci];
    const w = Math.max(...c.pts.map(p => p[0])), h = Math.max(...c.pts.map(p => p[1]));
    const [dx, dy] = SPOTS[ci % SPOTS.length];
    return { x: this.centerX() + dx * this.spread(), y: SPACE_Y - dy, hw: (w * U) / 2 + 8, hh: (h * U) / 2 + 8 };
  }
  /** Kamera-Ziel für „Zum Sternenhimmel“. */
  viewPoint(): [number, number] { return [this.centerX(), SPACE_Y - 300]; }

  // ---------------- Logik ----------------
  update(dt: number) {
    const g = this.g, s = g.s;
    if (!this.open) return;
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT += 1;
      const got = earnStars(s);
      if (got.length) this.announce(got);
    }
    if (s.cosmos.pending > 0) {
      this.pendT += dt;
      if (g.headless || this.pendT >= AUTO_PLACE) this.place(false);
    } else this.pendT = 0;
    this.updateNight(dt);
    if (g.headless) return;
    for (const f of this.fly) f.t += dt;
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i];
      if (f.t >= 1.6) { this.fly.splice(i, 1); this.burst(...this.starPos(f.ci, f.si), 18); this.flash = [f.ci, f.si, g.time]; sfx('relic', 1.6); }
    }
    for (const p of this.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
    this.sparks = this.sparks.filter(p => p.t < 1.2);
  }

  /** Runde 47: jede Nacht leuchtet ein volles Sternenbild über dem Dorf (starker Bonus) und ein Wunschstern fällt. */
  private updateNight(dt: number) {
    const g = this.g, c = g.s.cosmos, p = dayPhase(g.time), night = daylight(p) < 0.1;
    if (night !== this.wasNight) {
      const fresh = this.wasNight === null; // gerade geladen: Bild zeigen, aber keinen neuen Stern verschenken
      this.wasNight = night;
      if (night && !fresh) c.nights++;
      const was = c.night;
      c.night = night ? nightPick(c, c.nights) : -1;
      if (c.night !== was) g.refreshStats();
      if (night && !fresh) {
        if (g.headless) c.wishDust += WISHSTAR_IDLE;
        else {
          const half = Math.max(120, g.villageHalf * 0.8);
          this.wish = { x: Math.round(((g.field.shaftX0 + g.field.shaftX1) / 2) + (Math.random() * 2 - 1) * half), t: -25 - Math.random() * 40 };
          // nur die ersten Male melden, danach steht es am Himmel
          const d = CONSTELLATIONS[c.night];
          if (d && c.nights <= 3) g.rewards.toast({ text: `Heute Nacht leuchtet: ${d.name}`, sub: d.nightText, color: '#ffe08a', life: 3.5 });
        }
      }
    }
    const w = this.wish;
    if (!w) return;
    w.t += dt;
    if (w.t >= WISH_STAY || (w.t > WISH_FALL && !night)) this.takeWish(false);
  }

  private takeWish(clicked: boolean) {
    const g = this.g, w = this.wish;
    if (!w) return;
    this.wish = null;
    const n = clicked ? WISHSTAR_CLICK : WISHSTAR_IDLE;
    g.s.cosmos.wishDust += n;
    g.float(w.x, GROUND_Y - 22, `+${n} Sternenstaub`, '#ffe38a', clicked ? 8 : 6);
    g.sparkle(w.x, GROUND_Y - 6, clicked ? 16 : 6);
    if (clicked) { g.ring(w.x, GROUND_Y - 5, '#ffe38a', 22); sfx('relic', 1.8); }
  }

  /** Klick auf den liegenden Wunschstern. */
  clickWish(x: number, y: number): boolean {
    const w = this.wish;
    if (!w || w.t < WISH_FALL || Math.abs(x - w.x) > 13 || Math.abs(y - (GROUND_Y - 7)) > 14) return false;
    this.takeWish(true);
    return true;
  }

  private announce(got: StarGain[]) {
    const g = this.g;
    if (g.headless) return;
    const text = got.length === 1 ? 'Ein neuer Stern!' : `${got.length} neue Sterne!`;
    g.banner = { text, sub: got.map(x => x.text).join(' · ') + ' · Klick ihn am Himmel an (Knopf ✦)', life: 3.2, color: '#bfe0ff' };
  }

  /** Setzt einen wartenden Stern (Klick oder von selbst). */
  place(byClick: boolean): boolean {
    const g = this.g, s = g.s;
    const before = s.cosmos.placed;
    const r = placeStar(s);
    if (!r) return false;
    this.pendT = 0;
    if (r.extra) {
      s.packs += 1; g.emitPack();
      if (!g.headless) g.banner = { text: 'Sternschnuppen-Geschenk', sub: 'Alle Sternenbilder sind voll · +1 Booster-Pack', life: 2.8, color: '#bfe0ff' };
      return true;
    }
    if (!g.headless) {
      const [x] = this.starPos(r.ci, r.si);
      this.fly.push({ t: byClick ? 1 : 0, ci: r.ci, si: r.si, x0: x - 160 + hash(before) * 320, y0: SPACE_Y + 120 });
    }
    const c = CONSTELLATIONS[r.ci];
    if (r.completed) {
      s.packs += 1; g.emitPack();
      g.refreshStats();
      if (!g.headless) {
        g.banner = { text: `Sternenbild „${c.name}“ ist voll!`, sub: `${c.bonusText} für immer · +1 Booster-Pack`, life: 4, color: '#ffe08a' };
        const b = this.box(r.ci);
        setTimeout(() => { this.burst(b.x, b.y, 60); sfx('legendary'); }, byClick ? 700 : 1700);
      }
    } else if (!g.headless && byClick) {
      g.float(...this.starPos(r.ci, r.si), `${litIn(s.cosmos, r.ci)}/${c.pts.length}`, '#bfe0ff', 7);
    }
    return true;
  }

  private burst(x: number, y: number, n: number) {
    if (this.g.headless) return;
    n = Math.round(n * (FX.level === 'low' ? 0.4 : FX.level === 'high' ? 1.4 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 60;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: Math.random() * 0.3, c: i % 3 ? '#fff4c8' : '#9fd0ff' });
    }
  }

  /** Klick in Welt-Koordinaten: wartenden Stern setzen oder Fenster öffnen. */
  click(x: number, y: number): boolean {
    if (!this.open || y > SPACE_Y + 20) return false;
    const s = this.g.s;
    const next = nextSlot(s.cosmos);
    if (s.cosmos.pending > 0) {
      if (!next) { this.place(true); return true; }
      const [px, py] = this.starPos(next.ci, next.si);
      if (Math.hypot(x - px, y - py) < 16) { this.place(true); return true; }
    }
    for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
      const b = this.box(ci);
      if (Math.abs(x - b.x) < b.hw && Math.abs(y - b.y) < b.hh + 10) {
        if (s.cosmos.pending > 0) this.place(true);
        else this.onOpen?.();
        return true;
      }
    }
    return false;
  }

  // ---------------- Zeichnen ----------------
  /** Zeichnet in Welt-Koordinaten direkt nach dem Tag/Nacht-Himmel. */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time;
    this.lights.length = 0;
    this.renderNightSign(ctx);
    if (v.y0 >= SPACE_Y + 40) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = v.y0;
    const day = g.sky.day;
    const done = completedCount(g.s.cosmos);
    // Übergang Himmel -> All (Runde 31): ein weicher Verlauf statt sichtbarer Treppen-Bänder; am Tag wird nur das
    // obere Stück dunkel
    const fadeH = 260, fTop = SPACE_Y - fadeH;
    if (top < SPACE_Y) {
      const gr = ctx.createLinearGradient(0, SPACE_Y, 0, fTop);
      const sp = `${SPACE[0]},${SPACE[1]},${SPACE[2]}`;
      gr.addColorStop(0, `rgba(${sp},0)`);
      gr.addColorStop(0.45, `rgba(${sp},${(0.45 * (1 - day) + 0.18 * day).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${sp},1)`);
      ctx.fillStyle = gr;
      const y0 = Math.max(top, fTop);
      ctx.fillRect(x0, y0, w, SPACE_Y - y0);
    }
    if (top < fTop) { ctx.globalAlpha = 1; ctx.fillStyle = rgb(SPACE); ctx.fillRect(x0, top, w, fTop - top + 0.5); }
    ctx.globalAlpha = 1;
    const cx = this.centerX();
    const par = (k: number) => (g.camX - cx) * k; // leichte Parallaxe: Fernes wandert mit

    // Nebel (gekachelt), ab 7 vollen Sternenbildern mit goldenem Schleier
    const extra = done >= 7;
    if (this.nebExtra !== extra) { this.nebExtra = extra; this.nebJob = nebulaJob(NEB_W, COSMOS_H, extra); }
    if (!this.neb) this.nebJob ??= nebulaJob(NEB_W, COSMOS_H, extra);
    if (this.nebJob) { const c = sliceValue(this.nebJob); if (c) { this.neb = c; this.nebJob = null; } }
    const nw = NEB_W, ny = SPACE_Y - COSMOS_H - 40, ox = cx - nw / 2 + par(0.35);
    ctx.imageSmoothingEnabled = false;
    // Runde 36: tiefes All darüber (ferner, wandert stärker mit), danach der Nebel
    const dy = ny - DEEP_H + DEEP_OVER;
    if (top < dy + DEEP_H) {
      if (!this.deep && !this.nebJob) { this.deep = sliceValue(this.deepJob ??= deepSkyJob(NEB_W, DEEP_H)); if (this.deep) this.deepJob = null; }
      const dox = cx - nw / 2 + par(0.42);
      if (this.deep) {
        ctx.globalAlpha = this.deepA = Math.min(1, this.deepA + FADE_STEP);
        for (let k = Math.floor((x0 - dox) / nw); dox + k * nw < v.x1; k++) ctx.drawImage(this.deep, dox + k * nw, dy, nw, DEEP_H);
        ctx.globalAlpha = 1;
      }
      if (top < dy + DEEP_H - 40) this.renderDeepThings(ctx, cx, ny, par, t);
    }
    if (this.neb) {
      ctx.globalAlpha = this.nebA = Math.min(1, this.nebA + FADE_STEP);
      for (let k = Math.floor((x0 - ox) / nw); ox + k * nw < v.x1; k++) ctx.drawImage(this.neb, ox + k * nw, ny, nw, COSMOS_H);
      ctx.globalAlpha = 1;
    }

    // Hintergrund-Sterne: feste Plätze je Kachel, funkeln
    const px = Math.max(1, Math.round(Math.max(2, g.zoom)) / g.zoom);
    const tile = 600, reach = COSMOS_H + 80 + DEEP_H + 500; // bis ganz nach oben (Runde 36), gleiche Dichte
    const per = Math.round((FX.level === 'low' ? 60 : FX.level === 'high' ? 170 : 115) * reach / (COSMOS_H + 80));
    const sx0 = cx + par(0.25);
    const k0 = Math.floor((x0 - sx0) / tile), k1 = Math.floor((v.x1 - sx0) / tile);
    for (let k = k0; k <= k1; k++) for (let i = 0; i < per; i++) {
      const hsh = (k * 977 + i) * 1.37;
      const fy = hash(hsh + 5);
      const sy = SPACE_Y - 30 - fy * reach;
      if (sy < top - 2) continue;
      const sx = Math.round((sx0 + (k + hash(hsh)) * tile) * g.zoom) / g.zoom;
      const tw = 0.6 + 0.4 * Math.sin(t * (0.3 + hash(hsh + 9) * 0.9) + i); // langsam, kein Blinken
      const low = Math.min(1, (SPACE_Y - sy) / 160); // unten blasser (Übergang)
      ctx.globalAlpha = low * (0.3 + 0.6 * tw) * (0.55 + 0.45 * (1 - day * 0.6));
      ctx.fillStyle = i % 9 === 0 ? '#ffd9f4' : i % 6 === 0 ? '#bfe6ff' : i % 13 === 0 ? '#fff0b0' : '#ffffff';
      const big = i % 17 === 0 ? 2 : 1;
      ctx.fillRect(sx, Math.round(sy * g.zoom) / g.zoom, px * big, px * big);
    }
    ctx.globalAlpha = 1;

    this.renderObjects(ctx, done, cx, par, t);
    if (this.open) this.renderConstellations(ctx, t);

    // fliegende Sterne (aus dem Himmel zu ihrem Platz) und Funken
    for (const f of this.fly) {
      const k = Math.min(1, f.t / 1.6), e = 1 - (1 - k) * (1 - k);
      const [tx, ty] = this.starPos(f.ci, f.si);
      const x = f.x0 + (tx - f.x0) * e, y = f.y0 + (ty - f.y0) * e - Math.sin(k * Math.PI) * 60;
      for (let j = 1; j <= 6; j++) {
        const kk = Math.max(0, k - j * 0.03), ee = 1 - (1 - kk) * (1 - kk);
        ctx.globalAlpha = 0.5 - j * 0.07; ctx.fillStyle = '#bfe0ff';
        ctx.fillRect(f.x0 + (tx - f.x0) * ee - 1, f.y0 + (ty - f.y0) * ee - Math.sin(kk * Math.PI) * 60 - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
      glow(ctx, x, y, 14, '200,225,255', 0.8);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      this.lights.push([x, y, 30, 1]);
    }
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.2);
      ctx.fillStyle = p.c; ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  /** Runde 47: das Sternenbild der Nacht steht groß und ruhig über dem Dorf (kein Blinken). */
  private signKey = '';
  private signPath: Path2D | null = null;
  private renderNightSign(ctx: CanvasRenderingContext2D) {
    const g = this.g, c = g.s.cosmos, d = CONSTELLATIONS[c?.night ?? -1];
    if (!d || !this.open || g.view.y0 >= GROUND_Y - 100) return;
    const w = g.weather, cloudy = w.id === 'klar' || w.id === 'sterne' ? 0 : w.k * 0.6;
    // schaut man oben in die Sternenkarte, tritt es zurück (dort steht dasselbe Bild)
    const low = Math.max(0, Math.min(1, (g.camY - GROUND_Y + 420) / 140));
    const a = starsOut(dayPhase(g.time)) * (1 - cloudy) * low;
    if (a <= 0.02) return;
    const S = 11, ww = Math.max(...d.pts.map(q => q[0])), hh = Math.max(...d.pts.map(q => q[1]));
    const cx = Math.round((g.field.shaftX0 + g.field.shaftX1) / 2) - 130, top = GROUND_Y - 268;
    if (cx + 90 < g.view.x0 || cx - 90 > g.view.x1) return;
    const pos = d.pts.map(q => [Math.round(cx + (q[0] - ww / 2) * S), Math.round(top + q[1] * S)] as [number, number]);
    ctx.fillStyle = '#ffe3a0';
    ctx.globalAlpha = 0.7 * a;
    // Punkte der Linien liegen fest, darum ein gemerkter Pfad statt hunderter einzelner Rechtecke je Bild
    const lk = `${c.night}|${cx}|${top}`;
    if (this.signKey !== lk) {
      this.signKey = lk; this.signPath = new Path2D();
      const seen = new Set<string>();
      for (const [i, j] of d.lines) {
        const [ax, ay] = pos[i], [bx, by] = pos[j], n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 4));
        for (let k = 1; k < n; k++) {
          const X = Math.round(ax + ((bx - ax) * k) / n), Y = Math.round(ay + ((by - ay) * k) / n), id = X + ',' + Y;
          if (!seen.has(id)) { seen.add(id); this.signPath.rect(X, Y, 1, 1); }
        }
      }
    }
    ctx.fill(this.signPath!);
    pos.forEach(([x, y], i) => {
      const tw = 0.85 + 0.15 * Math.sin(g.time * 0.6 + i * 1.7);
      glow(ctx, x, y, 14, '255,226,150', 0.6 * tw * a);
      ctx.globalAlpha = a; ctx.fillStyle = '#fff3c8';
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.globalAlpha = 0.45 * tw * a;
      ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7);
      this.lights.push([x, y, 12, 0.4 * a]);
    });
    ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#ffe08a';
    ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    // eine Zeile: weit herausgezoomt wächst die Schrift, zwei Zeilen würden sich überdecken
    outlined(ctx, `${d.name}: ${d.nightText}`, cx, top + hh * S + 8, 1.4);
    this.lights.push([cx, top + (hh * S) / 2, 90, 0.6 * a], [cx, top + hh * S + 12, 80, 0.55 * a]);
    ctx.globalAlpha = 1;
  }

  /** Runde 47: Wunschstern vor dem Dorf: fällt schräg herab, liegt dann leuchtend am Boden. */
  renderWish(ctx: CanvasRenderingContext2D) {
    const g = this.g, w = this.wish;
    if (!w || w.t < 0) return;
    const y1 = GROUND_Y - 7;
    if (w.t < WISH_FALL) {
      const q = w.t / WISH_FALL, x = w.x - 190 * (1 - q), y = y1 - 270 * (1 - q);
      for (let j = 1; j < 14; j++) {
        ctx.globalAlpha = 0.7 * (1 - j / 14); ctx.fillStyle = j < 5 ? '#fff3c8' : '#ffd98a';
        ctx.fillRect(Math.round(x - j * 3.2), Math.round(y - j * 4.5), j < 5 ? 2 : 1, 2);
      }
      ctx.globalAlpha = 1;
      glow(ctx, x, y, 14, '255,227,138', 0.6);
      ctx.fillStyle = '#fffbe6'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      g.sky.lights.push([x, y, 34, 0.8]);
      return;
    }
    const a = Math.min(1, (WISH_STAY - w.t) / 3), y = y1 + Math.round(Math.sin(g.time * 1.4) * 1);
    glow(ctx, w.x, y, 20, '255,227,138', 0.5 * a);
    ctx.globalAlpha = a;
    WISH_ART.forEach((r, j) => [...r].forEach((ch, i) => { if (WISH_PAL[ch]) { ctx.fillStyle = WISH_PAL[ch]; ctx.fillRect(w.x - 6 + i, y - 6 + j, 1, 1); } }));
    ctx.globalAlpha = 1;
    g.sky.lights.push([w.x, y, 34, 0.8 * a]);
  }

  private sprite(key: string, make: () => HTMLCanvasElement) { return this.art[key] ??= make(); }

  /** Dinge im All: mehr, je mehr Sternenbilder voll sind (Belohnung zum Ansehen). */
  private renderObjects(ctx: CanvasRenderingContext2D, done: number, cx: number, par: (k: number) => number, t: number) {
    const sp = this.spread();
    const put = (c: HTMLCanvasElement, x: number, y: number, sc = 1, a = 1) => {
      ctx.globalAlpha = a; ctx.drawImage(c, Math.round(x - (c.width * sc) / 2), Math.round(y - (c.height * sc) / 2), c.width * sc, c.height * sc); ctx.globalAlpha = 1;
    };
    // Ringplanet: immer da
    const ringed = this.sprite('ringed', () => makePlanet({ r: 18, seed: 3, bands: 14, pal: [[60, 34, 92], [104, 62, 150], [168, 108, 200], [230, 170, 230]], ring: [255, 214, 160] }));
    put(ringed, cx + 600 * sp + par(0.2), SPACE_Y - 330 + Math.sin(t * 0.15) * 2);
    // 1: Doppelmond
    if (done >= 1) {
      const m1 = this.sprite('moon1', () => makePlanet({ r: 9, seed: 11, craters: 5, pal: [[70, 70, 96], [120, 118, 150], [180, 178, 205], [235, 232, 250]] }));
      const m2 = this.sprite('moon2', () => makePlanet({ r: 5, seed: 23, craters: 2, pal: [[96, 60, 50], [160, 100, 80], [220, 160, 120]] }));
      const a = t * 0.12;
      put(m1, cx - 640 * sp + par(0.3), SPACE_Y - 250);
      put(m2, cx - 640 * sp + par(0.3) + Math.cos(a) * 26, SPACE_Y - 250 + Math.sin(a) * 8);
    }
    // 2: Spiralgalaxie
    if (done >= 2) put(this.sprite('galaxy', makeGalaxy), cx - 60 * sp + par(0.15), SPACE_Y - 560, 1, 0.75 + 0.15 * Math.sin(t * 0.4));
    // 3: großer Gasriese am Rand
    if (done >= 3) {
      const giant = this.sprite('giant', () => makePlanet({ r: 34, seed: 31, bands: 22, pal: [[90, 44, 36], [150, 80, 50], [210, 130, 70], [245, 190, 120], [255, 230, 180]] }));
      put(giant, cx + 260 * sp + par(0.1), SPACE_Y - 545);
    }
    // 4: Komet zieht ab und zu vorbei
    if (done >= 4) this.renderComet(ctx, t);
    // 5: Krümel-Astronaut schwebt (mit Helm)
    if (done >= 5 && hasAnim('krumel', 'idle')) {
      const ax = cx - 470 * sp + Math.sin(t * 0.21) * 40 + par(0.05), ay = SPACE_Y - 470 + Math.sin(t * 0.33) * 12;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.sin(t * 0.25) * 0.5);
      drawSprite(ctx, 'krumel', hasAnim('krumel', 'wave') ? 'wave' : 'idle', t, 0, 4, {});
      ctx.restore();
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ax, ay + 1, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff'; ctx.fillRect(ax - 5, ay - 5, 2, 1);
      ctx.globalAlpha = 1;
      this.lights.push([ax, ay, 26, 0.6]);
    }
    // 6: Raumstation zieht langsam ihre Bahn und blinkt
    if (done >= 6) {
      const st = this.sprite('station', makeStation);
      const k = ((t * 0.012) % 1 + 1) % 1, w = 1500 * sp;
      const sx = cx - w / 2 + k * w, sy = SPACE_Y - 210 - Math.sin(k * Math.PI) * 60;
      put(st, sx, sy);
      if (Math.sin(t * 3) > 0.7) { ctx.fillStyle = '#ff6a6a'; ctx.fillRect(sx, sy - 6, 1, 1); this.lights.push([sx, sy - 6, 12, 0.7]); }
    }
    // 8: alles voll: Krümel-Mond mit Gesicht und Leuchtring
    if (done >= 8) {
      const km = this.sprite('kmoon', () => {
        const c = makePlanet({ r: 22, seed: 77, craters: 4, pal: [[120, 84, 40], [180, 130, 60], [230, 180, 90], [255, 225, 150]] });
        const x = c.getContext('2d')!; const m = c.width / 2;
        x.fillStyle = '#3a2410'; x.fillRect(m - 8, 17, 3, 4); x.fillRect(m + 5, 17, 3, 4); x.fillRect(m - 4, 29, 8, 2); x.fillRect(m - 6, 27, 2, 2); x.fillRect(m + 4, 27, 2, 2);
        return c;
      });
      const mx = cx + 520 * sp + par(0.2), my = SPACE_Y - 560;
      glow(ctx, mx, my, 50, '255,214,140', 0.35 + 0.1 * Math.sin(t * 0.8));
      put(km, mx, my);
      this.lights.push([mx, my, 60, 0.6]);
    }
  }

  /**
   * Ruhige Dinge im tiefen All (Runde 36, immer da, nicht an Sternenbilder gebunden): ferner Eisplanet mit Mond,
   * kleiner roter Planet, Doppelstern, treibende Felsbrocken, alter Satellit und eine verlorene Spitzhacke.
   * Alles Pixel-Bilder mit dunklem Rand, langsam, kein Blinken.
   */
  private renderDeepThings(ctx: CanvasRenderingContext2D, cx: number, ny: number, par: (k: number) => number, t: number) {
    const sp = this.spread();
    const put = (c: HTMLCanvasElement, x: number, y: number, a = 1, sc = 1) => {
      ctx.globalAlpha = a; ctx.drawImage(c, Math.round(x - (c.width * sc) / 2), Math.round(y - (c.height * sc) / 2), c.width * sc, c.height * sc); ctx.globalAlpha = 1;
    };
    // ferner Eisplanet mit kleinem Mond
    const ice = this.sprite('ice', () => outline(makePlanet({ r: 16, seed: 41, bands: 9, pal: [[38, 58, 104], [58, 96, 150], [96, 146, 190], [150, 196, 224], [206, 232, 246]] })));
    const ix = cx - 380 * sp + par(0.38), iy = ny - 300;
    put(ice, ix, iy);
    const mo = this.sprite('icemoon', () => outline(makePlanet({ r: 3, seed: 47, pal: [[90, 86, 110], [150, 146, 170], [210, 206, 226]] })));
    const ma = t * 0.05;
    put(mo, ix + Math.cos(ma) * 32, iy + Math.sin(ma) * 8);
    // kleiner roter Planet, weit weg
    const red = this.sprite('redp', () => outline(makePlanet({ r: 8, seed: 53, craters: 3, pal: [[84, 34, 40], [138, 60, 54], [186, 100, 72], [228, 150, 104]] })));
    put(red, cx + 430 * sp + par(0.4), ny - 520);
    // Doppelstern: zwei kleine Kreuze mit zartem Schein
    const bx = cx + 90 * sp + par(0.4), by = ny - 610;
    for (const [ox, oy, col, rgbs] of [[0, 0, '#ffe6c0', '255,214,170'], [7, 3, '#c8dcff', '190,210,255']] as [number, number, string, string][]) {
      const tw = 0.8 + 0.2 * Math.sin(t * 0.4 + ox);
      glow(ctx, bx + ox + 0.5, by + oy + 0.5, 9, rgbs, 0.16 * tw);
      ctx.fillStyle = col; ctx.globalAlpha = 0.9 * tw;
      ctx.fillRect(bx + ox, by + oy, 1, 1);
      ctx.globalAlpha = 0.4 * tw;
      ctx.fillRect(bx + ox - 1, by + oy, 1, 1); ctx.fillRect(bx + ox + 1, by + oy, 1, 1);
      ctx.fillRect(bx + ox, by + oy - 1, 1, 1); ctx.fillRect(bx + ox, by + oy + 1, 1, 1);
    }
    ctx.globalAlpha = 1;
    // Felsbrocken treiben langsam als lockere Gruppe vorbei
    const rocks = ROCKS.map((r, i) => this.sprite('rock' + i, () => pixelArt(r, ROCK_PAL)));
    const span = 1700 * sp, drift = ((t * 1.6) % span + span) % span;
    for (let i = 0; i < 11; i++) {
      const rx = cx - span / 2 + ((drift + hash(i * 3.3 + 700) * span * 0.35) % span) + par(0.3);
      const ry = ny - 140 - hash(i * 5.1 + 710) * 90 + Math.sin(t * 0.2 + i * 1.7) * 3;
      put(rocks[i % rocks.length], rx, ry, 0.9, i % 3 === 0 ? 2 : 1); // nähere Brocken doppelt groß
    }
    // alter Satellit auf langsamer Bahn (Lämpchen glimmt sanft)
    const sat = this.sprite('sat', () => pixelArt(SAT, SAT_PAL));
    const sk = ((t * 0.008 + 0.3) % 1 + 1) % 1, sw = 1500 * sp;
    const sx = cx + sw / 2 - sk * sw + par(0.25), sy = ny - 420 + Math.sin(sk * Math.PI * 2) * 20;
    put(sat, sx, sy, 1, 2);
    glow(ctx, sx, sy - 10, 8, '255,216,144', 0.18 + 0.08 * Math.sin(t * 0.7));
    // verlorene Spitzhacke treibt und schaukelt leicht (nur in ganzen Pixeln, kein Drehen)
    const pick = this.sprite('pick', () => pixelArt(PICK, PICK_PAL));
    put(pick, cx + 250 * sp + par(0.33) + Math.sin(t * 0.07) * 30, ny - 230 + Math.sin(t * 0.17) * 6, 1, 2);
  }

  private renderComet(ctx: CanvasRenderingContext2D, t: number) {
    const dt = 1 / 60;
    if (!this.comet) {
      this.cometT -= dt;
      if (this.cometT <= 0) { this.cometT = 35 + Math.random() * 40; this.comet = { t: 0, y: SPACE_Y - 200 - Math.random() * 300, dir: Math.random() < 0.5 ? 1 : -1 }; }
      return;
    }
    const c = this.comet;
    c.t += dt;
    const dur = 14, k = c.t / dur;
    if (k >= 1) { this.comet = null; return; }
    const w = 1600, x = this.centerX() + c.dir * (k - 0.5) * w, y = c.y + k * 50;
    for (let i = 1; i < 22; i++) {
      ctx.globalAlpha = (1 - i / 22) * 0.6; ctx.fillStyle = i < 6 ? '#e8f6ff' : '#8fd0ff';
      ctx.fillRect(x - c.dir * i * 2.2, y - i * 0.07 + Math.sin(i + t * 4) * 0.4, 2, i < 8 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    glow(ctx, x, y, 12, '190,230,255', 0.7);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 3);
    this.lights.push([x, y, 28, 0.8]);
  }

  private renderConstellations(ctx: CanvasRenderingContext2D, t: number) {
    const s = this.g.s, c0 = s.cosmos;
    const next = nextSlot(c0);
    const flying = new Set(this.fly.map(f => f.ci * 100 + f.si));
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
      const c = CONSTELLATIONS[ci];
      // Runde 47 (Leistung): Bilder außerhalb des Ausschnitts auslassen (Rand für Schein und Name)
      const bx = this.box(ci), vw = this.g.view;
      if (bx.x - bx.hw - 90 > vw.x1 || bx.x + bx.hw + 90 < vw.x0 || bx.y - bx.hh - 40 > vw.y1 || bx.y + bx.hh + 60 < vw.y0) continue;
      let lit = litIn(c0, ci);
      // Sterne im Anflug leuchten erst bei Ankunft
      for (let si = 0; si < c.pts.length; si++) if (flying.has(ci * 100 + si)) lit = Math.min(lit, si);
      const full = isComplete(c0, ci) && lit >= c.pts.length;
      const cur = next?.ci === ci;
      const pos = c.pts.map((_, i) => this.starPos(ci, i));
      // Linien: gesetzte hell, beim aktuellen Sternenbild die fehlenden zart vorgezeichnet
      for (const [a, b] of c.lines) {
        const on = a < lit && b < lit;
        if (!on && !cur) continue;
        const [ax, ay] = pos[a], [bx, by] = pos[b];
        const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 3));
        ctx.globalAlpha = on ? (full ? 0.55 + 0.15 * Math.sin(t * 1.3 + ci) : 0.42) : 0.2;
        ctx.fillStyle = full ? '#ffe3a0' : '#bcd6ff';
        for (let i = 1; i < n; i++) if (on || i % 2 === 0) ctx.fillRect(ax + ((bx - ax) * i) / n - 0.5, ay + ((by - ay) * i) / n - 0.5, 1, 1);
      }
      // Sterne
      for (let si = 0; si < c.pts.length; si++) {
        const [x, y] = pos[si];
        if (si < lit) {
          const tw = 0.75 + 0.25 * Math.sin(t * (1.1 + hash(ci * 10 + si) * 1.6) + si);
          const fl = this.flash && this.flash[0] === ci && this.flash[1] === si ? Math.max(0, 1 - (this.g.time - this.flash[2]) / 1.2) : 0;
          glow(ctx, x, y, 9 + fl * 14, full ? '255,226,150' : '200,225,255', 0.45 * tw + fl * 0.6);
          ctx.globalAlpha = 1; ctx.fillStyle = full ? '#fff3c8' : '#ffffff';
          ctx.fillRect(x - 1, y - 1, 2, 2);
          if (tw > 0.95 || fl > 0) { ctx.globalAlpha = 0.7; ctx.fillRect(x - 3, y - 0.25, 6, 0.5); ctx.fillRect(x - 0.25, y - 3, 0.5, 6); }
          this.lights.push([x, y, 14, 0.5]);
        } else {
          const isNext = cur && si === next!.si;
          if (isNext && s.cosmos.pending > 0) {
            // wartender Stern: pulsiert, Ring zieht nach außen (anklicken)
            const p = (t * 0.8) % 1;
            glow(ctx, x, y, 12 + Math.sin(t * 4) * 3, '255,240,190', 0.7);
            ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#fff0b8'; ctx.lineWidth = 0.8;
            ctx.strokeRect(x - 3 - p * 8, y - 3 - p * 8, 6 + p * 16, 6 + p * 16);
            ctx.globalAlpha = 1; ctx.fillStyle = '#fff6d8'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
            this.lights.push([x, y, 24, 0.9]);
          } else {
            // offene Plätze: beim aktuellen Bild gut sichtbar (Ziel), sonst nur ein Hauch
            ctx.globalAlpha = cur ? 0.6 + 0.15 * Math.sin(t * 1.5 + si) : 0.22; ctx.fillStyle = '#9fb0d8';
            const r = cur ? 1 : 0.5;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
          }
        }
      }
      // Name: volle in Gold, aktuelles mit Zähler, Rest blass
      if (full || cur || lit > 0 || ci < 3) {
        const b = bx;
        ctx.globalAlpha = full ? 0.9 : cur ? 0.75 : 0.3;
        ctx.fillStyle = full ? '#ffe08a' : '#cfe0ff';
        outlined(ctx, full ? c.name : cur ? `${c.name} ${lit}/${c.pts.length}` : c.name, b.x, b.y + b.hh - 2, 1.2);
      }
    }
    ctx.globalAlpha = 1;
  }
}
