// Runde 20 (nur Optik, Wunsch der Person): Mehrblock-Motive in der Höhlen-Rückwand. Platzierung und Pixel kommen
// rein aus relics.ts; hier: je Feld einmal platzieren, je Motiv ein Bild zwischenspeichern und hinter die Blöcke malen.
// Die Blöcke davor decken es zu – sichtbar wird es Stück für Stück, wenn die Krümel graben.
import { BLOCK, type Field } from './field';
import { embedPixels, placeRelics, relicPixels, RELIC_KINDS, type Relic } from './relics';

/** Rand der Felsplatte um einen Fund (Pixel) */
const PAD = 9;

export class Relics {
  /** Vergleich ohne Funde: ?funde=0 */
  // Runde 21 (Person: „will ich so gar nicht“): standardmäßig aus, zum Ansehen ?funde=1
  on = typeof location !== 'undefined' && /[?&]funde=1/.test(location.search);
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
      ok: i => !f.solid[i] && !f.edge[i] && f.sideOf(i) === 0,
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
    const raw = relicPixels(r, cols);
    const { W, H, px } = embedPixels(raw.px, raw.W, raw.H, r.v, PAD);
    cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
    this.imgs[k] = cv;
    return cv;
  }

  /** Alle Motive im Bild in die Rückwand malen (vor den Blöcken, die es zudecken). */
  drawBack(ctx: CanvasRenderingContext2D, f: Field, v: { x0: number; x1: number; y0: number; y1: number }) {
    if (!this.list.length) return;
    ctx.globalAlpha = 0.85;
    this.list.forEach((r, k) => {
      const L = f.left + r.x0 * BLOCK, T = r.y0 * BLOCK;
      if (L - PAD > v.x1 || T - PAD > v.y1 || L + r.w * BLOCK + PAD < v.x0 || T + r.h * BLOCK + PAD < v.y0) return;
      // erst zeichnen, wenn davor etwas offen ist (spart Bilder für zugedeckte Motive)
      if (!r.cells.some(i => !f.isAlive(i))) return;
      const cv = this.img(k, f.cols);
      if (cv) ctx.drawImage(cv, L - PAD, T - PAD);
    });
    ctx.globalAlpha = 1;
  }

  /** Leuchtende Funde (Pilze, Kristalle, Meteorit, Glut): sanfter Schein je noch stehendem Block. */
  glows(f: Field, push: (x: number, y: number, rgb: string, r: number, a: number) => void, hidden: (i: number) => boolean, t: number) {
    for (const r of this.list) {
      const g = RELIC_KINDS[r.kind].glow;
      if (!g) continue;
      for (const i of r.cells) {
        if (f.isAlive(i) || f.solid[i] || hidden(i)) continue;
        const [x, y] = f.center(i);
        // ruhiges Atmen, kein Blinken
        push(x, y, g, 9, 0.16 + 0.04 * Math.sin(t * 0.5 + i));
      }
    }
  }

}
