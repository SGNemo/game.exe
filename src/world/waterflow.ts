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
      this.fillCells();
      this.lake = this.findLakes();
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

  private findLakes(): Map<number, number> {
    const f = this.g.field, out = new Map<number, number>();
    const runs = this.g.scenery.lakeRuns(0, f.rows - 2);
    for (let n = 0; n < runs.length; n += 3) {
      const y = runs[n], x0 = runs[n + 1], x1 = runs[n + 2];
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
        this.st.w[i] = Math.min(1, this.st.w[i] + lvl);
        this.any = true;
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
    if (!this.any) return;
    this.acc = Math.min(0.25, this.acc + dt);
    if (this.acc < 1 / 30) return;
    stepWater(this.grid, this.st, this.acc);
    this.acc = 0;
    let any = false;
    const { w, fall, seep, wet, edge } = this.st;
    for (let i = 0; i < w.length; i++) if (w[i] > 0 || fall[i] > 0.01 || seep[i] > 0.001 || wet[i] > 0 || Math.abs(edge[i]) > 0.01) { any = true; break; }
    this.any = any;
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
      for (let x = 0, i = y * cols; x < cols; x++, i++) if (w[i] > 0 || fall[i] > 0.02 || wet[i] > 0 || seep[i] > 0.001 || Math.abs(edge[i]) > 0.01) { rowAny = true; break; }
      if (!rowAny) continue;
      const lv = poolLevels(this.grid, this.st, y, this.levels);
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
            ctx.fillStyle = `rgba(150,200,240,${(0.12 * wet[i]).toFixed(3)})`;
            ctx.fillRect(x0 + 2 + Math.floor(h3(x, y, 211) * 8), top + BLOCK - 1, 3, 1);
          }
        }
        // stehendes Wasser (Pfütze, Becken)
        const l = lv[x];
        if (l > 0 && !this.lake.has(i)) this.drawPool(ctx, i, x, y, x0, top, l, t);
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

  private drawPool(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, x0: number, top: number, l: number, t: number) {
    const { w } = this.st, { cols, cell } = this.grid;
    const h = Math.max(1, Math.round(l * BLOCK));
    const bot = top + BLOCK, sy = bot - h;
    const above = y > 0 ? i - cols : -1;
    const covered = above >= 0 && cell[above] === W_OPEN && w[above] > 0.01;
    ctx.fillStyle = 'rgba(36,118,190,0.62)';
    ctx.fillRect(x0, sy, BLOCK, h);
    if (h > 3) { ctx.fillStyle = 'rgba(10,30,70,0.35)'; ctx.fillRect(x0, bot - Math.min(4, h - 2), BLOCK, Math.min(4, h - 2)); }
    if (covered) return;
    // Spiegel mit wandernden Glanzpunkten (ruhig, kein Blinken)
    ctx.fillStyle = 'rgba(170,225,255,0.75)';
    ctx.fillRect(x0, sy, BLOCK, 1);
    ctx.fillStyle = 'rgba(110,190,245,0.35)';
    if (h > 2) ctx.fillRect(x0, sy + 1, BLOCK, 1);
    for (let px = 0; px < BLOCK; px += 2) {
      const wx = x0 + px;
      const k = Math.sin(wx * 0.35 + t * 1.7) + Math.sin(wx * 0.13 - t * 0.9);
      if (k > 0.7) { ctx.fillStyle = `rgba(200,240,255,${(0.2 + 0.2 * (k - 0.7)).toFixed(3)})`; ctx.fillRect(wx, sy, 2, 1); }
    }
    // Ringe, wo ein Strahl hineinfällt
    if (above >= 0 && this.st.fall[above] > 0.05) {
      const ph = (t * 1.6 + h3(x, y, 212)) % 1;
      ctx.strokeStyle = `rgba(190,235,255,${(0.45 * (1 - ph)).toFixed(3)})`;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.ellipse(x0 + BLOCK / 2, sy + 0.5, 1.5 + ph * 6, 0.5 + ph, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Dünner Strahl von dieser Zelle in die darunter, mit Glanzpunkten, die nach unten wandern. */
  private drawStream(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, x0: number, top: number, t: number) {
    const { w, fall } = this.st, { cols, rows, cell } = this.grid;
    const q = fall[i];
    const wide = q > 2.5 ? 3 : 2;
    const sx = Math.round(x0 + BLOCK / 2 - wide / 2 + (h3(x, 0, 213) - 0.5) * 4);
    const above = y > 0 ? i - cols : -1;
    const fromAbove = above >= 0 && this.st.fall[above] > 0.02;
    const y0 = fromAbove ? top : Math.round(top + BLOCK - Math.max(1, w[i] * BLOCK));
    const j = y < rows - 1 ? i + cols : -1;
    let y1 = top + BLOCK;
    let splash = false;
    if (j >= 0 && cell[j] === W_OPEN && fall[j] <= 0.02) {
      y1 = top + BLOCK + Math.round(BLOCK - Math.max(1, w[j] * BLOCK));
      splash = true;
    } else if (j >= 0 && cell[j] === W_CHASM) y1 = top + BLOCK + 6;
    const a = Math.min(0.85, 0.5 + q * 0.12);
    ctx.fillStyle = `rgba(110,190,250,${a.toFixed(3)})`;
    ctx.fillRect(sx, y0, wide, Math.max(1, y1 - y0));
    // Glanz wandert nach unten
    const len = Math.max(1, y1 - y0);
    ctx.fillStyle = 'rgba(220,245,255,0.7)';
    for (let k = 0; k < 2; k++) {
      const p = (t * 40 + k * 9 + h3(x, y, 214) * 16) % len;
      ctx.fillRect(sx, y0 + Math.floor(p), wide, 2);
    }
    if (splash && FX.count > 0.3) {
      // Gischt: ein paar Pixel springen ruhig auf und ab
      for (let k = 0; k < 3; k++) {
        const ph = (t * 2.2 + k / 3 + h3(x, y, 215 + k)) % 1;
        const dx = (k - 1) * (2 + ph * 3);
        const dy = -Math.sin(ph * Math.PI) * 3;
        ctx.fillStyle = `rgba(200,235,255,${(0.6 * (1 - ph)).toFixed(3)})`;
        ctx.fillRect(Math.round(sx + dx), Math.round(y1 - 1 + dy), 1, 1);
      }
    }
  }

  /** Wasser läuft über die Kante in eine Schlucht: kurzer Strahl, der nach unten ausdünnt. */
  private drawEdgeFall(ctx: CanvasRenderingContext2D, x0: number, top: number, e: number, t: number, x: number, y: number) {
    const sx = e < 0 ? x0 - 1 : x0 + BLOCK;
    const q = Math.min(1, Math.abs(e) * 2);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = `rgba(120,185,235,${(0.6 * q * (1 - k / 4)).toFixed(3)})`;
      ctx.fillRect(sx, top + BLOCK - 2 + k * 6, 1, 6);
    }
    const p = (t * 36 + h3(x, y, 216) * 20) % 24;
    ctx.fillStyle = `rgba(220,245,255,${(0.6 * q * (1 - p / 24)).toFixed(3)})`;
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
      ctx.fillStyle = `rgba(120,185,235,${(0.55 * s * (1 - ph)).toFixed(3)})`;
      ctx.fillRect(x0 + dx, Math.round(bot + 1 + ph * 9), 1, 2);
    }
  }
}
