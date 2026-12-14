// Das Abbau-Feld: ein Block-Raster, das von oben (und von den Seiten) abgebaut wird.
// Je tiefer eine Reihe, desto härter und wertvoller. Ist alles weg, wächst eine neue, tiefere Ebene von unten nach.
export const BLOCK = 16;

export type Ore = 'stone' | 'copper' | 'crystal' | 'stardust' | 'hardstone' | 'obsidian';
export type Special = '' | 'gold' | 'bomb' | 'shard' | 'treasure' | 'ultra';

export interface FieldSave {
  cols: number;
  rows: number;
  layer: number;     // wievielte Ebene (0 = erste)
  depth0: number;    // Tiefe der obersten Reihe
  hp: number[];      // Rest-HP, -1 = abgebaut
  special: string[];
}

/** Härte und Wert je Tiefe: tiefer = deutlich härter, etwas wertvoller. */
export function hpAt(depth: number): number {
  return 2 * Math.pow(1.19, depth);
}
export function valueAt(depth: number): number {
  return Math.pow(1.1, depth);
}
export function oreAt(depth: number): Ore {
  if (depth < 12) return 'stone';
  if (depth < 30) return 'copper';
  if (depth < 55) return 'crystal';
  if (depth < 85) return 'stardust';
  if (depth < 120) return 'hardstone';
  return 'obsidian';
}

export interface SpecialChances { gold: number; bomb: number; shard: number; treasure: number }

export class Field {
  hp: number[] = [];
  maxHp: number[] = [];
  special: Special[] = [];
  flash: number[] = [];
  exposed: boolean[] = [];
  alive = 0;
  appear = 1; // 0..1 Aufbau von unten nach oben

  constructor(public cols: number, public rows: number, public layer: number, public depth0: number, chances?: SpecialChances, save?: FieldSave) {
    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      const max = hpAt(this.depth(i));
      this.maxHp.push(max);
      this.hp.push(save ? save.hp[i] ?? max : max);
      this.special.push((save ? save.special[i] ?? '' : chances ? this.roll(chances) : '') as Special);
      this.flash.push(0);
    }
    if (!save && chances) this.placeUltra();
    this.alive = this.hp.filter(h => h > 0).length;
    this.refreshExposed();
    if (!save) this.appear = 0;
  }

  private roll(c: SpecialChances): Special {
    const r = Math.random();
    if (r < c.treasure) return 'treasure';
    if (r < c.treasure + c.gold) return 'gold';
    if (r < c.treasure + c.gold + c.bomb) return 'bomb';
    if (r < c.treasure + c.gold + c.bomb + c.shard) return 'shard';
    return '';
  }

  /** Ultra-Punkte: wenige pro Feld, versteckt in der unteren Hälfte. */
  private placeUltra() {
    const count = 1 + Math.floor((this.cols * this.rows) / 400);
    for (let k = 0; k < count; k++) {
      const y = Math.floor(this.rows / 2 + Math.random() * (this.rows / 2));
      const x = Math.floor(Math.random() * this.cols);
      this.special[y * this.cols + x] = 'ultra';
    }
  }

  get ultraLeft(): number {
    let n = 0;
    for (let i = 0; i < this.special.length; i++) if (this.special[i] === 'ultra' && this.hp[i] > 0) n++;
    return n;
  }

  x(i: number) { return i % this.cols; }
  y(i: number) { return Math.floor(i / this.cols); }
  depth(i: number) { return this.depth0 + this.y(i); }
  ore(i: number): Ore { return oreAt(this.depth(i)); }
  value(i: number) { return valueAt(this.depth(i)); }
  isAlive(i: number) { return i >= 0 && i < this.hp.length && this.hp[i] > 0; }
  at(x: number, y: number) { return x < 0 || y < 0 || x >= this.cols || y >= this.rows ? -1 : y * this.cols + x; }

  neighbors(i: number): number[] {
    const x = this.x(i), y = this.y(i), out: number[] = [];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const j = this.at(x + dx, y + dy);
      if (j >= 0) out.push(j);
    }
    return out;
  }

  /** Freiliegend: oberste Reihe, Seitenrand oder ein Nachbar ist schon weg. */
  calcExposed(i: number): boolean {
    if (!this.isAlive(i)) return false;
    const x = this.x(i), y = this.y(i);
    if (y === 0 || x === 0 || x === this.cols - 1) return true;
    return this.neighbors(i).some(j => !this.isAlive(j));
  }
  refreshExposed() {
    this.exposed = this.hp.map((_, i) => this.calcExposed(i));
  }

  /** Seite, an der ein Krümel stehen kann (oben bevorzugt). */
  openSide(i: number): [number, number] {
    const x = this.x(i), y = this.y(i);
    const up = y === 0 || !this.isAlive(this.at(x, y - 1));
    if (up && Math.random() < 0.75) return [0, -1];
    const opts: [number, number][] = [];
    if (up) opts.push([0, -1]);
    if (x === 0 || !this.isAlive(this.at(x - 1, y))) opts.push([-1, 0]);
    if (x === this.cols - 1 || !this.isAlive(this.at(x + 1, y))) opts.push([1, 0]);
    if (y < this.rows - 1 && !this.isAlive(this.at(x, y + 1))) opts.push([0, 1]);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : [0, -1];
  }

  kill(i: number) {
    this.hp[i] = -1;
    this.alive--;
    this.exposed[i] = false;
    for (const j of this.neighbors(i)) this.exposed[j] = this.calcExposed(j);
  }

  /** Während des Aufbaus: ist Block i schon nachgewachsen? */
  built(i: number): boolean {
    if (this.appear >= 1) return true;
    return (this.rows - 1 - this.y(i)) / this.rows < this.appear * 1.02;
  }

  /** Feld vergrößern: neue Spalten links und rechts, neue Reihen unten. Bisheriger Fortschritt bleibt. */
  resize(cols: number, rows: number, chances: SpecialChances) {
    if (cols <= this.cols && rows <= this.rows) return;
    cols = Math.max(cols, this.cols);
    rows = Math.max(rows, this.rows);
    const addL = Math.floor((cols - this.cols) / 2);
    const old = { hp: this.hp, special: this.special, cols: this.cols, rows: this.rows };
    this.cols = cols;
    this.rows = rows;
    this.hp = []; this.maxHp = []; this.special = []; this.flash = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const ox = x - addL;
        const max = hpAt(this.depth0 + y);
        this.maxHp.push(max);
        this.flash.push(1);
        if (ox >= 0 && ox < old.cols && y < old.rows) {
          const oi = y * old.cols + ox;
          this.hp.push(old.hp[oi]);
          this.special.push(old.special[oi]);
          this.flash[this.flash.length - 1] = 0;
        } else {
          this.hp.push(max);
          this.special.push(this.roll(chances));
        }
      }
    this.alive = this.hp.filter(h => h > 0).length;
    this.refreshExposed();
  }

  // Welt-Koordinaten: Feld mittig über x = 0, oben bei y = 0
  get left() { return -(this.cols * BLOCK) / 2; }
  get width() { return this.cols * BLOCK; }
  get height() { return this.rows * BLOCK; }
  center(i: number): [number, number] {
    return [this.left + this.x(i) * BLOCK + BLOCK / 2, this.y(i) * BLOCK + BLOCK / 2];
  }
  indexAt(wx: number, wy: number): number {
    return this.at(Math.floor((wx - this.left) / BLOCK), Math.floor(wy / BLOCK));
  }

  toSave(): FieldSave {
    return {
      cols: this.cols, rows: this.rows, layer: this.layer, depth0: this.depth0,
      hp: this.hp.map(h => (h > 0 ? Math.round(h * 100) / 100 : -1)), special: this.special,
    };
  }
}
