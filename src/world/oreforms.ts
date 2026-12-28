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

/**
 * Nachbar-Maske einer Zelle: Bits 0-3 = gleiche Form links/rechts/oben/unten, Bits 4-7 = schräg
 * oben links / oben rechts / unten links / unten rechts.
 */
export const M_L = 1, M_R = 2, M_T = 4, M_B = 8, M_TL = 16, M_TR = 32, M_BL = 64, M_BR = 128;

function hx(c: string): [number, number, number] { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function h2(a: number, b: number): number { return ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000; }
/**
 * Pixel einer Zelle einer Erz-Form (16×16, RGBA, durchsichtig = darunter bleibt das normale Erz-Bild sichtbar).
 * Runde 20 (Wunsch der Person: „nicht so dick, natürlicher, in den Formen connectbar“): Die Zelle zeigt weiter das
 * gewohnte Erz im Gestein; darüber läuft nur eine feine, wellige Erz-Ader von einem kleinen Knoten zu jedem
 * gleichen Nachbarn bis zur Kanten-Mitte (dort immer gleich breit und mittig: nahtlos), mit Körnern daneben.
 * dens 0/1/2 = arm (Ader mit Lücken), normal, reich (etwas breiter, mehr Glanz). v = Zufall je Zelle.
 */
/** Breite der Verbindung je Seite (Runde 21, Wunsch der Person „mal flach, mal dick“): halbe Ader-Breite an der Kante je Stufe */
export const EDGE_W = [0.9, 1.6, 2.7];
/** Standard: alle vier Seiten mittel (Bits je Seite: links 0-1, rechts 2-3, oben 4-5, unten 6-7) */
export const EW_MID = 0b01010101;

/**
 * thread = nur die feine Verbindung (Runde 23, Wunsch der Person): der Block zeigt weiter sein Einzel-Erz-Bild,
 * darüber laufen nur dünne Fäden vom Erz in der Mitte zur gemeinsamen Kante, ohne Knoten und ohne Brocken.
 */
export function bodyPixels(ore: string, dens: number, mask: number, v: number, N = 16, ew = EW_MID, thread = false): Uint8ClampedArray | null {
  const pal = ORE_PAL[ore];
  if (!pal) return null;
  const [HI, MD, LO, DK] = [hx(pal[0]), hx(pal[1]), hx(pal[2]), hx(pal[3])];
  const H = N / 2;
  const cx = H + (h2(v, 1) - 0.5) * 4, cy = H + (h2(v, 2) - 0.5) * 4;
  // je Seite eigene Breite: beide Nachbarn bekommen dieselbe Stufe (nahtlos), so ist eine Ader mal flach, mal dick
  const RW = [0, 1, 2, 3].map(k => EDGE_W[Math.min(2, (ew >> (k * 2)) & 3)]);
  const legs: [number, number, number, number, number][] = [];
  if (mask & M_L) legs.push([3, H, -1, H, RW[0]]);
  if (mask & M_R) legs.push([N - 3, H, N + 1, H, RW[1]]);
  if (mask & M_T) legs.push([H, 3, H, -1, RW[2]]);
  if (mask & M_B) legs.push([H, N - 3, H, N + 1, RW[3]]);
  const wide = legs.reduce((m, l) => Math.max(m, l[4]), 0.9);
  const rc = thread ? 0 : 1.2 + wide * 0.75 + dens * 0.35 + h2(v, 3) * 0.6;
  const seg = (px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number] => {
    const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
    return [Math.hypot(px - ax - vx * t, py - ay - vy * t), t];
  };
  // gebogene Wege: vom Knoten zum Punkt vor der Kante mit seitlicher Welle (Pfad aus kurzen Stücken)
  const paths = legs.map(([qx, qy], li) => {
    const l0 = Math.hypot(qx - cx, qy - cy) || 1;
    // Faden beginnt erst am Rand des Einzel-Erzes (etwas versetzt je Bein), nicht in der Mitte
    const st = thread ? 3.5 + h2(v, li + 40) * 1.5 : 0;
    const sx = cx + (qx - cx) / l0 * st, sy = cy + (qy - cy) / l0 * st;
    const dx = qx - sx, dy = qy - sy, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    // Runde 22 (Kupfer wirkte wie Rohre): stärker gewunden, mit zweiter Welle, damit keine geraden Stäbe entstehen
    const amp = (h2(v, li * 7 + qx + qy) - 0.5) * (thread ? 3 : 6), amp2 = (h2(v, li * 11 + 5) - 0.5) * 2.4;
    const pts: [number, number, number][] = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10, o = Math.sin(t * Math.PI) * amp + Math.sin(t * Math.PI * 2) * amp2; pts.push([sx + dx * t + nx * o, sy + dy * t + ny * o, t]); }
    return pts;
  });
  // ausgefranster Rand: Rauschen je Pixel, an der Zell-Kante null (dort muss es nahtlos bleiben)
  const rag = (x: number, y: number) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    return e < 2 ? 0 : (h2(x * 5 + v, y * 9 + 1) - 0.5) * 1.3 * Math.min(1, (e - 1) / 2);
  };
  const inside = (x: number, y: number): boolean => {
    const px = x + 0.5, py = y + 0.5, rg = rag(x, y);
    if (!thread && Math.hypot(px - cx, py - cy) <= rc + rg) return true;
    for (let li = 0; li < legs.length; li++) {
      const [qx, qy, ex, ey, RE] = legs[li], pts = paths[li];
      for (let k = 1; k < pts.length; k++) {
        const [d1, u] = seg(px, py, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
        const t = pts[k - 1][2] + (pts[k][2] - pts[k - 1][2]) * u;
        // Breite schwillt an und wird schmaler (wie eine echte Ader), nicht gleichmäßig wie ein Rohr
        const r = thread
          ? RE * (0.35 + 0.65 * t) + (0.3 * RE * Math.sin(t * 7 + v + li * 2) + rg * 0.5) * (1 - t)
          : rc * (1 - t) * 0.75 + RE * (0.25 + 0.75 * t) + (0.5 * RE * Math.sin(t * 9 + v + li * 2) + rg) * (1 - t);
        if (d1 <= r) return true;
      }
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
  const ins = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) ins[y * N + x] = inside(x, y) ? 1 : 0;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < N && y < N ? ins[y * N + x] === 1 : inside(x, y));
  // Schatten unten rechts zuerst (ins Gestein), dann die Ader selbst
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (ins[y * N + x]) continue;
    if (at(x - 1, y - 1) || at(x, y - 1) || at(x - 1, y)) set(x, y, DK, 150);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!ins[y * N + x]) continue;
    // arm: kleine Lücken, aber nie an der Kante (nahtlos)
    if (dens === 0 && x > 1 && y > 1 && x < N - 2 && y < N - 2 && h2(x + v * 7, y * 3) < 0.18) continue;
    const top = !at(x, y - 1) || !at(x - 1, y), bot = !at(x, y + 1) || !at(x + 1, y);
    // fleckig statt sauberer Licht-/Schattenstreifen (sonst glänzt es wie ein Metallrohr)
    const n = h2(x * 13 + v * 3, y * 7 + 11);
    let c = top ? (n > 0.45 ? HI : MD) : bot ? (n > 0.3 ? LO : MD) : n < 0.22 ? LO : n > 0.92 ? HI : MD;
    if (dens === 2 && h2(x * 7 + v, y + 3) > 0.9) c = HI;
    set(x, y, c);
  }
  // Erz-Brocken entlang der Ader (wie bei einem einzelnen Erz-Block, nur auf dem Weg der Form verteilt):
  // Metall/Kiesel = runde Klumpen, Kristall-Erze = kleine spitze Kristalle
  const crystal = pal[4] === 'prism' || pal[4] === 'gem' || pal[4] === 'void' || pal[4] === 'spark' || pal[4] === 'sun';
  const spots: [number, number][] = [[cx, cy]];
  for (const pts of paths) for (const k of [4, 8]) spots.push([pts[k][0], pts[k][1]]);
  const nug = thread ? 0 : dens * 2 + Math.round(wide) + (legs.length >> 1);
  for (let k = 0; k < nug; k++) {
    const [sx0, sy0] = spots[Math.floor(h2(v * 11 + k, 5) * spots.length)];
    const ox = Math.round(sx0 - 1 + (h2(v + k * 3, 9) - 0.5) * 4), oy = Math.round(sy0 - 1 + (h2(v + k * 5, 17) - 0.5) * 4);
    if (ox < 2 || oy < 2 || ox > N - 4 || oy > N - 4) continue;
    if (crystal) {
      const len = 2 + (h2(v, k + 30) > 0.5 ? 1 : 0), lean = h2(v, k + 50) > 0.5 ? 1 : -1;
      for (let t = 0; t <= len; t++) {
        const qx = ox + (t === len ? lean : 0), qy = oy - t;
        set(qx, qy, t === len ? HI : t === 0 ? LO : MD);
        if (t < len) set(qx + 1, qy, t === 0 ? DK : LO);
      }
    } else {
      const big = dens === 2 || h2(v, k + 70) > 0.45;
      set(ox, oy, HI); set(ox + 1, oy, MD); set(ox, oy + 1, MD); set(ox + 1, oy + 1, LO);
      if (big) { set(ox + 2, oy, LO); set(ox + 2, oy + 1, DK); set(ox, oy + 2, LO); set(ox + 1, oy + 2, DK); set(ox + 2, oy + 2, DK); }
      else { set(ox + 2, oy + 1, DK); set(ox + 1, oy + 2, DK); }
    }
  }
  return px;
}
