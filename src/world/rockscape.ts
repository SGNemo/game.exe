/**
 * Runde 20 „Unzerstörbaren Fels als Kulisse“ (nur Optik, Wunsch der Person): der feste Fels (Felsinseln, -bänder,
 * Areal-Linien und -Wände) ist kein Kachel-Muster mehr, sondern gewachsener Stein mit Charakter:
 * - eigene Textur je Gestein/Höhle: Brocken mit Fugen (Voronoi), Flechten, Kristallsplitter, Glutritzen,
 *   abgerundete, leicht ausgebrochene Kanten mit Licht oben und Schatten unten, innen dunkler (Masse),
 * - Mehrblock-Motive, fest per Ort (kontrollierte Randomness): schlafende Felsgesichter, Säulen, alte Mauern,
 *   eingemeißelte Treppen, Krümel-Türen mit warmem Fenster, Fossilien, Skelette, Wurzelwerk, Kristallbänke,
 *   Geoden, Krümel-Statuen in Nischen, Runenkreise, erkaltete Lava-Adern, Kerzen-Nischen,
 * - lebendige Kanten (live): Moos und Pilze oben, Ranken und Glühwurm-Fäden unten, Efeu seitlich,
 *   Schnecken, die langsam über den Fels kriechen, Spinnen am Faden; Licht nur sanft (kein Blinken).
 * Der Fels wird je Feld einmal in eine Leinwand gemalt (`Rockscape.sync`), nur die Kanten-Details laufen je Bild.
 * Kein rnd(), nichts in `update` → Bot und Balancing bleiben gleich. Vergleich mit altem Aussehen: `?kulisse=0`.
 */
import { runAll, runSlice, type Job } from './slicejob';
import type { Game } from './game';
import type { Field, Rock } from './field';
import { BLOCK } from './field';
import { glowMany } from './glow';
import { RectBatch } from './batch';
import { hasSheet } from '../assets';
import { decoAt, THEMES_ON } from './scenery';
import { campAt } from './cavelife';
import { restAt } from './ambience';
import { isScene, planTops, topLight, topSprite, TOP_H, type Top } from './rocktops';
import { MOTIF_ART, MOTIF_ART_LIGHT, MOTIF_ART_OFF } from './motifart';

// ---------------------------------------------------------------- rein: Zufall, Paletten, Motiv-Plan

/** Fester Hash zweier ganzer Zahlen → 0..1. */
export function hh2(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Weiches Wert-Rauschen (0..1). */
export function vnoise(x: number, y: number, s = 0): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hh2(x0, y0, s), b = hh2(x0 + 1, y0, s), c = hh2(x0, y0 + 1, s), d = hh2(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Stil des Felsens: Gestein + Höhle zusammen. */
export type FelsStil = 'erde' | 'lehm' | 'stein' | 'see' | 'kristall' | 'eis' | 'jade' | 'obsidian' | 'riss' | 'magma' | 'asche' | 'kern' | 'leere';

/** 6 Töne je Stil: Umriss, dunkel, mittel, hell, Licht, Akzent (Flechte/Kristall/Glut). */
export const FELS_PAL: Record<FelsStil, string[]> = {
  erde: ['#120c10', '#2a2026', '#3a2e32', '#4b3d3e', '#66544f', '#6f8a3e'],
  lehm: ['#140d0c', '#30221e', '#42302a', '#564036', '#735949', '#9a8a5a'],
  stein: ['#0e0e18', '#22263a', '#2f354e', '#404864', '#5d6786', '#8aa0b8'],
  see: ['#0a1216', '#1a2c34', '#243e48', '#32545c', '#4c767a', '#7af0d8'],
  kristall: ['#110c1e', '#261c40', '#342758', '#46366f', '#634f92', '#c39aff'],
  eis: ['#0c1424', '#1c2e4e', '#284066', '#385682', '#5a7aaa', '#8fd6f4'],
  jade: ['#0a1612', '#183028', '#224238', '#2e584a', '#467a64', '#7dffc0'],
  obsidian: ['#08060e', '#15101e', '#201a2c', '#2d243c', '#463a5c', '#b07aff'],
  riss: ['#0a0818', '#18143a', '#221c4e', '#2e2866', '#463e8c', '#e0d0ff'],
  magma: ['#120706', '#26110d', '#361913', '#4a2419', '#6a3422', '#ff8a3a'],
  asche: ['#100c0e', '#241e22', '#322a2e', '#433a3c', '#5e5254', '#ff9a5a'],
  kern: ['#14060a', '#2c0e16', '#3e1520', '#55202a', '#7a3038', '#ffb070'],
  leere: ['#0a0614', '#18102e', '#221842', '#2e2258', '#46367e', '#d8b8ff'],
};

/** Welcher Stil für Gestein + Höhlen-Id? Rein. */
export function felsStil(rock: Rock | string, cave: string): FelsStil {
  switch (cave) {
    case 'see': case 'koralle': return 'see';
    case 'eis': return 'eis';
    case 'jade': return 'jade';
    case 'riss': case 'geist': case 'stern': case 'jenseits': return 'riss';
    case 'asche': case 'schwefel': return 'asche';
    case 'kern': case 'urfeuer': case 'herz': return 'kern';
    case 'leere': return 'leere';
    case 'hardstone': return 'kristall';
  }
  switch (rock) {
    case 'grass': case 'dirt': return 'erde';
    case 'loam': return 'lehm';
    case 'stone': return 'stein';
    case 'hardstone': return 'kristall';
    case 'obsidian': return 'obsidian';
    case 'magma': return 'magma';
  }
  return rock.startsWith('deep_') ? 'kern' : 'stein';
}

export type MotifId = 'gesicht' | 'saeule' | 'mauer' | 'treppe' | 'tuer' | 'fossil' | 'skelett' | 'wurzel' | 'kristall'
  | 'geode' | 'statue' | 'runen' | 'lava' | 'nische' | 'muschel' | 'balken' | 'splitter' | 'spirale'
  | 'fisch' | 'kristall2' | 'runenband' | 'glut' | 'wurzelband' | 'kiesel' | 'fenster'
  | 'wandbild' | 'zahnrad' | 'schild' | 'regal' | 'nest' | 'ofen';

/** Größe in Zellen je Motiv. */
export const MOTIF_SIZE: Record<MotifId, [number, number]> = {
  gesicht: [3, 3], saeule: [2, 3], mauer: [3, 2], treppe: [3, 3], tuer: [2, 2], fossil: [2, 2], skelett: [3, 2],
  wurzel: [2, 3], kristall: [2, 2], geode: [2, 2], statue: [2, 3], runen: [2, 2], lava: [3, 2], nische: [1, 2],
  muschel: [1, 1], balken: [2, 1], splitter: [1, 1], spirale: [1, 1],
  wandbild: [3, 2], zahnrad: [2, 2], schild: [2, 1], regal: [2, 2], nest: [2, 1], ofen: [2, 2],
  fisch: [2, 1], kristall2: [2, 1], runenband: [2, 1], glut: [2, 1], wurzelband: [2, 1], kiesel: [1, 1], fenster: [1, 1],
};

/** Welche Motive je Stil, mit Gewicht. Große zuerst probiert, kleine füllen schmale Bänder. */
export const MOTIFS_BY_STIL: Record<FelsStil, [MotifId, number][]> = {
  erde: [['gesicht', 2], ['tuer', 3], ['wurzel', 3], ['statue', 1], ['wandbild', 2], ['regal', 2], ['ofen', 2], ['nische', 2], ['muschel', 1], ['balken', 2], ['wurzelband', 2], ['kiesel', 2], ['fenster', 2], ['schild', 2], ['nest', 2]],
  lehm: [['gesicht', 2], ['tuer', 2], ['fossil', 3], ['skelett', 3], ['mauer', 2], ['wandbild', 3], ['ofen', 2], ['regal', 1], ['nische', 2], ['muschel', 2], ['balken', 2], ['fisch', 2], ['kiesel', 2], ['fenster', 1], ['schild', 2], ['nest', 1]],
  stein: [['gesicht', 3], ['saeule', 3], ['mauer', 2], ['treppe', 3], ['tuer', 2], ['statue', 2], ['fossil', 1], ['wandbild', 2], ['zahnrad', 2], ['regal', 2], ['nische', 3], ['spirale', 1], ['fisch', 1], ['kiesel', 2], ['balken', 1], ['fenster', 1], ['schild', 2], ['nest', 1]],
  see: [['gesicht', 2], ['saeule', 2], ['treppe', 2], ['fossil', 3], ['kristall', 2], ['wandbild', 2], ['nische', 2], ['muschel', 2], ['fisch', 3], ['kiesel', 2], ['nest', 2]],
  kristall: [['kristall', 4], ['geode', 3], ['gesicht', 2], ['saeule', 2], ['statue', 1], ['zahnrad', 1], ['splitter', 2], ['kristall2', 3], ['nische', 1], ['kiesel', 1], ['schild', 1]],
  eis: [['kristall', 3], ['geode', 2], ['gesicht', 2], ['skelett', 2], ['wandbild', 1], ['splitter', 2], ['kristall2', 3], ['fisch', 2], ['nest', 1]],
  jade: [['kristall', 3], ['statue', 2], ['saeule', 2], ['geode', 2], ['wandbild', 2], ['splitter', 2], ['kristall2', 3], ['spirale', 1]],
  obsidian: [['runen', 3], ['saeule', 3], ['statue', 2], ['gesicht', 2], ['treppe', 2], ['zahnrad', 3], ['splitter', 2], ['runenband', 3], ['spirale', 1], ['kristall2', 2]],
  riss: [['runen', 3], ['kristall', 3], ['gesicht', 1], ['zahnrad', 1], ['wandbild', 1], ['splitter', 2], ['runenband', 3], ['kristall2', 3], ['spirale', 1]],
  magma: [['lava', 4], ['runen', 2], ['gesicht', 1], ['statue', 1], ['ofen', 2], ['zahnrad', 1], ['glut', 3], ['runenband', 1], ['splitter', 1], ['kiesel', 1], ['schild', 1]],
  asche: [['lava', 3], ['skelett', 2], ['saeule', 2], ['gesicht', 1], ['wandbild', 1], ['glut', 3], ['fisch', 1], ['kiesel', 2], ['schild', 1]],
  kern: [['lava', 3], ['runen', 3], ['kristall', 2], ['zahnrad', 1], ['glut', 3], ['runenband', 2], ['kristall2', 2]],
  leere: [['runen', 3], ['kristall', 3], ['statue', 1], ['wandbild', 1], ['runenband', 3], ['kristall2', 3], ['spirale', 1], ['splitter', 1]],
};

/** Anteil Bereiche ohne großes Motiv, Anteil Bereiche mit kleinem Motiv, Mindestabstand in Zellen. */
export const CALM_SHARE = 0.38, SMALL_SHARE = 0.25, GAP = 2;

export interface Motif { id: MotifId; x: number; y: number; w: number; h: number; stil: FelsStil; v: number }

/**
 * Motive in eine Fels-Maske setzen (rein, testbar). Rastert in 6×6-Zellen-Bereiche; je Bereich höchstens ein großes
 * und ein kleines Motiv, ein Teil der Bereiche bleibt leer (Ruhe). Jedes Motiv liegt ganz im Fels, keine Überlappung,
 * mindestens eine Zelle Abstand. `gx0/gy0` = globale Lage der Zelle (0,0), damit ein Feld immer gleich aussieht.
 */
export function planMotifs(mask: Uint8Array, cols: number, rows: number, gx0: number, gy0: number, seed: number,
  stilAt: (x: number, y: number) => FelsStil): Motif[] {
  const used = new Uint8Array(cols * rows);
  const out: Motif[] = [];
  const fits = (x: number, y: number, w: number, h: number, gap: number) => {
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!mask[yy * cols + xx]) return false;
    for (let yy = y - gap; yy < y + h + gap; yy++) for (let xx = x - gap; xx < x + w + gap; xx++) {
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
      if (used[yy * cols + xx]) return false;
    }
    return true;
  };
  // Runde 20b (Person: "weniger nebeneinander, wiederholt sich zu oft"): größere Bereiche, mehr Ruhe,
  // 2 Zellen Abstand zu jedem anderen Motiv und dasselbe Motiv nie zweimal in der Nähe
  const R = 8, NEAR = 16;
  const nearSame = (id: MotifId, x: number, y: number) => out.some(m => m.id === id && Math.abs(m.x - x) < NEAR && Math.abs(m.y - y) < NEAR);
  for (let ry = 0; ry < rows; ry += R) for (let rx = 0; rx < cols; rx += R) {
    const grx = Math.floor((gx0 + rx) / R), gry = Math.floor((gy0 + ry) / R);
    // Ruhe: gut ein Drittel der Bereiche ohne großes Motiv, kleine nur in einem Viertel (und nie neben einem großen)
    const calm = hh2(grx, gry, seed + 11) < CALM_SHARE;
    let gotBig = false;
    for (const big of [true, false]) {
      if (big && calm) continue;
      if (!big && (gotBig || hh2(grx, gry, seed + 29) >= SMALL_SHARE)) continue;
      // Kandidaten im Bereich in fester, gemischter Reihenfolge
      const cand: number[] = [];
      for (let y = ry; y < Math.min(rows, ry + R); y++) for (let x = rx; x < Math.min(cols, rx + R); x++) if (mask[y * cols + x]) cand.push(y * cols + x);
      if (!cand.length) break;
      cand.sort((a, b) => hh2(gx0 + (a % cols), gy0 + Math.floor(a / cols), seed + 3) - hh2(gx0 + (b % cols), gy0 + Math.floor(b / cols), seed + 3));
      const i0 = cand[0], stil = stilAt(i0 % cols, Math.floor(i0 / cols));
      const list = MOTIFS_BY_STIL[stil].filter(([id]) => (MOTIF_SIZE[id][0] * MOTIF_SIZE[id][1] > 2) === big && !nearSame(id, i0 % cols, Math.floor(i0 / cols)));
      if (!list.length) continue;
      let tot = 0;
      for (const [, wgt] of list) tot += wgt;
      let r = hh2(grx, gry, seed + 7 + (big ? 0 : 50)) * tot;
      let pick = list[0][0];
      for (const [id, wgt] of list) { r -= wgt; if (r < 0) { pick = id; break; } }
      // passt die Wahl nirgends, die anderen derselben Größe (größte zuerst, sonst gemischt)
      const rest = list.map(l => l[0]).filter(id => id !== pick).sort((p1, p2) => (MOTIF_SIZE[p2][0] * MOTIF_SIZE[p2][1] - MOTIF_SIZE[p1][0] * MOTIF_SIZE[p1][1])
        || (hh2(grx, gry, p1.length * 31 + p1.charCodeAt(1)) - hh2(grx, gry, p2.length * 31 + p2.charCodeAt(1))));
      let placed = false;
      for (const id of [pick, ...rest]) {
        const [w, h] = MOTIF_SIZE[id];
        for (const i of cand) {
          const x = i % cols, y = (i - x) / cols;
          if (stilAt(x, y) !== stil || !fits(x, y, w, h, GAP) || nearSame(id, x, y)) continue;
          for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) used[yy * cols + xx] = 1;
          out.push({ id, x, y, w, h, stil, v: Math.floor(hh2(gx0 + x, gy0 + y, seed + 19) * 1000) });
          placed = true;
          break;
        }
        if (placed) break;
      }
      if (big && placed) gotBig = true;
    }
  }
  return out;
}

// ---------------------------------------------------------------- Malen in die Leinwand

const hex = (c: string): number => {
  const n = parseInt(c.slice(1), 16);
  return 0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >>> 16) & 0xff); // ABGR (Little Endian)
};
const PAL_ABGR: Record<string, number[]> = {};
for (const [k, v] of Object.entries(FELS_PAL)) PAL_ABGR[k] = v.map(hex);
const mixAbgr = (a: number, b: number, t: number): number => {
  const r = (a & 0xff) + (((b & 0xff) - (a & 0xff)) * t), g = ((a >>> 8) & 0xff) + ((((b >>> 8) & 0xff) - ((a >>> 8) & 0xff)) * t);
  const bl = ((a >>> 16) & 0xff) + ((((b >>> 16) & 0xff) - ((a >>> 16) & 0xff)) * t);
  return (0xff000000 | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
};

/** Helligkeits-Leiter (× Grundfarbe): Umriss, dunkel, mittel, hell, Licht. Mittel ≈ Blöcke, etwas fester. */
const LADDER = [0.4, 0.78, 0.88, 0.97, 1.18];
/** Fuge zwischen Brocken (weicher als ein Umriss), Tönung durch die Stil-Palette, Saum-Breite zu Blöcken in Pixeln. */
const CRACK = 0.56, TINT = 0.24, SEAM = 3, WELT_TINT = 0.55;
/** Motive im Fels: so viel Stein scheint durch (dezent). */
const MOTIF_FADE = 0.45;
const VS = 6; // Brocken-Größe in Pixeln (früher 8)
/** Ergebnis von `vor` (geteilt, sofort auslesen): Abstand zum nächsten/zweitnächsten Brocken und dessen Nummer. */
let vorA = 0, vorB = 0, vorId = 0;
const vor = (gx: number, gy: number): void => {
  const cx = Math.floor(gx / VS), cy = Math.floor(gy / VS);
  let d1 = 1e9, d2 = 1e9, id = 0;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const X = cx + ox, Y = cy + oy;
    const fx = (X + 0.15 + hh2(X, Y, 1) * 0.7) * VS, fy = (Y + 0.15 + hh2(X, Y, 2) * 0.7) * VS * 0.8 + Y * VS * 0.2;
    const dx = gx - fx, dy = (gy - fy) * 1.35, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; id = X * 7919 + Y; } else if (d < d2) d2 = d;
  }
  vorA = d1; vorB = d2; vorId = id;
};
const crackAt = (gx: number, gy: number) => { vor(gx, gy); return vorB - vorA < 0.95; };
const lum = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;
const cl = (v: number) => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
const rgbAbgr = (r: number, g: number, b: number): number => (0xff000000 | (cl(b) << 16) | (cl(g) << 8) | cl(r)) >>> 0;
/** '#rrggbb' oder 'rgb(r,g,b)' → [r, g, b]. */
function parseCol(s: string): [number, number, number] {
  if (s[0] === '#') { const n = parseInt(s.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = s.match(/[\d.]+/g);
  return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : [58, 48, 70];
}

interface Light { x: number; y: number; rgb: string; r: number; a: number; warm: boolean; ph: number }

/** Pinsel für ein Motiv: zeichnet nur auf Fels-Pixel (nicht in ausgebrochene Kanten). */
class Brush {
  constructor(public px: Uint32Array, public alpha: Uint8Array, public W: number, public H: number, public ox: number, public oy: number, public pal: number[]) {}
  set(x: number, y: number, c: number) {
    const X = this.ox + x, Y = this.oy + y;
    if (X < 0 || Y < 0 || X >= this.W || Y >= this.H) return;
    const k = Y * this.W + X;
    if (this.alpha[k] !== 2) return; // nur Inneres
    this.px[k] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: number) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c); }
  /** Vertieft: dunkle Fläche, unten eine helle Kante (Licht fällt von oben in die Kerbe). */
  carve(x: number, y: number, w: number, h: number) {
    this.rect(x, y, w, h, this.pal[0]);
    this.rect(x, y, w, 1, mixAbgr(this.pal[0], this.pal[1], 0.4));
    this.rect(x, y + h, w, 1, this.pal[4]);
  }
  /** Erhaben: helle Fläche mit Schatten rechts/unten. */
  raise(x: number, y: number, w: number, h: number) {
    this.rect(x, y, w, h, this.pal[3]);
    this.rect(x, y, w, 1, this.pal[4]);
    this.rect(x + w, y + 1, 1, h, this.pal[0]);
    this.rect(x + 1, y + h, w, 1, this.pal[0]);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= n; s++) this.set(Math.round(x0 + (x1 - x0) * s / n), Math.round(y0 + (y1 - y0) * s / n), c);
  }
  disc(cx: number, cy: number, r: number, c: number) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) this.set(cx + x, cy + y, c);
  }
  ring(cx: number, cy: number, r: number, c: number) {
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (Math.abs(d - r) < 0.55) this.set(cx + x, cy + y, c);
    }
  }
}

const C = (s: string) => hex(s);
const WARM_IN = C('#ffcf7a'), WARM_HI = C('#fff0b8'), WOOD = C('#6e4230'), WOOD_D = C('#4a2c1e'), WOOD_L = C('#9a6440');
/** Tür-Farben (dunkel, mittel, hell): Holz, Rot, Grün, Blau, Ocker. */
const DOOR_COL = [['#4a2c1e', '#6e4230', '#9a6440'], ['#5a1e22', '#8a3034', '#b85a4a'], ['#1e3a24', '#2e5a36', '#4e8a50'], ['#1e2a4a', '#2e4070', '#4e66a0'], ['#5a4018', '#8a6a2a', '#b8924a']].map(a => a.map(c => hex(c)));
const BONE = C('#d8ccb0'), BONE_D = C('#9a8c74'), MOSS = C('#4f7a36'), MOSS_L = C('#7aa84a');

/** Ein Kristall-Prisma: Spitze oben, Umriss, linke Seite hell, rechte dunkel. */
function prism(b: Brush, bx: number, base: number, h: number, lean: number, acc: number, P: number[]) {
  const mid = mixAbgr(acc, P[2], 0.45), lit = mixAbgr(acc, 0xffffffff, 0.25), dark = mixAbgr(acc, P[1], 0.6), out = P[0];
  for (let y = 0; y < h; y++) {
    const X = bx + Math.round(lean * y / 4), Y = base - y;
    const tip = y >= h - 2;
    const w = tip ? 1 : 3;
    b.set(X - 1 - (tip ? 0 : 1), Y, out); b.set(X + w - (tip ? 0 : 1), Y, out);
    if (tip) { b.set(X, Y, y === h - 1 ? lit : mid); continue; }
    b.set(X - 1, Y, lit); b.set(X, Y, mid); b.set(X + 1, Y, dark);
  }
  b.set(bx + Math.round(lean * h / 4), base - h, out);
}

/** Runde 30: gemalte Motive an (`?motive=0` zeigt die alten Strich-Zeichnungen zum Vergleich). */
export const motifArt = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('motive') !== '0' };
/** Feste Farben der Motiv-Bilder (Zeichen → Farbe), siehe `motifart.ts`. */
const ART_FIX: Record<string, number> = Object.fromEntries(Object.entries({
  B: '#efe4c8', b: '#cbbb96', c: '#8f8066', W: '#a06a44', w: '#74482f', v: '#4a2c1e', Y: '#fff0b8', y: '#ffcf7a',
  G: '#86b452', g: '#507c36', h: '#365a2a', m: '#b4b8c4', M: '#5c6070', P: '#c87a48', p: '#a0563a', n: '#c89a4a', N: '#8a6430', u: '#ecc878', s: '#9a8a74',
}).map(([k, c]) => [k, hex(c)]));
/** Motive, die nie gespiegelt werden (Schrift, Licht von links oben). */
const NO_FLIP = new Set(['runenband', 'schild', 'gesicht', 'saeule', 'statue', 'nische', 'fenster', 'geode', 'runen', 'fossil', 'kiesel', 'zahnrad']);

/** Ein gemaltes Motiv-Bild (Runde 30) in den Bereich setzen: mittig, leicht versetzt, Variante und Spiegelung aus `v`. */
function paintArt(b: Brush, m: Motif, lights: Light[]): boolean {
  const vs = MOTIF_ART[m.id];
  if (!vs || !motifArt.on) return false;
  const P = b.pal, W = m.w * BLOCK, H = m.h * BLOCK, v = m.v;
  const n = (v >> 1) % vs.length, art = vs[n], aw = art[0].length, ah = art.length;
  const flip = !NO_FLIP.has(m.id) && v % 2 === 1;
  const jx = ((v >> 3) % 3) - 1, jy = ((v >> 5) % 3) - 1;
  const ox = Math.max(0, Math.min(W - aw, ((W - aw) >> 1) + jx)), oy = m.id === 'wurzel' ? 0 : Math.max(0, Math.min(H - ah, ((H - ah) >> 1) + jy));
  const col: Record<string, number> = {
    ...ART_FIX, O: P[0], 1: P[1], 2: P[2], 3: P[3], 4: P[4], a: P[5],
    A: mixAbgr(P[5], 0xffffffff, 0.45), q: mixAbgr(P[5], P[1], 0.5),
  };
  for (let y = 0; y < ah; y++) {
    const row = art[y];
    for (let x = 0; x < aw; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const c = col[ch];
      if (c !== undefined) b.set(ox + (flip ? aw - 1 - x : x), oy + y, c);
    }
  }
  const ls = MOTIF_ART_LIGHT[m.id], off = MOTIF_ART_OFF[m.id]?.[n] ?? [0, 0];
  const l = ls?.[Math.min(n, ls.length - 1)];
  if (l) {
    const lx = l[0] - off[0], ly = l[1] - off[1], warm = !!l[4];
    const rgb = warm ? '255,200,120' : m.stil === 'magma' || m.stil === 'asche' || m.stil === 'kern' ? '255,140,70' : '200,160,255';
    lights.push({ x: b.ox + ox + (flip ? aw - 1 - lx : lx), y: b.oy + oy + ly, rgb, r: l[2], a: l[3], warm, ph: (v % 628) / 100 });
  }
  return true;
}

/** Ein Motiv malen. Gibt Lichtpunkte (lokal in Pixeln des Motivs) zurück. */
function paintMotif(b: Brush, m: Motif, lights: Light[]) {
  if (paintArt(b, m, lights)) return;
  const P = b.pal, W = m.w * BLOCK, H = m.h * BLOCK, v = m.v;
  const acc = P[5];
  const L = (x: number, y: number, rgb: string, r: number, a: number, warm = false) => lights.push({ x: b.ox + x, y: b.oy + y, rgb, r, a, warm, ph: (v % 628) / 100 });
  switch (m.id) {
    case 'gesicht': {
      // schlafendes Felsgesicht: Brauen, geschlossene Augen, Nase, kleines Lächeln, Moos-Haar
      const cx = 24 + (v % 3) - 1;
      b.raise(cx - 15, 13, 10, 2); b.raise(cx + 5, 13, 10, 2); // Brauen
      const look = (v >> 3) % 3;
      if (look === 0) for (let k = 0; k < 7; k++) { const yy = 19 + (k === 0 || k === 6 ? 0 : 1); b.set(cx - 13 + k, yy, P[0]); b.set(cx + 7 + k, yy, P[0]); } // schläft
      else { b.carve(cx - 12, 18, 5, 3); b.carve(cx + 8, 18, 5, 3); if (look === 2) { b.set(cx - 10, 19, acc); b.set(cx + 10, 19, acc); } } // wach, manchmal mit Glimmer-Augen
      if ((v >> 5) % 3 === 0) { for (let k = -6; k <= 6; k++) b.set(cx + k, 30 - (Math.abs(k) < 2 ? 0 : 1) + (Math.abs(k) > 4 ? 1 : 0), P[0]); } // Schnurrbart
      b.raise(cx - 2, 18, 4, 9); // Nase
      b.set(cx - 3, 27, P[0]); b.set(cx + 3, 27, P[0]);
      for (let k = -5; k <= 5; k++) b.set(cx + k, 33 + (Math.abs(k) > 3 ? -1 : 0), P[0]); // Lächeln
      b.rect(cx - 4, 34, 9, 1, P[4]);
      // Wangen-Flechte
      b.set(cx - 12, 26, acc); b.set(cx - 11, 27, acc); b.set(cx + 11, 26, acc); b.set(cx + 12, 27, acc);
      if (v % 2) { for (let k = 0; k < 16; k++) b.set(cx - 8 + k, 6 + ((k * 7 + v) % 3), k % 3 ? MOSS : MOSS_L); }
      // Zzz als Kerbe (selten)
      if (v % 5 === 0) { b.line(cx + 16, 6, cx + 19, 6, P[0]); b.line(cx + 19, 6, cx + 16, 9, P[0]); b.line(cx + 16, 9, cx + 19, 9, P[0]); }
      break;
    }
    case 'saeule': {
      const x0 = 6, w = 20;
      b.raise(x0 - 2, 3, w + 4, 4); // Kapitell
      b.rect(x0 - 2, 7, w + 4, 1, P[0]);
      for (let y = 8; y < H - 7; y++) {
        b.rect(x0, y, w, 1, P[2]);
        for (let k = 2; k < w; k += 5) { b.set(x0 + k, y, P[1]); b.set(x0 + k + 1, y, P[3]); }
        b.set(x0, y, P[4]); b.set(x0 + w - 1, y, P[0]);
      }
      // Riss und abgebrochenes Stück
      const ry = 16 + (v % 14);
      b.line(x0 + 3, ry, x0 + 10, ry + 4, P[0]); b.line(x0 + 10, ry + 4, x0 + 15, ry + 2, P[0]);
      b.raise(x0 - 3, H - 7, w + 6, 4); // Sockel
      if (v % 3 === 0) for (let y = 10; y < H - 10; y += 3) b.set(x0 + w - 2 - (y % 6 ? 0 : 1), y, MOSS);
      break;
    }
    case 'mauer': {
      // alte Ziegelmauer, in den Fels eingewachsen, Ränder bröckeln
      const brick = mixAbgr(P[3], C('#a07060'), 0.35), brickL = mixAbgr(P[4], C('#c09070'), 0.35);
      for (let r = 0; r < 5; r++) {
        const y = 4 + r * 5, off = (r & 1) * 5;
        for (let x = 3 - off; x < W - 3; x += 10) {
          const crumb = hh2(x + v, r, 5) < 0.2 || (r === 0 && hh2(x, v, 9) < 0.5);
          if (crumb) continue;
          b.rect(Math.max(3, x), y, Math.min(9, W - 3 - Math.max(3, x)), 4, brick);
          b.rect(Math.max(3, x), y, Math.min(9, W - 3 - Math.max(3, x)), 1, brickL);
        }
      }
      // kleines Bogenfenster mit Gitter
      if (v % 2) { b.carve(W / 2 - 4, 10, 8, 10); b.rect(W / 2, 10, 1, 10, P[3]); b.rect(W / 2 - 4, 14, 8, 1, P[3]); }
      break;
    }
    case 'treppe': {
      // eingemeißelte Stufen von links unten nach rechts oben (oder gespiegelt)
      const flip = v % 2 === 1;
      for (let s = 0; s < 6; s++) {
        const x = 4 + s * 7, y = H - 8 - s * 6;
        const X = flip ? W - x - 9 : x;
        b.carve(X, y, 9, 5);
        b.rect(X, y + 5, 9, 1, P[4]);
      }
      // Geländer-Kerbe
      b.line(flip ? W - 6 : 6, H - 16, flip ? 8 : W - 8, 4, P[1]);
      break;
    }
    case 'tuer': {
      // kleine runde Krümel-Tür mit warmem Fenster und Lämpchen (cozy)
      const cx = 16 + (v % 3) - 1, by = 29;
      for (let y = 8; y <= by; y++) for (let x = -8; x <= 8; x++) {
        const top = y < 16 ? (x * x + (y - 16) * (y - 16) <= 64) : true;
        if (!top) continue;
        const edge = Math.abs(x) >= 7 || (y < 16 && x * x + (y - 16) * (y - 16) > 42);
        const dc = DOOR_COL[v % DOOR_COL.length];
        b.set(cx + x, y, edge ? P[0] : (x % 4 === 0 ? dc[0] : x % 4 === 1 ? dc[2] : dc[1]));
      }
      // Fenster rund
      b.disc(cx, 15, 2, WARM_IN); b.set(cx - 1, 14, WARM_HI); b.rect(cx - 2, 15, 5, 1, WOOD_D);
      b.set(cx + 4, 22, C('#e8c060')); // Knauf
      b.rect(cx - 10, by + 1, 21, 1, P[4]); // Schwelle
      // Lampe links
      b.rect(cx - 12, 12, 1, 3, P[0]); b.rect(cx - 13, 15, 3, 3, WARM_IN); b.set(cx - 12, 16, WARM_HI);
      L(cx, 15, '255,200,120', 14, 0.35, true);
      L(cx - 12, 16, '255,200,120', 10, 0.3, true);
      // Blumentopf rechts
      if (v % 2) { b.rect(cx + 10, 26, 4, 3, C('#a0503a')); b.set(cx + 11, 25, MOSS_L); b.set(cx + 12, 24, C('#ff8ab0')); }
      break;
    }
    case 'fossil': {
      // Ammonit-Spirale
      const cx = 16, cy = 16;
      for (let a = 0; a < 18; a += 0.12) {
        const r = 1.2 + a * 0.62;
        if (r > 12) break;
        b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), BONE);
        b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r) + 1, BONE_D);
      }
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) b.line(cx + Math.round(Math.cos(a) * 5), cy + Math.round(Math.sin(a) * 5), cx + Math.round(Math.cos(a) * 11), cy + Math.round(Math.sin(a) * 11), BONE_D);
      break;
    }
    case 'skelett': {
      // langer Fisch-/Echsen-Skelett-Abdruck
      const y = 16 + (v % 5) - 2;
      b.line(6, y, W - 12, y, BONE);
      for (let x = 10; x < W - 14; x += 3) { b.line(x, y - 5, x + 1, y, BONE_D); b.line(x, y + 5, x + 1, y + 1, BONE_D); }
      b.disc(W - 8, y, 4, BONE); b.set(W - 7, y - 1, P[0]); b.rect(W - 6, y + 2, 3, 1, P[0]);
      b.line(2, y - 4, 6, y, BONE_D); b.line(2, y + 4, 6, y, BONE_D);
      break;
    }
    case 'wurzel': {
      // dicke Wurzel windet sich durch den Fels
      let x = 10 + (v % 12);
      for (let y = 0; y < H; y++) {
        x += Math.round(Math.sin(y * 0.22 + v) * 0.9);
        x = Math.max(4, Math.min(W - 6, x));
        b.rect(x, y, 3, 1, WOOD); b.set(x, y, WOOD_L); b.set(x + 2, y, WOOD_D);
        if (y % 9 === 4) b.line(x + 3, y, x + 8, y + 4, WOOD_D);
        if (y % 11 === 7) b.line(x, y, x - 6, y + 3, WOOD_D);
      }
      break;
    }
    case 'kristall': {
      // Kristallbank: ein Nest aus Prismen mit Umriss, heller Licht- und dunkler Schattenseite
      const n = 3 + (v % 3);
      const base = 27;
      for (let k = 0; k < n; k++) {
        const bx = 6 + Math.round(k * 20 / Math.max(1, n - 1)) + ((v >> k) % 3) - 1;
        const h = 9 + ((v * (k + 3)) % 11) - (k === 0 || k === n - 1 ? 3 : 0);
        const lean = ((v >> (k + 2)) % 3) - 1;
        prism(b, bx, base, h, lean, acc, P);
      }
      // Fuß aus Gestein und kleine Splitter daneben
      for (let x = 3; x < 29; x++) { b.set(x, base + 1, P[0]); b.set(x, base + 2, P[1]); }
      prism(b, 3, base, 3, 0, acc, P); prism(b, 29, base, 4, 0, acc, P);
      L(16, 20, '200,170,255', 16, 0.26);
      break;
    }
    case 'geode': {
      const cx = 16, cy = 16;
      b.disc(cx, cy, 10, P[0]);
      b.ring(cx, cy, 10, P[4]);
      b.ring(cx, cy, 9, mixAbgr(P[3], acc, 0.3));
      for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const r0 = 8, r1 = 4 + ((Math.round(a * 10) + v) % 3);
        b.line(cx + Math.round(Math.cos(a) * r0), cy + Math.round(Math.sin(a) * r0), cx + Math.round(Math.cos(a) * r1), cy + Math.round(Math.sin(a) * r1), acc);
      }
      b.disc(cx, cy, 2, mixAbgr(acc, C('#ffffff'), 0.6));
      L(cx, cy, '190,160,255', 12, 0.25);
      break;
    }
    case 'statue': {
      // kleine Krümel-Statue in einer Nische (runder Körper, Hacke geschultert)
      const cx = 16;
      for (let y = 5; y < H - 4; y++) for (let x = -11; x <= 11; x++) {
        const arch = y < 16 ? x * x + (y - 16) * (y - 16) <= 121 : true;
        if (arch) b.set(cx + x, y, y < 7 ? P[0] : P[1]);
      }
      b.raise(cx - 9, H - 8, 18, 3); // Sockel
      b.disc(cx, 28, 7, P[3]); b.disc(cx - 1, 27, 5, P[4]); b.disc(cx, 29, 6, P[3]);
      b.set(cx - 3, 27, P[0]); b.set(cx + 2, 27, P[0]); // Augen
      b.rect(cx - 1, 31, 3, 1, P[1]);
      b.line(cx + 4, 20, cx + 9, 33, WOOD_D); b.rect(cx + 2, 19, 6, 2, P[4]); // Hacke
      b.rect(cx - 6, 35, 4, 2, P[3]); b.rect(cx + 2, 35, 4, 2, P[3]); // Füße
      if (v % 2) { b.set(cx - 9, H - 9, C('#ff8ab0')); b.set(cx - 8, H - 10, MOSS_L); b.set(cx + 8, H - 9, C('#ffd06a')); }
      if (v % 3 === 0) { b.rect(cx + 8, H - 12, 2, 3, C('#f0e0c0')); b.set(cx + 8, H - 13, WARM_HI); L(cx + 9, H - 13, '255,200,120', 9, 0.3, true); }
      break;
    }
    case 'runen': {
      const cx = 16, cy = 16;
      b.ring(cx, cy, 11, P[0]); b.ring(cx, cy, 10, acc);
      b.ring(cx, cy, 6, mixAbgr(acc, P[2], 0.4));
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + (v % 6) * 0.2, X = cx + Math.round(Math.cos(a) * 8), Y = cy + Math.round(Math.sin(a) * 8);
        b.set(X, Y, C('#ffffff')); b.set(X + 1, Y, acc); b.set(X, Y + 1, acc);
      }
      b.line(cx - 3, cy - 3, cx + 3, cy + 3, acc); b.line(cx + 3, cy - 3, cx - 3, cy + 3, acc);
      L(cx, cy, '200,150,255', 18, 0.28);
      break;
    }
    case 'lava': {
      // erkaltete Lava-Adern mit glühender Naht
      const glowC = acc, glowL = mixAbgr(acc, C('#fff0a0'), 0.5), crust = P[0];
      let y = 6 + (v % 8);
      for (let x = 2; x < W - 2; x++) {
        y += Math.round((hh2(x, v, 3) - 0.5) * 2.2);
        y = Math.max(4, Math.min(H - 6, y));
        b.set(x, y - 1, crust); b.set(x, y, glowC); b.set(x, y + 1, crust);
        if (x % 7 === 3) b.set(x, y, glowL);
        if (x % 13 === 5) b.line(x, y, x + 2, y + 5, glowC);
      }
      L(W / 2, H / 2, '255,140,70', 18, 0.32);
      break;
    }
    case 'nische': {
      // kleine Nische mit Kerze im Glas
      for (let y = 7; y < 26; y++) for (let x = -4; x <= 4; x++) {
        const arch = y < 11 ? x * x + (y - 11) * (y - 11) <= 16 : true;
        if (arch) b.set(8 + x, y, P[0]);
      }
      b.rect(4, 26, 9, 1, P[4]);
      b.rect(7, 21, 3, 5, C('#f0e0c0')); b.set(8, 20, WARM_IN); b.set(8, 19, WARM_HI);
      L(8, 20, '255,200,120', 11, 0.35, true);
      break;
    }
    case 'muschel': {
      // Jakobsmuschel-Abdruck: Fächer mit Rippen, Schloss unten
      const cx = 7 + (v % 3), by = 11;
      for (let y = 0; y < 7; y++) for (let x = -5; x <= 5; x++) {
        if ((x * x) / 30 + ((y - 1) * (y - 1)) / 42 > 1 || y > 6) continue;
        const rib = (x + 10) % 2 === 0;
        b.set(cx + x, by - 6 + y, y === 0 || Math.abs(x) === 5 ? BONE_D : rib ? BONE : mixAbgr(BONE, BONE_D, 0.5));
      }
      b.rect(cx - 2, by + 1, 5, 1, BONE_D); b.rect(cx - 1, by + 2, 3, 1, BONE_D);
      break;
    }
    case 'balken': {
      // alter Stützbalken, im Fels eingeklemmt
      const y = 5 + (v % 4);
      b.rect(1, y, W - 2, 5, WOOD); b.rect(1, y, W - 2, 1, WOOD_L); b.rect(1, y + 4, W - 2, 1, WOOD_D);
      for (let x = 4; x < W - 4; x += 9) b.set(x, y + 2, C('#c0c0c8'));
      b.line(W - 9, y, W - 4, y + 4, WOOD_D);
      break;
    }
    case 'splitter': {
      const x = 5 + (v % 5);
      prism(b, x, 13, 7 + (v % 3), (v % 3) - 1, acc, P);
      prism(b, x + 4, 13, 4, 1, acc, P);
      L(x + 2, 9, '200,170,255', 7, 0.18);
      break;
    }
    case 'fisch': {
      // kleiner Fisch-Abdruck
      const y = 8 + (v % 3) - 1, flip = v % 2 === 1, X = (x: number) => flip ? W - 1 - x : x;
      for (let x = 6; x < 24; x++) b.set(X(x), y, BONE);
      for (let x = 8; x < 22; x += 3) { b.set(X(x), y - 2, BONE_D); b.set(X(x + 1), y - 1, BONE_D); b.set(X(x), y + 2, BONE_D); b.set(X(x + 1), y + 1, BONE_D); }
      for (let k = -2; k <= 2; k++) b.set(X(24 + Math.abs(k)), y + k, BONE);
      b.set(X(25), y - 1, P[0]);
      b.line(X(3), y - 3, X(6), y, BONE_D); b.line(X(3), y + 3, X(6), y, BONE_D);
      break;
    }
    case 'kristall2': {
      for (let k = 0; k < 4; k++) prism(b, 5 + k * 7 + ((v >> k) % 2), 13, 4 + ((v * (k + 2)) % 6), ((v >> (k + 1)) % 3) - 1, acc, P);
      L(16, 9, '200,170,255', 10, 0.2);
      break;
    }
    case 'runenband': {
      // Reihe eingeritzter, leise glimmender Zeichen
      const y = 5 + (v % 3);
      b.rect(2, y - 2, W - 4, 1, P[0]); b.rect(2, y + 7, W - 4, 1, P[4]);
      for (let k = 0; k < 5; k++) {
        const x = 4 + k * 5, kind = (v + k * 7) % 4;
        if (kind === 0) { b.line(x, y, x, y + 5, acc); b.line(x, y, x + 2, y + 2, acc); }
        else if (kind === 1) { b.line(x, y + 5, x + 1, y, acc); b.line(x + 1, y, x + 2, y + 5, acc); b.set(x + 1, y + 3, acc); }
        else if (kind === 2) { b.ring(x + 1, y + 2, 2, acc); }
        else { b.line(x, y, x + 2, y + 5, acc); b.line(x + 2, y, x, y + 5, acc); }
      }
      L(W / 2, y + 2, '200,150,255', 12, 0.18);
      break;
    }
    case 'glut': {
      const glowC = acc, glowL = mixAbgr(acc, C('#fff0a0'), 0.5);
      let y = 6 + (v % 4);
      for (let x = 2; x < W - 2; x++) {
        y += Math.round((hh2(x, v, 4) - 0.5) * 1.8); y = Math.max(3, Math.min(12, y));
        b.set(x, y - 1, P[0]); b.set(x, y, x % 6 === 2 ? glowL : glowC);
      }
      L(W / 2, 8, '255,140,70', 10, 0.25);
      break;
    }
    case 'wurzelband': {
      let y = 7 + (v % 3);
      for (let x = 0; x < W; x++) {
        y += Math.round(Math.sin(x * 0.3 + v) * 0.6); y = Math.max(4, Math.min(11, y));
        b.set(x, y, WOOD); b.set(x, y - 1, WOOD_L); b.set(x, y + 1, WOOD_D);
        if (x % 8 === 3) b.line(x, y + 1, x + 2, y + 4, WOOD_D);
      }
      break;
    }
    case 'kiesel': {
      // eingebackene bunte Kiesel
      const cols3 = [C('#b08a6a'), C('#8aa0b0'), C('#c0a070'), mixAbgr(acc, P[3], 0.5)];
      for (let k = 0; k < 4; k++) {
        const x = 3 + ((v >> (k * 2)) % 9), y = 3 + ((v * (k + 1) >> 3) % 9), c = cols3[(v + k) % 4];
        b.rect(x, y, 3, 2, c); b.set(x, y, mixAbgr(c, 0xffffffff, 0.35)); b.set(x + 2, y + 1, P[0]);
      }
      break;
    }
    case 'fenster': {
      // winziges rundes Fenster: hier wohnt wohl jemand
      const cx = 8, cy = 7;
      b.disc(cx, cy, 4, WOOD_D);
      b.disc(cx, cy, 3, WARM_IN);
      b.rect(cx - 3, cy, 7, 1, WOOD_D); b.rect(cx, cy - 3, 1, 7, WOOD_D);
      b.set(cx - 2, cy - 2, WARM_HI);
      b.rect(cx - 4, cy + 5, 9, 1, P[4]);
      if (v % 2) { b.set(cx - 3, cy + 4, C('#ff8ab0')); b.set(cx + 3, cy + 4, MOSS_L); }
      L(cx, cy, '255,200,120', 9, 0.32, true);
      break;
    }
    case 'wandbild': {
      // Höhlenmalerei in Ocker: Krümel, Tiere, Sonne, Hände; je Ort eine andere Szene
      const oc = C('#c0703a'), ocL = C('#e0a060'), sc = v % 4;
      const kruemel = (x: number, y: number, arm: number) => {
        b.disc(x, y, 2, oc); b.set(x, y - 4, oc); b.line(x - 1, y + 3, x - 2, y + 6, oc); b.line(x + 1, y + 3, x + 2, y + 6, oc);
        b.line(x + 2, y, x + 4, y - arm, oc);
      };
      if (sc === 0) { // Jagd: drei Krümel und ein großes Tier
        kruemel(8, 16, 3); kruemel(15, 17, 1); kruemel(22, 15, 4);
        b.rect(30, 12, 10, 4, oc); b.line(40, 12, 43, 9, oc); b.set(43, 8, ocL); for (const lx of [31, 33, 37, 39]) b.line(lx, 16, lx, 20, oc);
        b.line(25, 11, 29, 13, ocL);
      } else if (sc === 1) { // Sonne über Bergen
        b.ring(24, 9, 4, ocL); for (let k = 0; k < 8; k++) { const a2 = k * Math.PI / 4; b.set(24 + Math.round(Math.cos(a2) * 6), 9 + Math.round(Math.sin(a2) * 6), ocL); }
        b.line(4, 24, 12, 16, oc); b.line(12, 16, 18, 22, oc); b.line(18, 22, 28, 14, oc); b.line(28, 14, 40, 24, oc);
      } else if (sc === 2) { // Hand-Abdrücke
        for (const [hx, hy] of [[10, 18], [22, 14], [34, 19]] as const) {
          b.rect(hx - 2, hy, 5, 5, hx === 22 ? ocL : oc);
          for (let k = 0; k < 4; k++) b.rect(hx - 2 + k + (k > 1 ? 1 : 0) - 1, hy - 4 + (k === 0 ? 1 : 0), 1, 4, hx === 22 ? ocL : oc);
          b.line(hx + 3, hy + 1, hx + 5, hy - 1, hx === 22 ? ocL : oc);
        }
      } else { // Krümel tanzen im Kreis um ein Feuer
        b.rect(22, 20, 4, 2, oc); b.set(23, 18, ocL); b.set(24, 17, ocL); b.set(24, 19, ocL);
        kruemel(12, 16, 4); kruemel(34, 16, 4); kruemel(18, 10, 2); kruemel(29, 10, 2);
      }
      break;
    }
    case 'zahnrad': {
      // altes Zahnrad im Fels, halb verrostet
      const cx = 16, cy = 16, met = mixAbgr(P[3], C('#b08a50'), 0.45), metL = mixAbgr(P[4], C('#e0c080'), 0.45), rust = C('#8a4a2a');
      for (let k = 0; k < 10; k++) {
        const a2 = k * Math.PI / 5 + (v % 5) * 0.1, X = cx + Math.round(Math.cos(a2) * 11), Y = cy + Math.round(Math.sin(a2) * 11);
        b.rect(X - 1, Y - 1, 3, 3, met);
      }
      b.disc(cx, cy, 9, met); b.ring(cx, cy, 9, P[0]); b.disc(cx, cy, 6, P[1]); b.disc(cx, cy, 2, metL);
      for (let k = 0; k < 4; k++) { const a2 = k * Math.PI / 2 + 0.4; b.line(cx, cy, cx + Math.round(Math.cos(a2) * 6), cy + Math.round(Math.sin(a2) * 6), met); }
      for (let k = 0; k < 6; k++) b.set(cx - 7 + ((v * (k + 3)) % 14), cy - 7 + ((v * (k + 5)) % 14), rust);
      if (v % 2) { b.set(cx + 6, cy - 8, metL); b.set(cx + 7, cy - 7, metL); }
      break;
    }
    case 'schild': {
      // altes Holzschild mit Zeichen (Pfeil nach unten, Herz, Krümel, Hacke)
      const y = 3;
      b.rect(4, y, 24, 8, WOOD); b.rect(4, y, 24, 1, WOOD_L); b.rect(4, y + 7, 24, 1, WOOD_D);
      b.set(5, y + 1, C('#c0c0c8')); b.set(26, y + 1, C('#c0c0c8'));
      const kind = v % 4, ink = C('#f0e0c0');
      if (kind === 0) { b.line(16, y + 2, 16, y + 5, ink); b.line(14, y + 4, 16, y + 6, ink); b.line(18, y + 4, 16, y + 6, ink); }
      else if (kind === 1) { b.rect(13, y + 3, 2, 2, C('#ff8ab0')); b.rect(16, y + 3, 2, 2, C('#ff8ab0')); b.rect(14, y + 5, 3, 1, C('#ff8ab0')); }
      else if (kind === 2) { b.disc(16, y + 4, 2, ink); b.set(15, y + 4, WOOD_D); b.set(17, y + 4, WOOD_D); }
      else { b.line(12, y + 2, 20, y + 2, ink); b.line(16, y + 2, 16, y + 6, ink); }
      b.line(8, y + 3, 10, y + 3, ink); b.line(22, y + 5, 24, y + 5, ink);
      break;
    }
    case 'regal': {
      // Nische mit Bücherregal, Glas und Kerze: hier liest abends ein Krümel
      for (let y = 4; y < 29; y++) for (let x = 3; x < 29; x++) b.set(x, y, y < 6 ? P[0] : P[1]);
      b.rect(3, 28, 26, 1, P[4]);
      for (const sy of [14, 27]) b.rect(4, sy, 24, 1, WOOD);
      const bookC = [C('#a04040'), C('#4060a0'), C('#40804a'), C('#c09040'), C('#805090')];
      for (const sy of [14, 27]) {
        let x = 5;
        for (let k = 0; x < 22 && k < 8; k++) {
          const bw = 2 + ((v + k + sy) % 2), bh = 5 + ((v * (k + 2) + sy) % 3), c2 = bookC[(v + k * 3 + sy) % bookC.length];
          if ((v + k) % 7 === 3) { x += 2; continue; }
          b.rect(x, sy - bh, bw, bh, c2); b.set(x, sy - bh, mixAbgr(c2, 0xffffffff, 0.35));
          x += bw + ((v + k) % 5 === 0 ? 1 : 0);
        }
      }
      b.rect(23, 23, 3, 4, C('#f0e0c0')); b.set(24, 22, WARM_IN); b.set(24, 21, WARM_HI);
      b.rect(22, 9, 4, 5, mixAbgr(C('#80c0d0'), P[2], 0.3)); b.rect(22, 9, 4, 1, WOOD_D);
      L(24, 22, '255,200,120', 12, 0.32, true);
      break;
    }
    case 'nest': {
      // Vogelnest auf einem Felsvorsprung, mit Eiern oder einem schlafenden Vögelchen
      const cx = 12 + (v % 8);
      b.rect(cx - 7, 11, 15, 2, P[4]);
      for (let x = -6; x <= 6; x++) { b.set(cx + x, 10, x % 2 ? WOOD_L : WOOD); b.set(cx + x, 9 - (Math.abs(x) > 4 ? 1 : 0), WOOD_D); }
      b.line(cx - 7, 8, cx - 4, 10, WOOD_L); b.line(cx + 7, 8, cx + 4, 10, WOOD_L);
      if (v % 2) { b.rect(cx - 3, 7, 2, 2, C('#e8f0f8')); b.rect(cx, 6, 2, 3, C('#c0e0f0')); b.rect(cx + 3, 7, 2, 2, C('#e8f0f8')); }
      else { b.disc(cx, 6, 2, C('#c08060')); b.set(cx + 2, 5, C('#e0a040')); b.set(cx - 1, 5, P[0]); b.rect(cx - 3, 6, 2, 1, C('#a06040')); }
      break;
    }
    case 'ofen': {
      // kleiner Steinofen mit Glut und Rauchabzug, warm
      const cx = 16;
      for (let y = 8; y < 28; y++) for (let x = -10; x <= 10; x++) {
        const dome = y < 16 ? x * x + (y - 16) * (y - 16) * 1.4 <= 100 : true;
        if (!dome) continue;
        const brick = ((x + 12 + ((y >> 2) & 1) * 3) % 6 === 0) || y % 4 === 0;
        b.set(cx + x, y, brick ? P[1] : mixAbgr(P[3], C('#a07060'), 0.3));
      }
      for (let y = 18; y < 27; y++) for (let x = -5; x <= 5; x++) if (y > 20 || x * x + (y - 21) * (y - 21) <= 25) b.set(cx + x, y, C('#1a0a06'));
      b.rect(cx - 3, 25, 7, 2, C('#ff8a3a')); b.set(cx - 1, 24, C('#ffd060')); b.set(cx + 1, 24, C('#ffb040'));
      b.rect(cx + 5, 3, 3, 6, P[1]); b.rect(cx + 5, 3, 3, 1, P[4]);
      b.rect(cx - 10, 27, 21, 1, P[0]);
      L(cx, 24, '255,150,70', 14, 0.35, true);
      break;
    }
    case 'spirale': {
      const cx = 8, cy = 8;
      for (let a = 0; a < 12; a += 0.15) {
        const r = 0.6 + a * 0.5;
        if (r > 6) break;
        b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), P[0]);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- Welt-Teil

interface Cache {
  key: string; dims?: string; cv: HTMLCanvasElement | null; W: number; H: number;
  mask: Uint8Array; stil: FelsStil[]; motifs: Motif[]; lights: Light[]; gx0: number; gy0: number;
  ctx?: CanvasRenderingContext2D; img?: ImageData; px?: Uint32Array; alpha?: Uint8Array;
  base?: Float32Array; dist?: Uint8Array; sig?: Uint8Array; rocks?: number[];
  /** Runde 22: Dinge oben auf dem Fels und welche Oberseiten sie belegen */
  tops: Top[]; cover: Uint8Array;
}

/** Ist die Felskulisse an? (`?kulisse=0` schaltet sie zum Vergleich ab) */
const URL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('kulisse') !== '0';

export class Rockscape {
  on = URL_ON;
  private c: Cache | null = null;
  constructor(private g: Game) {}

  /** Zellen, die als Kulisse gemalt werden: fester Fels, keine Schlucht, kein Erdreich-Rand. */
  isRock(f: Field, i: number): boolean { return i >= 0 && f.solid[i] && !f.isChasm(i); }

  private globalRow(f: Field, y: number) { return Math.round(f.depth0 / Math.max(0.25, f.span / f.rows)) + y; }

  private key(f: Field): string {
    let h = 0, n = 0;
    for (let i = 0; i < f.solid.length; i++) if (this.isRock(f, i)) { h = (Math.imul(h, 31) + i) | 0; n++; }
    return `${f.depth0}|${f.cols}|${f.rows}|${f.seed}|${f.span}|${n}|${h}|${hasSheet('block')}|${this.g.rockVariety.on}|${motifArt.on}|${this.g.weltLook.id}`;
  }

  /** Leinwand für das aktuelle Feld (neu, wenn sich der Fels ändert). null = neue Ebene, Bild noch im Bau. */
  sync(): Cache | null {
    const f = this.g.field, key = this.key(f), dims = `${f.depth0}|${f.cols}|${f.seed}|${f.left}`; // Runde 43: ohne Reihen (Feld wächst nach unten)
    if (this.c && this.c.key === key) { this.job = null; this.jobKey = ''; this.refresh(f, this.c); return this.c; }
    // Runde 43: dasselbe Feld, nur Fels geändert: neues Bild in Häppchen, bis dahin bleibt das alte (kein Stocker)
    if (this.c?.cv && this.c.dims === dims && typeof document !== 'undefined') {
      if (this.jobKey !== key) { this.jobKey = key; this.job = this.build(f, key, dims); }
      if (this.job && runSlice(this.job)) { this.job = null; this.jobKey = ''; return this.c; }
      if (this.c.H === f.rows * BLOCK) this.refresh(f, this.c);
      return this.c;
    }
    // Runde 46: neue Ebene wächst erst von unten herein (`appear`): Bild in Häppchen bauen (am Stück ~150 ms),
    // bis dahin zeichnet `build.render` die einfachen Fels-Kacheln
    if (typeof document !== 'undefined' && (f.appear < 1 || (this.job && this.jobKey === key))) {
      if (this.jobKey !== key) { this.c = null; this.jobKey = key; this.job = this.build(f, key, dims); }
      if (this.job && runSlice(this.job)) { this.job = null; this.jobKey = ''; }
      return this.c;
    }
    this.job = null; this.jobKey = '';
    return runAll(this.build(f, key, dims));
  }
  private job: Job<Cache> | null = null;
  private jobKey = '';

  private *build(f: Field, key: string, dims: string): Job<Cache> {
    const cols = f.cols, rows = f.rows, N = cols * rows;
    const mask = new Uint8Array(N);
    for (let i = 0; i < N; i++) mask[i] = this.isRock(f, i) ? 1 : 0;
    const stil: FelsStil[] = new Array(N);
    const sc = this.g.scenery;
    for (let i = 0; i < N; i++) if (mask[i]) {
      const x = i % cols, y = (i - x) / cols;
      let cave = 'stone';
      try { cave = sc.caveCell(x, y).id; } catch { /* ohne Höhlen-Karte */ }
      stil[i] = felsStil(f.rock(i), cave);
    }
    // ein Felsen = ein Stil (sonst wechselt die Farbe mitten im Stein): Mehrheit je zusammenhängender Fels-Masse
    {
      const seen = new Int32Array(N).fill(-1);
      for (let s0 = 0; s0 < N; s0++) {
        if (!mask[s0] || seen[s0] >= 0) continue;
        const comp: number[] = [s0], cnt = new Map<FelsStil, number>();
        seen[s0] = s0;
        for (let h = 0; h < comp.length; h++) {
          const i = comp[h], x = i % cols;
          cnt.set(stil[i], (cnt.get(stil[i]) ?? 0) + 1);
          for (const j of [x > 0 ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < N && mask[j] && seen[j] < 0) { seen[j] = s0; comp.push(j); }
        }
        // große Massen (Areal-Wände, lange Bänder) behalten ihre Zonen-Wechsel, nur kleine Felsen werden einheitlich
        if (comp.length > 60) continue;
        let best: FelsStil = stil[s0], bn = -1;
        for (const [k, n] of cnt) if (n > bn) { bn = n; best = k; }
        for (const i of comp) stil[i] = best;
      }
    }
    const gx0 = f.xc(0), gy0 = this.globalRow(f, 0);
    // Runde 22: Rand-Buchten (f.edge) bekommen die Fels-Textur mit, aber keine Motive/Dinge
    const inner = mask.map((v, i) => (v && !f.edge[i] ? 1 : 0));
    const motifs = planMotifs(inner, cols, rows, gx0, gy0, 0, (x, y) => stil[y * cols + x] ?? 'stein');
    const tops = planTops(inner, cols, rows, gx0, gy0, (x, y) => stil[y * cols + x] ?? 'stein', THEMES_ON.on ? (x, y) => this.g.scenery.family(x, y - 1) : undefined,
      (x, y) => { try { return this.g.scenery.caveCell(x, y - 1).id; } catch { return ''; } });
    const cover = new Uint8Array(N);
    for (const t of tops) for (let k = 0; k < t.w; k++) cover[t.y * cols + t.x + k] = 1;
    const c: Cache = { key, dims, cv: null, W: cols * BLOCK, H: rows * BLOCK, mask, stil, motifs, lights: [], gx0, gy0, tops, cover };
    yield;
    if (typeof document !== 'undefined' && mask.some(v => v)) yield* this.paint(f, c);
    this.c = c;
    return c;
  }

  /**
   * Runde 22 (Wunsch der Person: fester Fels blendet schlecht in die Blöcke ein): Grundfarbe je Zelle wie die Blöcke
   * (Gestein-Bild + Provinz aus `rockVariety`), Stil-Palette nur als leichte Tönung, zwischen den Zellen weich
   * gemischt. Umriss und runde Kanten nur zur offenen Höhle; zu Blöcken ein weicher Saum ohne Fugen.
   * Wird ein Nachbar-Block abgebaut, malt `refresh` nur die betroffenen Zellen neu.
   */
  private *paint(f: Field, c: Cache): Job<void> {
    const { W, H, mask, stil } = c, cols = f.cols, rows = f.rows, N = cols * rows;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(W, H);
    c.cv = cv; c.ctx = ctx; c.img = img;
    c.px = new Uint32Array(img.data.buffer);
    c.alpha = new Uint8Array(W * H); // 0 leer, 1 Umriss/Rand, 2 Inneres
    // Abstand zum nächsten Nicht-Fels in Zellen (Masse: tief im Fels etwas dunkler)
    const dist = new Uint8Array(N).fill(4), q: number[] = [];
    for (let i = 0; i < N; i++) if (!mask[i]) { dist[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], d = dist[i] + 1, x = i % cols;
      if (d >= 4) continue;
      for (const j of [x > 0 ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < N && dist[j] > d) { dist[j] = d; q.push(j); }
    }
    c.dist = dist;
    // Grundfarbe je Zelle (auch Blöcke, damit der Übergang weich wird)
    const base = new Float32Array(N * 3), rv = this.g.rockVariety, wl = this.g.weltLook.look;
    for (let j = 0; j < N; j++) {
      if ((j & 511) === 511) yield;
      const x = j % cols, y = (j - x) / cols, rock = this.g.shownRock(j);
      let [r, gg, bb] = parseCol(rv.baseColor(rock));
      const t = rv.tintAt(rock, f.xc(x), c.gy0 + y);
      if (t) { r += (t[0] - r) * t[3]; gg += (t[1] - gg) * t[3]; bb += (t[2] - bb) * t[3]; }
      if (mask[j]) {
        // Stil nur als Tönung: Farbton der Palette, Helligkeit der Blöcke
        const [pr, pg, pb] = parseCol(FELS_PAL[stil[j]][3]);
        const l0 = lum(r, gg, bb), l1 = Math.max(1, lum(pr, pg, pb)), k = l0 / l1;
        r += (pr * k - r) * TINT; gg += (pg * k - gg) * TINT; bb += (pb * k - bb) * TINT;
        if (wl) { // Runde 47: Fels in der Farbe der Welt, Helligkeit bleibt
          const [wr, wg, wb] = parseCol(wl.rock), q = lum(r, gg, bb) / Math.max(1, lum(wr, wg, wb));
          r += (wr * q - r) * WELT_TINT; gg += (wg * q - gg) * WELT_TINT; bb += (wb * q - bb) * WELT_TINT;
        }
      }
      base[j * 3] = r; base[j * 3 + 1] = gg; base[j * 3 + 2] = bb;
    }
    c.base = base;
    c.sig = new Uint8Array(N);
    c.rocks = [];
    for (let i = 0; i < N; i++) if (mask[i]) { c.rocks.push(i); c.sig[i] = this.sigOf(f, c, i); this.paintCell(f, c, i); if ((c.rocks.length & 31) === 0) yield; }
    const lights: Light[] = [];
    for (const m of c.motifs) { this.paintMotifInto(c, m, lights); yield; }
    ctx.putImageData(img, 0, 0);
    c.lights = lights;
  }

  /** Offene Nachbarn einer Fels-Zelle als Bits (8 Richtungen). Ändert sich das, wird die Zelle neu gemalt. */
  private sigOf(f: Field, c: Cache, i: number): number {
    const cols = f.cols, x = i % cols, y = (i - x) / cols;
    let s = 0, b = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (this.cls(f, c, x + dx, y + dy) === 1) s |= 1 << b;
      b++;
    }
    return s;
  }

  /** 0 = Fels (auch außerhalb/Erdreich-Rand), 1 = offen (Höhle, Schlucht), 2 = abbaubarer Block. */
  private cls(f: Field, c: Cache, x: number, y: number): number {
    if (x < 0 || y < 0 || x >= f.cols || y >= f.rows) return 0;
    const j = y * f.cols + x;
    if (c.mask[j] || f.edge[j]) return 0;
    return f.isOpen(j) || f.isChasm(j) ? 1 : 2;
  }

  private paintMotifInto(c: Cache, m: Motif, lights: Light[]) {
    const cols = c.W / BLOCK, cx = Math.min(cols - 1, m.x + (m.w >> 1)), cy = m.y + (m.h >> 1), j = (cy * cols + cx) * 3, B = c.base!;
    const r = B[j], g = B[j + 1], b = B[j + 2];
    const pal = LADDER.map(k => rgbAbgr(r * k, g * k, b * k));
    pal.push(PAL_ABGR[m.stil][5]);
    // Runde 22 (Wunsch der Person: im Fels nur dezent): Motiv malen, dann zur Hälfte in den Stein zurückmischen
    const px = c.px!, x0 = m.x * BLOCK, y0 = m.y * BLOCK, w = m.w * BLOCK, h = m.h * BLOCK, before = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) before[y * w + x] = px[(y0 + y) * c.W + x0 + x];
    const n0 = lights.length;
    paintMotif(new Brush(px, c.alpha!, c.W, c.H, x0, y0, pal), m, lights);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y0 + y) * c.W + x0 + x, o = before[y * w + x];
      if (px[k] !== o) px[k] = mixAbgr(px[k], o, MOTIF_FADE);
    }
    for (let k = n0; k < lights.length; k++) lights[k].a *= 0.55;
  }

  /** Eine Fels-Zelle in die Puffer malen. */
  private paintCell(f: Field, c: Cache, i: number) {
    const { W, stil } = c, px = c.px!, alpha = c.alpha!, base = c.base!, dist = c.dist!, cols = f.cols, rows = f.rows;
    const cx = i % cols, cy = (i - cx) / cols, gx0 = c.gx0, gy0 = c.gy0;
    const P = PAL_ABGR[stil[i]];
    const n = (dx: number, dy: number) => this.cls(f, c, cx + dx, cy + dy);
    const nU = n(0, -1), nD = n(0, 1), nL = n(-1, 0), nR = n(1, 0), nUL = n(-1, -1), nUR = n(1, -1), nDL = n(-1, 1), nDR = n(1, 1);
    const oU = nU === 1, oD = nD === 1, oL = nL === 1, oR = nR === 1;
    const bU = nU === 2, bD = nD === 2, bL = nL === 2, bR = nR === 2;
    const distAt = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows) ? 4 : dist[y * cols + x];
    const bAt = (x: number, y: number, k: number) => base[(Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))) * 3 + k];
    const R = 6, rgb = [0, 0, 0];
    const corner = (ax: number, ay: number) => { const dx = Math.max(0, R - ax), dy = Math.max(0, R - ay); return dx > 0 && dy > 0 ? R - Math.sqrt(dx * dx + dy * dy) : 99; };
    for (let ly = 0; ly < BLOCK; ly++) for (let lx = 0; lx < BLOCK; lx++) {
      const X = cx * BLOCK + lx, Y = cy * BLOCK + ly, k = Y * W + X;
      const gx = (gx0 + cx) * BLOCK + lx, gy = (gy0 + cy) * BLOCK + ly;
      // Abstand zur offenen Höhle in Pixeln (Ecken rund)
      let e = 99;
      if (oU) e = Math.min(e, ly);
      if (oD) e = Math.min(e, BLOCK - 1 - ly);
      if (oL) e = Math.min(e, lx);
      if (oR) e = Math.min(e, BLOCK - 1 - lx);
      if (oU && oL) e = Math.min(e, corner(lx, ly)); else if (nUL === 1 && !nU && !nL) e = Math.min(e, corner(lx, ly) + 2);
      if (oU && oR) e = Math.min(e, corner(BLOCK - 1 - lx, ly)); else if (nUR === 1 && !nU && !nR) e = Math.min(e, corner(BLOCK - 1 - lx, ly) + 2);
      if (oD && oL) e = Math.min(e, corner(lx, BLOCK - 1 - ly)); else if (nDL === 1 && !nD && !nL) e = Math.min(e, corner(lx, BLOCK - 1 - ly) + 2);
      if (oD && oR) e = Math.min(e, corner(BLOCK - 1 - lx, BLOCK - 1 - ly)); else if (nDR === 1 && !nD && !nR) e = Math.min(e, corner(BLOCK - 1 - lx, BLOCK - 1 - ly) + 2);
      // Abstand zum Nachbar-Block (Saum)
      let eb = 99;
      if (bU) eb = Math.min(eb, ly);
      if (bD) eb = Math.min(eb, BLOCK - 1 - ly);
      if (bL) eb = Math.min(eb, lx);
      if (bR) eb = Math.min(eb, BLOCK - 1 - lx);
      if (nUL === 2 && !nU && !nL) eb = Math.min(eb, Math.max(lx, ly));
      if (nUR === 2 && !nU && !nR) eb = Math.min(eb, Math.max(BLOCK - 1 - lx, ly));
      if (nDL === 2 && !nD && !nL) eb = Math.min(eb, Math.max(lx, BLOCK - 1 - ly));
      if (nDR === 2 && !nD && !nR) eb = Math.min(eb, Math.max(BLOCK - 1 - lx, BLOCK - 1 - ly));
      const chip = vnoise(gx / 3.2, gy / 3.2, 41) * 2.2;
      if (e < chip - 0.6) { alpha[k] = 0; px[k] = 0; continue; }
      // Grundfarbe: weich zwischen den Zellmitten gemischt
      const fx = (X + 0.5) / BLOCK - 0.5, fy = (Y + 0.5) / BLOCK - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      for (let ch = 0; ch < 3; ch++) {
        const a = bAt(x0, y0, ch), b = bAt(x0 + 1, y0, ch), cc = bAt(x0, y0 + 1, ch), d = bAt(x0 + 1, y0 + 1, ch);
        rgb[ch] = (a + (b - a) * tx) * (1 - ty) + (cc + (d - cc) * tx) * ty;
      }
      // Brocken (kleiner als früher) + Rauschen
      vor(gx, gy);
      const d1 = vorA, d2 = vorB, id = vorId;
      const nz = vnoise(gx / 5, gy / 4, 7) * 0.55 + vnoise(gx / 2, gy / 2, 9) * 0.25 + hh2(id, 3) * 0.45;
      let fac = nz < 0.42 ? LADDER[1] : nz < 0.75 ? LADDER[2] : LADDER[3];
      const crack = d2 - d1 < 0.95;
      if (crack) fac = CRACK;
      else if (crackAt(gx, gy - 1)) fac += 0.1; // Licht an der Oberkante jedes Brockens
      else if (crackAt(gx, gy + 1) || crackAt(gx + 1, gy)) fac -= 0.07;
      // Masse: innen etwas dunkler
      const dd = Math.min(distAt(cx, cy), 3);
      const shade = dd >= 3 ? 0.2 : dd === 2 ? 0.1 : 0;
      if (shade) fac *= 1 - shade * (0.75 + vnoise(gx / 9, gy / 9, 3) * 0.5);
      // Saum zum Block: Muster läuft aus, Helligkeit wie der Block
      if (eb < SEAM) fac += (LADDER[3] - fac) * (1 - eb / SEAM) * 0.85;
      let a2 = 2;
      // Rand zur Höhle: Umriss, Lichtkante oben, Schatten unten
      if (e < chip + 0.6) { fac = LADDER[0]; a2 = 1; }
      else if (e < chip + 1.8) {
        a2 = 1;
        const top = oU && ly - chip < 3, bot = oD && BLOCK - 1 - ly - chip < 3;
        fac = top ? LADDER[4] : bot ? LADDER[1] : (oL && lx - chip < 3) ? LADDER[3] : LADDER[1];
      }
      let col = rgbAbgr(rgb[0] * fac, rgb[1] * fac, rgb[2] * fac);
      // Flechten / Kristallsplitter / Glutritzen als Akzent (ruhig, fest, nicht im Saum)
      if (a2 === 2 && !crack && eb >= SEAM) {
        const ac = vnoise(gx / 7, gy / 7, 23);
        if (ac > 0.8 && hh2(gx, gy, 5) < 0.3) col = mixAbgr(col, P[5], 0.4);
      }
      alpha[k] = a2;
      px[k] = col;
    }
  }

  /** Nachbar-Blöcke abgebaut/neu? Nur die betroffenen Zellen (und ihre Motive) neu malen. */
  private refresh(f: Field, c: Cache) {
    if (!c.cv || !c.rocks || !c.sig) return;
    let dirty: number[] | null = null;
    for (const i of c.rocks) {
      const s = this.sigOf(f, c, i);
      if (s !== c.sig[i]) { c.sig[i] = s; (dirty ??= []).push(i); }
    }
    if (!dirty) return;
    const cols = f.cols, set = new Set(dirty), ms: Motif[] = [];
    for (const m of c.motifs) {
      let hit = false;
      for (const i of dirty) { const x = i % cols, y = (i - x) / cols; if (x >= m.x && x < m.x + m.w && y >= m.y && y < m.y + m.h) { hit = true; break; } }
      if (!hit) continue;
      ms.push(m);
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) if (c.mask[y * cols + x]) set.add(y * cols + x);
    }
    for (const i of set) this.paintCell(f, c, i);
    for (const m of ms) this.paintMotifInto(c, m, []);
    for (const i of set) { const x = i % cols, y = (i - x) / cols; c.ctx!.putImageData(c.img!, 0, 0, x * BLOCK, y * BLOCK, BLOCK, BLOCK); }
  }

  /** Den Fels des sichtbaren Teils zeichnen (statt der alten Kacheln). */
  /** false = Bild der neuen Ebene ist noch im Bau (Fels muss anders gezeichnet werden). */
  render(ctx: CanvasRenderingContext2D): boolean {
    const c = this.sync();
    if (!c) return false;
    this.draw(ctx, c);
    return true;
  }

  private draw(ctx: CanvasRenderingContext2D, c: Cache) {
    if (!c.cv) return;
    const g = this.g, f = g.field, v = g.view;
    // während des Aufbaus nur die schon gewachsenen Reihen
    let r0 = 0;
    if (f.appear < 1) { while (r0 < f.rows && !f.built(r0 * f.cols)) r0++; }
    const y0 = Math.max(r0 * BLOCK, Math.floor(v.y0)), y1 = Math.min(c.H, Math.ceil(v.y1));
    const x0 = Math.max(0, Math.floor(v.x0 - f.left)), x1 = Math.min(c.W, Math.ceil(v.x1 - f.left));
    if (y1 <= y0 || x1 <= x0) return;
    ctx.drawImage(c.cv, x0, y0, x1 - x0, y1 - y0, f.left + x0, y0, x1 - x0, y1 - y0);
    if (!g.lite) this.renderEdges(ctx, c, r0);
  }

  private batch = new RectBatch();
  /** Lebendige Kanten: Moos, Pilze, Ranken, Glühwurm-Fäden, Efeu, Schnecken, Spinnen und das Licht der Motive.
   *  Alle Rechtecke laufen über einen RectBatch (wenige Zeichen-Aufrufe), Leuchten gesammelt in einem glowMany. */
  private renderEdges(ctx: CanvasRenderingContext2D, c: Cache, r0: number) {
    const g = this.g, f = g.field, v = g.view, t = g.time, cols = f.cols;
    const cx0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK) - 1), cx1 = Math.min(cols - 1, Math.ceil((v.x1 - f.left) / BLOCK));
    const cy0 = Math.max(r0, Math.floor(v.y0 / BLOCK) - 1), cy1 = Math.min(Math.min(f.rows, c.H / BLOCK) - 1, Math.ceil(v.y1 / BLOCK));
    const near = g.zoom >= 1.4;
    const B = this.batch, R = (st: string, x: number, y: number, w: number, h: number) => B.add(st, x, y, w, h);
    const glows: [number, number, string, number, number?][] = [];
    const open = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && f.isOpen(j); };
    for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) {
      const i = y * cols + x;
      if (!c.mask[i]) continue;
      const L = f.left + x * BLOCK, T = y * BLOCK, gxx = f.xc(x), gyy = this.globalRow(f, y);
      const st = c.stil[i], pal = FELS_PAL[st];
      const hA = hh2(gxx, gyy, 61), hB = hh2(gxx, gyy, 62);
      const cool = st === 'erde' || st === 'lehm' || st === 'stein' || st === 'see';
      const purple = st === 'kristall' || st === 'riss' || st === 'leere';
      // oben offen: Moos/Gras (Schnee, Kristallflaum, Asche), Pilzchen, Kiesel, Schnecke
      if (open(x, y - 1)) {
        const wm = this.g.weltLook.look?.moss; // Runde 47: Bewuchs je Welt
        const mossC = wm ? wm[0] : cool ? (st === 'see' ? '#3a8a7a' : '#4f7a36') : st === 'eis' ? '#cfeaff' : st === 'jade' ? '#3aa070' : purple ? '#7a5ac0' : '#5a4a50';
        const mossL = wm ? wm[1] : cool ? (st === 'see' ? '#6ad0b0' : '#7aa84a') : st === 'eis' ? '#ffffff' : st === 'jade' ? '#7dffc0' : purple ? '#b090ff' : '#8a7a7a';
        // runde Ecken frei lassen (dort ist der Fels abgerundet)
        const ka = open(x - 1, y) ? 4 : 0, kb = open(x + 1, y) ? BLOCK - 4 : BLOCK;
        for (let k = ka; k < kb; k += 2) {
          const hgt = Math.floor(hh2(gxx * 16 + k, gyy, 63) * 3);
          R(mossC, L + k, T + 1 - hgt, 2, hgt + 2);
        }
        for (let k = ka + 1; k < kb; k += 4) if (hh2(gxx * 16 + k, gyy, 64) < 0.5) R(mossL, L + k, T, 1, 1);
        if (c.cover[i]) { /* hier steht ein Ding (rocktops) */ } else if (hA < 0.1) {
          // Pilzchen (manche leuchten sanft)
          const mx = L + 3 + Math.floor(hB * 10), lit = !cool || hB < 0.4;
          const hot = st === 'magma' || st === 'kern' || st === 'asche';
          const cap = hot ? EDGE_CAP.hot : lit ? EDGE_CAP.lit : EDGE_CAP.red;
          edgeArt(R, EDGE_SHROOM, mx - 2, T - 5, { C: cap[0], c: cap[1], q: cap[2] }, hB > 0.5);
          if (lit && !g.fogAt(mx, T - 4)) glows.push([mx, T - 4, hot ? '255,150,90' : '122,224,255', 6, 0.22 + 0.06 * Math.sin(t * 0.8 + hA * 9)]);
        } else if (hA < 0.16) {
          edgeArt(R, EDGE_PEBBLE, L + 4 + Math.floor(hB * 7), T - 3, { 2: pal[2], 3: pal[3], 4: pal[4] }, hB > 0.5);
        } else if (hA < 0.2 && cool && near) {
          // Schnecke kriecht langsam hin und her
          const ph = t * 0.05 + hB * 6.28, dir = Math.cos(ph) >= 0 ? 1 : -1, X = Math.round(L + 8 + Math.sin(ph) * 7);
          edgeArt(R, EDGE_SNAIL, X - 4, T - 5, EDGE_SNAIL_PAL, dir < 0);
        }
      }
      // unten offen: Ranken, Wurzeln, Glühwurm-Fäden, Eiszapfen, Glut, Spinne
      if (open(x, y + 1)) {
        const Bt = T + BLOCK;
        if (hA > 0.62) {
          const n = 1 + Math.floor(hB * 2.5);
          for (let k = 0; k < n; k++) {
            const hx = L + 2 + Math.floor(hh2(gxx, gyy * 7 + k, 65) * 12), len = 3 + Math.floor(hh2(gxx, gyy * 7 + k, 66) * (near ? 9 : 5));
            const sw = Math.sin(t * 0.6 + hx * 0.3) * 0.8;
            if (st === 'erde' || st === 'lehm') {
              for (let s = 0; s < len; s++) R('#5a3a26', Math.round(hx + sw * s / len + Math.sin(s * 0.9 + k) * 0.6), Bt + s - 1, 1, 1);
            } else if (st === 'see' || st === 'stein') {
              if (k === 0 && hB > 0.6) {
                // Glühwurm-Faden mit Licht am Ende
                const X = Math.round(hx + sw);
                R('rgba(200,240,255,0.35)', X, Bt - 1, 1, len - 1);
                R('#9af0ff', X, Bt + len - 2, 1, 1);
                if (!g.fogAt(hx, Bt + len)) glows.push([X, Bt + len - 2, '140,230,255', 4, 0.3 + 0.08 * Math.sin(t * 0.7 + hx)]);
              } else {
                for (let s = 0; s < len; s++) {
                  const X = Math.round(hx + sw * s / len);
                  R('#3f6a32', X, Bt + s - 1, 1, 1);
                  if (s % 3 === 1) R('#6a9a46', X + (s & 2 ? 1 : -1), Bt + s - 1, 1, 1);
                }
              }
            } else if (st === 'eis') {
              const l2 = Math.max(2, len - 3);
              R('#bfeaff', hx, Bt - 1, 2, l2); R('#bfeaff', hx, Bt - 1 + l2, 1, 2);
            } else if (st === 'magma' || st === 'kern' || st === 'asche') {
              const a = Math.round((0.5 + 0.2 * Math.sin(t * 0.5 + hx)) * 10) / 10;
              R(`rgba(255,140,60,${a})`, hx, Bt - 1, 1, 2);
            } else {
              R(pal[5] + '99', hx, Bt - 1, 1, Math.max(2, len - 4));
            }
          }
        } else if (hA < 0.06 && near && cool) {
          // Spinne am Faden, wippt langsam
          const sx = L + 4 + Math.floor(hB * 8), d = Math.round(6 + Math.sin(t * 0.4 + hB * 6) * 3);
          R('rgba(220,220,240,0.35)', sx, Bt - 1, 1, d);
          edgeArt(R, EDGE_SPIDER, sx - 2, Bt + d - 1, EDGE_SPIDER_PAL, false);
        }
      }
      // seitlich offen: Efeu
      if (cool) for (const side of [-1, 1]) {
        if (!open(x + side, y) || hh2(gxx * 3 + side, gyy, 67) > 0.18) continue;
        const X = side < 0 ? L - 1 : L + BLOCK - 1;
        for (let s = 2; s < BLOCK - 2; s += 3) { R('#3f6a32', X, T + s, 1, 2); if (hh2(gxx, gyy * 16 + s, 68) < 0.5) R('#6a9a46', X + side, T + s, 1, 1); }
      }
    }
    B.flush(ctx);
    // Dinge oben auf dem Fels (nur wenn darüber offen und nicht im Nebel)
    for (const tp of c.tops) {
      const L = f.left + tp.x * BLOCK, T = tp.y * BLOCK;
      if (L > v.x1 || L + tp.w * BLOCK < v.x0 || T < v.y0 || T - TOP_H > v.y1 || tp.y < r0) continue;
      let free = true;
      for (let k = 0; k < tp.w && free; k++) if (!open(tp.x + k, tp.y - 1)) free = false;
      if (!free || g.fogAt(L + tp.w * BLOCK / 2, T - 6) || this.busyAbove(tp)) continue;
      const img = topSprite(tp);
      if (img) ctx.drawImage(img, L, T + 2 - TOP_H);
      const lt = topLight(tp);
      if (lt) {
        const X = L + (tp.flip ? tp.w * BLOCK - 1 - lt[0] : lt[0]), Y = T + 1 - lt[1];
        glows.push([X, Y, lt[2], lt[3], lt[4] * (0.88 + 0.12 * Math.sin(t * 0.5 + tp.x))]);
        g.ambience.lights.push([X, Y, lt[3] * (lt[5] ? 1.3 : 0.8)]);
      }
    }
    // Licht der Motive (Fenster, Kerzen, Kristalle, Runen, Glut): sanft atmend
    for (const l of c.lights) {
      const X = f.left + l.x, Y = l.y;
      if (X < v.x0 - 30 || X > v.x1 + 30 || Y < v.y0 - 30 || Y > v.y1 + 30 || Y < r0 * BLOCK) continue;
      if (g.fogAt(X, Y)) continue;
      glows.push([X, Y, l.rgb, l.r, l.a * (0.85 + 0.15 * Math.sin(t * 0.6 + l.ph))]);
      g.ambience.lights.push([X, Y, l.r * (l.warm ? 1.3 : 0.8)]);
    }
    glowMany(ctx, glows);
  }

  /** Liegt auf dem Fels in Zelle (x, y) schon eins der eigenen Dinge? */
  dingAuf(x: number, y: number): boolean { return !!this.c?.tops.some(t => t.y === y && x >= t.x - 1 && x <= t.x + t.w); }
  /** Steht über dem Ding schon andere Deko (Höhlen-Deko, Krümel-Lager, Rastplatz)? Dann bleibt es weg. */
  busyAbove(tp: Pick<Top, 'id' | 'x' | 'y' | 'w'>): boolean {
    if (isScene(tp.id)) return false; // Runde 36b: Szenen gehen vor, Deko/Lager/Rastplatz weichen aus
    const g = this.g, f = g.field, sc = g.scenery, y = tp.y - 1;
    const solid = (x: number, yy: number) => { const j = f.at(x, yy); return j >= 0 && f.hp[j] > 0; };
    const freeC = (x: number, yy: number) => { const j = f.at(x, yy); return j >= 0 && !f.isAlive(j) && !f.solid[j]; };
    const freeR = (x: number, yy: number) => { const j = f.at(x, yy); return j >= 0 && !f.isAlive(j); };
    const dk = f.rowDepth(y) * 1000 + f.layer * 37;
    for (let x = tp.x - 1; x <= tp.x + tp.w; x++) {
      if (x < 0 || x >= f.cols) continue;
      if (decoAt(f.cols, f.rows, f.depth0, x, y, solid, sc.has, yy => f.rowDepth(yy), (xx, yy) => sc.caveCell(xx, yy))) return true;
      if ((campAt(x, y, dk, freeC, f.rows) && sc.campOk(x, y)) || restAt(x, y, dk + y, freeR, f.rows)) return true;
    }
    return false;
  }

  /**
   * Runde 36 (nur Optik): sichtbare Szenen, auf denen ein Krümel in Zeile `y` stehen kann (Fels in Zeile y + 1,
   * darüber alles offen, nicht im Nebel, keine andere Deko). Gleiche Regel wie beim Zeichnen in `renderEdges`.
   */
  scenesFor(y: number): Top[] {
    const c = this.c, g = this.g, f = g.field;
    if (!c) return [];
    const out: Top[] = [];
    for (const t of c.tops) {
      if (!isScene(t.id) || t.y !== y + 1) continue;
      let free = true;
      for (let k = 0; k < t.w && free; k++) { const i = f.at(t.x + k, y); if (i < 0 || !f.isOpen(i)) free = false; }
      if (!free || g.fogAt(f.left + t.x * BLOCK + t.w * BLOCK / 2, t.y * BLOCK - 6) || this.busyAbove(t)) continue;
      out.push(t);
    }
    return out;
  }

  /** Runde 36: steht auf dem Fels unter Zelle (x, y) (bis `pad` Zellen daneben) eine Szenen-Vorlage? Dann keine Spielecke dort. */
  sceneNear(x: number, y: number, pad = 2): boolean {
    const c = this.c;
    if (!c) return false;
    // Leistung Runde 36: Szenen je Reihe merken, statt bei jeder Zelle alle Dinge auf dem Fels durchzugehen
    if (this.sceneRowsOf !== c.tops) {
      this.sceneRowsOf = c.tops; this.sceneRows.clear();
      for (const t of c.tops) if (isScene(t.id)) { let l = this.sceneRows.get(t.y); if (!l) this.sceneRows.set(t.y, l = []); l.push(t); }
    }
    const row = this.sceneRows.get(y + 1);
    if (row) for (const t of row) if (x >= t.x - pad && x < t.x + t.w + pad) return true;
    return false;
  }
  private sceneRows = new Map<number, Top[]>();
  private sceneRowsOf: Top[] | null = null;

  /** Vergleich: gemalte Motive (Runde 30) an/aus, malt den Fels neu. */
  setArt(on: boolean) { motifArt.on = on; }

  /** Für Tests/Bilder: Motive im aktuellen Feld. */
  motifs(): Motif[] { return this.sync()?.motifs ?? []; }
}

// Runde 31 (Wunsch der Person: keine lieblosen Grafiken): kleine Kanten-Deko als Pixel-Bilder mit dunklem Rand.
// '.' = frei, 'O' = Umriss, sonst Farbe aus der Palette des Aufrufs.
const EDGE_O = '#120c1c';
export const EDGE_SHROOM = ['.OOO.', 'OCccO', 'OqqqO', '.OsO.', '.OsO.'];
export const EDGE_PEBBLE = ['.OOO...', 'O443OO.', 'O332O4O'];
export const EDGE_SNAIL = ['..OOO...', '.OAAaO.O', '.OAqaObO', 'OOaaqObb', 'Obbbbbbb'];
export const EDGE_SPIDER = ['.k..k.', 'kOOOOk', '.OssO.', 'kOppOk', '.k..k.'];
const EDGE_CAP: Record<'hot' | 'lit' | 'red', [string, string, string]> = {
  hot: ['#ffc890', '#ff9a5a', '#b0502a'], lit: ['#c8f4ff', '#7ae0ff', '#3a8ab0'], red: ['#f09a80', '#d06a5a', '#8a3a3a'],
};
const EDGE_SNAIL_PAL: Record<string, string> = { A: '#e0a060', a: '#b06a3a', q: '#6a3a20', b: '#c8b090' };
const EDGE_SPIDER_PAL: Record<string, string> = { k: '#2a2030', s: '#4a3a50', p: '#c0607a' };
function edgeArt(R: (st: string, x: number, y: number, w: number, h: number) => void, art: string[], x: number, y: number,
  pal: Record<string, string>, flip: boolean) {
  const w = art[0].length;
  for (let j = 0; j < art.length; j++) for (let k = 0; k < w; k++) {
    const ch = art[j][flip ? w - 1 - k : k];
    if (ch === '.') continue;
    R(ch === 'O' ? EDGE_O : ch === 's' && !pal.s ? '#e8dcc8' : pal[ch], x + k, y + j, 1, 1);
  }
}

/** Nur zum Ansehen (Galerie im Browser): Motive eines Stils auf schlichtem Fels nebeneinander. */
export function motifGallery(stil: FelsStil, ids: MotifId[], v = 7): HTMLCanvasElement {
  const P = PAL_ABGR[stil], W = ids.length * 4 * BLOCK, H = 4 * BLOCK;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(W, H), px = new Uint32Array(img.data.buffer), alpha = new Uint8Array(W * H).fill(2);
  for (let k = 0; k < W * H; k++) px[k] = P[2 + ((k * 2654435761) >>> 30) % 2];
  ids.forEach((id, n) => { const [w, h] = MOTIF_SIZE[id]; paintMotif(new Brush(px, alpha, W, H, n * 4 * BLOCK + 8, 8, P), { id, x: 0, y: 0, w, h, stil, v: v + n * 13 }, []); });
  ctx.putImageData(img, 0, 0);
  return cv;
}
