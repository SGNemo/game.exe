// Runde 45: Urkristall-Drusen im Feld und die Welt-Ziele (gibt es nur nach einem Weltenbruch).
// Regeln und Zahlen rein in data/weltziele.ts. Hier: Drusen in frische Felder setzen, Fund, Zeichnen, Ziele abhaken.
// Bild: aufgebrochener Stein mit dunklem Rand, Kristalle wachsen von innen heraus, Farbe je Welt (data/weltfx.ts).
// Ohne Weltenbruch (auch im Bot) passiert hier nichts, auch kein Zufallswurf.
import { weltArt } from '../data/weltfx';
import { claimWeltZiele, rollDrusen, takeDruse, URSTAUB } from '../data/weltziele';
import { sfx } from '../sfx';
import type { Field } from './field';
import type { Game } from './game';
import { glowPx, type GlowTone } from './glow';

const rnd = Math.random;
export type DrusenPal = [string, string, string, string];
/** Kristall-Farben je Welt: Licht, Fläche, Schatten, tiefster Schatten */
export const DRUSEN_PAL: Record<string, DrusenPal> = {
  amethyst: ['#e8e0ff', '#a78bff', '#6a4cc4', '#3a2678'],
  gold: ['#fff1b8', '#ffd25a', '#b8892a', '#6a4814'],
  tuerkis: ['#d4fff4', '#5fe0c8', '#2a8a86', '#144a52'],
  rosen: ['#ffd6f5', '#ff8adf', '#b04a9e', '#5e2458'],
  glut: ['#ffe0b8', '#ff9a5a', '#b84a2a', '#642018'],
};
const TONE: Record<string, GlowTone> = { amethyst: 'void', gold: 'warm', tuerkis: 'cool', rosen: 'pink', glut: 'core' };

const W = 20, H = 18, VARIANTS = 4;
/** Kristalle je Variante: Fuß x, Fuß y, Höhe, Breite, Neigung (x je Zeile) */
const CRYSTALS: [number, number, number, number, number][][] = [
  [[6, 13, 6, 3, -0.3], [13, 13, 7, 3, 0.35], [9, 14, 11, 4, 0], [4, 14, 4, 2, -0.5], [15, 14, 4, 2, 0.5]],
  [[12, 13, 10, 4, 0.15], [7, 13, 7, 3, -0.25], [15, 14, 5, 2, 0.5], [4, 14, 5, 2, -0.35], [10, 14, 5, 3, -0.1]],
  [[7, 13, 10, 4, -0.15], [13, 13, 8, 3, 0.2], [10, 14, 6, 3, 0.1], [4, 14, 4, 2, -0.5], [16, 14, 5, 2, 0.4]],
  [[5, 14, 7, 3, -0.3], [9, 13, 8, 3, 0], [13, 13, 10, 3, 0.2], [16, 14, 4, 2, 0.5], [7, 14, 4, 2, -0.1]],
];

/** Eine Druse als Farb-Raster (null = durchsichtig), rein und testbar. */
export function drusePixels(pal: DrusenPal, v: number): (string | null)[] {
  const OUT = '#0b0616', px: (string | null)[] = new Array(W * H).fill(null);
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H ? px[y * W + x] : null;
  const set = (x: number, y: number, c: string) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = c; };
  const wob = (x: number, y: number) => 0.07 + 0.07 * Math.sin(Math.atan2(y - 10, x - 9.5) * 3 + v * 1.7);
  // Steinschale: außen Fels mit Licht oben links, innen dunkle Höhlung mit einem Hauch Kristallfarbe
  for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const nx = (x - 9.5) / 8.6, ny = (y - 10) / 7.2, e = nx * nx + ny * ny + wob(x, y);
    if (e > 1.02) continue;
    if (e < 0.56) set(x, y, e > 0.4 ? pal[3] : (x + y) % 5 === 0 ? '#2a1a3a' : '#170d22');
    else {
      const l = -nx * 0.6 - ny * 0.8;
      set(x, y, e < 0.66 ? (ny > 0.2 ? '#8d7a98' : '#241a2e') : l > 0.55 ? '#8d7a98' : l > 0 ? '#6b5a76' : l > -0.55 ? '#51425c' : '#352a42');
      if ((x * 5 + y * 3 + v) % 13 === 0) set(x, y, '#3d3049');
    }
  }
  // Kristalle: jeder mit eigenem dunklem Rand, hinten zuerst; helle Kante links, Facette in der Mitte
  for (const [bx, by, h, w, sh] of CRYSTALS[v % VARIANTS]) {
    const own: [number, number, string][] = [];
    for (let r = 0; r < h; r++) {
      const ww = r === h - 1 ? 1 : r === h - 2 ? Math.max(1, w - 1) : w;
      const x0 = Math.round(bx + sh * r - (ww - 1) / 2), y = by - r;
      for (let c = 0; c < ww; c++)
        own.push([x0 + c, y, r === 0 ? pal[3] : c === 0 ? pal[0] : c === ww - 1 ? pal[2] : (r + c) % 4 === 0 && r > h / 2 ? pal[0] : pal[1]]);
    }
    const has = new Set(own.map(([x, y]) => x + ',' + y));
    for (const [x, y] of own) for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]])
      if (!has.has(`${x + dx},${y + dy}`)) set(x + dx, y + dy, OUT);
    for (const [x, y, c] of own) set(x, y, c);
  }
  // Lippe der Schale vor den Kristallen, damit sie wirklich aus dem Stein wachsen
  for (let x = 4; x < W - 4; x++) {
    const y = 14 + ((x * 3 + v) % 4 === 0 ? -1 : 0);
    for (let yy = y; yy < 16; yy++) if (at(x, yy)) set(x, yy, yy === y ? '#8d7a98' : '#51425c');
  }
  // dunkler Umriss ringsum
  const src = px.slice();
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !!src[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px[y * W + x] = OUT;
  return px;
}

const cache = new Map<string, HTMLCanvasElement>();
/** Fertiges Bild einer Druse (auch für die Runenwand und den Weltenbruch-Reiter). */
export function druseImage(art: string, v = 0): HTMLCanvasElement {
  const key = art + v;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    drusePixels(DRUSEN_PAL[art] ?? DRUSEN_PAL.amethyst, v).forEach((col, i) => { if (col) { g.fillStyle = col; g.fillRect(i % W, Math.floor(i / W), 1, 1); } });
    cache.set(key, c);
  }
  return c;
}

export class Drusen {
  private lastField: Field | null = null;
  /** Zellen mit Druse im aktuellen Feld */
  private cells: number[] = [];
  private chk = 0;

  constructor(private g: Game) {}

  update(dt: number) {
    const g = this.g, s = g.s;
    if (!(s.welt?.n > 0)) return;
    if (g.field !== this.lastField) {
      this.lastField = g.field;
      if (g.field.appear < 1) this.seed(g.field);
      this.scan();
    }
    this.chk += dt;
    if (this.chk < 1) return;
    this.chk %= 1;
    this.scan(); // Felder können nach unten wachsen
    this.goals();
  }

  private scan() {
    const f = this.g.field;
    this.cells = [];
    for (let i = 0; i < f.special.length; i++) if (f.special[i] === 'urdruse' && f.hp[i] > 0) this.cells.push(i);
  }

  /** Frisches Feld: selten eine Druse in die untere Hälfte, nie in Stollen, Formen oder Fels. */
  private seed(f: Field) {
    const n = rollDrusen(this.g.s, f.rowDepth(f.rows - 1) + 1, rnd);
    for (let k = 0; k < n; k++) for (let tries = 0; tries < 200; tries++) {
      const i = f.at(Math.floor(rnd() * f.cols), Math.floor(f.rows * (0.35 + 0.6 * rnd())));
      if (i < 0 || !f.isMinable(i) || f.special[i] || f.link[i] >= 0 || f.isGiga(i) || f.formOf(i) >= 0 || f.sideOf(i)) continue;
      f.special[i] = 'urdruse';
      f.vein[i] = '';
      break;
    }
  }

  onBreak(x: number, y: number, depth: number) {
    const g = this.g, art = weltArt(g.s);
    if (!art) return;
    const r = takeDruse(g.s, depth);
    this.scan();
    if (g.headless) return;
    const pal = DRUSEN_PAL[art.id];
    for (let k = 0; k < 3; k++) g.chips(x, y, pal[k], 6);
    g.ring(x, y, art.color, 18);
    g.float(x, y - 14, `+${r.staub} Urstaub`, art.color, 8);
    if (g.onScreen(x, y)) sfx('relic', 1.3);
    if (r.kristall) g.rewards.toast({
      text: r.kristall === 1 ? 'Ein Urkristall ist gewachsen!' : `${r.kristall} Urkristalle sind gewachsen!`,
      sub: `Aus ${URSTAUB} Urstaub wird ein Urkristall. Ausgeben in der Kristallgrotte.`, color: art.color, life: 5,
    });
  }

  private goals() {
    const g = this.g, { ziele, siegel } = claimWeltZiele(g.s);
    if (!ziele.length) return;
    const col = weltArt(g.s)?.color ?? '#c9b8ff';
    for (const z of ziele) g.rewards.toast({ text: 'Welt-Ziel geschafft!', sub: `${z.text} · +${z.reward} Urkristalle`, color: col, life: 7 });
    if (siegel) {
      g.banner = { text: 'WELTSIEGEL!', sub: 'Alle Ziele dieser Welt geschafft: jeder Weltenbruch gibt für immer mehr Urkristalle', life: 6, color: col };
      if (!g.headless) sfx('ultra');
    }
    g.emit('stats');
  }

  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, art = weltArt(g.s);
    if (!art || !this.cells.length) return;
    for (const i of this.cells) {
      if (!(f.hp[i] > 0) || g.fog.hidden(i)) continue;
      const [x, y] = f.center(i);
      if (!g.onScreen(x, y)) continue;
      const shown = f.exposed[i], pa = ctx.globalAlpha;
      ctx.globalAlpha = shown ? 1 : 0.6;
      ctx.drawImage(druseImage(art.id, (i * 7) % VARIANTS), Math.round(x - W / 2), Math.round(y - H / 2 - 1));
      ctx.globalAlpha = pa;
      if (shown) glowPx(ctx, x, y - 1, 15, TONE[art.id], 0.3);
    }
  }

  lights(): [number, number, number][] {
    const g = this.g, f = g.field, out: [number, number, number][] = [];
    if (this.cells.length) for (const i of this.cells) if (f.hp[i] > 0 && f.exposed[i] && !g.fog.hidden(i)) { const [x, y] = f.center(i); out.push([x, y, 24]); }
    return out;
  }
}
