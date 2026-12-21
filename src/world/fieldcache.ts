// Runde 14 (Leistung, nur Technik): Zwischenspeicher für die ruhenden Blöcke im Feld.
// Das Feld besteht im Late-Game aus tausenden Blöcken, und jeder brauchte pro Bild 3-6 Zeichen-Aufrufe
// (Bild, Abdunkeln, Schicht-Band, Riss, Kantenlicht, Fugen). Gewöhnliche Blöcke ändern sich aber selten.
// Darum: Feld in Kacheln zu 8x8 Blöcken teilen, jede Kachel einmal in ein eigenes Bild malen (1 Welt-Pixel =
// 1 Bild-Pixel) und nur neu malen, wenn sich in ihr (oder am Rand daneben) etwas geändert hat. Alles, was sich
// bewegt oder leuchtet (Treffer-Wackeln, Glitzern, Leuchten, Sonderblöcke), zeichnet game.ts weiter jedes Bild.
import { BLOCK } from './field';

export const FC_CELLS = 8; // Blöcke je Kachel-Seite
const PX = FC_CELLS * BLOCK;
/** Teile des Block-Codes, die auch die Nachbarn verändern (lebt, steht schon, Fels) – siehe code() in game.ts */
export const NEIGHBOR_BITS = 1 | 2 | 4;

interface Tile { cv: HTMLCanvasElement; snap: Int32Array; ok: boolean; stale?: boolean }

/** Runde 43: so viele ms je Bild dürfen veraltete Kacheln neu gemalt werden (mindestens eine). */
export const STALE_MS = 4;

/** Woran die Kachel erkennt, dass sie neu gemalt werden muss: ein Zahlen-Code je Block (Kachel + 1 Block Rand). */
export type CellCode = (i: number) => number;

export class FieldCache {
  private tiles = new Map<number, Tile>();
  private key = '';
  /** je Block: wie er gemalt wurde (für das, was jedes Bild darüber kommt). 0 = nicht im Zwischenspeicher */
  kind = new Uint8Array(0);
  /** Statistik für die Leistungs-Messung */
  painted = 0;

  /** Neuer Schlüssel (anderes Feld, andere Grafik, Fels-Schatten neu …) = alle Kacheln verwerfen. */
  begin(key: string, cells: number, same = '') {
    this.staleT = 0;
    // Runde 43 (Leistung): dasselbe Feld (z. B. nur Reihen dazu, Einstellung anders): Kacheln nicht wegwerfen,
    // sondern als veraltet markieren und nach und nach neu malen (bis dahin bleibt das alte Bild, kein Stocker)
    const keep = !!same && same === this.same && this.tiles.size > 0 && cells >= this.kind.length;
    if (key !== this.key) {
      if (keep) for (const t of this.tiles.values()) t.stale = true;
      else this.tiles.clear();
      this.key = key;
    }
    this.same = same;
    if (this.kind.length !== cells) {
      const k = new Uint8Array(cells);
      if (keep) k.set(this.kind); else this.tiles.clear();
      this.kind = k;
    }
  }
  private same = '';
  private staleT = 0;
  private staleAt = 0;

  /**
   * Zeichnet alle Kacheln im Bereich (Spalten c0..c1, Reihen r0..r1). Veraltete Kacheln werden vorher neu gemalt:
   * `paint(c, i)` malt Block i in den Kontext c (Welt-Koordinaten, Kachel liegt schon richtig) und gibt seine Art zurück.
   */
  draw(ctx: CanvasRenderingContext2D, cols: number, rows: number, left: number, c0: number, c1: number, r0: number, r1: number,
    code: CellCode, paint: (c: CanvasRenderingContext2D, cells: number[]) => void) {
    const tc = Math.ceil(cols / FC_CELLS);
    for (let ty = Math.floor(r0 / FC_CELLS); ty <= Math.floor(r1 / FC_CELLS); ty++)
      for (let tx = Math.floor(c0 / FC_CELLS); tx <= Math.floor(c1 / FC_CELLS); tx++) {
        const id = ty * tc + tx;
        let tile = this.tiles.get(id);
        // Rand: ein Block rundherum (Fugen und Kantenlicht ragen hinein)
        const x0 = Math.max(0, tx * FC_CELLS - 1), x1 = Math.min(cols - 1, tx * FC_CELLS + FC_CELLS);
        const y0 = Math.max(0, ty * FC_CELLS - 1), y1 = Math.min(rows - 1, ty * FC_CELLS + FC_CELLS);
        const n = (x1 - x0 + 1) * (y1 - y0 + 1);
        if (!tile) {
          const cv = document.createElement('canvas');
          cv.width = PX; cv.height = PX;
          tile = { cv, snap: new Int32Array(n), ok: false };
          this.tiles.set(id, tile);
        }
        // geänderte Blöcke suchen (Code je Block mit dem gemerkten vergleichen)
        let bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1;
        let full = !tile.ok || tile.snap.length !== n;
        if (!full && tile.stale && this.staleT < STALE_MS) {
          const t0 = performance.now();
          full = true; tile.stale = false;
          this.staleT += 1e-3; // gilt als angefangen, auch wenn die Zeit unten erst dazukommt
          this.staleAt = t0;
        }
        if (full) tile.snap = tile.snap.length === n ? tile.snap : new Int32Array(n);
        {
          let k = 0;
          for (let y = y0; y <= y1; y++) for (let x = x0, i = y * cols + x0; x <= x1; x++, i++, k++) {
            const v = code(i);
            const was = tile.snap[k];
            if (was === v && !full) continue;
            tile.snap[k] = v;
            // nur Riss/Schatten/Art geändert: wirkt nur im Block selbst; offen/zu wirkt auf die Nachbarn (Kantenlicht, Fugen)
            const r = (was ^ v) & NEIGHBOR_BITS ? 1 : 0;
            if (x - r < bx0) bx0 = x - r; if (x + r > bx1) bx1 = x + r; if (y - r < by0) by0 = y - r; if (y + r > by1) by1 = y + r;
          }
        }
        if (full || bx1 >= 0) {
          // Bereich = geänderte Blöcke (bei offen/zu ±1 Block). Gemalt wird zusätzlich der Block links und darüber,
          // denn nur deren Striche ragen in den Bereich hinein (Fuge rechts/unten, Schatten unter einer Decke).
          const ax0 = full ? tx * FC_CELLS : Math.max(tx * FC_CELLS, bx0), ax1 = full ? tx * FC_CELLS + FC_CELLS - 1 : Math.min(tx * FC_CELLS + FC_CELLS - 1, bx1);
          const ay0 = full ? ty * FC_CELLS : Math.max(ty * FC_CELLS, by0), ay1 = full ? ty * FC_CELLS + FC_CELLS - 1 : Math.min(ty * FC_CELLS + FC_CELLS - 1, by1);
          const cells: number[] = [];
          for (let y = Math.max(0, ay0 - 1); y <= Math.min(rows - 1, ay1); y++)
            for (let x = Math.max(0, ax0 - 1); x <= Math.min(cols - 1, ax1); x++) cells.push(y * cols + x);
          const c = tile.cv.getContext('2d')!;
          c.setTransform(1, 0, 0, 1, 0, 0);
          c.imageSmoothingEnabled = false;
          const rx = (ax0 - tx * FC_CELLS) * BLOCK, ry = (ay0 - ty * FC_CELLS) * BLOCK, rw = (ax1 - ax0 + 1) * BLOCK, rh = (ay1 - ay0 + 1) * BLOCK;
          c.clearRect(rx, ry, rw, rh);
          c.save();
          c.beginPath(); c.rect(rx, ry, rw, rh); c.clip();
          c.translate(-(left + tx * PX), -(ty * PX));
          paint(c, cells);
          c.restore();
          tile.ok = true;
          if (full) tile.stale = false;
          if (this.staleAt) { this.staleT += performance.now() - this.staleAt; this.staleAt = 0; }
          this.painted += full ? 1 : (rw * rh) / (PX * PX);
        }
        ctx.drawImage(tile.cv, left + tx * PX, ty * PX);
      }
  }
}
