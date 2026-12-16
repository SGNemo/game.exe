// Runde 17: Grab-Vorhaben (Wunsch der Person: "mehr Arbeiter-Logik, manche bauen einen Tunnel, manche höhlen aus").
// Ein Teil der Krümel nimmt sich ab und zu ein kleines Vorhaben vor: Tunnel quer, Schacht nach unten, Treppe schräg
// oder eine runde Höhle. Bis es fertig ist, mögen sie Blöcke darin lieber (kleiner Bonus in der Ziel-Wahl, kein
// Zwang), so entstehen sichtbar verschiedene Formen. Die Wegsuche bleibt dieselbe; nur die Ziel-Punkte ändern sich.
import { BLOCK, type Field } from './field';
import type { Game, Krumel } from './game';
import { RectBatch } from './batch';

export type PlanKind = 'tunnel' | 'schacht' | 'treppe' | 'hoehle';

export interface DigPlan {
  kind: PlanKind;
  /** Zellen in Grab-Reihenfolge */
  cells: number[];
  f: Field;
  /** Spielzeit, ab der das Vorhaben aufgegeben wird */
  until: number;
  /** Ziel-Wahlen ohne Block aus dem Vorhaben hintereinander */
  miss: number;
}

/** Bonus (in Wegschritten) für einen Block aus dem Vorhaben; der nächste in der Reihenfolge bekommt etwas mehr. */
export const PLAN_BONUS = 5, PLAN_NEXT = 3;
/** Chance, beim Ziel-Wählen ein neues Vorhaben anzufangen (nur Krümel ohne Vorhaben) */
export const PLAN_CHANCE = 0.3;
export const PLAN_TIME = 90;
const LABEL: Record<PlanKind, string> = { tunnel: 'Tunnel!', schacht: 'Schacht!', treppe: 'Treppe!', hoehle: 'Höhle!' };
const DONE: Record<PlanKind, string> = { tunnel: 'Tunnel fertig', schacht: 'Schacht fertig', treppe: 'Treppe fertig', hoehle: 'Höhle fertig' };

/** Welche Vorhaben passen zu einer Art (leer = plant nie). */
export function plansFor(kind: string): PlanKind[] {
  switch (kind) {
    case 'bohr': return ['schacht', 'schacht', 'treppe'];
    case 'saeger': case 'lanze': case 'flitzer': return ['tunnel'];
    case 'maulwurf': return ['hoehle', 'tunnel'];
    case 'dicker': case 'riese': case 'wirbel': return ['hoehle'];
    case 'knirps': return ['treppe', 'tunnel'];
    case 'normal': case 'sammler': case 'frost': case 'hammer': case 'kristall': case 'glut': return ['tunnel', 'schacht', 'treppe', 'hoehle'];
    default: return [];
  }
}

/**
 * Zellen eines Vorhabens ab Block (bx, by); der Krümel steht an Seite (sx, sy) des Blocks, gegraben wird von ihm weg.
 * Rein: r() liefert Zufall 0..1.
 */
export function planCells(kind: PlanKind, bx: number, by: number, sx: number, sy: number, cols: number, rows: number, r: () => number): number[] {
  const out: number[] = [];
  const add = (x: number, y: number) => { if (x >= 0 && x < cols && y >= 0 && y < rows) { const i = y * cols + x; if (!out.includes(i)) out.push(i); } };
  const dx = sx !== 0 ? -sx : r() < 0.5 ? -1 : 1;
  if (kind === 'tunnel') {
    const n = 5 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) add(bx + dx * i, by);
  } else if (kind === 'schacht') {
    const dy = sy === 1 ? -1 : 1, n = 5 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) add(bx, by + dy * i);
  } else if (kind === 'treppe') {
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { add(bx + dx * i, by + i); add(bx + dx * (i + 1), by + i); }
  } else {
    // runde Höhle, etwas vom Krümel weg; von innen nach außen sortiert
    const rx = 2 + Math.floor(r() * 2), ry = 1 + Math.floor(r() * 2);
    const cx = bx + (sx !== 0 ? -sx : 0) * rx, cy = by + (sy !== 0 ? -sy : 0) * ry;
    const pts: [number, number, number][] = [];
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const e = ((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2;
      if (e <= 1) pts.push([x, y, Math.abs(x - bx) + Math.abs(y - by)]);
    }
    pts.sort((a, b) => a[2] - b[2]);
    add(bx, by);
    for (const [x, y] of pts) add(x, y);
  }
  return out;
}

/** Kreide-Farbe je Vorhaben (nur Optik) */
const CHALK: Record<PlanKind, string> = { tunnel: '#f0e2b8', schacht: '#b8e2f0', treppe: '#e8c0f0', hoehle: '#c8f0b8' };

export class DigPlans {
  private msgT = -99;
  private batch = new RectBatch();
  constructor(private g: Game) {}

  /** Vor jeder Ziel-Wahl: Vorhaben prüfen und fertige/alte aufgeben. */
  check(k: Krumel) {
    const p = k.plan;
    if (!p) return;
    const f = this.g.field;
    if (p.f !== f) { k.plan = undefined; return; }
    const open = p.cells.some(i => f.isMinable(i));
    if (!open) { this.finish(k, true); return; }
    if (this.g.time > p.until || p.miss >= 3) this.finish(k, false);
  }

  private finish(k: Krumel, done: boolean) {
    const p = k.plan!;
    k.plan = undefined;
    if (!done || this.g.headless) return;
    const g = this.g;
    if (g.onScreen(k.x, k.y) && g.time - this.msgT > 3) { this.msgT = g.time; g.float(k.x, k.y - 16, DONE[p.kind], '#e0c890', 6); g.sparkle(k.x, k.y - 6, 5); }
  }

  /** Zusatz-Punkte für einen möglichen Ziel-Block (kleiner = lieber). */
  bias(k: Krumel, i: number): number {
    const p = k.plan;
    if (!p) return 0;
    const at = p.cells.indexOf(i);
    if (at < 0) return 0;
    const f = this.g.field;
    for (let n = 0; n < at; n++) if (f.isMinable(p.cells[n])) return -PLAN_BONUS; // nicht der nächste
    return -PLAN_BONUS - PLAN_NEXT;
  }

  /** Nach der Ziel-Wahl: Treffer zählen oder ein neues Vorhaben am gewählten Block beginnen. */
  chosen(k: Krumel, best: number, sx: number, sy: number, r: () => number) {
    const f = this.g.field;
    if (k.plan) { if (k.plan.cells.includes(best)) k.plan.miss = 0; else k.plan.miss++; return; }
    const kinds = plansFor(k.kind);
    if (!kinds.length || r() > PLAN_CHANCE) return;
    const kind = kinds[Math.floor(r() * kinds.length)];
    const cells = planCells(kind, f.x(best), f.y(best), sx, sy, f.cols, f.rows, r).filter(i => f.isMinable(i));
    if (cells.length < 3) return;
    k.plan = { kind, cells, f, until: this.g.time + PLAN_TIME, miss: 0 };
    const g = this.g;
    if (!g.headless && g.onScreen(k.x, k.y) && g.time - this.msgT > 4) { this.msgT = g.time; g.float(k.x, k.y - 16, LABEL[kind], '#e0c890', 6); }
  }

  /**
   * Nur Optik: die Krümel haben ihr Vorhaben mit Kreide angezeichnet. Runde 22 (zweite Ambiente-Bewertung): nur die
   * Außenkante der Blöcke, die noch fehlen, als feine gestrichelte Linie, ganz leicht und am Anfang/Ende verblassend.
   * Kein Raster mehr über großen Flächen, kein Pulsieren. Nicht im Nebel.
   */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, b = this.batch, C = f.cols;
    // alle Vorhaben zusammen: überlappende Pläne ergeben eine gemeinsame Fläche ohne Linien dazwischen
    const rest = this.rest;
    rest.clear();
    for (const k of g.krumel) {
      const p = k.plan;
      if (!p || p.f !== f) continue;
      const a = chalkAlpha(g.time - (p.until - PLAN_TIME), p.until - g.time);
      if (a <= 0) continue;
      for (const i of p.cells) if (f.isMinable(i) && (rest.get(i)?.a ?? 0) < a) rest.set(i, { col: CHALK[p.kind], a });
    }
    for (const [i, c] of rest) {
      const [x, y] = f.center(i);
      if (x < v.x0 - BLOCK || x > v.x1 + BLOCK || y < v.y0 - BLOCK || y > v.y1 + BLOCK || g.fogAt(x, y)) continue;
      const cx = i % C, cy = (i - cx) / C;
      const up = cy > 0 && rest.has(i - C), dn = cy < f.rows - 1 && rest.has(i + C);
      const lf = cx > 0 && rest.has(i - 1), rt = cx < C - 1 && rest.has(i + 1);
      if (up && dn && lf && rt) continue;
      const L = Math.round(x - BLOCK / 2), T = Math.round(y - BLOCK / 2), R = L + BLOCK - 1, B = T + BLOCK - 1;
      const r: number[] = [];
      // waagerecht über die ganze Breite, senkrecht ohne die Eck-Pixel (keine Überlappung im Stück)
      if (!up) dashH(r, L, R, T + 1);
      if (!dn) dashH(r, L, R, B - 1);
      if (!lf) dashV(r, L + 1, T + 2, B - 2);
      if (!rt) dashV(r, R - 1, T + 2, B - 2);
      if (r.length) b.addShape(c.col + '|' + c.a, r);
    }
    rest.clear();
    b.flush(ctx, st => { const j = st.indexOf('|'); ctx.fillStyle = st.slice(0, j); ctx.globalAlpha = Number(st.slice(j + 1)); });
    ctx.globalAlpha = 1;
  }
  private rest = new Map<number, { col: string; a: number }>();
}

/** Deckkraft der Kreide-Kante: leicht, blendet in 1,5 s ein und in den letzten 20 s des Vorhabens aus (5-%-Stufen). */
export function chalkAlpha(age: number, left: number): number {
  const k = Math.max(0, Math.min(1, age / 1.5, left / 20));
  return Math.round(CHALK_ALPHA * k * 20) / 20;
}
export const CHALK_ALPHA = 0.25;

/** Strich-Muster an festen Welt-Koordinaten (3 an, 3 aus), damit die Linie über Blockgrenzen weiterläuft. */
const DASH = 3;
function dashH(r: number[], x0: number, x1: number, y: number) {
  for (let x = x0; x <= x1;) {
    const on = Math.floor(x / DASH) % 2 === 0, end = Math.min(x1 + 1, (Math.floor(x / DASH) + 1) * DASH);
    if (on) r.push(x, y, end - x, 1);
    x = end;
  }
}
function dashV(r: number[], x: number, y0: number, y1: number) {
  for (let y = y0; y <= y1;) {
    const on = Math.floor(y / DASH) % 2 === 0, end = Math.min(y1 + 1, (Math.floor(y / DASH) + 1) * DASH);
    if (on) r.push(x, y, 1, end - y);
    y = end;
  }
}
