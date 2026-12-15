// Das Abbau-Feld: ein Block-Raster, das von oben (und von den Seiten) abgebaut wird.
// Je tiefer eine Reihe, desto härter und wertvoller. Ist alles weg, wächst eine neue, tiefere Ebene von unten nach.
export const BLOCK = 16;
/** Schacht unter dem Dorf: so breit (Blöcke) und so tief (Reihen Erdreich bis zum Feld). */
export const SHAFT_COLS = 5;
export const SHAFT_ROWS = 4;
export const GROUND_Y = -SHAFT_ROWS * BLOCK;

export type Rock = 'grass' | 'dirt' | 'loam' | 'stone' | 'hardstone' | 'obsidian' | 'magma';
/** Erze, die als Adern im ganzen Feld vorkommen (freigeschaltet über das Upgrade „Neue Erze“). */
export const VEIN_ORES = ['coal', 'copper', 'iron', 'crystal', 'gold', 'emerald', 'stardust'] as const;
export const BASE_ORE_TIERS = 2;
export type VeinOre = typeof VEIN_ORES[number];
export type Ore = Rock | VeinOre;
export const ORE_VALUE: Record<string, number> = { coal: 1.5, copper: 2, iron: 3, crystal: 4, gold: 7, emerald: 10, stardust: 14 };
export const ORE_NAME: Record<VeinOre, string> = { coal: 'Kohle', copper: 'Kupfer', iron: 'Eisen', crystal: 'Kristall', gold: 'Gold-Erz', emerald: 'Smaragd', stardust: 'Sternenstaub' };
const ORE_WEIGHT: Record<VeinOre, number> = { coal: 1.2, copper: 1, iron: 0.8, crystal: 0.6, gold: 0.4, emerald: 0.28, stardust: 0.2 };
export type Special = '' | 'gold' | 'bomb' | 'shard' | 'laser' | 'coin' | 'treasure' | 'ultra';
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
  vein?: string[];   // Erz-Ader pro Zelle ('' = Gestein)
  torches?: number[];
  link?: number[];   // Giga-Blöcke: Index des Ankers (oben links), sonst -1
  span?: number;     // so viele Meter ist die Ebene tief (ältere Stände: = rows)
}

/**
 * Härte und Wert. Die Härte hängt an der Ebene (Tiefe ihrer obersten Reihe), innerhalb einer Ebene
 * wird es nach unten nur sanft härter (bis ×2). So bleibt keine Ebene an ihren untersten Reihen hängen,
 * und jede neue Ebene ist ein spürbarer Schritt. Wert wächst langsamer als Härte.
 */
export const VALUE_GROWTH = 1.03;
/**
 * Härte-Wachstum pro Meter je Zone (Balancing Runde 3): tiefere Zonen werden pro Meter schneller härter.
 * So kann die Stärke, die tiefere Upgrade-Stufen freischalten, nicht davonlaufen (vorher: Schneeball ab ~75 m).
 * Grenzen wie oreAt: Wurzelwerk, Lehmgrube, Tropfsteinhöhle, Kristallgrotte, Obsidian, Magma.
 */
export const HP_ZONE_DEPTH = [0, 6, 15, 40, 80, 130];
export const HP_ZONE_GROWTH: number[] = (() => {
  const env = (globalThis as { SIM_HPZ?: string }).SIM_HPZ;
  if (env) return String(env).split(',').map(Number);
  const g = Number((globalThis as { SIM_HPG?: number }).SIM_HPG);
  return g ? HP_ZONE_DEPTH.map(() => g) : [1.12, 1.14, 1.18, 1.26, 1.36, 1.42];
})();
const HP_LOG_AT: number[] = (() => {
  // log(Härte) am Anfang jeder Zone
  const out = [0];
  for (let z = 1; z < HP_ZONE_DEPTH.length; z++) out.push(out[z - 1] + (HP_ZONE_DEPTH[z] - HP_ZONE_DEPTH[z - 1]) * Math.log(HP_ZONE_GROWTH[z - 1]));
  return out;
})();
export function hpAt(depth: number): number {
  let z = HP_ZONE_DEPTH.length - 1;
  while (z > 0 && depth < HP_ZONE_DEPTH[z]) z--;
  return 2 * Math.exp(HP_LOG_AT[z] + (depth - HP_ZONE_DEPTH[z]) * Math.log(HP_ZONE_GROWTH[z]));
}
/** Härte-Anstieg innerhalb einer Ebene: oberste Reihe ×1, unterste ×2. */
export function rowRamp(y: number, rows: number): number {
  return 1 + y / Math.max(1, rows - 1);
}
export function valueAt(depth: number): number {
  return Math.pow(VALUE_GROWTH, depth) * (1 + 0.25 * Math.floor(depth / 10));
}
/** Gestein je Tiefe (die Erze kommen als Adern dazu). */
export function oreAt(depth: number): Rock {
  if (depth < 6) return 'dirt'; // Gras gibt es nur oben im Dorf
  if (depth < 15) return 'loam';
  if (depth < 40) return 'stone';
  if (depth < 80) return 'hardstone';
  if (depth < 130) return 'obsidian';
  return 'magma';
}

export interface SpecialChances {
  gold: number; bomb: number; shard: number; laser: number; coin: number; treasure: number; giga: number;
  /** Adern pro 100 Zellen und wie viele Erzsorten freigeschaltet sind (1..4) */
  veins: number; oreTiers: number;
}

export class Field {
  hp: number[] = [];
  maxHp: number[] = [];
  special: Special[] = [];
  density: Density[] = [];
  vein: ('' | VeinOre)[] = [];
  link: number[] = [];
  flash: number[] = [];
  exposed: boolean[] = [];
  alive = 0;
  appear = 1; // 0..1 Aufbau von unten nach oben
  /**
   * So viele Meter Tiefe deckt die Ebene ab. Ein größeres Feld hat mehr Reihen, aber nicht mehr Meter:
   * „Größeres Feld“ gibt mehr Blöcke (Loot, AoE), macht aber keine Tiefen-Sprünge (Balancing Runde 3).
   */
  span: number;

  constructor(public cols: number, public rows: number, public layer: number, public depth0: number, chances?: SpecialChances, save?: FieldSave, span?: number) {
    this.span = Math.max(1, Math.min(rows, save?.span ?? span ?? rows));
    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      this.special.push((save ? save.special[i] ?? '' : chances ? this.roll(chances) : '') as Special);
      this.density.push((save?.density ? save.density[i] ?? 1 : 1) as Density);
      this.vein.push((save?.vein ? save.vein[i] ?? '' : '') as '' | VeinOre);
      this.link.push(save?.link ? save.link[i] ?? -1 : -1);
      this.flash.push(0);
    }
    if (save?.torches) this.torches = save.torches.filter(i => i >= 0 && i < n);
    if (!save && chances) {
      this.paintVeins(chances, () => true);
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
    for (const k of ['treasure', 'gold', 'bomb', 'laser', 'coin', 'shard'] as const) {
      if (r < c[k]) return k;
      r -= c[k];
    }
    return '';
  }

  private calcMax(i: number): number {
    const a = this.link[i];
    const j = a >= 0 ? a : i;
    const h = ((globalThis as { SIM_ROWHP?: number }).SIM_ROWHP ? hpAt(this.rowDepth(this.y(j))) : hpAt(this.depth0) * rowRamp(this.y(j), this.rows)) * (this.vein[j] ? DENSITY_HP[this.density[j]] * (1 + ORE_VALUE[this.vein[j]] * 0.05) : 1);
    return a >= 0 ? h * 4 * GIGA_HP : h;
  }

  /** Erz-Adern: zusammenhängende Spuren einer Erzsorte, dünn, normal oder dick. Tiefer = seltenere Erze häufiger. */
  private paintVeins(c: SpecialChances, ok: (i: number) => boolean) {
    const veins = Math.max(1, Math.round((this.cols * this.rows * c.veins) / 100));
    const ores = VEIN_ORES.slice(0, Math.max(1, Math.min(VEIN_ORES.length, c.oreTiers)));
    for (let v = 0; v < veins; v++) {
      let x = Math.floor(Math.random() * this.cols), y = Math.floor(Math.random() * this.rows);
      const deep = this.rowDepth(y) / 40;
      let tot = 0;
      const w = ores.map((o, r) => { const ww = ORE_WEIGHT[o] * (1 + deep * r); tot += ww; return ww; });
      let pick = Math.random() * tot, ore: VeinOre = ores[0];
      for (let k = 0; k < ores.length; k++) { pick -= w[k]; if (pick <= 0) { ore = ores[k]; break; } }
      const rr = Math.random();
      const d: Density = rr < 0.25 ? 2 : rr < 0.55 ? 0 : 1;
      const len = 3 + Math.floor(Math.random() * (d === 2 ? 5 : 9));
      for (let s = 0; s < len; s++) {
        const i = this.at(x, y);
        if (i >= 0 && ok(i) && !this.special[i]) { this.density[i] = d; this.vein[i] = ore; }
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
      for (const c of cells) { this.link[c] = cells[0]; this.special[c] = ''; this.density[c] = this.density[cells[0]]; this.vein[c] = this.vein[cells[0]]; }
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
  /** Tiefe (Meter) einer Reihe: die Reihen teilen sich die Meter der Ebene. */
  rowDepth(y: number) { return this.depth0 + Math.floor((y * this.span) / this.rows); }
  depth(i: number) { return this.rowDepth(this.y(i)); }
  /** Sichtbares Material: Erz der Ader, sonst Gestein nach Tiefe. */
  ore(i: number): Ore { return this.vein[this.anchor(i)] || oreAt(this.depth(i)); }
  /** Loot eines (ganzen) Blocks inkl. Dichte; Giga-Blöcke geben ×8. */
  value(i: number) {
    const a = this.anchor(i);
    const v = this.vein[a];
    return valueAt(this.depth(a)) * (v ? ORE_VALUE[v] * DENSITY_VALUE[this.density[a]] : 1) * (this.link[i] >= 0 ? 4 * GIGA_VALUE : 1);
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

  /** Schacht mitten im Dorf (SHAFT_COLS breit): nur hier kommt man von oben ins Feld. */
  inShaft(x: number) { const c = Math.floor(this.cols / 2); return x >= c - 2 && x <= c + 2; }
  /** Kletterseile: Spalten, in denen ein schmaler Seil-Schacht durchs Erdreich ins Feld führt (Upgrade „Kletterseile“). */
  ropeCols: number[] = [];
  /** Kommt man in Spalte x von oben ins Feld? (Hauptschacht oder Kletterseil) */
  isEntry(x: number) { return this.inShaft(x) || this.ropeCols.includes(x); }
  /** Seil-Spalten für eine Upgrade-Stufe: 1 = beide Ränder, 2 = + Viertel, 3 = + Achtel. */
  static ropeColsFor(cols: number, lvl: number): number[] {
    if (lvl <= 0) return [];
    const fr = lvl >= 3 ? [0, 1 / 8, 1 / 4, 3 / 8, 5 / 8, 3 / 4, 7 / 8, 1] : lvl >= 2 ? [0, 1 / 4, 3 / 4, 1] : [0, 1];
    const c = Math.floor(cols / 2), out: number[] = [];
    for (const q of fr) {
      const x = Math.min(cols - 1, Math.round(q * (cols - 1)));
      if (x >= c - 3 && x <= c + 3) continue; // nicht direkt neben den Hauptschacht
      if (!out.includes(x)) out.push(x);
    }
    return out;
  }
  setRopes(cols: number[]) {
    if (cols.length === this.ropeCols.length && cols.every((v, i) => v === this.ropeCols[i])) return false;
    this.ropeCols = cols;
    this.refreshExposed();
    return true;
  }
  get shaftX0() { return this.left + (Math.floor(this.cols / 2) - 2) * BLOCK; }
  get shaftX1() { return this.shaftX0 + SHAFT_COLS * BLOCK; }
  /** Fackeln, die Krümel in dunklen Gängen aufgestellt haben (Zellen-Index). */
  torches: number[] = [];

  /** Freiliegend: unter dem Schacht oder ein Nachbar ist schon weg (Seiten und Oberfläche sind Erdreich/Dorf). */
  calcExposed(i: number): boolean {
    if (!this.isAlive(i)) return false;
    if (this.y(i) === 0 && this.isEntry(this.x(i))) return true;
    return this.neighbors(i).some(j => !this.isAlive(j));
  }
  refreshExposed() {
    this.exposed = this.hp.map((_, i) => this.calcExposed(i));
  }

  /** Seite, an der ein Krümel stehen kann (oben bevorzugt). */
  openSide(i: number): [number, number] {
    const x = this.x(i), y = this.y(i);
    const up = y === 0 ? this.isEntry(x) : !this.isAlive(this.at(x, y - 1));
    if (up && Math.random() < 0.75) return [0, -1];
    const opts: [number, number][] = [];
    if (up) opts.push([0, -1]);
    if (x > 0 && !this.isAlive(this.at(x - 1, y))) opts.push([-1, 0]);
    if (x < this.cols - 1 && !this.isAlive(this.at(x + 1, y))) opts.push([1, 0]);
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
    const old = { hp: this.hp, special: this.special, density: this.density, vein: this.vein, link: this.link, cols: this.cols, rows: this.rows };
    const remap = (oi: number) => Math.floor(oi / old.cols) * cols + (oi % old.cols) + addL;
    this.cols = cols;
    this.rows = rows;
    this.hp = []; this.maxHp = []; this.special = []; this.flash = []; this.density = []; this.vein = []; this.link = [];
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
        this.vein.push(keep ? old.vein[oi] : '');
        this.link.push(keep && old.link[oi] >= 0 ? remap(old.link[oi]) : -1);
        this.hp.push(keep ? old.hp[oi] : 0);
      }
    this.torches = this.torches.map(remap);
    this.paintVeins(chances, i => fresh[i]);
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
      cols: this.cols, rows: this.rows, layer: this.layer, depth0: this.depth0, span: this.span,
      hp: this.hp.map(h => (h > 0 ? Math.round(h * 100) / 100 : -1)), special: this.special,
      density: this.density, vein: this.vein, link: this.link, torches: this.torches,
    };
  }
}
