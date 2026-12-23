/**
 * Runde 54: das Eigene von Lauf 6, 7 und 8 (Zahlen: data/gaeste.ts, `s.run.gast`).
 * Schatzkreuz (Kreidekreuz am Block, darunter eine Kiste), Knackkugel (Steinkugel am Nagelbrett), Echo (Krümel aus
 * einem früheren Lauf graben kurz mit). Läuft ohne Grafik gleich weiter, ohne Freischaltung passiert nichts;
 * nie ein eigener Zufallswurf (Plätze über h3), damit der Bot davor gleich bleibt.
 */
import { drawSprite } from '../assets';
import { ECHO, echoHieb, echoLauf, KNACK, knackSec, KREUZ, newGast } from '../data/gaeste';
import { SOON_AWAY_MAX } from '../data/sonderkugeln';
import { sfx } from '../sfx';
import { h3 } from './ambience';
import { BLOCK, type Field } from './field';
import type { Game } from './game';
import { glow } from './glow';
import { outlined } from './label';
import { drawPixelRing } from './pixelfx';
import type { Ball, BallKind } from './plinko';

export const KREUZ_COL = '#ff9a78';
export const KNACK_COL = '#ffd27a';
export const ECHO_COL = '#c2b8f0';

interface Geist { i: number; x: number; y: number; flip: boolean; t: number }
interface Wo { x: number; y: number; r: number; was: 'kiste' | 'echo'; text: string }

export class Gaeste {
  private field: Field | null = null;
  private cols = 0;
  /** Zelle mit dem Kreuz bzw. mit der Kiste (−1 = keine) */
  kreuz = -1;
  kiste = -1;
  private kisteT = 0;
  private auf = false;
  /** laufendes Echo */
  geister: Geist[] = [];
  private echoT = 0;
  private echoHand = false;
  private lauf = 1;
  private over: Wo | null = null;
  /** nur zum Messen (Bot mit HAND=1): alles gilt als selbst geklickt */
  vonHand = false;

  constructor(private g: Game) {}

  private an(id: 'kreuz' | 'knackkugel' | 'echo') { return !!this.g.s.unlocked?.[id]; }
  private get st() { return (this.g.s.run.gast ??= newGast()); }
  private sieht(i: number) { const g = this.g; return !g.headless && i >= 0 && !g.fog.hidden(i) && g.onScreen(...g.field.center(i)); }
  /** gewöhnliche freie Blöcke im Hauptfeld */
  private bloecke(): number[] { const g = this.g; return g.exposed().filter(i => g.regel.isPlain(i) && g.field.sideOf(i) === 0 && (g.headless || !g.fog.hidden(i))); }
  private melde(text: string, sub: string, color: string, i: number) {
    const g = this.g;
    if (g.headless || this.sieht(i) || g.awaySec > SOON_AWAY_MAX) return;
    const [x, y] = g.field.center(i);
    g.rewards.toast({ text, sub: `${sub} · Klick: hinsehen`, color, life: 7, keep: true, go: () => g.lookAt(x, y) });
  }

  // ------------------------------------------------------------------ Ablauf
  update(dt: number) {
    if (!this.an('kreuz') && !this.an('knackkugel') && !this.an('echo')) { if (this.field) this.leer(); return; }
    const g = this.g, f = g.field, st = this.st;
    if (f !== this.field || f.cols !== this.cols) { this.leer(); this.field = f; this.cols = f.cols; }
    if (this.an('knackkugel')) st.n = Math.min(KNACK.every, st.n + dt);
    if (f.appear < 1 || g.clearT >= 0) return;
    if (this.an('kreuz')) this.stepKreuz(dt);
    if (g.field === f && g.clearT < 0 && this.an('echo')) this.stepEcho(dt);
  }
  /** neues oder breiteres Feld, neuer Lauf: eine wartende Kiste geht nicht verloren */
  private leer() {
    if (this.kiste >= 0 && !this.auf && this.g.s.run.gast) this.oeffne(false, false);
    this.field = null; this.kreuz = this.kiste = -1; this.geister = []; this.auf = false; this.over = null;
  }

  // ------------------------------------------------------------------ Schatzkreuz
  private stepKreuz(dt: number) {
    const g = this.g, f = g.field, st = this.st;
    if (this.kiste >= 0) {
      this.kisteT += dt;
      while (this.kiste + f.cols < f.hp.length && f.isOpen(this.kiste) && f.isOpen(this.kiste + f.cols)) this.kiste += f.cols;
      if (!this.auf && (g.headless || this.kisteT >= KREUZ.wait)) this.oeffne(this.vonHand, true);
      else if (this.auf && this.kisteT > 4) { this.kiste = -1; this.auf = false; }
      return;
    }
    st.k = Math.min(KREUZ.every, st.k + dt);
    if (this.kreuz >= 0) {
      if (f.isAlive(this.kreuz)) return;
      this.kiste = this.kreuz; this.kreuz = -1; this.kisteT = 0; this.auf = false; st.k = 0;
      if (g.headless) return;
      const [x, y] = f.center(this.kiste);
      g.chips(x, y, '#e06040', 6);
      if (this.sieht(this.kiste)) { g.sparkle(x, y, 8); g.float(x, y - 24, 'Schatzkiste!', KREUZ_COL, 9); sfx('relic'); }
      this.melde('Schatzkiste ausgegraben!', 'dein Klick holt dreimal so viel heraus', KREUZ_COL, this.kiste);
      return;
    }
    if (st.k < KREUZ.every) return;
    const all = this.bloecke();
    if (all.length) this.kreuz = all[Math.floor(h3(all.length, g.s.run.layers, 541) * all.length)];
  }
  private oeffne(hand: boolean, zeigen: boolean) {
    const g = this.g, v = g.px.oreFor(hand ? KREUZ.hand : KREUZ.sec, 1);
    this.auf = true; this.kisteT = 0;
    const [x, y] = zeigen ? g.field.center(this.kiste) : [0, 40];
    g.addOre(v, x, y, true);
    if (g.headless || !zeigen || !this.sieht(this.kiste)) return;
    g.sparkle(x, y - 4, hand ? 16 : 8);
    if (hand) { g.chips(x, y - 8, '#ffe68c', 10); g.chips(x, y - 8, '#d99a2e', 8); g.ring(x, y - 4, '#ffd27a', 30); }
    g.floatNum(x, y - 26, v, '#ffe08a', hand ? 11 : 9, '+');
    sfx(hand ? 'win' : 'coin');
  }

  // ------------------------------------------------------------------ Knackkugel (aufgerufen vom Nagelbrett)
  /** Nächste Kugel wird zur Knackkugel, wenn es so weit ist. */
  takeBall(value: number): { kind: BallKind; value: number; r: number } | null {
    if (!this.an('knackkugel') || this.st.n < KNACK.every) return null;
    this.st.n = 0;
    const g = this.g, y = (g.boardTop + g.binTop) / 2;
    if (!g.headless && !g.inView(0, y, -20) && g.awaySec <= SOON_AWAY_MAX) g.rewards.toast({ text: 'Eine Knackkugel fällt!', sub: 'am Nagelbrett · Klick: hinsehen', color: KNACK_COL, life: 6, keep: true, go: () => g.lookAt(0, y) });
    return { kind: 'knack', value, r: KNACK.r };
  }
  pegHit(b: Ball) {
    b.kHits = (b.kHits ?? 0) + 1;
    if (b.kHits % KNACK.hits === 0) this.riss(b, this.vonHand);
  }
  private riss(b: Ball, hand: boolean): boolean {
    const g = this.g;
    if ((b.riss ?? 0) >= KNACK.risse) return false;
    b.riss = (b.riss ?? 0) + 1;
    if (hand) b.rissHand = (b.rissHand ?? 0) + 1;
    if (g.headless || !g.inView(b.x, b.y, 20)) return true;
    const offen = b.riss >= KNACK.risse;
    g.chips(b.x, b.y, '#6a5a72', offen ? 8 : 4);
    if (hand) g.chips(b.x, b.y, '#f5c64a', offen ? 8 : 4);
    if (offen) g.ring(b.x, b.y, '#f5c64a', 18);
    if (hand) g.float(b.x, b.y - 14, offen ? 'Geknackt!' : 'Knack!', KNACK_COL, 8);
    sfx('pop', 0.6 + 0.15 * b.riss);
    return true;
  }
  clickBall(x: number, y: number): boolean {
    for (const b of this.g.balls) if (b.kind === 'knack' && Math.hypot(b.x - x, b.y - y) <= 15 && this.riss(b, true)) return true;
    return false;
  }
  landBall(b: Ball) {
    const g = this.g, v = g.px.oreFor(knackSec(b.rissHand ?? 0), 1), y = g.binTop - 4;
    g.addOre(v, b.x, y, true);
    if (g.headless || !g.inView(b.x, y, 30)) return;
    g.sparkle(b.x, y, 6 + 3 * (b.rissHand ?? 0));
    g.chips(b.x, y, '#f5c64a', 8);
    g.floatNum(b.x, y - 14, v, KNACK_COL, 10, '+');
    sfx('coin', 0.8);
  }
  drawBalls(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    for (const b of g.balls) if (b.kind === 'knack' && g.inView(b.x, b.y, 20)) drawSprite(ctx, 'gast54', 'knack', 0, b.x, b.y, { frame: b.riss ?? 0 });
  }

  // ------------------------------------------------------------------ Echo
  private stepEcho(dt: number) {
    const g = this.g, f = g.field, st = this.st;
    if (!this.geister.length) {
      st.e = Math.min(ECHO.every, st.e + dt);
      if (st.e < ECHO.every) return;
      const ziele = this.ziele(ECHO.n, []);
      if (!ziele.length) return;
      st.e = 0; this.echoT = 0; this.echoHand = this.vonHand;
      this.lauf = echoLauf(g.s.kern.count, Math.floor(g.time / ECHO.every));
      this.geister = Array.from({ length: ECHO.n }, (_, n) => this.stell({ i: -1, x: 0, y: 0, flip: false, t: -n * ECHO.hieb / ECHO.n }, ziele[n % ziele.length]));
      if (this.sieht(ziele[0])) sfx('chime', 0.8);
      this.melde(`Echo aus Lauf ${this.lauf}`, 'alte Krümel graben mit', ECHO_COL, ziele[0]);
      return;
    }
    this.echoT += dt;
    for (const k of this.geister) {
      k.t += dt;
      while (k.t >= ECHO.hieb) {
        k.t -= ECHO.hieb;
        if (!f.isAlive(k.i)) { const z = this.ziele(1, this.geister.map(q => q.i)); if (z.length) this.stell(k, z[0]); }
        if (f.isAlive(k.i)) g.hit(k.i, echoHieb(g.st.dps, this.echoHand));
        if (g.field !== f || g.clearT >= 0) { this.geister = []; return; }
      }
    }
    if (this.echoT < ECHO.dur) return;
    if (!g.headless) for (const k of this.geister) if (g.inView(k.x, k.y, 10)) g.chips(k.x, k.y, ECHO_COL, 3);
    this.geister = [];
  }
  /** die härtesten freien Blöcke mit etwas Abstand, damit die fünf nicht aufeinander stehen */
  private ziele(n: number, meiden: number[]): number[] {
    const f = this.g.field, all = this.bloecke().filter(i => this.neben(i) >= 0).sort((a, b) => f.hp[b] - f.hp[a] || a - b), out: number[] = [];
    const weit = (i: number, d: number) => [...meiden, ...out].every(j => j < 0 || Math.abs(f.x(i) - f.x(j)) + Math.abs(f.y(i) - f.y(j)) >= d);
    for (const d of [4, 2, 1]) for (const i of all) if (out.length < n && !out.includes(i) && weit(i, d)) out.push(i);
    return out;
  }
  /** offene Zelle neben dem Block (−1 = keine) */
  private neben(i: number): number {
    const f = this.g.field, x = f.x(i);
    const frei = (j: number) => f.isOpen(j) && !this.g.portals.cells.includes(j);
    if (x > 0 && frei(i - 1)) return i - 1;
    if (x < f.cols - 1 && frei(i + 1)) return i + 1;
    return i >= f.cols && frei(i - f.cols) ? i - f.cols : -1;
  }
  private stell(k: Geist, i: number): Geist {
    const f = this.g.field, z = this.neben(i), [x, y] = f.center(z >= 0 ? z : i), [bx] = f.center(i);
    k.i = i; k.flip = bx < x; k.y = y; k.x = x + Math.sign(bx - x) * 4;
    return k;
  }

  // ------------------------------------------------------------------ Klick und Maus
  private wo(x: number, y: number): Wo | null {
    const g = this.g, f = g.field;
    if (f !== this.field || g.clearT >= 0) return null;
    if (this.kiste >= 0 && !this.auf && !g.fog.hidden(this.kiste)) {
      const [cx, cy] = f.center(this.kiste);
      if (Math.max(Math.abs(cx - x), Math.abs(cy - 8 - y)) <= 15) return { x: cx, y: cy - 7, r: 15, was: 'kiste', text: 'Klick: Kiste öffnen' };
    }
    if (!this.echoHand) for (const k of this.geister) if (Math.max(Math.abs(k.x - x), Math.abs(k.y - y)) <= 11) return { x: k.x, y: k.y, r: 10, was: 'echo', text: 'Klick: anfeuern' };
    return null;
  }
  hover(x: number, y: number): boolean { return !!(this.over = this.wo(x, y)); }
  click(x: number, y: number): boolean {
    const w = this.wo(x, y), g = this.g;
    if (!w) return false;
    this.over = null;
    if (w.was === 'kiste') this.oeffne(true, true);
    else {
      this.echoHand = true;
      for (const k of this.geister) { g.ring(k.x, k.y, ECHO_COL, 14); g.chips(k.x, k.y, ECHO_COL, 3); }
      g.float(w.x, w.y - 16, 'Hau rein!', ECHO_COL, 9);
      sfx('ultra', 1.2);
    }
    return true;
  }

  // ------------------------------------------------------------------ Bild
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field;
    if (f !== this.field) return;
    const L = g.ambience.lights;
    if (this.kreuz >= 0 && f.isAlive(this.kreuz) && !g.fog.hidden(this.kreuz)) {
      const [x, y] = f.center(this.kreuz);
      if (g.inView(x, y, 40)) { L.push([x, y, 34]); drawSprite(ctx, 'gast54', 'kreuz', 0, x, y, { frame: this.kreuz % 2 }); }
    }
    if (this.kiste >= 0 && !g.fog.hidden(this.kiste)) {
      const [x, y] = f.center(this.kiste);
      if (g.inView(x, y, 60)) { L.push([x, y - 6, 54]); drawSprite(ctx, 'gast54', 'kiste', 0, x, y + BLOCK / 2 - 16, { frame: this.auf ? 1 : 0, alpha: this.auf ? Math.min(1, 4 - this.kisteT) : 1 }); }
    }
  }
  /** über den Krümeln: Echo und der Hinweis unter der Maus */
  renderFront(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    if (g.field !== this.field) return;
    if (this.geister.length) {
      const a = Math.max(0, Math.min(1, this.echoT / 1.2, (ECHO.dur - this.echoT) / 1.2)) * 0.8;
      for (const k of this.geister) {
        if (!g.inView(k.x, k.y, 30) || (k.i >= 0 && g.fog.hidden(k.i))) continue;
        g.ambience.lights.push([k.x, k.y, 30]);
        drawSprite(ctx, 'krumel', 'mine', g.time + k.x * 0.07, k.x, k.y, { flip: k.flip, tint: '#a48ff0', alpha: a });
      }
      const k = this.geister[0];
      if (g.zoom >= 1.5 && g.inView(k.x, k.y, 30) && !this.over) {
        ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = ECHO_COL;
        ctx.globalAlpha = a; outlined(ctx, `Lauf ${this.lauf}`, k.x, k.y - 12); ctx.globalAlpha = 1;
      }
    }
    const o = this.over;
    if (!o) return;
    if ((o.was === 'kiste' && (this.auf || this.kiste < 0)) || (o.was === 'echo' && !this.geister.length)) { this.over = null; return; }
    ctx.fillStyle = '#ffe6b0';
    ctx.globalAlpha = 0.9; drawPixelRing(ctx, o.x, o.y, o.r + 3); ctx.globalAlpha = 1;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    outlined(ctx, o.text, o.x, o.y - o.r - 7);
  }
  light(c: CanvasRenderingContext2D) {
    const g = this.g, f = g.field;
    for (const b of g.balls) if (b.kind === 'knack' && g.inView(b.x, b.y, 30)) glow(c, b.x, b.y, 20, '255,206,100', 0.08 + 0.09 * (b.riss ?? 0));
    if (f !== this.field) return;
    const an = (i: number, r: number, a: number, rgb: string) => { const [x, y] = f.center(i); if (!g.fog.hidden(i) && g.inView(x, y, r)) glow(c, x, y, r, rgb, a); };
    if (this.kreuz >= 0) an(this.kreuz, 24, 0.18, '255,140,110');
    if (this.kiste >= 0) an(this.kiste, 42, 0.3, '255,190,100');
    for (const k of this.geister) if (!g.fog.hidden(k.i) && g.inView(k.x, k.y, 24)) glow(c, k.x, k.y, 24, '170,150,240', 0.2);
  }
}
