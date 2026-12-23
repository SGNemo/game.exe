// Holz und Bauen im Feld: Bäume in Höhlen fällen, Leitern/Brücken/Trampoline bauen,
// unabbaubaren Fels zeichnen und markierte Blöcke (Krümel graben dorthin).
// game.ts ruft nur ein paar Haken auf: moveMult, maybeBuild, scoreBias, onTree, onBreak, render, lights.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { fmt } from '../format';
import { sfx, wsfx } from '../sfx';
import { foersterMult } from '../data/werkhof';
import { TRAMP_GLIBBER, TRAMP_WOOD, LADDER_COST, BRIDGE_COST, TREE_REGROW_SEC } from '../data/build';
import { BLOCK, BRIDGE, LADDER, TRAMPOLINE, type Field } from './field';
import { glow } from './glow';
import type { Game } from './game';

const rnd = Math.random;
/** Baumstumpf nach dem Fällen (nur Deko) */
export const STUMP = 4;
const TREE_VARIANTS = ['tree_a', 'tree_b', 'tree_c'];
/** Runde 17: längste Leiter bzw. Brücke, die ein Krümel auf einmal baut */
const LADDER_MAX = 10, BRIDGE_MAX = 7;
/** Alle so viele Sekunden nach verlorenen Bauten schauen */
export const TIDY_SEC = 2;

/**
 * Bauten ohne Halt (rein, getestet): Leiter-Stück ohne Boden unter dem Fuß oder fast ohne Wand daneben,
 * Brücke mit einem Ende in der Luft (weder Wand noch Boden noch Leiter/Brücke).
 */
export function lostBuilds(f: Field): number[] {
  const out: number[] = [];
  const C = f.cols, R = f.rows;
  const blocked = (x: number, y: number) => x < 0 || x >= C || y >= R || (y >= 0 && !f.isOpen(f.at(x, y)));
  for (let x = 0; x < C; x++) {
    for (let y = 0; y < R; y++) {
      if (f.build[f.at(x, y)] !== LADDER) continue;
      let bot = y;
      while (bot + 1 < R && f.build[f.at(x, bot + 1)] === LADDER) bot++;
      const below = bot + 1 < R ? f.build[f.at(x, bot + 1)] : 0;
      const grounded = blocked(x, bot + 1) || below === BRIDGE;
      let wall = 0;
      for (let yy = y; yy <= bot; yy++) if (blocked(x - 1, yy) || blocked(x + 1, yy)) wall++;
      const n = bot - y + 1;
      if (!grounded || wall * 4 < n) for (let yy = y; yy <= bot; yy++) out.push(f.at(x, yy));
      y = bot;
    }
  }
  const anchored = (x: number, y: number) => {
    if (blocked(x, y)) return true;
    const b = f.build[f.at(x, y)];
    return b === LADDER || blocked(x, y + 1) || (y + 1 < R && f.build[f.at(x, y + 1)] !== 0);
  };
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < C; x++) {
      if (f.build[f.at(x, y)] !== BRIDGE) continue;
      let r = x;
      while (r + 1 < C && f.build[f.at(r + 1, y)] === BRIDGE) r++;
      if (!anchored(x - 1, y) || !anchored(r + 1, y)) for (let xx = x; xx <= r; xx++) out.push(f.at(xx, y));
      x = r;
    }
  }
  return out;
}

/** Was build.ts von einem Krümel braucht. */
export interface Walker {
  x: number; y: number; vx: number; vy: number;
  rest: number; restMax: number; placing?: boolean;
  phase: number; climbing: boolean; mining: boolean; target: number;
  boing?: number;
}

interface FallingTree { x: number; y: number; t: number; dir: number; v: string }

export class Builder {
  private falling: FallingTree[] = [];
  private bounce = new Map<number, number>();
  private field: Field | null = null;
  /** Bau-Hinweis nur ab und zu als Text, sonst wird es zu wuselig */
  private msgT = 0;

  constructor(private g: Game) {}

  get wood() { return this.g.s.mats.holz || 0; }
  get glibber() { return this.g.s.mats.glibber || 0; }
  private pay(holz: number, glibber = 0) {
    const m = this.g.s.mats;
    m.holz = (m.holz || 0) - holz;
    if (glibber) m.glibber = (m.glibber || 0) - glibber;
  }

  /** Baumstümpfe, die neu austreiben: Zelle -> Sekunden bis dahin */
  private regrow = new Map<number, number>();
  /** nur Optik: neu gebaute Teile erscheinen nacheinander (Zelle -> Sekunden bis dahin) */
  private grow = new Map<number, number>();
  private scanT = 0;
  private tidyT = 0;

  private sync() {
    if (this.field !== this.g.field) { this.field = this.g.field; this.falling = []; this.bounce.clear(); this.regrow.clear(); this.grow.clear(); this.scanT = 0; }
  }

  /** Stümpfe treiben nach TREE_REGROW_SEC neu aus (auch nach dem Laden: Stümpfe ohne Zeitgeber bekommen einen). */
  private updateRegrow(dt: number) {
    const g = this.g, f = g.field;
    if ((this.scanT -= dt) <= 0) {
      this.scanT = 5;
      for (let i = 0; i < f.build.length; i++) if (f.build[i] === STUMP && f.hp[i] <= 0 && !this.regrow.has(i)) this.regrow.set(i, TREE_REGROW_SEC * foersterMult(this.g.s.upgrades.foerster || 0) * (0.8 + 0.4 * rnd()));
    }
    for (const [i, left] of this.regrow) {
      if (f.build[i] !== STUMP || f.hp[i] > 0) { this.regrow.delete(i); continue; }
      if (left - dt > 0) { this.regrow.set(i, left - dt); continue; }
      // nicht in einen Krümel hineinwachsen: kurz warten
      if (g.krumel.some(k => f.indexAt(k.x, k.y) === i)) { this.regrow.set(i, 3); continue; }
      this.regrow.delete(i);
      if (!f.regrowTree(i)) continue;
      if (!g.headless) {
        const [x, y] = f.center(i);
        g.chips(x, y, '#6ee0a0', 8);
        if (g.onScreen(x, y)) g.float(x, y - 14, 'Baum wächst nach', '#8af07a', 7);
      }
    }
  }

  /** Runde 23 (Feedback der Person: Bauten sehen verloren aus): Leitern und Brücken, die durch das Graben ihren Halt verloren haben, bauen die Krümel ab. */
  private tidy() {
    const g = this.g, f = g.field;
    const lost = lostBuilds(f).filter(i => !this.grow.has(i));
    for (const i of lost) {
      f.build[i] = 0;
      if (g.headless) continue;
      const [x, y] = f.center(i);
      if (g.onScreen(x, y)) g.chips(x, y, '#c08a50', 4);
    }
  }

  // ---------------- Bewegung ----------------
  /** Tempo-Faktor für einen Krümel im Feld (Leiter, Brücke, Trampolin-Schwung). */
  moveMult(k: Walker, dx: number, dy: number): number {
    const f = this.g.field, b = this.g.st.build;
    if (k.y < 0) return 1;
    const c = f.indexAt(k.x, k.y);
    if (c < 0 || !f.isOpen(c)) return 1;
    const here = f.build[c];
    const vertical = Math.abs(dy) > Math.abs(dx) * 1.2;
    if (vertical && dy < 0 && here === TRAMPOLINE && b.tramp && !(k.boing && k.boing > 0.6)) {
      k.boing = 1.1;
      this.bounce.set(c, 0.5);
      const [x, y] = f.center(c);
      if (this.g.onScreen(x, y)) {
        sfx('bumper', 0.8 + rnd() * 0.3);
        if (this.g.time - this.msgT > 1.5) { this.msgT = this.g.time; this.g.float(x, y - 10, 'boing!', '#8af07a', 7); }
      }
      this.g.ring(x, y + 4, '#8af07a', 10);
    }
    if (vertical && dy < 0 && k.boing && k.boing > 0 && b.tramp) return b.tramp;
    if (vertical && here === LADDER && b.ladder) return b.ladder;
    if (!vertical && here === BRIDGE && b.bridge) return b.bridge;
    return 1;
  }

  /**
   * Unterwegs im Feld: ab und zu baut ein Krümel. Runde 17 (Wunsch der Person: nicht wahllos, lieber verbinden):
   * Leitern stehen immer unten auf dem Boden (oder auf einer Leiter), gehen an einer Wand hoch bis zur Decke und
   * nie dicht neben einer anderen; Brücken überspannen eine ganze Lücke von Kante zu Kante, sonst keine.
   * Ein Bau setzt alle Teile auf einmal, sichtbar wachsen sie Stück für Stück vom Krümel aus.
   */
  maybeBuild(k: Walker, dt: number) {
    const f = this.g.field, st = this.g.st, b = st.build;
    if (k.mining || k.rest > 0 || k.y < BLOCK / 2 || f.appear < 1) return;
    if (!b.ladder && !b.bridge && !b.tramp) return;
    if (rnd() > dt * 0.7 * b.buildRate) return;
    const c = f.indexAt(k.x, k.y);
    if (c < 0 || !f.isOpen(c)) return;
    const x = f.x(c), y = f.y(c);
    const below = f.at(x, y + 1);
    const vertical = Math.abs(k.vy) > Math.abs(k.vx) * 1.2;
    let type = 0, cells: number[] = [];
    // mit Trampolin-Bau und Glibber: etwas Holz fürs nächste Trampolin zurücklegen
    // … und Holz für eine wartende Hängebrücke der Expedition (sonst frisst der Kleinkram alles auf)
    const reserve = (b.tramp && this.glibber >= TRAMP_GLIBBER ? TRAMP_WOOD : 0) + this.g.expedition.woodReserve();
    if (b.tramp && vertical && k.vy < 0 && (f.build[c] === 0 || f.build[c] === LADDER) && this.wood >= TRAMP_WOOD && this.glibber >= TRAMP_GLIBBER
      && (below < 0 || !f.isOpen(below)) && this.openRun(f, x, y) >= 4 && !this.trampNear(f, c)) { type = TRAMPOLINE; cells = [c]; }
    else if (f.build[c] !== 0) return;
    else if (b.ladder && vertical) { type = LADDER; cells = this.planLadder(f, x, y, Math.floor((this.wood - reserve) / LADDER_COST)); }
    else if (b.bridge && !vertical && Math.abs(k.vx) > 5 && below >= 0 && f.isOpen(below)) { type = BRIDGE; cells = this.planBridge(f, x, y, Math.floor((this.wood - reserve) / BRIDGE_COST)); }
    if (!type || !cells.length) return;
    if (type === TRAMPOLINE) this.pay(TRAMP_WOOD, TRAMP_GLIBBER);
    else this.pay((type === LADDER ? LADDER_COST : BRIDGE_COST) * cells.length);
    for (const i of cells) f.build[i] = type;
    const n = cells.length;
    k.rest = k.restMax = st.build.buildTime * (type === TRAMPOLINE ? 2 : Math.min(3, 1 + 0.3 * (n - 1)));
    k.placing = true;
    k.vx = 0; k.vy = 0;
    const [cx, cy] = f.center(c);
    if (type === TRAMPOLINE) {
      this.g.chips(cx, cy, '#c08a50', 10);
      this.g.sparkle(cx, cy, 12);
      this.g.ring(cx, cy, '#8af07a', 16);
      this.g.float(cx, cy - 12, 'Trampolin!', '#8af07a', 8);
      if (this.g.onScreen(cx, cy)) sfx('win', 1.2);
      return;
    }
    // nur Optik: Teile erscheinen nacheinander, vom Krümel aus nach außen
    if (!this.g.headless) {
      const order = cells.map(i => [i, Math.abs(f.x(i) - x) + Math.abs(f.y(i) - y)] as const).sort((a, b2) => a[1] - b2[1]);
      order.forEach(([i], j) => this.grow.set(i, (k.restMax * 0.85 * j) / n));
    }
    this.g.chips(cx, cy, '#c08a50', 5);
    this.g.sparkle(cx, cy, 3);
    if (this.g.onScreen(cx, cy)) {
      wsfx('dig', 0.7);
      if (this.g.time - this.msgT > 2.5) {
        this.msgT = this.g.time;
        this.g.float(cx, cy - 10, type === LADDER ? (n >= 3 ? 'Leiter hoch!' : 'Leiter!') : n >= 3 ? 'Brücke rüber!' : 'Brücke!', '#e0b070', 6);
      }
    }
  }

  /**
   * Leiter für die Spalte x planen: unten auf festem Boden oder auf einer Leiter, hoch bis zur Decke (höchstens
   * LADDER_MAX), an einer Wand entlang und ohne Nachbar-Leiter dicht daneben. Gibt die neuen Zellen zurück.
   */
  planLadder(f: Field, x: number, y: number, afford: number): number[] {
    if (afford < 1) return [];
    const open = (yy: number) => yy >= 0 && yy < f.rows && f.isOpen(f.at(x, yy));
    // Fuß suchen: nach unten bis zum Boden oder zu einer Leiter
    let bot = y, n = 0;
    for (;;) {
      if (bot >= f.rows - 1 || !open(bot + 1) || f.build[f.at(x, bot + 1)] === LADDER) break;
      if (f.build[f.at(x, bot + 1)] !== 0 || ++n > LADDER_MAX) return []; // hinge in der Luft
      bot++;
    }
    let top = bot;
    while (top > 0 && open(top - 1) && bot - top + 1 < LADDER_MAX && (f.build[f.at(x, top - 1)] === 0 || f.build[f.at(x, top - 1)] === LADDER)) top--;
    const onLadder = bot < f.rows - 1 && f.build[f.at(x, bot + 1)] === LADDER;
    if (bot - top + 1 < 2 && !onLadder) return [];
    let wall = 0;
    for (let yy = top; yy <= bot; yy++) {
      if (x === 0 || x === f.cols - 1 || !f.isOpen(f.at(x - 1, yy)) || !f.isOpen(f.at(x + 1, yy))) wall++;
      for (const dx of [-2, -1, 1, 2]) { const j = f.at(x + dx, yy); if (j >= 0 && f.build[j] === LADDER) return []; }
    }
    if (!onLadder && wall * 2 < bot - top + 1) return []; // mitten im Raum: keine Leiter
    const out: number[] = [];
    for (let yy = bot; yy >= top && out.length < afford; yy--) { const i = f.at(x, yy); if (f.build[i] === 0) out.push(i); else if (f.build[i] !== LADDER) break; }
    return out;
  }

  /** Brücke in Reihe y planen: die ganze Lücke von Kante zu Kante (höchstens BRIDGE_MAX), sonst nichts. */
  planBridge(f: Field, x: number, y: number, afford: number): number[] {
    if (y >= f.rows - 1) return [];
    const hole = (xx: number) => xx >= 0 && xx < f.cols && f.isOpen(f.at(xx, y)) && f.isOpen(f.at(xx, y + 1)) && f.build[f.at(xx, y)] === 0;
    let l = x, r = x;
    while (hole(l - 1) && r - l + 1 <= BRIDGE_MAX) l--;
    while (hole(r + 1) && r - l + 1 <= BRIDGE_MAX) r++;
    const n = r - l + 1;
    if (n > BRIDGE_MAX || n > afford) return [];
    // Enden: Wand, Boden zum Draufstehen oder schon eine Brücke; mindestens eine Seite begehbar
    const end = (xx: number): 0 | 1 | 2 => {
      if (xx < 0 || xx >= f.cols) return 1;
      const i = f.at(xx, y);
      if (!f.isOpen(i)) return 1;
      if (f.build[i] === BRIDGE || !f.isOpen(f.at(xx, y + 1))) return 2;
      return 0;
    };
    const el = end(l - 1), er = end(r + 1);
    if (!el || !er || (el < 2 && er < 2)) return [];
    const out: number[] = [];
    for (let xx = l; xx <= r; xx++) { const i = f.at(xx, y); if (f.build[f.at(xx, y + 1)] === LADDER || f.build[f.at(xx, y - 1)] === LADDER) return []; out.push(i); }
    return out;
  }

  /** Wie viele offene Zellen liegen senkrecht über (x, y)? */
  private openRun(f: Field, x: number, y: number) {
    let n = 0;
    for (let yy = y - 1; yy >= 0 && f.isOpen(f.at(x, yy)); yy--) n++;
    return n + (y - n - 1 < 0 ? 4 : 0); // reicht bis ganz nach oben: zählt als hoch
  }
  private trampNear(f: Field, c: number) {
    const x = f.x(c), y = f.y(c);
    for (let dy = -6; dy <= 6; dy++) for (let dx = -2; dx <= 2; dx++) { const j = f.at(x + dx, y + dy); if (j >= 0 && f.build[j] === TRAMPOLINE) return true; }
    return false;
  }

  // ---------------- Ziel-Wahl ----------------
  /** Folgt dieser Krümel den Markierungen? (fester Anteil des Schwarms) */
  follows(k: Walker) {
    const share = this.g.st.build.markShare;
    return share > 0 && this.g.field.marks.length > 0 && ((k.phase * 7.31) % 1) < share;
  }
  /** Zusatz-Punkte für einen möglichen Ziel-Block (kleiner = lieber). */
  scoreBias(k: Walker, i: number): number {
    const f = this.g.field;
    let sc = 0;
    if (f.special[i] === 'tree') sc -= this.wood < 40 ? 6 : 2;
    if (this.follows(k)) {
      const x = f.x(i), y = f.y(i);
      let dm = Infinity;
      for (const m of f.marks) dm = Math.min(dm, Math.abs(f.x(m) - x) + Math.abs(f.y(m) - y));
      sc += dm * 1.5;
      if (f.marks.includes(f.anchor(i))) sc -= 25;
    }
    return sc;
  }

  // ---------------- Bäume ----------------
  /** Baum gefällt: Holz, Blätter, der Baum kippt um, ein Stumpf bleibt. */
  onTree(i: number, x: number, y: number) {
    const g = this.g, f = g.field;
    this.sync();
    const n = g.st.build.woodPerTree;
    g.s.mats.holz = (g.s.mats.holz || 0) + n;
    f.build[i] = STUMP;
    this.falling.push({ x, y, t: 0, dir: rnd() < 0.5 ? -1 : 1, v: TREE_VARIANTS[i % TREE_VARIANTS.length] });
    g.chips(x, y, '#c08a50', 10);
    g.chips(x, y - 10, '#6ee0a0', 12);
    g.float(x, y - 16, `+${fmt(n)} Holz`, '#e0b070', 9);
    g.float(x, y - 26, 'TIMBER!', '#8af07a', 7);
    g.sparkle(x, y - 8, 8);
    if (g.onScreen(x, y)) { sfx('break', 0.45); wsfx('dig', 0.5); }
  }

  // ---------------- Markierungen ----------------
  /** Markierung an Zelle i an- oder ausschalten. Gibt eine kurze Meldung zurück (oder '' wenn nichts passiert). */
  toggleMark(i: number): string {
    const g = this.g, f = g.field, max = g.st.build.marks;
    if (!max) return 'Markieren braucht das Upgrade „Markier-Fähnchen“';
    if (i < 0 || !f.isMinable(i)) return '';
    const a = f.anchor(i);
    const [x, y] = f.center(a);
    const at = f.marks.indexOf(a);
    if (at >= 0) { f.marks.splice(at, 1); g.ring(x, y, '#ff7ab0', 8, true); sfx('click', 0.8); return 'Markierung entfernt'; }
    f.marks.push(a);
    while (f.marks.length > max) f.marks.shift();
    g.ring(x, y, '#ff7ab0', 18, true);
    g.sparkle(x, y, 8);
    sfx('coin', 0.8);
    return '';
  }

  /** Block bricht: war er markiert, gibt es eine Belohnung. Rückgabe: Loot-Faktor. */
  onBreak(i: number, x: number, y: number): number {
    const g = this.g, f = g.field;
    const at = f.marks.indexOf(i);
    if (at < 0) return 1;
    f.marks.splice(at, 1);
    g.confetti(x, y, 40);
    g.ring(x, y, '#ff7ab0', 26, true);
    g.float(x, y - 14, 'ZIEL! ×' + fmt(g.st.build.markLoot), '#ff9ad0', 10);
    if (g.onScreen(x, y)) sfx('win', 1);
    g.shake = Math.max(g.shake, 3);
    return g.st.build.markLoot;
  }

  // ---------------- Zeichnen ----------------
  update(dt: number) {
    this.sync();
    this.updateRegrow(dt);
    if ((this.tidyT -= dt) <= 0) { this.tidyT = TIDY_SEC; this.tidy(); }
    for (const k of this.g.krumel) if (k.boing && k.boing > 0) k.boing -= dt;
    for (const ft of this.falling) ft.t += dt;
    this.falling = this.falling.filter(ft => ft.t < 1.4);
    for (const [c, v] of this.bounce) { if (v - dt <= 0) this.bounce.delete(c); else this.bounce.set(c, v - dt); }
    for (const [c, v] of this.grow) {
      if (v - dt > 0) { this.grow.set(c, v - dt); continue; }
      this.grow.delete(c);
      const f = this.g.field, [x, y] = f.center(c);
      if (f.build[c] && this.g.onScreen(x, y)) { this.g.chips(x, y, '#c08a50', 3); if (rnd() < 0.4) wsfx('dig', 0.9 + rnd() * 0.3); }
    }
  }

  /** Fels, Bäume, Aufbauten und Markierungen im sichtbaren Teil des Feldes. */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time, v = g.view;
    this.sync();
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK) - 1), c1 = Math.min(f.cols - 1, Math.ceil((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK) - 2), r1 = Math.min(f.rows - 1, Math.ceil(v.y1 / BLOCK) + 1);
    // Runde 20: fester Fels als Kulisse (rockscape.ts), sonst die alten Kacheln
    const scape = g.rockscape.on && g.rockscape.render(ctx);
    for (let row = r0; row <= r1; row++) for (let i = row * f.cols + c0, ie = row * f.cols + c1; i <= ie; i++) {
      if (!f.built(i)) continue;
      const x = f.left + f.x(i) * BLOCK + BLOCK / 2, y = f.y(i) * BLOCK + BLOCK / 2;
      const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
      if (f.solid[i]) { if (!scape && !f.isChasm(i) && !f.edge[i]) this.drawRock(ctx, f, i, x, y, hh); continue; }
      if (f.special[i] === 'tree' && f.hp[i] > 0) { this.drawTree(ctx, x, y, TREE_VARIANTS[i % 3], t + (hh % 7), f.flash[i]); continue; }
      const b = f.build[i];
      if (!b || f.hp[i] > 0 || this.grow.has(i)) continue;
      if (b === LADDER) this.drawLadder(ctx, x, y, f.build[i - 1] === LADDER || f.build[i + 1] === LADDER);
      else if (b === BRIDGE) this.drawBridge(ctx, x, y, f.isOpen(f.at(f.x(i) - 1, f.y(i))) && f.build[i - 1] === BRIDGE, f.x(i) < f.cols - 1 && f.build[i + 1] === BRIDGE);
      else if (b === TRAMPOLINE) this.drawTrampAt(ctx, f, i, x, y, t);
      else if (b === STUMP) this.drawStump(ctx, x, y);
    }
    for (const ft of this.falling) this.drawFalling(ctx, ft);
  }

  /** Markierungen: Fähnchen mit pulsierendem Rahmen (Runde 18: nach dem Nebel gezeichnet, also auch im Dunkeln zu sehen). */
  renderMarks(ctx: CanvasRenderingContext2D) {
    const f = this.g.field, t = this.g.time;
    for (const m of f.marks) {
      if (!f.isAlive(m)) continue;
      const [x, y] = f.center(m);
      const s = f.isGiga(m) ? BLOCK * 2 : BLOCK;
      const ox = f.isGiga(m) ? BLOCK / 2 : 0;
      const p = 0.5 + 0.5 * Math.sin(t * 2.2 + m);
      ctx.strokeStyle = `rgba(255,122,176,${0.55 + 0.4 * p})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + ox - s / 2 + 0.5 - p, y + ox - s / 2 + 0.5 - p, s - 1 + 2 * p, s - 1 + 2 * p);
      if (hasSheet('mark')) drawSprite(ctx, 'mark', 'flag', t, x + ox, y + ox - s / 2 - 4);
      else {
        const fx = Math.round(x + ox - 2), fy = Math.round(y + ox - s / 2 - 9);
        ctx.fillStyle = '#3a2840'; ctx.fillRect(fx, fy, 1, 9);
        ctx.fillStyle = '#ff7ab0'; ctx.fillRect(fx + 1, fy, 4 + Math.round(Math.sin(t * 6 + m)), 3);
        ctx.fillStyle = '#ffd0e4'; ctx.fillRect(fx + 1, fy, 2, 1);
      }
      glow(ctx, x + ox, y + ox, 14 + 4 * p, '255,122,176', 0.35);
    }
  }

  /** Lichtpunkte für die Dunkelheit (Markierungen und Trampoline sieht man auch tief unten). */
  lights(): [number, number, number][] {
    const f = this.g.field, out: [number, number, number][] = [];
    for (const m of f.marks) { const [x, y] = f.center(m); out.push([x, y, 40]); }
    return out;
  }

  private drawRock(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number, hh: number) {
    if (hasSheet('bedrock')) { drawSprite(ctx, 'bedrock', ['rock_a', 'rock_b', 'rock_c', 'rock_d'][hh % 4], 0, x, y, { flip: (hh & 64) > 0 }); return; }
    const L = x - BLOCK / 2, T = y - BLOCK / 2;
    ctx.fillStyle = '#16101f';
    ctx.fillRect(L, T, BLOCK, BLOCK);
    // kantige Facetten, Kanten zu offenen Zellen heller
    ctx.fillStyle = '#231a31';
    ctx.fillRect(L + 2 + (hh % 3), T + 2 + ((hh >> 3) % 3), 6, 5);
    ctx.fillRect(L + 8 - ((hh >> 5) % 3), T + 9, 5, 4);
    ctx.fillStyle = '#2f2440';
    ctx.fillRect(L + 3 + (hh % 3), T + 2 + ((hh >> 3) % 3), 3, 1);
    ctx.fillRect(L + 9 - ((hh >> 5) % 3), T + 9, 2, 1);
    const xx = f.x(i), yy = f.y(i);
    ctx.fillStyle = '#433657';
    if (yy > 0 && f.isOpen(f.at(xx, yy - 1))) ctx.fillRect(L, T, BLOCK, 1);
    if (f.isOpen(f.at(xx - 1, yy))) ctx.fillRect(L, T, 1, BLOCK);
    if (xx < f.cols - 1 && f.isOpen(f.at(xx + 1, yy))) ctx.fillRect(L + BLOCK - 1, T, 1, BLOCK);
    ctx.fillStyle = '#0a0612';
    if (yy < f.rows - 1 && f.isOpen(f.at(xx, yy + 1))) ctx.fillRect(L, T + BLOCK - 1, BLOCK, 1);
  }

  private drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, v: string, t: number, flash: number) {
    const shake = flash > 0 ? Math.sin(t * 60) * flash * 1.5 : 0;
    if (hasSheet('cave_tree')) { drawSprite(ctx, 'cave_tree', hasAnim('cave_tree', v) ? v : 'tree_a', t, x + shake, y - 8); return; }
    const bx = Math.round(x + shake), by = y + BLOCK / 2;
    const sway = Math.round(Math.sin(t * 1.3) * 1);
    ctx.fillStyle = '#4a2c1e'; ctx.fillRect(bx - 2, by - 12, 4, 12);
    ctx.fillStyle = '#6e4230'; ctx.fillRect(bx - 1, by - 12, 1, 11);
    ctx.fillStyle = '#4a2c1e'; ctx.fillRect(bx - 4, by - 2, 8, 2);
    const leaf = v === 'tree_a' ? ['#2e7a6a', '#46b098', '#8af0c8'] : v === 'tree_b' ? ['#5a3a8a', '#8a5ad0', '#d0a0ff'] : ['#3a6a2e', '#5aa046', '#b0f08a'];
    const cx = bx + sway, cy = by - 17;
    ctx.fillStyle = leaf[0]; ctx.fillRect(cx - 7, cy - 4, 14, 8); ctx.fillRect(cx - 5, cy - 7, 10, 13);
    ctx.fillStyle = leaf[1]; ctx.fillRect(cx - 5, cy - 5, 9, 7); ctx.fillRect(cx - 3, cy - 7, 6, 3);
    ctx.fillStyle = leaf[2]; ctx.fillRect(cx - 3, cy - 5, 3, 2);
    if (Math.sin(t * 2.1) > 0.7) { ctx.fillStyle = leaf[2]; ctx.fillRect(cx + 3, cy + 1, 1, 1); }
    glow(ctx, cx, cy, 12, v === 'tree_b' ? '200,140,255' : '120,240,200', 0.18);
  }

  private drawStump(ctx: CanvasRenderingContext2D, x: number, y: number) {
    if (hasSheet('cave_tree') && hasAnim('cave_tree', 'stump')) { drawSprite(ctx, 'cave_tree', 'stump', 0, x, y - 8); return; }
    const by = y + BLOCK / 2;
    ctx.fillStyle = '#4a2c1e'; ctx.fillRect(x - 3, by - 4, 6, 4);
    ctx.fillStyle = '#c08a50'; ctx.fillRect(x - 2, by - 4, 4, 1);
  }

  private drawFalling(ctx: CanvasRenderingContext2D, ft: FallingTree) {
    const p = Math.min(1, ft.t / 0.7);
    const ang = ft.dir * (Math.PI / 2) * p * p;
    ctx.save();
    ctx.globalAlpha = ft.t > 1 ? Math.max(0, 1 - (ft.t - 1) / 0.4) : 1;
    ctx.translate(ft.x, ft.y + BLOCK / 2);
    ctx.rotate(ang);
    this.drawTree(ctx, 0, -BLOCK / 2, ft.v, 0, 0);
    ctx.restore();
    if (p >= 1 && ft.t < 0.75) { this.g.chips(ft.x + ft.dir * 14, ft.y + 4, '#8af0c8', 6); this.g.shake = Math.max(this.g.shake, 2); }
  }

  /** Schmale Strickleiter. Stehen Leitern dicht nebeneinander, werden sie blasser (sonst wirkt es wie ein Gitter). */
  private drawLadder(ctx: CanvasRenderingContext2D, x: number, y: number, dense = false) {
    if (hasSheet('build') && hasAnim('build', 'ladder_slim')) { drawSprite(ctx, 'build', 'ladder_slim', 0, x, y, dense ? { alpha: 0.5 } : undefined); return; }
    if (hasSheet('build') && hasAnim('build', 'ladder')) { drawSprite(ctx, 'build', 'ladder', 0, x, y); return; }
    const L = Math.round(x - 4), T = y - BLOCK / 2;
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(L, T, 1, BLOCK); ctx.fillRect(L + 7, T, 1, BLOCK);
    ctx.fillStyle = '#c08a50'; for (let r = 2; r < BLOCK; r += 4) ctx.fillRect(L, T + r, 8, 1);
  }

  private drawBridge(ctx: CanvasRenderingContext2D, x: number, y: number, _l: boolean, _r: boolean) {
    if (hasSheet('build') && hasAnim('build', 'bridge_slim')) { drawSprite(ctx, 'build', 'bridge_slim', 0, x, y); return; }
    if (hasSheet('build') && hasAnim('build', 'bridge')) { drawSprite(ctx, 'build', 'bridge', 0, x, y); return; }
    const L = x - BLOCK / 2, by = y + BLOCK / 2;
    ctx.fillStyle = '#6e4230'; ctx.fillRect(L, by - 3, BLOCK, 3);
    ctx.fillStyle = '#c08a50'; for (let p = 0; p < BLOCK; p += 4) ctx.fillRect(L + p, by - 3, 3, 1);
    ctx.fillStyle = '#d8c09a'; ctx.fillRect(L, by - 9, BLOCK, 1);
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(L + 1, by - 9, 1, 6); ctx.fillRect(L + BLOCK - 2, by - 9, 1, 6);
  }

  /**
   * Runde 54 (STIL.md: nichts schwebt): Wird der Boden unter einem Trampolin abgebaut, steht es auf Stelzen oder
   * hängt an Seilen. Ist weder Boden noch Decke nah, sieht man es nur, solange ein Krümel darauf springt.
   */
  private drawTrampAt(ctx: CanvasRenderingContext2D, f: Field, i: number, x: number, y: number, t: number) {
    const b = this.bounce.get(i) ?? 0, h = trampHalt(d => { const j = f.at(f.x(i), f.y(i) + d); return j >= 0 && f.isOpen(j); });
    if (h.art === 'frei' && b <= 0) return;
    const T = y - BLOCK / 2, B = y + BLOCK / 2;
    if (h.art === 'stelzen') {
      for (const lx of [x - 6, x + 4]) {
        ctx.fillStyle = '#120c1c'; ctx.fillRect(lx - 1, B - 2, 4, h.n * BLOCK + 2);
        ctx.fillStyle = '#6e4230'; ctx.fillRect(lx, B - 2, 2, h.n * BLOCK + 1);
        ctx.fillStyle = '#9a6844'; ctx.fillRect(lx, B - 2, 1, h.n * BLOCK + 1);
      }
      for (let k = 0; k < h.n; k++) { // Querholz je Block
        const q = B + k * BLOCK + 7;
        ctx.fillStyle = '#120c1c'; ctx.fillRect(x - 7, q - 1, 14, 4);
        ctx.fillStyle = '#6e4230'; ctx.fillRect(x - 6, q, 12, 2);
        ctx.fillStyle = '#9a6844'; ctx.fillRect(x - 6, q, 12, 1);
      }
    } else if (h.art === 'seile') {
      const top = T - (h.n - 1) * BLOCK, len = B - 5 - top;
      for (const lx of [x - 6, x + 5]) {
        ctx.fillStyle = '#120c1c'; ctx.fillRect(lx - 1, top, 3, len);
        ctx.fillStyle = '#8a6a48'; ctx.fillRect(lx, top, 1, len);
        ctx.fillStyle = '#c09a68'; for (let r = 1; r < len; r += 3) ctx.fillRect(lx, top + r, 1, 1);
      }
    }
    this.drawTramp(ctx, x, y, b, t);
  }

  private drawTramp(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, t: number) {
    if (hasSheet('build') && hasAnim('build', 'trampoline')) {
      if (b > 0 && hasAnim('build', 'trampoline_bounce')) drawSprite(ctx, 'build', 'trampoline_bounce', 0, x, y, { frame: Math.floor((0.5 - b) * 8) });
      else drawSprite(ctx, 'build', 'trampoline', 0, x, y);
      return;
    }
    const L = x - 7, by = y + BLOCK / 2;
    const dip = b > 0 ? Math.round(Math.sin((0.5 - b) * 12) * 2) : 0;
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(L, by - 5, 1, 5); ctx.fillRect(L + 13, by - 5, 1, 5);
    ctx.fillStyle = '#5ac05a'; ctx.fillRect(L + 1, by - 5 + Math.max(0, dip), 12, 2);
    ctx.fillStyle = '#b0ff9a'; ctx.fillRect(L + 3, by - 5 + Math.max(0, dip), 4, 1);
    glow(ctx, x, by - 4, 8 + Math.sin(t * 3) * 1.5, '140,240,120', 0.3);
  }
}

/** Woran ein Trampolin hält (nur Optik). `offen(d)` = Zelle d Reihen tiefer (negativ: höher) ist offen; n = Länge in Blöcken. */
export function trampHalt(offen: (d: number) => boolean): { art: 'boden' | 'stelzen' | 'seile' | 'frei'; n: number } {
  let u = 0, o = 0;
  while (u <= TRAMP_STELZEN && offen(u + 1)) u++;
  if (!u) return { art: 'boden', n: 0 };
  if (u <= TRAMP_STELZEN) return { art: 'stelzen', n: u };
  while (o <= TRAMP_SEILE && offen(-o - 1)) o++;
  return o <= TRAMP_SEILE ? { art: 'seile', n: o + 1 } : { art: 'frei', n: 0 };
}
const TRAMP_STELZEN = 2, TRAMP_SEILE = 4;
