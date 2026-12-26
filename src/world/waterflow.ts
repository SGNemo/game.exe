/**
 * Runde 21 (Wunsch der Person): Wasser verschwindet nicht mehr, wenn es freigelegt wird, sondern fließt nach unten.
 * Nur Optik (ohne Grafik/`headless` passiert nichts), das Spiel und der Bot bleiben gleich.
 *
 * Woher das Wasser kommt:
 * - Glühwurm-See: verliert ein See seinen Boden oder eine Wand (Krümel graben drunter oder daneben), läuft sein
 *   Wasser aus statt zu verschwinden.
 * - Wassertaschen: wird ein Block einer Wassertasche abgebaut, kommt sein Wasser heraus.
 * Wohin: es fällt als dünner Strahl, sammelt sich als Pfütze auf dem nächsten Boden, läuft über Kanten weiter
 * und versickert ganz unten im Feld durch den Boden (kleine Tropfen sinken ins Gestein). Rechnung rein in
 * `data/waterflow.ts`. Im Nebel (Fog of War) wird nichts gezeichnet.
 */
import type { Game } from './game';
import { BLOCK } from './field';
import { h3 } from './ambience';
import { FX } from './fx';
import { drawSprite, hasAnim } from '../assets';
import { poolLevels, stepWater, waterState, W_CHASM, W_OPEN, W_ROCK, type WaterGrid, type WaterState } from '../data/waterflow';

/** So oft (s) wird geprüft, ob ein See ausläuft oder eine Wassertasche offen ist. */
const SCAN_EVERY = 0.2;
/** Wasser je abgebautem Block einer Wassertasche (1 = volle Zelle). */
export const POCKET_WATER = 0.9;

/** So lange (s) läuft ein neuer See voll. */
const LAKE_FILL_SEC = 4;
/** So breit (px) fällt der Wasserspiegel zu einer offenen Kante hin ab. */
const BANK = 10;

export class WaterFlow {
  /** Aus, um alt und neu zu vergleichen (`game.water.on = false` oder `?wasser=0`). */
  on = true;
  private grid: WaterGrid = { cols: 0, rows: 0, cell: new Uint8Array(0) };
  private st: WaterState = waterState(0);
  private field: unknown = null;
  private scanT = 0;
  private acc = 0;
  /** Zellen, auf denen gerade ein See steht → Pegel (Anteil einer Zelle) */
  private lake = new Map<number, number>();
  /** noch geschlossene Blöcke von Wassertaschen */
  private pocketCells = new Set<number>();
  private any = false;
  private levels = new Float32Array(0);
  /** 26.12.: gezeigter Pegel je Zelle in Welt-Pixeln, läuft dem echten weich nach (vorher sprang er) */
  private show = new Float32Array(0);
  /** Seen im Bild: je See Reihe, erste, letzte Spalte; `grow` = Füllstand je Zelle (neue Seen laufen langsam voll) */
  private runs: number[] = [];
  private grow = new Map<number, number>();
  /** auf welcher Seite der Zelle der Strahl fällt (1 links, 2 rechts, 4 Mitte), bleibt für die ganze Fallstrecke */
  private side = new Uint8Array(0);

  constructor(private g: Game) {
    if (typeof location !== 'undefined' && /[?&]wasser=0/.test(location.search)) this.on = false;
  }

  /** Wasser gerade unterwegs? (für Tests im Browser) */
  get total(): number { let s = 0; for (const v of this.st.w) s += v; return s; }

  /** Wasser an Zelle i hinzufügen (z. B. zum Ausprobieren: `game.water.pour(i, 3)`). */
  pour(i: number, amount: number) {
    this.sync();
    const f = this.g.field;
    let rest = amount;
    // was nicht in die Zelle passt, stapelt sich darüber
    for (let c = i; rest > 0 && c >= 0; c -= f.cols) {
      if (this.grid.cell[c] !== W_OPEN) break;
      const m = Math.min(rest, 1 - this.st.w[c]);
      this.st.w[c] += m; rest -= m;
    }
    this.any = true;
  }

  private sync(): boolean {
    const f = this.g.field, n = f.cols * f.rows;
    if (this.field !== f || this.grid.cols !== f.cols || this.grid.rows !== f.rows) {
      this.field = f;
      this.grid = { cols: f.cols, rows: f.rows, cell: new Uint8Array(n) };
      this.st = waterState(n);
      this.levels = new Float32Array(f.cols);
      this.show = new Float32Array(n);
      this.side = new Uint8Array(n);
      this.grow = new Map();
      this.fillCells();
      this.lake = this.findLakes();
      for (const i of this.lake.keys()) this.grow.set(i, 1);
      this.pocketCells = this.findPockets();
      this.any = false;
      return true;
    }
    return false;
  }

  private fillCells() {
    const f = this.g.field, cell = this.grid.cell;
    for (let i = 0; i < cell.length; i++) cell[i] = f.solid[i] ? (f.isChasm(i) ? W_CHASM : W_ROCK) : f.hp[i] <= 0 ? W_OPEN : W_ROCK;
  }

  /** Seen, wie sie gerade zu sehen sind (Reihe, erste, letzte Spalte), oder null, wenn die Kulisse selbst suchen soll. */
  lakes(): number[] | null { return this.on && !this.g.headless && this.field === this.g.field && this.grid.rows === this.g.field.rows ? this.runs : null; }
  /** Füllstand (0..1, kurz auch darüber) des Sees in Reihe y ab Spalte x. */
  lakeFill(y: number, x: number): number { return this.lakes() ? this.grow.get(y * this.grid.cols + x) ?? 1 : 1; }

  private findLakes(): Map<number, number> {
    const f = this.g.field, out = new Map<number, number>(), { w, fall } = this.st;
    const runs = this.g.scenery.lakeRuns(0, f.rows - 2);
    this.runs = [];
    for (let n = 0; n < runs.length; n += 3) {
      const y = runs[n], x0 = runs[n + 1], x1 = runs[n + 2];
      // Solange noch Wasser hineinläuft, ist es eine Pfütze und kein See (sonst lägen zwei Wasser übereinander)
      let busy = false;
      if (y > 0) for (let x = x0; x <= x1 && !busy; x++) { const a = (y - 1) * f.cols + x; busy = w[a] > 0.01 || fall[a] > 0.05; }
      if (busy) continue;
      this.runs.push(y, x0, x1);
      const lvl = (5 + Math.min(4, x1 - x0 + 1)) / BLOCK; // wie Scenery.drawWater
      for (let x = x0; x <= x1; x++) out.set(y * f.cols + x, lvl);
    }
    return out;
  }

  private findPockets(): Set<number> {
    const f = this.g.field, out = new Set<number>();
    for (const p of f.wing.pockets || []) if (p.kind === 'wasser') for (const c of p.cells) if (f.isAlive(c)) out.add(c);
    return out;
  }

  update(dt: number) {
    if (!this.on || this.g.headless) return;
    const fresh = this.sync();
    this.scanT += dt;
    if (!fresh && this.scanT >= SCAN_EVERY) {
      this.scanT = 0;
      this.fillCells();
      const f = this.g.field;
      // Seen, die gerade verschwunden sind: Wasser bleibt und läuft aus
      const now = this.findLakes();
      for (const [i, lvl] of this.lake) {
        if (now.has(i) || this.grid.cell[i] !== W_OPEN) continue;
        const q = lvl * (this.grow.get(i) ?? 1);
        this.st.w[i] = Math.min(1, this.st.w[i] + q);
        this.show[i] = q * BLOCK; // gleicher Pegel wie eben noch der See
        this.grow.delete(i);
        this.any = true;
      }
      // neue Seen: Wasser, das schon da liegt, wird ihr Anfang, der Rest läuft langsam nach
      for (let n = 0; n < this.runs.length; n += 3) {
        const r = this.runs[n] * f.cols, x0 = this.runs[n + 1], x1 = this.runs[n + 2];
        let sum = 0, neu = false;
        for (let x = x0; x <= x1; x++) { const i = r + x, l = now.get(i)!; if (this.lake.has(i)) sum += this.grow.get(i) ?? 1; else { neu = true; sum += this.st.w[i] / l; this.st.w[i] = 0; this.show[i] = 0; } }
        if (neu) for (let x = x0; x <= x1; x++) this.grow.set(r + x, Math.min(1.7, sum / (x1 - x0 + 1)));
      }
      this.lake = now;
      // abgebaute Blöcke von Wassertaschen geben ihr Wasser frei
      for (const c of this.pocketCells) {
        if (f.isAlive(c)) continue;
        this.pocketCells.delete(c);
        if (this.grid.cell[c] === W_OPEN) { this.pour(c, POCKET_WATER); }
      }
      for (const c of this.findPockets()) this.pocketCells.add(c);
    }
    for (const [i, q] of this.grow) if (q !== 1) this.grow.set(i, q < 1 ? Math.min(1, q + dt / LAKE_FILL_SEC) : Math.max(1, q - dt / LAKE_FILL_SEC));
    if (!this.any) return;
    this.acc = Math.min(0.25, this.acc + dt);
    if (this.acc < 1 / 30) return;
    stepWater(this.grid, this.st, this.acc);
    this.ease(this.acc);
    this.acc = 0;
    let any = false;
    const { w, fall, seep, wet, edge } = this.st;
    for (let i = 0; i < w.length; i++) if (w[i] > 0 || this.show[i] > 0.3 || fall[i] > 0.01 || seep[i] > 0.001 || wet[i] > 0 || Math.abs(edge[i]) > 0.01) { any = true; break; }
    this.any = any;
  }

  /** Gezeigten Pegel nachführen und merken, auf welcher Seite das Wasser über die Kante läuft. */
  private ease(dt: number) {
    const { cols, rows, cell } = this.grid, k = Math.min(1, dt * 7), { fall } = this.st;
    for (let y = 0; y < rows; y++) {
      const lv = poolLevels(this.grid, this.st, y, this.levels);
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, below = y === rows - 1 ? W_ROCK : cell[i + cols];
        const boden = below === W_ROCK || (below === W_OPEN && (this.show[i + cols] > BLOCK - 2 || this.lake.has(i + cols)));
        this.show[i] = boden && cell[i] === W_OPEN ? this.show[i] + (lv[x] * BLOCK - this.show[i]) * k : 0;
      }
    }
    for (let i = 0; i < fall.length; i++) {
      if (fall[i] <= 0.03) { this.side[i] = 0; continue; }
      const x = i % cols, oben = i >= cols ? this.side[i - cols] : 0;
      const m = oben || (x > 0 && this.show[i - 1] > 0.5 ? 1 : 0) | (x < cols - 1 && this.show[i + 1] > 0.5 ? 2 : 0);
      if (m) this.side[i] = m; else if (!this.side[i]) this.side[i] = 4;
    }
  }

  /** Nach den Blöcken und vor dem Nebel zeichnen. */
  render(ctx: CanvasRenderingContext2D) {
    if (!this.on || this.g.headless || !this.any) return;
    const g = this.g, f = g.field, t = g.time, { cols, rows, cell } = this.grid;
    if (this.field !== f) return;
    const { w, fall, seep, wet, edge } = this.st;
    const fogOn = g.fog.on;
    const vis = (i: number) => !fogOn || !g.fog.hidden(i);
    const full = FX.count > 0.3;
    for (let y = 0; y < rows; y++) {
      const top = y * BLOCK;
      let rowAny = false;
      for (let x = 0, i = y * cols; x < cols; x++, i++) if (w[i] > 0 || this.show[i] > 0 || fall[i] > 0.02 || wet[i] > 0 || seep[i] > 0.001 || Math.abs(edge[i]) > 0.01) { rowAny = true; break; }
      if (!rowAny) continue;
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const x0 = f.left + x * BLOCK;
        if (!g.inView(x0 + BLOCK / 2, top + BLOCK / 2, BLOCK)) continue;
        if (!vis(i)) continue;
        // nasse Spur auf dem Boden: dunkler, leicht glänzender Streifen
        if (wet[i] > 0 && w[i] < 0.01 && cell[i] === W_OPEN) {
          const below = y === rows - 1 ? W_ROCK : cell[i + cols];
          if (below === W_ROCK) {
            ctx.fillStyle = `rgba(10,20,40,${(0.28 * wet[i]).toFixed(3)})`;
            ctx.fillRect(x0, top + BLOCK - 1, BLOCK, 2);
          }
        }
        // stehendes Wasser (Pfütze, Becken)
        if (this.show[i] >= 0.6 && !this.lake.has(i)) this.drawPool(ctx, i, x, y, x0, top, t);
        // Strahl nach unten
        if (fall[i] > 0.02) this.drawStream(ctx, i, x, y, x0, top, t);
        // Überlauf in eine Schlucht
        if (Math.abs(edge[i]) > 0.01) this.drawEdgeFall(ctx, x0, top, edge[i], t, x, y);
        // Versickern: Tropfen sinken in den Boden
        if (seep[i] > 0.001 && full) this.drawSeep(ctx, x, y, x0, top, seep[i], t);
      }
    }
    // gesicherte Wassertaschen: Wasser steht noch im Block, bis er abgebaut wird
    for (const p of f.wing.pockets || []) {
      if (p.kind !== 'wasser' || !p.secured) continue;
      for (const c of p.cells) {
        if (!f.isAlive(c) || !vis(c)) continue;
        const [cx, cy] = f.center(c);
        if (!g.inView(cx, cy, BLOCK)) continue;
        if (hasAnim('expedition2', 'pocket_water')) drawSprite(ctx, 'expedition2', 'pocket_water', t + c * 0.21, cx, cy, { alpha: 0.45 });
        else {
          ctx.fillStyle = 'rgba(90,170,255,0.25)';
          ctx.fillRect(cx - BLOCK / 2 + 2, cy - BLOCK / 2 + 2, BLOCK - 4, BLOCK - 4);
        }
      }
    }
  }

  /** Pegel (px) an Pixel-Spalte px der Zelle: weich zwischen den Zellen, zu einer offenen Kante hin abfallend. */
  private levelAt(i: number, x: number, px: number): number {
    const { cols, cell } = this.grid, a = this.show[i];
    const nb = (d: number) => {
      const n = x + d;
      if (n < 0 || n >= cols || cell[i + d] === W_ROCK) return a; // Wand
      return this.show[i + d];
    };
    const links = px < BLOCK / 2, n = nb(links ? -1 : 1), rand = links ? px : BLOCK - 1 - px;
    if (n <= 0.05) return a * Math.min(1, Math.sqrt((rand + 0.5) / BANK));
    return a + (n - a) * (0.5 - (rand + 0.5) / BLOCK);
  }

  /** Pfütze oder Becken in denselben Farben wie die Seen, damit ein auslaufender See nicht umspringt. */
  private drawPool(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, x0: number, top: number, t: number) {
    const { cols } = this.grid, bot = top + BLOCK;
    const covered = y > 0 && this.show[i - cols] > 0.6;
    for (let px = 0; px < BLOCK;) {
      const h = covered ? BLOCK : Math.round(this.levelAt(i, x, px));
      let e = px + 2;
      while (e < BLOCK && (covered || Math.round(this.levelAt(i, x, e)) === h)) e += 2;
      const wd = e - px;
      if (h > 0) {
        ctx.fillStyle = 'rgba(26,96,108,0.6)';
        ctx.fillRect(x0 + px, bot - h, wd, h);
        const d = Math.min(5, h >> 1);
        if (d) { ctx.fillStyle = 'rgba(10,30,50,0.45)'; ctx.fillRect(x0 + px, bot - d, wd, d); }
        if (!covered && h > 1) { ctx.fillStyle = 'rgba(150,255,235,0.2)'; ctx.fillRect(x0 + px, bot - h, wd, 1); }
      }
      px = e;
    }
    if (covered) return;
    // Glanzpunkte wie auf den Seen, erst wenn wirklich Wasser steht
    for (let px = 0; px < BLOCK; px += 2) {
      const h = Math.round(this.levelAt(i, x, px)), wx = x0 + px;
      if (h < 3) continue;
      const k = Math.sin(wx * 0.35 + t * 1.7) + Math.sin(wx * 0.13 - t * 0.9);
      if (k > 0.6) { ctx.fillStyle = `rgba(170,255,240,${(0.2 + 0.2 * (k - 0.6)).toFixed(3)})`; ctx.fillRect(wx, bot - h, 2, 1); }
    }
  }

  /** x-Lagen der Strahlen in dieser Spalte (an der Kante, über die das Wasser kommt). */
  private streamXs(i: number, x: number, x0: number, wide: number): number[] {
    const m = this.side[i], out: number[] = [];
    if (m & 1) out.push(x0 + 1);
    if (m & 2) out.push(x0 + BLOCK - 1 - wide);
    if (!out.length) out.push(Math.round(x0 + BLOCK / 2 - wide / 2 + (h3(x, 0, 213) - 0.5) * 4));
    return out;
  }

  /** Strahl von dieser Zelle nach unten; wird beim Versiegen erst schmal, dann blass (kein An und Aus). */
  private drawStream(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, x0: number, top: number, t: number) {
    const { fall } = this.st, { cols, rows, cell } = this.grid;
    const q = fall[i], kraft = Math.min(1, q / 0.35);
    const wide = q > 2 ? 3 : q > 0.2 ? 2 : 1;
    const above = y > 0 ? i - cols : -1;
    const fromAbove = above >= 0 && fall[above] > 0.02;
    const y0 = fromAbove ? top : top + BLOCK - (this.side[i] & 3 ? 2 : 6);
    const j = y < rows - 1 ? i + cols : -1;
    let y1 = top + BLOCK, splash = false;
    if (j >= 0 && cell[j] === W_OPEN) {
      const unten = y + 2 >= rows ? W_ROCK : cell[j + cols];
      if (unten === W_ROCK || this.show[j] > 0.6 || this.lake.has(j)) {
        const see = this.lake.get(j);
        y1 += BLOCK - Math.max(1, Math.round(see !== undefined ? see * (this.grow.get(j) ?? 1) * BLOCK : this.show[j]));
        splash = true;
      }
    } else if (j >= 0 && cell[j] === W_CHASM) y1 += 6;
    const len = Math.max(1, y1 - y0);
    for (const sx of this.streamXs(i, x, x0, wide)) {
      ctx.fillStyle = `rgba(64,150,160,${(0.7 * kraft).toFixed(3)})`;
      ctx.fillRect(sx, y0, wide, len);
      // heller Faden und Glanz, der über Zellgrenzen hinweg nach unten wandert
      ctx.fillStyle = `rgba(170,240,235,${(0.55 * kraft).toFixed(3)})`;
      const lauf = Math.floor(t * 60);
      for (let yy = y0; yy < y1; yy++) if ((((yy - lauf + sx * 5) % 13) + 13) % 13 < 4) ctx.fillRect(sx + (wide > 2 ? 1 : 0), yy, 1, 1);
      if (!splash) continue;
      // Aufprall: zwei Wellen-Striche laufen auseinander, dazu ein paar Spritzer (nur ganze Pixel)
      const ph = (t * 1.5 + h3(x, y, 212)) % 1, r = 2 + Math.floor(ph * 6);
      ctx.fillStyle = `rgba(170,255,240,${(0.4 * kraft * (1 - ph)).toFixed(3)})`;
      const l = Math.max(x0, sx - r), re = Math.min(x0 + BLOCK - 2, sx + wide + r - 2);
      ctx.fillRect(l, y1, 2, 1); ctx.fillRect(re, y1, 2, 1);
      if (FX.count > 0.3) for (let k = 0; k < 3; k++) {
        const p = (t * 2.2 + k / 3 + h3(x, y, 215 + k)) % 1;
        ctx.fillStyle = `rgba(170,240,235,${(0.6 * kraft * (1 - p)).toFixed(3)})`;
        ctx.fillRect(Math.round(sx + (k - 1) * (2 + p * 3)), Math.round(y1 - 1 - Math.sin(p * Math.PI) * 4), 1, 1);
      }
    }
  }

  /** Wasser läuft über die Kante in eine Schlucht: kurzer Strahl, der nach unten ausdünnt. */
  private drawEdgeFall(ctx: CanvasRenderingContext2D, x0: number, top: number, e: number, t: number, x: number, y: number) {
    const sx = e < 0 ? x0 - 1 : x0 + BLOCK;
    const q = Math.min(1, Math.abs(e) * 2);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = `rgba(80,165,172,${(0.6 * q * (1 - k / 4)).toFixed(3)})`;
      ctx.fillRect(sx, top + BLOCK - 2 + k * 6, 1, 6);
    }
    const p = (t * 36 + h3(x, y, 216) * 20) % 24;
    ctx.fillStyle = `rgba(170,240,235,${(0.6 * q * (1 - p / 24)).toFixed(3)})`;
    ctx.fillRect(sx, top + BLOCK - 2 + Math.floor(p), 1, 2);
  }

  /** Versickern: dunkler Fleck im Boden, kleine Tropfen sinken langsam ins Gestein und vergehen. */
  private drawSeep(ctx: CanvasRenderingContext2D, x: number, y: number, x0: number, top: number, q: number, t: number) {
    const bot = top + BLOCK;
    const s = Math.min(1, q * 30);
    ctx.fillStyle = `rgba(8,18,36,${(0.3 * s).toFixed(3)})`;
    ctx.fillRect(x0, bot, BLOCK, 2);
    ctx.fillStyle = `rgba(8,18,36,${(0.15 * s).toFixed(3)})`;
    ctx.fillRect(x0 + 2, bot + 2, BLOCK - 4, 2);
    for (let k = 0; k < 3; k++) {
      const r = h3(x, y, 220 + k);
      const ph = (t * (0.35 + r * 0.25) + r * 7) % 1;
      const dx = Math.floor(2 + r * (BLOCK - 4));
      ctx.fillStyle = `rgba(80,165,172,${(0.55 * s * (1 - ph)).toFixed(3)})`;
      ctx.fillRect(x0 + dx, Math.round(bot + 1 + ph * 9), 1, 2);
    }
  }
}
