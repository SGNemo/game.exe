// Runde 43 (Kritiker-Liste, Wunsch der Person): der Kern-Baum als echter kleiner Baum.
// Mitte = der Kern, von dort wachsen drei Wege nach außen: Graben (Wurzeln nach unten), Erz & Brett (Ast links)
// und Glück (Ast rechts). Nur Ansicht: Kosten, Stufen und Regeln kommen unverändert aus KERN_UPS (kein neues Balancing).
import { oreTxt } from '../coins';
import { KERN_BY_ID, KERN_UPS, kernUpOpen, type KernUpDef } from '../data/progress';
import { drawSprite, hasAnim } from '../assets';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { effectStep, esc } from './modal';

/** Größe der Szene in Bild-Pixeln (wird ganzzahlig hochskaliert). */
export const TREE_W = 240, TREE_H = 200;
const CORE = { x: 120, y: 106 };

export type BranchId = 'graben' | 'brett' | 'glueck';
export const BRANCHES: Record<BranchId, { name: string; col: string; hi: string; dark: string; mid: string }> = {
  graben: { name: 'Graben', col: '#ff8a4a', hi: '#ffc48a', dark: '#7a3418', mid: '#c4602e' },
  brett: { name: 'Erz & Brett', col: '#4ad8e8', hi: '#b4f4ff', dark: '#155a6a', mid: '#2a9aac' },
  glueck: { name: 'Glück', col: '#e86ad8', hi: '#ffc0f4', dark: '#6a1e62', mid: '#b044a4' },
};

export interface TreeNode { id: string; x: number; y: number; branch: BranchId; parent: string | null; icon: [string, string, number]; /** Bild in `ui_fein` (24x24), wenn der Baum in doppelter Auflösung gemalt wird */ fein: string }
/** Lage jedes Kern-Upgrades im Baum; parent = Knoten näher am Kern (nur Optik, außer needUp, das gilt wie bisher). */
export const TREE_NODES: TreeNode[] = [
  // Graben: Wurzeln nach unten
  { id: 'k_power', x: 120, y: 136, branch: 'graben', parent: null, icon: ['ui_icons', 'power', 1], fein: 'power' },
  { id: 'k_reach', x: 92, y: 156, branch: 'graben', parent: 'k_power', icon: ['ui_icons', 'axe', 1], fein: 'axe' },
  { id: 'k_start', x: 148, y: 156, branch: 'graben', parent: 'k_power', icon: ['ui_icons', 'time', 1], fein: 'time' },
  { id: 'k_echo', x: 120, y: 170, branch: 'graben', parent: 'k_power', icon: ['endgame_icons', 'ascend', 1], fein: 'ascend' },
  // Erz & Brett: Ast nach links oben
  { id: 'k_value', x: 92, y: 90, branch: 'brett', parent: null, icon: ['ui_icons', 'ore', 1], fein: 'ore' },
  { id: 'k_cheap', x: 64, y: 76, branch: 'brett', parent: 'k_value', icon: ['ui_icons', 'coin', 1], fein: 'coin' },
  { id: 'k_buyer', x: 34, y: 92, branch: 'brett', parent: 'k_cheap', icon: ['ui_icons', 'auto', 1], fein: 'gear' },
  { id: 'k_board2', x: 66, y: 50, branch: 'brett', parent: 'k_cheap', icon: ['endgame_icons', 'board2', 1], fein: 'board2' },
  { id: 'k_trap', x: 36, y: 36, branch: 'brett', parent: 'k_board2', icon: ['ui_icons', 'drop', 1], fein: 'drop' },
  { id: 'k_bell', x: 94, y: 28, branch: 'brett', parent: 'k_board2', icon: ['peg', 'bell', 2], fein: 'bell' },
  // Glück: Ast nach rechts oben
  { id: 'k_shards', x: 148, y: 90, branch: 'glueck', parent: null, icon: ['ui_icons', 'card', 1], fein: 'card' },
  { id: 'k_packs', x: 176, y: 76, branch: 'glueck', parent: 'k_shards', icon: ['ui_icons', 'pack', 1], fein: 'pack' },
  { id: 'k_gain', x: 206, y: 92, branch: 'glueck', parent: 'k_packs', icon: ['ui_icons', 'core', 1], fein: 'core' },
  { id: 'k_reel4', x: 174, y: 50, branch: 'glueck', parent: 'k_packs', icon: ['ui_icons', 'slot', 1], fein: 'slot' },
];
export const NODE_BY_ID: Record<string, TreeNode> = Object.fromEntries(TREE_NODES.map(n => [n.id, n]));
const R = 10; // Knoten-Radius in Bild-Pixeln

// ---------- kleine Pixel-Helfer (alles auf ganze Bild-Pixel) ----------
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
function px(c: CanvasRenderingContext2D, x: number, y: number, col: string, w = 1, h = 1) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); }
function disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) {
  c.fillStyle = col;
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
function diamond(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) {
  c.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = r - Math.abs(y); c.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
/** Punkt auf einer leicht gebogenen Linie (quadratische Kurve, Bogen fest je Kante). */
function bez(a: { x: number; y: number }, b: { x: number; y: number }, bend: number, t: number) {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  const cx = mx - dy / l * bend, cy = my + dx / l * bend;
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y, nx: -dy / l, ny: dx / l };
}
function strokeCurve(c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, bend: number, w0: number, w1: number, col: string, upto = 1) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.5);
  c.fillStyle = col;
  for (let i = 0; i <= steps * upto; i++) {
    const t = i / steps, p = bez(a, b, bend, t), w = Math.round(w0 + (w1 - w0) * t);
    c.fillRect(Math.round(p.x - w / 2), Math.round(p.y - w / 2), w, w);
  }
}

/**
 * Runde 44 (Detail-Runde): Ast mit Rinde statt flacher Linie. Licht oben links, Schatten unten rechts,
 * dazu kurze Rillen quer und ab und zu ein Astknoten (fest per Hash, ändert sich nie).
 */
function barkCurve(c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, bend: number, w0: number, w1: number,
  pal: { base: string; hi: string; lo: string; groove: string }, seed: number) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.5);
  const n0 = bez(a, b, bend, 0);
  const flip = n0.nx + n0.ny > 0 ? -1 : 1; // Licht-Seite zeigt nach oben links
  strokeCurve(c, a, b, bend, w0, w1, pal.base);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = bez(a, b, bend, t), w = Math.round(w0 + (w1 - w0) * t);
    if (w < 3) continue;
    const o = (w - 1) / 2;
    px(c, p.x + p.nx * flip * o, p.y + p.ny * flip * o, pal.hi);
    px(c, p.x - p.nx * flip * o, p.y - p.ny * flip * o, pal.lo);
    if (w >= 5) px(c, p.x - p.nx * flip * (o - 1), p.y - p.ny * flip * (o - 1), pal.lo);
  }
  // Rillen: kurze dunkle Striche längs der Rinde, nicht im Takt
  for (let i = 2; i < steps - 2; i += 3 + Math.floor(hash(seed * 31 + i) * 4)) {
    const t = i / steps, p = bez(a, b, bend, t), w = Math.round(w0 + (w1 - w0) * t);
    if (w < 4) continue;
    const off = (hash(seed * 17 + i * 5) - 0.5) * (w - 3);
    const q = bez(a, b, bend, Math.min(1, t + 2 / steps));
    px(c, p.x + p.nx * off, p.y + p.ny * off, pal.groove);
    px(c, q.x + q.nx * off, q.y + q.ny * off, pal.groove);
  }
  // ein Astknoten je längerem Ast
  if (steps > 30) {
    const t = 0.35 + 0.3 * hash(seed * 7 + 1), p = bez(a, b, bend, t);
    px(c, p.x - 1, p.y - 1, pal.groove, 2, 2); px(c, p.x - 1, p.y - 1, pal.lo);
  }
}
const BARK = { base: '#43304e', hi: '#64507a', lo: '#2e2038', groove: '#21162c' };
const ROOT_BARK = { base: '#3a2630', hi: '#5a3c40', lo: '#281820', groove: '#1c1016' };

interface EdgeDef { from: { x: number; y: number }; to: TreeNode; bend: number; w0: number; w1: number }
function edgesOf(): EdgeDef[] {
  return TREE_NODES.map((n, i) => {
    const p = n.parent ? NODE_BY_ID[n.parent] : CORE;
    const inner = !n.parent;
    const bend = (hash(i * 7 + 3) - 0.5) * 10 + (n.branch === 'graben' ? 0 : n.x < CORE.x ? -3 : 3);
    return { from: p, to: n, bend, w0: inner ? 8 : 6, w1: inner ? 6 : 4 };
  });
}
const EDGES = edgesOf();

export interface TreeState { lvl: (id: string) => number; open: (id: string) => boolean; afford: (id: string) => boolean; max: (id: string) => boolean; shown: (id: string) => boolean }

/** Hintergrund: dunkle Höhlen-Kammer mit Felsrand, Staub und ein paar Kristallen (fest gewürfelt, ändert sich nie). */
let bgCache: HTMLCanvasElement | null = null;
function background(): HTMLCanvasElement {
  if (bgCache) return bgCache;
  const cv = document.createElement('canvas'); cv.width = TREE_W; cv.height = TREE_H;
  const c = cv.getContext('2d')!;
  // weicher Verlauf in Stufen (Pixel-Bänder statt glatter Fläche)
  const bands = ['#0d0718', '#120a20', '#170d28', '#1c1030', '#211437', '#26183e'];
  for (let y = 0; y < TREE_H; y++) for (let x = 0; x < TREE_W; x += 2) {
    const d = Math.hypot((x - CORE.x) / 1.25, y - CORE.y) / 118;
    const k = Math.max(0, Math.min(bands.length - 1, Math.floor((1 - d) * bands.length + (hash(x * 131 + y * 977) - 0.5) * 0.9)));
    px(c, x, y, bands[k], 2, 1);
  }
  // Gesteins-Brocken an der Rückwand (zarte Flecken mit Lichtkante)
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(hash(i * 13 + 1) * TREE_W), y = Math.floor(hash(i * 17 + 5) * TREE_H);
    const r = 2 + Math.floor(hash(i * 19 + 2) * 4);
    if (Math.hypot(x - CORE.x, y - CORE.y) < 22) continue;
    disc(c, x, y, r, '#1a0f2a'); disc(c, x - 1, y - 1, r - 1, '#241838');
    px(c, x - r + 1, y - r + 2, '#33264a', Math.max(1, r - 1), 1);
  }
  // Felsrand rundherum: unregelmäßig, schwarzer Umriss nach innen, Lichtkante oben
  const edge = (t: number, seed: number) => 3 + Math.floor(hash(Math.floor(t / 5) * 31 + seed) * 4) + Math.floor(hash(Math.floor(t / 13) * 7 + seed) * 3);
  for (let x = 0; x < TREE_W; x++) {
    const top = edge(x, 1), bot = edge(x, 2);
    px(c, x, 0, '#08040f', 1, top); px(c, x, top, '#000', 1, 1); px(c, x, top - 1, '#2c1f42', 1, 1);
    px(c, x, TREE_H - bot, '#08040f', 1, bot); px(c, x, TREE_H - bot - 1, '#000', 1, 1);
  }
  for (let y = 0; y < TREE_H; y++) {
    const l = edge(y, 3), r = edge(y, 4);
    px(c, 0, y, '#08040f', l, 1); px(c, l, y, '#000', 1, 1);
    px(c, TREE_W - r, y, '#08040f', r, 1); px(c, TREE_W - r - 1, y, '#000', 1, 1);
  }
  // Kristalle in den Ecken (Neon wie die Erze, mit Umriss)
  const crystal = (x: number, y: number, h: number, col: string, hi: string) => {
    for (let k = 0; k < h; k++) { const w = Math.max(1, Math.round((1 - k / h) * 3)); px(c, x - w - 1, y - k, '#000', w * 2 + 3, 1); }
    for (let k = 0; k < h - 1; k++) { const w = Math.max(0, Math.round((1 - k / h) * 3) - 1); px(c, x - w, y - k, col, w * 2 + 1, 1); px(c, x - w, y - k, hi, 1, 1); }
  };
  crystal(16, 190, 9, '#7b5cff', '#c4b4ff'); crystal(22, 192, 6, '#5a8cff', '#b4d0ff');
  crystal(226, 188, 10, '#ff5ad8', '#ffc0f4'); crystal(218, 191, 6, '#e86ad8', '#ffd0f8');
  crystal(220, 20, 7, '#4ad8e8', '#c4fbff'); crystal(14, 22, 6, '#ffd24a', '#fff0b0');
  // Staub
  for (let i = 0; i < 60; i++) px(c, hash(i * 23 + 9) * TREE_W, hash(i * 29 + 4) * TREE_H, i % 3 ? '#3a2c52' : '#5a4878');
  bgCache = cv;
  return cv;
}

/** Zeichnet den ganzen Baum in ein Bild in Bild-Pixeln. fein: Leinwand ist doppelt aufgelöst (ctx.scale(2, 2)), Icons aus `ui_fein`. grow: Knoten-Id + 0..1 für die Wachs-Animation nach einem Kauf. */
export function paintTree(c: CanvasRenderingContext2D, st: TreeState, sel: string | null, hover: string | null, grow?: { id: string; t: number }, fein = false) {
  c.imageSmoothingEnabled = false;
  c.drawImage(background(), 0, 0);
  // Lichtschein um den Kern (ruhige Stufen, kein Blinken)
  const total = TREE_NODES.reduce((a, n) => a + st.lvl(n.id), 0);
  const glowR = 18 + Math.min(14, total);
  for (let r = glowR; r > 10; r -= 3) { c.globalAlpha = 0.05 + (glowR - r) * 0.004; disc(c, CORE.x, CORE.y, r, '#ff9a5a'); }
  c.globalAlpha = 1;

  const shown = EDGES.filter(e => st.shown(e.to.id));
  // Stamm: vom Kern nach oben bis zur Gabelung (bloß Holz, damit es ein Baum ist)
  const fork = { x: CORE.x, y: CORE.y - 12 };
  // 1) schwarzer Umriss aller Äste und Wurzeln
  for (const e of shown) strokeCurve(c, e.from, e.to, e.bend, e.w0 + 2, e.w1 + 2, '#000');
  // 2) Rinde (noch nicht gewachsen = dunkles Holz)
  shown.forEach((e, i) => barkCurve(c, e.from, e.to, e.bend, e.w0, e.w1, e.to.branch === 'graben' ? ROOT_BARK : BARK, i + 1));
  // 3) gewachsene Teile leuchten in der Farbe des Weges (vom Kern nach außen)
  for (const e of shown) {
    const b = BRANCHES[e.to.branch];
    const has = st.lvl(e.to.id) > 0;
    const t = grow?.id === e.to.id ? grow.t : has ? 1 : 0;
    if (t <= 0) continue;
    const u = Math.min(1, t * 1.6);
    // leuchtende Ader mit dunklerem Saum unten rechts (nicht flach)
    strokeCurve(c, { x: e.from.x + 1, y: e.from.y + 1 }, { x: e.to.x + 1, y: e.to.y + 1 }, e.bend, Math.max(2, e.w0 - 2), Math.max(1, e.w1 - 2), b.mid, u);
    strokeCurve(c, e.from, e.to, e.bend, Math.max(2, e.w0 - 2), Math.max(1, e.w1 - 2), b.col, u);
    strokeCurve(c, { x: e.from.x - 1, y: e.from.y - 1 }, { x: e.to.x - 1, y: e.to.y - 1 }, e.bend, 1, 1, b.hi, u);
  }
  // 4) Blätter, Blüten und Wurzelhaare: je mehr Stufen auf einem Weg, desto voller
  EDGES.forEach((e, i) => {
    if (!st.shown(e.to.id)) return;
    const lv = st.lvl(e.to.id);
    const g = grow?.id === e.to.id ? grow.t : 1;
    const n = Math.min(4, lv) * (g >= 1 ? 1 : 0) + (g < 1 && lv > 1 ? Math.min(3, lv - 1) : 0);
    for (let k = 0; k < n; k++) {
      const t = 0.25 + 0.5 * hash(i * 41 + k * 7);
      const p = bez(e.from, e.to, e.bend, t);
      const side = hash(i * 3 + k * 11) < 0.5 ? -1 : 1;
      const off = (e.w0 / 2 + 2) * side;
      const lx = Math.round(p.x + p.nx * off), ly = Math.round(p.y + p.ny * off);
      if (e.to.branch === 'graben') {
        // Wurzelhaar: kleine Ranke nach außen
        px(c, lx, ly, '#000', 2, 3); px(c, lx + side, ly + 2, '#000', 2, 2);
        px(c, lx, ly, '#a06a48', 1, 2); px(c, lx + side, ly + 2, '#7a4a34', 1, 1);
      } else {
        // Blatt (Erz & Brett) bzw. Blüte (Glück), mit schwarzem Rand
        px(c, lx - 2, ly - 1, '#000', 5, 3); px(c, lx - 1, ly - 2, '#000', 3, 5);
        if (e.to.branch === 'brett') {
          px(c, lx - 1, ly - 1, '#3f8f5a', 3, 2); px(c, lx, ly - 1, '#7ad88a'); px(c, lx - 1, ly + 1, '#2c6844', 2, 1);
        } else {
          px(c, lx - 1, ly, '#e86ad8', 3, 1); px(c, lx, ly - 1, '#e86ad8', 1, 3); px(c, lx, ly, '#ffe08a');
        }
      }
    }
  });
  // Stamm über den Ast-Anfängen
  strokeCurve(c, { x: CORE.x, y: CORE.y }, fork, 0, 12, 10, '#000');
  barkCurve(c, { x: CORE.x, y: CORE.y }, fork, 0, 10, 8, BARK, 99);
  if (total > 0) strokeCurve(c, { x: CORE.x, y: CORE.y }, fork, 0, 3, 2, '#ffb07a');

  // 5) der Kern in der Mitte
  disc(c, CORE.x, CORE.y, 13, '#000');
  disc(c, CORE.x, CORE.y, 12, '#5a2a1c');
  disc(c, CORE.x, CORE.y, 10, '#2a1410');
  for (let k = 0; k < 8; k++) { // Glut-Punkte im Ring
    const a = k / 8 * Math.PI * 2 + 0.3;
    px(c, CORE.x + Math.cos(a) * 11.5, CORE.y + Math.sin(a) * 11.5, k % 2 ? '#ff9a5a' : '#ffd08a');
  }
  if (fein && hasAnim('ui_fein', 'kernherz')) drawSprite(c, 'ui_fein', 'kernherz', 0, CORE.x, CORE.y, { scale: 0.5 });
  else if (hasAnim('endgame_icons', 'core_heart')) drawSprite(c, 'endgame_icons', total > 0 ? 'core_heart_glow' : 'core_heart', 0, CORE.x, CORE.y, { scale: 1 });
  else disc(c, CORE.x, CORE.y, 5, '#ff7a3a');

  // 6) Knoten
  for (const n of TREE_NODES) {
    if (!st.shown(n.id)) continue;
    const b = BRANCHES[n.branch];
    const lv = st.lvl(n.id), open = st.open(n.id), mx = st.max(n.id);
    const deep = !!KERN_BY_ID[n.id]?.needKern;
    // noch nicht gewachsen: Vorgänger hat keine Stufe -> etwas blasser (nur Optik)
    const far = !lv && n.parent && !st.lvl(n.parent);
    const shape = deep ? diamond : disc;
    const rr = deep ? R + 2 : R;
    if (n.id === sel || n.id === hover) {
      // goldene Ecken wie beim Hover-Umriss in der Welt (gewählt), lila beim Drüberfahren
      const col = n.id === sel ? '#ffe08a' : '#a890c8', e = rr + 4;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x0 = n.x + sx * e, y0 = n.y + sy * e;
        px(c, Math.min(x0, x0 - sx * 3) - 1, y0 - 1, '#000', 6, 3); px(c, x0 - 1, Math.min(y0, y0 - sy * 3) - 1, '#000', 3, 6);
        px(c, Math.min(x0, x0 - sx * 3), y0, col, 4, 1); px(c, x0, Math.min(y0, y0 - sy * 3), col, 1, 4);
      }
    }
    shape(c, n.x, n.y, rr + 1, '#000');
    // Ring mit Licht oben links und Schatten unten rechts
    shape(c, n.x, n.y, rr, !open ? '#1e1828' : mx ? '#b8862a' : lv ? b.mid : '#3c3050');
    shape(c, n.x - 1, n.y - 1, rr - 1, !open ? '#2a2236' : mx ? '#ffd24a' : lv ? b.col : '#55456a');
    shape(c, n.x, n.y, rr - 2, '#000');
    shape(c, n.x, n.y, rr - 3, lv ? b.dark : '#1a1026');
    if (lv) px(c, n.x - (deep ? 3 : 4), n.y - (deep ? 5 : 6), b.hi, deep ? 2 : 3, 1); // Lichtkante oben links
    const [sh, anim, sc] = n.icon;
    const glow = lv > 0 && hasAnim(sh, anim + '_glow') ? anim + '_glow' : anim;
    const alpha = !open ? 0.35 : far ? 0.6 : 1;
    if (fein && hasAnim('ui_fein', n.fein)) drawSprite(c, 'ui_fein', n.fein, 0, n.x, n.y, { scale: 0.5, alpha });
    else drawSprite(c, sh, glow, 0, n.x, n.y, { scale: sc, alpha });
    // kaufbar: kleines goldenes Plus oben rechts
    if (open && !mx && st.afford(n.id)) {
      const bx = n.x + rr - 2, by = n.y - rr - 1;
      px(c, bx - 1, by - 1, '#000', 5, 5); px(c, bx, by + 1, '#ffe08a', 3, 1); px(c, bx + 1, by, '#ffe08a', 1, 3);
    }
    // gesperrt: kleines Schloss
    if (!open) {
      const lx = n.x - 2, ly = n.y - 1;
      px(c, lx - 1, ly - 3, '#000', 7, 8); px(c, lx, ly, '#c8b480', 5, 4); px(c, lx + 1, ly - 2, '#c8b480', 1, 2); px(c, lx + 3, ly - 2, '#c8b480', 1, 2); px(c, lx + 1, ly - 3, '#c8b480', 3, 1); px(c, lx + 2, ly + 1, '#000', 1, 2);
    }
    // Stufen-Punkte unter dem Knoten (bis zu 10, sonst Zahl im HTML)
    const kmax = KERN_BY_ID[n.id]?.max;
    if (kmax && kmax <= 10) {
      const w = kmax * 2 - 1, x0 = n.x - Math.floor(w / 2), y0 = n.y + rr + 2;
      px(c, x0 - 1, y0 - 1, '#000', w + 2, 3);
      for (let k = 0; k < kmax; k++) px(c, x0 + k * 2, y0, k < lv ? (mx ? '#ffd24a' : b.hi) : '#3a2e4c');
    }
  }
  // 7) Wachs-Funken nach einem Kauf (Ring wird größer und verblasst)
  if (grow && grow.t < 1) {
    const n = NODE_BY_ID[grow.id];
    if (n) {
      const b = BRANCHES[n.branch];
      const r = Math.round(R + 2 + grow.t * 10);
      c.globalAlpha = 1 - grow.t;
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2;
        px(c, n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, k % 2 ? b.hi : '#fff');
      }
      c.globalAlpha = 1;
    }
  }
}

/** Baut den Kern-Baum in `host` auf (Bild + unsichtbare Knöpfe + Info-Kasten) und kauft direkt dort, ohne das Fenster neu zu öffnen. */
export function mountKernTree(game: Game, host: HTMLElement, onChange: () => void) {
  const s = game.s;
  const st: TreeState = {
    lvl: id => s.kern.ups[id] || 0,
    open: id => kernUpOpen(s, KERN_BY_ID[id]),
    max: id => { const u = KERN_BY_ID[id]; return u.max !== undefined && (s.kern.ups[id] || 0) >= u.max; },
    afford: id => s.kern.shards >= KERN_BY_ID[id].cost(s.kern.ups[id] || 0),
    shown: () => true,
  };
  // Startauswahl: das günstigste, das man sich leisten kann, sonst Kern-Kraft
  const cand = KERN_UPS.filter(u => st.shown(u.id) && st.open(u.id) && !st.max(u.id) && st.afford(u.id)).sort((a, b) => a.cost(st.lvl(a.id)) - b.cost(st.lvl(b.id)));
  let sel: string = cand[0]?.id ?? 'k_power';
  let hover: string | null = null;
  let grow: { id: string; t: number } | undefined;

  // so groß wie möglich, aber Baum und Info-Kasten sollen ohne Scrollen ins Fenster passen
  const panel = host.closest<HTMLElement>('#panel');
  const availW = (panel?.clientWidth ?? TREE_W * 3 + 36) - 40;
  const availH = (panel ? parseFloat(getComputedStyle(panel).maxHeight) || 700 : 700) - 330;
  const byW = Math.floor(availW / TREE_W), byWSide = Math.floor((availW - 230) / TREE_W);
  // passt es nebeneinander (Info rechts), wird es oft größer als untereinander
  const side = Math.min(byWSide, Math.floor((availH + 120) / TREE_H)) >= Math.min(byW, Math.floor((availH - 110) / TREE_H));
  const S = Math.max(2, Math.min(4, side ? Math.min(byWSide, Math.floor((availH + 120) / TREE_H)) : Math.min(byW, Math.floor((availH - 110) / TREE_H))));
  host.innerHTML = `
    <div class="kt-legend">${(Object.keys(BRANCHES) as BranchId[]).map(b => `<span style="--c:${BRANCHES[b].col}">${BRANCHES[b].name}</span>`).join('')}</div>
    <div class="kt-body${side ? ' side' : ''}"><div class="kt-stage" style="width:${TREE_W * S}px;height:${TREE_H * S}px">
      <canvas width="${TREE_W * S}" height="${TREE_H * S}"></canvas>
      ${TREE_NODES.filter(n => st.shown(n.id)).map(n => `<button class="kt-node" data-kn="${n.id}" aria-label="${esc(KERN_BY_ID[n.id].name)}" style="left:${(n.x - R - 2) * S}px;top:${(n.y - R - 2) * S}px;width:${(2 * R + 5) * S}px;height:${(2 * R + 5) * S}px"></button>`).join('')}
      ${TREE_NODES.filter(n => st.shown(n.id) && (KERN_BY_ID[n.id].max ?? 99) > 10).map(n => `<span class="kt-lv" data-klv="${n.id}" style="left:${n.x * S}px;top:${(n.y + R + 1) * S}px"></span>`).join('')}
    </div>
    <div class="kt-info"></div>
    </div>`;
  const cv = host.querySelector('canvas')!;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // gerade Vergrößerung: doppelt aufgelöst malen, dann passen die feinen Icons genau aufs Bildschirm-Raster
  const fein = S % 2 === 0, k = fein ? 2 : 1;
  const buf = document.createElement('canvas'); buf.width = TREE_W * k; buf.height = TREE_H * k;
  const bctx = buf.getContext('2d')!;
  bctx.scale(k, k);
  const info = host.querySelector<HTMLElement>('.kt-info')!;

  const draw = () => {
    paintTree(bctx, st, sel, hover, grow, fein);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, TREE_W * S, TREE_H * S);
    for (const el of host.querySelectorAll<HTMLElement>('[data-klv]')) {
      const l = st.lvl(el.dataset.klv!);
      el.textContent = l ? 'Lv ' + l : '';
    }
  };
  const fillInfo = () => {
    const u: KernUpDef = KERN_BY_ID[sel];
    const n = NODE_BY_ID[sel], b = BRANCHES[n.branch];
    const lvl = st.lvl(sel), mx = st.max(sel), open = st.open(sel), cost = u.cost(lvl);
    const need = open ? '' : u.needKern && s.kern.count < u.needKern ? `ab dem ${u.needKern}. Kernbruch` : u.needUp ? `braucht ${KERN_BY_ID[u.needUp]?.name ?? ''}` : '';
    info.style.setProperty('--c', b.col);
    info.innerHTML = `<div class="kt-ihead"><b>${esc(u.name)}</b><small>${b.name}${u.needKern ? ' · Tiefer Kern' : ''} · ${lvl ? `Stufe ${lvl}${u.max ? '/' + u.max : ''}` : 'noch nicht gelernt'}</small></div>
      <div class="kt-eff">${!lvl ? esc(u.effect(1)) : mx ? esc(u.effect(lvl)) : effectStep(u.effect(lvl), u.effect(lvl + 1))}</div>
      ${need ? `<div class="ck-need">${esc(need)}</div>` : ''}
      <button class="primary" ${mx || !open || s.kern.shards < cost ? 'disabled' : ''}>${mx ? 'MAX' : oreTxt(cost, 'Kernsplitter')}</button>`;
    info.querySelector('button')!.addEventListener('click', () => buy(sel));
  };
  const animate = (id: string) => {
    const t0 = performance.now();
    const step = (now: number) => {
      if (!cv.isConnected) return;
      const t = Math.min(1, (now - t0) / 650);
      grow = { id, t };
      draw();
      if (t < 1) requestAnimationFrame(step); else { grow = undefined; draw(); }
    };
    requestAnimationFrame(step);
  };
  const buy = (id: string) => {
    const u = KERN_BY_ID[id], lvl = st.lvl(id), cost = u.cost(lvl);
    if (s.kern.shards < cost || st.max(id) || !kernUpOpen(s, u)) return;
    s.kern.shards -= cost;
    s.kern.ups[id] = lvl + 1;
    sfx('relic');
    game.refreshStats();
    fillInfo();
    onChange();
    animate(id);
  };
  for (const btn of host.querySelectorAll<HTMLButtonElement>('.kt-node')) {
    const id = btn.dataset.kn!;
    btn.addEventListener('click', () => {
      if (sel === id) { buy(id); return; } // zweiter Klick auf den gewählten Knoten kauft
      sel = id; sfx('tab'); fillInfo(); draw();
    });
    btn.addEventListener('mouseenter', () => { hover = id; draw(); });
    btn.addEventListener('mouseleave', () => { if (hover === id) { hover = null; draw(); } });
  }
  fillInfo();
  draw();
  return { refresh: () => { fillInfo(); draw(); } };
}
