// Runde 14 (Leistung, nur Technik): viele kleine Rechtecke gleicher Farbe in wenigen Zeichen-Aufrufen.
// Ein Pfad mit vielen Rechtecken wird mit einem einzigen fill() gezeichnet. Damit es genauso aussieht wie einzelne
// fillRect-Aufrufe, dürfen sich Rechtecke in einem Pfad nicht überlappen (sonst würde die Überlappung nur einmal
// eingefärbt statt zweimal). Darum kommen Rechtecke, die sich berühren könnten, in eine eigene „Lage“.
// Gleiche Farbe übereinander ist unabhängig von der Reihenfolge, darum stimmt das Ergebnis Pixel für Pixel.

const CELL = 4; // Raster für die Überlappungs-Prüfung (vorsichtig: gleiche Rasterzelle = eigene Lage)

interface Layer { path: Path2D; used: Set<number> }

export class RectBatch {
  private groups = new Map<string, Layer[]>();

  /** Rechteck zur Gruppe `style` (eine Farbe, z. B. 'rgba(…)' oder '#fff|0.5' für Farbe mit Deckkraft) hinzufügen. */
  add(style: string, x: number, y: number, w: number, h: number) {
    if (!(w > 0) || !(h > 0)) return;
    this.layer(style, x, y, x + w, y + h).path.rect(x, y, w, h);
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
    for (let k = 0; k < r.length; k += 4) if (r[k + 2] > 0 && r[k + 3] > 0) L.path.rect(r[k], r[k + 1], r[k + 2], r[k + 3]);
  }

  /** Erste Lage der Gruppe, in der dieser Kasten noch nichts berührt (sonst eine neue). */
  private layer(style: string, x: number, y: number, x2: number, y2: number): Layer {
    let layers = this.groups.get(style);
    if (!layers) { layers = []; this.groups.set(style, layers); }
    const cx0 = Math.floor(x / CELL), cx1 = Math.floor(x2 / CELL), cy0 = Math.floor(y / CELL), cy1 = Math.floor(y2 / CELL);
    let L: Layer | undefined;
    for (const l of layers) {
      let free = true;
      for (let cy = cy0; cy <= cy1 && free; cy++) for (let cx = cx0; cx <= cx1; cx++) if (l.used.has(cx * 131071 + cy)) { free = false; break; }
      if (free) { L = l; break; }
    }
    if (!L) { L = { path: new Path2D(), used: new Set() }; layers.push(L); }
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) L.used.add(cx * 131071 + cy);
    return L;
  }

  /** Alles zeichnen. `apply(style)` setzt Farbe/Deckkraft für die Gruppe (Standard: fillStyle = style). */
  flush(ctx: CanvasRenderingContext2D, apply?: (style: string) => void) {
    for (const [style, layers] of this.groups) {
      if (apply) apply(style); else ctx.fillStyle = style;
      for (const l of layers) ctx.fill(l.path);
    }
    this.groups.clear();
  }
}
