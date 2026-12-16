// Runde 13 (nur Optik): mehr Leben an Tiergarten, Ruhmeshalle und Friedhof.
// Besucher-Krümel kommen vorbei (schauen Tiere an, legen Blumen an Statuen und Gräber), Tauben auf dem Dach der Halle,
// Hausmeister am Morgen, Schmetterlinge am Tag, Glühwürmchen und Nebel in der Nacht, Kerzen auf den Gräbern,
// Tierpfleger mit Heu. Alles nur Optik: kein Einfluss auf Erz, Zeit oder den Bot (läuft ohne Grafik gar nicht).
// Kein Blinken: Licht wird nur langsam heller und dunkler.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { workerSheet } from '../data/cards';
import { glow, glowPx } from './glow';
import { daylight, dayPhase } from './sky';
import type { Game } from './game';
import type { EnvProp } from './village';
import { GROUND_Y } from './field';
import { WILD_NAME } from './wildpets';

const rnd = Math.random;
export type PlaceKind = 'tiergarten' | 'ruhmeshalle' | 'friedhof';
const KINDS: PlaceKind[] = ['tiergarten', 'ruhmeshalle', 'friedhof'];

/** Wie viele Besucher höchstens gleichzeitig, und alle wie viele Sekunden (ungefähr) einer kommt. */
export const VISIT: Record<PlaceKind, { max: number; every: number }> = {
  tiergarten: { max: 4, every: 10 },
  ruhmeshalle: { max: 3, every: 18 },
  friedhof: { max: 1, every: 40 },
};
/** Abgelegte Blumen: so viele je Ort, so lange (s) bleiben sie frisch, dann welken sie langsam. */
export const FLOWER_MAX = 8;
export const FLOWER_LIFE = 420;
const FLOWER_COLS = ['#ff8ad8', '#ffd166', '#ffffff', '#9ad7ff', '#ff7a7a', '#c8a0ff'];
const WALK = 11;

interface Visitor {
  place: PlaceKind; sheet: string; tint?: string; scale: number;
  /** relativ zur Mitte des Ortes */
  x: number; tx: number; exit: number;
  st: 'in' | 'stay' | 'out'; stay: number; act: string; dir: number; a: number; seed: number;
  /** legt am Ziel eine Blume ab */
  gift: boolean; gave: boolean; heart: number;
  /** Blickrichtung am Ziel (zum Tier, zur Statue, zum Grab) */
  face: number;
}
interface Flower { x: number; col: string; age: number }
interface Pop { x: number; y: number; life: number; kind: 'heart' | 'dust' | 'note' }

/** Ganzzahliger Hash 0..1 (fest je Zahl). */
export function hash01(n: number): number {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Tauben auf dem Dach: Jede Taube sitzt die meiste Zeit oben und fliegt ab und zu für ein paar Sekunden zum Picken
 * nach unten. Rein aus der Zeit berechnet (kein Zustand). Gibt Phase und Fortschritt zurück.
 */
export function doveState(t: number, i: number): { ph: 'roof' | 'down' | 'ground' | 'up'; u: number } {
  const cycle = 55 + i * 17, off = i * 23.7;
  const u = (((t + off) % cycle) + cycle) % cycle;
  const rest = cycle - 14;
  if (u < rest) return { ph: 'roof', u: u / rest };
  const v = u - rest;
  if (v < 2) return { ph: 'down', u: v / 2 };
  if (v < 12) return { ph: 'ground', u: (v - 2) / 10 };
  return { ph: 'up', u: (v - 12) / 2 };
}

/**
 * Tierpfleger-Runde zwischen Heu und Krippe (aus der Zeit berechnet): Ort 0..1 (0 = Heu, 1 = Krippe),
 * trägt er gerade Heu, und steht er still?
 */
export function keeperPos(t: number): { f: number; carry: boolean; still: boolean; dir: number } {
  const u = ((t % 18) + 18) % 18;
  if (u < 5) return { f: u / 5, carry: true, still: false, dir: 1 };
  if (u < 9) return { f: 1, carry: false, still: true, dir: 1 };
  if (u < 14) return { f: 1 - (u - 9) / 5, carry: false, still: false, dir: -1 };
  return { f: 0, carry: false, still: true, dir: -1 };
}

export class PlaceLife {
  private visitors: Visitor[] = [];
  private timers: Record<PlaceKind, number> = { tiergarten: 4, ruhmeshalle: 6, friedhof: 15 };
  private flowers: Record<PlaceKind, Flower[]> = { tiergarten: [], ruhmeshalle: [], friedhof: [] };
  private pops: (Pop & { place: PlaceKind })[] = [];

  constructor(private g: Game) {}

  /** 0 = Tag, 1 = tiefe Nacht */
  night(): number { return 1 - daylight(dayPhase(this.g.time)); }

  private prop(kind: PlaceKind): EnvProp | undefined { return this.g.village.props.find(p => p.kind === kind); }

  update(dt: number) {
    const g = this.g;
    if (g.headless) return;
    const night = this.night();
    for (const kind of KINDS) {
      const p = this.prop(kind);
      if (!p || !this.open(kind)) { this.visitors = this.visitors.filter(v => v.place !== kind); continue; }
      // nachts kommen kaum Besucher (auf den Friedhof gar keine)
      const rate = kind === 'friedhof' ? (night > 0.6 ? 0 : 1) : night > 0.6 ? 0.15 : 1 - night * 0.6;
      this.timers[kind] -= dt * rate;
      if (this.timers[kind] <= 0) {
        this.timers[kind] = VISIT[kind].every * (0.6 + rnd() * 0.8);
        if (this.visitors.filter(v => v.place === kind).length < VISIT[kind].max) this.spawn(kind, p);
      }
      for (const f of this.flowers[kind]) f.age += dt;
      if (this.flowers[kind].some(f => f.age > FLOWER_LIFE + 60)) this.flowers[kind] = this.flowers[kind].filter(f => f.age <= FLOWER_LIFE + 60);
    }
    for (const v of this.visitors) this.step(v, dt);
    this.visitors = this.visitors.filter(v => !(v.st === 'out' && v.a <= 0));
    for (const q of this.pops) { q.life -= dt; q.y -= (q.kind === 'dust' ? 3 : 9) * dt; }
    if (this.pops.length) this.pops = this.pops.filter(q => q.life > 0);
  }

  /** Ort hat schon etwas zum Anschauen? */
  private open(kind: PlaceKind): boolean {
    const s = this.g.s;
    if (kind === 'tiergarten') return this.g.zoo.petSpots().length > 0;
    if (kind === 'ruhmeshalle') return !!s.fame && Object.keys(s.fame).length > 0;
    return true;
  }

  /** Breite (halb) des Ortes, für Ein- und Ausgang. */
  private half(kind: PlaceKind, p: EnvProp): number { return kind === 'tiergarten' ? 64 : kind === 'friedhof' ? 32 : p.w / 2; }

  /** Ziele, an denen Besucher stehen bleiben (relativ zur Mitte), mit Lieblings-Tätigkeit. */
  private spots(kind: PlaceKind): { x: number; obj: number; act: string; gift: boolean }[] {
    const g = this.g;
    if (kind === 'tiergarten') {
      const out = g.zoo.petSpots().map(q => ({ x: q.x + (rnd() < 0.5 ? -7 : 7), obj: q.x, act: rnd() < 0.5 ? 'wave' : 'cheer', gift: false }));
      out.push({ x: 64 - 30, obj: 64 - 20, act: 'look', gift: false }, { x: -64 + 26, obj: -64 + 34, act: 'snack', gift: false });
      return out;
    }
    if (kind === 'ruhmeshalle') {
      const hp = g.village.hallInfo();
      const out = hp.statues.map(sx => ({ x: hp.off + sx + (rnd() < 0.5 ? -8 : 8), obj: hp.off + sx, act: 'look', gift: true }));
      out.push({ x: hp.off + (rnd() - 0.5) * 10, obj: hp.off, act: 'cheer', gift: false });
      return out;
    }
    const out = [-22, 29].map(x => ({ x: x - 7, obj: x, act: 'look', gift: true }));
    for (const [dx] of g.monsters.graveSpots()) out.push({ x: dx - 7, obj: dx, act: 'look', gift: true });
    return out;
  }

  private spawn(kind: PlaceKind, p: EnvProp) {
    const g = this.g;
    const alive = g.krumel.filter(k => k.mode !== 'dead');
    if (!alive.length) return;
    const k = alive[Math.floor(rnd() * alive.length)];
    const ws = workerSheet(k.kind, hasSheet);
    if (!hasSheet(ws.sheet)) return;
    const spots = this.spots(kind);
    if (!spots.length) return;
    const sp = spots[Math.floor(rnd() * spots.length)];
    const side = rnd() < 0.5 ? -1 : 1, edge = this.half(kind, p) + 6;
    const small = kind !== 'friedhof' && rnd() < 0.3;
    this.visitors.push({
      place: kind, sheet: ws.sheet, tint: ws.tint, scale: (small ? 0.7 : 0.85) * (ws.scale || 1),
      x: side * edge, tx: sp.x, exit: (rnd() < 0.6 ? side : -side) * edge,
      st: 'in', stay: 5 + rnd() * 6, act: small && sp.act === 'look' ? 'hop' : sp.act, dir: -side, a: 0, seed: rnd() * 10,
      gift: sp.gift && rnd() < 0.7, gave: false, heart: 0, face: Math.sign(sp.obj - sp.x) || 1,
    });
  }

  private step(v: Visitor, dt: number) {
    if (v.st === 'stay') {
      v.stay -= dt;
      v.heart -= dt;
      if (v.gift && !v.gave && v.stay < 3) { v.gave = true; this.addFlower(v.place, v.x + v.dir * 4); }
      if (v.place === 'tiergarten' && v.heart <= 0 && (v.act === 'wave' || v.act === 'cheer')) {
        v.heart = 2.5 + rnd() * 2;
        this.pops.push({ place: v.place, x: v.x, y: -14 * v.scale - 3, life: 1.3, kind: 'heart' });
      }
      if (v.stay <= 0) { v.st = 'out'; v.tx = v.exit; }
      return;
    }
    v.a = v.st === 'in' ? Math.min(1, v.a + dt * 1.6) : v.a;
    const d = v.tx - v.x;
    if (Math.abs(d) < 0.6) {
      if (v.st === 'in') { v.st = 'stay'; v.dir = v.face; return; }
      v.a = Math.max(0, v.a - dt * 1.6);
      return;
    }
    v.dir = Math.sign(d);
    v.x += v.dir * Math.min(Math.abs(d), dt * WALK * (v.scale < 0.8 ? 1.2 : 1));
    // kurz vor dem Ausgang verblassen
    if (v.st === 'out' && Math.abs(d) < 8) v.a = Math.max(0, v.a - dt * 1.6);
  }

  private addFlower(kind: PlaceKind, x: number) {
    const list = this.flowers[kind];
    list.push({ x: Math.round(x), col: FLOWER_COLS[Math.floor(rnd() * FLOWER_COLS.length)], age: 0 });
    if (list.length > FLOWER_MAX) list.shift();
  }

  // ---------------- Zeichnen (ctx steht auf Bodenhöhe, x = Mitte des Ortes) ----------------
  private r(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  private drawVisitors(ctx: CanvasRenderingContext2D, kind: PlaceKind, x: number) {
    const t = this.g.time;
    for (const v of this.visitors) {
      if (v.place !== kind || v.a <= 0) continue;
      const moving = v.st !== 'stay';
      let anim = moving ? 'walk' : v.gift && !v.gave && v.stay < 4.2 ? 'place' : v.act;
      if (!hasAnim(v.sheet, anim)) anim = moving ? 'walk' : 'idle';
      const vx = x + v.x;
      ctx.globalAlpha = 0.25 * v.a;
      this.r(ctx, vx - 3 * v.scale, -1, Math.round(6 * v.scale), 1, '#120a20');
      ctx.globalAlpha = 1;
      drawSprite(ctx, v.sheet, anim, t + v.seed, vx, -8 * v.scale, { flip: v.dir < 0, scale: v.scale, alpha: v.a, tint: v.tint, smooth: true });
      // Blume in der Hand, bis sie abgelegt ist
      if (v.gift && !v.gave) {
        const hx = vx + v.dir * 4 * v.scale, hy = -7 * v.scale;
        ctx.globalAlpha = v.a;
        this.r(ctx, hx, hy, 1, 3, '#5ab06a');
        this.r(ctx, hx - 1, hy - 1, 3, 1, '#ff8ad8'); this.r(ctx, hx, hy - 2, 1, 1, '#ffd166');
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawFlowers(ctx: CanvasRenderingContext2D, kind: PlaceKind, x: number) {
    for (const f of this.flowers[kind]) {
      const wilt = Math.max(0, Math.min(1, (f.age - FLOWER_LIFE) / 60));
      ctx.globalAlpha = 1 - wilt * 0.9;
      const fx = x + f.x;
      this.r(ctx, fx, -3, 1, 3, wilt > 0.4 ? '#7a8a4a' : '#4a9a5a');
      this.r(ctx, fx - 1, -4 + (wilt > 0.5 ? 1 : 0), 3, 1, f.col);
      this.r(ctx, fx, -5 + (wilt > 0.5 ? 1 : 0), 1, 1, f.col);
      this.r(ctx, fx + 1, -2, 2, 1, '#3e7a4a');
    }
    ctx.globalAlpha = 1;
  }

  private drawPops(ctx: CanvasRenderingContext2D, kind: PlaceKind, x: number) {
    for (const q of this.pops) {
      if (q.place !== kind) continue;
      ctx.globalAlpha = Math.min(1, q.life * 1.5);
      const px = x + q.x, py = q.y;
      if (q.kind === 'heart') {
        this.r(ctx, px - 2, py - 1, 2, 2, '#ff7ab0'); this.r(ctx, px, py - 1, 2, 2, '#ff7ab0'); this.r(ctx, px - 1, py + 1, 2, 1, '#ff7ab0');
      } else if (q.kind === 'note') {
        ctx.fillStyle = '#9af07a'; ctx.font = '6px Silkscreen, monospace'; ctx.fillText('♪', Math.round(px), Math.round(py));
      } else this.r(ctx, px, py, 1, 1, '#d8c8b0');
    }
    ctx.globalAlpha = 1;
  }

  /** Schmetterlinge (Tag): fliegen in sanften Bögen über dem Ort. */
  private butterflies(ctx: CanvasRenderingContext2D, x: number, half: number, n: number, seed: number) {
    const day = 1 - this.night();
    if (day < 0.2) return;
    const t = this.g.time;
    ctx.globalAlpha = Math.min(1, (day - 0.2) * 2);
    for (let i = 0; i < n; i++) {
      const s = seed + i * 7.3, sp = 0.18 + hash01(s) * 0.12;
      const bx = x + Math.sin(t * sp + s) * (half - 8) + Math.sin(t * sp * 3.1 + s * 2) * 6;
      const by = -12 - Math.abs(Math.sin(t * sp * 2.3 + s)) * 14 + Math.sin(t * 5 + s) * 1.2;
      const col = ['#ffd166', '#ff9ad0', '#9ad7ff', '#ffffff'][i % 4];
      const up = Math.floor(t * 9 + s * 3) % 2 === 0;
      this.r(ctx, bx, by, 1, 2, '#2a2040');
      if (up) { this.r(ctx, bx - 2, by - 1, 2, 2, col); this.r(ctx, bx + 1, by - 1, 2, 2, col); }
      else { this.r(ctx, bx - 1, by, 1, 2, col); this.r(ctx, bx + 1, by, 1, 2, col); }
    }
    ctx.globalAlpha = 1;
  }

  /** Glühwürmchen (Nacht): schweben langsam, werden sanft heller und dunkler (kein Blinken). */
  private fireflies(ctx: CanvasRenderingContext2D, x: number, half: number, n: number, seed: number, hi = 26) {
    const night = this.night();
    if (night < 0.35) return;
    const t = this.g.time, k = Math.min(1, (night - 0.35) * 2.5);
    for (let i = 0; i < n; i++) {
      const s = seed + i * 3.7;
      const fx = x + Math.sin(t * 0.21 + s) * (half - 4) + Math.sin(t * 0.7 + s * 2) * 4;
      const fy = -8 - (0.5 + 0.5 * Math.sin(t * 0.33 + s * 1.7)) * hi;
      const a = k * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.9 + s * 5)));
      glowPx(ctx, fx + 0.5, fy + 0.5, 11, 'moss', a);
      glow(ctx, fx + 0.5, fy + 0.5, 4, '230,255,170', 0.6 * a, 'soft');
      ctx.globalAlpha = a;
      this.r(ctx, fx, fy, 1, 1, '#f4ffc0');
      ctx.globalAlpha = a * 0.5;
      this.r(ctx, fx - 1, fy, 1, 1, '#c8ff8a'); this.r(ctx, fx + 1, fy, 1, 1, '#c8ff8a');
      ctx.globalAlpha = 1;
    }
  }

  /** Wiesenblumen und Gras vorne (feste Plätze, wiegen leicht im Wind). */
  private meadow(ctx: CanvasRenderingContext2D, x: number, half: number, seed: number, skip: (rx: number) => boolean, shrooms = false) {
    const t = this.g.time;
    for (let rx = -half + 3; rx < half - 2; rx += 5) {
      const h = hash01(seed + rx * 1.31);
      if (h < 0.35 || skip(rx)) continue;
      const fx = x + rx + Math.round(h * 3);
      const sw = Math.round(Math.sin(t * 1.1 + rx * 0.4) * 0.6);
      if (shrooms && h > 0.88) {
        this.r(ctx, fx, -2, 1, 2, '#e8e0d0'); this.r(ctx, fx - 1, -3, 3, 1, h > 0.94 ? '#d85a6a' : '#b8a0e0');
        continue;
      }
      this.r(ctx, fx, -3, 1, 3, '#4a9a5a');
      this.r(ctx, fx + 1, -2, 1, 2, '#3e7a4a');
      if (h > 0.6) {
        const col = FLOWER_COLS[Math.floor(h * 97) % FLOWER_COLS.length];
        this.r(ctx, fx - 1 + sw, -5, 3, 1, col); this.r(ctx, fx + sw, -6, 1, 1, col); this.r(ctx, fx + sw, -5, 1, 1, '#fff3c8');
      } else this.r(ctx, fx + sw, -4, 1, 1, '#6ac07a');
    }
  }

  // ---------------- Tiergarten ----------------
  /** Hinter den Tieren: Tierpfleger mit Heu, Wellen im Teich. */
  zooBack(ctx: CanvasRenderingContext2D, x: number) {
    const g = this.g, t = g.time, half = 64;
    // Wellen im Teich (Ringe wachsen langsam und werden durchsichtig)
    const px = x + half - 20;
    for (let i = 0; i < 2; i++) {
      const u = ((t * 0.28 + i * 0.5) % 1);
      const w = Math.round(2 + u * 9);
      ctx.globalAlpha = 0.55 * (1 - u);
      this.r(ctx, px - w + 2, -4, 1, 1, '#d8f0ff'); this.r(ctx, px + w + 2, -4, 1, 1, '#d8f0ff');
      this.r(ctx, px - w + 3, -5, w * 2 - 1, 1, '#9ad7ff');
    }
    ctx.globalAlpha = 1;
    // Tierpfleger (mit dem Upgrade): trägt Heu vom Heuhaufen zur Krippe
    if ((g.s.upgrades.tierpfleger || 0) > 0 && this.night() < 0.7) {
      const kp = keeperPos(t);
      const kx = x - half + 14 + kp.f * 20;
      const anim = kp.still ? 'idle_b' : 'walk_b';
      if (hasAnim('villager', anim)) drawSprite(ctx, 'villager', anim, t, kx, -6, { flip: kp.dir < 0, smooth: true });
      else this.r(ctx, kx - 2, -9, 4, 9, '#8a6a4a');
      if (kp.carry) { this.r(ctx, kx - 2, -14, 5, 2, '#e8c860'); this.r(ctx, kx - 1, -15, 3, 1, '#ffe08a'); }
      if (kp.still && kp.f === 1 && Math.sin(t * 6) > 0.95 && this.pops.length < 30) this.pops.push({ place: 'tiergarten', x: kx - x + 3, y: -10, life: 0.8, kind: 'dust' });
    }
  }

  /** Vor den Tieren: Besucher, Blumen, Schmetterlinge, Glühwürmchen, Herzen. */
  zooFront(ctx: CanvasRenderingContext2D, x: number) {
    this.drawVisitors(ctx, 'tiergarten', x);
    this.meadow(ctx, x, 64, 11, rx => rx > 30 || (rx > -58 && rx < -18));
    this.butterflies(ctx, x, 64, 3, 1.7);
    this.fireflies(ctx, x, 64, 6, 4.1);
    this.drawPops(ctx, 'tiergarten', x);
  }

  // ---------------- Ruhmeshalle ----------------
  /** Vor der Halle: Laternen, Fensterlicht, Blumen, Tauben, Hausmeister, Lichtstaub, Besucher. */
  hallFront(ctx: CanvasRenderingContext2D, p: EnvProp, hx: number, stage: number, statues: number[]) {
    const g = this.g, t = g.time, night = this.night();
    const lit = Math.max(0, Math.min(1, (night - 0.25) * 2));
    // warmes Licht aus Tür und Fenstern (ruhig, ohne Flackern)
    if (lit > 0) {
      glowPx(ctx, hx, -12, 16, 'warm', 0.4 * lit);
      if (stage >= 1) glowPx(ctx, hx - 37, -15, 11, 'warm', 0.3 * lit);
      if (stage >= 2) glowPx(ctx, hx + 37, -15, 11, 'warm', 0.3 * lit);
    }
    // zwei kleine Laternen an der Treppe
    for (const side of [-1, 1]) {
      const lx = Math.round(hx + side * 21);
      this.r(ctx, lx, -9, 1, 9, '#3a3050');
      this.r(ctx, lx - 1, -12, 3, 3, '#2a2240');
      this.r(ctx, lx, -11, 1, 1, lit > 0 ? '#ffe08a' : '#8a7a5a');
      this.r(ctx, lx - 1, -13, 3, 1, '#5a4a6a');
      if (lit > 0) glowPx(ctx, lx + 0.5, -10, 9, 'warm', 0.55 * lit);
    }
    // Blumen an den Statuen und auf der Treppe
    this.drawFlowers(ctx, 'ruhmeshalle', p.x);
    // Lichtstaub vor dem Eingang (Tag), sehr leise
    const day = 1 - night;
    if (day > 0.3) for (let i = 0; i < 5; i++) {
      const u = ((t * 0.05 + i * 0.2) % 1);
      ctx.globalAlpha = 0.5 * Math.sin(u * Math.PI) * day;
      this.r(ctx, hx - 8 + hash01(i + 3) * 16 + Math.sin(t * 0.6 + i) * 2, -4 - u * 22, 1, 1, '#fff3c8');
    }
    ctx.globalAlpha = 1;
    // Hausmeister fegt am Morgen die Treppe
    const ph = dayPhase(t);
    if (ph > 0.43 && ph < 0.6) {
      const a = Math.min(1, (ph - 0.43) / 0.02, (0.6 - ph) / 0.02);
      const sw = Math.sin(t * 0.35);
      const kx = hx + sw * 14, dir = Math.cos(t * 0.35) >= 0 ? 1 : -1;
      if (hasAnim('krumel', 'walk')) drawSprite(ctx, 'krumel', 'walk', t, kx, -7, { flip: dir < 0, alpha: a, scale: 0.85, smooth: true });
      ctx.globalAlpha = a;
      // Besen schräg nach hinten unten
      const bx = kx - dir * 4;
      this.r(ctx, bx, -8, 1, 1, '#8a5a3a'); this.r(ctx, bx - dir, -6, 1, 2, '#8a5a3a');
      this.r(ctx, bx - dir * 3, -2, 3, 2, '#e8c860');
      ctx.globalAlpha = 1;
      if (Math.sin(t * 7) > 0.92 && this.pops.length < 30) this.pops.push({ place: 'ruhmeshalle', x: bx - dir * 3 - p.x, y: -2, life: 0.7, kind: 'dust' });
    }
    this.drawVisitors(ctx, 'ruhmeshalle', p.x);
    // Tauben
    this.doves(ctx, hx, stage);
    // Gold-Statue: sanfter Glanz statt Aufblitzen
    if (statues.length) {
      const sx = hx + statues[0];
      const sh = Math.pow(Math.max(0, Math.sin(t * 0.9)), 6);
      if (sh > 0.02) { glow(ctx, sx + 2, -15, 5, '255,240,180', 0.6 * sh, 'soft'); ctx.globalAlpha = sh; this.r(ctx, sx + 2, -16, 1, 1, '#ffffff'); ctx.globalAlpha = 1; }
    }
    this.drawPops(ctx, 'ruhmeshalle', p.x);
  }

  private doves(ctx: CanvasRenderingContext2D, hx: number, stage: number) {
    const t = this.g.time, night = this.night();
    // Sitzplätze auf den Dächern (relativ zur Hallen-Mitte)
    const roof: [number, number][] = [[-9, -33], [8, -33]];
    if (stage >= 1) roof.push([-44, -27]);
    if (stage >= 2) roof.push([42, -27]);
    for (let i = 0; i < roof.length; i++) {
      const [rx, ry] = roof[i];
      // nachts bleiben alle oben und schlafen
      const ds = night > 0.6 ? { ph: 'roof' as const, u: 0 } : doveState(t, i);
      const gx = (hash01(i * 5 + 1) - 0.5) * 36, gy = 0;
      let x = hx + rx, y = ry, fly = false, dir = i % 2 ? -1 : 1, peck = false;
      if (ds.ph === 'down' || ds.ph === 'up') {
        const u = ds.ph === 'down' ? ds.u : 1 - ds.u;
        const e = u * u * (3 - 2 * u);
        x = hx + rx + (gx - rx) * e; y = ry + (gy - ry) * e - Math.sin(u * Math.PI) * 8; fly = true;
        dir = Math.sign(gx - rx) * (ds.ph === 'down' ? 1 : -1) || 1;
      } else if (ds.ph === 'ground') {
        x = hx + gx + Math.sin(ds.u * Math.PI * 2) * 4; y = gy; dir = Math.cos(ds.u * Math.PI * 2) >= 0 ? 1 : -1;
        peck = Math.sin(t * 5 + i) > 0.4;
      } else peck = night < 0.6 && Math.sin(t * 0.7 + i * 2) > 0.93;
      // Runde 19: Tauben streicheln (hüpfen vor Freude)
      const key = 'taube:' + i, pets = this.g.pets;
      this.dove(ctx, x + pets.wiggle(key), y - pets.lift(key), dir, fly, peck, night > 0.6, t + i);
      pets.add({ key, x, y: GROUND_Y + y, w: 8, h: 8, name: WILD_NAME.taube });
    }
  }

  /** Taube, (x, y) = Füße. */
  private dove(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, fly: boolean, peck: boolean, sleep: boolean, t: number) {
    const X = Math.round(x), Y = Math.round(y), d = dir < 0 ? -1 : 1;
    const body = '#e8e4f4', shade = '#a8a0c0';
    this.r(ctx, X - 2, Y - 3, 4, 2, body);           // Körper
    this.r(ctx, X - 2 - d, Y - 2, 1, 1, shade);       // Schwanz
    if (sleep) { this.r(ctx, X - 1, Y - 4, 3, 1, body); this.r(ctx, X - 2, Y - 3, 4, 1, shade); return; }
    const hx = peck ? X + d * 2 : X + d * 1, hy = peck ? Y - 2 : Y - 5;
    this.r(ctx, hx, hy, 2, 2, body);                  // Kopf
    this.r(ctx, hx + (d > 0 ? 1 : 0), hy, 1, 1, '#3a3060');
    this.r(ctx, hx + (d > 0 ? 2 : -1), hy + 1, 1, 1, '#ffb070'); // Schnabel
    if (fly) {
      const up = Math.floor(t * 10) % 2 === 0;
      if (up) { this.r(ctx, X - 1, Y - 6, 3, 2, shade); }
      else { this.r(ctx, X - 3, Y - 2, 2, 1, shade); this.r(ctx, X + 2, Y - 2, 2, 1, shade); }
    } else {
      this.r(ctx, X - 1, Y - 3, 2, 1, shade);
      this.r(ctx, X - 1, Y - 1, 1, 1, '#ff9a7a'); this.r(ctx, X + 1, Y - 1, 1, 1, '#ff9a7a');
    }
  }

  // ---------------- Friedhof ----------------
  /** Vor dem Friedhof: Kerzen, Blumen, Wiese, Besucher, Nebel, Glühwürmchen und freundliche Geistchen. */
  graveFront(ctx: CanvasRenderingContext2D, x: number) {
    const g = this.g, t = g.time, night = this.night(), half = 32;
    const lit = Math.max(0.15, Math.min(1, (night - 0.2) * 2));
    this.meadow(ctx, x, half, 23, rx => Math.abs(rx - 6) < 6, true);
    // Kerzen im Glas neben den alten Steinen und frischen Gräbern
    const spots: number[] = [-22 + 5, 29 - 5, ...g.monsters.graveSpots().map(([dx]) => dx + 4)];
    spots.forEach((cx, i) => {
      const X = Math.round(x + cx);
      this.r(ctx, X - 1, -3, 3, 3, '#8a7aa8'); this.r(ctx, X, -3, 1, 3, '#c8c0dc');
      const fl = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.1);
      this.r(ctx, X, -4 - (fl > 0.6 ? 1 : 0), 1, 1 + (fl > 0.6 ? 1 : 0), '#ffd27a');
      glowPx(ctx, X + 0.5, -4, 7 + fl, 'warm', 0.45 * lit);
    });
    this.drawFlowers(ctx, 'friedhof', x);
    this.drawVisitors(ctx, 'friedhof', x);
    // Bodennebel (Nacht): breite, ganz durchsichtige Schwaden, ziehen langsam
    if (night > 0.4) {
      const k = Math.min(1, (night - 0.4) * 2);
      for (let i = 0; i < 4; i++) {
        const u = ((t * 0.012 + i * 0.27) % 1);
        const fx = x - half - 10 + u * (2 * half + 20), w = 18 + i * 4;
        const a = k * 0.2 * Math.sin(u * Math.PI);
        ctx.globalAlpha = a; this.r(ctx, fx - w / 2, -3, w, 3, '#d8d0f0');
        ctx.globalAlpha = a * 0.6; this.r(ctx, fx - w / 3, -5, (w * 2) / 3, 2, '#d8d0f0');
      }
      ctx.globalAlpha = 1;
    }
    this.fireflies(ctx, x, half, 4, 9.3, 20);
    // freundliche Geistchen der zurückgekehrten Krümel kreisen nachts um die Weide
    const back = g.s.monster?.revived || 0;
    if (night > 0.55 && back > 0) {
      const k = Math.min(1, (night - 0.55) * 3);
      for (let i = 0; i < Math.min(2, back); i++) {
        const a = t * 0.25 + i * Math.PI;
        g.monsters.drawGhost(ctx, x - 20 + Math.cos(a) * 9, -24 + Math.sin(a * 2) * 3, 0.35 * k, t + i);
      }
    }
  }
}
