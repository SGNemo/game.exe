/**
 * Erz-Formen (Runde 19, Wunsch der Person): Erz-Blöcke gleicher Art, die nebeneinander liegen, sehen wie EIN Brocken aus
 * (gemeinsame Kontur, Licht oben links, Schatten unten rechts, Kristalle wachsen nach außen) statt wie einzelne Kacheln.
 * Große Formen (ab FORM_MIN Blöcken) sind auch spielerisch ein Stück: erst freigraben (FREE_SHARE des Randes offen),
 * dann teilen sie sich die Härte (Summe aller Blöcke) und zersplittern am Stück. Erz je Block bleibt gleich.
 *
 * Alles hier ist rein (keine Spielwelt, kein Canvas): Formen-Bibliothek für die Erzeugung, Gruppen finden,
 * und die Pixel einer Zelle des Brockens (16×16 RGBA), die game.ts zwischenspeichert.
 */

/** ab so vielen Blöcken ist eine Gruppe eine Form (freigraben, am Stück zersplittern) */
export const FORM_MIN = 4;
/** größere Gruppen werden in Stücke dieser Größe geteilt */
export const FORM_MAX = 12;
/** so viel vom Rand der Form muss offen (oder unabbaubar) sein, dann ist sie frei */
export const FREE_SHARE = 0.5;

export type Cell = [number, number];
export interface ShapeDef { id: string; cells: Cell[]; w: number; rare?: boolean }

/**
 * Formen-Bibliothek für die Zufalls-Erzeugung (kontrollierte Randomness): bewusst gesetzte Muster,
 * jedes wird zufällig gedreht/gespiegelt. w = Gewicht. Seltene „komische“ Formen sind Spaß-Funde.
 */
export const SHAPES: ShapeDef[] = [
  { id: 'paar', w: 10, cells: [[0, 0], [1, 0]] },
  { id: 'stab', w: 7, cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'L', w: 9, cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'quadrat', w: 8, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'T', w: 6, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 'S', w: 6, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'haken', w: 5, cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
  { id: 'plus', w: 5, cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'U', w: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 0]] },
  { id: 'treppe', w: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]] },
  { id: 'brocken', w: 3, cells: [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'blitz', w: 2, cells: [[1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [0, 3]] },
  // selten und komisch
  { id: 'ring', w: 1.2, rare: true, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]] },
  { id: 'kreuz', w: 0.8, rare: true, cells: [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4]] },
  { id: 'herz', w: 0.6, rare: true, cells: [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]] },
  { id: 'krone', w: 0.6, rare: true, cells: [[0, 0], [2, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1]] },
  { id: 'pilz', w: 0.5, rare: true, cells: [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [2, 2], [2, 3]] },
];
const SHAPE_W = SHAPES.reduce((s, d) => s + d.w, 0);
/** mittlere Größe einer Form aus der Bibliothek (für die Erz-Menge) */
export const SHAPE_AVG = SHAPES.reduce((s, d) => s + d.w * d.cells.length, 0) / SHAPE_W;

/** Zufällige Form, zufällig gedreht und gespiegelt; Zellen relativ, oben links bei (0, 0). */
export function pickShape(rnd: () => number): { id: string; cells: Cell[] } {
  let p = rnd() * SHAPE_W, def = SHAPES[0];
  for (const d of SHAPES) { p -= d.w; if (p <= 0) { def = d; break; } }
  const rot = Math.floor(rnd() * 4), mir = rnd() < 0.5;
  // Herz, Krone und Pilz stehen aufrecht (sonst erkennt man sie nicht), nur gespiegelt
  const upright = def.id === 'herz' || def.id === 'krone' || def.id === 'pilz';
  let cells = def.cells.map(([x, y]) => [mir ? -x : x, y] as Cell);
  if (!upright) for (let r = 0; r < rot; r++) cells = cells.map(([x, y]) => [-y, x] as Cell);
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return { id: def.id, cells: cells.map(([x, y]) => [x - mx, y - my] as Cell) };
}

/**
 * Gruppen finden: Zellen mit gleichem Schlüssel (key !== '') hängen über die 4 Seiten zusammen.
 * Gruppen ab `min` Zellen kommen zurück; größere als `max` werden von oben links her in Stücke geteilt
 * (Breitensuche, damit jedes Stück zusammenhängt). Rein und deterministisch.
 */
export function findGroups(cols: number, rows: number, key: (i: number) => string, min = FORM_MIN, max = FORM_MAX): number[][] {
  const N = cols * rows, seen = new Uint8Array(N), out: number[][] = [];
  const nb = (i: number, f: (j: number) => void) => {
    const x = i % cols;
    if (x > 0) f(i - 1);
    if (x < cols - 1) f(i + 1);
    if (i >= cols) f(i - cols);
    if (i + cols < N) f(i + cols);
  };
  for (let s = 0; s < N; s++) {
    if (seen[s]) continue;
    const k = key(s);
    if (!k) continue;
    // ganze Gruppe sammeln
    const comp: number[] = [s];
    seen[s] = 1;
    for (let h = 0; h < comp.length; h++) nb(comp[h], j => { if (!seen[j] && key(j) === k) { seen[j] = 1; comp.push(j); } });
    if (comp.length < min) continue;
    if (comp.length <= max) { out.push(comp.sort((a, b) => a - b)); continue; }
    // zu groß: in zusammenhängende Stücke teilen
    const inComp = new Set(comp), taken = new Set<number>();
    comp.sort((a, b) => a - b);
    for (const st of comp) {
      if (taken.has(st)) continue;
      const part = [st];
      taken.add(st);
      for (let h = 0; h < part.length && part.length < max; h++)
        nb(part[h], j => { if (part.length < max && inComp.has(j) && !taken.has(j)) { taken.add(j); part.push(j); } });
      if (part.length >= min) out.push(part.sort((a, b) => a - b));
    }
  }
  return out;
}

/**
 * Ist die Form frei? `free(j)` sagt für eine Rand-Zelle außerhalb der Form, ob sie nicht mehr im Weg ist
 * (offen, Fels, gesperrt, andere Form, außerhalb des Feldes = -1).
 */
export function formIsFree(cells: number[], cols: number, rows: number, free: (j: number) => boolean, share = FREE_SHARE): boolean {
  const own = new Set(cells), rim = new Set<number>();
  let outside = 0;
  for (const i of cells) {
    const x = i % cols, y = Math.floor(i / cols);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) { outside++; continue; }
      const j = yy * cols + xx;
      if (!own.has(j)) rim.add(j);
    }
  }
  let ok = outside;
  for (const j of rim) if (free(j)) ok++;
  return ok >= Math.ceil((rim.size + outside) * share);
}

// ---------------------------------------------------------------- Aussehen

/** Erz-Farben (hell, mittel, dunkel, Schatten) und Art des Wuchses, wie im Sprite-Generator (tools/sprites_fels.py) */
export type Grow = 'lump' | 'prism' | 'gem' | 'spark' | 'amber' | 'pebble' | 'void' | 'sun';
export const ORE_PAL: Record<string, [string, string, string, string, Grow]> = {
  coal: ['#8a86a0', '#3a3448', '#1c1626', '#0a0810', 'lump'],
  copper: ['#ffc59a', '#ff8a4c', '#c4503a', '#5a2026', 'lump'],
  iron: ['#f4e6dc', '#c7aa9a', '#8a6a64', '#3a2628', 'lump'],
  crystal: ['#d8fffa', '#3ff0dc', '#1aa0b0', '#0c4252', 'prism'],
  gold: ['#fff6b8', '#ffd04d', '#d08a2a', '#5a3012', 'lump'],
  emerald: ['#c8ffc0', '#5cf07a', '#2b9c55', '#0c3e24', 'gem'],
  stardust: ['#f4dcff', '#bd6bff', '#7d3cd0', '#2a1258', 'spark'],
  bernstein: ['#ffe8a8', '#ffab3a', '#b8641e', '#4e2008', 'amber'],
  jade: ['#d4ffe2', '#4fd69a', '#1f8a6a', '#0a342a', 'pebble'],
  saphir: ['#d4e4ff', '#4f7dff', '#2a3db8', '#0e1650', 'gem'],
  rubin: ['#ffd0d6', '#ff3a5c', '#a81c42', '#420818', 'prism'],
  leerkristall: ['#f0e0ff', '#9a5cff', '#3a1888', '#0c0424', 'void'],
  sonnenstein: ['#ffffff', '#fff27a', '#ffa02a', '#7a3a0c', 'sun'],
};
const CRYSTAL: Record<Grow, boolean> = { lump: false, prism: true, gem: true, spark: true, amber: false, pebble: false, void: true, sun: true };

/**
 * Nachbar-Maske einer Zelle: Bits 0-3 = gleiche Form links/rechts/oben/unten, Bits 4-7 = schräg
 * oben links / oben rechts / unten links / unten rechts.
 */
export const M_L = 1, M_R = 2, M_T = 4, M_B = 8, M_TL = 16, M_TR = 32, M_BL = 64, M_BR = 128;

function hx(c: string): [number, number, number] { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function h2(a: number, b: number): number { return ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000; }
/**
 * Pixel einer Zelle des Brockens (16×16, RGBA, durchsichtig = Gestein darunter bleibt sichtbar).
 * Runde 19b (Wunsch der Person: „nicht so groß und dick, natürlicher“): je Zelle ein Erz-Knoten (leicht versetzt,
 * unregelmäßig rund), zu jedem gleichen Nachbarn läuft ein schmaler, welliger Gang bis zur Kanten-Mitte.
 * An der Kante ist der Gang immer gleich breit und mittig, so schließen Nachbarn nahtlos an.
 * dens 0/1/2 = arm (Gestein schaut durch), normal, reich (dicker, mehr Glanz, mehr Kristalle). v = Zufall je Zelle.
 */
export function bodyPixels(ore: string, dens: number, mask: number, v: number, N = 16): Uint8ClampedArray | null {
  const pal = ORE_PAL[ore];
  if (!pal) return null;
  const [HI, MD, LO, DK] = [hx(pal[0]), hx(pal[1]), hx(pal[2]), hx(pal[3])];
  const grow = pal[4];
  // Grundton etwas gedämpft, damit Brocken nicht greller sind als die einzelnen Erz-Blöcke
  const BASE: [number, number, number] = [MD[0] * 0.78 + LO[0] * 0.22, MD[1] * 0.78 + LO[1] * 0.22, MD[2] * 0.78 + LO[2] * 0.22];
  const L = !(mask & M_L), R = !(mask & M_R), T = !(mask & M_T), B = !(mask & M_B);
  const H = N / 2;
  // Knoten: etwas aus der Mitte gerückt, Größe je Dichte
  const cx = H + (h2(v, 1) - 0.5) * 2.5, cy = H + (h2(v, 2) - 0.5) * 2.5;
  const rc = (dens === 2 ? 5.3 : dens === 1 ? 4.8 : 4.3) + h2(v, 3) * 0.7;
  const RE = 3.4; // halbe Gang-Breite an der Kante (fest: nahtlos)
  // Gang zu jedem gleichen Nachbarn: schräg vom Knoten zu einem Punkt 3 Pixel vor der Kante, dann gerade hinaus
  // (das gerade Stück ist auf beiden Seiten der Kante gleich: nahtlos)
  const legs: [number, number, number, number][] = [];
  if (!L) legs.push([2.5, H, -1, H]);
  if (!R) legs.push([N - 2.5, H, N + 1, H]);
  if (!T) legs.push([H, 2.5, H, -1]);
  if (!B) legs.push([H, N - 2.5, H, N + 1]);
  // Wellen am Rand des Knotens (unregelmäßig rund statt Kreis)
  const wob = (ang: number) => 0.55 * Math.sin(ang * 3 + v) + 0.35 * Math.sin(ang * 5 + v * 1.7);
  const seg = (px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number] => {
    const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
    return [Math.hypot(px - ax - vx * t, py - ay - vy * t), t];
  };
  const inside = (x: number, y: number): boolean => {
    const px = x + 0.5, py = y + 0.5;
    const dx = px - cx, dy = py - cy;
    if (Math.hypot(dx, dy) <= rc + wob(Math.atan2(dy, dx))) return true;
    for (const [qx, qy, ex, ey] of legs) {
      const [d1, t] = seg(px, py, cx, cy, qx, qy);
      // dazwischen etwas dünner und wellig, am Ende genau RE
      const r = rc * (1 - t) + RE * t - Math.sin(t * Math.PI) * (0.7 - 0.6 * Math.sin(t * 9 + v));
      if (d1 <= r) return true;
      if (seg(px, py, qx, qy, ex, ey)[0] <= RE) return true;
    }
    return false;
  };
  const px = new Uint8ClampedArray(N * N * 4);
  const set = (x: number, y: number, c: [number, number, number], a = 255) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const o = (y * N + x) * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
  };
  const mix = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] =>
    [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const ins = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ins[y * N + x] = inside(x, y) ? 1 : 0;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < N && y < N ? ins[y * N + x] === 1 : inside(x, y));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!ins[y * N + x]) continue;
    const up = at(x, y - 1), dn = at(x, y + 1), lf = at(x - 1, y), rt = at(x + 1, y);
    if (!up || !dn || !lf || !rt) { set(x, y, DK); continue; }               // Kontur
    const up2 = at(x, y - 2), lf2 = at(x - 2, y), dn2 = at(x, y + 2), rt2 = at(x + 2, y);
    // Licht von oben links, Schatten unten rechts (Muster ist in 16er-Schritten gleich: nahtlos)
    let c: [number, number, number] = BASE;
    if (!up2 || !lf2) c = HI;
    else if (!dn2 || !rt2) c = LO;
    else {
      const n = h2(x * 3 + v, y * 5 + 11);
      // weiche Klumpen (in 16er-Schritten gleich, also nahtlos über die Zellen): Mulden dunkler, Kuppen heller
      const lump = Math.sin(x * 0.785 + 0.6) * Math.sin(y * 0.785 + 1.3) + 0.6 * Math.sin((x + y) * 0.393);
      if (grow === 'lump' || grow === 'pebble' || grow === 'amber') {
        // Metall/Kiesel: Klumpen mit Körnung
        c = lump < -0.75 ? LO : lump > 0.95 ? mix(BASE, HI, 0.6) : n < 0.12 ? LO : n > 0.93 ? HI : BASE;
        if (grow === 'amber' && n > 0.55 && n < 0.6) c = DK;                // Einschluss im Bernstein
      } else if (grow === 'spark' || grow === 'void') {
        // Sternenstaub/Leere: dunkler Grund mit Funken
        c = n > 0.93 ? HI : lump > 0.2 ? BASE : LO;
      } else if (grow === 'sun') {
        c = n > 0.7 || lump > 0.9 ? HI : BASE;
      } else {
        // Kristall: große schräge Facetten über den ganzen Brocken (in 16er-Schritten gleich: nahtlos)
        const d1 = ((x + y) % 16 + 16) % 16, d2 = ((x - y + 5) % 16 + 16) % 16;
        c = d1 === 0 ? mix(BASE, HI, 0.4) : d2 === 0 ? mix(BASE, LO, 0.45) : d1 < 4 ? mix(BASE, HI, 0.1) : lump < -0.8 ? mix(BASE, LO, 0.35) : BASE;
      }
    }
    // arm: Gestein schaut durch kleine Löcher
    if (dens === 0 && up2 && lf2 && dn2 && rt2 && h2(x + v * 7, y * 3) < 0.2) continue;
    set(x, y, c);
    // reich: ab und zu ein heller Funke
    if (dens === 2 && h2(x * 7 + v, y + 3) > 0.94) set(x, y, HI);
  }
  // leichter Schimmer im Gestein direkt um den Brocken (wie bei den einzelnen Erz-Blöcken)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (ins[y * N + x]) continue;
    if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) set(x, y, MD, (x + y) % 2 ? 70 : 45);
  }
  // Kristall-Wuchs (bzw. Körner bei Metall) an freien Seiten nach außen ins Gestein
  const tries = dens === 2 ? 3 : dens === 1 ? 2 : 1;
  const sides: [boolean, number][] = [[L, 0], [R, 1], [T, 2], [B, 3]];
  for (const [free, s] of sides) {
    if (!free) continue;
    for (let k = 0; k < tries; k++) {
      const r = h2(v * 13 + s * 7, k * 17 + 3);
      if (r > 0.42 + dens * 0.12) continue;
      const a = 4 + Math.floor(h2(v + k, s * 11 + 5) * (N - 8));
      // Startpunkt: erste Zelle außerhalb an dieser Stelle
      let x = s === 0 ? 0 : s === 1 ? N - 1 : a, y = s === 2 ? 0 : s === 3 ? N - 1 : a;
      const dx = s === 0 ? 1 : s === 1 ? -1 : 0, dy = s === 2 ? 1 : s === 3 ? -1 : 0;
      while (!at(x, y) && x >= 0 && y >= 0 && x < N && y < N) { x += dx; y += dy; }
      if (!at(x, y)) continue;
      const ox = -dx, oy = -dy, sx = dy !== 0 ? 1 : 0, sy = dx !== 0 ? 1 : 0;
      if (CRYSTAL[grow]) {
        // spitzer Kristall: 2 breit, 2-3 lang, Spitze hell
        const len = 2 + (h2(v, a + s) > 0.5 ? 1 : 0);
        for (let t = 1; t <= len; t++) {
          const qx = x + ox * t, qy = y + oy * t;
          if (qx < 1 || qy < 1 || qx > N - 2 || qy > N - 2) break;
          set(qx, qy, t === len ? HI : MD);
          if (t < len) set(qx + sx, qy + sy, t === 1 ? LO : DK);
        }
      } else {
        // Korn: kleiner Brocken knapp neben der Kontur (1 Pixel Gestein dazwischen)
        const qx = x + ox * 2, qy = y + oy * 2;
        if (qx < 1 || qy < 1 || qx > N - 3 || qy > N - 3) continue;
        set(qx, qy, HI); set(qx + sx, qy + sy, MD); set(qx + ox, qy + oy, LO); set(qx + ox + sx, qy + oy + sy, DK);
      }
    }
  }
  return px;
}
