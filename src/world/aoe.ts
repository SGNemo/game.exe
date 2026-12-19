// Flächen-Schaden im Feld: Beben-Biss, Bröckel-Kette und Sternschnuppen.
// Treffer laufen über eine Warteschlange (kleine Verzögerung), damit Ketten als Welle sichtbar sind
// und sich nie rekursiv aufschaukeln.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { sfx } from '../sfx';
import { BLOCK } from './field';
import { glow } from './glow';
import type { Game } from './game';

const rnd = Math.random;
const MAX_QUEUE = 600;

interface Pending { i: number; dmg: number; t: number; gen: number }
interface Wave { x: number; y: number; r: number; life: number; max: number; color: string }
interface Meteor { x: number; y: number; tx: number; ty: number; t: number; dur: number; cell: number }

export class Aoe {
  private queue: Pending[] = [];
  private waves: Wave[] = [];
  private meteors: Meteor[] = [];
  private meteorT = 0;
  /** Ketten-Generation des gerade verarbeiteten Treffers (Bröckeln läuft höchstens 2 Runden weiter) */
  private gen = 0;

  constructor(private g: Game) {}

  /** Nach jedem Biss eines Krümels: vielleicht bebt der Boden. */
  onBite(cell: number, dmg: number) {
    const a = this.g.st.aoe;
    if (a.quakeChance <= 0 || rnd() >= a.quakeChance) return;
    const f = this.g.field, x0 = f.x(cell), y0 = f.y(cell), r = a.quakeR;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (!dx && !dy) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j >= 0 && f.isAlive(j)) this.push(j, dmg * 0.6, 0.04 * (Math.abs(dx) + Math.abs(dy)));
    }
    const [cx, cy] = f.center(cell);
    this.wave(cx, cy, (r + 0.6) * BLOCK, '255,220,160');
    this.g.shake = Math.max(this.g.shake, 1.5);
    if (rnd() < 0.3) this.g.float(cx, cy - 10, 'BEBEN!', '#ffd9a0', 6);
  }

  /** Ein Block ist zerbrochen: Nachbarn bröckeln vielleicht mit. */
  onBreak(cell: number) {
    const a = this.g.st.aoe;
    if (a.crumble <= 0 || this.queue.length > MAX_QUEUE || this.gen >= 2) return;
    const f = this.g.field;
    for (const c of f.cellsOf(cell)) for (const j of f.neighbors(c)) {
      if (!f.isAlive(j) || rnd() >= a.crumble) continue;
      // höchstens so viel wie 15 Bisse: sonst bricht die Kette auch Blöcke, die viel zu hart sind (Balancing Runde 3)
      this.push(j, Math.min(f.maxHp[f.anchor(j)] * 0.35, this.g.st.dmg * 15), 0.08 + rnd() * 0.08, this.gen + 1);
    }
  }

  private push(i: number, dmg: number, t: number, gen = 0) {
    if (this.queue.length < MAX_QUEUE) this.queue.push({ i, dmg, t, gen });
  }

  private wave(x: number, y: number, r: number, color: string) {
    if (this.waves.length < 40) this.waves.push({ x, y, r, life: 0.35, max: 0.35, color });
  }

  update(dt: number) {
    const g = this.g, f = g.field, a = g.st.aoe;
    // Warteschlange abarbeiten
    if (this.queue.length) {
      for (const p of this.queue) p.t -= dt;
      const ready = this.queue.filter(p => p.t <= 0);
      this.queue = this.queue.filter(p => p.t > 0);
      for (const p of ready) {
        if (!f.isAlive(p.i)) continue;
        const [x, y] = f.center(p.i);
        if (rnd() < 0.4) g.chips(x, y, '#c8b0a0', 2);
        this.gen = p.gen;
        g.hit(p.i, p.dmg);
        this.gen = 0;
      }
    }
    // Sternschnuppen
    if (a.meteorEvery > 0 && f.appear >= 1) {
      this.meteorT += dt;
      if (this.meteorT >= a.meteorEvery) { this.meteorT = 0; this.launch(); }
    }
    for (const m of this.meteors) {
      m.t += dt;
      if (m.t >= m.dur) this.impact(m);
    }
    this.meteors = this.meteors.filter(m => m.t < m.dur);
    for (const w of this.waves) w.life -= dt;
    this.waves = this.waves.filter(w => w.life > 0);
  }

  /** Sternschnuppe: fliegt schräg vom Himmel auf einen freiliegenden Block. */
  private launch() {
    const g = this.g, f = g.field;
    const ex = g.exposed();
    if (!ex.length) return;
    const cell = ex[Math.floor(rnd() * ex.length)];
    const [tx, ty] = f.center(cell);
    const side = rnd() < 0.5 ? -1 : 1;
    this.meteors.push({ x: tx + side * 260, y: -320, tx, ty, t: 0, dur: 1.1, cell });
  }

  private impact(m: Meteor) {
    const g = this.g, f = g.field, r = g.st.aoe.meteorR;
    const x0 = f.x(m.cell), y0 = f.y(m.cell);
    const dmg = g.st.dps * 4;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + 1) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j >= 0 && f.isAlive(j)) this.push(j, dmg, 0.03 * (Math.abs(dx) + Math.abs(dy)));
    }
    g.boom(m.tx, m.ty, 20 + r * 10, 1.4);
    g.sparkle(m.tx, m.ty, 18);
    this.wave(m.tx, m.ty, (r + 1) * BLOCK, '180,220,255');
    this.wave(m.tx, m.ty, (r + 2) * BLOCK, '255,200,255');
    g.float(m.tx, m.ty - 14, 'STERNSCHNUPPE!', '#b6f0ff', 9);
    g.shake = Math.max(g.shake, 5);
    if (g.onScreen(m.tx, m.ty)) sfx('boom');
  }

  /** Wellen und fliegende Sternschnuppen (Welt-Koordinaten). */
  render(ctx: CanvasRenderingContext2D) {
    for (const w of this.waves) {
      const q = 1 - w.life / w.max;
      if (hasSheet('fx_shockwave') && hasAnim('fx_shockwave', 'wave')) {
        drawSprite(ctx, 'fx_shockwave', 'wave', 0, w.x, w.y, { frame: Math.floor(q * 5), scale: (w.r * 2) / 48, alpha: 1 - q * 0.5 });
        continue;
      }
      ctx.strokeStyle = `rgba(${w.color},${0.7 * (1 - q)})`;
      ctx.lineWidth = 2 - q;
      ctx.beginPath(); ctx.arc(w.x, w.y, 3 + q * w.r, 0, Math.PI * 2); ctx.stroke();
    }
    if (!this.meteors.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.meteors) {
      const q = m.t / m.dur, e = q * q;
      const x = m.x + (m.tx - m.x) * e, y = m.y + (m.ty - m.y) * e;
      const dx = (m.tx - m.x) / 40, dy = (m.ty - m.y) / 40;
      for (let k = 0; k < 12; k++) {
        const a = (1 - k / 12) * 0.8;
        // Runde 27: Kopf warm statt reinweiß, Schweif leiser (keine „Flashbangs“)
        ctx.fillStyle = k < 2 ? `rgba(255,232,210,${a * 0.75})` : `rgba(${k % 2 ? '160,200,245' : '235,160,225'},${a * 0.7})`;
        const s = Math.max(1, 4 - k * 0.3);
        ctx.fillRect(x - dx * k * 0.5 - s / 2, y - dy * k * 0.5 - s / 2, s, s);
      }
      glow(ctx, x, y, 13, '190,210,250', 0.4);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
