// Runde 14 (Leistung, nur Technik): viele kleine Rechtecke gleicher Farbe in wenigen Zeichen-Aufrufen.
// Ein Pfad mit vielen Rechtecken wird mit einem einzigen fill() gezeichnet. Damit es genauso aussieht wie einzelne
// fillRect-Aufrufe, dürfen sich Rechtecke in einem Pfad nicht überlappen (sonst würde die Überlappung nur einmal
// eingefärbt statt zweimal). Darum kommen Rechtecke, die sich berühren könnten, in eine eigene „Lage“.
// Gleiche Farbe übereinander ist unabhängig von der Reihenfolge, darum stimmt das Ergebnis Pixel für Pixel.

const CELL = 4; // Raster für die Überlappungs-Prüfung (vorsichtig: gleiche Rasterzelle = eigene Lage)

/**
 * Welche Rasterzelle liegt schon in welcher Lage? Eigene Hash-Tabelle mit einem Bit je Lage (Runde 48: vorher ein `Set`
 * je Lage, bei tausenden Teilchen je Bild der teuerste Teil). `cur` macht das Leeren kostenlos, Tabellen werden wiederverwendet.
 */
class Cover {
  private keys = new Int32Array(256); private gen = new Int32Array(256); private mask = new Int32Array(256);
  private cur = 1; private n = 0; private shift = 24;
  clear() { this.cur++; this.n = 0; }
  private slot(key: number): number {
    const { keys, gen, cur } = this, m = keys.length - 1;
    let h = Math.imul(key, 0x9e3779b1) >>> this.shift;
    while (gen[h] === cur && keys[h] !== key) h = (h + 1) & m;
    return h;
  }
  get(key: number): number { const h = this.slot(key); return this.gen[h] === this.cur ? this.mask[h] : 0; }
  set(key: number, bit: number) {
    const h = this.slot(key);
    if (this.gen[h] === this.cur) { this.mask[h] |= bit; return; }
    this.gen[h] = this.cur; this.keys[h] = key; this.mask[h] = bit;
    if (++this.n * 2 > this.keys.length) this.grow();
  }
  private grow() {
    const { keys, gen, mask, cur } = this, N = keys.length * 2;
    this.keys = new Int32Array(N); this.gen = new Int32Array(N); this.mask = new Int32Array(N); this.shift--;
    for (let k = 0; k < keys.length; k++) if (gen[k] === cur) { const h = this.slot(keys[k]); this.gen[h] = cur; this.keys[h] = keys[k]; this.mask[h] = mask[k]; }
  }
}
const COVERS: Cover[] = [];

interface Group { layers: Path2D[]; cover: Cover }

export class RectBatch {
  private groups = new Map<string, Group>();

  /** Rechteck zur Gruppe `style` (eine Farbe, z. B. 'rgba(…)' oder '#fff|0.5' für Farbe mit Deckkraft) hinzufügen. */
  add(style: string, x: number, y: number, w: number, h: number) {
    if (!(w > 0) || !(h > 0)) return;
    this.layer(style, x, y, x + w, y + h).rect(x, y, w, h);
  }

  /** Mehrere Rechtecke (x, y, w, h, x, y, w, h, …) als ein Stück, das sich in sich nicht überlappt (z. B. Pixel-Kreis). */
  addShape(style: string, r: number[]) {
    let x = Infinity, y = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let k = 0; k < r.length; k += 4) {
      if (r[k + 2] <= 0 || r[k + 3] <= 0) continue;
      x = Math.min(x, r[k]); y = Math.min(y, r[k + 1]); x2 = Math.max(x2, r[k] + r[k + 2]); y2 = Math.max(y2, r[k + 1] + r[k + 3]);
    }
    if (!(x2 > x)) return;
    const L = this.layer(style, x, y, x2, y2);
    for (let k = 0; k < r.length; k += 4) if (r[k + 2] > 0 && r[k + 3] > 0) L.rect(r[k], r[k + 1], r[k + 2], r[k + 3]);
  }

  /** Erste Lage der Gruppe, in der dieser Kasten noch nichts berührt (sonst eine neue). */
  private layer(style: string, x: number, y: number, x2: number, y2: number): Path2D {
    let g = this.groups.get(style);
    if (!g) { g = { layers: [], cover: COVERS.pop() ?? new Cover() }; this.groups.set(style, g); }
    const cx0 = Math.floor(x / CELL), cx1 = Math.floor(x2 / CELL), cy0 = Math.floor(y / CELL), cy1 = Math.floor(y2 / CELL), c = g.cover;
    let used = 0;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) used |= c.get(cx * 131071 + cy);
    // kleinste Lage, die hier überall frei ist; sind alle 32 belegt, bekommt das Rechteck eine Lage für sich
    const free = ~used;
    if (!free) { const p = new Path2D(); g.layers.push(p); return p; }
    const n = 31 - Math.clz32(free & -free), bit = 1 << n;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) c.set(cx * 131071 + cy, bit);
    return g.layers[n] ??= new Path2D();
  }

  /** Alles zeichnen. `apply(style)` setzt Farbe/Deckkraft für die Gruppe (Standard: fillStyle = style). */
  flush(ctx: CanvasRenderingContext2D, apply?: (style: string) => void) {
    for (const [style, { layers, cover }] of this.groups) {
      if (apply) apply(style); else ctx.fillStyle = style;
      for (const l of layers) ctx.fill(l);
      cover.clear(); COVERS.push(cover);
    }
    this.groups.clear();
  }
}
