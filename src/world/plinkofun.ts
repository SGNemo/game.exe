// Plinko-Spaß (Runde 10): Sternen-Nägel, Blitz-Nägel, Schatz- und Kometen-Kugeln, Fächer-Überraschungen
// (Goldfach, ?-Fach, Glücks-Ballon, Kugelschauer) und Serien. Zahlen in data/plinkofun.ts.
// Hängt an PlinkoExtras (game.px.fun); alles hier ist selten und gedeckelt.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { oreTxt } from '../coins';
import { noteMoment } from '../data/recap';
import {
  BALLOON_DUR, BALLOON_PACK, BALLOON_R, BIN_EVENTS, binEventEvery, BLITZ_CHARGE, BLITZ_MULT, blitzTargets, EVENT_ORE_SECS,
  GLUT_MULT, GOLD_DUR, GOLD_MULT, KOMET_GLUT, KOMET_HITS, KOMET_STEP, MYSTERY_DUR, rollBinEvent, rollTreasure, SCHAUER_N,
  SCHAUER_VALUE, STAR_LIT, STAR_MULT, starGap, STREAK_COIN, STREAK_MIN, STREAK_PAUSE, streakSecs, TREASURE_ORE_BALLS,
  type BinEventKind, type Treasure,
} from '../data/plinkofun';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from './game';
import { BIN_H } from './layout';
import { drawPixelArc, pixelDisc, pixelFrame } from './marks';
import { drawPixelLine } from './pixelfx';
import type { Ball, Peg, PlinkoExtras } from './plinko';

const rnd = Math.random;
const ZAP_ALPHA = 0.55;
const STAR_COL = '#fff3a0', BLITZ_COL = '#8fd8ff', GOLD_COL = '#ffd25a', GLUT_COL = '#ff6a2a', BALLOON_COLS = ['#ff6b8a', '#7dc8ff', '#ffe066', '#9dff8a', '#d08aff'];
/** Sprite je Ballon-Farbe (Sheet 'balloon', gleiche Reihenfolge wie BALLOON_COLS). */
const BALLOON_SPRITE = ['rot', 'blau', 'gelb', 'gruen', 'lila'];

interface StarState { gap: number; lit: number }
interface BinEvent { kind: BinEventKind; t: number; max: number; bin: number; x: number; y: number; col: string }
interface Zap { pts: [number, number][]; t: number }

export class PlinkoFun {
  private stars = new WeakMap<Peg, StarState>();
  private charge = new WeakMap<Peg, number>();
  private zaps: Zap[] = [];
  /** Fach, in dem zuletzt ein Komet eingeschlagen ist (glüht nach). */
  glut = { bin: -1, t: 0 };
  ev: BinEvent | null = null;
  private evT = 60;
  private streakBin = -1;
  private streakN = 0;
  private streakPause = 0;

  constructor(private g: Game, private px: PlinkoExtras) {}

  private get ps() { return this.g.st.plinko; }
  reset() { this.glut = { bin: -1, t: 0 }; this.ev = null; this.evT = 60; this.streakBin = -1; this.streakN = 0; this.zaps = []; }

  // ---------------- Sterne ----------------
  private star(p: Peg): StarState {
    let st = this.stars.get(p);
    if (!st) {
      const [a, b] = starGap(this.g.s.upgrades.sternpeg || 0);
      st = { gap: a * 0.3 + rnd() * (b - a), lit: 0 };
      this.stars.set(p, st);
    }
    return st;
  }
  starLit(p: Peg) { return p.type === 7 && this.star(p).lit > 0; }

  // ---------------- Nägel ----------------
  /** Treffer auf einen Sternen- (7) oder Blitz-Nagel (8). */
  pegHit(b: Ball, p: Peg) {
    const g = this.g;
    if (p.type === 7) {
      const st = this.star(p);
      if (st.lit <= 0 || b.star || b.kind === 'mini') return;
      b.star = true;
      b.value *= 1 + (STAR_MULT - 1) / (b.wt ?? 1); // Runde 52: der Stern kommt nach Zeit, eine schwere Kugel bekommt so viel dazu wie eine einzelne
      st.lit = 0;
      const [a, c] = starGap(g.s.upgrades.sternpeg || 0);
      st.gap = a + rnd() * (c - a);
      g.s.gamble.stars = (g.s.gamble.stars || 0) + 1;
      g.float(p.x, p.y - 10, `STERNTREFFER ×${STAR_MULT}!`, STAR_COL, 10);
      g.sparkle(p.x, p.y, 14);
      g.ring(p.x, p.y, STAR_COL, 22);
      g.flash(p.x, p.y, '#fff8d0', 18);
      g.shake = Math.max(g.shake, 2);
      sfx('epic', 1.3);
      if ((g.s.gamble.stars || 0) === 1) noteMoment(g.s, 'stern', 'Erster Sterntreffer', 12, STAR_COL);
    } else if (p.type === 8) {
      const n = (this.charge.get(p) || 0) + (b.wt ?? 1); // Runde 52: schwere Kugel lädt wie mehrere
      if (n < BLITZ_CHARGE) { this.charge.set(p, n); return; }
      this.charge.set(p, 0);
      // Blitz springt auf die nächsten Kugeln (die treffende zuerst), jede nur einmal
      const targets = g.balls.filter(o => !o.zap && o.kind !== 'mini')
        .sort((u, v) => (u === b ? -1 : v === b ? 1 : Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y)))
        .slice(0, blitzTargets(this.ps.blitzLvl));
      const pts: [number, number][] = [[p.x, p.y]];
      for (const o of targets) { o.zap = true; o.value *= 1 + (BLITZ_MULT - 1) / (o.wt ?? 1); pts.push([o.x, o.y]); g.sparkle(o.x, o.y, 4); }
      if (g.headless) return;
      this.zaps.push({ pts, t: 0.45 });
      g.ring(p.x, p.y, BLITZ_COL, 16);
      g.float(p.x, p.y - 8, targets.length > 1 ? `BLITZ ×${fmt(BLITZ_MULT)} auf ${targets.length}` : `BLITZ ×${fmt(BLITZ_MULT)}`, BLITZ_COL, 8);
      sfx('bumper', 1.8);
    }
  }
  /** Jeder Nagel-Treffer einer Kometen-Kugel: heißer und weiter nach unten. */
  kometHit(b: Ball, p: Peg) {
    if ((b.kHits || 0) < KOMET_HITS) { b.kHits = (b.kHits || 0) + 1; b.value *= KOMET_STEP; }
    b.vy = Math.max(b.vy, 90);
    p.lit = 1.6;
    this.g.chips(p.x, p.y, GLUT_COL, 2);
  }

  // ---------------- Fächer ----------------
  /** Zusatz-Faktor eines Fachs (Goldfach, Glut-Fach). `base` = normaler Fach-Wert ohne heiße Fächer. */
  binAdjust(k: number, m: number, base: number, hot: boolean): number {
    if (this.ev?.kind === 'gold' && this.ev.bin === k) m = Math.max(m, base) * GOLD_MULT;
    if (!hot && this.glut.t > 0 && this.glut.bin === k) m = Math.max(m, base) * GLUT_MULT;
    return m;
  }

  /** Kugel landet (nach dem normalen Fach-Gewinn). Gibt einen Wert-Faktor zurück. */
  onLand(b: Ball, bin: number): number {
    const g = this.g, x = b.x, y = g.binTop;
    if (b.kind === 'komet') {
      this.glut = { bin, t: KOMET_GLUT };
      g.boom(x, y, 10, 0.5);
      g.ring(x, y - 2, GLUT_COL, 18);
      if (b.kHits) g.float(x, y - 22, `KOMET ×${fmt(Math.pow(KOMET_STEP, b.kHits))}`, GLUT_COL, 8);
      sfx('bumper', 0.6);
    }
    if (b.kind === 'schatz') {
      const t = rollTreasure();
      const label = this.payTreasure(t, x, y - 10, TREASURE_ORE_BALLS * Math.max(1, this.px.avgBall) * g.st.binMult * (b.wt ?? 1)); // Runde 52: schwere Kugel = mehr Schatz
      g.s.gamble.treasures = (g.s.gamble.treasures || 0) + 1;
      g.float(x, y - 24, 'SCHATZ: ' + label, GOLD_COL, 8);
      g.confetti(x, y - 4, 16);
      sfx('coin', 1.1);
    }
    const ev = this.ev;
    if (ev?.kind === 'gold' && ev.bin === bin) g.float(x, y - 16, 'GOLD!', GOLD_COL, 7);
    if (ev?.kind === 'mystery' && ev.bin === bin && b.kind !== 'mini') {
      const a = this.payTreasure(rollTreasure(), x, y - 10), c = this.payTreasure(rollTreasure(), x, y - 10);
      this.ev = null;
      g.banner = { text: '?-FACH GEKNACKT!', sub: `${a} · ${c}`, life: 2.6, color: '#c08aff' };
      g.confetti(x, y - 6, 30);
      sfx('win', 1.2);
    }
    if (b.kind !== 'mini' && this.px.slotOn()) this.streak(bin, x, y);
    return 1;
  }

  private streak(bin: number, x: number, y: number) {
    const g = this.g, gs = g.s.gamble;
    if (bin === this.streakBin) this.streakN++;
    else { this.streakBin = bin; this.streakN = 1; return; }
    const n = this.streakN;
    if (n < STREAK_MIN) return;
    gs.streakBest = Math.max(gs.streakBest || 0, n);
    if (this.streakPause > 0) return;
    this.streakPause = STREAK_PAUSE;
    const v = this.px.oreFor(streakSecs(n), 1);
    g.addOre(v, x, y - 8, true);
    let sub = `+${oreTxt(v)}`;
    if (n >= STREAK_COIN && this.px.addCoin(x, y)) sub += ' · +1 Münze';
    g.float(x, y - 30, `SERIE ×${n}! ${sub}`, '#7dffd0', 9);
    g.ring(x, y - 2, '#7dffd0', 14 + 2 * n);
    sfx('win', 1 + 0.08 * n);
  }

  /** Zahlt einen Schatz aus. `ore` = Erz-Menge für einen Erz-Schatz (sonst Sekunden Einkommen). */
  payTreasure(t: Treasure, x: number, y: number, ore?: number): string {
    const g = this.g;
    if (t.kind === 'coin') {
      if (this.px.addCoin(x, y)) return '+1 Münze';
      t = { kind: 'ore', secs: EVENT_ORE_SECS };
    }
    if (t.kind === 'ore') {
      const v = ore ?? this.px.oreFor(t.secs, 1);
      g.addOre(v, x, y, true);
      return `+${oreTxt(v)}`;
    }
    return this.px.pay(t, 1, [x, y]);
  }

  // ---------------- Überraschungen ----------------
  private pickBin(): number {
    const g = this.g;
    for (let i = 0; i < 30; i++) {
      const k = Math.floor(rnd() * g.binCount);
      if (!g.deep.isTrap(k) && !this.px.isHot(k) && k !== this.px.jackBin()) return k;
    }
    return Math.floor(g.binCount / 2);
  }
  startEvent(kind: BinEventKind = rollBinEvent()) {
    const g = this.g;
    const name = BIN_EVENTS.find(e => e.kind === kind)!.name;
    const bin = this.pickBin(), bx = this.px.binX(bin);
    if (kind === 'schauer') {
      g.addToDrop(SCHAUER_N, Math.max(1, this.px.avgBall) * SCHAUER_VALUE);
      g.ring(0, g.boardTop - 24, '#6fe0ff', 30);
      g.banner = { text: 'KUGELSCHAUER!', sub: `${SCHAUER_N} Extra-Kugeln fallen ins Brett`, life: 2.4, color: '#6fe0ff' };
      sfx('coin', 0.9);
      return;
    }
    const max = kind === 'gold' ? GOLD_DUR : kind === 'mystery' ? MYSTERY_DUR : BALLOON_DUR;
    this.ev = {
      kind, t: max, max, bin,
      x: kind === 'balloon' ? g.boardLeft + 20 + rnd() * (g.boardRight - g.boardLeft - 40) : bx,
      y: kind === 'balloon' ? g.binTop - 6 : g.binTop,
      col: BALLOON_COLS[Math.floor(rnd() * BALLOON_COLS.length)],
    };
    const sub = kind === 'gold' ? `Ein Fach zahlt ${GOLD_MULT}-fach (${GOLD_DUR} s)` : kind === 'mystery' ? 'Die erste Kugel darin öffnet eine Überraschung' : 'Triff den Ballon mit einer Kugel!';
    g.banner = { text: name.toUpperCase() + '!', sub, life: 2.4, color: kind === 'gold' ? GOLD_COL : kind === 'mystery' ? '#c08aff' : this.ev.col };
    g.ring(this.ev.x, this.ev.y, kind === 'gold' ? GOLD_COL : '#c08aff', 18);
    sfx('tick', 1.8);
  }

  private popBalloon(ev: BinEvent) {
    const g = this.g, s = g.s;
    const a = this.payTreasure(rollTreasure(), ev.x, ev.y), b = this.payTreasure(rollTreasure(), ev.x, ev.y);
    let sub = `${a} · ${b}`;
    if (rnd() < BALLOON_PACK) { s.packs += 1; g.emitPack(); sub += ' · +1 Booster-Pack!'; }
    s.gamble.balloons = (s.gamble.balloons || 0) + 1;
    if (s.gamble.balloons === 1) noteMoment(s, 'ballon', 'Erster Glücks-Ballon', 12, ev.col);
    g.banner = { text: 'BALLON GEPLATZT!', sub, life: 2.8, color: ev.col };
    g.confetti(ev.x, ev.y, 40);
    g.ring(ev.x, ev.y, ev.col, 20);
    g.shake = Math.max(g.shake, 3);
    sfx('epic', 1.1);
    this.ev = null;
  }

  update(dt: number) {
    const g = this.g, p = this.ps;
    // Sterne gehen auf und unter
    if (p.starPegs > 0) for (const peg of g.pegs) {
      if (peg.type !== 7) continue;
      const st = this.star(peg);
      if (st.lit > 0) {
        st.lit -= dt;
        if (st.lit <= 0) { const [a, b] = starGap(g.s.upgrades.sternpeg || 0); st.gap = a + rnd() * (b - a); st.lit = 0; }
      } else if ((st.gap -= dt) <= 0) {
        st.lit = STAR_LIT;
        g.sparkle(peg.x, peg.y, 6);
        if (!g.headless) sfx('tick', 2.2);
      }
    }
    if (this.glut.t > 0) this.glut.t = Math.max(0, this.glut.t - dt);
    this.streakPause = Math.max(0, this.streakPause - dt);
    for (const z of this.zaps) z.t -= dt;
    if (this.zaps.length) this.zaps = this.zaps.filter(z => z.t > 0);
    // Fächer-Überraschungen
    const ev = this.ev;
    if (ev) {
      ev.t -= dt;
      if (ev.kind === 'balloon') {
        // Ballon steigt langsam durchs Brett und schaukelt
        ev.y -= dt * (g.binTop - g.boardTop) / BALLOON_DUR;
        ev.x += Math.sin(ev.t * 1.3) * 14 * dt;
        ev.x = Math.max(g.boardLeft + BALLOON_R + 2, Math.min(g.boardRight - BALLOON_R - 2, ev.x));
        const hit = g.balls.find(b => Math.hypot(b.x - ev.x, b.y - ev.y) < BALLOON_R + b.r);
        if (hit) { this.popBalloon(ev); return; }
        if (ev.t <= 0 || ev.y < g.boardTop - 4) { g.float(ev.x, ev.y - 8, 'Ballon entwischt ...', '#8a86a0', 6); this.ev = null; }
      } else if (ev.t <= 0) this.ev = null;
    } else if (p.binEvent > 0) {
      this.evT -= dt;
      if (this.evT <= 0) {
        this.evT = binEventEvery(p.binEvent) * (0.7 + rnd() * 0.6);
        this.startEvent();
      }
    }
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    // Sterne: Glanz und Zacken, wenn sie leuchten; Blitz-Nägel zeigen ihre Ladung
    if (this.ps.starPegs > 0 || this.ps.blitzPegs > 0) for (const p of g.pegs) {
      if (p.type === 7) {
        const lit = this.star(p).lit > 0;
        if (hasSheet('sparkle')) {
          // Runde 11 Grafik: leuchtender Stern funkelt, verbrauchter Stern bleibt ruhig (Sprite 'peg/star')
          if (lit) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 8);
            ctx.fillStyle = STAR_COL;
            pixelDisc(ctx, p.x, p.y, 5); // Runde 53 (Stil): Pixel-Scheibe statt glatter Kreis
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            drawSprite(ctx, 'sparkle', 'twinkle', t + p.x * 0.1, p.x, p.y);
          }
          continue;
        }
        ctx.fillStyle = lit ? STAR_COL : '#c8b45a';
        const r = lit ? 4 + Math.sin(t * 12) : 3;
        ctx.globalAlpha = lit ? 1 : 0.75;
        ctx.fillRect(Math.round(p.x - r), Math.round(p.y), Math.round(2 * r) + 1, 1);
        ctx.fillRect(Math.round(p.x), Math.round(p.y - r), 1, Math.round(2 * r) + 1);
        if (lit) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 8);
          pixelDisc(ctx, p.x, p.y, 4);
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalAlpha = 1;
      } else if (p.type === 8) {
        const c = (this.charge.get(p) || 0) / BLITZ_CHARGE;
        // Runde 53 (Stil): Lade-Bogen aus Pixeln
        ctx.fillStyle = BLITZ_COL;
        ctx.globalAlpha = 0.35 + 0.65 * c;
        drawPixelArc(ctx, p.x, p.y, 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, c));
        ctx.globalAlpha = 1;
      }
    }
    // Blitze: Zickzack-Linien vom Nagel zu den Kugeln
    if (this.zaps.length) {
      // Runde 53 (Stil): Zickzack aus Pixel-Linien; Knicke fest je Blitz (vorher je Bild neu = Flackern)
      ctx.fillStyle = BLITZ_COL;
      for (const z of this.zaps) {
        ctx.globalAlpha = Math.min(ZAP_ALPHA, z.t * 2);
        for (let i = 1; i < z.pts.length; i++) {
          const [ax, ay] = z.pts[i - 1], [bx, by] = z.pts[i];
          // Runde 29: mehr kleine Knicke je Länge, damit lange Blitze nicht als gerade Linie quer übers Brett laufen
          const n = Math.max(4, Math.round(Math.hypot(bx - ax, by - ay) / 10));
          let px = ax, py = ay;
          for (let k = 1; k <= n; k++) {
            const h = Math.sin((ax * 12.9898 + by * 78.233 + k * 37.719 + i * 11.13) * 43758.5453);
            const j = (h - Math.floor(h)) - 0.5, j2 = ((h * 7.31) - Math.floor(h * 7.31)) - 0.5;
            const qx = ax + (bx - ax) * k / n + (k < n ? j * 6 : 0), qy = ay + (by - ay) * k / n + (k < n ? j2 * 6 : 0);
            drawPixelLine(ctx, px, py, qx, qy, 0, 1);
            px = qx; py = qy;
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    // Glut-Fach nach einem Kometen
    if (this.glut.t > 0 && this.glut.bin < g.binCount) {
      const x = this.px.binX(this.glut.bin), a = Math.min(1, this.glut.t / 2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,90,30,${(0.25 + 0.15 * Math.sin(t * 7)) * a})`;
      ctx.fillRect(x - g.binW / 2 + 1, g.binTop, g.binW - 2, BIN_H);
      ctx.globalCompositeOperation = 'source-over';
    }
    const ev = this.ev;
    if (!ev) return;
    const fade = Math.min(1, ev.t / 1.5);
    if (ev.kind === 'gold' || ev.kind === 'mystery') {
      const x = ev.x, y = g.binTop, w = g.binW - 3;
      const col = ev.kind === 'gold' ? GOLD_COL : '#c08aff';
      ctx.globalAlpha = fade;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, y + BIN_H, 0, y - 22);
      gr.addColorStop(0, ev.kind === 'gold' ? 'rgba(255,210,90,0.55)' : 'rgba(192,138,255,0.5)');
      gr.addColorStop(1, 'rgba(255,210,90,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - w / 2, y - 22, w, BIN_H + 22);
      ctx.globalCompositeOperation = 'source-over';
      // Runde 53 (Stil): Pixel-Rahmen, ruhig statt Blinken
      ctx.fillStyle = col;
      pixelFrame(ctx, Math.round(x - w / 2), y, w, BIN_H);
      const by = Math.round(y - 12 + Math.sin(t * 4) * 1.5);
      if (hasAnim('bin_bonus', ev.kind)) {
        // Runde 11 Grafik: Münzstapel über dem Goldfach, Geschenk über dem ?-Fach
        drawSprite(ctx, 'bin_bonus', ev.kind, t, Math.round(x), by - 4);
        if (ev.kind === 'gold') {
          ctx.font = '8px Silkscreen, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = col;
          ctx.fillText(`×${GOLD_MULT}`, Math.round(x), by + 8);
        }
      } else {
        ctx.font = '8px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = col;
        ctx.fillText(ev.kind === 'gold' ? `×${GOLD_MULT}` : '?', Math.round(x), by);
      }
      ctx.globalAlpha = 1;
    } else if (ev.kind === 'balloon') {
      const x = Math.round(ev.x), y = Math.round(ev.y), r = BALLOON_R;
      ctx.globalAlpha = fade;
      const bn = BALLOON_SPRITE[BALLOON_COLS.indexOf(ev.col)];
      if (bn && hasAnim('balloon', bn)) {
        drawSprite(ctx, 'balloon', bn, t, x, y);
        ctx.globalAlpha = 1;
        return;
      }
      // Schnur
      ctx.fillStyle = '#d8d0f0';
      for (let k = 0; k < 8; k++) ctx.fillRect(x + Math.round(Math.sin(t * 3 + k * 0.7) * 1), y + r + k, 1, 1);
      // Ballon (Pixel-Kreis) mit Glanzpunkt
      ctx.fillStyle = ev.col;
      ctx.beginPath();
      ctx.ellipse(x, y, r - 1, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 1, y + r - 1, 3, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(x - 3, y - 4, 2, 2);
      ctx.font = '6px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2a1a44';
      ctx.fillText('?', x, y + 1);
      ctx.globalAlpha = 1;
    }
  }

  lights(out: [number, number, number, number][]) {
    const g = this.g;
    for (const p of g.pegs) if (p.type === 7 && this.star(p).lit > 0) out.push([p.x, p.y, 26, 0.9]);
    if (this.glut.t > 0) out.push([this.px.binX(this.glut.bin), g.binTop, 34, 0.7]);
    const ev = this.ev;
    if (ev?.kind === 'gold') out.push([ev.x, g.binTop, 40, 0.9]);
    if (ev?.kind === 'balloon') out.push([ev.x, ev.y, 24, 0.6]);
  }
}
