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

/** Seitenhöhle einer Region: meist die eigene Seitenhöhle der Zone, manchmal die andere Höhle derselben Zone. */
function pocketCave(base: number, rx: number, ry: number): number {
  const b = ALL_CAVES[base];
  const h = hash(rx, ry, 47);
  // mehrere Seitenhöhlen je Gestein möglich (Runde 7: Schatzgrotte neben der Flüsterhalle)
  const sides = SIDE_CAVES.map((c, i) => c.rock === b.rock ? i : -1).filter(i => i >= 0);
  if (sides.length && h % 10 < 7) return CAVES.length + sides[Math.floor(h / 10) % sides.length];
  const sister = CAVES.findIndex((c, i) => c.rock === b.rock && i !== base);
  return sister >= 0 ? sister : base;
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
}

/** Fertige Karte eines Feldes: je 4×4-Teil die Höhlen-Art. Wird je Feld nur einmal gerechnet. */
export class CaveMap {
  key = '';
  w = 0; h = 0;
  data = new Uint8Array(0);

  /** Karte passend zum Feld halten (neu rechnen, wenn Feld wächst oder eine neue Ebene kommt). */
  sync(f: MixField): this {
    const key = `${f.cols}|${f.rows}|${f.depth0}|${f.span}|${f.wing?.ar?.join(',') ?? ''}`;
    if (key === this.key) return this;
    this.key = key;
    this.w = f.cols * SUB; this.h = f.rows * SUB;
    this.data = new Uint8Array(this.w * this.h);
    const mPerRow = f.span / f.rows, vs = pocketSquash(1 / mPerRow);
    for (let sy = 0; sy < this.h; sy++) {
      const d = f.depth0 + ((sy + 0.5) / SUB) * mPerRow;
      for (let sx = 0; sx < this.w; sx++) {
        const x = Math.floor(sx / SUB), y = Math.floor(sy / SUB);
        const ac = f.arealCave?.(x, y);
        const ai = ac ? SIDE_CAVES.findIndex(c => c.id === ac) : -1;
        this.data[sy * this.w + sx] = ai >= 0 ? CAVES.length + ai : caveMix((sx + 0.5) / SUB - f.cols / 2, d, f.side(x, y) !== 0, vs);
      }
    }
    return this;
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
  const n = m.w * m.h, other = new Int16Array(n).fill(-1), near = new Float32Array(n);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = y * m.w + x, c = m.data[i];
    let best = R + 1, bc = -1;
    for (let dy = -R; dy <= R; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= m.h) continue;
      for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= m.w) continue;
        const c2 = m.data[yy * m.w + xx];
        if (c2 === c) continue;
        const dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < best) { best = dd; bc = c2; }
      }
    }
    if (bc >= 0 && best <= R) { other[i] = bc; near[i] = 1 - (best - 0.5) / (R + 0.5); }
  }
  return { other, near };
}
