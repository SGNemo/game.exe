// Das Abbau-Feld: ein Block-Raster, das von oben (und von den Seiten) abgebaut wird.
// Je tiefer eine Reihe, desto härter und wertvoller. Ist alles weg, wächst eine neue, tiefere Ebene von unten nach.
export const BLOCK = 16;

export type Ore = 'stone' | 'copper' | 'crystal' | 'stardust' | 'hardstone' | 'obsidian';
export type Special = '' | 'gold' | 'bomb' | 'shard' | 'laser' | 'treasure' | 'ultra';
/** Erz-Dichte: 0 = dünn (wenig Loot), 1 = normal, 2 = dick (viel Loot, etwas härter). */
export type Density = 0 | 1 | 2;
export const DENSITY_VALUE = [0.5, 1, 3];
export const DENSITY_HP = [0.8, 1, 1.5];
export const DENSITY_ANIM = ['_poor', '', '_rich'];
/** Giga-Block (2x2): gemeinsame HP und Wert gegenüber 4 Einzelblöcken. */
export const GIGA_HP = 1.5;
export const GIGA_VALUE = 2; // pro Zelle, also ×8 gegenüber einem Einzelblock

export interface FieldSave {
  cols: number;
  rows: number;
  layer: number;     // wievielte Ebene (0 = erste)
  depth0: number;    // Tiefe der obersten Reihe
  hp: number[];      // Rest-HP, -1 = abgebaut
  special: string[];
  density?: number[];
  link?: number[];   // Giga-Blöcke: Index des Ankers (oben links), sonst -1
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

export interface SpecialChances { gold: number; bomb: number; shard: number; laser: number; treasure: number; giga: number }

export class Field {
  hp: number[] = [];
  maxHp: number[] = [];
  special: Special[] = [];
  density: Density[] = [];
  link: number[] = [];
  flash: number[] = [];
  exposed: boolean[] = [];
  alive = 0;
  appear = 1; // 0..1 Aufbau von unten nach oben

  constructor(public cols: number, public rows: number, public layer: number, public depth0: number, chances?: SpecialChances, save?: FieldSave) {
    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      this.special.push((save ? save.special[i] ?? '' : chances ? this.roll(chances) : '') as Special);
      this.density.push((save?.density ? save.density[i] ?? 1 : 1) as Density);
      this.link.push(save?.link ? save.link[i] ?? -1 : -1);
      this.flash.push(0);
    }
    if (!save && chances) {
      this.paintVeins(() => true);
      this.placeGiga(chances.giga, () => true);
      this.placeUltra();
    }
    for (let i = 0; i < n; i++) {
      const max = this.calcMax(i);
      this.maxHp.push(max);
      this.hp.push(save ? save.hp[i] ?? max : max);
    }
    this.alive = this.hp.filter(h => h > 0).length;
    this.refreshExposed();
    if (!save) this.appear = 0;
  }

  private roll(c: SpecialChances): Special {
    let r = Math.random();
    for (const k of ['treasure', 'gold', 'bomb', 'laser', 'shard'] as const) {
      if (r < c[k]) return k;
      r -= c[k];
    }
    return '';
  }

  private calcMax(i: number): number {
    const a = this.link[i];
    if (a >= 0) return hpAt(this.depth(a)) * DENSITY_HP[this.density[a]] * 4 * GIGA_HP;
    return hpAt(this.depth(i)) * DENSITY_HP[this.density[i]];
  }

  /** Erz-Adern: zusammenhängende Flecken mit dickem oder dünnem Erz. */
  private paintVeins(ok: (i: number) => boolean) {
    const veins = Math.max(2, Math.round((this.cols * this.rows) / 45));
    for (let v = 0; v < veins; v++) {
      const d: Density = Math.random() < 0.45 ? 2 : 0;
      let x = Math.floor(Math.random() * this.cols), y = Math.floor(Math.random() * this.rows);
      const len = 3 + Math.floor(Math.random() * (d === 2 ? 7 : 10));
      for (let s = 0; s < len; s++) {
        const i = this.at(x, y);
        if (i >= 0 && ok(i)) this.density[i] = d;
        if (Math.random() < 0.5) x += Math.random() < 0.5 ? -1 : 1;
        else y += Math.random() < 0.6 ? 1 : -1;
      }
    }
  }

  /** Giga-Blöcke: 2x2 Zellen teilen sich HP, geben viel mehr Loot. */
  private placeGiga(chance: number, ok: (i: number) => boolean) {
    if (chance <= 0) return;
    const tries = Math.round(this.cols * this.rows * chance);
    for (let n = 0; n < tries; n++) {
      const x = Math.floor(Math.random() * (this.cols - 1)), y = Math.floor(Math.random() * (this.rows - 1));
      const cells = [this.at(x, y), this.at(x + 1, y), this.at(x, y + 1), this.at(x + 1, y + 1)];
      if (cells.some(c => c < 0 || !ok(c) || this.link[c] >= 0 || this.special[c] === 'ultra' || this.special[c] === 'treasure')) continue;
      for (const c of cells) { this.link[c] = cells[0]; this.special[c] = ''; this.density[c] = this.density[cells[0]]; }
    }
  }

  /** Alle Zellen, die zum selben Block gehören (1 oder 4). */
  cellsOf(i: number): number[] {
    const a = this.link[i];
    if (a < 0) return [i];
    const x = this.x(a), y = this.y(a);
    return [a, this.at(x + 1, y), this.at(x, y + 1), this.at(x + 1, y + 1)];
  }
  /** Anker eines Blocks (bei Giga oben links). */
  anchor(i: number) { return this.link[i] >= 0 ? this.link[i] : i; }
  isGiga(i: number) { return this.link[i] >= 0; }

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
  /** Loot eines (ganzen) Blocks inkl. Dichte; Giga-Blöcke geben ×8. */
  value(i: number) {
    const a = this.anchor(i);
    return valueAt(this.depth(a)) * DENSITY_VALUE[this.density[a]] * (this.link[i] >= 0 ? 4 * GIGA_VALUE : 1);
  }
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

  /** Schaden auf einen Block (bei Giga auf alle 4 Zellen gemeinsam). Gibt true zurück, wenn er zerbricht. */
  damage(i: number, dmg: number): boolean {
    const cells = this.cellsOf(i);
    const hp = this.hp[cells[0]] - dmg;
    for (const c of cells) { this.hp[c] = hp; this.flash[c] = 1; }
    return hp <= 0;
  }

  kill(i: number) {
    for (const c of this.cellsOf(i)) {
      if (this.hp[c] === -1 && this.exposed[c] === false) continue;
      this.hp[c] = -1;
      this.alive--;
      this.exposed[c] = false;
    }
    for (const c of this.cellsOf(i)) for (const j of this.neighbors(c)) this.exposed[j] = this.calcExposed(j);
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
    const old = { hp: this.hp, special: this.special, density: this.density, link: this.link, cols: this.cols, rows: this.rows };
    const remap = (oi: number) => Math.floor(oi / old.cols) * cols + (oi % old.cols) + addL;
    this.cols = cols;
    this.rows = rows;
    this.hp = []; this.maxHp = []; this.special = []; this.flash = []; this.density = []; this.link = [];
    const fresh: boolean[] = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const ox = x - addL;
        const keep = ox >= 0 && ox < old.cols && y < old.rows;
        const oi = y * old.cols + ox;
        fresh.push(!keep);
        this.flash.push(keep ? 0 : 1);
        this.special.push(keep ? old.special[oi] : this.roll(chances));
        this.density.push(keep ? old.density[oi] : 1);
        this.link.push(keep && old.link[oi] >= 0 ? remap(old.link[oi]) : -1);
        this.hp.push(keep ? old.hp[oi] : 0);
      }
    this.paintVeins(i => fresh[i]);
    this.placeGiga(chances.giga, i => fresh[i]);
    for (let i = 0; i < this.hp.length; i++) {
      this.maxHp.push(this.calcMax(i));
      if (fresh[i]) this.hp[i] = this.maxHp[i];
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
      density: this.density, link: this.link,
    };
  }
}
