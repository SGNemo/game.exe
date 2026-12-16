// Vorberechnete weiche Lichtflecken. Ein neuer Radial-Verlauf pro Licht und Bild ist teuer,
// ein fertiges Bild zu stempeln fast kostenlos.
import { FX } from './fx';
import { sheets } from '../assets';

const cache = new Map<string, HTMLCanvasElement>();
const SIZE = 64;

/** Form des Verlaufs: 'soft' = heller Kern, langer Ausläufer; 'lin' = gleichmäßig nach außen. */
export type GlowShape = 'soft' | 'lin';

function sprite(rgb: string, shape: GlowShape): HTMLCanvasElement {
  const key = rgb + shape;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const x = c.getContext('2d')!;
  const h = SIZE / 2;
  const g = x.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, `rgba(${rgb},1)`);
  if (shape === 'soft') g.addColorStop(0.4, `rgba(${rgb},0.4)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, SIZE, SIZE);
  cache.set(key, c);
  return c;
}

/** Zeichnet additiv einen Lichtfleck mit Radius r und Stärke a (0..1) bei (x, y). */
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a = 1, shape: GlowShape = 'soft') {
  a *= FX.glow;
  if (r <= 0 || a <= 0.003) return;
  const pa = ctx.globalAlpha, op = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalAlpha = pa * Math.min(1, a);
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sprite(rgb, shape), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = pa;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = sm;
}

/** Runde 14 (Leistung): viele Lichtflecken auf einmal, Zeichen-Zustand nur einmal setzen (gleiches Bild wie glow je Fleck). */
export function glowMany(ctx: CanvasRenderingContext2D, list: [number, number, string, number, number?][], def = 0.55) {
  if (!list.length) return;
  const pa = ctx.globalAlpha, op = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  for (const [x, y, rgb, r, a0] of list) {
    const a = (a0 ?? def) * FX.glow;
    if (r <= 0 || a <= 0.003) continue;
    ctx.globalAlpha = pa * Math.min(1, a);
    ctx.drawImage(sprite(rgb, 'soft'), x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = pa;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = sm;
}

// ---------------- Runde 12: Pixel-Licht aus dem Sheet light_glow ----------------

/** Farbtöne des Sheets light_glow und ihr Rückfall als Verlauf, falls das Sheet fehlt. */
export type GlowTone = 'warm' | 'cool' | 'pink' | 'moss' | 'core' | 'void';
const TONE_RGB: Record<GlowTone, string> = { warm: '255,190,110', cool: '150,200,255', pink: '255,150,220', moss: '170,230,140', core: '255,120,70', void: '170,120,255' };

/**
 * Wie `glow`, aber als Pixel-Halo aus dem Sheet `light_glow` (Stufen statt glattem Verlauf, passt zur Pixel-Art).
 * Immer das erste Bild: kein Pulsieren, ruhiges Licht. Fehlt das Sheet, zeichnet es einen normalen Verlauf.
 */
export function glowPx(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tone: GlowTone = 'warm', a = 1) {
  const sh = sheets.light_glow, an = sh?.animations[tone];
  if (!sh || !an) { glow(ctx, x, y, r, TONE_RGB[tone], a); return; }
  a *= FX.glow;
  if (r <= 0 || a <= 0.003) return;
  const fi = an.frames[0];
  const sx = (fi % sh.cols) * sh.frameW, sy = Math.floor(fi / sh.cols) * sh.frameH;
  const pa = ctx.globalAlpha, op = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalAlpha = pa * Math.min(1, a);
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;
  // der Halo im Bild hat Radius ~15 von 16: auf r strecken
  const s = r / 15;
  ctx.drawImage(sh.img, sx, sy, sh.frameW, sh.frameH, x - 16 * s, y - 16 * s, 32 * s, 32 * s);
  ctx.globalAlpha = pa;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = sm;
}

const coneCache = new Map<string, HTMLCanvasElement>();
/**
 * Lichtkegel nach unten (Fackel an der Wand): weicher Fächer, oben schmal und hell, unten breit und schwach.
 * Additiv, als fertiges Bild zwischengespeichert. (x, y) = Spitze, w = Breite unten, h = Länge.
 */
export function glowCone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rgb: string, a = 1) {
  a *= FX.glow;
  if (a <= 0.003 || h <= 0 || typeof document === 'undefined') return;
  let c = coneCache.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 32; c.height = 48;
    const x2 = c.getContext('2d')!;
    const g = x2.createRadialGradient(16, 0, 0, 16, 0, 48);
    g.addColorStop(0, `rgba(${rgb},0.9)`);
    g.addColorStop(0.35, `rgba(${rgb},0.35)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x2.fillStyle = g;
    x2.beginPath();
    x2.moveTo(13, 0); x2.lineTo(19, 0); x2.lineTo(32, 48); x2.lineTo(0, 48); x2.closePath();
    x2.fill();
    coneCache.set(rgb, c);
  }
  const pa = ctx.globalAlpha, op = ctx.globalCompositeOperation, sm = ctx.imageSmoothingEnabled;
  ctx.globalAlpha = pa * Math.min(1, a);
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, x - w / 2, y, w, h);
  ctx.globalAlpha = pa;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = sm;
}
