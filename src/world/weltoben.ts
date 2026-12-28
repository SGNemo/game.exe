/**
 * Runde 49 (nur Optik): nach einem Weltenbruch sieht auch die Oberwelt nach der neuen Welt aus. Das Biom
 * (data/surface.ts) bleibt darunter erkennbar, die Welt legt sich darüber:
 * 1. Himmel: Farbton, Polarlicht und Wolken (`SKY`, benutzt in sky.ts und surface.ts),
 * 2. Horizont: Wahrzeichen der Welt hinter den Bergen (`paintKulisse`), Tag und Nacht weich überblendet,
 * 3. Boden: Gras-Töne, große Dinge am Dorfrand, kleine zwischen den Häusern, Bewuchs an den Häusern,
 * 4. Bäume: zwei der drei Baumarten tragen die Farbe der Welt,
 * 5. ein paar Schwebeteilchen in der Luft.
 * Fest je Ort (Hash), kein rnd(); ohne Weltenbruch und ohne Grafik passiert nichts. Vergleich `?weltoben=0`,
 * Test-Ansicht `?weltart=gold`.
 */
import type { HueRule } from '../data/surface';
import { h3 } from './ambience';
import { RectBatch } from './batch';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow, glowPx } from './glow';
import { DRUSEN_PAL } from './drusen';
import { GROSS_H, GROSS_N, KULISSE_H, KULISSE_W, paintGross, paintHaus, paintKulisse, type Kulisse } from './weltkulisse';
import { LOOKS, rasterImage, type WeltId } from './weltlook';

type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];
interface Oben {
  /** Himmel: Ton oben und am Horizont, Stärke; Polarlicht (zwei Farben); Wolken-Ton */
  hi: RGB; lo: RGB; k: number; aurora: [string, string]; cloud: string;
  /** Leuchten der Wahrzeichen */
  glow: string;
  /** Gras-Ton je Biom-Gras: dunkel, hell, Spitze */
  grass: [string, string, string];
  /** Farbleiter der Wahrzeichen am Tag (1–7) und Leuchtfarben (8–11) */
  ramp: string[];
  /** Laub der runden Bäume und der Blütenbäume (Farbton, Sättigung, Helligkeit) */
  leaf: [number, number, number]; blossom: [number, number, number];
  /** Satz für die Meldung nach dem Weltenbruch */
  text: string;
}
export const OBEN: Record<WeltId, Oben> = {
  amethyst: {
    hi: [44, 26, 104], lo: [146, 104, 216], k: 0.5, aurora: ['170,130,255', '110,150,255'], cloud: '#8a6ae0', glow: '150,110,255',
    grass: ['#3a2c6a', '#5a469a', '#a78bff'],
    ramp: ['#2a2050', '#382a6a', '#4a3988', '#5f4ca2', '#7a64bc', '#9a85d4', '#c4b4ee', '#6a48d0', '#9478f0', '#c8b4ff', '#ece4ff'],
    leaf: [262, 1.0, 1.1], blossom: [240, 0.9, 1.05], text: 'Riesige Kristalle wachsen hinter den Bergen, die Luft glitzert.',
  },
  gold: {
    hi: [66, 46, 74], lo: [216, 158, 98], k: 0.5, aurora: ['255,200,110', '255,150,120'], cloud: '#d8a868', glow: '255,190,90',
    grass: ['#5e4a22', '#86692e', '#d8b050'],
    ramp: ['#33223a', '#483040', '#604346', '#795a4c', '#927254', '#ac8e64', '#c8ac80', '#96681e', '#cc9834', '#f2cc6c', '#fff0b8'],
    leaf: [44, 1.6, 1.25], blossom: [36, 1.1, 1.05], text: 'Goldadern ziehen sich durch die Felsen, die Bäume tragen goldenes Laub.',
  },
  tuerkis: {
    hi: [16, 46, 88], lo: [78, 168, 178], k: 0.5, aurora: ['90,240,220', '90,170,255'], cloud: '#5aa8b8', glow: '95,224,200',
    grass: ['#1f5450', '#2f7a70', '#7ae8d0'],
    ramp: ['#1b2946', '#243c56', '#2a5262', '#357076', '#469086', '#62ae9a', '#98d0b4', '#2c7f90', '#54b8ba', '#a4e8dc', '#e0fff8'],
    leaf: [174, 1.4, 1.1], blossom: [186, 0.9, 1.05], text: 'Wasserfälle stürzen von den Klippen, überall wächst grünes Leben.',
  },
  rosen: {
    hi: [74, 32, 92], lo: [212, 116, 166], k: 0.5, aurora: ['255,140,210', '180,130,255'], cloud: '#cc78ac', glow: '255,130,200',
    grass: ['#3a5444', '#567a56', '#e888c0'],
    ramp: ['#251c3a', '#2f2c46', '#344a4a', '#42604e', '#567c58', '#74a068', '#a4c48a', '#74285e', '#b2487e', '#e67cae', '#ffc4de'],
    leaf: [330, 1.4, 1.2], blossom: [338, 1.15, 1.05], text: 'Dornenranken so hoch wie Berge, überall blühen Rosen.',
  },
  glut: {
    hi: [60, 22, 42], lo: [204, 92, 62], k: 0.5, aurora: ['255,130,80', '220,80,110'], cloud: '#b8625a', glow: '255,120,60',
    grass: ['#4a2c2a', '#6a3e30', '#e0783a'],
    ramp: ['#22131f', '#332029', '#462c32', '#5a3b3a', '#704c44', '#886052', '#a47a64', '#92321c', '#dc602c', '#ffa85a', '#ffe2a8'],
    leaf: [16, 1.7, 1.1], blossom: [6, 1.2, 1.0], text: 'Vulkane rauchen am Horizont, in der Nacht glüht die Lava.',
  },
};

/** Farbregeln für das Laub: gleiche Farbtöne wie in BIOME_LOOKS (Original-Sprites). */
export const laubRegel = (id: WeltId, part: string): HueRule[] | null => {
  const o = OBEN[id];
  if (part === 'tree_round') return [{ from: [150, 205], to: o.leaf[0], sat: o.leaf[1], light: o.leaf[2] }];
  if (part === 'tree_blossom') return [{ from: [295, 345], to: o.blossom[0], sat: o.blossom[1], light: o.blossom[2] }];
  return null;
};

/** Kleine Dinge zwischen den Häusern. Zeichen wie in weltlook.ts (0–3 Kristallfarben, g/G Grün, s Stein, k Kohle), unterste Zeile = Boden. */
const DORF: Record<WeltId, string[][]> = {
  amethyst: [['.1....', '012...', '012.1.', '012012', '112012', 's33s3s'], ['..1...', '.012..', '.0121.', '101201', 's33s3s']],
  gold: [['.g....', '0g0...', '.g1...', '..g.0.', '.0g01.', '01gg0.', 'gGgGgG'], ['.0..0.', '0100.0', '.11011', '.g.g1.', '.gGgg.']],
  tuerkis: [['.0...0..', '010.010.', '.1.0.1..', '.g010g.G', 'gG.1gGgg', 'GgGgGGgG'], ['0...0.', '1.0.1.', '.121.0', '02121.', 's232s.']],
  rosen: [['.00.....', '0121.00.', '.33g0121', 'gGgGg33g', 'GgGgGgGG'], ['..00..', '.0121.', '..33g.', '.gGg..', 'GgGgG.']],
  glut: [['..k...', '.k1k..', 'kk2kk.', 'k11k2k', 'k2kk1k'], ['.kk..', 'k1kk.', '21k2k', 'k12k1']],
};

const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: number[], b: number[], t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: number[]) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** Farben der Wahrzeichen: am Tag im Dunst des Horizonts, nachts dunkle Silhouetten mit leise glimmenden Adern. */
export function kulisseFarben(id: WeltId, night: boolean): RGB[] {
  const o = OBEN[id];
  return o.ramp.map((c, i) => {
    const v = hex(c);
    if (i >= 7) return night ? mix(v, [28, 18, 52], 0.34) : mix(v, o.lo, 0.14);
    return night ? mix(v, [26, 17, 50], 0.56) : mix(v, mix(o.lo, [110, 90, 160], 0.6), 0.26);
  });
}
function bild(k: Kulisse, pal: RGB[], out: RGB | null, snow: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = k.w; c.height = k.h;
  const x = c.getContext('2d')!, im = x.createImageData(k.w, k.h), d = im.data;
  for (let i = 0; i < k.px.length; i++) {
    const v = k.px[i];
    if (!v) continue;
    let col = v === 12 ? out! : pal[v - 1];
    // Schnee liegt auf allem, was oben offen ist (ein, zwei Pixel, ausgefranst)
    if (snow && v !== 12 && v < 8) {
      const up = k.px[i - k.w], up2 = k.px[i - 2 * k.w];
      if (up === 12 || up === 0) col = [232, 238, 255]; else if ((up2 === 12 || up2 === 0) && h3(i % k.w, i, 611) < 0.55) col = [190, 200, 232];
    }
    d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

export class WeltOben {
  on = typeof location === 'undefined' || !/[?&]weltoben=0/.test(location.search);
  private far: { id: string; k: Kulisse; tag: HTMLCanvasElement; nacht: HTMLCanvasElement } | null = null;
  private gross = new Map<string, { k: Kulisse; c: HTMLCanvasElement }>();
  private batch = new RectBatch();

  constructor(private g: Game) {}

  get id(): WeltId | '' { return this.on && !this.g.headless ? this.g.weltLook.id : ''; }
  get look(): Oben | null { const id = this.id; return id ? OBEN[id] : null; }

  /** Gras an der Kante: Biom und Welt gemischt (im Schnee bleibt es beim Biom). */
  grass(base: [string, string, string]): [string, string, string] {
    const o = this.look;
    if (!o || this.g.surface.biome.id === 'winter') return base;
    if (this.grassKey !== base[0] + this.id) {
      this.grassKey = base[0] + this.id;
      this.grassVal = [0, 1, 2].map(i => css(mix(hex(base[i]), hex(o.grass[i]), i === 2 ? 0.85 : 0.6))) as [string, string, string];
    }
    return this.grassVal;
  }
  private grassKey = '';
  private grassVal: [string, string, string] = ['', '', ''];

  private get snow() { return this.id !== 'glut' && this.g.weather.snowCover > 0.35; }

  /** Ferne Landschaft im Voraus malen, je Bild ein Teil (sonst stockt der erste Blick ins Dorf rund 60 ms). */
  prepare() {
    const id = this.id;
    if (!id || this.far?.id === id || typeof document === 'undefined') return;
    const v = this.vor;
    if (v?.id !== id) this.vor = { id, k: paintKulisse(id) };
    else if (!v.tag) v.tag = bild(v.k, kulisseFarben(id, false), null, false);
    else { this.far = { id, k: v.k, tag: v.tag, nacht: bild(v.k, kulisseFarben(id, true), null, false) }; this.vor = null; }
  }
  private vor: { id: string; k: Kulisse; tag?: HTMLCanvasElement } | null = null;

  /** Wahrzeichen am Horizont, hinter den Bergen. Boden = 0. */
  renderFar(ctx: Ctx, x0: number, x1: number, night: number) {
    const id = this.id, g = this.g;
    if (!id || g.view.y0 > GROUND_Y) return;
    while (this.far?.id !== id) this.prepare();
    const F = this.far!, o = OBEN[id], off = g.camX * 0.92, t = g.time, n = Math.round(night * 20) / 20;
    ctx.imageSmoothingEnabled = false;
    for (let i = Math.floor((x0 - off) / KULISSE_W); i * KULISSE_W + off < x1; i++) {
      const X = i * KULISSE_W + off, Y = -KULISSE_H;
      if (n > 0) ctx.drawImage(F.nacht, X, Y);
      if (n < 1) { ctx.globalAlpha = 1 - n; ctx.drawImage(F.tag, X, Y); ctx.globalAlpha = 1; }
      const seen = (x: number, r: number) => X + x > x0 - r && X + x < x1 + r;
      if (g.lite) continue;
      // Wasser läuft: helle Streifen wandern die Fälle hinunter
      if (FX.level !== 'low') for (const [fx, y0, y1, w] of F.k.falls) if (seen(fx, 10)) {
        const len = y1 - y0;
        for (let q = 0; q < w - 1; q++) for (let p = 0; p < 3; p++) {
          const y = Math.floor((t * (16 + (q % 3) * 3) + h3(fx, q, 620 + p) * len) % len);
          (this.nass ??= new Path2D()).rect(X + fx + q, Y + y0 + y, 1, Math.min(5, len - y));
        }
      }
      this.wasser(ctx, 0.16 + 0.12 * (1 - n));
      if (FX.level !== 'low') for (const [sx, sy] of F.k.smoke) if (seen(sx, 60)) this.rauch(ctx, X + sx, Y + sy, n);
      for (const [lx, ly, r] of F.k.lights) if (seen(lx, r * 1.6)) glow(ctx, X + lx, Y + ly, r * 1.6, o.glow, (0.1 + 0.2 * n) * (0.88 + 0.12 * Math.sin(t * 0.5 + lx)));
    }
  }

  /** Wasserstreifen dieses Bilds: ein Pfad, ein Zeichen-Aufruf. */
  private nass: Path2D | null = null;
  private wasser(ctx: Ctx, a: number) {
    if (!this.nass) return;
    ctx.fillStyle = '#e0fff8'; ctx.globalAlpha = a;
    ctx.fill(this.nass);
    ctx.globalAlpha = 1;
    this.nass = null;
  }

  /** Rauchfahne eines Vulkans: Pixel-Ballen steigen, werden größer und lösen sich im Wind auf. */
  private rauch(ctx: Ctx, x: number, y: number, n: number) {
    const t = this.g.time, wind = 0.5 + 0.5 * this.g.weather.wind;
    for (let i = 0; i < 9; i++) {
      const u = ((t / 34 + i / 9) % 1 + 1) % 1, r = 3 + u * 11, cx = x + u * u * 46 * wind + Math.sin(i * 2.3 + u * 4) * 4, cy = y - 2 - u * 66;
      ctx.globalAlpha = Math.min(1, u * 8) * (1 - u) * 0.6;
      ctx.fillStyle = u < 0.16 ? '#8a4438' : n > 0.5 ? '#3a2438' : '#6a4a5c';
      const p = new Path2D(); // ein Pfad je Ballen: weit rausgezoomt stehen viele Vulkane im Bild
      for (let q = -Math.round(r / 2); q <= r / 2; q++) { // runder Ballen aus Zeilen
        const w = Math.round(Math.sqrt(Math.max(0, 1 - (q / (r / 2 + 0.5)) ** 2)) * r);
        if (w > 0) p.rect(Math.round(cx - w / 2), Math.round(cy + q), w, 1);
      }
      ctx.fill(p);
    }
    ctx.globalAlpha = 1;
  }

  private ding(id: WeltId, v: number, haus = false) {
    const snow = this.snow, key = `${id}${v}${snow}${haus}`;
    let c = this.gross.get(key);
    if (!c) {
      const k = haus ? paintHaus(id, v) : paintGross(id, v), o = OBEN[id];
      this.gross.set(key, c = { k, c: bild(k, o.ramp.map(hex), [11, 6, 22], snow) });
    }
    return c;
  }

  /** Dinge am Boden: kleine zwischen den Häusern, große am Dorfrand und in der Landschaft. Hinter den Gebäuden, Boden = 0. */
  renderGround(ctx: Ctx, x0: number, x1: number) {
    const id = this.id, g = this.g;
    if (!id) return;
    const f = g.field, S0 = f.shaftX0 - 14, S1 = f.shaftX1 + 14, cx = (f.shaftX0 + f.shaftX1) / 2, half = Math.max(110, g.villageHalf), t = g.time;
    const night = 1 - g.sky.day, tone = LOOKS[id].glow;
    ctx.imageSmoothingEnabled = false;
    const put = (c: HTMLCanvasElement, x: number, y: number, flip: boolean) => {
      if (flip) { ctx.save(); ctx.translate(x + c.width, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0); ctx.restore(); } else ctx.drawImage(c, x, y);
    };
    // groß: ab dem Dorfrand alle 74–118 px
    const R = 96;
    for (let q = Math.floor((x0 - 60) / R); q * R < x1 + 60; q++) {
      const x = Math.round(q * R + (h3(q, 3, 631) - 0.5) * 44), d = Math.abs(x - cx) - half;
      if (d < 26 || h3(q, 5, 631) < 0.16) continue;
      const v = (((q + Math.floor(h3(Math.floor(q / 6), 7, 631) * GROSS_N)) % GROSS_N) + GROSS_N) % GROSS_N, D = this.ding(id, v), flip = h3(q, 9, 631) < 0.5;
      const X = x - (D.c.width >> 1), Y = 1 - GROSS_H;
      put(D.c, X, Y, flip);
      if (g.lite) continue;
      for (const [fx, y0, y1, w] of D.k.falls) for (let p = 0; p < w - 1; p++) {
        const len = y1 - y0, y = Math.floor((t * 15 + h3(p, q, 633) * len) % len);
        (this.nass ??= new Path2D()).rect(X + (flip ? D.c.width - 1 - fx - p : fx + p), Y + y0 + y, 1, Math.min(3, len - y));
      }
      for (const [lx, ly, r] of D.k.lights) this.licht(ctx, X + (flip ? D.c.width - lx : lx), Y + ly, r, tone, night, q);
    }
    this.wasser(ctx, 0.5);
    // klein: in Gruppen, auch im Dorf
    for (let x = Math.floor(x0 / 12) * 12; x < x1 + 12; x += 12) {
      if (h3(Math.floor(x / 60), 1, 641) < 0.35 || h3(x, 2, 641) > 0.42 || (x > S0 - 10 && x < S1)) continue;
      const v = h3(x, 4, 641) < 0.5 ? 0 : 1, c = rasterImage(id, `oben${v}`, DORF[id][v]);
      const X = x + Math.floor(h3(x, 6, 641) * 6);
      put(c, X, 2 - c.height, h3(x, 8, 641) < 0.5);
      if (!g.lite && h3(x, 9, 641) < 0.3) this.licht(ctx, X + c.width / 2, -4, 13, tone, night, x);
    }
  }

  private licht(ctx: Ctx, x: number, y: number, r: number, tone: Parameters<typeof glowPx>[4], night: number, seed: number) {
    glowPx(ctx, x, y, r, tone, (0.1 + 0.24 * night) * (0.88 + 0.12 * Math.sin(this.g.time * 0.6 + seed)));
    if (night > 0.3) this.g.ambience.lights.push([x, GROUND_Y + y, r * 0.8]);
  }

  /** Bewuchs an einem Wohnhaus (gleich nach dem Haus gezeichnet): an einer unteren Ecke, nicht an jedem Haus. */
  renderHaus(ctx: Ctx, x: number, w: number, n: number) {
    const id = this.id;
    if (!id || h3(n, 11, 651) < 0.3) return;
    const v = Math.floor(h3(n, 13, 651) * 3), left = h3(n, 17, 651) < 0.5, D = this.ding(id, v, true), W = D.c.width;
    ctx.imageSmoothingEnabled = false;
    const X = Math.round(left ? x - w / 2 : x + w / 2 - W), Y = 1 - D.c.height;
    if (left) ctx.drawImage(D.c, X, Y);
    else { ctx.save(); ctx.translate(X + W, Y); ctx.scale(-1, 1); ctx.drawImage(D.c, 0, 0); ctx.restore(); }
    if (!this.g.lite) for (const [lx, ly, r] of D.k.lights) this.licht(ctx, X + (left ? lx : W - lx), Y + ly, r, LOOKS[id].glow, 1 - this.g.sky.day, n);
  }

  /** Schwebeteilchen über dem Dorf: Glitzer, Goldstaub, Tropfen-Schimmer, Blütenblätter, Funken. Boden = 0. */
  renderMotes(ctx: Ctx, x0: number, x1: number) {
    const id = this.id, g = this.g;
    if (!id || g.lite || FX.level === 'low' || g.zoom < 0.9) return;
    const L = LOOKS[id], t = g.time, P = 72, hi = DRUSEN_PAL[id][1];
    for (let p = Math.floor(x0 / P); p * P < x1; p++) for (let n = 0; n < (FX.level === 'high' ? 4 : 3); n++) {
      const a = h3(p, n, 661), b = h3(p, n, 662), life = 14 + a * 10, u = ((t / life + b) % 1 + 1) % 1;
      const y = Math.round(-14 - b * 90 - L.rise * u * life * 0.7), x = Math.round(p * P + a * P + Math.sin(t * 0.5 + b * 9) * 7 + (id === 'rosen' ? u * 26 : 0));
      if (y > -3) continue;
      const al = Math.round(Math.sin(u * Math.PI) * 6) / 10, turn = Math.sin(t * 1.3 + a * 12);
      if (al <= 0) continue;
      if (id === 'rosen') { this.batch.add(`${L.motes[0]}|${al}`, x, y, turn > 0 ? 2 : 1, 1); this.batch.add(`${L.motes[1]}|${al}`, x, y + 1, 1, 1); }
      else this.batch.add(`${turn > 0.6 ? L.motes[1] : hi}|${al}`, x, y, 1, 1);
    }
    this.batch.flush(ctx, st => { const [c, al] = st.split('|'); ctx.fillStyle = c; ctx.globalAlpha = +al; });
    ctx.globalAlpha = 1;
  }
}
