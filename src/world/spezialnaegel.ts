// Runde 16 „Feste & Klang“: Ketten-, Dreh- und Glocken-Nägel im Nagelbrett (game.px.spec).
// Zahlen in data/spezialnaegel.ts. Alles gedeckelt, Optik ohne Blinken (sanftes Leuchten, weiche Übergänge).
import { drawSprite, hasAnim } from '../assets';
import {
  BELL_MULT, BELL_RING, bellPause, CHAIN_FULL, CHAIN_LEN, CHAIN_MAX_HITS, CHAIN_STEP, chainMult, findChains, SPIN_KICK, SPIN_MULT,
} from '../data/spezialnaegel';
import { sfx } from '../sfx';
import type { Game } from './game';
import { BIN_H } from './layout';
import type { Ball, Peg } from './plinko';

const rnd = Math.random;
/** Faktor mit Komma und bis zu zwei Stellen (×1,25 statt ×1,2). */
const xf = (v: number) => '×' + (Math.round(v * 100) / 100).toString().replace('.', ',');
export const CHAIN_COL = '#ffb35a', SPIN_COL = '#7ae8ff', BELL_COL = '#ffd166';
/** Pentatonik (Verhältnisse) für die Glocken: jede Glocke hat ihren eigenen Ton. */
const BELL_NOTES = [0.5, 0.5625, 0.625, 0.75, 0.8333, 1];

interface Ring { bin: number; t: number; x: number; y: number }

export class SpecialPegs {
  /** Ketten: je Kette die Nägel von oben nach unten (Nagel-Objekte aus g.pegs). */
  chains: Peg[][] = [];
  /** Drehkreuze: Winkel und Tempo je Nagel (Tempo steigt beim Treffer und klingt ab). */
  private spin = new WeakMap<Peg, { a: number; v: number }>();
  /** Glocken: Pause je Glocke, Pendel-Ausschlag (nur Optik). */
  private bell = new WeakMap<Peg, { pause: number; swing: number }>();
  /** Goldene Fächer, die eine Glocke gerade läutet. */
  rings: Ring[] = [];
  /** Kette, die gerade voll getroffen wurde: leuchtet kurz nach (nur Optik). */
  private chainGlow: number[] = [];

  constructor(private g: Game) {}

  private get ps() { return this.g.st.plinko; }
  reset() { this.rings = []; this.chainGlow = []; }

  /**
   * Brett neu aufgebaut: Ketten, Drehkreuze und Glocken auf freie Nägel legen. `order` = feste Zufallsreihenfolge
   * aller Nagel-Indizes (wie bei den anderen Spezial-Nägeln), `k` = ab hier sind sie noch frei.
   */
  layout(pegs: Peg[], rows: Peg[][], order: number[], k: number): number {
    const p = this.ps;
    // Drehkreuze und Glocken nicht in die oberste und unterste Reihe (sonst sieht man sie kaum wirken)
    const rowOf = new Map<Peg, number>();
    rows.forEach((row, r) => row.forEach(pg => rowOf.set(pg, r)));
    const inner = (pg: Peg) => { const r = rowOf.get(pg) ?? 0; return r >= 1 && r < rows.length - 1; };
    const place = (n: number, type: 10 | 11) => {
      for (let i = 0; i < n && k < order.length; k++) {
        const pg = pegs[order[k]];
        if (pg.type !== 0 || !inner(pg)) continue;
        pg.type = type; i++;
      }
    };
    place(p.spinPegs, 10);
    place(p.bellPegs, 11);
    // Ketten: Start-Nägel in derselben festen Reihenfolge, dann Reihe für Reihe schräg nach unten
    const pos = new Map<Peg, [number, number]>();
    rows.forEach((row, r) => row.forEach((pg, c) => pos.set(pg, [r, c])));
    const starts = order.slice(k).map(i => pos.get(pegs[i])!).filter(Boolean);
    const found = findChains(rows.map(row => row.map(pg => pg.x)), starts, p.chainPegs, (r, c) => rows[r][c].type !== 0);
    this.chains = found.map((ch, id) => ch.map(([r, c]) => { const pg = rows[r][c]; pg.type = 9; pg.chain = id; return pg; }));
    if (this.chainGlow.length !== this.chains.length) this.chainGlow = this.chains.map(() => 0);
    return k;
  }

  private spinOf(p: Peg) {
    let s = this.spin.get(p);
    if (!s) this.spin.set(p, s = { a: (p.x * 0.37 + p.y * 0.11) % Math.PI, v: 1.2 });
    return s;
  }
  private bellOf(p: Peg) {
    let s = this.bell.get(p);
    if (!s) this.bell.set(p, s = { pause: 0, swing: 0 });
    return s;
  }
  private binAt(x: number) {
    const g = this.g;
    return Math.max(0, Math.min(g.binCount - 1, Math.floor((x - g.boardLeft) / g.binW)));
  }

  /** Treffer auf einen Ketten- (9), Dreh- (10) oder Glocken-Nagel (11). */
  pegHit(b: Ball, p: Peg) {
    const g = this.g;
    if (p.type === 9 && p.chain !== undefined && b.kind !== 'mini') {
      const pos = this.chains[p.chain]?.indexOf(p) ?? -1;
      if (pos < 0) return;
      const bit = 1 << (p.chain * CHAIN_LEN + pos);
      if ((b.chainMask || 0) & bit) return;
      b.chainMask = (b.chainMask || 0) | bit;
      const n = (b.chainN || 0) + 1;
      if (n <= CHAIN_MAX_HITS) { b.chainN = n; b.value *= CHAIN_STEP; }
      const all = ((1 << CHAIN_LEN) - 1) << (p.chain * CHAIN_LEN);
      if ((b.chainMask & all) === all && !b.chainFull) {
        b.chainFull = true;
        b.value *= CHAIN_FULL;
        this.chainGlow[p.chain] = 1.5;
        if (!g.headless) {
          g.float(p.x, p.y - 9, `KETTE ${xf(chainMult(b.chainN || 0, true))}!`, CHAIN_COL, 8);
          g.ring(p.x, p.y, CHAIN_COL, 14);
          g.sparkle(p.x, p.y, 5);
          sfx('chime', 1.3);
        }
      } else if (!g.headless) {
        g.chips(p.x, p.y, CHAIN_COL, 2);
        sfx('tick', 1.4 + 0.2 * n);
      }
      p.lit = 1.4;
    } else if (p.type === 10) {
      const s = this.spinOf(p);
      const dir = Math.cos(s.a) >= 0 ? 1 : -1;
      s.v = Math.min(14, s.v + 7);
      b.vx = dir * (SPIN_KICK + rnd() * 50);
      b.vy = Math.min(b.vy, -30 - rnd() * 30);
      if (!b.spun && b.kind !== 'mini') {
        b.spun = true;
        b.value *= SPIN_MULT;
        if (!g.headless) g.float(p.x, p.y - 8, `WIRBEL ${xf(SPIN_MULT)}`, SPIN_COL, 7);
      }
      if (!g.headless) { g.chips(p.x, p.y, SPIN_COL, 3); sfx('bumper', 1.25); }
    } else if (p.type === 11) {
      const s = this.bellOf(p);
      s.swing = 1;
      const note = BELL_NOTES[Math.abs(Math.round(p.x / 13)) % BELL_NOTES.length];
      if (s.pause > 0) {
        if (!g.headless && g.onScreen(p.x, p.y)) sfx('bell', note * 0.5);
        return;
      }
      s.pause = bellPause(this.ps.bellLvl);
      const bin = this.binAt(p.x);
      const old = this.rings.find(r => r.bin === bin);
      if (old) old.t = BELL_RING; else this.rings.push({ bin, t: BELL_RING, x: p.x, y: p.y });
      g.binFlash[bin] = 1;
      if (!g.headless) {
        sfx('bell', note);
        g.ring(p.x, p.y, BELL_COL, 12);
        g.float(p.x, p.y - 9, `GLOCKE: Fach ×${BELL_MULT}`, BELL_COL, 7);
      }
    }
  }

  /** Goldenes Glocken-Fach (nach heißen Fächern, vor dem Fieber). */
  binAdjust(k: number, m: number, base: number): number {
    for (const r of this.rings) if (r.bin === k && r.t > 0) return Math.max(m, base) * BELL_MULT;
    return m;
  }
  bellBin(k: number) { return this.rings.some(r => r.bin === k && r.t > 0); }

  update(dt: number) {
    const g = this.g;
    if (this.rings.length) {
      for (const r of this.rings) r.t -= dt;
      this.rings = this.rings.filter(r => r.t > 0);
    }
    for (let i = 0; i < this.chainGlow.length; i++) if (this.chainGlow[i] > 0) this.chainGlow[i] = Math.max(0, this.chainGlow[i] - dt);
    if (!this.ps.spinPegs && !this.ps.bellPegs) return;
    for (const p of g.pegs) {
      if (p.type === 10) {
        const s = this.spinOf(p);
        s.v += (1.2 - s.v) * Math.min(1, dt * 1.5);
        s.a += s.v * dt;
      } else if (p.type === 11) {
        const s = this.bellOf(p);
        if (s.pause > 0) s.pause = Math.max(0, s.pause - dt);
        if (s.swing > 0) s.swing = Math.max(0, s.swing - dt * 0.8);
      }
    }
  }

  // ---------------- Zeichnen ----------------
  /** Hinter den Nägeln: Ketten-Glieder zwischen den Ketten-Nägeln, Lichtsäule vom Glocken-Nagel ins Fach. */
  renderBack(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    this.chains.forEach((ch, id) => {
      const glow = this.chainGlow[id] || 0;
      for (let i = 0; i + 1 < ch.length; i++) {
        const a = ch[i], b = ch[i + 1];
        if (!g.inView(a.x, a.y, 20)) continue;
        const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 3));
        for (let j = 1; j < n; j++) {
          const u = j / n, x = Math.round(a.x + (b.x - a.x) * u), y = Math.round(a.y + (b.y - a.y) * u);
          // Glieder abwechselnd quer/hoch, wie eine kleine Kette; sanfte Welle läuft durch
          const w = 0.8 + 0.2 * Math.sin(t * 2 - (i * n + j) * 0.6);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#2a1a10';
          ctx.fillRect(x - 2, y - 2, 4, 4);
          ctx.globalAlpha = Math.min(1, w + glow * 0.3);
          ctx.fillStyle = glow > 0 ? '#ffe3a0' : CHAIN_COL;
          // Glied als kleiner Ring (abwechselnd quer und hoch), wie eine Messing-Kette
          if (j % 2) { ctx.fillRect(x - 1, y - 1, 2, 1); ctx.fillRect(x - 1, y, 2, 1); ctx.fillStyle = '#6e3a14'; ctx.fillRect(x, y - 1, 1, 1); }
          else { ctx.fillRect(x - 1, y - 1, 1, 2); ctx.fillRect(x, y - 1, 1, 2); ctx.fillStyle = '#fff3c8'; ctx.fillRect(x - 1, y - 1, 1, 1); }
        }
      }
      ctx.globalAlpha = 1;
    });
    // Glocken-Fach: weicher goldener Lichtschein von der Glocke ins Fach, wird zum Ende hin schwächer
    if (this.rings.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (const r of this.rings) {
        const k = Math.min(1, r.t / 1.5) * Math.min(1, (BELL_RING - r.t) * 4 + 0.2);
        const bx = g.boardLeft + (r.bin + 0.5) * g.binW, top = r.y + 4, bot = g.binTop + BIN_H;
        const wTop = 4, wBot = g.binW - 4;
        for (let y = top; y < bot; y += 4) {
          const u = (y - top) / (bot - top), w = wTop + (wBot - wTop) * u, cx = r.x + (bx - r.x) * u;
          ctx.globalAlpha = 0.07 * k * (0.6 + 0.4 * u);
          ctx.fillStyle = BELL_COL;
          ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w), 4);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Über den Nägeln: Drehkreuz-Arme, schwingende Glocken, Glocken-Fächer. */
  render(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    if (this.ps.spinPegs || this.ps.bellPegs) for (const p of g.pegs) {
      if (p.type === 10) {
        if (!g.inView(p.x, p.y, 12)) continue;
        const s = this.spinOf(p);
        const fast = Math.min(1, (s.v - 1.2) / 8);
        for (let arm = 0; arm < 4; arm++) {
          const an = s.a + (arm * Math.PI) / 2;
          for (let d = 3; d <= 7; d++) {
            const x = Math.round(p.x + Math.cos(an) * d), y = Math.round(p.y + Math.sin(an) * d);
            ctx.fillStyle = d === 7 ? '#ffffff' : SPIN_COL;
            ctx.globalAlpha = d === 7 ? 0.6 + 0.4 * fast : 0.85;
            ctx.fillRect(x, y, 1, 1);
          }
        }
        ctx.globalAlpha = 1;
      } else if (p.type === 11) {
        if (!g.inView(p.x, p.y, 12)) continue;
        const s = this.bellOf(p);
        const sw = Math.round(Math.sin(t * 9) * 1.5 * s.swing);
        // Aufhängung und schwingender Klöppel; die Glocke selbst ist das Sprite (peg/bell)
        ctx.fillStyle = '#6e4420'; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 6, 3, 1);
        ctx.fillStyle = BELL_COL; ctx.fillRect(Math.round(p.x) + sw, Math.round(p.y) + 3, 1, 1);
        if (s.pause <= 0) {
          // bereit: ruhiger warmer Schein (atmet langsam, blinkt nicht)
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.16 + 0.08 * Math.sin(t * 1.4 + p.x);
          ctx.fillStyle = BELL_COL;
          ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 9, 9);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        } else {
          // Pause: kleiner Balken unter der Glocke füllt sich wieder
          const q = 1 - s.pause / bellPause(this.ps.bellLvl);
          ctx.fillStyle = 'rgba(20,12,36,0.8)'; ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) + 5, 9, 1);
          ctx.fillStyle = BELL_COL; ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) + 5, Math.round(9 * q), 1);
        }
      }
    }
    for (const r of this.rings) {
      const x = g.boardLeft + (r.bin + 0.5) * g.binW, y = g.binTop;
      const k = Math.min(1, r.t / 1.5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 * k;
      ctx.fillStyle = BELL_COL;
      ctx.fillRect(Math.round(x - g.binW / 2 + 2), y + 1, Math.round(g.binW - 4), BIN_H - 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (hasAnim('peg', 'bell')) drawSprite(ctx, 'peg', 'bell_lit', t, x, y - 6, { alpha: 0.5 + 0.5 * k });
    }
  }

  lights(out: [number, number, number, number][]) {
    const g = this.g;
    for (const r of this.rings) out.push([g.boardLeft + (r.bin + 0.5) * g.binW, g.binTop, 34, 0.8 * Math.min(1, r.t / 1.5)]);
  }
}
