/**
 * Runde 22 „Höhlen-Rückwand schöner“ (nur Optik, Wunsch der Person: Hintergrund verbessern, natürlich, nicht unruhig).
 * Über der gekachelten Rückwand liegt je Feld ein einmal gemaltes Relief-Bild (halbe Auflösung, 2-px-Pixel):
 * - großes, ruhiges Licht-und-Schatten-Relief (gewölbte Wandflächen, Mulden) bricht das Tapeten-Muster der Kacheln,
 * - schwache, schräge Gesteins-Schichten mit Lücken,
 * - ferne Tropfstein-Silhouetten (hängend und stehend) und seltene Säulen in dunkler Höhlenfarbe,
 * - Schatten an festem Fels (Umgebungs-Verdeckung): die Höhle wirkt dort tiefer.
 * Alles rein aus Feld + Saat (kein rnd(), nichts in update) → Bot unverändert. Je Bild nur ein drawImage.
 */
import { inCluster } from './bgclusters';
import { BLOCK } from './field';
import { vnoise2, SUB, type CaveMap } from './cavemix';
import { ALL_CAVES, hash } from './scenery';
import { paintAmber, paintAreal, AREAL_DETAIL_KINDS, type ArealDetailKind } from './arealdetail';
import { runSlice, runAll, type Job } from './slicejob';

/** Welt-Pixel je Bild-Pixel des Relief-Bilds. */
export const WALL_PX = 2;
/** Deckkraft der Schatten-Stufen (dunkel → hell) und der Licht-Stufe. */
export const RELIEF_SHADE = [0.46, 0.3, 0.15, 0, 0];
export const RELIEF_LIGHT = 0.12;
/** Ab diesem Flächen-Anteil zählt eine Höhlen-Art als groß (sonst Tasche: ohne Silhouetten). */
export const MAJOR_SHARE = 0.18;
/** Schatten an festem Fels: Stärke direkt daneben und Reichweite (in 4-px-Teilen). */
export const AO_MAX = 0.42, AO_R = 4.5;
/** Schatten-Deckkraft je Abstand zum Fels (weich auslaufend). Rein. */
export function aoAlpha(dist: number): number {
  const t = Math.max(0, 1 - dist / AO_R);
  return AO_MAX * t * Math.sqrt(t);
}

/**
 * Relief (+ dunkel, - hell) und Schatten am Fels zusammen. Helle Stellen laufen in den Schatten hinein aus;
 * vorher endete das Licht dort, wo der Schatten anfing, in einer geraden Kante (Runde 52). Rein.
 */
export function wandTon(relief: number, ao: number): number {
  return relief < 0 ? relief * (1 - ao / AO_MAX) + ao : Math.max(relief, ao);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Großes Relief 0..1 an Welt-Pixel (x, y) relativ zum Feld: drei Lagen weiches Rauschen, große Formen zuerst. Rein. */
export function reliefAt(x: number, y: number, seed: number): number {
  const a = vnoise2(x / 150, y / 95, 400 + seed % 97);
  const b = vnoise2(x / 58, y / 40, 401 + seed % 89);
  const c = vnoise2(x / 22, y / 17, 402 + seed % 83);
  return a * 0.55 + b * 0.3 + c * 0.15;
}

/** Relief-Stufe 0..4 mit geordnetem Dither (Pixel-Look statt weichem Verlauf). Rein. */
export function reliefStep(v: number, px: number, py: number): number {
  const t = (BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16 - 0.5;
  // Kontrast etwas strecken, Mitte um 0,5
  const s = (v - 0.5) * 2.2 + 0.5 + t * 0.22;
  return Math.max(0, Math.min(4, Math.floor(s * 5)));
}

/**
 * Runde 25 (Gesamtbild ruhiger): Relief ohne Raster-Dither. Das 4×4-Bayer-Muster war als grobes Schachbrett
 * auf der ganzen Rückwand zu sehen. Jetzt ein weicher Verlauf derselben Stufen: Schatten (>0) bzw. Licht (<0).
 * Rein.
 */
export function reliefShade(v: number): number {
  const s = Math.max(0, Math.min(4.999, ((v - 0.5) * 2.2 + 0.5) * 5));
  // Stufen-Mitten 0,5 / 1,5 / … liegen auf RELIEF_SHADE, dazwischen linear
  const k = Math.max(0, Math.min(3, s - 0.5)), i = Math.floor(k), t = k - i;
  const a = RELIEF_SHADE[i], b = RELIEF_SHADE[Math.min(4, i + 1)];
  const shade = a + (b - a) * t;
  if (shade > 0.004) return shade;
  // Licht nur oben auf den höchsten Buckeln, sanft ansteigend
  const l = Math.max(0, Math.min(1, s - 3.6));
  return -RELIEF_LIGHT * l * l * (3 - 2 * l);
}

/**
 * Weiche Fläche einer Höhlen-Art je 4-px-Teil (0..1): zweimal weichgezeichnet. Rein.
 */
export function caveSoft(map: Pick<CaveMap, 'w' | 'h' | 'sub'>, ci: number): Float32Array {
  const w = map.w, h = map.h;
  let a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = map.sub(x, y) === ci ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += a[yy * w + xx]; n++; }
      }
      b[y * w + x] = s / n;
    }
    [a, b] = [b, a];
  }
  return a;
}

/** Kante der Maske: Rauschen verschiebt die Grenze, ein schmales Band blendet weich (statt 4-px-Treppen). */
export const MASK_NOISE = 0.36, MASK_EDGE = 0.18;
/** Deckkraft kleiner Seitenhöhlen-Taschen über der großen Höhle. */
export const POCKET_ALPHA = 0.78;

/**
 * Deckkraft (0..1) der Höhlen-Art am Welt-Pixel (wx, wy) aus der weichen Fläche: bilinear gemischt,
 * Grenze mit Rauschen ausgefranst und rund. Rein.
 */
export function maskAt(soft: Float32Array, w: number, h: number, wx: number, wy: number, seed: number): number {
  const PS = BLOCK / SUB;
  const fx = Math.max(0, Math.min(w - 1.001, wx / PS - 0.5)), fy = Math.max(0, Math.min(h - 1.001, wy / PS - 0.5));
  const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, r0 = iy * w + ix, r1 = r0 + (iy + 1 < h ? w : 0), d1 = ix + 1 < w ? 1 : 0;
  let v = (soft[r0] * (1 - ax) + soft[r0 + d1] * ax) * (1 - ay) + (soft[r1] * (1 - ax) + soft[r1 + d1] * ax) * ay;
  if (v <= 0.02) return 0;
  if (v >= 0.98) return 1;
  v += (vnoise2(wx / 10, wy / 8, 440 + seed % 61) - 0.5) * MASK_NOISE + (vnoise2(wx / 4, wy / 4, 441) - 0.5) * MASK_NOISE * 0.35;
  const t = Math.max(0, Math.min(1, (v - 0.5 + MASK_EDGE) / (2 * MASK_EDGE)));
  return t * t * (3 - 2 * t);
}

export interface Drip { x: number; y: number; w: number; len: number; up: boolean }

/**
 * Ferne Tropfsteine (Welt-Pixel relativ zum Feld): hängend an gedachten Decken-Linien, stehend an Boden-Linien,
 * in Gruppen statt gleichmäßig verteilt. Rein, fest je Feld.
 */
/** Runde 35: Tropfstein-Gruppen in Haufen (Größe in 90-px-Plätzen, Anteil). */
export const DRIP_GROUP = 4, DRIP_SHARE = 0.4;
export function planDrips(W: number, H: number, seed: number, grouped = true): Drip[] {
  const out: Drip[] = [];
  const lines = Math.max(2, Math.round(H / 150));
  for (let l = 0; l < lines; l++) {
    const baseY = Math.round(((l + 0.3 + (hash(l, seed, 410) % 100) / 250) / lines) * H);
    const up = l % 2 === 1;
    // Gruppen entlang der Linie
    for (let gx = 0; gx < W; gx += 90) {
      const h = hash(gx, l, seed + 411);
      // Runde 35: Gruppen nur in Haufen mit langen Lücken, jede Gruppe auf eigener Höhe (keine durchgehende Reihe)
      if (grouped ? !inCluster(gx / 90, l * 2.5, DRIP_GROUP, DRIP_SHARE, seed + 413) || h % 100 < 20 : h % 100 < 45) continue;
      const n = 2 + (h >>> 7) % 4;
      const gy = grouped ? baseY + ((h >>> 11) % 41) - 20 : baseY;
      let x = gx + (h >>> 3) % 40;
      for (let k = 0; k < n && x < W; k++) {
        const hk = hash(x, l * 31 + k, seed + 412);
        const w = 4 + (hk % 7) * 2;
        const len = 10 + ((hk >>> 4) % 38) + (k === 1 ? 14 : 0);
        out.push({ x, y: gy + ((hk >>> 9) % 9) - 4, w, len, up });
        x += w + 2 + (hk >>> 12) % 16;
      }
    }
  }
  return out;
}

/** Wie stark Silhouetten, Schichten und Relief je Höhle wirken (Leere/Sternenriss: leiser, dort ist Weite). */
function quiet(caveId: string): number {
  return caveId === 'leere' || caveId === 'stern' || caveId === 'jenseits' ? 0.45 : 1;
}

interface FieldLike {
  cols: number; rows: number; depth0: number; seed: number; left: number;
  solid: boolean[]; isChasm(i: number): boolean;
}

/** Dauer des Einblendens einer frisch gemalten Rückwand (ms) und ihr weicher Verlauf 0..1. Rein. */
export const FADE_MS = 700;
export function fadeIn(ms: number): number {
  const t = Math.max(0, Math.min(1, ms / FADE_MS));
  return t * t * (3 - 2 * t);
}

/** Größte Höhlen-Art eines Felds (= Grundfläche des fertigen Bilds). Rein. */
export function mainCave(map: Pick<CaveMap, 'w' | 'h' | 'sub'>): number {
  const n = new Map<number, number>();
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { const ci = map.sub(x, y); n.set(ci, (n.get(ci) ?? 0) + 1); }
  let best = 0, top = -1;
  for (const [ci, k] of n) if (k > top) { top = k; best = ci; }
  return best;
}

/** Fläche mit dem Muster einer Höhlen-Art (Koordinaten ab Feld-Ecke). */
function wallFill(g: CanvasRenderingContext2D, ci: number, far: HTMLCanvasElement | null, x: number, y: number, w: number, h: number) {
  if (far) {
    const pat = g.createPattern(far, 'repeat')!;
    // jede Höhlen-Art mit eigenem Versatz, damit die Muster an Grenzen nicht weiterlaufen
    pat.setTransform?.(new DOMMatrix().translate((hash(ci, 1, 430) % 512), (hash(ci, 2, 431) % 256)));
    g.fillStyle = pat;
  } else g.fillStyle = `rgba(${ALL_CAVES[ci].tint},${ALL_CAVES[ci].tintA})`;
  g.fillRect(x, y, w, h);
}

const NO_SAT = new Float32Array(0);

export class BackWall {
  /** Vergleich ohne Relief: `?wand=0` oder `game.scenery.wall.on = false`. */
  on = typeof location === 'undefined' || !/[?&]wand=0/.test(location.search);
  /** Runde 35: Tropfsteine in Haufen (false = alte Reihen, nur zum Vergleich). */
  groupDrips = typeof location === 'undefined' || !/[?&]gruppen=0/.test(location.search);
  private key = '';
  private dims = '';
  private cv: HTMLCanvasElement | null = null;
  private spare: HTMLCanvasElement | null = null;
  private lastW = 0;
  private lastH = 0;
  /** Welt-Größe des gezeigten Bilds (kann beim Wachsen kurz kleiner sein als das Feld). */
  private cvW = 0;
  private cvH = 0;
  private job: Job | null = null;
  private jobKey = '';
  /**
   * Runde 54: Bis die Rückwand einer neuen Ebene gemalt ist, zeigt `quick` nur die größte Höhlen-Art als ruhige Fläche
   * (vorher alle Höhlen-Arten in 4-px-Treppen, auf langsamen PCs sekundenlang); danach blendet das fertige Bild ein.
   * Echte Uhr statt Spielzeit, weil es nur Optik ist und auch in Pausen fertig werden soll.
   */
  fade = 1;
  private waited = false;
  private fadeT0 = 0;
  toneCol: { wall: string; wallA: number } | null = null;
  private mainKey = '';
  private mainCi = 0;
  quick(ctx: CanvasRenderingContext2D, f: FieldLike, map: CaveMap, farOf: (ci: number) => HTMLCanvasElement | null, X: number, Y: number, w: number, h: number) {
    if (this.mainKey !== map.key) { this.mainKey = map.key; this.mainCi = mainCave(map); }
    const sm = ctx.imageSmoothingEnabled;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(f.left, 0);
    wallFill(ctx, this.mainCi, farOf(this.mainCi), X - f.left, Y, w, h);
    if (this.toneCol) {
      ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = this.toneCol.wallA; ctx.fillStyle = this.toneCol.wall;
      ctx.fillRect(X - f.left, Y, w, h);
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = sm;
  }

  /** Runde 43: neues Bild im Hintergrund (Häppchen), dann austauschen. */
  private *rebuild(f: FieldLike, map: CaveMap, farOf: (ci: number) => HTMLCanvasElement | null, key: string, dims: string): Job<void> {
    const c = this.spare ?? document.createElement('canvas');
    const major = yield* this.paintInto(c, f, map, farOf);
    const soft = this.softNext;
    const W = this.lastW, H = this.lastH;
    yield;
    yield* this.addRelief(c, f, map);
    // Runde 47: Tiefen-Stimmung gleich mit in Häppchen (vorher am Stück beim ersten Zeichnen, samt neuer Leinwand)
    if (this.calmNeeded()) {
      yield;
      const s = this.shownSpare ?? document.createElement('canvas'), sk = `${key}|${this.calmTag}|${this.toneTag}`;
      this.shownSpare = null;
      yield* this.calmPaint(s, c, W, H);
      this.shownSpare = this.shown; this.shown = s; this.shownKey = sk; this.shownBase = key;
    }
    this.spare = this.cv; this.cv = c; this.cvW = W; this.cvH = H; this.key = key; this.dims = dims; this.major = major; this.soft = soft;
  }

  /**
   * Zeichnet die ferne Rückwand des Feldes (ein drawImage). `farOf(ci)` liefert das Kachel-Bild einer Höhlen-Art
   * (ruhige Fassung, `null` = noch nicht geladen → nur Farbe). Gibt false zurück, wenn aus (`?wand=0`).
   */
  render(f: FieldLike, map: CaveMap, farOf: (ci: number) => HTMLCanvasElement | null): boolean {
    if (!this.on || typeof document === 'undefined') return false;
    let solidN = 0;
    for (let i = 0; i < f.solid.length; i++) if (f.solid[i]) solidN += i;
    const ready = farOf(map.sub(0, 0)) ? 1 : 0;
    const key = `${map.key}|${f.seed}|${solidN}|${ready}|${this.groupDrips}`;
    const dims = `${f.cols}|${f.left}|${f.seed}|${f.depth0}`; // Runde 43: ohne Reihen (Feld wächst nach unten)
    // Runde 43: Neu malen läuft in Häppchen (höchstens ein paar ms je Bild). Dasselbe Feld (Fels geändert, Feld
    // gewachsen): bis dahin bleibt das alte Bild. Neues Feld: bis dahin die gekachelte Rückwand (Rückgabe false).
    if (key !== this.key || !this.cv) {
      if (this.jobKey !== key) { this.jobKey = key; this.job = this.rebuild(f, map, farOf, key, dims); }
      if (this.job && runSlice(this.job)) { this.job = null; this.jobKey = ''; }
      if (!this.cv || (this.key !== key && this.dims !== dims)) { this.waited = true; return false; }
    }
    if (this.waited) { this.waited = false; this.fadeT0 = performance.now(); }
    this.fade = fadeIn(performance.now() - this.fadeT0);
    return true;
  }

  /** Legt das fertige Bild hin (nur nach `render` = true). */
  draw(ctx: CanvasRenderingContext2D, f: FieldLike) {
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.calmed() ?? this.cv!, f.left, 0, this.cvW, this.cvH);
    ctx.imageSmoothingEnabled = sm;
  }

  /**
   * Leistung (Runde 28): Entsättigung der Tiefen-Stimmung (`deepcalm.ts`) je Feld-Reihe. Statt jedes Bild mit
   * `saturation` über den ganzen Hintergrund zu malen (teuer: jedes Pixel einzeln), einmal je Feld ins Rückwand-Bild
   * gerechnet (gleiche Formel: Mischung mit der Helligkeit). `calmTag` ändert sich, wenn sich die Werte ändern.
   */
  calmSat: Float32Array | null = null;
  calmTag = '';
  /** Runde 48: weiche Fläche (halbe Auflösung, ab Feld-Ecke) der großen Höhlen mit ferner Kulisse, passend zum gezeigten Bild. */
  soft = new Map<number, HTMLCanvasElement>();
  private softNext = new Map<number, HTMLCanvasElement>();
  /** Runde 45: Aussehen je Welt (weltlook.ts) malt einmal je Feld Farbton und ferne Dinge ins fertige Bild. */
  toneTag = '';
  toneFn: ((c: HTMLCanvasElement, w: number, h: number) => void) | null = null;
  private shown: HTMLCanvasElement | null = null;
  private shownKey = '';
  private shownBase = '';
  private shownSpare: HTMLCanvasElement | null = null;
  private calmNeeded(): boolean { return !!this.toneTag || this.satAny(); }
  private satAny(): boolean {
    const sat = this.calmSat;
    if (sat) for (let r = 0; r < sat.length; r++) if (sat[r] >= 0.01) return true;
    return false;
  }
  private calmed(): HTMLCanvasElement | null {
    if (!this.cv || typeof document === 'undefined' || !this.calmNeeded()) return null;
    const key = `${this.key}|${this.calmTag}|${this.toneTag}`;
    if (key === this.shownKey && this.shown) return this.shown;
    // läuft schon ein neues Bild (Feld gewachsen), bleibt das alte samt alter Stimmung stehen, statt es dafür umzurechnen
    if (this.job && this.shown && this.shownBase === this.key) return this.shown;
    this.shownBase = this.key;
    this.shownKey = key;
    this.shown ??= document.createElement('canvas');
    runAll(this.calmPaint(this.shown, this.cv, this.cvW, this.cvH));
    return this.shown;
  }
  private *calmPaint(c: HTMLCanvasElement, cv: HTMLCanvasElement, cvW: number, cvH: number): Job<void> {
    const sat = this.calmSat ?? NO_SAT, any = this.satAny(), tone = this.toneTag ? this.toneFn : null;
    c.width = cv.width; c.height = cv.height;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(cv, 0, 0);
    const W = c.width, sy = cvH / c.height, n = sat.length, STEP = 64;
    if (any) for (let y0 = 0; y0 < c.height; y0 += STEP) {
      yield;
      const h = Math.min(STEP, c.height - y0), img = x.getImageData(0, y0, W, h), d = img.data;
      for (let q = 0; q < h; q++) {
        // wie der senkrechte Verlauf: Werte in der Reihen-Mitte, dazwischen gerade gemischt
        const rf = ((y0 + q + 0.5) * sy) / BLOCK - 0.5, r = Math.floor(rf), t = rf - r;
        const a = sat[Math.max(0, Math.min(n - 1, r))], b = sat[Math.max(0, Math.min(n - 1, r + 1))];
        const s = a + (b - a) * t;
        if (s < 0.001) continue;
        for (let o = q * W * 4, e = o + W * 4; o < e; o += 4) {
          const R = d[o], G = d[o + 1], B = d[o + 2], L = 0.3 * R + 0.59 * G + 0.11 * B;
          d[o] = R + (L - R) * s; d[o + 1] = G + (L - G) * s; d[o + 2] = B + (L - B) * s;
        }
      }
      x.putImageData(img, 0, y0);
    }
    if (tone) { yield; tone(c, cvW, cvH); }
  }

  /** Höhlen-Arten mit großem Anteil am Feld (nur dort ferne Silhouetten/Kulisse, Taschen bleiben ruhig). */
  major = new Set<number>();
  /** Malzeit des letzten Bilds in ms (zum Messen). */
  lastMs = 0;


  private *paintInto(c: HTMLCanvasElement, f: FieldLike, map: CaveMap, farOf: (ci: number) => HTMLCanvasElement | null): Job<Set<number>> {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const W = f.cols * BLOCK, H = f.rows * BLOCK;
    // sehr große Felder in halber Auflösung (Speicher), sonst 1:1
    const k = W * H > 2_500_000 ? 2 : 1;
    c.width = Math.ceil(W / k); c.height = Math.ceil(H / k);
    const x = c.getContext('2d')!;
    x.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
    const major = yield* this.base(x, W, H, map, farOf, (f.seed || f.depth0 * 7919) >>> 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    this.lastMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    this.lastW = W; this.lastH = H;
    return major;
  }

  /** Relief, Schatten und Tropfsteine aufs Grundbild legen (ein Bild nach dem Grundbild). */
  private *addRelief(cv: HTMLCanvasElement | null, f: FieldLike, map: CaveMap): Job<void> {
    if (!cv) return;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const rel = yield* this.relief(f, map);
    const x = cv.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(rel, 0, 0, cv.width, cv.height);
    // Runde 31: Areal-Höhlen mit Bändern, Wand-Dingen und Licht statt flacher Fläche (Bernstein + 8 weitere Arten)
    if (this.detailOn) {
      const W = f.cols * BLOCK, H = f.rows * BLOCK, PS = BLOCK / SUB, seed = (f.seed || f.depth0 * 7919) >>> 0;
      const present = new Set<number>();
      for (let i = 0; i < map.w * map.h; i++) present.add(map.sub(i % map.w, (i / map.w) | 0));
      for (const id of ['bernstein', ...AREAL_DETAIL_KINDS]) {
        const ci = ALL_CAVES.findIndex(cv => cv.id === id);
        if (ci < 0 || !present.has(ci)) continue;
        yield;
        const inside = (wx: number, wy: number) => wx >= 0 && wy >= 0 && wx < W && wy < H && map.sub(Math.min(map.w - 1, Math.floor(wx / PS)), Math.min(map.h - 1, Math.floor(wy / PS))) === ci;
        x.save();
        x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
        if (id === 'bernstein') paintAmber(x, W, H, inside, seed);
        else paintAreal(id as ArealDetailKind, x, W, H, inside, seed);
        x.restore();
      }
    }
    this.reliefMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  }
  reliefMs = 0;
  /** Runde 31: Details je Areal-Art. Vergleich: `?arealdeko=0`. */
  detailOn = typeof location === 'undefined' || !/[?&]arealdeko=0/.test(location.search);

  /** Grundbild: häufigste Höhle überall, die anderen mit weicher, abgerundeter Maske darüber (keine Treppen-Kanten). */
  private *base(x: CanvasRenderingContext2D, W: number, H: number, map: CaveMap, farOf: (ci: number) => HTMLCanvasElement | null, seed: number): Job<Set<number>> {
    const count = new Map<number, number>();
    for (let i = 0; i < map.w * map.h; i++) { const ci = map.sub(i % map.w, (i / map.w) | 0); count.set(ci, (count.get(ci) ?? 0) + 1); }
    const order = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!);
    const major = new Set(order.filter(ci => count.get(ci)! >= map.w * map.h * MAJOR_SHARE));
    const fill = (g: CanvasRenderingContext2D, ci: number, fx = 0, fy = 0, fw = W, fh = H) => wallFill(g, ci, farOf(ci), fx, fy, fw, fh);
    x.imageSmoothingEnabled = false;
    fill(x, order[0]);
    // Runde 48: gleiche weiche Fläche auch für die ferne Kulisse und (Runde 49) die Silhouetten, die jedes Bild live gemalt werden
    const vis = new Map<number, CanvasRenderingContext2D>();
    this.softNext = new Map();
    const visOf = (ci: number, full: boolean) => {
      const v = document.createElement('canvas');
      v.width = Math.ceil(W / WALL_PX); v.height = Math.ceil(H / WALL_PX);
      const vx = v.getContext('2d')!;
      if (full) vx.fillRect(0, 0, v.width, v.height);
      vis.set(ci, vx); this.softNext.set(ci, v);
    };
    visOf(order[0], true);
    if (order.length < 2) return major;
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    const tx = tmp.getContext('2d')!;
    // Maske in Relief-Auflösung (2 px), weich hochskaliert
    const mw = Math.ceil(W / WALL_PX), mh = Math.ceil(H / WALL_PX);
    const mc = document.createElement('canvas');
    mc.width = mw; mc.height = mh;
    const mx = mc.getContext('2d')!;
    for (const ci of order.slice(1)) {
      yield;
      const soft = caveSoft(map, ci);
      // nur im Rechteck um die Fläche arbeiten (Taschen sind klein)
      let s0x = map.w, s0y = map.h, s1x = -1, s1y = -1;
      for (let sy = 0; sy < map.h; sy++) for (let sx = 0; sx < map.w; sx++) if (soft[sy * map.w + sx] > 0.02) {
        if (sx < s0x) s0x = sx; if (sx > s1x) s1x = sx; if (sy < s0y) s0y = sy; if (sy > s1y) s1y = sy;
      }
      if (s1x < 0) continue;
      const PS = BLOCK / SUB;
      const p0x = Math.max(0, Math.floor(((s0x - 1) * PS) / WALL_PX)), p0y = Math.max(0, Math.floor(((s0y - 1) * PS) / WALL_PX));
      const p1x = Math.min(mw, Math.ceil(((s1x + 2) * PS) / WALL_PX)), p1y = Math.min(mh, Math.ceil(((s1y + 2) * PS) / WALL_PX));
      const bw = p1x - p0x, bh = p1y - p0y;
      const md = mx.createImageData(bw, bh), dd = md.data;
      for (let py = 0; py < bh; py++) for (let px = 0; px < bw; px++) {
        if (px === 0 && (py & 31) === 31) yield;
        const o = (py * bw + px) * 4;
        dd[o] = dd[o + 1] = dd[o + 2] = 255;
        dd[o + 3] = Math.round(maskAt(soft, map.w, map.h, (px + p0x) * WALL_PX + 1, (py + p0y) * WALL_PX + 1, seed) * 255);
      }
      yield;
      mx.clearRect(0, 0, mw, mh);
      mx.putImageData(md, 0, 0);
      for (const vx of vis.values()) { vx.globalCompositeOperation = 'destination-out'; vx.drawImage(mc, 0, 0, bw, bh, p0x, p0y, bw, bh); }
      if (major.has(ci)) { visOf(ci, false); vis.get(ci)!.drawImage(mc, 0, 0, bw, bh, p0x, p0y, bw, bh); }
      const X = p0x * WALL_PX, Y = p0y * WALL_PX, BW = bw * WALL_PX, BH = bh * WALL_PX;
      tx.globalCompositeOperation = 'source-over';
      tx.clearRect(0, 0, BW, BH);
      tx.imageSmoothingEnabled = false;
      tx.save(); tx.translate(-X, -Y); fill(tx, ci, X, Y, BW, BH); tx.restore();
      tx.globalCompositeOperation = 'destination-in';
      tx.imageSmoothingEnabled = true;
      tx.drawImage(mc, 0, 0, bw, bh, 0, 0, BW, BH);
      // Taschen lassen die große Höhle ein wenig durchscheinen: wirken wie eine Nische statt aufgeklebt
      x.globalAlpha = major.has(ci) ? 1 : POCKET_ALPHA;
      x.drawImage(tmp, 0, 0, BW, BH, X, Y, BW, BH);
      x.globalAlpha = 1;
    }
    return major;
  }

  /** Relief, Schatten am Fels, Schichten und Tropfsteine als Bild in halber Auflösung. */
  private *relief(f: FieldLike, map: CaveMap): Job<HTMLCanvasElement> {
    const W = f.cols * BLOCK, H = f.rows * BLOCK, w = Math.ceil(W / WALL_PX), h = Math.ceil(H / WALL_PX);
    const seed = (f.seed || f.depth0 * 7919) >>> 0;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, w, h);
    const img = x.createImageData(w, h), d = img.data;
    const tints = ALL_CAVES.map(cv => cv.tint.split(',').map(Number));
    const quietOf = ALL_CAVES.map(cv => quiet(cv.id));
    // Schatten am festen Fels je 4-px-Teil
    const aoD = yield* this.aoMap(f, map);
    yield;
    const PS = BLOCK / SUB; // Welt-Pixel je Teil
    const gw = (w >> 1) + 2, gh = (h >> 1) + 2, rg = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) rg[gy * gw + gx] = reliefAt(gx * 2 * WALL_PX, gy * 2 * WALL_PX + f.depth0 * 40, seed);
    for (let py = 0; py < h; py++) {
      if ((py & 15) === 15) yield;
      const wy = py * WALL_PX, sy = Math.min(map.h - 1, Math.floor(wy / PS));
      for (let px = 0; px < w; px++) {
        const wx = px * WALL_PX, sx = Math.min(map.w - 1, Math.floor(wx / PS));
        const ci = map.sub(sx, sy), qf = quietOf[ci];
        const o = (py * w + px) * 4;
        // Relief auf einem gröberen Gitter (jedes 2. Bild-Pixel) gerechnet und dazwischen gemischt
        const gx = px >> 1, gy = py >> 1, qx = (px & 1) * 0.5, qy = (py & 1) * 0.5, gi = gy * gw + gx;
        const rv = (rg[gi] * (1 - qx) + rg[gi + 1] * qx) * (1 - qy) + (rg[gi + gw] * (1 - qx) + rg[gi + gw + 1] * qx) * qy;
        const rs = reliefShade(rv);
        // weich zwischen den 4-px-Teilen gemischt, sonst sähe man Treppen
        const fx = Math.max(0, Math.min(map.w - 1.001, wx / PS - 0.5)), fy = Math.max(0, Math.min(map.h - 1.001, wy / PS - 0.5));
        const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, r0 = iy * map.w + ix, r1 = r0 + (iy + 1 < map.h ? map.w : 0), dx1 = ix + 1 < map.w ? 1 : 0;
        const ao = (aoD[r0] * (1 - ax) + aoD[r0 + dx1] * ax) * (1 - ay) + (aoD[r1] * (1 - ax) + aoD[r1 + dx1] * ax) * ay;
        const ton = wandTon(rs * qf, ao);
        if (ton > 0) {
          d[o] = 6; d[o + 1] = 3; d[o + 2] = 14; d[o + 3] = Math.round(ton * 255);
        } else if (ton < 0) {
          const t = tints[ci];
          d[o] = Math.min(255, t[0] + 60); d[o + 1] = Math.min(255, t[1] + 60); d[o + 2] = Math.min(255, t[2] + 60);
          d[o + 3] = Math.round(-ton * 255);
        }
      }
    }
    yield;
    this.strata(d, map, seed, w, h, quietOf);
    yield;
    x.putImageData(img, 0, 0);
    this.drips(x, map, seed, W, H, tints, quietOf);
    return c;
  }

  /** Schatten-Deckkraft je 4-px-Teil nach Abstand zum nächsten festen Fels (ohne Schlucht). */
  private *aoMap(f: FieldLike, map: CaveMap): Job<Float32Array> {
    const n = map.w * map.h, R = Math.ceil(AO_R), out = new Float32Array(n);
    const offs: [number, number, number][] = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const dd = Math.hypot(dx, dy); if (dd < AO_R) offs.push([dx, dy, dd]); }
    offs.sort((a, b) => a[2] - b[2]);
    // flache Listen statt kleiner Objekte: diese Suche läuft über jedes Teil des Felds (Leistung, Runde 45)
    const N = offs.length, ox = new Int16Array(N), oy = new Int16Array(N), oa = new Float64Array(N);
    for (let k = 0; k < N; k++) { ox[k] = offs[k][0]; oy[k] = offs[k][1]; oa[k] = aoAlpha(offs[k][2]); }
    const cols = f.cols, rows = f.rows, rock = new Uint8Array(cols * rows);
    for (let i = 0; i < rock.length; i++) rock[i] = f.solid[i] && !f.isChasm(i) ? 1 : 0;
    // nur Teile in der Nähe von Fels lohnen die Suche
    const near = new Uint8Array(f.cols * f.rows);
    for (let cy = 0; cy < f.rows; cy++) for (let cx = 0; cx < f.cols; cx++) if (rock[cy * f.cols + cx])
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < f.cols && y < f.rows) near[y * f.cols + x] = 1;
      }
    for (let sy = 0; sy < map.h; sy++) for (let sx = 0; sx < map.w; sx++) {
      if (sx === 0 && (sy & 7) === 7) yield;
      const cx = Math.floor(sx / SUB), cy = Math.floor(sy / SUB);
      if (cx >= f.cols || cy >= f.rows || !near[cy * f.cols + cx]) continue;
      // Versätze nach Abstand sortiert: der erste Treffer ist der nächste Fels
      for (let k = 0; k < N; k++) {
        const x = Math.floor((sx + ox[k]) / SUB), y = Math.floor((sy + oy[k]) / SUB);
        if (x >= 0 && y >= 0 && x < cols && y < rows && rock[y * cols + x]) { out[sy * map.w + sx] = oa[k]; break; }
      }
    }
    return out;
  }

  /** Schwache, schräge Gesteins-Schichten mit Lücken (helle Kante oben, dunkle Fuge darunter). */
  private strata(d: Uint8ClampedArray, map: CaveMap, seed: number, w: number, h: number, quietOf: number[]) {
    const slope = ((hash(seed, 3, 420) % 100) / 100 - 0.5) * 0.12;
    const gap = 26 + (hash(seed, 4, 421) % 14);
    for (let k = -4; k * gap < h + 20; k++) {
      const y0 = k * gap + (hash(k, seed, 422) % 10);
      for (let px = 0; px < w; px++) {
        const wx = px * WALL_PX;
        // Lücken: Schichten laufen aus und setzen neu ein
        const v = vnoise2(wx / 70, k * 3.1, 423 + seed % 50);
        if (v < 0.46) continue;
        const end = Math.min(1, Math.ceil((v - 0.46) / 0.02) / 4); // Runde 52: Enden laufen in vier Stufen aus
        const y = Math.round(y0 + px * slope + (vnoise2(wx / 40, k, 424) - 0.5) * 6);
        if (y < 0 || y >= h - 1) continue;
        const sx = Math.min(map.w - 1, Math.floor((wx / BLOCK) * SUB)), sy = Math.min(map.h - 1, Math.floor(((y * WALL_PX) / BLOCK) * SUB));
        const q = quietOf[map.sub(sx, sy)];
        // helle Kante nur, wo kein Schatten liegt; dunkle Fuge verstärkt den Schatten
        const o = (y * w + px) * 4, o2 = o + w * 4;
        if (d[o + 3] === 0) { d[o] = 255; d[o + 1] = 240; d[o + 2] = 230; d[o + 3] = Math.round(0.05 * q * end * 255); }
        const fuge = Math.round(0.16 * q * end * 255), licht = d[o2] > 6 ? d[o2 + 3] : 0;
        if (licht > fuge) { d[o2 + 3] = licht - fuge; continue; } // auf hellem Fels nur das Licht wegnehmen, nicht die ganze Helligkeit in Dunkel drehen
        d[o2] = 4; d[o2 + 1] = 2; d[o2 + 2] = 10; d[o2 + 3] = licht ? fuge - licht : Math.max(d[o2 + 3], fuge);
      }
    }
  }

  /** Ferne Tropfsteine und Säulen als dunkle Silhouetten in der Farbe der Höhle, mit heller Kante links. */
  private drips(x: CanvasRenderingContext2D, map: CaveMap, seed: number, W: number, H: number, tints: number[][], quietOf: number[]) {
    for (const dr of planDrips(W, H, seed, this.groupDrips)) {
      const sx = Math.min(map.w - 1, Math.floor((dr.x / BLOCK) * SUB)), sy = Math.max(0, Math.min(map.h - 1, Math.floor((dr.y / BLOCK) * SUB)));
      const ci = map.sub(sx, sy), q = quietOf[ci];
      if (q < 1) continue; // in der Weite der Leere keine Tropfsteine
      const t = tints[ci];
      const col = `rgba(${Math.round(t[0] * 0.25)},${Math.round(t[1] * 0.22)},${Math.round(t[2] * 0.3)},0.55)`;
      const rim = `rgba(${Math.min(255, t[0] + 70)},${Math.min(255, t[1] + 70)},${Math.min(255, t[2] + 70)},0.12)`;
      const X = Math.round(dr.x / WALL_PX), Y = Math.round(dr.y / WALL_PX), Wd = Math.max(2, Math.round(dr.w / WALL_PX)), L = Math.round(dr.len / WALL_PX);
      for (let j = 0; j < L; j++) {
        const p = j / L, ww = Math.max(1, Math.round(Wd * (1 - p) ** 1.3));
        const xx = X + Math.round((Wd - ww) / 2), yy = dr.up ? Y - j : Y + j;
        x.fillStyle = col; x.fillRect(xx, yy, ww, 1);
        if (ww > 1) { x.fillStyle = rim; x.fillRect(xx, yy, 1, 1); }
      }
      // breiter Fuß bzw. Ansatz, damit es nicht wie aufgeklebt wirkt
      x.fillStyle = col;
      x.fillRect(X - 1, dr.up ? Y : Y - 1, Wd + 2, 1);
    }
  }
}
