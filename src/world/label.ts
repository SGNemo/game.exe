// Lesbare Schrift in der Spielwelt: erst ein dunkler Rand, dann die Farbe darüber (Runde 11, Lesbarkeit).
// Beim Rauszoomen wächst die Schrift mit, damit sie am Bildschirm nie kleiner als MIN_PX (bei 720p) wird.
const MIN_PX = 11;

/** Wie ctx.fillText, aber mit dunklem Umriss (Breite in Welt-Pixeln). Nutzt den aktuellen fillStyle. */
export function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width = 1.6) {
  const join = ctx.lineJoin, lw = ctx.lineWidth, st = ctx.strokeStyle;
  const m = ctx.getTransform(), sc = Math.hypot(m.a, m.b) || 1;
  const fpx = parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? '8');
  const cv = ctx.canvas as HTMLCanvasElement;
  const res = cv.clientWidth ? cv.width / cv.clientWidth : 1;           // Render-Auflösung je CSS-Pixel
  const ui = cv.clientHeight ? Math.max(1, (cv.clientHeight / 720) * 0.8) : 1;
  const k = Math.max(1, (MIN_PX * res * ui) / (fpx * sc));
  ctx.save();
  ctx.translate(x, y); if (k > 1) ctx.scale(k, k);
  ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = 'rgba(14,8,24,0.88)';
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
  ctx.restore();
  ctx.lineJoin = join; ctx.lineWidth = lw; ctx.strokeStyle = st;
}
