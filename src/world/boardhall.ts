/**
 * Runde 20 „Design-Rundgang“ (nur Optik): Das Nagelbrett stand in einer leeren lila Fläche unter dem Feld, mit
 * einer harten Linie an der Feld-Unterkante. Jetzt steht es in einer Brett-Halle: Fels drumherum (setzt das
 * Gestein neben dem Feld fort), eine ausgehöhlte Halle mit unregelmäßigen, abgerundeten Wänden, Tropfsteinen an
 * der Decke, Grubenholz-Stützen, hängenden Laternen und einem Boden mit Lore, Fässern und Erz-Häufchen.
 *
 * Kein Einfluss auf Spielwerte: kein `rnd()`, nichts in `update`, alles aus Lage + Hash + Zeit.
 * Statische Teile liegen in einem Bild-Zwischenspeicher (neu nur, wenn sich die Halle verändert), je Bild kommen
 * nur Laternen, Lichtpunkte und Staub dazu. Vergleich mit dem alten Aussehen: `?halle=0` bzw. `game.boardHall.on = false`.
 */
import { runAll, runSlice, sliceValue, type Job } from './slicejob';
import { drawSprite, hasAnim, sheets } from '../assets';
import { BLOCK } from './field';
import { seamless } from './rockart';
import { glowPx } from './glow';
import { SLOT_W, SLOT_H, BIG_H, SLOT_SCALE } from './plinko';
import type { Game } from './game';
import { Spielstube } from './spielstube';
import { STUBE_PAD } from '../data/spielstube';
import { ROCK_CELL, WALL_CELL, slabJob, underJob, sideJob, keepSide, planSide, SIDE_CHUNK, UNDER_SIDE, UNDER_BELOW } from './underrock';

/** fester Pseudo-Zufall 0..1 aus ganzen Zahlen */
export function hallHash(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Wie weit die Hallen-Wand bei Höhe y (relativ zur Decke 0 … Boden h) nach innen springt: runde Ecken + leichtes Ausfransen. */
export function wallInset(y: number, h: number, side: number, corner = 36): number {
  let d = 0;
  if (y < corner) { const u = corner - y; d += corner - Math.sqrt(Math.max(0, corner * corner - u * u)); }
  const cb = corner * 0.6, yb = h - y;
  if (yb < cb) { const u = cb - yb; d += cb - Math.sqrt(Math.max(0, cb * cb - u * u)); }
  const k = Math.floor(y / 4);
  // weiche, aber nicht gleichmäßige Kante: zwei Wellen + kleine Stufe je 4 px
  const wave = Math.sin(k * 0.37 + side * 2.1) * 3 + Math.sin(k * 0.11 + side * 5.3) * 5 + Math.sin(k * 0.043 + side) * 6;
  return Math.max(0, Math.round(d + wave + 8 + hallHash(k, side * 31 + 7) * 3));
}

/** Abstand der Grubenholz-Stützen von der Hallen-Kante (Runde 44: auch die Spielstube richtet sich danach). */
export const POST_IN = 22;
/** So hoch reicht die Stütze vor der Stuben-Vertäfelung (neu gemalt über Täfelung und Teppich). */
export const STUBE_POST_H = 64;

/** Grubenholz-Stützen (je Seite eine), auf Wunsch mit Kopfbalken, Strebe und Fuß-Stein. */
function drawPosts(x: CanvasRenderingContext2D, sideX: number[], top: number, bot: number, head: boolean) {
  const post = sheets.shaft_wall?.animations.post ? 'post' : null;
  for (const [i, sx] of sideX.entries()) {
    if (post) for (let y = top; y < bot; y += BLOCK) {
      const hgt = Math.min(BLOCK, bot - y);
      x.save(); x.beginPath(); x.rect(sx - 8, y, 16, hgt); x.clip();
      drawSprite(x, 'shaft_wall', 'post', 0, sx, y + BLOCK / 2);
      x.restore();
    } else { x.fillStyle = '#6e4420'; x.fillRect(sx - 3, top, 6, bot - top); x.fillStyle = '#3a2210'; x.fillRect(sx + 2, top, 1, bot - top); }
    if (head) {
      // Kopfbalken nach innen + Strebe
      const dir = i === 0 ? 1 : -1, len = 34;
      const bx = dir > 0 ? sx - 4 : sx - len + 4;
      x.fillStyle = '#1a0f2c'; x.fillRect(bx - 1, top, len + 2, 7);
      x.fillStyle = '#6e4420'; x.fillRect(bx, top, len, 5);
      x.fillStyle = '#d08a2a'; x.fillRect(bx, top, len, 1);
      x.fillStyle = '#3a2210'; x.fillRect(bx, top + 4, len, 1);
      for (let s = 0; s < 14; s++) {
        x.fillStyle = '#5a3818'; x.fillRect(sx + dir * (3 + s), top + 5 + 14 - s, 2, 2);
        x.fillStyle = '#2a1608'; x.fillRect(sx + dir * (3 + s), top + 7 + 14 - s, 2, 1);
      }
    }
    // Fuß-Stein
    x.fillStyle = '#1a0f2c'; x.fillRect(sx - 6, bot - 4, 12, 4);
    x.fillStyle = '#2a1f3a'; x.fillRect(sx - 5, bot - 3, 10, 3);
    x.fillStyle = '#4a3a5e'; x.fillRect(sx - 5, bot - 3, 10, 1);
  }
}

export interface HallBox { L: number; R: number; top: number; floor: number }

/** Grenzen der Halle aus Brett, Tiefbrett und Automat. */
export function hallBox(boardL: number, boardR: number, top: number, bottom: number, slotL: number | null, deepL?: number, deepR?: number, extra = 0): HallBox {
  let l = Math.min(boardL, deepL ?? boardL, slotL ?? boardL), r = Math.max(boardR, deepR ?? boardR);
  // symmetrisch um die Brett-Mitte, damit die Halle ruhig wirkt
  const c = (boardL + boardR) / 2, half = Math.max(c - l, r - c) + Math.max(72, Math.round((boardR - boardL) * 0.16)) + extra;
  l = Math.floor((c - half) / 4) * 4; r = Math.ceil((c + half) / 4) * 4;
  return { L: l, R: r, top, floor: Math.round(bottom + 12) };
}

const ROCK_DEPTHS: [number, string][] = [[0, 'dirt'], [12, 'loam'], [30, 'stone'], [60, 'hardstone'], [100, 'obsidian'], [150, 'magma']];
function wallRock(depth: number): string {
  let r = 'stone';
  for (const [d, n] of ROCK_DEPTHS) if (depth >= d) r = n;
  return r;
}

/** Saat der Fels-Kulisse (gleich wie das Bild um die Halle). */
const SIDE_SEED = 0x5eed;

/** Saum Feld → Halle (Runde 30): so weit über/unter der Feld-Unterkante und seitlich über Feld/Halle hinaus. */
export const SEAM_UP = 44, SEAM_DOWN = 40, SEAM_SIDE = 760, SEAM_GAP = 44;

/** Saum-Profil (rein, getestet): Oberkante `top` (px über der Kante, 0…14) und Unterkante `bot` (px darunter) je 2-px-Spalte. */
export function seamProfile(wx: number, gapDist: number): { top: number; bot: number } {
  const k = Math.floor(wx / 2), h = hallHash(k >> 1, 41);
  let top = Math.round(6 + Math.sin(wx * 0.037) * 4 + Math.sin(wx * 0.11 + 2) * 2 + h * 2);
  let bot = Math.round(12 + Math.sin(wx * 0.029 + 1) * 5 + Math.sin(wx * 0.09) * 3 + hallHash(k >> 2, 43) * 3);
  const tip = hallHash(k >> 1, 47);
  if (tip > 0.93) bot += 6 + Math.round(hallHash(k >> 1, 49) * 8); // Tropfstein
  // zur freien Mitte hin rund auslaufen
  if (gapDist < SEAM_GAP + 16) {
    const q = Math.max(0, (gapDist - SEAM_GAP) / 16);
    top = Math.round(top * q); bot = Math.round(bot * q);
  }
  return { top: Math.max(0, Math.min(14, top)), bot: Math.max(0, bot) };
}

function paintSeam(W: number, H: number, ox: number, oy: number, edge: number, cx: number, pat: CanvasPattern, patTop: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  const ey = edge - oy; // Kante im Bild
  // Schatten nach oben ins Feld (weich, dunkel)
  const sh = x.createLinearGradient(0, 0, 0, ey);
  sh.addColorStop(0, 'rgba(34,24,40,0)'); sh.addColorStop(0.55, 'rgba(34,24,40,0.3)'); sh.addColorStop(1, 'rgba(34,24,40,0.7)');
  for (let px = 0; px < W; px += 2) {
    const gd = Math.abs(px + ox - cx);
    if (gd < SEAM_GAP) continue;
    const q = Math.min(1, (gd - SEAM_GAP) / 24);
    x.globalAlpha = q; x.fillStyle = sh; x.fillRect(px, 0, 2, ey);
  }
  x.globalAlpha = 1;
  // Fels-Körper mit dem Muster der Halle (gleiche Lage wie in der Welt)
  pat.setTransform(new DOMMatrix().translate(-ox, patTop - oy));
  for (let px = 0; px < W; px += 2) {
    const wx = px + ox, gd = Math.abs(wx - cx);
    if (gd < SEAM_GAP) continue;
    const { top, bot } = seamProfile(wx, gd);
    if (top + bot <= 0) continue;
    x.fillStyle = pat; x.fillRect(px, ey - top, 2, top + bot);
    // Kante oben: dunkle Fuge, darauf zarter Kiesel-Schimmer
    x.fillStyle = 'rgba(4,2,10,0.55)'; x.fillRect(px, ey - top - 1, 2, 1);
    if (hallHash(Math.floor(wx / 2), 53) > 0.82) { x.fillStyle = 'rgba(170,140,190,0.22)'; x.fillRect(px, ey - top, 1, 1); }
    // unten: warmer Licht-Saum der Halle + kleine Spitze
    x.fillStyle = 'rgba(255,200,150,0.13)'; x.fillRect(px, ey + bot - 1, 2, 1);
    if (bot > 10) { x.fillStyle = pat; x.fillRect(px + (wx & 2 ? 0 : 1), ey + bot, 1, 2); }
  }
  // Moos-Polster und Wurzel-Fäden hier und da (gemütlich, dunkel)
  for (let wx = Math.ceil(ox / 6) * 6; wx < ox + W; wx += 6) {
    const gd = Math.abs(wx - cx);
    if (gd < SEAM_GAP + 16) continue;
    const h = hallHash(Math.floor(wx / 6), 59), px = wx - ox;
    const { top, bot } = seamProfile(wx, gd);
    if (h > 0.86) { x.fillStyle = 'rgba(70,96,64,0.55)'; x.fillRect(px, ey - top - 1, 4, 1); x.fillStyle = 'rgba(110,140,90,0.35)'; x.fillRect(px + 1, ey - top - 2, 2, 1); }
    else if (h < 0.06) { x.fillStyle = 'rgba(60,44,40,0.7)'; const len = 3 + Math.floor(hallHash(Math.floor(wx / 6), 61) * 6); x.fillRect(px + 1, ey + bot, 1, len); x.fillRect(px + 2, ey + bot + len, 1, 2); }
  }
  return c;
}

export class BoardHall {
  on = true;
  private cache: HTMLCanvasElement | null = null;
  private cacheKey = '';
  private solidPat: CanvasPattern | null = null;
  private solidKey = '';
  /** Runde 29: Deko im Fels um und unter der Halle (Schichten, Kristalle, Grotten). */
  under = true;
  private underImg: HTMLCanvasElement | null = null;
  private underKey = '';
  /** Runde 30: weicher Fels-Saum zwischen Feld und Halle (statt gerader Schnittkante). */
  seam = true;
  /** Runde 43: Fels-Kulisse links/rechts neben dem Feld und ringsum (Vergleich `?seitenfels=0`) */
  sides = true;
  private solidCv: HTMLCanvasElement | null = null;
  private chunks = new Map<string, { key: string; look: string; cv: HTMLCanvasElement; used: number }>();
  private seamImg: HTMLCanvasElement | null = null;
  private seamKey = '';
  /** Runde 25: die Halle als gemütliche Spielstube (Möbel, Los-Bude, Klavier, Lichterketten). */
  stube: Spielstube;
  constructor(private g: Game) {
    if (typeof location !== 'undefined' && /[?&]halle=0/.test(location.search)) this.on = false;
    if (typeof location !== 'undefined' && /[?&]unterfels=0/.test(location.search)) this.under = false;
    if (typeof location !== 'undefined' && /[?&]saum=0/.test(location.search)) this.seam = false;
    if (typeof location !== 'undefined' && /[?&]seitenfels=0/.test(location.search)) this.sides = false;
    this.stube = new Spielstube(g);
  }
  /** Zwischenspeicher verwerfen (nach Umschalten der Stube). */
  reset() { this.cacheKey = ''; }

  box(): HallBox {
    const g = this.g, px = g.px as unknown as { slotBox?: () => { cx: number }; build?: number };
    let slotL: number | null = null;
    if (px?.slotBox) slotL = px.slotBox().cx - SLOT_W * SLOT_SCALE / 2 - 6;
    const d = g.deep as unknown as { on: boolean; left: number; right: number };
    return hallBox(g.boardLeft, g.boardRight, g.field.height, g.boardBottom(), slotL, d.on ? d.left : undefined, d.on ? d.right : undefined, this.stube?.on ? STUBE_PAD : 0);
  }

  /** Gesteins-Muster (dunkel wie der Fels neben dem Feld ganz unten). */
  private pattern(ctx: CanvasRenderingContext2D, rock: string, dark: number, back: boolean): HTMLCanvasElement {
    const COLS = 16, ROWS = 8;
    const c = document.createElement('canvas');
    c.width = COLS * BLOCK; c.height = ROWS * BLOCK;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const sheet = back && sheets.cave_wall?.animations[rock] ? 'cave_wall' : seamless('block');
    const an = sheets[sheet]?.animations[rock] ? rock : 'stone';
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      const h = (r * 7919 + col * 104729) >>> 0;
      const a = sheets[sheet]?.animations[an];
      const fr = a && a.frames.length > 1 ? h % a.frames.length : 0;
      drawSprite(x, sheet, an, 0, col * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, { frame: fr, flip: h % 2 === 0 });
    }
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgba(8,4,18,${dark})`;
    x.fillRect(0, 0, c.width, c.height);
    void ctx;
    return c;
  }

  /** Zeichnet Fels und Halle (vor dem Brett). */
  render(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, v = g.view, f = g.field;
    const b = this.box();
    const depth = f.depth0 + f.span;
    const rock = wallRock(depth);
    // fester Fels drumherum
    const sk = `${rock}|${!!sheets.block}|${!!sheets.cave_wall}|${seamless('block')}`;
    if (sk !== this.solidKey || !this.solidPat) {
      this.solidCv = this.pattern(ctx, rock, 0.86, false);
      this.solidPat = ctx.createPattern(this.solidCv, 'repeat');
      this.solidKey = sk;
      this.cacheKey = '';
    }
    const pad = 48;
    const bx0 = b.L - pad, bx1 = b.R + pad, by1 = b.floor + 40;
    const sideOn = this.sides && this.under;
    g.fog.sideClear = sideOn;
    this.sideAt = sideOn ? [bx0, b.top] : null;
    if (sideOn) this.renderSides(ctx, b, bx0, bx1, by1, sk);
    this.pushLights(b);
    if (v.y1 < b.top || v.y0 > b.floor + 400) return;
    if (this.solidPat && !sideOn) {
      this.solidPat.setTransform(new DOMMatrix().translate(0, b.top));
      ctx.fillStyle = this.solidPat;
      const top = b.top + 3; // die dunkle Linie unter dem Fels neben dem Feld bleibt
      if (bx0 > v.x0) ctx.fillRect(v.x0, top, bx0 - v.x0, v.y1 - top);
      if (v.x1 > bx1) ctx.fillRect(bx1, top, v.x1 - bx1, v.y1 - top);
      if (v.y1 > by1) ctx.fillRect(bx0, by1, bx1 - bx0, v.y1 - by1);
      // Feld-Unterkante (zwischen Feld-Rand und Halle): Fels bis an die Unterkante
      const fl = f.left, fr = f.left + f.width;
      if (fl < bx0) ctx.fillRect(fl, b.top, bx0 - fl, 3);
      if (fr > bx1) ctx.fillRect(bx1, b.top, fr - bx1, 3);
    }
    // Runde 29: Fels um und unter der Halle mit dezenter Deko statt leerer dunkler Fläche
    if (this.under) {
      const W = bx1 - bx0 + 2 * UNDER_SIDE, H = by1 - b.top + UNDER_BELOW;
      // Bild hängt nur von Größe und Halle ab (nicht von der Lage): wächst das Feld, wandert es mit, statt neu gemalt zu werden
      const uk = `${W}|${H}|${bx1 - bx0}|${by1 - b.top}|${sideOn}`;
      if (uk !== this.underKey || !this.underImg) {
        // Runde 45: neues Bild in Häppchen (am Stück ~0,5 s), bis dahin bleibt das alte mittig stehen
        if (this.underJobKey !== uk) { this.underJobKey = uk; this.underJob = underJob(W, H, { x: UNDER_SIDE, y: 0, w: bx1 - bx0, h: by1 - b.top }, SIDE_SEED, !sideOn); }
        if (this.underJob) {
          const done = this.underImg && typeof performance !== 'undefined' ? sliceValue(this.underJob) : runAll(this.underJob);
          if (done) { this.underImg = done; this.underKey = uk; this.underJob = null; this.underJobKey = ''; }
        }
      }
      const uW = this.underImg!.width, ux = bx0 - UNDER_SIDE + Math.round((W - uW) / 2);
      if (ux < v.x1 && ux + uW > v.x0 && b.top < v.y1 && b.top + this.underImg!.height > v.y0) {
        const sm0 = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.underImg!, ux, b.top);
        ctx.imageSmoothingEnabled = sm0;
      }
    }
    // Halle aus dem Zwischenspeicher
    const pxo = g.px as unknown as { slotOn?: () => boolean };
    const key = `${sk}|${b.L}|${b.R}|${b.top}|${b.floor}|${!!sheets.shaft_wall}|${!!sheets.cave_deco}|${!!sheets.env_small}|${this.stube.on}|${!!sheets.stube}|${!!pxo.slotOn?.()}|${g.boardLeft}|${g.boardRight}|${g.race.shown()}`;
    // Runde 43: gleiche Breite (Feld wächst, neue Ebene): neue Halle in Häppchen, bis dahin die alte an neuer Stelle
    // (Runde 47: auch wenn das Brett breiter wird, die alte Halle steht dann kurz in der Mitte)
    const same = `${this.stube.on}`;
    if (key !== this.cacheKey || !this.cache) {
      if (this.cache && same === this.sameKey && typeof performance !== 'undefined') {
        if (this.jobKey !== key) { this.jobKey = key; this.job = this.bake(ctx, b, rock); }
        if (this.job && runSlice(this.job)) { this.job = null; this.jobKey = ''; this.cache = this.lastBake!; this.cacheKey = key; }
      } else {
        this.job = null; this.jobKey = '';
        this.cache = runAll(this.bake(ctx, b, rock)); this.cacheKey = key;
      }
      this.sameKey = same;
    }
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.cache, bx0 + Math.round((bx1 - bx0 - this.cache.width) / 2), b.top);
    ctx.imageSmoothingEnabled = sm;
    this.renderLive(ctx, b);
    this.stube.render(ctx);
  }

  private underJob: Job<HTMLCanvasElement> | null = null;
  private underJobKey = '';
  private job: Job<HTMLCanvasElement> | null = null;
  private jobKey = '';
  private sameKey = '';
  private lastBake: HTMLCanvasElement | null = null;
  /** Statische Halle: Rückwand, Fels mit Kante, Decke mit Tropfsteinen, Stützen, Boden, Deko. */
  private *bake(ctx: CanvasRenderingContext2D, b: HallBox, rock: string): Job<HTMLCanvasElement> {
    const pad = 48;
    const W = b.R - b.L + 2 * pad, H = b.floor - b.top + 40;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const ox = b.L - pad; // Welt -> Bild: (wx - ox, wy - b.top)
    const hH = b.floor - b.top;
    yield;
    // Rückwand (dunkler Fels, oben etwas heller vom Brett-Licht)
    const back = x.createPattern(this.pattern(ctx, rock, 0.5, true), 'repeat')!;
    x.fillStyle = back;
    x.fillRect(0, 0, W, H);
    const gr = x.createLinearGradient(0, 0, 0, hH);
    gr.addColorStop(0, 'rgba(10,5,22,0.55)');
    gr.addColorStop(0.35, 'rgba(10,5,22,0.15)');
    gr.addColorStop(1, 'rgba(10,5,22,0.35)');
    x.fillStyle = gr;
    x.fillRect(0, 0, W, hH);
    yield;
    // warmer Raum-Schein (das Brett und die Laternen beleuchten die Rückwand), auch bei dunklem Tiefen-Gestein
    {
      const rg = x.createRadialGradient(W / 2, hH * 0.55, 10, W / 2, hH * 0.55, Math.max(W, hH) * 0.6);
      // Runde 25: als Spielstube wärmer (Lampenlicht statt kühlem Lila)
      const warm = this.stube.on && !!sheets.stube;
      rg.addColorStop(0, warm ? 'rgba(96,56,44,0.55)' : 'rgba(70,48,80,0.5)');
      rg.addColorStop(0.6, warm ? 'rgba(64,36,40,0.26)' : 'rgba(50,30,64,0.22)');
      rg.addColorStop(1, 'rgba(40,24,56,0)');
      x.globalCompositeOperation = 'lighter';
      x.fillStyle = rg;
      x.fillRect(0, 0, W, hH);
      x.globalCompositeOperation = 'source-over';
    }
    yield;
    // fester Fels: links/rechts der unregelmäßigen Wand und unter dem Boden
    const solid = x.createPattern(this.pattern(ctx, rock, 0.86, false), 'repeat')!;
    const wl: number[] = [], wr: number[] = [];
    for (let y = 0; y < hH; y += 4) {
      const cr = Math.max(36, Math.round(hH * 0.22)), il = wallInset(y, hH, 0, cr), ir = wallInset(y, hH, 1, cr);
      wl.push(b.L - ox + il); wr.push(b.R - ox - ir);
    }
    const inside = (px: number, py: number) => { const k = py >> 2; return py < hH && k < wl.length && px >= wl[k] && px < wr[k]; };
    yield;
    // Runde 31: Rückwand mit Tiefe: große, flache Fels-Platten und Schatten an Wänden und Decke
    if (this.under) {
      yield* slabJob(x, W, hH, WALL_CELL, 0x7a11, 0.6, ox, b.top, inside);
      const ao = (x0: number, dir: number) => {
        const g2 = x.createLinearGradient(x0, 0, x0 + dir * 46, 0);
        g2.addColorStop(0, 'rgba(6,3,12,0.55)'); g2.addColorStop(1, 'rgba(6,3,12,0)');
        x.fillStyle = g2; x.fillRect(Math.min(x0, x0 + dir * 46), 0, 46, hH);
      };
      ao(Math.min(...wl), 1); ao(Math.max(...wr), -1);
      const gc = x.createLinearGradient(0, 0, 0, 40);
      gc.addColorStop(0, 'rgba(6,3,12,0.5)'); gc.addColorStop(1, 'rgba(6,3,12,0)');
      x.fillStyle = gc; x.fillRect(0, 0, W, 40);
    }
    x.fillStyle = solid;
    for (let k = 0; k < wl.length; k++) {
      x.fillRect(0, k * 4, wl[k], 4);
      x.fillRect(wr[k], k * 4, W - wr[k], 4);
    }
    x.fillRect(0, hH, W, H - hH);
    yield;
    // Runde 31: dieselben Fels-Platten wie im Fels drumherum (`underrock`), nahtlos
    if (this.under) yield* slabJob(x, W, H, ROCK_CELL, SIDE_SEED, 1, UNDER_SIDE, 0, (px, py) => !inside(px, py));
    yield;
    // Kante: dunkle Fuge außen, zarter Licht-Saum innen
    for (let k = 0; k < wl.length; k++) {
      const y = k * 4;
      x.fillStyle = 'rgba(4,2,10,0.7)'; x.fillRect(wl[k] - 1, y, 1, 4); x.fillRect(wr[k], y, 1, 4);
      x.fillStyle = 'rgba(255,200,150,0.16)'; x.fillRect(wl[k], y, 1, 4); x.fillRect(wr[k] - 1, y, 1, 4);
      // Stufen zwischen den 4-px-Reihen schließen
      const n = wl[k + 1];
      if (n !== undefined && n !== wl[k]) { x.fillStyle = 'rgba(4,2,10,0.7)'; x.fillRect(Math.min(n, wl[k]) - 1, y + 3, Math.abs(n - wl[k]) + 1, 1); }
      const m = wr[k + 1];
      if (m !== undefined && m !== wr[k]) { x.fillStyle = 'rgba(4,2,10,0.7)'; x.fillRect(Math.min(m, wr[k]), y + 3, Math.abs(m - wr[k]) + 1, 1); }
    }
    yield;
    // Decke: Felsnasen und Tropfsteine (Mitte frei, dort fallen die Kugeln)
    const cx = (b.L + b.R) / 2 - ox;
    x.fillStyle = solid;
    for (let px = 0; px < W; px += 4) {
      const wx = px + ox, k = Math.floor(wx / 4);
      if (Math.abs(px - cx) < 36) continue;
      const hz = hallHash(k, 3);
      // zur Mitte hin flacher (dort fallen die Kugeln), zu den Wänden hin tiefer herabhängender Fels
      const edge = Math.min(1, Math.abs(px - cx) / (W / 2 - pad));
      let d = Math.round(3 + edge * 7 + Math.sin(k * 0.31) * 3 + Math.sin(k * 0.07 + 1) * 4 + hz * 3);
      if (hz > 0.9) d += 6 + Math.round(hallHash(k, 9) * 10); // einzelner Tropfstein
      if (d > 0) { x.fillStyle = solid; x.fillRect(px, 0, 4, d); x.fillStyle = 'rgba(255,200,150,0.12)'; x.fillRect(px, d - 1, 4, 1); x.fillStyle = solid; }
      if (d > 10) { x.fillRect(px + 1, d, 2, 3); x.fillRect(px + 1, d + 3, 1, 2); }
    }
    x.fillStyle = 'rgba(4,2,10,0.5)';
    x.fillRect(0, 0, W, 1);
    yield;
    // Boden: Steinkante mit Licht oben, darunter Fels
    const fy = hH;
    const fl = wl[wl.length - 1] ?? pad, fr = wr[wr.length - 1] ?? W - pad;
    x.fillStyle = '#2a1f3a'; x.fillRect(fl, fy - 3, fr - fl, 3);
    x.fillStyle = '#4a3a5e'; x.fillRect(fl, fy - 3, fr - fl, 1);
    for (let px = Math.ceil(fl / 6) * 6; px < fr; px += 6) {
      const hz = hallHash(Math.floor((px + ox) / 6), 11);
      x.fillStyle = hz > 0.5 ? '#3a2d4c' : '#231a32';
      x.fillRect(px, fy - 2, hz > 0.7 ? 3 : 2, 1);
    }
    yield;
    // Grubenholz: zwei Stützen mit Kopfbalken und Strebe
    const sideX = [b.L - ox + POST_IN, b.R - ox - POST_IN];
    drawPosts(x, sideX, 2, fy - 3, true);
    yield;
    // Boden-Deko: links Erz-Häufchen und Fässer, rechts Lore auf Schienen und Kisten; Pilze/Moos an den Wänden
    const deco = (sheet: string, an: string, wx: number, flip = false) => {
      if (!hasAnim(sheet, an)) return;
      const fh = sheets[sheet].frameH;
      drawSprite(x, sheet, an, 0, wx, fy - 3 - fh / 2 + (sheet === 'env_small' ? 0 : 0), { frame: 0, flip });
    };
    const L0 = fl, R0 = fr, slotRight = this.slotRight() - ox;
    const leftRoom = (this.g.boardLeft - ox) - L0;
    const stube = this.stube.on && !!sheets.stube;
    if (stube) {
      this.stube.bake(x, b, ox, b.top, wl, wr);
      // Runde 44: Stützen stehen vor der Vertäfelung bis auf den Boden, Ränder durchgehend
      drawPosts(x, sideX, fy - 3 - STUBE_POST_H, fy - 3, false);
      this.stube.bakeEnds(x, b, ox);
    }
    // links (neben dem Automaten oft wenig Platz): nur, was hinpasst
    else if (leftRoom > 70) deco('cave_deco', 'coin_pile', L0 + 40);
    if (!stube && leftRoom > 50) deco('cave_deco', 'barrel_old', L0 + 18, true);
    if (!stube && leftRoom > 96 && slotRight < L0 + 60) deco('env_small', 'crate', L0 + 64);
    deco('cave_deco', 'mushroom_glow', L0 + 6);
    if (!stube) deco('cave_deco', 'moss_patch', L0 + 30);
    yield;
    // rechts
    const rightRoom = R0 - (this.g.boardRight - ox);
    if (!stube && rightRoom > 40) {
      if (hasAnim('cave_deco', 'rails')) for (let k = 0; k < 3; k++) deco('cave_deco', 'rails', R0 - 20 - k * 16);
      deco('cave_deco', 'minecart', R0 - 36);
      deco('env_small', 'barrel', R0 - 10);
    }
    deco('cave_deco', 'mushroom_glow', R0 - 4, true);
    if (!stube) deco('cave_deco', 'moss_patch', R0 - 54, true);
    yield;
    // Wurzeln und Tropfsteine an den Decken-Ecken
    if (hasAnim('cozy', 'roots_hang')) { drawSprite(x, 'cozy', 'roots_hang', 0, b.L - ox + 44, 8, { frame: 0 }); drawSprite(x, 'cozy', 'roots_hang', 0, b.R - ox - 44, 8, { frame: 0, flip: true }); }
    if (hasAnim('cave_deco', 'stalactite')) { drawSprite(x, 'cave_deco', 'stalactite', 0, b.L - ox + 62, 10, { frame: 0 }); drawSprite(x, 'cave_deco', 'stalactite', 0, b.R - ox - 70, 10, { frame: 0, flip: true }); }
    void slotRight;
    this.lastBake = c;
    return c;
  }

  private slotRight(): number {
    const px = this.g.px as unknown as { slotBox?: () => { cx: number } };
    return px?.slotBox ? px.slotBox().cx + SLOT_W * SLOT_SCALE / 2 : -1e9;
  }

  /** Laternen an Ketten (sanft, kein Blinken), Licht in der Dunkelheit, Staub im Licht. */
  /**
   * Runde 30 (Wunsch der Person: Übergang Feld → Brett-Halle zu hart): Saum aus Fels an der Feld-Unterkante.
   * Unregelmäßige Oberkante (Krümel werden danach gezeichnet und bleiben sichtbar), herabhängende Felsnasen und
   * Tropfsteine nach unten, Schatten nach oben ins Feld, warmer Licht-Saum von der Halle. In der Mitte frei
   * (dort fallen Erz und Kugeln in den Trichter). Einmal je Halle gemalt, aufgerufen vor dem Nebel.
   */
  renderSeam(ctx: CanvasRenderingContext2D) {
    if (!this.on || !this.seam || !this.solidPat) return;
    const g = this.g, v = g.view, f = g.field, b = this.box();
    const y0 = f.height - SEAM_UP, y1 = f.height + SEAM_DOWN;
    if (v.y1 < y0 || v.y0 > y1) return;
    // Runde 43: mit Fels-Kulisse ringsum nur unter dem Feld (daneben gehen die Platten ohne Kante weiter)
    const side = this.sides && this.under ? 0 : SEAM_SIDE;
    const x0 = Math.floor((Math.min(f.left, side ? b.L : f.left) - side) / 4) * 4, x1 = Math.max(f.left + f.width, side ? b.R : 0) + side;
    const W = x1 - x0, H = y1 - y0, cx = (b.L + b.R) / 2;
    // ohne Höhe im Schlüssel: das Bild hängt nur relativ an der Feld-Kante (Muster-Lage = SEAM_UP), wächst das Feld, wandert es mit
    const key = `${x0}|${W}|${H}|${cx}|${this.solidKey}`;
    if (key !== this.seamKey || !this.seamImg) {
      this.seamImg = paintSeam(W, H, x0, y0, f.height, cx, this.solidPat, b.top);
      this.seamKey = key;
    }
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.seamImg, x0, y0);
    ctx.imageSmoothingEnabled = sm;
  }

  /**
   * Runde 43 (Wunsch der Person: links/rechts vom Feld nur Schwarz, unten nicht durchgängig): Fels-Kulisse in
   * Kacheln überall außerhalb des Felds (ab Feld-Oberkante), im selben Raster wie das Bild um die Halle. Das Bild
   * um die Halle liegt darüber und hat dort die Deko; Kacheln lassen Deko dort und am Feldrand weg. Kacheln
   * werden je Bild nur in einem Zeit-Budget neu gemalt, bis dahin bleibt die alte Kachel stehen.
   */
  private renderSides(ctx: CanvasRenderingContext2D, b: HallBox, bx0: number, bx1: number, by1: number, sk: string) {
    const g = this.g, v = g.view, f = g.field, S = SIDE_CHUNK;
    const base = this.solidCv;
    if (!base || v.y1 < 0) return;
    const fl = f.left, fr = f.left + f.width, fh = f.height;
    const ux = bx0 - UNDER_SIDE, uy = b.top;
    const uw = bx1 - bx0 + 2 * UNDER_SIDE, uh = by1 - b.top + UNDER_BELOW;
    const key = `${sk}|${ux}|${uy}|${uw}|${uh}|${fl}|${fr}|${fh}`;
    const i0 = Math.floor((v.x0 - ux) / S), i1 = Math.floor((v.x1 - ux) / S);
    const j0 = Math.floor((Math.max(0, v.y0) - uy) / S), j1 = Math.floor((v.y1 - uy) / S);
    let busy = false, shown = 0;
    const frame = (this.chunkFrame = (this.chunkFrame + 1) | 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(v.x0, 0, v.x1 - v.x0, Math.max(0, v.y1));
    ctx.rect(fl, 0, fr - fl, fh);
    ctx.clip('evenodd');
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const wx = ux + i * S, wy = uy + j * S;
      if (wy + S <= 0) continue;
      if (wx >= fl + 20 && wx + S <= fr - 20 && wy + S <= fh) continue; // ganz im Feld (am Rand braucht fillSide sie)
      const id = `${i}|${j}`;
      let e = this.chunks.get(id);
      const skip = (px: number, py: number) => {
        const X = wx + px, Y = wy + py;
        if (X > fl - 24 && X < fr + 24 && Y < fh + 24) return true; // Feld + Rand
        return X > ux && X < ux + uw && Y > uy && Y < uy + uh; // dort hat das Bild um die Halle die Deko
      };
      // Runde 45: Das Bild hängt nur am Gestein und daran, welche Deko wegfällt. Wächst das
      // Feld und ändert sich davon nichts, bleibt die Kachel (vorher wurden dann alle neu gemalt).
      let look = e?.look ?? '';
      // Plan nur ausrechnen, wenn er gebraucht wird: fehlende Kacheln warten, bis sie dran sind
      if (e ? e.key !== key : !busy) {
        look = `${sk}|${keepSide(planSide(i, j, SIDE_SEED, S), skip)}`;
        if (e && e.look === look) e.key = key;
      }
      const fresh = e && e.key === key;
      // neu malen in Häppchen (Runde 47: eine Kachel nach der anderen, gemeinsames Budget je Bild); bis dahin alte
      // Kachel bzw. schlichter Fels. Das Gestein-Muster liegt fest zur Halle, darum bleibt die Kachel gleich, wenn das Feld breiter wird
      if (!fresh && !busy) {
        const jk = `${id}|${look}`;
        if (this.sideJobKey !== jk || !this.sideJob) {
          this.sideJobKey = jk;
          this.sideJob = sideJob(i, j, SIDE_SEED, x => {
            const pat = x.createPattern(base, 'repeat');
            if (!pat) return;
            pat.setTransform(new DOMMatrix().translate(UNDER_SIDE - i * S, -j * S));
            x.fillStyle = pat; x.fillRect(0, 0, S, S);
          }, skip, S);
        }
        const cv = typeof performance !== 'undefined' ? sliceValue(this.sideJob) : runAll(this.sideJob);
        if (cv) {
          this.sideJob = null;
          e = { key, look, cv, used: frame };
          this.chunks.set(id, e);
        } else busy = true;
      }
      if (e) { shown++; e.used = frame; ctx.drawImage(e.cv, wx, wy); }
      else if (this.solidPat) {
        this.solidPat.setTransform(new DOMMatrix().translate(bx0, uy));
        ctx.fillStyle = this.solidPat; ctx.fillRect(wx, wy, S, S);
      }
    }
    ctx.imageSmoothingEnabled = sm;
    ctx.restore();
    // Speicher begrenzen: lange nicht gezeigte Kacheln weg
    // Runde 48: nie gezeigte wegwerfen. Weit rausgezoomt sind auf 2560x1440 über 140 im Bild, die wurden sonst endlos neu gemalt.
    const keep = Math.max(110, shown + 20);
    if (this.chunks.size > keep + 30) {
      const old = [...this.chunks.entries()].sort((a, b2) => a[1].used - b2[1].used);
      for (let k = 0; k < old.length - keep; k++) this.chunks.delete(old[k][0]);
    }
  }
  private sideAt: [number, number] | null = null;
  /** Runde 49: das Gestein neben dem Feld als Füllung in Welt-Lage (für die Zungen über die Feld-Kante), sonst null. */
  sideFill(): CanvasPattern | null {
    if (!this.sideAt || !this.solidPat) return null;
    this.solidPat.setTransform(new DOMMatrix().translate(this.sideAt[0], this.sideAt[1]));
    return this.solidPat;
  }
  /** 26.12.: dasselbe Fels-Bild wie neben dem Feld (mit Steinen und Fugen) in die gerade gesetzte Schnittfläche malen. */
  fillSide(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): boolean {
    const pat = this.sideFill();
    if (!pat) return false;
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
    const S = SIDE_CHUNK, ux = this.sideAt![0] - UNDER_SIDE, uy = this.sideAt![1];
    for (let j = Math.floor((y - uy) / S); j * S + uy < y + h; j++) for (let i = Math.floor((x - ux) / S); i * S + ux < x + w; i++) {
      const e = this.chunks.get(`${i}|${j}`);
      if (e) ctx.drawImage(e.cv, ux + i * S, uy + j * S);
    }
    return true;
  }
  private chunkFrame = 0;
  private sideJob: Job<HTMLCanvasElement> | null = null;
  private sideJobKey = '';

  /**
   * Runde 49: Lichter der Halle immer melden, auch wenn die Halle noch unter dem Bildrand liegt. Ihr Schein reicht weit
   * ins Feld hinauf und ging sonst beim Scrollen mit einem Schlag an und aus.
   */
  private pushLights(b: HallBox) {
    const g = this.g, L = g.ambience.lights;
    for (const [lx, ly] of this.lanterns(b)) L.push([Math.round(lx + Math.sin(g.time * 0.9 + lx * 0.05) * 0.8), ly + 2, 110]);
    // die Halle selbst ist ein beleuchteter Raum: weiches Grundlicht über der ganzen Fläche
    const cx = (b.L + b.R) / 2, hw = (b.R - b.L) / 2;
    for (const fx of [-0.55, 0, 0.55]) L.push([cx + fx * hw, (b.top + b.floor) / 2, hw * 0.75]);
    // Pilz-Schein an den Wänden
    L.push([b.L + 12, b.floor - 8, 30], [b.R - 12, b.floor - 8, 30]);
  }

  private renderLive(ctx: CanvasRenderingContext2D, b: HallBox) {
    const g = this.g, t = g.time;
    const spots = this.lanterns(b);
    for (const [lx, ly, len] of spots) {
      if (!g.inView(lx, ly, 60)) continue;
      // leichtes Pendeln am Ende der Kette
      const sw = Math.sin(t * 0.9 + lx * 0.05) * 0.8;
      ctx.fillStyle = '#2a1f3a';
      for (let y = b.top + 2; y < ly - 4; y += 2) ctx.fillRect(Math.round(lx + sw * (y - b.top) / len), y, 1, 1);
      const ex = Math.round(lx + sw);
      if (hasAnim('cozy', 'lantern_hang')) drawSprite(ctx, 'cozy', 'lantern_hang', t + lx * 0.1, ex, ly + 4);
      else { ctx.fillStyle = '#ffd36a'; ctx.fillRect(ex - 2, ly - 2, 4, 5); }
      glowPx(ctx, ex, ly + 2, 26, 'warm', 0.5);
      // feiner Staub im Laternenlicht
      for (let k = 0; k < 4; k++) {
        const p = hallHash(Math.round(lx), k);
        const dx = Math.sin(t * 0.21 + p * 9) * 16, dy = ((t * (3 + p * 3) + p * 50) % 40) - 10;
        ctx.fillStyle = `rgba(255,220,170,${0.25 + 0.2 * Math.sin(t * 0.7 + p * 6)})`;
        ctx.fillRect(Math.round(ex + dx), Math.round(ly + 6 + dy), 1, 1);
      }
    }
  }

  /** Laternen-Plätze: über den Stützen und (bei breiter Halle) dazwischen. */
  lanterns(b: HallBox): [number, number, number][] {
    const out: [number, number, number][] = [];
    const add = (x: number, len: number) => out.push([Math.round(x), b.top + len, len]);
    add(b.L + 40, 22); add(b.R - 40, 26);
    const span = this.g.boardLeft - b.L;
    if (span > 120) { add(b.L + span * 0.66, 14); }
    void BIG_H; void SLOT_H;
    return out;
  }
}
