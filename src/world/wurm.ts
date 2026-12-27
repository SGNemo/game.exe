/**
 * Runde 48: der Grabwurm im Feld (Regeln und Zahlen: data/wurm.ts, Fenster und Knopf: ui/wurm.ts).
 * Er sitzt eingerollt in einem offenen Gang. Losgeschickt taucht er ab, kommt am nächsten offenen Gang zum Ziel wieder
 * heraus und frisst eine schlängelnde Röhre durch den Stein. Läuft ohne Grafik gleich (dann gräbt er sofort von
 * selbst); alle Zeitgeber nehmen den Rest mit. Vor dem 2. Kernbruch passiert nichts, auch kein Zufallswurf.
 */
import { handLate } from '../data/hand';
import { bankOf, SLIM } from '../data/schlank';
import { canFeed, feed, FUTTER_BY_ID, meals, newWurm, WURM_MEALS, stepSelfFeed, stepWurm, type Futter, wurmArt,  wurmLen, wurmOpen, wurmOre, wurmPath, wurmReady, wurmSide, type WurmState } from '../data/wurm';
import { drawSprite } from '../assets';
import { sfx } from '../sfx';
import { BLOCK, type Field } from './field';
import type { Game } from './game';

/** Tempo in Blöcken je Sekunde, Abstand der Körperringe in Blöcken, Zeit zum Ab- und Auftauchen. */
const SPEED = 7, GAP = 0.44, DIVE = 0.45, REST = 0.6;

interface Grab { path: [number, number][]; at: number; field: Field; side: number; last: number; wait: number; blocks: number; sides: number; hand: boolean }

export class Wurm {
  /** wartet auf deinen Klick ins Feld (Knopf gedrückt) */
  aim = false;
  /** Zelle, in der er gerade eingerollt sitzt (-1 = noch kein Platz) */
  home = -1;
  /** Zellen seiner Gänge in dieser Ebene: der Nebel deckt sie auf, auch wenn fester Fels sie vom Schacht trennt */
  tunnel: number[] = [];
  private cols = 0;
  /** Fenster öffnen (setzt main.ts) */
  onOpen: (() => void) | null = null;
  private grab: Grab | null = null;
  private field: Field | null = null;
  private seekT = 0;
  private pop = 0;    // 0 = im Boden, 1 = ganz draußen
  private munch = 0;  // kaut noch so lange
  private biting = false;
  private mouse: [number, number] | null = null;
  private plan: { key: string; pts: [number, number][] } | null = null;

  constructor(private g: Game) {}

  get on(): boolean { return wurmOpen(this.g.s); }
  get state(): WurmState { return (this.g.s.run.wurm ??= SLIM ? { ...newWurm(), happen: Math.min(WURM_MEALS, bankOf(this.g.s).durch) } : newWurm()); }
  /** Hauptspiel: Steindecke durchbrochen, dahinter liegt ein Happen für ihn. */
  happen(n: number) { if (this.on) { const w = this.state; w.happen = Math.min(WURM_MEALS - meals(w), (w.happen || 0) + n); w.self = 0; } }
  get digging(): boolean { return !!this.grab; }
  reset() { this.grab = null; this.home = -1; this.aim = false; this.pop = 0; this.munch = 0; }
  /** Erz-Faktor für den Block, den er gerade frisst (sonst 1). */
  get oreMult(): number { return this.biting ? wurmOre(this.state) : 1; }

  update(dt: number) {
    if (!this.on) return;
    const g = this.g, f = g.field, w = this.state;
    if (this.cols !== f.cols) { this.cols = f.cols; this.tunnel = []; if (this.field === f) { this.grab = null; this.home = -1; } } // Feld gewachsen: Zellen-Nummern neu
    if (f !== this.field) { this.tunnel = []; this.field = f; this.grab = null; this.home = -1; this.pop = 0; this.seekT = 0; }
    if (this.munch > 0) this.munch -= dt;
    const food = stepSelfFeed(w, g.s.mats, dt);
    if (food) this.feed(food, false);
    if (f.appear < 1 || g.clearT >= 0) return;
    if (this.grab) { this.step(this.grab, dt); return; }
    const self = stepWurm(w, dt, g.headless);
    if (self) { const t = this.selfTarget(); if (t >= 0) this.dig(t); if (this.grab) return; }
    if (g.headless) return;
    this.pop = Math.min(1, this.pop + dt / DIVE);
    if ((this.seekT -= dt) <= 0) { this.seekT = 0.5; this.settle(); }
  }

  feed(f: Futter, byHand = true): boolean {
    const g = this.g, w = this.state, before = wurmArt(w);
    if (!canFeed(w, g.s.mats, f) || !feed(w, g.s.mats, f)) return false;
    this.munch = 2.2;
    if (g.headless) return true;
    const [x, y] = this.pos() ?? [0, 0], now = wurmArt(w), d = FUTTER_BY_ID[f];
    if (this.home >= 0) { g.float(x, y - 16, 'Mampf!', '#ffd9a0', 8); g.sparkle(x, y - 6, 5); }
    if (byHand) sfx('pop', 0.8);
    if (now !== before) g.rewards.toast({ text: `Er ist jetzt ein ${d.art}!`, sub: `Er ${d.effect}.`, color: '#ffcf8a' });
    else if (!byHand) g.rewards.toast({ text: 'Der Grabwurm hat gefressen', sub: `${d.name}: ${d.effect}`, color: '#ffcf8a' });
    return true;
  }

  // ------------------------------------------------------------------ graben
  private open(i: number, f = this.g.field): boolean { return i >= 0 && !f.isAlive(i) && !f.solid[i] && !f.isChasm(i); }
  private reach(side: number): boolean { return side === 0 || (Math.abs(side) === 1 && this.g.field.wing.open[side < 0 ? 0 : 1]); }

  /** Von selbst: dort, wo die Krümel am härtesten Block sitzen (hilft an Wänden), sonst der härteste freie Block. */
  private selfTarget(): number {
    const g = this.g, f = g.field;
    let best = -1, hp = -1;
    const pick = (i: number) => {
      if (i < 0 || !f.isMinable(i) || f.decke(i) >= 0 || !this.reach(f.sideOf(i))) return;
      const h = f.hp[f.anchor(i)];
      if (h > hp) { hp = h; best = i; }
    };
    for (const k of g.krumel) pick(k.target);
    if (best < 0) for (const i of g.exposed()) pick(i);
    return best;
  }

  /** Weg zum Ziel: Start = nächster offener Gang auf derselben Seite. */
  private route(target: number, hand = false): { path: [number, number][]; side: number } | null {
    const f = this.g.field, w = this.state;
    if (target < 0) return null;
    const tx = f.x(target), ty = f.y(target), side = f.sideOf(target);
    if (!this.reach(side)) return null;
    let s = -1, sd = Infinity;
    for (let i = 0; i < f.hp.length; i++) {
      if (!this.open(i, f) || f.sideOf(i) !== side) continue;
      const d = (f.x(i) - tx) ** 2 + (f.y(i) - ty) ** 2;
      if (d < sd && (this.g.headless || !this.g.fog.hidden(i))) { sd = d; s = i; }
    }
    // noch kein Gang offen: von oben durch die erste Reihe
    const sx = s >= 0 ? f.x(s) : tx, sy = s >= 0 ? f.y(s) : 0;
    let x0 = tx, x1 = tx;
    while (x0 > 0 && f.side(x0 - 1, ty) === side) x0--;
    while (x1 < f.cols - 1 && f.side(x1 + 1, ty) === side) x1++;
    return { path: wurmPath(sx, sy, tx, ty, wurmLen(w, hand, handLate(this.g.s.kern.count)), { x0: Math.min(x0, sx), x1: Math.max(x1, sx), rows: f.rows }, w.digs + 1), side };
  }

  /** Losschicken. `target` = Zelle im Feld. */
  dig(target: number, byHand = false): boolean {
    const w = this.state;
    if (!this.on || this.grab || !wurmReady(w)) return false;
    const r = this.route(target, byHand);
    if (!r) return false;
    this.grab = { path: r.path, at: 0, field: this.g.field, side: r.side, last: -1, wait: this.home >= 0 ? DIVE : 0, blocks: 0, sides: 0, hand: byHand };
    w.load = 0;
    w.digs++;
    this.aim = false;
    this.plan = null;
    if (!this.g.headless) {
      sfx('portal', 0.7);
      // von Hand geschickt und zu weit weg zum Zusehen: Kamera fährt ran
      const [mx, my] = r.path[Math.floor(r.path.length / 2)];
      if (byHand && this.g.zoom < 3) this.g.zoomTo(this.g.field.left + mx * BLOCK, my * BLOCK, 3);
    }
    return true;
  }

  /** Einen Block fressen: normale Blöcke immer ganz, Fels und Gesperrtes nie. true = Block weg. */
  private bite(q: Grab, i: number): boolean {
    const g = this.g, f = q.field, b0 = g.s.totals.blocks;
    this.biting = true;
    try { g.hit(i, f.hp[f.anchor(i)] * 1e3); } finally { this.biting = false; }
    q.blocks += g.s.totals.blocks - b0;
    const gone = !f.isAlive(i);
    if (gone && !g.headless && f === g.field) this.tunnel.push(i);
    return gone;
  }

  private step(q: Grab, dt: number) {
    const g = this.g, f = q.field, w = this.state;
    if (q.wait > 0) { q.wait -= dt; if (q.wait > 0) return; dt = -q.wait; q.wait = 0; this.home = -1; }
    const end = q.path.length - 1, from = Math.floor(q.at);
    q.at += dt * SPEED * 4; // vier Wegpunkte je Block
    for (let n = from; n <= Math.min(end, Math.floor(q.at)); n++) {
      const [px, py] = q.path[n], i = f.at(Math.floor(px), Math.floor(py));
      if (i < 0 || i === q.last) continue;
      if (f.isAlive(i) && f.decke(i) >= 0) { q.at = end + REST * SPEED * 4; break; } // eine Steindecke ist ihm zu hart: die müssen die Krümel brechen
      // schräger Schritt: eine Ecke mitfressen, sonst wäre der Gang nicht durchgängig
      if (q.last >= 0 && f.x(i) !== f.x(q.last) && f.y(i) !== f.y(q.last)) {
        const a = f.at(f.x(i), f.y(q.last)), b = f.at(f.x(q.last), f.y(i)), c = a >= 0 && !f.solid[a] ? a : b;
        if (c >= 0 && f.isAlive(c) && f.decke(c) < 0 && f.sideOf(c) === q.side) this.bite(q, c);
        if (g.field !== f || g.clearT >= 0) break;
      }
      q.last = i;
      if (f.sideOf(i) !== q.side || !f.isAlive(i)) continue;
      const [cx, cy] = f.center(i);
      if (!g.headless && g.onScreen(cx, cy)) { g.chips(cx, cy, '#b08a70', 3); if (n % 8 < 2) sfx('break', 0.7); }
      this.bite(q, i);
      // breiter Gang: abwechselnd links und rechts, gleichmäßig über den Weg verteilt
      const due = Math.min(wurmSide(w, q.hand, handLate(g.s.kern.count)), Math.ceil(n / end * wurmSide(w, q.hand, handLate(g.s.kern.count))));
      const [bx, by] = q.path[Math.max(0, n - 2)], flat = Math.abs(px - bx) >= Math.abs(py - by);
      for (const d of q.sides % 2 ? [1, -1] : [-1, 1]) {
        if (q.sides >= due || g.field !== f || g.clearT >= 0) break;
        const x = f.x(i) + (flat ? 0 : d), y = f.y(i) + (flat ? d : 0);
        if (x < 0 || x >= f.cols || y < 0 || y >= f.rows) continue;
        const s = f.at(x, y);
        if (s >= 0 && f.isAlive(s) && f.decke(s) < 0 && f.sideOf(s) === q.side && this.bite(q, s)) q.sides++;
      }
      if (g.field !== f || g.clearT >= 0) break; // Ebene geschafft
    }
    if (q.at < end + REST * SPEED * 4 && g.clearT < 0) return;
    w.blocks += q.blocks;
    this.grab = null;
    this.pop = 1;
    this.seekT = 0;
    const [ex, ey] = q.path[end], i = f.at(Math.floor(ex), Math.floor(ey));
    this.home = this.open(i, f) ? i : -1;
    if (g.headless || g.clearT >= 0) return;
    this.settle();
    const [hx, hy] = this.pos() ?? [f.left + ex * BLOCK, ey * BLOCK];
    if (q.blocks) g.float(hx, hy - 18, `${q.blocks} Blöcke gefressen`, '#ffcf8a', q.hand ? 10 : 8);
    else g.float(hx, hy - 18, 'Uff, harter Stein!', '#ffcf8a', 8);
  }

  // ------------------------------------------------------------------ Platz, Klick
  /** Einen Platz mit Boden suchen: fällt nach unten, bis etwas trägt; sonst nahe den Krümeln. */
  private settle() {
    const g = this.g, f = g.field;
    const floor = (i: number) => { const u = i + f.cols; return f.y(i) === f.rows - 1 || !this.open(u, f); };
    let i = this.home;
    if (i >= 0 && this.open(i, f)) {
      while (!floor(i)) i += f.cols;
      this.home = i;
      return;
    }
    let kx = 0, ky = 0, n = 0;
    for (const k of g.krumel) if (k.y > 0 && k.y < f.height) { kx += k.x; ky += k.y; n++; }
    if (n) { kx /= n; ky /= n; }
    let best = -1, bd = Infinity;
    for (let j = 0; j < f.hp.length; j++) {
      if (!this.open(j, f) || f.sideOf(j) !== 0 || f.y(j) < 1 || !floor(j) || g.fog.hidden(j)) continue;
      // nicht mitten im Schacht: dort klettern alle durch
      const x = f.x(j), [cx, cy] = f.center(j), d = Math.hypot(cx - kx, cy - ky) + (x >= f.shaftX0 - 1 && x <= f.shaftX1 + 1 ? 60 : 0);
      if (d < bd) { bd = d; best = j; }
    }
    if (best !== this.home) this.pop = 0;
    this.home = best;
  }

  /** Mitte des Kopfs in Welt-Punkten (null = nicht zu sehen). */
  pos(): [number, number] | null {
    const f = this.g.field;
    if (this.grab && this.grab.wait <= 0) { const p = this.grab.path[Math.min(this.grab.path.length - 1, Math.floor(this.grab.at))]; return [f.left + p[0] * BLOCK, p[1] * BLOCK]; }
    if (this.home < 0) return null;
    const [x, y] = f.center(this.home);
    return [x, y + 1];
  }
  hit(x: number, y: number): boolean {
    if (!this.on) return false;
    const p = this.pos();
    return !!p && Math.abs(x - p[0]) < 13 && y > p[1] - 14 && y < p[1] + 10;
  }
  /** Geht dieser Klick an den Wurm? */
  takes(x: number, y: number): boolean { return this.aim || this.hit(x, y); }
  /** Klick ins Bild. Beim Zielen gilt der nächste Klick ins Feld, ein Klick daneben bricht ab. */
  click(x: number, y: number): boolean {
    if (!this.on) return false;
    if (this.aim) {
      const f = this.g.field, i = f.indexAt(x, y);
      this.aim = false;
      if (i < 0 || y < 0) return false;
      if (this.dig(i, true)) return true;
      this.g.float(x, y - 10, 'Da komme ich nicht hin', '#ffcf8a', 8);
      return true;
    }
    if (this.hit(x, y)) { this.onOpen?.(); return true; }
    return false;
  }
  hover(x: number, y: number): boolean {
    this.mouse = [x, y];
    if (this.aim) return this.g.field.indexAt(x, y) >= 0;
    return this.hit(x, y);
  }

  // ------------------------------------------------------------------ Bild
  render(ctx: CanvasRenderingContext2D) {
    if (!this.on) return;
    const g = this.g, f = g.field, w = this.state, art = wurmArt(w);
    if (this.aim) this.renderPlan(ctx);
    const rings = 4 + meals(w);
    const ring = (x: number, y: number, k: number) => {
      const tail = k === rings;
      drawSprite(ctx, 'wurm', tail ? `${art}_tail` : `${art}_body`, 0, Math.round(x), Math.round(y), { frame: tail ? 0 : k > rings * 0.75 ? 2 : k > rings * 0.4 ? 1 : 0 });
    };
    const q = this.grab;
    if (q && q.wait <= 0 && q.field === f) {
      const end = q.path.length - 1, P = (d: number) => { const n = Math.max(0, Math.min(end, d)); const p = q.path[Math.floor(n)]; return [f.left + p[0] * BLOCK, p[1] * BLOCK]; };
      const head = Math.min(end, q.at);
      const [hx, hy] = P(head);
      if (!g.inView(hx, hy, 160)) return;
      // Ringe vom Schwanz nach vorn; was noch nicht aus dem Gang gekommen ist, bleibt unsichtbar
      for (let k = rings; k >= 1; k--) {
        const d = q.at - k * GAP * 4 * (q.at > end ? Math.max(0.35, 1 - (q.at - end) / (REST * SPEED * 4)) : 1);
        if (d < 0) continue;
        const [x, y] = P(d);
        ring(x, y, k);
      }
      const [bx, by] = P(head - 3), dx = hx - bx, dy = hy - by;
      const dir = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'down' : 'up';
      drawSprite(ctx, 'wurm', `${art}_${dir}`, g.time, Math.round(hx), Math.round(hy), { flip: dir === 'side' && dx < 0 });
      g.ambience.lights.push([hx, hy, 34]);
      return;
    }
    if (this.home < 0) return;
    const [cx, cy] = f.center(this.home);
    if (!g.inView(cx, cy, 40)) return;
    // Ab- und Auftauchen: er rutscht in den Boden, unterhalb der Bodenkante wird abgeschnitten
    const out = q ? Math.max(0, q.wait / DIVE) : this.pop, sink = Math.round((1 - out) * 22);
    const foot = cy + BLOCK / 2, sd = f.x(this.home) * BLOCK + f.left > 0 ? -1 : 1, br = Math.round(Math.sin(g.time * 1.6) * 0.6);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 40, foot - 60, 80, 60); ctx.clip();
    // eingerollt: hinten zwei Lagen Ringe, der Schwanz schaut heraus
    const n = Math.min(rings, 9);
    for (let k = n; k >= 1; k--) {
      const layer = k > 5 ? 1 : 0, c = layer ? k - 6 : k - 1;
      ring(cx + sd * (layer ? 3 + c * 4 : -3 + c * 4), foot - 5 - layer * 5 + sink + (k % 2 ? br : 0), k === n ? rings : k);
    }
    const anim = this.munch > 0 ? 'eat' : 'idle';
    drawSprite(ctx, 'wurm', `${art}_${anim}`, g.time, Math.round(cx - sd * 3), Math.round(foot - 12 + sink + br), {});
    ctx.restore();
    // Erdkrümel am Rand, solange er halb im Boden steckt
    if (sink > 2) { ctx.fillStyle = '#4a3226'; for (let k = 0; k < 7; k++) ctx.fillRect(Math.round(cx - 11 + k * 3.4), Math.round(foot - 2 - (k % 3)), 3, 2 + (k % 3)); }
    else if (wurmReady(w)) this.bubble(ctx, Math.round(cx - sd * 3), Math.round(foot - 27 + br));
    g.ambience.lights.push([cx, cy - 6, 26]);
  }

  /** Kleine Sprechblase: er hat ausgeruht und will graben. */
  private bubble(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.fillStyle = '#120c1c'; ctx.fillRect(x - 6, y - 10, 13, 11); ctx.fillRect(x - 1, y + 1, 3, 2);
    ctx.fillStyle = '#eee0c4'; ctx.fillRect(x - 5, y - 9, 11, 9); ctx.fillRect(x, y, 1, 2);
    // Pfeil nach unten
    ctx.fillStyle = '#8a4c20'; ctx.fillRect(x - 1, y - 8, 3, 3); ctx.fillRect(x - 3, y - 5, 7, 1); ctx.fillRect(x - 2, y - 4, 5, 1); ctx.fillRect(x - 1, y - 3, 3, 1); ctx.fillRect(x, y - 2, 1, 1);
  }

  /** Beim Zielen: Punkte zeigen, wo der Gang entlanggeht. */
  private renderPlan(ctx: CanvasRenderingContext2D) {
    const m = this.mouse, f = this.g.field;
    if (!m) return;
    const i = f.indexAt(m[0], m[1]);
    if (i < 0) return;
    const key = `${i}|${this.state.digs}|${wurmLen(this.state)}|${f.alive}`;
    if (this.plan?.key !== key) this.plan = { key, pts: this.route(i, true)?.path ?? [] };
    const off = Math.floor(this.g.time * 6) % 4;
    for (let n = off; n < this.plan.pts.length; n += 4) {
      const [x, y] = this.plan.pts[n], X = Math.round(f.left + x * BLOCK), Y = Math.round(y * BLOCK);
      ctx.fillStyle = '#120c1c'; ctx.fillRect(X - 2, Y - 2, 5, 5);
      ctx.fillStyle = '#ffcf6a'; ctx.fillRect(X - 1, Y - 1, 3, 3);
    }
  }
}
