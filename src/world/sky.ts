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
const SKY_STOPS = 10;       // Stützstellen des Farbverlaufs
// Runde 27 (Wunsch der Person: gemütlich und dunkel, keine grellen Flächen): Tag etwas gedämpfter, Abendrot weicher
const NIGHT_TOP = [18, 11, 40], NIGHT_LOW = [40, 24, 72];
const DAY_TOP = [48, 54, 116], DAY_LOW = [138, 116, 186];
const DUSK_LOW = [214, 118, 116], DUSK_TOP = [70, 40, 108];
/** Blaue Stunde: tiefes Lila-Blau, in das der Abend nach Sonnenuntergang langsam übergeht */
const BLUE_HOUR = [52, 36, 96];
/** Weich ein- und ausblenden (statt gerader Rampe), damit die Wechsel ruhig wirken. */
const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
/**
 * Runde 27: Leuchten am Horizont rund um Sonnenauf- und -untergang. Breiter als die Dämmerung: der Abend klingt
 * noch eine Weile in die Nacht nach (blaue Stunde), der Morgen kündigt sich vorher an. 0..1, rein.
 */
export function horizonGlow(p: number): number {
  const win = (a: number, b: number) => (p > a && p < b ? Math.sin(((p - a) / (b - a)) * Math.PI) : 0);
  return Math.max(win(NIGHT_END - 0.04, DAY_START + 0.02), win(DAY_END - 0.03, NIGHT_START + 0.05));
}
/** Runde 27: Wie weit die Sterne schon da sind (0..1): langsamer als das Tageslicht, sie kommen nach und nach. */
export function starsOut(p: number): number { return ease((1 - daylight(p) - 0.15) / 0.75); }
/** Wolken-Ebenen von hinten nach vorne: Anzahl, Größe, Deckkraft, Parallaxe, Tempo, Höhe über dem Boden */
const CLOUD_LAYERS = [
  { n: 5, sc: 1, a: 0.5, par: 0.04, sp: 0.35, y0: 50, y1: 120 },
  { n: 5, sc: 2, a: 0.85, par: 0.16, sp: 1, y0: 80, y1: 230 },
  { n: 2, sc: 3, a: 0.9, par: 0.3, sp: 1.5, y0: 150, y1: 250 },
];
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
  /** Himmelsfarbe oben und am Horizont der letzten Zeichnung (für Dunst und Silhouetten in surface.ts) */
  hi: number[] = NIGHT_TOP.slice();
  lo: number[] = NIGHT_LOW.slice();
  /** Horizont-Leuchten der letzten Zeichnung (0..1) */
  glowH = 0;
  /** Scheibe von Mond und Sonne der letzten Zeichnung: Wolken davor sind deckend */
  private discs: [number, number][] = [];
  private starBatch: Path2D[] = [];

  constructor(private g: Game) {}

  /**
   * Runde 49: wie sehr eine Wolke gerade vor Mond oder Sonne liegt (0..1, läuft weich an). Dort wird sie deckend,
   * sonst scheint die Scheibe durch die Wolke.
   */
  covers(x: number, y: number, sc: number): number {
    let c = 0;
    for (const [mx, my] of this.discs) {
      const q = Math.max(Math.abs(x - mx) - 32 * sc, Math.abs(y - my) - 12 * sc);
      c = Math.max(c, Math.min(1, (70 - q) / 45));
    }
    return c * c * (3 - 2 * c);
  }

  /** Zeichnet in Welt-Koordinaten, hinter Bergen und Dorf. Nur wenn der Himmel im Bild ist. */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time;
    this.lights.length = 0;
    this.moon = null;
    this.discs.length = 0;
    const p = dayPhase(t), d = daylight(p), tw = twilight(p), hg = horizonGlow(p), de = ease(d);
    this.day = d;
    this.glowH = hg;
    if (v.y0 >= GROUND_Y) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = v.y0;
    // Farbverlauf in Stufen: oben dunkel, am Horizont heller; nachts fast nur der CSS-Hintergrund
    // Runde 27: weiche Rampe, Abendrot klingt in der blauen Stunde nach (oben zuerst dunkel, unten glüht es länger)
    let hi = mixc(mixc(mixc(NIGHT_TOP, BLUE_HOUR, hg * (1 - de) * 0.7), DAY_TOP, de), DUSK_TOP, hg * 0.5);
    let lo = mixc(mixc(NIGHT_LOW, DAY_LOW, de), DUSK_LOW, hg * (0.45 + 0.3 * Math.min(1, d * 3)));
    // Runde 10: Himmel-Tönung je Oberwelt-Biom (nach Kernbruch zieht das Dorf um)
    const sf = g.surface, tint = sf?.biome.tint;
    if (tint && tint.k > 0) { hi = mixc(hi, tint.hi, tint.k * (0.5 + 0.5 * d)); lo = mixc(lo, tint.lo, tint.k * (0.35 + 0.65 * Math.max(d, tw))); }
    // Runde 49: Farbton der Welt nach einem Weltenbruch (nachts dunkler Ton, damit es Nacht bleibt)
    const welt = g.weltOben?.look;
    if (welt) { const m = 0.42 + 0.58 * Math.max(d, tw * 0.8); hi = mixc(hi, welt.hi.map(c => c * m), welt.k); lo = mixc(lo, welt.lo.map(c => c * m), welt.k * 0.9); }
    // Frühe Oberwelt-Stufen: Himmel ruhiger und blasser, wird mit dem Fortschritt satter
    const rich = sf ? 0.75 + 0.25 * Math.min(1, sf.level / 2) : 1;
    this.hi = hi; this.lo = lo;
    ctx.globalAlpha = (0.55 + 0.4 * Math.max(de, hg * 0.8)) * rich;
    // Runde 49: EIN Verlauf statt zehn Stufen (die Stufen waren als waagerechte Linien im Abendhimmel zu sehen)
    const y0 = GROUND_Y - SKY_H, gr = ctx.createLinearGradient(0, y0, 0, GROUND_Y);
    for (let b = 0; b <= SKY_STOPS; b++) gr.addColorStop(b / SKY_STOPS, `rgb(${mixc(hi, lo, (b / SKY_STOPS) ** 1.5).map(Math.round).join(',')})`);
    ctx.fillStyle = gr;
    ctx.fillRect(x0, top, w, GROUND_Y + 0.5 - top);
    ctx.globalAlpha = 1;

    // Sterne (Runde 27): zwei Ebenen für Tiefe. Hinten viele feine, matte Punkte, die fast stillstehen; vorne die
    // helleren, die ein wenig mit der Kamera wandern. Sie kommen nach und nach heraus, am Horizont sind es weniger,
    // und sie funkeln langsam (kein Blinken).
    const night = 1 - d, out = starsOut(p);
    if (out > 0.01) {
      const stage = sf ? 0.35 + 0.65 * Math.min(1, sf.level / 3) : 1; // Runde 10: anfangs wenige, ab Stufe 3 alle
      const n = Math.round((FX.level === 'low' ? 40 : FX.level === 'high' ? 120 : 80) * stage);
      const px = Math.max(1, Math.round(Math.max(3, g.zoom)) / g.zoom); // mindestens drei Bildschirm-Pixel groß
      const fine = Math.max(1, Math.round(Math.max(2, g.zoom * 0.67)) / g.zoom); // hintere Sterne: kleiner
      const high = SKY_H - 20; // Runde 12: darüber übernimmt der Sternenhimmel (cosmos.ts)
      const span = Math.max(900, w + 200);
      const snap = (v: number) => Math.round(v * g.zoom) / g.zoom; // auf ganze Bildschirm-Pixel, sonst verschwimmen sie
      // Milchstraße: ein schräges, sehr zartes Band aus weichem Licht hinter allen Sternen (ab dem Dorf)
      if ((!sf || sf.level >= 3) && FX.level !== 'low') {
        const mx0 = x0 + w * 0.5 - ((g.camX * 0.02) % 400);
        for (let k = 0; k < 7; k++) {
          const u = k / 6, bx = mx0 + (u - 0.5) * Math.max(900, w * 1.1), by = GROUND_Y - 120 - u * 170;
          if (by + 140 < top) continue;
          glow(ctx, bx, by, 150 + 40 * hash(k + 300), k % 2 ? '120,104,190' : '150,120,200', 0.05 * out);
        }
      }
      // hinten: 4 Helligkeits-Stufen je ein Pfad (wenige Zeichen-Aufrufe)
      const nf = Math.round(n * 1.3), B = this.starBatch;
      for (let k = 0; k < 4; k++) B[k] = new Path2D();
      for (let i = 0; i < nf; i++) {
        const j = i + 2000, h = hash(j + 500);
        const gate = out - hash(j + 33) * 0.6; // jeder Stern hat seinen eigenen Zeitpunkt
        if (gate <= 0 || h < 0.08 * hash(j + 7)) continue;
        const sx = snap((((hash(j) * span - g.camX * 0.02) % span + span) % span + x0 - 100));
        const sy = snap(GROUND_Y - 40 - h * high);
        if (sy < top) continue;
        const lvl = Math.min(3, Math.floor((0.3 + 0.7 * h) * Math.min(1, gate * 2.5) * (0.6 + 0.4 * Math.sin(t * 0.25 + i)) * 4));
        if (lvl > 0) B[lvl].rect(sx, sy, fine, fine);
      }
      ctx.fillStyle = '#d8d0ff';
      for (let k = 1; k < 4; k++) { ctx.globalAlpha = night * k * 0.13; ctx.fill(B[k]); }
      // vorne: hellere Sterne, einzeln mit eigener Farbe
      for (let i = 0; i < n; i++) {
        const gate = out - hash(i + 33) * 0.5;
        if (gate <= 0) continue;
        const sx = snap(((hash(i) * span - g.camX * 0.06) % span + span) % span + x0 - 100);
        const hgt = hash(i + 500), sy = snap(GROUND_Y - 34 - hgt * high);
        if (sy < top) continue;
        const tw2 = 0.6 + 0.4 * Math.sin(t * (0.35 + hash(i + 900) * 0.9) + i);
        ctx.globalAlpha = Math.min(1, gate * 2) * (0.3 + 0.7 * tw2) * (0.7 + 0.3 * hash(i + 77)) * (0.55 + 0.45 * Math.min(1, hgt * 2.5));
        ctx.fillStyle = i % 7 === 0 ? '#ffd9f4' : i % 5 === 0 ? '#bfe6ff' : '#fff6ea';
        const big = i % 11 === 0 ? 2 : 1;
        ctx.fillRect(sx, sy, px * big, px * big);
        if (big === 2 && tw2 > 0.85) { ctx.globalAlpha *= 0.6; ctx.fillRect(sx - px, sy + px / 2, px * 4, px / 2); ctx.fillRect(sx + px * 0.75, sy - px, px / 2, px * 4); }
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
        glow(ctx, mx, my, 130, '150,140,230', 0.07 * night); // Runde 27: weiter, zarter Hof um den Mond
        glow(ctx, mx, my, 46, '200,190,255', 0.3 * night);
        this.lights.push([mx, my, 60, Math.min(1, night * 1.4)]);
        this.discs.push([mx, my]);
        this.moon = [mx, my, Math.min(1, night * 1.4)];
        drawSprite(ctx, 'sky', 'moon', 0, mx, my, { scale: 2, alpha: Math.min(1, night * 1.4) });
      }
      const dp = (p - NIGHT_END) / (NIGHT_START - NIGHT_END);
      // Runde 27: warmes, weiches Leuchten am Horizont, wo die Sonne auf- oder untergeht (klingt nach, kein Blitz)
      if (hg > 0.02) {
        const gx = cx + (dp < 0.5 ? -1 : 1) * half * 0.92;
        glow(ctx, gx, GROUND_Y - 14, 240, '220,120,110', 0.12 * hg);
        glow(ctx, gx, GROUND_Y - 6, 120, '240,160,120', 0.1 * hg * Math.max(0.3, d));
      }
      if (dp > 0 && dp < 1) {
        const sx = cx + (dp - 0.5) * 2 * half, sy = GROUND_Y - 30 - Math.sin(dp * Math.PI) * 190;
        glow(ctx, sx, sy, 70, '255,200,130', 0.4 * Math.max(d, tw));
        this.discs.push([sx, sy]);
        this.lights.push([sx, sy, 110, 1]);
        drawSprite(ctx, 'sky', 'sun', 0, sx, sy, { scale: 2 });
      }
    }

    // Wolken (Runde 27): drei Ebenen für Tiefe. Hinten klein, blass und langsam tief am Horizont, vorne größer und
    // schneller. Nachts dunkel, am Tag hell (weich überblendet); im Abendrot leuchten die Unterseiten warm.
    if (hasSheet('sky_cloud')) {
      const stage = sf ? 0.45 + 0.55 * Math.min(1, sf.level / 2) : 1;
      const few = FX.level === 'low';
      const span = Math.max(1100, w + 300);
      const warm = hg * (1 - 0.6 * de); // Unterseite im Abend- und Morgenrot
      for (let L = 0; L < CLOUD_LAYERS.length; L++) {
        const c = CLOUD_LAYERS[L];
        const n = Math.max(L === 2 ? 1 : 2, Math.round((few ? c.n * 0.6 : c.n) * stage));
        for (let i = 0; i < n; i++) {
          const q = i + L * 50;
          const sp = c.sp * (2.5 + hash(q + 40) * 4), par = c.par * (0.8 + hash(q + 60) * 0.4);
          const x = ((hash(q + 20) * span + t * sp - g.camX * par) % span + span) % span + x0 - 150;
          const y = GROUND_Y - c.y0 - hash(q + 80) * (c.y1 - c.y0);
          if (y + 30 < top) continue;
          const kind = ((i + L) % 3) + 1;
          const cov = this.covers(x, y, c.sc), an = 0.75 * (1 - de) * c.a, ad = (0.5 + 0.15 * tw) * de * c.a;
          if (warm > 0.03) drawSprite(ctx, 'sky_cloud', 'night_' + kind, 0, x, y + c.sc, { scale: c.sc, alpha: warm * 0.5 * c.a, tint: '#c47a86' });
          // vor Mond und Sonne: erst die Form in Himmelsfarbe (grob gerundet, je Farbe entsteht ein Bild), dann die Wolke wie
          // überall. So scheint nichts durch, und sie wird trotzdem nicht heller als die anderen Wolken.
          if (cov > 0) {
            const u = Math.max(0, Math.min(1, (y - (GROUND_Y - SKY_H)) / SKY_H)) ** 1.5;
            drawSprite(ctx, 'sky_cloud', 'night_' + kind, 0, x, y, { scale: c.sc, alpha: cov, tint: '#' + mixc(hi, lo, u).map(v => (Math.min(15, Math.round(v * 0.9 / 16)) * 16).toString(16).padStart(2, '0')).join('') });
          }
          if (d < 1) drawSprite(ctx, 'sky_cloud', 'night_' + kind, 0, x, y, { scale: c.sc, alpha: an });
          if (d > 0) drawSprite(ctx, 'sky_cloud', 'day_' + kind, 0, x, y, { scale: c.sc, alpha: ad });
          if (welt) drawSprite(ctx, 'sky_cloud', 'day_' + kind, 0, x, y, { scale: c.sc, alpha: 0.2 * c.a, tint: welt.cloud });
        }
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
