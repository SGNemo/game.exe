// Kristallgrotte (Weltenbruch, Wunsch der Person 21.12., Antwort 6a). Erste Fassung mit schwebenden Kisten über
// einem Neon-Raster sah dem Vorbild zu ähnlich, die Kisten unterschieden sich nur im Bild, der Hintergrund war ein
// Stilbruch (Person 21.12. 02:32). Jetzt: eine gemütliche Höhle tief im Kern mit Tropfsteinen, Kristallen aus der Wand
// und Lagerfeuer mit Krümeln. Jedes Welt-Upgrade ist ein eigenes Ding auf einem Steinsockel (Amboss, Erz-Lore, Sanduhr,
// Splitterquelle, Vorratsregal, Kristallbaum) und wächst sichtbar mit der Stufe. Klick = Karte mit Kaufen.
// Alles echte Pixel mit dunklem Rand (Szene klein gemalt, ganzzahlig hochskaliert, Deko-Sprites aus dem Spiel).
// Nur Anzeige und Kauf; Regeln und Zahlen: data/welt.ts.
import { drawSprite, hasAnim } from '../assets';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { buyWeltUp, WELT_MAX, WELT_UPS, weltCost, weltLevel, weltUpOpen, welt, type WeltUpDef } from '../data/welt';
import { SEAL_BONUS, SEAL_MAX, WELT_STEP, weltArt } from '../data/weltfx';
import { claimWeltZiele, URSTAUB, weltZiele, type WeltZiel } from '../data/weltziele';
import { DRUSEN_PAL } from '../world/drusen';
import type { Game } from '../world/game';
import { esc } from './modal';

const SCENE_H = 135;
const OUT = '#0b0616';
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const roman = (n: number) => ROMAN[n] ?? String(n);

// ---------- kleine Pixel-Helfer ----------
type Px = (x: number, y: number, c: string) => void;
type Pal3 = [string, string, string];
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** weiches Rauschen 0..1, fest je Ort */
function noise(x: number, y: number, s: number, cell: number) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
  const sm = (t: number) => t * t * (3 - 2 * t);
  const u = sm(x / cell - gx), v = sm(y / cell - gy);
  const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Farbleiter mit Bayer-Mischung (klare Pixel, kein Verlauf) */
const ramp = (pal: string[], v: number, x: number, y: number) => {
  const f = Math.max(0, Math.min(pal.length - 1.001, v * (pal.length - 1)));
  const i = Math.floor(f);
  return pal[f - i > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? i + 1 : i];
};

/** Bild malen und danach automatisch dunkel umranden (Stil des Spiels). */
function bake(w: number, h: number, paint: (p: Px) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d')!;
  paint((x, y, col) => { g.fillStyle = col; g.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1); });
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 0;
  g.fillStyle = OUT;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++)
    if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}
/** Schattenriss (noch verborgen): gleiche Form, dunkel, mit feiner Kante oben */
function silhouette(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!d[i + 3]) continue;
    const top = y > 0 && !d[((y - 1) * w + x) * 4 + 3];
    const dark = d[i] < 20 && d[i + 1] < 12 && d[i + 2] < 30; // Umriss bleibt
    if (dark) continue;
    const [r, gg, b] = top ? [0x3a, 0x2c, 0x4c] : [0x1d, 0x14, 0x2a];
    d[i] = r; d[i + 1] = gg; d[i + 2] = b;
  }
  g.putImageData(im, 0, 0);
  return c;
}
/** Kristall-Spitze: Prisma mit Spitze, Licht links, Schatten rechts */
function crystal(p: Px, x: number, y: number, h: number, pal: Pal3, wide = false) {
  const w = wide ? 4 : 3;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (j === 0 && !(i === 1 || (wide && i === 2))) continue;
    p(x + i, y - h + 1 + j, i === 0 ? pal[0] : i === w - 1 ? pal[2] : pal[1]);
  }
}

const PINK: Pal3 = ['#ffd6f5', '#ff8adf', '#b04a9e'];
const TEAL: Pal3 = ['#d4fff4', '#5fe0c8', '#2a8a86'];
const VIOL: Pal3 = ['#e8e0ff', '#a78bff', '#5b3fb0'];
const GOLD: Pal3 = ['#fff1b8', '#ffd25a', '#b8892a'];
const EMBER: Pal3 = ['#ffe0b8', '#ff9a5a', '#b84a2a'];
const SKY: Pal3 = ['#e6f6ff', '#8fd3ff', '#4a7fb0'];
const WOOD = ['#4a2c1a', '#6b3f24', '#8a5530', '#a8703a'];
const STONE = ['#2c2238', '#3d3049', '#51425c', '#6b5a76'];
const STEEL = ['#4a4458', '#6e6880', '#9a93ad', '#d4cfe2'];

// ---------- die sechs Dinge der Grotte ----------
interface StationArt {
  w: number; h: number; accent: Pal3; glow: 'warm' | 'cool' | 'pink';
  /** festes Bild; lvl 0–8, je höher, desto voller */
  paint(p: Px, lvl: number): void;
  /** Bewegtes darüber (ohne Umriss), x/y = links oben des Dings */
  anim?(g: CanvasRenderingContext2D, x: number, y: number, t: number, lvl: number): void;
}
const sparkle = (g: CanvasRenderingContext2D, x: number, y: number, a: number, col = '#fffbe8') => {
  g.globalAlpha = a; g.fillStyle = col;
  g.fillRect(x, y - 1, 1, 3); g.fillRect(x - 1, y, 3, 1);
  g.globalAlpha = 1;
};

const STATIONS: Record<string, StationArt> = {
  // Urkraft: Amboss auf Holzklotz, Hammer lehnt daneben, Glut-Kristalle wachsen auf dem Amboss
  kraft: { w: 27, h: 22, accent: EMBER, glow: 'warm', paint(p, lvl) {
    for (let y = 15; y < 22; y++) for (let x = 4; x < 20; x++)
      p(x, y, y === 15 ? WOOD[3] : (x * 7 + y * 3) % 11 === 0 ? WOOD[0] : ramp(WOOD, 0.62 - (y - 15) * 0.07 - (x > 17 ? 0.25 : 0), x, y));
    for (let x = 6; x < 18; x += 4) p(x, 17 + (x % 3), WOOD[0]);
    const rows: [number, number, number][] = [[14, 6, 18], [13, 7, 17], [12, 9, 15], [11, 9, 15], [10, 7, 17], [9, 3, 21], [8, 2, 23], [7, 2, 25], [6, 2, 24]];
    for (const [y, a, b] of rows) for (let x = a; x < b; x++)
      p(x, y, y === 6 ? STEEL[3] : ramp(STEEL, 0.7 - (x - a) / (b - a) * 0.4 - (y > 9 ? 0.15 : 0), x, y));
    p(4, 7, STEEL[3]); p(21, 8, STEEL[0]);
    for (let y = 9; y < 21; y++) p(23 + Math.floor((21 - y) / 5), y, y % 3 ? WOOD[2] : WOOD[1]); // Stiel
    for (let x = 23; x < 28; x++) for (let y = 6; y < 9; y++) p(x, y, y === 6 ? STEEL[3] : y === 8 ? STEEL[0] : STEEL[1]);
    if (lvl > 0) crystal(p, 9, 5, 2 + Math.min(4, Math.ceil(lvl / 2)), EMBER, lvl >= 5);
    if (lvl >= 3) crystal(p, 15, 5, 2 + Math.min(3, Math.floor(lvl / 3)), EMBER);
    if (lvl >= 7) crystal(p, 5, 5, 3, EMBER);
  }, anim(g, x, y, t, lvl) {
    const n = 1 + Math.min(4, lvl);
    for (let i = 0; i < n; i++) {
      const k = (t * 0.6 + i / n) % 1;
      g.globalAlpha = 0.9 * (1 - k);
      g.fillStyle = k < 0.4 ? '#ffe0b8' : '#ff9a5a';
      g.fillRect(Math.round(x + 12 + Math.sin(i * 2.3 + t) * 4), Math.round(y + 3 - k * 12), 1, 1);
    }
    g.globalAlpha = 1;
  } },
  // Urglanz: Erz-Lore auf Schienen, der Goldhaufen wird mit jeder Stufe höher
  glanz: { w: 26, h: 21, accent: GOLD, glow: 'warm', paint(p, lvl) {
    for (let x = 0; x < 26; x++) { p(x, 20, WOOD[1]); if (x % 5 === 1) p(x, 19, WOOD[2]); p(x, 18, STEEL[2]); }
    for (let y = 9; y < 16; y++) {
      const a = 3 + Math.floor((y - 9) / 4), b = 23 - Math.floor((y - 9) / 4);
      for (let x = a; x < b; x++) p(x, y, y === 9 ? WOOD[3] : x === a ? WOOD[3] : x === b - 1 ? WOOD[0] : y === 12 ? STEEL[1] : ramp(WOOD, 0.62 - (y - 9) * 0.05, x, y));
    }
    for (const x of [7, 13, 19]) for (let y = 10; y < 16; y += 2) p(x, y, STEEL[2]);
    for (const cx of [7, 18]) for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      p(cx + dx, 17 + dy, dx === 0 && dy === -1 ? STEEL[3] : Math.abs(dx) + Math.abs(dy) < 2 ? STEEL[1] : STEEL[0]);
    }
    const hh = 1 + Math.min(6, Math.ceil(lvl * 0.8));
    for (let x = 4; x < 22; x++) {
      const top = 9 - Math.round(hh * Math.sin(((x - 4) / 18) * Math.PI));
      for (let y = top; y < 9; y++) p(x, y, ramp(['#8a5a1a', '#b8892a', '#ffd25a', '#fff1b8'], 0.35 + (9 - y) / 10 + (hash(x, y, 3) - 0.5) * 0.5, x, y));
    }
    if (lvl >= 4) crystal(p, 11, 9 - hh, 3, GOLD);
    if (lvl >= 6) crystal(p, 15, 9 - hh + 1, 3, TEAL);
  }, anim(g, x, y, t, lvl) {
    const k = (t * 0.3) % 1, hh = 1 + Math.min(6, Math.ceil(lvl * 0.8));
    const gx = 5 + Math.round(k * 16);
    const gy = 9 - Math.round(hh * Math.sin(((gx - 4) / 18) * Math.PI));
    sparkle(g, x + gx, y + gy, Math.sin(k * Math.PI));
  } },
  // Flinke Welt: Sanduhr im Holzgestell, Sand läuft leise durch, Mondsteine je Stufe am Gestell
  tempo: { w: 15, h: 27, accent: SKY, glow: 'cool', paint(p, lvl) {
    for (let x = 0; x < 15; x++) { p(x, 0, WOOD[3]); p(x, 1, WOOD[1]); p(x, 25, WOOD[3]); p(x, 26, WOOD[1]); }
    for (let y = 2; y < 25; y++) { p(1, y, y % 4 ? WOOD[2] : WOOD[3]); p(13, y, WOOD[0]); }
    for (let y = 2; y < 25; y++) {
      const hw = Math.max(1, Math.min(5, Math.round(Math.abs(y - 13) * 0.5)));
      for (let x = 7 - hw; x <= 7 + hw; x++) p(x, y, x === 7 - hw ? '#cfe6ff' : x === 7 + hw ? '#1f2944' : '#2d3a5c');
    }
    for (let i = 0; i < Math.min(lvl, 8); i++) { p(13, 4 + i * 2.5, SKY[1]); }
  }, anim(g, x, y, t) {
    const cyc = (t / 20) % 1;
    g.fillStyle = '#ffe9a8';
    for (let yy = 3; yy < 25; yy++) {
      const hw = Math.max(1, Math.min(5, Math.round(Math.abs(yy - 13) * 0.5))) - 1;
      const top = yy < 13 && yy >= 4 + cyc * 8, bot = yy > 13 && yy >= 24 - cyc * 9;
      if ((top || bot) && hw > 0) g.fillRect(x + 7 - hw + 1, y + yy, hw * 2 - 1, 1);
    }
    for (let yy = 13; yy < 24 - cyc * 9; yy++) if ((yy + Math.floor(t * 8)) % 2) g.fillRect(x + 7, y + yy, 1, 1);
  } },
  // Splitterquelle: Steinbecken mit Druse, rosa Splitter springen heraus
  splitter: { w: 28, h: 20, accent: PINK, glow: 'pink', paint(p, lvl) {
    for (let y = 12; y < 20; y++) {
      const inset = y < 14 ? 14 - y : 0;
      for (let x = 1 + inset; x < 27 - inset; x++) p(x, y, y === 12 ? STONE[3] : ramp(STONE, 0.75 - (y - 12) * 0.08 - (x > 24 ? 0.2 : 0) + (hash(x, y, 9) - 0.5) * 0.3, x, y));
    }
    for (let x = 4; x < 24; x++) p(x, 13, x % 6 ? '#3a6aa0' : '#7fd0ff');
    for (let y = 4; y < 13; y++) for (let x = 8; x < 20; x++) {
      const r = Math.hypot((x - 13.5) / 5.5, (y - 12) / 7.5);
      if (r < 1) p(x, y, r > 0.78 ? STONE[2] : r > 0.6 ? '#5a2a5a' : '#2a1030');
    }
    const n = 2 + Math.min(5, lvl);
    for (let i = 0; i < n; i++) crystal(p, 10 + Math.round((i / Math.max(1, n - 1)) * 6), 12, 3 + ((i * 5) % 4) + (lvl >= 6 ? 1 : 0), PINK);
  }, anim(g, x, y, t, lvl) {
    const n = 2 + Math.min(4, Math.ceil(lvl / 2));
    for (let i = 0; i < n; i++) {
      const k = (t * 0.45 + i / n) % 1;
      const dx = (i % 2 ? 1 : -1) * (3 + i * 1.5) * k, dy = -14 * k + 18 * k * k;
      g.fillStyle = i % 3 ? '#ff8adf' : '#ffd6f5';
      g.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
      g.fillRect(Math.round(x + 14 + dx), Math.round(y + 6 + dy), 1, 2);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#d4f0ff'; g.fillRect(x + 5 + Math.floor((t * 3) % 17), y + 13, 1, 1);
  } },
  // Splittervorrat: Holzregal mit Einmachgläsern, je Stufe ein volles Glas mehr
  vorrat: { w: 26, h: 26, accent: PINK, glow: 'pink', paint(p, lvl) {
    for (let y = 2; y < 24; y++) for (let x = 2; x < 24; x++) if (y !== 12 && y !== 13) p(x, y, (x * 3 + y * 7) % 17 === 0 ? '#22140c' : y % 5 === 0 ? '#2e1c12' : '#3a2416');
    for (let y = 0; y < 26; y++) { p(0, y, WOOD[3]); p(1, y, WOOD[2]); p(24, y, WOOD[1]); p(25, y, WOOD[0]); }
    for (const sy of [0, 12, 24]) for (let x = 0; x < 26; x++) { p(x, sy, WOOD[3]); p(x, sy + 1, WOOD[1]); }
    const jars = Math.min(8, lvl);
    const slots: [number, number][] = [[3, 12], [9, 12], [15, 12], [20, 12], [3, 24], [9, 24], [15, 24], [20, 24]];
    slots.forEach(([jx, jy], i) => {
      const full = i < jars;
      if (!full && i >= Math.max(2, jars + 1)) return; // leere Plätze bleiben frei, höchstens ein leeres Glas
      for (let y = jy - 7; y < jy; y++) for (let x = jx; x < jx + 4; x++) {
        if (y === jy - 7) { p(x, y, full ? '#c08a4a' : '#5a4436'); continue; }
        p(x, y, x === jx ? '#8fa8c8' : full && y >= jy - 5 ? (x === jx + 1 ? '#ffd6f5' : (x + y) % 3 ? '#ff8adf' : '#b04a9e') : '#2a2a40');
      }
    });
  }, anim(g, x, y, t, lvl) {
    const jars = Math.min(8, lvl);
    if (!jars) return;
    const slots = [[3, 12], [9, 12], [15, 12], [20, 12], [3, 24], [9, 24], [15, 24], [20, 24]];
    const i = Math.floor(t * 0.7) % jars, k = (t * 0.7) % 1;
    sparkle(g, x + slots[i][0] + 2, y + slots[i][1] - 4, Math.sin(k * Math.PI) * 0.8, '#ffe6fa');
  } },
  // Kristallquelle: kleiner Kristallbaum, die Krone wird mit jeder Stufe voller
  quelle: { w: 28, h: 32, accent: VIOL, glow: 'cool', paint(p, lvl) {
    for (let x = 7; x < 21; x++) for (let y = 29; y < 32; y++) p(x, y, ramp(STONE, 0.65 - (y - 29) * 0.15 + (hash(x, y, 4) - 0.5) * 0.4, x, y));
    for (let y = 13; y < 29; y++) { const w = y > 25 ? 4 : 3; for (let i = 0; i < w; i++) p(13 + i - (y > 25 ? 1 : 0), y, i === 0 ? WOOD[2] : i === w - 1 ? WOOD[0] : WOOD[1]); }
    const branch = (x0: number, y0: number, dx: number, len: number) => { for (let i = 0; i < len; i++) p(x0 + dx * i, y0 - Math.floor(i * 0.7), i < 2 ? WOOD[1] : WOOD[0]); };
    branch(13, 20, -1, 8); branch(15, 19, 1, 8); branch(13, 15, -1, 5); branch(15, 14, 1, 5); branch(14, 13, 0, 5);
    const spots: [number, number, Pal3][] = [[5, 16, VIOL], [21, 15, TEAL], [8, 12, PINK], [18, 11, VIOL], [13, 9, GOLD], [3, 20, TEAL], [24, 19, PINK], [9, 7, VIOL], [17, 6, TEAL], [13, 4, PINK]];
    spots.slice(0, 3 + Math.min(7, lvl)).forEach(([x, y, pal], i) => crystal(p, x, y, 4 + (i % 3), pal, i % 4 === 0));
  }, anim(g, x, y, t, lvl) {
    const n = 3 + Math.min(7, lvl);
    const spots = [[6, 13], [22, 12], [9, 9], [19, 8], [14, 6], [4, 17], [25, 16], [10, 4], [18, 3], [14, 1]];
    const i = Math.floor(t * 0.8) % n, k = (t * 0.8) % 1;
    sparkle(g, x + spots[i][0], y + spots[i][1], Math.sin(k * Math.PI) * 0.9);
  } },
};

/** Steinsockel mit Stufen-Kristallen vorn (WELT_MAX Plätze) */
function paintPlinth(p: Px, w: number, lvl: number, accent: Pal3, open: boolean) {
  for (let y = 0; y < 7; y++) for (let x = 0; x < w; x++) {
    if (y === 0 && (x === 0 || x === w - 1)) continue;
    p(x, y, y === 0 ? STONE[3] : ramp(STONE, 0.72 - y * 0.08 - (x > w - 4 ? 0.22 : 0) + (hash(x, y, 7) - 0.5) * 0.25, x, y));
  }
  p(3, 3, STONE[0]); p(4, 4, STONE[0]); p(w - 6, 2, STONE[0]);
  if (!open) return;
  const gap = Math.max(2, Math.floor((w - 4) / WELT_MAX));
  const x0 = Math.round((w - gap * (WELT_MAX - 1)) / 2);
  for (let i = 0; i < WELT_MAX; i++) {
    const x = x0 + i * gap;
    if (i < lvl) { p(x, 2, accent[0]); p(x, 3, accent[1]); p(x, 4, accent[2]); }
    else p(x, 4, STONE[0]);
  }
}

/** Bild eines Dings mit Sockel (für Grotte und Karte) */
function stationImage(u: WeltUpDef, lvl: number, open: boolean): HTMLCanvasElement {
  const art = STATIONS[u.icon];
  const pw = Math.max(art.w + 4, 22);
  const img = bake(pw, art.h + 7, p => {
    const ox = Math.round((pw - art.w) / 2);
    art.paint((x, y, c) => p(x + ox, y, c), open ? lvl : 0);
    paintPlinth((x, y, c) => p(x, y + art.h, c), pw, lvl, art.accent, open);
  });
  return open ? img : silhouette(img);
}

// ---------- Runde 45: Runenwand mit den vier Zielen dieser Welt ----------
/** Zeichen je Ziel, 9×9, in den Stein gemeißelt; füllt sich mit dem Fortschritt von unten mit Kristallfarbe */
const RUNES: Record<WeltZiel['rune'], string[]> = {
  hacke: ['..#####..', '.#.....#.', '#...#...#', '....#....', '....#....', '....#....', '....#....', '...###...', '....#....'],
  druse: ['....#....', '...###...', '..##.##..', '.#.#.#.#.', '.#..#..#.', '.#..#..#.', '..#.#.#..', '..#####..', '...###...'],
  kern: ['...###...', '.##...##.', '.#..#..#.', '#..###..#', '#.##.##.#', '#..###..#', '.#..#..#.', '.##...##.', '...###...'],
  monster: ['#.......#', '##.....##', '.#######.', '.#.###.#.', '.#######.', '.##...##.', '..#####..', '.#.#.#.#.', '.........'],
  pack: ['.#######.', '.#.....#.', '.###.###.', '.#..#..#.', '.#.###.#.', '.#..#..#.', '.###.###.', '.#.....#.', '.#######.'],
  nest: ['.........', '...##....', '..####.#.', '..#######', '#..##.###', '##.....##', '#########', '.#######.', '..#####..'],
  krone: ['....#....', '#...#...#', '#..###..#', '##.###.##', '#########', '#.##.##.#', '#########', '.........', '.#######.'],
};
const SLAB_W = 72, SLAB_H = 36;
/** Steinplatte: roh behauen, oben rund gebrochen, vier Nischen, Moos und Risse (ohne Umriss) */
function paintSlab(p: Px) {
  const CUT = ['#1a1222', '#241a2e', '#3d3049', '#51425c', '#6b5a76', '#8d7a98'];
  const topAt = (x: number) => Math.round(5 - 4 * Math.sin((x / (SLAB_W - 1)) * Math.PI) + (noise(x, 3, 33, 5) - 0.5) * 3);
  const l = (y: number) => Math.round(noise(2, y, 34, 5) * 2.4), r = (y: number) => SLAB_W - 1 - Math.round(noise(9, y, 35, 5) * 2.4);
  for (let y = 0; y < SLAB_H; y++) for (let x = l(y); x <= r(y); x++) {
    const t = topAt(x);
    if (y < t) continue;
    const edge = y - t < 1 || x === l(y);
    const crack = Math.abs(noise(x, y, 36, 11) - 0.5) < 0.016;
    p(x, y, edge ? CUT[5] : x >= r(y) - 1 || y > SLAB_H - 3 ? CUT[2] : crack ? CUT[1] : ramp(CUT.slice(2, 5), 0.62 - y / SLAB_H * 0.35 + (noise(x, y, 37, 4) - 0.5) * 0.55, x, y));
  }
  for (let i = 0; i < 4; i++) { // Nischen: oben Schatten, unten Lichtkante
    const nx = 5 + i * 16;
    for (let y = 9; y < 24; y++) for (let x = nx; x < nx + 14; x++) {
      const c = (x === nx || x === nx + 13) && (y === 9 || y === 23);
      if (c) continue;
      p(x, y, y === 9 || x === nx ? CUT[0] : y === 23 || x === nx + 13 ? CUT[4] : (x * 3 + y * 5) % 17 === 0 ? CUT[2] : CUT[1]);
    }
  }
  for (let x = 2; x < SLAB_W - 3; x++) { // Moos liegt oben auf und hängt an einer Ecke herunter
    const m = noise(x, 1, 38, 6);
    if (m < 0.52) continue;
    const t = topAt(x);
    p(x, t, '#7cb06a'); p(x, t + 1, '#5c8f5a');
    if (m > 0.66) p(x, t + 2, '#3f6b4a');
  }
  for (let y = 26; y < 34; y++) if (y % 3) { p(3 + (y % 2), y, '#5c8f5a'); if (y < 31) p(SLAB_W - 5 - (y % 2), y, '#3f6b4a'); }
}

interface Station { u: WeltUpDef; art: StationArt; x: number; y: number; img: HTMLCanvasElement; key: string; hover: number; pop: number }

/** Die vier Ziele der aktuellen Welt als Zeilen mit Balken (Runenwand-Karte und Weltenbruch-Reiter). */
export function zieleHtml(game: Game): string {
  const col = weltArt(game.s)?.color ?? '#c9b8ff';
  return `<div class="wz">${weltZiele(game.s).map(z => `<div class="wz-r${z.done ? ' ok' : ''}">
    <span>${esc(z.text)}</span><em>${z.done ? 'geschafft' : `${fmt(z.have)} / ${fmt(z.goal)}`}</em><b><i class="wr-k"></i>+${fmt(z.reward)}</b>
    <u><i style="width:${Math.round((z.done ? 1 : z.have / z.goal) * 100)}%;background:var(--stripe) ${col}"></i></u></div>`).join('')}</div>`;
}

let cur: WeltRaum | null = null;
export const weltRaumOpen = () => !!cur;

export function openWeltRaum(game: Game, onClose?: () => void) {
  if (cur) return;
  cur = new WeltRaum(game, onClose);
}

class WeltRaum {
  private root: HTMLElement;
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private W = 240; private H = SCENE_H; private scale = 2;
  private st: Station[] = [];
  private sel: Station | null = null;
  private hot: Station | null = null;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private flies: { x: number; y: number; p: number; v: number }[] = [];
  private bits: { x: number; y: number; vx: number; vy: number; life: number; c: string }[] = [];
  private lamps: { x: number; y: number; kind: string; r: number }[] = [];
  private bulbs: { x: number; y: number; c: string; k: string }[] = [];
  private fire = { x: 0, y: 0 };
  private iris = 0;
  private closing = -1;
  /** Runenwand: Bild, linke obere Ecke, ausgewählt, unter der Maus */
  private slab = bake(SLAB_W, SLAB_H, paintSlab);
  private wall = { x: 0, y: 0, sel: false, hot: 0 };

  constructor(private game: Game, private onClose?: () => void) {
    claimWeltZiele(game.s);
    this.root = document.createElement('div');
    this.root.id = 'weltraum';
    this.root.innerHTML = `
      <canvas class="wr-cv"></canvas>
      <div class="wr-top"><div class="wr-lvl"><b>Weltenbruch ${roman(welt(game.s).n)}</b><small class="wr-art"></small><span class="wr-gems"></span></div>
        <button class="wr-back">◀ Zurück</button>
        <div class="wr-kris"><i class="wr-k"></i><b></b><small>Urkristalle</small></div></div>
      <div class="wr-tag" hidden></div>
      <div class="wr-card" hidden></div>
      <div class="wr-bar"></div>`;
    document.body.append(this.root);
    this.cv = this.root.querySelector('.wr-cv')!;
    this.g = this.cv.getContext('2d')!;
    game.parkOpen = true; // Welt nicht malen, solange die Grotte offen ist
    this.root.querySelector('.wr-back')!.addEventListener('click', () => this.close());
    this.cv.addEventListener('pointermove', e => this.hover(e));
    this.cv.addEventListener('pointerleave', () => { this.hot = null; this.wall.hot = 0; this.showTag(); });
    this.cv.addEventListener('click', e => this.click(e));
    addEventListener('keydown', this.onKey);
    addEventListener('resize', this.fit);
    this.fit();
    this.renderHud();
    sfx('ultra', 0.7);
    this.raf = requestAnimationFrame(this.frame);
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (this.sel || this.wall.sel) { this.select(null); return; }
    this.close();
  };

  private fit = () => {
    this.scale = Math.max(1, Math.floor(innerHeight / SCENE_H));
    this.W = Math.ceil(innerWidth / this.scale);
    this.H = Math.ceil(innerHeight / this.scale);
    this.cv.width = this.W; this.cv.height = this.H;
    this.cv.style.width = `${this.W * this.scale}px`;
    this.cv.style.height = `${this.H * this.scale}px`;
    this.root.style.setProperty('--wr', String(this.scale));
    this.layout();
    this.bakeBg();
  };

  private floorY(x: number) { return Math.round(this.H * 0.62 + Math.sin(x * 0.05) * 1.5 + (noise(x, 0, 21, 14) - 0.5) * 3); }
  /** Höhlen-Hohlraum: weiter Bogen mit welligem Rand */
  private inside(x: number, y: number) {
    const nx = (x - this.W / 2) / (this.W * 0.54), ny = (y - this.H * 0.82) / (this.H * 0.78);
    return nx * nx + ny * ny < 1 + (noise(x, y, 5, 9) - 0.5) * 0.2;
  }

  /** Dinge auf dem Boden: außen etwas weiter hinten, Mitte vorn; Lagerfeuer hinten in der Mitte */
  private layout() {
    const W = this.W, H = this.H, n = WELT_UPS.length;
    const old = new Map(this.st.map(c => [c.u.id, c]));
    // Lagerfeuer in der Mitte, die Dinge links und rechts davon im Halbkreis
    const gap = 74, side = Math.ceil(n / 2);
    const room = Math.max(side * 30, (W - gap) / 2 - 16);
    const step = room / side;
    this.st = WELT_UPS.map((u, i) => {
      const left = i < side, j = left ? i : i - side;
      const x = Math.round(left ? 16 + step * (j + 0.5) : W / 2 + gap / 2 + step * (j + 0.5));
      const out = Math.abs(x - W / 2) / (W / 2);
      const y = Math.round(H * (0.86 - out * 0.06));
      const o = old.get(u.id);
      return { u, art: STATIONS[u.icon], x, y, img: o?.img ?? document.createElement('canvas'), key: o?.key ?? '', hover: o?.hover ?? 0, pop: 0 };
    });
    this.fire = { x: Math.round(W / 2), y: Math.round(H * 0.72) };
    this.wall.x = Math.round(W / 2 - this.slab.width / 2); this.wall.y = this.floorY(W / 2) - this.slab.height + 4; // steht im Boden, lehnt an der Rückwand
    this.refreshImages();
    let a = 99;
    const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    this.flies = Array.from({ length: Math.round(W / 9) }, () => ({ x: r() * W, y: H * (0.22 + r() * 0.45), p: r() * 6.28, v: 0.25 + r() * 0.5 }));
  }

  private refreshImages() {
    const s = this.game.s;
    for (const c of this.st) {
      const open = weltUpOpen(s, c.u), lvl = weltLevel(s, c.u.id), key = `${open}:${lvl}`;
      if (key !== c.key) { c.img = stationImage(c.u, lvl, open); c.key = key; }
    }
  }

  /** Hintergrund einmal je Größe: Fels, Rückwand mit Kristall-Adern, Boden mit Moos, Deko aus dem Spiel */
  private bakeBg() {
    const W = this.W, H = this.H;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const im = g.createImageData(W, H), d = im.data;
    const put = (x: number, y: number, hex: string) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4, v = parseInt(hex.slice(1), 16);
      d[i] = v >> 16; d[i + 1] = (v >> 8) & 255; d[i + 2] = v & 255; d[i + 3] = 255;
    };
    const ROCK = ['#0f0914', '#170e1e', '#21152a', '#2c1c35', '#382542'];
    const WALL = ['#1d1328', '#261a33', '#31213f', '#3d2a4b', '#4a3457', '#57405f'];
    const EARTH = ['#1c1219', '#271922', '#33212c', '#402a37'];
    const inn: boolean[] = new Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) inn[y * W + x] = this.inside(x, y);
    const isIn = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && inn[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n1 = noise(x, y, 1, 7), n2 = noise(x, y, 2, 3);
      if (!isIn(x, y)) {
        // vorderer Fels: Brocken-Struktur aus zwei Rauschen, Fugen dunkel
        const edge = isIn(x + 1, y) || isIn(x - 1, y) || isIn(x, y + 1) || isIn(x, y - 1);
        const crack = Math.abs(noise(x, y, 11, 6) - 0.5) < 0.03;
        put(x, y, edge ? OUT : crack ? ROCK[0] : ramp(ROCK, n1 * 0.75 + n2 * 0.25, x, y));
        continue;
      }
      const fy = this.floorY(x);
      if (y >= fy) { // Boden: Erde, oben Moos mit Grasbüscheln
        const top = y - fy;
        const moss = top < 2 && noise(x, 0, 8, 6) > 0.32;
        put(x, y, moss ? (top === 0 ? '#5c8f5a' : '#3f6b4a') : top === 0 ? '#4a3340' : ramp(EARTH, 0.85 - top / (H - fy) * 0.75 + (n2 - 0.5) * 0.35, x, y));
        if (top === 0 && moss && hash(x, 3, 8) > 0.82) { put(x, y - 1, '#5c8f5a'); if (hash(x, 4, 8) > 0.5) put(x, y - 2, '#7cb06a'); }
        if (top > 3 && hash(x, y, 31) > 0.985) { put(x, y, '#5a4450'); put(x + 1, y, '#3d2a34'); } // Kiesel
        continue;
      }
      // Rückwand: zur Mitte wärmer und heller, Schichten, Felsplatten
      const mid = 1 - Math.min(1, Math.abs(x - W / 2) / (W * 0.55));
      const band = Math.sin(y * 0.4 + n1 * 5) * 0.07;
      const slab = Math.abs(noise(x * 0.6, y, 13, 8) - 0.5) < 0.025 ? -0.25 : 0;
      put(x, y, ramp(WALL, 0.18 + mid * 0.38 + (y / H) * 0.22 + band + slab + (n2 - 0.5) * 0.22, x, y));
    }
    // Lichtkante innen am Fels oben/seitlich
    for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++)
      if (isIn(x, y) && y < this.floorY(x) && (!isIn(x, y - 1) || !isIn(x - 1, y) || !isIn(x + 1, y))) put(x, y, '#4a3557');
    // Kristall-Adern auf der Rückwand (schräg, abgebrochen) mit kleinen Kristallen
    const veins: Pal3[] = [PINK, TEAL, GOLD, VIOL];
    let seed = 7;
    const r = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const pp: Px = (x, y, col) => put(Math.round(x), Math.round(y), col);
    for (let v = 0; v < Math.round(W / 22); v++) {
      const pal = veins[v % veins.length];
      let x = r() * W, y = H * (0.14 + r() * 0.38);
      const dx = r() < 0.5 ? 1 : -1, len = 12 + r() * 24;
      for (let i = 0; i < len; i++) {
        const px = Math.round(x), py = Math.round(y);
        if (isIn(px, py) && py < this.floorY(px) - 4 && hash(px, py, 77) > 0.12) {
          // Riss im Fels: dunkle Fuge, darunter helle Kante, ab und zu ein Glitzern der Ader
          put(px, py, '#140c1c'); put(px, py + 1, '#4f3a5c');
          if (i % 7 === 3) put(px, py, pal[1]);
        }
        x += dx * (0.8 + r() * 0.6); y += (r() - 0.35) * 0.9;
      }
      const cx = Math.round(x), cy = Math.round(y);
      void cx; void cy; void pp; void crystal; void pal; // keine losen Kristalle mitten auf der Wand (wirkten schwebend)
    }
    this.lamps = [];
    const inCave = (x: number, y: number) => isIn(x, y) && y < this.floorY(x);
    const ceilY = (x: number) => { let y = 0; while (y < H && !isIn(x, y)) y++; return y; };
    /** Pixel einer Form setzen: nur in der Höhle sichtbar (der Rest steckt im Fels), dunkler Rand nur zur Höhle */
    const stamp = (px: Map<string, string>) => {
      for (const k of px.keys()) {
        const [x, y] = k.split(',').map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (!px.has(`${x + dx},${y + dy}`) && inCave(x + dx, y + dy)) put(x + dx, y + dy, OUT);
      }
      for (const [k, col] of px) { const [x, y] = k.split(',').map(Number); put(x, y, col); }
    };
    // Tropfsteine: wachsen aus dem Fels der Decke (gleiches Gestein, oben breiter Ansatz, keine Kante dazwischen)
    const STAL = ['#1d1326', '#2a1c34', '#3a2846', '#4c3858', '#62506e'];
    for (let sx = 9; sx < W - 9;) {
      const cy = ceilY(sx);
      const flat = Math.abs(ceilY(sx - 4) - ceilY(sx + 4)) <= 3;
      const hw = 2 + Math.floor(hash(sx, 5, 3) * 2.6);
      if (cy > 2 && cy < H * 0.36 && flat && hash(sx, 9, 3) > 0.15) {
        const len = 4 + Math.floor(hash(sx, 6, 3) * (6 + hw * 3));
        const lean = (hash(sx, 7, 3) - 0.5) * 0.3;
        const px = new Map<string, string>();
        for (let r = -3; r <= len; r++) {
          const k = Math.max(0, r) / len;
          const w = r <= 0 ? hw + 2 : hw * Math.pow(1 - k, 0.8) + Math.max(0, 2 - r) * 0.8; // weicher Ansatz an der Decke
          const c = sx + lean * Math.max(0, r);
          const x0 = Math.round(c - w), x1 = Math.round(c + w);
          for (let x = x0; x <= x1; x++) {
            const y = cy + r;
            const t = (x - x0 + 0.5) / (x1 - x0 + 1);
            const col = ramp(STAL, 0.9 - t * 0.75 + (noise(x, y, 4, 3) - 0.5) * 0.2, x, y);
            if (inCave(x, y)) px.set(`${x},${y}`, col);
            else if (r >= -2 && x > x0 && x < x1) put(x, y, ramp(ROCK, 0.55 + (noise(x, y, 1, 7) - 0.5) * 0.3, x, y)); // Fels-Kante über dem Ansatz schließen
          }
        }
        stamp(px);
        if (hash(sx, 8, 3) > 0.45) { const tx = Math.round(sx + lean * len); put(tx, cy + len + 2, '#8fd3ff'); }
        sx += hw * 2 + 6 + Math.floor(hash(sx, 4, 3) * 9);
      } else sx += 3;
    }
    // Kristalle als klare Pixel-Säulen (helle Kante links, dunkle rechts, Spitze), schräg nur in Pixel-Treppen
    const column = (px: Map<string, string>, bx: number, by: number, h: number, w: number, shear: number, dir: number, pal: Pal3, ok: (x: number, y: number) => boolean) => {
      for (let r = 0; r < h; r++) {
        const ww = r >= h - 1 ? 1 : r >= h - 2 ? Math.max(1, w - 2) : w;
        const x0 = Math.round(bx + shear * r - (ww - 1) / 2), y = by + dir * r;
        for (let c = 0; c < ww; c++) {
          const x = x0 + c;
          if (!ok(x, y)) continue;
          let col = c === 0 ? pal[0] : c === ww - 1 && ww > 1 ? pal[2] : pal[1];
          if (r === h - 3 && c === 1 && ww > 2) col = pal[0]; // Facetten-Glanz
          px.set(`${x},${y}`, col);
        }
      }
    };
    // Ecken unten: Gruppen wachsen aus Boden und Wand, Fuß steckt in der Erde
    const cornerCluster = (left: boolean, pal: Pal3, seed: number) => {
      const px = new Map<string, string>();
      const d = left ? 1 : -1;
      const spec: [number, number, number, number][] = [[0, 13, 4, 0.35], [5, 9, 3, 0.55], [-3, 8, 3, 0.15], [9, 6, 3, 0.75], [3, 15, 4, 0.12]];
      spec.forEach(([dx, h, w, sh], i) => {
        const bx = (left ? 3 : W - 4) + d * dx;
        column(px, bx, this.floorY(bx) + 1, h + Math.round(hash(seed, i, 3) * 3), w, d * sh, -1, pal, inCave);
      });
      stamp(px);
      this.lamps.push({ x: left ? 6 : W - 7, y: this.floorY(left ? 6 : W - 7) - 8, kind: pal === TEAL ? 'cool' : 'pink', r: 3 });
    };
    cornerCluster(true, PINK, 3);
    cornerCluster(false, TEAL, 8);
    // Kristall-Drusen in der Rückwand: dunkle Höhlung mit Felsrand, Kristalle wachsen von innen aus dem Rand
    const geode = (cx: number, cy: number, rx: number, ry: number, pal: Pal3, seed: number) => {
      const ell = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (noise(x, y, seed, 3) - 0.5) * 0.12;
      for (let y = cy - ry - 3; y <= cy + ry + 3; y++) for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
        if (!inCave(x, y)) continue;
        const e = ell(x, y);
        if (e < 1) put(x, y, ramp(['#0b0612', '#140c1c', '#1d1328'], 0.2 + ((y - cy) / ry) * 0.4, x, y));
        else if (e < 1.45) put(x, y, (x - cx) / rx + (y - cy) / ry < 0 ? '#2a1c34' : '#62506e'); // Rand: innen oben im Schatten, unten hell
        else if (e < 1.75) put(x, y, OUT);
      }
      const px = new Map<string, string>();
      const inside = (x: number, y: number) => ell(x, y) < 1.05;
      for (let x = cx - rx + 2; x <= cx + rx - 2; x += 3) { // unten nach oben, Mitte höher
        const mid = 1 - Math.abs(x - cx) / rx;
        const h = 3 + Math.round(mid * ry * 0.9 + hash(seed, x, 3) * 2);
        column(px, x, cy + ry, h, 3, 0, -1, pal, inside);
      }
      for (let x = cx - rx + 4; x <= cx + rx - 4; x += 4) { // oben kleine nach unten
        column(px, x, cy - ry, 2 + Math.round(hash(seed, x, 4) * 2), 3, 0, 1, pal, inside);
      }
      for (const [k, col] of px) { const [x, y] = k.split(',').map(Number); put(x, y, col); }
      this.lamps.push({ x: cx, y: cy + 1, kind: pal === TEAL ? 'cool' : pal === GOLD ? 'warm' : 'pink', r: 2 });
    };
    geode(Math.round(W * 0.31), Math.round(H * 0.25), 10, 6, VIOL, 11);
    geode(Math.round(W * 0.68), Math.round(H * 0.22), 9, 5, GOLD, 17);
    geode(Math.round(W * 0.11), Math.round(H * 0.5), 9, 5, TEAL, 21);
    geode(Math.round(W * 0.89), Math.round(H * 0.45), 9, 6, PINK, 14);
    g.putImageData(im, 0, 0);
    // Deko aus den Spiel-Sprites: Tropfsteine, Kristalle, Pilze, Laternen, Wurzeln
    const ds = (sheet: string, anim: string, x: number, y: number, frame = 0, flip = false) => {
      if (hasAnim(sheet, anim)) drawSprite(g, sheet, anim, 0, x, y, { frame, flip });
    };
    /** sichtbarer Bereich eines Sprite-Bilds relativ zur Mitte (drawSprite zeichnet mittig) */
    const span = (anim: string, frame = 0) => {
      const t = document.createElement('canvas'); t.width = t.height = 96;
      const tg = t.getContext('2d')!;
      if (hasAnim('cave_deco', anim)) drawSprite(tg, 'cave_deco', anim, 0, 48, 48, { frame });
      const a = tg.getImageData(0, 0, 96, 96).data;
      let top = 96, bot = -1;
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (a[(y * 96 + x) * 4 + 3] > 40) { if (y < top) top = y; bot = y; }
      return { top: top - 48, bot: bot - 48 };
    };
    /** Decke über x: erste Höhlen-Zeile von oben */
    const ceil = (x: number) => { let y = 0; while (y < H && !isIn(x, y)) y++; return y; };
    /** hängend: oberstes Pixel 2 px im Fels; stehend: unterstes Pixel 1 px im Boden */
    const hang = (anim: string, x: number, frame = 0, flip = false) => ds('cave_deco', anim, x, ceil(x) - 2 - span(anim, frame).top, frame, flip);
    const stand = (anim: string, x: number, yb: number, frame = 0, flip = false) => ds('cave_deco', anim, x, yb + 1 - span(anim, frame).bot, frame, flip);
    const fy = (x: number) => this.floorY(Math.round(x));
    // Seiten: gemütliche Kristall- und Pilzecken
    const corner = (x0: number, dir: number, list: [string, number][]) =>
      list.forEach(([a, f], i) => { const x = x0 + dir * i * 10; stand(a, x, fy(x), f, dir < 0); });
    corner(Math.round(W * 0.06), 1, [['giant_shroom', 0], ['mushroom_glow', 0]]);
    corner(Math.round(W * 0.94), -1, [['mushroom_glow', 0], ['giant_shroom', 0]]);
    this.lamps.push(
      { x: Math.round(W * 0.06), y: fy(W * 0.06) - 9, kind: 'pink', r: 2 },
      { x: Math.round(W * 0.06 + 10), y: fy(W * 0.06 + 10) - 6, kind: 'moss', r: 1 },
      { x: Math.round(W * 0.94 - 10), y: fy(W * 0.94 - 10) - 9, kind: 'pink', r: 2 },
      { x: Math.round(W * 0.94), y: fy(W * 0.94) - 6, kind: 'moss', r: 1 },
    );
    for (const k of [0.2, 0.8]) {
      const x = Math.round(W * k), y = Math.round(H * 0.4);
      ds('cave_deco', 'lantern_wall', x, y);
      this.lamps.push({ x, y: y + 1, kind: 'warm', r: 3 });
    }
    // Wurzeln und Wurzel-Lampe hängen direkt an der Decke
    hang('roots_hang', Math.round(W * 0.36));
    const rl = Math.round(W * 0.62);
    hang('root_lamp', rl);
    this.lamps.push({ x: rl, y: ceil(rl) - 2 - span('root_lamp').top + span('root_lamp').bot - 2, kind: 'warm', r: 2 });
    // Lagerfeuer-Platz
    const f = this.fire;
    ds('cave_deco', 'rug', f.x, f.y + 3);
    ds('cave_deco', 'moss_patch', f.x - 34, fy(f.x - 34) - 3);
    ds('cave_deco', 'moss_patch', f.x + 36, fy(f.x + 36) - 3, 0, true);
    this.bulbs = []; // Lichterkette weg (Wunsch der Person)
    // Rand dunkler (Blick zur Mitte)
    const vg = g.createRadialGradient(W / 2, H * 0.6, H * 0.35, W / 2, H * 0.6, W * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,2,12,.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    this.bg = c;
  }

  private frame = (now: number) => {
    const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000)); // rAF-Zeit kann vor dem Öffnen liegen
    this.last = now;
    this.t += dt;
    if (this.closing >= 0) {
      this.closing += dt;
      if (this.closing > 0.35) { this.finish(); return; }
    } else this.iris = Math.min(1, this.iris + dt * 2.2);
    for (const c of this.st) {
      c.hover += ((c === this.sel || c === this.hot ? 1 : 0) - c.hover) * Math.min(1, dt * 10);
      c.pop = Math.max(0, c.pop - dt * 3);
    }
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 60 * dt; b.life -= dt; }
    this.bits = this.bits.filter(b => b.life > 0);
    this.draw();
    this.placeCard();
    this.raf = requestAnimationFrame(this.frame);
  };

  private glow(x: number, y: number, kind: string, scale: number, alpha: number) {
    if (alpha > 0.01) drawSprite(this.g, 'light_glow', kind, 0, Math.round(x), Math.round(y), { scale, alpha: Math.min(1, alpha) });
  }

  private draw() {
    const g = this.g, W = this.W, H = this.H, t = this.t, s = this.game.s;
    g.imageSmoothingEnabled = false;
    if (this.bg) g.drawImage(this.bg, 0, 0);
    this.drawWall();
    // Lagerfeuer mit Krümeln, Becher und Katze
    const f = this.fire;
    drawSprite(g, 'cozy_big', 'campfire', t, f.x, f.y - 8);
    const sit = (sheet: string, anim: string, x: number, flip: boolean, ph: number) =>
      drawSprite(g, sheet, hasAnim(sheet, anim) ? anim : 'idle', t + ph, x, f.y - 6, { flip });
    sit('krumel', 'sit', f.x - 17, false, 0);
    sit('krumel_kristall', 'hum', f.x + 17, true, 1.3);
    if (hasAnim('cozy', 'mug_steam')) drawSprite(g, 'cozy', 'mug_steam', t, f.x - 27, f.y - 5);
    if (hasAnim('cozy', 'cat_sleep')) drawSprite(g, 'cozy', 'cat_sleep', t, f.x + 28, f.y - 5, { flip: true });
    for (const c of [...this.st].sort((a, b) => a.y - b.y)) this.drawStation(c);
    for (const b of this.bits) { g.globalAlpha = Math.min(1, b.life * 2); g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    g.globalAlpha = 1;
    // Licht: weich und bunt, nie grell
    g.globalCompositeOperation = 'screen';
    this.glow(f.x, f.y - 10, 'warm', 4, 0.5 + 0.05 * Math.sin(t * 5) + 0.03 * Math.sin(t * 13));
    for (const l of this.lamps) this.glow(l.x, l.y, l.kind, l.r, 0.35);
    for (const b of this.bulbs) this.glow(b.x, b.y + 1, b.k, 1, 0.3 + 0.06 * Math.sin(t * 0.8 + b.x));
    for (const c of this.st) if (weltUpOpen(s, c.u))
      this.glow(c.x, c.y - c.img.height * 0.6, c.art.glow, 2, 0.14 + weltLevel(s, c.u.id) * 0.025 + c.hover * 0.16);
    for (const w of this.flies) {
      const x = Math.round((w.x + Math.sin(t * w.v + w.p) * 10 + W) % W), y = Math.round(w.y + Math.sin(t * w.v * 1.7 + w.p * 2) * 5);
      const a = 0.3 + 0.3 * Math.sin(t * 1.2 + w.p);
      g.globalAlpha = a; g.fillStyle = '#d8ff8a'; g.fillRect(x, y, 1, 1); g.globalAlpha = 1;
      this.glow(x, y, 'moss', 1, a * 0.35);
    }
    g.globalCompositeOperation = 'source-over';
    // Iris beim Ein- und Ausblenden
    const k = this.closing >= 0 ? 1 - this.closing / 0.35 : this.iris;
    if (k < 1) {
      g.fillStyle = '#05020c';
      const r = Math.max(0, k) * Math.hypot(W, H) * 0.6;
      g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H * 0.6, r, 0, Math.PI * 2, true); g.fill();
    }
  }

  /** Runenwand: Zeichen füllen sich mit dem Fortschritt, Weltsiegel als kleine Kristalle in der Fußleiste */
  private drawWall() {
    const g = this.g, w = this.wall, s = this.game.s, art = weltArt(s);
    const pal = DRUSEN_PAL[art?.id ?? 'amethyst'];
    // Fuß steckt in der Erde: Schatten daneben, Geröll und Gras davor
    const fy = w.y + this.slab.height - 3, wd = this.slab.width;
    g.globalAlpha = 0.4; g.fillStyle = '#05020a';
    g.fillRect(w.x + wd, w.y + 8, 2, fy - w.y - 8); g.fillRect(w.x + 3, fy + 2, wd + 2, 3);
    g.globalAlpha = 1;
    g.drawImage(this.slab, w.x, w.y);
    for (let x = 0; x < wd; x++) {
      const h = 2 + Math.round(noise(x, 0, 41, 6) * 4);
      for (let y = 0; y < h; y++) {
        g.fillStyle = y === 0 ? (noise(x, 5, 42, 5) > 0.45 ? '#5c8f5a' : '#4a3340') : y === 1 && noise(x, 5, 42, 5) > 0.45 ? '#3f6b4a' : '#33212c';
        g.fillRect(w.x + x, fy + 3 - h + y, 1, 1);
      }
      if (hash(x, 1, 43) > 0.86) { g.fillStyle = '#7cb06a'; g.fillRect(w.x + x, fy + 1 - h, 1, 2); }
    }
    for (const [dx, bw] of [[-5, 6], [wd - 3, 7], [6, 4]]) for (let y = 0; y < bw - 2; y++) for (let x = 0; x < bw; x++) { // Steinbrocken am Fuß
      if (y === 0 && (x === 0 || x === bw - 1)) continue;
      const e = x === 0 || x === bw - 1 || y === 0;
      g.fillStyle = e ? OUT : y === 1 ? STONE[3] : STONE[x > bw / 2 ? 1 : 2];
      g.fillRect(w.x + dx + x, fy + 5 - bw + y, 1, 1);
    }
    weltZiele(s).forEach((z, i) => {
      const x0 = w.x + 1 + 5 + i * 16 + 2, y0 = w.y + 1 + 9 + 3, full = z.done ? 1 : z.have / z.goal;
      RUNES[z.rune].forEach((row, y) => {
        for (let x = 0; x < 9; x++) {
          if (row[x] !== '#') continue;
          const lit = 9 - y <= full * 9 + 0.001;
          g.fillStyle = lit ? (z.done ? ((x + y) % 4 === 0 ? pal[0] : pal[1]) : pal[2]) : '#5a4a66';
          g.fillRect(x0 + x, y0 + y, 1, 1);
          if (!lit || row[x + 1] === '#' || x > 7) continue;
          g.fillStyle = pal[3]; g.fillRect(x0 + x + 1, y0 + y, 1, 1);
        }
      });
    });
    // Siegel-Reihe: je voller Welt ein Kristall in einer kleinen Kerbe
    const seals = Math.min(SEAL_MAX, welt(s).seals);
    for (let i = 0; i < SEAL_MAX; i++) {
      const x = w.x + 1 + 10 + Math.round(i * 5.6), y = w.y + 1 + 27;
      g.fillStyle = OUT; g.fillRect(x - 1, y, 3, 4);
      if (i >= seals) continue;
      const q = Object.values(DRUSEN_PAL)[i % 5];
      g.fillStyle = q[0]; g.fillRect(x, y - 1, 1, 2); g.fillStyle = q[1]; g.fillRect(x, y + 1, 1, 2); g.fillStyle = q[2]; g.fillRect(x + 1, y, 1, 3);
    }
    if (w.hot || w.sel) {
      g.fillStyle = '#ffd25a';
      const x0 = w.x - 2, y0 = w.y - 2, x1 = w.x + this.slab.width + 1, y1 = w.y + this.slab.height + 1;
      for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]])
        g.fillRect(Math.min(cx, cx + sx * 2), cy, 3, 1), g.fillRect(cx, Math.min(cy, cy + sy * 2), 1, 3);
    }
  }

  private onWall(e: MouseEvent) {
    const [mx, my] = this.toScene(e), w = this.wall;
    return mx > w.x && mx < w.x + this.slab.width && my > w.y && my < w.y + this.slab.height;
  }

  private drawStation(c: Station) {
    const g = this.g, s = this.game.s;
    const open = weltUpOpen(s, c.u), lvl = weltLevel(s, c.u.id);
    const lift = Math.round(Math.sin(c.pop * Math.PI) * 3);
    const x = Math.round(c.x - c.img.width / 2), y = Math.round(c.y - c.img.height) - lift;
    g.globalAlpha = 0.45; g.fillStyle = '#05020a';
    g.fillRect(x + 2, c.y - 1, c.img.width - 4, 2); g.fillRect(x + 5, c.y + 1, c.img.width - 10, 1);
    g.globalAlpha = 1;
    g.drawImage(c.img, x, y);
    const pw = c.img.width - 2, ox = Math.round((pw - c.art.w) / 2) + 1;
    if (open) c.art.anim?.(g, x + ox, y + 1, this.t, lvl);
    else { // Fragezeichen über dem Schattenriss
      const qx = Math.round(c.x) - 1, qy = y + Math.round(c.art.h / 2) - 3;
      g.fillStyle = '#7a6a96';
      for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [3, 1], [2, 2], [1, 3], [1, 5]]) g.fillRect(qx + dx, qy + dy, 1, 1);
    }
    // Kaufbar: kleiner goldener Pfeil, der sanft wippt
    if (open && lvl < WELT_MAX && welt(s).kristall >= weltCost(lvl)) {
      const ay = y - 7 + Math.round(Math.sin(this.t * 3) * 1.5), ax = Math.round(c.x);
      g.fillStyle = OUT; g.fillRect(ax - 3, ay - 1, 7, 2); g.fillRect(ax - 2, ay + 1, 5, 1); g.fillRect(ax - 1, ay + 2, 3, 1); g.fillRect(ax, ay + 3, 1, 1);
      g.fillStyle = '#ffd25a'; g.fillRect(ax - 2, ay, 5, 1); g.fillRect(ax - 1, ay + 1, 3, 1); g.fillRect(ax, ay + 2, 1, 1);
    }
    // Hover/Auswahl: goldene Ecken wie im Spiel
    if (c.hover > 0.3) {
      g.globalAlpha = Math.min(1, c.hover);
      g.fillStyle = '#ffd25a';
      const x0 = x - 2, y0 = y - 2, x1 = x + c.img.width + 1, y1 = y + c.img.height + 1;
      for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]])
        g.fillRect(Math.min(cx, cx + sx * 2), cy, 3, 1), g.fillRect(cx, Math.min(cy, cy + sy * 2), 1, 3);
      g.globalAlpha = 1;
    }
  }

  private toScene(e: MouseEvent) {
    const r = this.cv.getBoundingClientRect();
    return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale];
  }
  private stationAt(e: MouseEvent): Station | null {
    const [mx, my] = this.toScene(e);
    let best: Station | null = null;
    for (const c of [...this.st].sort((a, b) => a.y - b.y)) {
      const hw = c.img.width / 2 + 2;
      if (mx > c.x - hw && mx < c.x + hw && my > c.y - c.img.height - 4 && my < c.y + 3) best = c;
    }
    return best;
  }
  private hover(e: MouseEvent) {
    const c = this.stationAt(e), wall = !c && this.onWall(e) ? 1 : 0;
    if (c === this.hot && wall === this.wall.hot) return;
    this.hot = c; this.wall.hot = wall;
    this.cv.style.cursor = c || wall ? 'pointer' : 'default';
    this.showTag();
  }
  /** Name über dem Ding beim Drüberfahren */
  private showTag() {
    const tag = this.root.querySelector<HTMLElement>('.wr-tag')!;
    const c = this.hot, wl = this.wall;
    if (!c && wl.hot && !wl.sel) {
      tag.textContent = 'Runenwand: Ziele dieser Welt';
      tag.hidden = false;
      tag.style.left = `${Math.round((wl.x + this.slab.width / 2) * this.scale - tag.offsetWidth / 2)}px`;
      tag.style.top = `${Math.round((wl.y - 4) * this.scale - tag.offsetHeight)}px`;
      return;
    }
    if (!c || c === this.sel) { tag.hidden = true; return; }
    tag.textContent = weltUpOpen(this.game.s, c.u) ? c.u.name : '???';
    tag.hidden = false;
    tag.style.left = `${Math.round(c.x * this.scale - tag.offsetWidth / 2)}px`;
    tag.style.top = `${Math.round((c.y - c.img.height - 9) * this.scale - tag.offsetHeight)}px`;
  }
  private click(e: MouseEvent) {
    const c = this.stationAt(e);
    const wall = !c && this.onWall(e) && !this.wall.sel;
    this.select(c === this.sel ? null : c, wall);
    this.showTag();
    if (c || wall) sfx('tab');
  }

  private select(c: Station | null, wall = false) {
    this.sel = c;
    this.wall.sel = wall;
    const card = this.root.querySelector<HTMLElement>('.wr-card')!;
    card.classList.toggle('ziele', wall);
    if (!c && !wall) { card.hidden = true; return; }
    if (wall) this.renderWallCard(); else this.renderCard();
    card.hidden = false;
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  }

  /** Karte der Runenwand: diese Welt, ihre vier Ziele, Urstaub und Weltsiegel */
  private renderWallCard() {
    const s = this.game.s, w = welt(s), art = weltArt(s), card = this.root.querySelector<HTMLElement>('.wr-card')!;
    if (!art) return;
    card.innerHTML = `
      <div class="wr-ch"><div><b style="color:${art.color}">${esc(art.name)}</b><small>Vorteil dieser Welt: ${esc(art.perk)}</small></div></div>
      ${zieleHtml(this.game)}
      <p class="wr-foot">Alle vier geschafft = ein <b>Weltsiegel</b>: jeder Weltenbruch gibt für immer +${Math.round(SEAL_BONUS * 100)} % Urkristalle. Bisher ${w.seals} Siegel${w.seals >= SEAL_MAX ? ' (mehr zählen nicht)' : ''}.</p>
      <p class="wr-foot">Urkristall-Drusen stecken ab 60 m im Feld. Urstaub: <b>${w.staub} / ${URSTAUB}</b> bis zum nächsten Urkristall.</p>`;
  }

  private renderCard() {
    const c = this.sel, card = this.root.querySelector<HTMLElement>('.wr-card')!;
    if (!c) return;
    const s = this.game.s, u = c.u;
    const open = weltUpOpen(s, u), l = weltLevel(s, u.id), max = l >= WELT_MAX;
    const cost = weltCost(l), have = welt(s).kristall;
    card.innerHTML = open ? `
      <div class="wr-ch"><canvas class="wr-ic"></canvas><div><b>${esc(u.name)}</b><small>Stufe ${l} / ${WELT_MAX}</small></div></div>
      <p>${esc(u.desc)}</p>
      <div class="wr-bonus">${l ? esc(u.text(l)) : 'Noch nichts'}${max ? '' : ` <span>→</span> ${esc(u.text(l + 1))}`}</div>
      ${max ? '<div class="wr-max">Ganz ausgebaut</div>' : `<div class="wr-cost">Kosten <i class="wr-k"></i> <b>${fmt(cost)}</b></div>
      <button class="wr-buy" ${have < cost ? 'disabled' : ''}>${have < cost ? `Fehlt: ${fmt(cost - have)}` : 'Kaufen'}</button>`}`
      : `<div class="wr-ch"><canvas class="wr-ic"></canvas><div><b>Noch verborgen</b><small>ab dem ${u.needN}. Weltenbruch</small></div></div>
      <p>Dieses Ding wacht mit dem nächsten Weltenbruch auf.</p>`;
    const ic = card.querySelector<HTMLCanvasElement>('.wr-ic');
    if (ic) { ic.width = c.img.width; ic.height = c.img.height; ic.getContext('2d')!.drawImage(c.img, 0, 0); }
    card.querySelector('.wr-buy')?.addEventListener('click', () => {
      if (!buyWeltUp(s, u.id)) return;
      sfx('relic', 1.2);
      this.game.refreshStats();
      this.refreshImages();
      c.pop = 1;
      this.burst(c);
      this.renderCard();
      this.renderHud();
    });
  }

  /** Kauf: Kristall-Splitter springen aus dem Ding (Farbe des Dings, kein Weiß-Blitz) */
  private burst(c: Station) {
    const pal = c.art.accent;
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + (i / 17 - 0.5) * 2.2;
      this.bits.push({ x: c.x, y: c.y - c.img.height * 0.6, vx: Math.cos(a) * (18 + (i % 4) * 8), vy: Math.sin(a) * (30 + (i % 3) * 10), life: 0.8 + (i % 5) * 0.12, c: pal[i % 3] });
    }
  }

  /** Karte neben dem gewählten Ding halten, nie unter der Leiste */
  private placeCard() {
    const wl = this.wall;
    const c = this.sel ?? (wl.sel ? { x: wl.x + this.slab.width / 2, y: wl.y + this.slab.height, img: this.slab } : null);
    if (!c) return;
    const card = this.root.querySelector<HTMLElement>('.wr-card')!;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const hw = c.img.width / 2 + 6;
    const right = (c.x + hw) * this.scale, left = (c.x - hw) * this.scale - cw;
    let x = right + cw < innerWidth - 8 ? right : left;
    x = Math.max(8, Math.min(innerWidth - cw - 8, x));
    const bar = this.root.querySelector<HTMLElement>('.wr-bar')!.offsetTop;
    let y = (c.y - c.img.height / 2) * this.scale - ch / 2;
    y = Math.max(70, Math.min(bar - ch - 10, y));
    card.style.left = `${Math.round(x)}px`; card.style.top = `${Math.round(y)}px`;
  }

  private renderHud() {
    const s = this.game.s, w = welt(s), art = weltArt(s);
    this.root.querySelector('.wr-art')!.innerHTML = art ? `<span style="color:${art.color}">${esc(art.name)}</span>: ${esc(art.perk)}` : '';
    this.root.querySelector('.wr-kris b')!.textContent = fmt(w.kristall);
    this.root.querySelector('.wr-gems')!.innerHTML = Array.from({ length: Math.min(10, w.n) }, () => '<i class="wr-k"></i>').join('');
    const bar = this.root.querySelector<HTMLElement>('.wr-bar')!;
    const val = (u: WeltUpDef) => {
      const l = weltLevel(s, u.id), st = WELT_STEP[u.id];
      return u.id === 'urvorrat' ? `+${st * l}` : `+${Math.round(st * l * 100)} %`;
    };
    const short: Record<string, string> = { urkraft: 'Krümel-Kraft', urglanz: 'Erz', urtempo: 'Lauftempo', ursplitter: 'Kernsplitter', urvorrat: 'Start-Splitter', urquelle: 'Urkristalle' };
    bar.innerHTML = WELT_UPS.filter(u => weltUpOpen(s, u)).map(u => `<div><b>${val(u)}</b><small>${short[u.id] ?? esc(u.name)}</small></div>`).join('');
  }

  private close() {
    if (this.closing >= 0) return;
    this.select(null);
    this.closing = 0;
  }

  private finish() {
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.onKey);
    removeEventListener('resize', this.fit);
    this.root.remove();
    this.game.parkOpen = false;
    cur = null;
    this.onClose?.();
  }
}
