/**
 * Runde 16 „Tiefste Zonen eindrucksvoller“ (nur Optik):
 * - Ferne Kulisse hinter den tiefsten Höhlen, die bisher eher leise waren: Aschefeld (Aschedünen, tote Bäume,
 *   Glutrisse, fallende Asche), Urfeuer (Basalt-Spitzen, Lavafälle, große Flammensäulen, Funkenflug) und Leere
 *   (Nebelwolken, Sternenfeld, Ringplanet, schwebende Inseln). Liegt als Parallax-Ebene zwischen Rückwand und
 *   Blöcken, man sieht sie durch die offenen Gänge.
 * - Kern-Naht: in der Kern-Tiefe des Laufs zieht sich ein glühender Riss quer durchs Feld; ist sie erreicht,
 *   leuchtet der Kern-Kristall darin. Warmes Licht steigt von unten auf, je näher man kommt.
 * - Kernbruch-Moment: Licht sammelt sich am Kern, Strahlen drehen sich, das Bild wird hell, der neue Lauf
 *   blendet mit einer Lichtwelle ein.
 * Kein Blinken (alles blendet weich über Sinus-Kurven), kein rnd(), nichts in update() → Bot bleibt gleich.
 * Statische Teile werden je Stil einmal in kleine Kacheln gemalt (wenige Zeichen-Aufrufe).
 */
import type { Game } from './game';
import { BLOCK } from './field';
import { h3 } from './ambience';
import { glow } from './glow';
import { FX } from './fx';
import { RectBatch } from './batch';
import { canKernbruch, kernDepth } from '../data/progress';
import { outlined } from './label';
import { dripSpots, dripWidth, rootFade } from './hoehlewand';

/** Höhlen mit ferner Kulisse (Ids aus CAVES in scenery.ts). */
export const VISTA_STYLES = ['asche', 'urfeuer', 'leere'] as const;
export type VistaStyle = typeof VISTA_STYLES[number];
const BORROW: Record<string, VistaStyle> = {};
export function vistaStyleOf(caveId: string): VistaStyle | null {
  return (VISTA_STYLES as readonly string[]).includes(caveId) ? caveId as VistaStyle : BORROW[caveId] ?? null;
}

/** Kachelgröße der Kulisse (Welt-Pixel) und Anzahl Varianten je Stil. */
export const TILE_W = 192, TILE_H = 144, VARIANTS = 4;
/** Wie stark die Kulisse der Kamera folgt (0 = klebt am Fels, 1 = steht am Bildschirm). */
const PAR = 0.35;

/** Welche Kachel-Variante an (tx, ty)? Rein, fest je Ort. */
export function tileVariant(style: VistaStyle, tx: number, ty: number): number {
  return Math.floor(h3(tx, ty, 300 + VISTA_STYLES.indexOf(style) * 7) * VARIANTS) % VARIANTS;
}

/** Seitlicher Versatz einer Kachel-Reihe (Pixel, 0..TILE_W). Rein, fest je Reihe. */
export function rowShift(style: VistaStyle, ty: number): number {
  return Math.floor(h3(ty, 17, 310 + VISTA_STYLES.indexOf(style) * 7) * TILE_W);
}

/** Zeile der Kern-Naht im Feld (erste Zeile, deren Tiefe die Kern-Tiefe erreicht) oder -1. Rein. */
export function kernRow(depth0: number, span: number, rows: number, kd: number): number {
  if (kd < depth0 || kd >= depth0 + span) return -1;
  for (let r = 0; r < rows; r++) if (depth0 + Math.floor((r * span) / rows) >= kd) return r;
  return -1;
}

/** Ablauf des Kernbruch-Moments (Sekunden). Rein, damit testbar. */
export const BREAK_CHARGE = 1.8, BREAK_WHITE = 0.7, BREAK_FADE = 1.8;
export const BREAK_PEAK = BREAK_CHARGE + BREAK_WHITE, BREAK_END = BREAK_PEAK + BREAK_FADE;
/** Höchste Deckkraft des warmen Dunkels bzw. des goldenen Kern-Scheins in der Überblendung. */
export const BREAK_DARK = 0.94, BREAK_CORE = 0.32;
/** Stärke der Überblendung (0..1) zur Zeit T: steigt weich an, bleibt kurz, klingt weich ab. */
export function breakWhite(T: number): number {
  if (T < BREAK_CHARGE) return 0;
  if (T < BREAK_PEAK) { const p = (T - BREAK_CHARGE) / BREAK_WHITE; return p * p * (3 - 2 * p); }
  if (T < BREAK_END) { const p = 1 - (T - BREAK_PEAK) / BREAK_FADE; return p * p * (3 - 2 * p); }
  return 0;
}

type Ctx = CanvasRenderingContext2D;
const breathe = (t: number, P: number, ph: number) => 0.5 + 0.5 * Math.sin(((t + ph * P) / P) * Math.PI * 2);
const q = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 20) / 20;
const BATCH = new RectBatch();
function fill(c: string, a: number, x: number, y: number, w: number, h: number) { a = q(a); if (a > 0) BATCH.add(`rgba(${c},${a})`, x, y, w, h); }

// ---------- Kacheln malen (einmal je Stil und Variante) ----------

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}
function px(x: Ctx, c: string, a: number, X: number, Y: number, w = 1, h = 1) { x.fillStyle = `rgba(${c},${a})`; x.fillRect(Math.round(X), Math.round(Y), w, h); }

/**
 * Deckkraft des Dünenkörpers in Kachel-Zeile y, wenn der Kamm bei `top` liegt: am Kamm voll, nach unten
 * immer dünner bis 0 an der Unterkante (Dunst in den Tälern). Rein.
 */
export function duneFade(y: number, top: number): number {
  const p = Math.max(0, Math.min(1, (y - top) / Math.max(1, TILE_H - top)));
  return 1 - p ** 1.4;
}

/** Aschefeld: Dünen-Kamm (trifft an den Kachelrändern immer dieselbe Höhe), tote Bäume, Ruinen, Glutrisse. */
function paintAsche(x: Ctx, v: number) {
  const W = TILE_W, H = TILE_H, r = (k: number) => h3(v, k, 811);
  // ferne Ascheschleier
  for (let k = 0; k < 3; k++) px(x, '150,130,140', 0.05, 0, 18 + k * 22 + Math.floor(r(k) * 8), W, 3 + Math.floor(r(k + 9) * 3));
  const base = 104, ridge = (X: number) => {
    const env = Math.sin((Math.PI * X) / W);
    return Math.round(base - env * (14 + r(1) * 16) - Math.sin(X * (0.05 + r(2) * 0.05) + r(3) * 6) * 5 * env);
  };
  for (let X = 0; X < W; X++) {
    const top = ridge(X);
    // Runde 22: der Dünenkörper verblasst nach unten im Dunst. Unten und oben ist die Kachel dann fast leer,
    // so stoßen zwei Kacheln übereinander ohne gerade Kante aneinander (vorher waagerechte Streifen).
    for (let Y = top; Y < H; Y++) px(x, '24,17,21', 0.92 * duneFade(Y, top), X, Y, 1, 1);
    px(x, '120,108,116', 0.75, X, top, 1, 1);
    if ((X * 7 + v * 3) % 11 === 0) px(x, '160,150,156', 0.5, X, top + 1, 1, 1);
    // Asche-Flecken im Dünenkörper
    if (h3(X, v, 812) < 0.08) { const Y = top + 4 + Math.floor(h3(X, v, 813) * (H - top - 6)); px(x, '70,60,66', 0.7 * duneFade(Y, top), X, Y, 2, 1); }
  }
  // Glutrisse im Dünenkörper
  // Runde 35: nur jede zweite Variante mit Glutrissen, weniger je Kachel (vorher Riss-Wellen im festen Takt)
  for (let k = 0; k < (v % 2 ? 2 : 0); k++) {
    let X = 16 + Math.floor(r(20 + k) * (W - 32)), Y = ridge(X) + 8 + Math.floor(r(30 + k) * 20);
    const len = 10 + Math.floor(r(40 + k) * 16);
    for (let s = 0; s < len; s++) {
      px(x, '255,110,40', 0.7, X, Y);
      if (s % 3 === 1) px(x, '255,210,120', 0.85, X, Y);
      X += 1; Y += h3(s, k + v * 9, 814) < 0.5 ? 0 : h3(s, k, 815) < 0.5 ? -1 : 1;
      if (X >= W - 2) break;
    }
  }
  // tote Bäume auf dem Kamm (mit Glut-Rand rechts)
  const trees = 1 + (v % 3 === 0 ? 1 : 0);
  for (let k = 0; k < trees; k++) {
    const X = 30 + Math.floor(r(50 + k) * (W - 60)), top = ridge(X), Ht = 26 + Math.floor(r(60 + k) * 24);
    for (let j = 0; j < Ht; j++) {
      const w = j < Ht * 0.35 ? 3 : j < Ht * 0.75 ? 2 : 1;
      px(x, '18,12,15', 0.95, X - (w >> 1), top - j, w, 1);
      if (j < Ht * 0.8) px(x, '255,120,50', 0.3, X - (w >> 1) + w, top - j, 1, 1);
    }
    for (let b = 0; b < 4; b++) {
      const by = top - Math.floor(Ht * (0.45 + b * 0.13)), dir = b % 2 ? 1 : -1, bl = 5 + Math.floor(r(70 + b + k * 5) * 8);
      for (let s = 0; s < bl; s++) px(x, '18,12,15', 0.95, X + dir * (s + 1), by - Math.floor(s * 0.7));
    }
  }
  // Ruinen-Säule (jede zweite Variante)
  if (v % 2 === 1) {
    const X = 14 + Math.floor(r(80) * (W - 40)), top = ridge(X + 4), Hs = 22 + Math.floor(r(81) * 14);
    px(x, '34,26,30', 0.95, X, top - Hs, 9, Hs);
    px(x, '120,108,116', 0.6, X, top - Hs, 9, 1);
    for (let j = 0; j < 4; j++) px(x, '18,12,15', 0.9, X + 2 + (j % 2) * 4, top - Hs - 1 - j, 2, 1);
    px(x, '255,120,50', 0.35, X + 9, top - Hs + 2, 1, Hs - 4);
  }
}

/** Über so viele Pixel blendet der Fuß der Basalt-Spitzen ein. */
const SPIKE_FOOT = 22;

/** Urfeuer: Basalt-Spitzen mit glühendem Rand, Lavafall mit Becken, Glut im Boden. */
function paintUrfeuer(x: Ctx, v: number, cave = false) {
  const W = TILE_W, H = TILE_H, r = (k: number) => h3(v, k, 821);
  // Runde 51: Basalt-Tropfsteine an der Decke, damit es Höhle ist und keine Bergkette vor rotem Himmel
  if (cave) hangDrips(x, v, 4, 14, 38, 1890, '34,8,10', '150,50,30', '20,4,6', '255,110,50');
  // Glutschein über dem Boden: in der Mitte am stärksten, an der Unterkante 0 (keine Kante zur nächsten Kachel)
  for (let k = 0; k < 8; k++) px(x, '255,80,40', 0.1 * Math.sin(((k + 0.5) / 8) * Math.PI), 0, H - 40 + k * 5, W, 5);
  // Basalt-Spitzen
  const n = 3 + (v % 2);
  for (let k = 0; k < n; k++) {
    const w = 10 + Math.floor(r(10 + k) * 12), X = Math.min(W - w - 4, 6 + Math.floor(((k + r(k)) / n) * (W - 30))), Hs = 40 + Math.floor(r(20 + k) * 60);
    for (let j = 0; j < Hs; j++) {
      const ww = Math.max(1, Math.round(w * (1 - j / Hs) ** 0.8));
      const xx = X + Math.round((w - ww) / 2 + Math.sin(j * 0.09 + k) * 1.5);
      // Runde 22: Fuß der Spitzen verblasst im Glutdunst, sonst endet jede Kachel-Reihe an einer geraden Linie
      const foot = Math.min(1, (j + 1) / SPIKE_FOOT);
      px(x, '38,8,10', 0.95 * foot, xx, H - 1 - j, ww, 1);
      px(x, '255,110,50', (0.55 - 0.3 * (j / Hs)) * foot, xx + ww, H - 1 - j, 1, 1);
      if (j % 9 === 4) px(x, '90,22,20', 0.9 * foot, xx + 1, H - 1 - j, Math.max(1, ww - 2), 1);
    }
  }
  // Lavafall (drei von vier Varianten): Spalte oben, Strahl, Becken unten
  if (v !== 2) {
    const X = 30 + Math.floor(r(40) * (W - 60)), y0 = 12 + Math.floor(r(41) * 20), y1 = H - 14;
    px(x, '30,6,8', 0.95, X - 5, y0 - 3, 13, 4);
    px(x, '255,140,60', 0.8, X - 3, y0 - 1, 9, 1);
    for (let y = y0; y < y1; y++) {
      const wob = Math.round(Math.sin(y * 0.2 + v) * 0.6);
      px(x, '255,90,30', 0.85, X - 1 + wob, y, 5, 1);
      px(x, '255,200,110', 0.9, X + wob, y, 2, 1);
    }
    for (let k = 0; k < 6; k++) px(x, '255,150,60', 0.75 - k * 0.1, X - 8 - k * 2, y1 + Math.min(k, 3), 20 + k * 4, 1);
  }
  // glühende Punkte am Boden
  for (let k = 0; k < 14; k++) px(x, '255,180,90', 0.6, Math.floor(r(60 + k) * W), H - 3 - Math.floor(r(80 + k) * 10), 1, 1);
}

/** Leere: dichtes Sternenfeld und schwebende Felsinseln mit leuchtender Oberkante. */
function paintLeere(x: Ctx, v: number) {
  const W = TILE_W, H = TILE_H;
  for (let k = 0; k < 70; k++) {
    const X = Math.floor(h3(k, v, 831) * W), Y = Math.floor(h3(k, v, 832) * H), a = 0.25 + h3(k, v, 833) * 0.5;
    px(x, h3(k, v, 834) < 0.3 ? '200,180,255' : h3(k, v, 834) < 0.45 ? '160,230,255' : '240,235,255', a, X, Y);
  }
  for (const [X, Y, w] of islandSpots(v)) {
    const depthH = Math.round(w * 0.6);
    for (let j = 0; j < depthH; j++) {
      const ww = Math.max(2, Math.round(w * (1 - j / depthH) ** 1.3)), xx = X + Math.round((w - ww) / 2 + Math.sin(j * 0.45 + X) * 1.5);
      px(x, j < 3 ? '150,120,230' : j < 6 ? '70,50,130' : '44,30,84', 0.97, xx, Y + j, ww, 1);
      if (j >= 3) { px(x, '110,90,200', 0.55, xx, Y + j, 1, 1); px(x, '20,12,44', 0.6, xx + ww - 1, Y + j, 1, 1); }
      if (j > 4 && j % 5 === 0) px(x, '90,70,170', 0.5, xx + 2, Y + j, Math.max(1, ww - 4), 1);
    }
    px(x, '235,220,255', 0.95, X + 1, Y - 1, w - 2, 1);
    // Kristalle oben
    for (let s = 0; s < 4; s++) {
      const cx = X + 3 + Math.floor(h3(s, v + X, 838) * (w - 6)), ch = 3 + Math.floor(h3(s, v + X, 839) * 6);
      px(x, s % 2 ? '170,230,255' : '210,180,255', 0.95, cx, Y - 1 - ch, 2, ch);
      px(x, '255,255,255', 0.85, cx, Y - 1 - ch, 1, 1);
    }
    // abbröckelnde Steinchen unter der Insel
    for (let s = 0; s < 4; s++) px(x, '90,70,160', 0.8, X + w / 2 - 5 + s * 3, Y + depthH + 3 + s * 4, 2, 2);
  }
}

// ---------- Runde 51: Höhle statt Landschaft (Wunsch der Person: keine Berge und Bäume in der Mine) ----------

/** Hängende Tropfsteine von der Kachel-Oberkante: Ansatz blendet ein, linke Kante hell, Spitze evtl. mit Glut/Kristall. */
function hangDrips(x: Ctx, v: number, n: number, minL: number, maxL: number, salt: number, body: string, edge: string, shade: string, tip?: string) {
  for (const [X, w, len] of dripSpots(v, n, TILE_W, minL, maxL, salt, h3)) {
    for (let j = 0; j < len; j++) {
      const ww = dripWidth(w, len, j), xx = X - (ww >> 1) + Math.round(Math.sin(j * 0.15 + X) * 0.6), f = rootFade(j);
      px(x, body, 0.95 * f, xx, j, ww, 1);
      px(x, edge, 0.6 * f, xx, j, 1, 1);
      if (ww > 2) px(x, shade, 0.7 * f, xx + ww - 1, j, 1, 1);
      if (ww > 3 && j % 7 === 3) px(x, shade, 0.5 * f, xx + 1, j, ww - 2, 1);
    }
    if (tip) { px(x, tip, 0.55, X, len, 1, 2); }
  }
}

/** Kegel vom Kachel-Boden (Tropfstein, Aschekegel): Fuß blendet im Dunst aus. */
function standDrips(x: Ctx, v: number, n: number, minL: number, maxL: number, salt: number, body: string, edge: string, shade: string) {
  for (const [X, w0, len] of dripSpots(v, n, TILE_W, minL, maxL, salt, h3)) {
    const w = w0 + 3;
    for (let j = 0; j < len; j++) {
      const ww = dripWidth(w, len, j), xx = X - (ww >> 1), f = rootFade(j);
      px(x, body, 0.9 * f, xx, TILE_H - 1 - j, ww, 1);
      px(x, edge, 0.4 * f, xx, TILE_H - 1 - j, 1, 1);
      if (ww > 2) px(x, shade, 0.6 * f, xx + ww - 1, TILE_H - 1 - j, 1, 1);
    }
  }
}

/** Gesteins-Schichten: wellige Bänder quer durch die Kachel (gleiche Höhe am linken und rechten Rand), weit weg vom oberen/unteren Rand. */
function strata(x: Ctx, v: number, salt: number, light: string, dark: string, n: number) {
  for (let k = 0; k < n; k++) {
    const y0 = 34 + k * Math.floor(76 / n) + Math.floor(h3(v, k, salt) * 10), amp = 2 + h3(v, k, salt + 1) * 4, ph = h3(v, k, salt + 2) * 6.28;
    const th = 2 + Math.floor(h3(v, k, salt + 3) * 3);
    for (let X = 0; X < TILE_W; X++) {
      const Y = Math.round(y0 + Math.sin((X / TILE_W) * Math.PI * 2 + ph) * amp + Math.sin((X / TILE_W) * Math.PI * 6 + ph * 2) * 1.2);
      if (h3(X >> 3, k + v * 7, salt + 4) < 0.18) continue; // Band reißt stückweise ab
      px(x, light, 0.22, X, Y, 1, 1);
      px(x, dark, 0.3, X, Y + 1, 1, th);
    }
  }
}

/** Aschefeld als Höhle: dunkle Decke mit Tropfsteinen, Aschekegel am Boden, Ascheschichten, wenige Glutrisse. */
function paintAscheHoehle(x: Ctx, v: number) {
  const W = TILE_W, r = (k: number) => h3(v, k, 811);
  strata(x, v, 1811, '120,104,112', '26,19,23', 3);
  hangDrips(x, v, 5, 24, 62, 1820, '24,17,21', '110,96,104', '14,9,12', '255,120,50');
  standDrips(x, v, 3, 18, 44, 1830, '28,20,24', '120,104,112', '16,11,14');
  // Asche-Flecken
  for (let k = 0; k < 18; k++) px(x, '70,60,66', 0.5, Math.floor(h3(k, v, 1840) * W), 24 + Math.floor(h3(k, v, 1841) * 96), 2, 1);
  // Glutriss in jeder zweiten Variante
  if (v % 2) {
    let X = 16 + Math.floor(r(20) * (W - 48)), Y = 70 + Math.floor(r(30) * 24);
    for (let s = 0; s < 18; s++) {
      px(x, '255,110,40', 0.6, X, Y);
      if (s % 4 === 1) px(x, '255,200,120', 0.7, X, Y);
      X += 1; Y += h3(s, v, 814) < 0.5 ? 0 : h3(s, v, 815) < 0.5 ? -1 : 1;
    }
  }
}

/** Leere als Höhle: violetter Kristallfels, hängende Kristall-Tropfsteine, Kristallkegel am Boden, Schichten mit Glimmer (keine schwebenden Inseln mehr). */
function paintLeereHoehle(x: Ctx, v: number) {
  const W = TILE_W;
  strata(x, v, 1851, '120,96,200', '22,14,44', 3);
  hangDrips(x, v, 5, 22, 58, 1860, '30,20,62', '150,120,230', '16,10,36', '200,180,255');
  standDrips(x, v, 3, 16, 40, 1870, '34,24,70', '160,130,240', '18,12,40');
  for (let k = 0; k < 16; k++) px(x, '150,130,220', 0.35, Math.floor(h3(k, v, 1880) * W), 20 + Math.floor(h3(k, v, 1881) * 100), 1, 1);
}

/** Schwebende Inseln je Leere-Variante: [x, y, Breite]. Rein. */
export function islandSpots(v: number): [number, number, number][] {
  const n = v === 3 ? 2 : 1, out: [number, number, number][] = [];
  for (let k = 0; k < n; k++) {
    // zwei Inseln teilen sich die Kachel nebeneinander; nichts ragt über den Rand (sonst Nähte zwischen Kacheln)
    const slot = TILE_W / n, w = n === 2 ? 30 + Math.floor(h3(v, k, 835) * 26) : 44 + Math.floor(h3(v, k, 835) * 36);
    const X = Math.round(k * slot + 8 + h3(v, k, 836) * (slot - w - 16)), Y = 22 + Math.floor(h3(v, k, 837) * (TILE_H - w * 0.6 - 52));
    out.push([X, Y, w]);
  }
  return out;
}

/** Ringplanet (selten, weit weg): pixelig gemalt, Sichel hell. */
function paintPlanet(v: number): HTMLCanvasElement {
  const R = 22 + v * 7, S = R * 4 + 8;
  const [c, x] = canvas(S, S);
  const cx = S / 2, cy = S / 2;
  const ring = (front: boolean) => {
    for (let a = 0; a < 360; a += 1.2) {
      const t = (a * Math.PI) / 180, rx = R * 1.85, ry = R * 0.42;
      const X = cx + Math.cos(t) * rx, Y = cy + Math.sin(t) * ry - Math.cos(t) * R * 0.15;
      if ((Math.sin(t) > 0) !== front) continue;
      px(x, front ? '220,200,255' : '130,110,200', front ? 0.7 : 0.45, X, Y, 2, 1);
    }
  };
  ring(false);
  for (let y = -R; y <= R; y++) for (let X = -R; X <= R; X++) {
    const d = X * X + y * y;
    if (d > R * R) continue;
    const lit = (X + y * 0.6) / R; // Licht oben links
    const band = Math.sin((y / R) * 5 + v) > 0.6;
    const col = lit < -0.45 ? '200,175,255' : lit < 0.1 ? (band ? '120,90,200' : '100,72,180') : lit < 0.55 ? '60,42,120' : '34,22,70';
    px(x, col, 0.95, cx + X, cy + y);
  }
  ring(true);
  return c;
}

/** Leuchtpunkte, die die Kulisse in die Licht-Ebene gibt (Welt-Koordinaten). */
interface Lit { x: number; y: number; r: number; c: string; a: number }

/** Weiche Mischung der vier Zellen um einen Punkt; ganz im Fels bleibt es sicher 0. Rein. */
export function viewShare(ax: number, ay: number, a: number, b: number, c: number, d: number): number {
  const v = (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay;
  return Math.max(0, (v - 0.5) * 2);
}

/** Sicherheits-Grenze: so hoch, dass auch weit rausgezoomt alle Lichter Platz haben (sonst wechseln sie beim Scrollen). */
const LITS_MAX = 400;

export class DeepVista {
  private tiles = new Map<string, HTMLCanvasElement[]>();
  private planets: HTMLCanvasElement[] = [];
  private lits: Lit[] = [];
  /** Kernbruch-Moment: Startzeit (performance.now) oder 0. */
  private breakAt = 0;

  constructor(private g: Game) {}

  /**
   * Zu Beginn jedes Bildes (game.render): Lichter neu sammeln. Runde 49: nicht an der Spielzeit festmachen, denn steht
   * das Spiel still (Kernbruch-Fenster, Intro), kamen sonst mit jedem Bild dieselben Lichter dazu und wurden immer greller.
   */
  begin() { this.lits.length = 0; }

  /** Runde 51: Höhle statt Landschaft (`?hoehle=0` zum Vergleich). */
  private get cave() { return this.g.scenery.caveOnly; }

  private tileSet(st: VistaStyle) {
    const cave = this.cave, key = st + (cave ? '|h' : '');
    let set = this.tiles.get(key);
    if (!set) {
      set = [];
      for (let v = 0; v < VARIANTS; v++) {
        const [c, x] = canvas(TILE_W, TILE_H);
        if (st === 'asche') (cave ? paintAscheHoehle : paintAsche)(x, v);
        else if (st === 'urfeuer') paintUrfeuer(x, v, cave);
        else (cave ? paintLeereHoehle : paintLeere)(x, v);
        set.push(c);
      }
      this.tiles.set(key, set);
    }
    return set;
  }

  /** Wird aus scenery.renderBack innerhalb des Clips einer Höhlen-Art aufgerufen (Rechteck = deren Umriss). */
  paint(out: Ctx, caveId: string, bx: number, by: number, bw: number, bh: number, soft?: HTMLCanvasElement) {
    const g = this.g, f = g.field;
    if (g.headless || g.zoom < 0.5) return;
    const st = vistaStyleOf(caveId);
    if (!st) return;
    const v = g.view;
    let x0 = Math.max(bx, v.x0), y0 = Math.max(by, v.y0), x1 = Math.min(bx + bw, v.x1), y1 = Math.min(by + bh, v.y1);
    if (soft) { x0 = Math.floor(Math.max(x0, f.left)); y0 = Math.floor(Math.max(y0, 0)); x1 = Math.ceil(Math.min(x1, f.left + f.width)); y1 = Math.ceil(Math.min(y1, f.height)); }
    if (x1 <= x0 || y1 <= y0) return;
    const t = g.time, lit0 = this.lits.length;
    // Runde 48: mit weicher Fläche entsteht die Kulisse erst auf einer Zwischen-Leinwand (1 Pixel = 1 Welt-Pixel, wiederverwendet)
    let ctx = out;
    if (soft) {
      const W = x1 - x0, H = y1 - y0;
      if (!this.tmp) this.tmp = canvas(W, H);
      const [c, x] = this.tmp;
      if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.clearRect(0, 0, W, H);
      x.setTransform(1, 0, 0, 1, -x0, -y0);
      ctx = x;
    }
    // Grund-Stimmung: Farbverlauf über das Feld (Runde 48: vorher über den sichtbaren Teil, die Farben wanderten beim Scrollen mit)
    const gr = ctx.createLinearGradient(0, 0, 0, f.height);
    // helle, dunstige Ferne hinter dunklen Umrissen: so wirkt die Kulisse groß und weit weg
    // Runde 51: in der Höhle dunkler und ohne helle Ferne (die las sich wie Himmel über einer Landschaft)
    if (this.cave) {
      if (st === 'asche') { gr.addColorStop(0, 'rgba(96,72,78,0.36)'); gr.addColorStop(0.6, 'rgba(130,74,56,0.32)'); gr.addColorStop(1, 'rgba(180,86,36,0.34)'); }
      else if (st === 'urfeuer') { gr.addColorStop(0, 'rgba(120,28,22,0.32)'); gr.addColorStop(0.55, 'rgba(190,56,26,0.3)'); gr.addColorStop(1, 'rgba(230,110,40,0.36)'); }
      else { gr.addColorStop(0, 'rgba(60,36,120,0.36)'); gr.addColorStop(0.5, 'rgba(76,40,140,0.3)'); gr.addColorStop(1, 'rgba(40,64,130,0.3)'); }
    } else if (st === 'asche') { gr.addColorStop(0, 'rgba(190,170,180,0.3)'); gr.addColorStop(0.5, 'rgba(210,140,120,0.3)'); gr.addColorStop(1, 'rgba(255,120,40,0.42)'); }
    else if (st === 'urfeuer') { gr.addColorStop(0, 'rgba(200,40,30,0.3)'); gr.addColorStop(0.55, 'rgba(255,80,30,0.32)'); gr.addColorStop(1, 'rgba(255,170,60,0.42)'); }
    else { gr.addColorStop(0, 'rgba(60,30,140,0.4)'); gr.addColorStop(0.5, 'rgba(90,40,170,0.3)'); gr.addColorStop(1, 'rgba(40,90,170,0.35)'); }
    ctx.fillStyle = gr;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

    // Leere: große Nebelwolken und ferner Ringplanet (eigenes, gröberes Raster, langsamere Parallaxe)
    if (st === 'leere') this.voidFar(ctx, x0, y0, x1, y1, t);

    // Kacheln mit Parallaxe
    const set = this.tileSet(st), ox = g.camX * PAR, oy = g.camY * PAR;
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ty0 = Math.floor((y0 - oy) / TILE_H), ty1 = Math.floor((y1 - oy) / TILE_H);
    // Runde 22: jede Kachel-Reihe seitlich versetzt, sonst stehen alle Kacheln in einem sichtbaren Raster
    for (let ty = ty0; ty <= ty1; ty++) {
      const sx = ox + rowShift(st, ty), tx0 = Math.floor((x0 - sx) / TILE_W), tx1 = Math.floor((x1 - sx) / TILE_W);
      for (let tx = tx0; tx <= tx1; tx++) {
      const vr = tileVariant(st, tx, ty), X = Math.round(sx + tx * TILE_W), Y = Math.round(oy + ty * TILE_H);
      ctx.drawImage(set[vr], X, Y);
      this.animTile(st, vr, X, Y, tx, ty, t);
      }
    }
    ctx.imageSmoothingEnabled = sm;
    // Schwebeteilchen über den sichtbaren Teil (fest je Index, wandern mit der Zeit)
    if (!g.fxLean) this.drift(st, x0, y0, x1, y1, t);
    BATCH.flush(ctx);
    if (soft) {
      const W = x1 - x0, H = y1 - y0, k = soft.width / f.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(soft, (x0 - f.left) * k, y0 * k, W * k, H * k, 0, 0, W, H);
      out.imageSmoothingEnabled = false;
      out.drawImage(this.tmp![0], 0, 0, W, H, x0, y0, W, H);
      out.imageSmoothingEnabled = sm;
    }
    // Runde 48: die Kulisse liegt HINTER dem Fels, ihr Licht also auch: nur wo man wirklich in die offene, aufgedeckte
    // Höhle dieser Art schaut (vorher wanderten orange Flecken beim Scrollen über dunklen Fels)
    let n = lit0;
    for (let i = lit0; i < this.lits.length; i++) {
      const l = this.lits[i];
      l.a *= this.seen(l.x, l.y, caveId);
      if (l.a > 0.01) this.lits[n++] = l;
    }
    this.lits.length = n;
  }
  private tmp: [HTMLCanvasElement, Ctx] | null = null;

  /** Wie frei man am Welt-Punkt auf die Kulisse schaut (0..1), weich über die Zellen gemischt, damit nichts aufspringt. */
  private seen(x: number, y: number, caveId: string): number {
    const g = this.g, f = g.field, fx = (x - f.left) / BLOCK - 0.5, fy = y / BLOCK - 0.5, c = Math.floor(fx), r = Math.floor(fy);
    const at = (cc: number, rr: number) => {
      if (cc < 0 || rr < 0 || cc >= f.cols || rr >= f.rows || !f.isOpen(f.at(cc, rr))) return 0;
      const px = f.left + (cc + 0.5) * BLOCK, py = (rr + 0.5) * BLOCK;
      return g.fogAt(px, py) || g.scenery.caveCell(cc, rr).id !== caveId ? 0 : 1;
    };
    return viewShare(fx - c, fy - r, at(c, r), at(c + 1, r), at(c, r + 1), at(c + 1, r + 1));
  }

  /** Bewegte Teile je Kachel: Flammensäulen im Urfeuer, Glut atmet im Aschefeld, helle Sterne in der Leere. */
  private animTile(st: VistaStyle, vr: number, X: number, Y: number, tx: number, ty: number, t: number) {
    const lit = this.lits.length < LITS_MAX;
    if (st === 'urfeuer') {
      // große Flammensäule (zwei von vier Varianten): Zeilen, deren Breite wie Feuer nach oben wandert
      if (vr === 1 || vr === 3) {
        const cx = X + 40 + Math.floor(h3(tx, ty, 841) * (TILE_W - 80)), base = Y + TILE_H - 2, Hf = 70 + Math.floor(h3(tx, ty, 842) * 50);
        const W0 = 9 + Math.floor(h3(tx, ty, 843) * 6);
        for (let j = 0; j < Hf; j += 2) {
          const p = j / Hf, w = Math.round(W0 * (1 - p) ** 0.7 * (0.7 + 0.3 * Math.sin(j * 0.18 - t * 4 + tx)));
          if (w <= 0) continue;
          const sway = Math.round(Math.sin(j * 0.05 - t * 1.3 + ty) * 4 * p), fade = 1 - p * 0.8;
          // drei Schichten: dunkelrot außen, orange, gelber Kern unten
          fill('200,40,30', 0.7 * fade, cx - w + sway, base - j, w * 2, 2);
          const w2 = Math.round(w * 0.62);
          if (w2 > 0) fill('255,120,40', 0.85 * fade, cx - w2 + sway, base - j, w2 * 2, 2);
          const w3 = Math.round(w * 0.3 * (1 - p * 1.4));
          if (w3 > 0) fill('255,220,120', 0.9 * fade, cx - w3 + sway, base - j, w3 * 2, 2);
        }
        if (lit) this.lits.push({ x: cx, y: base - Hf * 0.35, r: 60, c: '255,140,60', a: 0.22 + 0.06 * breathe(t, 3.1, h3(tx, ty, 844)) });
      }
      if (vr !== 2 && lit) {
        const lx = X + 30 + Math.floor(h3(vr, 40, 821) * (TILE_W - 60)) + 1;
        this.lits.push({ x: lx, y: Y + TILE_H - 14, r: 34, c: '255,120,50', a: 0.2 });
      }
    } else if (st === 'asche') {
      // Glut im Boden atmet: ein paar warme Punkte über dem Kamm, Licht dazu
      const ex = X + 20 + Math.floor(h3(tx, ty, 851) * (TILE_W - 40)), ey = Y + 100 + Math.floor(h3(tx, ty, 852) * 30);
      const b = breathe(t, 4.2, h3(tx, ty, 853));
      fill('255,140,60', 0.35 + 0.45 * b, ex, ey, 2, 1);
      fill('255,220,140', 0.25 + 0.5 * b, ex + 1, ey, 1, 1);
      if (lit) this.lits.push({ x: ex, y: ey, r: 48, c: '255,110,40', a: 0.16 + 0.12 * b });
    } else {
      if (lit && !this.cave) for (const [ix, iy, w] of islandSpots(vr)) this.lits.push({ x: X + ix + w / 2, y: Y + iy, r: w * 0.7, c: '180,150,255', a: 0.14 });
      for (let k = 0; k < (this.cave ? 2 : 5); k++) {
        const sx = X + Math.floor(h3(tx * 7 + k, ty, 861) * TILE_W), sy = Y + Math.floor(h3(tx, ty * 7 + k, 862) * TILE_H);
        const b = 0.35 + 0.65 * breathe(t, 4 + k, h3(tx, ty + k, 863));
        const c = k % 2 ? '220,200,255' : '200,240,255';
        fill(c, b, sx, sy, 1, 1);
        fill(c, b * 0.55, sx - 1, sy, 1, 1); fill(c, b * 0.55, sx + 1, sy, 1, 1);
        fill(c, b * 0.55, sx, sy - 1, 1, 1); fill(c, b * 0.55, sx, sy + 1, 1, 1);
      }
    }
  }

  /** Leere: Nebel (weiche Leucht-Flecken) und ein Ringplanet je großem Raster-Feld. */
  private voidFar(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, t: number) {
    const g = this.g, N = 260, P2 = 0.2, ox = g.camX * P2, oy = g.camY * P2;
    const cols = ['150,80,255', '80,160,255', '255,90,200', '120,110,255'];
    for (let ry = Math.floor((y0 - oy) / N) - 1; ry <= Math.floor((y1 - oy) / N) + 1; ry++)
      for (let rx = Math.floor((x0 - ox) / N) - 1; rx <= Math.floor((x1 - ox) / N) + 1; rx++) {
        const cx = ox + (rx + h3(rx, ry, 871)) * N, cy = oy + (ry + h3(rx, ry, 872)) * N, R = 90 + h3(rx, ry, 873) * 80;
        const drift = Math.sin(t * 0.05 + rx) * 6;
        glow(ctx, cx + drift, cy, R, cols[Math.floor(h3(rx, ry, 874) * 4)], (0.16 + 0.04 * breathe(t, 9, h3(rx, ry, 875))) * (this.cave ? 0.45 : 1));
      }
    // Runde 51: kein Ringplanet in der Höhle (Himmel)
    if (this.cave) return;
    if (!this.planets.length) for (let v = 0; v < 3; v++) this.planets.push(paintPlanet(v));
    const M = 520, P3 = 0.12, px0 = g.camX * P3, py0 = g.camY * P3;
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let ry = Math.floor((y0 - py0) / M) - 1; ry <= Math.floor((y1 - py0) / M); ry++)
      for (let rx = Math.floor((x0 - px0) / M) - 1; rx <= Math.floor((x1 - px0) / M); rx++) {
        if (h3(rx, ry, 881) > 0.7) continue;
        const pl = this.planets[Math.floor(h3(rx, ry, 882) * this.planets.length)];
        const X = Math.round(px0 + rx * M + 80 + h3(rx, ry, 883) * (M - 240)), Y = Math.round(py0 + ry * M + 40 + h3(rx, ry, 884) * (M - 200));
        ctx.globalAlpha = 0.9;
        ctx.drawImage(pl, X, Y);
        ctx.globalAlpha = 1;
        if (this.lits.length < LITS_MAX) this.lits.push({ x: X + pl.width / 2, y: Y + pl.height / 2, r: pl.width * 0.6, c: '170,140,255', a: 0.12 });
      }
    ctx.imageSmoothingEnabled = sm;
  }

  /** Fallende Asche, aufsteigende Funken, Sternenstaub: fest je Index, bewegt sich nur mit der Zeit. */
  private drift(st: VistaStyle, x0: number, y0: number, x1: number, y1: number, t: number) {
    const g = this.g, v = g.view, W = v.x1 - v.x0, H = v.y1 - v.y0;
    const n = Math.round(Math.min(220, (W * H) / 900) * FX.count);
    for (let i = 0; i < n; i++) {
      const a = h3(i, 1, 901), b = h3(i, 2, 902), sp = h3(i, 3, 903);
      let x: number, y: number, col: string, al: number, w = 1, h = 1;
      if (st === 'asche') {
        const ember = i % 7 === 0;
        const vy = ember ? -(5 + sp * 6) : 4 + sp * 7;
        y = v.y0 + ((((b * H + t * vy) % H) + H) % H);
        x = v.x0 + ((((a * W + Math.sin(t * 0.6 + i) * 6 + t * (ember ? 1 : 3)) % W) + W) % W);
        col = ember ? '255,150,60' : sp < 0.5 ? '230,222,228' : '180,170,178';
        al = ember ? 0.5 + 0.5 * breathe(t, 2 + sp, a) : 0.5 + 0.35 * sp;
        if (!ember && sp > 0.6) { w = 2; h = sp > 0.85 ? 2 : 1; }
      } else if (st === 'urfeuer') {
        const vy = -(10 + sp * 18);
        y = v.y0 + ((((b * H + t * vy) % H) + H) % H);
        x = v.x0 + ((((a * W + Math.sin(t * 1.1 + i) * 5) % W) + W) % W);
        const life = (y - v.y0) / H; // oben verglühen sie
        col = sp < 0.3 ? '255,240,170' : sp < 0.7 ? '255,170,70' : '255,90,40';
        al = 0.25 + 0.65 * life;
        if (sp > 0.85) { w = 2; h = 2; }
      } else {
        if (i % 2) continue; // Leere: weniger, langsamer Sternenstaub
        y = v.y0 + ((((b * H - t * (1.5 + sp * 2)) % H) + H) % H);
        x = v.x0 + ((((a * W + t * (2 + sp * 2)) % W) + W) % W);
        col = sp < 0.5 ? '210,190,255' : '180,240,255';
        al = 0.2 + 0.5 * breathe(t, 5 + sp * 3, a);
      }
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      fill(col, al, Math.round(x), Math.round(y), w, h);
    }
  }

  // ---------- Kern-Naht ----------

  /** Zeile der Kern-Naht im aktuellen Feld oder -1. */
  kernRow(): number {
    const f = this.g.field;
    return kernRow(f.depth0, f.span, f.rows, kernDepth(this.g.s));
  }

  /** Glühender Riss quer durchs Feld + Kern-Kristall (nach den Blöcken, vor den Krümeln). */
  renderFront(ctx: Ctx) {
    const g = this.g, f = g.field;
    if (g.headless) return;
    const r = this.kernRow();
    if (r < 0) return;
    const y = r * BLOCK, v = g.view;
    if (y < v.y0 - 40 || y > v.y1 + 40) return;
    const t = g.time, reached = canKernbruch(g.s);
    const b = breathe(t, 3.4, 0);
    const cMin = Math.max(0, Math.floor((v.x0 - f.left) / 4)), cMax = Math.min(Math.floor(f.width / 4), Math.ceil((v.x1 - f.left) / 4));
    // Zickzack-Riss: Pixel-Segmente je 4 px, fester Verlauf aus dem Hash
    for (let c = cMin; c < cMax; c++) {
      const X = f.left + c * 4, off = Math.round((h3(c, f.depth0, 911) - 0.5) * 4 + Math.sin(c * 0.3) * 1.5);
      const a0 = (reached ? 0.7 : 0.45) + 0.25 * b;
      fill('255,120,40', a0 * 0.6, X, y + off - 1, 4, 3);
      fill('255,200,110', a0, X, y + off, 4, 2);
      if (h3(c, f.depth0, 912) < 0.12) {
        // kleine Abzweigung nach oben/unten
        const dir = h3(c, f.depth0, 913) < 0.5 ? -1 : 1, len = 2 + Math.floor(h3(c, f.depth0, 914) * 4);
        for (let s = 1; s <= len; s++) fill('255,150,60', a0 * (1 - s / (len + 1)), X + s, y + off + dir * s * 2, 1, 2);
      }
    }
    // aufsteigende Funken über der Naht, wenn der Kern erreicht ist
    if (reached) {
      const W = f.width, n = Math.round(30 * FX.count);
      for (let i = 0; i < n; i++) {
        const a = h3(i, 7, 921), sp = h3(i, 8, 922), up = ((t * (6 + sp * 8) + a * 40) % 40);
        const X = f.left + a * W + Math.sin(t + i) * 3;
        if (X < v.x0 || X > v.x1) continue;
        fill(sp < 0.5 ? '255,220,140' : '255,170,80', 0.8 * (1 - up / 40), Math.round(X), Math.round(y - up), 1, 1);
      }
      this.crystal(ctx, f.left + f.width / 2, y, t);
    }
    BATCH.flush(ctx);
    // Schild am linken Feldrand
    ctx.save();
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    const txt = reached ? `KERN · ${kernDepth(g.s)} m · bereit` : `KERN · ${kernDepth(g.s)} m`;
    ctx.fillStyle = `rgba(255,${reached ? 210 : 170},${reached ? 130 : 90},${0.75 + 0.2 * b})`;
    const lx = Math.max(f.left + 3, v.x0 + 30);
    outlined(ctx, txt, lx, y - 3);
    ctx.restore();
  }

  /** Kern-Kristall: großer Edelstein mitten in der Naht, Facetten wandern langsam, Schein atmet. */
  private crystal(_ctx: Ctx, cx: number, cy: number, t: number) {
    const R = 12, spin = t * 0.6;
    for (let y = -R - 3; y <= R + 3; y++) {
      const half = Math.round((R + 3 - Math.abs(y)) * 0.62);
      for (let x = -half; x <= half; x++) {
        const edge = Math.abs(x) === half || Math.abs(y) >= R + 2;
        const facet = Math.floor((x / (half + 1) + Math.sin(spin) * 0.6 + 1) * 2);
        const col = edge ? '120,30,20' : y < -R * 0.3 ? (facet % 2 ? '255,240,190' : '255,210,130') : facet % 2 ? '255,150,60' : '255,110,40';
        fill(col, 0.95, Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
    fill('255,255,240', 0.6 + 0.35 * breathe(t, 2.6, 0.2), Math.round(cx - 2), Math.round(cy - R + 1), 2, 2);
  }

  /** Licht-Ebene (aus ambience.renderLight, Welt-Koordinaten): Kulissen-Lichter und warmes Licht vom Kern. */
  light(d: Ctx) {
    const g = this.g, t = g.time;
    for (const l of this.lits) glow(d, l.x, l.y, l.r, l.c, l.a);
    const r = this.kernRow(), f = g.field;
    if (r < 0) return;
    const y = r * BLOCK, v = g.view;
    if (y < v.y0 - 160 || y > v.y1 + 160) return;
    const reached = canKernbruch(g.s), b = breathe(t, 3.4, 0);
    const step = 36; // Runde 52: eng genug, sonst sieht man eine Reihe Lichtflecken statt eines Bandes
    for (let X = f.left + step / 2; X < f.left + f.width; X += step) {
      if (X < v.x0 - step || X > v.x1 + step) continue;
      glow(d, X, y + 10, 90, '255,120,50', ((reached ? 0.2 : 0.12) + 0.06 * b) * 0.5);
    }
    if (reached) {
      glow(d, f.left + f.width / 2, y, 80, '255,170,90', 0.25 + 0.1 * b);
    }
  }

  /** Lichtinseln in der Dunkelheit (x, y, Radius, Stärke): Kulissen-Lichter und die Kern-Naht. */
  darkLights(out: (x: number, y: number, r: number, a: number) => void) {
    const g = this.g;
    if (g.headless) return;
    for (const l of this.lits) out(l.x, l.y, l.r * 1.6, Math.min(0.6, l.a * 2.5));
    const r = this.kernRow();
    if (r < 0) return;
    const f = g.field, y = r * BLOCK, reached = canKernbruch(g.s);
    for (let X = f.left + 48; X < f.left + f.width; X += 96) out(X, y, reached ? 120 : 90, reached ? 0.55 : 0.35);
  }

  // ---------- Kernbruch-Moment ----------

  get breaking() { return this.breakAt > 0; }

  /**
   * Startet den Kernbruch-Moment: Licht sammelt sich, nach BREAK_PEAK s ist das Bild ganz hell, nach BREAK_END s
   * ist er vorbei. Der Aufrufer stellt dafür selbst Zeitgeber (laufen auch, wenn gerade nicht gezeichnet wird).
   */
  startBreak() {
    if (this.breakAt) return;
    this.breakAt = performance.now();
    const r = this.kernRow(), f = this.g.field;
    if (r >= 0) this.g.lookAt(f.left + f.width / 2, r * BLOCK);
  }

  /** Bildschirm-Ebene (#fx): Strahlen, Lichtsammlung, Überblendung, Lichtwelle. */
  renderBreak(ctx: Ctx, W: number, H: number, ui: number) {
    if (!this.breakAt) return;
    const T = (performance.now() - this.breakAt) / 1000, g = this.g, peaked = T >= BREAK_PEAK;
    if (T >= BREAK_END) { this.breakAt = 0; return; }
    // Kern-Punkt am Bildschirm (vor dem Höhepunkt: Kern-Naht, sonst Bildmitte)
    let cx = W / 2, cy = H / 2;
    const r = this.kernRow();
    if (!peaked && r >= 0) {
      const [sx, sy] = g.toScreen(g.field.left + g.field.width / 2, r * BLOCK);
      if (sx > -W && sx < 2 * W && sy > -H && sy < 2 * H) { cx = sx; cy = sy; }
    }
    const R = Math.hypot(W, H);
    ctx.save();
    if (T < BREAK_PEAK) {
      const p = Math.min(1, T / BREAK_CHARGE);
      g.shake = Math.max(g.shake, 1 + 3 * p);
      // Strahlen drehen sich langsam um den Kern
      ctx.globalCompositeOperation = 'lighter';
      const rays = 14, rot = T * 0.25;
      for (let i = 0; i < rays; i++) {
        const a = rot + (i / rays) * Math.PI * 2, wa = 0.05 + 0.03 * Math.sin(i * 1.7);
        const len = R * (0.25 + 0.75 * p);
        ctx.fillStyle = `rgba(255,${180 + (i % 3) * 20},110,${(0.08 + 0.14 * p).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - wa) * len, cy + Math.sin(a - wa) * len);
        ctx.lineTo(cx + Math.cos(a + wa) * len, cy + Math.sin(a + wa) * len);
        ctx.closePath();
        ctx.fill();
      }
      // Licht sammelt sich: Pixel-Funken fliegen zum Kern
      const n = Math.round(90 * Math.max(0.4, FX.count)), sz = Math.max(2, Math.round(2 * ui));
      for (let i = 0; i < n; i++) {
        const a = h3(i, 1, 931) * Math.PI * 2, ph = h3(i, 2, 932), d = (1 - ((T * 0.8 + ph) % 1)) * R * 0.55;
        ctx.fillStyle = `rgba(255,${200 + Math.floor(h3(i, 3, 933) * 55)},140,${(0.3 + 0.6 * p).toFixed(3)})`;
        ctx.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), sz, sz);
      }
      // großer Schein
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.15 + 0.5 * p * p));
      gr.addColorStop(0, `rgba(255,214,150,${(0.3 + 0.22 * p).toFixed(3)})`);
      gr.addColorStop(0.4, `rgba(255,140,60,${(0.16 * p).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      // Lichtwelle läuft vom Bildmittelpunkt nach außen, goldene Funken rieseln
      const p = (T - BREAK_PEAK) / BREAK_FADE;
      ctx.globalCompositeOperation = 'lighter';
      const rr = R * (0.1 + 0.9 * p), lw = Math.max(4, 10 * ui) * (1 - p);
      ctx.strokeStyle = `rgba(255,200,120,${(0.6 * (1 - p)).toFixed(3)})`;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      const n = Math.round(120 * Math.max(0.4, FX.count)), sz = Math.max(2, Math.round(3 * ui));
      for (let i = 0; i < n; i++) {
        const x = h3(i, 4, 941) * W + Math.sin(T * 2 + i) * 10 * ui, y = (h3(i, 5, 942) * 0.6 - 0.3 + p * (0.6 + h3(i, 6, 943) * 0.6)) * H;
        ctx.fillStyle = `rgba(255,${190 + Math.floor(h3(i, 7, 944) * 60)},120,${(0.8 * (1 - p)).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // Runde 26 (Wunsch der Person: keine „Flashbangs“): statt Weiß blendet das Bild in warmes Dunkel,
    // in der Mitte glimmt ein goldener Kern. Verdeckt den Wechsel in den neuen Lauf genauso.
    const wh = breakWhite(T);
    if (wh > 0) {
      ctx.fillStyle = `rgba(26,12,8,${(BREAK_DARK * wh).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      const core = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.min(W, H) * 0.55);
      core.addColorStop(0, `rgba(255,170,90,${(BREAK_CORE * wh).toFixed(3)})`);
      core.addColorStop(0.5, `rgba(200,90,40,${(BREAK_CORE * 0.35 * wh).toFixed(3)})`);
      core.addColorStop(1, 'rgba(120,40,20,0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, H);
    }
    // Schriftzug während des Höhepunkts
    if (T > BREAK_CHARGE + 0.2 && T < BREAK_END - 0.2) {
      const a = Math.min(1, (T - BREAK_CHARGE - 0.2) / 0.3, (BREAK_END - 0.2 - T) / 0.5);
      const size = Math.round(Math.min(96 * ui, W / 9));
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = `${size}px Silkscreen, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(6, size * 0.14);
      ctx.strokeStyle = '#3a1408';
      ctx.strokeText('KERNBRUCH', W / 2, H / 2);
      ctx.fillStyle = '#ff9a5a';
      ctx.fillText('KERNBRUCH', W / 2, H / 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}
