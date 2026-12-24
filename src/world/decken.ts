// Schlanke Fassung: Steindecken im Feld (nur Optik). Das Gestein selbst wählt field.ts (zwei Zonen tiefer, darum hebt es sich ab).
// Hier kommt dazu: eine dunkle Fuge oben und unten, helle Kante im Licht und je Sorte eigene Zeichen, in den Stein geritzt:
// Wucht = Risse, Knall = Löcher mit Bröckchen, Klang = kleine Kristalle. Alles aus fester Saat, nichts blinkt.
import { DECKE_NAME, schwaeche, type Tag } from '../data/schlank';
import { BLOCK } from './field';
import { outlined } from './label';
import type { Game } from './game';

const h = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** [dunkel, mittel, hell] der Zeichen je Sorte */
const PAL: Record<Tag, [string, string, string]> = {
  wucht: ['#1a1220', '#3a2c40', '#b99a78'],
  knall: ['#1c0f16', '#5a2c26', '#d9805a'],
  klang: ['#16203a', '#3f78a8', '#a8e0f4'],
};
type P = [number, number, number, number, 0 | 1 | 2]; // x, y, b, h, Farbe (im 16er-Raster)
const ZEICHEN: Record<Tag, P[][]> = {
  wucht: [
    [[3, 2, 1, 3, 0], [4, 5, 1, 2, 0], [5, 7, 2, 1, 0], [7, 8, 1, 3, 0], [8, 11, 1, 2, 0], [6, 9, 1, 1, 1], [4, 4, 1, 1, 2], [8, 8, 1, 2, 2]],
    [[12, 3, 1, 2, 0], [11, 5, 1, 2, 0], [9, 7, 2, 1, 0], [8, 8, 1, 2, 0], [6, 10, 2, 1, 0], [12, 5, 1, 1, 2], [9, 8, 1, 1, 2]],
    [[2, 9, 3, 1, 0], [5, 8, 2, 1, 0], [7, 7, 1, 1, 0], [8, 6, 3, 1, 0], [11, 5, 2, 1, 0], [5, 9, 2, 1, 2], [8, 7, 3, 1, 2]],
  ],
  knall: [
    [[4, 4, 4, 3, 0], [5, 3, 2, 1, 0], [5, 7, 3, 1, 1], [4, 5, 1, 1, 1], [10, 9, 2, 2, 0], [10, 11, 2, 1, 2], [12, 5, 1, 1, 1]],
    [[8, 5, 4, 3, 0], [9, 8, 2, 1, 1], [8, 4, 3, 1, 1], [3, 10, 2, 1, 0], [3, 11, 2, 1, 2], [13, 11, 1, 1, 1]],
    [[5, 8, 3, 3, 0], [5, 11, 3, 1, 2], [11, 4, 2, 2, 0], [11, 6, 2, 1, 1], [2, 4, 1, 1, 1]],
  ],
  klang: [
    [[5, 4, 1, 1, 2], [4, 5, 3, 2, 1], [5, 5, 1, 3, 2], [4, 7, 3, 2, 1], [5, 9, 1, 2, 1], [11, 9, 1, 3, 1], [11, 9, 1, 1, 2]],
    [[10, 3, 1, 1, 2], [9, 4, 3, 4, 1], [10, 4, 1, 3, 2], [10, 8, 1, 2, 1], [4, 10, 1, 2, 1], [4, 10, 1, 1, 2]],
    [[7, 6, 1, 1, 2], [6, 7, 3, 3, 1], [7, 7, 1, 2, 2], [7, 10, 1, 1, 1], [3, 4, 1, 2, 1], [12, 11, 1, 1, 2]],
  ],
};

export function renderDecken(ctx: CanvasRenderingContext2D, g: Game) {
  const f = g.field, bank = g.s.run.bank;
  let y0 = -1, y1 = -1, k = -1;
  for (let y = 0; y < f.rows; y++) {
    const n = f.deckeReihe(y);
    if (n >= 0) { if (y0 < 0) y0 = y; y1 = y; k = n; }
  }
  if (y0 < 0) return;
  const tag = schwaeche(bank?.seed ?? 0, k), pal = PAL[tag], S = BLOCK / 16;
  let links = -1;
  ctx.save();
  for (let y = y0; y <= y1; y++) for (let x = 0; x < f.cols; x++) {
    const i = f.at(x, y);
    if (i < 0 || !f.isAlive(i) || f.decke(i) < 0) continue;
    const [cx, cy] = f.center(i), px = cx - BLOCK / 2, py = cy - BLOCK / 2;
    if (!g.onScreen(cx, cy)) continue;
    if (links < 0 && y === y0) links = px;
    // Fugen: obere Kante mit Licht, untere dunkel, nur am Rand der Decke
    if (y === y0) { ctx.fillStyle = pal[0]; ctx.fillRect(px, py, BLOCK, 2 * S); ctx.fillStyle = pal[2]; ctx.globalAlpha = 0.55; ctx.fillRect(px, py + 2 * S, BLOCK, S); ctx.globalAlpha = 1; }
    if (y === y1) { ctx.fillStyle = pal[0]; ctx.fillRect(px, py + BLOCK - 2 * S, BLOCK, 2 * S); }
    const r = h(f.seed + x * 7.3 + y * 31.7);
    if (r < 0.28) continue; // manche Steine bleiben ruhig
    ctx.globalAlpha = 0.85;
    for (const [a, b, w, hh, c] of ZEICHEN[tag][Math.floor(r * 97) % 3]) { ctx.fillStyle = pal[c]; ctx.fillRect(px + a * S, py + b * S, w * S, hh * S); }
    ctx.globalAlpha = 1;
  }
  if (links >= 0) {
    const [, cy] = f.center(f.at(0, y0));
    if (!g.fogAt(f.left + f.width / 2, cy)) {
      ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = pal[2];
      outlined(ctx, DECKE_NAME[tag], f.left + f.width / 2, cy - BLOCK * 0.75, 1.6, 3);
    }
  }
  ctx.restore();
}
