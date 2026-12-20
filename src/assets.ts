// Sprites: werden aus assets/sprites/*.png geladen (Beschreibung in assets/sprites.json).
import { softenSheet, softKruemelOn } from './softkruemel';
// Fehlt eine Datei, zeichnet das Spiel einen Platzhalter in derselben Größe.
// Format: waagerechter Streifen gleich großer Frames; Animationen = Name -> Frame-Indizes + fps.

import { bust } from './version';

export interface Anim { frames: number[]; fps: number }
/** frameW/frameH = Größe im Spiel; res = Auflösung des Bildes (2 = doppelt so feine Pixel, z. B. Krümel seit Runde 28). */
export interface Sheet { file: string; frameW: number; frameH: number; animations: Record<string, Anim>; img: CanvasImageSource; cols: number; custom: boolean; res?: number; smoothDraw?: boolean }

type Painter = (p: Pix, frame: number) => void;
interface Def { file: string; frameW: number; frameH: number; animations: Record<string, Anim>; paint: Painter; frames: number }

const one = (i: number): Anim => ({ frames: [i], fps: 1 });

// ---------- Mini-Pixel-Pinsel für Platzhalter ----------
class Pix {
  constructor(public ctx: CanvasRenderingContext2D, public ox: number) {}
  p(x: number, y: number, c: string) { this.ctx.fillStyle = c; this.ctx.fillRect(this.ox + x, y, 1, 1); }
  r(x: number, y: number, w: number, h: number, c: string) { this.ctx.fillStyle = c; this.ctx.fillRect(this.ox + x, y, w, h); }
  ell(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.p(x, y, c);
      }
  }
}

function krumelFrame(p: Pix, f: number) {
  const lift = f === 2 ? -1 : f === 3 ? 0 : 0;
  const squash = f === 1 ? 1 : 0;
  const cy = 7 + lift + squash * 0.5;
  const ry = 4.5 - squash * 0.5;
  // Flügelchen beim Fliegen
  if (f === 2 || f === 3) {
    const wy = f === 2 ? 4 : 6;
    p.r(0, wy, 2, 2, '#ffffff'); p.r(10, wy, 2, 2, '#ffffff');
    p.p(0, wy + 1, '#cfe3ff'); p.p(11, wy + 1, '#cfe3ff');
  }
  p.ell(6, cy, 5.2, ry + 0.4, '#8a4b2a');
  p.ell(6, cy, 4.6, ry - 0.2, '#ffc46b');
  p.ell(5, cy - 1.5, 2.2, 1.3, '#ffe2a6'); // Glanz oben
  const ey = Math.round(cy - 1) + (f === 4 ? 1 : 0);
  if (f === 5) { // zugekniffen beim Zubeißen
    p.r(3, ey + 1, 2, 1, '#2a1d33'); p.r(7, ey + 1, 2, 1, '#2a1d33');
  } else {
    p.r(3, ey, 2, 2, '#2a1d33'); p.r(7, ey, 2, 2, '#2a1d33');
    p.p(3, ey, '#ffffff'); p.p(7, ey, '#ffffff');
  }
  p.p(2, ey + 2, '#ff8fa3'); p.p(9, ey + 2, '#ff8fa3');
  p.p(5, ey + 3, '#8a4b2a'); p.p(6, ey + 3, '#8a4b2a');
  if (f === 4 || f === 5) { // kleine Spitzhacke
    p.r(9, 2, 3, 1, '#c9d1d9'); p.r(10, 3, 1, 3, '#8a5a3c');
  }
}

const BLOCK_COLORS: Record<string, [string, string, string]> = {
  // Grund, hell, dunkel
  stone: ['#8d8aa0', '#b4b1c6', '#5f5c73'],
  copper: ['#d9844a', '#f2ad74', '#9c5128'],
  crystal: ['#55d0e6', '#b6f3ff', '#2b8fb0'],
  stardust: ['#9a6cf0', '#cdb2ff', '#5f3bab'],
  core: ['#ff5f6d', '#ffb0a0', '#a3243a'],
  gold: ['#ffcd3c', '#fff3a6', '#c48a12'],
  bomb: ['#3b3550', '#5d5678', '#1d1a29'],
  shard: ['#ff8fd0', '#ffd0ee', '#c2468f'],
};
const BLOCK_ORDER = ['stone', 'copper', 'crystal', 'stardust', 'core', 'gold', 'bomb', 'shard'];

function blockFrame(p: Pix, f: number) {
  const name = BLOCK_ORDER[f];
  const [b, hi, lo] = BLOCK_COLORS[name];
  p.r(0, 0, 16, 16, lo);
  p.r(1, 1, 14, 14, b);
  p.r(1, 1, 14, 2, hi); p.r(1, 1, 2, 14, hi);
  p.r(3, 13, 12, 2, lo);
  // Sprenkel (feste Muster, damit es ruhig wirkt)
  const dots = [[5, 6], [10, 4], [8, 10], [12, 9], [4, 11]];
  for (const [x, y] of dots) p.p(x, y, f === 3 ? '#ffffff' : lo);
  if (name === 'crystal') { p.r(6, 5, 2, 5, '#e8fdff'); p.r(10, 7, 1, 3, '#e8fdff'); }
  if (name === 'gold') { for (let i = 0; i < 5; i++) p.p(4 + i, 9 - i, '#ffffff'); }
  if (name === 'core') { p.ell(8, 8, 4, 4, '#ffd166'); p.ell(8, 8, 2, 2, '#ffffff'); }
  if (name === 'bomb') { p.ell(8, 9, 4, 4, '#14111d'); p.p(6, 7, '#6c6488'); p.r(8, 3, 1, 2, '#c9a36b'); p.p(9, 2, '#ff9b3d'); p.p(9, 3, '#ffe066'); }
  if (name === 'shard') { p.r(7, 4, 2, 8, '#ffffff'); p.r(5, 7, 6, 2, '#ffffff'); }
}

function crackFrame(p: Pix, f: number) {
  const c = 'rgba(20,10,30,0.75)';
  const lines: number[][][] = [
    [[3, 3], [4, 4], [5, 4], [6, 5]],
    [[3, 3], [4, 4], [5, 4], [6, 5], [7, 6], [7, 7], [11, 3], [10, 4], [10, 5], [9, 6]],
    [[3, 3], [4, 4], [5, 4], [6, 5], [7, 6], [7, 7], [11, 3], [10, 4], [10, 5], [9, 6], [8, 8], [8, 9], [7, 10], [6, 11], [10, 11], [11, 12], [4, 9], [3, 10]],
  ];
  for (const [x, y] of lines[f]) p.p(x, y, c);
}

function ballFrame(p: Pix) {
  p.ell(4, 4, 3.6, 3.6, '#7a6e9c');
  p.ell(4, 4, 3, 3, '#ffffff');
  p.p(3, 2, '#ffffff'); p.r(5, 5, 1, 1, '#d8d2ee'); p.r(4, 6, 2, 1, '#d8d2ee');
}

function pegFrame(p: Pix) {
  p.ell(3, 3, 2.8, 2.8, '#4c4466');
  p.ell(3, 3, 2.1, 2.1, '#cfc8e8');
  p.p(2, 2, '#ffffff');
}

const ORE_ORDER = ['stone', 'copper', 'crystal', 'stardust', 'shard'];
function oreFrame(p: Pix, f: number) {
  const [b, hi, lo] = BLOCK_COLORS[ORE_ORDER[f]];
  if (ORE_ORDER[f] === 'shard') {
    p.r(3, 0, 2, 8, lo); p.r(1, 3, 6, 2, lo);
    p.r(3, 1, 2, 6, b); p.r(2, 3, 4, 2, b); p.p(3, 2, hi);
    return;
  }
  p.ell(4, 4.5, 3.6, 3, lo);
  p.ell(4, 4, 3, 2.5, b);
  p.r(2, 3, 2, 1, hi); p.p(5, 5, hi);
}

function packFrame(p: Pix, f: number) {
  const top = f === 0 ? 0 : 6;
  p.r(1, top, 30, 44 - top, '#3a2a6b');
  p.r(2, top + 1, 28, 42 - top, '#ff7ab8');
  p.r(2, top + 1, 28, 3, '#ffb3d9');
  for (let y = 14; y < 40; y += 6) p.r(2, y, 28, 1, '#ff5ca5');
  // Stern
  p.ell(16, 24, 7, 7, '#ffe066'); p.ell(16, 24, 4, 4, '#fff6c2');
  p.ell(13.5, 23, 1, 1.4, '#2a1d33'); p.ell(18.5, 23, 1, 1.4, '#2a1d33');
  if (f === 0) { for (let x = 1; x < 31; x += 2) p.p(x, 5, '#ffffff'); }
  if (f === 1) { for (let x = 2; x < 30; x += 3) p.r(x, top - 1, 2, 2, '#ffb3d9'); p.r(20, 0, 9, 4, '#ff7ab8'); }
  if (f === 2) { p.r(4, top + 1, 24, 6, '#2a1d33'); p.r(6, top - 2, 6, 4, '#f4f0ff'); p.r(14, top - 4, 6, 6, '#f4f0ff'); }
}

const CARD_ORDER = ['common', 'rare', 'epic', 'legendary'];
const CARD_COLORS: Record<string, [string, string]> = {
  common: ['#b9c3cf', '#7c8796'],
  rare: ['#5ab0ff', '#2a6fc0'],
  epic: ['#c77dff', '#7d3bc0'],
  legendary: ['#ffc94a', '#c48a12'],
};
function cardFrame(p: Pix, f: number) {
  const [c, d] = CARD_COLORS[CARD_ORDER[f]];
  p.r(1, 0, 38, 56, d); p.r(0, 1, 40, 54, d);
  p.r(1, 1, 38, 54, c);
  p.r(3, 3, 34, 50, d);
  p.r(4, 4, 32, 48, '#241b38');
  p.r(4, 4, 32, 1, '#3a2f55');
  if (f >= 2) { p.p(2, 2, '#ffffff'); p.p(37, 2, '#ffffff'); p.p(2, 53, '#ffffff'); p.p(37, 53, '#ffffff'); }
}

const DEFS: Record<string, Def> = {
  krumel: { file: 'krumel.png', frameW: 12, frameH: 12, frames: 6, paint: krumelFrame,
    animations: { idle: { frames: [0, 1], fps: 2 }, hop: { frames: [2, 3], fps: 10 }, mine: { frames: [4, 5], fps: 8 } } },
  block: { file: 'block.png', frameW: 16, frameH: 16, frames: 8, paint: blockFrame,
    animations: Object.fromEntries(BLOCK_ORDER.map((n, i) => [n, one(i)])) },
  block_crack: { file: 'block_crack.png', frameW: 16, frameH: 16, frames: 3, paint: crackFrame,
    animations: { crack: { frames: [0, 1, 2], fps: 1 } } },
  ball: { file: 'ball.png', frameW: 8, frameH: 8, frames: 1, paint: ballFrame, animations: { default: one(0), stone: one(0) } },
  peg: { file: 'peg.png', frameW: 6, frameH: 6, frames: 1, paint: pegFrame, animations: { default: one(0), normal: one(0) } },
  ore: { file: 'ore.png', frameW: 8, frameH: 8, frames: 5, paint: oreFrame,
    animations: Object.fromEntries(ORE_ORDER.map((n, i) => [n, one(i)])) },
  pack: { file: 'pack.png', frameW: 32, frameH: 44, frames: 3, paint: packFrame,
    animations: { closed: one(0), tear: one(1), open: one(2) } },
  card_frame: { file: 'card_frame.png', frameW: 40, frameH: 56, frames: 4, paint: cardFrame,
    animations: Object.fromEntries(CARD_ORDER.map((n, i) => [n, one(i)])) },
};

/** Fehlt eine Animation im Sheet (z. B. „gold“ beim Nagel), wird Frame 0 eingefärbt. */
const FALLBACK_TINT: Record<string, string> = {
  gold: '#ffcd3c', split: '#6fe0ff', magnet: '#ff5f6d', bomb: '#3b3550', bounce: '#7dff9a',
  copper: '#d9844a', crystal: '#55d0e6', stardust: '#9a6cf0', core: '#ff5f6d', shard: '#ff8fd0', lit: '#fff3a0',
  hardstone: '#4a4660', obsidian: '#231c30', treasure: '#f0d070', ultra: '#b6f0ff', relic: '#f0d070', bonus: '#f2a65a', bonus_lit: '#ffd9a0',
  laser: '#ff5ad8', coin: '#ffcd3c', grass: '#5a8a4a', dirt: '#6a4a3a', loam: '#7a5a4a', magma: '#c84a3a',
  coal: '#2a2430', iron: '#a8a0b8', emerald: '#3ad88a',
  bumper: '#ff7ad0', lucky: '#7dff9a', portal: '#c08aff', multi: '#6fe0ff', giant: '#ffb36a',
  gold_lit: '#fff0a0', split_lit: '#c8f4ff',
};

export const sheets: Record<string, Sheet> = {};
const WORKER_PLACEHOLDER: Record<string, string> = {
  krumel_bohrer: '#8fd3ff', krumel_saeger: '#9fe3a0', krumel_sprenger: '#ff6b5e', krumel_blitzer: '#d59bff', krumel_hammer: '#ffd166',
  krumel_maulwurf: '#b08a6a', krumel_fackler: '#ffb36a', krumel_sammler: '#7af0c8',
  krumel_geist: '#e8f0ff', krumel_frost: '#9ae8ff', krumel_trommler: '#ff9ad0', krumel_glueck: '#8af07a', krumel_wirbel: '#7aa8ff', krumel_schatz: '#e0b060',
  krumel_geist_shiny: '#fff0a0', krumel_frost_shiny: '#fff0a0', krumel_trommler_shiny: '#fff0a0', krumel_glueck_shiny: '#fff0a0', krumel_wirbel_shiny: '#fff0a0', krumel_schatz_shiny: '#fff0a0',
  krumel_maulwurf_shiny: '#fff0a0', krumel_fackler_shiny: '#fff0a0', krumel_sammler_shiny: '#fff0a0',
  krumel_shiny: '#fff0a0', krumel_bohrer_shiny: '#fff0a0', krumel_saeger_shiny: '#fff0a0', krumel_sprenger_shiny: '#fff0a0', krumel_blitzer_shiny: '#fff0a0', krumel_hammer_shiny: '#fff0a0',
};

function paintPlaceholder(d: Def): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = d.frameW * d.frames;
  c.height = d.frameH;
  const ctx = c.getContext('2d')!;
  for (let f = 0; f < d.frames; f++) d.paint(new Pix(ctx, f * d.frameW), f);
  return c;
}

function normAnims(raw: unknown, fallback: Record<string, Anim>): Record<string, Anim> {
  if (!raw || typeof raw !== 'object') return fallback;
  const out: Record<string, Anim> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(v)) out[k] = { frames: v.map(Number), fps: 6 };
    else if (typeof v === 'number') out[k] = one(v);
    else if (v && typeof v === 'object') {
      const o = v as { frames?: unknown; fps?: unknown; frame?: unknown };
      const frames = Array.isArray(o.frames) ? o.frames.map(Number) : typeof o.frame === 'number' ? [o.frame] : [0];
      out[k] = { frames, fps: typeof o.fps === 'number' ? o.fps : 6 };
    }
  }
  return { ...fallback, ...out };
}

async function fetchImage(url: string): Promise<CanvasImageSource | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || '';
    if (type && !type.startsWith('image/')) return null; // Dev-Server liefert sonst index.html
    return await createImageBitmap(await res.blob());
  } catch {
    return null;
  }
}

/** Erst Platzhalter, dann echte Grafiken aus assets/, falls vorhanden. Gibt die geladenen Dateien zurück. */
export async function loadAssets(): Promise<string[]> {
  for (const [name, d] of Object.entries(DEFS)) {
    const img = paintPlaceholder(d);
    sheets[name] = { file: d.file, frameW: d.frameW, frameH: d.frameH, animations: d.animations, img, cols: d.frames, custom: false };
  }
  let meta: Record<string, unknown> = {};
  try {
    const res = await fetch(bust('./sprites.json'));
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) {
      const j = await res.json();
      meta = (j && typeof j === 'object' && 'sprites' in j ? (j as { sprites: Record<string, unknown> }).sprites : j) || {};
    }
  } catch { /* kein sprites.json: Platzhalter bleiben */ }

  // Arbeiter-Arten: Platzhalter = eingefärbter Standard-Krümel
  for (const [name, tint] of Object.entries(WORKER_PLACEHOLDER)) {
    const base = sheets.krumel;
    sheets[name] = { ...base, file: name + '.png', img: tinted('krumel', base, tint) };
    DEFS[name] = { ...DEFS.krumel, file: name + '.png' };
  }
  const loaded: string[] = [];
  // Optionale Sheets: werden nur benutzt, wenn die Grafik da ist (sonst zeichnet das Spiel selbst etwas)
  const opt = (file: string, w: number, h: number, anim: string): Def => ({ file, frameW: w, frameH: h, frames: 1, paint: () => {}, animations: { [anim]: { frames: [0], fps: 8 } } });
  const optional: Record<string, Def> = {
    explosion: opt('explosion.png', 32, 32, 'boom'),
    block_giga: opt('block_giga.png', 32, 32, 'stone'),
    block_giga_crack: opt('block_giga_crack.png', 32, 32, 'crack'),
    torch: opt('torch.png', 8, 16, 'burn'),
    laser_beam: opt('laser_beam.png', 16, 8, 'beam'),
    card_back: opt('card_back.png', 40, 56, 'back'),
    village: opt('village.png', 320, 96, 'day'),
    env: opt('env.png', 32, 32, 'house_a'),
    block_lock: opt('block_lock.png', 16, 16, 'deny'),
    mountains: opt('mountains.png', 480, 128, 'far'),
    cave_wall: opt('cave_wall.png', 16, 16, 'stone'),
    cave_deco: opt('cave_deco.png', 16, 16, 'roots'),
    shaft_wall: opt('shaft_wall.png', 16, 16, 'wood'),
    zzz: opt('zzz.png', 12, 12, 'float'),
    slot_machine: opt('slot_machine.png', 64, 48, 'idle'),
    slot_symbols: opt('slot_symbols.png', 12, 12, 'ore'),
    bin_fire: opt('bin_fire.png', 16, 16, 'burn'),
    bin_jackpot: opt('bin_jackpot.png', 16, 16, 'glow'),
  };
  // Alle weiteren Sheets aus sprites.json laden sich automatisch (neue Grafik braucht keinen Code hier)
  for (const [name, raw] of Object.entries(meta)) {
    const m = raw as Record<string, unknown> | undefined;
    if (DEFS[name] || optional[name] || !m || typeof m !== 'object') continue;
    if (m.lazy) { lazyMeta[name] = m; continue; } // erst bei Bedarf laden (ensureSheet)
    const fw = Number(m.frameW) || 16, fh = Number(m.frameH) || 16;
    optional[name] = opt(typeof m.file === 'string' ? m.file : name + '.png', fw, fh, 'idle');
  }
  await Promise.all(Object.entries({ ...DEFS, ...optional }).map(async ([name, d]) => {
    const m = (meta[name] ?? meta[d.file] ?? meta[`sprites/${d.file}`]) as Record<string, unknown> | undefined;
    const file = (m && typeof m.file === 'string' ? m.file : d.file).replace(/^sprites\//, '');
    const img = await fetchImage(bust(`./sprites/${file}`));
    if (!img) return;
    const frameW = Number(m?.frameW) || d.frameW;
    const frameH = Number(m?.frameH) || d.frameH;
    const w = (img as ImageBitmap).width;
    const res = Number(m?.res) || 1;
    sheets[name] = { file, frameW, frameH, animations: normAnims(m?.animations, d.animations), img, cols: Math.max(1, Math.floor(w / (frameW * res))), custom: true, res };
    loaded.push(file);
  }));
  if (softKruemelOn()) for (const name of Object.keys(sheets)) softenSheet(name); // Test-Fassung weiche Krümel
  return loaded;
}

// Sheets, die erst bei Bedarf geladen werden (z. B. Gem-Skins der anderen Krümel-Arten)
const lazyMeta: Record<string, Record<string, unknown>> = {};
const lazyLoading = new Set<string>();
/** Lädt ein "lazy"-Sheet im Hintergrund nach. Bis es da ist, gibt hasSheet() false zurück. */
export function ensureSheet(name: string): boolean {
  if (sheets[name]?.custom) return true;
  const m = lazyMeta[name];
  if (!m || lazyLoading.has(name)) return false;
  lazyLoading.add(name);
  const file = String(m.file ?? name + '.png').replace(/^sprites\//, '');
  void fetchImage(bust(`./sprites/${file}`)).then(img => {
    if (!img) return;
    const frameW = Number(m.frameW) || 16, frameH = Number(m.frameH) || 16, res = Number(m.res) || 1;
    sheets[name] = { file, frameW, frameH, animations: normAnims(m.animations, {}), img, cols: Math.max(1, Math.floor((img as ImageBitmap).width / (frameW * res))), custom: true, res };
    softenSheet(name);
  });
  return false;
}

const tintCache = new Map<string, HTMLCanvasElement>();
function tinted(name: string, sh: Sheet, tint: string): CanvasImageSource {
  const key = name + '|' + tint;
  let c = tintCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = (sh.img as HTMLCanvasElement).width || sh.cols * sh.frameW * (sh.res ?? 1);
    c.height = (sh.img as HTMLCanvasElement).height || sh.frameH * (sh.res ?? 1);
    const x = c.getContext('2d')!;
    x.drawImage(sh.img, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = 0.55;
    x.fillStyle = tint;
    x.fillRect(0, 0, c.width, c.height);
    tintCache.set(key, c);
  }
  return c;
}

/** Runde 10: Farbtausch je Pixel (z. B. Bäume und Dächer je Oberwelt-Biom). Gibt null zurück = Pixel bleibt. */
export type Recolor = (r: number, g: number, b: number) => [number, number, number] | null;
const recolorFns = new Map<string, Recolor>();
const recolorCache = new Map<string, CanvasImageSource>();
/** Farbtausch unter einem Schlüssel anmelden; drawSprite(…, { pal: key }) nutzt ihn. */
export function registerRecolor(key: string, fn: Recolor) {
  if (recolorFns.get(key) === fn) return;
  recolorFns.set(key, fn);
  for (const k of [...recolorCache.keys()]) if (k.endsWith('|' + key)) recolorCache.delete(k);
}
function recolored(name: string, sh: Sheet, key: string): CanvasImageSource {
  const ck = name + '|' + key;
  let c = recolorCache.get(ck);
  if (c) return c;
  const fn = recolorFns.get(key);
  const src = sh.img as HTMLCanvasElement;
  if (!fn || typeof document === 'undefined') return sh.img;
  const cv = document.createElement('canvas');
  cv.width = src.width || sh.cols * sh.frameW * (sh.res ?? 1);
  cv.height = src.height || sh.frameH * (sh.res ?? 1);
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(sh.img, 0, 0);
  try {
    const d = x.getImageData(0, 0, cv.width, cv.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] === 0) continue;
      const o = fn(a[i], a[i + 1], a[i + 2]);
      if (o) { a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
    }
    x.putImageData(d, 0, 0);
  } catch { return sh.img; }
  recolorCache.set(ck, cv);
  return cv;
}

export interface DrawOpts { tint?: string; scale?: number; flip?: boolean; alpha?: number; frame?: number; smooth?: boolean; pal?: string }

/** Gibt es diese Animation wirklich im Sheet (nicht nur als eingefärbter Ersatz)? */
export function hasAnim(name: string, anim: string): boolean {
  return !!sheets[name]?.animations[anim];
}
/** Breite eines Frames (0, wenn das Sheet fehlt). */
export function sheetFrame(name: string): number {
  return sheets[name]?.frameW ?? 0;
}
/** Höhe eines Frames (0, wenn das Sheet fehlt). */
export function sheetFrameH(name: string): number {
  return sheets[name]?.frameH ?? 0;
}
export function hasSheet(name: string): boolean {
  return !!sheets[name]?.custom;
}

/** Zeichnet ein Sprite mittig auf (x, y). time in Sekunden für Animationen. */
/** Bild-Nummer einer Animation zur Zeit time; auch bei negativer Zeit immer gültig (sonst blinkt das Sprite). */
export function frameAt(time: number, fps: number, len: number): number {
  const n = Math.floor(time * fps) % len;
  return n < 0 ? n + len : n || 0;
}

export function drawSprite(ctx: CanvasRenderingContext2D, name: string, anim: string, time: number, x: number, y: number, o: DrawOpts = {}) {
  const sh = sheets[name];
  if (!sh) return;
  let a = sh.animations[anim];
  let tint = o.tint;
  if (!a) {
    a = sh.animations.default || Object.values(sh.animations)[0] || one(0);
    tint = tint || FALLBACK_TINT[anim];
  }
  // negative Zeit (z. B. t + x * k links vom Schacht) darf kein leeres Bild ergeben, sonst blinkt das Sprite
  const fi = o.frame !== undefined ? a.frames[Math.min(o.frame, a.frames.length - 1)] : a.frames[frameAt(time, a.fps, a.frames.length)];
  const img = tint ? tinted(name, sh, tint) : o.pal ? recolored(name, sh, o.pal) : sh.img;
  const s = o.scale ?? 1;
  const w = sh.frameW * s, h = sh.frameH * s;
  const r = sh.res ?? 1, sw = sh.frameW * r, shh = sh.frameH * r; // Ausschnitt im Bild (feinere Sheets: größer)
  const sx = (fi % sh.cols) * sw;
  const sy = Math.floor(fi / sh.cols) * shh;
  // bewegte Figuren (smooth) nicht auf ganze Welt-Pixel runden, sonst ruckeln sie beim Reinzoomen
  const dx = o.smooth ? x - w / 2 : Math.round(x - w / 2), dy = o.smooth ? y - h / 2 : Math.round(y - h / 2);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const sm = sh.smoothDraw && !ctx.imageSmoothingEnabled; // weiche Krümel (Test): geglättet zeichnen
  if (sm) ctx.imageSmoothingEnabled = true;
  if (o.flip) {
    ctx.save();
    ctx.translate(dx + w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, shh, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, sx, sy, sw, shh, dx, dy, w, h);
  }
  if (sm) ctx.imageSmoothingEnabled = false;
  if (o.alpha !== undefined) ctx.globalAlpha = 1;
}

/** Ein Sprite als eigenes kleines Canvas (für Karten und Sidebar). */
/** Platzhalter für noch nicht gelieferte Sheets (z. B. neue Arbeiter): anderes Sheet, gefärbt und skaliert. */
export const fallbackSheets: Record<string, { sheet: string; tint?: string; scale?: number }> = {};

export function spriteCanvas(name: string, anim: string, scale: number, tint?: string): HTMLCanvasElement {
  const fb = !sheets[name] ? fallbackSheets[name] : undefined;
  if (fb && sheets[fb.sheet]) return spriteCanvas(fb.sheet, anim, scale * (fb.scale ?? 1) < 2 ? 2 : scale * (fb.scale ?? 1), tint ?? fb.tint);
  const sh = sheets[name];
  const c = document.createElement('canvas');
  c.width = (sh?.frameW ?? 8) * scale;
  c.height = (sh?.frameH ?? 8) * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawSprite(ctx, name, anim, 0, c.width / 2, c.height / 2, { scale, tint });
  return c;
}
