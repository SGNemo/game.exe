// Vorberechnete weiche Lichtflecken. Ein neuer Radial-Verlauf pro Licht und Bild ist teuer,
// ein fertiges Bild zu stempeln fast kostenlos.
import { FX } from './fx';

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
