// Schlanke Fassung: in der Mine sieht man, welchen Traum des Ur-Krümels man gerade nachgräbt (nur Optik).
// Je Traum ein Ding auf Böden, eins an Decken und eine kleine Traumblase, die langsam durch offene Höhlen steigt (Sheet `traumdeko`).
// Plätze fest aus der Zelle, Blasen fest aus der Spielzeit: kein Zufallswurf, im Bot läuft nichts davon.
import { drawSprite, hasAnim } from '../assets';
import { traeumeVon } from '../data/schlank';
import { BLOCK } from './field';
import type { Game } from './game';

export const BODEN_ANTEIL = 0.26, DECKE_ANTEIL = 0.22, BLASEN_FELD: readonly [number, number] = [9, 7], BLASEN_SEC = 16;
const h3 = (a: number, b: number, c: number) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };

/** Rein: gehört an diese Zelle etwas aus dem Traum? Nie zwei gleiche Dinge direkt nebeneinander. */
export function traumPlatz(x: number, reihe: number, art: 'boden' | 'decke'): boolean {
  const n = art === 'boden' ? 5 : 9, an = art === 'boden' ? BODEN_ANTEIL : DECKE_ANTEIL, h = h3(x, reihe, n);
  return h < an && h < h3(x - 1, reihe, n) && h <= h3(x + 1, reihe, n);
}
/** Rein: wo ist die Blase eines Feldes gerade (0 bis 1 nach oben) und wie deutlich? null = hier steigt keine. */
export function traumBlase(fx: number, fy: number, t: number): { x: number; hoch: number; a: number } | null {
  if (h3(fx, fy, 21) > 0.5) return null;
  const u = (t / BLASEN_SEC + h3(fx, fy, 22)) % 1;
  return { x: 0.15 + h3(fx, fy, 23) * 0.7, hoch: u, a: Math.min(1, u * 6, (1 - u) * 6) };
}

export function renderTraum(ctx: CanvasRenderingContext2D, g: Game) {
  const tr = traeumeVon(g.s), f = g.field, v = g.view;
  if (!tr.length || !hasAnim('traumdeko', tr[0].id + '_boden') || g.zoom < 1.4 || v.y1 < 0 || v.y0 > f.height) return;
  const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
  const r0 = Math.max(0, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
  const frei = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
  const von = (n: number) => tr[Math.abs(n) % tr.length].id; // zwei Träume auf einmal: gemischt
  const fackeln = g.shownTorches();
  for (let y = r0; y <= r1; y++) {
    const reihe = f.layer * 41 + y;
    for (let x = c0; x <= c1; x++) {
      const bo = y < f.rows - 1 && traumPlatz(x, reihe, 'boden'), de = y > 0 && traumPlatz(x, reihe, 'decke');
      if ((!bo && !de) || !frei(x, y)) continue;
      const cx = f.left + x * BLOCK + BLOCK / 2, cy = y * BLOCK + BLOCK / 2;
      if (g.fogAt(cx, cy) || fackeln.some(([X, Y]) => Math.abs(X - cx) < BLOCK * 1.2 && Math.abs(Y - cy) < BLOCK * 1.2)) continue;
      const unten = f.at(x, y + 1), oben = f.at(x, y - 1);
      if (bo && unten >= 0 && (f.isAlive(unten) || f.solid[unten]) && !g.rockscape.dingAuf(x, y + 1) && !g.rockscape.sceneNear(x, y, 1) && !f.build[f.at(x, y)] && !g.rockscape.busyAbove({ id: '' as never, x, y: y + 1, w: 1 })) drawSprite(ctx, 'traumdeko', von(x + y) + '_boden', 0, cx, cy);
      else if (de && oben >= 0 && (f.isAlive(oben) || f.solid[oben])) drawSprite(ctx, 'traumdeko', von(x + y) + '_decke', 0, cx, cy);
    }
  }
  const [bw, bh] = BLASEN_FELD;
  for (let fy = Math.floor(r0 / bh); fy <= Math.floor(r1 / bh) + 1; fy++) for (let fx = Math.floor(c0 / bw); fx <= Math.floor(c1 / bw); fx++) {
    const b = traumBlase(fx, fy + f.layer * 13, g.time);
    if (!b) continue;
    const X = f.left + (fx + b.x) * bw * BLOCK + Math.sin(g.time * 0.7 + fx * 2.1 + fy) * 5, Y = (fy + 1 - b.hoch) * bh * BLOCK;
    // nur in offener Höhle: rundum ein Block Platz, sonst wäre sie halb im Fels
    const zx = Math.floor((X - f.left) / BLOCK), platz = (yy: number) => {
      const zy = Math.floor(yy / BLOCK);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!frei(zx + dx, zy + dy)) return 0;
      return 1;
    };
    if (g.fogAt(X, Y) || !platz(Y)) continue;
    // vor einem Hindernis wird sie blass, statt auf einmal zu verschwinden
    ctx.globalAlpha = Math.max(0.2, Math.round(b.a * (platz(Y - 8) + platz(Y + 8) + platz(Y - 14) + platz(Y + 14))) / 4) * 0.9;
    drawSprite(ctx, 'traumdeko', von(fx + fy) + '_blase', 0, Math.round(X), Math.round(Y));
    ctx.globalAlpha = 1;
  }
}
