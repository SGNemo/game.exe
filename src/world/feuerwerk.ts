// Runde 49: ruhiges Silvester-Feuerwerk über dem Dorf (aus world/winterfest.ts). Klare Pixel-Funken in warmen, gedämpften Farben,
// die langsam aufgehen und langsam verglimmen: kein Weiß, kein Aufblitzen, kein Bildwackeln. Alles ist aus der Zeit berechnet;
// zum Schluss steht das neue Jahr am Himmel. y ist relativ zum Dorf-Boden.
import { sfx } from '../sfx';
import { RectBatch } from './batch';

/** Dauer eines Feuerwerks in Sekunden, Steigzeit einer Rakete, Leuchtdauer einer Blüte. */
export const SHOW_SEC = 72, RISE = 1.8, GLOW_SEC = 4.6;
export const TONES = ['#f0a860', '#e08078', '#e8c880', '#88b898', '#98a8e0', '#d0a0d8'];
export type Kind = 'kugel' | 'weide' | 'ring' | 'herz' | 'stern' | 'jahr';
export interface Bloom { t: number; x: number; y: number; kind: Kind; c: string; n: number; life: number }

const hash = (n: number) => { const v = Math.sin(n * 78.23 + 19.1) * 43758.5453; return v - Math.floor(v); };

const SHAPES: Record<'herz' | 'stern', string[]> = {
  herz: ['.##.##.', '#..#..#', '#.....#', '#.....#', '.#...#.', '..#.#..', '...#...'],
  stern: ['....#....', '...#.#...', '####.####', '.#.....#.', '..#...#..', '.#..#..#.', '.##...##.', '#.......#'],
};
const DIGITS = ['###|#.#|#.#|#.#|###', '.#.|##.|.#.|.#.|###', '###|..#|###|#..|###', '###|..#|###|..#|###', '#.#|#.#|###|..#|..#',
  '###|#..|###|..#|###', '###|#..|###|#.#|###', '###|..#|..#|.#.|.#.', '###|#.#|###|#.#|###', '###|#.#|###|..#|###'].map(s => s.split('|'));

function dots(rows: string[], step: number): [number, number][] {
  const w = Math.max(...rows.map(r => r.length)), out: [number, number][] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') out.push([(x - (w - 1) / 2) * step, (y - (rows.length - 1) / 2) * step]); }));
  return out;
}
/** Jahreszahl als Lichtpunkte. */
export function yearDots(year: number): [number, number][] {
  const ds = [...String(year)].map(Number);
  return dots([0, 1, 2, 3, 4].map(r => ds.map(d => DIGITS[d][r]).join('.')), 5);
}

/** Plan eines Feuerwerks: ruhiger Takt, am Ende das Jahr. */
export function planShow(year: number): Bloom[] {
  const kinds: Kind[] = ['kugel', 'weide', 'ring', 'kugel', 'herz', 'weide', 'kugel', 'stern', 'ring', 'weide'], out: Bloom[] = [];
  let side = 1;
  for (let i = 0, t = 3; t < SHOW_SEC - 14; i++) {
    out.push({ t, x: Math.round(side * (26 + hash(i + year) * 74)), y: -Math.round(128 + hash(i * 3 + year) * 50), kind: kinds[i % kinds.length], c: kinds[i % kinds.length] === 'weide' ? TONES[2] : kinds[i % kinds.length] === 'herz' ? TONES[1] : TONES[(i * 5 + year) % TONES.length], n: i, life: GLOW_SEC });
    side = -side;
    t += 1.7 + hash(i * 7 + year) * 1.7;
  }
  out.push({ t: SHOW_SEC - 9, x: 0, y: -138, kind: 'jahr', c: TONES[2], n: year, life: 8 });
  return out;
}

/** Helligkeit einer Blüte: geht weich auf (kein Blitz) und verglimmt langsam. */
export function bloomLight(a: number, life: number): number {
  if (a <= 0 || a >= life) return 0;
  const up = Math.min(1, a / 0.7), down = Math.min(1, (life - a) / (life * 0.6));
  return up * up * (3 - 2 * up) * down;
}

/** Funken einer Blüte im Alter a: [x, y, Schweif-x, Schweif-y, Nummer]. */
export function sparks(b: Bloom, a: number, out: number[][] = []): number[][] {
  out.length = 0;
  const open = 1 - Math.exp(-2.2 * a);
  if (b.kind === 'herz' || b.kind === 'stern' || b.kind === 'jahr') {
    const pts = b.kind === 'jahr' ? yearDots(b.n) : dots(SHAPES[b.kind], 8);
    pts.forEach(([x, y], i) => out.push([x * open, y * open + a * a * 0.35, 0, 0, i]));
    return out;
  }
  const shells = b.kind === 'ring' ? [[30, 46], [16, 24]] : b.kind === 'weide' ? [[26, 46], [16, 26]] : [[30, 44], [22, 30], [12, 16]];
  const fall = b.kind === 'weide' ? 2.6 : 0.8;
  let i = 0;
  shells.forEach(([n, r], s) => {
    for (let k = 0; k < n; k++, i++) {
      const w = (k + s * 0.5) / n * Math.PI * 2, rr = r * (b.kind === 'ring' ? 1 : 0.88 + hash(i + b.n * 31) * 0.24);
      const at = (q: number) => { const o = 1 - Math.exp(-2.2 * q); return [Math.cos(w) * rr * o, Math.sin(w) * rr * o + fall * q * q]; };
      const p = at(a), q = at(Math.max(0, a - (b.kind === 'weide' ? 0.9 : 0.45)));
      out.push([p[0], p[1], q[0], q[1], i]);
    }
  });
  return out;
}

const dark = (c: string, k: number) => [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k)).join(',');

/** Farbe des Schweifs, 1 = nah am Funken, 4 = Ende. */
const TAIL = [1, 0.88, 0.76, 0.64, 0.52].map(k => (c: string, al: number) => `rgba(${dark(c, k)},${(al * k).toFixed(2)})`);

export class Feuerwerk {
  private t = 0;
  private x = 0;
  private plan: Bloom[] = [];
  private batch = new RectBatch();
  private buf: number[][] = [];
  private heard: () => boolean = () => false;
  get on() { return this.plan.length > 0; }

  start(x: number, year: number, heard: () => boolean) { this.t = 0; this.x = Math.round(x); this.plan = planShow(year); this.heard = heard; }

  /** true = gerade geht die Jahreszahl auf. */
  update(dt: number): boolean {
    if (!this.on) return false;
    const t0 = this.t;
    this.t += dt;
    let year = false;
    for (const b of this.plan) if (b.t > t0 && b.t <= this.t) {
      if (b.kind === 'jahr') year = true;
      if (this.heard()) sfx(b.kind === 'jahr' ? 'chime' : 'pop', 0.45 + hash(b.n) * 0.2);
    }
    if (this.t >= SHOW_SEC) this.plan = [];
    return year;
  }

  render(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const B = this.batch, X = this.x;
    for (const b of this.plan) {
      const a = this.t - b.t;
      if (a > -RISE && a <= 0 && b.kind !== 'jahr') {
        // Rakete steigt, wird oben langsamer; kurzer, matter Schweif
        for (let k = 5; k >= 0; k--) {
          const q = (a + RISE) / RISE - k * 0.035;
          if (q <= 0) continue;
          B.add(`rgba(${dark('#f0b870', 1 - k * 0.1)},${(0.9 - k * 0.15).toFixed(2)})`, X + Math.round(b.x * (0.6 + 0.4 * q) + Math.sin(q * 9 + b.n)), Math.round(b.y * (1 - (1 - q) * (1 - q))), 1, k ? 1 : 2);
        }
        continue;
      }
      const l = bloomLight(a, b.life);
      if (l <= 0) continue;
      const big = b.kind === 'herz' || b.kind === 'stern' || b.kind === 'jahr' ? 2 : 1;
      for (const [x, y, qx, qy, i] of sparks(b, a, this.buf)) {
        // jeder Funke verglimmt etwas früher oder später, so löst sich die Blüte ruhig auf
        const f = Math.max(0, Math.min(1, l * 1.35 - hash(i * 1.7 + b.n) * 0.35));
        if (f < 0.08) continue;
        const al = Math.ceil(f * 6) / 6, px = X + Math.round(b.x + x), py = Math.round(b.y + y);
        if (big === 1) {
          // Schweif aus einzelnen Pixeln, zum Ende hin dunkler
          for (let k = 4, lx = NaN, ly = NaN; k > 0; k--) {
            const ex = X + Math.round(b.x + x + (qx - x) * k / 4), ey = Math.round(b.y + y + (qy - y) * k / 4);
            if (ex === lx && ey === ly) continue;
            lx = ex; ly = ey;
            B.add(TAIL[k](b.c, al), ex, ey, 1, 1);
          }
          B.add(`rgba(${dark(b.c, 1)},${al.toFixed(2)})`, px, py, i % 3 ? 2 : 1, i % 3 === 1 ? 2 : 1);
        } else {
          B.add(`rgba(${dark(b.c, 0.5)},${(al * 0.5).toFixed(2)})`, px - 1, py, 4, 2);
          B.add(`rgba(${dark(b.c, 0.5)},${(al * 0.5).toFixed(2)})`, px, py - 1, 2, 4);
          B.add(`rgba(${dark(b.c, 1)},${al.toFixed(2)})`, px, py, 2, 2);
        }
      }
    }
    B.flush(ctx);
  }

  /** Weicher Schein am Himmel je Blüte: [x, y, Radius, Farbe, Stärke]. */
  glows(): [number, number, number, string, number][] {
    const out: [number, number, number, string, number][] = [];
    if (this.on) for (const b of this.plan) {
      const l = bloomLight(this.t - b.t, b.life);
      if (l > 0.02) out.push([this.x + b.x, b.y, (b.kind === 'jahr' ? 70 : 60) * (0.4 + 0.6 * l), dark(b.c, 1), 0.16 * l]);
    }
    return out;
  }
}
