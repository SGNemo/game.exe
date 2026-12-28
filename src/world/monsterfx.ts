// Runde 40: Kampf-Optik für Monster und Bosse (nur Optik, nur mit Grafik).
// Spuren (Glibber, Glut), Schwert-Hiebe, Treffer-Funken, Steinchen im Bogen, Stampf-Warnkreis,
// Risse beim Boss-Vorzeichen und Staub beim Sturm-Lauf. Alles in klaren Pixeln, ohne Weiß-Blitze
// und ohne Blinken (nur sanftes Ein-/Ausblenden).
import { drawPixelLine, drawPixelRing } from './pixelfx';
import { glow } from './glow';

interface Spot { x: number; y: number; t: number; max: number; col: string; glow?: string; w: number }
interface Slash { x: number; y: number; dir: number; t: number; col: string }
interface Pebble { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; col: string }
interface Mark { x: number; y: number; r: number; t: number; max: number; col: string }
interface Crack { x: number; y: number; t: number; max: number; seed: number; col: string }

const rnd = Math.random;

export class MonsterFx {
  spots: Spot[] = [];
  slashes: Slash[] = [];
  pebbles: Pebble[] = [];
  marks: Mark[] = [];
  cracks: Crack[] = [];
  /** Treffer-Funken (kleine Pixel, fliegen auseinander) */
  sparks: { x: number; y: number; vx: number; vy: number; t: number; col: string }[] = [];

  reset() { this.spots = []; this.slashes = []; this.pebbles = []; this.marks = []; this.cracks = []; this.sparks = []; }

  /** Spur am Boden (Glibber, Glut, Staub). */
  trail(x: number, y: number, col: string, glowRgb?: string, life = 2.4, w = 3) {
    if (this.spots.length > 160) this.spots.shift();
    this.spots.push({ x: Math.round(x), y: Math.round(y), t: 0, max: life, col, glow: glowRgb, w });
  }
  /** Schwert-Hieb vor dem Krümel (Bogen aus Pixeln). */
  slash(x: number, y: number, dir: number, col = '#ffe0a0') {
    if (this.slashes.length > 40) this.slashes.shift();
    this.slashes.push({ x, y, dir, t: 0, col });
  }
  /** Treffer: kleine Funken in der Farbe des Monsters. */
  hit(x: number, y: number, col: string, n = 5) {
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 120) this.sparks.shift();
      const a = rnd() * Math.PI * 2, v = 30 + rnd() * 40;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0, col });
    }
  }
  /** Steinchen im Bogen von (x0, y0) nach (x1, y1). */
  pebble(x0: number, y0: number, x1: number, y1: number, col = '#b8a890') {
    if (this.pebbles.length > 40) this.pebbles.shift();
    this.pebbles.push({ x0, y0, x1, y1, t: 0, dur: 0.45 + Math.min(0.35, Math.hypot(x1 - x0, y1 - y0) / 300), col });
  }
  /** Warnkreis am Boden (Stampfer). */
  warn(x: number, y: number, r: number, life: number, col: string) {
    this.marks.push({ x, y, r, t: 0, max: life, col });
  }
  /** Risse im Boden (Boss-Vorzeichen). */
  crack(x: number, y: number, life: number, col: string) {
    this.cracks.push({ x, y, t: 0, max: life, seed: Math.floor(rnd() * 1000), col });
  }

  update(dt: number) {
    for (const s of this.spots) s.t += dt;
    this.spots = this.spots.filter(s => s.t < s.max);
    for (const s of this.slashes) s.t += dt;
    this.slashes = this.slashes.filter(s => s.t < 0.22);
    for (const p of this.pebbles) p.t += dt;
    this.pebbles = this.pebbles.filter(p => p.t < p.dur);
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter(m => m.t < m.max);
    for (const c of this.cracks) c.t += dt;
    this.cracks = this.cracks.filter(c => c.t < c.max);
    for (const s of this.sparks) { s.t += dt; s.vy += 160 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    this.sparks = this.sparks.filter(s => s.t < 0.4);
  }

  /** Hinter den Monstern: Spuren, Risse, Warnkreise. */
  renderBack(ctx: CanvasRenderingContext2D, inView: (x: number, y: number, m: number) => boolean) {
    for (const s of this.spots) {
      if (!inView(s.x, s.y, 8)) continue;
      const a = Math.min(1, (1 - s.t / s.max) * 1.6);
      ctx.globalAlpha = 0.55 * a;
      ctx.fillStyle = s.col;
      ctx.fillRect(s.x - (s.w >> 1), s.y, s.w, 1);
      if (s.w > 2) ctx.fillRect(s.x - (s.w >> 1) + 1, s.y - 1, s.w - 2, 1);
      if (s.glow) { ctx.globalAlpha = 1; glow(ctx, s.x, s.y - 1, 5, s.glow, 0.25 * a, 'soft'); }
    }
    for (const c of this.cracks) {
      if (!inView(c.x, c.y, 40)) continue;
      const p = Math.min(1, c.t / (c.max * 0.8));
      ctx.globalAlpha = Math.min(1, (c.max - c.t) * 3);
      ctx.fillStyle = '#120a1c';
      // vier Risse laufen vom Mittelpunkt nach außen, gezackt
      for (let k = 0; k < 4; k++) {
        const side = k % 2 ? 1 : -1, len = (10 + ((c.seed >> k) % 7) + k * 3) * p;
        let x = c.x, y = c.y;
        for (let i = 0; i < len; i++) {
          x += side;
          if ((i + k + c.seed) % 4 === 0) y += ((c.seed + i) % 3) - 1;
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      }
      // warmer Schein aus den Rissen
      ctx.globalAlpha = 1;
      glow(ctx, c.x, c.y - 2, 8 + 20 * p, c.col, 0.18 + 0.2 * p, 'soft');
    }
    for (const m of this.marks) {
      if (!inView(m.x, m.y, m.r + 8)) continue;
      const p = Math.min(1, m.t / m.max);
      ctx.globalAlpha = 0.25 + 0.45 * p;
      ctx.fillStyle = m.col;
      // flacher Ring am Boden: Kreis halb so hoch, wächst bis zum vollen Umkreis
      const r = Math.max(4, m.r * (0.35 + 0.65 * p));
      ctx.save();
      ctx.translate(Math.round(m.x), Math.round(m.y));
      ctx.scale(1, 0.4);
      drawPixelRing(ctx, 0, 0, Math.round(r), 2);
      ctx.restore();
      ctx.globalAlpha = 1;
      glow(ctx, m.x, m.y, r * 0.8, '255,120,90', 0.12 + 0.18 * p, 'soft');
    }
    ctx.globalAlpha = 1;
  }

  /** Vor den Monstern: Hiebe, Steinchen, Funken. */
  renderFront(ctx: CanvasRenderingContext2D, inView: (x: number, y: number, m: number) => boolean) {
    for (const s of this.slashes) {
      if (!inView(s.x, s.y, 16)) continue;
      const p = s.t / 0.22;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = s.col;
      // Bogen von oben nach vorne-unten (drei Stücke), dunkler Rand darunter
      const x = Math.round(s.x + s.dir * 5), y = Math.round(s.y - 6);
      const pts: [number, number][] = [[0, -6], [4, -4], [6, 0], [5, 4]];
      const upto = Math.min(3, Math.floor(p * 6) + 1);
      for (let i = 0; i < upto; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        drawPixelLine(ctx, x + ax * s.dir, y + ay, x + bx * s.dir, y + by, 0, 1, 1);
      }
    }
    for (const pb of this.pebbles) {
      const q = pb.t / pb.dur;
      const x = pb.x0 + (pb.x1 - pb.x0) * q, y = pb.y0 + (pb.y1 - pb.y0) * q - Math.sin(q * Math.PI) * 18;
      if (!inView(x, y, 6)) continue;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1a1226';
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.fillStyle = pb.col;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    for (const s of this.sparks) {
      if (!inView(s.x, s.y, 4)) continue;
      ctx.globalAlpha = 1 - s.t / 0.4;
      ctx.fillStyle = s.col;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}
