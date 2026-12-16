// Expedition 2 (Runde 6): Feld-Erzeugung für Expeditions-Ziele (Ruinen, Kristallhöhle …) im Seitenstollen
// und Wasser-/Gastaschen im Hauptfeld. Field ruft das beim Erzeugen auf; der Rest lebt in world/expedition.ts.
import { BLOCK_KINDS, isBlockKind } from '../data/blocks';
import type { Field } from './field';

export type PocketKind = 'wasser' | 'gas';
export interface Pocket {
  kind: PocketKind;
  cells: number[];
  secured: boolean;
  /** Sicherungs-Fortschritt in s (-1 = noch nicht begonnen) */
  prog: number;
}
export interface Goal {
  kind: string;
  side: -1 | 1;
  cells: number[];
  total: number;
  done: boolean;
}

const rr = Math.random;

/** Wand für die Erreichbarkeit: Fels, (irgendwann) gesperrte Block-Arten und Taschen. */
function wallFn(f: Field, extra: Set<number>) {
  return (i: number) => f.solid[i] || extra.has(i) || (isBlockKind(f.special[i]) && !!BLOCK_KINDS[f.special[i] as keyof typeof BLOCK_KINDS].need);
}

/** Ist jede Nicht-Wand-Zelle von oben erreichbar, wenn extra auch Wand ist? */
export function reachOk(f: Field, extra: Set<number>): boolean {
  const W = f.cols, N = W * f.rows, wall = wallFn(f, extra);
  const seen = new Uint8Array(N), q: number[] = [];
  for (let x = 0; x < W; x++) if (!wall(x)) { seen[x] = 1; q.push(x); }
  for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && !wall(j)) { seen[j] = 1; q.push(j); }
  // Runde 17: Areale hinter der Schlucht sind oben zu, man kommt über die Brücke hinein (Schlucht = Weg ins Areal)
  if (f.wing.wl) {
    const q2: number[] = [];
    for (let i = 0; i < N; i++) if (f.isChasm(i)) q2.push(i);
    for (let h = 0; h < q2.length; h++) for (const j of f.neighbors(q2[h])) if (!seen[j] && !wall(j) && Math.abs(f.sideOf(j)) === 1) { seen[j] = 1; q2.push(j); }
  }
  for (let i = 0; i < N; i++) if (!seen[i] && !wall(i)) return false;
  return true;
}

/** Expeditions-Ziel: ein kleiner Raum (bis 4×3) im Seitenstollen. */
export function placeGoal(f: Field, kind: string, caveCells: number[], want?: -1 | 1): void {
  const w = f.wing;
  if (!w.wl || f.rows < 5) return;
  const gh = f.rows >= 9 ? 3 : 2;
  for (let tries = 0; tries < 24; tries++) {
    // Runde 17: das Ziel landet bevorzugt im Areal, dessen Art es mag
    const side: -1 | 1 = want && tries < 16 ? want : rr() < 0.5 ? -1 : 1;
    const y0 = 2 + Math.floor(rr() * Math.max(1, f.rows - gh - 3)); // Runde 17: unterste Reihe ist im Areal Fels
    // Runde 17: Stollen-Breite je Reihe (schräge Schlucht, ausgefranste Außenwand): gemeinsamer Bereich der Ziel-Reihen
    let a = 0, b = f.cols;
    for (let y = y0; y < y0 + gh; y++) {
      let ra = -1, rb = -1;
      for (let x = 0; x < f.cols; x++) {
        const i = f.at(x, y);
        if (i < 0 || f.sideOf(i) !== side || f.edge?.[i] || x === 0 || x === f.cols - 1) continue;
        if (ra < 0) ra = x;
        rb = x + 1;
      }
      a = Math.max(a, ra); b = Math.min(b, rb);
    }
    const ww = b - a;
    if (ww < 2) continue;
    const gw = Math.min(4, ww);
    const x0 = a + Math.floor(rr() * (ww - gw + 1));
    const cells: number[] = [];
    let bad = false;
    for (let y = y0; y < y0 + gh && !bad; y++) for (let x = x0; x < x0 + gw; x++) {
      const i = f.at(x, y);
      if (i < 0 || f.sideOf(i) !== side || f.edge?.[i]) { bad = true; break; } // Runde 17: Schlucht verläuft schräg
      if (f.special[i] === 'treasure' || w.caches.includes(i)) continue; // Schatz/Fundstelle bleibt, gehört nur nicht zum Ziel
      cells.push(i);
    }
    if (bad || cells.length < 4) continue;
    for (const i of cells) {
      if (f.link[i] >= 0) for (const c of f.cellsOf(i)) f.link[c] = -1;
      const n = caveCells.indexOf(i);
      if (n >= 0) caveCells.splice(n, 1);
      f.solid[i] = false;
      f.build[i] = 0;
      f.special[i] = '';
      f.vein[i] = kind === 'kristall' ? 'crystal' : '';
      f.density[i] = kind === 'kristall' ? 2 : 1;
    }
    w.goal = { kind, side, cells, total: cells.length, done: false };
    return;
  }
}

/** Wasser- und Gastaschen: kleine Nester im Hauptfeld, gesperrt bis gesichert. Sie schneiden nie etwas ab. */
export function placePockets(f: Field, n: { wasser: number; gas: number }, caveCells: number[]): void {
  const pockets: Pocket[] = (f.wing.pockets ||= []);
  const taken = new Set<number>();
  const free = (i: number) => i >= 0 && f.sideOf(i) === 0 && f.y(i) >= 3 && !f.solid[i] && !f.special[i] && f.link[i] < 0
    && !caveCells.includes(i) && !f.wing.caches.includes(i) && !taken.has(i);
  const want: PocketKind[] = [...Array(n.wasser).fill('wasser'), ...Array(n.gas).fill('gas')];
  for (const kind of want) {
    for (let tries = 0; tries < 12; tries++) {
      const start = Math.floor(rr() * f.cols * f.rows);
      if (!free(start)) continue;
      const size = 3 + Math.floor(rr() * 3);
      const cells: number[] = [start];
      const front = [...f.neighbors(start)];
      while (front.length && cells.length < size) {
        const i = front.splice(Math.floor(rr() * front.length), 1)[0];
        if (cells.includes(i) || !free(i)) continue;
        cells.push(i);
        for (const j of f.neighbors(i)) if (!cells.includes(j)) front.push(j);
      }
      if (cells.length < 3) continue;
      const test = new Set([...taken, ...cells]);
      if (!reachOk(f, test)) continue;
      for (const c of cells) { taken.add(c); f.vein[c] = ''; f.density[c] = 1; }
      pockets.push({ kind, cells, secured: false, prog: -1 });
      break;
    }
  }
}
