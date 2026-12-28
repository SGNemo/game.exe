// Dorf beleben (Runde 10): mehr Bewegung oben im Dorf. Rauchfahnen aus den Schornsteinen, Funken vom Lagerfeuer,
// Blätter und Blüten im Wind, Vogelschwärme am Tag und Fledermäuse in der Nacht, Schmetterlinge, ein Fähnchen
// über dem Schacht, Schnee auf Dächern und Bäumen, Pfützen nach dem Regen, Schirme für die Bewohner und ein
// Schneemann nach langem Schnee. Reine Optik: keine Wirkung aufs Spiel. Der Wind kommt aus world/weather.ts.
import { drawSprite, hasAnim, hasSheet, sheets } from '../assets';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { daylight, dayPhase } from './sky';
import { hash01, type EnvProp } from './village';

const rnd = Math.random;
const hash = (n: number) => { const x = Math.sin(n * 53.13 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Runde 53b: Rauch als kleine Pixel-Wolken mit Licht oben links, Schatten unten rechts und dunklerem Rand (vorher flache Kästchen). */
const PUFF_R = 6;
const puffs = new Map<string, HTMLCanvasElement>();
/** Ein Wölkchen mit Radius r. Höchstens 2 × 2 × PUFF_R Bilder, einmal gemalt und gemerkt. */
function puffSprite(r: number, day: boolean, flip: boolean): HTMLCanvasElement {
  const key = `${r}${day}${flip}`;
  const old = puffs.get(key);
  if (old) return old;
  const c = document.createElement('canvas'), n = PUFF_R * 2 + 2;
  c.width = c.height = n;
  const x = c.getContext('2d')!;
  const [rim, dark, mid, light] = day ? ['#6c6484', '#928aa8', '#b4adc4', '#d2ccda'] : ['#3a3150', '#544a6c', '#71668a', '#8d82a4'];
  // drei Bäusche: ein großer und zwei kleine
  const s = flip ? -1 : 1, B = [[0, 0, r * 0.78], [-s * r * 0.45, r * 0.25, r * 0.55], [s * r * 0.45, -r * 0.3, r * 0.52]];
  const inside = (px: number, py: number) => B.some(([bx, by, br]) => (px - bx) ** 2 + (py - by) ** 2 <= br * br + 0.3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const px = i - PUFF_R - 0.5, py = j - PUFF_R - 0.5;
    if (!inside(px, py)) continue;
    const edge = !inside(px + 1, py) || !inside(px, py + 1) || !inside(px - 1, py) || !inside(px, py - 1);
    const l = -(px + py) / Math.max(1, r);
    x.fillStyle = edge && r > 1 ? (l > 0.4 ? mid : rim) : l > 0.35 ? light : l > -0.35 ? mid : dark;
    x.fillRect(i, j, 1, 1);
  }
  puffs.set(key, c);
  return c;
}

type PK = 'smoke' | 'ember' | 'leaf' | 'petal';
interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; k: PK; v: number; rest: number }
interface Flyer { x: number; y: number; vx: number; t: number; bat: boolean; offs: [number, number, number][] }
interface Butterfly { ax: number; p: number; c: string }

const CHIMNEY = /^house_|^bakery$|^smithy$|^tavern$/;
const TREE = /^tree/;
/** Gebäude, die als env-Sprite (32×32 bei y −16) gezeichnet werden: auf ihnen bleibt Schnee liegen. */
const SNOWY_ENV = new Set(['tavern', 'smithy', 'stall', 'well', 'library', 'storehouse', 'bakery', 'bank', 'cardshop', 'observatory', 'belltower', 'tree', 'tree_round', 'tree_blossom', 'woodpile']);
const MAX_PARTS = 260;
const LEAF = ['leaf_green', 'leaf_gold', 'leaf_red'];
const BFLY = ['#ffd36a', '#ff9ad0', '#9fe8ff', '#ffffff'];

/** Oberkante je Pixel-Spalte eines Sprites (für Schnee auf Dächern), einmal ausgemessen. */
const profiles = new Map<string, number[] | null>();
export function topProfile(sheet: string, anim: string): number[] | null {
  const key = sheet + '/' + anim;
  if (profiles.has(key)) return profiles.get(key)!;
  let out: number[] | null = null;
  try {
    const sh = sheets[sheet], a = sh?.animations[anim];
    if (sh && a && typeof document !== 'undefined') {
      const fi = a.frames[0], c = document.createElement('canvas');
      c.width = sh.frameW; c.height = sh.frameH;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(sh.img, (fi % sh.cols) * sh.frameW, Math.floor(fi / sh.cols) * sh.frameH, sh.frameW, sh.frameH, 0, 0, sh.frameW, sh.frameH);
      const d = x.getImageData(0, 0, sh.frameW, sh.frameH).data;
      out = [];
      for (let cx = 0; cx < sh.frameW; cx++) {
        let top = -1;
        for (let cy = 0; cy < sh.frameH; cy++) if (d[(cy * sh.frameW + cx) * 4 + 3] > 100) { top = cy; break; }
        out.push(top);
      }
    }
  } catch { out = null; }
  profiles.set(key, out);
  return out;
}

/** Schneedecke entlang der Oberkante eines Bilds (linke obere Bild-Ecke = 0): nur dort, wo die Kante flach genug ist. */
function capPath(prof: number[], thick: number): Path2D {
  const p = new Path2D();
  for (let i = 0; i < prof.length; i++) {
    if (prof[i] < 0) continue;
    const l = prof[i - 1] ?? prof[i], r = prof[i + 1] ?? prof[i];
    if (Math.abs(l - prof[i]) > 2 && Math.abs(r - prof[i]) > 2) continue;
    p.rect(i, prof[i], 1, thick);
  }
  return p;
}

export class VillageFx {
  private parts: Part[] = [];
  private flyers: Flyer[] = [];
  private flyT = 12;
  private bflies: Butterfly[] = [];
  private bKey = '';
  private snowman = 0;

  constructor(private g: Game) {}

  private get visible(): boolean {
    const v = this.g.view;
    return v.y0 < GROUND_Y + 10 && v.y1 > GROUND_Y - 260;
  }

  update(dt: number) {
    const g = this.g;
    if (g.headless) { this.parts.length = 0; this.flyers.length = 0; return; }
    const wx = g.weather, wind = wx.wind, aw = Math.abs(wind);
    const v = g.view, x0 = v.x0 - 60, x1 = v.x1 + 60;
    const vis = this.visible;
    const day = daylight(dayPhase(g.time));
    const many = FX.level === 'low' ? 0.4 : FX.level === 'high' ? 1.4 : 1;
    const rainy = (wx.id === 'regen' || wx.id === 'gewitter') ? wx.k : 0;
    // Schneemann: baut sich bei liegendem Schnee auf, schmilzt danach langsam
    this.snowman = Math.max(0, Math.min(1, this.snowman + (wx.snowCover > 0.55 ? dt / 20 : -dt / 50)));

    if (vis && this.parts.length < MAX_PARTS) {
      for (const p of g.envProps) {
        if (p.x < x0 || p.x > x1) continue;
        if (CHIMNEY.test(p.kind)) {
          // Rauchfahne: nachts und bei Kälte heizt man mehr
          const rate = (0.55 + (1 - day) * 0.35 + wx.snowCover * 0.5) * many;
          if (rnd() < rate * dt) {
            const [cdx, cy] = g.village.chimney(p), y = GROUND_Y + cy;
            this.parts.push({ x: p.x + cdx + (rnd() - 0.5) * 2, y, vx: 0, vy: -6 - rnd() * 3, life: 5 + rnd() * 2, max: 7, k: 'smoke', v: rnd(), rest: 0 });
          }
        } else if (p.kind === 'campfire') {
          if (rnd() < (4 - rainy * 3) * many * dt) this.parts.push({ x: p.x + (rnd() - 0.5) * 5, y: GROUND_Y - 6, vx: (rnd() - 0.5) * 6, vy: -18 - rnd() * 14, life: 0.9 + rnd() * 0.9, max: 1.8, k: 'ember', v: rnd(), rest: 0 });
          if (rainy > 0.3 && rnd() < 1.2 * dt) this.parts.push({ x: p.x, y: GROUND_Y - 8, vx: 0, vy: -8, life: 3, max: 3, k: 'smoke', v: rnd(), rest: 0 });
        } else if (TREE.test(p.kind)) {
          // Blätter lösen sich, im Sturm viele; der Kirschbaum verliert Blüten
          const rate = (0.05 + aw * aw * 1.6) * many;
          if (rnd() < rate * dt) {
            const blossom = p.kind === 'tree_blossom';
            this.parts.push({ x: p.x + (rnd() - 0.5) * 16, y: GROUND_Y - 14 - rnd() * 14, vx: wind * 30, vy: 4, life: 9, max: 9, k: blossom ? 'petal' : 'leaf', v: Math.floor(rnd() * (p.kind === 'tree' ? 1 : 3)), rest: 0 });
          }
        }
      }
      // Sturm: Blätter fliegen von außerhalb quer durchs Bild
      if (wx.id === 'sturm' && rnd() < 5 * wx.k * many * dt) {
        const from = wind > 0 ? v.x0 - 20 : v.x1 + 20;
        this.parts.push({ x: from, y: GROUND_Y - 10 - rnd() * 120, vx: wind * 90, vy: -10 + rnd() * 20, life: 8, max: 8, k: rnd() < 0.2 ? 'petal' : 'leaf', v: Math.floor(rnd() * 3), rest: 0 });
      }
    }

    for (const p of this.parts) {
      p.life -= dt;
      if (p.k === 'smoke') {
        // steigt auf und wird vom Wind abgelenkt, je höher desto stärker
        p.vx += (wind * 34 - p.vx) * Math.min(1, dt * 0.9);
        p.vy += (-4 - p.vy) * dt * 0.3;
      } else if (p.k === 'ember') {
        p.vx += (wind * 22 + Math.sin(g.time * 7 + p.v * 20) * 6 - p.vx) * dt * 2;
        p.vy += 6 * dt;
      } else if (p.rest > 0) {
        p.rest += dt; p.vx = 0; p.vy = 0;
      } else {
        // Blätter: schaukeln beim Fallen, der Wind trägt sie
        p.vx += (wind * 60 + Math.sin(g.time * 2.4 + p.v * 9 + p.max) * 14 - p.vx) * Math.min(1, dt * 1.5);
        p.vy += (9 + Math.sin(g.time * 3 + p.x * 0.1) * 6 - p.vy) * dt * 2;
        if (p.y >= GROUND_Y - 1 && aw < 0.6) { p.y = GROUND_Y - 1; p.rest = 0.01; p.life = Math.min(p.life, 3); }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);

    // Vogelschwärme am Tag, Fledermäuse in der Nacht (nicht bei Gewitter)
    for (const f of this.flyers) { f.t += dt; f.x += f.vx * dt; if (f.bat) f.y += Math.sin(f.t * 3) * 10 * dt; }
    this.flyers = this.flyers.filter(f => f.t < 40 && f.x > v.x0 - 400 && f.x < v.x1 + 400);
    this.flyT -= dt;
    if (this.flyT <= 0) {
      this.flyT = 18 + rnd() * 30;
      if (vis && wx.id !== 'gewitter' && (wx.id !== 'sturm' || rnd() < 0.3)) {
        const bat = day < 0.4;
        const dir = rnd() < 0.5 ? 1 : -1;
        const n = bat ? 1 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 5);
        const offs: [number, number, number][] = [];
        for (let i = 0; i < n; i++) {
          // V-Formation bei Vögeln, lose Gruppe bei Fledermäusen
          const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
          offs.push(bat ? [(rnd() - 0.5) * 40, (rnd() - 0.5) * 24, rnd() * 9] : [-dir * row * 9, side * row * 5 * (i ? 1 : 0), rnd() * 9]);
        }
        const sp = (bat ? 34 : 26 + rnd() * 12) * (1 + wind * dir * 0.6);
        this.flyers.push({ x: dir > 0 ? v.x0 - 60 : v.x1 + 60, y: GROUND_Y - 90 - rnd() * 130, vx: dir * Math.max(12, sp), t: 0, bat, offs });
      }
    }

    // Schmetterlinge: ein paar wohnen bei den Bäumen
    const trees = g.envProps.filter(p => TREE.test(p.kind));
    const key = trees.map(p => p.x).join(',');
    if (key !== this.bKey) {
      this.bKey = key;
      this.bflies = trees.slice(0, 4).map((p, i) => ({ ax: p.x, p: rnd() * 20, c: BFLY[i % BFLY.length] }));
    }
  }

  /** Hinter den Gebäuden: Vögel und Fledermäuse am Himmel. ctx in Welt-Koordinaten. */
  renderBack(ctx: CanvasRenderingContext2D) {
    if (!this.visible || !this.flyers.length) return;
    const t = this.g.time;
    for (const f of this.flyers) {
      for (const [ox, oy, ph] of f.offs) {
        const x = Math.round(f.x + ox), y = Math.round(f.y + oy + Math.sin(t * 1.3 + ph) * 2);
        const flap = Math.floor(t * (f.bat ? 9 : 6) + ph) % 2 === 0;
        ctx.fillStyle = f.bat ? '#1a1024' : 'rgba(40,30,60,0.85)';
        // kleines Pixel-„V“: Flügel oben oder unten
        ctx.fillRect(x, y, 1, 1);
        if (flap) { ctx.fillRect(x - 2, y - 1, 2, 1); ctx.fillRect(x + 1, y - 1, 2, 1); ctx.fillRect(x - 3, y - 2, 1, 1); ctx.fillRect(x + 3, y - 2, 1, 1); }
        else { ctx.fillRect(x - 2, y, 2, 1); ctx.fillRect(x + 1, y, 2, 1); ctx.fillRect(x - 3, y + 1, 1, 1); ctx.fillRect(x + 3, y + 1, 1, 1); }
      }
    }
  }

  /** Vor den Gebäuden: Rauch, Funken, Blätter, Fähnchen, Schnee, Pfützen, Schirme. ctx in Welt-Koordinaten. */
  render(ctx: CanvasRenderingContext2D) {
    if (!this.visible) return;
    const g = this.g, t = g.time, wx = g.weather, v = g.view;
    const day = daylight(dayPhase(t));
    this.renderPuddles(ctx);
    this.renderSnowCaps(ctx);
    this.renderFlag(ctx);
    if (this.snowman > 0.02) this.renderSnowman(ctx);
    // Rauch: weiche graue Pixel-Wölkchen, wachsen und verblassen
    for (const p of this.parts) {
      if (p.k !== 'smoke' || p.x < v.x0 - 20 || p.x > v.x1 + 20) continue;
      const q = 1 - p.life / p.max, r = Math.round(1 + q * 4 + p.v);
      const a = Math.min(1, (p.max - p.life) * 2) * (1 - q) * 0.75;
      const im = puffSprite(Math.min(PUFF_R, r), day > 0.5, p.v > 0.5);
      ctx.globalAlpha = a;
      ctx.drawImage(im, Math.round(p.x) - PUFF_R - 1, Math.round(p.y) - PUFF_R - 1);
      ctx.globalAlpha = 1;
    }
    // Blätter und Blüten
    const leafSprite = hasAnim('weather', 'leaf_green');
    for (const p of this.parts) {
      if ((p.k !== 'leaf' && p.k !== 'petal') || p.x < v.x0 - 10 || p.x > v.x1 + 10) continue;
      const a = Math.min(1, p.life / 1.5);
      if (p.k === 'petal') {
        ctx.fillStyle = `rgba(255,170,215,${a})`;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
        if (Math.sin(t * 6 + p.max * 3) > 0) { ctx.fillStyle = `rgba(255,220,240,${a})`; ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 1); }
      } else if (leafSprite) drawSprite(ctx, 'weather', LEAF[p.v % 3], p.rest > 0 ? 0 : t + p.max, p.x, p.y - 2, { alpha: a, frame: p.rest > 0 ? 0 : undefined });
      else { ctx.fillStyle = ['#3f8a5c', '#e8b84a', '#d9653a'][p.v % 3]; ctx.globalAlpha = a; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); ctx.globalAlpha = 1; }
    }
    // Funken vom Lagerfeuer
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      if (p.k !== 'ember') continue;
      const q = p.life / p.max;
      ctx.fillStyle = q > 0.5 ? `rgba(255,214,120,${q})` : `rgba(255,120,60,${q * 1.6})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
    // Schmetterlinge am Tag, wenn es trocken ist
    if (day > 0.6 && wx.id !== 'regen' && wx.id !== 'gewitter' && wx.id !== 'sturm' && wx.id !== 'schnee') {
      for (const b of this.bflies) {
        const x = b.ax + Math.sin(t * 0.5 + b.p) * 22 + Math.sin(t * 1.7 + b.p * 2) * 5;
        const y = GROUND_Y - 10 - Math.abs(Math.sin(t * 0.9 + b.p)) * 16;
        if (x < v.x0 || x > v.x1) continue;
        const open = Math.floor(t * 8 + b.p) % 2 === 0;
        ctx.fillStyle = b.c;
        if (open) { ctx.fillRect(Math.round(x) - 2, Math.round(y), 2, 2); ctx.fillRect(Math.round(x) + 1, Math.round(y), 2, 2); }
        else ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1);
        ctx.fillStyle = '#2a1a30'; ctx.fillRect(Math.round(x), Math.round(y), 1, 2);
      }
    }
    // Schirme: wer draußen unterwegs ist, spannt bei Regen einen Schirm auf
    const rain = (wx.id === 'regen' || wx.id === 'gewitter') ? wx.k : 0;
    if (rain > 0.3 && hasSheet('env') && hasAnim('env', 'umbrella')) {
      for (const vl of g.village.villagers) {
        if (vl.inside > 0 || vl.asleep || vl.x < v.x0 - 10 || vl.x > v.x1 + 10) continue;
        drawSprite(ctx, 'env', 'umbrella', 0, vl.x + vl.dir * 2, GROUND_Y - 24 + Math.round(Math.sin(t * 4 + vl.phase) * 0.6), { alpha: Math.min(1, (rain - 0.3) * 4) });
      }
    }
  }

  /** Pfützen nach dem Regen: flache Spiegel auf dem Boden, Ringe solange es regnet. */
  private renderPuddles(ctx: CanvasRenderingContext2D) {
    const g = this.g, wx = g.weather, w = wx.wet;
    if (w < 0.03) return;
    const v = g.view, t = g.time, f = g.field;
    const raining = wx.id === 'regen' || wx.id === 'gewitter';
    const x0 = Math.floor(v.x0 / 37) * 37;
    for (let x = x0; x < v.x1; x += 37) {
      const h = hash(x);
      if (h > 0.45 || (x > f.shaftX0 - 12 && x < f.shaftX1 + 12)) continue;
      const len = Math.round((6 + h * 22) * Math.min(1, w * 1.4));
      if (len < 2) continue;
      const px = x + Math.round(hash(x + 1) * 20);
      ctx.fillStyle = `rgba(70,90,150,${(0.55 * w).toFixed(3)})`;
      ctx.fillRect(px, GROUND_Y - 1, len, 1);
      ctx.fillStyle = `rgba(190,210,255,${(0.35 * w).toFixed(3)})`;
      ctx.fillRect(px + 1, GROUND_Y - 1, Math.max(1, Math.round(len * 0.3)), 1);
      if (raining && Math.sin(t * 5 + x) > 0.6) {
        const rx = px + Math.round(hash(x + Math.floor(t * 2)) * len);
        ctx.fillStyle = 'rgba(210,225,255,0.5)';
        ctx.fillRect(rx - 1, GROUND_Y - 2, 1, 1); ctx.fillRect(rx + 1, GROUND_Y - 2, 1, 1);
      }
    }
  }

  private capPaths = new Map<string, Path2D>();
  /** Schnee bleibt auf Dächern, Bäumen und Gebäuden liegen (an der echten Kante des Sprites ausgemessen). */
  private renderSnowCaps(ctx: CanvasRenderingContext2D) {
    const g = this.g, s = g.weather.snowCover;
    if (s < 0.05) return;
    const v = g.view;
    const thick = s > 0.6 ? 2 : 1;
    ctx.fillStyle = `rgba(214,222,246,${Math.min(1, s * 1.3).toFixed(3)})`;
    // je Dach-Bild ein gemerkter Pfad (vorher ein Zeichen-Aufruf je Pixel-Spalte, rund 1.500 je Bild)
    const cap = (id: string, prof: number[] | null, cx: number, top: number, w: number) => {
      if (!prof) return;
      const left = Math.round(cx - w / 2), key = id + thick;
      let path = this.capPaths.get(key);
      if (!path) this.capPaths.set(key, path = capPath(prof, thick));
      ctx.translate(left, top); ctx.fill(path); ctx.translate(-left, -top);
    };
    for (const p of g.envProps) {
      if (p.x < v.x0 - 30 || p.x > v.x1 + 30) continue;
      // Runde 45: Profil des Sheets, das village.drawProp wirklich zeichnet (sonst schwebt der Schnee neben dem Dach)
      if (p.kind.startsWith('house_')) {
        const st = p.kind.slice(-1), anim = 'house_roof_' + st, sheet = hasAnim('house_parts2', anim) ? 'house_parts2' : 'house_parts';
        if (!hasAnim(sheet, anim)) continue;
        cap(`${sheet}/${anim}`, topProfile(sheet, anim), p.x, GROUND_Y - 24 - 16 * (p.floors ?? 0) - sheets[sheet].frameH / 2, sheets[sheet].frameW);
      } else if (SNOWY_ENV.has(p.kind)) {
        const tree = TREE.test(p.kind) ? `${p.kind}_${Math.floor(hash01(p.x * 0.73 + 3) * 3)}` : '';
        const [sheet, anim, mid] = tree && hasAnim('env_tree', tree) ? ['env_tree', tree, 24]
          : g.village.bauBild(p) ? ((b) => [b[0], b[1], -b[2]] as const)(g.village.bauBild(p)!) : hasAnim('env_grand', p.kind) ? ['env_grand', p.kind, 28] : hasAnim('env_detail', p.kind) ? ['env_detail', p.kind, 20] : ['env', p.kind, 16];
        if (!hasAnim(sheet, anim)) continue;
        const sh = sheets[sheet], flip = !!tree && hash01(p.x * 1.7 + 11) < 0.5, prof = topProfile(sheet, anim);
        cap(`${sheet}/${anim}${flip ? '<' : ''}`, prof && flip ? [...prof].reverse() : prof, p.x, GROUND_Y - mid - sh.frameH / 2, sh.frameW);
      }
    }
  }

  /** Fähnchen auf dem rechten Pfosten der Lichterkette am Schacht: flattert je nach Wind. */
  private renderFlag(ctx: CanvasRenderingContext2D) {
    if ((this.g.intro?.propVis('shaft') ?? 1) < 1) return; // im Intro erst mit dem fertigen Förderturm
    const g = this.g, f = g.field, t = g.time, wind = g.weather.wind;
    const px = f.shaftX1 + 10, top = GROUND_Y - 42;
    ctx.fillStyle = '#3a2630'; ctx.fillRect(px - 1, top, 1, 17);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(px - 1, top - 1, 1, 1);
    const aw = Math.min(1, Math.abs(wind) * 1.4), dir = wind >= 0 ? 1 : -1;
    // bei Flaute hängt es schlaff herab, bei Sturm steht es waagerecht und flattert schnell
    const len = 9, speed = 4 + aw * 14;
    for (let i = 0; i < len; i++) {
      const u = i / (len - 1);
      const droop = (1 - aw) * u * 6;
      const wave = Math.sin(t * speed - i * 0.9) * (0.4 + aw * 1.2) * u;
      const hgt = Math.max(1, Math.round(4 - u * 3));
      const x = px - 1 + dir * (i + 1) * (0.35 + 0.65 * aw);
      const y = top + 1 + droop + wave;
      ctx.fillStyle = i % 4 < 2 ? '#ff6b9a' : '#ffd36a';
      ctx.fillRect(Math.round(x), Math.round(y), 1, hgt);
    }
  }

  /** Schneemann neben dem Lagerfeuer (oder links vom Schacht), wenn lange Schnee lag. */
  private renderSnowman(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    const fire = g.envProps.find((p: EnvProp) => p.kind === 'campfire');
    const x = fire ? fire.x - 20 : g.field.shaftX0 - 30;
    const q = this.snowman;
    if (hasSheet('env') && hasAnim('env', 'snowman')) {
      ctx.save();
      ctx.translate(x, GROUND_Y);
      ctx.scale(1, Math.max(0.2, q));
      drawSprite(ctx, 'env', 'snowman', 0, 0, -16, { alpha: Math.min(1, q * 2) });
      ctx.restore();
    } else {
      ctx.fillStyle = `rgba(240,244,255,${q})`;
      ctx.fillRect(x - 4, GROUND_Y - 8 * q, 8, 8 * q);
      ctx.fillRect(x - 3, GROUND_Y - 13 * q, 6, 5 * q);
    }
    glow(ctx, x, GROUND_Y - 8, 10, '220,230,255', 0.15 * q);
  }
}
