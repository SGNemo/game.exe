/**
 * Runde 45 (Kritiker-Paket 3, nur Optik): nach einem Weltenbruch sieht der Untergrund in jeder Welt anders aus.
 * Je Welt-Art (data/weltfx.ts, `WELT_ARTEN`) vier leise Zutaten, nichts davon liegt über Erzen oder Krümeln:
 * 1. Gestein: Färbung nur in weichen Flecken und feine Einlagerungen (`inlayAt`), im Kachel-Speicher mitgemalt,
 * 2. Rückwand: Farbton (Helligkeit und Muster bleiben) und ferne Gruppen aus denselben Dingen, je Feld einmal,
 * 3. Dinge an Decke und Boden offener Gänge (`DECO`): Kristalle, Goldranken, Korallen, Rosen, Glutholz,
 * 4. wenige Schwebeteilchen: Glitzer, Goldstaub, Leuchtpunkte, Blütenblätter, Funken.
 * Fest je Ort (Hash), kein rnd(), ohne Weltenbruch und ohne Grafik passiert nichts → Bot unverändert.
 * Vergleich `?weltlook=0` bzw. `game.weltLook.on = false`; Test-Ansicht `?weltart=gold` (nur Aussehen).
 */
import { WELT_ARTEN, weltArt } from '../data/weltfx';
import { h3, restAt } from './ambience';
import { RectBatch } from './batch';
import { decoAt } from './scenery';
import { campAt } from './cavelife';
import { DRUSEN_PAL } from './drusen';
import { BLOCK } from './field';
import type { Game } from './game';
import { glowPx, type GlowTone } from './glow';

type Ctx = CanvasRenderingContext2D;
export type WeltId = 'amethyst' | 'gold' | 'tuerkis' | 'rosen' | 'glut';
interface Look {
  /** Ton der Rückwand (Farbe, Stärke) und Flecken im Gestein */
  wall: string; wallA: number; rock: string; rockA: number;
  /** Einlagerungen im Gestein: dunkel, mittel, Lichtpunkt */
  vein: [string, string, string];
  /** Bewuchs auf dem festen Fels: Fläche, Lichtpunkte */
  moss: [string, string];
  glow: GlowTone;
  /** Schwebeteilchen: Farben, Steigen (+) oder Fallen (-) in px/s */
  motes: [string, string]; rise: number;
}
export const LOOKS: Record<WeltId, Look> = {
  amethyst: { wall: '#6a4cc4', wallA: 0.6, rock: '#5a3ca8', rockA: 0.4, vein: ['#2a1a52', '#6a4cc4', '#a78bff'], moss: ['#6a4cc4', '#b8a0ff'], glow: 'void', motes: ['#a78bff', '#e8e0ff'], rise: 1.5 },
  gold: { wall: '#a8742a', wallA: 0.6, rock: '#94661e', rockA: 0.36, vein: ['#3e2a10', '#8a6420', '#c79a3a'], moss: ['#8a6420', '#d8a848'], glow: 'warm', motes: ['#c79a3a', '#ffe9a8'], rise: -2 },
  tuerkis: { wall: '#1f8a86', wallA: 0.6, rock: '#1c7a78', rockA: 0.4, vein: ['#0e3a40', '#22767a', '#5fe0c8'], moss: ['#1f7a72', '#5fe0c8'], glow: 'cool', motes: ['#5fe0c8', '#d4fff4'], rise: 3 },
  rosen: { wall: '#a8447e', wallA: 0.52, rock: '#94386e', rockA: 0.38, vein: ['#421a38', '#8a3a72', '#ff8adf'], moss: ['#8a3a72', '#e888c8'], glow: 'pink', motes: ['#d870b8', '#ffd6f5'], rise: -7 },
  glut: { wall: '#a8401e', wallA: 0.52, rock: '#7a2a18', rockA: 0.38, vein: ['#24100c', '#8a3418', '#ff9a5a'], moss: ['#5a2a20', '#d0683a'], glow: 'core', motes: ['#e0683a', '#ffc890'], rise: 9 },
};

// ---------------- Bilder ----------------
const OUT = '#0b0616';
/**
 * Dinge je Welt als Pixel-Raster. 0–3 = Kristallfarben der Welt (hell → tief), g/G = Blattgrün, s = Stein, k = Kohle,
 * w = Holz. Decke: oberste Zeile hängt am Fels. Boden: unterste Zeile steht auf. Der dunkle Rand kommt von selbst.
 */
export const DECO: Record<WeltId, { top: string[][]; floor: string[][] }> = {
  amethyst: {
    top: [
      ['sss3333sssss', '.3012.012s3.', '..012.0123..', '..012.012.01', '...12.012.02', '...02.012.1.', '......012...', '.......02...', '.......1....'],
      ['ss3333ss', '.012.02.', '.012.12.', '..12.0..', '..02....', '..1.....'],
      ['s333sss333', '012.s.012.', '.12...012.', '.02....12.', '..1....02.', '........1.'],
    ],
    floor: [
      ['.....1......', '....012.....', '....0112..1.', '.1..0112.012', '012.0112.012', '0112.01120112', '01120112.0112', 's3330123s333s', '.ssssssssss.'],
      ['...1....', '..012...', '..012.1.', '1.012012', '02012012', 's333s33s'],
      ['.1.......1.', '012..1..012', '0112012.012', '.0110120112', '..01012012.', 's33s333s33s'],
    ],
  },
  gold: {
    top: [
      ['.gg....gg..', '..g.....g..', '.01g...0g..', '011g..011g.', '.2.g0..2g..', '...g01..g0.', '..0g12..g01', '.01g....2..', '..12.......', '...g0......', '...011.....', '....2......'],
      ['gg..gg.', '.g0..g.', '.g01.g0', '0g2..01', '01...2.', '.2.....'],
      ['.g...gg...g.', '.g0...g..0g.', '.01..0g.01g.', '..2.01g..2g.', '....2.g0..0.', '......01....', '......2.....'],
    ],
    floor: [
      ['.....0......', '....011.....', '...01122.00.', '..0112201112', '.01122011223', 's1123s112233', 'sssss3sss33s'],
      ['.0.....0....', '010.0.010.0.', '0110100110110', '.1201201201..', '..2.12..212..', '..g..g..g.g..', '...g.gg.gg...', '...gGgGgG....'],
      ['...00..', '..0112.', '.01122s', 's3223ss'],
    ],
  },
  tuerkis: {
    top: [
      ['G...G....G', 'g...g....g', 'G..Gg....G', 'g..G.....0', '0..g....011', '11.G.....1.', '1..0.......', '..011......', '...1.......'],
      ['.G..G.', '.g..g.', '.G..0.', '.0.011', '011.1.', '.1....'],
      ['gG.....Gg.', '.g..G..g..', '.G..g..G..', '.g..G..0..', '.0..g.011.', '011.0..1..', '.1.011....', '....1.....'],
    ],
    floor: [
      ['.0...0....0.', '.1.0.1.0..1.', '.12.112.0.12', '..12112.1.1.', '0..1211212..', '11..12112..0', '.112.122..11', '...12222112.', '....2223....', '..ss2233ss..'],
      ['....000.....', '..001111....', '.01101112...', '.111111122.00', '.333333330111', '....ss...3333', '....ss....s..', '..G.ss.G..s..', '.GgGssGgGGsG.'],
      ['..0..0..', '.01.012.', '.12.12.0', '..2112.1', '..1222.2', '.s2332s.'],
    ],
  },
  rosen: {
    top: [
      ['.G...G......', '.gG..g..G...', '..g.00..g...', '..G0121.Gg..', '.gg1213..g..', '..g.33..00..', '..G...g0121.', '.00....1213.', '0121....33..', '1213.....G..', '.33.........'],
      ['gG..G..', '.g..gG.', '.G.00..', '.g0121.', '...1213', '....33.'],
      ['.G....G..', '.g..G.g..', '.00.g.G..', '0121G.g..', '1213..00.', '.33..0121', '.....1213', '......33.'],
    ],
    floor: [
      ['.....00......', '....0121..00.', '.00.12130121.', '0121.33.12133', '1213gG.gG33..', '.33GgGgGgGgG.', '..gGgGgG1GgGg', '.GgGgGgGgGgG.', '..wGgwGgGwg..'],
      ['..00....', '.0121...', '.1213.00', '..33.012', '..g.G.13', '.Gg.gGg.', '..GgGg..'],
      ['.....00..', '.G..0121.', 'gGg.1213.', '.gGg.33..', '.0GgGgG..', '0.gGgG.1.'],
    ],
  },
  glut: {
    top: [
      ['kkkkkkkkkkk', '.kkk1kkkkk.', '..k11kkk2k.', '..kk2kk.1k.', '...k1kk.kk.', '...k12k..k.', '....k1k....', '....kk.....', '....k......'],
      ['kkkkkkk', '.k1kkk.', '.k2k1k.', '..k.kk.', '..k..k.'],
      ['kkkkkkkkk', 'k1kk.kk2k', '.k2k..k1.', '.k1k..kk.', '..kk...k.', '..k......'],
    ],
    floor: [
      ['.....kk......', '...kkk1k..kk.', '..kk11kkkk1k.', '.kk1k2kk2k2kk', 'kk21kkk11kkk1', 'k1kk22kk12kkk', '2k11k2kk1kk1k'],
      ['..w....w..', '..kw..kk..', '...kw.k..w', '...k1kk.kk', '...kk1kkk.', '...k21kk..', '..kkk1kk..', '..kk12kk2.', '.kk1kk21kk'],
      ['...kk...', '.kk1kkk.', 'kk21k2kk', 'k1k12k1k'],
    ],
  },
};

const imgs = new Map<string, HTMLCanvasElement>();
/** Raster → Farben mit dunklem Rand (rein). Kohle, Stein und Holz bekommen Licht von oben. */
export function decoPixels(id: WeltId, rows: string[]): { w: number; h: number; px: (string | null)[] } {
  const pal = DRUSEN_PAL[id], w = Math.max(...rows.map(r => r.length)) + 2, h = rows.length + 2;
  const ch = (x: number, y: number) => { const c = rows[y - 1]?.[x - 1]; return c && c !== '.' ? c : ''; };
  const px: (string | null)[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = ch(x, y), lit = !ch(x, y - 1), low = !ch(x + 1, y);
    if (!c) { px.push(ch(x - 1, y) || ch(x + 1, y) || ch(x, y - 1) || ch(x, y + 1) ? OUT : null); continue; }
    px.push(c >= '0' && c <= '3' ? pal[+c]
      : c === 'g' ? (id === 'gold' ? '#8a7a3a' : '#5c8f5a') : c === 'G' ? (id === 'tuerkis' ? '#2f6a5c' : '#3f6b4a')
      : c === 's' ? (lit ? '#8d7a98' : low ? '#3d3049' : '#5e4e6a') : c === 'w' ? (lit ? '#8a5a48' : '#4e3030')
      : lit ? '#6a4c50' : low ? '#241820' : (x * 3 + y * 5) % 7 === 0 ? '#4a343a' : '#36262c');
  }
  return { w, h, px };
}
const decoImage = (id: WeltId, top: boolean, v: number) => rasterImage(id, `${top}${v}`, DECO[id][top ? 'top' : 'floor'][v]);
/** Raster als fertiges Bild (einmal gemalt, `name` = Schlüssel je Welt). */
export function rasterImage(id: WeltId, name: string, rows: string[]): HTMLCanvasElement {
  const key = id + name;
  let c = imgs.get(key);
  if (!c) {
    const { w, h, px } = decoPixels(id, rows);
    c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    px.forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect(i % w, Math.floor(i / w), 1, 1); } });
    imgs.set(key, c);
  }
  return c;
}

// ---------------- Gestein ----------------
/** weiches Rauschen 0..1 in Pixeln, fest je Ort */
function soft(x: number, y: number, s: number, cell: number): number {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
  let u = x / cell - gx, v = y / cell - gy;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = h3(gx, gy, s), b = h3(gx + 1, gy, s), c = h3(gx, gy + 1, s), d = h3(gx + 1, gy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Wo die Welt im Gestein durchkommt: 0 = normales Gestein, 1 = Mitte eines Flecks (Welt-Pixel). */
export const patchAt = (x: number, y: number) => Math.max(0, Math.min(1, (soft(x, y, 451, 84) * 0.75 + soft(x, y, 452, 30) * 0.25 - 0.36) / 0.2));
/**
 * Einlagerung im Gestein an einem Welt-Pixel: -1 keine, sonst 0 dunkel, 1 mittel, 2 Lichtpunkt. Jede Welt hat eine
 * eigene Zeichnung: Quarzfäden schräg, Goldadern waagerecht, Malachit-Ringe, Ranken, eckige Glutrisse. Rein.
 */
export function inlayAt(id: WeltId, x: number, y: number): number {
  let v: number, w = 0.035;
  if (id === 'amethyst') v = soft(x + y * 0.6, (y - x * 0.6) * 0.35, 461, 9);
  else if (id === 'gold') v = soft(x * 0.35, y + Math.sin(x * 0.07) * 4, 462, 8);
  else if (id === 'tuerkis') { v = (soft(x, y, 463, 20) * 4) % 1; w = 0.06; }
  else if (id === 'rosen') { v = soft(x, y, 464, 12); w = 0.03; }
  else { v = soft(Math.floor(x / 2) * 2 + (y % 5), Math.floor(y / 2) * 2, 465, 13); w = 0.04; }
  const d = Math.abs(v - 0.5);
  if (d > w * 1.9) return -1;
  if (h3(Math.floor(x / 5), Math.floor(y / 5), 471) < 0.3) return -1; // Lücken: Fäden brechen ab
  if (d > w) return 0;
  return h3(x, y, 472) > 0.93 ? 2 : 1;
}

/** Höchstens so viele Gesteins-Leinwände (16×16 Zellen) im Speicher. */
const MAX_PAGES = 48;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// ---------------- Welt ----------------
interface Spot { x: number; y: number; img: HTMLCanvasElement; flip: boolean; top: boolean; lit: boolean; i: number }

export class WeltLook {
  on = typeof location === 'undefined' || !/[?&]weltlook=0/.test(location.search);
  private force = typeof location === 'undefined' ? null : (/[?&]weltart=(\w+)/.exec(location.search)?.[1] as WeltId | undefined) ?? null;
  private spots: Spot[] = [];
  private spotKey = '';
  private batch = new RectBatch();

  constructor(private g: Game) {}

  /** Art der Welt fürs Aussehen ('' = wie immer). Gehört in jeden Bild-Schlüssel, der das Gestein zeigt. */
  get id(): WeltId | '' {
    if (!this.on) return '';
    if (this.force && LOOKS[this.force]) return this.force;
    return (weltArt(this.g.s)?.id as WeltId | undefined) ?? '';
  }

  get look(): Look | null { const id = this.id; return id ? LOOKS[id] : null; }

  /**
   * Gestein einer Zelle (x, y = linke obere Ecke im Bild; cx, cy = Zelle im ganzen Untergrund). Das Bild je Zelle wird
   * einmal gerechnet und liegt mit 16×16 Nachbarn in einer Leinwand: ein Zeichen-Aufruf je Zelle statt Hunderten.
   */
  paintRock(ctx: Ctx, x: number, y: number, cx: number, cy: number) {
    const id = this.id;
    if (!id) return;
    if (this.pagesOf !== id) { this.pagesOf = id; this.pages.clear(); }
    const px = cx >> 4, py = cy >> 4, key = px + ',' + py, sx = cx & 15, sy = cy & 15;
    let pg = this.pages.get(key);
    if (!pg) {
      if (this.pages.size >= MAX_PAGES) this.pages.delete(this.pages.keys().next().value!);
      const c = document.createElement('canvas');
      c.width = c.height = 16 * BLOCK;
      this.pages.set(key, pg = { c, x: c.getContext('2d')!, done: new Uint8Array(256) });
    }
    if (!pg.done[sy * 16 + sx]) { pg.done[sy * 16 + sx] = 1; this.paintCell(pg.x, id, sx * BLOCK, sy * BLOCK, cx * BLOCK, cy * BLOCK); }
    ctx.drawImage(pg.c, sx * BLOCK, sy * BLOCK, BLOCK, BLOCK, x, y, BLOCK, BLOCK);
  }
  private pages = new Map<string, { c: HTMLCanvasElement; x: CanvasRenderingContext2D; done: Uint8Array }>();
  private pagesOf = '';
  private cellImg: ImageData | null = null;
  private paintCell(c: CanvasRenderingContext2D, id: WeltId, x: number, y: number, X: number, Y: number) {
    const L = LOOKS[id], rock = rgb(L.rock), vein = L.vein.map(rgb), im = (this.cellImg ??= c.createImageData(BLOCK, BLOCK)), d = im.data;
    const row = [0, 0, 0, 0]; // Fleck-Stärke in 4er-Schritten
    let p = 0;
    for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
      const o = (j * BLOCK + i) * 4;
      if (!(i & 3)) p = (j & 3) ? row[i >> 2] : (row[i >> 2] = patchAt(X + i + 2, Y + j + 2));
      const at = L.rockA * Math.round((0.3 + 0.7 * p) * 6) / 6; // überall ein Hauch, in Flecken deutlich
      const k = p < 0.3 ? -1 : inlayAt(id, X + i, Y + j);
      const av = k < 0 ? 0 : (k === 0 ? 0.45 : k === 1 ? 0.7 : 0.9) * Math.min(1, p * 1.2), A = av + at * (1 - av);
      for (let q = 0; q < 3; q++) d[o + q] = Math.round(((k < 0 ? 0 : vein[k][q] * av) + rock[q] * at * (1 - av)) / A);
      d[o + 3] = Math.round(A * 255);
    }
    c.putImageData(im, x, y);
  }

  /** Rückwand (einmal je Feld): Farbton bei gleicher Helligkeit, dazu ferne, dunkle Gruppen der Welt-Dinge. */
  paintWall(c: HTMLCanvasElement, w: number, h: number) {
    const id = this.id;
    if (!id) return;
    const L = LOOKS[id], x = c.getContext('2d')!, k = c.width / w;
    x.save();
    x.setTransform(k, 0, 0, k, 0, 0);
    x.imageSmoothingEnabled = false;
    // Gruppen: gleiche Dinge, groß und fern, als leiser Schattenriss
    const R = 88;
    for (let ry = 0; ry * R < h; ry++) for (let rx = 0; rx * R < w; rx++) {
      if (h3(rx, ry, 481) > 0.5) continue;
      const bx = rx * R + h3(rx, ry, 482) * 40, by = ry * R + 20 + h3(rx, ry, 483) * 40, top = h3(rx, ry, 484) < 0.45;
      const n = 2 + Math.floor(h3(rx, ry, 485) * 3);
      for (let q = 0; q < n; q++) {
        const img = decoImage(id, top, Math.floor(h3(rx * 7 + q, ry, 486) * 3)), s = q === 0 ? 2 : 1;
        x.globalAlpha = q === 0 ? 0.34 : 0.42;
        const px = Math.round(bx + q * 17), py = Math.round(top ? by : by + 24 - img.height * s);
        x.drawImage(img, px, py, img.width * s, img.height * s);
      }
    }
    x.globalCompositeOperation = 'color';
    x.globalAlpha = L.wallA;
    x.fillStyle = L.wall;
    x.fillRect(0, 0, w, h);
    x.restore();
  }

  /** Plätze für Dinge im sichtbaren Ausschnitt; nur zweimal je Sekunde neu gesucht. */
  private findSpots(id: WeltId, c0: number, c1: number, r0: number, r1: number) {
    const g = this.g, f = g.field, sc = g.scenery;
    this.spots = [];
    const torch = new Set<number>(); // an Fackeln wächst nichts
    for (const [tx, ty] of g.shownTorches()) { const cx = Math.floor((tx - f.left) / BLOCK), cy = Math.floor((ty - 2) / BLOCK); for (let d = -1; d <= 1; d++) torch.add(f.at(cx, cy + d)); }
    const free = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && !f.isAlive(j) && !f.solid[j]; };
    const freeR = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && !f.isAlive(j); };
    const alive = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && f.hp[j] > 0; };
    const pick = (x: number, y: number, top: boolean) => {
      const G = f.layer * 13 + (top ? 7 : 0);
      if (h3(x >> 3, (y >> 2) + G, 491) > 0.8) return false; // in Gruppen, dazwischen Ruhe
      return h3(x, y + G, 492) < 0.6;
    };
    for (let y = Math.max(1, r0); y <= r1; y++) for (let x = c0; x <= c1; x++) {
      const i = f.at(x, y);
      if (!free(x, y) || f.build[i] || torch.has(i) || g.fog.hidden(i)) continue;
      const L = f.left + x * BLOCK, T = y * BLOCK;
      for (const top of [true, false]) {
        const j = f.at(x, y + (top ? -1 : 1));
        if (j < 0 || !f.isAlive(j) || (f.special[j] && f.special[j] !== 'urdruse') || (!top && f.solid[j])) continue;
        if (!pick(x, y, top) || (x > 0 && pick(x - 1, y, top))) continue;
        if (g.rockscape.sceneNear(x, y)) continue;
        const dk = f.rowDepth(y) * 1000 + f.layer * 37;
        if (restAt(x, y, dk + y, freeR, f.rows)) continue; // hier steht schon eine Tasse/Kerze
        if (decoAt(f.cols, f.rows, f.depth0, x, y, alive, sc.has, yy => f.rowDepth(yy), (xx, yy) => sc.caveCell(xx, yy))) continue;
        if (!top && (campAt(x, y, dk, free, f.rows) || campAt(x - 1, y, dk, free, f.rows))) continue;
        const v = Math.floor(h3(x, y + f.layer * 13, top ? 493 : 494) * 3);
        // hohe Dinge nur, wo auch der Platz dahinter frei ist
        const img = decoImage(id, top, v);
        const ox = Math.round((BLOCK - img.width) / 2 + (h3(x, y, 495) - 0.5) * 3);
        this.spots.push({ x: L + ox, y: top ? T - 1 : T + BLOCK - img.height + 1, img, flip: h3(x, y, 496) < 0.5, top, lit: h3(x, y, 497) < 0.6, i });
      }
    }
  }

  /** Dinge an Decke und Boden, sanftes Licht, Schwebeteilchen (vor dem Nebel). */
  render(ctx: Ctx) {
    const id = this.id, g = this.g, f = g.field, v = g.view, t = g.time;
    if (!id || g.headless || v.y1 < 0 || v.y0 > f.height) return;
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return;
    const L = LOOKS[id], key = `${id}|${f.seed}|${f.depth0}|${c0}|${c1}|${r0}|${r1}|${Math.floor(t * 2)}`;
    if (key !== this.spotKey) { this.spotKey = key; this.findSpots(id, c0, c1, r0, r1); }
    const op = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    let lights = 0;
    for (const s of this.spots) {
      if (s.flip) { ctx.save(); ctx.translate(s.x + s.img.width, s.y); ctx.scale(-1, 1); ctx.drawImage(s.img, 0, 0); ctx.restore(); }
      else ctx.drawImage(s.img, s.x, s.y);
      if (s.lit && !g.lite && lights++ < 28) {
        const cx = s.x + s.img.width / 2, cy = s.y + s.img.height / 2;
        glowPx(ctx, cx, cy, 24, L.glow, 0.24 + 0.04 * Math.sin(t * 0.7 + s.i));
        g.ambience.lights.push([cx, cy, 30]);
      }
    }
    ctx.imageSmoothingEnabled = op;
    if (g.zoom < 0.9 || g.lite) return;
    // Teilchen: je 64er-Feld der Welt eins, zieht langsam seine Bahn, nur in offener, aufgedeckter Luft
    const P = 64, gx0 = Math.floor(v.x0 / P), gx1 = Math.floor(v.x1 / P), gy0 = Math.floor(v.y0 / P), gy1 = Math.floor(v.y1 / P);
    if ((gx1 - gx0) * (gy1 - gy0) > 400) return;
    for (let q = gy0; q <= gy1; q++) for (let p = gx0; p <= gx1; p++) for (let n = 0; n < 2; n++) {
      const a = h3(p, q, 501 + n), b = h3(p, q, 503 + n);
      const life = 12 + a * 8, ph = ((t + b * life) % life) / life;
      const x = Math.round(p * P + a * P + Math.sin(t * 0.6 + b * 9) * 5), y = Math.round(q * P + b * P - L.rise * ph * life * 0.6);
      const i = f.at(Math.floor((x - f.left) / BLOCK), Math.floor(y / BLOCK));
      if (i < 0 || f.isAlive(i) || f.solid[i] || g.fog.hidden(i)) continue;
      const al = Math.round(Math.sin(ph * Math.PI) * 6) / 10;
      if (al <= 0) continue;
      const turn = Math.sin(t * 1.4 + a * 12);
      if (id === 'rosen') { this.batch.add(`${L.motes[0]}|${al}`, x, y, turn > 0 ? 2 : 1, 1); this.batch.add(`${L.motes[1]}|${al}`, x, y + 1, 1, 1); }
      else this.batch.add(`${L.motes[turn > 0.6 ? 1 : 0]}|${al}`, x, y, 1, 1);
    }
    this.batch.flush(ctx, st => { const [c, al] = st.split('|'); ctx.fillStyle = c; ctx.globalAlpha = +al; });
    ctx.globalAlpha = 1;
  }
}
/** Für den Test: jede Welt-Art braucht ein Aussehen. */
export const LOOK_IDS = WELT_ARTEN.map(a => a.id as WeltId);
