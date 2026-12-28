// Runde 39: Zielfach am Nagelbrett (game.px.ziel). Zahlen in data/zielfach.ts.
// Klick auf ein Fach wählt das Ziel. Kugeln dort zählen mehr, Treffer füllen die Leiste, voll = Volltreffer (Bonus-Erz).
// Optik ruhig (Wunsch der Person: gemütlich, keine Blitze): warmer Schein, kleiner Pixel-Pfeil, Leiste am Fach-Boden.

import { ZIEL_MAX, zielBin, zielBurstOre, zielHit, zielMult, zielNeed } from '../data/zielfach';
import { sfx } from '../sfx';
import type { Game } from './game';
import { BIN_H } from './layout';
import type { Ball } from './plinko';

export const ZIEL_COL = '#ffc86a';
const ZIEL_DIM = 'rgba(20,12,36,0.85)';

export class Zielfach {
  /** Treffer-Schein (klingt ab, nur Optik). */
  private hitT = 0;
  /** Volltreffer-Schein (nur Optik). */
  private fullT = 0;
  /** Münzen, die nach einem Volltreffer aus dem Fach hüpfen (nur Optik). */
  private coins: { x: number; y: number; vx: number; vy: number; t: number }[] = [];

  constructor(private g: Game) {}

  get level() { return Math.min(ZIEL_MAX, this.g.s.upgrades.zielfach || 0); }
  /** Aktuelles Zielfach (oder -1 ohne Upgrade). */
  bin(): number { return this.level > 0 ? zielBin(this.g.s.ziel?.bin ?? -1, this.g.binCount) : -1; }

  /** Wert-Faktor einer Kugel, die in `bin` landet. */
  mult(bin: number): number { return bin === this.bin() ? zielMult(this.level) : 1; }

  /** Nach der Landung im Zielfach: Leiste füllen, ggf. Volltreffer auszahlen. */
  onLand(b: Ball, bin: number) {
    if (bin !== this.bin() || b.kind === 'mini') return;
    const g = this.g, z = (g.s.ziel ??= { bin: -1, n: 0 });
    // Runde 52: eine schwere Kugel füllt die Leiste wie so viele Kugeln, wie sie trägt
    let full = 0;
    for (let k = Math.max(1, Math.round(b.wt ?? 1)); k > 0; k--) { const r = zielHit(z.n, this.level); z.n = r.n; if (r.full) full++; }
    this.hitT = 1;
    if (!full) return;
    const ore = zielBurstOre(this.level, g.px.avgBall, g.binMult(bin)) * full;
    g.addOre(ore, b.x, g.binTop - 2, true);
    this.fullT = 1;
    if (g.headless) return;
    const x = this.binX(bin);
    g.float(x, g.binTop - 16, 'Volltreffer!', ZIEL_COL, 8);
    g.floatNum(x, g.binTop - 8, ore, ZIEL_COL, 8, '+');
    g.ring(x, g.binTop - 2, ZIEL_COL, 10);
    sfx('win', 0.9);
    for (let k = 0; k < 5; k++) this.coins.push({ x, y: g.binTop + 4, vx: (k - 2) * 14, vy: -70 - 12 * (k % 2), t: 0 });
  }

  private binX(k: number) { const g = this.g; return g.boardLeft + (k + 0.5) * g.binW; }

  /** Klick in Welt-Koordinaten auf ein Fach: wählt es als Ziel. */
  click(wx: number, wy: number): boolean {
    const g = this.g;
    if (this.level <= 0) return false;
    if (wy < g.binTop - 4 || wy > g.binTop + BIN_H + 2) return false;
    if (wx < g.boardLeft || wx > g.boardLeft + g.binCount * g.binW) return false;
    const k = Math.min(g.binCount - 1, Math.max(0, Math.floor((wx - g.boardLeft) / g.binW)));
    const z = (g.s.ziel ??= { bin: -1, n: 0 });
    if (k === this.bin()) { g.float(this.binX(k), g.binTop - 12, `Ziel ×${fmtX(zielMult(this.level))}`, ZIEL_COL, 7); return true; }
    z.bin = k;
    z.n = Math.floor(z.n / 2); // Wechseln kostet die halbe Leiste: kleine Entscheidung, keine Strafe
    this.hitT = 1;
    g.float(this.binX(k), g.binTop - 12, 'neues Ziel', ZIEL_COL, 7);
    sfx('tab', 1.2);
    return true;
  }

  update(dt: number) {
    this.hitT = Math.max(0, this.hitT - dt * 1.6);
    this.fullT = Math.max(0, this.fullT - dt * 0.7);
    for (const c of this.coins) { c.t += dt; c.vy += 260 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    this.coins = this.coins.filter(c => c.t < 0.9);
  }

  render(ctx: CanvasRenderingContext2D, t: number) {
    const k = this.bin();
    if (k < 0) return;
    const g = this.g, x = this.binX(k), y = g.binTop, w = Math.round(g.binW - 4), x0 = Math.round(x - w / 2);
    // warmer Schein im Fach, atmet langsam; Treffer und Volltreffer heben ihn kurz an (kein Weiß, kein Blitz)
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.55, 0.17 + 0.05 * Math.sin(t * 1.2) + 0.12 * this.hitT + 0.22 * this.fullT);
    ctx.fillStyle = ZIEL_COL;
    ctx.fillRect(x0, y + 2, w, BIN_H - 4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // feiner goldener Rahmen ums Fach (ruhig, nur halb deckend)
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ZIEL_COL;
    ctx.fillRect(x0, y + 1, w, 1); ctx.fillRect(x0, y + BIN_H - 1, w, 1);
    ctx.fillRect(x0, y + 1, 1, BIN_H - 1); ctx.fillRect(x0 + w - 1, y + 1, 1, BIN_H - 1);
    ctx.globalAlpha = 1;
    // kleiner Pixel-Pfeil über dem Fach (wippt ruhig)
    const ay = Math.round(y - 13 + Math.sin(t * 2) * 1), ax = Math.round(x);
    ctx.fillStyle = ZIEL_DIM;
    ctx.fillRect(ax - 3, ay - 1, 7, 1); ctx.fillRect(ax - 3, ay, 1, 1); ctx.fillRect(ax + 3, ay, 1, 1);
    ctx.fillRect(ax - 2, ay + 1, 1, 1); ctx.fillRect(ax + 2, ay + 1, 1, 1); ctx.fillRect(ax - 1, ay + 2, 1, 1); ctx.fillRect(ax + 1, ay + 2, 1, 1); ctx.fillRect(ax, ay + 3, 1, 1);
    ctx.fillStyle = ZIEL_COL;
    ctx.fillRect(ax - 2, ay, 5, 1); ctx.fillRect(ax - 1, ay + 1, 3, 1); ctx.fillRect(ax, ay + 2, 1, 1);
    // Treffer-Leiste am Fach-Boden
    const need = zielNeed(this.level), n = this.g.s.ziel?.n ?? 0, by = y + BIN_H - 3;
    ctx.fillStyle = ZIEL_DIM; ctx.fillRect(x0, by, w, 2);
    ctx.fillStyle = ZIEL_COL; ctx.fillRect(x0, by, Math.round(w * Math.min(1, n / need)), 2);
    // hüpfende Münzen nach dem Volltreffer
    for (const c of this.coins) {
      ctx.globalAlpha = Math.max(0, 1 - c.t / 0.9);
      ctx.fillStyle = '#6a4a10'; ctx.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 1, 3, 3);
      ctx.fillStyle = ZIEL_COL; ctx.fillRect(Math.round(c.x), Math.round(c.y) - 1, 1, 2);
    }
    ctx.globalAlpha = 1;
  }

  lights(out: [number, number, number, number][]) {
    const k = this.bin();
    if (k < 0) return;
    out.push([this.binX(k), this.g.binTop + 6, 20 + 10 * this.fullT, 0.35 + 0.4 * Math.max(this.hitT * 0.5, this.fullT)]);
  }

  /** Text für Infos: aktuelles Ziel mit Leiste. */
  info(): string { return this.level > 0 ? `Zielfach: ${this.g.s.ziel?.n ?? 0}/${zielNeed(this.level)} Treffer bis zum Volltreffer` : ''; }
}

const fmtX = (v: number) => (Math.round(v * 100) / 100).toString().replace('.', ',');

