// Runde 14 (Leistung, nur Technik): Zwischenspeicher für Dinge, die sich nicht bewegen, aber aus sehr vielen kleinen
// Rechtecken bestehen (Dorfweg, Gras und Wurzeln an der Kante). Statt jedes Bild tausende fillRect-Aufrufe:
// einmal in eine Bild-Kachel (1 Welt-Pixel = 1 Kachel-Pixel) malen und danach nur noch die Kachel zeichnen.
// Ändert sich der Schlüssel (z. B. Dorf gewachsen, anderes Biom), wird neu gemalt.

const CHUNK = 512;
const MAX_CHUNKS = 48;

export class StripCache {
  private chunks = new Map<number, HTMLCanvasElement>();
  private key = '';
  /** zuletzt benutzte Schlüssel mit ihren Kacheln (springt ein Wert hin und her, muss nicht jedes Mal neu gemalt werden) */
  private old = new Map<string, Map<number, HTMLCanvasElement>>();
  /**
   * @param y0 oberste Welt-Zeile des Streifens (im aktuellen Koordinatensystem von ctx)
   * @param h Höhe des Streifens in Welt-Pixeln
   * @param pad so weit darf eine Zeichnung über ihren Start-x hinausragen (Nachbar-Kacheln werden mitgemalt)
   */
  constructor(private y0: number, private h: number, private pad = 32) {}

  /** Zeichnet den Streifen zwischen x0 und x1. `paint(c, xa, xb)` malt alles, was zwischen xa und xb beginnt. */
  draw(ctx: CanvasRenderingContext2D, x0: number, x1: number, key: string, paint: (c: CanvasRenderingContext2D, xa: number, xb: number) => void) {
    if (key !== this.key) {
      this.old.set(this.key, this.chunks);
      this.chunks = this.old.get(key) ?? new Map();
      this.old.delete(key);
      this.key = key;
      while (this.old.size > 3) this.old.delete(this.old.keys().next().value!);
    }
    if (this.chunks.size > MAX_CHUNKS) this.chunks.clear();
    for (let cx = Math.floor(x0 / CHUNK) * CHUNK; cx < x1; cx += CHUNK) {
      let c = this.chunks.get(cx);
      if (!c) {
        c = document.createElement('canvas');
        c.width = CHUNK; c.height = this.h;
        const x = c.getContext('2d')!;
        x.translate(-cx, -this.y0);
        x.beginPath(); x.rect(cx, this.y0, CHUNK, this.h); x.clip();
        paint(x, cx - this.pad, cx + CHUNK + this.pad);
        this.chunks.set(cx, c);
      }
      ctx.drawImage(c, cx, this.y0);
    }
  }
  clear() { this.chunks.clear(); this.old.clear(); this.key = ''; }
}
