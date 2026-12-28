/**
 * Runde 49: Herzschlag und Klangsteine (Regeln und Zahlen: data/klang.ts, Knopf: ui/klang.ts).
 * Kurz vor dem Kern läuft in festem Takt eine warme Welle von unten durch das Feld. Was zwischen den aufgestellten
 * Klangsteinen liegt, bricht dabei. Ohne Grafik gleich, nur sofort ausgewertet; kein eigener Zufallswurf.
 */
import { handLate } from '../data/hand';
import { around, beatSec, inReach, klangCap, klangCells, klangNear, klangOpen, newKlang, SELF_SEC, selfShape, steine, toKern, type KlangState } from '../data/klang';
import { drawSprite } from '../assets';
import { duckMusic, sfx } from '../sfx';
import { BLOCK, type Field } from './field';
import type { Game } from './game';
import { glow } from './glow';
import { drawPixelLine } from './pixelfx';

/** Farben der vier Steine (Kristall und Saite), Tonlage je Stein aus der Pentatonik. */
const RGB = ['255,170,90', '90,210,190', '232,137,180', '165,150,255'];
const COL = ['#ffb25e', '#5ed3c0', '#e889b4', '#a99aff'], TON = [0.75, 1, 1.125, 1.5];
/** Ablauf nach dem Schlag: Welle steigt, Steine klingen nacheinander, dann brechen die Blöcke von innen nach außen. */
const RISE = 1.1, RING = 0.26, POP = 0.028;

interface Beat { t: number; field: Field; cells: number[]; n: number; own: boolean; rung: number; done: number; blocks: number; cx: number; cy: number }
interface Stein { x: number; y: number; id: number; at: number }

export class Klang {
  /** wartet auf Klicks ins Feld */
  aim = false;
  stones: Stein[] = [];
  /** aufgebrochene Zellen dieser Ebene: der Nebel deckt sie auf */
  tunnel: number[] = [];
  /** von selbst aufgestellt (kleinerer Deckel) */
  self = false;
  private beat: Beat | null = null;
  private wave = -1;
  private field: Field | null = null;
  private cols = 0;
  private mouse: [number, number] | null = null;
  private prev: { key: string; cells: [number, number][] } | null = null;

  constructor(private g: Game) {}

  get on(): boolean { return klangOpen(this.g.s); }
  get state(): KlangState { return (this.g.s.run.klang ??= newKlang()); }
  get max(): number { return steine(toKern(this.g.s)); }
  get busy(): boolean { return !!this.beat; }
  /** Sekunden bis zum nächsten Schlag */
  get left(): number { return Math.max(0, beatSec(toKern(this.g.s)) - this.state.t); }
  reset() { if (this.beat?.own && !this.g.headless) duckMusic(false); this.stones = []; this.beat = null; this.aim = false; this.wave = -1; this.tunnel = []; this.self = false; }
  clear() { if (!this.beat) { this.stones = []; this.self = false; } }

  update(dt: number) {
    if (!this.on) return;
    const g = this.g, f = g.field, k = this.state;
    if (f !== this.field || f.cols !== this.cols) { this.field = f; this.cols = f.cols; const aim = this.aim; this.reset(); this.aim = aim; }
    const n = this.max;
    if (n > k.seen) {
      if (n > 2 && !g.headless) g.rewards.toast({ text: n === 3 ? 'Dritter Klangstein!' : 'Vierter Klangstein!', sub: n === 3 ? 'Jetzt klingt ein ganzes Dreieck.' : 'Jetzt klingt ein ganzes Viereck.', color: COL[n - 1] });
      k.seen = n;
    }
    if (this.wave >= 0 && (this.wave += dt) > RISE * 1.6) this.wave = -1;
    if (this.beat) { this.step(this.beat, dt); return; }
    if (f.appear < 1 || g.clearT >= 0) return;
    k.t += dt;
    const all = beatSec(toKern(g.s));
    if (!this.aim && this.stones.length < 2 && k.t >= all - SELF_SEC) this.selfPlace();
    if (k.t < all) return;
    if (this.stones.length < 2) this.selfPlace();
    k.t = Math.min(k.t - all, dt);
    this.strike();
  }

  // ------------------------------------------------------------------ aufstellen
  private side(i: number): boolean { const s = this.g.field.sideOf(i); return s === 0 || (Math.abs(s) === 1 && this.g.field.wing.open[s < 0 ? 0 : 1]); }
  /** Hier kann ein Stein stehen: im Feld, nicht über der Schlucht. Auch mitten im dunklen Fels, der Schlag deckt ihn auf. */
  private free(i: number): boolean {
    const f = this.g.field;
    return i >= 0 && !f.isChasm(i) && this.side(i);
  }
  private cellsOf(pts: { x: number; y: number }[], self: boolean): [number, number][] {
    const f = this.g.field;
    if (pts.length < 2) return [];
    const side = f.sideOf(f.at(pts[0].x, pts[0].y));
    return klangCells(pts.map(p => [p.x, p.y] as const), klangCap(pts.length, self, handLate(this.g.s.kern.count)), (x, y) => { const i = f.at(x, y); return i >= 0 && f.isMinable(i) && f.sideOf(i) === side; });
  }
  private place(i: number): 'ok' | 'weg' | 'weit' | 'nein' {
    const f = this.g.field, x = f.x(i), y = f.y(i);
    const old = this.stones.findIndex(s => s.x === x && s.y === y);
    if (old >= 0) { this.stones.splice(old, 1); return 'weg'; }
    if (this.stones.length >= this.max || !this.free(i)) return 'nein';
    if (this.stones.length && f.sideOf(i) !== f.sideOf(f.at(this.stones[0].x, this.stones[0].y))) return 'weit';
    if (!inReach(this.stones.map(s => [s.x, s.y] as const), [x, y])) return 'weit';
    let id = 0;
    while (this.stones.some(s => s.id === id)) id++;
    this.stones.push({ x, y, id, at: this.g.time });
    this.self = false;
    return 'ok';
  }
  /** Block, um den gerade die meisten Krümel graben (-1 = keiner). */
  spot(): number {
    const g = this.g, f = g.field, t: number[] = [], seen = (i: number) => this.free(i) && (g.headless || !g.fog.hidden(i));
    for (const k of g.krumel) if (k.target >= 0 && f.isMinable(k.target) && seen(k.target)) t.push(k.target);
    if (!t.length) for (const i of g.exposed()) if (f.isMinable(i) && seen(i)) t.push(i);
    let best = -1, most = 0;
    for (const a of t) {
      let n = 0;
      for (const b of t) if (Math.abs(f.x(a) - f.x(b)) <= 5 && Math.abs(f.y(a) - f.y(b)) <= 4) n++;
      if (n > most) { most = n; best = a; }
      if (t.length > 200) break; // nur die Ersatz-Liste wird so lang
    }
    return best;
  }
  /** Von selbst: um diesen Block herum. */
  private selfPlace() {
    const g = this.g, f = g.field, n = this.max, best = this.spot();
    if (best < 0) return;
    const side = f.sideOf(best), cx = f.x(best), cy = Math.max(1, Math.min(f.rows - 2, f.y(best) + 1));
    this.stones = [];
    for (const [dx, dy] of selfShape(n, this.state.beats)) {
      let x = cx + dx; const y = Math.max(0, Math.min(f.rows - 1, cy + dy));
      while (x !== cx && (x < 0 || x >= f.cols || f.side(x, y) !== side)) x -= Math.sign(dx);
      if (f.at(x, y) < 0 || f.isChasm(f.at(x, y)) || !inReach(this.stones.map(s => [s.x, s.y] as const), [x, y])) continue;
      this.stones.push({ x, y, id: this.stones.length, at: g.time });
    }
    this.self = true;
    if (this.stones.length < 2) this.stones = [];
  }

  // ------------------------------------------------------------------ der Schlag
  private strike() {
    const g = this.g, f = g.field, k = this.state;
    const pts = this.stones.map(s => [s.x, s.y] as const), n = pts.length;
    const cells = this.cellsOf(this.stones, this.self).map(([x, y]) => f.at(x, y));
    this.aim = false;
    k.beats++;
    if (!this.self && n > 1) k.own++;
    this.beat = { t: 0, field: f, cells, n, own: !this.self, rung: 0, done: 0, blocks: 0,
      cx: f.left + (pts.reduce((a, p) => a + p[0], 0) / Math.max(1, n) + 0.5) * BLOCK, cy: (pts.reduce((a, p) => a + p[1], 0) / Math.max(1, n) + 0.5) * BLOCK };
    if (g.headless) { for (const i of cells) if (!this.crack(this.beat, i)) break; this.finish(this.beat); return; }
    this.wave = 0;
    sfx('heartbeat', 0.85);
    if (!this.self && n > 1) duckMusic(true);
  }
  private crack(b: Beat, i: number): boolean {
    const g = this.g, f = b.field;
    if (g.field !== f || g.clearT >= 0) return false;
    if (!f.isMinable(i)) return true;
    const n0 = g.s.totals.blocks;
    g.hit(i, f.hp[f.anchor(i)] * 1e3);
    b.blocks += g.s.totals.blocks - n0;
    if (!g.headless && !f.isAlive(i)) this.tunnel.push(i);
    return g.field === f && g.clearT < 0;
  }
  private step(b: Beat, dt: number) {
    const g = this.g, f = b.field;
    b.t += dt;
    if (g.field !== f || g.clearT >= 0) { this.finish(b); return; }
    // Steine klingen nacheinander, sobald die Welle da ist
    while (b.rung < b.n && b.t >= RISE * 0.5 + b.rung * RING) {
      const s = this.stones[b.rung];
      if (s) { const [x, y] = f.center(f.at(s.x, s.y)); if (g.onScreen(x, y)) sfx('klang', TON[s.id]); g.sparkle(x, y - 6, 3); }
      b.rung++;
    }
    const pop = b.t - (RISE * 0.5 + b.n * RING);
    while (b.done < b.cells.length && pop >= b.done * POP) {
      const i = b.cells[b.done++], [x, y] = f.center(i);
      if (g.onScreen(x, y)) { g.chips(x, y, COL[b.done % b.n], 2); if (b.done % 4 === 1) sfx('break', 0.75 + b.done * 0.012); }
      if (!this.crack(b, i)) break;
    }
    if (pop > b.cells.length * POP + 0.5) this.finish(b);
  }
  private finish(b: Beat) {
    const g = this.g, k = this.state;
    k.blocks += b.blocks;
    k.best = Math.max(k.best, b.blocks);
    if (!g.headless) {
      if (b.blocks && g.field === b.field && b.own && g.onScreen(b.cx, b.cy)) { g.float(b.cx, b.cy, `${b.blocks} Blöcke`, '#ffd9a0', 10); sfx('win', 0.8); }
      if (b.own) duckMusic(false);
    }
    this.beat = null;
    this.stones = [];
    this.self = false;
  }

  // ------------------------------------------------------------------ Klick und Maus
  takes(): boolean { return this.aim; }
  click(x: number, y: number): boolean {
    const g = this.g, i = g.field.indexAt(x, y);
    if (i < 0 || y < 0) { this.aim = false; return false; }
    const r = this.place(i);
    if (r === 'ok') { sfx('klang', TON[this.stones[this.stones.length - 1].id]); if (this.stones.length >= this.max) this.aim = false; }
    else if (r === 'weg') sfx('click', 0.8);
    else g.float(x, y - 10, r === 'weit' ? 'Zu weit weg oder zu nah' : 'Hier geht es nicht', '#ffcf8a', 8);
    return true;
  }
  hover(x: number, y: number): boolean {
    this.mouse = [x, y];
    return this.aim && this.g.field.indexAt(x, y) >= 0;
  }
  /** Blöcke, die der nächste Schlag bricht (mit dem Stein unter der Maus, solange noch gezielt wird). */
  preview(): [number, number][] {
    const f = this.g.field, m = this.mouse, pts: { x: number; y: number }[] = this.stones.map(s => ({ x: s.x, y: s.y }));
    if (this.aim && m && pts.length < this.max) {
      const i = f.indexAt(m[0], m[1]);
      if (i >= 0 && m[1] >= 0 && this.free(i) && inReach(pts.map(p => [p.x, p.y] as const), [f.x(i), f.y(i)])) pts.push({ x: f.x(i), y: f.y(i) });
    }
    const key = `${pts.map(p => `${p.x},${p.y}`).join('|')}|${f.alive}|${this.self}`;
    if (this.prev?.key !== key) this.prev = { key, cells: this.cellsOf(pts, this.self) };
    return this.prev.cells;
  }

  // ------------------------------------------------------------------ Bild
  render(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, f = g.field, near = klangNear(toKern(g.s));
    if (this.wave >= 0) this.renderWave(ctx, near);
    if (this.aim || (this.stones.length > 1 && !this.beat)) this.renderPlan(ctx);
    if (!this.stones.length && !this.aim) return;
    const ord = around(this.stones.map(s => [s.x, s.y] as const)).map(p => this.stones.find(s => s.x === p[0] && s.y === p[1])!);
    const at = (s: Stein): [number, number] => { const [x, y] = f.center(f.at(s.x, s.y)); return [x, y]; };
    // Saiten zwischen den Steinen; beim Schlag schwingen sie
    const b = this.beat, tense = b ? Math.max(0, Math.min(1, (b.t - RISE * 0.5) / (b.n * RING))) : 0;
    const pairs = ord.length === 2 ? 1 : ord.length > 2 ? ord.length : 0;
    for (let i = 0; i < pairs; i++) {
      const p = ord[i], q = ord[(i + 1) % ord.length], [x1, y1] = at(p), [x2, y2] = at(q);
      if (!g.inView((x1 + x2) / 2, (y1 + y2) / 2, 180)) continue;
      const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      const amp = b ? Math.sin(g.time * 34 + i) * 3 * tense * Math.max(0, 1 - (b.t - RISE) / 1.6) : 0;
      const mx = (x1 + x2) / 2 + nx * amp * 2, my = (y1 + y2) / 2 - 4 + ny * amp * 2;
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#120c1c';
      drawPixelLine(ctx, x1, y1 - 3, mx, my + 1, 0, 1); drawPixelLine(ctx, mx, my + 1, x2, y2 - 3, 0, 1);
      ctx.globalAlpha = 0.6 + 0.4 * tense;
      ctx.fillStyle = COL[p.id]; drawPixelLine(ctx, x1, y1 - 4, mx, my, 0, 1);
      ctx.fillStyle = COL[q.id]; drawPixelLine(ctx, mx, my, x2, y2 - 4, 0, 1);
      ctx.globalAlpha = 1;
    }
    for (const s of this.stones) {
      const [x, y] = at(s);
      if (!g.inView(x, y, 30)) continue;
      const age = g.time - s.at, drop = age < 0.18 ? Math.round((0.18 - age) * 40) : 0;
      const idx = b ? this.stones.indexOf(s) : -1, ring = b && idx < b.rung && b.t < 2.4;
      drawSprite(ctx, 'klangstein', `${ring ? 'ring' : 'idle'}${s.id}`, g.time, Math.round(x), Math.round(y + 8 - 12 - drop));
      g.ambience.lights.push([x, y - 4, ring ? 52 : 36], [x, y - 6, 18]);
    }
    if (this.aim && this.mouse && this.stones.length < this.max) {
      const i = f.indexAt(this.mouse[0], this.mouse[1]);
      if (i >= 0 && this.mouse[1] >= 0) {
        const [x, y] = f.center(i), ok = this.free(i) && inReach(this.stones.map(s => [s.x, s.y] as const), [f.x(i), f.y(i)]);
        let id = 0; while (this.stones.some(s => s.id === id)) id++;
        ctx.globalAlpha = ok ? 0.8 : 0.3;
        drawSprite(ctx, 'klangstein', `idle${id}`, 0, x, y - 4);
        ctx.globalAlpha = 1;
      }
    }
  }

  /** Warme Welle von unten: heller Kamm, darunter Glut, die in groben Pixeln ausläuft. Nach oben hin wird sie schwächer. */
  private renderWave(ctx: CanvasRenderingContext2D, near: number) {
    const g = this.g, f = g.field, v = g.view, H = f.height, q = this.wave / RISE;
    const x0 = Math.max(f.left, v.x0), x1 = Math.min(f.left + f.cols * BLOCK, v.x1), y = H - q * H;
    const a = (0.4 + 0.35 * near) * Math.min(1, Math.max(0, 1.5 - q) * 1.6);
    if (x1 <= x0 || a <= 0 || y > v.y1 + 60 || y < v.y0 - 90) return;
    // Kamm als feine Pixel-Linie mit Lücken, darunter Funken, die nach unten hin seltener werden
    const rows: [string, number, number][] = [['#ffcf8a', 0.9, 0.86], ['#f09a4e', 0.7, 0.62], ['#d9743c', 0.65, 0.4], ['#d9743c', 0.55, 0.26], ['#b4542f', 0.55, 0.2], ['#b4542f', 0.5, 0.14], ['#8a3a34', 0.5, 0.1], ['#8a3a34', 0.45, 0.07], ['#6a2c38', 0.45, 0.05]];
    const S = 2, from = Math.floor(x0 / S);
    for (let r = 0; r < rows.length; r++) {
      const [col, al, fill] = rows[r];
      ctx.globalAlpha = a * al;
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let c = from; c * S < x1; c++) {
        const h = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
        if (h - Math.floor(h) > fill) continue;
        const yy = Math.round(this.crest(c * S, y) / S) * S + (r < 2 ? r * S : r * 5 - 6);
        if (yy >= 0 && yy < H) ctx.rect(c * S, yy, S, S);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  /** Höhe des Kamms: in der Mitte voraus (der Kern sitzt unter dem Schacht), dazu eine kleine Unruhe. */
  private crest(x: number, y: number): number { return y + Math.sin(x * 0.05) * 4 + Math.sin(x * 0.017 + 2) * 9 + Math.abs(x) * 0.06; }

  /** Farbiges Licht: warmer Schein an der Welle, Kristall-Schein an den Steinen. */
  light(d: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, f = g.field, v = g.view, near = klangNear(toKern(g.s));
    if (this.wave >= 0) {
      const q = this.wave / RISE, y = f.height - q * f.height, a = (0.13 + 0.1 * near) * Math.min(1, Math.max(0, 1.5 - q) * 1.6);
      const x0 = Math.max(f.left, v.x0 - 60), x1 = Math.min(-f.left, v.x1 + 60);
      if (a > 0 && y > -20) for (let x = Math.ceil(x0 / 44) * 44; x < x1; x += 44) glow(d, x, this.crest(x, y) + 14, 62, '255,140,64', a);
    }
    const b = this.beat;
    this.stones.forEach((s, i) => {
      const [x, y] = f.center(f.at(s.x, s.y)), ring = b && i < b.rung ? Math.max(0, 1 - (b.t - RISE * 0.5 - i * RING) / 1.6) : 0;
      if (g.inView(x, y, 60)) glow(d, x, y - 9, 20 + 22 * ring, RGB[s.id], 0.3 + 0.25 * ring);
    });
  }

  /** Die Blöcke, die brechen werden: zarter Schein und eine Pixel-Linie um die ganze Fläche. */
  private renderPlan(ctx: CanvasRenderingContext2D) {
    const cells = this.preview(), f = this.g.field, L = f.left;
    if (!cells.length) return;
    const strong = this.aim || !this.self, has = new Set(cells.map(([x, y]) => y * f.cols + x));
    ctx.globalAlpha = strong ? 0.15 : 0.07;
    ctx.fillStyle = '#ffcf8a';
    ctx.beginPath();
    for (const [x, y] of cells) ctx.rect(L + x * BLOCK, y * BLOCK, BLOCK, BLOCK);
    ctx.fill();
    const edge = (o: number) => {
      ctx.beginPath();
      for (const [x, y] of cells) {
        const X = L + x * BLOCK, Y = y * BLOCK, i = y * f.cols + x;
        if (!has.has(i - f.cols)) ctx.rect(X, Y + o, BLOCK, 1);
        if (!has.has(i + f.cols)) ctx.rect(X, Y + 15 - o, BLOCK, 1);
        if (x === 0 || !has.has(i - 1)) ctx.rect(X + o, Y, 1, BLOCK);
        if (x === f.cols - 1 || !has.has(i + 1)) ctx.rect(X + 15 - o, Y, 1, BLOCK);
      }
      ctx.fill();
    };
    ctx.globalAlpha = strong ? 0.5 : 0.25; ctx.fillStyle = '#120c1c'; edge(1);
    ctx.globalAlpha = strong ? 0.85 : 0.4; ctx.fillStyle = '#ffcf8a'; edge(0);
    ctx.globalAlpha = 1;
  }
}
