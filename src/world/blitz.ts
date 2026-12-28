/**
 * Runde 56 (Wunsch der Person: „Blitze würde ich gerne sehen“, nur Optik): kurze Treffer-Blitze und Funken, die Licht werfen.
 * - Treffer: kleiner Pixel-Stern an der Aufschlagstelle.
 * - Bruch: der Block leuchtet einmal hell auf und verglüht.
 * - Großer Treffer (Krit, Riesenbrocken): größerer Stern, der den Gang kurz erhellt.
 * - Funken: nur Metall und harter Stein, jeder mit kleinem Lichtkreis (das Relief daneben blitzt mit auf).
 * Klein, nie das ganze Bild, hellster Ton warmes Creme, jeder Blitz geht nur einmal an und klingt aus (kein Blinken).
 * Mengen sind gedeckelt, damit spät mit vielen Krümeln kein Gewitter entsteht. Effekte „Wenig“ = aus.
 */
import { BLOCK } from './field';
import { FX } from './fx';
import { glow } from './glow';
import { Topf } from './wucht';
import type { Game } from './game';

export const TREFFER_SEC = 0.12, BRUCH_SEC = 0.2, GROSS_SEC = 0.26, FUNKE_SEC = 0.28;
export const TREFFER_JE_SEK = 7, BRUCH_JE_SEK = 5, GROSS_JE_SEK = 1.5, FUNKEN_JE_SEK = 10;
const CREME = '#fff2c8', WARM = '#ffd890', GLUT = '#ff9a50';
const FUNKEN_MAT = new Set(['metal', 'glass']);
const DAUER = { treffer: TREFFER_SEC, bruch: BRUCH_SEC, gross: GROSS_SEC };

type Art = keyof typeof DAUER;
interface Blitz { art: Art; x: number; y: number; t: number }
interface Funke { x: number; y: number; vx: number; vy: number; t: number }

/** Helligkeit 0..1 über die Lebenszeit u: sofort da, ein einziges Ausklingen in vier Stufen. */
export function klingAus(u: number): number { return u >= 1 ? 0 : Math.ceil((1 - Math.max(0, u)) ** 1.6 * 4) / 4; }
/** Schlagen aus diesem Material Funken? Hartstein ja, weicher Stein und Erde nicht. */
export const funkt = (mat: string, ore?: string) => FUNKEN_MAT.has(mat) || ore === 'hardstone';

export class Blitze {
  private list: Blitz[] = [];
  private funken: Funke[] = [];
  private toepfe = { treffer: new Topf(TREFFER_JE_SEK, 2), bruch: new Topf(BRUCH_JE_SEK, 2), gross: new Topf(GROSS_JE_SEK, 1) };
  private fTopf = new Topf(FUNKEN_JE_SEK, 6);
  constructor(private g: Game) {}

  private darf(x: number, y: number) { const g = this.g; return !g.headless && FX.level !== 'low' && g.onScreen(x, y) && !g.fogAt(x, y); }

  neu(art: Art, x: number, y: number) {
    if (!this.darf(x, y) || !this.toepfe[art].take()) return;
    this.list.push({ art, x: Math.round(x), y: Math.round(y), t: 0 });
  }
  spruehen(x: number, y: number, n: number) {
    if (!this.darf(x, y)) return;
    for (let k = 0; k < n && this.fTopf.take(); k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 60 + Math.random() * 70;
      this.funken.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0 });
    }
  }
  leeren() { this.list.length = this.funken.length = 0; }

  update(dt: number) {
    if (this.g.headless) return;
    for (const k of ['treffer', 'bruch', 'gross'] as const) this.toepfe[k].step(dt);
    this.fTopf.step(dt);
    for (const b of this.list) b.t += dt;
    for (const f of this.funken) { f.t += dt; f.vy += 260 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    if (this.list.length) this.list = this.list.filter(b => b.t < DAUER[b.art]);
    if (this.funken.length) this.funken = this.funken.filter(f => f.t < FUNKE_SEC);
  }

  /** Löcher in der Dunkelheit: x, y, Radius, Stärke. */
  lights(): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const b of this.list) out.push([b.x, b.y, b.art === 'gross' ? 110 : b.art === 'bruch' ? 46 : 22, (b.art === 'gross' ? 0.9 : 0.75) * klingAus(b.t / DAUER[b.art])]);
    for (const f of this.funken) out.push([f.x, f.y, 13, 0.6 * (1 - f.t / FUNKE_SEC)]);
    return out;
  }

  render(ctx: CanvasRenderingContext2D) {
    for (const b of this.list) {
      const k = klingAus(b.t / DAUER[b.art]);
      // warmer Schein, der den Stein ringsum wirklich heller macht (die Löcher in der Dunkelheit allein sind neben Fackeln kaum zu sehen)
      ctx.globalAlpha = 1;
      glow(ctx, b.x, b.y, b.art === 'gross' ? 64 : b.art === 'bruch' ? 26 : 13, '255,196,120', (b.art === 'gross' ? 0.6 : 0.4) * k);
      ctx.globalAlpha = k * (b.art === 'bruch' ? 0.85 : 0.95);
      ctx.fillStyle = k > 0.6 ? CREME : WARM;
      if (b.art === 'bruch') {
        // heller Rand in Block-Form, der nach innen zusammenfällt; innen nur ein Hauch, damit keine glatte Fläche entsteht
        const r = Math.max(2, Math.round(BLOCK / 2 * (0.4 + 0.6 * k))), l = r * 2 - 4;
        ctx.fillRect(b.x - r + 2, b.y - r, l, 1); ctx.fillRect(b.x - r + 2, b.y + r - 1, l, 1);
        ctx.fillRect(b.x - r, b.y - r + 2, 1, l); ctx.fillRect(b.x + r - 1, b.y - r + 2, 1, l);
        for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) ctx.fillRect(b.x + u * (r - 1) - (u > 0 ? 1 : 0), b.y + v * (r - 1) - (v > 0 ? 1 : 0), 1, 1);
        ctx.globalAlpha *= 0.3;
        ctx.fillRect(b.x - r + 1, b.y - r + 1, r * 2 - 2, r * 2 - 2);
      } else {
        const arm = Math.max(1, Math.round((b.art === 'gross' ? 11 : 4) * k)), d = b.art === 'gross' ? Math.round(5 * k) : 1;
        ctx.fillRect(b.x - arm, b.y, arm * 2 + 1, 1);
        ctx.fillRect(b.x, b.y - arm, 1, arm * 2 + 1);
        for (let s = 1; s <= d; s++) for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) ctx.fillRect(b.x + u * s, b.y + v * s, 1, 1);
        if (b.art === 'gross') ctx.fillRect(b.x - 2, b.y - 2, 5, 5);
      }
    }
    for (const f of this.funken) {
      const u = f.t / FUNKE_SEC;
      ctx.globalAlpha = 1 - u * 0.5;
      ctx.fillStyle = u < 0.35 ? CREME : u < 0.7 ? WARM : GLUT;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}
