/**
 * Runde 15 „Tiefe Zonen detailreicher“ (nur Optik): jede tiefe Höhle (ab der Eishöhle, ~60 m) bekommt
 * - eigene Rückwand-Motive in offenen Gängen (Frostblumen, Glasfacetten, Sternrisse, Glutadern, Aschebäume,
 *   Sternbilder, schwebende Felsbrocken, Herzadern, Lichtstrahlen …), leise und hinter den Blöcken,
 * - eigene Kanten an Decke, Boden und Wand statt Moos und Kiesel: Eiszapfen mit Frostkruste, Glasspitzen,
 *   Lava-Tropfen mit glühender Naht, Aschewehen mit Glutresten, Sternkristalle, Ranken, Prismen-Gras …
 * - kleine ruhige Animationen (Schimmer, der langsam über Glas wandert, Glut, die atmet, Tropfen, Wehen).
 * Kein Blinken: alles blendet weich über Sinus-Kurven, nichts springt. Fest je Ort (Hash), kein rnd() →
 * Bot und Balancing bleiben gleich. Ohne Grafik (headless) wird nichts gezeichnet.
 */
import type { Game } from './game';
import { BLOCK } from './field';
import { h3 } from './ambience';
import { glow } from './glow';
import { FX } from './fx';
import { RectBatch } from './batch';
import { inCluster } from './bgclusters';

/** Die Höhlen-Arten mit eigenem Tiefen-Detail (Ids aus CAVES in scenery.ts). */
export const DEEP_STYLES = ['eis', 'obsidian', 'riss', 'magma', 'asche', 'kern', 'stern', 'leere', 'urfeuer', 'herz', 'jenseits'] as const;
export type DeepStyle = typeof DEEP_STYLES[number];
const STYLE_SET = new Set<string>(DEEP_STYLES);

/** Seitenhöhlen, die sich das Detail einer verwandten tiefen Höhle leihen. */
const BORROW: Record<string, DeepStyle> = { schwefel: 'asche', geist: 'riss', uhr: 'obsidian' };

/** Welcher Detail-Stil gilt für diese Höhlen-Art? null = keiner (flache Höhlen behalten Moos/Kiesel). */
export function deepStyleOf(caveId: string): DeepStyle | null {
  if (STYLE_SET.has(caveId)) return caveId as DeepStyle;
  return BORROW[caveId] ?? null;
}

/** Rückwand-Motiv in einer offenen Zelle? Etwa jede 7. Zelle, nie zwei direkt nebeneinander in einer Reihe. Rein. */
export const BACK_EVERY = 5;
/** Deckkraft-Faktor für Rückwand-Motive. */
const BACK_BOOST = 1.9;
export function backMotifAt(x: number, dk: number): boolean {
  if (h3(x, dk, 91) * BACK_EVERY >= 1) return false;
  return !(x > 0 && h3(x - 1, dk, 91) * BACK_EVERY < 1);
}

/** Großes Motiv in einem 3×3-Zellen-Feld? Etwa jedes dritte Feld. Rein, fest je Feld und Ebene. */
export const BIG_REG = 3;
export function bigMotifAt(rx: number, ry: number, base: number): boolean {
  return h3(rx, ry + base, 131) < 0.34;
}

/** Runde 35: Rückwand-Motive nur in Gruppen (Größe in Zellen bzw. 3×3-Feldern, Anteil der Fläche). */
export const BACK_GROUP = 7, BACK_SHARE = 0.32, BIG_GROUP = 3, BIG_SHARE = 0.32;

/** Kanten-Detail an Decke/Boden/Wand: welche Variante (0..n-1) oder -1 = keins. Rein, fest je Ort. */
export function edgePick(h: number, share: number, n: number): number {
  if (h >= share) return -1;
  return Math.min(n - 1, Math.floor((h / share) * n));
}

type Ctx = CanvasRenderingContext2D;

/** Farben je Stil: hell, mittel, dunkel, Leucht-Farbe (rgb-Text für glow). */
const PAL: Record<DeepStyle, { hi: string; mid: string; lo: string; lit: string }> = {
  eis: { hi: '235,250,255', mid: '150,205,245', lo: '70,110,170', lit: '170,225,255' },
  obsidian: { hi: '220,170,255', mid: '90,50,130', lo: '28,14,44', lit: '190,120,255' },
  riss: { hi: '240,230,255', mid: '140,120,240', lo: '40,30,90', lit: '200,180,255' },
  magma: { hi: '255,220,130', mid: '255,120,40', lo: '60,22,18', lit: '255,140,60' },
  asche: { hi: '200,190,196', mid: '120,108,116', lo: '52,44,52', lit: '255,130,60' },
  kern: { hi: '255,230,160', mid: '255,110,60', lo: '70,20,18', lit: '255,150,80' },
  stern: { hi: '255,240,180', mid: '255,210,110', lo: '50,50,110', lit: '255,226,122' },
  leere: { hi: '230,210,255', mid: '150,110,240', lo: '30,20,60', lit: '190,160,255' },
  urfeuer: { hi: '255,240,190', mid: '255,90,50', lo: '70,16,14', lit: '255,170,90' },
  herz: { hi: '255,200,230', mid: '230,90,160', lo: '80,20,50', lit: '255,140,200' },
  jenseits: { hi: '240,255,255', mid: '140,220,255', lo: '40,70,100', lit: '180,240,255' },
};

/** weiches Ein- und Ausblenden (0..1) über eine Periode P, Phase ph; kein hartes Umschalten */
/**
 * Runde 42 (Detail-Runde): Boden-Naht als unregelmäßige Pixel-Stücke statt einer geraden Linie über die
 * ganze Zelle. Rauschen über Welt-Pixel, damit Stücke über Zellgrenzen weiterlaufen; Lücken, 1 px Versatz,
 * Farbe je Stück (0 = Grund, 1 = dunkle Kruste, 2 = heller Kern). Rein, gibt Läufe [x, y-Versatz, Länge, Ton].
 */
export function seamRuns(L: number, dk: number, salt: number, gap = 0.28): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  let cur: [number, number, number, number] | null = null;
  for (let i = 0; i < BLOCK; i++) {
    const wx = L + i;
    if (h3(Math.floor(wx / 3), dk, salt) < gap) { cur = null; continue; }
    const dy = h3(Math.floor((wx + 2) / 5), dk, salt + 1) < 0.3 ? -1 : 0;
    const v = h3(Math.floor(wx / 4), dk, salt + 2);
    const tone = v < 0.22 ? 1 : v > 0.78 ? 2 : 0;
    if (cur && cur[1] === dy && cur[3] === tone) cur[2]++;
    else { cur = [wx, dy, 1, tone]; out.push(cur); }
  }
  return out;
}

function breathe(t: number, P: number, ph: number) { return 0.5 + 0.5 * Math.sin(((t + ph * P) / P) * Math.PI * 2); }

/** Verstärkung der Deckkraft: die Rückwand ist unruhig, Motive dort brauchen mehr davon als Kanten. */
let BOOST = 1;
function rgba(c: string, a: number) { a = Math.round(a * BOOST * 20) / 20; return `rgba(${c},${a <= 0 ? 0 : a > 1 ? 1 : a})`; }

/** Alle Rechtecke eines Durchgangs sammeln und je Farbe in wenigen Zeichen-Aufrufen zeichnen (siehe batch.ts). */
const BATCH = new RectBatch();
function fill(style: string, x: number, y: number, w: number, h: number) { if (!style.endsWith(',0)')) BATCH.add(style, x, y, w, h); }

export class DeepDetail {
  /** Runde 35: Rückwand-Motive in Gruppen (`?gruppen=0` bzw. `game.deepDetail.grouped = false` = alter Takt). */
  grouped = typeof location === 'undefined' || !/[?&]gruppen=0/.test(location.search);
  /** Runde 42: Boden-Nähte als lose Pixel-Stücke (`?naht=0` bzw. `game.deepDetail.organic = false` = gerade Linie). */
  organic = typeof location === 'undefined' || !/[?&]naht=0/.test(location.search);
  constructor(private g: Game) {}

  private visible() {
    const g = this.g, f = g.field, v = g.view;
    if (g.headless || v.y1 < 0 || v.y0 > f.height) return null;
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return null;
    // ganz oben (flach) gibt es nichts zu tun: schnell raus
    if (f.rowDepth(r1) < 55) return null;
    return { c0, c1, r0, r1 };
  }

  /** Rückwand-Motive (aus scenery.renderBack, vor den Blöcken). */
  renderBack(ctx: Ctx) {
    const g = this.g, f = g.field, t = g.time;
    if (g.zoom < 0.6) return;
    const v = this.visible();
    if (!v) return;
    BOOST = BACK_BOOST;
    const open = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
    const gsalt = f.layer * 131 + f.depth0 + 77;
    for (let y = v.r0; y <= v.r1; y++) {
      const dk = f.rowDepth(y) * 1000 + f.layer * 37 + y;
      for (let x = v.c0; x <= v.c1; x++) {
        if (!backMotifAt(x, dk) || !open(x, y)) continue;
        // Runde 35: nur in Gruppen mit großen Lücken dazwischen (sonst Tapete im festen Takt)
        if (this.grouped && !inCluster(x, y, BACK_GROUP, BACK_SHARE, gsalt)) continue;
        const st = deepStyleOf(g.scenery.caveCell(x, y).id);
        if (!st) continue;
        const cx = f.left + x * BLOCK + 3 + Math.floor(h3(x, dk, 92) * 10), cy = y * BLOCK + 3 + Math.floor(h3(x, dk, 93) * 10);
        this.back(ctx, st, cx, cy, t, h3(x, dk, 94), h3(x, dk, 95));
      }
    }
    // große Motive je 3×3-Zellen-Feld (stehen hinter den Blöcken, ragen gern in den Fels hinein)
    const base = f.layer * 131 + f.depth0;
    for (let ry = Math.floor(v.r0 / BIG_REG) - 1; ry <= Math.floor(v.r1 / BIG_REG) + 1; ry++)
      for (let rx = Math.floor(v.c0 / BIG_REG) - 1; rx <= Math.floor(v.c1 / BIG_REG) + 1; rx++) {
        if (!bigMotifAt(rx, ry, base)) continue;
        if (this.grouped && !inCluster(rx, ry, BIG_GROUP, BIG_SHARE, base + 5)) continue;
        const x = rx * BIG_REG + 1, y = ry * BIG_REG + 1;
        if (!open(x, y)) continue;
        const st = deepStyleOf(g.scenery.caveCell(x, y).id);
        if (!st) continue;
        const a = h3(rx, ry + base, 132), b = h3(rx, ry + base, 133);
        const X = f.left + x * BLOCK + 8 + Math.round((a - 0.5) * 12), Y = y * BLOCK + 8 + Math.round((b - 0.5) * 10);
        if (FX.glow > 0.3) glow(ctx, X, Y, 22, PAL[st].lit, 0.07);
        this.big(ctx, st, X, Y, t, a, b);
      }
    BOOST = 1;
    BATCH.flush(ctx);
  }

  /** Große Rückwand-Silhouetten: Eissäule, Glas-Obelisk, Sternspalt, Lava-Rinne, Flammensäule, toter Baum, Sternbild, Schwebe-Insel, Aderbaum, Lichtring. */
  private big(ctx: Ctx, st: DeepStyle, x: number, y: number, t: number, a: number, b: number) {
    const p = PAL[st];
    const px = (dx: number, dy: number, w: number, h: number, c: string) => fill(c, x + dx, y + dy, w, h);
    if (this.g.scenery.caveOnly && this.caveBig(ctx, st, x, y, t, a, b)) return;
    switch (st) {
      case 'eis': { // Eissäule: oben und unten spitz, linke Kante hell, Glanz steigt langsam auf
        const H = 22 + Math.floor(a * 14), W = 3 + Math.floor(b * 3);
        for (let j = 0; j < H; j++) {
          const taper = Math.min(j, H - 1 - j), w = Math.max(1, Math.min(W, taper));
          px(-Math.floor(w / 2), j - H / 2, w, 1, rgba(p.mid, 0.32));
          px(-Math.floor(w / 2), j - H / 2, 1, 1, rgba(p.hi, 0.3));
        }
        const u = ((t * 0.12 + a) % 1), j = Math.floor((1 - u) * H);
        px(-1, j - H / 2, 1, 2, rgba(p.hi, 0.55 * Math.sin(u * Math.PI)));
        break;
      }
      case 'obsidian': { // Glas-Obelisk mit violetter Kante, Schimmer wandert hinab
        const H = 20 + Math.floor(a * 16);
        for (let j = 0; j < H; j++) {
          const w = 1 + Math.floor((j / H) * (4 + b * 3));
          px(-Math.floor(w / 2), j - H / 2, w, 1, rgba(p.mid, 0.5));
          px(Math.ceil(w / 2) - 1, j - H / 2, 1, 1, rgba(p.hi, 0.4));
        }
        const P = 8 + b * 6, ph = ((t + a * P) % P) / 2.2;
        if (ph < 1) { const j = Math.floor(ph * H), w = 1 + Math.floor((j / H) * (4 + b * 3)); px(Math.ceil(w / 2) - 1, j - H / 2, 1, 2, rgba(p.hi, Math.sin(ph * Math.PI) * 0.75)); }
        break;
      }
      case 'riss': { // Sternspalt: gezackter dunkler Riss, darin atmende Sterne
        const H = 18 + Math.floor(a * 14);
        let xx = 0;
        for (let j = 0; j < H; j++) {
          xx += h3(j, a * 97, 7) < 0.33 ? -1 : h3(j, a * 97, 7) > 0.66 ? 1 : 0;
          const w = 1 + (Math.min(j, H - j) > 4 ? 2 : Math.min(j, H - j) > 1 ? 1 : 0);
          px(xx - Math.floor(w / 2), j - H / 2, w, 1, rgba(p.lo, 0.85));
          if (w > 2 && h3(j, a * 97, 8) < 0.25) px(xx, j - H / 2, 1, 1, rgba(p.hi, 0.2 + 0.6 * breathe(t, 5 + j % 3, a + j * 0.13)));
        }
        if (FX.glow > 0.3) glow(ctx, x, y, 12, p.lit, 0.1);
        break;
      }
      case 'magma': case 'kern': { // Lava-Rinne: waagerechter Glutspalt, Helles fließt langsam darin
        const W = 18 + Math.floor(a * 22), s = breathe(t, 6, a);
        let yy = 0;
        for (let i = 0; i < W; i++) {
          yy += h3(i, b * 91, 9) < 0.2 ? -1 : h3(i, b * 91, 9) > 0.8 ? 1 : 0;
          const e = Math.min(i, W - 1 - i) > 2 ? 2 : 1;
          px(i - W / 2, yy, 1, e, rgba(p.mid, 0.45 + 0.2 * s));
          if (((i + t * 3 + a * 50) % 9) < 1) px(i - W / 2, yy, 1, 1, rgba(p.hi, 0.6));
        }
        if (FX.glow > 0.3) glow(ctx, x, y, W * 0.6, p.lit, 0.12 + 0.06 * s);
        break;
      }
      case 'urfeuer': { // Flammensäule: Zunge aus Feuer, wiegt sich langsam
        const H = 16 + Math.floor(a * 12);
        for (let j = 0; j < H; j++) {
          const k = j / H, w = Math.max(1, Math.round((1 - k) * (5 + b * 3)));
          const sw = Math.round(Math.sin(t * 1.3 + j * 0.35 + a * 9) * k * 2.5);
          px(sw - Math.floor(w / 2), H / 2 - j, w, 1, rgba(k < 0.4 ? p.mid : p.hi, 0.35 - k * 0.2));
        }
        if (FX.glow > 0.3) glow(ctx, x, y + H / 3, 12, p.lit, 0.12);
        break;
      }
      case 'asche': { // toter Baum: Stamm mit krummen Ästen, ein Glutpunkt im Stamm
        const H = 18 + Math.floor(a * 10), c = rgba(p.mid, 0.42);
        px(0, -H / 2, 2, H, c); px(-1, H / 2 - 1, 4, 1, c);
        for (let k = 0; k < 3; k++) {
          const yy = -H / 2 + 2 + k * 4, d = k % 2 ? 1 : -1, n = 3 + Math.floor(h3(k, a * 50, 4) * 4);
          for (let i = 1; i <= n; i++) px(d > 0 ? 1 + i : -i, yy - Math.floor(i / 2), 1, 1, c);
        }
        const s = breathe(t, 7, b);
        px(0, Math.floor(b * 6), 1, 1, rgba(p.lit, 0.25 + 0.5 * s));
        if (FX.glow > 0.3) glow(ctx, x + 0.5, y + Math.floor(b * 6), 5, p.lit, 0.18 * s);
        break;
      }
      case 'stern': { // großes Sternbild: 5 Sterne, dünne Linien, leuchten nacheinander auf
        const pts: [number, number][] = [];
        for (let k = 0; k < 5; k++) pts.push([Math.round((h3(k, a * 71, 1) - 0.5) * 30), Math.round((h3(k, a * 71, 2) - 0.5) * 20)]);
        for (let k = 1; k < 5; k++) {
          const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          for (let i = 1; i < n; i += 2) px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1, rgba(p.mid, 0.18));
        }
        pts.forEach(([dx, dy], k) => {
          const s = breathe(t, 8, a + k * 0.2);
          px(dx, dy, 1, 1, rgba(p.hi, 0.35 + 0.6 * s));
          px(dx - 1, dy, 3, 1, rgba(p.hi, 0.15 * s)); px(dx, dy - 1, 1, 3, rgba(p.hi, 0.15 * s));
        });
        break;
      }
      case 'leere': { // Schwebe-Insel: Felsbrocken mit kleinem Kristall, hebt und senkt sich
        const W = 10 + Math.floor(a * 10), bob = Math.round(Math.sin(t * 0.5 + b * 7) * 2);
        for (let j = 0; j < 6; j++) { const w = Math.max(2, W - j * 3); px(-Math.floor(w / 2) + (j % 2), bob + j, w, 1, rgba(p.mid, 0.32 - j * 0.03)); }
        px(-Math.floor(W / 2), bob, W, 1, rgba(p.hi, 0.35));
        px(1, bob - 3, 1, 3, rgba(p.mid, 0.8)); px(2, bob - 2, 1, 2, rgba(p.hi, 0.6));
        px(0, bob + 8 + Math.round(Math.sin(t * 1.1 + a * 9) * 1.5), 1, 1, rgba(p.hi, 0.35));
        break;
      }
      case 'herz': { // Aderbaum: verzweigte Adern, Lichtpunkt wandert vom Stamm in die Äste
        const H = 18 + Math.floor(a * 10), c = rgba(p.mid, 0.35);
        px(0, -H / 2, 1, H, c);
        const br: [number, number, number][] = [];
        for (let k = 0; k < 4; k++) { const yy = -H / 2 + 3 + k * 4, d = k % 2 ? 1 : -1, n = 3 + Math.floor(h3(k, a * 50, 6) * 4); br.push([yy, d, n]); for (let i = 1; i <= n; i++) px(d * i, yy - Math.floor(i / 2), 1, 1, c); }
        const u = (t * 0.3 + a) % 1, yy = H / 2 - u * H;
        px(0, Math.round(yy), 1, 2, rgba(p.hi, 0.6 * Math.sin(u * Math.PI)));
        if (FX.glow > 0.3) glow(ctx, x, y + yy, 6, p.lit, 0.12 * Math.sin(u * Math.PI));
        break;
      }
      case 'jenseits': { // Lichtring: Ellipse aus Punkten, ein heller Bogen kreist langsam
        const R = 7 + Math.floor(a * 6), n = 28;
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2, d = Math.cos(ang - t * 0.4 - a * 6);
          px(Math.round(Math.cos(ang) * R), Math.round(Math.sin(ang) * R * 0.45), 1, 1, rgba(d > 0.7 ? p.hi : p.mid, d > 0.7 ? 0.65 : 0.25));
        }
        for (let k = 0; k < 10; k++) px(-6 + Math.floor(k / 2), -14 + k, 2, 1, rgba(p.hi, 0.08));
        break;
      }
    }
  }

  /** Kanten und kleine Animationen (nach caveLife, vor den Krümeln). */
  renderFront(ctx: Ctx) {
    const g = this.g, f = g.field, t = g.time;
    if (g.zoom < 0.9) return;
    const v = this.visible();
    if (!v) return;
    const free = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
    const rock = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && f.isAlive(i) && !f.special[i]; };
    let lights = 0;
    for (let y = v.r0; y <= v.r1; y++) {
      const dk = f.rowDepth(y) * 1000 + f.layer * 37 + y;
      for (let x = v.c0; x <= v.c1; x++) {
        if (!free(x, y)) continue;
        const st = deepStyleOf(g.scenery.caveCell(x, y).id);
        if (!st) continue;
        const L = f.left + x * BLOCK, T = y * BLOCK;
        if (y > 0 && rock(x, y - 1)) {
          const k = edgePick(h3(x, dk, 101), 0.62, 3);
          if (k >= 0) this.ceiling(ctx, st, k, L, T, x, y, dk, t);
        }
        if (y < f.rows - 1 && rock(x, y + 1)) {
          const k = edgePick(h3(x, dk, 111), 0.7, 3);
          if (k >= 0 && this.floor(ctx, st, k, L, T + BLOCK, x, dk, t) && lights < 40) {
            lights++;
            g.ambience.lights.push([L + 8, T + BLOCK - 2, 22]);
          }
        }
        // Wand: eine Seite Fels
        const wl = x > 0 && rock(x - 1, y), wr = x < f.cols - 1 && rock(x + 1, y);
        if (wl !== wr && h3(x, dk, 121) < 0.5) this.wall(st, wl ? L : L + BLOCK, T, wl ? 1 : -1, x, dk, t);
      }
    }
    BATCH.flush(ctx);
  }

  // ---------------- Rückwand ----------------
  /**
   * Runde 51 (Wunsch der Person: keine Bäume und kein Himmel in der Mine): Höhlen-Fassungen statt totem Baum,
   * Sternbild und Schwebe-Insel. Gibt true zurück, wenn gezeichnet.
   */
  private caveBig(ctx: Ctx, st: DeepStyle, x: number, y: number, t: number, a: number, b: number): boolean {
    const p = PAL[st], px = (dx: number, dy: number, w: number, h: number, c: string) => fill(c, x + dx, y + dy, w, h);
    if (st === 'asche') { // Aschekegel: Tropfstein vom Boden, linke Kante hell, Glut im Fuß
      const H = 14 + Math.floor(a * 10), W = 6 + Math.floor(b * 4);
      for (let j = 0; j < H; j++) {
        const w = Math.max(1, Math.round(W * (1 - j / H) ** 0.8));
        px(-Math.floor(w / 2), H / 2 - j, w, 1, rgba(p.mid, 0.4));
        px(-Math.floor(w / 2), H / 2 - j, 1, 1, rgba(p.hi, 0.3));
        if (w > 2) px(Math.ceil(w / 2) - 1, H / 2 - j, 1, 1, rgba(p.lo, 0.5));
      }
      const s = breathe(t, 7, b);
      px(-1, H / 2 - 2, 2, 1, rgba(p.lit, 0.2 + 0.4 * s));
      if (FX.glow > 0.3) glow(ctx, x, y + H / 2 - 2, 5, p.lit, 0.14 * s);
      return true;
    }
    if (st === 'obsidian') { // Glas-Druse in der Wand: dunkle Mulde, darin drei Splitter mit Licht- und Schattenseite
      if ((a * 97) % 1 < 0.6) return true; // selten, sonst wirkt sie wie ein Stempel
      const n = 8 + Math.floor(b * 6);
      for (let j = -n; j <= n; j++) {
        const w = Math.round(n * 1.25 * Math.sqrt(Math.max(0, 1 - (j / n) ** 2)) + (h3(j, a * 71, 5) - 0.5) * 2.4);
        if (w > 0) { px(-w, j, w * 2, 1, rgba(p.lo, 0.26)); px(-w, j, 1, 1, rgba('8,4,14', 0.3)); if (j > 0) px(w - 1, j, 1, 1, rgba(p.mid, 0.2)); }
      }
      for (let k = 0; k < 3; k++) {
        const H = k === 1 ? 12 + Math.floor(a * 5) : 6 + Math.floor(h3(k, b * 31, 6) * 5), B = k === 1 ? 5 : 3, X = (k - 1) * 6 + Math.floor(b * 2), L = (k - 1) * 0.22 + (b - 0.5) * 0.12;
        for (let j = 0; j < H; j++) {
          const w = Math.min(B, Math.max(1, Math.round((H - j) * 0.7))), xx = Math.round(X + L * j - w / 2), yy = n - 3 - j - (k === 1 ? 0 : 1);
          px(xx, yy, w, 1, rgba(p.mid, 0.42)); px(xx, yy, 1, 1, rgba(p.hi, 0.42));
          if (w > 2) { px(xx + w - 1, yy, 1, 1, rgba('10,5,18', 0.6)); px(xx + w - 2, yy, 1, 1, rgba(p.lo, 0.6)); }
        }
      }
      for (let k = -2; k < 3; k++) px(k * 4 - 1 + Math.floor(a * 2), n - 3, 3, 2, rgba('14,8,24', 0.45)); // Geröll am Fuß
      px(Math.floor(b * 2), n - 12, 1, 2, rgba(p.hi, 0.15 + 0.4 * breathe(t, 8, a)));
      return true;
    }
    if (st === 'stern') { // Goldader im Fels: schräger Gang mit Körnern, die nacheinander glimmen
      const n = 12 + Math.floor(a * 10);
      let yy = 0;
      for (let k = 0; k < n; k++) {
        yy += h3(k, a * 71, 3) < 0.35 ? 1 : h3(k, a * 71, 3) > 0.8 ? -1 : 0;
        px(k - n / 2, yy, 1, 2, rgba(p.lo, 0.6));
        if (k % 3 === 1) { const s = breathe(t, 8, a + k * 0.07); px(k - n / 2, yy, 1, 1, rgba(p.mid, 0.3 + 0.45 * s)); }
      }
      return true;
    }
    if (st === 'leere') { // hängender Kristall-Zapfen von einem Felsvorsprung, Glanz wandert hinab
      const H = 12 + Math.floor(a * 10), W = 4 + Math.floor(b * 3);
      px(-W, -H / 2 - 2, W * 2 + 1, 2, rgba(p.lo, 0.7));
      for (let j = 0; j < H; j++) {
        const w = Math.max(1, Math.round(W * (1 - j / H)));
        px(-Math.floor(w / 2), j - H / 2, w, 1, rgba(p.mid, 0.34));
        px(-Math.floor(w / 2), j - H / 2, 1, 1, rgba(p.hi, 0.3));
      }
      const u = (t * 0.1 + a) % 1, j = Math.floor(u * H);
      px(0, j - H / 2, 1, 1, rgba(p.hi, 0.5 * Math.sin(u * Math.PI)));
      return true;
    }
    return false;
  }

  /** Kleine Höhlen-Fassungen für Aschefeld, Sternenader und Leere (Runde 51). */
  private caveBack(st: DeepStyle, x: number, y: number, t: number, a: number, b: number): boolean {
    const p = PAL[st], px = (dx: number, dy: number, w: number, h: number, c: string) => fill(c, x + dx, y + dy, w, h);
    if (st === 'asche') { // kleiner Aschekegel
      const h = 4 + Math.floor(a * 4);
      for (let j = 0; j < h; j++) { const w = Math.max(1, Math.round(4 * (1 - j / h))); px(-Math.floor(w / 2), 3 - j, w, 1, rgba(p.mid, 0.38)); }
      const s = breathe(t, 6 + b * 5, a);
      px(0, 3, 1, 1, rgba(p.lit, 0.12 + 0.4 * s));
      return true;
    }
    if (st === 'stern') { // Goldkörner im Fels
      for (let k = 0; k < 3; k++) { const s = breathe(t, 7, a + k * 0.3); px(k * 2 - 2, (k * 5 + Math.floor(a * 7)) % 3 - 1, 1, 1, rgba(p.mid, 0.2 + 0.45 * s)); }
      return true;
    }
    if (st === 'leere' && a < 0.45) { // Kristallsplitter in der Wand
      px(0, -3, 1, 4, rgba(p.mid, 0.4)); px(1, -2, 1, 3, rgba(p.mid, 0.3)); px(0, -3, 1, 1, rgba(p.hi, 0.2 + 0.4 * breathe(t, 6, b)));
      return true;
    }
    return false;
  }

  private back(ctx: Ctx, st: DeepStyle, x: number, y: number, t: number, a: number, b: number) {
    if (this.g.scenery.caveOnly && this.caveBack(st, x, y, t, a, b)) return;
    const p = PAL[st];
    const px = (dx: number, dy: number, w: number, h: number, c: string) => fill(c, x + dx, y + dy, w, h);
    switch (st) {
      case 'eis': {
        // Frostblume: Stern aus 4 Ärmchen, ein Glanzpunkt kreist langsam
        const c = rgba(p.mid, 0.28), r = 2 + Math.floor(a * 3);
        px(-r, 0, r * 2 + 1, 1, c); px(0, -r, 1, r * 2 + 1, c);
        px(-1, -1, 1, 1, c); px(1, 1, 1, 1, c); px(1, -1, 1, 1, c); px(-1, 1, 1, 1, c);
        const s = breathe(t, 6 + b * 4, a);
        px(0, 0, 1, 1, rgba(p.hi, 0.25 + 0.45 * s));
        break;
      }
      case 'obsidian': {
        // Glasfacette: schräge Kante, ein Lichtstreif wandert langsam hinab
        const n = 5 + Math.floor(a * 5);
        for (let k = 0; k < n; k++) px(k - n / 2, k - n / 2, 1, 1, rgba(p.mid, 0.4));
        const P = 7 + b * 5, ph = ((t + a * P) % P) / 1.6;
        if (ph < 1) { const k = Math.floor(ph * n); px(k - n / 2, k - n / 2, 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.6)); }
        break;
      }
      case 'riss': case 'leere': {
        if (st === 'leere' && a < 0.45) {
          // schwebender Felsbrocken: hebt und senkt sich sanft
          const bob = Math.round(Math.sin(t * 0.7 + b * 6) * 1.5), w = 4 + Math.floor(b * 4);
          px(-w / 2, bob, w, 2, rgba(p.mid, 0.3)); px(-w / 2 + 1, bob + 2, w - 2, 1, rgba(p.mid, 0.25));
          px(-w / 2, bob, w, 1, rgba(p.mid, 0.35));
          px(0, bob + 4 + Math.round(Math.sin(t * 1.3 + b * 9)), 1, 1, rgba(p.hi, 0.35));
          break;
        }
        // Sternriss: gezackte dunkle Linie mit Sternchen darin
        const n = 4 + Math.floor(a * 4);
        let yy = 0;
        for (let k = 0; k < n; k++) { yy += h3(k, a * 100, 3) < 0.5 ? 1 : 0; px(k - 2, yy - 2, 1, 1, rgba(p.lo, 0.8)); }
        for (let k = 0; k < 2; k++) {
          const s = breathe(t, 5 + k * 2 + b * 3, a + k * 0.37);
          px(k * 2 - 1, k - 1, 1, 1, rgba(p.hi, 0.15 + 0.55 * s));
        }
        break;
      }
      case 'magma': case 'kern': case 'urfeuer': {
        // Glutader im Fels: verzweigte Linie, die ruhig atmet
        const s = breathe(t, 5 + b * 4, a), al = 0.25 + 0.3 * s;
        const n = 5 + Math.floor(a * 4);
        let xx = 0;
        for (let k = 0; k < n; k++) { xx += h3(k, b * 100, 5) < 0.4 ? -1 : h3(k, b * 100, 5) > 0.7 ? 1 : 0; px(xx, k - 3, 1, 1, rgba(p.mid, al)); }
        px(xx + 1, n - 3, 2, 1, rgba(p.mid, al * 0.8));
        if (st !== 'magma' && FX.glow > 0.3) glow(ctx, x, y, 7, p.lit, 0.12 * s);
        break;
      }
      case 'asche': {
        // verkohlter Baumstumpf / Ast-Silhouette, ein Glutpunkt glimmt
        const h = 4 + Math.floor(a * 4);
        px(0, -h + 3, 1, h, rgba(p.mid, 0.4)); px(-2, -h + 4, 2, 1, rgba(p.mid, 0.4)); px(1, -h + 5, 2, 1, rgba(p.mid, 0.4));
        const s = breathe(t, 6 + b * 5, a);
        px(0, 1, 1, 1, rgba(p.lit, 0.15 + 0.45 * s));
        break;
      }
      case 'stern': {
        // kleines Sternbild: 3 Punkte, dünn verbunden, leuchten nacheinander sanft auf
        const pts = [[-4, -2], [0, 1], [4, -1]];
                px(-3, -1, 3, 1, rgba(p.mid, 0.13)); px(1, 0, 3, 1, rgba(p.mid, 0.13));
        pts.forEach(([dx, dy], k) => { const s = breathe(t, 7, a + k * 0.3); px(dx, dy, 1, 1, rgba(p.hi, 0.2 + 0.55 * s)); });
        break;
      }
      case 'herz': {
        // Herzader: weiche Kurve, ein Lichtpunkt wandert daran entlang (Puls ohne Blinken)
        const n = 8;
        for (let k = 0; k < n; k++) px(k - 4, Math.round(Math.sin(k * 0.8 + a * 6) * 1.5), 1, 1, rgba(p.mid, 0.3));
        const u = ((t * 0.35 + a) % 1) * n, k = Math.floor(u);
        px(k - 4, Math.round(Math.sin(k * 0.8 + a * 6) * 1.5), 1, 1, rgba(p.hi, 0.55 * Math.sin((u / n) * Math.PI)));
        break;
      }
      case 'jenseits': {
        // schräger Lichtstrahl von oben, langsam an- und abschwellend
        const s = breathe(t, 9 + b * 4, a), al = 0.06 + 0.1 * s;
        for (let k = 0; k < 9; k++) px(-4 + Math.floor(k / 2), k - 6, 2, 1, rgba(p.hi, al));
        px(0, 3, 1, 1, rgba(p.hi, 0.2 + 0.4 * s));
        break;
      }
    }
  }

  // ---------------- Decke ----------------
  private ceiling(ctx: Ctx, st: DeepStyle, k: number, L: number, T: number, x: number, y: number, dk: number, t: number) {
    const p = PAL[st], h = h3(x, dk, 102), sx = L + 2 + Math.floor(h * 11);
    const len = 3 + Math.floor(h3(x, dk, 103) * 5);
    const px = (xx: number, yy: number, w: number, hh: number, c: string) => fill(c, xx, yy, w, hh);
    switch (st) {
      case 'eis':
        if (k < 2) { // Eiszapfen: breit oben, spitz unten, heller Rand
          px(sx, T, 3, Math.max(1, len - 3), rgba(p.mid, 0.9)); px(sx + 1, T, 1, len, rgba(p.mid, 0.9));
          px(sx, T, 1, Math.max(1, len - 3), rgba(p.hi, 0.7));
          const s = breathe(t, 8, h);
          px(sx + 1, T + len - 1, 1, 1, rgba(p.hi, 0.3 + 0.5 * s));
          if (k === 0) this.drop(ctx, sx + 1, T + len, x, y, dk, t, p.hi, false);
        } else if (this.organic) { for (const [rx, dy, w, tone] of seamRuns(L, y, 145, 0.25)) px(rx, T - dy, w, 1, rgba(tone === 1 ? p.mid : p.hi, 0.45)); }
        else px(L, T, BLOCK, 1, rgba(p.hi, 0.45)); // Frostkante
        break;
      case 'obsidian': case 'riss':
        if (k < 2) { // Glasspitze, Schimmer wandert hinab
          px(sx, T, 2, Math.max(1, len - 2), rgba(p.lo, 0.95)); px(sx, T, 1, len, rgba(p.lo, 0.95));
          px(sx + 1, T, 1, Math.max(1, len - 2), rgba(p.mid, 0.9));
          const P = 6 + h * 5, ph = ((t + h * P) % P) / 1.4;
          if (ph < 1) px(sx, T + Math.floor(ph * len), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.8));
        } else if (st === 'riss') { // Sternenstaub rieselt
          const P = 4 + h * 3, ph = ((t + h * P) % P) / P;
          px(sx, T + 2 + Math.floor(ph * 12), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.6));
        }
        break;
      case 'magma': case 'kern': case 'urfeuer':
        if (k === 0) { // Lava-Tropfen: wächst glühend, fällt, zischt
          px(sx - 1, T, 3, 1, rgba(p.mid, 0.6));
          this.drop(ctx, sx, T + 1, x, y, dk, t, p.mid, true);
        } else { // Glutnaht an der Decke
          const s = breathe(t, 5 + h * 3, h);
          px(L + 1, T, BLOCK - 2, 1, rgba(p.mid, 0.35 + 0.35 * s));
          px(sx, T + 1, 2, 1, rgba(p.hi, 0.2 + 0.3 * s));
        }
        break;
      case 'asche':
        if (k < 2) { // Ruß-Zapfen
          px(sx, T, 2, Math.max(1, len - 2), rgba(p.lo, 0.9)); px(sx, T, 1, len, rgba(p.lo, 0.9));
        } else { // Ascheflocke löst sich und segelt
          const P = 5 + h * 4, ph = ((t + h * P) % P) / P;
          const fx = sx + Math.round(Math.sin(ph * 9 + h * 7) * 2);
          px(fx, T + 1 + Math.floor(ph * 18), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.55));
        }
        break;
      case 'stern':
        if (k < 2) { // hängender Sternkristall an einem Faden
          px(sx + 1, T, 1, len - 2, rgba(p.lo, 0.8));
          const yy = T + len - 2, s = breathe(t, 6 + h * 3, h);
          px(sx, yy, 3, 1, rgba(p.mid, 0.9)); px(sx + 1, yy - 1, 1, 3, rgba(p.mid, 0.9)); px(sx + 1, yy, 1, 1, rgba(p.hi, 0.5 + 0.5 * s));
          if (FX.glow > 0.3) glow(ctx, sx + 1.5, yy + 0.5, 6, p.lit, 0.2 + 0.15 * s);
        }
        break;
      case 'leere': { // violette Ranke, schwingt langsam
        const sw = Math.sin(t * 0.8 + h * 8);
        for (let j = 0; j < len + 2; j++) px(sx + Math.round(sw * (j / (len + 2)) * 2), T + j, 1, 1, rgba(j % 3 ? p.mid : p.hi, 0.6 - j * 0.04));
        break;
      }
      case 'herz': { // fleischige Ranke mit Knospe
        const sw = Math.sin(t * 0.6 + h * 8);
        for (let j = 0; j < len + 1; j++) px(sx + Math.round(sw * (j / (len + 1)) * 1.5), T + j, 2, 1, rgba(p.mid, 0.8));
        const bx = sx + Math.round(sw * 1.5), s = breathe(t, 4.5, h);
        px(bx, T + len + 1, 2, 2, rgba(p.hi, 0.45 + 0.35 * s));
        break;
      }
      case 'jenseits': { // Lichtfunke sinkt langsam herab
        if (k < 2) { px(sx, T, 2, 1, rgba(p.mid, 0.6)); px(sx, T + 1, 1, 2, rgba(p.hi, 0.6)); }
        const P = 6 + h * 4, ph = ((t + h * P) % P) / P;
        px(sx + Math.round(Math.sin(ph * 6) * 2), T + 3 + Math.floor(ph * 14), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.7));
        break;
      }
    }
  }

  /** Tropfen (Eis = Schmelzwasser, Lava = glühend mit Zisch-Wölkchen), fällt bis zum nächsten Boden. */
  private drop(ctx: Ctx, sx: number, top: number, x: number, y: number, dk: number, t: number, col: string, lava: boolean) {
    const f = this.g.field;
    let fy = y;
    while (fy < f.rows - 1 && fy - y < 10) { const j = f.at(x, fy + 1); if (j < 0 || f.isAlive(j) || f.solid[j]) break; fy++; }
    const floorY = (fy + 1) * BLOCK - 1, dist = Math.max(4, floorY - top);
    const tf = Math.sqrt((2 * dist) / 260);
    const grow = (lava ? 2.6 : 1.8) + h3(x, dk, 104) * 2, rest = 2 + h3(x, dk, 105) * 5;
    const P = grow + tf + 0.5 + rest, ph = (t + h3(x, dk, 106) * P) % P;
    if (ph < grow) {
      const k = ph / grow;
      fill(rgba(col, 0.3 + 0.6 * k), sx, top, 1, k > 0.6 ? 2 : 1);
      if (lava && FX.glow > 0.3) glow(ctx, sx + 0.5, top + 1, 4, '255,140,60', 0.25 * k);
    } else if (ph < grow + tf) {
      const s = ph - grow;
      fill(rgba(col, 0.95), sx, Math.round(top + 130 * s * s), 1, 2);
    } else if (ph < grow + tf + 0.5 && FX.count > 0.3) {
      const s = (ph - grow - tf) / 0.5, a = 1 - s;
      if (lava) { // Zisch-Wölkchen steigt auf
        fill(rgba('200,180,180', 0.35 * a), sx - 1, floorY - 2 - Math.round(s * 5), 3, 1);
        fill(rgba('255,170,80', 0.8 * a), sx, floorY, 1, 1);
      } else {
        const w = Math.round(1 + s * 3), cc = rgba(col, 0.7 * a);
        fill(cc, sx - w, floorY - Math.round(Math.sin(s * Math.PI) * 2), 1, 1);
        fill(cc, sx + w, floorY - Math.round(Math.sin(s * Math.PI) * 2), 1, 1);
      }
    }
  }

  // ---------------- Boden ----------------
  /** Gibt true zurück, wenn das Detail leuchtet (dann bekommt es etwas Licht in der Dunkelheit). */
  private floor(ctx: Ctx, st: DeepStyle, k: number, L: number, B: number, x: number, dk: number, t: number): boolean {
    const p = PAL[st], h = h3(x, dk, 112), sx = L + 2 + Math.floor(h * 9);
    const px = (xx: number, yy: number, w: number, hh: number, c: string) => fill(c, xx, yy, w, hh);
    switch (st) {
      case 'eis':
        if (this.organic) { // Frostkruste in Stücken, hier und da ein Glitzer-Pixel
          for (const [rx, dy, w, tone] of seamRuns(L, dk, 140, 0.22)) px(rx, B - 1 + dy, w, 1, rgba(tone === 1 ? p.mid : p.hi, tone === 2 ? 0.75 : 0.5));
        } else px(L, B - 1, BLOCK, 1, rgba(p.hi, 0.55)); // Frostkruste
        if (k === 0) { px(sx, B - 2, 3, 1, rgba(p.hi, 0.7)); px(sx + 1, B - 3, 1, 1, rgba(p.hi, 0.5)); } // Schneehäufchen
        else if (k === 1) { px(sx, B - 4, 1, 3, rgba(p.mid, 0.9)); px(sx + 1, B - 3, 1, 2, rgba(p.hi, 0.7)); } // Eiskristall
        return false;
      case 'obsidian': case 'riss':
        if (k < 2) {
          px(sx, B - 3, 1, 2, rgba(p.lo, 0.95)); px(sx + 1, B - 4, 1, 3, rgba(p.mid, 0.9)); px(sx + 2, B - 2, 1, 1, rgba(p.lo, 0.95));
          const P = 6 + h * 4, ph = ((t + h * P) % P) / 1.2;
          if (ph < 1) px(sx + 1, B - 4 + Math.floor(ph * 3), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.8));
        } else if (st === 'riss') { // Sternsand glimmt
          const s = breathe(t, 5, h);
          px(sx, B - 1, 1, 1, rgba(p.hi, 0.2 + 0.5 * s)); px(sx + 4, B - 1, 1, 1, rgba(p.hi, 0.2 + 0.5 * (1 - s)));
        }
        return false;
      case 'magma': case 'kern': case 'urfeuer': {
        // glühende Naht mit dunklen Krusten-Schollen, die Glut atmet
        const s = breathe(t, 4 + h * 3, h);
        if (this.organic) { // Glut nur in Rissen zwischen Krusten, heller Kern selten, kein Strich über alles
          for (const [rx, dy, w, tone] of seamRuns(L, dk, 150, 0.34)) {
            if (tone === 1) px(rx, B - 1 + dy, w, 1, rgba(p.lo, 0.9));
            else px(rx, B - 1 + dy, w, 1, rgba(tone === 2 ? p.hi : p.mid, tone === 2 ? 0.35 + 0.3 * s : 0.4 + 0.3 * s));
          }
        } else {
          px(L, B - 1, BLOCK, 1, rgba(p.mid, 0.5 + 0.35 * s));
          px(L + 1 + Math.floor(h * 4), B - 1, 3, 1, rgba(p.lo, 0.9)); px(L + 9 + Math.floor(h * 3), B - 1, 2, 1, rgba(p.lo, 0.9));
        }
        if (k === 0) { // Hitzeflimmern steigt auf
          const P = 2.6, ph = ((t + h * P) % P) / P;
          px(sx + Math.round(Math.sin(ph * 8) * 1), B - 3 - Math.floor(ph * 10), 1, 1, rgba(p.hi, Math.sin(ph * Math.PI) * 0.35));
        } else if (k === 1 && st === 'urfeuer') { // kleine Flammenzunge
          const fl = Math.round(2 + Math.sin(t * 3.1 + h * 9) * 1);
          px(sx, B - 1 - fl, 2, fl, rgba(p.mid, 0.85)); px(sx, B - 1 - Math.max(1, fl - 1), 1, Math.max(1, fl - 1), rgba(p.hi, 0.8));
        }
        if (FX.glow > 0.3 && k === 0 && (!this.organic || h > 0.55)) glow(ctx, L + 8, B - 1, this.organic ? 7 : 10, p.lit, 0.14 + 0.1 * s);
        return k < 2;
      }
      case 'asche': {
        // Aschewehe (flacher Hügel) und Glutrest, der langsam glimmt
        const w = 6 + Math.floor(h * 6);
        px(sx - 2, B - 1, w, 1, rgba(p.mid, 0.9)); px(sx, B - 2, w - 4, 1, rgba(p.mid, 0.9)); px(sx + 1, B - 3, Math.max(1, w - 7), 1, rgba(p.hi, 0.5));
        if (k === 0) {
          const s = breathe(t, 5 + h * 4, h);
          px(sx + w - 3, B - 2, 1, 1, rgba(p.lit, 0.3 + 0.6 * s));
          if (FX.glow > 0.3) glow(ctx, sx + w - 2.5, B - 1.5, 4, p.lit, 0.25 * s);
          return true;
        }
        return false;
      }
      case 'stern': { // Goldsand mit Funkeln, das langsam wandert
        if (this.organic) { for (const [rx, dy, w, tone] of seamRuns(L, dk, 160, 0.3)) px(rx, B - 1 + dy, w, 1, rgba(tone === 2 ? p.hi : p.mid, tone === 1 ? 0.2 : 0.4)); }
        else px(L + 2, B - 1, BLOCK - 4, 1, rgba(p.mid, 0.35));
        const u = ((t * 0.25 + h) % 1) * (BLOCK - 4);
        px(L + 2 + Math.floor(u), B - 1, 1, 1, rgba(p.hi, 0.7 * Math.sin((u / (BLOCK - 4)) * Math.PI)));
        return false;
      }
      case 'leere': { // Kiesel schweben knapp über dem Boden
        for (let j = 0; j < 2 + k; j++) {
          const bob = Math.sin(t * (0.8 + j * 0.3) + h * 9 + j * 2) * 1.5;
          px(L + 2 + j * 5 + Math.floor(h * 3), Math.round(B - 4 - j % 2 * 2 + bob), 2, 1, rgba(j % 2 ? p.mid : p.lo, 0.85));
        }
        if (this.organic) { for (const [rx, dy, w] of seamRuns(L, dk, 170, 0.4)) px(rx, B - 1 + dy, w, 1, rgba(p.mid, 0.25)); }
        else px(L, B - 1, BLOCK, 1, rgba(p.mid, 0.25));
        return false;
      }
      case 'herz': { // Knollen, die ruhig atmen
        const s = breathe(t, 3.6, h);
        px(sx, B - 2, 3, 2, rgba(p.mid, 0.85)); px(sx + 1, B - 3, 1, 1, rgba(p.hi, 0.3 + 0.5 * s));
        if (k === 0) { px(sx + 5, B - 2, 2, 2, rgba(p.mid, 0.8)); if (FX.glow > 0.3) glow(ctx, sx + 1.5, B - 2, 5, p.lit, 0.15 * s); }
        return k === 0;
      }
      case 'jenseits': { // Prismen-Gras wiegt sich
        for (let j = 0; j < 3 + k; j++) {
          const gx = L + 2 + j * 3 + Math.floor(h * 2), sway = Math.round(Math.sin(t * 1.1 + gx * 0.7) * 1);
          const hh = 2 + Math.floor(h3(gx, dk, 113) * 3);
          px(gx, B - 1 - hh + 1, 1, hh - 1, rgba(p.mid, 0.8)); px(gx + sway, B - hh, 1, 1, rgba(p.hi, 0.85));
        }
        return false;
      }
    }
    return false;
  }

  // ---------------- Wand ----------------
  private wall(st: DeepStyle, wx: number, T: number, d: 1 | -1, x: number, dk: number, t: number) {
    const p = PAL[st], h = h3(x, dk, 122), y = T + 3 + Math.floor(h * 9);
    const at = (dx: number) => (d > 0 ? wx + dx : wx - 1 - dx);
    const px = (dx: number, yy: number, w: number, hh: number, c: string) => fill(c, d > 0 ? at(dx) : at(dx) - w + 1, yy, w, hh);
    switch (st) {
      case 'eis': px(0, y - 2, 1, 5, rgba(p.hi, 0.45)); px(1, y, 1, 1, rgba(p.hi, 0.4)); break; // Raureif
      case 'obsidian': case 'riss': { // Glas-Splitter ragt aus der Wand
        px(0, y, 3, 1, rgba(p.lo, 0.95)); px(0, y - 1, 2, 1, rgba(p.mid, 0.9));
        const s = breathe(t, 6, h);
        px(2, y, 1, 1, rgba(p.hi, 0.2 + 0.5 * s));
        break;
      }
      case 'magma': case 'kern': case 'urfeuer': { // glühender Riss in der Wand
        const s = breathe(t, 4.5 + h * 3, h);
        px(0, y - 3, 1, 3, rgba(p.mid, 0.4 + 0.4 * s)); px(1, y - 1, 1, 3, rgba(p.mid, 0.3 + 0.4 * s));
        break;
      }
      case 'asche': px(0, y, 2, 1, rgba(p.mid, 0.8)); px(0, y + 1, 1, 1, rgba(p.lo, 0.9)); break; // Ascheband
      case 'stern': { px(0, y, 2, 1, rgba(p.mid, 0.8)); const s = breathe(t, 6, h); px(0, y, 1, 1, rgba(p.hi, 0.3 + 0.6 * s)); break; } // Goldader
      case 'leere': px(0, y - 1, 1, 3, rgba(p.mid, 0.4)); break;
      case 'herz': { const s = breathe(t, 3.6, h); px(0, y - 2, 1, 5, rgba(p.mid, 0.4 + 0.3 * s)); break; }
      case 'jenseits': px(0, y, 2, 1, rgba(p.hi, 0.5)); px(0, y + 1, 1, 1, rgba(p.mid, 0.6)); break;
    }
  }
}
