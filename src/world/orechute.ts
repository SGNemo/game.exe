// Erz-Rutsche (Runde 21, Wunsch der Person: „der Trichter vom Plinko ist sinnlos, Weg finden, dass das Erz da reingeworfen wird“).
// Nur Optik: Wer einen Block abbaut, wirft das Erz im Bogen in die Holzrinne im Hauptschacht.
// Es rutscht hinunter und fällt in den Trichter über dem Nagelbrett. Dort liegen die gesammelten Kugeln
// sichtbar als Haufen (= Kugel-Speicher). Klick auf den Trichter = einwerfen.
// Spiel-Logik und Zufall (rnd) bleiben unverändert, ohne Grafik (Bot) passiert hier nichts.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import type { Game, Krumel } from './game';

/** Breite der Rinne in Welt-Pixeln (ein Block ist 16). */
export const CHUTE_W = 12;
/** Höchstens so viele Brocken gleichzeitig unterwegs. */
export const MAX_CHUNKS = 90;
/** Abstand der Messing-Schellen an der Rinne. */
const BEAM_EVERY = 48;
/** Höchstens so viele Kugeln liegen sichtbar im Trichter. */
export const PILE_MAX = 24;
/** Bröckchen je Sekunde höchstens (alle grabenden Krümel zusammen). */
export const CRUMBS_PER_SEC = 4;

/** Gestein (keine Erz-Farbe): im Haufen lieber echte Erze zeigen. */
const ROCK = /^(grass|dirt|loam|stone|hardstone|obsidian|magma)\d?$/;
const PILE_FALLBACK = ['copper', 'iron', 'coal', 'gold', 'crystal'];

interface Chunk { x: number; y: number; x0: number; y0: number; x1: number; y1: number; t: number; T: number; h: number; slide: boolean; vy: number; ore: string; spin: number; crumb: boolean }

/** Flugzeit eines Wurfs: länger, je weiter der Krümel von der Rinne weg ist (rein, getestet). */
export function throwTime(dx: number): number {
  return Math.max(0.35, Math.min(1.3, 0.35 + Math.abs(dx) / 380));
}

/** Plätze der Kugeln im Trichter-Haufen: Reihen von unten, von der Mitte nach außen (rein, getestet). */
export function pileSlots(n: number): [number, number][] {
  const rows = [9, 7, 5, 3];
  const out: [number, number][] = [];
  for (let r = 0; r < rows.length && out.length < n; r++) {
    const m = rows[r];
    // Reihenfolge Mitte, rechts, links, …
    for (let k = 0; k < m && out.length < n; k++) {
      const o = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      out.push([o * 5, r]);
    }
  }
  return out;
}

/** Höhe des Rinnen-Musters: zwei Balken-Abstände, damit sich Äste und Bretter nicht bei jedem Balken wiederholen */
const CHUTE_TILE = BEAM_EVERY * 2;
const WOOD = ['#1a0e08', '#2a180f', '#3d2416', '#54331f', '#6e452a', '#8a5a36', '#a87244', '#c68e58'];
const IRON = ['#34324c', '#54526e', '#7c7a96', '#a8a6be'];
const chuteHash = (a: number, b: number) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Farbe je Pixel der Rinne (rein, Test): x = 0 … W + 11 (6 px Überstand links für die Querbalken), y im Muster. '' = frei. */
export function chutePixel(x: number, y: number, W: number): string {
  const X = x - 6, beam = y % BEAM_EVERY, wood = (i: number) => WOOD[Math.max(0, Math.min(WOOD.length - 1, Math.round(i)))];
  // Querbalken mit Maserung, Bolzen und Schatten auf der Rinne
  if (beam < 5) {
    if (beam === 0 || beam === 4 || x === 0 || x === W + 11) return WOOD[0];
    const bolt = x === 3 || x === W + 8;
    if (bolt && beam < 4) return IRON[beam === 1 ? 3 : beam === 2 ? 2 : 0];
    if (x === 1 || x === W + 10) return wood(beam === 1 ? 6 : 5); // Hirnholz
    return wood((beam === 1 ? 6 : beam === 2 ? 4.4 : 3) + (chuteHash(x >> 2, y) - 0.5) * 1.8);
  }
  if (X === W || X === W + 1) return 'rgba(6,3,12,0.4)';
  if (X < 0 || X > W + 1) return '';
  if (X === 0 || X === W - 1) return WOOD[0];
  const grain = (chuteHash(X * 5 + 1, y >> 2) - 0.5) * 1.5;
  // Seitenleisten: links im Licht, rechts im Schatten, mit Kerben
  if (X <= 2) return wood((X === 1 ? 6.4 : 4.6) + grain - (chuteHash(X + 40, y) > 0.94 ? 2 : 0));
  if (X >= W - 3) return wood((X === W - 3 ? 4.2 : 3) + grain);
  // Rückwand: einzelne Bretter (8 px) mit eigener Helligkeit, Fuge, Nägeln und selten einem Ast
  const row = (y / 8) | 0, k = y % 8, inner = X - 3, w = W - 6;
  if (k === 0) return WOOD[0];
  const tone = 1.7 + (chuteHash(row, 7) - 0.5) * 1.1, ax = 1 + Math.floor(chuteHash(row, 9) * (w - 3)), knot = chuteHash(row, 11) > 0.7;
  if (knot && k >= 3 && k <= 5 && Math.abs(inner - ax) + Math.abs(k - 4) <= 1) return k === 4 && inner === ax ? WOOD[0] : WOOD[3];
  if (k === 4 && (inner === 0 || inner === w - 1)) return IRON[1];
  let i = tone + (k === 1 ? 1.3 : k === 7 ? -0.7 : 0) + (chuteHash(inner >> 1, y) - 0.5) * 1.2;
  if (beam < 8) i -= 1; // Schatten unter dem Balken
  if (inner === 0) i -= 0.8; // Schatten der linken Leiste
  return wood(i);
}
let chuteTile: HTMLCanvasElement | null = null;
function paintChuteTile(W: number): HTMLCanvasElement {
  if (chuteTile && chuteTile.width === W + 12) return chuteTile;
  const c = document.createElement('canvas'); c.width = W + 12; c.height = CHUTE_TILE;
  const x = c.getContext('2d')!;
  for (let py = 0; py < CHUTE_TILE; py++) for (let px = 0; px < W + 12; px++) { const q = chutePixel(px, py, W); if (q) { x.fillStyle = q; x.fillRect(px, py, 1, 1); } }
  return (chuteTile = c);
}


export class OreChute {
  on = true;
  private chunks: Chunk[] = [];
  /** angezeigte Füllung des Trichters 0..1 (weich nachgeführt) */
  private fill = 0;
  /** kurzer Hüpfer, wenn ein Brocken ankommt */
  private gulp = 0;
  /** kleine Staubwölkchen, wo ein Brocken in der Rinne landet */
  private puffs: { x: number; y: number; t: number }[] = [];
  /** angezeigte Anzahl Kugeln im Trichter (weich nachgeführt) */
  private count = 0;

  constructor(private g: Game) {
    try { if (new URLSearchParams(location.search).get('rutsche') === '0') this.on = false; } catch { /* kein Browser */ }
  }

  /** Mitte der Rinne (Welt-x): rechts im Hauptschacht neben dem Förderkorb, fällt noch in den Trichter (Rand ±46). */
  get x() { const f = this.g.field; return Math.min(40, Math.round((f.shaftX0 + f.shaftX1) / 2) + 30); }
  /** Oberkante der Rinne: oben am Feld (Schacht). */
  get top() { return 2; }
  /** Unterkante: Rand des Trichters. */
  get bottom() { return this.g.boardTop - 34; }

  /** Krümel wirft einen Brocken in die Rinne (x/y = Hand des Krümels). false = nicht geworfen (aus oder zu viele unterwegs). */
  throw(x: number, y: number, ore: string, crumb = false): boolean {
    const g = this.g;
    if (!this.on || g.headless || this.chunks.length >= MAX_CHUNKS) return false;
    const cx = this.x, dx = cx - x;
    const y1 = Math.max(this.top + 6, Math.min(this.bottom - 14, y - 4));
    this.chunks.push({
      x, y, x0: x, y0: y, x1: cx + (Math.random() - 0.5) * 3, y1,
      t: 0, T: throwTime(dx), h: 14 + Math.min(56, Math.abs(dx) * 0.2 + Math.max(0, y - y1) * 0.3),
      slide: false, vy: 0, ore, spin: Math.random() * 6, crumb,
    });
    return true;
  }

  /** Bröckchen: grabende Krümel werfen ab und zu ein Stück Erz in die Rinne (nur Optik, damit dort immer etwas los ist,
   *  auch wenn tief unten ein Block lange hält). Höchstens CRUMBS_PER_SEC je Sekunde. */
  private crumbT = 0;
  private crumbs(dt: number) {
    const g = this.g, f = g.field;
    let miners = 0;
    for (const k of g.krumel) if (k.mining) miners++;
    if (!miners) { this.crumbT = 0; return; }
    this.crumbT += dt * Math.min(CRUMBS_PER_SEC, 0.6 + miners * 0.06);
    while (this.crumbT >= 1) {
      this.crumbT -= 1;
      // zufälliger grabender Krümel, der nicht im Dunkeln steht
      let k: Krumel | null = null;
      for (let n = 0; n < 6 && !k; n++) {
        const c = g.krumel[Math.floor(Math.random() * g.krumel.length)];
        if (c?.mining && !g.fogAt(c.x, c.y)) k = c;
      }
      if (!k) continue;
      const i = k.target;
      // lieber echtes Erz zeigen als graues Gestein
      let ore: string = i >= 0 && i < f.hp.length ? f.ore(i) : 'stone';
      if (ROCK.test(ore) || !hasAnim('ore', ore)) {
        const r = g.recentOres().filter(o => !ROCK.test(o) && hasAnim('ore', o));
        ore = r.length ? r[Math.floor(Math.random() * r.length)] : PILE_FALLBACK[Math.floor(Math.random() * PILE_FALLBACK.length)];
      }
      if (this.throw(k.x, k.y - 7, ore, true)) k.toss = 0.4;
    }
  }

  update(dt: number) {
    const g = this.g;
    if (g.headless) return;
    const bottom = this.bottom;
    if (this.on) this.crumbs(dt);
    let w = 0;
    for (const c of this.chunks) {
      if (!c.slide) {
        c.t += dt;
        const u = Math.min(1, c.t / c.T);
        c.x = c.x0 + (c.x1 - c.x0) * u;
        c.y = c.y0 + (c.y1 - c.y0) * u - c.h * 4 * u * (1 - u);
        if (u >= 1) { c.slide = true; c.vy = 20; c.x = c.x1; this.puffs.push({ x: c.x, y: c.y, t: 0 }); }
      } else {
        c.vy = Math.min(170, c.vy + 240 * dt);
        c.y += c.vy * dt;
        c.x += (this.x - c.x) * Math.min(1, dt * 6);
        if (c.y >= bottom) { this.gulp = 1; continue; }
      }
      this.chunks[w++] = c;
    }
    this.chunks.length = w;
    let p = 0;
    for (const f of this.puffs) { f.t += dt; if (f.t < 0.35) this.puffs[p++] = f; }
    this.puffs.length = p;
    const cap = Math.max(1, g.st.storeCap);
    const goal = Math.min(1, (g.s.store.n + (g.s.store.bn || 0) + g.dropping) / cap);
    this.fill += (goal - this.fill) * Math.min(1, dt * 5);
    const want = g.s.store.n + (g.s.store.bn || 0) + g.dropping;
    this.count += (want - this.count) * Math.min(1, dt * 6);
    this.gulp = Math.max(0, this.gulp - dt * 5);
  }

  /** Rinne: offene Holzrinne (Rückwand mit Brettern, zwei Seitenleisten), alle 48 px ein Querbalken im Fels.
   *  Von oben am Feld bis in den Trichter, im Nebel nur schwach. Wird nach dem Nebel gezeichnet. */
  /** Leistung: die Rinne ist fest, sie wird einmal in eine Leinwand gemalt (neu nur bei anderer Länge). */
  private cache: HTMLCanvasElement | null = null;
  private cacheKey = '';
  private chuteCanvas(): HTMLCanvasElement {
    const W = CHUTE_W, top = this.top, bottom = this.bottom - 2, key = top + ':' + bottom;
    if (this.cache && this.cacheKey === key) return this.cache;
    const c = this.cache ?? document.createElement('canvas');
    // Ursprung: x - 6 (Querbalken ragen 6 heraus), y = top
    c.width = W + 12; c.height = Math.max(1, bottom - top);
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, c.width, c.height);
    // Runde 49: Holz mit Maserung, Ästen und Beschlägen statt glatter Streifen; ein Muster je CHUTE_TILE px, senkrecht gekachelt
    const tile = paintChuteTile(W);
    for (let ya = Math.floor(top / CHUTE_TILE) * CHUTE_TILE; ya < bottom; ya += CHUTE_TILE) x.drawImage(tile, 0, ya - top);
    // angeschnittener Querbalken am oberen Rand: Überstand weg (dort sitzt schon der Einwurf-Rand)
    const cut = ((top % BEAM_EVERY) + BEAM_EVERY) % BEAM_EVERY;
    if (cut > 0 && cut < 5) { x.clearRect(0, 0, 6, 5 - cut); x.clearRect(W + 6, 0, 6, 5 - cut); }
    this.cache = c; this.cacheKey = key;
    return c;
  }

  /** Runde 31: Steht an dieser Höhe der Rinne noch ein Block (oder Fels)? Dann liegt die Rinne dahinter. */
  covered(y: number): boolean {
    const f = this.g.field;
    if (y < 0 || y >= f.height) return false;
    const i = f.indexAt(this.x, y);
    return i >= 0 && !f.isOpen(i);
  }

  renderChute(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, v = g.view, W = CHUTE_W;
    const x = Math.round(this.x - W / 2), y0 = Math.max(this.top, Math.floor(v.y0) - 4), y1 = Math.min(this.bottom - 2, Math.ceil(v.y1) + 4);
    if (y1 <= y0 || x + W + 6 < v.x0 || x - 6 > v.x1) return;
    const cv = this.chuteCanvas(), top = this.top;
    // je 16er-Abschnitt Deckkraft (im Nebel blass); gleiche Deckkraft hintereinander = ein Bild-Aufruf
    let runA = -1, runFrom = y0;
    const flush = (to: number) => {
      if (runA < 0 || to <= runFrom) return;
      ctx.globalAlpha = runA;
      ctx.drawImage(cv, 0, runFrom - top, cv.width, to - runFrom, x - 6, runFrom, cv.width, to - runFrom);
    };
    for (let ya = Math.floor(y0 / 16) * 16; ya < y1; ya += 16) {
      const al = this.covered(ya + 8) ? 0 : g.fogAt(this.x, ya + 8) ? 0.3 : 1;
      if (al !== runA) { flush(Math.max(ya, y0)); runA = al; runFrom = Math.max(ya, y0); }
    }
    flush(y1);
    ctx.globalAlpha = 1;
    // Einwurf oben: breiter Rand am Schacht
    if (this.top >= y0 - 2 && this.top <= y1) {
      const t = this.top;
      ctx.fillStyle = '#1a0e08'; ctx.fillRect(x - 3, t - 2, W + 6, 5);
      for (let k = 0; k < W + 4; k += 4) for (let r = 0; r < 3; r++) { ctx.fillStyle = WOOD[(r === 0 ? 6 : 5 - r) + (chuteHash(k, r) > 0.6 ? 1 : 0)]; ctx.fillRect(x - 2 + k, t - 1 + r, Math.min(4, W + 4 - k), 1); }
    }
  }

  /** Brocken im Flug und in der Rinne. */
  renderChunks(ctx: CanvasRenderingContext2D) {
    if (!this.chunks.length) return;
    const g = this.g, t = g.time;
    for (const c of this.chunks) {
      if (!g.inView(c.x, c.y, 8) || (c.slide && this.covered(c.y))) continue;
      // in der Rinne etwas kleiner (liegt drin), im Flug ganz
      const sc = (c.crumb ? 0.65 : 1) * (c.slide ? 0.85 : 1);
      drawSprite(ctx, 'ore', hasAnim('ore', c.ore) ? c.ore : 'stone', 0, c.x, c.y, { smooth: true, scale: sc });
      if (c.slide && c.vy > 120) { ctx.fillStyle = 'rgba(255,224,138,0.35)'; ctx.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 7, 2, 4); }
      else if (!c.slide && ((t * 8 + c.spin) | 0) % 6 === 0) { ctx.fillStyle = 'rgba(255,240,200,0.7)'; ctx.fillRect(Math.round(c.x) + 1, Math.round(c.y) - 2, 1, 1); }
    }
  }

  /** Staub, wo ein Brocken in der Rinne landet. */
  renderPuffs(ctx: CanvasRenderingContext2D) {
    for (const f of this.puffs) {
      const k = f.t / 0.35, a = 0.55 * (1 - k), r = 2 + k * 5;
      ctx.fillStyle = `rgba(214,190,150,${a.toFixed(2)})`;
      ctx.fillRect(Math.round(f.x - r), Math.round(f.y - 1 - k * 3), 2, 2);
      ctx.fillRect(Math.round(f.x + r - 2), Math.round(f.y - 1 - k * 3), 2, 2);
      ctx.fillRect(Math.round(f.x - 1), Math.round(f.y - 3 - k * 5), 2, 2);
    }
  }

  /** Gesammelte Kugeln liegen als Haufen im Trichter (über dem Messing-Rand). */
  renderPile(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, t = g.time;
    // echte Anzahl bis PILE_MAX (so sieht man jede neue Kugel), voller Speicher = voller Haufen
    const n = Math.min(PILE_MAX, Math.round(this.count), this.fill > 0.98 ? PILE_MAX : PILE_MAX - 1);
    if (n <= 0) return;
    const rim = g.boardTop - 35;
    const ores = g.recentOres().filter(o => !ROCK.test(o));
    const shake = g.dropping > 0 ? Math.sin(t * 22) * 0.6 : 0;
    const hop = this.gulp > 0 ? -Math.round(this.gulp * 1.5) : 0;
    const slots = pileSlots(n);
    for (let i = 0; i < slots.length; i++) {
      const [ox, r] = slots[i];
      const ore = ores.length ? ores[(i * 7) % ores.length] : PILE_FALLBACK[i % PILE_FALLBACK.length];
      const anim = hasSheet('ball') && hasAnim('ball', ore) ? ore : 'copper';
      drawSprite(ctx, 'ball', anim, t, ox + (r % 2 ? 2.5 : 0) + shake * (r + 1), rim - 1 - r * 3.5 + (r ? hop : 0), { smooth: true, scale: 0.7 });
    }
    // voller Trichter: sanfter Schein über dem Haufen (kein Blinken)
    if (this.fill > 0.98) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ffd25a';
      ctx.globalAlpha = 0.12 + 0.06 * Math.sin(t * 2);
      ctx.fillRect(-26, rim - 14, 52, 12);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Liegt der Punkt auf dem Trichter (oder dem Haufen darin)? */
  hit(wx: number, wy: number): boolean {
    if (!this.on) return false;
    const bt = this.g.boardTop;
    return Math.abs(wx) <= 46 && wy >= bt - 50 && wy <= bt - 4;
  }
}
