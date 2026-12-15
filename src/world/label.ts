// Lesbare Schrift in der Spielwelt: erst ein dunkler Rand, dann die Farbe darüber (Runde 11, Lesbarkeit).
/** Wie ctx.fillText, aber mit dunklem Umriss (Breite in Welt-Pixeln). Nutzt den aktuellen fillStyle. */
export function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width = 1.6) {
  const join = ctx.lineJoin, lw = ctx.lineWidth, st = ctx.strokeStyle;
  ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = 'rgba(14,8,24,0.88)';
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.lineJoin = join; ctx.lineWidth = lw; ctx.strokeStyle = st;
}
