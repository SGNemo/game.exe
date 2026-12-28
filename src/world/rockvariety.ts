/**
 * Runde 17 „Untergrund abwechslungsreicher“ (nur Optik, Wunsch der Person: kontrollierte Zufälligkeit,
 * unterschiedlich aussehender Untergrund, schöne Übergänge).
 *
 * - Gesteins-Provinzen: große, weich auslaufende Flecken mit eigener Farbe und Textur (Rost, Kalk, Schiefer …),
 *   je Gestein eine eigene Auswahl. Der Rand läuft über ein Pixel-Raster (Bayer-Dither) aus, keine harte Linie.
 * - Mischkanten: wo zwei Gesteinsarten aneinanderstoßen, greifen Pixel der Nachbar-Art ein paar Pixel weit
 *   ineinander (statt einer dunklen Fuge).
 * - Adern: dünne Quarz-/Kalkgänge, die quer über viele Blöcke laufen, und seltene kleine Einschlüsse
 *   (Kiesel, Fossil, Kristall, Glutkorn).
 * Alles ist rein aus Saat und Koordinaten berechnet (kein `rnd()`), Erz-Werte bleiben gleich, der Bot sieht nichts davon.
 * Vergleich mit dem alten Aussehen: `?gestein=0` hinter der Adresse.
 */
import { seeded, softNoise } from './geology';
import { sheets } from '../assets';

export const BLK = 16;
/** Schalter fürs Vorher/Nachher (im Browser: `game.rockVariety.on = false`). */
export const ROCK_VARIETY_DEFAULT = typeof location === 'undefined' || !/[?&]gestein=0/.test(location.search);

export type Pattern = 'dots' | 'lines' | 'cracks' | 'blotch' | 'grain';
export interface Facies {
  id: string;
  /** Farbe der Tönung und ihre Deckkraft */
  col: [number, number, number]; a: number;
  /** Farbe der Textur-Pixel und ihre Deckkraft */
  spk: [number, number, number]; sa: number;
  pat: Pattern;
}

const F = (id: string, col: [number, number, number], a: number, spk: [number, number, number], sa: number, pat: Pattern): Facies => ({ id, col, a, spk, sa, pat });
/** Gesteins-Provinzen je Gestein (deep_* = alle Kern-Schichten). Werte sind Tönungen über dem Gesteins-Bild. */
export const FACIES: Record<string, Facies[]> = {
  dirt: [
    F('humus', [34, 18, 12], 0.34, [16, 8, 6], 0.5, 'blotch'),
    F('sand', [214, 178, 110], 0.16, [240, 214, 150], 0.45, 'dots'),
    F('roetel', [150, 62, 40], 0.24, [96, 34, 24], 0.45, 'grain'),
  ],
  loam: [
    F('ocker', [196, 140, 56], 0.22, [230, 180, 90], 0.4, 'blotch'),
    F('grauton', [104, 116, 142], 0.24, [70, 78, 104], 0.5, 'lines'),
    F('roetel', [158, 66, 44], 0.24, [100, 36, 26], 0.45, 'grain'),
  ],
  stone: [
    F('kalk', [226, 220, 200], 0.13, [250, 246, 230], 0.45, 'dots'),
    F('schiefer', [34, 44, 78], 0.32, [80, 96, 140], 0.45, 'lines'),
    F('rost', [172, 82, 40], 0.24, [210, 120, 60], 0.45, 'blotch'),
    F('gruen', [86, 112, 96], 0.14, [120, 150, 124], 0.35, 'grain'), // 0.10.92: gedämpft, wirkte wie ein grüner Film
  ],
  hardstone: [
    F('granit', [206, 150, 150], 0.14, [240, 200, 200], 0.55, 'grain'),
    F('basalt', [18, 18, 34], 0.34, [60, 60, 90], 0.45, 'cracks'),
    F('marmor', [232, 232, 244], 0.13, [255, 255, 255], 0.35, 'lines'),
    F('rost', [176, 84, 40], 0.24, [214, 124, 64], 0.45, 'blotch'),
  ],
  obsidian: [
    F('glas', [140, 90, 210], 0.2, [200, 160, 255], 0.5, 'cracks'),
    F('asche', [126, 118, 126], 0.17, [170, 160, 170], 0.4, 'grain'),
    F('rauch', [24, 10, 36], 0.34, [70, 40, 90], 0.4, 'blotch'),
  ],
  magma: [
    F('kruste', [30, 10, 10], 0.34, [90, 30, 20], 0.5, 'cracks'),
    F('schwefel', [214, 196, 70], 0.18, [250, 230, 120], 0.45, 'dots'),
    F('glutasche', [184, 82, 40], 0.2, [240, 130, 60], 0.4, 'grain'),
  ],
  deep: [
    F('kruste', [26, 10, 18], 0.34, [80, 40, 70], 0.45, 'cracks'),
    F('sternstaub', [170, 170, 240], 0.16, [230, 230, 255], 0.5, 'dots'),
    F('glut', [180, 70, 60], 0.18, [240, 120, 90], 0.4, 'grain'),
  ],
};
export function faciesList(rock: string): Facies[] {
  return FACIES[rock] ?? (rock.startsWith('deep_') ? FACIES.deep : FACIES.stone);
}

/** Saat des Provinz-Rauschens (fest: Provinzen laufen über Ebenen-Grenzen weiter). */
export const PROVINCE_SEED = 4242;
/** ab diesem Rausch-Wert beginnt eine Provinz, nach PROVINCE_RAMP ist sie voll */
export const PROVINCE_FROM = 0.06, PROVINCE_RAMP = 0.34;
/** Verstärkung der Tönung (die Dunkelheit im Untergrund schluckt viel) */
export const PROVINCE_GAIN = 2.1;
/** Teilpunkte je Block in der Provinz-Karte (4 = alle 4 Pixel ein Wert, dazwischen weich gerechnet) */
export const PROV_RES = 4;

/**
 * Stärke (0 … 1) der Provinz-Art k an Spalte X (relativ zur Feld-Mitte) und globaler Reihe Y (auch mit
 * Nachkommastellen). Jede Art hat ihr eigenes Rauschen; wo zwei sich überlappen, mischen sich die Farben weich.
 * Flecken sind breiter als hoch (wie Gesteinskörper in Schichten). Rein, damit testbar.
 */
export function faciesStrength(X: number, Y: number, k: number): number {
  const n = softNoise(X + k * 211, Y * 1.7, PROVINCE_SEED + k * 97, 8);
  const u = (n - PROVINCE_FROM) / PROVINCE_RAMP;
  return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
}

/** 4×4-Bayer-Raster (0…15): Pixel ist bedeckt, wenn BAYER < Schwelle. Weltfest, weil ein Block 16 px breit ist. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function hash3(a: number, b: number, c: number): number {
  let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Eine Ader (Quarzgang) als Pixel-Linie in Feld-Pixeln. */
export interface Vein { pts: number[] }
/**
 * Adern eines Feldes: 2–6 dünne Gänge, leicht gewellt, in der Kluft-Richtung ± etwas. Liefert je Zelle die Pixel
 * (lokal 0…15, als y*16+x), damit das Zeichnen billig bleibt.
 */
export function veinPixels(seed: number, cols: number, rows: number, dir: number): Map<number, number[]> {
  const r = seeded(seed + 303), W = cols * BLK, H = rows * BLK;
  const out = new Map<number, number[]>();
  const put = (px: number, py: number) => {
    if (px < 0 || py < 0 || px >= W || py >= H) return;
    const cx = (px / BLK) | 0, cy = (py / BLK) | 0, ci = cy * cols + cx;
    let a = out.get(ci);
    if (!a) out.set(ci, (a = []));
    const k = (py - cy * BLK) * BLK + (px - cx * BLK);
    if (a[a.length - 1] !== k) a.push(k);
  };
  /**
   * Runde 25 (Gesamtbild): Adern laufen wie Risse – die Richtung wandert langsam (statt gerader Linie über
   * 300 px, die im Dunkeln wie ein Zeichenfehler aussah), sie sind kürzer, haben Lücken und laufen an den Enden aus.
   */
  const walk = (x: number, y: number, ang: number, len: number, depth: number) => {
    let turn = 0, gapLeft = 0;
    for (let s = 0; s < len; s += 0.7) {
      turn += (r() - 0.5) * 0.09;
      turn *= 0.94;
      ang += turn;
      x += Math.cos(ang) * 0.7; y += Math.sin(ang) * 0.7;
      if (gapLeft > 0) { gapLeft -= 0.7; continue; }
      if (r() < 0.012) { gapLeft = 2 + r() * 5; continue; }
      // an den Enden ausdünnen
      const edge = Math.min(s, len - s) / Math.min(14, len / 3);
      if (edge < 1 && r() > edge) continue;
      put(Math.round(x), Math.round(y));
      if (depth === 0 && r() < 0.004) walk(x, y, ang + (r() < 0.5 ? 0.8 : -0.8), len * 0.3, 1);
    }
  };
  const n = 2 + Math.floor(r() * 3) + Math.floor((cols * rows) / 500);
  for (let v = 0; v < n; v++) walk(r() * W, r() * H, dir * 0.5 + (r() - 0.5) * 1.4, 40 + r() * 110, 0);
  return out;
}

/** Farbe der Adern je Gestein. */
export function veinColor(rock: string): string {
  if (rock === 'obsidian') return 'rgba(196,160,255,0.42)';
  if (rock === 'magma') return 'rgba(255,150,70,0.34)';
  if (rock.startsWith('deep_')) return 'rgba(220,200,255,0.32)';
  if (rock === 'dirt') return 'rgba(220,196,150,0.32)';
  if (rock === 'loam') return 'rgba(236,214,170,0.38)';
  return 'rgba(240,236,222,0.42)';
}

/** Kleiner Einschluss je Gestein (oder keiner): wenige Pixel, fest per Hash. */
export type Inclusion = 'kiesel' | 'fossil' | 'kristall' | 'glutkorn' | 'wurzel' | 'stern';
export function inclusionAt(rock: string, h: number): Inclusion | null {
  if (h % 100 >= 4) return null;
  const v = (h >>> 8) % 3;
  switch (rock) {
    case 'dirt': return v === 0 ? 'wurzel' : 'kiesel';
    case 'loam': return v === 0 ? 'fossil' : 'kiesel';
    case 'stone': return v === 2 ? 'kiesel' : 'fossil';
    case 'hardstone': return v === 0 ? 'fossil' : 'kristall';
    case 'obsidian': return 'kristall';
    case 'magma': return 'glutkorn';
    default: return rock.startsWith('deep_') ? (v === 0 ? 'stern' : 'glutkorn') : null;
  }
}

type Ctx = CanvasRenderingContext2D;

/** Zeichnet Provinzen, Mischkanten, Adern und Einschlüsse über gewöhnliche Gesteins-Blöcke. */
export class RockVariety {
  on = ROCK_VARIETY_DEFAULT;
  private tiles = new Map<string, HTMLCanvasElement>();
  private base = new Map<string, string>();
  private veinKey = '';
  private veins = new Map<number, number[]>();

  /** Textur einer Provinz (16×16, nur die Textur-Pixel), Variante v = Textur-Lage. */
  private tile(fc: Facies, v: number): HTMLCanvasElement | null {
    const key = `${fc.id}|${fc.col}|${v}`;
    let c = this.tiles.get(key);
    if (c) return c;
    if (typeof document === 'undefined') return null;
    c = document.createElement('canvas');
    c.width = c.height = BLK;
    const x = c.getContext('2d')!;
    const [sr, sg, sb] = fc.spk;
    x.fillStyle = `rgba(${sr},${sg},${sb},${Math.min(0.85, fc.sa * 1.4)})`;
    const put = (px: number, py: number) => { if (px >= 0 && py >= 0 && px < BLK && py < BLK) x.fillRect(px, py, 1, 1); };
    const h = (k: number) => hash3(v * 977 + k, fc.id.length * 31, fc.col[0]);
    switch (fc.pat) {
      case 'dots': for (let k = 0; k < 5; k++) { const q = h(k); put(q % 16, (q >>> 4) % 16); } break;
      case 'grain': for (let k = 0; k < 12; k++) { const q = h(k); put(q % 16, (q >>> 4) % 16); } break;
      case 'blotch': for (let k = 0; k < 3; k++) { const q = h(k), bx = q % 14, by = (q >>> 4) % 14; put(bx, by); put(bx + 1, by); put(bx, by + 1); if (q & 512) put(bx + 1, by + 1); } break;
      case 'lines': {
        // durchgehende Linien in festen Reihen (v = Reihe im Feld mod 4), damit Nachbarblöcke zusammenpassen
        const rowsAt = [(v * 5 + 3) % 16, (v * 5 + 11) % 16];
        for (const ly of rowsAt) for (let px = 0; px < BLK; px++) if ((hash3(px, ly, v) & 7) !== 0) put(px, ly + ((px + v * 3) % 9 === 0 ? 1 : 0));
        break;
      }
      case 'cracks': for (let k = 0; k < 2; k++) {
        const q = h(k);
        let cx = q % 16, cy = (q >>> 4) % 16;
        const sx = q & 256 ? 1 : -1;
        for (let s = 0; s < 5; s++) { put(cx, cy); cx += (hash3(q, s, 1) & 1) ? sx : 0; cy += 1; }
      } break;
    }
    this.tiles.set(key, c);
    return c;
  }

  /** Grundfarbe eines Gesteins (häufigste Farbe im Bild, einmal ausgelesen). */
  baseColor(rock: string): string {
    const hit = this.base.get(rock);
    if (hit) return hit;
    let col = FALLBACK[rock] ?? (rock.startsWith('deep_') ? '#2a1a30' : '#3a3046');
    const sh = sheets.block;
    const a = sh?.animations[rock];
    if (sh && a && typeof document !== 'undefined') {
      try {
        const fr = a.frames[0];
        const c = document.createElement('canvas');
        c.width = sh.frameW; c.height = sh.frameH;
        const x = c.getContext('2d', { willReadFrequently: true })!;
        x.drawImage(sh.img as CanvasImageSource, fr * sh.frameW, 0, sh.frameW, sh.frameH, 0, 0, sh.frameW, sh.frameH);
        const d = x.getImageData(2, 2, sh.frameW - 4, sh.frameH - 4).data;
        const cnt = new Map<number, number>();
        let best = 0, bc = -1;
        for (let p = 0; p < d.length; p += 4) {
          if (d[p + 3] < 200) continue;
          const k = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
          const n = (cnt.get(k) ?? 0) + 1;
          cnt.set(k, n);
          if (n > best) { best = n; bc = k; }
        }
        if (bc >= 0) col = `rgb(${bc >> 16},${(bc >> 8) & 255},${bc & 255})`;
      } catch { /* Bild noch nicht bereit: Rückfall-Farbe */ }
      this.base.set(rock, col);
    }
    return col;
  }

  /**
   * Alles für einen Block. nb(dx, dy) = gezeigtes Gestein der Nachbarzelle (oder null außerhalb).
   * ore = Erz-Block (keine Ader/Einschluss). 'ore' = das Erz-Bild liegt schon darunter: keine Provinz-Tönung
   * (0.10.92, Wunsch der Person: sonst liegt ein farbiger Film auf dem Erz), 'host' = nur das Gestein unter einem
   * Erz-Brocken, der danach darüber gemalt wird (volle Tönung wie der Fels daneben). X/Y = Spalte relativ zur Mitte / globale Reihe,
   * cx/cy = Zelle im Feld.
   */
  paint(ctx: Ctx, L: number, T: number, rock: string, X: number, Y: number, ore: boolean | 'ore' | 'host',
    nb: (dx: number, dy: number) => string | null, cx: number, cy: number, cols: number, seedH: number,
    mix?: WavyMix) {
    if (!this.on) return;
    // Runde 22: gewellte Grenze, das Nachbar-Gestein (mit seinem echten Bild) greift herein, Ecken gerundet
    if (mix) this.wavyMix(ctx, L, T, X, Y, mix);
    // 1) Mischkante: Pixel der Nachbar-Art greifen herein (beide Seiten tun das, so verzahnen sie sich)
    else for (let d = 0; d < 4; d++) {
      const dx = d === 0 ? -1 : d === 1 ? 1 : 0, dy = d === 2 ? -1 : d === 3 ? 1 : 0;
      const o = nb(dx, dy);
      if (!o || o === rock) continue;
      ctx.fillStyle = this.baseColor(o);
      ctx.beginPath();
      for (let k = 0; k < BLK; k++) {
        const jag = hash3(X * 16 + k, Y * 16 + d, 7) % 3; // ausgefranst
        for (let s = 0; s < 4; s++) {
          const thr = MIX_THR[s] + (jag - 1) * 2;
          const px = dx < 0 ? s : dx > 0 ? BLK - 1 - s : k, py = dy < 0 ? s : dy > 0 ? BLK - 1 - s : k;
          if (BAYER[(py & 3) * 4 + (px & 3)] < thr) ctx.rect(L + px, T + py, 1, 1);
        }
      }
      ctx.globalAlpha = 0.8;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 2) Provinz: weiche Farbe aus der Provinz-Karte, Textur der stärksten Art
    const pc = ore === 'ore' ? null : this.prov;
    const half = ore === true;
    if (pc) {
      // samt Nachbar-Reihen: beim weichen Vergrößern zählt der Rand der Nachbar-Reihe ein wenig mit
      for (let y = cy - 1; y <= cy + 1; y++) if (this.provRow[y] === 0) this.fillProv(y);
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      if (half) ctx.globalAlpha = 0.5;
      ctx.drawImage(pc, cx * PROV_RES, cy * PROV_RES, PROV_RES, PROV_RES, L, T, BLK, BLK);
      ctx.imageSmoothingEnabled = sm;
      const i = cy * cols + cx, u = this.domU[i];
      if (u > 0.3) {
        const fc = faciesList(rock)[this.domK[i]];
        const tl = fc && this.tile(fc, fc.pat === 'lines' ? ((Y % 4) + 4) % 4 : seedH & 3);
        if (tl) { ctx.globalAlpha = Math.min(1, u * 1.1) * (half ? 0.5 : 1); ctx.drawImage(tl, L, T); }
      }
      ctx.globalAlpha = 1;
    }
    if (ore) return;
    // 3) Adern
    const pts = this.veins.get(cy * cols + cx);
    if (pts) {
      ctx.fillStyle = veinColor(rock);
      ctx.beginPath();
      for (const p of pts) ctx.rect(L + (p & 15), T + (p >> 4), 1, 1);
      ctx.fill();
    }
    // 4) Einschluss
    const inc = inclusionAt(rock, hash3(X, Y, 911));
    if (inc) drawInclusion(ctx, inc, L + 4 + (seedH % 7), T + 4 + ((seedH >>> 3) % 7), (seedH >>> 6) & 1);
  }

  /** Runde 22: Pixel dieses Blocks, die jenseits der gewellten Grenze liegen, zeigen das Bild der Nachbar-Zelle. */
  private wavyMix(ctx: Ctx, L: number, T: number, X: number, Y: number, mix: WavyMix) {
    const nb = mix.nb, rock = mix.self, drawNb = mix.draw;
    const l = nb(-1, 0), r = nb(1, 0), u = nb(0, -1), d = nb(0, 1);
    const ol = !!l && l !== rock, or = !!r && r !== rock, ou = !!u && u !== rock, od = !!d && d !== rock;
    if (!ol && !or && !ou && !od) return;
    const own = mixOwners(X, Y, ol, or, ou, od); // 0 = eigenes Gestein, sonst Nachbar (1 links, 2 rechts, 3 oben, 4 unten)
    const dirs: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    const side = [false, ol, or, ou, od];
    for (let k = 1; k <= 4; k++) {
      if (!side[k]) continue;
      let any = false;
      ctx.save();
      ctx.beginPath();
      for (let py = 0; py < BLK; py++) {
        let x0 = -1;
        for (let px = 0; px <= BLK; px++) {
          const on = px < BLK && own[py * BLK + px] === k;
          if (on && x0 < 0) x0 = px;
          if (!on && x0 >= 0) { ctx.rect(L + x0, T + py, px - x0, 1); x0 = -1; any = true; }
        }
      }
      if (any) { ctx.clip(); drawNb(ctx, dirs[k][0], dirs[k][1]); }
      ctx.restore();
    }
  }

  /** Provinz-Farbe an einem Punkt (r, g, b, Deckkraft) oder null; für die Felskulisse (Farbe passend zu den Blöcken). */
  tintAt(rock: string, X: number, Y: number): [number, number, number, number] | null { return this.on ? this.mixAt(rock, X, Y) : null; }

  /** Provinz-Farbe (Mischung aller Arten) an einem Punkt, oder null. */
  private mixAt(rock: string, X: number, Y: number): [number, number, number, number] | null { return this.mixOf(faciesList(rock), X, Y); }
  private mixOf(list: Facies[], X: number, Y: number): [number, number, number, number] | null {
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < list.length; k++) {
      const u = faciesStrength(X, Y, k);
      if (!u) continue;
      const fc = list[k], al = Math.min(0.7, fc.a * PROVINCE_GAIN * u);
      // „über“ mischen (vormultipliziert)
      r = fc.col[0] * al + r * (1 - al); g = fc.col[1] * al + g * (1 - al); b = fc.col[2] * al + b * (1 - al); a = al + a * (1 - al);
    }
    return a > 0.01 ? [r / a, g / a, b / a, a] : null;
  }

  /** Provinz-Farbe für einen ganzen Block (Gestein neben dem Feld): ein Rechteck in der Farbe der Block-Mitte. */
  province(ctx: Ctx, L: number, T: number, rock: string, X: number, Y: number) {
    if (!this.on) return;
    const m = this.mixAt(rock, X, Y);
    if (!m) return;
    ctx.fillStyle = `rgba(${m[0] | 0},${m[1] | 0},${m[2] | 0},${m[3].toFixed(3)})`;
    ctx.fillRect(L, T, BLK, BLK);
  }

  private prov: HTMLCanvasElement | null = null;
  private domK = new Uint8Array(0);
  private domU = new Float32Array(0);
  /**
   * Adern und Provinz-Karte für das aktuelle Feld vorbereiten (nur neu, wenn sich Feld/Größe ändert).
   * X0 = Spalte 0 relativ zur Mitte, Y0 = globale Reihe von Reihe 0, rockAt(x, y) = gezeigtes Gestein.
   */
  prepare(key: string, seed: number, cols: number, rows: number, dir: number, X0: number, Y0: number, rockAt: (x: number, y: number) => string) {
    if (key === this.veinKey) return;
    this.veinKey = key;
    this.veins = this.on ? veinPixels(seed, cols, rows, dir) : new Map();
    this.prov = null;
    if (!this.on || typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = cols * PROV_RES; c.height = rows * PROV_RES;
    this.domK = new Uint8Array(cols * rows);
    this.domU = new Float32Array(cols * rows);
    this.provRow = new Uint8Array(rows);
    this.provSrc = { cols, X0, Y0, rockAt };
    this.prov = c;
  }
  private provRow = new Uint8Array(0);
  private provSrc: { cols: number; X0: number; Y0: number; rockAt: (x: number, y: number) => string } | null = null;
  /** Runde 47 (Leistung): eine Reihe der Provinz-Karte erst rechnen, wenn dort der erste Block gemalt wird. */
  private fillProv(cy: number) {
    const src = this.provSrc, x = this.prov?.getContext('2d');
    if (!src || !x || cy < 0 || cy >= this.provRow.length) return;
    this.provRow[cy] = 1;
    const { cols, X0, Y0, rockAt } = src, R = PROV_RES, W = cols * R;
    const img = x.createImageData(W, R), d = img.data;
    for (let cx = 0; cx < cols; cx++) {
      const list = faciesList(rockAt(cx, cy)), n = list.length;
      for (let qy = 0; qy < R; qy++) for (let qx = 0; qx < R; qx++) {
        const px = cx * R + qx, py = cy * R + qy;
        const m = this.mixOf(list, X0 + (px + 0.5) / R - 0.5, Y0 + (py + 0.5) / R - 0.5);
        if (!m) continue;
        const o = (qy * W + px) * 4;
        d[o] = m[0]; d[o + 1] = m[1]; d[o + 2] = m[2]; d[o + 3] = Math.round(m[3] * 255);
      }
      let bu = 0, bk = 0;
      for (let k = 0; k < n; k++) { const u = faciesStrength(X0 + cx, Y0 + cy, k); if (u > bu) { bu = u; bk = k; } }
      this.domK[cy * cols + cx] = bk; this.domU[cy * cols + cx] = bu;
    }
    x.putImageData(img, 0, cy * R);
  }
  /** Zum Umschalten: alles beim nächsten Bild neu. */
  reset() { this.veinKey = ''; }
}

/** Runde 22: gewellte Mischgrenze. self/nb = sichtbares Material der Zelle bzw. Nachbarn (null = kein Block),
 *  draw = Bild der Nachbar-Zelle an ihrer eigenen Stelle malen. */
export interface WavyMix { self: string; nb: (dx: number, dy: number) => string | null; draw: (ctx: Ctx, dx: number, dy: number) => void }

/** Runde 22: wie weit die Grenze zwischen zwei Gesteinsarten höchstens von der Zellkante abweicht (px). */
export const MIX_AMP = 5;
/** Runde 22: Radius, mit dem vorstehende Ecken einer Gesteinsart abgerundet werden (px). */
export const MIX_ROUND = 5;
/**
 * Verschiebung der Grenze auf der Kante `line` (senkrecht: Spalte links davon, waagerecht: Reihe darüber) an der
 * Stelle `pos` (Welt-Pixel entlang der Kante). Positiv = in die Zelle rechts/unten hinein. Weich, -MIX_AMP…MIX_AMP.
 */
export function edgeShift(line: number, pos: number, vert: boolean): number {
  const P = 6, a = Math.floor(pos / P), u = (pos - a * P) / P, s = u * u * (3 - 2 * u);
  const n = (k: number) => (hash3(line, k, vert ? 17 : 29) % 1001) / 500 - 1;
  return Math.round((n(a) * (1 - s) + n(a + 1) * s) * MIX_AMP);
}
/**
 * Wem gehört Pixel (px, py) der Zelle (X, Y): 0 = ihr selbst, 1–4 = Nachbar links/rechts/oben/unten
 * (nur wo der Nachbar ein anderes Gestein ist: ol/or/ou/od). Beide Zellen einer Kante rechnen dieselbe Grenze.
 */
export function mixOwner(px: number, py: number, X: number, Y: number, ol: boolean, or: boolean, ou: boolean, od: boolean): number {
  const wl = ol ? edgeShift(X - 1, Y * BLK + py, true) : -99;
  const wr = or ? edgeShift(X, Y * BLK + py, true) : 99;
  const wu = ou ? edgeShift(Y - 1, X * BLK + px, false) : -99;
  const wd = od ? edgeShift(Y, X * BLK + px, false) : 99;
  return ownerAt(px, py, wl, wr, wu, wd, ol, or, ou, od);
}
const ownCache = new Map<string, Int8Array>();
/** Alle 16×16 Besitzer einer Zelle auf einmal (zwischengespeichert, Grenzen je Zeile/Spalte nur einmal gerechnet). */
export function mixOwners(X: number, Y: number, ol: boolean, or: boolean, ou: boolean, od: boolean): Int8Array {
  const key = `${X},${Y},${+ol}${+or}${+ou}${+od}`;
  let own = ownCache.get(key);
  if (own) return own;
  if (ownCache.size > 20000) ownCache.clear();
  own = new Int8Array(BLK * BLK);
  const wl: number[] = [], wr: number[] = [], wu: number[] = [], wd: number[] = [];
  for (let k = 0; k < BLK; k++) {
    wl.push(ol ? edgeShift(X - 1, Y * BLK + k, true) : -99);
    wr.push(or ? edgeShift(X, Y * BLK + k, true) : 99);
    wu.push(ou ? edgeShift(Y - 1, X * BLK + k, false) : -99);
    wd.push(od ? edgeShift(Y, X * BLK + k, false) : 99);
  }
  for (let py = 0; py < BLK; py++) for (let px = 0; px < BLK; px++)
    own[py * BLK + px] = ownerAt(px, py, wl[py], wr[py], wu[px], wd[px], ol, or, ou, od);
  ownCache.set(key, own);
  return own;
}
function ownerAt(px: number, py: number, wl: number, wr: number, wu: number, wd: number, ol: boolean, or: boolean, ou: boolean, od: boolean): number {
  const a = px - wl, b = BLK - 1 + wr - px, c = py - wu, e = BLK - 1 + wd - py; // Abstand bis zur Grenze (≥ 0 = eigen)
  if (a < 0) return 1;
  if (b < 0) return 2;
  if (c < 0) return 3;
  if (e < 0) return 4;
  // vorstehende Ecken abrunden
  const R = MIX_ROUND;
  const corner = (p: number, q: number) => p < R && q < R && (R - p) * (R - p) + (R - q) * (R - q) > R * R;
  if (ol && ou && corner(a, c)) return a < c ? 1 : 3;
  if (or && ou && corner(b, c)) return b < c ? 2 : 3;
  if (ol && od && corner(a, e)) return a < e ? 1 : 4;
  if (or && od && corner(b, e)) return b < e ? 2 : 4;
  return 0;
}

/** Dither-Schwellen der Mischkante je Abstand zur Kante (0…3 px). */
const MIX_THR = [9, 6, 3, 1];

const FALLBACK: Record<string, string> = {
  dirt: '#4a3226', loam: '#6a4a34', stone: '#4a4458', hardstone: '#3a3448', obsidian: '#1e1430', magma: '#3a1418',
};

function drawInclusion(ctx: Ctx, k: Inclusion, x: number, y: number, flip: number) {
  const px = (dx: number, dy: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + (flip ? 4 - dx : dx), y + dy, 1, 1); };
  switch (k) {
    case 'kiesel':
      for (const [a, b] of [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2]]) px(a, b, 'rgba(150,140,150,0.55)');
      px(1, 0, 'rgba(230,220,230,0.5)'); px(2, 2, 'rgba(20,12,28,0.45)'); break;
    case 'fossil': // kleine Schnecke
      for (const [a, b] of [[1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [1, 3], [0, 2], [0, 1], [2, 1], [1, 2]]) px(a, b, 'rgba(236,222,196,0.42)');
      px(2, 2, 'rgba(30,20,30,0.4)'); break;
    case 'kristall':
      for (const [a, b] of [[2, 0], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) px(a, b, 'rgba(190,170,255,0.5)');
      px(2, 1, 'rgba(255,255,255,0.6)'); break;
    case 'glutkorn':
      px(1, 1, 'rgba(255,150,60,0.6)'); px(2, 1, 'rgba(255,110,40,0.45)'); px(1, 2, 'rgba(200,70,30,0.45)'); break;
    case 'stern':
      px(2, 1, 'rgba(255,255,255,0.6)'); px(1, 2, 'rgba(200,200,255,0.4)'); px(3, 2, 'rgba(200,200,255,0.4)'); px(2, 3, 'rgba(200,200,255,0.4)'); px(2, 2, 'rgba(240,240,255,0.55)'); break;
    case 'wurzel':
      for (const [a, b] of [[0, 0], [1, 1], [1, 2], [2, 3], [3, 3], [4, 4]]) px(a, b, 'rgba(120,80,50,0.6)');
      px(2, 2, 'rgba(120,80,50,0.4)'); break;
  }
}
