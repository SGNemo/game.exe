// Lesbare Schrift in der Spielwelt: erst ein dunkler Rand, dann die Farbe darüber (Runde 11, Lesbarkeit).
/** Ab hier (Vergrößerung) blendet die Spielstube ihre Neben-Beschriftungen aus. */
export const LABEL_NEAR = 1.7;
// Beim Rauszoomen wächst die Schrift mit, damit sie am Bildschirm nie kleiner als MIN_PX (bei 720p) wird.
const MIN_PX = 11;

/**
 * Wie ctx.fillText, aber mit dunklem Umriss (Breite in Welt-Pixeln). Nutzt den aktuellen fillStyle.
 * `maxGrow` (Runde 47): Neben-Beschriftungen, die beim Rauszoomen weiter als das wachsen müssten, fallen weg,
 * sonst liegen sie übereinander.
 */
export function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width = 1.6, maxGrow = Infinity) {
  const join = ctx.lineJoin, lw = ctx.lineWidth, st = ctx.strokeStyle;
  const m = ctx.getTransform(), sc = Math.hypot(m.a, m.b) || 1;
  const fpx = parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? '8');
  const cv = ctx.canvas as HTMLCanvasElement;
  const res = cv.clientWidth ? cv.width / cv.clientWidth : 1;           // Render-Auflösung je CSS-Pixel
  const ui = cv.clientHeight ? Math.max(1, (cv.clientHeight / 720) * 0.8) : 1;
  const k = Math.max(1, (MIN_PX * res * ui) / (fpx * sc));
  if (k > maxGrow) return;
  ctx.save();
  ctx.translate(x, y); if (k > 1) ctx.scale(k, k);
  ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = 'rgba(14,8,24,0.88)';
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
  ctx.restore();
  ctx.lineJoin = join; ctx.lineWidth = lw; ctx.strokeStyle = st;
}
