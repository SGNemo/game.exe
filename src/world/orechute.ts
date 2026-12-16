// Erz-Rutsche (Runde 21, Wunsch der Person: „der Trichter vom Plinko ist sinnlos, Weg finden, dass das Erz da reingeworfen wird“).
// Nur Optik: Wer einen Block abbaut, wirft das Erz im Bogen in die Holzrinne im Hauptschacht.
// Es rutscht hinunter und fällt in den Trichter über dem Nagelbrett. Dort liegen die gesammelten Kugeln
// sichtbar als Haufen (= Kugel-Speicher). Klick auf den Trichter = einwerfen.
// Spiel-Logik und Zufall (rnd) bleiben unverändert, ohne Grafik (Bot) passiert hier nichts.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import type { Game } from './game';

/** Breite der Rinne in Welt-Pixeln (ein Block ist 16). */
export const CHUTE_W = 8;
/** Höchstens so viele Brocken gleichzeitig unterwegs. */
export const MAX_CHUNKS = 90;
/** Abstand der Messing-Schellen an der Rinne. */
const BRACKET_EVERY = 32;
/** Höchstens so viele Kugeln liegen sichtbar im Trichter. */
export const PILE_MAX = 24;

/** Gestein (keine Erz-Farbe): im Haufen lieber echte Erze zeigen. */
const ROCK = /^(grass|dirt|loam|stone|hardstone|obsidian|magma)\d?$/;
const PILE_FALLBACK = ['copper', 'iron', 'coal', 'gold', 'crystal'];

interface Chunk { x: number; y: number; x0: number; y0: number; x1: number; y1: number; t: number; T: number; h: number; slide: boolean; vy: number; ore: string; spin: number }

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

export class OreChute {
  on = true;
  private chunks: Chunk[] = [];
  /** angezeigte Füllung des Trichters 0..1 (weich nachgeführt) */
  private fill = 0;
  /** kurzer Hüpfer, wenn ein Brocken ankommt */
  private gulp = 0;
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

  /** Krümel wirft einen Brocken in die Rinne. jx/jy: kleiner Versatz (aus dem bisherigen Zufall). false = nicht geworfen. */
  throw(x: number, y: number, ore: string, jx: number, jy: number): boolean {
    const g = this.g;
    if (!this.on || g.headless || this.chunks.length >= MAX_CHUNKS) return false;
    const dx = this.x - x;
    const y1 = Math.max(this.top + 4, Math.min(this.bottom - 12, y - 6));
    this.chunks.push({
      x, y, x0: x + jx * 0.04, y0: y + jy * 0.02, x1: this.x + (Math.random() - 0.5) * 2, y1,
      t: 0, T: throwTime(dx), h: 10 + Math.min(60, Math.abs(dx) * 0.18 + Math.max(0, y - y1) * 0.3),
      slide: false, vy: 0, ore, spin: Math.random() * 6,
    });
    return true;
  }

  update(dt: number) {
    const g = this.g;
    if (g.headless) return;
    const bottom = this.bottom;
    let w = 0;
    for (const c of this.chunks) {
      if (!c.slide) {
        c.t += dt;
        const u = Math.min(1, c.t / c.T);
        c.x = c.x0 + (c.x1 - c.x0) * u;
        c.y = c.y0 + (c.y1 - c.y0) * u - c.h * 4 * u * (1 - u);
        if (u >= 1) { c.slide = true; c.vy = 30; c.x = c.x1; }
      } else {
        c.vy = Math.min(300, c.vy + 420 * dt);
        c.y += c.vy * dt;
        c.x += (this.x - c.x) * Math.min(1, dt * 6);
        if (c.y >= bottom) { this.gulp = 1; continue; }
      }
      this.chunks[w++] = c;
    }
    this.chunks.length = w;
    const cap = Math.max(1, g.st.storeCap);
    const goal = Math.min(1, (g.s.store.n + g.dropping) / cap);
    this.fill += (goal - this.fill) * Math.min(1, dt * 5);
    const want = g.s.store.n + g.dropping;
    this.count += (want - this.count) * Math.min(1, dt * 6);
    this.gulp = Math.max(0, this.gulp - dt * 5);
  }

  /** Rinne: Holz mit Messing-Schellen, von oben am Feld bis in den Trichter. Wird nach dem Nebel gezeichnet. */
  renderChute(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, v = g.view;
    const x = this.x - CHUTE_W / 2, y0 = Math.max(this.top, Math.floor(v.y0) - 4), y1 = Math.min(this.bottom - 2, Math.ceil(v.y1) + 4);
    if (y1 <= y0 || x + CHUTE_W < v.x0 || x > v.x1) return;
    // im Dunkeln (Nebel) nur schwach zu sehen: je 16-px-Stück fragen
    for (let ya = Math.floor(y0 / 16) * 16; ya < y1; ya += 16) {
      const a = Math.max(ya, y0), b = Math.min(ya + 16, y1), h = b - a;
      if (h <= 0) continue;
      ctx.globalAlpha = g.fogAt(this.x, ya + 8) ? 0.35 : 1;
      // Schatten rechts, Rand dunkel, Holz, Rille in der Mitte, Licht links
      ctx.fillStyle = 'rgba(6,3,12,0.45)'; ctx.fillRect(x + CHUTE_W, a, 2, h);
      ctx.fillStyle = '#2a170e'; ctx.fillRect(x, a, CHUTE_W, h);
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(x + 1, a, CHUTE_W - 2, h);
      ctx.fillStyle = '#3e2616'; ctx.fillRect(x + 2, a, CHUTE_W - 4, h);
      ctx.fillStyle = '#b07a46'; ctx.fillRect(x + 1, a, 1, h);
      // Holz-Fuge und Schelle
      if (ya % BRACKET_EVERY === 0 && ya >= y0) {
        ctx.fillStyle = '#6a4416'; ctx.fillRect(x - 1, ya, CHUTE_W + 2, 3);
        ctx.fillStyle = '#d8a84a'; ctx.fillRect(x - 1, ya, CHUTE_W + 2, 1);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 1, ya + 1, 1, 1); ctx.fillRect(x + CHUTE_W, ya + 1, 1, 1);
      } else if (ya + 15 < b) { ctx.fillStyle = '#2a170e'; ctx.fillRect(x + 1, ya + 15, CHUTE_W - 2, 1); }
    }
    ctx.globalAlpha = 1;
    // Einwurf oben: kleiner Kasten am Schacht
    if (this.top >= y0 - 2 && this.top <= y1) {
      const t = this.top;
      ctx.fillStyle = '#2a170e'; ctx.fillRect(x - 4, t - 2, CHUTE_W + 8, 5);
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(x - 3, t - 1, CHUTE_W + 6, 3);
      ctx.fillStyle = '#d8a84a'; ctx.fillRect(x - 4, t - 2, CHUTE_W + 8, 1);
    }
  }

  /** Brocken im Flug und in der Rinne. */
  renderChunks(ctx: CanvasRenderingContext2D) {
    if (!this.chunks.length) return;
    const g = this.g, t = g.time;
    for (const c of this.chunks) {
      if (!g.inView(c.x, c.y, 8)) continue;
      // in der Rinne etwas kleiner (liegt drin), im Flug ganz
      const sc = c.slide ? 0.6 : 0.75;
      drawSprite(ctx, 'ore', c.ore, 0, c.x, c.y, { smooth: true, scale: sc });
      if (c.slide && c.vy > 200) { ctx.fillStyle = 'rgba(255,224,138,0.35)'; ctx.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 7, 2, 4); }
      else if (!c.slide && ((t * 8 + c.spin) | 0) % 6 === 0) { ctx.fillStyle = 'rgba(255,240,200,0.7)'; ctx.fillRect(Math.round(c.x) + 1, Math.round(c.y) - 2, 1, 1); }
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
