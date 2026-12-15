// Untergrund-Szenerie: Biome je Tiefe (Wurzelwerk bis Magmakammer) mit eigener Deko,
// Hintergrund-Silhouetten, Farbstimmung und schwebenden Partikeln.
// Deko ist kontrollierter Zufall: das Feld ist in Regionen geteilt, jede Region hat ein Thema
// (z. B. „Alte Mine“ oder „Kristallnest“) und eine Dichte; Dinge hängen nur an Decken,
// stehen nur auf Böden und kleben nur an Wänden.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { BLOCK, type Field, oreAt, type Rock } from './field';
import { glow } from './glow';
import type { Game } from './game';

export type Mount = 'hang' | 'floor' | 'wall';
interface Theme { name: string; hang: string[]; floor: string[]; wall: string[] }
type PKind = 'dust' | 'spore' | 'drip' | 'glint' | 'ash' | 'ember';

export interface Biome {
  rock: Rock;
  name: string;
  /** Farbschleier über der Rückwand (rgb) und wie stark */
  tint: string; tintA: number;
  /** Farbe der großen Hintergrund-Silhouetten */
  sil: string;
  /** Art der Hintergrund-Silhouetten (Platzhalter, bis die Sprites da sind) */
  shape: 'roots' | 'layers' | 'drips' | 'crystals' | 'pillars' | 'lava';
  particle: PKind; pColor: string;
  themes: Theme[];
}

export const BIOMES: Biome[] = [
  { rock: 'dirt', name: 'Wurzelwerk', tint: '90,60,40', tintA: 0.2, sil: '#20140f', shape: 'roots', particle: 'dust', pColor: '200,170,130',
    themes: [
      { name: 'Wurzeln', hang: ['roots', 'roots_hang', 'vine', 'roots'], floor: ['mushroom', 'puddle'], wall: ['worm', 'roots'] },
      { name: 'Pilznest', hang: ['roots', 'cobweb'], floor: ['mushroom', 'mushroom_glow', 'mushroom', 'moss_patch'], wall: ['worm'] },
      { name: 'Krabbelgang', hang: ['cobweb', 'roots_hang'], floor: ['bones', 'puddle', 'moss_patch'], wall: ['worm', 'worm'] },
    ] },
  { rock: 'loam', name: 'Lehmgrube', tint: '150,90,60', tintA: 0.18, sil: '#22140f', shape: 'layers', particle: 'dust', pColor: '220,170,120',
    themes: [
      { name: 'Alte Mine', hang: ['beam', 'lantern'], floor: ['rails', 'minecart', 'barrel_old', 'pickaxe', 'rails'], wall: ['beam', 'lantern'] },
      { name: 'Töpferhöhle', hang: ['roots', 'cobweb'], floor: ['clay_pot', 'candle', 'clay_pot'], wall: ['candle'] },
      { name: 'Knochenfeld', hang: ['roots', 'cobweb'], floor: ['bones', 'skull', 'fossil_shell', 'bones_pile'], wall: ['fossil_fish', 'fossil_shell'] },
    ] },
  { rock: 'stone', name: 'Tropfsteinhöhle', tint: '70,90,150', tintA: 0.18, sil: '#0f1222', shape: 'drips', particle: 'drip', pColor: '140,200,255',
    themes: [
      { name: 'Tropfsteine', hang: ['stalactite', 'stalactite', 'drip'], floor: ['stalagmite', 'puddle', 'puddle'], wall: [] },
      { name: 'Glühwürmchen-Grotte', hang: ['glowworms', 'glowworms', 'stalactite'], floor: ['mushroom_big', 'mushroom_glow', 'puddle', 'moss_patch'], wall: ['crystal_small'] },
      { name: 'Spinnennest', hang: ['web_spider', 'cobweb'], floor: ['skull', 'bones', 'bones_pile'], wall: ['cobweb'] },
      { name: 'Verlassene Mine', hang: ['lantern', 'beam'], floor: ['rails', 'minecart', 'pickaxe'], wall: ['beam'] },
    ] },
  { rock: 'hardstone', name: 'Kristallgrotte', tint: '120,80,200', tintA: 0.2, sil: '#150f26', shape: 'crystals', particle: 'glint', pColor: '190,150,255',
    themes: [
      { name: 'Kristallnest', hang: ['stalactite', 'crystal_cluster'], floor: ['crystal_big', 'crystal_small', 'gems_teal', 'crystal_cluster'], wall: ['gems_pink', 'gems_teal'] },
      { name: 'Geoden', hang: ['glowworms'], floor: ['geode', 'gems_pink', 'crystal_small'], wall: ['gold_vein', 'geode'] },
      { name: 'Goldader', hang: ['lantern'], floor: ['rails', 'minecart', 'gems_teal'], wall: ['gold_vein', 'gold_vein'] },
    ] },
  { rock: 'obsidian', name: 'Obsidian-Tiefen', tint: '150,60,200', tintA: 0.22, sil: '#120a1c', shape: 'pillars', particle: 'ash', pColor: '200,160,230',
    themes: [
      { name: 'Glasspitzen', hang: ['stalactite'], floor: ['obsidian_shard', 'obsidian_shard', 'crystal_big'], wall: ['gems_pink'] },
      { name: 'Violette Schlote', hang: ['glowworms'], floor: ['purple_vent', 'gems_pink'], wall: ['gems_pink'] },
      { name: 'Urzeit', hang: ['cobweb'], floor: ['skull', 'fossil_shell', 'bones'], wall: ['fossil_fish', 'fossil_shell'] },
    ] },
  { rock: 'magma', name: 'Magmakammer', tint: '220,80,40', tintA: 0.24, sil: '#1e0a08', shape: 'lava', particle: 'ember', pColor: '255,150,60',
    themes: [
      { name: 'Lavaseen', hang: ['stalactite'], floor: ['lava_pool', 'ember_vent', 'lava_pool'], wall: ['gold_vein'] },
      { name: 'Aschefeld', hang: ['stalactite'], floor: ['skull', 'bones_pile', 'ember_vent'], wall: [] },
      { name: 'Goldschmelze', hang: ['stalactite'], floor: ['lava_pool', 'gems_teal'], wall: ['gold_vein', 'gold_vein'] },
    ] },
];

const BY_ROCK: Record<string, number> = Object.fromEntries(BIOMES.map((b, i) => [b.rock, i]));
export function biomeIndex(depth: number): number { return BY_ROCK[oreAt(depth)] ?? 0; }
export function biomeAt(depth: number): Biome { return BIOMES[biomeIndex(depth)]; }

/** Leuchtende Deko: Farbe (rgb) und Radius. */
const GLOW: Record<string, [string, number]> = {
  lantern: ['255,177,74', 14], candle: ['255,200,120', 12], mushroom: ['63,240,220', 9], mushroom_glow: ['120,255,200', 10], mushroom_big: ['255,79,180', 10], shroom: ['63,240,220', 8],
  crystal_small: ['189,107,255', 9], gems_teal: ['63,240,220', 9], gems_pink: ['255,79,180', 9], crystal_big: ['150,200,255', 11],
  crystal_cluster: ['170,140,255', 11], glowworms: ['196,255,248', 10], gold_vein: ['255,208,77', 9], geode: ['200,120,255', 10],
  lava_pool: ['255,120,40', 16], ember_vent: ['255,150,60', 12], purple_vent: ['200,90,255', 12], obsidian_shard: ['180,90,255', 7],
};

/** Deterministischer Hash (gleiches Feld = gleiche Deko, auch nach Neuladen). */
export function hash(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0);
}
const REGION = 6;

export interface DecoPick { kind: string; mount: Mount; theme: string }

/**
 * Was an Zelle i (wenn sie frei ist) als Deko sitzt. solid(x, y) sagt, ob dort Fels ist.
 * Kontrollierter Zufall: Region bestimmt Thema und Dichte, die Lage (Decke, Boden, Wand) bestimmt die Liste.
 */
export function decoAt(cols: number, rows: number, depth0: number, x: number, y: number, solid: (x: number, y: number) => boolean, has: (k: string) => boolean = () => true): DecoPick | null {
  const depth = depth0 + y;
  const rx = Math.floor(x / REGION), ry = Math.floor((depth) / REGION);
  const rh = hash(rx, ry, 7);
  // Dichte je Region: manche Ecken sind üppig, manche fast leer
  const dens = [0.08, 0.14, 0.2, 0.28, 0.38][rh % 5];
  const h = hash(x, depth, 3);
  if ((h % 1000) / 1000 >= dens) return null;
  // Abstand halten: keine zwei Deko-Teile direkt nebeneinander in einer Reihe
  if (x > 0 && (hash(x - 1, depth, 3) % 1000) / 1000 < dens && (h & 1)) return null;
  const b = biomeAt(depth);
  const theme = b.themes[(rh >>> 4) % b.themes.length];
  const up = y === 0 || solid(x, y - 1), down = y === rows - 1 || solid(x, y + 1);
  const side = solid(x - 1, y) || solid(x + 1, y) || x === 0 || x === cols - 1;
  const opts: [Mount, string[]][] = [];
  if (down) opts.push(['floor', theme.floor]);
  if (up) opts.push(['hang', theme.hang]);
  if (side && theme.wall.length) opts.push(['wall', theme.wall]);
  if (!opts.length) return null;
  const [mount, list0] = opts[(h >>> 10) % opts.length];
  const list = list0.filter(has);
  if (!list.length) return null;
  return { kind: list[(h >>> 14) % list.length], mount, theme: theme.name };
}

interface SPart { x: number; y: number; vx: number; vy: number; life: number; max: number; k: PKind; c: string }

export class Scenery {
  private parts: SPart[] = [];
  private back: { field: Field | null; cols: number; rows: number; key: string; c: HTMLCanvasElement | null } = { field: null, cols: 0, rows: 0, key: '', c: null };
  private spawnAcc = 0;

  constructor(private g: Game) {}

  /** Bekannte Deko-Sprites (neue Namen aus der Grafik-Runde 2 erst, wenn sie da sind). */
  private has = (k: string) => (hasSheet('cave_deco') && hasAnim('cave_deco', k)) || FALLBACK.has(k);

  /** Neue Zone erreicht? Dann ein Banner (einmal pro Lauf und Zone). */
  update(dt: number) {
    const g = this.g, f = g.field;
    const zone = biomeIndex(Math.max(0, (g.s.run?.maxDepth ?? g.s.totals.maxDepth) - 1));
    if (g.s.village.zone === undefined) g.s.village.zone = zone; // beim Laden kein Banner
    const seen = g.s.village.zone;
    if (zone > seen) {
      g.s.village.zone = zone;
      const b = BIOMES[zone];
      g.banner = { text: `Neue Zone: ${b.name}`, sub: 'neue Deko, neue Stimmung, neue Schätze', life: 3.2, color: `rgb(${b.pColor})` };
    }
    // Partikel je Biom in sichtbaren, freien Zellen
    for (const p of this.parts) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'drip') { p.vy += 160 * dt; if (p.life < 0.05 && p.max > 0) this.splash(p); }
      if (p.k === 'spore' || p.k === 'dust') p.vx = Math.sin(g.time * 0.8 + p.max * 9) * 4;
      if (p.k === 'ember') p.vx += (Math.random() - 0.5) * 30 * dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);
    this.spawnAcc += dt * 14;
    const view = this.view();
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.parts.length > 90 || !view) continue;
      const cx = view.c0 + Math.floor(Math.random() * (view.c1 - view.c0 + 1));
      const cy = view.r0 + Math.floor(Math.random() * (view.r1 - view.r0 + 1));
      const i = f.at(cx, cy);
      if (i < 0 || f.isAlive(i)) continue;
      const b = biomeAt(f.depth0 + cy);
      const x = f.left + cx * BLOCK + Math.random() * BLOCK, y = cy * BLOCK + Math.random() * BLOCK;
      this.spawn(b, x, y, cy, cx);
    }
  }

  private spawn(b: Biome, x: number, y: number, cy: number, cx: number) {
    const f = this.g.field;
    const k = b.particle;
    const c = b.pColor;
    switch (k) {
      case 'drip': {
        // Tropfen fallen nur von der Decke
        if (cy > 0 && !f.isAlive(f.at(cx, cy - 1))) return;
        let fall = 1; // wie viele freie Zellen darunter
        while (fall < 8 && cy + fall < f.rows && !f.isAlive(f.at(cx, cy + fall))) fall++;
        const yy = cy * BLOCK + 1, dist = fall * BLOCK - 2;
        this.parts.push({ x, y: yy, vx: 0, vy: 0, life: Math.sqrt(2 * dist / 160) + 0.4, max: 1, k, c });
        break;
      }
      case 'ember': this.parts.push({ x, y, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 14, life: 1.5 + Math.random() * 2, max: 3.5, k, c }); break;
      case 'ash': this.parts.push({ x, y, vx: (Math.random() - 0.5) * 4, vy: 4 + Math.random() * 5, life: 2 + Math.random() * 2, max: 4, k, c }); break;
      case 'glint': this.parts.push({ x, y, vx: 0, vy: 0, life: 0.6 + Math.random() * 0.6, max: 1.2, k, c }); break;
      default: this.parts.push({ x, y, vx: 0, vy: k === 'spore' ? -4 : -1.5 - Math.random() * 2, life: 2.5 + Math.random() * 3, max: Math.random(), k, c });
    }
  }

  private splash(p: SPart) {
    p.max = 0;
    for (let n = 0; n < 3; n++) this.parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.3, max: 0, k: 'glint', c: p.c });
  }

  /** Sichtbarer Zellbereich des Feldes. */
  private view(): { c0: number; c1: number; r0: number; r1: number } | null {
    const g = this.g, f = g.field;
    const [wx0, wy0] = g.toWorld(0, 0), [wx1, wy1] = g.toWorld(g.viewW, g.viewH);
    const c0 = Math.max(0, Math.floor((wx0 - f.left) / BLOCK) - 1), c1 = Math.min(f.cols - 1, Math.floor((wx1 - f.left) / BLOCK) + 1);
    const r0 = Math.max(0, Math.floor(wy0 / BLOCK) - 1), r1 = Math.min(f.rows - 1, Math.floor(wy1 / BLOCK) + 1);
    return c0 > c1 || r0 > r1 ? null : { c0, c1, r0, r1 };
  }

  /** Lichtpunkte der leuchtenden Deko dieses Bildes (x, y, Radius): der Dunkel-Pass in game.ts hellt dort auf. */
  lights: [number, number, number][] = [];

  // ---------------- Zeichnen ----------------
  /** Hinter den Blöcken: Biom-Farbe, große Silhouetten, Zonen-Grenzen. Danach Deko und Partikel. */
  renderBack(ctx: CanvasRenderingContext2D) {
    const f = this.g.field;
    const c = this.backCanvas(f);
    if (c) ctx.drawImage(c, f.left, 0);
    this.renderDeco(ctx);
  }

  /** Vor den Blöcken: Partikel und Zonen-Namen am Rand. */
  renderFront(ctx: CanvasRenderingContext2D) {
    const f = this.g.field, t = this.g.time;
    for (const p of this.parts) {
      const a = Math.min(1, p.life * 2);
      if (p.k === 'drip') { ctx.fillStyle = `rgba(${p.c},${0.8 * a})`; ctx.fillRect(p.x, p.y, 1, 2); continue; }
      if (p.k === 'glint') {
        const s = Math.sin((p.life / Math.max(0.01, p.max || 1)) * Math.PI);
        ctx.fillStyle = `rgba(${p.c},${0.9 * s})`; ctx.fillRect(p.x, p.y, 1, 1);
        if (s > 0.7) { ctx.fillRect(p.x - 1, p.y, 3, 1); ctx.fillRect(p.x, p.y - 1, 1, 3); }
        continue;
      }
      if (p.k === 'ember') { ctx.fillStyle = `rgba(${p.c},${0.9 * a})`; ctx.fillRect(p.x, p.y, 1, 1); continue; }
      ctx.fillStyle = `rgba(${p.c},${(p.k === 'spore' ? 0.6 : 0.35) * a})`;
      ctx.fillRect(p.x, p.y, 1, 1);
    }
    // Zonen-Grenze im Feld: Name am linken Rand
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.font = '6px Silkscreen, monospace';
    for (let r = 1; r < f.rows; r++) {
      const a = biomeIndex(f.depth0 + r - 1), b = biomeIndex(f.depth0 + r);
      if (a === b) continue;
      const y = r * BLOCK;
      const bm = BIOMES[b];
      ctx.fillStyle = `rgba(${bm.pColor},${0.5 + 0.2 * Math.sin(t * 2)})`;
      ctx.fillRect(f.left - 10, y, 6, 1);
      ctx.textAlign = 'right';
      ctx.fillText(bm.name, f.left - 12, y - 1);
      ctx.textAlign = 'left';
    }
  }

  /** Deko in sichtbaren, freien Zellen (nur der sichtbare Ausschnitt wird geprüft). */
  private renderDeco(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time, v = this.view();
    this.lights.length = 0;
    if (!v) return;
    const solid = (x: number, y: number) => { const j = f.at(x, y); return j >= 0 && f.hp[j] > 0; };
    const lights: [number, number, string, number][] = [];
    const own = hasSheet('cave_deco');
    for (let y = v.r0; y <= v.r1; y++)
      for (let x = v.c0; x <= v.c1; x++) {
        const i = y * f.cols + x;
        if (f.hp[i] > 0) continue;
        const d = decoAt(f.cols, f.rows, f.depth0, x, y, solid, this.has);
        if (!d) continue;
        const cx = f.left + x * BLOCK + BLOCK / 2, cy = y * BLOCK + BLOCK / 2;
        const h = hash(x, f.depth0 + y, 5);
        const flip = (h & 2) > 0 && d.kind !== 'rails';
        if (own && hasAnim('cave_deco', d.kind)) drawSprite(ctx, 'cave_deco', d.kind, t + (h % 97) / 13, cx, cy, { flip });
        else drawFallback(ctx, d.kind, d.mount, cx, cy, t + h, flip);
        const gl = GLOW[d.kind];
        if (gl) lights.push([cx, cy + (d.mount === 'hang' ? -4 : 4), gl[0], gl[1] + 2 * Math.sin(t * (d.kind === 'candle' ? 9 : 2) + i)]);
      }
    for (const [gx, gy, col, r] of lights) {
      glow(ctx, gx, gy, r, col, 0.42, 'lin');
      glow(ctx, gx, gy, r * 2.6, col, 0.12); // weiter farbiger Schein auf Fels und Rückwand
      this.lights.push([gx, gy, r]);
    }
  }

  /** Einmal pro Feld vorgezeichnet: Farbschleier je Biom und große Hintergrund-Silhouetten. */
  private backCanvas(f: Field): HTMLCanvasElement | null {
    const key = `${f.depth0}|${f.cols}|${f.rows}|${hasSheet('biome_bg')}`;
    const B = this.back;
    if (B.field === f && B.key === key && B.c) return B.c;
    if (typeof document === 'undefined') return null;
    const c = B.c && B.c.width === f.width && B.c.height === f.height ? B.c : document.createElement('canvas');
    c.width = f.width; c.height = f.height;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, c.width, c.height);
    // Farbschleier, Reihe für Reihe, weich ineinander
    for (let r = 0; r < f.rows; r++) {
      const b = biomeAt(f.depth0 + r);
      x.fillStyle = `rgba(${b.tint},${b.tintA})`;
      x.fillRect(0, r * BLOCK, c.width, BLOCK);
    }
    // Biom-Kacheln (64x64, kachelbar) als Rückwand: je Zone eigene Felswand, zwei Varianten gemischt
    if (hasSheet('biome_bg')) {
      x.globalCompositeOperation = 'destination-over';
      for (let ty = 0; ty < c.height; ty += 64)
        for (let tx = 0; tx < c.width; tx += 64) {
          const b = biomeAt(f.depth0 + Math.floor((ty + 32) / BLOCK));
          const h = hash(Math.floor(tx / 64), Math.floor((ty + f.depth0 * BLOCK) / 64), 13);
          const sprite = `bg_${b.rock}_${1 + (h & 1)}`;
          if (hasAnim('biome_bg', sprite)) drawSprite(x, 'biome_bg', sprite, 0, tx + 32, ty + 32, { frame: 0 });
        }
      // dunkler legen, damit Blöcke und Krümel davor gut lesbar bleiben
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(8,4,18,0.45)';
      x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'source-over';
      B.field = f; B.key = key; B.c = c; B.cols = f.cols; B.rows = f.rows;
      return c;
    }
    // ohne Kacheln: Silhouetten auf einem groben Raster, je Zelle des Rasters mit Zufall verschoben
    const step = 4 * BLOCK;
    for (let gy = 0; gy < f.rows * BLOCK; gy += step)
      for (let gx = 0; gx < c.width; gx += step) {
        const h = hash(Math.floor(gx / step) + f.cols * 17, Math.floor((gy / BLOCK + f.depth0) / 4), 11);
        if (h % 100 > 45) continue;
        const px = gx + (h >>> 8) % step, py = gy + (h >>> 16) % step;
        const b = biomeAt(f.depth0 + Math.floor(py / BLOCK));
        drawSilhouette(x, b, px, py, h);
      }
    B.field = f; B.key = key; B.c = c; B.cols = f.cols; B.rows = f.rows;
    return c;
  }
}

/** Deko ohne Sprite: einfache Pixel-Formen. */
const FALLBACK = new Set(['mushroom', 'shroom', 'crystal_small', 'roots', 'roots_hang', 'bones', 'worm', 'stalagmite', 'stalactite', 'drip', 'clay_pot',
  'crystal_cluster', 'geode', 'obsidian_shard', 'lava_pool', 'ember_vent', 'purple_vent', 'fossil_fish', 'candle', 'puddle', 'cobweb']);

function drawFallback(ctx: CanvasRenderingContext2D, kind: string, mount: Mount, x: number, y: number, t: number, flip: boolean) {
  const s = flip ? -1 : 1;
  const px = (dx: number, dy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + (s > 0 ? dx : -dx - w), y + dy, w, h); };
  const pulse = 0.6 + 0.3 * Math.sin(t * 2);
  switch (kind) {
    case 'mushroom': case 'shroom':
      px(-3, 5, 1, 3, '#5a3a5a'); px(-5, 3, 5, 2, `rgba(255,120,220,${pulse})`); px(2, 6, 1, 2, '#5a3a5a'); px(1, 5, 3, 1, `rgba(120,240,220,${pulse})`); break;
    case 'crystal_small': case 'crystal_cluster':
      px(1, 2, 2, 6, `rgba(110,230,255,${pulse})`); px(3, 4, 2, 4, `rgba(190,140,255,${pulse})`); px(-2, 5, 2, 3, `rgba(110,230,255,${pulse})`); break;
    case 'roots': case 'roots_hang':
      px(-3, -8, 1, 7, '#3a2a2a'); px(-2, -2, 1, 3, '#3a2a2a'); px(2, -8, 1, 5, '#4a3328'); px(3, -4, 1, 2, '#4a3328'); break;
    case 'bones':
      px(-4, 6, 7, 1, '#7a6a7a'); px(-4, 5, 1, 3, '#7a6a7a'); px(2, 5, 1, 3, '#7a6a7a'); break;
    case 'worm': {
      const w = Math.round(Math.sin(t * 3));
      px(mount === 'wall' ? -7 : -3, w, 4, 1, '#c87a8a'); px(mount === 'wall' ? -4 : 0, w - 1, 1, 1, '#e8a0b0'); break;
    }
    case 'stalagmite': px(-2, 2, 4, 6, '#2a2a40'); px(-1, -1, 2, 3, '#34344e'); break;
    case 'stalactite': px(-2, -8, 4, 5, '#2a2a40'); px(-1, -3, 2, 3, '#34344e'); break;
    case 'drip': px(0, -8, 1, 2, `rgba(140,200,255,${pulse})`); break;
    case 'clay_pot': px(-2, 3, 5, 5, '#a8603a'); px(-1, 2, 3, 1, '#c07848'); px(-1, 5, 3, 1, '#7a4028'); break;
    case 'geode': px(-3, 3, 6, 5, '#3a3048'); px(-2, 4, 4, 3, `rgba(200,120,255,${pulse})`); break;
    case 'obsidian_shard': px(-1, 1, 2, 7, '#2a1440'); px(1, 3, 2, 5, '#3a1a58'); px(0, 1, 1, 2, `rgba(200,120,255,${pulse})`); break;
    case 'lava_pool': px(-6, 6, 12, 2, `rgba(255,${100 + 40 * Math.sin(t * 3)},40,0.95)`); px(-4, 5, 8, 1, '#ff9a3a'); break;
    case 'ember_vent': px(-2, 5, 4, 3, '#3a1a14'); px(-1, 4, 2, 1, `rgba(255,150,60,${pulse})`); break;
    case 'purple_vent': px(-2, 5, 4, 3, '#2a1a3a'); px(-1, 4, 2, 1, `rgba(200,90,255,${pulse})`); break;
    case 'fossil_fish': px(-7, -2, 5, 1, '#8a7a6a'); px(-6, -3, 1, 3, '#8a7a6a'); px(-4, -3, 1, 3, '#8a7a6a'); break;
    case 'candle': px(0, 4, 2, 4, '#e8d8c0'); px(0, 2 + Math.round(Math.sin(t * 9)), 2, 2, '#ffb44a'); break;
    case 'puddle': px(-5, 7, 10, 1, `rgba(90,140,220,${0.5 + 0.2 * Math.sin(t)})`); break;
    case 'cobweb': px(-7, -8, 6, 1, 'rgba(200,200,220,0.35)'); px(-7, -8, 1, 6, 'rgba(200,200,220,0.35)'); px(-6, -7, 4, 4, 'rgba(200,200,220,0.12)'); break;
  }
}

/** Große Hintergrund-Formen ohne Sprite: Wurzelgeflecht, Schichten, Tropfsteine, Kristalle, Säulen, Lava-Risse. */
function drawSilhouette(x: CanvasRenderingContext2D, b: Biome, px: number, py: number, h: number) {
  // etwas heller als die Rückwand, in der Farbe des Bioms
  x.fillStyle = `rgba(${b.tint},0.2)`;
  const r = (n: number) => (h >>> n) % 8;
  switch (b.shape) {
    case 'roots':
      for (let k = 0; k < 4; k++) {
        let cx = px + k * 7 - 10, cy = py - 20;
        for (let s = 0; s < 14; s++) { x.fillRect(cx, cy, 2, 3); cy += 3; cx += ((h >>> (s + k)) & 1) ? 1 : -1; }
      }
      break;
    case 'layers':
      for (let k = 0; k < 3; k++) x.fillRect(px - 30, py + k * 7 - 8 + r(k * 3) % 3, 60 + r(k), 3);
      x.fillStyle = 'rgba(200,170,140,0.08)'; x.fillRect(px - 4, py - 2, 8, 3); // Fossil
      break;
    case 'drips':
      for (let k = 0; k < 5; k++) {
        const w = 4 + r(k * 2) % 4, len = 10 + r(k * 3) * 3, cx = px + k * 9 - 20;
        for (let s = 0; s < len; s += 2) x.fillRect(cx + Math.floor(s * w / len / 2), py - 24 + s, Math.max(1, w - Math.floor(s * w / len)), 2);
      }
      break;
    case 'crystals':
      for (let k = 0; k < 4; k++) {
        const w = 3 + r(k * 2) % 3, len = 10 + r(k * 3) * 2, cx = px + k * 8 - 14;
        for (let s = 0; s < len; s++) x.fillRect(cx + Math.floor(s / 3) * (k % 2 ? 1 : -1), py + 16 - s, w, 1);
        x.fillStyle = 'rgba(190,150,255,0.1)'; x.fillRect(cx, py + 16 - len, w, len); x.fillStyle = `rgba(${b.tint},0.2)`;
      }
      break;
    case 'pillars':
      for (let k = 0; k < 3; k++) x.fillRect(px + k * 12 - 16, py - 30 + r(k) * 2, 6, 56 - r(k) * 3);
      x.fillStyle = 'rgba(200,120,255,0.07)'; x.fillRect(px - 15, py - 28, 1, 50);
      break;
    case 'lava':
      for (let s = 0; s < 22; s++) {
        x.fillStyle = s % 3 ? 'rgba(255,110,40,0.12)' : 'rgba(255,170,60,0.18)';
        x.fillRect(px - 18 + s * 2, py + Math.round(Math.sin(s * 0.7 + h) * 4), 2, 1);
      }
      x.fillStyle = `rgba(${b.tint},0.2)`; x.fillRect(px - 20, py + 6, 40, 4);
      break;
  }
}
