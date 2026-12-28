/**
 * Runde 31 (Wunsch der Person: keine glatten Vektor-Linien und -Ringe, ruhig, Pixel-Art):
 * Linien, Ringe und Strahlen als echte Pixel im Welt-Raster. Rein (nur Punkte rechnen) + Zeichen-Helfer.
 */

/** Pixel eines Kreises (Mittelpunkt-Algorithmus), ganzzahlig. `gap` > 1 lässt Pixel aus (gepunkteter Ring). */
export function ringPixels(r: number, gap = 1): [number, number][] {
  const out: [number, number][] = [];
  r = Math.max(1, Math.round(r));
  let x = r, y = 0, err = 1 - r, n = 0;
  const seen = new Set<number>();
  const add = (px: number, py: number) => {
    const key = (px + 4096) * 8192 + (py + 4096);
    if (seen.has(key)) return;
    seen.add(key);
    out.push([px, py]);
  };
  while (x >= y) {
    if (n++ % gap === 0) {
      add(x, y); add(y, x); add(-y, x); add(-x, y);
      add(-x, -y); add(-y, -x); add(y, -x); add(x, -y);
    }
    y++;
    if (err < 0) err += 2 * y + 1;
    else { x--; err += 2 * (y - x) + 1; }
  }
  return out;
}

/** Pixel einer Linie (Bresenham) vom Anteil `from` bis `to` (0–1) der Strecke, ganzzahlig. */
export function linePixels(x1: number, y1: number, x2: number, y2: number, from = 0, to = 1): [number, number][] {
  const ax = Math.round(x1 + (x2 - x1) * from), ay = Math.round(y1 + (y2 - y1) * from);
  const bx = Math.round(x1 + (x2 - x1) * to), by = Math.round(y1 + (y2 - y1) * to);
  const out: [number, number][] = [];
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy, x = ax, y = ay;
  for (let guard = 0; guard < 4000; guard++) {
    out.push([x, y]);
    if (x === bx && y === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return out;
}

/** Ringe ab diesem Radius gepunktet (große Kreise sonst wie Vektor-Linien quer über das Bild). */
export const RING_DOT_R = 22;

/** Ring aus Pixeln zeichnen (Farbe/Alpha vorher setzen). Ein Pfad, ein Füll-Aufruf. */
export function drawPixelRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, size = 1) {
  const gap = r >= RING_DOT_R * 2 ? 3 : r >= RING_DOT_R ? 2 : 1;
  const x0 = Math.round(cx), y0 = Math.round(cy);
  ctx.beginPath();
  for (const [px, py] of ringPixels(r, gap)) ctx.rect(x0 + px, y0 + py, size, size);
  ctx.fill();
}

/** Strecke aus Pixeln (Anteil from–to), Breite `size` in ganzen Pixeln. */
export function drawPixelLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, from: number, to: number, size = 1) {
  if (to <= from) return;
  ctx.beginPath();
  const o = Math.floor(size / 2);
  for (const [px, py] of linePixels(x1, y1, x2, y2, from, to)) ctx.rect(px - o, py - o, size, size);
  ctx.fill();
}

/** Wandernder Funke: wo Kopf und Schwanz eines Strahls gerade sind (Anteile 0–1), aus dem Fortschritt q (0–1). */
export function pulseSpan(q: number, len: number, dash: number): [number, number] {
  const span = len <= 0 ? 1 : Math.min(1, dash / len);
  const head = Math.min(1, q * (1 + span));
  return [Math.max(0, head - span), head];
}
