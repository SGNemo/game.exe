// Runde 19 (Wunsch der Person, nur Optik): gleiche Erz-Blöcke nebeneinander als EIN Brocken zeichnen.
// Pixel kommen rein aus oreforms.ts (bodyPixels); hier: Nachbar-Maske, Zwischenspeicher der 16×16-Bilder,
// Zeichnen. 18.12.: Einzel-Erz = Einzelbild, verbundene Erze = EIN durchgehendes Stück ohne Einzelbilder.
import { BLOCK, type Field } from './field';
import { bodyPixels, EW_MID, M_B, M_BL, M_BR, M_L, M_R, M_T, M_TL, M_TR } from './oreforms';
import { faintPixels, isBigOre, singlePixels } from './oresingle';
import { drawTile, TileStore, type Tile } from './tilestore';
import { lumpPixels } from './orejoin';
import { ADER_BIG, aderAt, calmLevel, faintLook, glowOk, oreCalmMap, quietAlpha, singleLook, specialAlpha, type OreCalm } from './orecalm';

/** so viele Varianten je Erz/Dichte/Maske (Wellen der Kante, Kristalle) */
const VARIANTS = 6;
const DIRS: [number, number, number][] = [[-1, 0, M_L], [1, 0, M_R], [0, -1, M_T], [0, 1, M_B], [-1, -1, M_TL], [1, -1, M_TR], [-1, 1, M_BL], [1, 1, M_BR]];

interface Img { cv: HTMLCanvasElement; a: Uint8Array }

export class OreBodies {
  /** Schalter zum Vergleichen (?formen=0) */
  on = typeof location === 'undefined' || !/[?&]formen=0/.test(location.search);
  private imgs = new Map<string, Img | null>();
  /** Runde 30: verbundene Erze als Erz-Haufen (false = alte Ader, ?erzart=alt zum Vergleichen) */
  lumps = typeof location === 'undefined' || !/[?&]erzart=alt/.test(location.search);
  /** Leistung (Runde 50): Bilder auf wenigen gemeinsamen Leinwänden statt je Block eine eigene */
  private cells = new TileStore<string>(BLOCK, 4096);
  private singles = new TileStore<string>(BLOCK, 2048);
  /** Erze ohne eigene Pixel-Fassung (dann malt game.ts das alte Bild) */
  private none = new Set<string>();
  /** Runde 35: ruhige Erz-Optik bei viel Erz (Leit-Erz, kleine Körner, wenig Leuchten), ?erzruhe=0 = aus */
  calmOn = typeof location === 'undefined' || !/[?&]erzruhe=0/.test(location.search);
  private calmKey = '';
  /** Runde 51b: bei viel Erz nur wenige Adern deutlich, dazwischen zarte Körner (?adern=0 = aus) */
  aderOn = typeof location === 'undefined' || !/[?&]adern=0/.test(location.search);
  /** liegt Zelle i in einer sichtbaren Erz-Ader? (Welt-Lage in Zellen, damit es über Felder weiterläuft) */
  inAder(f: Field, i: number): boolean {
    return aderAt(f.xc(f.x(i)), Math.round(f.depth0 / Math.max(0.25, f.span / f.rows)) + f.y(i));
  }
  private calmMap: OreCalm | null = null;

  /** Erz-Anteil und Leit-Erz des Feldes (einmal je Feld gerechnet) */
  calm(f: Field): OreCalm | null {
    if (!this.calmOn) return null;
    const key = `${f.depth0}|${f.seed}|${f.cols}|${f.rows}`;
    if (key !== this.calmKey || !this.calmMap) {
      this.calmKey = key;
      this.calmMap = oreCalmMap(f.cols, f.rows, i => f.vein[i], i => !f.solid[i] && f.maxHp[i] < Infinity, i => f.special[i] || '');
    }
    return this.calmMap;
  }

  /** Deckkraft des Erz-Bildes: 1 = normal; bei viel Erz verschwimmen Nicht-Leit-Erze im Gestein (Bilder ohne eigene Körner-Fassung) */
  quietAlpha(f: Field, i: number): number {
    const c = this.calm(f);
    if (!c) return 1;
    const a = f.anchor(i);
    return quietAlpha(f.vein[a], c.lead[a], c.share);
  }

  /** Deckkraft eines Ding-Sonderblocks: bei viel Bunt bleibt nur das häufigste Ding im Bereich klar */
  specialAlpha(f: Field, i: number): number {
    const c = this.calm(f);
    if (!c) return 1;
    return specialAlpha(f.special[i] || '', c.leadSp[i], c.share);
  }

  /** Darf Erz/Sonderblock i leuchten? (Erz-Konfetti vermeiden) */
  glows(f: Field, i: number, hh: number): boolean {
    const c = this.calm(f);
    if (!c) return true;
    if (specialAlpha(f.special[i] || '', c.leadSp[i], c.share) < 1) return false;
    const a = f.anchor(i);
    if (this.aderOn && f.vein[a] && calmLevel(c.share) > 0.5 && !this.inAder(f, i)) return false;
    return glowOk(f.vein[a], c.lead[a], hh, c.share);
  }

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
   * Erz-Block, der zu einer Form gehört (18.12., Wunsch der Person: „kein connected Block einzeln“):
   * nur Gestein ohne Erz-Einzelbild, darüber das Stück der durchgehenden Ader/des Brockens über die ganze Form.
   * Gibt false zurück, wenn der Block allein steht (dann zeichnet game.ts das Einzel-Bild wie bisher).
   */
  draw(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number, hh: number, host: () => void): boolean {
    const m = this.mask(f, i);
    if (!(m & (M_L | M_R | M_T | M_B))) return false;
    if (this.lumps) {
      const tile = this.joinCell(f, i, m);
      if (!tile) return false;
      host();
      drawTile(ctx, tile, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2));
      return true;
    }
    const im = this.img(f.vein[i], f.density[i], m, hh % VARIANTS, this.edgeW(f, i, m));
    if (!im) return false;
    host();
    ctx.drawImage(im.cv, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2));
    return true;
  }

  /** Bild einer Form-Zelle (hängt an der Lage im Feld, damit Brocken über die Kante nahtlos weiterlaufen) */
  private joinCell(f: Field, i: number, m: number): Tile | null {
    const key = `${f.depth0}|${i}|${m}|${f.vein[i]}|${f.density[i]}`;
    return this.cells.get(key) ?? this.make(this.cells, key, f.vein[i], () => lumpPixels(f.vein[i], f.density[i], m, f.x(i), f.y(i), f.depth0, BLOCK));
  }
  /** Bild malen und ablegen; null, wenn das Erz keine Pixel-Fassung hat (oder ohne Browser). */
  private make(store: TileStore<string>, key: string, ore: string, paint: () => ArrayLike<number> | null): Tile | null {
    if (typeof document === 'undefined' || this.none.has(ore)) return null;
    const px = paint();
    if (!px) { this.none.add(ore); return null; }
    return store.put(key, new ImageData(new Uint8ClampedArray(px), BLOCK, BLOCK));
  }

  /** Einzel-Erz (18.12.): Gestein wie die Nachbarn (host) + Erz-Bild ohne Stein, groß (alter Erz-Block) oder klein. */
  drawSingle(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number, hh: number, host: () => void): boolean {
    if (!this.on) return false;
    const a = f.anchor(i), ore = f.vein[a], c = this.calm(f);
    const ader = !!c && this.aderOn && this.inAder(f, i);
    const faint = c && this.aderOn ? faintLook(f.density[i], hh, c.share, ader) : null;
    const look = c ? singleLook(ore, c.lead[a], f.density[i], hh, c.share) : { big: isBigOre(f.density[i], hh), dens: f.density[i] };
    // in einer Ader zeigt das Leit-Erz öfter den großen Erz-Block, damit die Ader als Ganzes lesbar ist
    if (ader && c && ore === c.lead[a] && ((hh >>> 9) % 100) / 100 < ADER_BIG * calmLevel(c.share)) look.big = true;
    const dens = look.dens, big = look.big, v = hh % (VARIANTS * 2);
    const key = faint !== null ? `f|${ore}|${faint}|${hh % 24}` : `s|${ore}|${dens}|${big}|${v}`;
    const im = this.singles.get(key) ?? this.make(this.singles, key, ore, () => faint !== null ? faintPixels(ore, faint, (hh % 24) * 53 + 11, BLOCK) : singlePixels(ore, dens, v * 31 + 7, big, BLOCK));
    if (!im) return false;
    host();
    drawTile(ctx, im, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2));
    return true;
  }
}
