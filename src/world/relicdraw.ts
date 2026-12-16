// Runde 20 (nur Optik): Mehrblock-Funde zeichnen. Platzierung und Pixel kommen rein aus relics.ts;
// hier: je Feld einmal platzieren, je Fund ein Bild zwischenspeichern, je Block das passende Stück darüber malen.
import { BLOCK, type Field } from './field';
import { CELL, placeRelics, relicChips, relicPixels, RELIC_KINDS, type Relic } from './relics';

export class Relics {
  /** Vergleich ohne Funde: ?funde=0 */
  on = typeof location === 'undefined' || !/[?&]funde=0/.test(location.search);
  list: Relic[] = [];
  private by: Int16Array = new Int16Array(0);
  private key = '';
  private imgs: (HTMLCanvasElement | null)[] = [];

  /** Funde des Feldes bestimmen (nur wenn sich das Feld geändert hat). */
  sync(f: Field, key: string) {
    if (key === this.key) return;
    this.key = key;
    this.imgs = [];
    this.list = !this.on ? [] : placeRelics({
      cols: f.cols, rows: f.rows, seed: f.seed, depth0: f.depth0,
      depthOf: y => f.rowDepth(y),
      ok: i => !f.solid[i] && !f.edge[i] && !f.vein[i] && !f.special[i] && f.link[i] < 0 && f.sideOf(i) === 0,
    });
    this.by = new Int16Array(f.cols * f.rows).fill(-1);
    this.list.forEach((r, k) => { for (const i of r.cells) this.by[i] = k; });
  }

  /** Fund an dieser Zelle (-1 = keiner) */
  at(i: number): number { return i >= 0 && i < this.by.length ? this.by[i] : -1; }

  private img(k: number, cols: number): HTMLCanvasElement | null {
    let cv = this.imgs[k];
    if (cv !== undefined) return cv;
    if (typeof document === 'undefined') return (this.imgs[k] = null);
    const r = this.list[k];
    const { W, H, px } = relicPixels(r, cols);
    cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
    this.imgs[k] = cv;
    return cv;
  }

  /** Stück des Fundes über einem gewöhnlichen Steinblock (x, y = Mitte des Blocks). */
  drawCell(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number) {
    const k = this.at(i);
    if (k < 0 || f.special[i] || f.vein[i]) return;
    const cv = this.img(k, f.cols);
    if (!cv) return;
    const r = this.list[k], cx = f.x(i) - r.x0, cy = f.y(i) - r.y0;
    ctx.drawImage(cv, cx * CELL, cy * CELL, CELL, CELL, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2), BLOCK, BLOCK);
  }

  /** Leuchtende Funde (Pilze, Kristalle, Meteorit, Glut): sanfter Schein je noch stehendem Block. */
  glows(f: Field, push: (x: number, y: number, rgb: string, r: number, a: number) => void, hidden: (i: number) => boolean, t: number) {
    for (const r of this.list) {
      const g = RELIC_KINDS[r.kind].glow;
      if (!g) continue;
      for (const i of r.cells) {
        if (!f.isAlive(i) || hidden(i) || f.special[i]) continue;
        const [x, y] = f.center(i);
        // ruhiges Atmen, kein Blinken
        push(x, y, g, 9, 0.16 + 0.04 * Math.sin(t * 0.5 + i));
      }
    }
  }

  /** Farben für Bruchstücke, wenn ein Block mit Fund bricht (sonst null). */
  chips(i: number): string[] | null {
    const k = this.at(i);
    return k < 0 ? null : relicChips(this.list[k].kind);
  }
}
