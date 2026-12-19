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

/** Runde 29: Auswahlrahmen um ein angeklicktes Gebäude: durchgehende dünne Linie mit Kerben-Ecken (Pixel, keine runden Ecken),
 *  warmer Bodenschein darunter und ein kleiner Pfeil oben. Atmet langsam, blinkt nicht. */
export function selectFrame(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: number) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const a = 0.78 + 0.12 * Math.sin(t * 1.6);
  // weicher Schein am Boden (Ellipse aus Streifen, damit es pixelig bleibt)
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2 + 4;
  for (let k = 0; k < 4; k++) {
    ctx.globalAlpha = 0.09 * a * (4 - k) / 4;
    ctx.fillStyle = '#ffc46b';
    const w = Math.round(hw * (1 - k * 0.18));
    ctx.fillRect(Math.round(cx - w), y1 - 1 + k, w * 2, 1);
  }
  const edges = (dx: number, dy: number) => {
    // Kanten mit 1 Pixel Kerbe an jeder Ecke
    ctx.fillRect(x0 + 2 + dx, y0 + dy, x1 - x0 - 3, 1);
    ctx.fillRect(x0 + 2 + dx, y1 + dy, x1 - x0 - 3, 1);
    ctx.fillRect(x0 + dx, y0 + 2 + dy, 1, y1 - y0 - 3);
    ctx.fillRect(x1 + dx, y0 + 2 + dy, 1, y1 - y0 - 3);
    ctx.fillRect(x0 + 1 + dx, y0 + 1 + dy, 1, 1); ctx.fillRect(x1 - 1 + dx, y0 + 1 + dy, 1, 1);
    ctx.fillRect(x0 + 1 + dx, y1 - 1 + dy, 1, 1); ctx.fillRect(x1 - 1 + dx, y1 - 1 + dy, 1, 1);
  };
  ctx.globalAlpha = 0.7 * a; ctx.fillStyle = '#1a0f2c'; edges(1, 1);
  ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#ffd166'; edges(0, 0);
  // hellere Eck-Winkel
  ctx.globalAlpha = a; ctx.fillStyle = '#ffe9b0';
  const L = Math.max(3, Math.min(6, Math.round((x1 - x0) / 6)));
  ctx.fillRect(x0 + 2, y0, L, 1); ctx.fillRect(x0, y0 + 2, 1, L);
  ctx.fillRect(x1 - 1 - L, y0, L, 1); ctx.fillRect(x1, y0 + 2, 1, L);
  ctx.fillRect(x0 + 2, y1, L, 1); ctx.fillRect(x0, y1 - 1 - L, 1, L);
  ctx.fillRect(x1 - 1 - L, y1, L, 1); ctx.fillRect(x1, y1 - 1 - L, 1, L);
  ctx.globalAlpha = 1;
}
