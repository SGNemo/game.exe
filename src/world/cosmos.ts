// Runde 12: Sternenhimmel über dem Dorf. Über dem Tag/Nacht-Himmel (sky.ts) wird es dunkel: Sterne, Nebel,
// Planeten und die Sternenbilder aus data/cosmos.ts. Volle Sternenbilder lassen mehr im All erscheinen
// (Monde, Galaxie, Komet, Krümel-Astronaut ...). Regeln und Zahlen: data/cosmos.ts, Fenster: ui/cosmos.ts.
import { drawSprite, hasAnim } from '../assets';
import {
  AUTO_PLACE, completedCount, CONSTELLATIONS, earnStars, isComplete, litIn, placeStar, starSlot, type StarGain,
} from '../data/cosmos';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { outlined } from './label';

/** Oberkante des Tag/Nacht-Verlaufs (wie SKY_H in sky.ts): darüber beginnt das All. */
export const SPACE_Y = GROUND_Y - 300;
/** So hoch reicht das All über SPACE_Y (Welt-Pixel). */
export const COSMOS_H = 600;
/** Raster-Einheit der Sternenbilder in Welt-Pixeln. */
const U = 10;
/** Lage der Sternenbilder: Abstand zur Mitte (x) und Höhe über SPACE_Y (y). Zickzack in zwei Reihen. */
const SPOTS: [number, number][] = [[-420, 150], [-160, 215], [100, 160], [360, 225], [-320, 385], [-50, 445], [210, 390], [470, 455]];
const SPACE = [9, 5, 22];
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;

// ---------------- Wertrauschen für Nebel ----------------
function vnoise(x: number, y: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const h = (a: number, b: number) => hash(a * 57.3 + b * 131.7 + seed * 17.1);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * sx;
  const b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * sx;
  return a + (b - a) * sy;
}
const fbm = (x: number, y: number, seed: number) => vnoise(x, y, seed) * 0.55 + vnoise(x * 2.1, y * 2.1, seed + 3) * 0.3 + vnoise(x * 4.3, y * 4.3, seed + 7) * 0.15;

/** Nebel-Bild (gekachelt nach rechts), 3 Welt-Pixel je Zelle, gestufte Deckkraft mit Raster (Pixel-Look). */
function makeNebula(w: number, h: number, extra: boolean): HTMLCanvasElement {
  const cell = 3, cw = Math.ceil(w / cell), ch = Math.ceil(h / cell);
  const [c, x] = canvas(cw, ch);
  const img = x.createImageData(cw, ch), d = img.data;
  const cols = [[150, 70, 190], [230, 110, 180], [70, 170, 200], [255, 200, 120]];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const u = i / cw, v = j / ch;
    // nahtlos nach rechts: zwei Rausch-Felder überblenden
    const n = (s: number) => fbm(u * 6, v * 3.2, s) * (1 - u) + fbm((u - 1) * 6, v * 3.2, s) * u;
    const fade = Math.min(1, v * 3) * Math.min(1, (1 - v) * 2.2);
    let best = -1, a = 0;
    const layers = extra ? 3 : 2;
    for (let L = 0; L < layers; L++) {
      const val = (n(L * 11 + 1) - 0.52) * 2.6 * fade;
      if (val > a) { a = val; best = L === 2 ? 3 : L === 1 && v > 0.5 ? 2 : L; }
    }
    if (best < 0) continue;
    const lv = Math.floor(Math.min(0.99, a) * 4 + dith(i, j) * 0.9); // 0..3 Stufen
    if (lv <= 0) continue;
    const k = (j * cw + i) * 4, col = cols[best];
    d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = [0, 26, 48, 72][Math.min(3, lv)];
  }
  x.putImageData(img, 0, 0);
  return c;
}

interface PlanetOpts { r: number; pal: number[][]; bands?: number; ring?: number[]; craters?: number; seed: number }
/** Pixel-Planet mit Licht von links oben, Raster-Schattierung, optional Bänder, Krater und Ring. */
function makePlanet(o: PlanetOpts): HTMLCanvasElement {
  const ringW = o.ring ? Math.round(o.r * 0.9) : 0;
  const W = 2 * (o.r + ringW) + 2, H = 2 * o.r + 2;
  const [c, x] = canvas(W, H);
  const cx = W / 2, cy = H / 2;
  const ringPx = (front: boolean) => {
    if (!o.ring) return;
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const dx = (i + 0.5 - cx) / (o.r + ringW), dy = (j + 0.5 - cy) / ((o.r + ringW) * 0.28);
      const e = dx * dx + dy * dy, inner = (o.r * 1.15) / (o.r + ringW);
      if (e > 1 || e < inner * inner) continue;
      if ((j + 0.5 < cy) === front) continue; // hintere Hälfte zuerst, vordere nach dem Planeten
      const band = Math.floor(Math.sqrt(e) * 7) % 2;
      x.fillStyle = rgb(o.ring); x.globalAlpha = band ? 0.85 : 0.55; x.fillRect(i, j, 1, 1);
    }
    x.globalAlpha = 1;
  };
  ringPx(false);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const dx = (i + 0.5 - cx) / o.r, dy = (j + 0.5 - cy) / o.r, e = dx * dx + dy * dy;
    if (e > 1) continue;
    const nz = Math.sqrt(1 - e);
    let l = (-dx * 0.55 - dy * 0.5 + nz * 0.67) * 0.85 + 0.2;
    if (o.bands) l += Math.sin((dy + vnoise(i * 0.15, j * 0.6, o.seed) * 0.25) * o.bands) * 0.12;
    if (o.craters) for (let k = 0; k < o.craters; k++) {
      const kx = hash(o.seed + k) * 1.4 - 0.7, ky = hash(o.seed + k + 40) * 1.4 - 0.7, kr = 0.12 + hash(o.seed + k + 80) * 0.14;
      const q = Math.hypot(dx - kx, dy - ky);
      if (q < kr) l -= q > kr * 0.6 ? -0.08 : 0.14;
    }
    const idx = Math.max(0, Math.min(o.pal.length - 1, Math.floor(l * o.pal.length + (dith(i, j) - 0.5) * 0.9)));
    x.fillStyle = rgb(o.pal[idx]); x.fillRect(i, j, 1, 1);
  }
  ringPx(true);
  return c;
}

/** Spiralgalaxie aus Pixel-Punkten. */
function makeGalaxy(): HTMLCanvasElement {
  const [c, x] = canvas(70, 34);
  for (let arm = 0; arm < 2; arm++) for (let t = 0; t < 6.4; t += 0.035) {
    const r = 2 + t * 4.6, a = t + arm * Math.PI + (hash(t * 99 + arm) - 0.5) * 0.35;
    const px = Math.round(35 + Math.cos(a) * r), py = Math.round(17 + Math.sin(a) * r * 0.42);
    x.globalAlpha = Math.max(0.12, 0.9 - t * 0.12) * (0.5 + hash(t * 7 + arm * 3) * 0.5);
    x.fillStyle = t < 1.4 ? '#fff2d8' : hash(t * 13) < 0.3 ? '#ffb8e8' : '#b8d4ff';
    x.fillRect(px, py, 1, 1);
  }
  x.globalAlpha = 1; x.fillStyle = '#fffbe8'; x.fillRect(33, 16, 4, 2); x.fillRect(34, 15, 2, 4);
  return c;
}

/** Kleine Raumstation: Mittelteil mit zwei Sonnensegeln. */
function makeStation(): HTMLCanvasElement {
  const [c, x] = canvas(26, 12);
  x.fillStyle = '#3d5a9e'; x.fillRect(0, 3, 9, 6); x.fillRect(17, 3, 9, 6);
  x.fillStyle = '#6f93d8'; for (let i = 0; i < 9; i += 3) { x.fillRect(i, 3, 2, 6); x.fillRect(17 + i, 3, 2, 6); }
  x.fillStyle = '#c9c2d8'; x.fillRect(9, 5, 8, 2); x.fillRect(11, 2, 4, 8);
  x.fillStyle = '#ffffff'; x.fillRect(12, 3, 2, 1);
  x.fillStyle = '#ff6a6a'; x.fillRect(13, 0, 1, 2);
  return c;
}

interface Fly { t: number; ci: number; si: number; x0: number; y0: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; c: string }

export class Cosmos {
  /** Lichtpunkte für die Dunkel-Ebene [x, y, Radius, Stärke] */
  lights: [number, number, number, number][] = [];
  /** Fenster öffnen (setzt ui/cosmos.ts) */
  onOpen: (() => void) | null = null;
  private checkT = 0.5;
  private pendT = 0;
  private fly: Fly[] = [];
  private sparks: Spark[] = [];
  private neb: HTMLCanvasElement | null = null;
  private nebExtra = false;
  private art: Record<string, HTMLCanvasElement> = {};
  private cometT = 8;
  private comet: { t: number; y: number; dir: number } | null = null;
  /** Zuletzt gesetzter Stern blitzt kurz auf: [ci, si, Zeit] */
  private flash: [number, number, number] | null = null;

  constructor(private g: Game) {}

  get open() { return isUnlocked(this.g.s, 'sterne'); }

  /** Weltmitte über der Spielwelt. */
  centerX() { const b = this.g.bounds(); return (b.x0 + b.x1) / 2; }
  /** Breite: Sternenbilder rücken bei schmaler Welt zusammen. */
  private spread() { const b = this.g.bounds(); return Math.max(0.55, Math.min(1.35, (b.x1 - b.x0) / 1150)); }
  /** Welt-Position von Stern si in Sternenbild ci. */
  starPos(ci: number, si: number): [number, number] {
    const c = CONSTELLATIONS[ci], [dx, dy] = SPOTS[ci % SPOTS.length];
    const w = Math.max(...c.pts.map(p => p[0])), h = Math.max(...c.pts.map(p => p[1]));
    const p = c.pts[si];
    return [this.centerX() + dx * this.spread() + (p[0] - w / 2) * U, SPACE_Y - dy + (p[1] - h / 2) * U];
  }
  /** Mitte und halbe Größe eines Sternenbilds (für Klick und Beschriftung). */
  box(ci: number): { x: number; y: number; hw: number; hh: number } {
    const c = CONSTELLATIONS[ci];
    const w = Math.max(...c.pts.map(p => p[0])), h = Math.max(...c.pts.map(p => p[1]));
    const [dx, dy] = SPOTS[ci % SPOTS.length];
    return { x: this.centerX() + dx * this.spread(), y: SPACE_Y - dy, hw: (w * U) / 2 + 8, hh: (h * U) / 2 + 8 };
  }
  /** Kamera-Ziel für „Zum Sternenhimmel“. */
  viewPoint(): [number, number] { return [this.centerX(), SPACE_Y - 300]; }

  // ---------------- Logik ----------------
  update(dt: number) {
    const g = this.g, s = g.s;
    if (!this.open) return;
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT += 1;
      const got = earnStars(s);
      if (got.length) this.announce(got);
    }
    if (s.cosmos.pending > 0) {
      this.pendT += dt;
      if (g.headless || this.pendT >= AUTO_PLACE) this.place(false);
    } else this.pendT = 0;
    if (g.headless) return;
    for (const f of this.fly) f.t += dt;
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i];
      if (f.t >= 1.6) { this.fly.splice(i, 1); this.burst(...this.starPos(f.ci, f.si), 18); this.flash = [f.ci, f.si, g.time]; sfx('relic', 1.6); }
    }
    for (const p of this.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
    this.sparks = this.sparks.filter(p => p.t < 1.2);
  }

  private announce(got: StarGain[]) {
    const g = this.g;
    if (g.headless) return;
    const text = got.length === 1 ? 'Ein neuer Stern!' : `${got.length} neue Sterne!`;
    g.banner = { text, sub: got.map(x => x.text).join(' · ') + ' · Klick ihn am Himmel an (Knopf ✦)', life: 3.2, color: '#bfe0ff' };
  }

  /** Setzt einen wartenden Stern (Klick oder von selbst). */
  place(byClick: boolean): boolean {
    const g = this.g, s = g.s;
    const before = s.cosmos.placed;
    const r = placeStar(s);
    if (!r) return false;
    this.pendT = 0;
    if (r.extra) {
      s.packs += 1; g.emitPack();
      if (!g.headless) g.banner = { text: 'Sternschnuppen-Geschenk', sub: 'Alle Sternenbilder sind voll · +1 Booster-Pack', life: 2.8, color: '#bfe0ff' };
      return true;
    }
    if (!g.headless) {
      const [x] = this.starPos(r.ci, r.si);
      this.fly.push({ t: byClick ? 1 : 0, ci: r.ci, si: r.si, x0: x - 160 + hash(before) * 320, y0: SPACE_Y + 120 });
    }
    const c = CONSTELLATIONS[r.ci];
    if (r.completed) {
      s.packs += 1; g.emitPack();
      g.refreshStats();
      if (!g.headless) {
        g.banner = { text: `Sternenbild „${c.name}“ ist voll!`, sub: `${c.bonusText} für immer · +1 Booster-Pack`, life: 4, color: '#ffe08a' };
        const b = this.box(r.ci);
        setTimeout(() => { this.burst(b.x, b.y, 60); sfx('legendary'); }, byClick ? 700 : 1700);
      }
    } else if (!g.headless && byClick) {
      g.float(...this.starPos(r.ci, r.si), `${litIn(s.cosmos.placed, r.ci)}/${c.pts.length}`, '#bfe0ff', 7);
    }
    return true;
  }

  private burst(x: number, y: number, n: number) {
    if (this.g.headless) return;
    n = Math.round(n * (FX.level === 'low' ? 0.4 : FX.level === 'high' ? 1.4 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 60;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: Math.random() * 0.3, c: i % 3 ? '#fff4c8' : '#9fd0ff' });
    }
  }

  /** Klick in Welt-Koordinaten: wartenden Stern setzen oder Fenster öffnen. */
  click(x: number, y: number): boolean {
    if (!this.open || y > SPACE_Y + 20) return false;
    const s = this.g.s;
    const next = starSlot(s.cosmos.placed);
    if (s.cosmos.pending > 0) {
      if (!next) { this.place(true); return true; }
      const [px, py] = this.starPos(next.ci, next.si);
      if (Math.hypot(x - px, y - py) < 16) { this.place(true); return true; }
    }
    for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
      const b = this.box(ci);
      if (Math.abs(x - b.x) < b.hw && Math.abs(y - b.y) < b.hh + 10) {
        if (s.cosmos.pending > 0) this.place(true);
        else this.onOpen?.();
        return true;
      }
    }
    return false;
  }

  // ---------------- Zeichnen ----------------
  /** Zeichnet in Welt-Koordinaten direkt nach dem Tag/Nacht-Himmel. */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time;
    this.lights.length = 0;
    if (v.y0 >= SPACE_Y + 40) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = Math.max(v.y0, SPACE_Y - COSMOS_H - 400);
    const day = g.sky.day;
    const done = completedCount(g.s.cosmos?.placed || 0);
    // Übergang Himmel -> All: Stufen von durchsichtig zu tiefem Dunkel (am Tag wird nur das obere Stück dunkel)
    const steps = 9, bandH = 26;
    for (let i = 0; i < steps; i++) {
      const y = SPACE_Y - (i + 1) * bandH;
      if (y + bandH < top) continue;
      ctx.globalAlpha = Math.min(1, ((i + 1) / steps) * (0.55 + 0.45 * (1 - day)) + (i / steps) * 0.3 * day);
      ctx.fillStyle = rgb(SPACE);
      ctx.fillRect(x0, Math.max(top, y), w, Math.min(bandH, y + bandH - Math.max(top, y)) + 0.5);
    }
    const solid = SPACE_Y - steps * bandH;
    if (top < solid) { ctx.globalAlpha = 1; ctx.fillStyle = rgb(SPACE); ctx.fillRect(x0, top, w, solid - top + 0.5); }
    ctx.globalAlpha = 1;
    const cx = this.centerX();
    const par = (k: number) => (g.camX - cx) * k; // leichte Parallaxe: Fernes wandert mit

    // Nebel (gekachelt), ab 7 vollen Sternenbildern mit goldenem Schleier
    const extra = done >= 7;
    if (!this.neb || this.nebExtra !== extra) { this.neb = makeNebula(1500, COSMOS_H, extra); this.nebExtra = extra; }
    const nw = 1500, ny = SPACE_Y - COSMOS_H - 40, ox = cx - nw / 2 + par(0.35);
    ctx.imageSmoothingEnabled = false;
    for (let k = Math.floor((x0 - ox) / nw); ox + k * nw < v.x1; k++) ctx.drawImage(this.neb, ox + k * nw, ny, nw, COSMOS_H);

    // Hintergrund-Sterne: feste Plätze je Kachel, funkeln
    const px = Math.max(1, Math.round(Math.max(2, g.zoom)) / g.zoom);
    const tile = 600, per = FX.level === 'low' ? 60 : FX.level === 'high' ? 170 : 115;
    const sx0 = cx + par(0.25);
    const k0 = Math.floor((x0 - sx0) / tile), k1 = Math.floor((v.x1 - sx0) / tile);
    for (let k = k0; k <= k1; k++) for (let i = 0; i < per; i++) {
      const hsh = (k * 977 + i) * 1.37;
      const fy = hash(hsh + 5);
      const sy = SPACE_Y - 30 - fy * (COSMOS_H + 80);
      if (sy < top - 2) continue;
      const sx = Math.round((sx0 + (k + hash(hsh)) * tile) * g.zoom) / g.zoom;
      const tw = 0.55 + 0.45 * Math.sin(t * (0.6 + hash(hsh + 9) * 2) + i);
      const low = Math.min(1, (SPACE_Y - sy) / 160); // unten blasser (Übergang)
      ctx.globalAlpha = low * (0.3 + 0.6 * tw) * (0.55 + 0.45 * (1 - day * 0.6));
      ctx.fillStyle = i % 9 === 0 ? '#ffd9f4' : i % 6 === 0 ? '#bfe6ff' : i % 13 === 0 ? '#fff0b0' : '#ffffff';
      const big = i % 17 === 0 ? 2 : 1;
      ctx.fillRect(sx, Math.round(sy * g.zoom) / g.zoom, px * big, px * big);
    }
    ctx.globalAlpha = 1;

    this.renderObjects(ctx, done, cx, par, t);
    if (this.open) this.renderConstellations(ctx, t);

    // fliegende Sterne (aus dem Himmel zu ihrem Platz) und Funken
    for (const f of this.fly) {
      const k = Math.min(1, f.t / 1.6), e = 1 - (1 - k) * (1 - k);
      const [tx, ty] = this.starPos(f.ci, f.si);
      const x = f.x0 + (tx - f.x0) * e, y = f.y0 + (ty - f.y0) * e - Math.sin(k * Math.PI) * 60;
      for (let j = 1; j <= 6; j++) {
        const kk = Math.max(0, k - j * 0.03), ee = 1 - (1 - kk) * (1 - kk);
        ctx.globalAlpha = 0.5 - j * 0.07; ctx.fillStyle = '#bfe0ff';
        ctx.fillRect(f.x0 + (tx - f.x0) * ee - 1, f.y0 + (ty - f.y0) * ee - Math.sin(kk * Math.PI) * 60 - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
      glow(ctx, x, y, 14, '200,225,255', 0.8);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      this.lights.push([x, y, 30, 1]);
    }
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.2);
      ctx.fillStyle = p.c; ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  private sprite(key: string, make: () => HTMLCanvasElement) { return this.art[key] ??= make(); }

  /** Dinge im All: mehr, je mehr Sternenbilder voll sind (Belohnung zum Ansehen). */
  private renderObjects(ctx: CanvasRenderingContext2D, done: number, cx: number, par: (k: number) => number, t: number) {
    const sp = this.spread();
    const put = (c: HTMLCanvasElement, x: number, y: number, sc = 1, a = 1) => {
      ctx.globalAlpha = a; ctx.drawImage(c, Math.round(x - (c.width * sc) / 2), Math.round(y - (c.height * sc) / 2), c.width * sc, c.height * sc); ctx.globalAlpha = 1;
    };
    // Ringplanet: immer da
    const ringed = this.sprite('ringed', () => makePlanet({ r: 18, seed: 3, bands: 14, pal: [[60, 34, 92], [104, 62, 150], [168, 108, 200], [230, 170, 230]], ring: [255, 214, 160] }));
    put(ringed, cx + 600 * sp + par(0.2), SPACE_Y - 330 + Math.sin(t * 0.15) * 2);
    // 1: Doppelmond
    if (done >= 1) {
      const m1 = this.sprite('moon1', () => makePlanet({ r: 9, seed: 11, craters: 5, pal: [[70, 70, 96], [120, 118, 150], [180, 178, 205], [235, 232, 250]] }));
      const m2 = this.sprite('moon2', () => makePlanet({ r: 5, seed: 23, craters: 2, pal: [[96, 60, 50], [160, 100, 80], [220, 160, 120]] }));
      const a = t * 0.12;
      put(m1, cx - 640 * sp + par(0.3), SPACE_Y - 250);
      put(m2, cx - 640 * sp + par(0.3) + Math.cos(a) * 26, SPACE_Y - 250 + Math.sin(a) * 8);
    }
    // 2: Spiralgalaxie
    if (done >= 2) put(this.sprite('galaxy', makeGalaxy), cx - 60 * sp + par(0.15), SPACE_Y - 560, 1, 0.75 + 0.15 * Math.sin(t * 0.4));
    // 3: großer Gasriese am Rand
    if (done >= 3) {
      const giant = this.sprite('giant', () => makePlanet({ r: 34, seed: 31, bands: 22, pal: [[90, 44, 36], [150, 80, 50], [210, 130, 70], [245, 190, 120], [255, 230, 180]] }));
      put(giant, cx + 260 * sp + par(0.1), SPACE_Y - 545);
    }
    // 4: Komet zieht ab und zu vorbei
    if (done >= 4) this.renderComet(ctx, t);
    // 5: Krümel-Astronaut schwebt (mit Helm)
    if (done >= 5 && hasAnim('krumel', 'idle')) {
      const ax = cx - 470 * sp + Math.sin(t * 0.21) * 40 + par(0.05), ay = SPACE_Y - 470 + Math.sin(t * 0.33) * 12;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.sin(t * 0.25) * 0.5);
      drawSprite(ctx, 'krumel', hasAnim('krumel', 'wave') ? 'wave' : 'idle', t, 0, 4, {});
      ctx.restore();
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ax, ay + 1, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#ffffff'; ctx.fillRect(ax - 5, ay - 5, 2, 1);
      ctx.globalAlpha = 1;
      this.lights.push([ax, ay, 26, 0.6]);
    }
    // 6: Raumstation zieht langsam ihre Bahn und blinkt
    if (done >= 6) {
      const st = this.sprite('station', makeStation);
      const k = ((t * 0.012) % 1 + 1) % 1, w = 1500 * sp;
      const sx = cx - w / 2 + k * w, sy = SPACE_Y - 210 - Math.sin(k * Math.PI) * 60;
      put(st, sx, sy);
      if (Math.sin(t * 3) > 0.7) { ctx.fillStyle = '#ff6a6a'; ctx.fillRect(sx, sy - 6, 1, 1); this.lights.push([sx, sy - 6, 12, 0.7]); }
    }
    // 8: alles voll: Krümel-Mond mit Gesicht und Leuchtring
    if (done >= 8) {
      const km = this.sprite('kmoon', () => {
        const c = makePlanet({ r: 22, seed: 77, craters: 4, pal: [[120, 84, 40], [180, 130, 60], [230, 180, 90], [255, 225, 150]] });
        const x = c.getContext('2d')!; const m = c.width / 2;
        x.fillStyle = '#3a2410'; x.fillRect(m - 8, 17, 3, 4); x.fillRect(m + 5, 17, 3, 4); x.fillRect(m - 4, 29, 8, 2); x.fillRect(m - 6, 27, 2, 2); x.fillRect(m + 4, 27, 2, 2);
        return c;
      });
      const mx = cx + 520 * sp + par(0.2), my = SPACE_Y - 560;
      glow(ctx, mx, my, 50, '255,214,140', 0.35 + 0.1 * Math.sin(t * 0.8));
      put(km, mx, my);
      this.lights.push([mx, my, 60, 0.6]);
    }
  }

  private renderComet(ctx: CanvasRenderingContext2D, t: number) {
    const dt = 1 / 60;
    if (!this.comet) {
      this.cometT -= dt;
      if (this.cometT <= 0) { this.cometT = 35 + Math.random() * 40; this.comet = { t: 0, y: SPACE_Y - 200 - Math.random() * 300, dir: Math.random() < 0.5 ? 1 : -1 }; }
      return;
    }
    const c = this.comet;
    c.t += dt;
    const dur = 14, k = c.t / dur;
    if (k >= 1) { this.comet = null; return; }
    const w = 1600, x = this.centerX() + c.dir * (k - 0.5) * w, y = c.y + k * 50;
    for (let i = 1; i < 22; i++) {
      ctx.globalAlpha = (1 - i / 22) * 0.6; ctx.fillStyle = i < 6 ? '#e8f6ff' : '#8fd0ff';
      ctx.fillRect(x - c.dir * i * 2.2, y - i * 0.07 + Math.sin(i + t * 4) * 0.4, 2, i < 8 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    glow(ctx, x, y, 12, '190,230,255', 0.7);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 3);
    this.lights.push([x, y, 28, 0.8]);
  }

  private renderConstellations(ctx: CanvasRenderingContext2D, t: number) {
    const s = this.g.s, placed = s.cosmos.placed;
    const next = starSlot(placed);
    const flying = new Set(this.fly.map(f => f.ci * 100 + f.si));
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
      const c = CONSTELLATIONS[ci];
      let lit = litIn(placed, ci);
      // Sterne im Anflug leuchten erst bei Ankunft
      for (let si = 0; si < c.pts.length; si++) if (flying.has(ci * 100 + si)) lit = Math.min(lit, si);
      const full = isComplete(placed, ci) && lit >= c.pts.length;
      const cur = next?.ci === ci;
      const pos = c.pts.map((_, i) => this.starPos(ci, i));
      // Linien: gesetzte hell, beim aktuellen Sternenbild die fehlenden zart vorgezeichnet
      for (const [a, b] of c.lines) {
        const on = a < lit && b < lit;
        if (!on && !cur) continue;
        const [ax, ay] = pos[a], [bx, by] = pos[b];
        const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 3));
        ctx.globalAlpha = on ? (full ? 0.55 + 0.15 * Math.sin(t * 1.3 + ci) : 0.42) : 0.2;
        ctx.fillStyle = full ? '#ffe3a0' : '#bcd6ff';
        for (let i = 1; i < n; i++) if (on || i % 2 === 0) ctx.fillRect(ax + ((bx - ax) * i) / n - 0.5, ay + ((by - ay) * i) / n - 0.5, 1, 1);
      }
      // Sterne
      for (let si = 0; si < c.pts.length; si++) {
        const [x, y] = pos[si];
        if (si < lit) {
          const tw = 0.75 + 0.25 * Math.sin(t * (1.1 + hash(ci * 10 + si) * 1.6) + si);
          const fl = this.flash && this.flash[0] === ci && this.flash[1] === si ? Math.max(0, 1 - (this.g.time - this.flash[2]) / 1.2) : 0;
          glow(ctx, x, y, 9 + fl * 14, full ? '255,226,150' : '200,225,255', 0.45 * tw + fl * 0.6);
          ctx.globalAlpha = 1; ctx.fillStyle = full ? '#fff3c8' : '#ffffff';
          ctx.fillRect(x - 1, y - 1, 2, 2);
          if (tw > 0.95 || fl > 0) { ctx.globalAlpha = 0.7; ctx.fillRect(x - 3, y - 0.25, 6, 0.5); ctx.fillRect(x - 0.25, y - 3, 0.5, 6); }
          this.lights.push([x, y, 14, 0.5]);
        } else {
          const isNext = cur && si === next!.si;
          if (isNext && s.cosmos.pending > 0) {
            // wartender Stern: pulsiert, Ring zieht nach außen (anklicken)
            const p = (t * 0.8) % 1;
            glow(ctx, x, y, 12 + Math.sin(t * 4) * 3, '255,240,190', 0.7);
            ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#fff0b8'; ctx.lineWidth = 0.8;
            ctx.strokeRect(x - 3 - p * 8, y - 3 - p * 8, 6 + p * 16, 6 + p * 16);
            ctx.globalAlpha = 1; ctx.fillStyle = '#fff6d8'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
            this.lights.push([x, y, 24, 0.9]);
          } else {
            // offene Plätze: beim aktuellen Bild gut sichtbar (Ziel), sonst nur ein Hauch
            ctx.globalAlpha = cur ? 0.6 + 0.15 * Math.sin(t * 1.5 + si) : 0.22; ctx.fillStyle = '#9fb0d8';
            const r = cur ? 1 : 0.5;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
          }
        }
      }
      // Name: volle in Gold, aktuelles mit Zähler, Rest blass
      if (full || cur || ci <= (next?.ci ?? 99) + 1) {
        const b = this.box(ci);
        ctx.globalAlpha = full ? 0.9 : cur ? 0.75 : 0.3;
        ctx.fillStyle = full ? '#ffe08a' : '#cfe0ff';
        outlined(ctx, full ? c.name : cur ? `${c.name} ${lit}/${c.pts.length}` : c.name, b.x, b.y + b.hh - 2, 1.2);
      }
    }
    ctx.globalAlpha = 1;
  }
}
