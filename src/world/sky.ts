// Dorf-Himmel: Sterne, Mond, Sonne, Wolken und ein ruhiger Tag/Nacht-Wechsel. Reine Anzeige.
import { drawSprite, hasSheet } from '../assets';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';

/** Ein ganzer Tag dauert so viele Sekunden; die Nacht ist länger als der Tag (das Spiel bleibt dunkel und gemütlich). */
export const DAY_LEN = 600;
/** Start kurz vor der Morgendämmerung, damit man den ersten Wechsel bald sieht. */
const START = 0.36;
const NIGHT_END = 0.42, DAY_START = 0.52, DAY_END = 0.86, NIGHT_START = 0.96;

export type SkyPart = 'Nacht' | 'Morgen' | 'Tag' | 'Abend';
/** Stelle im Tag (0..1) zu einer Spielzeit in Sekunden. */
export function dayPhase(time: number): number { return ((time / DAY_LEN + START) % 1 + 1) % 1; }
/** Tageslicht 0 (Nacht) .. 1 (Tag). */
export function daylight(p: number): number {
  if (p < NIGHT_END || p >= NIGHT_START) return 0;
  if (p < DAY_START) return (p - NIGHT_END) / (DAY_START - NIGHT_END);
  if (p < DAY_END) return 1;
  return 1 - (p - DAY_END) / (NIGHT_START - DAY_END);
}
/** Dämmerung 0..1: am stärksten mitten im Übergang (orange-rosa Horizont). */
export function twilight(p: number): number { const d = daylight(p); return d > 0 && d < 1 ? Math.sin(d * Math.PI) : 0; }
export function skyPart(p: number): SkyPart {
  const d = daylight(p);
  return d === 0 ? 'Nacht' : d === 1 ? 'Tag' : p < DAY_START ? 'Morgen' : 'Abend';
}

const SKY_H = 300;          // so hoch reicht der Farbverlauf über dem Boden (Welt-Pixel)
const BANDS = 10;           // Verlauf in Stufen (Pixel-Look)
const NIGHT_TOP = [20, 12, 44], NIGHT_LOW = [38, 22, 70];
const DAY_TOP = [52, 60, 128], DAY_LOW = [150, 124, 196];
const DUSK_LOW = [255, 138, 120], DUSK_TOP = [78, 44, 116];
const mixc = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class Sky {
  private shootT = 20;
  private shoot: { x: number; y: number; t: number } | null = null;
  private lastT = 0;
  /** Mond und Sonne als Lichtpunkte für die Dunkel-Ebene: [x, y, Radius, Stärke] */
  lights: [number, number, number, number][] = [];
  /** Tageslicht 0..1 der letzten Zeichnung (hellt das Dorf am Tag auf) */
  day = 0;
  /** Mond-Mitte der letzten Zeichnung und wie hell er ist (für die Kuriosität vor dem Mond), sonst null */
  moon: [number, number, number] | null = null;

  constructor(private g: Game) {}

  /** Zeichnet in Welt-Koordinaten, hinter Bergen und Dorf. Nur wenn der Himmel im Bild ist. */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time;
    this.lights.length = 0;
    this.moon = null;
    const p = dayPhase(t), d = daylight(p), tw = twilight(p);
    this.day = d;
    if (v.y0 >= GROUND_Y) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = v.y0;
    // Farbverlauf in Stufen: oben dunkel, am Horizont heller; nachts fast nur der CSS-Hintergrund
    let hi = mixc(mixc(NIGHT_TOP, DAY_TOP, d), DUSK_TOP, tw * 0.6);
    let lo = mixc(mixc(NIGHT_LOW, DAY_LOW, d), DUSK_LOW, tw * 0.75);
    // Runde 10: Himmel-Tönung je Oberwelt-Biom (nach Kernbruch zieht das Dorf um)
    const sf = g.surface, tint = sf?.biome.tint;
    if (tint && tint.k > 0) { hi = mixc(hi, tint.hi, tint.k * (0.5 + 0.5 * d)); lo = mixc(lo, tint.lo, tint.k * (0.35 + 0.65 * Math.max(d, tw))); }
    // Frühe Oberwelt-Stufen: Himmel ruhiger und blasser, wird mit dem Fortschritt satter
    const rich = sf ? 0.75 + 0.25 * Math.min(1, sf.level / 2) : 1;
    ctx.globalAlpha = (0.55 + 0.4 * Math.max(d, tw)) * rich;
    const y1 = GROUND_Y, yTop = Math.max(top, GROUND_Y - SKY_H);
    if (top < yTop) { ctx.fillStyle = `rgb(${hi.map(Math.round).join(',')})`; ctx.fillRect(x0, top, w, yTop - top); }
    const bh = SKY_H / BANDS;
    for (let b = 0; b < BANDS; b++) {
      const by = GROUND_Y - SKY_H + b * bh;
      if (by + bh < top) continue;
      const c = mixc(hi, lo, ((b + 1) / BANDS) ** 1.5);
      ctx.fillStyle = `rgb(${c.map(Math.round).join(',')})`;
      ctx.fillRect(x0, by, w, Math.min(bh, y1 - by) + 0.5);
    }
    ctx.globalAlpha = 1;

    // Sterne: feste Plätze am Himmel, wandern kaum mit der Kamera, funkeln
    const night = 1 - d;
    if (night > 0.05) {
      // Runde 10: anfangs nur wenige Sterne, ab Stufe 3 alle
      const n = Math.round((FX.level === 'low' ? 40 : FX.level === 'high' ? 120 : 80) * (sf ? 0.35 + 0.65 * Math.min(1, sf.level / 3) : 1));
      const px = Math.max(1, Math.round(Math.max(3, g.zoom)) / g.zoom); // mindestens drei Bildschirm-Pixel groß
      const high = SKY_H - 20; // Runde 12: darüber übernimmt der Sternenhimmel (cosmos.ts)
      const span = Math.max(900, w + 200);
      for (let i = 0; i < n; i++) {
        // auf ganze Bildschirm-Pixel legen, sonst verschwimmen die kleinen Punkte
        const sx = Math.round((((hash(i) * span - g.camX * 0.06) % span + span) % span + x0 - 100) * g.zoom) / g.zoom;
        const sy = Math.round((GROUND_Y - 34 - hash(i + 500) * high) * g.zoom) / g.zoom;
        if (sy < top) continue;
        const tw2 = 0.55 + 0.45 * Math.sin(t * (0.8 + hash(i + 900) * 2.2) + i);
        ctx.globalAlpha = night * (0.35 + 0.65 * tw2) * (0.7 + 0.3 * hash(i + 77));
        ctx.fillStyle = i % 7 === 0 ? '#ffd9f4' : i % 5 === 0 ? '#bfe6ff' : '#ffffff';
        const big = i % 11 === 0 ? 2 : 1;
        ctx.fillRect(sx, sy, px * big, px * big);
        if (big === 2 && tw2 > 0.85) { ctx.fillRect(sx - px, sy + px / 2, px * 4, px / 2); ctx.fillRect(sx + px * 0.75, sy - px, px / 2, px * 4); }
      }
      ctx.globalAlpha = 1;
      if (!sf || sf.level >= 2) this.renderShooting(ctx, night, x0, w, top); // Sternschnuppen ab dem Weiler
    }

    if (hasSheet('sky')) {
      // Mond zieht in der Nacht einen Bogen, die Sonne am Tag
      const sx0 = v.x0 + Math.min(w * 0.6, g.skyInset / Math.max(0.01, g.zoom)), sw = v.x1 - sx0;
      const cx = (sx0 + v.x1) / 2, half = Math.min(420, sw * 0.42);
      const np = ((p - NIGHT_START + 1) % 1) / (1 - NIGHT_START + NIGHT_END);
      if (np >= 0 && np <= 1 && night > 0) {
        const mx = cx + (np - 0.5) * 2 * half, my = GROUND_Y - 110 - Math.sin(np * Math.PI) * 120;
        glow(ctx, mx, my, 46, '200,190,255', 0.35 * night);
        this.lights.push([mx, my, 60, Math.min(1, night * 1.4)]);
        this.moon = [mx, my, Math.min(1, night * 1.4)];
        drawSprite(ctx, 'sky', 'moon', 0, mx, my, { scale: 2, alpha: Math.min(1, night * 1.4) });
      }
      const dp = (p - NIGHT_END) / (NIGHT_START - NIGHT_END);
      if (dp > 0 && dp < 1) {
        const sx = cx + (dp - 0.5) * 2 * half, sy = GROUND_Y - 30 - Math.sin(dp * Math.PI) * 190;
        glow(ctx, sx, sy, 70, '255,200,130', 0.5 * Math.max(d, tw));
        this.lights.push([sx, sy, 110, 1]);
        drawSprite(ctx, 'sky', 'sun', 0, sx, sy, { scale: 2 });
      }
    }

    // Wolken: ziehen langsam, nachts dunkel, am Tag hell (weich überblendet)
    if (hasSheet('sky_cloud')) {
      const n = Math.max(2, Math.round((FX.level === 'low' ? 4 : 7) * (sf ? 0.45 + 0.55 * Math.min(1, sf.level / 2) : 1)));
      const span = Math.max(1100, w + 300);
      for (let i = 0; i < n; i++) {
        const sp = 2.5 + hash(i + 40) * 4, par = 0.12 + hash(i + 60) * 0.1;
        const x = ((hash(i + 20) * span + t * sp - g.camX * par) % span + span) % span + x0 - 150;
        const y = GROUND_Y - 70 - hash(i + 80) * 190;
        if (y + 30 < top) continue;
        const sc = i % 3 === 0 ? 3 : 2, kind = (i % 3) + 1;
        if (d < 1) drawSprite(ctx, 'sky_cloud', 'night_' + kind, 0, x, y, { scale: sc, alpha: 0.75 * (1 - d) });
        if (d > 0) drawSprite(ctx, 'sky_cloud', 'day_' + kind, 0, x, y, { scale: sc, alpha: (0.5 + 0.2 * tw) * d });
      }
    }
  }

  /** Ab und zu eine Sternschnuppe (nicht bei „wenig“ Effekten). */
  private renderShooting(ctx: CanvasRenderingContext2D, night: number, x0: number, w: number, top: number) {
    if (FX.level === 'low' || !hasSheet('sky')) return;
    const g = this.g;
    const dt = Math.min(0.1, Math.max(0, g.time - this.lastT));
    this.lastT = g.time;
    if (!this.shoot) {
      this.shootT -= dt;
      if (this.shootT <= 0 && night > 0.8) {
        this.shootT = (FX.level === 'high' ? 8 : 18) + Math.random() * 20;
        this.shoot = { x: x0 + w * (0.15 + Math.random() * 0.7), y: Math.max(top + 20, GROUND_Y - 120 - Math.random() * 150), t: 0 };
      }
      return;
    }
    const s = this.shoot;
    s.t += dt;
    if (s.t >= 5 / 14) { this.shoot = null; return; }
    drawSprite(ctx, 'sky', 'shooting', s.t, s.x, s.y, { scale: 3, alpha: night });
  }
}
