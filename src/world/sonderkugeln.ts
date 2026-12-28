// Runde 48: seltene Sonderkugeln am Nagelbrett (game.px.sonder). Zahlen in data/sonderkugeln.ts.
// Laternen-Kugel schwebt langsam und leuchtet die Nägel warm an, Igel-Kugel hüpft und läuft nach dem Landen über die Fächer.
// Optik ruhig (Wunsch der Person): Pixel-Bilder mit dunklem Rand, warmes festes Licht, kein Blinken, keine Blitze.
// Ohne Grafik (Bot): gleiche Zahlen, der Igel zahlt sofort beim Landen.

import {
  IGEL_EXTRA, IGEL_HOP, IGEL_STEP_SEC, igelEvery, igelPath, igelPay, igelWalk, LATERNE_GRAV, LATERNE_VMAX,
  laterneEvery, laterneGain, leftText, SOON_AWAY_MAX, stepTimer, timerView,
} from '../data/sonderkugeln';
import { outlined, LABEL_NEAR } from './label';
import { sfx } from '../sfx';
import { withOutline } from './dorfplatz';
import { glowPx } from './glow';
import type { Game } from './game';
import type { Ball, BallKind, Peg } from './plinko';

export const LATERNE_COL = '#ffc86a';
export const IGEL_COL = '#d8a070';

const PAL: Record<string, string> = {
  O: '#140c1e',
  // Laterne: Eisen, Messing, warmes Glas
  k: '#74502c', m: '#a8783e', M: '#e0b46a', o: '#e8a040', y: '#ffd27a', w: '#fff0bc', r: '#b8642c',
  // Igel: Stacheln dunkel/mittel/hell, Bauch, Auge, Nase
  b: '#4a3024', B: '#7a5236', c: '#b0845a', f: '#ecc89a', F: '#d0a074', e: '#1a1020', n: '#3a2020', p: '#e89a9a',
};
// Laterne aus, hell (angeklickt): heller Kern
const LATERNE = [
  '....m....',
  '...mMm...',
  '..kmMmk..',
  '.kkmMmkk.',
  '.kMMMMMk.',
  '.kooyook.',
  '.koywyok.',
  '.kywwwyk.',
  '.kywwwyk.',
  '.koywyok.',
  '.krooork.',
  '.kMMMMMk.',
  '..kmmmk..',
]
const LATERNE_HELL = LATERNE.map(r => r.replace(/o/g, 'y').replace(/r/g, 'o'));
// eingerollter Igel (Kugel), Gesicht guckt rechts unten hervor
const IGEL_BALL = [
  '..c.c.c..',
  '.cBcBcBc.',
  'cBbBbBbBc',
  'BbBbBbBff',
  'cBbBbBfef',
  'BbBbBbFfn',
  '.BbBbFff.',
  '..BbBFF..',
];
// laufender Igel, Gesicht rechts, zwei Bilder für die Beine
const IGEL_WALK_TOP = [
  '...c.c.c....',
  '..cBcBcBc...',
  '.cBbBbBbBc..',
  'cBbBbBbBbBf.',
  'BbBbBbBbffef',
  'bBbBbBbFfffn',
  '.FFffffffp..',
];
const IGEL_WALK = [
  [...IGEL_WALK_TOP, '.f...f..f...'],
  [...IGEL_WALK_TOP, '..f...f...f.'],
];

const cache = new Map<string, HTMLCanvasElement>();
function art(key: string, rows: string[]): HTMLCanvasElement {
  let c = cache.get(key);
  if (c) return c;
  const g = withOutline(rows);
  c = document.createElement('canvas');
  c.width = Math.max(...g.map(r => r.length)); c.height = g.length;
  const x = c.getContext('2d')!;
  g.forEach((row, y) => { for (let i = 0; i < row.length; i++) { const col = PAL[row[i]]; if (col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); } } });
  cache.set(key, c);
  return c;
}

interface Walker { x: number; tx: number; bins: number[]; i: number; t: number; extra: boolean; b: Ball; flip: boolean }

export class Sonderkugeln {
  /** laufende Igel nach dem Landen (nur mit Grafik). */
  private walkers: Walker[] = [];
  /** Runde 52: Ankündigung je Art schon gezeigt (bis die Kugel kommt), nur Optik. */
  private told: Record<'laterne' | 'igel', boolean> = { laterne: false, igel: false };
  /** sanftes Aufglimmen des Schilds je Art (0–1, steigt/fällt langsam, kein Blinken). */
  private warm: Record<'laterne' | 'igel', number> = { laterne: 0, igel: 0 };

  constructor(private g: Game) {}

  private get lvL() { return this.g.s.upgrades.laternekugel || 0; }
  private get lvI() { return this.g.s.upgrades.igelkugel || 0; }
  private get st() { return (this.g.s.sonder ??= { lt: 0, it: 0, n: 0 }); }

  /** Zeitgeber (läuft auch ohne Grafik, Rest wird mitgenommen). */
  update(dt: number) {
    const s = this.st;
    s.lt = stepTimer(s.lt, laterneEvery(this.lvL), dt).t;
    s.it = stepTimer(s.it, igelEvery(this.lvI), dt).t;
    if (this.g.headless) return;
    this.watch(dt);
    // Igel laufen über die Fächer und sammeln ein
    for (const w of this.walkers) this.walk(w, dt);
    this.walkers = this.walkers.filter(w => w.i < w.bins.length || w.t < IGEL_STEP_SEC);
    // Laternen leuchten die Nägel ringsum warm an (nur Optik)
    if (this.g.balls.length === 0) return;
    for (const b of this.g.balls) {
      if (b.kind !== 'laterne') continue;
      const R = b.hell ? 22 : 16;
      for (const p of this.g.pegs) {
        const dx = p.x - b.x, dy = p.y - b.y;
        if (dx * dx + dy * dy > R * R) continue;
        const a = 0.55 * (1 - Math.sqrt(dx * dx + dy * dy) / R) + 0.2;
        if (p.lit < a) { p.lit = a; p.hue = LATERNE_COL; }
      }
    }
  }

  /** Nächste eingeworfene Kugel wird zur Sonderkugel, wenn ein Zeitgeber voll ist (Laterne zuerst). */
  take(value: number): { kind: BallKind; value: number; r: number } | null {
    const knack = this.g.gaeste.takeBall(value); // Runde 54
    if (knack) return knack;
    const s = this.st;
    const le = laterneEvery(this.lvL), ie = igelEvery(this.lvI);
    if (le > 0 && s.lt >= le) { s.lt = 0; s.n++; this.told.laterne = false; return { kind: 'laterne', value, r: 3.5 }; }
    if (ie > 0 && s.it >= ie) { s.it = 0; s.n++; this.told.igel = false; return { kind: 'igel', value, r: 4 }; }
    return null;
  }

  /** Runde 52: Zeitgeber je gekaufter Art für die Anzeige (Laterne zuerst). */
  timers(): { kind: 'laterne' | 'igel'; left: number; frac: number; soon: boolean; ready: boolean }[] {
    const s = this.st, out = [];
    if (this.lvL > 0) out.push({ kind: 'laterne' as const, ...timerView(s.lt, laterneEvery(this.lvL)) });
    if (this.lvI > 0) out.push({ kind: 'igel' as const, ...timerView(s.it, igelEvery(this.lvI)) });
    return out;
  }

  /** Kurz vorher: Schild glimmt auf; wer gerade woanders hinschaut (Mine, Dorf), bekommt eine Meldung mit Klick zum Brett. */
  private watch(dt: number) {
    const g = this.g;
    const boardSeen = g.inView(0, (g.boardTop + g.binTop) / 2, -20);
    for (const v of this.timers()) {
      const goal = v.soon ? 1 : 0;
      this.warm[v.kind] += Math.sign(goal - this.warm[v.kind]) * Math.min(Math.abs(goal - this.warm[v.kind]), dt * 0.8);
      if (!v.soon || this.told[v.kind]) continue;
      this.told[v.kind] = true;
      if (boardSeen || g.awaySec > SOON_AWAY_MAX) continue;
      const name = v.kind === 'laterne' ? 'Laternen-Kugel' : 'Igel-Kugel';
      g.rewards.toast({
        text: `Gleich: ${name}`, sub: 'am Nagelbrett · Klick: hinsehen', color: v.kind === 'laterne' ? LATERNE_COL : IGEL_COL, life: 7, keep: true,
        go: () => g.lookAt(0, (g.boardTop + g.binTop) / 2),
      });
    }
  }

  /** Gleich nach dem Einwurf: kurzer Name über der Kugel (nur Optik). */
  announce(b: Ball) {
    const g = this.g;
    if (g.headless || !g.inView(b.x, b.y, 30)) return;
    g.float(b.x, b.y - 10, b.kind === 'laterne' ? 'Laterne!' : 'Igel!', b.kind === 'laterne' ? LATERNE_COL : IGEL_COL, 7);
  }

  /** Schwerkraft und Höchsttempo je Kugel-Art (Laterne schwebt). */
  grav(b: Ball): number { return b.kind === 'laterne' ? LATERNE_GRAV : 380; }
  vmax(b: Ball): number { return b.kind === 'laterne' ? LATERNE_VMAX : 420; }
  /** Laterne pendelt sanft (aus der Zeit, kein Zufall). */
  sway(b: Ball, dt: number) {
    if (b.kind !== 'laterne') return;
    b.vx += Math.sin(this.g.time * 1.7) * 26 * dt;
    b.vx *= Math.max(0, 1 - 1.2 * dt);
  }

  /** Nach dem normalen Abprall an einem Nagel. */
  pegHit(b: Ball, _p: Peg) {
    if (b.kind === 'laterne') {
      const base = b.v0 ?? b.value;
      const was = b.lg || 0, now = laterneGain(was, this.lvL, !!b.hell);
      b.value += (now - was) * base;
      b.lg = now;
    } else if (b.kind === 'igel') {
      b.vy -= IGEL_HOP;
    }
  }

  /** Igel landet: Weg festlegen, ohne Grafik sofort auszahlen, sonst läuft er los. */
  onLand(b: Ball, bin: number) {
    if (b.kind !== 'igel') return;
    const g = this.g;
    const mults: number[] = [];
    for (let k = 0; k < g.binCount; k++) mults.push(g.binMult(k));
    const bins = igelPath(bin, igelWalk(this.lvI), mults);
    if (g.headless) {
      let sum = 0;
      for (const k of bins) sum += igelPay(g.px.avgBall, mults[k]);
      if (sum > 0) g.addOre(sum, b.x, g.binTop, true);
      return;
    }
    const x = g.px.binX(bin);
    this.walkers.push({ x, tx: x, bins, i: 0, t: IGEL_STEP_SEC * 0.6, extra: false, b, flip: (bins[0] ?? bin) < bin });
    sfx('tab', 0.8);
  }

  private walk(w: Walker, dt: number) {
    const g = this.g;
    w.t += dt;
    w.x += Math.sign(w.tx - w.x) * Math.min(Math.abs(w.tx - w.x), (g.binW / IGEL_STEP_SEC) * dt);
    while (w.t >= IGEL_STEP_SEC && w.i < w.bins.length) {
      w.t -= IGEL_STEP_SEC;
      const k = w.bins[w.i++];
      const nx = g.px.binX(k);
      w.flip = nx < w.tx;
      w.tx = nx;
      const ore = igelPay(g.px.avgBall, g.binMult(k));
      if (ore > 0) {
        g.addOre(ore, nx, g.binTop - 4, true);
        g.floatNum(nx, g.binTop - 12, ore, IGEL_COL, 7, '+');
      }
      g.binFlash[k] = Math.max(g.binFlash[k], 0.5);
      sfx('coin', 1 + 0.08 * w.i);
    }
  }

  /** Klick in Welt-Koordinaten: Laterne heller machen oder Igel weiterlaufen lassen. */
  click(wx: number, wy: number): boolean {
    const g = this.g;
    for (const b of g.balls) {
      if (b.kind !== 'laterne' || b.hell) continue;
      if ((b.x - wx) ** 2 + (b.y - wy) ** 2 > 12 * 12) continue;
      b.hell = true;
      g.float(b.x, b.y - 10, 'hell!', LATERNE_COL, 7);
      g.ring(b.x, b.y, LATERNE_COL, 10);
      sfx('tab', 1.3);
      return true;
    }
    for (const w of this.walkers) {
      if (w.extra || Math.abs(w.x - wx) > 10 || Math.abs(g.binTop - 4 - wy) > 12) continue;
      w.extra = true;
      const last = w.bins[w.bins.length - 1] ?? 0;
      const mults: number[] = [];
      for (let k = 0; k < g.binCount; k++) mults.push(g.binMult(k));
      w.bins.push(...igelPath(last, IGEL_EXTRA, mults));
      g.float(w.x, g.binTop - 16, 'weiter!', IGEL_COL, 7);
      sfx('tab', 1.1);
      return true;
    }
    return false;
  }

  /** Kugel zeichnen (statt des Kugel-Sprites). */
  drawBall(ctx: CanvasRenderingContext2D, b: Ball) {
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    this.drawBallPx(ctx, b);
    ctx.imageSmoothingEnabled = sm;
  }
  private drawBallPx(ctx: CanvasRenderingContext2D, b: Ball) {
    if (b.kind === 'laterne') {
      const c = art(b.hell ? 'lh' : 'l', b.hell ? LATERNE_HELL : LATERNE);
      glowPx(ctx, b.x, b.y, b.hell ? 22 : 16, 'warm', b.hell ? 0.5 : 0.35);
      ctx.drawImage(c, Math.round(b.x - c.width / 2), Math.round(b.y - c.height / 2) - 1);
      return;
    }
    // Igel: eingerollt, dreht sich in Vierteln beim Rollen (bleibt pixelgenau)
    const c = art('ib', IGEL_BALL);
    const q = ((Math.floor(b.x / 5) % 4) + 4) % 4;
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));
    ctx.rotate(q * Math.PI / 2);
    ctx.drawImage(c, -Math.floor(c.width / 2), -Math.floor(c.height / 2));
    ctx.restore();
  }

  /**
   * Runde 52: Schild oben links am Brett: je gekaufter Sonderkugel ein Bild, ein Balken, der sich füllt, und die Restzeit.
   * Kurz vorher glimmt das Bild warm auf (langsam, kein Blinken), bereit = voller Balken.
   */
  private renderSign(ctx: CanvasRenderingContext2D) {
    const list = this.timers();
    if (!list.length) return;
    const g = this.g;
    const W = 40, ROW = 14, H = list.length * ROW + 4;
    const x0 = Math.round(g.boardLeft + 8), y0 = Math.round(g.boardTop - 9 - H);
    // steht auf zwei Holzbeinen auf dem Brett-Rahmen
    for (const lx of [x0 + 5, x0 + W - 7]) {
      ctx.fillStyle = '#140c1e'; ctx.fillRect(lx - 1, y0 + H, 4, 6);
      ctx.fillStyle = '#6a4a30'; ctx.fillRect(lx, y0 + H, 2, 5);
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(lx, y0 + H, 1, 5);
    }
    ctx.fillStyle = '#140c1e'; ctx.fillRect(x0 - 1, y0 - 1, W + 2, H + 2);
    ctx.fillStyle = '#4a3226'; ctx.fillRect(x0, y0, W, H);
    ctx.fillStyle = '#5e402e'; ctx.fillRect(x0, y0, W, 1); ctx.fillRect(x0, y0 + Math.floor(H / 2), W, 1);
    ctx.fillStyle = '#32211a'; ctx.fillRect(x0, y0 + H - 1, W, 1);
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x0 + 1, y0 + 1, 1, 1); ctx.fillRect(x0 + W - 2, y0 + 1, 1, 1);
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    list.forEach((v, i) => {
      const y = y0 + 2 + i * ROW, col = v.kind === 'laterne' ? LATERNE_COL : IGEL_COL;
      const warm = this.warm[v.kind];
      if (warm > 0.02) glowPx(ctx, x0 + 7, y + 6, 12, 'warm', 0.45 * warm);
      const c = v.kind === 'laterne' ? art(warm > 0.5 ? 'lh' : 'l', warm > 0.5 ? LATERNE_HELL : LATERNE) : art('ib', IGEL_BALL);
      ctx.drawImage(c, x0 + 7 - Math.floor(c.width / 2), y + 6 - Math.floor(c.height / 2));
      // Balken: dunkle Rinne, warme Füllung (voll = bereit)
      const bx = x0 + 14, bw = W - 17, by = y + 8;
      ctx.fillStyle = '#140c1e'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#2a1c22'; ctx.fillRect(bx, by, bw, 2);
      const fw = Math.round(bw * v.frac);
      if (fw > 0) { ctx.fillStyle = col; ctx.fillRect(bx, by, fw, 2); ctx.fillStyle = '#fff0bc'; ctx.globalAlpha = 0.35 + 0.4 * warm; ctx.fillRect(bx, by, fw, 1); ctx.globalAlpha = 1; }
      ctx.font = '5px Silkscreen, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = v.soon ? col : '#e8dcc8';
      outlined(ctx, leftText(v.left), bx + bw / 2, y + 6, 1.2, LABEL_NEAR);
    });
    ctx.imageSmoothingEnabled = sm;
  }

  /** Laufende Igel über den Fächern (und das Schild mit der nächsten Sonderkugel). */
  render(ctx: CanvasRenderingContext2D, t: number) {
    this.renderSign(ctx);
    if (!this.walkers.length) return;
    const g = this.g;
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const w of this.walkers) {
      const moving = Math.abs(w.tx - w.x) > 0.5;
      const f = moving ? Math.floor(t * 8) % 2 : 0;
      const c = art('iw' + f, IGEL_WALK[f]);
      const x = Math.round(w.x), y = Math.round(g.binTop - c.height + 1);
      ctx.save();
      if (w.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(c, x - Math.floor(c.width / 2), y);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = sm;
  }

  lights(out: [number, number, number, number][]) {
    for (const b of this.g.balls) if (b.kind === 'laterne') out.push([b.x, b.y, b.hell ? 44 : 34, b.hell ? 0.9 : 0.7]);
  }
}
