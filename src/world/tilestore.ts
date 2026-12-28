// Leistung (Runde 50): viele kleine Bilder auf wenigen Leinwänden.
// Jede <canvas> ist für den Browser ein schweres Objekt (auch 16×16 große). Vorher bekam jeder Erz- und Eisen-Block seine
// eigene, nach Stunden waren es über 8000: der Prozess wuchs auf weit über 1 GB. Hier teilen sich 8×8 Bilder eine Seite,
// und bei `max` Bildern wird das am längsten nicht gebrauchte überschrieben (zweite Chance: seit dem letzten Rundgang
// gezeichnete bleiben).

/** Bilder je Seiten-Kante (8×8 = 64 Bilder; klein halten, denn Ändern nach dem Zeichnen kopiert die ganze Seite) */
export const PAGE_SIDE = 8;
const PER_PAGE = PAGE_SIDE * PAGE_SIDE;

export interface Tile { cv: HTMLCanvasElement; sx: number; sy: number; s: number }

/** Reine Platz-Verwaltung: Schlüssel → Platz-Nummer, höchstens `max` Plätze. */
export class SlotRing<K> {
  private at = new Map<K, number>();
  private keys: (K | undefined)[] = [];
  private used: boolean[] = [];
  private free: number[] = [];
  private hand = 0;
  constructor(readonly max: number) {}
  get size() { return this.at.size; }
  /** Platz des Bildes (merkt sich, dass es gebraucht wird) oder -1. */
  find(key: K): number {
    const n = this.at.get(key);
    if (n === undefined) return -1;
    this.used[n] = true;
    return n;
  }
  /** Platz für ein neues Bild; überschreibt bei vollem Speicher eins, das zuletzt nicht gebraucht wurde. */
  take(key: K): number {
    let n = this.free.pop() ?? -1;
    if (n < 0 && this.keys.length < this.max) n = this.keys.length;
    while (n < 0) {
      const h = this.hand;
      this.hand = (h + 1) % this.max;
      if (this.used[h]) this.used[h] = false;
      else { n = h; this.at.delete(this.keys[h] as K); }
    }
    this.keys[n] = key; this.used[n] = false; // erst Wiederverwenden schützt
    this.at.set(key, n);
    return n;
  }
  drop(key: K) {
    const n = this.at.get(key);
    if (n === undefined) return;
    this.at.delete(key); this.keys[n] = undefined; this.used[n] = false;
    this.free.push(n);
  }
  clear() { this.at.clear(); this.keys.length = 0; this.used.length = 0; this.free.length = 0; this.hand = 0; }
}

export class TileStore<K> {
  private ring: SlotRing<K>;
  private pages: CanvasRenderingContext2D[] = [];
  private tiles: Tile[] = [];
  /** s = Kantenlänge eines Bildes in Pixeln, max = so viele Bilder höchstens (mehr als je gleichzeitig zu sehen sind) */
  constructor(private s: number, max: number) { this.ring = new SlotRing<K>(max); }
  get(key: K): Tile | undefined {
    const n = this.ring.find(key);
    return n < 0 ? undefined : this.tiles[n];
  }
  put(key: K, img: ImageData): Tile {
    const n = this.ring.take(key), s = this.s, p = Math.floor(n / PER_PAGE);
    let x = this.pages[p];
    if (!x) {
      const c = document.createElement('canvas');
      c.width = c.height = s * PAGE_SIDE;
      x = this.pages[p] = c.getContext('2d')!;
    }
    const t = this.tiles[n] ??= { cv: x.canvas, sx: (n % PAGE_SIDE) * s, sy: Math.floor((n % PER_PAGE) / PAGE_SIDE) * s, s };
    x.putImageData(img, t.sx, t.sy); // ersetzt auch die Deckkraft, kein Löschen nötig
    return t;
  }
  drop(key: K) { this.ring.drop(key); }
  /** Alle Bilder vergessen; die Seiten bleiben zum Wiederverwenden. */
  clear() { this.ring.clear(); }
}

/** Bild zeichnen (size = Größe auf dem Ziel, Standard wie gespeichert). */
export function drawTile(ctx: CanvasRenderingContext2D, t: Tile, x: number, y: number, size = t.s) {
  ctx.drawImage(t.cv, t.sx, t.sy, t.s, t.s, x, y, size, size);
}
