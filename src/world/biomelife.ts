// Runde 13: mehr Leben in der Oberwelt, je Biom eigene kleine Bewegung (nur Optik, keine Werte).
// Alles wird nur aus der Zeit berechnet (kein Zufall pro Bild): ruhig, ohne Blinken, nur sanftes Auf- und Abglimmen.
// - Himmel: Vogelzug (Tal, Herbst), Möwen und ein Segelboot (Küste), kreisende Geier (Wüste)
// - Boden: Schmetterlinge am Tag (Tal, Herbst, Küste), Glühwürmchen in der Nacht, Schnee-Glitzern (Winter),
//   Hitzeflimmern und Steppenroller (Wüste), aufsteigende Leuchtsporen (Kristalltal)
// Neues Leben erst ab der Stufe, ab der auch die Bodendeko kommt (Early bleibt schlicht).
import { wrapX } from './weather';
import { stageAlpha } from '../data/surface';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { dayPhase, daylight } from './sky';

const h1 = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const wrap = (v: number, w: number) => ((v % w) + w) % w;

/** Ab welcher Oberwelt-Stufe das Leben einsetzt (wie die Bodendeko). */
export const LIFE_STAGE = 2;

export class BiomeLife {
  constructor(private g: Game) {}

  private get biome() { return this.g.surface.biome.id; }
  private alpha() { return stageAlpha(this.g.surface.level, LIFE_STAGE); }
  private night() { return 1 - daylight(dayPhase(this.g.time)); }
  private count(n: number) { return FX.level === 'low' ? Math.ceil(n / 3) : FX.level === 'high' ? Math.round(n * 1.5) : n; }
  private center() { const f = this.g.field; return (f.shaftX0 + f.shaftX1) / 2; }

  /** Hinter dem Dorf, ctx um GROUND_Y verschoben (Boden = 0). */
  renderSky(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const a = this.alpha();
    if (a <= 0.02 || this.g.headless) return;
    const b = this.biome, day = 1 - this.night();
    if ((b === 'tal' || b === 'herbst') && day > 0.3) this.flock(ctx, x0, x1, a * day, b === 'herbst' ? '#3a2430' : '#2a2440', 0);
    if (b === 'kueste') {
      this.boat(ctx, a);
      if (day > 0.3) this.flock(ctx, x0, x1, a * day, '#f6ecff', 1);
    }
    if (b === 'wueste' && day > 0.3) this.vultures(ctx, a * day);
  }

  /** Vor den Häusern, ctx um GROUND_Y verschoben (Boden = 0). */
  renderFront(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const a = this.alpha();
    if (a <= 0.02 || this.g.headless) return;
    const b = this.biome, n = this.night();
    if ((b === 'tal' || b === 'herbst' || b === 'kueste') && n < 0.7) this.butterflies(ctx, x0, x1, a * (1 - n));
    if ((b === 'tal' || b === 'herbst' || b === 'kueste' || b === 'kristall') && n > 0.2) this.fireflies(ctx, x0, x1, a * n);
    if (b === 'winter') this.snowGlint(ctx, x0, x1, a);
    if (b === 'wueste') { if (n < 0.6) this.heat(ctx, x0, x1, a * (1 - n)); this.tumbleweed(ctx, a); }
    if (b === 'kristall') this.spores(ctx, x0, x1, a);
  }

  /** Vogelzug als kleine Pixel-Möwen-Form, gleitet langsam über den Himmel und schlägt ab und zu mit den Flügeln. */
  private flock(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number, col: string, seed: number) {
    const t = this.g.time, span = Math.max(900, x1 - x0 + 400);
    const groups = seed ? 2 : 1;
    ctx.fillStyle = col;
    for (let gi = 0; gi < groups; gi++) {
      const sp = 9 + h1(gi + seed * 7) * 6, dir = (gi + seed) % 2 ? -1 : 1;
      const head = wrapX(t * sp * dir + h1(gi * 3 + seed) * span, span, x0 - 200);
      const baseY = -150 - h1(gi + 11 + seed) * 70 + Math.sin(t * 0.2 + gi) * 6;
      const n = seed ? 3 : 5;
      for (let i = 0; i < n; i++) {
        // V-Form: die Vögel hinter der Spitze versetzt
        const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        const x = Math.round(head - dir * Math.abs(k) * 7), y = Math.round(baseY + k * 4 + Math.sin(t * 1.3 + i) * 1);
        const flap = Math.sin(t * 5 + i * 1.7) > 0.3;
        ctx.globalAlpha = a * 0.85;
        if (flap) { ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); ctx.fillRect(x - 1, y, 3, 1); }
        else { ctx.fillRect(x - 2, y, 2, 1); ctx.fillRect(x + 1, y, 2, 1); ctx.fillRect(x, y + 1, 1, 1); }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Küste: ein Segelboot schaukelt weit draußen auf dem Meer (liegt in der fernen Ebene, wandert mit). */
  private boat(ctx: CanvasRenderingContext2D, a: number) {
    const g = this.g, t = g.time, span = 1600, cx = this.center();
    const off = g.camX * 0.86;
    const gone = wrap(t * 2.2, span), x = Math.round(cx * 0.14 + off - span / 2 + gone);
    const y = Math.round(-34 + Math.sin(t * 0.9) * 0.8);
    a *= Math.max(0, Math.min(1, gone / 90, (span - gone) / 90));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#3a2a40'; ctx.fillRect(x - 5, y, 10, 2); ctx.fillRect(x - 4, y + 2, 8, 1);
    ctx.fillStyle = '#5a3a2c'; ctx.fillRect(x, y - 9, 1, 9);
    ctx.fillStyle = '#f6ecff'; for (let k = 0; k < 7; k++) ctx.fillRect(x + 1, y - 8 + k, 1 + Math.floor(k / 2), 1);
    ctx.fillStyle = '#d04a5a'; ctx.fillRect(x + 1, y - 10, 2, 1);
    const n = this.night();
    if (n > 0.2) glow(ctx, x - 3, y - 1, 6, '255,200,120', 0.4 * n * a);
    ctx.globalAlpha = 1;
  }

  /** Wüste: zwei Geier ziehen hoch oben langsame Kreise. */
  private vultures(ctx: CanvasRenderingContext2D, a: number) {
    const t = this.g.time, cx = this.center();
    ctx.fillStyle = '#2a1a24';
    for (let i = 0; i < 2; i++) {
      const ang = t * 0.25 + i * Math.PI;
      const x = Math.round(cx + 140 + Math.cos(ang) * 60), y = Math.round(-200 + Math.sin(ang) * 18);
      ctx.globalAlpha = a * 0.8;
      ctx.fillRect(x - 4, y, 9, 1); ctx.fillRect(x - 1, y - 1, 3, 1);
      ctx.fillRect(x - 5, y + 1, 1, 1); ctx.fillRect(x + 5, y + 1, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /** Schmetterlinge flattern dicht über dem Boden umher. */
  private butterflies(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number) {
    const t = this.g.time, cx = this.center(), half = Math.max(220, this.g.villageHalf + 260);
    const cols = this.biome === 'herbst' ? ['#ffb14a', '#ff8a4c'] : this.biome === 'kueste' ? ['#bfe0ff', '#f6ecff'] : ['#ffc6ec', '#fff3a8', '#bfe0ff'];
    const n = this.count(12);
    for (let i = 0; i < n; i++) {
      const home = cx + (h1(i * 5 + 2) * 2 - 1) * half;
      const x = home + Math.sin(t * (0.3 + h1(i) * 0.3) + i * 2) * 30 + Math.sin(t * 1.1 + i) * 6;
      if (x < x0 - 10 || x > x1 + 10) continue;
      const y = -8 - Math.abs(Math.sin(t * 0.7 + i * 1.3)) * 14 - h1(i + 3) * 6;
      const open = Math.sin(t * 12 + i * 2.1) > 0;
      ctx.globalAlpha = a;
      ctx.fillStyle = cols[i % cols.length];
      const X = Math.round(x), Y = Math.round(y);
      if (open) { ctx.fillRect(X - 3, Y - 2, 3, 2); ctx.fillRect(X + 1, Y - 2, 3, 2); ctx.fillRect(X - 2, Y, 2, 1); ctx.fillRect(X + 1, Y, 2, 1); }
      else { ctx.fillRect(X - 1, Y - 3, 1, 3); ctx.fillRect(X + 1, Y - 3, 1, 3); }
      ctx.fillStyle = '#2a1a24'; ctx.fillRect(X, Y - 1, 1, 2);
    }
    ctx.globalAlpha = 1;
  }

  /** Glühwürmchen: schweben langsam, glimmen sanft auf und ab (kein Blinken). */
  private fireflies(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number) {
    const t = this.g.time, cx = this.center(), half = Math.max(200, this.g.villageHalf + 200);
    const rgb = this.biome === 'kristall' ? '160,255,240' : '220,255,140';
    const n = this.count(14);
    for (let i = 0; i < n; i++) {
      const x = cx + (h1(i * 3 + 7) * 2 - 1) * half + Math.sin(t * 0.21 + i) * 22;
      if (x < x0 - 10 || x > x1 + 10) continue;
      const y = -6 - h1(i + 21) * 34 + Math.sin(t * 0.33 + i * 1.7) * 6;
      const k = 0.5 + 0.5 * Math.sin(t * (0.8 + h1(i) * 0.6) + i * 2.3);
      const al = a * (0.25 + 0.75 * k);
      ctx.globalAlpha = al;
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      glow(ctx, x, y, 5, rgb, 0.5 * al);
    }
    ctx.globalAlpha = 1;
  }

  /** Winter: Schnee auf dem Boden glitzert hier und da, ganz sacht. */
  private snowGlint(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number) {
    const t = this.g.time;
    ctx.fillStyle = '#ffffff';
    for (let x = Math.floor(x0 / 9) * 9; x < x1; x += 9) {
      const j = x / 9, k = Math.sin(t * (0.5 + h1(j) * 0.7) + j * 3.1);
      if (k < 0.55) continue;
      ctx.globalAlpha = a * (k - 0.55) * 1.8;
      ctx.fillRect(Math.round(x + h1(j + 4) * 8), -1 - Math.floor(h1(j + 9) * 3), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /** Wüste: Hitzeflimmern über dem Sand (feine, wandernde helle Wellenlinien). */
  private heat(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number) {
    if (FX.level === 'low') return;
    const t = this.g.time;
    ctx.fillStyle = '#ffe0b0';
    for (let row = 0; row < 3; row++) {
      const y = -4 - row * 5;
      for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) {
        const k = Math.sin(x * 0.05 + t * 1.4 + row * 2) * Math.sin(x * 0.013 - t * 0.3 + row);
        if (k < 0.5) continue;
        ctx.globalAlpha = a * 0.08 * (k - 0.5) * 2;
        ctx.fillRect(x, Math.round(y + Math.sin(x * 0.2 + t * 2) * 1), 4, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Wüste: ab und zu rollt ein Steppenroller über das Land (hüpft ein wenig). */
  private tumbleweed(ctx: CanvasRenderingContext2D, a: number) {
    const t = this.g.time, cx = this.center(), span = 1400, per = 70;
    const u = wrap(t, per) / per;
    if (u > 0.6) return; // Pause zwischen zwei Rollern
    const x = cx - span / 2 + (u / 0.6) * span;
    const y = -4 - Math.abs(Math.sin(t * 3.2)) * 5;
    const rot = t * 5;
    ctx.globalAlpha = a * Math.min(1, u * 20, (0.6 - u) * 20);
    for (let q = 0; q < 14; q++) {
      const an = rot + q * 0.9, r = 1.5 + (q % 3) * 1.2;
      ctx.fillStyle = q % 2 ? '#a8804a' : '#8a6030';
      ctx.fillRect(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /** Kristalltal: kleine Leuchtsporen steigen aus dem Boden und verglimmen. */
  private spores(ctx: CanvasRenderingContext2D, x0: number, x1: number, a: number) {
    const t = this.g.time, cx = this.center(), half = Math.max(220, this.g.villageHalf + 220);
    const n = this.count(12);
    for (let i = 0; i < n; i++) {
      const per = 9 + h1(i) * 7, u = wrap(t / per + h1(i + 30), 1);
      const x = cx + (h1(i * 7 + 1) * 2 - 1) * half + Math.sin(t * 0.6 + i) * 4;
      if (x < x0 - 10 || x > x1 + 10) continue;
      const y = -2 - u * 46;
      const al = a * Math.min(1, u * 5, (1 - u) * 2) * 0.8;
      const rgb = i % 2 ? '78,224,208' : '190,140,255';
      ctx.globalAlpha = al;
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      glow(ctx, x, y, 4, rgb, 0.4 * al);
    }
    ctx.globalAlpha = 1;
  }
}
