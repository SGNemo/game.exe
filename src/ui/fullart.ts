// Runde 37 (Wunsch der Person): Full-Art-Karten. Das Bild füllt die ganze Karte: kleine Pixel-Szene je Karten-Art
// (Höhle mit Laterne, Nagelbrett, Nachthimmel, Schmiede, Gestein, Burg …), das Karten-Bild groß davor, dunkler Rand.
// Gemalt einmal je Karte in 40×56 Sprite-Pixeln (wie der normale Kartenrahmen), dann ganzzahlig hochskaliert.
// Stil: dunkel und gemütlich, warmes Licht, keine grellen Flächen.
import { WELT_ARTEN } from '../data/weltfx';
import { WELT_OF_CARD } from '../data/weltregel';
import { hasAnim, spriteCanvas } from '../assets';
import { RARITY, type CardDef, type Rarity } from '../data/cards';
import { esc } from './modal';

export const FA_W = 40, FA_H = 56;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Himmel/Grund je Seltenheit: oben, unten, Licht. Alles gedämpft (cozy, dunkel). */
const PAL: Record<Rarity, { top: string; bot: string; glow: string }> = {
  common: { top: '#1a1626', bot: '#2c2438', glow: '#e8b878' },
  rare: { top: '#101a30', bot: '#1d2c48', glow: '#9cc8ff' },
  epic: { top: '#1a1030', bot: '#2e1c48', glow: '#d6a4ff' },
  legendary: { top: '#1e1420', bot: '#3a2626', glow: '#ffd27a' },
  mythic: { top: '#200f22', bot: '#3a1a36', glow: '#ff9cc8' },
};
const INK: RGB = [12, 8, 18];

function seedOf(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h + Math.imul(h ^ (h >>> 7), 0x297a2d39); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
}

class Pix {
  d: ImageData;
  constructor(public c: CanvasRenderingContext2D) { this.d = c.createImageData(FA_W, FA_H); }
  set(x: number, y: number, col: RGB, a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= FA_W || y >= FA_H) return;
    const i = (y * FA_W + x) * 4, p = this.d.data;
    p[i] = p[i] + (col[0] - p[i]) * a; p[i + 1] = p[i + 1] + (col[1] - p[i + 1]) * a; p[i + 2] = p[i + 2] + (col[2] - p[i + 2]) * a; p[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, col: RGB, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, col, a); }
  /** Weicher Lichthof, im Bayer-Raster in Stufen (kein glatter Verlauf). */
  glow(cx: number, cy: number, r: number, col: RGB, a: number) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.1) / r;
      if (d >= 1) continue;
      const t = (1 - d) * (1 - d);
      const steps = Math.floor(t * 4 + BAYER[(y & 3) * 4 + (x & 3)] / 16);
      if (steps > 0) this.set(x, y, col, Math.min(1, (steps / 4) * a));
    }
  }
  put() { this.c.putImageData(this.d, 0, 0); }
}

/** Hintergrund-Verlauf in Stufen mit Bayer-Übergängen. */
function sky(p: Pix, top: RGB, bot: RGB) {
  for (let y = 0; y < FA_H; y++) for (let x = 0; x < FA_W; x++) {
    const t = y / (FA_H - 1);
    const q = Math.min(5, Math.floor(t * 5 + BAYER[(y & 3) * 4 + (x & 3)] / 16));
    p.set(x, y, mix(top, bot, q / 5));
  }
}

function stars(p: Pix, r: () => number, n: number, col: RGB, maxY: number) {
  for (let i = 0; i < n; i++) {
    const x = 2 + Math.floor(r() * (FA_W - 4)), y = 2 + Math.floor(r() * maxY);
    const big = r() < 0.18;
    p.set(x, y, col, big ? 0.95 : 0.55);
    if (big) { p.set(x - 1, y, col, 0.3); p.set(x + 1, y, col, 0.3); p.set(x, y - 1, col, 0.3); p.set(x, y + 1, col, 0.3); }
  }
}

/** Höhle mit Laterne: Felswände links/rechts, Tropfsteine, Boden mit Kieseln (Krümel-Arten). */
/** Runde 48: Weltkarten leuchten in der Farbe ihrer Welt. */
function weltGlow(id: string): RGB | null {
  const w = WELT_ARTEN.find(a => a.id === WELT_OF_CARD[id]);
  return w ? hex(w.color) : null;
}

function sceneCave(p: Pix, r: () => number, glow: RGB, rock: RGB) {
  const dark = mix(rock, INK, 0.55), lit = mix(rock, glow, 0.25);
  p.glow(20, 30, 20, glow, 0.45);
  for (let y = 0; y < FA_H; y++) {
    const wl = 4 + Math.round(3 * Math.sin(y * 0.35 + r() * 0.3) + (y < 10 ? (10 - y) * 0.6 : 0));
    const wr = 4 + Math.round(3 * Math.cos(y * 0.3 + 1) + (y < 10 ? (10 - y) * 0.6 : 0));
    for (let x = 0; x < wl; x++) p.set(x, y, x === wl - 1 ? lit : dark);
    for (let x = 0; x < wr; x++) p.set(FA_W - 1 - x, y, x === wr - 1 ? lit : dark);
  }
  for (let i = 0; i < 6; i++) {
    const x = 6 + Math.floor(r() * 28), len = 2 + Math.floor(r() * 5);
    for (let j = 0; j < len; j++) for (let k = 0; k < Math.max(1, 2 - (j >> 1)); k++) p.set(x + k, j, j === len - 1 ? lit : dark);
  }
  for (let x = 0; x < FA_W; x++) {
    const h = 44 + Math.round(1.5 * Math.sin(x * 0.5));
    for (let y = h; y < FA_H; y++) p.set(x, y, y === h ? lit : dark);
  }
  for (let i = 0; i < 7; i++) { const x = 3 + Math.floor(r() * 34); p.set(x, 43 + (i & 1), lit); p.set(x + 1, 43 + (i & 1), dark); }
  // kleine Laterne an der Wand
  const lx = r() < 0.5 ? 8 : 30;
  p.glow(lx, 16, 7, glow, 0.6);
  p.rect(lx - 1, 15, 3, 3, [60, 40, 30]); p.set(lx, 16, mix(glow, [255, 255, 255], 0.3)); p.set(lx, 14, INK);
}

/** Nagelbrett: Nägel in versetzten Reihen, eine Kugel-Spur (Nägel). */
function scenePegs(p: Pix, r: () => number, glow: RGB) {
  const peg = mix(glow, [255, 255, 255], 0.2), shade = mix(glow, INK, 0.6);
  for (let row = 0; row < 8; row++) for (let c = 0; c < 6; c++) {
    const x = 4 + c * 6 + (row & 1) * 3, y = 6 + row * 5;
    p.set(x, y + 1, shade); p.set(x, y, peg, 0.75);
  }
  let x = 20;
  for (let y = 3; y < 46; y += 2) { x += r() < 0.5 ? -1 : 1; p.set(x, y, glow, 0.35 + y / 120); }
  for (let y = 46; y < FA_H; y++) for (let i = 0; i < FA_W; i++) p.set(i, y, mix(shade, INK, 0.3));
  for (let i = 0; i < 7; i++) p.rect(1 + i * 6, 46, 1, 10, mix(glow, INK, 0.35));
}

/** Nachthimmel mit Mond und Kugeln (Kugel-Effekte, Sonstiges). */
function sceneSky(p: Pix, r: () => number, glow: RGB) {
  stars(p, r, 26, [235, 225, 255], 34);
  const mx = 8 + Math.floor(r() * 24);
  p.glow(mx, 9, 6, glow, 0.5);
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) p.set(mx + x, 9 + y, mix(glow, [255, 250, 230], 0.5));
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if ((x - 1) * (x - 1) + (y + 1) * (y + 1) <= 5 && x * x + y * y <= 9) p.set(mx + x, 9 + y, mix(glow, INK, 0.4), 0.6);
  // Hügel
  const hill = mix(glow, INK, 0.78);
  for (let x = 0; x < FA_W; x++) {
    const h = 44 + Math.round(3 * Math.sin(x * 0.18 + 1) + 1.5 * Math.sin(x * 0.5));
    for (let y = h; y < FA_H; y++) p.set(x, y, y === h ? mix(hill, glow, 0.25) : hill);
  }
}

/** Schmiede: Amboss-Silhouette, Glut und Funken (Werkzeug). */
function sceneForge(p: Pix, r: () => number, glow: RGB) {
  const ember: RGB = [255, 150, 70];
  p.glow(20, 44, 18, ember, 0.5);
  const iron: RGB = [30, 24, 34];
  p.rect(9, 44, 22, 3, iron); p.rect(13, 47, 14, 2, iron); p.rect(16, 49, 8, 5, iron); p.rect(5, 43, 6, 2, iron);
  for (let x = 9; x < 31; x++) p.set(x, 44, mix(iron, ember, 0.35));
  p.rect(0, 54, FA_W, 2, iron);
  for (let i = 0; i < 14; i++) { const x = 6 + Math.floor(r() * 28), y = 8 + Math.floor(r() * 34); p.set(x, y, mix(ember, [255, 230, 160], r()), 0.5 + r() * 0.4); }
  stars(p, r, 6, mix(glow, [255, 255, 255], 0.4), 12);
}

/** Gestein: schräge Schichten mit Erz-Funkeln (Würfel-Blöcke). */
function sceneStrata(p: Pix, r: () => number, glow: RGB, rock: RGB) {
  const bands = [mix(rock, INK, 0.35), mix(rock, INK, 0.5), mix(rock, INK, 0.25), mix(rock, INK, 0.6)];
  for (let y = 0; y < FA_H; y++) for (let x = 0; x < FA_W; x++) {
    const b = Math.floor((y + x * 0.35 + 2 * Math.sin(x * 0.3)) / 7);
    if (y > 8) p.set(x, y, bands[((b % 4) + 4) % 4], 0.85);
  }
  p.glow(20, 26, 16, glow, 0.4);
  for (let i = 0; i < 12; i++) { const x = 2 + Math.floor(r() * 36), y = 12 + Math.floor(r() * 40); p.set(x, y, glow, 0.8); p.set(x + 1, y, mix(glow, INK, 0.4), 0.8); }
}

/** Burg mit Fahnen und Strahlen (Helden). */
function sceneCastle(p: Pix, r: () => number, glow: RGB) {
  stars(p, r, 14, [240, 230, 255], 20);
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.28;
    for (let d = 6; d < 30; d++) if ((d + k) % 3) p.set(20 + Math.cos(a) * d, 30 + Math.sin(a) * d, glow, 0.12);
  }
  const wall: RGB = mix(glow, INK, 0.82);
  p.rect(4, 40, 32, 16, wall); p.rect(4, 32, 7, 8, wall); p.rect(29, 32, 7, 8, wall); p.rect(16, 30, 8, 10, wall);
  for (let x = 4; x < 36; x += 3) p.rect(x, 38, 2, 2, wall);
  p.set(7, 35, glow, 0.8); p.set(32, 35, glow, 0.8); p.set(20, 34, glow, 0.8);
  p.rect(20, 24, 1, 6, INK); p.rect(21, 24, 4, 2, [200, 70, 80]);
}

/** Pixel-Umriss: setzt dunkle Pixel um alles Deckende des Bildes (wie die Sprites des Spiels). */
function outline(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width + 2, h = src.height + 2;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d')!;
  const sd = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  const od = o.createImageData(w, h);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < src.width && y < src.height && sd[(y * src.width + x) * 4 + 3] > 40;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (solid(x - 1, y - 1)) { const j = ((y - 1) * src.width + x - 1) * 4; od.data[i] = sd[j]; od.data[i + 1] = sd[j + 1]; od.data[i + 2] = sd[j + 2]; od.data[i + 3] = sd[j + 3]; continue; }
    if (solid(x - 2, y - 1) || solid(x, y - 1) || solid(x - 1, y - 2) || solid(x - 1, y)) { od.data[i] = INK[0]; od.data[i + 1] = INK[1]; od.data[i + 2] = INK[2]; od.data[i + 3] = 255; }
  }
  o.putImageData(od, 0, 0);
  return out;
}

function iconRaw(def: CardDef): HTMLCanvasElement {
  const ic = def.icon;
  if (ic.alt && !hasAnim(ic.sheet, ic.anim)) return spriteCanvas(ic.alt.sheet, ic.alt.anim, 1, ic.alt.tint);
  return spriteCanvas(ic.sheet, ic.anim, 1, ic.tint);
}

const cache = new Map<string, HTMLCanvasElement>();

/** Das Bild einer Full-Art-Karte in 40×56 Pixeln (einmal je Karte gemalt). */
export function paintFullArt(def: CardDef): HTMLCanvasElement {
  const hit = cache.get(def.id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = FA_W; cv.height = FA_H;
  const ctx = cv.getContext('2d')!;
  const pal = PAL[def.rarity];
  const top = hex(pal.top), bot = hex(pal.bot), glow = hex(pal.glow), rock = hex(RARITY[def.rarity].color);
  const r = seedOf(def.id);
  const p = new Pix(ctx);
  sky(p, top, bot);
  const k = def.kind;
  if (k === 'Krümel-Art') sceneCave(p, r, glow, mix(rock, [90, 70, 90], 0.6));
  else if (k === 'Nagel') scenePegs(p, r, glow);
  else if (k === 'Werkzeug') sceneForge(p, r, glow);
  else if (k === 'Würfel-Block') sceneStrata(p, r, glow, mix(rock, [90, 80, 100], 0.6));
  else if (k === 'Held') sceneCastle(p, r, glow);
  else if (k === 'Weltsplitter') sceneStrata(p, r, weltGlow(def.id) ?? glow, mix(rock, [70, 60, 90], 0.6));
  else sceneSky(p, r, glow);
  // Rahmen: dunkler Rand, innen ein Strich in Seltenheits-Farbe, Ecken-Funkel
  const rc = hex(RARITY[def.rarity].color);
  for (let x = 0; x < FA_W; x++) { p.set(x, 0, INK); p.set(x, FA_H - 1, INK); p.set(x, 1, rc, 0.55); p.set(x, FA_H - 2, rc, 0.55); }
  for (let y = 0; y < FA_H; y++) { p.set(0, y, INK); p.set(FA_W - 1, y, INK); p.set(1, y, rc, 0.55); p.set(FA_W - 2, y, rc, 0.55); }
  for (const [cx, cy] of [[3, 3], [FA_W - 4, 3], [3, FA_H - 4], [FA_W - 4, FA_H - 4]]) { p.set(cx, cy, rc); p.set(cx - 1, cy, rc, 0.4); p.set(cx + 1, cy, rc, 0.4); p.set(cx, cy - 1, rc, 0.4); p.set(cx, cy + 1, rc, 0.4); }
  p.put();
  // Karten-Bild groß davor, mit Umriss, über dem Boden stehend
  const ic = outline(iconRaw(def));
  const sc = Math.max(1, Math.min(3, Math.floor(Math.min(32 / ic.width, 30 / ic.height))));
  const w = ic.width * sc, h = ic.height * sc;
  ctx.imageSmoothingEnabled = false;
  // weicher Schatten unter dem Bild
  ctx.fillStyle = css(INK, 0.45);
  ctx.fillRect(Math.round((FA_W - w * 0.7) / 2), 44, Math.round(w * 0.7), 2);
  ctx.drawImage(ic, Math.round((FA_W - w) / 2), Math.min(45 - h, Math.round(26 - h / 2)), w, h);
  cache.set(def.id, cv);
  return cv;
}

/** Full-Art-Karte als Element (gleiche Größe wie eine normale Karte: 40×56 × u). */
export function fullArtCard(def: CardDef, level: number, u: number): HTMLElement {
  const el = document.createElement('div');
  el.className = `pcard fullart r-${def.rarity}`;
  el.style.setProperty('--u', u + 'px');
  const art = paintFullArt(def);
  const big = document.createElement('canvas');
  big.width = FA_W * u; big.height = FA_H * u;
  const bc = big.getContext('2d')!;
  bc.imageSmoothingEnabled = false;
  bc.drawImage(art, 0, 0, big.width, big.height);
  big.className = 'faart';
  el.appendChild(big);
  const nameFs = Math.min(2.7, 30 / (def.name.length * 0.82));
  el.insertAdjacentHTML('beforeend', `<span class="pl">Lv ${Math.max(1, level)}</span><span class="fatag">FULL ART</span>
    <span class="faname" style="font-size:calc(${nameFs.toFixed(2)} * var(--u))">${esc(def.name)}</span><i class="fashine"></i>`);
  el.title = `${def.name} (Full-Art): ${def.effect(Math.max(1, level))}`;
  return el;
}
