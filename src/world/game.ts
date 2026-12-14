// Die laufende Spielwelt: Würfel, Krümel, Kugeln, Effekte. Simuliert und zeichnet.
import { drawSprite } from '../assets';
import { WORKERS } from '../data/cards';
import { fmt } from '../format';
import type { GameState } from '../state';
import { computeStats, currentPackCost, type Stats } from '../stats';
import { Cube, valueBase } from './cube';
import {
  BALL_R, BIN_BASE, BIN_BOTTOM, BIN_COUNT, BIN_TOP, BIN_W, BLOCK, BOARD_LEFT, BOARD_RIGHT, BOARD_TOP,
  CUBE_AREA_BOTTOM, CUBE_CX, CUBE_CY, H, HUD_ORE, HUD_SHARD, PEG_DX, PEG_DY, PEG_R, PEG_ROWS, PEG_Y0, SHARD_BINS, W,
} from './layout';

type KKind = 'normal' | 'bohr' | 'saeger' | 'spreng' | 'magier' | 'hammer';
const KIND_MULT: Record<KKind, number> = { normal: 1, bohr: 1.5, saeger: 1.5, spreng: 1.5, magier: 3, hammer: 2 };
/** Sekunden zwischen Spezial-Aktionen */
const SPECIAL_EVERY: Partial<Record<KKind, number>> = { spreng: 3, magier: 4, hammer: 6 };
const MAX_VISUAL_KRUMEL = 160;
const MAX_BALLS = 220;
const MAX_PARTS = 900;

interface Krumel {
  kind: KKind; weight: number;
  x: number; y: number; vx: number; vy: number;
  target: number; tx: number; ty: number; sx: number; sy: number;
  mining: boolean; t: number; zapT: number; phase: number; bite: number;
  wander: number; wx: number; wy: number; hops: number;
}
interface Ball {
  x: number; y: number; vx: number; vy: number;
  value: number; ore: string; kind: '' | 'gold' | 'bomb' | 'bounce';
  canSplit: boolean; goldHits: number; bounced: boolean;
}
interface Peg { x: number; y: number; type: 0 | 1 | 2; lit: number; row: number }
interface Part {
  x: number; y: number; vx: number; vy: number; life: number; max: number;
  color: string; size: number; grav: number; home?: { x: number; y: number }; sprite?: string; cube?: boolean;
}
interface Floater { x: number; y: number; text: string; color: string; life: number; size: number; cube?: boolean }
interface Bolt { x1: number; y1: number; x2: number; y2: number; life: number; color: string; straight?: boolean }

const ORE_COLOR: Record<string, string> = {
  stone: '#b4b1c6', copper: '#f2ad74', crystal: '#b6f3ff', stardust: '#cdb2ff', core: '#ffb0a0',
  gold: '#ffe066', bomb: '#ff9b3d', shard: '#ffd0ee',
};
const rnd = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type GameEvent = 'pack' | 'cube' | 'stats';

export class Game {
  st: Stats;
  cube: Cube;
  time = 0;
  krumel: Krumel[] = [];
  balls: Ball[] = [];
  pegs: Peg[] = [];
  pegRows: Peg[][] = [];
  parts: Part[] = [];
  floaters: Floater[] = [];
  bolts: Bolt[] = [];
  binFlash = new Array(BIN_COUNT).fill(0);
  shake = 0;
  hudPulse = { ore: 0, shard: 0 };
  banner: { text: string; sub: string; life: number } | null = null;
  /** Kamera über dem Würfel: zoom = passend * userZoom */
  zoom = 1;
  userZoom = 1;
  private inCube = false;
  private autoT = 0;
  private cubeDoneT = -1;
  private bombs: { i: number; t: number }[] = [];
  private rateAcc = { ore: 0, shards: 0, t: 0 };
  private exposedCache: number[] | null = null;
  private stars: { x: number; y: number; p: number }[] = [];
  private listeners: ((e: GameEvent) => void)[] = [];

  constructor(public s: GameState) {
    this.st = computeStats(s);
    this.cube = s.cube ? new Cube(s.cube.index, s.cube) : this.makeCube(0);
    if (this.cube.alive === 0) this.cube = this.makeCube(this.cube.index + 1);
    for (let i = 0; i < 40; i++) this.stars.push({ x: rnd() * W, y: rnd() * H, p: rnd() * 6 });
    this.layoutPegs();
    this.syncKrumel();
    this.zoom = this.fitZoom();
  }

  /** Zoom, bei dem der ganze Würfel samt Schwarm in den oberen Bereich passt. */
  fitZoom(): number {
    return Math.min(1.6, (CUBE_AREA_BOTTOM - 20) / (this.cube.n * BLOCK + 48));
  }
  zoomBy(f: number) {
    this.userZoom = clamp(this.userZoom * f, 0.6, 4);
  }
  toScreen(x: number, y: number): [number, number] {
    return [CUBE_CX + (x - CUBE_CX) * this.zoom, CUBE_CY + (y - CUBE_CY) * this.zoom];
  }
  toWorld(x: number, y: number): [number, number] {
    return [CUBE_CX + (x - CUBE_CX) / this.zoom, CUBE_CY + (y - CUBE_CY) / this.zoom];
  }

  on(fn: (e: GameEvent) => void) { this.listeners.push(fn); }
  private emit(e: GameEvent) { for (const fn of this.listeners) fn(e); }

  refreshStats() {
    this.st = computeStats(this.s);
    this.layoutPegs();
    this.syncKrumel();
    this.emit('stats');
  }

  private makeCube(index: number) {
    return new Cube(index, undefined, { gold: this.st.goldChance, bomb: this.st.bombChance, shard: this.st.shardChance });
  }

  // ---------------- Nagelbrett ----------------
  private layoutPegs() {
    const old = this.pegs;
    this.pegs = [];
    this.pegRows = [];
    for (let r = 0; r < PEG_ROWS; r++) {
      const count = r % 2 === 0 ? 12 : 11;
      const x0 = CUBE_CX - ((count - 1) * PEG_DX) / 2;
      const row: Peg[] = [];
      for (let c = 0; c < count; c++) {
        const jit = (((r * 31 + c * 17) % 7) - 3) * 0.7;
        const p: Peg = { x: x0 + c * PEG_DX + jit, y: PEG_Y0 + r * PEG_DY, type: 0, lit: old[this.pegs.length]?.lit ?? 0, row: r };
        row.push(p);
        this.pegs.push(p);
      }
      this.pegRows.push(row);
    }
    // feste, gut verteilte Reihenfolge für Spezial-Nägel
    const order = this.pegs.map((_, i) => i).sort((a, b) => ((a * 7919) % 97) - ((b * 7919) % 97));
    let k = 0;
    for (let g = 0; g < this.st.goldPegs && k < order.length; g++) this.pegs[order[k++]].type = 1;
    for (let g = 0; g < this.st.splitPegs && k < order.length; g++) this.pegs[order[k++]].type = 2;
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
      let mine = this.krumel.filter(k => k.kind === kind);
      while (mine.length > visual) {
        const k = mine.pop()!;
        this.krumel.splice(this.krumel.indexOf(k), 1);
      }
      while (mine.length < visual) {
        const side = rnd() < 0.5 ? -10 : W + 10;
        const k: Krumel = {
          kind, weight, x: side, y: 20 + rnd() * 200, vx: 0, vy: 0, target: -1, tx: 0, ty: 0, sx: 0, sy: -1,
          mining: false, t: 0, zapT: 2 + rnd() * 2, phase: rnd() * 10, bite: 0, wander: 0, wx: 0, wy: 0, hops: 0,
        };
        this.krumel.push(k);
        mine.push(k);
      }
      for (const k of mine) k.weight = weight;
    }
  }

  private exposed(): number[] {
    if (!this.exposedCache) this.exposedCache = this.cube.exposedList();
    return this.exposedCache;
  }

  private retarget(k: Krumel) {
    const ex = this.exposed();
    k.mining = false;
    if (!ex.length || this.cubeDoneT >= 0 || this.cube.appear < 1) { k.target = -1; return; }
    // manchmal macht ein Krümel einen kleinen Spaziergang um den Würfel
    if (rnd() < 0.18) {
      const rad = (this.cube.n * BLOCK) / 2;
      const a = rnd() * Math.PI * 2;
      k.wander = 0.6 + rnd() * 1.4;
      k.wx = CUBE_CX + Math.cos(a) * (rad + 6 + rnd() * 20);
      k.wy = CUBE_CY + Math.sin(a) * (rad + 6 + rnd() * 20);
    }
    let best = -1, bd = Infinity;
    const tries = rnd() < 0.3 ? 1 : 3; // nicht immer den nächsten Block, sonst wirkt es zu ordentlich
    for (let n = 0; n < tries; n++) {
      const i = ex[Math.floor(rnd() * ex.length)];
      const [cx, cy] = this.cube.center(i);
      const d = (cx - k.x) ** 2 + (cy - k.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    k.target = best;
    const [sx, sy] = this.cube.openSide(best);
    k.sx = sx;
    k.sy = sy;
    const j = (rnd() - 0.5) * 8;
    k.tx = sx * (BLOCK / 2 + 4) + (sy !== 0 ? j : 0);
    k.ty = sy * (BLOCK / 2 + 4) + (sx !== 0 ? j : 0);
  }

  private bob() {
    return Math.sin(this.time * 1.3) * 2;
  }

  private updateKrumel(dt: number) {
    const st = this.st;
    for (const k of this.krumel) {
      if (k.target < 0 || !this.cube.isAlive(k.target)) this.retarget(k);
      // Arbeitsweg: Krümel zählen ein paar Bisse, dann suchen sie sich oft einen neuen Block
      if (k.hops > 4 + (k.phase % 4) && rnd() < 0.02) { k.hops = 0; this.retarget(k); }
      let gx: number, gy: number;
      if (k.wander > 0) {
        k.wander -= dt;
        k.mining = false;
        gx = k.wx;
        gy = k.wy;
      } else if (k.target < 0) {
        const a = this.time * 0.6 + k.phase;
        const rad = (this.cube.n * BLOCK) / 2 + 20;
        gx = CUBE_CX + Math.cos(a) * rad;
        gy = CUBE_CY + Math.sin(a * 1.3) * rad;
      } else {
        const [cx, cy] = this.cube.center(k.target, this.bob());
        gx = cx + k.tx;
        gy = cy + k.ty;
      }
      if (k.mining) {
        k.x += (gx - k.x) * Math.min(1, dt * 10);
        k.y += (gy - k.y) * Math.min(1, dt * 10);
        k.bite = Math.max(0, k.bite - dt);
        k.t -= dt;
        if (k.t <= 0) {
          k.t = st.biteInterval * (0.8 + rnd() * 0.4) * (k.kind === 'bohr' ? 1.3 : 1);
          k.bite = 0.12;
          k.hops++;
          this.bite(k);
        }
      } else {
        const dx = gx - k.x, dy = gy - k.y;
        const d = Math.hypot(dx, dy);
        if (d < 3 && k.target >= 0 && k.wander <= 0) {
          k.mining = true;
          k.t = rnd() * st.biteInterval * 0.5;
        } else {
          const sp = (st.speed / Math.min(1, this.fitZoom())) * (k.target < 0 ? 0.6 : 1);
          const ease = Math.min(1, dt * 5);
          k.vx += ((dx / (d || 1)) * sp - k.vx) * ease;
          k.vy += ((dy / (d || 1)) * sp - k.vy) * ease;
          const wob = Math.sin(this.time * (6 + (k.phase % 5)) + k.phase) * (10 + (k.phase % 3) * 8);
          k.x += k.vx * dt + (-dy / (d || 1)) * wob * dt;
          k.y += k.vy * dt + (dx / (d || 1)) * wob * dt;
        }
      }
      const every = SPECIAL_EVERY[k.kind];
      if (every) {
        k.zapT -= dt;
        if (k.zapT <= 0 && k.target >= 0 && k.mining) {
          k.zapT = every * (0.8 + rnd() * 0.4);
          if (k.kind === 'magier') this.zap(k);
          else if (k.kind === 'spreng') this.bomb(k);
          else this.smash(k);
        }
      }
    }
  }

  private bite(k: Krumel) {
    const st = this.st;
    let dmg = st.dmg * KIND_MULT[k.kind] * k.weight;
    const crit = rnd() < st.critChance;
    if (crit) dmg *= st.critMult;
    const [cx, cy] = this.cube.center(k.target, this.bob());
    this.chips(cx - k.tx * 0.4, cy - k.ty * 0.4, ORE_COLOR[this.cube.special[k.target] || this.cube.ore[k.target]], crit ? 5 : 2);
    if (crit) this.float(cx, cy - 6, 'KRIT!', '#ffe066', 7);
    const t = k.target;
    this.hit(t, dmg, k.kind);
    const c = this.cube, n = c.n, x0 = t % n, y0 = Math.floor(t / n);
    if (k.kind === 'saeger') {
      // sägt quer: trifft auch die beiden Nachbarn neben dem Block
      const px = k.sy !== 0 ? 1 : 0, py = k.sx !== 0 ? 1 : 0;
      for (const d of [-1, 1]) {
        const xx = x0 + px * d, yy = y0 + py * d;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n) this.hit(yy * n + xx, dmg * 0.8, 'saeger');
      }
      this.bolts.push({ x1: cx - px * BLOCK * 1.4, y1: cy - py * BLOCK * 1.4, x2: cx + px * BLOCK * 1.4, y2: cy + py * BLOCK * 1.4, life: 0.1, color: '159,227,160', straight: true });
    }
    if (k.kind === 'bohr') {
      // bohrt 2 Blöcke tiefer nach innen
      let ex = cx, ey = cy;
      for (let d = 1; d <= 2; d++) {
        const xx = x0 - k.sx * d, yy = y0 - k.sy * d;
        if (xx < 0 || yy < 0 || xx >= n || yy >= n) break;
        this.hit(yy * n + xx, dmg * 0.7, 'bohr');
        ex = cx - k.sx * d * BLOCK; ey = cy - k.sy * d * BLOCK;
      }
      this.bolts.push({ x1: cx + k.sx * 6, y1: cy + k.sy * 6, x2: ex, y2: ey, life: 0.12, color: '143,211,255', straight: true });
    }
  }

  /** Sprenger: Bombe auf 3x3 Blöcke um sein Ziel. */
  private bomb(k: Krumel) {
    const c = this.cube, n = c.n, t = k.target, x0 = t % n, y0 = Math.floor(t / n);
    const [cx, cy] = c.center(t, this.bob());
    const dmg = this.st.dmg * 5 * k.weight;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x0 + dx, yy = y0 + dy;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n) this.hit(yy * n + xx, dmg, 'spreng');
      }
    this.ring(cx, cy, '#ff9b3d', 18);
    this.chips(cx, cy, '#ffd166', 10);
    this.shake = Math.max(this.shake, 2);
  }

  /** Hammer: Riesenschlag, Block sofort kaputt, Nachbarn bekommen Risse. */
  private smash(k: Krumel) {
    const c = this.cube, t = k.target;
    const [cx, cy] = c.center(t, this.bob());
    const core = c.ore[t] === 'core';
    const nb = c.neighbors(t);
    this.hit(t, core ? this.st.dmg * 40 * k.weight : c.maxHp[t] + 1, 'hammer');
    for (const j of nb) if (c.isAlive(j)) this.hit(j, this.st.dmg * 10 * k.weight, 'hammer');
    this.ring(cx, cy, '#ffffff', 24);
    this.chips(cx, cy, '#ffffff', 12);
    this.float(cx, cy - 12, 'BUMM!', '#ffd166', 9);
    this.shake = Math.max(this.shake, 3.5);
  }

  private zap(k: Krumel) {
    const ex = this.exposed().slice();
    for (let n = 0; n < 5 && ex.length; n++) {
      const i = ex.splice(Math.floor(rnd() * ex.length), 1)[0];
      const [cx, cy] = this.cube.center(i, this.bob());
      this.bolts.push({ x1: k.x, y1: k.y, x2: cx, y2: cy, life: 0.25, color: '213,155,255' });
      this.hit(i, this.st.dmg * KIND_MULT.magier * 3 * k.weight, 'magier');
    }
  }

  // ---------------- Blöcke ----------------
  hit(i: number, dmg: number, src: string) {
    const c = this.cube;
    if (i < 0 || !c.isAlive(i)) return;
    if (c.ore[i] === 'core') dmg *= this.st.coreMult;
    c.hp[i] -= dmg;
    c.flash[i] = 1;
    if (c.hp[i] <= 0) this.breakBlock(i, src);
  }

  private breakBlock(i: number, _src: string) {
    const c = this.cube, st = this.st;
    const [x, y] = c.center(i, this.bob());
    const ore = c.ore[i];
    const special = c.special[i];
    c.kill(i);
    this.exposedCache = null;
    this.s.totals.blocks++;
    this.chips(x, y, ORE_COLOR[special || ore], 10);
    if (ore === 'core') { this.completeCube(x, y); return; }

    let value = c.value(i) * st.valueMult * st.oreMult;
    if (special === 'gold') { value *= 10; this.ring(x, y, '#ffe066', 10); this.float(x, y - 8, 'GOLD ×10', '#ffe066', 8); }
    if (special === 'shard') this.addShards(2, x, y);
    if (special === 'bomb') this.bombs.push({ i, t: 0.15 });
    this.spawnBall(x, y, value, ore);
    if (rnd() < st.extraBall) this.spawnBall(x, y, value, ore);
    if (rnd() < st.chainChance) {
      const nb = c.neighbors(i).filter(j => c.isAlive(j));
      if (nb.length) {
        const j = nb[Math.floor(rnd() * nb.length)];
        const [jx, jy] = c.center(j, this.bob());
        this.bolts.push({ x1: x, y1: y, x2: jx, y2: jy, life: 0.2, color: '255,224,102' });
        this.hit(j, this.st.dmg * 6, 'kette');
      }
    }
  }

  private explode(i: number) {
    const c = this.cube, n = c.n;
    const x0 = i % n, y0 = Math.floor(i / n);
    const [x, y] = c.center(i, this.bob());
    this.ring(x, y, '#ff9b3d', 22);
    this.chips(x, y, '#ffe066', 16);
    this.shake = Math.max(this.shake, 4);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x0 + dx, yy = y0 + dy;
        if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
        const j = yy * n + xx;
        if (c.isAlive(j) && c.ore[j] !== 'core') this.hit(j, this.st.dps * 1.5 + this.st.clickDmg, 'bomb');
      }
  }

  private completeCube(x: number, y: number) {
    const st = this.st;
    this.s.totals.cubes++;
    this.shake = 10;
    for (let n = 0; n < 4; n++) this.ring(x, y, ['#ffe066', '#ff8fd0', '#8fd3ff', '#ffffff'][n], 20 + n * 18);
    this.confetti(x, y, 90);
    const reward = valueBase(this.cube.index) * 10 * st.valueMult * st.oreMult;
    const wasCube = this.inCube;
    this.inCube = false;
    for (let n = 0; n < 20; n++) {
      const bx = BOARD_LEFT + 20 + rnd() * (BOARD_RIGHT - BOARD_LEFT - 40);
      this.spawnBall(bx, BOARD_TOP - 30 - rnd() * 60, reward, 'core', true);
    }
    this.inCube = wasCube;
    this.s.packs += 1;
    this.banner = { text: `Würfel ${this.cube.index + 1} geschafft!`, sub: '+1 Booster-Pack', life: 3 };
    this.cubeDoneT = 2;
    this.emit('pack');
    this.emit('cube');
  }

  // ---------------- Kugeln ----------------
  private spawnBall(x: number, y: number, value: number, ore: string, forceNew = false) {
    const st = this.st;
    this.s.totals.balls++;
    if (!forceNew && this.balls.length >= MAX_BALLS) {
      // zu viele Kugeln: Wert auf eine fallende Kugel draufpacken
      const b = this.balls[Math.floor(rnd() * this.balls.length)];
      b.value += value;
      return;
    }
    if (this.inCube) [x, y] = this.toScreen(x, y);
    let kind: Ball['kind'] = '';
    const r = rnd();
    if (r < st.goldBall) { kind = 'gold'; value *= 5; }
    else if (r < st.goldBall + st.bombBall) kind = 'bomb';
    else if (r < st.goldBall + st.bombBall + st.bounceBall) kind = 'bounce';
    this.balls.push({
      x: clamp(x, BOARD_LEFT + 6, BOARD_RIGHT - 6), y, vx: (rnd() - 0.5) * 110, vy: -50 - rnd() * 60,
      value, ore, kind, canSplit: true, goldHits: 0, bounced: false,
    });
  }

  private updateBalls(dt: number) {
    const st = this.st;
    const out: Ball[] = [];
    const add: Ball[] = [];
    for (const b of this.balls) {
      b.vy += 360 * dt;
      if (b.y > BOARD_TOP && st.magnet) b.vx += Math.sign(b.x - CUBE_CX) * 22 * st.magnet * dt;
      b.vx = clamp(b.vx, -170, 170);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < BOARD_LEFT + BALL_R) { b.x = BOARD_LEFT + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > BOARD_RIGHT - BALL_R) { b.x = BOARD_RIGHT - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y > PEG_Y0 - 10 && b.y < PEG_Y0 + PEG_ROWS * PEG_DY) {
        const r0 = Math.round((b.y - PEG_Y0) / PEG_DY);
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
              // unterschiedlich starker Abprall + seitlicher Schubs = mehr Zufall
              const e = 1.45 + rnd() * 0.45;
              b.vx -= e * vn * nx;
              b.vy -= e * vn * ny;
              b.vx += (rnd() - 0.5) * 110;
              p.lit = 1;
              if (p.type === 1 && b.goldHits < 3) {
                b.goldHits++;
                b.value *= 2;
                this.float(p.x, p.y - 6, '×2', '#ffe066', 6);
                this.chips(p.x, p.y, '#ffe066', 3);
              } else if (p.type === 2 && b.canSplit) {
                b.canSplit = false;
                add.push({ ...b, vx: -b.vx, canSplit: false });
                this.chips(p.x, p.y, '#6fe0ff', 4);
              }
            }
          }
        }
      }
      if (b.y >= BIN_TOP) {
        if (this.land(b)) continue;
      }
      out.push(b);
    }
    this.balls = out.concat(add);
  }

  /** Kugel landet im Fach. true = Kugel ist weg. */
  private land(b: Ball): boolean {
    const st = this.st;
    const bin = clamp(Math.floor((b.x - BOARD_LEFT) / BIN_W), 0, BIN_COUNT - 1);
    const binMult = (k: number) => BIN_BASE[k] * st.binMult * (k === 0 || k === BIN_COUNT - 1 ? st.edgeMult : 1);
    let mult = binMult(bin);
    if (b.kind === 'bomb') {
      mult = binMult(bin) + (bin > 0 ? binMult(bin - 1) : 0) + (bin < BIN_COUNT - 1 ? binMult(bin + 1) : 0);
      this.ring(b.x, BIN_TOP, '#ff9b3d', 14);
      for (const k of [bin - 1, bin + 1]) if (k >= 0 && k < BIN_COUNT) this.binFlash[k] = 1;
    }
    const gain = b.value * mult;
    this.binFlash[bin] = 1;
    this.addOre(gain, b.x, BIN_TOP - 2);
    const big = BIN_BASE[bin] >= 3;
    this.float(b.x, BIN_TOP - 8, '+' + fmt(gain), big ? '#ffe066' : mult >= 1 ? '#ffffff' : '#b4b1c6', big ? 9 : 7);
    if (SHARD_BINS.has(bin) && rnd() < 0.08) this.addShards(st.shardBin, b.x, BIN_TOP);
    if (BIN_BASE[bin] >= 8) { this.shake = Math.max(this.shake, 2.5); this.confetti(b.x, BIN_TOP, 18); }
    if (b.kind === 'bounce' && !b.bounced) {
      b.bounced = true;
      b.value *= 1.5;
      b.y = BIN_TOP - 4;
      b.vy = -330 - rnd() * 40;
      b.vx = (rnd() - 0.5) * 80;
      this.ring(b.x, BIN_TOP, '#7dff9a', 10);
      return false;
    }
    return true;
  }

  // ---------------- Währungen ----------------
  private addOre(v: number, x: number, y: number) {
    this.s.ore += v;
    this.s.totals.ore += v;
    this.rateAcc.ore += v;
    const flying = this.parts.filter(p => p.home).length;
    if (flying < 120) {
      this.parts.push({ x, y, vx: (rnd() - 0.5) * 60, vy: -40 - rnd() * 40, life: 1.2, max: 1.2, color: '', size: 1, grav: 0, home: HUD_ORE, sprite: 'stone' });
    }
  }

  addShards(n: number, x: number, y: number) {
    if (this.inCube) [x, y] = this.toScreen(x, y);
    this.s.shards += n;
    this.rateAcc.shards += n;
    for (let k = 0; k < Math.min(n, 6); k++) {
      this.parts.push({ x, y, vx: (rnd() - 0.5) * 80, vy: -60 - rnd() * 40, life: 1.3, max: 1.3, color: '', size: 1, grav: 0, home: HUD_SHARD, sprite: 'shard' });
    }
  }

  // ---------------- Klicken ----------------
  /** Klick auf den Würfel. Ohne auto sind x/y Bildschirm-Koordinaten. */
  click(x: number, y: number, auto = false) {
    if (this.cubeDoneT >= 0 || this.cube.appear < 1) return;
    if (!auto) {
      if (y > CUBE_AREA_BOTTOM) return;
      [x, y] = this.toWorld(x, y);
    }
    const prevCube = this.inCube;
    this.inCube = true;
    const c = this.cube;
    let i = c.indexAt(x, y - this.bob());
    if (i < 0 || !c.exposed[i]) {
      if (!auto && (x < c.left - 24 || x > c.left + c.n * BLOCK + 24 || y < c.top - 24 || y > c.top + c.n * BLOCK + 24)) { this.inCube = prevCube; return; }
      let bd = Infinity;
      i = -1;
      for (const j of this.exposed()) {
        const [cx, cy] = c.center(j, this.bob());
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < bd) { bd = d; i = j; }
      }
      if (i < 0) { this.inCube = prevCube; return; }
    }
    const st = this.st;
    const dmg = st.clickDmg + st.clickFromDps * st.dps;
    const [cx, cy] = c.center(i, this.bob());
    this.ring(cx, cy, auto ? '#8fd3ff' : '#ffffff', auto ? 7 : 11);
    this.chips(cx, cy, ORE_COLOR[c.special[i] || c.ore[i]], auto ? 4 : 8);
    this.float(cx, cy - 10, fmt(dmg), auto ? '#8fd3ff' : '#ffffff', auto ? 6 : 8);
    if (!auto) { this.shake = Math.max(this.shake, 1.5); this.s.totals.clicks++; }
    const splash = this.exposed().filter(j => j !== i).sort(() => rnd() - 0.5).slice(0, st.clickSplash);
    this.hit(i, dmg, 'click');
    for (const j of splash) this.hit(j, dmg * 0.5, 'click');
    this.inCube = prevCube;
  }

  // ---------------- Effekte ----------------
  private chips(x: number, y: number, color: string, n: number) {
    for (let k = 0; k < n && this.parts.length < MAX_PARTS; k++) {
      const a = rnd() * Math.PI * 2, sp = 30 + rnd() * 70;
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + rnd() * 0.4, max: 0.9, color, size: rnd() < 0.3 ? 2 : 1, grav: 220, cube: this.inCube });
    }
  }
  private confetti(x: number, y: number, n: number) {
    const cols = ['#ff8fd0', '#ffe066', '#8fd3ff', '#7dff9a', '#c77dff', '#ffffff'];
    for (let k = 0; k < n && this.parts.length < MAX_PARTS; k++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4, sp = 80 + rnd() * 160;
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1 + rnd(), max: 2, color: cols[k % cols.length], size: 2, grav: 160, cube: this.inCube });
    }
  }
  private ring(x: number, y: number, color: string, r: number) {
    this.parts.push({ x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, color, size: -r, grav: 0, cube: this.inCube });
  }
  private float(x: number, y: number, text: string, color: string, size: number) {
    if (this.floaters.length > 70) this.floaters.shift();
    this.floaters.push({ x: x + (rnd() - 0.5) * 6, y, text, color, life: 1, size, cube: this.inCube });
  }

  // ---------------- Hauptschleife ----------------
  update(dt: number) {
    this.time += dt;
    this.s.totals.playSec += dt;
    const c = this.cube;
    if (c.appear < 1) c.appear = Math.min(1, c.appear + dt / (1 + c.n / 12));
    const zt = this.fitZoom() * this.userZoom;
    this.zoom += (zt - this.zoom) * Math.min(1, dt * 6);
    for (let i = 0; i < c.flash.length; i++) if (c.flash[i] > 0) c.flash[i] = Math.max(0, c.flash[i] - dt * 6);

    if (this.cubeDoneT >= 0) {
      this.cubeDoneT -= dt;
      if (this.cubeDoneT < 0) {
        this.cube = this.makeCube(this.cube.index + 1);
        this.exposedCache = null;
        for (const k of this.krumel) k.target = -1;
      }
    }

    this.inCube = true;
    this.updateKrumel(dt);

    if (this.st.autoClicks > 0 && this.cubeDoneT < 0) {
      this.autoT += dt * this.st.autoClicks;
      while (this.autoT >= 1) {
        this.autoT -= 1;
        const ex = this.exposed();
        if (ex.length) {
          const [x, y] = this.cube.center(ex[Math.floor(rnd() * ex.length)], this.bob());
          this.click(x, y, true);
        }
      }
    }

    for (const b of this.bombs) b.t -= dt;
    const ready = this.bombs.filter(b => b.t <= 0);
    this.bombs = this.bombs.filter(b => b.t > 0);
    for (const b of ready) this.explode(b.i);
    this.inCube = false;

    this.updateBalls(dt);

    for (const p of this.parts) {
      p.life -= dt;
      if (p.home) {
        const t = 1 - p.life / p.max;
        if (t > 0.25) {
          const k = Math.min(1, dt * (4 + t * 14));
          p.x += (p.home.x - p.x) * k;
          p.y += (p.home.y - p.y) * k;
          if (Math.abs(p.home.x - p.x) < 3 && Math.abs(p.home.y - p.y) < 3) {
            p.life = 0;
            if (p.home === HUD_ORE) this.hudPulse.ore = 1; else this.hudPulse.shard = 1;
          }
        } else {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
        }
      } else {
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt * 0.9; f.y -= dt * 18; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter(b => b.life > 0);
    for (const p of this.pegs) if (p.lit > 0) p.lit = Math.max(0, p.lit - dt * 4);
    for (let i = 0; i < BIN_COUNT; i++) this.binFlash[i] = Math.max(0, this.binFlash[i] - dt * 3);
    this.shake = Math.max(0, this.shake - dt * 18);
    this.hudPulse.ore = Math.max(0, this.hudPulse.ore - dt * 4);
    this.hudPulse.shard = Math.max(0, this.hudPulse.shard - dt * 4);
    if (this.banner) { this.banner.life -= dt; if (this.banner.life <= 0) this.banner = null; }

    // Tempo messen (für Anzeige und Offline-Fortschritt)
    this.rateAcc.t += dt;
    if (this.rateAcc.t >= 1) {
      const k = 1 / 20;
      this.s.oreRate += (this.rateAcc.ore / this.rateAcc.t - this.s.oreRate) * k;
      this.s.shardRate += (this.rateAcc.shards / this.rateAcc.t - this.s.shardRate) * k;
      this.rateAcc = { ore: 0, shards: 0, t: 0 };
    }

    // Splitter werden automatisch zu Packs
    let cost = currentPackCost(this.s, this.st);
    while (this.s.shards >= cost) {
      this.s.shards -= cost;
      this.s.packs++;
      this.emit('pack');
      cost = currentPackCost(this.s, this.st);
    }
  }

  /** Fortschritt des nächsten Packs (0..1) und Kosten. */
  packProgress(): { have: number; cost: number } {
    return { have: this.s.shards, cost: currentPackCost(this.s, this.st) };
  }

  saveCube() {
    this.s.cube = this.cube.toSave();
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a1f45');
    g.addColorStop(0.55, '#1c1630');
    g.addColorStop(1, '#141024');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      const a = 0.25 + 0.25 * Math.sin(t * 1.5 + s.p);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }

    ctx.save();
    if (this.shake > 0) ctx.translate(Math.round((rnd() - 0.5) * this.shake), Math.round((rnd() - 0.5) * this.shake));

    // ---- Würfel-Ebene (mit Kamera-Zoom, oben abgeschnitten) ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, CUBE_AREA_BOTTOM);
    ctx.clip();
    ctx.translate(CUBE_CX, CUBE_CY);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-CUBE_CX, -CUBE_CY);
    this.renderCube(ctx);
    const ks = Math.max(1, Math.round(0.9 / this.zoom));
    for (const k of this.krumel) {
      const anim = k.mining ? 'mine' : k.target < 0 ? 'idle' : 'hop';
      const flip = k.mining ? k.tx > 0 : k.vx < 0;
      const by = k.mining ? -k.bite * 10 : 0;
      drawSprite(ctx, WORKERS[k.kind].sheet, anim, t + k.phase, k.x, k.y + by, { flip, scale: ks });
    }
    for (const b of this.bolts) {
      ctx.strokeStyle = `rgba(${b.color},${Math.min(1, b.life * 5)})`;
      ctx.lineWidth = (b.straight ? 3 : 1.5) / Math.min(1, this.zoom);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (!b.straight) ctx.lineTo((b.x1 + b.x2) / 2 + (rnd() - 0.5) * 12, (b.y1 + b.y2) / 2 + (rnd() - 0.5) * 12);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }
    this.renderParts(ctx, true);
    ctx.restore();

    this.renderBoard(ctx);
    this.renderParts(ctx, false);

    // fliegende Zahlen (immer in Bildschirmgröße)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const [fx, fy] = f.cube ? this.toScreen(f.x, f.y) : [f.x, f.y];
      if (f.cube && fy > CUBE_AREA_BOTTOM) continue;
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = `${f.size}px Silkscreen, monospace`;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#140f22';
      ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, fx, fy);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.banner) {
      const b = this.banner;
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life * 2, (3 - b.life) * 4));
      ctx.fillStyle = 'rgba(20,15,34,0.75)';
      ctx.fillRect(0, CUBE_CY - 28, W, 50);
      ctx.textAlign = 'center';
      ctx.font = '16px Silkscreen, monospace';
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#140f22';
      ctx.lineWidth = 3;
      const sc = 1 + Math.max(0, b.life - 2.6) * 1.5;
      ctx.save();
      ctx.translate(W / 2, CUBE_CY - 10);
      ctx.scale(sc, sc);
      ctx.strokeText(b.text, 0, 0);
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
      ctx.font = '8px Silkscreen, monospace';
      ctx.fillStyle = '#ff8fd0';
      ctx.fillText(b.sub, W / 2, CUBE_CY + 10);
      ctx.globalAlpha = 1;
    }
  }

  private renderParts(ctx: CanvasRenderingContext2D, cubeLayer: boolean) {
    for (const p of this.parts) {
      if (!!p.cube !== cubeLayer) continue;
      if (p.sprite) {
        drawSprite(ctx, 'ore', p.sprite, 0, p.x, p.y, { alpha: Math.min(1, p.life * 3) });
      } else if (p.size < 0) {
        const r = -p.size * (1 - p.life / p.max) + 2;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = p.life / p.max;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = Math.min(1, (p.life / p.max) * 2);
        ctx.fillStyle = p.color;
        const sz = cubeLayer ? p.size / Math.min(1, this.zoom) : p.size;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
        ctx.globalAlpha = 1;
      }
    }
  }

  private renderCube(ctx: CanvasRenderingContext2D) {
    const c = this.cube, t = this.time;
    const bob = this.bob();
    const size = c.n * BLOCK;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(CUBE_CX, CUBE_CY + size / 2 + 12, size / 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(0, bob);
    const [kx, ky] = c.center(c.core);
    if (c.isAlive(c.core)) {
      const glow = ctx.createRadialGradient(kx, ky, 2, kx, ky, 26 + Math.sin(t * 3) * 3);
      glow.addColorStop(0, 'rgba(255,120,120,0.55)');
      glow.addColorStop(1, 'rgba(255,120,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(kx - 32, ky - 32, 64, 64);
    }
    for (let i = 0; i < c.hp.length; i++) {
      if (!c.isAlive(i) || !c.built(i)) continue;
      const x = c.left + (i % c.n) * BLOCK + BLOCK / 2;
      const y = c.top + Math.floor(i / c.n) * BLOCK + BLOCK / 2;
      drawSprite(ctx, 'block', c.special[i] || c.ore[i], t, x, y);
      const f = c.hp[i] / c.maxHp[i];
      if (f < 0.75) drawSprite(ctx, 'block_crack', 'crack', 0, x, y, { frame: f < 0.25 ? 2 : f < 0.5 ? 1 : 0 });
      if (c.flash[i] > 0) {
        ctx.globalAlpha = c.flash[i] * 0.55;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
        ctx.globalAlpha = 1;
      }
      if (c.special[i] === 'gold' && Math.sin(t * 4 + i) > 0.95) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 3 + ((i * 5) % 7), y - 4, 1, 1);
      }
    }
    if (c.isAlive(c.core) && c.exposed[c.core]) {
      const f = c.hp[c.core] / c.maxHp[c.core];
      ctx.fillStyle = '#140f22';
      ctx.fillRect(kx - 14, ky - 14, 28, 4);
      ctx.fillStyle = '#ff5f6d';
      ctx.fillRect(kx - 13, ky - 13, Math.max(0, 26 * f), 2);
    }
    ctx.restore();
  }

  private renderBoard(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    ctx.fillStyle = 'rgba(10,8,20,0.35)';
    ctx.fillRect(BOARD_LEFT - 4, BOARD_TOP - 6, BOARD_RIGHT - BOARD_LEFT + 8, BIN_BOTTOM - BOARD_TOP + 10);
    ctx.fillStyle = '#3a2f55';
    ctx.fillRect(BOARD_LEFT - 4, BOARD_TOP - 6, BOARD_RIGHT - BOARD_LEFT + 8, 1);
    for (const p of this.pegs) {
      const anim = p.type === 1 ? 'gold' : p.type === 2 ? 'split' : p.lit > 0.3 ? 'lit' : 'normal';
      drawSprite(ctx, 'peg', anim, t, p.x, p.y);
      if (p.type && Math.sin(t * 3 + p.x) > 0.9) {
        ctx.fillStyle = p.type === 1 ? '#fff3a6' : '#bdf3ff';
        ctx.fillRect(Math.round(p.x) + 2, Math.round(p.y) - 4, 1, 1);
      }
    }
    // Fächer
    const st = this.st;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < BIN_COUNT; k++) {
      const x0 = BOARD_LEFT + k * BIN_W;
      const m = BIN_BASE[k] * st.binMult * (k === 0 || k === BIN_COUNT - 1 ? st.edgeMult : 1);
      const hot = BIN_BASE[k] >= 3;
      const base = hot ? '#5a3a7a' : BIN_BASE[k] >= 1 ? '#3a2f55' : '#2a2340';
      ctx.fillStyle = base;
      ctx.fillRect(Math.round(x0) + 1, BIN_TOP, Math.round(BIN_W) - 2, BIN_BOTTOM - BIN_TOP);
      if (this.binFlash[k] > 0) {
        ctx.globalAlpha = this.binFlash[k] * 0.7;
        ctx.fillStyle = hot ? '#ffe066' : '#ffffff';
        ctx.fillRect(Math.round(x0) + 1, BIN_TOP, Math.round(BIN_W) - 2, BIN_BOTTOM - BIN_TOP);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#6a5a8f';
      ctx.fillRect(Math.round(x0), BIN_TOP - 6, 1, BIN_BOTTOM - BIN_TOP + 6);
      ctx.font = '7px Silkscreen, monospace';
      ctx.fillStyle = hot ? '#ffe066' : m >= 1 ? '#ffffff' : '#a99cc8';
      ctx.fillText('×' + fmt(m), x0 + BIN_W / 2, BIN_TOP + (SHARD_BINS.has(k) ? 8 : 13));
      if (SHARD_BINS.has(k)) drawSprite(ctx, 'ore', 'shard', t, x0 + BIN_W / 2, BIN_TOP + 19);
    }
    ctx.fillStyle = '#6a5a8f';
    ctx.fillRect(BOARD_RIGHT, BIN_TOP - 6, 1, BIN_BOTTOM - BIN_TOP + 6);
    // Kugeln
    for (const b of this.balls) {
      const anim = b.kind || b.ore;
      drawSprite(ctx, 'ball', anim, t, b.x, b.y);
    }
  }
}
