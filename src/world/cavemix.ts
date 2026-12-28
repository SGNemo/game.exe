// Welche Höhlen-Art wo zu sehen ist (nur Optik): weiche, ausgefranste Übergänge statt harter Linie
// zwischen zwei Höhlen-Arten und Seitenhöhlen, die als Taschen neben der Haupthöhle liegen.
// Alles ist rein und fest (gleiches Feld = gleiche Karte), damit es getestet werden kann.
import { ALL_CAVES, CAVES, SIDE_CAVES, caveIndex, hash } from './scenery';

const fade = (t: number) => t * t * (3 - 2 * t);
const lat = (i: number, j: number, s: number) => (hash(i, j, s) % 10007) / 10007;

/** Glattes Rauschen 0..1 entlang einer Linie. */
export function vnoise1(x: number, s: number): number {
  const i = Math.floor(x), f = fade(x - i);
  const a = lat(i, 0, s), b = lat(i + 1, 0, s);
  return a + (b - a) * f;
}
/** Glattes Rauschen 0..1 in der Fläche (weiche Flecken). */
export function vnoise2(x: number, y: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), fx = fade(x - i), fy = fade(y - j);
  const a = lat(i, j, s), b = lat(i + 1, j, s), c = lat(i, j + 1, s), d = lat(i + 1, j + 1, s);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

/** Auflösung der Karte: 4×4 Teile je Block (4 Pixel), so werden die Ränder fein ausgefranst. */
export const SUB = 4;
/** Ab dieser Tiefe gibt es Seitenhöhlen. */
export const POCKET_FROM = 5;
/** Wie stark der Übergang zwischen zwei Höhlen-Arten schwankt (Meter nach oben/unten). */
export const BLEND_M = 2.6;
const POCKET_MAIN = 0.67, POCKET_WING = 0.44;
/** Wie weit die Grenze zwischen zwei Seitenhöhlen-Regionen schwankt (Blöcke seitlich, Meter nach unten). */
export const REGION_WARP_X = 4.5, REGION_WARP_D = 4;

/** Runde 45: je Haupthöhle die Seitenhöhlen gleichen Gesteins und die Schwester-Höhle (einmal gerechnet). */
const pocketOpts: { sides: number[]; sister: number }[] = [];
function optsOf(base: number) {
  const b = ALL_CAVES[base];
  return pocketOpts[base] ??= {
    // mehrere Seitenhöhlen je Gestein möglich (Runde 7: Schatzgrotte neben der Flüsterhalle)
    sides: SIDE_CAVES.map((c, i) => c.rock === b.rock ? i : -1).filter(i => i >= 0),
    sister: CAVES.findIndex((c, i) => c.rock === b.rock && i !== base),
  };
}
/** Seitenhöhle einer Region: meist die eigene Seitenhöhle der Zone, manchmal die andere Höhle derselben Zone. */
function pocketCave(base: number, rx: number, ry: number): number {
  const h = hash(rx, ry, 47), { sides, sister } = optsOf(base);
  if (sides.length && h % 10 < 7) return CAVES.length + sides[Math.floor(h / 10) % sides.length];
  return sister >= 0 ? sister : base;
}

/**
 * Runde 45 (Leistung): `vnoise2` für viele feste Spalten und Reihe für Reihe. Gitterwerte und Spalten-Anteile werden
 * gemerkt statt für jeden Punkt neu gerechnet; das Ergebnis ist genau dasselbe wie `vnoise2(xs[n], y, s)`.
 */
export class RowNoise {
  private i0: Int32Array; private fx: Float64Array; private base: number;
  private top: Float64Array; private bot: Float64Array;
  private j = NaN; private y = NaN; private fy = 0;
  constructor(xs: Float64Array, private s: number) {
    const n = xs.length;
    this.i0 = new Int32Array(n); this.fx = new Float64Array(n);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < n; k++) { const i = Math.floor(xs[k]); this.i0[k] = i; this.fx[k] = fade(xs[k] - i); if (i < lo) lo = i; if (i > hi) hi = i; }
    this.base = n ? lo : 0;
    const w = n ? hi - lo + 2 : 0;
    for (let k = 0; k < n; k++) this.i0[k] -= this.base;
    this.top = new Float64Array(w); this.bot = new Float64Array(w);
  }
  private fill(a: Float64Array, j: number) { for (let k = 0; k < a.length; k++) a[k] = lat(k + this.base, j, this.s); }
  row(y: number): this {
    if (y === this.y) return this;
    this.y = y;
    const j = Math.floor(y);
    this.fy = fade(y - j);
    if (j === this.j) return this;
    if (j === this.j + 1) { const t = this.top; this.top = this.bot; this.bot = t; } else this.fill(this.top, j);
    this.fill(this.bot, j + 1);
    this.j = j;
    return this;
  }
  at(k: number): number {
    const i = this.i0[k], fx = this.fx[k], fy = this.fy, a = this.top[i], b = this.top[i + 1], c = this.bot[i], d = this.bot[i + 1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
}

/**
 * Höhlen-Art (Index in ALL_CAVES) an Spalte wx (Blöcke, von der Feldmitte aus, darf krumm sein) und Tiefe d (m).
 * wing = Seitenstollen der Expedition: dort liegen Seitenhöhlen viel öfter.
 * vs = Runde 22: Stauchung der Seitenhöhlen-Taschen nach unten (Meter werden je Feld auf viele Reihen verteilt;
 * ohne Ausgleich wären die Taschen hohe, senkrechte Streifen). `CaveMap` rechnet es aus der Feldgröße (`pocketSquash`).
 */
export function caveMix(wx: number, d: number, wing = false, vs = 1): number {
  const dith = (hash(Math.floor(wx * SUB), Math.floor(d * 16), 91) % 1000) / 1000 - 0.5;
  // Grenze nach unten/oben wellig verschieben, mit leichtem Pixel-Ausfransen
  // oben sind die Höhlen dünn: dort schwankt die Grenze weniger
  const amp = Math.min(BLEND_M, 0.6 + d * 0.06);
  const w = (vnoise1(wx / 5, 31) - 0.5) * 2 * amp + (vnoise1(wx / 1.6, 32) - 0.5) * 1.2 + dith * 0.9;
  const base = caveIndex(Math.max(0, d + w));
  if (d < POCKET_FROM) return base;
  const dv = d * vs;
  const p = vnoise2(wx / 6.5, dv / 5, 33) * 0.78 + vnoise2(wx / 2.2, dv / 1.8, 34) * 0.22 + dith * 0.04;
  if (p < (wing ? POCKET_WING : POCKET_MAIN)) return base;
  // Runde 22: Grenze zwischen zwei Seitenhöhlen-Regionen wellig verschieben und fein ausfransen,
  // sonst stoßen zwei Taschen an langen geraden Kanten (senkrecht/waagerecht) aneinander.
  const rx = wx + (vnoise2(wx / 4.5, dv / 4, 35) - 0.5) * 2 * REGION_WARP_X + dith * 1.3;
  const ry = dv + (vnoise2(wx / 5, dv / 3.5, 36) - 0.5) * 2 * REGION_WARP_D + dith * 1;
  return pocketCave(base, Math.floor(rx / 14), Math.floor(ry / 12));
}

/** Taschen-Stauchung `vs` für caveMix aus Reihen je Meter: Taschen etwas flacher als breit, nie gestreckt. Rein. */
export function pocketSquash(rowsPerM: number): number {
  return Math.max(1, Math.min(6, rowsPerM * 1.1));
}

/** Das Nötige eines Feldes für die Karte (Field passt dazu). */
export interface MixField {
  cols: number; rows: number; depth0: number; span: number; side(x: number, y: number): number;
  /** Runde 17: Höhlen-Art (Id) eines Areals hinter der Schlucht ('' = keins) */
  arealCave?(x: number, y: number): string;
  wing?: { ar?: [string, string] };
  /** Runde 48: Gegend der Stollenkarte: diese Seitenhöhle füllt den größten Teil der Ebene ('' = keine) */
  ortCave?: string;
}
/** Runde 48: ab diesem Rausch-Wert liegt die Gegend der Stollenkarte (darunter die normale Höhle der Tiefe). */
const ORT_FROM = 0.36;

/** Fertige Karte eines Feldes: je 4×4-Teil die Höhlen-Art. Wird je Feld nur einmal gerechnet. */
export class CaveMap {
  key = '';
  w = 0; h = 0;
  data = new Uint8Array(0);
  private cols = -1; private rows = -1; private depth0 = NaN; private span = NaN; private ar0 = ''; private ar1 = ''; private ort = '';

  /** Karte passend zum Feld halten (neu rechnen, wenn Feld wächst oder eine neue Ebene kommt). */
  sync(f: MixField): this {
    // schneller Vergleich ohne Text: wird je Bild für viele Zellen gefragt
    const ar = f.wing?.ar, a0 = ar?.[0] ?? '', a1 = ar?.[1] ?? '', ort = f.ortCave ?? '';
    if (f.cols === this.cols && f.rows === this.rows && f.depth0 === this.depth0 && f.span === this.span && a0 === this.ar0 && a1 === this.ar1 && ort === this.ort) return this;
    this.cols = f.cols; this.rows = f.rows; this.depth0 = f.depth0; this.span = f.span; this.ar0 = a0; this.ar1 = a1; this.ort = ort;
    this.key = `${f.cols}|${f.rows}|${f.depth0}|${f.span}|${ar?.join(',') ?? ''}${ort ? '|' + ort : ''}`;
    this.build(f);
    return this;
  }
  /**
   * Runde 45 (Leistung): gleiche Werte wie `caveMix` je Teil (Test `leistung45`), aber Reihe für Reihe mit gemerktem
   * Rauschen – das Neurechnen beim Feld-Wachsen war ein spürbarer Hänger.
   */
  private build(f: MixField) {
    const w = this.w = f.cols * SUB, h = this.h = f.rows * SUB;
    const data = this.data = new Uint8Array(w * h);
    const mPerRow = f.span / f.rows, vs = pocketSquash(1 / mPerRow);
    const col = (fn: (wx: number) => number) => { const a = new Float64Array(w); for (let sx = 0; sx < w; sx++) a[sx] = fn((sx + 0.5) / SUB - f.cols / 2); return a; };
    const wxs = col(x => x), dithX = col(x => Math.floor(x * SUB));
    const wave = col(x => vnoise1(x / 5, 31) - 0.5), wave2 = col(x => vnoise1(x / 1.6, 32) - 0.5);
    const p1 = new RowNoise(col(x => x / 6.5), 33), p2 = new RowNoise(col(x => x / 2.2), 34);
    const r1 = new RowNoise(col(x => x / 4.5), 35), r2 = new RowNoise(col(x => x / 5), 36);
    const ort = f.ortCave ? SIDE_CAVES.findIndex(c => c.id === f.ortCave) : -1;
    const areal = new Int16Array(f.cols), wing = new Uint8Array(f.cols);
    for (let sy = 0; sy < h; sy++) {
      if (sy % SUB === 0) {
        const y = sy / SUB;
        for (let x = 0; x < f.cols; x++) {
          const ac = f.arealCave?.(x, y);
          areal[x] = ac ? SIDE_CAVES.findIndex(c => c.id === ac) : -1;
          wing[x] = f.side(x, y) !== 0 ? 1 : 0;
        }
      }
      const d = f.depth0 + ((sy + 0.5) / SUB) * mPerRow, dv = d * vs, d16 = Math.floor(d * 16);
      const amp = Math.min(BLEND_M, 0.6 + d * 0.06), pockets = d >= POCKET_FROM;
      if (pockets) { p1.row(dv / 5); p2.row(dv / 1.8); }
      for (let sx = 0; sx < w; sx++) {
        const x = (sx / SUB) | 0, o = sy * w + sx;
        if (areal[x] >= 0) { data[o] = CAVES.length + areal[x]; continue; }
        const dith = (hash(dithX[sx], d16, 91) % 1000) / 1000 - 0.5;
        const base = caveIndex(Math.max(0, d + (wave[sx] * 2 * amp + wave2[sx] * 1.2 + dith * 0.9)));
        const pn = pockets ? p1.at(sx) * 0.78 + p2.at(sx) * 0.22 + dith * 0.04 : 0;
        if (ort >= 0 && pn >= ORT_FROM) { data[o] = CAVES.length + ort; continue; }
        if (!pockets || pn < (wing[x] ? POCKET_WING : POCKET_MAIN)) { data[o] = base; continue; }
        const rx = wxs[sx] + (r1.row(dv / 4).at(sx) - 0.5) * 2 * REGION_WARP_X + dith * 1.3;
        const ry = dv + (r2.row(dv / 3.5).at(sx) - 0.5) * 2 * REGION_WARP_D + dith * 1;
        data[o] = pocketCave(base, Math.floor(rx / 14), Math.floor(ry / 12));
      }
    }
  }
  /** Höhlen-Art eines ganzen Blocks (Mitte). */
  cell(x: number, y: number): number {
    const sx = Math.min(this.w - 1, Math.max(0, x * SUB + (SUB >> 1))), sy = Math.min(this.h - 1, Math.max(0, y * SUB + (SUB >> 1)));
    return this.data[sy * this.w + sx] ?? 0;
  }
  sub(sx: number, sy: number): number { return this.data[sy * this.w + sx] ?? 0; }
}

/** Runde 22: so weit (in 4-px-Teilen) färbt eine Höhlen-Art über die Grenze in die Nachbar-Art hinein. */
export const BLEED_R = 4;
/**
 * Weicher Farbübergang an den Grenzen der Karte (nur Optik, rein): je Teil die nächste andere Höhlen-Art
 * im Umkreis `BLEED_R` (Index, -1 = keine) und wie nah sie ist (1 = direkt daneben, gegen 0 = am Rand des Umkreises).
 */
export function bleedMap(m: CaveMap, R = BLEED_R): { other: Int16Array; near: Float32Array } {
  const w = m.w, h = m.h, data = m.data, n = w * h, other = new Int16Array(n).fill(-1), near = new Float32Array(n);
  // Versätze nach Abstand sortiert: der erste andere Nachbar ist der nächste (Leistung, Runde 45)
  const offs: { dx: number; dy: number; dd: number }[] = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const dd = Math.sqrt(dx * dx + dy * dy);
    if (dd > 0 && dd <= R) offs.push({ dx, dy, dd });
  }
  offs.sort((a, b) => a.dd - b.dd);
  const N = offs.length, ox = new Int16Array(N), oy = new Int16Array(N), od = new Float64Array(N);
  offs.forEach((o, k) => { ox[k] = o.dx; oy[k] = o.dy; od[k] = o.dd; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = data[i];
    for (let k = 0; k < N; k++) {
      const xx = x + ox[k], yy = y + oy[k];
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const c2 = data[yy * w + xx];
      if (c2 !== c) { other[i] = c2; near[i] = 1 - (od[k] - 0.5) / (R + 0.5); break; }
    }
  }
  return { other, near };
}
