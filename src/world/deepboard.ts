// Runde 9: Tiefbrett, das zweite Plinko-Brett (Endgame, Kern-Upgrade „Tiefbrett“).
// Es hängt unter dem ersten Brett. Das schwache Mittel-Fach oben wird zur Falltür: Kugeln, die dort landen,
// zahlen nicht ×0,3, sondern fallen hier herein. Eigener Charakter: wenige große Glocken-Nägel (jeder Treffer
// klingt einen Ton und macht die Kugel etwas wertvoller) und unten Preis-Fächer statt reiner Multiplikatoren:
// Münze für den Glücksautomaten, Rubbellos und in der Mitte das Glocken-Fach, das den Glockenschlag lädt
// (Goldregen: viele Kugeln oben ins erste Brett).
// Balancing: Fächer klein (×1,5–×3), Kugeln laufen durch den gleichen Plinko-Deckel (capPlinko),
// Münzen und Lose mit Pause, Goldregen nur alle 25–40 Glocken-Treffer.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { chimeBalls, chimeNeed } from '../data/progress';
import { BELL_MAX, BELL_MULT, COIN_CHANCE, COIN_EVERY, DEEP_BINS, meister, TICKET_CHANCE, TICKET_EVERY, type DeepBinKind } from '../data/endgame';
import { MAX_TOKENS } from '../data/plinko';
import { noteMoment } from '../data/recap';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { FC } from './fc';
import type { Game } from './game';
import { BIN_H } from './layout';
import type { Ball } from './plinko';

const GAP = 46;           // Abstand zwischen erstem Brett und Tiefbrett (Falltür-Schacht)
const ROWS = 5, DX = 34, DY = 24, BELL_R = 5.5, DBIN_H = 30;
const MAX_DEEP = 120;
/** Pentatonik für die Glocken (Tonhöhe je Spalte). */
const NOTES = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
const BIN_COL: Record<DeepBinKind, string> = { mult: '#ffd25a', coin: '#ffe066', ticket: '#7dff9a', bell: '#ff9ad8' };
const rnd = Math.random;

interface Bell { x: number; y: number; lit: number; col: number }

export class DeepBoard {
  left = 0; right = 0; top = 0; binTop = 0; bottom = 0; binW = 0;
  private bells: Bell[] = [];
  private rows: Bell[][] = [];
  balls: Ball[] = [];
  private flash: number[] = DEEP_BINS.map(() => 0);
  charge = 0;
  private coinT = 0;
  private ticketT = 0;
  private bellSfxT = 0;
  /** Falltür-Klappen im ersten Brett: wie weit offen (0..1) je Fach */
  private trapOpen: Record<number, number> = {};

  constructor(private g: Game) {}

  /** Ist das Tiefbrett gebaut? */
  get on(): boolean { return (this.g.s.kern?.ups?.k_board2 || 0) > 0; }
  /** Breite der Falltür im ersten Brett (Anzahl Fächer, ungerade). */
  trapWidth(): number { return 1 + 2 * Math.min(2, this.g.s.kern?.ups?.k_trap || 0); }
  /** Fällt Fach k des ersten Bretts ins Tiefbrett? */
  isTrap(k: number): boolean {
    if (!this.on) return false;
    const c = (this.g.binCount - 1) / 2, h = (this.trapWidth() - 1) / 2;
    return Math.abs(k - c) <= h;
  }

  /** Lage unter dem ersten Brett (nach game.layout). */
  layout() {
    const g = this.g;
    const bw = g.boardRight - g.boardLeft;
    const w = Math.max(200, Math.min(320, Math.round(bw * 0.5)));
    this.left = -w / 2; this.right = w / 2;
    this.top = g.binTop + BIN_H + GAP;
    this.bells = []; this.rows = [];
    const inner = w - 30;
    for (let r = 0; r < ROWS; r++) {
      const n = Math.floor(inner / DX) + 1 - (r % 2);
      const x0 = -((n - 1) * DX) / 2;
      const row: Bell[] = [];
      for (let c = 0; c < n; c++) { const b = { x: x0 + c * DX, y: this.top + 14 + r * DY, lit: 0, col: c + (r % 2) }; row.push(b); this.bells.push(b); }
      this.rows.push(row);
    }
    this.binTop = this.top + 14 + ROWS * DY + 2;
    this.binW = w / DEEP_BINS.length;
    this.bottom = this.binTop + DBIN_H;
  }

  /** Kugel fällt durch die Falltür (aus game.land). */
  take(b: Ball) {
    const g = this.g;
    g.ring(b.x, g.binTop + BIN_H - 2, '#ff9ad8', 10);
    const fall = Math.floor((b.x - g.boardLeft) / g.binW);
    this.trapOpen[fall] = 1;
    if (this.balls.length >= MAX_DEEP) {
      const o = this.balls[Math.floor(rnd() * this.balls.length)];
      o.v0 = (o.v0 ?? o.value) + (b.v0 ?? b.value);
      o.value += b.value;
      return;
    }
    const x = Math.max(this.left + 8, Math.min(this.right - 8, b.x));
    this.balls.push({ ...b, x, y: g.binTop + BIN_H + 2, px: x, py: g.binTop + BIN_H + 2, vx: b.vx * 0.2, vy: 80, hits: 0, bumps: 0 });
  }

  update(dt: number) {
    if (!this.on) { this.balls = []; return; }
    this.coinT += dt; this.ticketT += dt; this.bellSfxT -= dt;
    for (const k in this.trapOpen) { this.trapOpen[k] = Math.max(0, this.trapOpen[k] - dt * 3); if (this.trapOpen[k] <= 0) delete this.trapOpen[k]; }
    for (const b of this.bells) if (b.lit > 0) b.lit = Math.max(0, b.lit - dt * 3);
    for (let i = 0; i < this.flash.length; i++) this.flash[i] = Math.max(0, this.flash[i] - dt * 3);
    if (!this.balls.length) return;
    const n = Math.max(1, Math.ceil(dt * 30 - 1e-9));
    for (let i = 0; i < n; i++) this.step(dt / n);
  }

  private step(dt: number) {
    const out: Ball[] = [];
    const pegTop = this.top + 14;
    for (const b of this.balls) {
      b.px = b.x; b.py = b.y;
      b.vy = Math.min(b.vy + 380 * dt, 420);
      b.vx = Math.max(-180, Math.min(180, b.vx));
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < this.left + b.r) { b.x = this.left + b.r; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > this.right - b.r) { b.x = this.right - b.r; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y > pegTop - 10 && b.y < this.binTop) {
        const r0 = Math.round((b.y - pegTop) / DY);
        for (let r = r0 - 1; r <= r0 + 1; r++) {
          const row = this.rows[r];
          if (!row) continue;
          for (const p of row) {
            const dx = b.x - p.x, dy = b.y - p.y, min = BELL_R + b.r, d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
            b.x = p.x + nx * min; b.y = p.y + ny * min;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              const e = 1.4 + rnd() * 0.2;
              b.vx -= e * vn * nx; b.vy -= e * vn * ny;
              b.vx += (rnd() - 0.5) * 50 + (Math.abs(nx) < 0.15 ? (rnd() < 0.5 ? -35 : 35) : 0);
              this.ring(b, p);
            }
          }
        }
      }
      if (b.y >= this.binTop) { this.land(b); continue; }
      out.push(b);
    }
    this.balls = out;
  }

  /** Glocken-Treffer: Ton, Leuchten, etwas mehr Wert. */
  private ring(b: Ball, p: Bell) {
    p.lit = 1;
    if (b.bumps < BELL_MAX) { b.bumps++; b.value *= BELL_MULT; }
    meister(this.g.s).deep.bells++;
    if (this.bellSfxT <= 0 && this.g.inView(p.x, p.y, 20)) { this.bellSfxT = 0.06; sfx('bell', NOTES[p.col % NOTES.length]); }
  }

  private land(b: Ball) {
    const g = this.g, s = g.s, m = meister(s);
    const k = Math.max(0, Math.min(DEEP_BINS.length - 1, Math.floor((b.x - this.left) / this.binW)));
    const bin = DEEP_BINS[k];
    this.flash[k] = 1;
    m.deep.balls++;
    const fever = g.px.fever > 0 ? g.px.feverMult : 1;
    const gain = g.capPlinko(b, b.value * bin.m * g.st.binMult * fever);
    const x = this.left + (k + 0.5) * this.binW, y = this.binTop;
    g.addOre(gain, b.x, y - 2, !!b.bonus);
    if (g.inView(x, y, 40)) { g.ring(b.x, y - 2, BIN_COL[bin.kind], 12); g.floatNum(b.x, y - 8, gain, FC.ore, 9); }
    switch (bin.kind) {
      case 'coin':
        if (this.coinT >= COIN_EVERY && rnd() < COIN_CHANCE && s.gamble.tokens < MAX_TOKENS && g.px.slotOn()) {
          this.coinT = 0;
          s.gamble.tokens++;
          g.float(x, y - 16, '+1 Münze', '#ffe066', 8);
          sfx('coin');
        }
        break;
      case 'ticket':
        if (this.ticketT >= TICKET_EVERY && rnd() < TICKET_CHANCE && g.luck.ticketsOn()) {
          this.ticketT = 0;
          g.luck.addTicket(1, x, y - 6);
        }
        break;
      case 'bell': {
        this.charge++;
        const need = chimeNeed(s.kern.ups.k_bell || 0);
        if (this.charge >= need) this.chime();
        break;
      }
    }
  }

  /** Glockenschlag: Goldregen ins erste Brett. */
  private chime() {
    const g = this.g, s = g.s, m = meister(s);
    this.charge = 0;
    m.deep.chimes++;
    const n = chimeBalls(s.kern.ups.k_bell || 0);
    const v = Math.max(1, g.px.avgBall) * 2;
    g.addToDrop(n, v);
    g.banner = { text: 'GLOCKENSCHLAG!', sub: `Goldregen: ${n} Kugeln fallen ins Nagelbrett`, life: 2.8, color: '#ff9ad8' };
    if (m.deep.chimes === 1) noteMoment(s, 'chime', 'Erster Glockenschlag', 25, '#ff9ad8');
    sfx('chime');
    const x = 0, y = this.binTop;
    g.confetti(x, y, 50);
    g.ring(x, y, '#ff9ad8', 40);
    g.shake = Math.max(g.shake, 4);
  }

  /** Lichtpunkte für die Dunkelheit. */
  lights(): [number, number, number, number][] {
    if (!this.on) return [];
    const out: [number, number, number, number][] = [[0, (this.top + this.bottom) / 2, Math.max(100, (this.right - this.left) * 0.6), 0.55]];
    for (let k = 0; k < DEEP_BINS.length; k++) out.push([this.left + (k + 0.5) * this.binW, this.binTop + DBIN_H / 2, this.binW, 0.4 + 0.5 * this.flash[k]]);
    for (const b of this.balls) out.push([b.x, b.y, 12, 0.6]);
    return out;
  }

  // ---------------- Zeichnen ----------------
  /** Falltür-Fächer im ersten Brett: Klappe statt Multiplikator (nach den Fächern gezeichnet). */
  renderTraps(ctx: CanvasRenderingContext2D, t: number) {
    if (!this.on) return;
    const g = this.g;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < g.binCount; k++) {
      if (!this.isTrap(k)) continue;
      const x0 = g.boardLeft + k * g.binW, cx = x0 + g.binW / 2, top = g.binTop;
      if (!g.inView(cx, top, 30)) continue;
      const open = this.trapOpen[k] || 0;
      ctx.fillStyle = '#140c22';
      ctx.fillRect(x0 + 2, top + 1, g.binW - 4, 14);
      if (hasAnim('board2_bins', 'trapdoor')) drawSprite(ctx, 'board2_bins', 'trapdoor', t, cx, top + BIN_H - 9, { frame: open > 0.3 ? 1 : 0 });
      else {
        ctx.fillStyle = open > 0.3 ? '#05020a' : '#6a3fa8';
        ctx.fillRect(x0 + 3, top + BIN_H - 5, g.binW - 6, 3);
      }
      ctx.font = '6px Silkscreen, monospace';
      ctx.fillStyle = `rgba(255,154,216,${0.7 + 0.3 * Math.sin(t * 4 + k)})`;
      ctx.fillText('↓', cx, top + 7 + Math.round(Math.sin(t * 5) * 1.5));
      ctx.fillText('TIEF', cx, top + 15);
    }
  }

  render(ctx: CanvasRenderingContext2D, t: number) {
    if (!this.on) return;
    const g = this.g;
    if (g.view.y1 < this.top - 60 || g.view.y0 > this.bottom + 20) return;
    const L = this.left, R = this.right, T = this.top, B = this.bottom;
    // Schacht von der Falltür hinunter
    const tw = this.trapWidth() * g.binW;
    ctx.fillStyle = 'rgba(10,5,18,0.9)';
    ctx.fillRect(-tw / 2, g.binTop + BIN_H, tw, T - g.binTop - BIN_H);
    ctx.fillStyle = '#4a2f78';
    ctx.fillRect(-tw / 2 - 2, g.binTop + BIN_H, 2, T - g.binTop - BIN_H);
    ctx.fillRect(tw / 2, g.binTop + BIN_H, 2, T - g.binTop - BIN_H);
    // Rückwand und Rahmen (Kern-Farben: dunkelrot, magenta, gold)
    ctx.fillStyle = 'rgba(30,8,24,0.88)';
    ctx.fillRect(L - 4, T - 4, R - L + 8, B - T + 8);
    if (hasSheet('plinko2_frame')) this.frameSprites(ctx, t, L, R, T, B);
    else {
      ctx.fillStyle = '#5a1a3a';
      ctx.fillRect(L - 10, T - 10, R - L + 20, 6); ctx.fillRect(L - 10, B + 4, R - L + 20, 6);
      ctx.fillRect(L - 10, T - 10, 6, B - T + 20); ctx.fillRect(R + 4, T - 10, 6, B - T + 20);
      ctx.fillStyle = '#ffd25a';
      for (const [x, y] of [[L - 10, T - 10], [R + 4, T - 10], [L - 10, B + 4], [R + 4, B + 4]]) ctx.fillRect(x, y, 6, 6);
    }
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 1.3);
    ctx.fillStyle = '#ff5ad8';
    ctx.fillRect(L - 4, T - 4, R - L + 8, 1);
    ctx.globalAlpha = 1;
    // Name und Glockenschlag-Anzeige
    const need = chimeNeed(g.s.kern.ups.k_bell || 0);
    ctx.font = '7px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // unter dem Rahmen: Name und Ladebalken für den Glockenschlag
    const ly = B + 22, bwid = Math.min(120, R - L - 40);
    ctx.fillStyle = '#ff9ad8';
    ctx.fillText(`TIEFBRETT · GLOCKENSCHLAG ${this.charge}/${need}`, 0, ly);
    ctx.fillStyle = '#2b1d45';
    ctx.fillRect(-bwid / 2, ly + 6, bwid, 3);
    ctx.fillStyle = '#ff9ad8';
    ctx.fillRect(-bwid / 2, ly + 6, Math.round(bwid * Math.min(1, this.charge / need)), 3);
    // Glocken
    for (const p of this.bells) {
      if (!g.inView(p.x, p.y, 10)) continue;
      const lit = p.lit > 0.3;
      // Glocke schwingt nach einem Treffer kurz hin und her
      const sw = Math.round(Math.sin(t * 24) * p.lit * 1.5);
      if (hasAnim('peg', 'bell')) drawSprite(ctx, 'peg', lit && hasAnim('peg', 'bell_lit') ? 'bell_lit' : 'bell', t, p.x + sw, p.y, { scale: 2 });
      else {
        ctx.fillStyle = lit ? '#fff2b0' : '#d8a040';
        ctx.fillRect(p.x - 3 + sw, p.y - 3, 6, 5);
        ctx.fillRect(p.x - 2 + sw, p.y - 4, 4, 1);
        ctx.fillStyle = '#7a4a18';
        ctx.fillRect(p.x - 1 + sw, p.y + 2, 2, 2);
      }
      if (p.lit > 0.2) {
        // Klang: zwei kleine Pixel-Bögen links und rechts, die nach außen wandern
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = p.lit * 0.8;
        ctx.fillStyle = '#ffe9a0';
        const d = 7 + Math.round((1 - p.lit) * 6), X = Math.round(p.x), Y = Math.round(p.y);
        ctx.fillRect(X - d, Y - 2, 1, 4); ctx.fillRect(X + d, Y - 2, 1, 4);
        ctx.fillRect(X - d - 2, Y - 3, 1, 6); ctx.fillRect(X + d + 2, Y - 3, 1, 6);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // Preis-Fächer
    const bw = this.binW, top = this.binTop;
    for (let k = 0; k < DEEP_BINS.length; k++) {
      const bin = DEEP_BINS[k], x0 = L + k * bw, cx = x0 + bw / 2, a = this.flash[k];
      ctx.fillStyle = bin.kind === 'bell' ? '#3a1434' : '#1e0c1e';
      ctx.fillRect(x0 + 1, top, bw - 2, DBIN_H);
      ctx.fillStyle = BIN_COL[bin.kind];
      ctx.globalAlpha = 0.6 + 0.4 * a;
      ctx.fillRect(x0 + 2, top + DBIN_H - 2, bw - 4, 2);
      if (a > 0) { ctx.globalAlpha = 0.35 * a; ctx.fillRect(x0 + 1, top - 30 * a, bw - 2, DBIN_H + 30 * a); }
      ctx.globalAlpha = 1;
      const up = Math.round(3 * a);
      if (hasAnim('board2_bins', bin.kind)) drawSprite(ctx, 'board2_bins', bin.kind, t, cx, top + 10 - up);
      else this.binIcon(ctx, bin.kind, cx, top + 10 - up, t);
      ctx.font = '7px Silkscreen, monospace';
      ctx.fillStyle = a > 0.5 ? '#ffffff' : BIN_COL[bin.kind];
      ctx.fillText('×' + fmt(bin.m), cx, top + 22);
    }
    // Trennwände (eine mehr als Fächer)
    for (let k = 0; k <= DEEP_BINS.length; k++) {
      const x = L + k * bw, lit = Math.max(this.flash[k] || 0, this.flash[k - 1] || 0) > 0.45;
      if (hasSheet('plinko2_post')) drawSprite(ctx, 'plinko2_post', lit ? 'lit' : 'normal', t, x, top + DBIN_H - 17);
      else { ctx.fillStyle = '#5a1a3a'; ctx.fillRect(Math.round(x), top - 4, 1, DBIN_H + 4); }
    }
    // Kugeln
    for (const b of this.balls) {
      if (!g.inView(b.x, b.y, 16)) continue;
      const d = g.px.ballDraw(b, t);
      drawSprite(ctx, 'ball', d.anim, t, b.x, b.y, { smooth: true, scale: d.scale, tint: d.tint });
    }
    if (hasSheet('plinko2_funnel')) drawSprite(ctx, 'plinko2_funnel', this.balls.length ? 'lit' : 'idle', t, 0, T - 6);
  }

  private binIcon(ctx: CanvasRenderingContext2D, kind: DeepBinKind, x: number, y: number, t: number) {
    x = Math.round(x); y = Math.round(y);
    switch (kind) {
      case 'mult': drawSprite(ctx, 'ore', 'gold', t, x, y); break;
      case 'coin': drawSprite(ctx, 'ore', 'coin', t, x, y); break;
      case 'ticket': ctx.fillStyle = '#7dff9a'; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillStyle = '#1e0c1e'; ctx.fillRect(x - 2, y - 1, 4, 2); break;
      case 'bell':
        ctx.fillStyle = '#ff9ad8';
        ctx.fillRect(x - 3, y - 3, 6, 5); ctx.fillRect(x - 4, y + 2, 8, 1); ctx.fillRect(x - 1, y - 4, 2, 1);
        ctx.fillStyle = '#ffe066'; ctx.fillRect(x - 1, y + 3, 2, 1);
        break;
    }
  }

  /** Rahmen aus plinko2_frame (16x16-Teile wie plinko_frame), ungebacken: das Tiefbrett ist klein. */
  private frameSprites(ctx: CanvasRenderingContext2D, t: number, L: number, R: number, T: number, B: number) {
    const X0 = L - 12, Y0 = T - 12, X1 = R + 12, Y1 = B + 12;
    const put = (a: string, x: number, y: number) => drawSprite(ctx, 'plinko2_frame', a, t, x + 8, y + 8);
    for (let x = X0 + 16; x < X1 - 16; x += 16) { put('top', Math.min(x, X1 - 32), Y0); put('bottom', Math.min(x, X1 - 32), Y1 - 16); }
    for (let y = Y0 + 16; y < Y1 - 16; y += 16) { put('left', X0, Math.min(y, Y1 - 32)); put('right', X1 - 16, Math.min(y, Y1 - 32)); }
    put('tl', X0, Y0); put('tr', X1 - 16, Y0); put('bl', X0, Y1 - 16); put('br', X1 - 16, Y1 - 16);
  }
}
