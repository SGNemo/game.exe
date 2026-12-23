// Runde 49: der Kern schlägt. Auf den letzten Metern vor dem Kern läuft alle paar Minuten ein Herzschlag durch das Feld.
// Gespielt wird er mit Klangsteinen: Du stellst sie ins Feld, beim Schlag bricht alles, was zwischen ihnen liegt.
// Zwei Steine spannen eine Linie, drei ein Dreieck, vier ein Viereck. Wer nichts tut, verliert nichts: kurz vor dem
// Schlag stellen die Krümel die Steine selbst auf, nur enger. Rein, ohne Welt (Ablauf und Bild: world/klang.ts).
// Gedeckelt ist die Zahl der Blöcke je Schlag (normale Blöcke, normales Erz), damit das Tempo gleich bleibt.
import { kernDepth } from './progress';
import type { GameState } from '../state';

/** So viele Meter über dem Kern beginnt es; dritter und vierter Stein kommen näher am Kern. */
export const KLANG_AB = 32;
export const STEIN_AB = [KLANG_AB, KLANG_AB, 20, 9];
/** Pause zwischen zwei Schlägen: erst lang, direkt am Kern kürzer. */
// Runde 51: halb so oft, dafür doppelt so viele Blöcke; selbst gestellt noch einmal doppelt.
export const BEAT_SEC = 240;
export const BEAT_MIN = 180;
/** Fehlen noch Steine, stellen die Krümel sie so viele Sekunden vor dem Schlag auf. */
export const SELF_SEC = 18;
/** Blöcke je Schlag nach Zahl der Steine; von selbst aufgestellt nur dieser Anteil. */
export const KLANG_CAP = [0, 0, 40, 68, 100];
export const SELF_SHARE = 0.5;
/** Weiter dürfen zwei Steine nicht auseinander stehen (in Blöcken). */
export const KLANG_REACH = 14;

/** Stand im Lauf (`s.run.klang`). Aufgestellte Steine werden nicht gespeichert, sie liegen nach dem Laden wieder bereit. */
export interface KlangState { t: number; beats: number; blocks: number; own: number; best: number; seen: number }
export const newKlang = (): KlangState => ({ t: 0, beats: 0, blocks: 0, own: 0, best: 0, seen: 0 });
const num = (v: unknown, max: number) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Number(v))) : 0);
export function fixKlang(k: unknown): KlangState | undefined {
  if (!k || typeof k !== 'object') return undefined;
  const o = k as Partial<KlangState>;
  return { t: num(o.t, BEAT_SEC), beats: Math.floor(num(o.beats, 1e9)), blocks: Math.floor(num(o.blocks, 1e12)), own: Math.floor(num(o.own, 1e9)), best: Math.floor(num(o.best, 1e6)), seen: Math.floor(num(o.seen, 4)) };
}

/** Meter bis zum Kern in diesem Lauf (0 = da). */
export const toKern = (s: GameState) => Math.max(0, kernDepth(s) - (s.run?.maxDepth || 0));
export const klangOpen = (s: GameState) => toKern(s) <= KLANG_AB;
/** 0 = am Anfang der Strecke, 1 = direkt am Kern (Licht, Klang und Takt richten sich danach). */
export const klangNear = (left: number) => Math.max(0, Math.min(1, 1 - left / KLANG_AB));
export const steine = (left: number) => STEIN_AB.filter(m => left <= m).length;
export const beatSec = (left: number) => BEAT_SEC - (BEAT_SEC - BEAT_MIN) * klangNear(left);
export const klangCap = (n: number, self: boolean, late = 1) => Math.round((KLANG_CAP[n] ?? 0) * (self ? SELF_SHARE : late));

/** Halbe Breite der Bahn zwischen zwei Steinen. */
export const LINE_W = 1.4;

export type P = readonly [number, number];
/** Darf der neue Stein hier stehen? Nicht auf einem anderen und nicht zu weit weg. */
export const inReach = (have: readonly P[], p: P) => have.every(q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d >= 1 && d <= KLANG_REACH; });

/** Reihenfolge rundherum, damit sich die Saiten nicht kreuzen. */
export function around(pts: readonly P[]): P[] {
  if (pts.length < 3) return [...pts];
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
}
function segDist(p: P, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
/** Liegt der Punkt in der Fläche (oder auf der Saite) der Steine? `pts` schon in `around`-Reihenfolge. */
export function inKlang(pts: readonly P[], p: P): boolean {
  if (pts.length < 2) return false;
  if (pts.length === 2) return segDist(p, pts[0], pts[1]) <= LINE_W;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (segDist(p, a, b) <= 0.55) return true;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
/** Zellen, die beim Schlag brechen: von der Mitte nach außen, höchstens `cap`. `ok` sagt, ob dort ein Block brechen kann. */
export function klangCells(have: readonly P[], cap: number, ok: (x: number, y: number) => boolean): [number, number][] {
  if (have.length < 2) return [];
  const pts = around(have), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const cx = xs.reduce((a, b) => a + b, 0) / pts.length, cy = ys.reduce((a, b) => a + b, 0) / pts.length;
  const out: [number, number][] = [];
  for (let y = Math.min(...ys) - 1; y <= Math.max(...ys) + 1; y++)
    for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++)
      if (inKlang(pts, [x, y]) && ok(x, y)) out.push([x, y]);
  const d = (c: P) => Math.hypot(c[0] - cx, c[1] - cy);
  return out.sort((a, b) => d(a) - d(b) || a[1] - b[1] || a[0] - b[0]).slice(0, cap);
}
/** So stellen die Krümel die Steine um ein Ziel auf (feste Formen, wechseln mit jedem Schlag). */
export function selfShape(n: number, beat: number): [number, number][] {
  if (n <= 2) return beat % 2 ? [[-4, -1], [4, 1]] : [[-3, 3], [3, -3]];
  if (n === 3) return beat % 2 ? [[-5, 3], [5, 3], [0, -4]] : [[-5, -3], [5, -3], [0, 4]];
  return beat % 2 ? [[-5, -2], [5, -2], [5, 2], [-5, 2]] : [[0, -5], [5, 0], [0, 5], [-5, 0]];
}
