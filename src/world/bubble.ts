/**
 * Runde 53 (Stil): eine gemeinsame Sprechblase für das Dorf (Bewohner, Dorfbrett-Bitten, Tiergarten-Tor).
 * Dunkler Rand #120c1c, warmes Creme statt Weiß, Licht oben, Schatten unten, Spitze unten in der Mitte.
 * Optional ein farbiger Innenrand (Gold = hier gibt es etwas).
 */
export const BUBBLE = { rand: '#120c1c', hell: '#fff2c8', grund: '#ecdcb8', schatten: '#c9b08a' } as const;

/** Blase mit Innenfläche (w × h) ab der linken oberen Ecke (x, y); Spitze unter der Mitte. */
export function drawBubbleBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rim?: string) {
  const cx = x + Math.floor(w / 2);
  ctx.fillStyle = BUBBLE.rand;
  ctx.fillRect(x, y - 1, w, h + 2); ctx.fillRect(x - 1, y, w + 2, h);
  ctx.fillRect(cx - 1, y + h + 1, 3, 1); ctx.fillRect(cx, y + h + 2, 1, 1);
  if (rim) {
    ctx.fillStyle = rim; ctx.fillRect(x, y, w, h);
    x += 1; y += 1; w -= 2; h -= 2;
  }
  ctx.fillStyle = BUBBLE.grund; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = BUBBLE.hell; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h - 1);
  ctx.fillStyle = BUBBLE.schatten; ctx.fillRect(x + 1, y + h - 1, w - 1, 1);
  ctx.fillStyle = rim ?? BUBBLE.schatten; ctx.fillRect(cx, y + h + (rim ? 1 : 0), 1, 1);
}

/** Kleines Holzschild für Text in der Welt (Runde 53b): Mitte (x, y), dunkler Rand, Licht oben, Schatten unten, zwei Nägel. */
export function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
  ctx.fillStyle = BUBBLE.rand; ctx.fillRect(x0, y0 - 1, w, h + 2); ctx.fillRect(x0 - 1, y0, w + 2, h);
  ctx.fillStyle = '#4a2c26'; ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#7a4c34'; ctx.fillRect(x0, y0, w, 1);
  ctx.fillStyle = '#341d1e'; ctx.fillRect(x0, y0 + h - 1, w, 1);
  ctx.fillStyle = '#3f2522';
  for (let i = 5; i < w - 6; i += 11) ctx.fillRect(x0 + i, y0 + 2 + (i * 7) % Math.max(1, h - 3), 5, 1);
  ctx.fillStyle = '#d8a050'; ctx.fillRect(x0 + 1, y0 + 1, 1, 1); ctx.fillRect(x0 + w - 2, y0 + 1, 1, 1);
}
