// Seltene „Wunder“ im Hintergrund der Höhlen: Riesen-Skelett, versunkenes Schiff, schlafender Drache …
// Sie liegen fest an einer Tiefe (gleich in jedem Lauf), hinter den Blöcken, und tauchen beim Graben langsam auf.
// Wer eins zum ersten Mal freilegt, bekommt eine Meldung und einen kleinen Erz-Fund.
// Bild: Sprite `wonder_<id>` bzw. `wonder_<id>_gold` (Sheet `wonder`, tools/sprites_wunder.py), sonst ein im Code gemaltes Pixel-Bild.
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { BLOCK } from './field';
import { glow } from './glow';
import { hash } from './scenery';
import { WONDERS, WONDER_GOLD_CHANCE, WONDER_GOLD_MULT, WONDER_GOLD_SHARDS, wonderKinds, type WonderDef } from '../data/wonders';
import type { Game } from './game';
import { noteMoment } from '../data/recap';

export { WONDERS, type WonderDef } from '../data/wonders';
export const WONDER_W = 160, WONDER_H = 96;
/** Mitte der Felsnische (Sheet wonder_nest, 224x148, Wunder liegt darin bei 32/36) relativ zur Mitte des Wunders */
const NEST_DX = 0, NEST_DY = 148 / 2 - 36 - WONDER_H / 2;

/** Alle so viele Meter ein Platz für ein Wunder; bis jede Art einmal da war, ist jeder Platz belegt, danach gut jeder zweite. */
export const WONDER_STEP = 24;
/** die ersten Plätze sind fest (eine kleine Geschichte beim ersten Abstieg) */
const FIRST = ['skelett', 'wurzel', 'schiff'];
const WONDER_CHANCE = 55, WONDER_CHANCE_EARLY = 75;
/** Dieser Platz (~170 m, nach dem ersten Kernbruch) hat sicher ein Wunder, und zwar ein goldenes: jeder soll eins sehen können. */
const SURE_GOLD = 7;
/** Erz-Fund beim ersten Freilegen: so viele Sekunden Erz */
export const WONDER_SECS = 45;

export interface Placed { def: WonderDef; depth: number; wx: number; key: string; gold: boolean }

/** Wunder auf Platz k (fest, gleich in jedem Lauf) oder null. */
const slotCache = new Map<number, Placed | null>();
export function wonderSlot(k: number): Placed | null {
  if (k < 1) return null;
  if (slotCache.has(k)) return slotCache.get(k)!;
  const out = calcSlot(k);
  slotCache.set(k, out);
  return out;
}
function calcSlot(k: number): Placed | null {
  const h = hash(k, 3, 211);
  const depth = k * WONDER_STEP + 4 + ((h >>> 8) % 12);
  const ok = WONDERS.filter(w => depth >= w.from && depth < (w.to ?? Infinity));
  // Arten, die noch nie dran waren, kommen zuerst (die älteste zuerst) und ihr Platz ist sicher belegt,
  // damit man beim Abstieg jedes Wunder einmal sieht (alle bis gut 300 m). Danach Zufall, tief unten eher die neueren.
  const before = new Set<string>();
  let prev: string | null = null;
  for (let j = 1; j < k; j++) { const p = wonderSlot(j); if (p) { before.add(p.def.id); prev = p.def.id; } }
  const fresh = ok.filter(w => !before.has(w.id) && w.id !== prev).sort((a, b) => a.from - b.from);
  if (k > FIRST.length && k !== SURE_GOLD && !fresh.length && h % 100 >= (k <= 8 ? WONDER_CHANCE_EARLY : WONDER_CHANCE)) return null;
  // Zufall unter den sechs „jüngsten“ Arten, die hier vorkommen
  const pool = ok.filter(w => w.id !== prev).sort((a, b) => b.from - a.from).slice(0, 6);
  const def = k <= FIRST.length ? WONDERS.find(w => w.id === FIRST[k - 1])!
    : fresh.length ? fresh[0] : pool[(h >>> 12) % pool.length];
  // nie zwei goldene direkt hintereinander
  const gold = k === SURE_GOLD || (k > SURE_GOLD && !wonderSlot(k - 1)?.gold && hash(k, 5, 307) % 100 < WONDER_GOLD_CHANCE);
  return { def, depth, wx: ((h >>> 20) % 9) - 4, key: `${def.id}@${depth}`, gold };
}

/** Wunder, deren Mitte zwischen d0 und d1 (m) liegt. */
export function wondersIn(d0: number, d1: number): Placed[] {
  const out: Placed[] = [];
  for (let k = Math.max(1, Math.floor(d0 / WONDER_STEP) - 1); k * WONDER_STEP <= d1 + WONDER_STEP; k++) {
    const p = wonderSlot(k);
    if (p && p.depth >= d0 && p.depth < d1) out.push(p);
  }
  return out;
}

// ---------------- Pixel-Maler (Platzhalter, bis Sprites da sind) ----------------
type Pix = (string | null)[];
class Painter {
  px: Pix = new Array(WONDER_W * WONDER_H).fill(null);
  set(x: number, y: number, c: string) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < WONDER_W && y < WONDER_H) this.px[y * WONDER_W + x] = c; }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < WONDER_W && y < WONDER_H ? this.px[y * WONDER_W + x] : null; }
  rect(x: number, y: number, w: number, h: number, c: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  ell(cx: number, cy: number, rx: number, ry: number, c: string, hole = 0) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1 && d >= hole) this.set(x, y, c);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; this.rect(Math.round(x - (t - 1) / 2), Math.round(y - (t - 1) / 2), t, t, c); }
  }
  poly(pts: [number, number][], c: string) {
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + (y + 0.5 - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
  }
  /** dunkle Umrandung um alles Gemalte */
  outline(c: string) {
    const add: number[] = [];
    for (let y = 0; y < WONDER_H; y++) for (let x = 0; x < WONDER_W; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push(y * WONDER_W + x);
    }
    for (const i of add) this.px[i] = c;
  }
  /** Licht von oben links: obere Kante heller */
  shade(light: Record<string, string>) {
    const copy = this.px.slice();
    for (let y = 1; y < WONDER_H; y++) for (let x = 0; x < WONDER_W; x++) {
      const c = copy[y * WONDER_W + x];
      if (c && light[c] && !copy[(y - 1) * WONDER_W + x]) this.px[y * WONDER_W + x] = light[c];
    }
  }
}

const BONE = '#b9ad98', BONE_D = '#8a7f6e', BONE_L = '#ddd2bc', HOLE = '#1a1222';
function paint(id: string, frame: number): Painter {
  const p = new Painter();
  const R = (n: number) => (hash(n, frame, 77) % 1000) / 1000;
  switch (id) {
    case 'skelett': {
      // Wirbelsäule
      for (let i = 0; i < 13; i++) { const x = 44 + i * 8, y = 62 - Math.sin(i / 12 * Math.PI) * 10; p.ell(x, y, 3.5, 3, BONE); }
      // Rippen
      for (let i = 0; i < 7; i++) {
        const x = 58 + i * 9, top = 52 - Math.sin((i + 1) / 8 * Math.PI) * 10;
        for (let a = 0; a <= 20; a++) { const k = a / 20; p.set(x + Math.sin(k * Math.PI) * 7, top - 4 + k * 30, BONE); p.set(x + 1 + Math.sin(k * Math.PI) * 7, top - 4 + k * 30, BONE_D); }
      }
      // Becken und Bein
      p.ell(140, 66, 8, 7, BONE); p.ell(140, 66, 3, 3, HOLE);
      p.line(144, 72, 154, 88, BONE, 3); p.ell(154, 89, 4, 3, BONE);
      // Schädel mit Augenhöhle, Horn und Zähnen
      p.ell(26, 52, 17, 13, BONE); p.ell(14, 62, 12, 6, BONE);
      p.ell(28, 48, 5, 4, HOLE); p.ell(12, 58, 2, 1.5, HOLE);
      for (let i = 0; i < 6; i++) p.rect(5 + i * 4, 66, 2, 3, BONE_L);
      p.line(34, 40, 46, 24, BONE, 3); p.line(46, 24, 50, 20, BONE_L, 2);
      p.outline('#2a2030'); p.shade({ [BONE]: BONE_L });
      break;
    }
    case 'schiff': {
      const W1 = '#6b4630', W2 = '#4e3222', W3 = '#8a6040';
      // schiefer Rumpf
      p.poly([[14, 52], [150, 44], [138, 80], [36, 86]], W1);
      for (let i = 0; i < 4; i++) p.line(16 + i * 4, 56 + i * 8, 146 - i * 3, 48 + i * 8, W2);
      p.poly([[120, 46], [152, 40], [150, 50]], W3);
      for (const x of [70, 96]) { p.ell(x, 58, 4, 4, '#2a1a12'); p.ell(x, 58, 2.5, 2.5, '#6a4a2a'); }
      // gebrochener Mast mit Segelfetzen
      p.line(84, 48, 92, 10, W2, 3); p.line(92, 10, 106, 16, W2, 2);
      p.poly([[90, 16], [118, 22], [112, 38], [96, 34], [100, 42], [88, 40]], '#a49a8a');
      p.line(60, 50, 54, 26, W2, 2);
      // Algen
      for (let i = 0; i < 6; i++) { const x = 30 + i * 20 + R(i) * 8; for (let y = 0; y < 10 + R(i + 9) * 8; y++) p.set(x + Math.sin(y / 3 + frame) * 1.5, 88 - y, '#3a7a5a'); }
      p.outline('#1c1218'); p.shade({ [W1]: W3, '#a49a8a': '#c8c0b0' });
      break;
    }
    case 'drache': {
      const S = '#4a3a7a', S2 = '#3a2c60', L = '#6a58a8', B = '#c89a6a';
      const br = frame % 2 ? 1 : 0;
      // Schwanz rundherum
      for (let a = 0; a <= 40; a++) { const k = a / 40, ang = Math.PI * (0.1 + 1.3 * k); p.ell(84 + Math.cos(ang) * 58, 64 + Math.sin(ang) * 22, 5 - k * 3, 5 - k * 3, S2); }
      // Körper atmet
      p.ell(86, 58 - br, 44, 22 + br, S);
      for (let i = 0; i < 8; i++) p.ell(64 + i * 8, 72, 3, 3, B);
      // gefalteter Flügel
      p.poly([[70, 44 - br], [118, 26 - br], [126, 38], [104, 52]], S2);
      for (let i = 0; i < 3; i++) p.line(76 + i * 14, 44 - br, 118, 26 - br, L);
      // Kopf liegt auf den Vorderpfoten
      p.ell(36, 62, 18, 11, S); p.ell(22, 68, 12, 6, S);
      p.line(40, 58, 36, 59, '#1a1230', 1); p.line(36, 59, 32, 58, '#1a1230', 1); // geschlossenes Auge
      p.line(44, 52, 56, 40, L, 3); p.line(36, 52, 42, 38, L, 2); // Hörner
      p.ell(12, 68, 1.5, 1, HOLE);
      // Stacheln
      for (let i = 0; i < 7; i++) p.poly([[66 + i * 10, 38 - br], [70 + i * 10, 30 - br], [74 + i * 10, 38 - br]], L);
      p.outline('#140c22'); p.shade({ [S]: L, [S2]: S });
      break;
    }
    case 'golem': {
      const G = '#6a6478', G2 = '#4e4a5a', M = '#4a8a4a';
      p.rect(56, 40, 48, 40, G); // Körper
      p.rect(64, 18, 32, 24, G); // Kopf
      p.rect(36, 44, 18, 14, G2); p.rect(30, 58, 20, 22, G); // Arm links
      p.rect(106, 44, 18, 14, G2); p.rect(110, 58, 20, 22, G); // Arm rechts
      p.rect(54, 80, 22, 10, G2); p.rect(84, 80, 22, 10, G2); // Beine
      p.rect(70, 28, 6, 3, '#1a2a30'); p.rect(84, 28, 6, 3, '#1a2a30');
      p.rect(71, 29, 4, 1, '#78e8d8'); p.rect(85, 29, 4, 1, '#78e8d8');
      for (let i = 0; i < 40; i++) p.set(56 + R(i) * 70, 18 + R(i + 50) * 14 + (R(i) > 0.5 ? 22 : 0), M);
      p.line(64, 54, 96, 54, G2); p.line(80, 40, 80, 80, G2);
      p.outline('#1a1622'); p.shade({ [G]: '#8a849a', [G2]: G, [M]: '#6aaa5a' });
      break;
    }
    case 'wurzel': {
      const Wd = '#5a3a2a', Wl = '#7a5038';
      const roots: [number, number, number, number, number][] = [[80, 0, 40, 94, 9], [80, 0, 120, 96, 8], [60, 0, 14, 80, 6], [100, 0, 150, 70, 6], [80, 20, 80, 96, 7]];
      for (const [x0, y0, x1, y1, t] of roots) for (let i = 0; i <= 30; i++) {
        const k = i / 30, x = x0 + (x1 - x0) * k + Math.sin(k * 6 + x1) * 8, y = y0 + (y1 - y0) * k;
        p.ell(x, y, Math.max(1.5, t * (1 - k * 0.7)), Math.max(1.5, t * (1 - k * 0.7)), Wd);
      }
      for (const [x, y] of [[40, 60], [96, 74], [128, 50]]) { p.ell(x, y, 3, 3, '#7aff9a'); p.ell(x, y, 1.5, 1.5, '#e0ffe8'); }
      p.outline('#1a120e'); p.shade({ [Wd]: Wl });
      break;
    }
    case 'tor': {
      const T = '#5a5470', T2 = '#403a54';
      p.rect(30, 24, 22, 70, T); p.rect(108, 24, 22, 70, T);
      p.ell(80, 28, 50, 22, T, 0.45); p.rect(30, 26, 100, 4, T2);
      p.ell(80, 54, 28, 38, '#140c24');
      p.ell(80, 54, 24, 34, '#2a1448'); p.ell(80, 54, 14, 22, '#3a1a68');
      for (let i = 0; i < 6; i++) { p.rect(38, 36 + i * 9, 5, 2, '#c890ff'); p.rect(116, 36 + i * 9, 5, 2, '#c890ff'); }
      for (let i = 0; i < 5; i++) p.rect(60 + i * 9, 12 + Math.abs(i - 2) * 2, 3, 3, '#c890ff');
      p.outline('#120c1c'); p.shade({ [T]: '#7a7494' });
      break;
    }
    case 'pilzwald': {
      const ST = '#d8c8b0', ST2 = '#a89880';
      const shrooms: [number, number, number, number, string, string][] = [
        // x, Hut-y, Hut-Breite, Stiel-Dicke, Hut-Farbe, Punkte
        [38, 30, 26, 6, '#c8509a', '#ffb0e0'], [96, 18, 34, 8, '#3a9a9a', '#a0fff0'], [134, 44, 18, 5, '#c88a3a', '#ffe0a0'],
        [66, 56, 14, 4, '#8a50c8', '#e0b0ff'], [16, 64, 12, 3, '#c8509a', '#ffb0e0'],
      ];
      for (const [x, y, , t] of shrooms) { p.rect(x - t / 2, y, t, 94 - y, ST); p.rect(x - t / 2 + t - 2, y, 2, 94 - y, ST2); }
      for (const [x, y, w, , c, d] of shrooms) {
        p.ell(x, y, w, w * 0.42, c, 0); p.rect(x - w + 2, y, w * 2 - 4, 3, '#2a1a30');
        for (let i = 0; i < 5; i++) p.ell(x - w * 0.6 + i * w * 0.3, y - w * 0.18 + (i % 2) * 3, 2, 1.5, d);
      }
      // kleine Sporen-Pünktchen
      for (let i = 0; i < 26; i++) p.set(R(i) * 160, 10 + R(i + 40) * 70 - frame * 2, '#ffd0f0');
      p.rect(0, 92, 160, 4, '#3a2a40');
      p.outline('#1a1020'); p.shade({ [ST]: '#f0e6d4' });
      break;
    }
    case 'wal': {
      const C1 = '#4a8ac8', C2 = '#2e5a90', C3 = '#9ae0ff';
      const tail = frame ? -4 : 3;
      p.ell(76, 50, 56, 22, C1);
      p.poly([[124, 46], [150, 30 + tail], [156, 36 + tail], [140, 50], [156, 62 - tail], [150, 68 - tail], [124, 56]], C2);
      p.ell(70, 62, 44, 8, C2);
      // Kristall-Zacken auf dem Rücken
      for (let i = 0; i < 7; i++) p.poly([[40 + i * 12, 32 - (i % 3)], [46 + i * 12, 16 + (i % 3) * 3], [52 + i * 12, 32]], i % 2 ? C3 : '#c8f0ff');
      // Facetten
      for (let i = 0; i < 6; i++) p.line(30 + i * 16, 38, 22 + i * 16, 66, C2);
      p.ell(34, 48, 3, 3, '#0e1a2a'); p.set(33, 47, '#ffffff');
      p.poly([[60, 62], [76, 74], [84, 62]], C2); // Flosse
      p.outline('#0c1424'); p.shade({ [C1]: C3, [C2]: C1 });
      break;
    }
    case 'stadt': {
      const S1 = '#6a6070', S2 = '#4e4658', WIN = '#ffc66a', D = '#1a1222';
      const houses: [number, number, number][] = [[10, 60, 26], [32, 46, 22], [56, 24, 18], [74, 40, 30], [104, 52, 24], [126, 32, 22], [146, 58, 14]];
      for (const [x, y, w] of houses) {
        p.rect(x, y, w, 94 - y, S1); p.rect(x + w - 3, y, 3, 94 - y, S2);
        p.poly([[x - 2, y], [x + w / 2, y - 10], [x + w + 2, y]], S2);
        for (let r = 0; r < 3; r++) for (let c = 0; c < Math.floor(w / 9); c++) {
          const wx = x + 4 + c * 9, wy = y + 6 + r * 12;
          if (wy > 86) continue;
          const lit = hash(wx, wy, 31) % 5 === 0;
          p.rect(wx, wy, 4, 5, lit ? WIN : D); p.set(wx + 1, wy - 1, lit ? WIN : D); p.set(wx + 2, wy - 1, lit ? WIN : D);
        }
      }
      // Turm mit Glocke, Treppe
      p.rect(60, 4, 10, 22, S1); p.poly([[58, 4], [65, -6], [72, 4]], S2); p.ell(65, 12, 2, 2, '#c8a040');
      for (let i = 0; i < 8; i++) p.rect(40 + i * 4, 94 - i * 2, 6, 2, S2);
      p.outline('#120c18'); p.shade({ [S1]: '#8a8094' });
      break;
    }
    case 'uhrwerk': {
      const B1 = '#b08a3a', B2 = '#806020', B3 = '#e0c070';
      const gear = (cx: number, cy: number, r: number, teeth: number, rot: number) => {
        p.ell(cx, cy, r, r, B1);
        for (let i = 0; i < teeth; i++) {
          const a = rot + i / teeth * Math.PI * 2;
          p.ell(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2), 2.5, 2.5, B1);
        }
        p.ell(cx, cy, r * 0.62, r * 0.62, B2, 0.55);
        for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2; p.line(cx, cy, cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, B2, 2); }
        p.ell(cx, cy, 3, 3, B3);
      };
      // 8 Bilder je Zahn-Abstand: die Schleife läuft ohne Ruck
      const k = (frame % 8) / 8, TAU = Math.PI * 2;
      gear(54, 50, 28, 14, k * TAU / 14);
      gear(112, 40, 20, 10, -k * TAU / 10 + 0.2);
      gear(128, 76, 12, 7, k * TAU / 7);
      gear(20, 80, 10, 6, -k * TAU / 6);
      // Pendel
      const sw = [-6, -4, 0, 4, 6, 4, 0, -4][frame % 8];
      p.line(84, 0, 84 + sw, 70, B2, 2); p.ell(84 + sw, 74, 6, 6, B3);
      p.outline('#1a1408'); p.shade({ [B1]: B3 });
      break;
    }
    case 'stern': {
      const K = '#3a2a44', K2 = '#56406a', ST = '#fff2a0', ST2 = '#ffd04d';
      // Krater
      p.ell(80, 82, 70, 16, K); p.ell(80, 80, 56, 10, '#20162a');
      for (let i = 0; i < 12; i++) p.ell(14 + i * 12, 76 + (i % 3) * 3, 5, 3, K2);
      // Strahlen
      const len = frame ? 34 : 28;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; p.line(80, 56, 80 + Math.cos(a) * len, 56 + Math.sin(a) * len * 0.7, i % 2 ? ST2 : ST, 1); }
      // Stern-Splitter
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI * 2, r = i % 2 ? 9 : 20; pts.push([80 + Math.cos(a) * r, 58 + Math.sin(a) * r]); }
      p.poly(pts, ST2); p.ell(80, 58, 8, 8, ST); p.ell(80, 58, 3, 3, '#ffffff');
      p.outline('#140c1a'); p.shade({ [K]: K2 });
      break;
    }
    case 'schildkroete': {
      const SH = '#5a6a3a', SH2 = '#3e4a28', SK = '#8a9a6a', L = '#5aa04a';
      p.ell(80, 64, 60, 26, SH);
      for (let i = 0; i < 5; i++) p.ell(36 + i * 22, 62, 9, 8, SH2, 0.6);
      p.rect(20, 66, 120, 3, SH2);
      // Kopf schläft, Beine
      p.ell(144, 76, 11, 8, SK); p.line(141, 74, 147, 74, '#2a2a1a');
      for (const x of [36, 60, 104, 128]) p.rect(x - 5, 82, 10, 10, SK);
      // Wäldchen und ein Häuschen obendrauf
      for (let i = 0; i < 7; i++) { const x = 34 + i * 14 + R(i) * 6, y = 40 - R(i + 9) * 6; p.rect(x, y, 2, 8, '#4a3020'); p.ell(x + 1, y - 2, 6, 6 + R(i) * 3, i % 2 ? L : '#3a8a3a'); }
      p.rect(78, 26, 14, 10, '#9a6a4a'); p.poly([[76, 26], [85, 18], [94, 26]], '#8a3a3a'); p.rect(83, 30, 3, 3, '#ffdc8a');
      p.outline('#141a0c'); p.shade({ [SH]: '#7a8a50', [SK]: '#aabb88' });
      break;
    }
    case 'waechter': {
      const ST = '#5a5068', ST2 = '#403850', ST3 = '#7a7090';
      // großes Steingesicht
      p.ell(80, 50, 66, 44, ST);
      for (let i = 0; i < 14; i++) p.line(20 + R(i) * 120, 14 + R(i + 3) * 70, 24 + R(i) * 120 + R(i + 5) * 10, 20 + R(i + 3) * 70, ST2);
      // Augenhöhle
      if (frame === 1) { p.ell(80, 46, 26, 16, ST2); p.line(56, 46, 104, 46, '#140c1c', 2); for (let i = 0; i < 5; i++) p.line(62 + i * 9, 47, 60 + i * 9, 51, '#140c1c'); } // blinzelt
      else {
        p.ell(80, 46, 26, 16, '#140c1c');
        p.ell(80, 46, 22, 13, '#e8dce0'); p.ell(80, 46, 11, 11, '#c8304a'); p.ell(80, 46, 5, 6, '#1a0810'); p.ell(76, 42, 2, 2, '#ffffff');
      }
      // Brauen und Runen
      p.line(50, 28, 110, 26, ST2, 3);
      for (let i = 0; i < 6; i++) p.rect(34 + i * 18, 80, 6, 3, '#ff6a8a');
      p.outline('#100a16'); p.shade({ [ST]: ST3 });
      break;
    }
  }
  return p;
}

/** Bild-Nummer der kleinen Bewegung (Atmen, Schwanz, Zahnräder, Blinzeln). */
export function wonderFrame(id: string, t: number): number {
  switch (id) {
    case 'skelett': return t % 3.1 < 0.5 ? 1 : 0;
    case 'wurzel': return Math.floor(t / 1.4) % 2;
    case 'golem': return Math.floor(t / 2.2) % 2;
    case 'tor': return Math.floor(t / 0.35) % 4;
    case 'drache': return Math.floor(t / 1.6) % 2;
    case 'schiff': return Math.floor(t / 2) % 2;
    case 'wal': return Math.floor(t / 1.8) % 2;
    case 'pilzwald': return Math.floor(t / 1.2) % 2;
    case 'stadt': return Math.floor(t / 1.7) % 2;
    case 'stern': return Math.floor(t / 0.45) % 2;
    case 'uhrwerk': return Math.floor(t / 0.3) % 8;
    case 'schildkroete': return Math.floor(t / 2.5) % 2;
    case 'waechter': return t % 7 < 0.22 ? 1 : 0;
    default: return 0;
  }
}

/** Sprite-Name (Sheet `wonder`, Runde 12: alle 13 Arten, auch golden) oder null, wenn das Bild fehlt. */
export function wonderAnim(id: string, gold: boolean): string | null {
  const a = `wonder_${id}${gold ? '_gold' : ''}`;
  return hasSheet('wonder') && hasAnim('wonder', a) ? a : null;
}

const cache = new Map<string, HTMLCanvasElement>();
/** Fertiges Bild (abgedunkelt, damit es im Hintergrund bleibt). */
export function wonderImage(id: string, frame: number, gold = false): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${id}|${frame}|${gold ? 1 : 0}`;
  const old = cache.get(key);
  if (old) return old;
  const c = document.createElement('canvas');
  c.width = WONDER_W; c.height = WONDER_H;
  const x = c.getContext('2d')!;
  const img = x.createImageData(WONDER_W, WONDER_H);
  const pp = paint(id, frame).px;
  for (let i = 0; i < pp.length; i++) {
    const col = pp[i];
    if (!col) continue;
    const n = parseInt(col.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    if (gold) {
      // golden: Helligkeit auf eine Gold-Leiter legen (dunkel Bronze, hell fast weiß)
      const l = Math.min(1, (0.3 * r + 0.55 * gg + 0.15 * b) / 200);
      r = Math.round(90 + 165 * Math.min(1, l * 1.25)); gg = Math.round(50 + 180 * l); b = Math.round(20 + 120 * l * l);
    }
    img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}

export class Wonders {
  private checkT = 0;
  constructor(private g: Game) {}

  private placed(): { p: Placed; x: number; y: number }[] {
    const f = this.g.field;
    const out: { p: Placed; x: number; y: number }[] = [];
    const pxPerM = (f.rows / f.span) * BLOCK;
    for (const p of wondersIn(f.depth0, f.depth0 + f.span)) {
      // Mitte so legen, dass das Bild ganz ins Feld passt
      const half = WONDER_W / 2 + 8, lim = Math.max(0, f.cols * BLOCK / 2 - half);
      const x = Math.max(-lim, Math.min(lim, p.wx * BLOCK));
      const y = Math.max(WONDER_H / 2, Math.min(f.height - WONDER_H / 2, (p.depth - f.depth0) * pxPerM));
      out.push({ p, x, y });
    }
    return out;
  }

  /** Ab und zu prüfen, ob ein Wunder freigelegt wurde (ein Fünftel seiner Fläche offen). */
  update(dt: number) {
    this.checkT -= dt;
    if (this.checkT > 0) return;
    this.checkT = 0.7;
    const g = this.g, f = g.field, s = g.s;
    const seen = (s.wonders ??= {});
    for (const { p, x, y } of this.placed()) {
      if (seen[p.key]) continue;
      const c0 = Math.floor((x - WONDER_W / 2 + 16 - f.left) / BLOCK), c1 = Math.floor((x + WONDER_W / 2 - 16 - f.left) / BLOCK);
      const r0 = Math.floor((y - WONDER_H / 2 + 12) / BLOCK), r1 = Math.floor((y + WONDER_H / 2 - 12) / BLOCK);
      let open = 0, all = 0;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const i = f.at(c, r); if (i < 0) continue; all++; if (f.hp[i] <= 0) open++; }
      if (!all || open / all < 0.2) continue;
      this.discover(p, x, y);
    }
  }

  /** Erstes Freilegen eines Platzes: Erz-Fund, Konfetti, Meldung; golden = mehr und ein „Wow“-Moment. */
  private discover(p: Placed, x: number, y: number) {
    const g = this.g, s = g.s;
    const seen = (s.wonders ??= {});
    const newKind = !wonderKinds(s).has(p.def.id);
    seen[p.key] = Date.now();
    if (p.gold) seen[`gold:${p.key}`] = Date.now();
    const v = Math.max(s.oreRate, 2) * WONDER_SECS * (p.gold ? WONDER_GOLD_MULT : 1);
    g.addOre(v, x, y, true);
    g.confetti(x, y, p.gold ? 120 : 50);
    g.sparkle(x, y, p.gold ? 60 : 24);
    if (p.gold) {
      g.addShards(WONDER_GOLD_SHARDS, x, y);
      g.luck.addTicket(1, x, y);
      g.ring(x, y, '#ffd04d', 90);
      g.shake = Math.max(g.shake, 4);
      noteMoment(s, 'stern', `Goldenes Wunder: ${p.def.name}`, 40, '#ffd04d');
    } else if (newKind) noteMoment(s, 'relic', `Wunder entdeckt: ${p.def.name}`, 14, p.def.color);
    // die Krümel in der Nähe staunen
    let n = 0;
    for (const k of g.krumel) {
      if (n >= 4 || Math.abs(k.x - x) > 140 || Math.abs(k.y - y) > 100) continue;
      g.float(k.x, k.y - 12, ['Wow!', 'Ohh!', 'Uiii!', 'Guck mal!'][n % 4], p.gold ? '#ffd04d' : '#ffffff', 8);
      n++;
    }
    g.curios.onWonder(x, y);
    if (g.onScreen(x, y)) void import('../sfx').then(m => m.sfx('relic', p.gold ? 0.6 : 0.8), () => {});
    const kinds = wonderKinds(s).size;
    const bits = [newKind ? p.def.sub : '', `+${oreTxt(v)}`, p.gold ? `+${WONDER_GOLD_SHARDS} Pack-Splitter${g.luck.ticketsOn() ? ', +1 Rubbellos' : ''}` : '', newKind ? `Wunder-Galerie ${kinds}/${WONDERS.length}` : ''].filter(Boolean);
    g.rewards.toast({ text: p.gold ? `GOLDENES WUNDER: ${p.def.name}!` : `Wunder entdeckt: ${p.def.name}`, sub: bits.join(' · '), color: p.gold ? '#ffd04d' : p.def.color, life: p.gold ? 6 : undefined });
  }

  /**
   * Ist ein Stück des Wunders schon aufgedeckt? Nur dann wird es gezeichnet (auch nicht, solange ein neues Feld
   * noch nachwächst, und nicht außerhalb des aktuellen Feldes). Ohne Nebel (?nebel=0) immer.
   */
  private revealed(x: number, y: number): boolean {
    const g = this.g, f = g.field;
    if (!g.fog.on) return true;
    if (f.appear < 1) return false;
    const step = BLOCK;
    for (let yy = y - WONDER_H / 2 + step / 2; yy < y + WONDER_H / 2; yy += step) {
      if (yy < 0 || yy >= f.height) continue;
      for (let xx = x - WONDER_W / 2 + step / 2; xx < x + WONDER_W / 2; xx += step) {
        if (xx < f.left || xx >= f.left + f.width) continue;
        if (!g.fogAt(xx, yy)) return true;
      }
    }
    return false;
  }

  /** Hinter den Blöcken zeichnen (Blöcke verdecken es, bis man es freigräbt). */
  render(ctx: CanvasRenderingContext2D, lights: [number, number, string, number][], dark: [number, number, number][]) {
    const g = this.g, t = g.time;
    const [vx0, vy0] = g.toWorld(0, 0), [vx1, vy1] = g.toWorld(g.viewW, g.viewH);
    for (const { p, x, y } of this.placed()) {
      if (x + WONDER_W / 2 < vx0 || x - WONDER_W / 2 > vx1 || y + WONDER_H / 2 < vy0 || y - WONDER_H / 2 > vy1) continue;
      if (!this.revealed(x, y)) continue; // Wunsch der Person: nichts durch den Nebel verraten
      const anim = wonderAnim(p.def.id, p.gold);
      const frame = wonderFrame(p.def.id, t);
      // Runde 30 (Wunsch der Person): Felsnische mit Boden, Licht und Deko, damit das Wunder nicht in der Luft hängt
      const nest = `nest_${p.def.id}`;
      if (hasAnim('wonder_nest', nest)) {
        drawSprite(ctx, 'wonder_nest', nest, t, x + NEST_DX, y + NEST_DY);
        glow(ctx, x, y + WONDER_H / 2 - 6, 60, '255,190,120', 0.08, 'lin');
      }
      ctx.save();
      ctx.globalAlpha = anim ? (p.gold ? 0.92 : 0.88) : p.gold ? 0.8 : 0.62; // Runde 25: klarer (Sprites sind dunkel genug gemalt)
      if (anim) drawSprite(ctx, 'wonder', anim, t, x, y, { frame });
      else { const img = wonderImage(p.def.id, frame, p.gold); if (img) ctx.drawImage(img, Math.round(x - WONDER_W / 2), Math.round(y - WONDER_H / 2)); }
      ctx.restore();
      if (p.gold) {
        // Glitzer-Kreuzchen über dem goldenen Wunder
        for (let n = 0; n < 7; n++) {
          const ph = (t * 0.6 + n * 0.37) % 1;
          if (ph > 0.35) continue;
          const hx = x - WONDER_W / 2 + 12 + (hash(n, p.depth, 41) % (WONDER_W - 24)), hy = y - WONDER_H / 2 + 8 + (hash(n, p.depth, 43) % (WONDER_H - 16));
          const a = Math.sin(ph / 0.35 * Math.PI);
          ctx.fillStyle = `rgba(255,240,180,${a})`;
          ctx.fillRect(hx - 2, hy, 5, 1); ctx.fillRect(hx, hy - 2, 1, 5);
        }
        glow(ctx, x, y, 70, '255,210,90', 0.12, 'lin');
      }
      for (const [lx, ly, col, r] of p.def.lights) {
        const wx = x - WONDER_W / 2 + lx, wy = y - WONDER_H / 2 + ly, rr = r * (0.85 + 0.15 * Math.sin(t * 1.3 + lx));
        glow(ctx, wx, wy, rr, col, 0.35, 'lin');
        lights.push([wx, wy, col, rr * 0.7]);
        dark.push([wx, wy, rr * 1.4]);
      }
      // der Drache schnarcht: kleine Zzz steigen auf
      if (p.def.id === 'drache' || p.def.id === 'golem') {
        ctx.font = '6px Silkscreen, monospace';
        ctx.textAlign = 'center';
        for (let n = 0; n < 3; n++) {
          const k = (t * 0.35 + n / 3) % 1;
          const zx = x - WONDER_W / 2 + (p.def.id === 'drache' ? 30 : 80) + k * 14 + Math.sin(k * 6 + n) * 2, zy = y - WONDER_H / 2 + (p.def.id === 'drache' ? 58 : 8) - k * 26;
          ctx.fillStyle = `rgba(220,210,255,${0.6 * Math.sin(k * Math.PI)})`;
          ctx.fillText('z', zx, zy);
        }
        ctx.textAlign = 'left';
      }
    }
  }
}
