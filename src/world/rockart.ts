/**
 * Runde 11 „Nur Optik“: Gestein wirkt wie gewachsener Fels statt wie Kacheln.
 *
 * - `seamless(name)`: leitet aus einem Block-Sheet eine Fassung ohne Kachel-Rand ab (die hellen/dunklen
 *   Rand-Pixel werden durch Innen-Pixel ersetzt). Gleiches Gestein fließt so ineinander.
 * - `Seams`: merkt sich pro Bild, welche Gesteinsart wo gezeichnet wurde, und zeichnet danach nur dort
 *   eine Fuge, wo zwei Arten aneinanderstoßen (zart auch zwischen gleichen, damit Blöcke zählbar bleiben).
 * Reine Optik, kein Einfluss auf Spielwerte.
 */
import { sheets } from '../assets';

const SUFFIX = '_seam';
const madeFrom = new Map<string, CanvasImageSource>();

/** Liegt ein Pixel im Kachel-Rand (Fase oben/links 1 px, unten/rechts 2 px)? Dann ist seamMap(v) ≠ v. */
export function seamMap(v: number, n: number): number {
  if (v === 0) return 2;
  if (v === n - 1) return n - 3;
  if (v === n - 2) return n - 4;
  return v;
}

/** Name des randlosen Sheets (oder das Original, solange es noch nicht gebaut werden kann). */
export function seamless(name: string): string {
  const sh = sheets[name];
  if (!sh || !sh.custom) return name;
  const key = name + SUFFIX;
  if (sheets[key] && madeFrom.get(name) === sh.img) return key;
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
  const out = new Uint32Array(d.data.buffer);
  const src = out.slice();
  const fw = sh.frameW, fh = sh.frameH;
  for (let fy = 0; fy + fh <= H; fy += fh) for (let fx = 0; fx + fw <= W; fx += fw) {
    // Grundfarbe = häufigste Farbe im Inneren; der Rand bekommt sie (Fasen der Kachel fallen weg)
    const cnt = new Map<number, number>();
    let base = 0, best = 0;
    for (let py = 2; py < fh - 2; py++) for (let px = 2; px < fw - 2; px++) {
      const v = src[(fy + py) * W + fx + px], c = (cnt.get(v) ?? 0) + 1;
      cnt.set(v, c);
      if (c > best) { best = c; base = v; }
    }
    for (let py = 0; py < fh; py++) for (let px = 0; px < fw; px++) {
      if (seamMap(px, fw) !== px || seamMap(py, fh) !== py) out[(fy + py) * W + fx + px] = base;
    }
  }
  x.putImageData(d, 0, 0);
  sheets[key] = { ...sh, file: sh.file + '#seam', img: c };
  madeFrom.set(name, sh.img);
  return key;
}

/** Gesteinsart für Fugen: Dichte-Endung weg (coal_rich = coal), damit eine Ader nicht in Stücke zerfällt. */
export function matBase(anim: string): string {
  return anim.replace(/_(poor|rich)$/, '');
}

export const SEAM_SAME = 'rgba(10,5,22,0.16)';
const SEAM_DIFF = 'rgba(8,3,18,0.55)', SEAM_DIFF_SOFT = 'rgba(8,3,18,0.26)', SEAM_HI = 'rgba(255,240,220,0.07)';

/** Fugen-Puffer für ein Bild. */
export class Seams {
  private ids = new Map<string, number>();
  private mat = new Int32Array(0);
  private stamp = new Uint32Array(0);
  private frame = 1;
  private list: number[] = [];
  /** Runde 17: Mischkanten übernehmen den Übergang, die Fuge zwischen Gesteinsarten wird zarter. */
  soft = false;
  /** Runde 22: zarte Fuge auch zwischen gleichem Gestein (false = Blöcke fließen ganz ineinander) */
  same = true;
  /** Runde 22: Fuge zwischen verschiedenen Gesteinen (false = gewellte Mischgrenze übernimmt) */
  diff = true;

  begin(n: number) {
    if (this.mat.length < n) { this.mat = new Int32Array(n); this.stamp = new Uint32Array(n); }
    this.frame = (this.frame + 1) >>> 0 || 1;
    this.list.length = 0;
  }
  /** Zelle i wurde randlos mit Gesteinsart `anim` gezeichnet. */
  note(i: number, anim: string) {
    const b = matBase(anim);
    let id = this.ids.get(b);
    if (id === undefined) { id = this.ids.size + 1; this.ids.set(b, id); }
    this.mat[i] = id;
    this.stamp[i] = this.frame;
    this.list.push(i);
  }
  private at(i: number): number { return this.stamp[i] === this.frame ? this.mat[i] : 0; }

  /** Fugen nach rechts und unten zeichnen. Runde 14 (Leistung): alle Fugen einer Farbe als ein Pfad (6 statt ~2000 Aufrufe).
   *  Senkrechte Fugen überlappen sich untereinander nie, waagerechte auch nicht, darum sieht es gleich aus. */
  draw(ctx: CanvasRenderingContext2D, cols: number, rows: number, left: number, B: number) {
    const L = this.list;
    for (const vert of [true, false]) {
      for (const kind of [SEAM_SAME, SEAM_DIFF, SEAM_HI]) {
        let any = false;
        ctx.beginPath();
        for (let n = 0; n < L.length; n++) {
          const i = L[n], m = this.mat[i];
          const x = i % cols, y = (i - x) / cols;
          const o = vert ? (x < cols - 1 ? this.at(i + 1) : 0) : (y < rows - 1 ? this.at(i + cols) : 0);
          if (!o) continue;
          const same = o === m;
          if (kind === SEAM_SAME ? !same || !this.same : same || !this.diff) continue;
          const X = left + x * B, Y = y * B;
          const d = kind === SEAM_HI ? 0 : 1; // Fuge liegt im Block, Lichtkante gleich daneben
          if (vert) ctx.rect(X + B - d, Y, 1, B);
          else ctx.rect(X, Y + B - d, B, 1);
          any = true;
        }
        if (any) { ctx.fillStyle = kind === SEAM_DIFF && this.soft ? SEAM_DIFF_SOFT : kind; ctx.fill(); }
      }
    }
  }
}

/** Kleinste Sicht auf ein Feld, die RockShade braucht (rein, damit testbar). */
export interface OpenGrid { cols: number; rows: number; isAlive(i: number): boolean }

/**
 * Abstand jeder Zelle zum nächsten offenen Gang (0 = offen, 1 = Rand, … höchstens `cap`).
 * Tief im Fels wird es dunkler, Kanten zu Gängen bleiben hell: der Fels bekommt Masse.
 */
export function openDistance(g: OpenGrid, cap = 4): Uint8Array {
  const n = g.cols * g.rows, d = new Uint8Array(n).fill(cap);
  const q: number[] = [];
  for (let i = 0; i < n; i++) if (!g.isAlive(i)) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], v = d[i] + 1;
    if (v >= cap) continue;
    const x = i % g.cols;
    if (x > 0 && d[i - 1] > v) { d[i - 1] = v; q.push(i - 1); }
    if (x < g.cols - 1 && d[i + 1] > v) { d[i + 1] = v; q.push(i + 1); }
    if (i >= g.cols && d[i - g.cols] > v) { d[i - g.cols] = v; q.push(i - g.cols); }
    if (i + g.cols < n && d[i + g.cols] > v) { d[i + g.cols] = v; q.push(i + g.cols); }
  }
  return d;
}

/** Abdunklung je Abstand (Index = Abstand). */
export const DEPTH_SHADE = [0, 0, 0.07, 0.13, 0.18];

/** Zwischenspeicher für openDistance: neu, wenn sich das Feld ändert (Version) oder spätestens nach 1 s. */
export class RockShade {
  private field: unknown = null;
  private ver = -1;
  private at = -99;
  dist: Uint8Array = new Uint8Array(0);
  get(g: OpenGrid, ver: number, time: number): Uint8Array {
    if (g !== this.field || ver !== this.ver || time - this.at > 1 || this.dist.length !== g.cols * g.rows) {
      this.dist = openDistance(g);
      this.field = g; this.ver = ver; this.at = time;
    }
    return this.dist;
  }
}
