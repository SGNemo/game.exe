// Runde 15: Zeichen über anklickbaren Orten (nur Optik): goldener Pfeil „hier ist etwas kaufbar“
// und der Hover-Umriss (goldene Ecken), wenn die Maus über einem Ort steht.

/** Goldener Pfeil nach unten, Spitze bei (x, y). Kein Blinken, das Wippen macht der Aufrufer. */
export function goldArrow(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  x = Math.round(x); y = Math.round(y);
  const r = (dx: number, dy: number, w: number, h: number) => ctx.fillRect(x + dx * s, y + dy * s, w * s, h * s);
  ctx.fillStyle = '#1a0f2c';
  // gerade Breiten, genau mittig um x (vorher hing der Pfeil einen halben Pixel nach rechts)
  r(-5, -5, 10, 2); r(-4, -3, 8, 1); r(-3, -2, 6, 1); r(-2, -1, 4, 1);
  ctx.fillStyle = '#ffd166';
  r(-4, -5, 8, 1); r(-3, -4, 6, 1); r(-2, -3, 4, 1); r(-1, -2, 2, 1);
  ctx.fillStyle = '#fff3c8'; r(-4, -5, 2, 1);
}

/** Goldene Ecken um einen Ort (Welt-Pixel). Atmet ganz sanft, blinkt nicht. */
export function hoverFrame(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: number) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const L = Math.max(3, Math.min(6, Math.round(Math.min(x1 - x0, y1 - y0) / 5)));
  const a = 0.8 + 0.15 * Math.sin(t * 2);
  const corners = (dx: number, dy: number) => {
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      const px = cx + dx, py = cy + dy;
      ctx.fillRect(sx > 0 ? px : px - L + 1, py, L, 1);
      ctx.fillRect(px, sy > 0 ? py : py - L + 1, 1, L);
    }
  };
  ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#1a0f2c'; corners(1, 1);
  ctx.globalAlpha = a; ctx.fillStyle = '#ffd166'; corners(0, 0);
  ctx.globalAlpha = 1;
}
