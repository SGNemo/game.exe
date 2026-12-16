// Runde 19 (Wunsch der Person, nur Optik): gleiche Erz-Blöcke nebeneinander als EIN Brocken zeichnen.
// Pixel kommen rein aus oreforms.ts (bodyPixels); hier: Nachbar-Maske, Zwischenspeicher der 16×16-Bilder,
// Zeichnen (Gestein darunter + Brocken darüber) und ein gemeinsamer Glanz-Streifen über die ganze Form.
import { drawSprite, sheets } from '../assets';
import { BLOCK, type Field } from './field';
import { bodyPixels, EW_MID, M_B, M_BL, M_BR, M_L, M_R, M_T, M_TL, M_TR } from './oreforms';
import { seamless, type Seams } from './rockart';

/** so viele Varianten je Erz/Dichte/Maske (Wellen der Kante, Kristalle) */
const VARIANTS = 6;
const DIRS: [number, number, number][] = [[-1, 0, M_L], [1, 0, M_R], [0, -1, M_T], [0, 1, M_B], [-1, -1, M_TL], [1, -1, M_TR], [-1, 1, M_BL], [1, 1, M_BR]];

interface Img { cv: HTMLCanvasElement; a: Uint8Array }

export class OreBodies {
  /** Schalter zum Vergleichen (?formen=0) */
  on = typeof location === 'undefined' || !/[?&]formen=0/.test(location.search);
  private imgs = new Map<string, Img | null>();
  private boxes = new Map<number, [number, number]>();
  private boxT = -1;

  /** gehören i und j zum selben Brocken? Nur Zellen derselben gesetzten Form (Wunsch der Person), gleiches Erz, normale Blöcke */
  private same(f: Field, i: number, j: number): boolean {
    return j >= 0 && f.shape[i] >= 0 && f.shape[j] === f.shape[i] && f.hp[j] > 0 && !f.solid[j] && !f.special[j] && f.link[j] < 0 && f.vein[j] === f.vein[i] && f.built(j);
  }

  /** 8-Bit-Nachbar-Maske (siehe oreforms M_*) */
  mask(f: Field, i: number): number {
    if (!this.on || !f.vein[i] || f.shape[i] < 0 || f.special[i] || f.link[i] >= 0) return 0;
    f.formOf(i); // Formen ggf. neu bestimmen
    const x = f.x(i), y = f.y(i);
    let m = 0;
    for (const [dx, dy, bit] of DIRS) if (this.same(f, i, f.at(x + dx, y + dy))) m |= bit;
    return m;
  }

  /**
   * Breite jeder Verbindung (Runde 21, Wunsch der Person „mal flach, mal dick“): Stufe 0-2 je gemeinsamer Kante,
   * fest aus den beiden Zellen und der Feld-Tiefe; beide Seiten rechnen dieselbe Stufe (nahtlos).
   */
  edgeW(f: Field, i: number, m: number): number {
    if (!this.on) return EW_MID;
    const x = f.x(i), y = f.y(i);
    let ew = 0;
    const cls = (j: number) => {
      const a = Math.min(i, j), b = Math.max(i, j);
      const h = (((a * 73856093) ^ (b * 19349663) ^ (f.depth0 * 83492791)) >>> 0) % 100;
      return h < 34 ? 0 : h < 72 ? 1 : 2;
    };
    if (m & M_L) ew |= cls(f.at(x - 1, y));
    if (m & M_R) ew |= cls(f.at(x + 1, y)) << 2;
    if (m & M_T) ew |= cls(f.at(x, y - 1)) << 4;
    if (m & M_B) ew |= cls(f.at(x, y + 1)) << 6;
    return ew;
  }

  private img(ore: string, dens: number, mask: number, v: number, ew = EW_MID): Img | null {
    const key = `${ore}|${dens}|${mask}|${v}|${ew}`;
    let im = this.imgs.get(key);
    if (im !== undefined) return im;
    const px = bodyPixels(ore, dens, mask, v * 17 + 5, BLOCK, ew);
    if (!px || typeof document === 'undefined') im = null;
    else {
      const cv = document.createElement('canvas');
      cv.width = cv.height = BLOCK;
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), BLOCK, BLOCK), 0, 0);
      const a = new Uint8Array(BLOCK * BLOCK);
      for (let k = 0; k < a.length; k++) a[k] = px[k * 4 + 3] === 255 ? 1 : 0;
      im = { cv, a };
    }
    if (this.imgs.size > 8000) this.imgs.clear();
    this.imgs.set(key, im);
    return im;
  }

  /**
   * Erz-Block als Teil eines Brockens zeichnen: Gestein (ohne Erz) und darüber das Brocken-Bild.
   * Gibt false zurück, wenn der Block allein steht (dann zeichnet game.ts das Einzel-Bild wie bisher).
   */
  draw(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number, hh: number, oreA: string, seamO: string, seams: Seams, variety: () => void): boolean {
    const m = this.mask(f, i);
    if (!(m & (M_L | M_R | M_T | M_B))) return false;
    const im = this.img(f.vein[i], f.density[i], m, hh % VARIANTS, this.edgeW(f, i, m));
    if (!im) return false;
    const host = oreA.slice(oreA.indexOf('@') + 1);
    const seamB = seamless('block');
    const ba = sheets[seamB]?.animations[host] ?? sheets.block?.animations[host];
    if (!ba) return false;
    drawSprite(ctx, seamB, host, 0, x, y, { flip: (hh & 64) > 0, frame: hh % ba.frames.length });
    if (seamO !== 'ore_rock') seams.note(i, host);
    variety();
    ctx.drawImage(im.cv, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2));
    return true;
  }

  /** Bereich der Form auf der Diagonalen (x + y in Pixeln): einmal je Bild gerechnet */
  private box(f: Field, i: number, t: number): [number, number] {
    if (t !== this.boxT) { this.boxes.clear(); this.boxT = t; }
    const id = f.form[i];
    const key = id >= 0 ? id : -1 - i;
    let b = this.boxes.get(key);
    if (b) return b;
    let lo = Infinity, hi = -Infinity;
    const cells = id >= 0 ? f.forms[id]?.cells ?? [i] : [i];
    for (const c of cells) { const s = (f.x(c) + f.y(c)) * BLOCK; lo = Math.min(lo, s); hi = Math.max(hi, s + 2 * BLOCK); }
    b = [lo, hi];
    this.boxes.set(key, b);
    return b;
  }

  /**
   * Gemeinsamer Glanz: ein schräger Streifen läuft über die ganze Form (nicht über jeden Block einzeln).
   * Gibt true zurück, wenn der Block zu einem Brocken gehört (dann kein Einzel-Glanz).
   */
  glint(ctx: CanvasRenderingContext2D, f: Field, i: number, t: number): boolean {
    const m = this.mask(f, i);
    if (!(m & (M_L | M_R | M_T | M_B))) return false;
    const id = f.form[i];
    // Takt je Form (bzw. je Zelle bei kleinen Paaren), langsam und selten
    const seed = id >= 0 ? (f.forms[id]?.cells[0] ?? i) : i;
    const ph = (t * (f.density[i] === 2 ? 0.06 : 0.035) + ((seed * 2654435761) >>> 0) % 1000 / 1000) % 1;
    if (ph > 0.08) return true;
    const [lo, hi] = this.box(f, i, t);
    const pos = lo - 4 + (ph / 0.08) * (hi - lo + 8);
    const im = this.img(f.vein[i], f.density[i], m, ((((i + f.depth0 * 977) * 2654435761) >>> 0) % VARIANTS), this.edgeW(f, i, m));
    if (!im) return true;
    const L = f.left + f.x(i) * BLOCK, T = f.y(i) * BLOCK, base = (f.x(i) + f.y(i)) * BLOCK;
    for (let py = 0; py < BLOCK; py++) for (let px = 0; px < BLOCK; px++) {
      const d = base + px + py - pos;
      if (d < 0 || d > 2 || !im.a[py * BLOCK + px]) continue;
      ctx.fillStyle = d < 1 ? 'rgba(255,255,255,0.4)' : 'rgba(255,250,230,0.16)';
      ctx.fillRect(L + px, T + py, 1, 1);
    }
    return true;
  }
}
