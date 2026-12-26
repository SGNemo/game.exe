/**
 * Runde 56 (Wunsch der Person: knackige Pixel mit räumlichem Licht, nur Optik): Relief-Karte des Feldes für den
 * Licht-Weg der Grafikkarte (gpulight.ts). 1 Kartenpunkt = 1 Welt-Pixel, je Punkt vier Zahlen:
 *   R, G = Neigung (128 = eben, G zeigt nach unten), B = wie viel Licht hier ankommt (tief im Fels weniger, Fugen dunkler),
 *   A = Art (obere 2 Bit: 1 Gestein, 2 Metall-Erz, 3 leuchtet selbst; 0 = kein Fels) + Brocken-Körnung (untere 6 Bit).
 * Die Brocken sind gemeißelt: flache Mitte, vier schräge Seiten. Sie laufen über Block-Grenzen (kein Kachel-Raster) und
 * kommen nur aus der Lage, nie aus der Farbe des Bilds (das ergab faserige „Würmer“).
 * Gerechnet wird je Block einmal und nur neu, wenn sich dort oder nebenan etwas ändert. Kein `rnd()`.
 */
import { BLOCK } from './field';

/** Brocken je Gestein: Breite, Höhe (Pixel), Neigung, Anteil der flachen Mitte, Schrägzug, Fugen-Dunkelheit. */
export interface ReliefStil { w: number; h: number; neig: number; mitte: number; zug: number; fuge: number }
export const RELIEF: Record<string, ReliefStil> = {
  dirt: { w: 8, h: 7, neig: 0.3, mitte: 0.3, zug: 0, fuge: 0.92 },
  loam: { w: 20, h: 7, neig: 0.34, mitte: 0.35, zug: 0, fuge: 0.88 },
  stone: { w: 12, h: 10, neig: 0.55, mitte: 0.3, zug: 0, fuge: 0.76 },
  hardstone: { w: 16, h: 14, neig: 0.6, mitte: 0.36, zug: 0, fuge: 0.68 },
  obsidian: { w: 9, h: 20, neig: 0.75, mitte: 0.12, zug: 0.6, fuge: 0.8 },
  magma: { w: 14, h: 11, neig: 0.42, mitte: 0.42, zug: 0, fuge: 0.72 },
};
export const stilVon = (rock: string): ReliefStil => RELIEF[rock] ?? (rock === 'grass' ? RELIEF.dirt : RELIEF.magma);

export const ART_FELS = 1, ART_METALL = 2, ART_LEUCHT = 3;
const METALL = new Set(['coal', 'copper', 'iron', 'gold']);
/** Art eines Erzes im Licht: Metall lebt vom Fackellicht, Kristalle glimmen selbst. */
export const artVon = (ore: string, rock: string): number => (ore ? (METALL.has(ore) ? ART_METALL : ART_LEUCHT) : rock === 'magma' || rock.startsWith('deep_') ? ART_LEUCHT : ART_FELS);

/** So weit (Pixel) kommt Licht ungebremst in den Fels, danach fällt es ab bis `TIEF_MIN`. */
export const TIEF_FREI = 16, TIEF_ABFALL = 14, TIEF_MIN = 0.3;
export const eindringen = (d: number) => (d <= TIEF_FREI ? 1 : Math.max(TIEF_MIN, Math.exp(-(d - TIEF_FREI) / TIEF_ABFALL)));

function h2(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Brocken an einem Welt-Pixel (px, py im ganzen Untergrund): Neigung nx/ny, Körnung 0..1, Fuge ja/nein. Rein. */
export function brocken(px: number, py: number, st: ReliefStil, out: { nx: number; ny: number; korn: number; fuge: boolean }) {
  const x = px + py * st.zug, cx = Math.floor(x / st.w), cy = Math.floor(py / st.h);
  let b1 = 1e9, b2 = 1e9, bx = 0, by = 0, bk = 0;
  for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
    const gx = cx + u, gy = cy + v;
    const dx = (x - (gx + 0.1 + 0.8 * h2(gx, gy, 3)) * st.w) / st.w, dy = (py - (gy + 0.1 + 0.8 * h2(gx, gy, 7)) * st.h) / st.h;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < b1) { b2 = b1; b1 = d; bx = dx; by = dy; bk = h2(gx, gy, 11); } else if (d < b2) b2 = d;
  }
  out.korn = bk;
  out.fuge = b2 - b1 < 1 / Math.min(st.w, st.h);
  const flach = Math.abs(bx) + Math.abs(by) < st.mitte * (0.8 + 0.5 * bk);
  out.nx = flach ? 0 : Math.abs(bx) > Math.abs(by) ? Math.sign(bx) * st.neig : 0;
  out.ny = flach ? 0 : Math.abs(bx) > Math.abs(by) ? 0 : Math.sign(by) * st.neig;
}

/** Was die Karte vom Feld wissen muss (rein, damit testbar). Spalten außerhalb des Feldes liefert der Aufrufer mit. */
export interface ReliefQuelle {
  key: string; cols: number; rows: number;
  /** 0 = offen, 1 = Gestein (mit Brocken), 2 = fester Fels (eigenes Bild, nur Kante und Abfall) */
  zelle(x: number, y: number): number;
  gestein(x: number, y: number): string;
  /** Breite (px) der Gesteins-Zunge über der Feld-Kante in Feld-Höhe y (0 = links, 1 = rechts) */
  lippe?(seite: 0 | 1, y: number): number;
  art(x: number, y: number): number;
  /** Lage im ganzen Untergrund, damit Brocken über Ebenen-Grenzen weiterlaufen */
  ox: number; oy: number;
}

/** Rand neben dem Feld (Blöcke), damit das Relief nicht an der Feld-Kante abreißt. */
export const RAND = 8;
/** Höchstens so viele ms je Bild rechnen; der Rest folgt in den nächsten Bildern. */
export const BUDGET_MS = 3;

export class ReliefKarte {
  /** Rand in Welt-Pixeln */
  readonly rand = RAND * BLOCK;
  w = 0; h = 0;
  daten = new Uint8Array(0);
  /** geänderte Blöcke seit dem letzten Hochladen (Karten-Block x, y) */
  neu: number[] = [];
  /** Karte neu angelegt: alles hochladen */
  frisch = false;
  private key = '';
  private snap = new Int16Array(0);
  private offen: number[] = [];
  private wartet = new Uint8Array(0);
  private tmp = { nx: 0, ny: 0, korn: 0, fuge: false };

  /** Änderungen suchen und nachrechnen. `sicht` = Block-Bereich im Bild (kommt zuerst dran). */
  sync(q: ReliefQuelle, sicht: { x0: number; y0: number; x1: number; y1: number }, budget = BUDGET_MS) {
    const C = q.cols + RAND * 2, R = q.rows;
    if (q.key !== this.key || this.w !== C * BLOCK || this.h !== R * BLOCK) {
      this.key = q.key; this.w = C * BLOCK; this.h = R * BLOCK;
      this.daten = new Uint8Array(this.w * this.h * 4);
      this.snap = new Int16Array(C * R).fill(-1);
      this.wartet = new Uint8Array(C * R);
      this.offen.length = this.neu.length = 0;
      this.frisch = true;
    }
    const y0 = Math.max(0, sicht.y0), y1 = Math.min(R - 1, sicht.y1), x0 = Math.max(0, sicht.x0 + RAND), x1 = Math.min(C - 1, sicht.x1 + RAND);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * C + x, z = q.zelle(x - RAND, y), v = z | (z ? q.art(x - RAND, y) << 2 : 0), was = this.snap[i];
      if (was === v) continue;
      this.snap[i] = v;
      // offen/zu wirkt zwei Blöcke weit (Kante, Abfall), sonst nur der Block selbst
      const r = was < 0 || (was > 0) === (v > 0) ? 0 : 2;
      for (let yy = Math.max(0, y - r); yy <= Math.min(R - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(C - 1, x + r); xx++) {
        const j = yy * C + xx;
        if (!this.wartet[j]) { this.wartet[j] = 1; this.offen.push(j); }
      }
    }
    if (!this.offen.length) return;
    const t0 = performance.now();
    let n = 0;
    while (n < this.offen.length) {
      const j = this.offen[n++];
      this.wartet[j] = 0;
      this.block(q, j % C, Math.floor(j / C));
      this.neu.push(j % C, Math.floor(j / C));
      if ((n & 3) === 0 && performance.now() - t0 > budget) break;
    }
    this.offen.splice(0, n);
  }

  private block(q: ReliefQuelle, mx: number, my: number) {
    const cx = mx - RAND, d = this.daten, W = this.w, o = this.tmp;
    const z = q.zelle(cx, my);
    // Zunge: am Feldrand ragt das Gestein ein paar Pixel in die offene Zelle und bekommt dort dasselbe Relief
    const rand = !!q.lippe && (cx <= 2 || cx >= q.cols - 3), seite = cx <= 2 ? 0 : 1;
    // Breiten zwei Blöcke nach oben und unten einmal vorweg (sonst für jeden Pixel neu)
    const br5: number[] = [];
    if (rand) for (let y = -2 * BLOCK; y < 3 * BLOCK; y++) br5.push(q.lippe!(seite, my * BLOCK + y));
    const amRand = seite === 0 ? 0 : q.cols - 1;
    const lipp = !z && (cx === 0 || cx === q.cols - 1) && !!q.lippe;
    if (!z && !lipp) {
      for (let y = 0; y < BLOCK; y++) { const p = ((my * BLOCK + y) * W + mx * BLOCK) * 4; d.fill(0, p, p + BLOCK * 4); }
      return;
    }
    const st = stilVon(q.gestein(cx, my)), art = (lipp ? 1 : q.art(cx, my)) << 6;
    const luft: number[] = [];
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (my + v >= 0 && my + v < q.rows && q.zelle(cx + u, my + v) === 0) luft.push(u * BLOCK, v * BLOCK);
    const gx = q.ox * BLOCK + cx * BLOCK, gy = q.oy * BLOCK + my * BLOCK;
    for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) {
      // Abstand zum nächsten Gang und Richtung dorthin
      let best = 1e9, ax = 0, ay = 0;
      for (let k = 0; k < luft.length; k += 2) {
        const ly = luft[k + 1];
        let lx = luft[k], br = BLOCK;
        if (rand) {
          const b = cx + lx / BLOCK === amRand ? br5[2 * BLOCK + Math.max(ly, Math.min(ly + BLOCK - 1, y))] : 0;
          br -= b;
          if (!seite) lx += b;
          if (br <= 0) continue;
        }
        const dx = x < lx ? lx - x : x >= lx + br ? lx + br - 1 - x : 0, dy = y < ly ? ly - y : y >= ly + BLOCK ? ly + BLOCK - 1 - y : 0;
        const e = dx * dx + dy * dy;
        if (e < best) { best = e; ax = dx; ay = dy; }
      }
      if (lipp && best === 0) { const p = ((my * BLOCK + y) * W + mx * BLOCK + x) * 4; d[p] = d[p + 1] = d[p + 2] = d[p + 3] = 0; continue; }
      const ab = Math.sqrt(best);
      let nx = 0, ny = 0, korn = 0.5, licht = eindringen(ab);
      if (z === 1 || lipp) {
        brocken(gx + x, gy + y, st, o);
        nx = o.nx; ny = o.ny; korn = o.korn;
        if (o.fuge && ab > 2) licht *= st.fuge;
      }
      // Kante zum Gang: kippt zum Gang hin, fängt das Licht
      if (ab <= 3) { const l = 0.55 / Math.max(1, ab); nx = ax * l; ny = ay * l; }
      const p = ((my * BLOCK + y) * W + mx * BLOCK + x) * 4;
      d[p] = Math.round(128 + Math.max(-1, Math.min(1, nx)) * 127); d[p + 1] = Math.round(128 + Math.max(-1, Math.min(1, ny)) * 127);
      d[p + 2] = Math.round(licht * 255); d[p + 3] = art | Math.round(korn * 63);
    }
  }
}
