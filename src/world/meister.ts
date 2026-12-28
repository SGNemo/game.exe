// Runde 39: Zündschnur, Wünschelrute und Kugel-Glocke im Spiel (Zahlen in data/meister.ts).
// Zeitgeber nehmen den Rest mit (stimmt auch bei groben Schritten im Bot). Bilder nur aus Pixel-Rechtecken,
// warme Farben, kein Weiß, kein Blinken.
import { sfx } from '../sfx';
import { BLOCK } from './field';
import { FUSE_SEC } from '../data/meister';
import type { Game } from './game';

const rnd = Math.random;
/** Flugzeit der geworfenen Stange vom Krümel zum Block. */
const THROW_SEC = 0.5;

interface Charge { cell: number; t: number; fx: number; fy: number; mult: number; r: number; field: object }
interface Rod { x: number; y: number; t: number }

export class Meister {
  private charges: Charge[] = [];
  private rods: Rod[] = [];
  private dynT = 0;
  private rodT = 0;
  private bellT = 0;
  /** Glocke schwingt noch so lange (Sekunden, nur Optik). */
  private swing = 0;

  constructor(private g: Game) {}

  reset() { this.charges = []; this.rods = []; }

  update(dt: number) {
    const g = this.g, f = g.field, m = g.st.meister;
    if (m.dynEvery > 0 && f.appear >= 1) {
      this.dynT += dt;
      if (this.dynT >= m.dynEvery) { this.dynT -= m.dynEvery; for (let n = 0; n < m.dynN; n++) this.place(); }
    }
    for (const c of this.charges) c.t += dt;
    for (const c of this.charges.filter(c => c.t >= THROW_SEC + FUSE_SEC)) this.blast(c);
    this.charges = this.charges.filter(c => c.t < THROW_SEC + FUSE_SEC);

    if (m.rodEvery > 0 && f.appear >= 1) {
      this.rodT += dt;
      if (this.rodT >= m.rodEvery) { this.rodT -= m.rodEvery; this.dowse(); }
    }
    for (const r of this.rods) r.t += dt;
    this.rods = this.rods.filter(r => r.t < 2.2);

    if (m.bellEvery > 0) {
      this.bellT += dt;
      if (this.bellT >= m.bellEvery) { this.bellT -= m.bellEvery; this.ring(); }
    }
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt);
  }

  /** Dynamit an den härtesten freien Block (dort hilft es am meisten, z. B. an einer Wand). */
  private place() {
    const g = this.g, f = g.field, m = g.st.meister;
    let best = -1, hp = -1;
    const pick = (i: number) => {
      if (i < 0 || !f.isMinable(i) || this.charges.some(c => c.cell === i)) return;
      const h = f.hp[f.anchor(i)];
      if (h > hp) { hp = h; best = i; }
    };
    // zuerst die Blöcke, an denen Krümel gerade arbeiten (dort sieht man es, und es hilft an Wänden)
    for (const k of g.krumel) pick(k.target);
    if (best < 0) for (const i of g.exposed()) pick(i);
    if (best < 0) return;
    const [tx, ty] = f.center(best);
    // Wurf vom nächsten Krümel (nur Optik; ohne Krümel fällt die Stange von oben)
    let fx = tx, fy = ty - 40, d = Infinity;
    for (const k of g.krumel) { const e = Math.abs(k.x - tx) + Math.abs(k.y - ty); if (e < d) { d = e; fx = k.x; fy = k.y - 6; } }
    this.charges.push({ cell: best, t: 0, fx, fy, mult: m.dynMult, r: m.dynR, field: f });
    if (!g.headless && g.onScreen(tx, ty) && rnd() < 0.5) g.float(tx, ty - 14, 'Zündschnur!', '#ffb066', 7);
  }

  private blast(c: Charge) {
    const g = this.g, f = g.field;
    if (c.field !== f || f.appear < 1) return; // neue Ebene: Ladung verpufft
    const x0 = f.x(c.cell), y0 = f.y(c.cell), dmg = g.st.dmg * c.mult;
    for (let dy = -c.r; dy <= c.r; dy++) for (let dx = -c.r; dx <= c.r; dx++) {
      if (dx * dx + dy * dy > c.r * c.r + 1) continue;
      g.hit(f.at(x0 + dx, y0 + dy), dmg);
    }
    if (g.headless) return;
    const [cx, cy] = f.center(c.cell);
    g.boom(cx, cy, 14 + c.r * 10, 1.2);
    g.wucht.schlag(cx, cy, '#ffb070');
    g.chips(cx, cy, '#c8a070', 6);
    if (g.onScreen(cx, cy)) { g.shake = Math.max(g.shake, 2); sfx('boom'); }
    if (rnd() < 0.5) g.float(cx, cy - 14, 'KAWUMM!', '#ff9a5a', 8);
  }

  /** Wünschelrute: eine dicke Ader des besten Erzes nahe den Krümeln. */
  private dowse() {
    const g = this.g, m = g.st.meister;
    let n = 0;
    for (let k = 0; k < m.rodN; k++) n += g.blocks.luckyVein(m.rodSize) ? 1 : 0;
    if (!n || g.headless) return;
    // Rute über dem Schwarm (Mitte der Krümel im Feld), schlägt aus
    const ks = g.krumel.filter(k => k.y > 0);
    if (!ks.length) return;
    const k = ks[Math.floor(rnd() * ks.length)];
    this.rods.push({ x: k.x, y: k.y - 14, t: 0 });
    g.float(k.x, k.y - 22, 'Die Rute schlägt aus!', '#ffd166', 8);
    if (g.onScreen(k.x, k.y)) sfx('relic', 1.4);
  }

  /** Kugel-Glocke: ein Schwall Kugeln im Trichter (Wert = Kugel-Schnitt, nie teurer). */
  private ring() {
    const g = this.g, n = g.st.meister.bellBalls, v = Math.max(1, g.px.avgBall);
    g.rainBalls(n, v * n);
    this.swing = 2.4;
    if (g.headless) return;
    const [bx, by] = this.bellPos();
    g.float(bx, by - 12, `Bimm! +${n} Kugeln`, '#ffd166', 8);
    if (g.onScreen(bx, by)) sfx('milestone', 1.2);
  }

  private bellPos(): [number, number] { return [-30, this.g.boardTop - 58]; }

  /** Ladungen, Ruten und die Glocke (Welt-Koordinaten). */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    for (const c of this.charges) {
      if (c.field !== f) continue;
      const [tx, ty] = f.center(c.cell);
      let x = tx, y = ty + BLOCK / 2 - 4;
      if (c.t < THROW_SEC) {
        // Bogen vom Krümel zum Block
        const q = c.t / THROW_SEC;
        x = c.fx + (tx - c.fx) * q;
        y = c.fy + (y - c.fy) * q - Math.sin(q * Math.PI) * 16;
      }
      x = Math.round(x); y = Math.round(y);
      // Stange: dunkler Rand, rot, helles Band
      ctx.fillStyle = '#2a1420'; ctx.fillRect(x - 2, y - 7, 5, 9);
      ctx.fillStyle = '#c43c3c'; ctx.fillRect(x - 1, y - 6, 3, 7);
      ctx.fillStyle = '#e8c890'; ctx.fillRect(x - 1, y - 3, 3, 1);
      // Lunte wird kürzer, Funke an der Spitze
      const left = c.t < THROW_SEC ? 1 : Math.max(0, 1 - (c.t - THROW_SEC) / FUSE_SEC);
      const len = Math.max(1, Math.round(5 * left));
      ctx.fillStyle = '#6a5040';
      for (let k = 0; k < len; k++) ctx.fillRect(x + (k >> 1), y - 8 - k, 1, 1);
      if (c.t >= THROW_SEC) {
        const sx = x + ((len - 1) >> 1), sy = y - 8 - (len - 1);
        const p = Math.floor(t * 12) % 3;
        ctx.fillStyle = '#ffb040'; ctx.fillRect(sx - 1 + (p === 0 ? 0 : 1), sy - 1, 2, 2);
        ctx.fillStyle = '#ff7a30'; ctx.fillRect(sx + (p === 2 ? -1 : 1), sy - 2 + (p & 1), 1, 1);
        g.ambience.lights.push([sx, sy, 14]);
      }
    }
    for (const r of this.rods) {
      // Y-Rute aus Holz, die Spitze schlägt nach unten aus
      const dip = Math.round(Math.sin(Math.min(1, r.t / 0.6) * Math.PI * 3) * 2 + Math.min(1, r.t / 0.6) * 3);
      const x = Math.round(r.x), y = Math.round(r.y);
      ctx.fillStyle = '#2a1810';
      ctx.fillRect(x - 5, y - 4, 3, 3); ctx.fillRect(x + 3, y - 4, 3, 3); ctx.fillRect(x - 2, y - 2, 5, 3); ctx.fillRect(x - 1, y, 3, 4 + dip);
      ctx.fillStyle = '#b08050';
      ctx.fillRect(x - 4, y - 3, 1, 1); ctx.fillRect(x + 4, y - 3, 1, 1); ctx.fillRect(x - 1, y - 1, 3, 1); ctx.fillRect(x, y, 1, 3 + dip);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x, y + 3 + dip, 1, 1);
    }
    if (g.st.meister.bellEvery > 0) this.renderBell(ctx);
  }

  private renderBell(ctx: CanvasRenderingContext2D) {
    const g = this.g, [bx, by] = this.bellPos();
    if (!g.onScreen(bx, by)) return;
    // Galgen aus Holz, Glocke schwingt nach dem Läuten aus
    const x = Math.round(bx), y = Math.round(by);
    ctx.fillStyle = '#2a1810'; ctx.fillRect(x - 1, y - 6, 3, 60); ctx.fillRect(x - 3, y + 51, 7, 3); ctx.fillRect(x - 1, y - 7, 10, 3);
    ctx.fillStyle = '#7a5434'; ctx.fillRect(x, y - 5, 1, 58); ctx.fillRect(x - 2, y + 52, 5, 1); ctx.fillRect(x, y - 6, 8, 1);
    const a = this.swing > 0 ? Math.sin(g.time * 9) * this.swing / 2.4 : 0;
    const off = Math.round(a * 2);
    const cx = x + 7 + off, cy = y - 3;
    ctx.fillStyle = '#2a1420';
    ctx.fillRect(cx - 3, cy, 7, 7); ctx.fillRect(cx - 4, cy + 5, 9, 3);
    ctx.fillStyle = '#d8a040'; ctx.fillRect(cx - 2, cy + 1, 5, 5); ctx.fillRect(cx - 3, cy + 5, 7, 2);
    ctx.fillStyle = '#ffd88a'; ctx.fillRect(cx - 1, cy + 2, 1, 3);
    ctx.fillStyle = '#8a5a20'; ctx.fillRect(cx + Math.round(a * -2), cy + 7, 1, 1);
  }
}
