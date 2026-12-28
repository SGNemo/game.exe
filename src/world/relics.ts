/**
 * Runde 20 (Wunsch der Person, nur Optik): Mehrblock-Funde im Fels. Wurzelstränge, Kisten, Loren auf Schienen,
 * alte Rohre, Skelette, Ammoniten, Kristallsäulen, Stoßzähne, umgestürzte Säulen, Meteoriten, Glut-Rippen.
 * Jeder Fund liegt über 2–6 gewöhnlichen Steinblöcken und ist als EIN Bild gemalt; die Krümel bauen die Blöcke
 * ganz normal ab (Erz, Härte, alles gleich) und der Fund zerfällt Stück für Stück mit.
 *
 * Rein (ohne Spielwelt, ohne Canvas): Arten, Formen, Platzierung aus der Saat (gruppiert an Fundstellen,
 * Arten je Tiefe) und die Pixel eines ganzen Fundes. Das Zeichnen steht in der Klasse `Relics` unten.
 */

export const CELL = 16;

export type RelicKind =
  | 'wurzel' | 'kiste' | 'lore' | 'rohr' | 'pilze' | 'skelett' | 'ammonit'
  | 'kristall' | 'stosszahn' | 'saeule' | 'meteorit' | 'glutrippe';

/** Farbleiter je Art: [Umriss/dunkel, Grund, hell, Glanz, Akzent] */
type Pal = [string, string, string, string, string];

interface KindDef {
  name: string;
  /** Tiefenbereich in m (weich: Gewicht fällt am Rand ab) */
  from: number; to: number; w: number;
  pal: Pal;
  /** leuchtet (Farbe für den Schein) */
  glow?: string;
}

export const RELIC_KINDS: Record<RelicKind, KindDef> = {
  wurzel:    { name: 'Wurzelstrang', from: 0, to: 30, w: 10, pal: ['#2a160c', '#6b4426', '#946238', '#c08a52', '#d8b07a'] },
  kiste:     { name: 'Versunkene Kiste', from: 3, to: 70, w: 5, pal: ['#23140c', '#6e4a2a', '#94683c', '#b88a52', '#8a8a96'] },
  pilze:     { name: 'Pilzkolonie', from: 4, to: 45, w: 5, pal: ['#1c1022', '#6a4a6e', '#c0a0b8', '#f0d8e8', '#7af0e0'], glow: '120,240,220' },
  lore:      { name: 'Alte Lore', from: 9, to: 90, w: 4, pal: ['#141018', '#5a4c52', '#867478', '#b8a4a0', '#8a5a32'] },
  rohr:      { name: 'Altes Rohr', from: 12, to: 140, w: 4, pal: ['#141a16', '#3e6a5a', '#5f9a7e', '#a8d8b8', '#b87848'] },
  skelett:   { name: 'Skelett', from: 15, to: 120, w: 7, pal: ['#2a2420', '#b8aa90', '#ddd0b4', '#f6eedc', '#6a5a48'] },
  ammonit:   { name: 'Ammonit', from: 15, to: 140, w: 5, pal: ['#2a1c14', '#a0704a', '#c89868', '#ecc89a', '#7a4e30'] },
  kristall:  { name: 'Kristallsäule', from: 36, to: 140, w: 5, pal: ['#1a1238', '#6a58c8', '#9a8af0', '#e0d8ff', '#c8f0ff'], glow: '170,150,255' },
  stosszahn: { name: 'Stoßzahn', from: 55, to: 100, w: 5, pal: ['#2a2622', '#c8bca4', '#e8dec8', '#fffaf0', '#8a7a68'] },
  saeule:    { name: 'Umgestürzte Säule', from: 80, to: 320, w: 3, pal: ['#1c1824', '#6e6a80', '#9894a8', '#cac6d8', '#c8a050'] },
  meteorit:  { name: 'Meteorit', from: 100, to: 9999, w: 4, pal: ['#0e0a14', '#3a3240', '#5a5060', '#8a8090', '#ffc860'], glow: '255,190,90' },
  glutrippe: { name: 'Glut-Gerippe', from: 130, to: 9999, w: 6, pal: ['#1a0a08', '#7a4a3a', '#a8705a', '#d8a080', '#ff8a40'], glow: '255,120,60' },
};
export const RELIC_IDS = Object.keys(RELIC_KINDS) as RelicKind[];

export interface Relic {
  kind: RelicKind;
  /** Zellen in Weg-Reihenfolge (für Stränge), Feld-Indizes */
  cells: number[];
  /** Begrenzungsrahmen in Zellen */
  x0: number; y0: number; w: number; h: number;
  /** fester Zufall für das Bild */
  v: number;
}

/** kleiner fester Zufall */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gewicht einer Art in dieser Tiefe (weich am Rand) */
export function kindWeight(k: RelicKind, depth: number): number {
  const d = RELIC_KINDS[k];
  if (depth < d.from - 4 || depth > d.to + 10) return 0;
  let w = d.w;
  if (depth < d.from) w *= 0.25;
  if (depth > d.to) w *= 0.3;
  // Knochenbett: Skelette und Ammoniten gehäuft; Kristallgrotte: Kristalle; Eishöhle: Stoßzähne
  if ((k === 'skelett' || k === 'ammonit') && depth >= 17 && depth < 24) w *= 3;
  if (k === 'kristall' && depth >= 40 && depth < 60) w *= 1.3;
  if (k === 'stosszahn' && depth >= 60 && depth < 80) w *= 2;
  if (k === 'pilze' && depth >= 5 && depth < 10) w *= 3;
  return w;
}

export function pickKind(depth: number, rnd: () => number): RelicKind | null {
  let sum = 0;
  for (const k of RELIC_IDS) sum += kindWeight(k, depth);
  if (sum <= 0) return null;
  let p = rnd() * sum;
  for (const k of RELIC_IDS) { p -= kindWeight(k, depth); if (p <= 0) return k; }
  return RELIC_IDS[0];
}

type C = [number, number];

/** Form einer Art in Zellen (relativ), in Weg-Reihenfolge. */
export function layoutFor(kind: RelicKind, rnd: () => number): C[] {
  const mir = rnd() < 0.5;
  const flipX = (cs: C[]): C[] => {
    if (!mir) return cs;
    const mx = Math.max(...cs.map(c => c[0]));
    return cs.map(([x, y]) => [mx - x, y] as C);
  };
  const line = (n: number, vert: boolean): C[] => Array.from({ length: n }, (_, k) => (vert ? [0, k] : [k, 0]) as C);
  switch (kind) {
    case 'wurzel': {
      // Strang: meist seitwärts, manchmal ein Schritt nach unten, nie nach oben
      const n = 3 + Math.floor(rnd() * 3);
      const cs: C[] = [[0, 0]];
      let x = 0, y = 0, downs = 0;
      for (let k = 1; k < n; k++) {
        if (k > 1 && downs < 2 && rnd() < 0.35) { y++; downs++; } else x++;
        cs.push([x, y]);
      }
      return flipX(cs);
    }
    case 'rohr': {
      const n = 3 + Math.floor(rnd() * 3);
      if (rnd() < 0.55) return line(n, rnd() < 0.25);
      // mit einem Knick
      const a = 1 + Math.floor(rnd() * (n - 2));
      const cs: C[] = [];
      for (let k = 0; k <= a; k++) cs.push([k, 0]);
      for (let k = 1; k < n - a; k++) cs.push([a, k]);
      return flipX(cs);
    }
    case 'skelett': case 'glutrippe': return line(4 + Math.floor(rnd() * 2), false);
    case 'lore': return line(4, false);
    case 'kiste': {
      const r = rnd();
      return r < 0.45 ? line(2, false) : r < 0.75 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : line(2, true);
    }
    case 'pilze': {
      const r = rnd();
      return r < 0.4 ? line(2, false) : r < 0.75 ? line(3, false) : flipX([[0, 0], [1, 0], [1, 1]]);
    }
    case 'ammonit': case 'meteorit': return [[0, 0], [1, 0], [0, 1], [1, 1]];
    case 'kristall': {
      const r = rnd();
      return r < 0.5 ? [[0, 2], [0, 1], [0, 0]] : r < 0.8 ? [[0, 1], [0, 0]] : flipX([[0, 1], [1, 1], [1, 0]]);
    }
    case 'stosszahn': return flipX([[0, 1], [1, 1], [2, 1], [2, 0]]);
    case 'saeule': return line(3, rnd() < 0.3);
  }
}

export interface PlaceInput {
  cols: number; rows: number; seed: number; depth0: number;
  /** Tiefe einer Reihe in m */
  depthOf: (y: number) => number;
  /** darf hier ein Fund liegen (gewöhnlicher Stein) */
  ok: (i: number) => boolean;
}

/**
 * Funde eines Feldes, gruppiert an 1–3 Fundstellen (Knochenlager, Grubenrest …), dazwischen einzelne.
 * Kein Fund berührt einen anderen (eine Zelle Abstand), alle Zellen erfüllen `ok`.
 */
export function placeRelics(p: PlaceInput): Relic[] {
  const { cols, rows } = p;
  const N = cols * rows;
  if (N < 60) return [];
  const rnd = mulberry((p.seed ^ Math.imul(p.depth0 + 17, 2654435761) ^ 0x5eed7) >>> 0);
  // Runde 21 (Person: „fliegen da und sind unschön“): deutlich weniger Funde je Feld, damit sie besonders bleiben
  const target = Math.max(1, Math.min(5, Math.round((N / 380) * (0.75 + rnd() * 0.5))));
  const nSpots = 1 + Math.floor(rnd() * Math.min(3, 1 + N / 400));
  const spots: C[] = [];
  for (let k = 0; k < nSpots; k++) spots.push([Math.floor(rnd() * cols), 1 + Math.floor(rnd() * (rows - 1))]);
  const used = new Uint8Array(N);
  const out: Relic[] = [];
  for (let tries = 0; tries < target * 30 && out.length < target; tries++) {
    let cx: number, cy: number;
    if (rnd() < 0.7) {
      const s = spots[Math.floor(rnd() * spots.length)];
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (3 + Math.sqrt(N) * 0.15);
      cx = Math.round(s[0] + Math.cos(a) * r * 1.4); cy = Math.round(s[1] + Math.sin(a) * r * 0.8);
    } else { cx = Math.floor(rnd() * cols); cy = Math.floor(rnd() * rows); }
    const kind = pickKind(p.depthOf(Math.max(0, Math.min(rows - 1, cy))), rnd);
    if (!kind) continue;
    const lay = layoutFor(kind, rnd);
    const cells: number[] = [];
    let bad = false;
    for (const [dx, dy] of lay) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 1 || x >= cols || y >= rows) { bad = true; break; }
      const i = y * cols + x;
      if (used[i] || !p.ok(i)) { bad = true; break; }
      cells.push(i);
    }
    if (bad) continue;
    // Abstand: keine Nachbar-Zelle eines anderen Fundes
    for (const i of cells) {
      const x = i % cols, y = (i - x) / cols;
      for (let dy = -2; dy <= 2 && !bad; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
        if (used[yy * cols + xx] === 2) { bad = true; break; }
      }
      if (bad) break;
    }
    if (bad) continue;
    for (const i of cells) used[i] = 2;
    const xs = lay.map(c => c[0]), ys = lay.map(c => c[1]);
    out.push({ kind, cells, x0: cx, y0: cy, w: Math.max(...xs) + 1, h: Math.max(...ys) + 1, v: Math.floor(rnd() * 1e6) });
  }
  return out;
}

// ---------------------------------------------------------------- Malen

/** Material-Gitter eines Fundes: 0 leer, 1..5 Farbleiter-Stufe */
class Grid {
  readonly W: number; readonly H: number;
  readonly m: Uint8Array;
  private inside: Uint8Array;
  constructor(public r: Relic, cols: number) {
    this.W = r.w * CELL; this.H = r.h * CELL;
    this.m = new Uint8Array(this.W * this.H);
    this.inside = new Uint8Array(this.W * this.H);
    // nur in den eigenen Zellen, 1 Pixel Abstand zu fremden Nachbar-Zellen (sitzt im Fels, berührt keine Kante)
    const own = new Set(r.cells.map(i => { const x = i % cols, y = (i - x) / cols; return (y - r.y0) * 64 + (x - r.x0); }));
    const has = (cx: number, cy: number) => own.has(cy * 64 + cx);
    for (const key of own) {
      const cx = key % 64, cy = (key - cx) / 64;
      for (let py = 0; py < CELL; py++) for (let px = 0; px < CELL; px++) {
        if (px < 1 && !has(cx - 1, cy)) continue;
        if (px > CELL - 2 && !has(cx + 1, cy)) continue;
        if (py < 1 && !has(cx, cy - 1)) continue;
        if (py > CELL - 2 && !has(cx, cy + 1)) continue;
        this.inside[(cy * CELL + py) * this.W + cx * CELL + px] = 1;
      }
    }
  }
  ok(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.W && y < this.H && this.inside[y * this.W + x] === 1; }
  set(x: number, y: number, c: number) { x = Math.round(x); y = Math.round(y); if (this.ok(x, y)) this.m[y * this.W + x] = c; }
  get(x: number, y: number): number { return x >= 0 && y >= 0 && x < this.W && y < this.H ? this.m[y * this.W + x] : 0; }
  disc(cx: number, cy: number, r: number, c: number) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) this.set(x, y, c);
  }
  rect(x0: number, y0: number, w: number, h: number, c: number) {
    for (let y = Math.round(y0); y < Math.round(y0 + h); y++) for (let x = Math.round(x0); x < Math.round(x0 + w); x++) this.set(x, y, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, th: number, c: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
      if (th <= 1) this.set(x, y, c); else this.disc(x, y, th / 2, c);
    }
  }
}

/** Mittelpunkte der Weg-Zellen in Pixeln des Fundes */
function pathPts(r: Relic, cols: number): C[] {
  return r.cells.map(i => { const x = i % cols, y = (i - x) / cols; return [(x - r.x0) * CELL + CELL / 2, (y - r.y0) * CELL + CELL / 2] as C; });
}

/** glatter Weg mit Wackeln: Punkte alle ~1 px */
function smoothPath(pts: C[], rnd: () => number, wob: number): C[] {
  if (pts.length === 1) return [pts[0]];
  // Ecken abrunden: Zwischenpunkte an den Zell-Kanten
  const ctrl: C[] = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k];
    ctrl.push([(a[0] + b[0]) / 2 + (rnd() - 0.5) * wob, (a[1] + b[1]) / 2 + (rnd() - 0.5) * wob]);
  }
  ctrl.push(pts[pts.length - 1]);
  const out: C[] = [];
  // Ränder etwas nach außen verlängern, damit der Strang an den Enden im Fels verschwindet
  const first = pts[0], last = pts[pts.length - 1];
  const d0: C = [first[0] - ctrl[1][0], first[1] - ctrl[1][1]], d1: C = [last[0] - ctrl[ctrl.length - 2][0], last[1] - ctrl[ctrl.length - 2][1]];
  const ext = (p: C, d: C): C => { const l = Math.hypot(d[0], d[1]) || 1; return [p[0] + (d[0] / l) * 6, p[1] + (d[1] / l) * 6]; };
  const all = [ext(first, d0), ...ctrl, ext(last, d1)];
  for (let k = 1; k < all.length; k++) {
    const a = all[k - 1], b = all[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let s = 0; s < n; s++) out.push([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]);
  }
  out.push(all[all.length - 1]);
  // leicht glätten
  for (let it = 0; it < 3; it++) for (let k = 1; k < out.length - 1; k++) out[k] = [(out[k - 1][0] + out[k][0] * 2 + out[k + 1][0]) / 4, (out[k - 1][1] + out[k][1] * 2 + out[k + 1][1]) / 4];
  return out;
}

function paintKind(g: Grid, r: Relic, cols: number, rnd: () => number) {
  const W = g.W, H = g.H;
  const P = pathPts(r, cols);
  switch (r.kind) {
    case 'wurzel': {
      const path = smoothPath(P, rnd, 7);
      const n = path.length;
      path.forEach(([x, y], k) => {
        const u = k / n, th = 2.2 + 2.6 * Math.sin(Math.PI * Math.min(1, u * 1.2)) * (1 - u * 0.4);
        g.disc(x, y, th / 2, 2);
        if (k % 3 === 0) g.set(x - 1, y - th / 2 + 0.5, 3);
      });
      // Faserwurzeln
      for (let k = 6; k < n - 4; k += 5 + Math.floor(rnd() * 5)) {
        const [x, y] = path[k], dir = rnd() < 0.7 ? 1 : -1, len = 4 + rnd() * 6, sx = (rnd() - 0.5) * 6;
        g.line(x, y, x + sx, y + dir * len, 1, rnd() < 0.5 ? 2 : 5);
      }
      // Knoten
      for (let k = 0; k < 2; k++) { const [x, y] = path[Math.floor(n * (0.25 + rnd() * 0.5))]; g.disc(x, y, 2.2, 3); g.set(x, y, 4); }
      break;
    }
    case 'rohr': {
      const path = smoothPath(P, rnd, 0);
      for (const [x, y] of path) g.disc(x, y, 3.2, 2);
      for (const [x, y] of path) { g.set(x - 1, y - 2, 3); g.set(x, y - 2, 3); }
      // Flansche an den Zell-Grenzen, Rost-Flecken
      for (let k = 1; k < P.length; k++) {
        const a = P[k - 1], b = P[k], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const horiz = a[1] === b[1];
        if (horiz) g.rect(mx - 1, my - 5, 3, 10, 1); else g.rect(mx - 5, my - 1, 10, 3, 1);
        if (horiz) g.rect(mx, my - 4, 1, 8, 3); else g.rect(mx - 4, my, 8, 1, 3);
      }
      for (let k = 0; k < 3 + P.length; k++) { const [x, y] = path[Math.floor(rnd() * path.length)]; g.disc(x + rnd() * 2 - 1, y + rnd() * 2 - 1, 1, 5); }
      break;
    }
    case 'skelett': case 'glutrippe': {
      const head = rnd() < 0.5 ? 0 : 1; // Kopf links oder rechts
      const y0 = H / 2 + (rnd() - 0.5) * 2;
      const x0 = head === 0 ? 10 : 6, x1 = head === 0 ? W - 6 : W - 10;
      // Wirbelsäule leicht gebogen, Wirbel einzeln
      const yAt = (x: number) => y0 + Math.sin((x / W) * Math.PI) * -2.5;
      for (let x = x0; x <= x1; x += 3) { g.disc(x, yAt(x), 1.6, 2); g.set(x - 1, yAt(x) - 1, 3); }
      // Rippen (in der Mitte am längsten), gebogen und nach hinten geschwungen
      const back = head === 0 ? 1 : -1;
      const rs = x0 + 9 + Math.floor(rnd() * 2), re = x1 - 8;
      for (let x = rs; x < re; x += 5) {
        const u = (x - rs) / Math.max(1, re - rs), len = 3.5 + 4 * Math.sin(Math.PI * (0.15 + u * 0.85));
        for (const sg of [-1, 1]) {
          let px = x, py = yAt(x);
          for (let s = 1; s <= len; s++) {
            const nx = x + back * (s * s) / (len * 1.6), ny = yAt(x) + sg * s;
            g.line(px, py, nx, ny, 1, sg < 0 ? 3 : 2);
            px = nx; py = ny;
          }
        }
      }
      // Schädel
      const hx = head === 0 ? 6 : W - 6, hy = yAt(hx) - 0.5;
      g.disc(hx, hy, 4.2, 2); g.disc(hx + (head === 0 ? -1 : 1), hy - 1, 3, 3);
      g.rect(head === 0 ? hx - 6 : hx + 2, hy + 1, 4, 2, 2); // Kiefer
      g.set(hx + (head === 0 ? -1 : 1), hy - 0.5, 1); g.set(hx + (head === 0 ? -2 : 2), hy - 0.5, 1); // Auge
      // Beine/Schwanz
      const tx = head === 0 ? x1 : x0;
      g.line(tx, yAt(tx), tx + (head === 0 ? 4 : -4), yAt(tx) + 2, 1, 2);
      for (const lx of [W * 0.35, W * 0.7]) { g.line(lx, yAt(lx) + 2, lx - 2, H - 3, 1.5, 2); g.set(lx - 3, H - 3, 3); }
      if (r.kind === 'glutrippe') for (let k = 0; k < 6; k++) { const x = 8 + rnd() * (W - 16); g.set(x, yAt(x), 5); }
      break;
    }
    case 'lore': {
      // Schienen über alle vier Zellen, Schwellen, darauf eine Lore in der Mitte
      const ry = H - 4;
      for (let x = 0; x < W; x++) { g.set(x, ry, 3); g.set(x, ry + 1, 1); }
      for (let x = 2; x < W; x += 5) g.rect(x, ry + 1, 2, 2, 5);
      const cx0 = Math.floor(W / 2 - 11 + (rnd() - 0.5) * 6), cw = 22;
      g.rect(cx0, ry - 11, cw, 8, 2);
      g.rect(cx0 - 1, ry - 12, cw + 2, 2, 3);
      g.rect(cx0 + 2, ry - 9, cw - 4, 1, 1);
      g.rect(cx0 + 2, ry - 6, cw - 4, 1, 1);
      for (const wx of [cx0 + 4, cx0 + cw - 5]) { g.disc(wx, ry - 2, 2.3, 1); g.set(wx, ry - 2, 3); }
      // Erzbrocken in der Lore
      for (let k = 0; k < 4; k++) g.disc(cx0 + 4 + k * 4.5, ry - 13, 1.8, k % 2 ? 4 : 2);
      // Krümel-Hacke daneben
      if (rnd() < 0.6) { const px = cx0 + cw + 6; g.line(px, ry - 1, px + 5, ry - 9, 1, 5); g.line(px + 2, ry - 10, px + 8, ry - 7, 1, 3); }
      break;
    }
    case 'kiste': {
      if (r.w === 1) {
        // Fass (stehend)
        const cx = W / 2;
        for (let y = 3; y < H - 3; y++) { const bulge = 5.5 + 1.5 * Math.sin(((y - 3) / (H - 6)) * Math.PI); g.rect(cx - bulge, y, bulge * 2, 1, 2); }
        for (const y of [6, H / 2, H - 7]) g.rect(cx - 7, y, 14, 1.5, 5);
        for (let y = 4; y < H - 4; y += 3) g.set(cx - 3, y, 3);
        g.rect(cx - 5, 2, 10, 2, 3);
        break;
      }
      const x0 = 3, y0 = 3, w = W - 6, h = H - 6;
      g.rect(x0, y0, w, h, 2);
      for (let y = y0 + 3; y < y0 + h; y += 4) g.rect(x0 + 1, y, w - 2, 1, 1);
      g.rect(x0, y0, w, 2, 3); g.rect(x0, y0, 2, h, 3);
      g.rect(x0 + w - 2, y0, 2, h, 1); g.rect(x0, y0 + h - 2, w, 2, 1);
      // Querstrebe
      g.line(x0 + 2, y0 + h - 3, x0 + w - 3, y0 + 2, 1.5, 3);
      // Beschläge
      for (const [bx, by] of [[x0 + 1, y0 + 1], [x0 + w - 3, y0 + 1], [x0 + 1, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) g.rect(bx, by, 2, 2, 5);
      // ein Brett fehlt: Inhalt glänzt durch
      if (rnd() < 0.6) { const yy = y0 + 4 + Math.floor(rnd() * (h - 10)); g.rect(x0 + 4, yy, w * 0.4, 2, 4); }
      break;
    }
    case 'pilze': {
      // Kolonie: Stiele aus einer Spalte, Hüte in verschiedenen Größen
      const n = 3 + r.cells.length * 2;
      const base = P.map(p => p);
      for (let k = 0; k < n; k++) {
        const [bx, by] = base[k % base.length];
        const x = bx + (rnd() - 0.5) * 12, y = by + 5 + rnd() * 2, h = 4 + rnd() * 7, cr = 2 + rnd() * 2.6;
        g.line(x, y, x + (rnd() - 0.5) * 2, y - h, 1.4, 2);
        g.disc(x, y - h - cr * 0.3, cr, 3);
        g.rect(x - cr, y - h - cr * 0.3, cr * 2, 1, 2);
        g.set(x - cr * 0.4, y - h - cr * 0.8, 5); g.set(x + cr * 0.3, y - h - cr * 0.5, 5);
      }
      // Myzel
      for (const [bx, by] of base) g.line(bx - 7, by + 6, bx + 7, by + 6 + (rnd() - 0.5) * 2, 1, 2);
      break;
    }
    case 'ammonit': {
      const cx = W / 2 + (rnd() - 0.5) * 2, cy = H / 2 + (rnd() - 0.5) * 2, R = Math.min(W, H) / 2 - 3;
      g.disc(cx, cy, R, 2);
      // Spirale als dunkle Linie, Rippen quer
      const turns = 3.2;
      let px = cx, py = cy;
      for (let k = 0; k <= 400; k++) {
        const u = k / 400, a = u * turns * Math.PI * 2, rr = R * u;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        g.line(px, py, x, y, 1, 1);
        if (k % 14 === 0 && u > 0.25) g.line(x, y, cx + Math.cos(a) * rr * 0.82, cy + Math.sin(a) * rr * 0.82, 1, 3);
        px = x; py = y;
      }
      g.disc(cx - R * 0.35, cy - R * 0.4, 2, 4);
      break;
    }
    case 'kristall': {
      // Prismen wachsen vom unteren Ende des Weges in Wegrichtung
      const [bx, by] = P[0], [ex, ey] = P[P.length - 1];
      const dx = ex - bx, dy = ey - by, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const nx = -uy, ny = ux;
      const n = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * 4 + (rnd() - 0.5) * 2;
        const len = (L + CELL * 0.6) * (k === Math.floor(n / 2) ? 1 : 0.45 + rnd() * 0.4);
        const sx = bx - ux * 6 + nx * off, sy = by - uy * 6 + ny * off;
        const tilt = (rnd() - 0.5) * 0.35;
        const vx = ux + nx * tilt, vy = uy + ny * tilt;
        const th = k === Math.floor(n / 2) ? 5 : 3.5;
        for (let s = 0; s < len; s++) {
          const w2 = s > len - th ? (len - s) : th;
          for (let q = -w2 / 2; q <= w2 / 2; q += 0.5) g.set(sx + vx * s + nx * q, sy + vy * s + ny * q, q < -w2 / 4 ? 3 : 2);
        }
        g.set(sx + vx * (len - 2), sy + vy * (len - 2), 4);
        g.set(sx + vx * (len * 0.5) - nx, sy + vy * (len * 0.5) - ny, 5);
      }
      break;
    }
    case 'stosszahn': {
      // gebogen: von links unten nach rechts oben (Zellen: 3 unten, 1 oben rechts)
      const mirrored = r.cells.length && (r.cells[0] % cols) - r.x0 > 0;
      const pts: C[] = [];
      for (let k = 0; k <= 60; k++) {
        const u = k / 60;
        let x = 5 + u * (W - 13), y = H - 9 - Math.pow(u, 2.3) * (H - 17) + Math.sin(u * Math.PI) * 1.5;
        if (mirrored) x = W - x;
        pts.push([x, y]);
      }
      pts.forEach(([x, y], k) => { const th = 8 - 6 * (k / 60); g.disc(x, y, th / 2, 2); g.set(x, y - th / 2 + 1, 3); });
      for (let k = 6; k < 54; k += 8) { const [x, y] = pts[k]; g.set(x, y, 5); g.set(x + 1, y, 5); }
      const tip = pts[60]; g.set(tip[0], tip[1], 4);
      break;
    }
    case 'saeule': {
      const vert = r.h > r.w;
      // Trommeln mit Kanneluren, eine liegt etwas verschoben
      const n = vert ? r.h : r.w;
      for (let k = 0; k < n; k++) {
        const sh = k === 1 ? (rnd() - 0.5) * 3 : 0;
        if (vert) {
          const y = k * CELL + 1, x = W / 2 - 6 + sh;
          g.rect(x, y, 12, CELL - 2, 2);
          for (let q = 2; q < 12; q += 3) g.rect(x + q, y + 1, 1, CELL - 4, 1);
          g.rect(x, y, 2, CELL - 2, 3);
        } else {
          const x = k * CELL + 1, y = H / 2 - 6 + sh;
          g.rect(x, y, CELL - 2, 12, 2);
          for (let q = 2; q < 12; q += 3) g.rect(x + 1, y + q, CELL - 4, 1, 1);
          g.rect(x, y, CELL - 2, 2, 3);
        }
      }
      // Kapitell mit Goldrand am Ende
      if (vert) { g.rect(W / 2 - 8, 1, 16, 3, 3); g.rect(W / 2 - 8, 4, 16, 1, 5); }
      else { g.rect(1, H / 2 - 8, 3, 16, 3); g.rect(4, H / 2 - 8, 1, 16, 5); }
      break;
    }
    case 'meteorit': {
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 3;
      for (let a = 0; a < Math.PI * 2; a += 0.05) {
        const rr = R * (0.82 + 0.18 * Math.sin(a * 3 + r.v) * Math.cos(a * 2));
        g.line(cx, cy, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1, 2);
      }
      // Krater und glühende Adern
      for (let k = 0; k < 4; k++) { const a = rnd() * 6.28, d = rnd() * R * 0.6; g.disc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.6 + rnd(), 1); }
      for (let k = 0; k < 3; k++) {
        let x = cx + (rnd() - 0.5) * R, y = cy + (rnd() - 0.5) * R;
        for (let s = 0; s < 8; s++) { const nx = x + (rnd() - 0.5) * 4, ny = y + (rnd() - 0.5) * 4; if (g.get(Math.round(nx), Math.round(ny))) g.line(x, y, nx, ny, 1, 5); x = nx; y = ny; }
      }
      g.disc(cx - R * 0.4, cy - R * 0.45, 2, 3);
      break;
    }
  }
}

/**
 * Pixel eines ganzen Fundes (RGBA, w×16 mal h×16), mit Licht oben links, Schatten unten rechts und einem
 * weichen dunklen Rand im Fels (der Fund sitzt eingebettet). Rein und fest für dieselbe Eingabe.
 */
export function relicPixels(r: Relic, cols: number): { W: number; H: number; px: Uint8ClampedArray } {
  const g = new Grid(r, cols);
  const rnd = mulberry(r.v * 7919 + 13);
  paintKind(g, r, cols, rnd);
  const pal = RELIC_KINDS[r.kind].pal.map(hex);
  const { W, H, m } = g;
  const px = new Uint8ClampedArray(W * H * 4);
  const put = (k: number, c: [number, number, number], a: number) => { px[k * 4] = c[0]; px[k * 4 + 1] = c[1]; px[k * 4 + 2] = c[2]; px[k * 4 + 3] = a; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, c = m[k];
    if (c) {
      let col = pal[c - 1];
      // Licht/Schatten an der Kontur (nicht beim Akzent)
      if (c !== 5 && c !== 1) {
        if (!g.get(x - 1, y) || !g.get(x, y - 1)) col = mix(col, pal[3], 0.45);
        else if (!g.get(x + 1, y) || !g.get(x, y + 1)) col = mix(col, pal[0], 0.4);
      }
      put(k, col, 255);
      continue;
    }
    // eingebettet: dunkler Hof um den Fund (nur in den eigenen Zellen)
    if (!g.ok(x, y)) continue;
    let near = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g.get(x + dx, y + dy)) near++;
    if (near) put(k, pal[0], near >= 3 ? 210 : 150);
    else {
      let far = 0;
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) if (g.get(x + dx, y + dy)) far++;
      if (far) put(k, [10, 6, 18], 70);
    }
  }
  return { W, H, px };
}

function hex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: [number, number, number], b: [number, number, number], u: number): [number, number, number] {
  return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)];
}

/**
 * Fund in eine Felsplatte der Rückwand einbetten (Runde 21, Wunsch der Person: nicht frei schweben).
 * Nimmt die Pixel aus relicPixels (nur der Fund selbst zählt, alpha 255) und legt eine unregelmäßige Steinplatte
 * mit Rand P drumherum: dunkle Bruchkante außen, Schatten oben in der Nische, Licht unten. Der Fund wird zum
 * Gestein hin gedämpft und wirkt eingraviert. Rein (gleiche Eingabe = gleiche Pixel).
 */
export function embedPixels(src: Uint8ClampedArray, W: number, H: number, v: number, P = 9): { W: number; H: number; px: Uint8ClampedArray } {
  const W2 = W + P * 2, H2 = H + P * 2;
  const body = new Uint8Array(W2 * H2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src[(y * W + x) * 4 + 3] === 255) body[(y + P) * W2 + x + P] = 1;
  const isB = (x: number, y: number) => x >= 0 && y >= 0 && x < W2 && y < H2 && body[y * W2 + x] === 1;
  // Abstand zum Fund (Chebyshev, bis P), Rand mit Rauschen ausfransen
  const hash = (x: number, y: number) => ((((x * 374761393) ^ (y * 668265263) ^ (v * 2246822519)) >>> 0) % 1000) / 1000;
  // Platte = Fund „geschlossen“: erst weit ausdehnen (füllt Lücken zwischen Rippen, Ästen …), dann wieder schrumpfen
  const R = P, E = 3;
  const grow = new Uint8Array(W2 * H2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    let hit = 0;
    for (let dy = -R; dy <= R && !hit; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R && isB(x + dx, y + dy)) { hit = 1; break; }
    grow[y * W2 + x] = hit;
  }
  const isG = (x: number, y: number) => x >= 0 && y >= 0 && x < W2 && y < H2 && grow[y * W2 + x] === 1;
  const slab = new Uint8Array(W2 * H2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    if (!grow[y * W2 + x]) continue;
    // weicher Rand: Rauschen in 3er-Blöcken (Bruchstücke statt Pixel-Krümel)
    const e = E + (hash(x / 3 | 0, y / 3 | 0) > 0.6 ? 1 : 0);
    let ok = 1;
    for (let dy = -e; dy <= e && ok; dy++) for (let dx = -e; dx <= e; dx++) if (dx * dx + dy * dy <= e * e && !isG(x + dx, y + dy)) { ok = 0; break; }
    if (ok || body[y * W2 + x]) slab[y * W2 + x] = 1;
  }
  const isS = (x: number, y: number) => x >= 0 && y >= 0 && x < W2 && y < H2 && slab[y * W2 + x] === 1;
  const out = new Uint8ClampedArray(W2 * H2 * 4);
  const put = (k: number, c: [number, number, number], a: number) => { out[k * 4] = c[0]; out[k * 4 + 1] = c[1]; out[k * 4 + 2] = c[2]; out[k * 4 + 3] = a; };
  const STONE: [number, number, number] = [56, 46, 68], RIM: [number, number, number] = [12, 8, 18], LIT: [number, number, number] = [92, 80, 104], SHADE: [number, number, number] = [30, 22, 40];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const k = y * W2 + x;
    if (body[k]) {
      const o = ((y - P) * W + (x - P)) * 4;
      // Fund zum Gestein hin dämpfen, oben links eingraviert dunkler
      let c = mix([src[o], src[o + 1], src[o + 2]], STONE, 0.3);
      if (!isB(x - 1, y - 1)) c = mix(c, SHADE, 0.3);
      put(k, c, 255);
      continue;
    }
    if (!slab[k]) continue;
    const edge = !isS(x - 1, y) || !isS(x + 1, y) || !isS(x, y - 1) || !isS(x, y + 1);
    if (edge) { put(k, RIM, 200); continue; }
    // Nische: unter/rechts vom Fund Schatten, an der unteren Plattenkante Licht
    // Gestein der Platte: grobe Körnung (2er-Flecken), oben dunkler, unten heller, ein Saum am Fund
    const n = hash(x >> 1, y >> 1);
    let c = mix(SHADE, STONE, Math.min(1, 0.35 + (y / H2) * 0.9));
    if (n > 0.86) c = mix(c, LIT, 0.45);
    else if (n < 0.1) c = mix(c, RIM, 0.35);
    if (isB(x - 1, y - 1) || isB(x, y - 1) || isB(x - 1, y)) c = SHADE;
    else if (!isS(x, y + 1) || !isS(x + 1, y)) c = mix(c, RIM, 0.5);
    else if (!isS(x, y - 1) || !isS(x - 1, y)) c = mix(c, LIT, 0.6);
    put(k, c, 225);
  }
  return { W: W2, H: H2, px: out };
}

/** Farben für Bruchstücke beim Abbau */
export function relicChips(kind: RelicKind): string[] {
  const p = RELIC_KINDS[kind].pal;
  return [p[1], p[2], p[3], p[4]];
}
