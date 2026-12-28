/**
 * Runde 22 (nur Optik, Wunsch der Person: „Blöcke blenden nicht gut ineinander“): abbaubare Blöcke ohne Kachel-Raster.
 *
 * - `itemSheet(name)`: Fassung eines Block-Sheets, in der bei Sonderblöcken mit Bild (Gold, Bombe, Splitter, Münze,
 *   Schatz …) der eigene graue Stein-Hintergrund samt Fase durchsichtig ist. Das Spiel malt darunter das Gestein
 *   der Umgebung, das Ding sitzt also im Fels statt auf einer Fliese.
 * - `raggedSheet(name, anim, frame, mask)`: Material-Blöcke (zäh, Eisen, Panzer …) ohne Fase und mit ausgefranster
 *   Kante zu Nachbarn anderer Art (Bit je Seite in `mask`). Gleiche Nachbarn fließen ohne Fuge ineinander.
 * - `ShadeLayer`: Abdunkeln tief im Fels, helle/dunkle Schicht-Bänder und arme Blöcke als eine weiche Ebene über dem
 *   ganzen Feld statt als Quadrat je Block (dort entstanden Treppen an jeder Zellkante).
 * Reine Optik, kein Einfluss auf Spielwerte, Bot unverändert.
 */
import { sheets } from '../assets';
import { BLOCK } from './field';
import { drawTile, TileStore, type Tile } from './tilestore';

const B = BLOCK;

// ---------- reine Helfer (getestet) ----------

/** RGB-Abstand zweier Farben (0xAABBGGRR wie in ImageData über Uint32Array). */
function dist(a: number, b: number): number {
  const dr = (a & 255) - (b & 255), dg = ((a >>> 8) & 255) - ((b >>> 8) & 255), db = ((a >>> 16) & 255) - ((b >>> 16) & 255);
  return Math.sqrt(dr * dr + dg * dg + db * db);
}
function sat(c: number): number {
  const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return (mx - mn) / (mx + 1);
}
function luma(c: number): number { return ((c & 255) + ((c >>> 8) & 255) + ((c >>> 16) & 255)) / 3; }

/** Abstand, bis zu dem eine Farbe noch zur Stein-Palette des Hintergrunds zählt. */
export const BG_DIST = 14;
/** Höchste Sättigung, die noch als grauer/lila Stein gilt (Gold, Kristalle, Glut liegen deutlich darüber). */
export const BG_SAT = 0.6;

/**
 * Hintergrund eines Frames (w×h Pixel, Zeilen von `stride` Breite ab `off`) finden. Stein-Palette = blasse Farben,
 * die im 2-px-Rand mindestens dreimal vorkommen, ohne die dunkelste (das ist meist der Schatten-Rand, und dunkle
 * Dinge wie die Bombe bestehen auch daraus). Hintergrund = vom Rand aus erreichbare Pixel mit einer Palette-Farbe,
 * im Rand selbst jedes blasse Pixel (Fase). Gibt eine Maske zurück (1 = Hintergrund).
 */
export function findBackground(px: Uint32Array, stride: number, off: number, w: number, h: number, speckled = false): Uint8Array {
  const ring = (x: number, y: number) => x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
  const cnt = new Map<number, number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!ring(x, y)) continue;
    const c = px[off + y * stride + x];
    if (!(c >>> 24) || sat(c) >= BG_SAT) continue;
    const v = c & 0xffffff;
    cnt.set(v, (cnt.get(v) ?? 0) + 1);
  }
  // Runde 42: bei gefleckten Steinen (Gold) zählt jede blasse Randfarbe; vorher erst ab 3×, Rest blieb als Quadrat stehen
  let cols = [...cnt].filter(([, n]) => n >= (speckled ? 1 : 3)).map(([c]) => c);
  if (!cols.length) cols = [...cnt.keys()];
  let dark = -1, dl = 1e9;
  for (const c of cols) { const l = luma(c); if (l < dl) { dl = l; dark = c; } }
  const pal = cols.filter(c => c !== dark);
  const inPal = (c: number) => { for (const q of pal) if (dist(c, q) < BG_DIST) return true; return false; };
  const bg = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  const st: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ring(x, y)) st.push(y * w + x);
  while (st.length) {
    const k = st.pop()!;
    if (seen[k]) continue;
    seen[k] = 1;
    const x = k % w, y = (k - x) / w;
    const c = px[off + y * stride + x];
    if ((c >>> 24) && !inPal(c) && !(ring(x, y) && sat(c) < BG_SAT)) continue;
    bg[k] = 1;
    if (x > 0) st.push(k - 1);
    if (x < w - 1) st.push(k + 1);
    if (y > 0) st.push(k - w);
    if (y < h - 1) st.push(k + w);
  }
  // Runde 42: einzelne Pixel der dunkelsten Steinfarbe, fast ganz von Hintergrund umgeben, sind Stein-Sprenkel
  if (speckled) for (let pass = 0; pass < 2; pass++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (bg[k] || (px[off + y * stride + x] & 0xffffff) !== dark) continue;
    let n = 0;
    if (x === 0 || bg[k - 1]) n++;
    if (x === w - 1 || bg[k + 1]) n++;
    if (y === 0 || bg[k - w]) n++;
    if (y === h - 1 || bg[k + w]) n++;
    if (n >= 3) bg[k] = 1;
  }
  // Runde 42: dunkle Pixel direkt am Ding (Gold-Umriss) bleiben, sonst verliert es seinen dunklen Rand
  if (speckled) {
    const ls = pal.map(luma).sort((a, b) => a - b), med = ls[ls.length >> 1] ?? 0, keep: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, c = px[off + y * stride + x];
      if (!bg[k] || !(c >>> 24) || luma(c) >= med) continue;
      const item = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < w && yy < h && !bg[yy * w + xx] && sat(px[off + yy * stride + xx]) >= BG_SAT;
      if (item(x - 1, y) || item(x + 1, y) || item(x, y - 1) || item(x, y + 1)) keep.push(k);
    }
    for (const k of keep) bg[k] = 0;
  }
  // Nieten in den Ecken (einzelne Pixel nahe der Ecke, rundherum Hintergrund) gehören zur Fliese
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (bg[k] || Math.min(x, w - 1 - x) > 3 || Math.min(y, h - 1 - y) > 3) continue;
    let alone = true;
    for (let dy = -1; dy <= 1 && alone; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if ((dx || dy) && xx >= 0 && yy >= 0 && xx < w && yy < h && !bg[yy * w + xx]) { alone = false; break; }
    }
    if (alone) bg[k] = 1;
  }
  return bg;
}

function h3(a: number, b: number, c: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Bits der Seiten für `raggedCut`/`raggedSheet`: links, rechts, oben, unten. */
export const SIDE_L = 1, SIDE_R = 2, SIDE_U = 4, SIDE_D = 8;

/**
 * Wird Pixel (x, y) eines Material-Blocks weggeschnitten (dort scheint das Gestein darunter durch)?
 * Nur an Seiten in `mask`; Tiefe der Franse 1–4 px, je Spalte/Zeile etwas anders, fest aus `seed`.
 */
export function raggedCut(x: number, y: number, mask: number, seed: number): boolean {
  const depth = (k: number, side: number) => {
    // weiche Welle (benachbarte Pixel ähnlich) + etwas Körnung
    const a = h3(Math.floor(k / 3), side, seed) % 3, b = h3(Math.floor(k / 3) + 1, side, seed) % 3;
    const u = (k % 3) / 3;
    return 1 + Math.round(a * (1 - u) + b * u) + (h3(k, side, seed + 7) % 4 === 0 ? 1 : 0);
  };
  if ((mask & SIDE_L) && x < depth(y, 1)) return true;
  if ((mask & SIDE_R) && B - 1 - x < depth(y, 2)) return true;
  if ((mask & SIDE_U) && y < depth(x, 3)) return true;
  if ((mask & SIDE_D) && B - 1 - y < depth(x, 4)) return true;
  // Ecke zwischen zwei Schnitt-Seiten runder abschneiden
  const cx = x < B / 2 ? x : B - 1 - x, cy = y < B / 2 ? y : B - 1 - y;
  const sx = x < B / 2 ? SIDE_L : SIDE_R, sy = y < B / 2 ? SIDE_U : SIDE_D;
  if ((mask & sx) && (mask & sy) && cx + cy < 5) return true;
  return false;
}

// ---------- Sheets ableiten (Browser) ----------

const ITEM_SUFFIX = '_item';
const itemMade = new Map<string, CanvasImageSource>();
/** Sonderblöcke im Sheet `block`, deren Bild ein Ding auf Stein-Hintergrund ist. */
/** Runde 42: Dinge auf stark geflecktem Stein (eigene Hintergrund-Suche, siehe `findBackground`). */
export const SPECKLED_ANIMS = ['gold'];
export const ITEM_ANIMS = ['bomb', 'gold', 'shard', 'coin', 'laser', 'treasure', 'ultra', 'key', 'chest', 'star', 'gem'];

/** Dinge, deren Körper selbst steinfarben ist (Bombe): rundes Loch im Gestein statt Farb-Suche. */
export const ROUND_ANIMS = ['bomb'];
/** Maske (1 = weg) für ein rundes Fenster in der Frame-Mitte, Rand leicht gezackt. */
export function roundMask(w: number, h: number): Uint8Array {
  const m = new Uint8Array(w * h), cx = (w - 1) / 2, cy = (h - 1) / 2, R = Math.min(w, h) / 2 - 1.2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - cx, y - cy) + ((x * 7 + y * 13) % 3 === 0 ? 0.6 : 0);
    if (d > R) m[y * w + x] = 1;
  }
  return m;
}

/** Fassung von `name` ohne Stein-Hintergrund bei den Ding-Bildern (oder `name`, solange es nicht geht). */
export function itemSheet(name = 'block', all = false): string {
  const sh = sheets[name];
  if (!sh || !sh.custom) return name;
  const key = name + ITEM_SUFFIX;
  if (sheets[key] && itemMade.get(name) === sh.img) return key;
  if (typeof document === 'undefined') return name;
  const img = sh.img as HTMLImageElement | ImageBitmap | HTMLCanvasElement;
  const W = img.width, H = img.height;
  if (!W || !H) return name;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return name;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H);
  const px = new Uint32Array(d.data.buffer);
  const fw = sh.frameW, fh = sh.frameH;
  const done = new Set<number>();
  for (const a of all ? Object.keys(sh.animations) : ITEM_ANIMS) {
    const an = sh.animations[a];
    if (!an) continue;
    for (const fi of an.frames) {
      if (done.has(fi)) continue;
      done.add(fi);
      const sx = (fi % sh.cols) * fw, sy = Math.floor(fi / sh.cols) * fh;
      const off = sy * W + sx;
      const bg = ROUND_ANIMS.includes(a) ? roundMask(fw, fh) : findBackground(px, W, off, fw, fh, SPECKLED_ANIMS.includes(a));
      for (let yy = 0; yy < fh; yy++) for (let xx = 0; xx < fw; xx++) if (bg[yy * fw + xx]) px[off + yy * W + xx] = 0;
    }
  }
  x.putImageData(d, 0, 0);
  sheets[key] = { ...sh, file: sh.file + '#item', img: c };
  itemMade.set(name, sh.img);
  return key;
}
/** Hat das Block-Bild einen abgelösten Vordergrund? */
export function isItemAnim(anim: string): boolean { return ITEM_ANIMS.includes(anim); }

const raggedCache = new TileStore<string>(B, 1024); // Leistung (Runde 50): gemeinsame Leinwände
let raggedWork: CanvasRenderingContext2D | null = null;
let raggedImg: CanvasImageSource | null = null;
/**
 * Material-Block (Frame `frame` von `anim` im Sheet `name`) mit Seiten-Franse `mask`, ohne Fase. Zwischengespeichert.
 * Gibt null zurück, solange es nicht geht (dann zeichnet der Aufrufer das alte Bild).
 */
export function raggedSheet(name: string, anim: string, frame: number, mask: number): Tile | null {
  const sh = sheets[name];
  if (!sh || !sh.custom || typeof document === 'undefined') return null;
  if (raggedImg !== sh.img) { raggedCache.clear(); raggedImg = sh.img; }
  const a = sh.animations[anim];
  if (!a) return null;
  const fi = a.frames[Math.min(frame, a.frames.length - 1)];
  const key = `${name}|${fi}|${mask}`;
  const have = raggedCache.get(key);
  if (have) return have;
  const fw = sh.frameW, fh = sh.frameH;
  if (fw !== B || fh !== B) return null;
  if (!raggedWork) {
    const c = document.createElement('canvas');
    c.width = c.height = B;
    raggedWork = c.getContext('2d', { willReadFrequently: true });
  }
  const x = raggedWork;
  if (!x) return null;
  x.clearRect(0, 0, B, B);
  x.drawImage(sh.img, (fi % sh.cols) * fw, Math.floor(fi / sh.cols) * fh, fw, fh, 0, 0, fw, fh);
  const d = x.getImageData(0, 0, fw, fh);
  const px = new Uint32Array(d.data.buffer), src = px.slice();
  // Fase weg: Rand-Pixel bekommen das Pixel zwei weiter innen (Muster läuft weiter statt Grundfarbe-Fläche)
  const inner = (v: number, n: number) => (v < 2 ? v + 2 : v >= n - 2 ? v - 2 : v);
  for (let yy = 0; yy < fh; yy++) for (let xx = 0; xx < fw; xx++) {
    const sx = inner(xx, fw), sy = inner(yy, fh);
    if (sx !== xx || sy !== yy) px[yy * fw + xx] = src[sy * fw + sx];
  }
  const seed = h3(fi, mask, 31);
  for (let yy = 0; yy < fh; yy++) for (let xx = 0; xx < fw; xx++) if (raggedCut(xx, yy, mask, seed)) px[yy * fw + xx] = 0;
  return raggedCache.put(key, d);
}

// ---------- weiche Schatten-Ebene ----------

/** Wie stark ein Wert pro Zelle in die Ebene geht: dunkel (Fels-Tiefe, dunkle Bänder, arm) und hell (helle Bänder). */
export interface ShadeCell { dark: number; light: number }

/** Unterteilung eines Blocks für den weichen Schatten (4 → Stufen zu 4 Welt-Pixeln). */
export const SHADE_SUB = 4;

/**
 * Wert an Stelle (fx, fy) in Zellen-Einheiten (Zell-Mitte = ganzzahlig), weich zwischen den Zell-Mitten
 * (bilinear). `v` = Werte je Zelle, Rand wird gehalten. Rein, getestet.
 */
export function bilinear(v: ArrayLike<number>, cols: number, rows: number, fx: number, fy: number): number {
  const x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, w = fy - y0;
  const at = (x: number, y: number) => v[Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))];
  return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w;
}

/**
 * Abdunkeln/Aufhellen je Feld als Werte je Zelle; gemalt wird je Block in SHADE_SUB×SHADE_SUB Stufen, die weich
 * zwischen den Zell-Mitten verlaufen (keine Kante an der Zellgrenze). Landet so im Kachel-Zwischenspeicher.
 * Offene Zellen übernehmen den Schnitt ihrer Block-Nachbarn, damit der Verlauf am Gang nicht abbricht.
 */
/**
 * Runde 22 (Bewertung: Tiefe wirkt unruhig): weichzeichnen 3×3 (Mitte 4, Seiten 2, Ecken 1), damit ein einzelner
 * Block nie als eigenes helles/dunkles Quadrat heraussticht. Am Rand zählen nur vorhandene Nachbarn.
 */
export function soften(v: Float32Array, cols: number, rows: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(v.length);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let s = 0, w = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= rows) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= cols) continue;
        const k = (dx ? 1 : 2) * (dy ? 1 : 2);
        s += v[yy * cols + xx] * k; w += k;
      }
    }
    out[y * cols + x] = s / w;
  }
  return out;
}

const SHADE_RING = 32;
function smallCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SHADE_SUB; c.height = SHADE_SUB;
  return c;
}

export class ShadeLayer {
  on = true;
  private key = '';
  private cols = 1;
  private rows = 1;
  private dv = new Float32Array(0);
  private lv = new Float32Array(0);
  /** Werte neu rechnen, wenn sich `key` geändert hat. */
  sync(key: string, cols: number, rows: number, cell: (i: number) => ShadeCell | null) {
    if (!this.on) { this.dv = new Float32Array(0); return; }
    if (key === this.key && this.dv.length === cols * rows) return;
    this.key = key; this.cols = cols; this.rows = rows;
    const n = cols * rows, dv = new Float32Array(n), lv = new Float32Array(n), alive = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const c = cell(i);
      if (!c) continue;
      alive[i] = 1; dv[i] = c.dark; lv[i] = c.light;
    }
    for (let i = 0; i < n; i++) {
      if (alive[i]) continue;
      const x = i % cols;
      let sd = 0, sl = 0, k = 0;
      for (const j of [x > 0 ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
        if (j < 0 || j >= n || !alive[j]) continue;
        sd += dv[j]; sl += lv[j]; k++;
      }
      if (k) { dv[i] = sd / k; lv[i] = sl / k; }
    }
    const nd = soften(dv, cols, rows), nl = soften(lv, cols, rows);
    this.dropChanged(nd, nl, cols, rows);
    this.dv = nd; this.lv = nl;
  }
  /**
   * Leistung (Runde 37): der Schlüssel ändert sich bei jedem abgebauten Block. Statt alle Block-Bilder wegzuwerfen,
   * nur die Blöcke neu malen, deren Werte im 3×3-Umkreis (mehr liest `bilinear` nicht) sich geändert haben.
   */
  private dropChanged(nd: Float32Array, nl: Float32Array, cols: number, rows: number) {
    const od = this.dv, ol = this.lv;
    if (od.length !== nd.length || this.cellCols !== cols) { this.dropAll(); this.cellCols = cols; return; }
    for (let i = 0; i < nd.length; i++) {
      if (od[i] === nd[i] && ol[i] === nl[i]) continue;
      const x = i % cols, y = (i - x) / cols;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < cols && yy >= 0 && yy < rows) this.drop(yy * cols + xx);
      }
    }
  }
  /**
   * Leistung: fertige Schattierung je Block als kleines Bild, neu nur bei geänderten Werten. Runde 43: das Bild hat nur
   * SHADE_SUB×SHADE_SUB Pixel (ein `putImageData` statt bis zu 32 Rechtecken) und wird scharf auf Block-Größe gezogen.
   */
  private cells = new TileStore<number>(SHADE_SUB, 1 << 16);
  /** Blöcke, deren Bild gilt: 1 = liegt in `cells`, 2 = nichts zu malen */
  private state = new Uint8Array(0);
  private cellCols = 0;
  /**
   * Leistung (Runde 47): Hier entstanden im Late-Game ~170 neue Leinwände je Bild. Jede ist für den Browser ein
   * schweres Objekt; alle paar Sekunden hielt er dafür 100-400 ms zum Aufräumen an. Darum: nie wegwerfen, sondern
   * wiederverwenden. Seit Runde 50 teilen sich die Block-Bilder wenige Leinwände (`cells`), `ring` = Zwischenbilder beim Malen der Feld-Kacheln
   * (die Kachel merkt sich das Ergebnis selbst, ein eigenes Bild je Block ist dort überflüssig).
   */
  private ring: HTMLCanvasElement[] = [];
  private ringAt = 0;
  private img: ImageData | null = null;
  private drop(i: number) {
    if (this.state[i] === 1) this.cells.drop(i);
    this.state[i] = 0;
  }
  private dropAll() {
    this.cells.clear();
    this.state = new Uint8Array(this.cols * this.rows);
  }
  /** Block i weich abdunkeln/aufhellen, oben links bei (L, T). `once` = wird nur in eine Feld-Kachel gemalt (nicht merken). */
  cell(ctx: CanvasRenderingContext2D, i: number, L: number, T: number, once = false) {
    if (i >= this.dv.length) return;
    if (typeof document === 'undefined') { this.paintCell(ctx, i, L, T); return; }
    let tile: Tile | undefined, ring: HTMLCanvasElement | undefined;
    if (this.state[i] === 1) tile = this.cells.get(i);
    else if (this.state[i] === 2) return;
    else {
      const img = this.paintSmall(i);
      if (!img) { if (!once) this.state[i] = 2; return; }
      if (once) {
        ring = this.ring[this.ringAt] ??= smallCanvas();
        this.ringAt = (this.ringAt + 1) % SHADE_RING;
        ring.getContext('2d')!.putImageData(img, 0, 0);
      } else { tile = this.cells.put(i, img); this.state[i] = 1; }
    }
    const sm = ctx.imageSmoothingEnabled;
    if (sm) ctx.imageSmoothingEnabled = false;
    if (tile) drawTile(ctx, tile, L, T, B); else if (ring) ctx.drawImage(ring, L, T, B, B);
    if (sm) ctx.imageSmoothingEnabled = true;
  }
  /** Gleiche Werte wie `paintCell` (2-%-Stufen), dunkel und hell übereinander gemischt, als S×S-Bild. null = nichts. */
  private paintSmall(i: number): ImageData | null {
    const cols = this.cols, rows = this.rows, x = i % cols, y = (i - x) / cols, S = SHADE_SUB;
    const img = this.img ?? (this.img = new ImageData(S, S)), d = img.data;
    d.fill(0);
    let any = false;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const fx = x + (sx + 0.5) / S - 0.5, fy = y + (sy + 0.5) / S - 0.5;
      const ad = Math.max(0, Math.round(Math.min(1, bilinear(this.dv, cols, rows, fx, fy)) * 50) / 50);
      const al = Math.max(0, Math.round(Math.min(1, bilinear(this.lv, cols, rows, fx, fy)) * 50) / 50);
      if (ad <= 0 && al <= 0) continue;
      any = true;
      // „hell über dunkel“ (source-over): Deckkraft und Farbe der Mischung
      const kd = ad * (1 - al), A = al + kd, o = (sy * S + sx) * 4;
      d[o] = Math.round((255 * al + 8 * kd) / A);
      d[o + 1] = Math.round((236 * al + 3 * kd) / A);
      d[o + 2] = Math.round((210 * al + 20 * kd) / A);
      d[o + 3] = Math.round(A * 255);
    }
    return any ? img : null;
  }
  /** Malt die Schattierung; true, wenn etwas gemalt wurde (ohne Browser, z. B. in Tests). */
  private paintCell(ctx: CanvasRenderingContext2D, i: number, L: number, T: number): boolean {
    let any = false;
    const cols = this.cols, rows = this.rows, x = i % cols, y = (i - x) / cols, S = SHADE_SUB, q = B / S;
    for (const light of [false, true]) {
      const v = light ? this.lv : this.dv;
      let last = '';
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const a = bilinear(v, cols, rows, x + (sx + 0.5) / S - 0.5, y + (sy + 0.5) / S - 0.5);
        const qa = Math.round(Math.min(1, a) * 50) / 50; // 2-%-Stufen: weniger Farbwechsel
        if (qa <= 0) continue;
        const col = light ? `rgba(255,236,210,${qa})` : `rgba(8,3,20,${qa})`;
        if (col !== last) { ctx.fillStyle = col; last = col; }
        ctx.fillRect(L + sx * q, T + sy * q, q, q);
        any = true;
      }
    }
    return any;
  }
  reset() { this.key = ''; this.dropAll(); }
}

/** Tiefe des Ausbruchs (0-2 Pixel) an Kanten-Pixel `k` der Seite `side`. */
function openDepth(k: number, side: number, seed: number): number {
  const w = h3(Math.floor(k / 4), side, seed + 31) % 5, w2 = h3(Math.floor(k / 4) + 1, side, seed + 31) % 5;
  const u = (k % 4) / 4, a = (w < 2 ? 1 : 0) * (1 - u) + (w2 < 2 ? 1 : 0) * u;
  return Math.round(a) + (h3(k, side, seed + 37) % 11 === 0 ? 1 : 0);
}

/**
 * Runde 30 (Wunsch der Person: weniger harte Schnitte zum offenen Raum): Tiefe (px), um die ein Block an einer
 * offenen Seite angeknabbert ist, je Pixel entlang der Kante (`k`), leise Welle 0–1 px, selten 2 px; an Ecken zwischen
 * zwei offenen Seiten rund ausgebrochen (Radius `OPEN_ROUND`). 0 = nichts weg. Rein, für Kachel-Zwischenspeicher.
 */
export const OPEN_ROUND = 4;
export function openEdgeCut(x: number, y: number, mask: number, seed: number): boolean {
  // nur die zwei äußersten Pixel können wegfallen, innen gar nicht erst rechnen
  if ((mask & SIDE_L) && x < 2 && x < openDepth(y, 1, seed)) return true;
  if ((mask & SIDE_R) && B - 1 - x < 2 && B - 1 - x < openDepth(y, 2, seed)) return true;
  if ((mask & SIDE_U) && y < 2 && y < openDepth(x, 3, seed)) return true;
  if ((mask & SIDE_D) && B - 1 - y < 2 && B - 1 - y < openDepth(x, 4, seed)) return true;
  const left = x < B / 2, top = y < B / 2;
  const sx = left ? SIDE_L : SIDE_R, sy = top ? SIDE_U : SIDE_D;
  if ((mask & sx) && (mask & sy)) {
    const cx = left ? x : B - 1 - x, cy = top ? y : B - 1 - y, r = OPEN_ROUND + (h3(sx, sy, seed) % 2);
    if (cx < r && cy < r) { const dx = r - cx - 0.5, dy = r - cy - 0.5; if (dx * dx + dy * dy > r * r) return true; }
  }
  return false;
}
