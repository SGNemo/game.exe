// Runde 8: Wetter im Dorf. Regen, Schnee, Nebel, Sternschnuppen-Nacht und Regenbogen wechseln sich ab, passend
// zu Tag und Nacht (sky.ts). Viel Atmosphäre, nur leichte, zeitlich begrenzte Wirkung. Zahlen in data/stories.ts.
// Dorf beleben: Wind (weht Rauch, Blätter, Regen und Schnee schräg), Sturm mit ziehenden Wolken, Gewitter mit
// Blitz und Donner, Pfützen nach dem Regen. Was der Wind im Dorf bewegt, zeichnet world/villagefx.ts.
import { isUnlocked } from '../data/unlocks';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { thunder } from '../ambsound';
import { LIGHTNING_EVERY, LIGHTNING_ORE_SEC, RAINBOW_CHANCE, STAR_CLICK, STAR_EVERY, STAR_LIFE, STAR_ORE_SEC, WEATHER, WEATHER_FADE, WIND_CALM, nextWeather, type WeatherId } from '../data/stories';
import { sfx } from '../sfx';
import { DESERT_SANDSTORM, weatherLook } from '../data/surface';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { dayPhase, daylight } from './sky';
import { vnoise } from './chasmart';
/** Runde 27: wie stark der Himmel beim Blitz aufleuchtet (vorher 0,28 fast weiß). */
export const SKY_FLASH = 0.1;

const rnd = Math.random;
/** Runde 45: Schneedecke am Boden als Pixel-Bild (wellige Oberkante, Licht oben, Schatten unten) statt glattem Balken. */
const SNOW_W = 256, SNOW_H = 6;
let snowImg: HTMLCanvasElement | null = null;
function snowTile(): HTMLCanvasElement | null {
  if (snowImg || typeof document === 'undefined') return snowImg;
  const cv = document.createElement('canvas');
  cv.width = SNOW_W; cv.height = SNOW_H;
  const c = cv.getContext('2d');
  if (!c) return null;
  const px = (col: string, x: number, y: number, hh = 1) => { c.fillStyle = col; c.fillRect(x, y, 1, hh); };
  for (let x = 0, h = 3, left = 0; x < SNOW_W; x++, left--) {
    if (left <= 0) { h = 2 + (hash(x * 1.3) < 0.6 ? 1 : 0) + (hash(x * 2.1 + 5) < 0.2 ? 1 : 0); left = 4 + Math.floor(hash(x + 9) * 9); }
    const top = SNOW_H - h;
    px('#8f98c4', x, top, h);
    px('#d5dcf2', x, top);
    if (h > 2 && hash(x * 3.7) < 0.72) px('#b4bde0', x, top + 1);
    if (hash(x * 5.3 + 2) < 0.1) px('#6f77a6', x, SNOW_H - 1);
  }
  return snowImg = cv;
}

const hash = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };

/**
 * Runde 49: Lage eines Wetter-Teilchens (Tropfen, Flocke, Schwade): fest in der Welt, wiederholt sich alle `span`
 * Pixel ab `lo`. Vorher hing es an der Kamera und wanderte beim seitlichen Scrollen über das Dorf mit. Rein.
 */
export function wrapX(a: number, span: number, lo: number): number {
  return ((a - lo) % span + span) % span + lo;
}

/** Runde 49: eine Nebelschwade als weiches, gerastertes Pixel-Bild (vorher drei Rechtecke mit harten Kanten). */
const MIST_W = 260, MIST_H = 26;
const mistImg = new Map<string, HTMLCanvasElement>();
function mistTile(rgb: string): HTMLCanvasElement | null {
  let cv = mistImg.get(rgb);
  if (cv || typeof document === 'undefined') return cv ?? null;
  cv = document.createElement('canvas');
  cv.width = MIST_W; cv.height = MIST_H;
  const c = cv.getContext('2d');
  if (!c) return null;
  const col = rgb.split(',').map(Number), d = c.createImageData(MIST_W, MIST_H);
  for (let y = 0; y < MIST_H; y++) for (let x = 0; x < MIST_W; x++) {
    const u = x / MIST_W * 2 - 1, mid = MIST_H / 2 + (vnoise(x / 34, 0.5, 9) - 0.5) * 9, q = (y - mid) / (MIST_H * 0.36);
    const a = Math.max(0, 1 - u * u) * Math.max(0, 1 - q * q) * (0.55 + 0.45 * vnoise(x / 19, y / 5, 4)), o = (y * MIST_W + x) * 4;
    for (let k = 0; k < 3; k++) d.data[o + k] = col[k];
    d.data[o + 3] = Math.round(255 * a);
  }
  c.putImageData(d, 0, 0);
  mistImg.set(rgb, cv);
  return cv;
}

interface Star { x: number; y: number; tx: number; ty: number; t: number; land: number; life: number; ph: number }
/** Runde 48: So hoch über dem Boden reicht das Wetter; ab VEIL_FULL läuft es weich aus, damit das All frei bleibt. */
export const VEIL_TOP = 520, VEIL_FULL = 270;
/** Regen und Schnee fallen jetzt über die ganze Wetter-Höhe (nicht nur den sichtbaren Teil): entsprechend mehr. */
const FALL_N = 1.9;
/** Wie stark das Wetter in Höhe `up` über dem Boden noch ist (1 unten, weich auf 0 bei VEIL_TOP). Rein. */
export function veilAt(up: number): number {
  const c = Math.max(0, Math.min(1, (VEIL_TOP - up) / (VEIL_TOP - VEIL_FULL)));
  return c * c * (3 - 2 * c);
}
/** Flocke/Tropfen nicht zeichnen: über dem Bild oder oben, wo das Wetter ausdünnt (fest je Teilchen). */
function hiddenFall(fy: number, viewTop: number, i: number): boolean {
  return GROUND_Y - VEIL_TOP + fy < viewTop - 6 || hash(i + 17) >= veilAt(VEIL_TOP - fy);
}
/**
 * Schleier über dem Himmel als EIN Verlauf, fest in der Welt. `alpha(q)`: q = 0 bei VEIL_FULL .. 1 am Boden
 * (darüber negativ, zählt wie 0).
 */
function skyVeil(ctx: CanvasRenderingContext2D, x0: number, w: number, viewTop: number, rgb: string, alpha: (q: number) => number) {
  const y0 = GROUND_Y - VEIL_TOP, gr = ctx.createLinearGradient(0, y0, 0, GROUND_Y);
  for (let s = 0; s <= 12; s++) {
    const up = VEIL_TOP * (1 - s / 12);
    gr.addColorStop(s / 12, `rgba(${rgb},${(alpha(1 - up / VEIL_FULL) * veilAt(up)).toFixed(4)})`);
  }
  const top = Math.max(y0, viewTop);
  if (top >= GROUND_Y) return;
  ctx.fillStyle = gr;
  ctx.fillRect(x0, top, w, GROUND_Y - top);
}

/** Ein Blitz: Zickzack-Linie vom Himmel bis zum Boden, mit einem Seitenast. */
interface Bolt { x: number; pts: [number, number][]; branch: [number, number][]; t: number }

export class Weather {
  /** Runde 49: Wetter-Schleier am Horizont der letzten Zeichnung; surface.ts färbt die fernen Berge damit */
  haze: { rgb: number[]; a: number } | null = null;
  id: WeatherId = 'klar';
  /** Stärke 0..1 (blendet ein und aus) */
  k = 0;
  /** Sekunden, die das aktuelle Wetter noch dauert */
  left = 200 + rnd() * 120;
  private starT = 3;
  stars: Star[] = [];
  /** Schnee bleibt eine Weile liegen (0..1), auch auf Dächern und Bäumen */
  snowCover = 0;
  /** Nässe 0..1: Pfützen im Dorf nach Regen und Gewitter */
  wet = 0;
  /** Wind mit Richtung (−1..1): Stärke × Richtung, mit Böen */
  wind = 0.1;
  /** Runde 11: aufsummierter Weg der dicken Wolken (px) */
  private cloudX = 0;
  /** träger Wind für die Wolken (hoch oben dreht der Wind langsamer) */
  private cloudWind = 0.1;
  private windDir = 1;
  /** Helligkeit des letzten Blitzes (0..1, klingt schnell ab) */
  flash = 0;
  bolts: Bolt[] = [];
  private boltT = 6;

  constructor(private g: Game) {}

  private get def() { return WEATHER[this.id]; }
  /** Erz-Faktor (Regen, Regenbogen) */
  get oreMult(): number { return 1 + ((this.def.ore ?? 1) - 1) * this.k; }
  /** Schaden-Faktor (Schnee) */
  get dmgMult(): number { return 1 + ((this.def.dmg ?? 1) - 1) * this.k; }
  /** Zonen-Ereignisse kommen so viel schneller (Nebel) */
  get eventMult(): number { return 1 + ((this.def.events ?? 1) - 1) * this.k; }

  /** Aussehen des Wetters im aktuellen Oberwelt-Biom (Sandsturm, Schneesturm, Seenebel …): gleiche Wirkung. */
  get look() { return weatherLook(this.g.surface?.biome.id, this.id); }
  /** Name für Anzeigen (Biom-Variante, sonst Standard). */
  get name(): string { return this.look.name ?? this.def.name; }

  private night(): boolean { return daylight(dayPhase(this.g.time)) < 0.5; }

  /** Wetter gezielt setzen (Test: window.game.weather.set('regen')). */
  set(id: WeatherId, quiet = false) {
    const prev = this.id;
    this.id = id;
    const d = WEATHER[id];
    this.left = d.dur[0] + rnd() * (d.dur[1] - d.dur[0]);
    this.k = 0;
    if (rnd() < 0.35) this.windDir = -this.windDir;
    this.boltT = 4 + rnd() * 4;
    if (id !== 'sterne') this.stars = this.stars.filter(s => s.land >= 0);
    if (quiet || !isUnlocked(this.g.s, 'dorf')) return; // Runde 14: im ersten Early keine Wetter-Meldungen (Wirkung bleibt)
    if (d.sub) {
      this.g.rewards.toast({ text: this.look.name ?? d.name, sub: d.sub, color: d.color, life: 3, art: 'wetter' });
      if (id === 'regenbogen' || id === 'sterne') sfx('relic', 2);
    } else if (prev !== 'klar') this.g.rewards.toast({ text: 'Der Himmel klart auf', sub: 'das Wetter ist wieder ruhig', color: d.color, life: 2, art: 'wetter' });
  }

  update(dt: number) {
    const g = this.g;
    this.left -= dt;
    if (this.left <= 0) {
      const night = this.night();
      if ((this.id === 'regen' || this.id === 'gewitter') && !night && rnd() < RAINBOW_CHANCE) this.set('regenbogen');
      else {
        let w = nextWeather(this.id, night, rnd());
        // Runde 10: in den Schneebergen (Oberwelt-Biom nach dem 2. Kernbruch) schneit es statt zu regnen
        if (w === 'regen' && g.surface?.biome.id === 'winter' && this.id !== 'schnee') w = 'schnee';
        else if (w === 'regen' && g.winter.on && this.id !== 'schnee') w = 'schnee'; // Runde 45: Winterfest
        // in der Wüste kommt statt Regen oft ein Sandsturm
        else if (w === 'regen' && g.surface?.biome.id === 'wueste' && this.id !== 'sturm' && rnd() < DESERT_SANDSTORM) w = 'sturm';
        this.set(w);
      }
    }
    // Ein- und Ausblenden; Sternschnuppen enden, sobald es hell wird
    const fading = this.left < WEATHER_FADE || (this.id === 'sterne' && !this.night());
    this.k = Math.max(0, Math.min(1, this.k + (fading ? -dt : dt) / WEATHER_FADE));
    if (this.id === 'sterne' && !this.night() && this.k <= 0) this.left = 0;
    this.snowCover = Math.max(0, Math.min(1, this.snowCover + (this.id === 'schnee' || this.look.style === 'blizzard' ? dt / 90 * this.k : -dt / 60)));
    if (g.winter.on) this.snowCover = Math.max(this.snowCover, 0.8); // Runde 45: beim Winterfest liegt immer Schnee
    const rainy = this.id === 'regen' || this.id === 'gewitter';
    this.wet = Math.max(0, Math.min(1, this.wet + (rainy ? dt / 45 * this.k : -dt / 150)));
    // Wind: Grundwind je Wetter, dazu langsame Böen; die Richtung wechselt ab und zu mit dem Wetter
    const base = WIND_CALM + ((this.def.wind ?? WIND_CALM) - WIND_CALM) * this.k;
    const gust = 0.75 + 0.25 * Math.sin(g.time * 0.37) + 0.2 * Math.sin(g.time * 1.3 + 2) * Math.max(0, Math.sin(g.time * 0.11));
    this.wind += (this.windDir * base * gust - this.wind) * Math.min(1, dt * 0.8);
    // Runde 11: Wolken-Versatz wird aufsummiert (statt Zeit × Wind): kein Springen, wenn Wind oder Richtung wechseln,
    // Wolken werden langsam langsamer und drehen sanft um
    this.cloudWind += (this.wind - this.cloudWind) * Math.min(1, dt * 0.12);
    this.cloudX += dt * (this.cloudWind * 30 + (this.cloudWind >= 0 ? 3 : -3));
    // Gewitter: Blitze schlagen ein
    this.flash = Math.max(0, this.flash - dt * 3.5);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter(b => b.t < 0.45);
    if (this.id === 'gewitter' && this.k > 0.5) {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = LIGHTNING_EVERY[0] + rnd() * (LIGHTNING_EVERY[1] - LIGHTNING_EVERY[0]); this.strike(); }
    }

    // Sternenstaub: Sternschnuppe fliegt herab und bleibt leuchtend im Dorf liegen
    if (this.id === 'sterne' && this.k > 0.5) {
      this.starT -= dt;
      if (this.starT <= 0 && this.stars.length < 6) {
        this.starT = STAR_EVERY[0] + rnd() * (STAR_EVERY[1] - STAR_EVERY[0]);
        const half = Math.max(160, g.villageHalf);
        const tx = (rnd() * 2 - 1) * half;
        this.stars.push({ x: tx - 160 - rnd() * 80, y: GROUND_Y - 260 - rnd() * 60, tx, ty: GROUND_Y - 3, t: 0, land: -1, life: STAR_LIFE, ph: rnd() * 9 });
      }
    }
    for (const s of this.stars) {
      s.t += dt;
      if (s.land < 0) {
        const q = Math.min(1, s.t / 1.2);
        if (q >= 1) { s.land = 0; s.x = s.tx; s.y = s.ty; g.sparkle(s.x, s.y, 6); }
      } else {
        s.land += dt;
        if (s.land >= s.life) this.collect(s, false);
      }
    }
    this.stars = this.stars.filter(s => s.life > 0);
  }

  /** Blitz schlägt ins Dorf ein: helles Aufleuchten, Donner, ein bisschen Blitz-Erz. */
  strike(at?: number) {
    const g = this.g;
    const half = Math.max(180, g.villageHalf + 60);
    const x = at ?? (rnd() * 2 - 1) * half;
    const v = Math.max(5, g.s.oreRate) * LIGHTNING_ORE_SEC;
    g.addOre(v, x, GROUND_Y - 4, true);
    if (!g.s.wx) g.s.wx = {};
    g.s.wx.bolts = (g.s.wx.bolts || 0) + 1;
    if (g.headless) return;
    const pts: [number, number][] = [];
    let px = x + (rnd() - 0.5) * 60;
    const y0 = GROUND_Y - 320, n = 12;
    for (let i = 0; i <= n; i++) {
      const y = y0 + (GROUND_Y - y0) * i / n;
      px = i === n ? x : px + (rnd() - 0.5) * 22 + (x - px) * 0.25;
      pts.push([Math.round(px), Math.round(y)]);
    }
    const bi = 3 + Math.floor(rnd() * 4), dir = rnd() < 0.5 ? -1 : 1, branch: [number, number][] = [pts[bi]];
    for (let i = 1; i <= 4; i++) branch.push([Math.round(pts[bi][0] + dir * i * (8 + rnd() * 6)), Math.round(pts[bi][1] + i * 14)]);
    this.bolts.push({ x, pts, branch, t: 0 });
    this.flash = 1;
    g.floatNum(x, GROUND_Y - 16, v, '#e6dcff', 7);
    g.sparkle(x, GROUND_Y - 3, 10);
    g.ring(x, GROUND_Y - 3, '#e6dcff', 22);
    // Donner: je weiter weg von der Kamera, desto leiser und später
    const surf = Math.max(0, Math.min(1, (GROUND_Y + 60 - g.camY) / 160));
    const dist = Math.abs(x - g.camX);
    thunder((0.25 + 0.75 * surf) * Math.max(0.2, 1 - dist / 900), Math.min(2.5, dist / 340));
  }

  private collect(s: Star, clicked: boolean) {
    const g = this.g;
    const v = Math.max(5, g.s.oreRate) * STAR_ORE_SEC * (clicked ? STAR_CLICK : 1);
    g.addOre(v, s.x, s.y, true);
    g.floatNum(s.x, s.y - 10, v, '#ffe38a', clicked ? 9 : 6);
    if (clicked) { g.ring(s.x, s.y, '#ffe38a', 18); g.sparkle(s.x, s.y, 10); sfx('relic', 2.2); }
    s.life = 0;
    if (!g.s.wx) g.s.wx = {};
    g.s.wx.stars = (g.s.wx.stars || 0) + (clicked ? 1 : 0);
  }

  /** Klick auf liegenden Sternenstaub sammelt ihn mit ×STAR_CLICK ein. */
  click(x: number, y: number): boolean {
    for (const s of this.stars) {
      if (s.land < 0 || s.life <= 0) continue;
      if (Math.abs(x - s.x) < 12 && Math.abs(y - s.y) < 14) { this.collect(s, true); this.stars = this.stars.filter(q => q.life > 0); return true; }
    }
    return false;
  }

  /** Hinter Dorf und Bergen: Himmel trüben, Regenbogen. */
  renderBack(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view;
    this.haze = null;
    if (v.y0 >= GROUND_Y || this.k <= 0) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = Math.max(v.y0, GROUND_Y - VEIL_TOP);
    const id = this.id;
    if (id === 'regen' || id === 'nebel' || id === 'schnee' || id === 'sturm' || id === 'gewitter') {
      // Wolkendecke: in Stufen grau-lila, oben dichter (Pixel-Look); beim Gewitter fast schwarz
      const st = this.look.style;
      const col = st === 'sand' ? '190,120,80' : st === 'blizzard' ? '200,210,240' : st === 'seafog' ? '150,175,210' : st === 'shimmer' ? '170,140,230' : st === 'glitter' ? '120,170,210' : id === 'schnee' ? '200,200,230' : id === 'nebel' ? '170,160,200' : id === 'sturm' ? '70,74,110' : id === 'gewitter' ? '22,18,44' : '60,60,90';
      const dense = id === 'gewitter' ? 2.5 : id === 'sturm' ? 1.7 : 1;
      // Runde 48: ein weicher Verlauf, fest am Himmel statt an der Kamera (vorher sechs überlappende Streifen: Linien,
      // die beim Scrollen wanderten), der nach oben ausläuft, bevor das All beginnt (vorher harte Kante)
      this.haze = { rgb: col.split(',').map(Number), a: Math.min(0.68, 0.15 * dense) * this.k };
      skyVeil(ctx, x0, w, v.y0, col, y => Math.min(0.68, (0.28 - 0.175 * Math.max(0, y)) * dense) * this.k);
    }
    // dicke Wolken ziehen mit dem Wind über den Himmel (Regen, Sturm, Gewitter)
    if ((id === 'regen' || id === 'sturm' || id === 'gewitter') && hasSheet('sky_cloud')) {
      const n = FX.level === 'low' ? 4 : id === 'regen' ? 6 : 10, span = Math.max(1200, w + 400);
      for (let i = 0; i < n; i++) {
        const x = ((hash(i + 30) * span + this.cloudX * (0.75 + hash(i + 31) * 0.5) - g.camX * 0.15) % span + span) % span + x0 - 200;
        const y = GROUND_Y - 115 - hash(i + 32) * 120;
        if (y + 40 < top) continue;
        const lit = this.flash > 0 && id === 'gewitter' ? this.flash : 0;
        drawSprite(ctx, 'sky_cloud', 'night_' + ((i % 3) + 1), 0, x, y, { scale: 3 + (i % 2), alpha: (0.85 + 0.15 * g.sky.covers(x, y, 3 + (i % 2))) * this.k });
        if (lit > 0.05) drawSprite(ctx, 'sky_cloud', 'day_' + ((i % 3) + 1), 0, x, y, { scale: 3 + (i % 2), alpha: 0.22 * lit * this.k });
      }
    }
    if (this.id === 'regenbogen') {
      const cx = (v.x0 + v.x1) / 2 + 60 - g.camX * 0.05, r0 = Math.max(180, Math.min(320, w * 0.32));
      const cols = ['255,90,90', '255,170,80', '255,230,110', '120,220,130', '110,170,255', '170,120,255'];
      ctx.lineWidth = 5;
      for (let i = 0; i < cols.length; i++) {
        ctx.strokeStyle = `rgba(${cols[i]},${0.4 * this.k})`;
        ctx.beginPath(); ctx.arc(cx, GROUND_Y + 40, r0 - i * 5, Math.PI, 2 * Math.PI); ctx.stroke();
      }
    }
  }

  /** Vor dem Dorf: Regen, Schnee, Nebelschwaden, Sternenstaub. */
  renderFront(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time, k = this.k;
    if (v.y0 >= GROUND_Y) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = Math.max(v.y0, GROUND_Y - VEIL_TOP), h = GROUND_Y - top;
    const many = FX.level === 'low' ? 0.4 : FX.level === 'high' ? 1.6 : 1;
    const style = this.look.style;
    if (this.snowCover > 0) {
      // liegender Schnee auf dem Boden
      const tile = snowTile();
      if (tile) {
        ctx.globalAlpha = Math.min(1, this.snowCover * 1.15);
        for (let x = Math.floor(x0 / SNOW_W) * SNOW_W; x < v.x1; x += SNOW_W) ctx.drawImage(tile, x, GROUND_Y - SNOW_H);
        ctx.globalAlpha = 1;
      }
    }
    if (k > 0 && (this.id === 'regen' || this.id === 'gewitter')) {
      const heavy = this.id === 'gewitter' ? 1.7 : 1;
      const n = Math.round(140 * FALL_N * many * k * heavy), span = w + 160;
      // der Wind treibt den Regen schräg: Tropfen wandern seitlich mit, schräge Striche ab mittlerem Wind
      const drift = this.wind * 160, slant = Math.abs(this.wind) > 0.3 ? Math.sign(this.wind) : 0;
      ctx.fillStyle = this.flash > 0.3 ? 'rgba(180,190,250,0.62)' : 'rgba(160,190,255,0.55)';
      for (let i = 0; i < n; i++) {
        if (style === 'glitter') ctx.fillStyle = i % 3 === 0 ? 'rgba(200,150,255,0.7)' : 'rgba(120,240,230,0.6)';
        const sp = (260 + hash(i) * 120) * (heavy > 1 ? 1.25 : 1);
        const fy = (hash(i + 7) * VEIL_TOP + t * sp) % VEIL_TOP;
        if (hiddenFall(fy, v.y0, i)) continue;
        const x = wrapX(hash(i + 3) * span + t * 40 + fy / sp * drift, span, x0 - 80);
        const y = fy + GROUND_Y - VEIL_TOP;
        if (slant) { ctx.fillRect(Math.round(x), Math.round(y), 1, 3); ctx.fillRect(Math.round(x) + slant, Math.round(y) + 3, 1, 3); }
        else ctx.fillRect(Math.round(x), Math.round(y), 1, 5);
        if (y > GROUND_Y - 6 && i % 3 === 0) { ctx.fillRect(Math.round(x) - 1, GROUND_Y - 2, 1, 1); ctx.fillRect(Math.round(x) + 1, GROUND_Y - 2, 1, 1); }
      }
    }
    if (k > 0 && this.id === 'sturm') {
      // Windstreifen: helle, lange Striche jagen waagerecht durchs Bild
      const n = Math.round(26 * many * k), span = w + 300, dir = Math.sign(this.wind) || 1;
      for (let i = 0; i < n; i++) {
        const len = 14 + hash(i + 50) * 30, sp = 220 + hash(i + 51) * 200;
        const x = wrapX(hash(i + 52) * span + t * sp * dir, span, x0 - 150);
        const y = GROUND_Y - 6 - hash(i + 53) * Math.min(h, 220) + Math.sin(t * 2 + i) * 3;
        const sc = style === 'sand' ? '240,170,110' : style === 'spray' ? '190,225,255' : '220,230,255';
        ctx.fillStyle = `rgba(${sc},${(style === 'sand' || style === 'blizzard' ? 0.18 : 0.1) + 0.12 * hash(i + 54)})`;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(len), 1);
      }
    }
    if (k > 0 && this.id === 'schnee') {
      const n = Math.round(110 * FALL_N * many * k * (style === 'heavysnow' ? 1.8 : style === 'frost' ? 0.5 : 1)), span = w + 80;
      for (let i = 0; i < n; i++) {
        const sp = 18 + hash(i) * 18;
        const fy = (hash(i + 7) * VEIL_TOP + t * sp) % VEIL_TOP;
        if (hiddenFall(fy, v.y0, i)) continue;
        const x = wrapX(hash(i + 3) * span + Math.sin(t * 0.8 + i) * 10 + fy / sp * this.wind * 40, span, x0 - 40);
        const y = fy + GROUND_Y - VEIL_TOP;
        ctx.fillStyle = i % 4 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(220,230,255,0.75)';
        if (style === 'glitter') {
          const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.7);
          ctx.fillStyle = i % 2 ? `rgba(126,240,224,${(0.4 + 0.6 * tw).toFixed(2)})` : `rgba(200,168,255,${(0.4 + 0.6 * tw).toFixed(2)})`;
        } else if (style === 'frost') ctx.fillStyle = 'rgba(200,225,255,0.7)';
        const sz = style === 'frost' ? 1 : i % 5 === 0 ? 2 : 1;
        if (hasAnim('weather', 'snow') && sz === 2) drawSprite(ctx, 'weather', 'snow', t + i, x, y);
        else ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
    }
    if (k > 0 && this.id === 'nebel') {
      // Nebelschwaden: breite, flache Bänder ziehen langsam vorbei
      for (let i = 0; i < 7; i++) {
        const bw = 220 + hash(i) * 200, span = w + bw * 2;
        const x = wrapX(hash(i + 11) * span + t * (6 + hash(i + 2) * 8), span, x0 - bw);
        const y = GROUND_Y - 8 - hash(i + 5) * 70;
        const mist = mistTile(style === 'seafog' ? '190,215,240' : style === 'shimmer' ? '200,170,255' : style === 'frost' ? '225,240,255' : '210,200,235');
        if (!mist) continue;
        ctx.globalAlpha = Math.min(1, 0.2 * k * (style === 'seafog' ? 1.6 : 1));
        ctx.drawImage(mist, Math.round(x), Math.round(y - MIST_H / 2), Math.round(bw), MIST_H);
        ctx.globalAlpha = 1;
      }
    }
    if (k > 0 && style) this.renderStyle(ctx, style, x0, w, h, many);
    this.renderBolts(ctx, x0, w);
    for (const s of this.stars) {
      if (s.land < 0) {
        const q = Math.min(1, s.t / 1.2), x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q;
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = `rgba(255,230,150,${0.8 - j * 0.13})`;
          ctx.fillRect(Math.round(x - (s.tx - s.x) * 0.03 * j), Math.round(y - (s.ty - s.y) * 0.03 * j), 2, 2);
        }
        glow(ctx, x, y, 10, '255,227,138', 0.6);
      } else {
        const al = Math.min(1, (s.life - s.land) / 1.5);
        const bob = Math.sin(t * 3 + s.ph) * 1.5;
        glow(ctx, s.x, s.y - 3 + bob, 14 + 3 * Math.sin(t * 4 + s.ph), '255,227,138', 0.55 * al);
        this.g.sky.lights.push([s.x, s.y, 26, 0.7 * al]);
        if (hasAnim('weather', 'stardust')) drawSprite(ctx, 'weather', 'stardust', t + s.ph, s.x, s.y - 4 + bob, { alpha: al });
        else {
          ctx.globalAlpha = al;
          ctx.fillStyle = '#ffe38a'; ctx.fillRect(s.x - 2, s.y - 6 + bob, 4, 4);
          ctx.fillStyle = '#fff'; ctx.fillRect(s.x - 1, s.y - 5 + bob, 2, 2);
          if (Math.floor(t * 4 + s.ph) % 2 === 0) { ctx.fillStyle = '#ffe38a'; ctx.fillRect(s.x - 4, s.y - 4 + bob, 1, 1); ctx.fillRect(s.x + 3, s.y - 7 + bob, 1, 1); }
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  /** Biom-Wetter: Sandsturm, Schneesturm, Laubwirbel, Gischt, Glitzern (nur Optik, Runde 10). */
  private renderStyle(ctx: CanvasRenderingContext2D, style: string, x0: number, w: number, h: number, many: number) {
    const g = this.g, t = g.time, k = this.k, dir = Math.sign(this.wind) || 1;
    if (style === 'sand') {
      // warmer Staubschleier, unten dichter, dazu fliegende Sandkörner
      const gr = ctx.createLinearGradient(0, GROUND_Y - 220, 0, GROUND_Y);
      gr.addColorStop(0, 'rgba(215,140,85,0)'); gr.addColorStop(1, `rgba(215,140,85,${0.27 * k})`);
      ctx.fillStyle = gr;
      ctx.fillRect(x0, GROUND_Y - 220, w, 220);
      const n = Math.round(260 * many * k), span = w + 200;
      for (let i = 0; i < n; i++) {
        const sp = 160 + hash(i + 70) * 220;
        const x = wrapX(hash(i + 71) * span + t * sp * dir, span, x0 - 100);
        const y = GROUND_Y - 2 - hash(i + 72) * Math.min(h, 160) + Math.sin(t * 3 + i) * 4;
        ctx.fillStyle = i % 3 ? 'rgba(240,190,120,0.7)' : 'rgba(200,120,70,0.7)';
        ctx.fillRect(Math.round(x), Math.round(y), i % 4 ? 2 : 4, 1);
      }
    } else if (style === 'blizzard') {
      skyVeil(ctx, x0, w, g.view.y0, '230,238,255', () => 0.18 * k);
      const n = Math.round(240 * FALL_N * many * k), span = w + 200;
      for (let i = 0; i < n; i++) {
        const sp = 140 + hash(i + 80) * 160;
        const fy = (hash(i + 81) * VEIL_TOP + t * (30 + hash(i) * 30)) % VEIL_TOP;
        if (hiddenFall(fy, g.view.y0, i)) continue;
        const x = wrapX(hash(i + 82) * span + t * sp * dir, span, x0 - 100);
        ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.85)' : 'rgba(210,225,255,0.7)';
        ctx.fillRect(Math.round(x), Math.round(fy + GROUND_Y - VEIL_TOP), i % 5 ? 3 : 5, i % 3 ? 1 : 2);
      }
    } else if (style === 'leaves') {
      // bunte Blätter wirbeln durchs Dorf (beim Herbststurm viele, beim Herbstregen ein paar)
      const n = Math.round((this.id === 'sturm' ? 90 : 24) * many * k), span = w + 160;
      const cols = ['#c0702a', '#a04a2a', '#d08a3a', '#e0b040'];
      for (let i = 0; i < n; i++) {
        const sp = (this.id === 'sturm' ? 120 : 30) + hash(i + 90) * 60;
        const x = wrapX(hash(i + 91) * span + t * sp * dir, span, x0 - 80);
        const y = GROUND_Y - 4 - ((hash(i + 92) * Math.min(h, 200) + Math.sin(t * 2 + i) * 18 + t * 12) % Math.min(h, 200));
        ctx.fillStyle = cols[i % 4];
        const flip = Math.sin(t * 6 + i) > 0;
        ctx.fillRect(Math.round(x), Math.round(y), flip ? 3 : 2, flip ? 2 : 3);
      }
    } else if (style === 'spray') {
      // Gischt: feine Tropfen fliegen tief über den Boden
      const n = Math.round(90 * many * k), span = w + 200;
      for (let i = 0; i < n; i++) {
        const sp = 200 + hash(i + 100) * 160;
        const x = wrapX(hash(i + 101) * span + t * sp * dir, span, x0 - 100);
        const y = GROUND_Y - 3 - hash(i + 102) * 70 - Math.abs(Math.sin(t * 2 + i)) * 10;
        ctx.fillStyle = i % 2 ? 'rgba(220,240,255,0.6)' : 'rgba(150,200,240,0.5)';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    } else if (style === 'shimmer' || (style === 'glitter' && this.id === 'regen')) {
      // Kristall-Glitzern blitzt im Nebel / Regen auf
      const n = Math.round(40 * many * k);
      for (let i = 0; i < n; i++) {
        const tw = Math.sin(t * 3 + i * 2.3);
        if (tw < 0.6) continue;
        const x = wrapX(hash(i + 110) * w, w, x0), y = GROUND_Y - 4 - hash(i + 111) * Math.min(h, 160);
        ctx.fillStyle = i % 2 ? '#7ef0e0' : '#e0c8ff';
        ctx.globalAlpha = (tw - 0.6) * 2.5 * k;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Blitze und das kurze Aufleuchten des ganzen Himmels. */
  private renderBolts(ctx: CanvasRenderingContext2D, x0: number, w: number) {
    if (this.flash > 0.02) {
      // Runde 27 (Wunsch der Person: keine „Flashbangs“): der Himmel leuchtet nur leise lila auf
      skyVeil(ctx, x0, w, this.g.view.y0, '150,130,210', () => SKY_FLASH * this.flash);
    }
    for (const b of this.bolts) {
      // flackert zweimal: an, kurz aus, wieder an, dann weg
      const on = b.t < 0.12 || (b.t > 0.18 && b.t < 0.34);
      if (!on) continue;
      const a = b.t < 0.12 ? 1 : 0.7;
      const line = (pts: [number, number][], wd: number, col: string) => {
        ctx.fillStyle = col;
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let s = 0; s <= steps; s++) ctx.fillRect(Math.round(ax + (bx - ax) * s / steps), Math.round(ay + (by - ay) * s / steps), wd, wd);
        }
      };
      line(b.pts, 3, `rgba(150,130,230,${0.35 * a})`);
      line(b.branch, 2, `rgba(150,130,230,${0.25 * a})`);
      line(b.pts, 1, `rgba(228,218,255,${0.85 * a})`);
      line(b.branch, 1, `rgba(210,200,250,${0.6 * a})`);
      glow(ctx, b.x, GROUND_Y - 4, 34, '200,180,250', 0.4 * a);
      this.g.sky.lights.push([b.x, GROUND_Y - 60, 160, 0.45 * a]);
    }
  }
}
