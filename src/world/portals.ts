/**
 * Krümel-Portale (Runde 13 „Tiefe & Wege“): im großen Feld springen Krümel durch leuchtende Portale,
 * statt ewig zu laufen oder zu fliegen.
 * - Ein Steinbogen im Schacht (Dorf-Seite) und schwebende Ringe auf offenen Zellen im Feld (Anzahl je Stufe).
 * - Die Ringe stellen sich von selbst weit auseinander auf, sobald dort Platz frei gegraben ist.
 * - Wegsuche (game.retarget / pathHome) nutzt sie als Abkürzung: Bogen ↔ Ring und Ring ↔ Ring kosten PORTAL_HOP Zellen.
 * - Ein Sprung: Krümel tritt in den Wirbel, ist kurz weg (portalTime) und kommt am anderen Portal heraus.
 * Optik nur sanftes Leuchten und ein drehender Wirbel, kein Blinken. Zahlen: data/portals.ts.
 */
import type { Game, Krumel } from './game';
import { bigField, PORTAL_BUILD, PORTAL_GAP, portalCount, portalTime } from '../data/portals';
import { isUnlocked } from '../data/unlocks';
import { drawSprite, hasAnim } from '../assets';
import { glowPx } from './glow';
import { FX } from './fx';

const rnd = Math.random;

export class Portals {
  /** Feld-Zellen mit einem Ring (Index im Feld). */
  cells: number[] = [];
  /** Restzeit des Aufbaus je Ring (s); erst bei 0 benutzbar. */
  private born: number[] = [];
  /** Markierung je BFS-Zelle (Feld-Index + Feldbreite) für die Wegsuche. */
  mark = new Uint8Array(0);
  private fieldRef: unknown = null;
  private colsRef = 0;
  private placeT = 0;
  /** Aus (nur Messen: Bot mit NOPORTAL=1). */
  off = false;
  /** Sprünge seit Spielstart (nur zum Messen, nicht gespeichert). */
  jumps = 0;
  /** Bogen im Schacht: wie weit aufgebaut (0..1). */
  private gateUp = 0;

  constructor(private g: Game) {}

  private get lvl() { return this.g.s.upgrades.portal || 0; }

  /** Wirken die Portale gerade? (gekauft, freigeschaltet, großes Feld, Feld fertig aufgebaut) */
  get active(): boolean {
    const f = this.g.field;
    return !this.off && this.lvl > 0 && isUnlocked(this.g.s, 'portal') && bigField(f.mainCols, f.rows) && f.appear >= 1;
  }

  /** Sprung-Dauer in s. */
  get dur() { return Math.max(0.4, portalTime(this.lvl)); }

  /** Stand-Punkt am Bogen im Schacht (Welt-Koordinaten): oben in der Mitte des Schachts (unter dem Schild), zwischen den Fackeln. */
  get gateX() { return (this.g.field.shaftX0 + this.g.field.shaftX1) / 2; }
  get gateY() { return -36; }
  /** Bogen benutzbar? */
  get gateReady() { return this.gateUp >= 1; }

  /** Ringe, die fertig aufgebaut sind (Feld-Indizes). */
  usable(): number[] {
    if (!this.active || !this.gateReady) return [];
    const out: number[] = [];
    for (let n = 0; n < this.cells.length; n++) if (this.born[n] <= 0) out.push(this.cells[n]);
    return out;
  }

  private reset() {
    this.cells = []; this.born = [];
    this.fieldRef = this.g.field; this.colsRef = this.g.field.cols;
    this.mark = new Uint8Array((this.g.field.rows + 1) * this.g.field.cols);
  }

  update(dt: number) {
    const g = this.g, f = g.field;
    if (f !== this.fieldRef || f.cols !== this.colsRef || this.mark.length !== (f.rows + 1) * f.cols) this.reset();
    if (!this.active) { this.gateUp = 0; if (this.cells.length) this.reset(); return; }
    if (this.gateUp < 1) {
      const was = this.gateUp;
      this.gateUp = Math.min(1, this.gateUp + dt / PORTAL_BUILD);
      if (was < 1 && this.gateUp >= 1 && !g.headless) { g.sparkle(this.gateX, this.gateY - 8, 10); g.float(this.gateX, this.gateY - 26, 'Portal!', '#c8b4ff', 8); }
    }
    // Ring wieder zugeschüttet (Einsturz, Lava erstarrt ...): weg damit, ein neuer kommt woanders hin
    for (let n = this.cells.length - 1; n >= 0; n--) {
      if (!f.isOpen(this.cells[n])) { this.mark[this.cells[n] + f.cols] = 0; this.cells.splice(n, 1); this.born.splice(n, 1); continue; }
      if (this.born[n] > 0) {
        this.born[n] -= dt;
        if (this.born[n] <= 0 && !g.headless) { const [x, y] = f.center(this.cells[n]); g.sparkle(x, y, 8); g.float(x, y - 16, 'Portal!', '#c8b4ff', 8); }
      }
    }
    this.placeT -= dt;
    if (this.placeT <= 0) {
      this.placeT += 1.5;
      if (this.placeT < 0) this.placeT = 0;
      if (this.cells.length < portalCount(this.lvl)) this.place();
    }
  }

  /** Einen neuen Ring auf eine offene Zelle stellen: möglichst weit weg vom Schacht und von den anderen Ringen. */
  private place() {
    const f = this.g.field, W = f.cols, N = W * f.rows;
    const sx = Math.floor(W / 2);
    let best = -1, bestSc = -Infinity;
    for (let i = 0; i < N; i++) {
      if (!f.isOpen(i) || f.pocketLock[i] || f.isChasm(i)) continue;
      const x = i % W, y = (i - x) / W;
      let d = x - sx < 0 ? sx - x + y + 1 : x - sx + y + 1; // Abstand zum Schachtboden
      for (const c of this.cells) { const cx = c % W, cy = (c - cx) / W; d = Math.min(d, Math.abs(cx - x) + Math.abs(cy - y)); }
      if (d < PORTAL_GAP) continue;
      const sc = d + rnd() * 3;
      if (sc > bestSc) { bestSc = sc; best = i; }
    }
    if (best < 0) return;
    this.cells.push(best);
    this.born.push(PORTAL_BUILD);
    this.mark[best + W] = 1;
  }

  /** Wegpunkt erreicht: zum nächsten, oder (am Portal) den Sprung beginnen. */
  next(k: Krumel) {
    if (k.tpAt === k.pi && k.tpPath === k.path) {
      k.tpAt = -1;
      k.tpT = this.dur;
      k.tpJ = false;
      this.jumps++;
      k.vx = 0; k.vy = 0;
      if (!this.g.headless) this.swirl(k.x, k.y, true);
    }
    k.pi++;
  }

  /** Während eines Sprungs: Krümel ist im Wirbel (unsichtbar), zur Hälfte wechselt er das Portal. true = noch im Sprung. */
  tick(k: Krumel, dt: number): boolean {
    k.tpT = (k.tpT || 0) - dt;
    k.mining = false;
    k.vx = 0; k.vy = 0;
    if (!k.tpJ && k.tpT <= this.dur / 2) {
      k.tpJ = true;
      const gx = k.path[k.pi * 2], gy = k.path[k.pi * 2 + 1];
      if (gx !== undefined) { k.x = gx; k.y = gy; }
      if (!this.g.headless) { this.swirl(k.x, k.y, false); this.g.curios.onPortal(k.x, k.y, this.g.nameOf(k)); }
    }
    return k.tpT > 0;
  }

  /** Kleine Wirbel-Partikel: beim Eintreten nach innen, beim Herauskommen nach außen. */
  private swirl(x: number, y: number, inward: boolean) {
    const g = this.g, n = Math.max(3, Math.round(8 * FX.count));
    for (let m = 0; m < n; m++) {
      const a = (m / n) * Math.PI * 2 + rnd() * 0.4, r = inward ? 12 : 2, sp = inward ? -26 : 30;
      g.parts.length < FX.cap && g.parts.push({ k: 'dot', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * sp - Math.sin(a) * 18, vy: Math.sin(a) * sp + Math.cos(a) * 18,
        life: 0.45, max: 0.45, color: m % 2 ? '#c8b4ff' : '#8af2e2', size: 1, grav: 0 });
    }
  }

  render(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    const g = this.g, f = g.field, t = g.time, v = g.view;
    const ok = hasAnim('portal', 'ring');
    // Bogen im Schacht
    if (this.gateUp > 0 && g.inView(this.gateX, this.gateY - 8, 40)) {
      const a = Math.min(1, this.gateUp * 1.4);
      glowPx(ctx, this.gateX, this.gateY - 8, 22, 'void', 0.5 * a);
      g.ambience.lights.push([this.gateX, this.gateY - 8, 26 * a]);
      if (ok) drawSprite(ctx, 'portal', this.gateUp >= 1 ? 'gate' : 'off', t, this.gateX, this.gateY - 6, { alpha: a });
      else this.fallback(ctx, this.gateX, this.gateY - 6, 12, a);
    }
    for (let n = 0; n < this.cells.length; n++) {
      const [x, y0] = f.center(this.cells[n]);
      if (x < v.x0 - 30 || x > v.x1 + 30 || y0 < v.y0 - 30 || y0 > v.y1 + 30) continue;
      const up = Math.min(1, 1 - this.born[n] / PORTAL_BUILD);
      const y = y0 + Math.sin(t * 1.3 + n * 2.1) * 1.2; // schwebt ruhig auf und ab
      glowPx(ctx, x, y, 18 + 4 * up, 'void', 0.45 * up);
      g.ambience.lights.push([x, y, 24 * up]);
      if (ok) {
        if (up < 1) {
          // Aufbau: Ring wächst aus einem Lichtpunkt
          ctx.save(); ctx.translate(x, y); ctx.scale(up, up);
          drawSprite(ctx, 'portal', 'off', t, 0, 0, { alpha: 0.4 + 0.6 * up, smooth: true });
          ctx.restore();
        } else drawSprite(ctx, 'portal', 'ring', t + n * 0.37, x, y);
      } else this.fallback(ctx, x, y, 10 * up, up);
    }
  }

  /** Ohne Sprite: einfacher Ring aus Kreisen. */
  private fallback(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
    if (r <= 0) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#5c5070'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6a4ab8'; ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** Für Tests im Browser: sofort Ringe aufstellen. */
  fill() { for (let n = 0; n < 40 && this.cells.length < portalCount(this.lvl); n++) this.place(); this.born = this.born.map(() => 0); this.gateUp = 1; }
}
