// Seltene „Wunder“ im Hintergrund der Höhlen: Riesen-Skelett, versunkenes Schiff, schlafender Drache …
// Sie liegen fest an einer Tiefe (gleich in jedem Lauf), hinter den Blöcken, und tauchen beim Graben langsam auf.
// Wer eins zum ersten Mal freilegt, bekommt eine Meldung und einen kleinen Erz-Fund.
// Bild: Sprite `wonder_<id>` (Sheet `wonder`), sonst ein im Code gemaltes Pixel-Bild.
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { BLOCK } from './field';
import { glow } from './glow';
import { hash } from './scenery';
import type { Game } from './game';

export interface WonderDef {
  id: string; name: string; sub: string;
  /** Tiefenbereich (m), in dem es vorkommen kann */
  from: number; to?: number;
  /** leuchtende Stellen (Pixel im 160×96-Bild): x, y, Farbe, Radius */
  lights: [number, number, string, number][];
}
export const WONDER_W = 160, WONDER_H = 96;

export const WONDERS: WonderDef[] = [
  { id: 'skelett', name: 'Riesen-Skelett', sub: 'Ein uraltes Wesen, größer als das ganze Dorf', from: 0, lights: [[29, 58, '255,220,150', 9]] },
  { id: 'wurzel', name: 'Weltenbaum-Wurzel', sub: 'Irgendwo ganz oben steht ein riesiger Baum', from: 0, to: 110, lights: [[64, 40, '150,255,230', 7], [90, 62, '150,255,230', 7], [56, 82, '150,255,230', 6]] },
  { id: 'schiff', name: 'Versunkenes Schiff', sub: 'Wie kommt ein Schiff so tief unter die Erde?', from: 15, lights: [[51, 58, '150,220,255', 7], [73, 56, '150,220,255', 7], [116, 53, '150,220,255', 7]] },
  { id: 'golem', name: 'Schlafender Golem', sub: 'Er schnarcht ganz leise im Stein', from: 30, lights: [[72, 20, '120,255,240', 6], [87, 20, '120,255,240', 6], [80, 45, '120,255,240', 5]] },
  { id: 'tor', name: 'Uraltes Tor', sub: 'Runen leuchten. Wohin führt es?', from: 45, lights: [[80, 50, '200,120,255', 18], [44, 40, '200,120,255', 6], [116, 40, '200,120,255', 6]] },
  { id: 'drache', name: 'Schlafender Drache', sub: 'Pssst … nicht wecken!', from: 60, lights: [[12, 76, '255,140,60', 7], [100, 70, '255,200,120', 8]] },
];

/** Alle so viele Meter ein Platz für ein Wunder; die ersten drei Plätze haben sicher eins, bis 200 m drei von vier, danach knapp jeder zweite. */
export const WONDER_STEP = 24;
/** die ersten Plätze sind fest (eine kleine Geschichte beim ersten Abstieg) */
const FIRST = ['skelett', 'wurzel', 'schiff'];
const WONDER_CHANCE = 45, WONDER_CHANCE_EARLY = 75;
/** Erz-Fund beim ersten Freilegen: so viele Sekunden Erz */
export const WONDER_SECS = 45;

export interface Placed { def: WonderDef; depth: number; wx: number; key: string }

/** Wunder auf Platz k (fest, gleich in jedem Lauf) oder null. */
export function wonderSlot(k: number): Placed | null {
  if (k < 1) return null;
  const h = hash(k, 3, 211);
  if (k > FIRST.length && h % 100 >= (k <= 8 ? WONDER_CHANCE_EARLY : WONDER_CHANCE)) return null;
  const depth = k * WONDER_STEP + 4 + ((h >>> 8) % 12);
  const ok = WONDERS.filter(w => depth >= w.from && depth < (w.to ?? Infinity));
  // gleiches Wunder nicht zweimal hintereinander
  const prev = k > 1 ? lastBefore(k) : null;
  const pool = ok.filter(w => w.id !== prev) .length ? ok.filter(w => w.id !== prev) : ok;
  const def = k <= FIRST.length ? WONDERS.find(w => w.id === FIRST[k - 1])! : pool[(h >>> 12) % pool.length];
  return { def, depth, wx: ((h >>> 20) % 9) - 4, key: `${def.id}@${depth}` };
}
function lastBefore(k: number): string | null {
  for (let j = k - 1; j >= 1; j--) { const p = wonderSlot(j); if (p) return p.def.id; }
  return null;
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
  }
  return p;
}

const cache = new Map<string, HTMLCanvasElement>();
/** Fertiges Bild (abgedunkelt, damit es im Hintergrund bleibt). */
export function wonderImage(id: string, frame: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${id}|${frame}`;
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
    img.data[i * 4] = (n >> 16) & 255; img.data[i * 4 + 1] = (n >> 8) & 255; img.data[i * 4 + 2] = n & 255; img.data[i * 4 + 3] = 255;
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
      seen[p.key] = Date.now();
      const first = !Object.keys(seen).some(k => k !== p.key && k.startsWith(p.def.id + '@'));
      const v = Math.max(s.oreRate, 2) * WONDER_SECS;
      g.addOre(v, x, y, true);
      g.confetti(x, y, 50);
      g.sparkle(x, y, 24);
      if (g.onScreen(x, y)) void import('../sfx').then(m => m.sfx('relic', 0.8), () => {});
      g.rewards.toast({ text: `Wunder entdeckt: ${p.def.name}`, sub: `${first ? p.def.sub + ' · ' : ''}+${oreTxt(v)}`, color: '#ffd27a' });
    }
  }

  /** Hinter den Blöcken zeichnen (Blöcke verdecken es, bis man es freigräbt). */
  render(ctx: CanvasRenderingContext2D, lights: [number, number, string, number][], dark: [number, number, number][]) {
    const g = this.g, t = g.time;
    const [vx0, vy0] = g.toWorld(0, 0), [vx1, vy1] = g.toWorld(g.viewW, g.viewH);
    for (const { p, x, y } of this.placed()) {
      if (x + WONDER_W / 2 < vx0 || x - WONDER_W / 2 > vx1 || y + WONDER_H / 2 < vy0 || y - WONDER_H / 2 > vy1) continue;
      const anim = `wonder_${p.def.id}`;
      const frame = p.def.id === 'drache' ? Math.floor(t / 1.6) % 2 : p.def.id === 'schiff' ? Math.floor(t / 2) % 2 : 0;
      ctx.save();
      const own = hasSheet('wonder') && hasAnim('wonder', anim);
      ctx.globalAlpha = own ? 0.75 : 0.62;
      if (own) drawSprite(ctx, 'wonder', anim, t, x, y);
      else { const img = wonderImage(p.def.id, frame); if (img) ctx.drawImage(img, Math.round(x - WONDER_W / 2), Math.round(y - WONDER_H / 2)); }
      ctx.restore();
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
          const zx = x - WONDER_W / 2 + (p.def.id === 'drache' ? 18 : 80) + k * 14 + Math.sin(k * 6 + n) * 2, zy = y - WONDER_H / 2 + (p.def.id === 'drache' ? 66 : 12) - k * 26;
          ctx.fillStyle = `rgba(220,210,255,${0.6 * Math.sin(k * Math.PI)})`;
          ctx.fillText('z', zx, zy);
        }
        ctx.textAlign = 'left';
      }
    }
  }
}
