/**
 * Runde 49 (nur Optik): Bilder für die Oberwelt je Welt-Art. Rein gerechnet, damit Tests sie prüfen können:
 * - `paintKulisse`: breites, umlaufendes Pixelbild mit den Wahrzeichen am Horizont (Riesenkristalle, Goldfelsen,
 *   Wasserfälle, Rosenranken, Vulkane). Alles wächst aus dem Boden, nichts schwebt.
 * - `paintGross`: ein großes Ding für den Dorfrand, gemalt mit denselben Helfern und dunklem Rand.
 * Töne: 0 leer, 1–7 dunkel → hell, 8–11 Leuchtfarben der Welt. Gemalt und platziert in world/weltoben.ts.
 */
import type { WeltId } from './weltlook';

export const KULISSE_W = 896;
export const KULISSE_H = 180;

const h = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };
const h2 = (x: number, y: number, s = 0) => h(x * 1.37 + y * 57.31 + s * 13.7);
/** weiches Rauschen 0..1 */
const soft = (x: number, s: number) => { const i = Math.floor(x), r = x - i, k = r * r * (3 - 2 * r); return h(i + s) * (1 - k) + h(i + 1 + s) * k; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** geordnetes Punktmuster: true = eine Stufe weiter (k = Anteil 0..1) */
const dither = (x: number, y: number, k: number) => k * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;

/** Licht in der Kulisse: x, y (Pixel im Bild), Umkreis */
export type Licht = [number, number, number];
export interface Kulisse { w: number; h: number; px: Uint8Array; lights: Licht[]; falls: [number, number, number, number][]; smoke: [number, number][] }

/** Malfläche mit Tönen. Mit `wrap` läuft das Bild links und rechts ineinander. */
class Blatt {
  px: Uint8Array;
  lights: Licht[] = [];
  /** Wasserfälle: x, oben, unten, Breite */
  falls: [number, number, number, number][] = [];
  smoke: [number, number][] = [];
  constructor(readonly w: number, readonly h: number, private wrap: boolean) { this.px = new Uint8Array(w * h); }
  set(x: number, y: number, v: number) {
    x = Math.round(x); y = Math.round(y);
    if (y < 0 || y >= this.h) return;
    if (this.wrap) x = ((x % this.w) + this.w) % this.w; else if (x < 0 || x >= this.w) return;
    this.px[y * this.w + x] = Math.max(0, Math.min(11, v));
  }
  get(x: number, y: number) {
    if (y < 0 || y >= this.h) return 0;
    if (this.wrap) x = ((x % this.w) + this.w) % this.w; else if (x < 0 || x >= this.w) return 0;
    return this.px[y * this.w + x];
  }

  /** Kristall: geneigtes Prisma mit drei Flächen, Spitze oben, Fuß bei (bx, by). `dim` = Stufen dunkler (weiter hinten). */
  prisma(bx: number, by: number, len: number, wide: number, lean: number, dim: number, seed: number) {
    const tip = wide * 0.95, ridge = -0.3 + h(seed) * 0.35;
    for (let y = 0; y <= len; y++) {
      const k = y / len, cx = bx + lean * (1 - k), half = (wide / 2) * Math.min(1, (y + 1) / tip) * (0.9 + 0.1 * k);
      const a = Math.round(cx - half), b = Math.round(cx + half);
      for (let x = a; x <= b; x++) {
        const u = (x - cx) / Math.max(1, half);
        let t = u < ridge ? 6 : u < 0.45 ? 4 : 2;
        // Licht kommt von oben links, zum Fuß hin wird es dunkler (Punktmuster statt Kante)
        if (dither(x, y, Math.max(0, k - 0.35) * 0.95)) t--;
        if (u < ridge && dither(x, y, Math.max(0, 0.3 - k))) t++;
        // Wachstums-Linien quer über die Flächen, je Fläche versetzt
        const ln = Math.floor(y + (u < ridge ? 3 : u < 0.45 ? 0 : 6) + Math.abs(u) * 3);
        if (ln % 13 === Math.floor(h(seed + 5) * 13) && h2(x >> 1, ln, seed) < 0.75) t--;
        // Einschlüsse: hell schimmernde Schlieren im Inneren
        if (t > 2 && h2(x >> 1, y >> 2, seed + 9) > 0.94) t = k > 0.35 ? 9 : 7;
        if (x === a) t = 7 - (dither(x, y, k) ? 1 : 0);
        else if (x === b) t = 1;
        else if (Math.abs(u - ridge) * half < 0.6 && h2(y >> 2, seed) < 0.8) t = 7;
        this.set(x, this.h - 1 - by - (len - y), t > 7 ? t : Math.max(1, t - dim));
      }
    }
  }

  /** Felsturm aus Schichten mit Simsen; gibt den halben Durchmesser oben zurück. */
  turm(bx: number, len: number, top: number, foot: number, dim: number, seed: number, cap = 0) {
    let ledge = 0, next = 6 + h(seed) * 6;
    for (let y = 0; y <= len; y++) {
      const k = y / len;
      if (y > next) { ledge = 3; next = y + 7 + h(seed + y) * 11; }
      const out = ledge > 1 ? 1.6 : ledge === 1 ? 0.6 : 0, shade = ledge === 1;
      if (ledge > 0) ledge--;
      const base = top + (foot - top) * k ** 2.1 + out;
      const l = base + (soft(y / 6, seed + 11) - 0.5) * 5, r = base + (soft(y / 6, seed + 31) - 0.5) * 5;
      const a = Math.round(bx - l), b = Math.round(bx + r);
      for (let x = a; x <= b; x++) {
        const u = (x - a) / Math.max(1, b - a);
        let v = 5.6 - u * 3.6 - k * 0.9;
        // Brocken: je Schicht versetzte Steine mit eigener Helligkeit und dunkler Fuge
        const ry = Math.floor((y + soft(x / 9, seed) * 3) / 5), cw = 6 + Math.floor(h2(ry, seed) * 5), rx = Math.floor((x + h2(ry, 3, seed) * 20) / cw);
        v += (h2(rx, ry, seed + 2) - 0.5) * 1.6;
        if (Math.floor(x + h2(ry, 3, seed) * 20) - rx * cw === 0 || (y + Math.floor(soft(x / 9, seed) * 3)) % 5 === 0) v -= h2(rx, ry, 7) < 0.6 ? 1 : 0;
        if (out > 1 && u < 0.8) v += 1; else if (shade) v -= 1.4;
        if (y < cap) v += 0.6;
        let t = Math.floor(v) + (dither(x, y, v - Math.floor(v)) ? 1 : 0);
        if (x === b) t = 1;
        else if (x === a) t++;
        this.set(x, this.h - 1 - (len - y), Math.max(1, Math.min(7, t - dim)));
      }
    }
  }

  /** Ader auf vorhandenem Stein: läuft von oben nach unten und verzweigt sich. */
  ader(x: number, y: number, len: number, seed: number, wide = 1, deep = 0) {
    let dir = h(seed) < 0.5 ? -1 : 1;
    for (let i = 0; i < len; i++) {
      if (this.get(Math.round(x), Math.round(y)) === 0) { x -= dir * 2; dir = -dir; if (this.get(Math.round(x), Math.round(y)) === 0) return; }
      for (let q = 0; q < wide; q++) this.on(x + q, y, h2(i >> 2, seed) > 0.8 ? 10 : 9);
      this.on(x + wide, y, 8);
      if (h2(i, seed, 4) < 0.35) this.on(x - 1, y, 8);
      if (h2(i, seed, 1) < 0.16) dir = -dir;
      if (h2(i, seed, 2) < 0.55) x += dir;
      if (h2(i, seed, 3) < 0.8) y++;
      if (deep < 1 && i > 7 && h2(i, seed, 5) < 0.055) this.ader(x, y, len * 0.45, seed + i * 3 + 1, Math.max(1, wide - 1), deep + 1);
    }
  }
  /** nur auf schon Gemaltes setzen */
  on(x: number, y: number, v: number) { if (this.get(Math.round(x), Math.round(y))) this.set(x, y, v); }

  /** Laub-Ballen: viele kleine Büschel, Licht oben links. Töne `lo` … `lo+span`. */
  laub(cx: number, cy: number, rx: number, ry: number, seed: number, lo: number, span: number) {
    for (let y = Math.floor(-ry - 1); y <= ry + 1; y++) for (let x = Math.floor(-rx - 1); x <= rx + 1; x++) {
      const e = (x / rx) ** 2 + (y / ry) ** 2 + (h2(x >> 1, y >> 1, seed) - 0.5) * 0.45;
      if (e > 1) continue;
      let v = 0.62 - (x / rx) * 0.28 - (y / ry) * 0.42 + (h2(Math.floor((x + (y & 2)) / 3), y >> 1, seed + 3) - 0.5) * 0.7;
      if (e > 0.82) v -= 0.3;
      this.set(cx + x, cy + y, lo + Math.max(0, Math.min(span, Math.round(v * span))));
    }
  }

  /** Ranke entlang einer Kurve: dicker Strang mit Licht oben, Dornen nach außen; gibt Punkte für Blüten zurück. */
  ranke(p: [number, number][], thick: number, dim: number, seed: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = [], N = 780;
    const at = (s: number): [number, number] => { // Bézier dritter Ordnung
      const q = 1 - s, a = q * q * q, b = 3 * q * q * s, c = 3 * q * s * s, d = s * s * s;
      return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
    };
    for (let i = 0; i <= N; i++) {
      const s = i / N, [x, y] = at(s), [x2, y2] = at(Math.min(1, s + 0.01)), l = Math.hypot(x2 - x, y2 - y) || 1;
      let nx = (y2 - y) / l, ny = -(x2 - x) / l;
      if (ny > 0) { nx = -nx; ny = -ny; }
      const r = Math.max(1.2, thick * (1 - 0.55 * s) * (0.9 + 0.2 * soft(s * 12, seed)));
      for (let q = -r; q <= r; q += 0.5) {
        const u = q / r, tw = Math.sin(s * 46 + u * 1.6 + seed); // gedrehte Fasern
        let t = u > 0.55 ? 6 : u > -0.1 ? 4 : u > -0.6 ? 3 : 1;
        if (tw > 0.72 && t > 1) t--;
        if (tw < -0.85 && u > 0) t++;
        this.set(x + nx * q, y + ny * q, Math.max(1, t - dim));
      }
      if (i % 63 === 24) { // Dorn
        const side = i % 126 === 24 ? 1 : -1, L = 3 + r * 0.8;
        for (let q = 0; q < L; q++) for (let w = 0; w < 1 + (L - q) * 0.4; w++)
          this.set(x + nx * side * (r + q) + (x2 - x) / l * (w + q * 0.6), y + ny * side * (r + q) + (y2 - y) / l * (w + q * 0.6), Math.max(1, (side > 0 ? 6 : 3) - dim));
      }
      if (i % 93 === 42) out.push([x, y, nx, ny]);
    }
    return out;
  }
  blatt(x: number, y: number, dir: number, len: number, dim: number) {
    for (let i = 0; i < len; i++) {
      const w = Math.round(Math.sin(((i + 0.7) / len) * Math.PI) * len * 0.3);
      for (let q = -w; q <= w; q++) this.set(x + dir * i, y - i * 0.45 + q, Math.max(1, (q === 0 ? 3 : q < 0 ? 6 : 4) - dim));
    }
  }
  /** Rosenblüte: Blütenblätter als Spirale, Töne 8–11. */
  rose(cx: number, cy: number, r: number, seed: number) {
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y * 1.12), a = Math.atan2(y, x);
      const rim = r * (0.9 + 0.1 * Math.cos(a * 5 + seed));
      if (d > rim) continue;
      if (r < 6) { // kleine Blüte: Herz, heller Kranz, dunkler Rand unten rechts
        const v = d < 1 ? 8 : d < r * 0.45 ? 9 : d < r * 0.75 ? 10 : 9;
        this.set(cx + x, cy + y, v + (x + y < -r * 0.7 ? 1 : x + y > r * 0.8 ? -1 : 0));
        continue;
      }
      const sp = ((d * 2.4) / r + (a / Math.PI) * 0.5 + seed * 0.3) % 1; // Spirale der Blattränder
      const light = -(x + y * 1.4) / (r * 2.4);
      let t = sp < 0.24 ? 8 : sp > 0.78 ? 10 : 9;
      if (light > 0.3 && t < 11) t++;
      if (light < -0.35 && t > 8) t--;
      if (d > rim - 1) t = light > 0.1 ? 10 : 8;
      if (d < r * 0.2) t = 8;
      this.set(cx + x, cy + y, t);
    }
  }

  /** Vulkan: geschwungener Kegel mit Rippen, Krater und Lavaläufen. */
  kegel(bx: number, len: number, top: number, foot: number, dim: number, seed: number, runs: number) {
    const Y = (y: number) => this.h - 1 - (len - y);
    const half = (y: number) => top + (foot - top) * (y / len) ** 1.75;
    for (let y = 0; y <= len; y++) {
      const hw = half(y), a = Math.round(bx - hw - soft(y / 5, seed) * 3), b = Math.round(bx + hw + soft(y / 5, seed + 9) * 3), k = y / len;
      const dent = Math.round(3 - 3 * k);
      for (let x = a; x <= b; x++) {
        const u = (x - bx) / Math.max(1, hw);
        if (y < 3 && Math.abs(u) < 0.62 && y < dent - Math.abs(u) * 3) continue; // Krater-Mulde
        const rib = soft(u * 6.5 + soft(y / 11, seed + 4) * 1.4 + 20, seed + 60);
        let v = 4.2 - u * 2 + (rib - 0.5) * 3 - k * 0.6 + (h2(x >> 1, y >> 1, seed) - 0.5) * 0.9;
        if ((y + Math.floor(rib * 9)) % 17 === 0) v -= 1;
        let t = Math.floor(v) + (dither(x, y, v - Math.floor(v)) ? 1 : 0);
        if (x === b) t = 1;
        this.set(x, Y(y), Math.max(1, Math.min(7, t - dim)));
      }
    }
    for (let n = 0; n < runs; n++) {
      let u = (n + 0.5) / runs * 1.3 - 0.65 + (h(seed + n) - 0.5) * 0.2;
      const end = len * (0.45 + h(seed + n * 7) * 0.5);
      for (let y = 1; y < end; y++) {
        u += (soft(y / 7, seed + n * 17) - 0.5) * 0.05;
        const x = bx + u * half(y), w = y < 12 ? 2 : 1 + (y < end * 0.6 ? 1 : 0);
        this.on(x - 1, Y(y), 8); this.on(x + w, Y(y), 8);
        for (let q = 0; q < w; q++) this.on(x + q, Y(y), q === 0 && h2(y >> 1, n, seed) > 0.45 ? 10 : 9);
        if (y > end - 5) this.on(x, Y(y), 8);
      }
    }
    for (let x = Math.round(bx - top * 0.7); x <= bx + top * 0.7; x++) { this.on(x, Y(3), 10); this.on(x, Y(4), 9); if (h2(x, seed) < 0.6) this.on(x, Y(5), 8); }
    this.lights.push([bx, Y(2), 34], [bx, Y(len * 0.3), 26]);
    this.smoke.push([bx, Y(0)]);
  }

  /** Dunkler Rand um alles (nur für Dinge im Vordergrund). */
  rand() {
    const o = this.px.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (o[y * this.w + x]) continue;
      const n = (a: number, b: number) => a >= 0 && b >= 0 && a < this.w && b < this.h && o[b * this.w + a] > 0;
      if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) this.px[y * this.w + x] = 12;
    }
  }
}

/** Plätze am Horizont: unregelmäßige Abstände, dazwischen auch mal Ruhe. */
function plaetze(seed: number, min: number, max: number): number[] {
  const out: number[] = [];
  for (let x = 40, i = 0; x < KULISSE_W - min * 0.6; i++) { out.push(Math.round(x)); x += min + h(seed + i * 3) * (max - min); }
  return out;
}

/** Wahrzeichen am Horizont als umlaufendes Bild (rein). */
export function paintKulisse(id: WeltId): Kulisse {
  const b = new Blatt(KULISSE_W, KULISSE_H, true), H = KULISSE_H - 1;
  if (id === 'amethyst') {
    plaetze(3, 120, 215).forEach((x, i) => {
      const big = i % 3 === 0 ? 1 : 0.62 + h(i + 70) * 0.25, n = 4 + Math.floor(h(i + 5) * 3);
      for (let q = 0; q < n; q++) { // hinten schmale, dunklere Säulen
        const o = (q / (n - 1) - 0.5) * 2;
        b.prisma(x + o * 40 * big, 0, (74 + h(i * 9 + q) * 50) * big * (1 - Math.abs(o) * 0.25), 9 + h(i * 9 + q + 3) * 6, o * 46 * big, 2, i * 20 + q);
      }
      b.prisma(x - 17 * big, 0, (112 + h(i) * 22) * big, 19 * big, -36 * big, 1, i * 20 + 11);
      b.prisma(x + 19 * big, 0, (100 + h(i + 9) * 34) * big, 18 * big, 40 * big, 1, i * 20 + 12);
      b.prisma(x, 0, (136 + h(i + 41) * 24) * big, 26 * big, (h(i + 40) - 0.5) * 34, 0, i * 20 + 13);
      b.prisma(x - 21 * big, 0, 58 * big, 11, -18 * big, 0, i * 20 + 14);
      b.prisma(x + 20 * big, 0, 66 * big, 12, 14 * big, 0, i * 20 + 15);
      b.lights.push([x, H - 78 * big, 40 * big], [x - 20 * big, H - 60 * big, 24]);
    });
  } else if (id === 'gold') {
    const P = plaetze(11, 105, 200);
    P.forEach((x, i) => {
      const big = i % 3 === 1 ? 1 : 0.6 + h(i + 21) * 0.28, L = 136 * big, T = (13 + h(i + 2) * 8) * (0.5 + big * 0.5), d = i % 2 ? 1 : -1;
      const lr = L * (0.5 + h(i + 3) * 0.2), ll = L * (0.3 + h(i + 4) * 0.2), xr = x + d * 40 * big, xl = x - d * 36 * big;
      b.turm(xr, lr, T * 0.6, 24 * big, 1, i * 31 + 5);
      b.turm(xl, ll, T * 0.8, 28 * big, 1, i * 31 + 9);
      if (big > 0.75) for (let q = 0; q <= 60; q++) { // Felsbrücke vom hohen zum niedrigen Turm
        const u = q / 60, px = x + (xr - x) * u, py = H - lr * 0.86 - Math.sin(u * Math.PI) * 9 + (1 - u) * 3, th = 7 + Math.abs(u - 0.5) * 10;
        for (let y = 0; y < th; y++) b.set(px, py + y, y < 1 ? 6 : y < 3 ? 5 : y > th - 2 ? 1 : h2(Math.floor(px / 5), y >> 2, i) > 0.5 ? 3 : 2);
      }
      b.turm(x, L, T, 36 * big, 0, i * 31 + 1, 5);
      for (let q = 0; q < 3; q++) b.ader(x - T * 0.6 + q * T * 0.6, H - L + 8 + q * 7, 60 * big + 22, i * 31 + q, q === 1 ? 2 : 1);
      b.ader(xr, H - lr + 6, 40, i * 31 + 7);
      b.ader(xl, H - ll + 6, 34, i * 31 + 8);
      // Goldwald auf den Kuppen: mehrere Bäume mit Stamm, dazu Laub, das über die Kante hängt
      const baum = (tx: number, top: number, r: number, q: number) => {
        const hh = Math.round(r * 0.9 + 3 + h(q) * 3), y = H - top;
        for (let k = 0; k <= hh; k++) { b.set(tx, y - k, 3); b.set(tx + 1, y - k, 1); }
        b.laub(tx - r * 0.45, y - hh, r * 0.7, r * 0.5, q, 8, 2);
        b.laub(tx + r * 0.5, y - hh - 1, r * 0.66, r * 0.45, q + 2, 8, 2);
        b.laub(tx, y - hh - r * 0.4, r * 0.75, r * 0.55, q + 4, 8, 2);
      };
      baum(x - T * 0.55, L, 5.5 * big + 1, i * 7 + 1); baum(x + T * 0.6, L, 4.5 * big + 1, i * 7 + 2); baum(x + T * 0.05, L, 8 * big + 1, i * 7 + 3);
      baum(xr - 3, lr, 6 * big + 1, i * 7 + 4); baum(xl + 4, ll, 6 * big + 1, i * 7 + 5); baum(xl - T * 0.4, ll, 4 * big + 1, i * 7 + 6);
      for (const [cx, top, wide] of [[x, L, T], [xr, lr, T * 0.6], [xl, ll, T * 0.8]] as const) for (let q = -wide; q <= wide; q++) {
        const len = 1 + Math.floor(h(cx + q * 3) * (h(cx + q) < 0.25 ? 9 : 3));
        for (let y = 0; y < len; y++) b.on(cx + q, H - top + y, y === 0 ? 9 : 8);
      }
      b.lights.push([x, H - L - 6, 26 * big + 6], [x, H - L * 0.6, 26]);
    });
  } else if (id === 'tuerkis') {
    plaetze(29, 150, 235).forEach((x, i) => {
      const big = i % 2 === 0 ? 1 : 0.62 + h(i + 33) * 0.2, L = 128 * big, T = 40 * big;
      b.turm(x - T * 1.05, L * 0.72, T * 0.55, T * 0.9, 1, i * 17 + 3);
      b.turm(x + T * 1.1, L * 0.55, T * 0.6, T, 1, i * 17 + 7);
      b.turm(x, L, T * 0.85, T * 1.2, 0, i * 17 + 1);
      const wald = (cx: number, top: number, wide: number, s: number) => { // Bäume und Moos auf der Kante
        for (let q = -wide; q <= wide; q += 5) b.laub(cx + q, H - top - 1 - h(s + q) * 3, 4 + h(s + q + 1) * 3, 3 + h(s + q + 2) * 4, s + q, 3, 3);
        for (let q = -wide; q <= wide; q++) { const d = 1 + Math.floor(h(s + q * 3) * 6); for (let y = 0; y < d; y++) b.on(cx + q, H - top + y, 4 - (y > 2 ? 1 : 0)); }
      };
      wald(x - T * 1.05, L * 0.72, T * 0.5, i * 90 + 100); wald(x + T * 1.1, L * 0.55, T * 0.55, i * 90 + 200); wald(x, L, T * 0.8, i * 90 + 300);
      const fall = (fx: number, top: number, end: number, w: number) => {
        const y0 = Math.round(H - top - 1), y1 = Math.round(H - end);
        for (let y = y0; y <= y1; y++) for (let q = 0; q < w; q++) {
          const s = h2(fx + q, y >> 3, 5);
          b.set(fx + q, y, q === 0 || q === w - 1 ? 8 : s > 0.72 ? 10 : 9);
        }
        for (let q = -2; q < w + 2; q++) b.set(fx + q, y0 - 1 + (q < 0 || q >= w ? 1 : 0), q < 0 || q >= w ? 2 : 10);
        // Gischt am Fuß: Punktmuster, das nach außen ausläuft
        for (let y = -7; y <= 4; y++) for (let q = -7; q < w + 7; q++) {
          const d = Math.hypot((q - w / 2) / (w / 2 + 6), y / 7);
          if (d < 1 && dither(fx + q, y1 + y, (1 - d) * 1.1)) b.on(fx + q, y1 + y, d < 0.45 ? 10 : 9);
        }
        b.falls.push([fx, y0, y1, w]);
        b.lights.push([fx + w / 2, y1, 22 + w]);
      };
      fall(Math.round(x - T * 0.25), L, L * 0.36, Math.round(8 * big));
      if (big === 1) fall(Math.round(x + T * 0.42), L, L * 0.5, 4);
      fall(Math.round(x - T * 1.1), L * 0.72, L * 0.3, 5);
    });
  } else if (id === 'rosen') {
    plaetze(41, 135, 230).forEach((x, i) => {
      const big = i % 3 === 0 ? 1 : 0.6 + h(i + 51) * 0.25, d = i % 2 ? 1 : -1;
      const pts: [number, number, number, number][] = [];
      const v = (x0: number, x1: number, x2: number, x3: number, y1: number, y2: number, y3: number, th: number, dim: number, s: number) =>
        b.ranke([[x + d * x0 * big, H], [x + d * x1 * big, H - y1 * big], [x + d * x2 * big, H - y2 * big], [x + d * x3 * big, y3 < 0 ? H : H - y3 * big]], th * big, dim, i * 13 + s);
      pts.push(...v(70, 60, -10, -62, 130, 150, 60, 4.5, 1, 1));
      pts.push(...v(-58, -80, 60, 84, 190, 200, -1, 7, 0, 2));
      pts.push(...v(-40, -20, 20, 30, 120, 60, 118, 4, 0, 3));
      pts.forEach(([px, py, nx, ny], q) => {
        if (py > H - 30) return;
        b.blatt(px + nx * 5, py + ny * 5, q % 2 ? 1 : -1, 9 + (q % 3) * 2, q % 4 === 0 ? 1 : 0);
        if (h(i * 40 + q) < 0.5) { const r = Math.round((6 + h(i * 40 + q + 7) * 6) * (0.6 + big * 0.4)); b.rose(px, py, r, i * 5 + q); if (r > 8) b.lights.push([px, py, r * 2.4]); }
      });
      // dichte Hecke am Fuß, damit die Ranken aus dem Boden kommen
      for (let q = -96; q <= 96; q += 11) b.laub(x + q * big, H - 6 - h(i * 60 + q) * 10, 13, 12 + h(i * 60 + q + 1) * 10, i * 60 + q, 2, 3);
    });
  } else {
    plaetze(57, 190, 280).forEach((x, i) => {
      const big = i % 2 === 0 ? 1 : 0.66 + h(i + 61) * 0.14;
      b.kegel(x + 74 * big, 72 * big, 7, 66 * big, 1, i * 23 + 5, 1);
      b.kegel(x, 142 * big, 13 * big, 112 * big, 0, i * 23 + 1, 4);
      for (let q = 0; q < 5; q++) b.turm(x - 96 * big + q * 11, 26 + h(i * 9 + q) * 26, 2, 8, 1, i * 50 + q); // Basaltnadeln
    });
  }
  return { w: b.w, h: b.h, px: b.px, lights: b.lights, falls: b.falls, smoke: b.smoke };
}

export const GROSS_W = 56;
export const GROSS_H = 60;
export const GROSS_N = 3;
/** Großes Ding für den Dorfrand (rein): steht auf der untersten Zeile, Ton 12 = dunkler Rand. */
export function paintGross(id: WeltId, v: number): Kulisse {
  const b = new Blatt(GROSS_W, GROSS_H, false), c = GROSS_W / 2, H = GROSS_H - 1, s = v * 101 + 7;
  const stein = (x: number, w: number, hh: number, q: number) => b.laub(x, H - hh * 0.4, w, hh, s + q, 1, 3);
  if (id === 'amethyst') {
    const k = [1, 0.8, 0.62][v];
    b.prisma(c + 9, 0, 34 * k, 9, 15, 1, s); b.prisma(c - 8, 0, 38 * k, 9, -12, 1, s + 1);
    b.prisma(c + (v - 1) * 2, 0, 54 * k, 13, (v - 1) * 5, 0, s + 2);
    b.prisma(c - 13, 0, 19 * k, 7, -8, 0, s + 3); b.prisma(c + 13, 0, 23 * k, 7, 6, 0, s + 4);
    for (let q = -2; q <= 2; q++) stein(c + q * 8, 5, 3, q);
    b.lights.push([c, H - 24 * k, 26]);
  } else if (id === 'gold') {
    if (v === 2) { b.turm(c, 30, 6, 13, 0, s, 3); b.turm(c + 13, 16, 4, 8, 1, s + 2); b.ader(c - 3, H - 28, 34, s, 2); b.ader(c + 3, H - 24, 26, s + 3); b.lights.push([c, H - 16, 22]); }
    else {
      const T = v ? 21 : 27; // knorriger Stamm mit Wurzeln und Ästen
      for (let y = 0; y < T; y++) { const w = 2 + (y < 5 ? (5 - y) * 0.9 : 0), o = Math.sin(y * 0.22 + v) * 2; for (let x = -w; x <= w; x++) b.set(c + o + x, H - y, x < -w * 0.4 ? 5 : x > w * 0.5 ? 1 : (y + x) % 5 === 0 ? 2 : 3); }
      for (let q = 0; q < 9; q++) { b.set(c - q, H - T + 5 - q * 0.7, 3); b.set(c - q, H - T + 6 - q * 0.7, 1); b.set(c + q, H - T + 3 - q * 0.6, 4); b.set(c + q, H - T + 4 - q * 0.6, 1); }
      b.laub(c - 11, H - T - 3, 11, 8, s, 8, 2); b.laub(c + 11, H - T - 4, 11, 8, s + 1, 8, 2); b.laub(c, H - T - 11, 14, 11, s + 2, 8, 3);
      for (const x of [-15, -8, 9, 15]) for (let q = 0; q < 4 + h(x + s) * 4; q++) b.set(c + x, H - T + 4 + q, q % 3 === 2 ? 10 : 8);
      b.lights.push([c, H - T - 6, 28]);
    }
    for (let q = -2; q <= 2; q++) if (q) stein(c + q * 7, 4, 3, q);
  } else if (id === 'tuerkis') {
    const T = [36, 26, 18][v];
    b.turm(c - 6, T, 8, 15, 0, s); b.turm(c + 11, T * 0.55, 6, 9, 1, s + 2);
    for (let q = -9; q <= 9; q += 5) b.laub(c - 6 + q, H - T - 1, 5, 4, s + q, 3, 3);
    b.laub(c + 12, H - T * 0.55 - 1, 7, 4, s + 9, 3, 3);
    for (let y = H - T; y < H - 3; y++) for (let q = 0; q < 6; q++) b.set(c - 6 + q, y, q === 0 || q === 5 ? 8 : h2(q, y >> 2, s) > 0.65 ? 10 : 9);
    for (let y = 0; y < 5; y++) for (let x = -21 + y; x <= 19 - y; x++) b.set(c - 2 + x, H - 4 + y, y === 0 ? (h2(x >> 1, s) > 0.5 ? 10 : 9) : y < 3 ? 9 : 8); // Becken
    for (const x of [-23, -17, 15, 21]) stein(c - 2 + x, 4, 4, x);
    b.falls.push([c - 6, H - T, H - 4, 6]);
    b.lights.push([c - 3, H - 8, 24]);
  } else if (id === 'rosen') {
    if (v === 0) { // Bogen
      const p = [...b.ranke([[c - 20, H], [c - 26, H - 62], [c + 26, H - 62], [c + 20, H]], 3.4, 0, s), ...b.ranke([[c - 14, H], [c - 27, H - 54], [c + 18, H - 74], [c + 23, H]], 2, 1, s + 1)];
      p.forEach(([x, y], q) => { if (y < H - 6) { b.blatt(x, y, q % 2 ? 1 : -1, 6, 0); if (q % 2) b.rose(Math.round(x), Math.round(y), 4 + (q % 3), q); } });
    } else {
      const w = v === 1 ? 18 : 13, t = v === 1 ? 14 : 20;
      b.laub(c - 6, H - t * 0.4, w * 0.8, t * 0.7, s, 2, 4); b.laub(c + 7, H - t * 0.4, w * 0.8, t * 0.6, s + 1, 2, 4); b.laub(c, H - t * 0.9, w * 0.8, t * 0.6, s + 2, 2, 4);
      for (let q = 0; q < 7; q++) b.rose(Math.round(c + (h(s + q) - 0.5) * w * 1.9), Math.round(H - 5 - h(s + q + 20) * t), 3 + (q % 3), q);
    }
    for (const x of [-20, 20]) b.laub(c + x, H - 3, 6, 5, s + x, 2, 3);
    if (v === 0) b.lights.push([c - 16, H - 28, 15], [c + 14, H - 44, 15], [c + 19, H - 22, 13]); else b.lights.push([c, H - 12, 24]);
  } else {
    if (v === 2) { b.kegel(c, 24, 5, 24, 0, s, 3); b.smoke.length = 0; }
    else { // verkohlter Baum, in den Rissen glüht es
      const T = v ? 32 : 40;
      const ast = (x: number, y: number, dx: number, len: number, w: number, q: number) => {
        for (let i = 0; i < len; i++) {
          const ww = Math.max(1, w * (1 - i / len * 0.7));
          for (let k = 0; k < ww; k++) b.set(x + k - ww / 2, y - i, k < ww * 0.35 ? 5 : k > ww * 0.7 ? 1 : 3);
          if (w > 2 && h2(i >> 1, q, s) < 0.45) { b.set(x, y - i, 9); if (h2(i, q, s) < 0.3) b.set(x, y - i, 10); }
          x += dx * (0.5 + h2(i, q, 3) * 0.7);
          if (w > 1.2 && i > len * 0.3 && i % 7 === 3) ast(x, y - i, (i / 7 & 1 ? -1 : 1) * (0.8 + h2(i, q, 8) * 0.4), len * 0.38, w * 0.5, q + i + 1);
        }
      };
      ast(c, H, 0.12, T, 6, 1);
      for (let q = 0; q < 6; q++) { b.set(c - 4 - q, H - (q < 2 ? 1 : 0), 2); b.set(c + 4 + q, H - (q < 2 ? 1 : 0), 1); }
    }
    for (const x of [-18, -11, 12, 19]) { stein(c + x, 5, 4, x); b.on(c + x, H - 1, 9); b.on(c + x + 1, H - 2, 10); }
    b.lights.push([c, H - 12, 26]);
  }
  b.rand();
  return { w: b.w, h: b.h, px: b.px, lights: b.lights, falls: b.falls, smoke: b.smoke };
}

export const HAUS_W = 20;
export const HAUS_H = 38;
/** Bewuchs an der linken Hausecke (rein): wächst aus dem Boden und klettert die Wand hoch. */
export function paintHaus(id: WeltId, v: number): Kulisse {
  const b = new Blatt(HAUS_W, HAUS_H, false), H = HAUS_H - 1, s = v * 53 + 11, hoch = [31, 23, 16][v];
  if (id === 'amethyst') {
    b.prisma(10, 0, hoch * 0.62, 5, 5, 1, s); b.prisma(6, 0, hoch * 0.85, 7, -2, 0, s + 1);
    b.prisma(13, 0, hoch * 0.4, 5, 3, 0, s + 2); b.prisma(3, 0, hoch * 0.36, 4, -2, 0, s + 3);
    b.lights.push([7, H - 8, 13]);
  } else if (id === 'glut') { // verkohlte Wurzel mit Glut in den Rissen
    const w = (x: number, len: number, d: number, q: number) => {
      for (let i = 0; i < len; i++) {
        const r = Math.max(1, Math.round(3 * (1 - i / len)));
        for (let k = 0; k < r; k++) b.set(x + k, H - i, k === 0 ? 5 : k === r - 1 ? 1 : 3);
        if (h2(i >> 1, q, s) < 0.35) b.set(x, H - i, h2(i, q, s) < 0.3 ? 10 : 9);
        if (h2(i, q, s + 5) < 0.45) x += h2(i, q, s + 7) < 0.5 + d * 0.3 ? 1 : -1;
        x = Math.max(2, Math.min(HAUS_W - 5, x));
      }
    };
    w(5, hoch * 0.8, 0, 1); w(8, hoch * 0.5, 1, 2);
    b.laub(4, H - 2, 4, 4, s, 1, 3); b.laub(11, H - 1, 6, 3, s + 1, 1, 3);
    for (const x of [3, 9, 13]) b.on(x, H - 2, 9);
    b.lights.push([6, H - 6, 12]);
  } else { // Kletterpflanze: Rosen, goldenes Laub oder Efeu mit Wasserblüten
    const p = b.ranke([[5, H], [1, H - hoch * 0.4], [11, H - hoch * 0.6], [6, H - hoch]], 1.2, 1, s);
    const n = Math.round(hoch / 3);
    for (let i = 0; i < n; i++) {
      const q = Math.min(p.length - 1, Math.floor((i / n) * p.length)), [x, y] = p[q], yy = y - (i % 2) * 2, d = i % 2 ? 1 : -1;
      b.laub(x + d * (1.5 + h(s + i) * 2.5), yy, 2.4, 2, s + i, id === 'gold' ? 8 : 3, id === 'gold' ? 2 : 3);
    }
    b.laub(6, H - 2, 6, 3.6, s + 30, id === 'gold' ? 8 : 2, id === 'gold' ? 2 : 4); b.laub(13, H - 1, 4, 2.4, s + 31, 2, 3);
    if (id !== 'gold') p.forEach(([x, y], i) => {
      const cx = Math.round(x + (i % 2 ? 3 : -1)), cy = Math.round(y);
      if (id === 'rosen') { if (i % 2 === 0 || i === p.length - 1) b.rose(Math.max(3, cx), cy, 2 + (i % 3 === 0 ? 1 : 0), i); }
      else if (i % 2 === 0) { b.set(cx, cy, 11); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(cx + dx, cy + dy, 10); }
    });
  }
  b.rand();
  return { w: b.w, h: b.h, px: b.px, lights: b.lights, falls: b.falls, smoke: b.smoke };
}
