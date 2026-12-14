// Die laufende Spielwelt: Feld, Krümel, Nagelbrett, Kugeln, Effekte. Simuliert und zeichnet.
import { drawSprite, hasAnim, hasSheet, sheets } from '../assets';
import { WORKERS } from '../data/cards';
import { RELICS } from '../data/treasure';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { GameState } from '../state';
import { computeStats, currentPackCost, type Stats } from '../stats';
import { BLOCK, DENSITY_ANIM, Field, oreAt, type SpecialChances } from './field';
import { BALL_R, BIN_H, binBase, FIELD_GAP, PEG_DX, PEG_DY, PEG_R, SKY } from './layout';

type KKind = 'normal' | 'bohr' | 'saeger' | 'spreng' | 'magier' | 'hammer';
const KIND_MULT: Record<KKind, number> = { normal: 1, bohr: 1.5, saeger: 1.5, spreng: 1.5, magier: 3, hammer: 2 };
const MAX_VISUAL_KRUMEL = 160;
const MAX_BALLS = 260;
const MAX_PARTS = 1400;
const HARD_BITES = 40; // braucht ein Krümel mehr Bisse als das, ist der Block zu hart für ihn
const ENV_W = 150; // Platz fürs Dorf links und rechts vom Feld
const SHINY_MULT = 3;

interface Krumel {
  kind: KKind; weight: number; shiny: boolean;
  x: number; y: number; vx: number; vy: number;
  target: number; tx: number; ty: number; sx: number; sy: number;
  mining: boolean; t: number; zapT: number; phase: number; bite: number; hop: number;
  hits: number;
  path: number[]; pi: number;   // Wegpunkte (x, y, x, y, ...) durch offene Gänge
  rest: number; restMax: number; stamina: number; // Pause und Bisse bis zur nächsten Pause
  lastCell: number; dirX: number; dirY: number; // zuletzt abgebauter Block und Grabrichtung
  hardLimit: number; retryT: number; // ab dieser Härte ist ein Block zu hart für ihn; Wartezeit bis zur nächsten Wegsuche
}
interface Ball {
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  value: number; ore: string; kind: '' | 'gold' | 'bomb' | 'bounce';
  canSplit: boolean; goldHits: number; bounced: boolean; hits: number;
}
interface Peg { x: number; y: number; type: 0 | 1 | 2; lit: number }
type PartKind = 'dot' | 'ring' | 'flash' | 'smoke' | 'home' | 'sprite';
type HudTarget = 'ore' | 'shard' | 'store';
interface Part {
  k: PartKind; x: number; y: number; vx: number; vy: number; life: number; max: number;
  color: string; size: number; grav: number; sprite?: string; target?: HudTarget;
}
interface Floater { x: number; y: number; text: string; color: string; life: number; size: number }
interface Bolt { x1: number; y1: number; x2: number; y2: number; life: number; color: string; straight?: boolean; w?: number }

const ORE_COLOR: Record<string, string> = {
  stone: '#a9a6b8', copper: '#d99a6c', crystal: '#9ad7e0', stardust: '#b6a2e0',
  hardstone: '#8a7fa8', obsidian: '#6a4fa0', coin: '#ffd166',
  gold: '#f0d070', bomb: '#e8925a', shard: '#e7a6c8', laser: '#ff5ad8', treasure: '#f0d070', ultra: '#ffffff',
};
const rnd = Math.random;
const DIRS: [number, number][] = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type GameEvent = 'pack' | 'field' | 'stats' | 'relic' | 'ultra';

export class Game {
  st: Stats;
  field: Field;
  time = 0;
  krumel: Krumel[] = [];
  balls: Ball[] = [];
  pegs: Peg[] = [];
  pegRows: Peg[][] = [];
  parts: Part[] = [];
  floaters: Floater[] = [];
  bolts: Bolt[] = [];
  lasers: { x: number; y: number; life: number; w0: number; w1: number; h1: number }[] = [];
  shake = 0;
  hudPulse = { ore: 0, shard: 0, store: 0 };
  banner: { text: string; sub: string; life: number; color: string } | null = null;

  // Brett-Maße (Welt-Koordinaten), hängen von Feldgröße und Upgrades ab
  boardTop = 0; boardLeft = 0; boardRight = 0; binTop = 0; binCount = 9; binW = 0;
  bins: number[] = [];
  binFlash: number[] = [];

  // Kamera
  viewW = 800; viewH = 600;
  zoom = 1; userZoom = 1; camX = 0; camY = 0;
  hudTargets = { ore: { x: 30, y: 24 }, shard: { x: 30, y: 60 }, store: { x: 400, y: 560 } };
  /** Auto-Kamera: folgt nach ein paar Sekunden ohne Eingabe einem zufälligen Krümel */
  follow: Krumel | null = null;
  private idleT = 0;
  private followT = 0;
  private dropQueue = 0;
  private dropEach = 0;
  private dropT = 0;

  private autoT = 0;
  private clearT = -1;
  private bombs: { i: number; t: number }[] = [];
  private rateAcc = { ore: 0, shards: 0, t: 0 };
  private exposedCache: number[] | null = null;
  private aliveCache: number[] | null = null;
  private stars: { x: number; y: number; p: number }[] = [];
  private listeners: ((e: GameEvent, info?: string) => void)[] = [];

  constructor(public s: GameState) {
    this.st = computeStats(s);
    const f = s.field;
    this.field = f ? new Field(f.cols, f.rows, f.layer, f.depth0, undefined, f) : new Field(this.st.fieldCols, this.st.fieldRows, 0, 0, this.chances());
    if (!f) this.field.appear = 0.6;
    if (this.field.alive === 0) this.nextField();
    this.field.resize(this.st.fieldCols, this.st.fieldRows, this.chances());
    for (let i = 0; i < 70; i++) this.stars.push({ x: rnd(), y: rnd(), p: rnd() * 6 });
    this.layout();
    this.syncKrumel();
    this.zoom = this.fitZoom();
  }

  on(fn: (e: GameEvent, info?: string) => void) { this.listeners.push(fn); }
  private emit(e: GameEvent, info?: string) { for (const fn of this.listeners) fn(e, info); }

  private chances(): SpecialChances {
    return { gold: this.st.goldChance, bomb: this.st.bombChance, shard: this.st.shardChance, laser: this.st.laserChance, coin: this.st.coinChance, treasure: this.st.treasureChance, giga: this.st.gigaChance, veins: this.st.veins, oreTiers: this.st.oreTiers };
  }

  refreshStats() {
    this.st = computeStats(this.s);
    if (this.field.appear >= 1 && (this.field.cols < this.st.fieldCols || this.field.rows < this.st.fieldRows)) {
      this.field.resize(this.st.fieldCols, this.st.fieldRows, this.chances());
      this.dirty();
      this.ring(0, this.field.height / 2, '#ffffff', this.field.width / 2);
    }
    this.layout();
    this.syncKrumel();
    for (const k of this.krumel) { k.hardLimit = Infinity; k.retryT = 0; } // nach Upgrades nochmal probieren
    this.emit('stats');
  }

  private dirty() { this.exposedCache = null; this.aliveCache = null; }

  // ---------------- Aufbau von Brett und Kamera ----------------
  private layout() {
    const f = this.field;
    const bw = Math.max(300, Math.round(f.width * 0.7));
    this.boardLeft = -bw / 2;
    this.boardRight = bw / 2;
    this.boardTop = f.height + FIELD_GAP;
    const rows = this.st.boardRows;
    const oldLit = this.pegs;
    this.pegs = [];
    this.pegRows = [];
    const inner = bw - 18;
    for (let r = 0; r < rows; r++) {
      const count = Math.floor(inner / PEG_DX) + 1 - (r % 2);
      const x0 = -((count - 1) * PEG_DX) / 2;
      const row: Peg[] = [];
      for (let c = 0; c < count; c++) {
        const jit = (((r * 31 + c * 17) % 7) - 3) * 0.8;
        const p: Peg = { x: x0 + c * PEG_DX + jit, y: this.boardTop + 12 + r * PEG_DY, type: 0, lit: oldLit[this.pegs.length]?.lit ?? 0 };
        row.push(p);
        this.pegs.push(p);
      }
      this.pegRows.push(row);
    }
    const order = this.pegs.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
    let k = 0;
    for (let g = 0; g < this.st.goldPegs && k < order.length; g++) this.pegs[order[k++]].type = 1;
    for (let g = 0; g < this.st.splitPegs && k < order.length; g++) this.pegs[order[k++]].type = 2;
    this.binTop = this.boardTop + 12 + rows * PEG_DY + 4;
    let count = Math.floor(bw / 26);
    if (count % 2 === 0) count--;
    this.binCount = Math.max(9, count);
    this.binW = bw / this.binCount;
    this.bins = Array.from({ length: this.binCount }, (_, i) => binBase(i, this.binCount));
    if (this.binFlash.length !== this.binCount) this.binFlash = new Array(this.binCount).fill(0);
  }

  bounds() {
    const f = this.field;
    // links und rechts Platz fürs Dorf, oben für Häuser und Himmel, unten für den Einwerfen-Knopf
    return { x0: Math.min(this.boardLeft, f.left) - ENV_W, x1: Math.max(this.boardRight, f.left + f.width) + ENV_W, y0: -SKY - 70, y1: this.binTop + BIN_H + 70 };
  }
  fitZoom() {
    const b = this.bounds();
    return Math.min(this.viewW / (b.x1 - b.x0), this.viewH / (b.y1 - b.y0));
  }
  setView(w: number, h: number) {
    this.viewW = w; this.viewH = h;
  }
  /** Wo die Kamera „hingehört“: innerhalb der Spielwelt (bei kleinem Zoom mittig). */
  private softCam(): [number, number] {
    const b = this.bounds();
    const hw = this.viewW / 2 / this.zoom, hh = this.viewH / 2 / this.zoom;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    return [
      b.x1 - b.x0 < 2 * hw ? cx : clamp(this.camX, b.x0 + hw, b.x1 - hw),
      b.y1 - b.y0 < 2 * hh ? cy : clamp(this.camY, b.y0 + hh, b.y1 - hh),
    ];
  }
  /** Man darf ein Stück über den Rand wischen (federt danach zurück), aber nicht beliebig weit. */
  private clampCam() {
    const [sx, sy] = this.softCam();
    const mx = (this.viewW / this.zoom) * 0.4, my = (this.viewH / this.zoom) * 0.4;
    this.camX = clamp(this.camX, sx - mx, sx + mx);
    this.camY = clamp(this.camY, sy - my, sy + my);
  }
  toWorld(sx: number, sy: number): [number, number] {
    return [(sx - this.viewW / 2) / this.zoom + this.camX, (sy - this.viewH / 2) / this.zoom + this.camY];
  }
  toScreen(wx: number, wy: number): [number, number] {
    return [(wx - this.camX) * this.zoom + this.viewW / 2, (wy - this.camY) * this.zoom + this.viewH / 2];
  }
  /** Zoomt um einen Bildschirmpunkt (z. B. Mauszeiger). */
  zoomAt(f: number, sx = this.viewW / 2, sy = this.viewH / 2) {
    const [wx, wy] = this.toWorld(sx, sy);
    this.userZoom = clamp(this.userZoom * f, 1, 8);
    this.zoom = this.fitZoom() * this.userZoom;
    const [ax, ay] = this.toWorld(sx, sy);
    this.camX += wx - ax;
    this.camY += wy - ay;
    this.clampCam();
  }
  /** Spieler hat etwas gemacht: Auto-Kamera aus. */
  userActed() {
    this.idleT = 0;
    this.camGoal = null;
    if (this.follow) { this.follow = null; }
  }
  private camGoal: { x: number; y: number; z: number } | null = null;
  /** Kamera fährt zum Dorf, zum Feld oder zum Plinko-Brett. */
  focus(which: 'village' | 'field' | 'board') {
    const f = this.field;
    let x0: number, x1: number, y0: number, y1: number;
    if (which === 'village') { x0 = -Math.max(160, f.width * 0.35); x1 = -x0; y0 = -SKY - 70; y1 = 3 * BLOCK; }
    else if (which === 'field') { x0 = f.left - 8; x1 = f.left + f.width + 8; y0 = -24; y1 = f.height + 8; }
    else { x0 = this.boardLeft - 8; x1 = this.boardRight + 8; y0 = this.boardTop - 44; y1 = this.binTop + BIN_H + 60; }
    const z = Math.min(this.viewW / (x1 - x0), this.viewH / (y1 - y0));
    this.camGoal = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clamp(z / this.fitZoom(), 1, 8) };
    this.idleT = -6; // nach dem Hinfahren etwas länger stehen bleiben
  }
  private panT = -1;
  pan(dx: number, dy: number) {
    // Gummiband: je weiter über den Rand, desto zäher
    const [sx, sy] = this.softCam();
    const mx = (this.viewW / this.zoom) * 0.4, my = (this.viewH / this.zoom) * 0.4;
    const fx = 1 - Math.min(0.85, Math.abs(this.camX - sx) / mx), fy = 1 - Math.min(0.85, Math.abs(this.camY - sy) / my);
    const wx = dx / this.zoom, wy = dy / this.zoom;
    this.camX -= Math.sign(wx) === Math.sign(this.camX - sx) || this.camX === sx ? wx * fx : wx;
    this.camY -= Math.sign(wy) === Math.sign(this.camY - sy) || this.camY === sy ? wy * fy : wy;
    this.panT = this.time;
    this.clampCam();
  }

  // ---------------- Krümel ----------------
  private syncKrumel() {
    const want: [KKind, number][] = [
      ['normal', this.st.krumel], ['bohr', this.st.bohr], ['saeger', this.st.saeger],
      ['spreng', this.st.spreng], ['magier', this.st.magier], ['hammer', this.st.hammer],
    ];
    const total = want.reduce((a, [, n]) => a + n, 0);
    const factor = total > MAX_VISUAL_KRUMEL ? MAX_VISUAL_KRUMEL / total : 1;
    for (const [kind, n] of want) {
      const visual = n === 0 ? 0 : Math.max(1, Math.round(n * factor));
      const weight = visual ? n / visual : 1;
      const mine = this.krumel.filter(k => k.kind === kind);
      while (mine.length > visual) {
        const k = mine.pop()!;
        this.krumel.splice(this.krumel.indexOf(k), 1);
      }
      while (mine.length < visual) {
        const shiny = rnd() < this.st.shinyChance;
        const k: Krumel = {
          kind, weight, shiny, x: (rnd() - 0.5) * 80, y: -10, vx: 0, vy: 0,
          target: -1, tx: 0, ty: 0, sx: 0, sy: -1, mining: false, t: 0, zapT: 1 + rnd() * 3,
          phase: rnd() * 10, bite: 0, hop: 0, hits: 0,
          path: [], pi: 0, rest: 0, restMax: 0, stamina: 10 + Math.floor(rnd() * 8), lastCell: -1, dirX: rnd() < 0.5 ? -1 : 1, dirY: 1, hardLimit: Infinity, retryT: 0,
        };
        if (shiny) {
          this.s.totals.shinies++;
          this.float(k.x, k.y, 'SHINY!', '#ffe9a0', 10);
          this.sparkle(k.x, k.y, 14);
        }
        this.krumel.push(k);
        mine.push(k);
      }
      for (const k of mine) k.weight = weight;
    }
  }

  private exposed(): number[] {
    if (!this.exposedCache) {
      const f = this.field;
      this.exposedCache = [];
      if (f.appear >= 1) for (let i = 0; i < f.exposed.length; i++) if (f.exposed[i]) this.exposedCache.push(i);
    }
    return this.exposedCache;
  }
  private aliveList(): number[] {
    if (!this.aliveCache) {
      this.aliveCache = [];
      for (let i = 0; i < this.field.hp.length; i++) if (this.field.hp[i] > 0) this.aliveCache.push(i);
    }
    return this.aliveCache;
  }

  // Wegsuche: Breitensuche durch offene Zellen (Himmel-Reihe oben + abgebaute Blöcke).
  private bfsPrev = new Int32Array(0);
  private bfsDist = new Int32Array(0);
  private bfsQueue = new Int32Array(0);
  private retargetBudget = 0;

  private retarget(k: Krumel) {
    const f = this.field;
    k.mining = false;
    k.hits = 0;
    k.target = -1;
    k.path = []; k.pi = 0;
    if (f.appear < 1 || this.clearT >= 0) return;
    if (this.retargetBudget <= 0) return; // nächstes Bild weiter versuchen
    this.retargetBudget--;
    const W = f.cols, H = f.rows + 1, N = W * H;
    if (this.bfsPrev.length < N) { this.bfsPrev = new Int32Array(N); this.bfsDist = new Int32Array(N); this.bfsQueue = new Int32Array(N); }
    const prev = this.bfsPrev, dist = this.bfsDist, q = this.bfsQueue;
    dist.fill(-1, 0, N);
    const open = (ex: number, ey: number) => ey === 0 || (() => { const i = (ey - 1) * W + ex; return f.hp[i] <= 0 || !f.built(i); })();
    let sx = clamp(Math.floor((k.x - f.left) / BLOCK), 0, W - 1);
    let sy = k.y < 0 ? 0 : clamp(Math.floor(k.y / BLOCK) + 1, 0, H - 1);
    if (!open(sx, sy)) sy = 0; // steckt fest (z. B. nach Neuaufbau): von oben neu anfangen
    let qh = 0, qt = 0;
    const s0 = sy * W + sx;
    q[qt++] = s0; dist[s0] = 0; prev[s0] = -1;
    const kind = k.kind;
    const want = kind === 'spreng' ? 28 : 14;
    let best = -1, bestStand = -1, bestScore = Infinity, found = 0, bsx = 0, bsy = -1;
    while (qh < qt && found < want && qh < 4000) {
      const e = q[qh++];
      const ex = e % W, ey = (e - ex) / W, d = dist[e];
      for (const [dx, dy] of DIRS) {
        const nx = ex + dx, ny = ey + dy;
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const ne = ny * W + nx;
        if (dist[ne] >= 0) continue;
        if (open(nx, ny)) { dist[ne] = d + 1; prev[ne] = e; q[qt++] = ne; continue; }
        // geschlossener Nachbar = Block, an dem man von e aus graben kann
        if (ey === 0 && !f.inShaft(nx)) continue; // von oben nur durch den Schacht
        const i = (ny - 1) * W + nx;
        if (f.maxHp[f.anchor(i)] >= k.hardLimit) continue; // schon gemerkt: zu hart
        found++;
        const ssx = -dx, ssy = -dy; // Seite des Blocks, an der der Krümel steht
        let sc = d + rnd() * 3;
        const near = k.lastCell >= 0 && (Math.abs(f.x(k.lastCell) - nx) + Math.abs(f.y(k.lastCell) - (ny - 1)) <= 1);
        if (near) sc -= 2;
        if (kind === 'normal') sc += ssy === -1 ? -1.5 : ssy === 1 ? 1.5 : 0;
        else if (kind === 'bohr') { sc += ssy === -1 ? -6 : 3; if (k.lastCell >= 0 && f.x(k.lastCell) === nx) sc -= 4; }
        else if (kind === 'saeger') { sc += ssx !== 0 ? -5 : 1; if (dx === k.dirX) sc -= 3; }
        else if (kind === 'spreng') sc = d * 0.3 + rnd() * 20;
        else if (kind === 'magier') sc += (ny - 1) * 0.5;
        else if (kind === 'hammer') sc += ssy === -1 ? -3 : 0;
        if (sc < bestScore) { bestScore = sc; best = i; bestStand = e; bsx = ssx; bsy = ssy; }
      }
    }
    if (best < 0) { k.retryT = 1 + rnd(); return; }
    k.target = best;
    k.sx = bsx; k.sy = bsy;
    const jit = (rnd() - 0.5) * 6;
    k.tx = bsx * (BLOCK / 2 + 5) + (bsy !== 0 ? jit : 0);
    k.ty = bsy * (BLOCK / 2 + 5) + (bsx !== 0 ? jit : 0);
    // Weg vom Ziel-Standplatz zurück zum Start
    const cells: number[] = [];
    for (let e = bestStand; e >= 0 && e !== s0; e = prev[e]) cells.push(e);
    const path: number[] = [];
    for (let n = cells.length - 1; n >= 0; n--) {
      const e = cells[n], ex = e % W, ey = (e - ex) / W;
      path.push(f.left + ex * BLOCK + BLOCK / 2 + (rnd() - 0.5) * 4, (ey - 1) * BLOCK + BLOCK / 2 + (ey === 0 ? -2 : 0));
    }
    const [cx, cy] = f.center(best);
    path.push(cx + k.tx, cy + k.ty);
    k.path = path;
    k.pi = 0;
  }

  private updateKrumel(dt: number) {
    const st = this.st, f = this.field;
    const sp = st.speed * (1 + f.cols / 48);
    this.retargetBudget = 40;
    for (const k of this.krumel) {
      if (k.target >= 0 && !f.isAlive(k.target)) { k.lastCell = k.target; this.retarget(k); }
      else if (k.target < 0 && (k.rest <= 0 || this.clearT >= 0) && (k.retryT -= dt) <= 0) this.retarget(k);
      let gx: number, gy: number;
      if (k.target < 0) {
        // Feld baut sich auf oder Ebene geschafft: Krümel bummeln oben auf der Oberfläche
        gx = f.left + ((Math.sin(this.time * 0.3 + k.phase) + 1) / 2) * f.width;
        gy = f.appear < 1 ? f.height * (1 - f.appear) - 10 : -10;
        if (f.appear >= 1 && k.y > 0) { gx = k.x; gy = k.y; } // im Gang: auf den nächsten Weg warten
      } else {
        gx = k.path[k.pi * 2]; gy = k.path[k.pi * 2 + 1];
      }
      if (k.rest > 0) {
        // kurze Pause: sitzen, schnaufen, Zzz
        k.rest -= dt;
        k.mining = false;
        k.vx *= 0.8; k.vy *= 0.8;
        if (rnd() < dt * 1.2) this.float(k.x + 4, k.y - 10, 'z', '#b9a7e8', 5);
        continue;
      }
      if (k.mining) {
        k.x += (gx - k.x) * Math.min(1, dt * 12);
        k.y += (gy - k.y) * Math.min(1, dt * 12);
        k.bite = Math.max(0, k.bite - dt);
        k.t -= dt;
        if (k.t <= 0) {
          k.t = st.biteInterval * (0.8 + rnd() * 0.4);
          k.bite = 0.14;
          k.hits++;
          this.bite(k);
          if (--k.stamina <= 0) {
            k.stamina = 10 + Math.floor(rnd() * 8);
            k.rest = k.restMax = 2.4 * st.restMult * (0.75 + rnd() * 0.5);
            k.bite = 0;
          }
        }
      } else {
        const dx = gx - k.x, dy = gy - k.y;
        const d = Math.hypot(dx, dy);
        const last = k.target >= 0 && k.pi * 2 >= k.path.length - 2;
        if (d < 2.5 && k.target >= 0) {
          if (last) { k.mining = true; k.t = rnd() * st.biteInterval * 0.5; k.dirX = k.sx !== 0 ? -k.sx : k.dirX; }
          else k.pi++;
        } else {
          const v = Math.min(sp * (k.target < 0 ? 0.4 : 1), d / dt);
          const ease = Math.min(1, dt * 10);
          k.vx += ((dx / (d || 1)) * v - k.vx) * ease;
          k.vy += ((dy / (d || 1)) * v - k.vy) * ease;
          k.x += k.vx * dt;
          k.y += k.vy * dt;
          k.hop += (Math.hypot(k.vx, k.vy) * dt) / 14;
        }
      }
      const every = k.kind === 'spreng' ? 3 : k.kind === 'magier' ? 4 : k.kind === 'hammer' ? st.hammerEvery : 0;
      if (every) {
        k.zapT -= dt;
        if (k.zapT <= 0 && k.mining) {
          k.zapT = every * (0.8 + rnd() * 0.4);
          if (k.kind === 'magier') this.zap(k);
          else if (k.kind === 'spreng') this.bomb(k);
          else this.smash(k);
        }
      }
      if (k.shiny && rnd() < dt * 3) this.sparkle(k.x + (rnd() - 0.5) * 10, k.y - 6, 1);
    }
  }

  private power(k: Krumel) {
    return this.st.dmg * KIND_MULT[k.kind] * k.weight * (k.shiny ? SHINY_MULT : 1);
  }

  private bite(k: Krumel) {
    const st = this.st, f = this.field;
    let dmg = this.power(k);
    const crit = rnd() < st.critChance;
    if (crit) dmg *= st.critMult;
    const t = k.target;
    const [cx, cy] = f.center(t);
    if (this.tooHard(t, k)) {
      // zu hart: einmal draufhauen, rot aufleuchten, merken und etwas anderes suchen
      this.deny(t);
      k.hardLimit = Math.min(k.hardLimit, f.maxHp[f.anchor(t)]);
      k.lastCell = -1;
      this.retarget(k);
      return;
    }
    this.chips(cx + k.tx * 0.5, cy + k.ty * 0.5, this.colorOf(t), crit ? 6 : 2);
    if (crit) this.float(cx, cy - 8, 'KRIT!', '#ffe08a', 7);
    this.hit(t, dmg);
    const x0 = f.x(t), y0 = f.y(t);
    if (k.kind === 'saeger') {
      const px = k.sy !== 0 ? 1 : 0, py = k.sx !== 0 ? 1 : 0;
      for (let d = 1; d <= st.saegWidth; d++)
        for (const s of [-1, 1]) { const j = f.at(x0 + px * d * s, y0 + py * d * s); if (j >= 0 && !this.tooHard(j, k)) this.hit(j, dmg * 0.8); }
      const w = st.saegWidth + 0.4;
      this.bolts.push({ x1: cx - px * BLOCK * w, y1: cy - py * BLOCK * w, x2: cx + px * BLOCK * w, y2: cy + py * BLOCK * w, life: 0.1, color: '170,220,160', straight: true, w: 2 });
    }
    if (k.kind === 'bohr') {
      let ex = cx, ey = cy;
      for (let d = 1; d <= st.bohrDepth; d++) {
        const j = f.at(x0 - k.sx * d, y0 - k.sy * d);
        if (j < 0 || (f.isAlive(j) && this.tooHard(j, k))) break;
        this.hit(j, dmg * 0.7);
        ex = cx - k.sx * d * BLOCK; ey = cy - k.sy * d * BLOCK;
      }
      this.bolts.push({ x1: cx + k.sx * 6, y1: cy + k.sy * 6, x2: ex, y2: ey, life: 0.12, color: '150,200,240', straight: true, w: 2 });
    }
  }

  /** Braucht dieser Krümel für den Block mehr als HARD_BITES Bisse? Dann sind erst Upgrades nötig. */
  private tooHard(i: number, k: Krumel) {
    const f = this.field;
    return f.isAlive(i) && f.maxHp[f.anchor(i)] > this.power(k) * this.st.critMult * HARD_BITES;
  }
  denyFx = new Map<number, number>();
  private denyMsgT = 0;
  private deny(i: number) {
    const f = this.field;
    for (const c of f.cellsOf(i)) this.denyFx.set(c, 0.6);
    const [x, y] = f.center(i);
    this.chips(x, y, '#ff5a7a', 3);
    sfx('click', 0.5);
    if (this.time - this.denyMsgT > 2.5) { this.denyMsgT = this.time; this.float(x, y - 10, 'zu hart!', '#ff7a9a', 7); }
  }

  private zap(k: Krumel) {
    // Blitze auf zufällige Blöcke irgendwo im Feld (auch tief drinnen)
    const all = this.aliveList();
    for (let n = 0; n < this.st.blitzCount && all.length; n++) {
      const i = all[Math.floor(rnd() * all.length)];
      const [cx, cy] = this.field.center(i);
      this.bolts.push({ x1: k.x, y1: k.y - 4, x2: cx, y2: cy, life: 0.28, color: '210,170,255' });
      this.flash(cx, cy, '#e8d8ff', 10);
      this.hit(i, this.power(k) * 3);
    }
  }

  private bomb(k: Krumel) {
    const f = this.field, t = k.target, r = this.st.sprengRadius;
    const x0 = f.x(t), y0 = f.y(t);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.hit(f.at(x0 + dx, y0 + dy), this.power(k) * 5);
    const [cx, cy] = f.center(t);
    this.boom(cx, cy, 10 + r * 8, 1);
  }

  private smash(k: Krumel) {
    const f = this.field, t = k.target;
    const [cx, cy] = f.center(t);
    this.hit(t, this.power(k) * 40);
    for (const j of f.neighbors(t)) this.hit(j, this.power(k) * 10);
    this.ring(cx, cy, '#ffffff', 26);
    this.chips(cx, cy, '#ffffff', 14);
    this.float(cx, cy - 12, 'BUMM!', '#ffd98a', 10);
    this.shake = Math.max(this.shake, 4);
  }

  // ---------------- Blöcke ----------------
  private colorOf(i: number) {
    const sp = this.field.special[i];
    return ORE_COLOR[sp && sp !== 'treasure' && sp !== 'ultra' ? sp : this.field.ore(i)];
  }

  hit(i: number, dmg: number) {
    const f = this.field;
    if (i < 0 || !f.isAlive(i) || !f.built(i)) return;
    if (f.damage(i, dmg)) this.breakBlock(f.anchor(i));
  }

  private breakBlock(i: number) {
    const f = this.field, st = this.st;
    const giga = f.isGiga(i);
    let [x, y] = f.center(i);
    if (giga) { x += BLOCK / 2; y += BLOCK / 2; }
    const special = f.special[i];
    const dens = f.density[i];
    let value = f.value(i) * st.valueMult * st.oreMult;
    f.kill(i);
    this.dirty();
    this.s.totals.blocks++;
    this.s.totals.maxDepth = Math.max(this.s.totals.maxDepth, f.depth(i) + (giga ? 2 : 1));
    this.debris(x, y, this.colorOf(i));
    if (this.zoom > 2.5 && this.onScreen(x, y)) sfx('break', 0.7 + rnd() * 0.6);
    if (giga) {
      for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) this.debris(x + dx, y + dy, this.colorOf(i));
      this.boom(x, y, 34, 1.3);
      this.sparkle(x, y, 20);
      this.ring(x, y, '#ff7ae0', 30);
      this.float(x, y - 14, 'GIGA ×8', '#ff9af0', 10);
      if (this.onScreen(x, y)) sfx('giga');
      this.shake = Math.max(this.shake, 6);
      for (let n = 0; n < 3; n++) this.storeBall(value / 4, x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12);
      value /= 4;
    } else if (dens === 2) {
      this.sparkle(x, y, 6);
      this.float(x, y - 8, 'DICK ×3', '#7af0ff', 7);
    }
    if (special === 'laser') this.laser(i);
    if (special === 'gold') { value *= 10; this.ring(x, y, '#f0d070', 12); this.float(x, y - 8, 'GOLD ×10', '#f0d070', 8); this.sparkle(x, y, 8); }
    if (special === 'shard') this.addShards(2, x, y);
    if (special === 'bomb') this.bombs.push({ i, t: 0.12 });
    if (special === 'treasure') this.findRelic(x, y);
    if (special === 'ultra') this.findUltra(x, y);
    if (special === 'coin') {
      // Münz-Block: Erz sofort, mit Münzregen
      const v = value * 12;
      this.addOre(v, x, y);
      for (let n = 0; n < 7; n++) this.parts.length < MAX_PARTS && this.parts.push({ k: 'home', x: x + (rnd() - 0.5) * 8, y, vx: (rnd() - 0.5) * 120, vy: -80 - rnd() * 60, life: 1.1 + rnd() * 0.5, max: 1.6, color: '', size: 1, grav: 0, sprite: 'copper', target: 'ore' });
      this.float(x, y - 10, '+' + fmt(v), '#ffd166', 9);
      this.ring(x, y, '#ffd166', 16);
      sfx('relic', 1.5);
    } else {
      this.storeBall(value, x, y);
      if (rnd() < st.extraBall) this.storeBall(value, x, y);
    }
    if (rnd() < st.chainChance) {
      const nb = f.neighbors(i).filter(j => f.isAlive(j));
      if (nb.length) {
        const j = nb[Math.floor(rnd() * nb.length)];
        const [jx, jy] = f.center(j);
        this.bolts.push({ x1: x, y1: y, x2: jx, y2: jy, life: 0.2, color: '240,210,120' });
        this.hit(j, st.dmg * 6);
      }
    }
    if (f.alive === 0) this.fieldCleared();
  }

  private findRelic(x: number, y: number) {
    const r = RELICS[Math.floor(rnd() * RELICS.length)];
    this.s.relics[r.id] = (this.s.relics[r.id] || 0) + 1;
    this.sparkle(x, y, 24);
    this.ring(x, y, '#f0d070', 22);
    sfx('relic');
    this.banner = { text: 'Fundstück!', sub: `${r.name}: ${r.effect(1)}`, life: 2.6, color: '#f0d070' };
    this.st = computeStats(this.s);
    this.emit('relic', r.id);
  }

  private findUltra(x: number, y: number) {
    this.s.ultra++;
    this.boom(x, y, 40, 2);
    this.sparkle(x, y, 40);
    for (let n = 0; n < 3; n++) this.ring(x, y, ['#ffffff', '#b6f0ff', '#ffd6f0'][n], 30 + n * 20);
    sfx('ultra');
    this.banner = { text: 'ULTRA-PUNKT!', sub: `noch ${this.field.ultraLeft} in diesem Feld`, life: 3, color: '#b6f0ff' };
    this.shake = 8;
    this.emit('ultra');
  }

  /** Laser-Block: Strahl durch Reihe und Spalte. */
  private laser(i: number) {
    const f = this.field;
    const x0 = f.x(i), y0 = f.y(i);
    const [x, y] = f.center(i);
    const dmg = this.st.dps * 2 + this.st.clickDmg;
    const hitSet = new Set<number>();
    for (let xx = 0; xx < f.cols; xx++) if (xx !== x0) hitSet.add(f.anchor(f.at(xx, y0)));
    for (let yy = 0; yy < f.rows; yy++) if (yy !== y0) hitSet.add(f.anchor(f.at(x0, yy)));
    this.lasers.push({ x, y, life: 0.5, w0: f.left, w1: f.left + f.width, h1: f.height });
    this.flash(x, y, '#ff5ad8', 18);
    this.ring(x, y, '#ff5ad8', 40);
    this.float(x, y - 10, 'LASER!', '#ff7ae0', 9);
    sfx('laser');
    this.shake = Math.max(this.shake, 5);
    for (const j of hitSet) if (f.isAlive(j)) {
      const [jx, jy] = f.center(j);
      this.chips(jx, jy, '#ff8ae6', 2);
      this.hit(j, dmg);
    }
  }

  private explode(i: number) {
    const f = this.field;
    const x0 = f.x(i), y0 = f.y(i);
    const [x, y] = f.center(i);
    this.boom(x, y, 26, 1.5);
    const dmg = this.st.dps * 1.5 + this.st.clickDmg;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.hit(f.at(x0 + dx, y0 + dy), dmg);
  }

  private fieldCleared() {
    this.s.totals.layers++;
    this.s.packs += 1;
    const f = this.field;
    this.shake = 10;
    for (let n = 0; n < 6; n++) this.boom(f.left + rnd() * f.width, rnd() * f.height, 30, 1);
    this.confetti(0, f.height / 2, 120);
    this.banner = { text: `Ebene ${f.layer + 1} geschafft!`, sub: '+1 Booster-Pack · die nächste Ebene ist tiefer', life: 3.2, color: '#ffe08a' };
    this.clearT = 1.6;
    this.emit('pack');
    this.emit('field');
  }

  private nextField() {
    const f = this.field;
    this.field = new Field(this.st.fieldCols, this.st.fieldRows, f.layer + 1, f.depth0 + f.rows, this.chances());
    this.denyFx.clear();
    this.dirty();
    this.layout();
    for (const k of this.krumel) k.target = -1;
  }

  // ---------------- Kugeln ----------------
  /** Abgebaute Blöcke werden als Kugeln gesammelt. Ist der Speicher voll, rollen sie von selbst ins Brett. */
  private storeBall(value: number, x: number, y: number) {
    const st = this.s.store;
    if (st.n >= this.st.storeCap) {
      this.spawnBall(this.chuteX(), this.boardTop - 26, value, this.field.ore(0));
    } else {
      st.n++;
      st.value += value;
    }
    if (this.parts.length < MAX_PARTS && rnd() < 0.5) {
      this.parts.push({ k: 'home', x, y, vx: (rnd() - 0.5) * 50, vy: -60 - rnd() * 40, life: 1.2, max: 1.2, color: '', size: 1, grav: 0, sprite: this.field.ore(0), target: 'store' });
    }
  }
  private chuteX() { return (rnd() - 0.5) * 40; }
  /** Knopf „Einwerfen“: alle gesammelten Kugeln rollen nacheinander ins Nagelbrett. */
  dropAll() {
    const st = this.s.store;
    if (st.n <= 0) return;
    const total = this.dropQueue * this.dropEach + st.value;
    this.dropQueue += st.n;
    this.dropEach = total / this.dropQueue;
    st.n = 0;
    st.value = 0;
    this.ring(0, this.boardTop - 24, '#ffe08a', 20);
  }
  get dropping() { return this.dropQueue; }

  private spawnBall(x: number, y: number, value: number, ore: string, forceNew = false) {
    const st = this.st;
    this.s.totals.balls++;
    if (!forceNew && this.balls.length >= MAX_BALLS) {
      this.balls[Math.floor(rnd() * this.balls.length)].value += value;
      return;
    }
    let kind: Ball['kind'] = '';
    const r = rnd();
    if (r < st.goldBall) { kind = 'gold'; value *= 5; }
    else if (r < st.goldBall + st.bombBall) kind = 'bomb';
    else if (r < st.goldBall + st.bombBall + st.bounceBall) kind = 'bounce';
    const bx = clamp(x, this.boardLeft + 6, this.boardRight - 6);
    this.balls.push({ x: bx, y, px: bx, py: y, vx: (rnd() - 0.5) * 60, vy: 20 + rnd() * 30, value, ore, kind, canSplit: true, goldHits: 0, bounced: false, hits: 0 });
  }

  private updateBalls(dt: number) {
    const st = this.st;
    const out: Ball[] = [];
    const add: Ball[] = [];
    const pegTop = this.boardTop + 12;
    for (const b of this.balls) {
      b.px = b.x; b.py = b.y;
      b.vy += 380 * dt;
      if (b.y > this.boardTop && st.magnet) b.vx += Math.sign(b.x) * 22 * st.magnet * dt;
      b.vx = clamp(b.vx, -180, 180);
      b.vy = Math.min(b.vy, 420);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < this.boardLeft + BALL_R) { b.x = this.boardLeft + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > this.boardRight - BALL_R) { b.x = this.boardRight - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y > pegTop - 10 && b.y < this.binTop) {
        const r0 = Math.round((b.y - pegTop) / PEG_DY);
        for (let r = r0 - 1; r <= r0 + 1; r++) {
          const row = this.pegRows[r];
          if (!row) continue;
          for (const p of row) {
            const dx = b.x - p.x, dy = b.y - p.y;
            const min = PEG_R + BALL_R;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) || 0.01;
            const nx = dx / d, ny = dy / d;
            b.x = p.x + nx * min;
            b.y = p.y + ny * min;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              // nah am klassischen Plinko: halb-elastischer Abprall, kleiner Zufalls-Schubs zur Seite
              const e = 1.35 + rnd() * 0.2;
              b.vx -= e * vn * nx;
              b.vy -= e * vn * ny;
              b.vx += (rnd() - 0.5) * 45 + (Math.abs(nx) < 0.15 ? (rnd() < 0.5 ? -30 : 30) : 0);
              b.hits++;
              p.lit = 1;
              if (p.type === 1 && b.goldHits < 3) {
                b.goldHits++;
                b.value *= 2;
                this.float(p.x, p.y - 6, '×2', '#f0d070', 6);
                this.sparkle(p.x, p.y, 3);
              } else if (p.type === 2 && b.canSplit) {
                b.canSplit = false;
                add.push({ ...b, vx: -b.vx, canSplit: false });
                this.chips(p.x, p.y, '#9ad7e0', 4);
              } else if (st.pegBonus > 0 && rnd() < 0.15) {
                this.chips(p.x, p.y, '#ffe9b0', 1);
              }
            }
          }
        }
      }
      if (b.y >= this.binTop && this.land(b)) continue;
      out.push(b);
    }
    this.balls = out.concat(add);
  }

  private binMult(k: number) {
    const edge = k === 0 || k === this.binCount - 1;
    return this.bins[k] * this.st.binMult * (edge ? this.st.edgeMult : 1);
  }

  private land(b: Ball): boolean {
    const st = this.st;
    const bin = clamp(Math.floor((b.x - this.boardLeft) / this.binW), 0, this.binCount - 1);
    let mult = this.binMult(bin);
    if (b.kind === 'bomb') {
      mult += (bin > 0 ? this.binMult(bin - 1) : 0) + (bin < this.binCount - 1 ? this.binMult(bin + 1) : 0);
      this.boom(b.x, this.binTop, 14, 0.6);
      for (const k of [bin - 1, bin + 1]) if (k >= 0 && k < this.binCount) this.binFlash[k] = 1;
    }
    const gain = b.value * mult * (1 + st.pegBonus * b.hits);
    this.binFlash[bin] = 1;
    sfx('bin', 0.8 + Math.min(1.5, this.binMult(bin) / 6));
    this.addOre(gain, b.x, this.binTop - 2);
    const big = this.bins[bin] >= 3;
    this.float(b.x, this.binTop - 8, '+' + fmt(gain), big ? '#ffe08a' : mult >= 1 ? '#ffffff' : '#a9a6b8', big ? 9 : 7);
    if ((bin === 1 || bin === this.binCount - 2) && rnd() < 0.2) this.addShards(st.shardBin, b.x, this.binTop);
    if (this.bins[bin] >= 8) { this.shake = Math.max(this.shake, 2.5); this.confetti(b.x, this.binTop, 22); }
    if (b.kind === 'bounce' && !b.bounced) {
      b.bounced = true;
      b.value *= 1.5;
      b.y = this.binTop - 4;
      b.vy = -360 - rnd() * 60;
      b.vx = (rnd() - 0.5) * 80;
      this.ring(b.x, this.binTop, '#a0e0a0', 10);
      return false;
    }
    return true;
  }

  // ---------------- Währungen ----------------
  private addOre(v: number, x: number, y: number) {
    this.s.ore += v;
    this.s.totals.ore += v;
    this.rateAcc.ore += v;
    if (this.parts.length < MAX_PARTS && rnd() < 0.7) {
      this.parts.push({ k: 'home', x, y, vx: (rnd() - 0.5) * 60, vy: -50 - rnd() * 40, life: 1.3, max: 1.3, color: '', size: 1, grav: 0, sprite: 'stone', target: 'ore' });
    }
  }

  addShards(n: number, x: number, y: number) {
    n *= this.st.shardMult;
    this.s.shards += n;
    this.rateAcc.shards += n;
    for (let k = 0; k < Math.min(Math.ceil(n), 6); k++) {
      this.parts.push({ k: 'home', x, y, vx: (rnd() - 0.5) * 80, vy: -60 - rnd() * 40, life: 1.4, max: 1.4, color: '', size: 1, grav: 0, sprite: 'shard', target: 'shard' });
    }
  }

  // ---------------- Klicken ----------------
  /** Klick mit Bildschirm-Koordinaten. Gibt true zurück, wenn der Würfel getroffen wurde. */
  click(sx: number, sy: number): boolean {
    const [x, y] = this.toWorld(sx, sy);
    const f = this.field;
    if (x < f.left - BLOCK || x > f.left + f.width + BLOCK || y < -BLOCK || y > f.height + BLOCK) return false;
    return this.strike(x, y, false);
  }

  private strike(x: number, y: number, auto: boolean): boolean {
    const f = this.field;
    if (f.appear < 1 || this.clearT >= 0) return false;
    let i = f.indexAt(x, y);
    if (i < 0 || !f.exposed[i]) {
      let bd = Infinity;
      i = -1;
      for (const j of this.exposed()) {
        const [cx, cy] = f.center(j);
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bd) { bd = d; i = j; }
      }
      if (i < 0) return false;
    }
    const st = this.st;
    const dmg = st.clickDmg + st.clickFromDps * st.dps;
    const [cx, cy] = f.center(i);
    this.ring(cx, cy, auto ? '#a8c8e8' : '#ffffff', auto ? 8 : 13);
    this.chips(cx, cy, this.colorOf(i), auto ? 4 : 9);
    this.float(cx, cy - 10, fmt(dmg), auto ? '#a8c8e8' : '#ffffff', auto ? 6 : 8);
    if (!auto) { this.shake = Math.max(this.shake, 2); this.s.totals.clicks++; }
    const ex = this.exposed();
    const splash: number[] = [];
    for (let n = 0; n < st.clickSplash * 3 && splash.length < st.clickSplash && ex.length > 1; n++) {
      const j = ex[Math.floor(rnd() * ex.length)];
      const [jx, jy] = f.center(j);
      if (j !== i && Math.abs(jx - cx) + Math.abs(jy - cy) < BLOCK * 4 && !splash.includes(j)) splash.push(j);
    }
    this.hit(i, dmg);
    for (const j of splash) this.hit(j, dmg * 0.5);
    return true;
  }

  private onScreen(wx: number, wy: number) {
    const [sx, sy] = this.toScreen(wx, wy);
    return sx > -40 && sy > -40 && sx < this.viewW + 40 && sy < this.viewH + 40;
  }

  // ---------------- Effekte ----------------
  private push(p: Part) { if (this.parts.length < MAX_PARTS) this.parts.push(p); }
  private chips(x: number, y: number, color: string, n: number) {
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, sp = 30 + rnd() * 80;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.4 + rnd() * 0.4, max: 0.8, color, size: rnd() < 0.3 ? 2 : 1, grav: 260 });
    }
  }
  /** Block zerbricht: Brocken, Staub und ein kurzer Blitz. */
  private debris(x: number, y: number, color: string) {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.6, sp = 50 + rnd() * 110;
      this.push({ k: 'dot', x: x + (rnd() - 0.5) * 10, y: y + (rnd() - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + rnd() * 0.5, max: 1.1, color, size: rnd() < 0.5 ? 3 : 2, grav: 420 });
    }
    this.push({ k: 'smoke', x, y, vx: (rnd() - 0.5) * 10, vy: -12, life: 0.6, max: 0.6, color: 'rgba(200,190,220,', size: 5, grav: 0 });
    this.flash(x, y, '#ffffff', 9);
  }
  private boom(x: number, y: number, r: number, power: number) {
    if (sheets.explosion) this.push({ k: 'sprite', x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, color: '', size: Math.max(1, r / 16), grav: 0, sprite: 'boom' });
    this.flash(x, y, '#fff2c8', r * 0.9);
    this.ring(x, y, '#ffb070', r);
    if (this.onScreen(x, y)) sfx('boom');
    for (let k = 0; k < 14 * power; k++) {
      const a = rnd() * Math.PI * 2, sp = 80 + rnd() * 160 * power;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + rnd() * 0.4, max: 0.7, color: rnd() < 0.5 ? '#ffd27a' : '#ff9a5a', size: 2, grav: 120 });
    }
    for (let k = 0; k < 5 * power; k++) {
      this.push({ k: 'smoke', x: x + (rnd() - 0.5) * r, y: y + (rnd() - 0.5) * r, vx: (rnd() - 0.5) * 20, vy: -15 - rnd() * 15, life: 0.8 + rnd() * 0.6, max: 1.4, color: 'rgba(120,110,140,', size: 4 + rnd() * r * 0.3, grav: 0 });
    }
    this.shake = Math.max(this.shake, 2 + power * 2);
  }
  private sparkle(x: number, y: number, n: number) {
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, sp = 10 + rnd() * 60;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.5 + rnd() * 0.6, max: 1.1, color: rnd() < 0.5 ? '#ffffff' : '#ffe9a0', size: 1, grav: 30 });
    }
  }
  private confetti(x: number, y: number, n: number) {
    const cols = ['#e7a6c8', '#f0d070', '#9ad7e0', '#a0e0a0', '#b6a2e0', '#ffffff'];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4, sp = 80 + rnd() * 180;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1 + rnd(), max: 2, color: cols[k % cols.length], size: 2, grav: 170 });
    }
  }
  private ring(x: number, y: number, color: string, r: number) {
    this.push({ k: 'ring', x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, color, size: r, grav: 0 });
  }
  private flash(x: number, y: number, color: string, r: number) {
    this.push({ k: 'flash', x, y, vx: 0, vy: 0, life: 0.15, max: 0.15, color, size: r, grav: 0 });
  }
  private float(x: number, y: number, text: string, color: string, size: number) {
    if (this.floaters.length > 80) this.floaters.shift();
    this.floaters.push({ x: x + (rnd() - 0.5) * 6, y, text, color, life: 1, size });
  }

  // ---------------- Hauptschleife ----------------
  update(dt: number) {
    this.time += dt;
    this.s.totals.playSec += dt;
    const f = this.field;
    if (f.appear < 1) {
      f.appear = Math.min(1, f.appear + dt / (1.5 + f.rows / 10));
      if (f.appear >= 1) { this.dirty(); f.refreshExposed(); }
    }
    for (let i = 0; i < f.flash.length; i++) if (f.flash[i] > 0) f.flash[i] = Math.max(0, f.flash[i] - dt * 6);
    for (const [i, v] of this.denyFx) { if (v - dt <= 0) this.denyFx.delete(i); else this.denyFx.set(i, v - dt); }
    if (this.clearT >= 0) {
      this.clearT -= dt;
      if (this.clearT < 0) this.nextField();
    }

    // Auto-Kamera: nach 6 s ohne Eingabe einem zufälligen Krümel folgen, alle 9 s wechseln
    this.idleT += dt;
    if (this.idleT > 6 && this.krumel.length) {
      this.followT -= dt;
      if (!this.follow || this.followT <= 0 || !this.krumel.includes(this.follow)) {
        this.follow = this.krumel[Math.floor(rnd() * this.krumel.length)];
        this.followT = 9;
      }
    }
    if (this.follow) {
      const b = this.bounds();
      const want = Math.max(1.5, (b.x1 - b.x0) / (BLOCK * 18));
      this.userZoom += (want - this.userZoom) * Math.min(1, dt * 1.2);
      this.camX += (this.follow.x - this.camX) * Math.min(1, dt * 2.5);
      this.camY += (this.follow.y - this.camY) * Math.min(1, dt * 2.5);
    }
    if (this.camGoal) {
      const g = this.camGoal, k = Math.min(1, dt * 4);
      this.camX += (g.x - this.camX) * k;
      this.camY += (g.y - this.camY) * k;
      this.userZoom += (g.z - this.userZoom) * k;
      if (Math.abs(g.z - this.userZoom) < 0.01 && Math.abs(g.x - this.camX) < 1 && Math.abs(g.y - this.camY) < 1) this.camGoal = null;
    }
    const zt = this.fitZoom() * this.userZoom;
    this.zoom += (zt - this.zoom) * Math.min(1, dt * 8);
    if (this.time - this.panT > 0.12 && !this.camGoal) {
      // losgelassen: sanft zurück in die Spielwelt federn
      const [sx, sy] = this.softCam();
      const k = Math.min(1, dt * 7);
      this.camX += (sx - this.camX) * k;
      this.camY += (sy - this.camY) * k;
    }
    this.clampCam();

    // Einwurf
    if (this.dropQueue > 0) {
      this.dropT += dt * this.st.dropRate;
      while (this.dropT >= 1 && this.dropQueue > 0) {
        this.dropT -= 1;
        this.dropQueue--;
        this.spawnBall(this.chuteX(), this.boardTop - 26, this.dropEach, this.field.ore(0), true);
      }
    } else this.dropT = 0;

    this.updateKrumel(dt);

    if (this.st.autoClicks > 0) {
      this.autoT += dt * this.st.autoClicks;
      while (this.autoT >= 1) {
        this.autoT -= 1;
        const ex = this.exposed();
        if (ex.length) {
          const [x, y] = this.field.center(ex[Math.floor(rnd() * ex.length)]);
          this.strike(x, y, true);
        }
      }
    }

    for (const b of this.bombs) b.t -= dt;
    const ready = this.bombs.filter(b => b.t <= 0);
    this.bombs = this.bombs.filter(b => b.t > 0);
    for (const b of ready) this.explode(b.i);

    this.updateBalls(dt);

    for (const p of this.parts) {
      p.life -= dt;
      if (p.k === 'home') {
        const t = 1 - p.life / p.max;
        if (t > 0.25) {
          const [tx, ty] = this.toWorld(this.hudTargets[p.target!].x, this.hudTargets[p.target!].y);
          const k = Math.min(1, dt * (4 + t * 16));
          p.x += (tx - p.x) * k;
          p.y += (ty - p.y) * k;
          if (Math.abs(tx - p.x) * this.zoom < 4 && Math.abs(ty - p.y) * this.zoom < 4) {
            p.life = 0;
            this.hudPulse[p.target!] = 1;
          }
        } else {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt;
        }
      } else {
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.k === 'smoke') p.size += dt * 6;
      }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const fl of this.floaters) { fl.life -= dt * 0.9; fl.y -= dt * 20; }
    this.floaters = this.floaters.filter(fl => fl.life > 0);
    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter(b => b.life > 0);
    for (const l of this.lasers) l.life -= dt;
    this.lasers = this.lasers.filter(l => l.life > 0);
    for (const p of this.pegs) if (p.lit > 0) p.lit = Math.max(0, p.lit - dt * 4);
    for (let i = 0; i < this.binCount; i++) this.binFlash[i] = Math.max(0, this.binFlash[i] - dt * 3);
    this.shake = Math.max(0, this.shake - dt * 20);
    this.hudPulse.ore = Math.max(0, this.hudPulse.ore - dt * 4);
    this.hudPulse.shard = Math.max(0, this.hudPulse.shard - dt * 4);
    this.hudPulse.store = Math.max(0, this.hudPulse.store - dt * 4);
    if (this.banner) { this.banner.life -= dt; if (this.banner.life <= 0) this.banner = null; }

    this.rateAcc.t += dt;
    if (this.rateAcc.t >= 1) {
      const k = 1 / 20;
      this.s.oreRate += (this.rateAcc.ore / this.rateAcc.t - this.s.oreRate) * k;
      this.s.shardRate += (this.rateAcc.shards / this.rateAcc.t - this.s.shardRate) * k;
      this.rateAcc = { ore: 0, shards: 0, t: 0 };
    }

    let cost = currentPackCost(this.s, this.st);
    while (this.s.shards >= cost) {
      this.s.shards -= cost;
      this.s.packs++;
      this.emit('pack');
      cost = currentPackCost(this.s, this.st);
    }
  }

  packProgress(): { have: number; cost: number } {
    return { have: this.s.shards, cost: currentPackCost(this.s, this.st) };
  }

  saveField() {
    this.s.field = this.field.toSave();
  }

  // ---------------- Zeichnen ----------------
  /** ctx ist auf CSS-Pixel skaliert (devicePixelRatio schon eingerechnet). */
  render(ctx: CanvasRenderingContext2D) {
    const t = this.time, W = this.viewW, H = this.viewH;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1c1033');
    g.addColorStop(0.6, '#0e0819');
    g.addColorStop(1, '#07040d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // schwebender Staub (lila/pink), langsam
    for (const s of this.stars) {
      const yy = ((s.y * H - t * (4 + s.p)) % H + H) % H;
      const xx = ((s.x * W + Math.sin(t * 0.3 + s.p) * 8 - this.camX * 0.05) % W + W) % W;
      ctx.fillStyle = s.p > 3 ? `rgba(255,120,220,${0.12 + 0.12 * Math.sin(t * 1.4 + s.p)})` : `rgba(170,130,255,${0.14 + 0.14 * Math.sin(t * 1.4 + s.p)})`;
      ctx.fillRect(Math.round(xx), Math.round(yy), 2, 2);
    }

    ctx.save();
    const sh = this.shake;
    ctx.translate(W / 2 + (sh ? (rnd() - 0.5) * sh : 0), H / 2 + (sh ? (rnd() - 0.5) * sh : 0));
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    this.renderEnv(ctx);
    this.renderField(ctx);
    this.renderBoard(ctx);

    for (const k of this.krumel) {
      const moving = Math.hypot(k.vx, k.vy) >= 5;
      const sh = sheets[WORKERS[k.kind].sheet];
      const anim = k.rest > 0 ? (k.restMax - k.rest < 0.6 && sh?.animations.tired ? 'tired' : sh?.animations.rest ? 'rest' : sh?.animations.sleep ? 'sleep' : 'idle') : k.mining ? 'mine' : this.clearT >= 0 && sh?.animations.cheer ? 'cheer' : !moving ? (sh?.animations.look && k.phase % 3 < 1 ? 'look' : 'idle') : sh?.animations.walk && Math.abs(k.vy) < Math.abs(k.vx) * 1.5 ? 'walk' : 'hop';
      const flip = k.mining ? k.sx > 0 || (k.sx === 0 && k.phase % 2 > 1) : k.vx < 0;
      const hopY = k.mining ? -k.bite * 12 : -Math.abs(Math.sin(k.hop * Math.PI)) * 4;
      const sheet = WORKERS[k.kind].sheet;
      void sh;
      drawSprite(ctx, k.shiny ? sheet + '_shiny' : sheet, anim, t + k.phase, k.x, k.y + hopY - 4, { flip, smooth: true });
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lasers) {
      const a = Math.min(1, l.life * 3);
      const w = 2 + 10 * Math.max(0, l.life - 0.3) + Math.sin(t * 60) * 0.6;
      for (const [ww, col] of [[w * 2.2, `rgba(255,60,200,${0.25 * a})`], [w, `rgba(255,120,230,${0.7 * a})`], [Math.max(1, w * 0.35), `rgba(255,255,255,${a})`]] as [number, string][]) {
        ctx.fillStyle = col;
        ctx.fillRect(l.w0 - 20, l.y - ww / 2, l.w1 - l.w0 + 40, ww);
        ctx.fillRect(l.x - ww / 2, -20, ww, l.h1 + 40);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const b of this.bolts) {
      ctx.strokeStyle = `rgba(${b.color},${Math.min(1, b.life * 6)})`;
      ctx.lineWidth = b.w ?? 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (!b.straight) {
        const n = 4;
        for (let s = 1; s < n; s++) ctx.lineTo(b.x1 + ((b.x2 - b.x1) * s) / n + (rnd() - 0.5) * 10, b.y1 + ((b.y2 - b.y1) * s) / n + (rnd() - 0.5) * 10);
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }

    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, (p.life / p.max) * 2));
      if (p.k === 'sprite') {
        const a = sheets.explosion.animations.boom;
        const fr = Math.min(a.frames.length - 1, Math.floor((1 - p.life / p.max) * a.frames.length));
        drawSprite(ctx, 'explosion', 'boom', 0, p.x, p.y, { frame: fr, scale: p.size, smooth: true });
      } else if (p.k === 'home') {
        drawSprite(ctx, 'ore', p.sprite!, 0, p.x, p.y, { alpha: Math.min(1, p.life * 3), smooth: true });
      } else if (p.k === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = p.life / p.max;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - p.life / p.max) + 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.k === 'flash') {
        ctx.globalAlpha = (p.life / p.max) * 0.8;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.k === 'smoke') {
        ctx.fillStyle = p.color + (0.35 * (p.life / p.max)).toFixed(3) + ')';
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    this.renderDark(ctx);

    // Zahlen und Banner in Bildschirmgröße
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fs = clamp(this.zoom * 0.9, 1.4, 2.6);
    for (const fl of this.floaters) {
      const [x, y] = this.toScreen(fl.x, fl.y);
      ctx.globalAlpha = Math.min(1, fl.life * 2);
      ctx.font = `${Math.round(fl.size * fs)}px Silkscreen, monospace`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#120d1c';
      ctx.strokeText(fl.text, x, y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, x, y);
    }
    ctx.globalAlpha = 1;
    if (this.banner) {
      const b = this.banner;
      const [, by] = this.toScreen(0, this.field.height * 0.4);
      const y = clamp(by, 90, H - 90);
      ctx.globalAlpha = clamp(Math.min(b.life * 2, (3.2 - b.life) * 5), 0, 1);
      ctx.fillStyle = 'rgba(16,12,24,0.78)';
      ctx.fillRect(0, y - 40, W, 74);
      const sc = 1 + Math.max(0, b.life - 2.8) * 1.2;
      ctx.save();
      ctx.translate(W / 2, y - 10);
      ctx.scale(sc, sc);
      ctx.font = '30px Silkscreen, monospace';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#120d1c';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
      ctx.font = '16px "Pixelify Sans", sans-serif';
      ctx.fillStyle = '#e8e2f2';
      ctx.fillText(b.sub, W / 2, y + 20);
      ctx.globalAlpha = 1;
    }
  }

  private renderField(ctx: CanvasRenderingContext2D) {
    const f = this.field, t = this.time;
    // dunkler Hintergrund = ausgegrabene Stollen
    ctx.fillStyle = '#0d0918';
    ctx.fillRect(f.left - 2, 0, f.width + 4, f.height + 2);
    ctx.fillStyle = '#3a2160';
    ctx.fillRect(f.left - 4, -2, f.width + 8, 2);
    // Tiefen-Markierungen
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '6px Silkscreen, monospace';
    for (let r = 0; r < f.rows; r += 5) {
      ctx.fillStyle = '#6a4f92';
      ctx.fillText(`${f.depth0 + r}m`, f.left - 12, r * BLOCK + BLOCK / 2);
    }
    const nCrack = sheets.block_crack?.animations.crack?.frames.length ?? 3;
    const nGigaCrack = hasSheet('block_giga_crack') ? sheets.block_giga_crack.animations.crack?.frames.length ?? 3 : nCrack;
    const crackOf = (fr: number, n: number) => (fr < 0.85 ? Math.min(n - 1, Math.floor(((0.85 - fr) / 0.85) * n)) : -1);
    const glows: [number, number, string, number][] = [];
    for (let i = 0; i < f.hp.length; i++) {
      if (!f.isAlive(i) || !f.built(i)) continue;
      const x = f.left + f.x(i) * BLOCK + BLOCK / 2;
      const y = f.y(i) * BLOCK + BLOCK / 2;
      const fr = f.hp[i] / f.maxHp[i];
      const crackFrame = crackOf(fr, nCrack);
      if (f.isGiga(i)) {
        if (f.anchor(i) !== i) continue;
        const gx = x + BLOCK / 2, gy = y + BLOCK / 2;
        const ore = f.ore(i);
        if (hasSheet('block_giga')) drawSprite(ctx, 'block_giga', hasAnim('block_giga', ore) ? ore : 'stone', t, gx, gy);
        else {
          drawSprite(ctx, 'block', this.blockAnim(i), t, gx, gy, { scale: 2 });
          ctx.strokeStyle = 'rgba(255,122,224,0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - BLOCK + 0.5, gy - BLOCK + 0.5, BLOCK * 2 - 1, BLOCK * 2 - 1);
        }
        if (crackFrame >= 0) {
          if (hasSheet('block_giga_crack')) drawSprite(ctx, 'block_giga_crack', 'crack', 0, gx, gy, { frame: crackOf(fr, nGigaCrack) });
          else drawSprite(ctx, 'block_crack', 'crack', 0, gx, gy, { frame: crackFrame, scale: 2 });
        }
        const dn = this.denyFx.get(i);
        if (dn !== undefined) for (const [ox, oy] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) this.drawDeny(ctx, gx + ox, gy + oy, dn);
        if (f.flash[i] > 0) {
          ctx.globalAlpha = f.flash[i] * 0.4;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(gx - BLOCK, gy - BLOCK, BLOCK * 2, BLOCK * 2);
          ctx.globalAlpha = 1;
        }
        if (Math.sin(t * 2 + i) > 0.6) glows.push([gx, gy, '255,122,224', 14 + 4 * Math.sin(t * 3 + i)]);
        continue;
      }
      const sp = f.special[i];
      const hidden = (sp === 'treasure' || sp === 'ultra') && !f.exposed[i];
      const anim = this.blockAnim(i);
      const va = sheets.block?.animations[anim];
      // Steinsorten haben mehrere Optik-Varianten (fps 0): fester Zufalls-Frame pro Block
      drawSprite(ctx, 'block', anim, t, x, y, va && va.fps === 0 && va.frames.length > 1 ? { frame: ((i * 2654435761) >>> 0) % va.frames.length } : {});
      if (crackFrame >= 0) drawSprite(ctx, 'block_crack', 'crack', 0, x, y, { frame: crackFrame });
      const dn = this.denyFx.get(i);
      if (dn !== undefined) this.drawDeny(ctx, x, y, dn);
      if (f.flash[i] > 0) {
        ctx.globalAlpha = f.flash[i] * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
        ctx.globalAlpha = 1;
      }
      // dickes Erz glitzert (wenn keine eigene Grafik da ist, zusätzlich Funken)
      const d = f.density[i];
      if (!sp && d === 2 && Math.sin(t * 3 + i * 1.7) > 0.8) {
        ctx.fillStyle = '#c8fbff';
        ctx.fillRect(x - 5 + ((i * 7) % 10), y - 5 + ((i * 5) % 10), 1, 1);
      }
      if (!sp && d === 0 && !hasAnim('block', f.ore(i) + '_poor')) {
        ctx.fillStyle = 'rgba(10,6,20,0.3)';
        ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
      }
      if (sp === 'treasure' || sp === 'ultra') {
        if (!hidden) {
          glows.push([x, y, sp === 'ultra' ? '140,240,255' : '255,200,90', 20 + 6 * Math.sin(t * 4 + i)]);
          if (Math.sin(t * 5 + i) > 0.7) this.sparkle(x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12, 1);
        } else if (Math.sin(t * 1.3 + i * 2.1) > 0.985) {
          // versteckt: ganz leichtes Schimmern durch den Stein
          glows.push([x, y, sp === 'ultra' ? '140,240,255' : '255,200,90', 8]);
        }
      } else if (sp === 'laser') glows.push([x, y, '255,90,216', 10 + 3 * Math.sin(t * 6 + i)]);
      else if (sp === 'bomb') glows.push([x, y, '255,140,80', 8 + 2 * Math.sin(t * 8 + i)]);
      else if (sp === 'gold' && Math.sin(t * 4 + i) > 0.93) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 4 + ((i * 5) % 8), y - 5 + ((i * 3) % 6), 1, 1);
      }
    }
    // oben hell, unten dunkel (und tiefere Ebenen insgesamt dunkler)
    const top = Math.min(0.35, f.depth0 / 300);
    const dg = ctx.createLinearGradient(0, 0, 0, f.height);
    dg.addColorStop(0, `rgba(6,2,14,${top})`);
    dg.addColorStop(1, `rgba(6,2,14,${Math.min(0.75, top + 0.5)})`);
    ctx.fillStyle = dg;
    ctx.fillRect(f.left, 0, f.width, f.height);
    // Leuchten (additiv)
    ctx.globalCompositeOperation = 'lighter';
    for (const [gx, gy, col, r] of glows) {
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, `rgba(${col},0.55)`);
      g.addColorStop(0.4, `rgba(${col},0.22)`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    // Aufbau-Kante leuchtet
    if (f.appear < 1) {
      const yy = f.height * (1 - f.appear);
      ctx.fillStyle = 'rgba(200,140,255,0.45)';
      ctx.fillRect(f.left, yy - 1, f.width, 2);
    }
    this.renderTorches(ctx);
  }

  private darkCv: HTMLCanvasElement | null = null;
  private lightCv: HTMLCanvasElement | null = null;
  /** Dunkelheit mit Lichtinseln (Fackeln, Laternen der Krümel, Kugeln, Fächer). */
  private renderDark(ctx: CanvasRenderingContext2D) {
    const W = this.viewW, H = this.viewH;
    if (!this.lightCv) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      this.lightCv = c;
    }
    const dpr = ctx.getTransform().a || 1;
    if (!this.darkCv) this.darkCv = document.createElement('canvas');
    const dc = this.darkCv;
    const pw = Math.ceil(W / 2), ph = Math.ceil(H / 2); // halbe Auflösung reicht für weiches Licht
    if (dc.width !== pw || dc.height !== ph) { dc.width = pw; dc.height = ph; }
    const d = dc.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, pw, ph);
    d.fillStyle = 'rgba(6,2,14,0.5)';
    d.fillRect(0, 0, pw, ph);
    d.globalCompositeOperation = 'destination-out';
    const light = (wx: number, wy: number, r: number, a = 1) => {
      const [sx, sy] = this.toScreen(wx, wy);
      const R = r * this.zoom;
      if (sx + R < 0 || sy + R < 0 || sx - R > W || sy - R > H) return;
      d.globalAlpha = a;
      d.drawImage(this.lightCv!, (sx - R) / 2, (sy - R) / 2, R, R);
    };
    const t = this.time;
    for (const [x, y] of this.torchSpots()) light(x, y - 4, 70 + Math.sin(t * 9 + x) * 3);
    for (const p of this.envProps) if (p.light) light(p.x, p.kind === 'lamp' ? -22 : -12, p.kind === 'lamp' ? 60 : 36, 0.8);
    let n = 0;
    for (const k of this.krumel) { if (n++ > 120) break; light(k.x, k.y - 4, 22, 0.7); }
    for (const b of this.balls) light(b.x, b.y, 12, 0.6);
    for (let k = 0; k < this.binCount; k++) light(this.boardLeft + (k + 0.5) * this.binW, this.binTop + BIN_H / 2, this.binW * 1.2, 0.5 + 0.5 * Math.min(1, this.binFlash[k] || 0));
    light(0, (this.boardTop + this.binTop) / 2, Math.max(120, (this.boardRight - this.boardLeft) * 0.6), 0.6);
    for (const p of this.parts) if (p.k === 'flash' || p.k === 'sprite') light(p.x, p.y, 40, Math.min(1, p.life / p.max * 2));
    for (const l of this.lasers) { light(l.x, l.y, 120, Math.min(1, l.life * 2)); }
    d.globalAlpha = 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(dc, 0, 0, W, H);
    // Vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(4,0,10,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }

  // ---------------- Umgebung: Erdreich, Dorf, Lampen ----------------
  private earthCv: HTMLCanvasElement | null = null;
  private earthKey = '';
  private earthPat: CanvasPattern | null = null;
  private envProps: { kind: string; x: number; light: boolean }[] = [];
  private envKey = '';

  /** Erdreich links und rechts vom Feld: dieselben Schichten wie im Feld, abgedunkelt (Querschnitt). */
  private earthPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    const f = this.field;
    const key = `${f.depth0}|${f.rows}|${hasSheet('block')}`;
    if (key !== this.earthKey || !this.earthPat) {
      const c = this.earthCv ?? (this.earthCv = document.createElement('canvas'));
      c.width = BLOCK * 6;
      c.height = f.rows * BLOCK;
      const x = c.getContext('2d')!;
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, c.width, c.height);
      for (let r = 0; r < f.rows; r++)
        for (let col = 0; col < 6; col++) {
          const rock = r === 0 ? 'grass' : oreAt(f.depth0 + r);
          const a = sheets.block?.animations[rock];
          const fr = a && a.frames.length > 1 ? ((r * 7 + col * 13) % a.frames.length) : 0;
          drawSprite(x, 'block', a ? rock : 'stone', 0, col * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, { frame: fr });
        }
      x.globalCompositeOperation = 'source-atop';
      const g = x.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, 'rgba(8,4,18,0.45)');
      g.addColorStop(1, 'rgba(8,4,18,0.85)');
      x.fillStyle = g;
      x.fillRect(0, 0, c.width, c.height);
      this.earthPat = ctx.createPattern(c, 'repeat-x');
      this.earthKey = key;
    }
    return this.earthPat;
  }

  /** Dorf auf der Oberfläche über dem Feld, in der Mitte der Schacht-Eingang. Fest verteilt. */
  private layoutEnv() {
    const f = this.field;
    const key = `${f.cols}`;
    if (key === this.envKey) return;
    this.envKey = key;
    const order = ['lamp', 'house_a', 'tree', 'campfire', 'tavern', 'barrel', 'tree_round', 'well', 'smithy', 'crate', 'lamp', 'house_b', 'bench', 'stall', 'tree_blossom', 'house_c', 'fence', 'sign', 'tree'];
    const width = (k: string) => (/house|tavern|smithy|stall/.test(k) ? 34 : /lamp|sign|barrel|crate/.test(k) ? 18 : 26);
    this.envProps = [{ kind: 'shaft', x: 0, light: true }];
    const end = f.width / 2 + ENV_W - 10;
    for (const side of [-1, 1]) {
      let x = side * 30, n = side > 0 ? 5 : 0;
      while (Math.abs(x) < end) {
        const kind = order[n++ % order.length];
        this.envProps.push({ kind, x: x + (side * width(kind)) / 2, light: /lamp|house|tavern|smithy|campfire/.test(kind) });
        x += side * width(kind);
      }
    }
  }

  private renderEnv(ctx: CanvasRenderingContext2D) {
    const f = this.field, t = this.time;
    const hw = this.viewW / this.zoom, x0 = this.camX - hw, x1 = this.camX + hw;
    // Dorf-Hintergrund (kachelbar), unten bündig auf dem Boden
    if (hasSheet('village')) {
      const sh = sheets.village;
      ctx.globalAlpha = 0.9;
      for (let x = Math.floor(x0 / sh.frameW) * sh.frameW; x < x1 + sh.frameW; x += sh.frameW)
        drawSprite(ctx, 'village', 'day', t, x + sh.frameW / 2, -sh.frameH / 2);
      ctx.globalAlpha = 1;
    }
    // Erdreich links und rechts
    const pat = this.earthPattern(ctx);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(x0, 0, f.left - x0, f.height);
      ctx.fillRect(f.left + f.width, 0, x1 - f.left - f.width, f.height);
    }
    // Schacht-Kante
    ctx.fillStyle = 'rgba(181,107,255,0.25)';
    ctx.fillRect(f.left - 1, 0, 1, f.height);
    ctx.fillRect(f.left + f.width, 0, 1, f.height);
    // Unterkante des Erdreichs
    ctx.fillStyle = '#1a0f2a';
    ctx.fillRect(x0, f.height, f.left - x0, 3);
    ctx.fillRect(f.left + f.width, f.height, x1 - f.left - f.width, 3);
    // Häuser, Bäume, Lampen
    this.layoutEnv();
    const own = hasSheet('env');
    for (const p of this.envProps) {
      if (own && hasAnim('env', p.kind)) {
        drawSprite(ctx, 'env', p.kind, t + p.x * 0.01, p.x, -16);
        if (p.kind.startsWith('house') && hasAnim('env', 'smoke')) drawSprite(ctx, 'env', 'smoke', t + p.x, p.x + 6, -40, { alpha: 0.7 });
      } else this.drawPropFallback(ctx, p.kind, p.x);
      if (p.kind === 'campfire' && !(own && hasAnim('env', 'campfire'))) {
        const h = 4 + Math.sin(t * 11 + p.x) * 1.5;
        ctx.fillStyle = '#ff7a3c'; ctx.fillRect(p.x - 3, -2 - h, 6, h);
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(p.x - 1, -1 - h * 0.6, 2, h * 0.6);
      }
      if (p.kind === 'lamp' || p.kind === 'campfire') {
        ctx.globalCompositeOperation = 'lighter';
        const r = 22 + Math.sin(t * 7 + p.x) * 1.5;
        const g = ctx.createRadialGradient(p.x, -22, 0, p.x, -22, r);
        g.addColorStop(0, 'rgba(255,190,110,0.4)');
        g.addColorStop(1, 'rgba(255,120,180,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - r, -22 - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  /** Einfache Ersatz-Deko, solange es keine Grafik gibt. */
  private drawPropFallback(ctx: CanvasRenderingContext2D, kind: string, x: number) {
    if (kind === 'shaft') {
      // Förderturm über dem Schacht
      ctx.fillStyle = '#3a2a4a';
      ctx.fillRect(x - 17, -30, 2, 30); ctx.fillRect(x + 15, -30, 2, 30); ctx.fillRect(x - 17, -32, 34, 3);
      ctx.fillStyle = '#5a4070'; ctx.beginPath(); ctx.arc(x, -32, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 1, -28, 1, 20);
      return;
    }
    if (/house|tavern|smithy|stall/.test(kind)) {
      ctx.fillStyle = '#2a1d3e'; ctx.fillRect(x - 12, -18, 24, 18);
      ctx.fillStyle = '#3d2357';
      ctx.beginPath(); ctx.moveTo(x - 15, -18); ctx.lineTo(x, -30); ctx.lineTo(x + 15, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffc46a'; ctx.fillRect(x - 7, -12, 4, 4); ctx.fillRect(x + 3, -12, 4, 4);
    } else if (kind.startsWith('tree')) {
      ctx.fillStyle = '#3a2830'; ctx.fillRect(x - 1, -10, 3, 10);
      ctx.fillStyle = kind === 'tree_blossom' ? '#8a4a8a' : '#2e3a4e';
      ctx.beginPath(); ctx.arc(x, -16, 9, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'lamp') {
      ctx.fillStyle = '#3a2d4a'; ctx.fillRect(x - 1, -20, 2, 20);
      ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 2, -24, 4, 4);
    } else {
      ctx.fillStyle = '#2f2342'; ctx.fillRect(x - 6, -6, 12, 6);
    }
  }

  /** Zu harter Block wurde getroffen: rotes Aufleuchten mit Schloss. */
  private drawDeny(ctx: CanvasRenderingContext2D, x: number, y: number, v: number) {
    const p = 1 - v / 0.6;
    const a = Math.sin(p * Math.PI);
    if (hasSheet('block_lock') && hasAnim('block_lock', 'deny')) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
      g.addColorStop(0, `rgba(255,74,90,${0.5 * a})`);
      g.addColorStop(1, 'rgba(255,74,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, y - 16, 32, 32);
      ctx.globalCompositeOperation = 'source-over';
      const n = sheets.block_lock.animations.deny.frames.length;
      drawSprite(ctx, 'block_lock', 'deny', 0, x, y, { frame: Math.min(n - 1, Math.floor(p * n)) });
      return;
    }
    ctx.fillStyle = `rgba(255,60,100,${0.35 * a})`;
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.strokeStyle = `rgba(255,110,140,${a})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 7.5, y - 7.5, 15, 15);
    ctx.fillStyle = `rgba(255,220,230,${a})`;
    ctx.fillRect(x - 2.5, y - 1, 5, 4); // Schloss
    ctx.fillRect(x - 1.5, y - 3, 1, 2); ctx.fillRect(x + 0.5, y - 3, 1, 2); ctx.fillRect(x - 1.5, y - 4, 3, 1);
  }

  /** Sprite-Animation eines Blocks: Spezial, sonst Erz + Dichte (wenn die Grafik sie hat). */
  private blockAnim(i: number): string {
    const f = this.field;
    const sp = f.special[i];
    if (sp && !((sp === 'treasure' || sp === 'ultra') && !f.exposed[i])) return sp;
    const ore = f.ore(i);
    const da = ore + DENSITY_ANIM[f.density[f.anchor(i)]];
    return hasAnim('block', da) ? da : ore;
  }

  /** Fackeln am oberen Rand und an den Seiten des Feldes. */
  torchSpots(): [number, number][] {
    const f = this.field, out: [number, number][] = [];
    out.push([-BLOCK - 6, 6], [BLOCK + 6, 6]); // links und rechts vom Schacht
    for (let r = 6; r < f.rows; r += 8) { out.push([f.left - 6, r * BLOCK]); out.push([f.left + f.width + 6, r * BLOCK]); }
    return out;
  }

  private renderTorches(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    const own = hasSheet('torch');
    for (const [x, y] of this.torchSpots()) {
      const fl = Math.sin(t * 9 + x) * 0.5 + Math.sin(t * 13.7 + y) * 0.5;
      ctx.globalCompositeOperation = 'lighter';
      const r = 26 + fl * 3;
      const g = ctx.createRadialGradient(x, y - 4, 0, x, y - 4, r);
      g.addColorStop(0, 'rgba(255,170,90,0.35)');
      g.addColorStop(0.5, 'rgba(200,90,160,0.12)');
      g.addColorStop(1, 'rgba(120,60,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - 4 - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
      if (own) { drawSprite(ctx, 'torch', 'burn', t, x, y); continue; }
      ctx.fillStyle = '#4a3328';
      ctx.fillRect(x - 1, y - 1, 2, 7);
      ctx.fillStyle = '#2a1d2e';
      ctx.fillRect(x - 2, y + 5, 4, 2);
      const h = 4 + fl;
      ctx.fillStyle = '#ff7a3c';
      ctx.fillRect(x - 1.5, y - 1 - h, 3, h);
      ctx.fillStyle = '#ffd36a';
      ctx.fillRect(x - 0.75, y - h * 0.7, 1.5, h * 0.6);
      if (rnd() < 0.04) this.push({ k: 'dot', x, y: y - h, vx: (rnd() - 0.5) * 6, vy: -12 - rnd() * 10, life: 0.8, max: 0.8, color: '#ffb36a', size: 1, grav: -4 });
    }
  }

  private renderBoard(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    const L = this.boardLeft, R = this.boardRight;
    ctx.fillStyle = 'rgba(6,3,14,0.55)';
    ctx.fillRect(L - 4, this.boardTop - 4, R - L + 8, this.binTop + BIN_H - this.boardTop + 8);
    ctx.fillStyle = `rgba(160,90,255,${0.5 + 0.2 * Math.sin(t * 1.5)})`;
    ctx.fillRect(L - 4, this.boardTop - 4, R - L + 8, 1);
    ctx.fillRect(L - 4, this.boardTop - 4, 1, this.binTop + BIN_H - this.boardTop + 8);
    ctx.fillRect(R + 3, this.boardTop - 4, 1, this.binTop + BIN_H - this.boardTop + 8);
    // Trichter oben
    const ty = this.boardTop - 30;
    ctx.fillStyle = '#3a3052';
    ctx.beginPath();
    ctx.moveTo(-40, ty - 10); ctx.lineTo(40, ty - 10); ctx.lineTo(20, ty + 6); ctx.lineTo(-20, ty + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = this.dropQueue > 0 ? '#ffe08a' : '#5c4f78';
    ctx.fillRect(-20, ty + 5, 40, 2);
    for (const p of this.pegs) {
      const bonus = this.st.pegBonus > 0 ? 'bonus' : '';
      const anim = p.type === 1 ? 'gold' : p.type === 2 ? 'split' : bonus ? (p.lit > 0.3 ? 'bonus_lit' : 'bonus') : p.lit > 0.3 ? 'lit' : 'normal';
      drawSprite(ctx, 'peg', anim, t, p.x, p.y);
      if (p.lit > 0.5) {
        ctx.globalAlpha = (p.lit - 0.5) * 0.8;
        ctx.fillStyle = '#fff6d8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < this.binCount; k++) {
      const x0 = L + k * this.binW;
      const m = this.binMult(k);
      const hot = this.bins[k] >= 3;
      const star = k === 1 || k === this.binCount - 2;
      const neon = m >= 10 ? '255,210,90' : m >= 3 ? '90,220,255' : m >= 1 ? '255,90,216' : '140,90,230';
      ctx.fillStyle = hot ? '#2c1a44' : '#140c22';
      ctx.fillRect(x0 + 1, this.binTop, this.binW - 2, BIN_H);
      const pulse = 0.55 + 0.25 * Math.sin(t * 2 + k * 0.7) + 0.4 * (this.binFlash[k] || 0);
      ctx.fillStyle = `rgba(${neon},${Math.min(1, pulse)})`;
      ctx.fillRect(x0 + 2, this.binTop + BIN_H - 2, this.binW - 4, 2);
      ctx.fillRect(x0 + 2, this.binTop, this.binW - 4, 1);
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createLinearGradient(0, this.binTop + BIN_H, 0, this.binTop);
      gg.addColorStop(0, `rgba(${neon},${0.35 * pulse})`);
      gg.addColorStop(1, `rgba(${neon},0)`);
      ctx.fillStyle = gg;
      ctx.fillRect(x0 + 1, this.binTop, this.binW - 2, BIN_H);
      ctx.globalCompositeOperation = 'source-over';
      if (this.binFlash[k] > 0) {
        const a = this.binFlash[k];
        const grd = ctx.createLinearGradient(0, this.binTop - 40 * a, 0, this.binTop + BIN_H);
        grd.addColorStop(0, 'rgba(255,240,200,0)');
        grd.addColorStop(1, hot ? `rgba(255,220,120,${0.8 * a})` : `rgba(255,255,255,${0.6 * a})`);
        ctx.fillStyle = grd;
        ctx.fillRect(x0 + 1, this.binTop - 40 * a, this.binW - 2, BIN_H + 40 * a);
      }
      ctx.fillStyle = '#4a2f78';
      ctx.fillRect(x0, this.binTop - 6, 1, BIN_H + 6);
      ctx.font = '7px Silkscreen, monospace';
      ctx.fillStyle = hot ? '#ffe08a' : m >= 1 ? `rgb(${neon})` : '#9c94b2';
      ctx.fillText('×' + fmt(m), x0 + this.binW / 2, this.binTop + (star ? 8 : 13));
      if (star) drawSprite(ctx, 'ore', 'shard', t, x0 + this.binW / 2, this.binTop + 19);
    }
    ctx.fillStyle = '#4a2f78';
    ctx.fillRect(R, this.binTop - 6, 1, BIN_H + 6);
    for (const b of this.balls) {
      // kurzer Schweif
      const dx = b.x - b.px, dy = b.y - b.py;
      if (dx * dx + dy * dy > 1) {
        ctx.strokeStyle = b.kind === 'gold' ? 'rgba(240,208,112,0.45)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x - dx * 2.5, b.y - dy * 2.5);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      drawSprite(ctx, 'ball', b.kind || b.ore, t, b.x, b.y, { smooth: true });
    }
  }
}
