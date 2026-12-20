// Runde 29 (nur Optik, Wunsch der Person): Minenschacht zwischen Dorf und Untergrund und die Lagerhöhle des
// Basislagers gemütlicher ausschmücken. Stützbalken, Laternen, Seile, Werkzeug, Kisten, Schienen mit Lore,
// Wäscheleine, Lichterkette, Wimpel, kleine Krümel-Szenen. Jede Ausbaustufe des Lagers (0..12) bringt etwas dazu.
// Alles Feste wird einmal in eine kleine Leinwand gemalt (Schlüssel = Lage + Stufe), je Bild nur Licht und
// Bewegtes. Kein rnd(), nichts in update: Bot und Balancing bleiben gleich. Licht ruhig und warm (kein Blinken).
import { drawSprite, hasAnim } from '../assets';
import { GROUND_Y } from './field';
import { glowPx } from './glow';
import type { CampLayout } from './expedition2';
import type { Game } from './game';

/** Ab welcher Lager-Ausbaustufe (Summe aller Stationen, 0..12) etwas dazukommt. Jede Stufe bringt etwas. */
export const CAMP_DECO = {
  kisten: 1, werkzeug: 1, teppich: 2, kistenlicht: 2, pfostenlicht: 3, waesche: 4, lore: 4, schienen: 4,
  bretter: 5, lichterkette: 6, regal: 7, karte: 7, bild: 8, leser: 8, wimpel: 9, haengematte: 10, schieber: 10,
  laeufer: 11, fass: 11, pflanzen: 12, pilze: 12,
} as const;
export type CampDeco = keyof typeof CAMP_DECO;
/** Was bei Stufe T zu sehen ist */
export const campDecoAt = (T: number): CampDeco[] => (Object.keys(CAMP_DECO) as CampDeco[]).filter(k => T >= CAMP_DECO[k]);
/** Zusätzliche Nische je Seite der Lagerhöhle (px): die Höhle wird mit dem Ausbau breiter. */
export const campNiche = (T: number) => (T <= 0 ? 0 : T < 4 ? 10 : T < 7 ? 18 : T < 10 ? 26 : 34);

const hh = (n: number) => (Math.imul(n | 0, 2654435761) >>> 0);
type C2 = CanvasRenderingContext2D;
const R = (c: C2, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

// ---------- kleine Pixel-Dinge (Unterkante = yb) ----------
function crate(c: C2, x: number, yb: number, w = 8, h = 7) {
  R(c, x, yb - h, w, h, '#3e2614');
  R(c, x + 1, yb - h + 1, w - 2, h - 2, '#6a4426');
  R(c, x + 1, yb - h + 1, w - 2, 1, '#8a5a32');
  for (let k = 1; k < w - 2; k++) R(c, x + 1 + k, yb - h + 1 + Math.round(k * (h - 3) / (w - 3)), 1, 1, '#4a2e18'); // Querstrebe
}
function barrel(c: C2, x: number, yb: number) {
  R(c, x + 1, yb - 9, 5, 9, '#4a2e1a'); R(c, x, yb - 8, 7, 7, '#5a3a22');
  R(c, x + 1, yb - 8, 1, 7, '#7a5232');
  R(c, x, yb - 7, 7, 1, '#2e2a34'); R(c, x, yb - 3, 7, 1, '#2e2a34');
}
function sack(c: C2, x: number, yb: number) {
  R(c, x + 1, yb - 6, 5, 6, '#6e6048'); R(c, x, yb - 4, 7, 4, '#6e6048');
  R(c, x + 2, yb - 7, 3, 1, '#5a4c38'); R(c, x + 1, yb - 5, 2, 2, '#8a7a5a');
}
function pickaxe(c: C2, x: number, yb: number, flip = false) {
  const d = flip ? -1 : 1;
  for (let k = 0; k < 11; k++) R(c, x + d * Math.floor(k / 2.4), yb - 1 - k, 1, 1, k % 3 ? '#8a5a32' : '#6a4426');
  const tx = x + d * 4, ty = yb - 12;
  R(c, tx - 3, ty, 7, 1, '#8a8a9a'); R(c, tx - 4, ty + 1, 1, 1, '#6a6a7a'); R(c, tx + 4, ty + 1, 1, 1, '#6a6a7a'); R(c, tx - 2, ty, 3, 1, '#a8a8b8');
}
function shovel(c: C2, x: number, yb: number) {
  for (let k = 3; k < 13; k++) R(c, x + (k > 8 ? 1 : 0), yb - k, 1, 1, '#8a5a32');
  R(c, x - 1, yb - 14, 4, 1, '#6a4426');
  R(c, x - 1, yb - 3, 3, 3, '#7a7a8a'); R(c, x - 1, yb - 3, 1, 3, '#9a9aaa');
}
function ropeCoil(c: C2, x: number, y: number) {
  // aufgerolltes Seil am Haken: drei Windungen, unten hängt das Ende
  R(c, x, y - 1, 1, 2, '#5a4030');
  R(c, x - 3, y + 1, 7, 6, '#7a5634');
  R(c, x - 4, y + 2, 9, 4, '#7a5634');
  for (let k = 0; k < 3; k++) R(c, x - 3, y + 2 + k * 2, 7, 1, k % 2 ? '#5a3e26' : '#a8804e');
  R(c, x - 1, y + 3, 3, 2, '#5a3e26');
  R(c, x + 3, y + 7, 1, 4, '#9a7448'); R(c, x + 3, y + 11, 1, 1, '#c8a070');
}
function lanternBody(c: C2, x: number, y: number) {
  // Laterne (Mitte x, Oberkante y): Bügel, Dach, Glas, Boden
  R(c, x - 1, y, 3, 1, '#2a2028'); R(c, x - 2, y + 1, 5, 1, '#4a3a30');
  R(c, x - 2, y + 2, 5, 4, '#3a2c26'); R(c, x - 1, y + 2, 3, 4, '#ffcf7a'); R(c, x, y + 3, 1, 2, '#fff0c0');
  R(c, x - 2, y + 6, 5, 1, '#4a3a30');
}
function shelf(c: C2, x: number, y: number, w: number, seed: number) {
  R(c, x, y, w, 1, '#7a4a2a'); R(c, x, y + 1, w, 1, '#3e2614');
  R(c, x + 1, y + 2, 1, 2, '#3e2614'); R(c, x + w - 2, y + 2, 1, 2, '#3e2614');
  const jar = ['#6a8a9a', '#8a6a9a', '#9a8a5a', '#5a8a6a', '#a06a5a'];
  for (let k = 1, n = 0; k < w - 2; n++) {
    const h = hh(seed + n * 7), kind = h % 3, col = jar[(h >> 3) % jar.length];
    if (kind === 0) { R(c, x + k, y - 3, 2, 3, col); R(c, x + k, y - 4, 2, 1, '#c8b48a'); k += 3; }
    else if (kind === 1) { R(c, x + k, y - 4, 1, 4, col); R(c, x + k + 1, y - 3, 1, 3, jar[(h >> 6) % jar.length]); k += 3; }
    else { R(c, x + k, y - 2, 3, 2, '#5a4a3a'); R(c, x + k + 1, y - 3, 1, 1, '#7a6a5a'); k += 4; }
  }
}
function mapBoard(c: C2, x: number, y: number) {
  R(c, x, y, 11, 8, '#3e2614'); R(c, x + 1, y + 1, 9, 6, '#b8a47a');
  R(c, x + 2, y + 3, 3, 1, '#7a6a4a'); R(c, x + 4, y + 4, 3, 1, '#7a6a4a'); R(c, x + 6, y + 2, 1, 3, '#7a6a4a');
  R(c, x + 7, y + 4, 1, 1, '#a04a3a'); R(c, x + 8, y + 5, 1, 1, '#a04a3a'); R(c, x + 8, y + 4, 1, 1, '#a04a3a'); R(c, x + 7, y + 5, 1, 1, '#a04a3a');
  R(c, x + 5, y, 1, 1, '#c8a070');
}
function picture(c: C2, x: number, y: number) {
  // Bild vom Dorf bei Nacht im Holzrahmen
  R(c, x, y, 10, 8, '#6a4426'); R(c, x + 1, y + 1, 8, 6, '#2a2440');
  R(c, x + 6, y + 2, 1, 1, '#d8d0a0'); R(c, x + 1, y + 5, 8, 2, '#2e3a2a');
  R(c, x + 2, y + 4, 3, 2, '#5a3a2a'); R(c, x + 2, y + 3, 3, 1, '#7a3a3a'); R(c, x + 3, y + 5, 1, 1, '#ffcf7a');
}
function rug(c: C2, x0: number, x1: number, y: number, a: string, b: string) {
  R(c, x0, y, x1 - x0, 1, a);
  for (let x = x0 + 1; x < x1 - 1; x += 3) R(c, x, y, 1, 1, b);
  R(c, x0 - 1, y, 1, 1, '#4a3a30'); R(c, x1, y, 1, 1, '#4a3a30');
}
function cart(c: C2, x: number, yb: number) {
  // Lore auf den Schienen (Mitte x), Erz-Haufen obendrauf
  R(c, x - 6, yb - 9, 13, 1, '#5a5a6a'); R(c, x - 6, yb - 8, 13, 4, '#4a4048'); R(c, x - 5, yb - 4, 11, 1, '#3a3038');
  R(c, x - 6, yb - 8, 1, 4, '#6a6a7a'); R(c, x - 3, yb - 8, 1, 4, '#3a3038'); R(c, x + 3, yb - 8, 1, 4, '#3a3038');
  R(c, x - 4, yb - 3, 3, 3, '#2a2228'); R(c, x + 2, yb - 3, 3, 3, '#2a2228'); R(c, x - 3, yb - 2, 1, 1, '#6a6a7a'); R(c, x + 3, yb - 2, 1, 1, '#6a6a7a');
  const ore = ['#6a5a8a', '#8a6ab8', '#4a9a9a', '#7a5a9a', '#5a4a6a'];
  for (let k = -5; k <= 5; k++) { const h = 1 + ((hh(k + 31) % 3) === 0 ? 1 : 0) + (Math.abs(k) < 3 ? 1 : 0); R(c, x + k, yb - 9 - h, 1, h, ore[hh(k + 9) % ore.length]); }
}
function bunting(c: C2, x0: number, x1: number, y: number, seed: number) {
  const col = ['#7a4a6a', '#4a5a7a', '#8a7a4a', '#4a6a4a', '#7a5a3a'];
  const w = x1 - x0;
  for (let x = x0; x < x1; x++) { const s = Math.round(Math.sin(((x - x0) / w) * Math.PI) * 3); R(c, x, y + s, 1, 1, '#6a5a4a'); }
  for (let x = x0 + 3, n = 0; x < x1 - 3; x += 6, n++) {
    const s = Math.round(Math.sin(((x - x0) / w) * Math.PI) * 3), cc = col[(hh(seed + n) >> 4) % col.length];
    R(c, x - 1, y + s + 1, 3, 1, cc); R(c, x - 1, y + s + 2, 3, 1, cc); R(c, x, y + s + 3, 1, 1, cc);
  }
}
function plantPot(c: C2, x: number, y: number) {
  R(c, x, y, 1, 3, '#6a5a4a');
  R(c, x - 2, y + 3, 5, 3, '#8a5a3a'); R(c, x - 2, y + 3, 5, 1, '#a06a42');
  R(c, x - 3, y + 6, 1, 3, '#3a6a3a'); R(c, x + 3, y + 6, 1, 4, '#3a6a3a'); R(c, x - 1, y + 6, 1, 2, '#4a7a3a'); R(c, x + 1, y + 6, 1, 5, '#3a6a3a');
  R(c, x - 1, y + 2, 1, 1, '#4a7a3a'); R(c, x + 1, y + 1, 1, 2, '#4a7a3a');
}
function shrooms(c: C2, x: number, yb: number) {
  R(c, x, yb - 3, 1, 3, '#c8c0b0'); R(c, x - 1, yb - 4, 3, 1, '#6ab8a0'); R(c, x, yb - 5, 1, 1, '#8ad8c0');
  R(c, x + 3, yb - 2, 1, 2, '#c8c0b0'); R(c, x + 2, yb - 3, 3, 1, '#6ab8a0');
}

interface Bake { key: string; cv: HTMLCanvasElement | null; ox: number; oy: number }
function bake(prev: Bake, key: string, ox: number, oy: number, w: number, h: number, paint: (c: C2) => void): Bake {
  if (prev.key === key && prev.cv) return prev;
  const cv = prev.cv && prev.cv.width === w && prev.cv.height === h ? prev.cv : document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, w, h);
  c.save(); c.translate(-ox, -oy); paint(c); c.restore();
  return { key, cv, ox, oy };
}
function blit(ctx: C2, b: Bake) {
  if (!b.cv) return;
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(b.cv, b.ox, b.oy);
  ctx.imageSmoothingEnabled = sm;
}

/** Wo in der Lagerhöhle die Stützbalken stehen (wie `renderCamp`): je Teil links/rechts vom Schacht. */
export function campPosts(a: number, b: number): number[] {
  const out: number[] = [];
  for (let x = a + 14; x < b - 10; x += 40) out.push(x);
  return out;
}

export class MineDeco {
  on = true;
  private shaftB: Bake = { key: '', cv: null, ox: 0, oy: 0 };
  private campBack: Bake = { key: '', cv: null, ox: 0, oy: 0 };
  private campMid: Bake = { key: '', cv: null, ox: 0, oy: 0 };
  private camp: Record<string, Bake> = {};
  private bakeOf(k: string): Bake { return this.camp[k] ?? (this.camp[k] = { key: '', cv: null, ox: 0, oy: 0 }); }
  constructor(private g: Game) {}

  // ---------------- Minenschacht (immer da) ----------------
  /** Nach der Schacht-Wand: Streben, Wurzeln, Seil, Werkzeug, Schild; dazu hängende Laternen und Staub. */
  renderShaft(ctx: C2) {
    if (!this.on) return;
    const g = this.g, f = g.field, X0 = f.shaftX0, X1 = f.shaftX1, t = g.time;
    if (!g.inView((X0 + X1) / 2, GROUND_Y / 2, (X1 - X0) / 2 + 30)) return;
    const W = X1 - X0;
    this.shaftB = bake(this.shaftB, `${X0},${X1}`, X0 - 2, GROUND_Y - 2, W + 4, -GROUND_Y + 4, c => {
      // Wurzeln unter dem Kopfbalken
      for (let x = X0 + 4; x < X1 - 4; x += 3) {
        const h = hh(x * 3 + 5);
        if (h % 3) continue;
        const len = 2 + (h >> 4) % 5;
        for (let k = 0; k < len; k++) R(c, x + ((h >> 8) % 3 === 0 && k > 2 ? 1 : 0), GROUND_Y + 5 + k, 1, 1, k === len - 1 ? '#5a3a26' : '#3a2418');
      }
      // Schräg-Streben in den Seitenfeldern (dunkel, hinter allem)
      const brace = (bx: number, by: number, w: number, hgt: number) => {
        for (let k = 0; k <= w; k++) {
          const y1 = by + Math.round(k * hgt / w), y2 = by + hgt - Math.round(k * hgt / w);
          R(c, bx + k, y1, 1, 2, '#3e2614'); R(c, bx + k, y2, 1, 2, '#3e2614');
          if (k % 2 === 0) { R(c, bx + k, y1, 1, 1, '#6a4426'); R(c, bx + k, y2, 1, 1, '#5a3a22'); }
        }
        R(c, bx - 1, by - 1, w + 3, 2, '#4a2e18'); R(c, bx - 1, by - 1, w + 3, 1, '#7a4a2a');
      };
      brace(X0 + 16, GROUND_Y + 34, 10, 14);
      brace(X1 - 27, GROUND_Y + 34, 10, 14);
      // Seilrolle am Haken (links oben) und Schild „Abwärts“ (rechts oben)
      ropeCoil(c, X0 + 15, GROUND_Y + 12);
      R(c, X1 - 19, GROUND_Y + 11, 10, 6, '#3e2614'); R(c, X1 - 18, GROUND_Y + 12, 8, 4, '#7a5232');
      R(c, X1 - 15, GROUND_Y + 12, 3, 1, '#2a1a10'); R(c, X1 - 14, GROUND_Y + 13, 1, 2, '#2a1a10'); R(c, X1 - 15, GROUND_Y + 14, 3, 1, '#2a1a10');
      R(c, X1 - 14, GROUND_Y + 10, 1, 1, '#9a9aaa');
      // Werkzeug lehnt unten rechts an der Wand, daneben ein Eimer
      pickaxe(c, X1 - 12, -1, true);
      shovel(c, X1 - 17, -1);
      R(c, X1 - 25, -5, 5, 4, '#4a4a58'); R(c, X1 - 25, -5, 5, 1, '#6a6a7a'); R(c, X1 - 24, -6, 3, 1, '#2a2a34');
    });
    blit(ctx, this.shaftB);
    // zwei hängende Laternen an Ketten (pendeln ganz leicht), warmes ruhiges Licht
    for (const [lx, ph] of [[X0 + 22, 0], [X1 - 22, 1.7]] as const) {
      const sw = Math.sin(t * 0.7 + ph) * 0.8, top = GROUND_Y + 6, len = 9;
      ctx.fillStyle = '#4a4048';
      for (let k = 0; k < len; k += 2) ctx.fillRect(Math.round(lx + sw * k / len), top + k, 1, 1);
      const bx = Math.round(lx + sw);
      lanternBody(ctx, bx, top + len);
      glowPx(ctx, bx + 0.5, top + len + 4, 16, 'warm', 0.32);
    }
    // ein paar Staubkörnchen schweben langsam durchs Laternenlicht
    ctx.fillStyle = 'rgba(255,220,170,0.28)';
    for (let n = 0; n < 7; n++) {
      const sp = 3 + (hh(n + 3) % 5), ph = (hh(n + 11) % 1000) / 1000;
      const y = GROUND_Y + 4 + ((ph * 60 + t * sp * 0.6) % 56);
      const x = X0 + 8 + (hh(n + 21) % (W - 16)) + Math.sin(t * 0.5 + n) * 2;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  // ---------------- Lagerhöhle ----------------
  /** Hinter allem, direkt nach der Rückwand: Wand-Details, Bretter, Regale, Karte, Bild. */
  renderCampBack(ctx: C2, lay: CampLayout, T: number, TOP: number, FLOOR: number) {
    if (!this.on) return;
    const f = this.g.field, E = campNiche(T);
    const parts = this.parts(lay);
    this.campBack = bake(this.campBack, `${lay.x0},${lay.x1},${f.shaftX0},${f.shaftX1},${T}`, lay.x0 - 2, TOP - 2, lay.x1 - lay.x0 + 4, FLOOR - TOP + 10, c => {
      for (const [a, b, side] of parts) {
        // Erdreich-Rückwand: Kiesel, Wurzeln von der Decke
        for (let x = a + 3; x < b - 3; x += 5) {
          const h = hh(x * 7 + 13);
          if (h % 4 === 0) R(c, x, TOP + 12 + (h >> 5) % 12, 2, 1, '#261a36');
          if (h % 5 === 1) R(c, x + 1, TOP + 14 + (h >> 7) % 10, 1, 1, '#33264a');
          if (h % 6 === 2) { const len = 2 + (h >> 9) % 4; for (let k = 0; k < len; k++) R(c, x, TOP + 6 + k, 1, 1, '#3a2418'); }
        }
        // Stufe 5: Bretter an der Rückwand (untere Hälfte), ganz dunkel
        if (T >= CAMP_DECO.bretter) {
          const y0 = FLOOR - 16;
          R(c, a + 2, y0 - 1, b - a - 4, 1, '#4a2e18');
          for (let x = a + 2; x < b - 2; x += 5) { R(c, x, y0, Math.min(5, b - 2 - x), FLOOR - y0, '#2c1a14'); R(c, x, y0, 1, FLOOR - y0, '#1e120e'); if (hh(x) % 3 === 0) R(c, x + 2, y0 + 3 + hh(x) % 8, 1, 1, '#1e120e'); }
        }
        // Nischen-Wand außen: Regal, Karte, Bild
        const outer = side < 0 ? a : b;
        if (E > 0) {
          const nx = side < 0 ? outer + 2 : outer - E + 2;
          if (T >= CAMP_DECO.regal) shelf(c, nx, TOP + 14, Math.min(E - 4, 16), side * 31 + T);
          if (T >= CAMP_DECO.karte && side > 0) mapBoard(c, outer - E + 1 + Math.max(0, E - 16), TOP + 4);
          if (T >= CAMP_DECO.bild && side < 0) picture(c, outer + Math.max(4, E - 14), TOP + 4);
        }
        // Wimpel unter der Decke über den ganzen Teil
        if (T >= CAMP_DECO.wimpel && b - a > 20) bunting(c, a + 4, b - 4, TOP + 5, a);
        // hängende Topfpflanzen zwischen den Pfosten
        if (T >= CAMP_DECO.pflanzen) {
          const posts = campPosts(a, b);
          for (let k = 0; k + 1 < posts.length; k++) plantPot(c, Math.round((posts[k] + posts[k + 1]) / 2) + 6, TOP + 6);
          if (posts.length < 2) plantPot(c, side < 0 ? a + 7 : b - 8, TOP + 6);
        }
      }
    });
    blit(ctx, this.campBack);
  }

  /** Nach dem Boden, vor Zelten und Stationen: Teppiche, Schienen, Kisten, Lore, Werkzeug. */
  renderCampMid(ctx: C2, lay: CampLayout, T: number, TOP: number, FLOOR: number) {
    if (!this.on) return;
    const f = this.g.field, E = campNiche(T);
    const parts = this.parts(lay);
    const tents = lay.spots.find(s => s.kind === 'tents');
    this.campMid = bake(this.campMid, `${lay.x0},${lay.x1},${f.shaftX0},${f.shaftX1},${T}`, lay.x0 - 2, TOP - 2, lay.x1 - lay.x0 + 4, FLOOR - TOP + 10, c => {
      // Teppich vor den Zelten, später ein Läufer durch die ganze Höhle
      if (tents && T >= CAMP_DECO.teppich) rug(c, tents.x - 15, tents.x + 15, FLOOR - 1, '#6a3a3a', '#8a6a3a');
      for (const [a, b, side] of parts) {
        if (T >= CAMP_DECO.laeufer) rug(c, a + E + 4, b - E - 4, FLOOR - 1, '#4a2e4a', '#7a5a3a');
        // Schienen über den Boden
        if (T >= CAMP_DECO.schienen) {
          for (let x = a + 1; x < b - 1; x += 4) R(c, x, FLOOR - 2, 2, 1, '#3a2414');
          R(c, a + 1, FLOOR - 3, b - a - 2, 1, '#5a5a6a');
        }
        const outer = side < 0 ? a : b;
        if (E <= 0) continue;
        if (side < 0) {
          // links: Kisten, Fass, Sack
          if (T >= CAMP_DECO.kisten) crate(c, outer + 2, FLOOR - (T >= CAMP_DECO.schienen ? 2 : 0));
          if (T >= CAMP_DECO.waesche) barrel(c, outer + 11, FLOOR);
          if (T >= CAMP_DECO.regal) { crate(c, outer + 3, FLOOR - 9, 6, 5); sack(c, outer + 18, FLOOR); }
          if (T >= CAMP_DECO.fass && E >= 34) barrel(c, outer + 26, FLOOR);
        } else {
          // rechts: Werkzeug an der Wand, Lore auf den Schienen
          if (T >= CAMP_DECO.werkzeug) { pickaxe(c, outer - 4, FLOOR, true); shovel(c, outer - 7, FLOOR); }
          if (T >= CAMP_DECO.lore) cart(c, outer - 16, FLOOR - 1);
          if (T >= CAMP_DECO.fass && E >= 34) crate(c, outer - 33, FLOOR - 2);
        }
        // leuchtende Pilze in den Ecken
        if (T >= CAMP_DECO.pilze) shrooms(c, side < 0 ? b - 8 : a + 5, FLOOR);
      }
    });
    blit(ctx, this.campMid);
    // Bewegtes: Wäscheleine, Lichterkette, Laternen
    const t = this.g.time;
    for (const [a, b, side] of parts) {
      const outer = side < 0 ? a : b;
      // Wäscheleine über den Zelten (dort ist unter der Decke Platz)
      const tents = lay.spots.find(sp => sp.kind === 'tents');
      if (side < 0 && T >= CAMP_DECO.waesche && tents && tents.x > a && tents.x < b) {
        const x0 = Math.round(tents.x - 17), x1 = Math.round(tents.x + 17), y = TOP + 10;
        // Leine und Pfosten stehen still: einmal gemalt (Leistung, Runde 29)
        this.camp['line' + side] = bake(this.bakeOf('line' + side), `${x0},${x1},${y}`, x0 - 1, y - 4, x1 - x0 + 3, 18, c => {
          R(c, x0, y - 3, 1, 14, '#4a2e18'); R(c, x1, y - 3, 1, 14, '#4a2e18');
          c.fillStyle = '#8a7a6a';
          for (let x = x0; x <= x1; x++) c.fillRect(x, Math.round(y + Math.sin(((x - x0) / Math.max(1, x1 - x0)) * Math.PI) * 2), 1, 1);
        });
        blit(ctx, this.camp['line' + side]);
        const cloth = ['#6a7aa0', '#a06a6a', '#c8b48a', '#6a9a7a', '#9a7ab0'];
        for (let n = 0, x = x0 + 3; x < x1 - 2; n++, x += 5) {
          const sy = Math.round(y + Math.sin(((x - x0) / Math.max(1, x1 - x0)) * Math.PI) * 2) + 1;
          const sw = Math.round(Math.sin(t * 1.1 + n * 1.3) * 0.8), col = cloth[(hh(n + a) >> 3) % cloth.length];
          if (n % 3 === 1) { ctx.fillStyle = col; ctx.fillRect(x, sy, 2, 4); ctx.fillRect(x + sw, sy + 4, 3, 1); } // Socke
          else { ctx.fillStyle = col; ctx.fillRect(x - 1, sy, 4, 1); ctx.fillRect(x - 1 + (sw > 0 ? 1 : 0), sy + 1, 4, 4); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 1 + (sw > 0 ? 1 : 0), sy + 4, 4, 1); }
        }
      }
      // Lichterkette zwischen den Pfosten
      if (T >= CAMP_DECO.lichterkette) {
        const pts = [a + 3, ...campPosts(a, b).map(p => p + 1), b - 3];
        const bulb = ['#ffcf7a', '#f0a0a0', '#a0d0c0', '#ffe0a0'];
        // Kette und Birnen stehen still: einmal je Teil gemalt (Leistung, Runde 29)
        const y = TOP + 7, ck = 'chain' + side;
        this.camp[ck] = bake(this.bakeOf(ck), `${a},${b},${y}`, a - 2, y - 2, b - a + 4, 10, c => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const p0 = pts[k], p1 = pts[k + 1], w = p1 - p0;
            if (w < 6) continue;
            c.fillStyle = 'rgba(60,48,40,0.9)';
            for (let x = p0; x <= p1; x += 1) c.fillRect(x, Math.round(y + Math.sin(((x - p0) / w) * Math.PI) * 3), 1, 1);
            for (let x = p0 + 3, n = 0; x < p1 - 1; x += 5, n++) {
              c.fillStyle = bulb[(n + k) % bulb.length];
              c.fillRect(x, Math.round(y + Math.sin(((x - p0) / w) * Math.PI) * 3) + 1, 1, 2);
            }
          }
        });
        blit(ctx, this.camp[ck]);
        for (let k = 0; k + 1 < pts.length; k++) {
          const p0 = pts[k], p1 = pts[k + 1], w = p1 - p0;
          if (w < 6) continue;
          glowPx(ctx, (p0 + p1) / 2, y + 4, Math.min(22, w * 0.45), 'warm', 0.12);
        }
      }
      // Laternen an den Pfosten (und auf der Kiste in der Nische)
      if (T >= CAMP_DECO.pfostenlicht) for (const p of campPosts(a, b)) { R(ctx, p + 1, TOP + 6, 1, 3, '#2a2028'); lanternBody(ctx, p + 1, TOP + 9); glowPx(ctx, p + 1.5, TOP + 13, 12, 'warm', 0.22); }
      if (side < 0 && T >= CAMP_DECO.kistenlicht && campNiche(T) > 0) {
        const lx = outer + 6, ly = FLOOR - 7 - (T >= CAMP_DECO.schienen ? 2 : 0) - (T >= CAMP_DECO.regal ? 5 : 0) - 7;
        lanternBody(ctx, lx, ly); glowPx(ctx, lx + 0.5, ly + 4, 13, 'warm', 0.28);
      }
      if (T >= CAMP_DECO.pilze) glowPx(ctx, side < 0 ? b - 7 : a + 6, FLOOR - 4, 8, 'moss', 0.18);
      if (T >= CAMP_DECO.lore && side > 0) {
        // ruhiger Glanz auf dem Erz in der Lore
        const gx = outer - 16 + Math.round(Math.sin(t * 0.4) * 3);
        ctx.fillStyle = `rgba(210,190,255,${(0.35 + 0.25 * Math.sin(t * 0.9)).toFixed(2)})`;
        ctx.fillRect(gx, FLOOR - 13, 1, 1);
      }
    }
  }

  /** Krümel-Szenen in den Nischen (nach den Stationen). */
  renderCampCrew(ctx: C2, lay: CampLayout, T: number, TOP: number, FLOOR: number) {
    if (!this.on || !hasAnim('krumel', 'idle')) return;
    const t = this.g.time, E = campNiche(T), y = FLOOR - 8;
    for (const [a, b, side] of this.parts(lay)) {
      const outer = side < 0 ? a : b;
      if (side < 0) {
        // steht unter der Wäscheleine zwischen den Zelten und summt
        const tents = lay.spots.find(sp => sp.kind === 'tents');
        if (T >= CAMP_DECO.waesche && tents && tents.x > a && tents.x < b) drawSprite(ctx, 'krumel', hasAnim('krumel', 'hum') ? 'hum' : 'idle', t * 0.6 + 2, tents.x, y);
        // liest: erst oben auf den Kisten, ab der Hängematte unten am Fass
        if (T >= CAMP_DECO.leser) {
          const low = T >= CAMP_DECO.haengematte;
          const kx = low ? outer + 21 : outer + 15, ky = low ? y : y - 9 - (T >= CAMP_DECO.schienen ? 2 : 0) - (T >= CAMP_DECO.regal ? 5 : 0) + 9;
          drawSprite(ctx, 'krumel', hasAnim('krumel', 'sit') ? 'sit' : 'idle', t * 0.4 + 5, kx, ky, { flip: true });
          ctx.fillStyle = '#a04a3a'; ctx.fillRect(Math.round(kx) - 5, Math.round(ky) + 1, 3, 3); ctx.fillStyle = '#e8d8b8'; ctx.fillRect(Math.round(kx) - 4, Math.round(ky) + 1, 1, 3); // Buch
        }
        // Hängematte unter der Decke mit schlafendem Krümel
        if (T >= CAMP_DECO.haengematte) {
          const hx0 = outer + 2, hx1 = Math.min(b - 6, outer + E + 10), hy = TOP + 11, sw = Math.sin(t * 0.8) * 0.6;
          for (let x = hx0; x <= hx1; x++) {
            const yy = Math.round(hy + Math.sin(((x - hx0) / (hx1 - hx0)) * Math.PI) * 4 + sw), edge = x - hx0 < 3 || hx1 - x < 3;
            ctx.fillStyle = edge ? '#8a7a6a' : '#7a3e4a'; ctx.fillRect(x, yy, 1, edge ? 1 : 3);
            if (!edge && (x - hx0) % 4 === 0) { ctx.fillStyle = '#b8945a'; ctx.fillRect(x, yy + 1, 1, 1); }
          }
          R(ctx, hx0, hy - 6, 1, 6, '#4a2e18');
          if (hasAnim('krumel', 'sleep')) drawSprite(ctx, 'krumel', 'sleep', t, (hx0 + hx1) / 2, hy - 2 + sw);
        }
      } else if (T >= CAMP_DECO.schieber) {
        // schiebt die Lore (ruhiges Wippen)
        drawSprite(ctx, 'krumel', hasAnim('krumel', 'place') ? 'place' : 'idle', t * 0.5, outer - 26, y + (Math.sin(t * 2) > 0.7 ? -1 : 0), { flip: false });
      }
    }
  }

  /** Lichter für die Licht-Ebene/den Nebel. */
  campLights(out: [number, number, number][], lay: CampLayout, T: number, TOP: number, FLOOR: number) {
    if (!this.on) return;
    for (const [a, b, side] of this.parts(lay)) {
      if (T >= CAMP_DECO.pfostenlicht) for (const p of campPosts(a, b)) out.push([p + 1, TOP + 13, 12]);
      if (side < 0 && T >= CAMP_DECO.kistenlicht && campNiche(T) > 0) out.push([a + 6, FLOOR - 14, 12]);
    }
  }
  shaftLights(out: [number, number, number][]) {
    if (!this.on) return;
    const f = this.g.field;
    out.push([f.shaftX0 + 22, GROUND_Y + 19, 14], [f.shaftX1 - 22, GROUND_Y + 19, 14]);
  }

  /** Teile der Lagerhöhle links und rechts vom Schacht: [von, bis, Seite] */
  private parts(lay: CampLayout): [number, number, number][] {
    const f = this.g.field, out: [number, number, number][] = [];
    if (f.shaftX0 - lay.x0 >= 2) out.push([lay.x0, f.shaftX0, -1]);
    if (lay.x1 - f.shaftX1 >= 2) out.push([f.shaftX1, lay.x1, 1]);
    return out;
  }
}
