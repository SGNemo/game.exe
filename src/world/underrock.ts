/**
 * Runde 29 (nur Optik, Wunsch der Person: gemütlich und dunkel): Der feste Fels rund um die Brett-Halle und
 * darunter war eine große, gleichförmig dunkle Fläche. Jetzt liegen dort dezent Gesteins-Schichten, kleine
 * Kristall-Nester mit weichem Schein, ein paar stille Grotten mit Glühwürmchen und Tümpel und feine Kiesel.
 * Alles bleibt dunkel (keine hellen Flächen), wird einmal je Halle in ein Bild gemalt und nach unten hin
 * dunkler. Kein `rnd()`, nichts in `update`. Vergleich: `?unterfels=0`.
 * Runde 30 (Wunsch der Person: Kristalle schöner, vielfältiger): Fundorte als Pixel-Art mit dunklem Umriss in
 * fünf Arten (`CRYSTAL_KINDS`) und sechs gedämpften Farben (`CRYSTAL_PAL`), Bild je Fundort aus `crystalArt`.
 */
import { runAll, type Job } from './slicejob';

/** fester Pseudo-Zufall 0..1 */
function hh(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Wie weit die Deko neben bzw. unter der Halle reicht (Welt-Pixel). */
export const UNDER_SIDE = 760, UNDER_BELOW = 820;
/** Wie stark die Kristall-/Glühwurm-Lichter scheinen (bewusst zart). */
export const UNDER_GLOW = 0.2;
/** Höhe eines Steins im Fels rund um die Halle bzw. an ihrer Rückwand (Welt-Pixel). */
export const ROCK_CELL = 20, WALL_CELL = 28;

export interface Hole { x: number; y: number; w: number; h: number }
export interface Strata { y: number; amp: number; per: number; ph: number }
/** Kristall-Fundort (Runde 30): Art, Größe, Farbe; `n` = Zahl der Spitzen. */
export type CrystalKind = 'busch' | 'spitze' | 'geode' | 'haenger' | 'saum';
export const CRYSTAL_KINDS: CrystalKind[] = ['busch', 'busch', 'spitze', 'geode', 'haenger', 'saum'];
export interface Crystal { x: number; y: number; n: number; col: number; kind: CrystalKind; size: number; moss: boolean }
export interface UnderPlan { strata: Strata[]; crystals: Crystal[]; grottos: Hole[] }

/** Platz-Plan (rein, getestet): nichts davon liegt in der Halle selbst (`hall` in Bild-Koordinaten). */
export function planUnder(W: number, H: number, hall: Hole, seed: number): UnderPlan {
  const inHall = (x: number, y: number, m: number) => x > hall.x - m && x < hall.x + hall.w + m && y > hall.y - m && y < hall.y + hall.h + m;
  const strata: Strata[] = [];
  for (let y = 40, k = 0; y < H - 20; k++) {
    strata.push({ y, amp: 3 + hh(seed, k * 3) * 6, per: 90 + hh(seed, k * 3 + 1) * 120, ph: hh(seed, k * 3 + 2) * 6.28 });
    y += 70 + Math.floor(hh(seed + 1, k) * 60);
  }
  const crystals: Crystal[] = [];
  for (let k = 0, tries = 0; crystals.length < Math.round(W * H / 85000) && tries < 400; tries++, k++) {
    const x = 12 + hh(seed + 2, k) * (W - 24), y = 12 + hh(seed + 3, k) * (H - 24);
    if (inHall(x, y, 30)) continue;
    if (crystals.some(c => Math.abs(c.x - x) < 80 && Math.abs(c.y - y) < 56)) continue;
    const kind = CRYSTAL_KINDS[Math.floor(hh(seed + 10, k) * CRYSTAL_KINDS.length)];
    // Farbe: Nachbarn ähneln sich (große weiche Farb-Gegenden), ab und zu eine andere
    const zone = Math.floor(hh(Math.floor(x / 420), Math.floor(y / 360) + seed) * CRYSTAL_PAL.length);
    const col = hh(seed + 5, k) < 0.7 ? zone : Math.floor(hh(seed + 11, k) * CRYSTAL_PAL.length);
    crystals.push({
      x: Math.round(x), y: Math.round(y), n: 3 + Math.floor(hh(seed + 4, k) * 4), col, kind,
      size: 11 + Math.floor(hh(seed + 12, k) * (kind === 'spitze' ? 12 : 10)), moss: hh(seed + 13, k) < 0.4,
    });
  }
  const grottos: Hole[] = [];
  for (let k = 0, tries = 0; grottos.length < Math.max(3, Math.round(W * H / 450000)) && tries < 300; tries++, k++) {
    const w = 80 + Math.floor(hh(seed + 6, k) * 80), h = 34 + Math.floor(hh(seed + 7, k) * 24);
    const x = 10 + hh(seed + 8, k) * (W - w - 20), y = 10 + hh(seed + 9, k) * (H - h - 30);
    if (inHall(x + w / 2, y + h / 2, Math.max(w, h))) continue;
    if (grottos.some(g => x < g.x + g.w + 60 && x + w + 60 > g.x && y < g.y + g.h + 40 && y + h + 40 > g.y)) continue;
    if (crystals.some(c => c.x > x - 16 && c.x < x + w + 16 && c.y > y - 16 && c.y < y + h + 16)) continue;
    grottos.push({ x: Math.round(x), y: Math.round(y), w, h });
  }
  return { strata, crystals, grottos };
}

/** Kristall-Farben (gedämpft, gemütlich): dunkle Seite, Mitte, Lichtseite, Glanz, Geoden-Innen, Schein. */
export const CRYSTAL_PAL: [string, string, string, string, string, string][] = [
  ['#4e3474', '#7650a6', '#a284d0', '#dccaf2', '#24163a', '160,120,210'], // Amethyst
  ['#24525a', '#3c8088', '#62aeaa', '#c6ece4', '#10282c', '110,190,190'], // Türkis
  ['#6a4422', '#9a6a34', '#c8964e', '#f0dcaa', '#2c1c0e', '210,160,90'], // Bernstein
  ['#6a2c4c', '#9a4a72', '#c8749a', '#f2cada', '#2c1020', '210,130,170'], // Rosenquarz
  ['#2e3e6a', '#48649c', '#7896cc', '#d6e4fa', '#141c34', '140,170,230'], // Eisblau
  ['#28503a', '#3e7a52', '#64a874', '#cceac4', '#10241a', '120,190,130'], // Jade
];
const OUTLINE = '#0c0814', ROCK = ['#211a2c', '#30263e', '#463a56'], MOSS = ['#2e5a34', '#4c8048'];

/** Bild eines Kristall-Fundorts als Farb-Index-Raster (rein, getestet).
 *  0 leer, 1 Umriss, 2-4 Fels dunkel/mittel/hell, 5-8 Kristall dunkel/mittel/hell/Glanz, 9 Geoden-Innen, 10-11 Moos.
 *  Fußpunkt (x, y des Fundorts) = (`ox`, `oy`). */
export function crystalArt(cr: Crystal): { w: number; h: number; ox: number; oy: number; px: Uint8Array } {
  const W = 64, H = 64, ox = 32, oy = cr.kind === 'haenger' ? 14 : 48;
  const px = new Uint8Array(W * H);
  const set = (x: number, y: number, v: number) => { if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1) px[y * W + x] = v; };
  const get = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? px[y * W + x] : 0);
  const r = (k: number) => hh(cr.x * 7 + cr.y, k);
  /** Säule mit Spitze: Fuß (bx, by), Breite w, Höhe h, Neigung lean (Pixel bis zur Spitze), dir -1 = nach oben */
  const prism = (bx: number, by: number, w: number, h: number, lean: number, dir: number) => {
    const tip = Math.ceil(w / 2);
    for (let q = 0; q < h; q++) {
      const wr = Math.max(1, Math.min(w, (w % 2) + 2 * (h - 1 - q)));
      const cx = bx + (lean * q) / Math.max(1, h - 1);
      const xs = Math.round(cx - wr / 2);
      for (let j = 0; j < wr; j++) {
        const f = wr === 1 ? 0.2 : j / (wr - 1);
        let v = f < 0.34 ? 7 : f < 0.7 ? 6 : 5;
        if (dir > 0) v = f < 0.34 ? 6 : f < 0.7 ? 7 : 5; // hängend: Licht von unten links anders
        if (q === h - 1 || (wr < w && j === 0 && q >= h - tip - 1)) v = 8;
        else if (j === 0 && wr === w && q > h * 0.25 && q < h - tip - 1 && q % 3 !== 0) v = 8;
        if (q === 0 && dir < 0 && v === 8) v = 7;
        set(xs + j, by + dir * q, v);
      }
    }
  };
  /** Fels-Brocken als Sockel bzw. Decke */
  const lump = (cx: number, cy: number, w: number, h: number, up: boolean) => {
    for (let q = 0; q < h; q++) {
      const t = up ? q / h : 1 - q / h; // up = Sockel: unten breit
      const half = Math.round((w / 2) * (0.55 + 0.45 * Math.sqrt(t)) + (r(40 + q) - 0.5) * 2);
      for (let x = -half; x <= half; x++) {
        const top = up ? q === h - 1 || get(cx + x, cy - q - 1) === 0 : q === 0;
        set(cx + x, up ? cy - q : cy + q, top && x < half - 1 ? 4 : x > half * 0.4 ? 2 : 3);
      }
    }
  };
  const s = cr.size;
  if (cr.kind === 'busch' || cr.kind === 'haenger') {
    const up = cr.kind === 'busch', dir = up ? -1 : 1, n = cr.n;
    const bw = Math.max(9, Math.round(s * 0.9));
    if (up) lump(ox, oy, bw, 4, true);
    else { lump(ox, oy, bw + 6, 3, false); lump(ox + Math.round((r(30) - 0.5) * 4), oy + 3, bw, 3, false); }
    const baseY = up ? oy - 3 : oy + 5;
    const order = [...Array(n).keys()].sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2)); // Mitte zuletzt = vorn
    for (const k of order) {
      const off = k - (n - 1) / 2, edge = Math.abs(off) / Math.max(1, (n - 1) / 2);
      const h = Math.max(4, Math.round(s * (1 - 0.55 * edge) * (0.8 + 0.3 * r(k))));
      const w = h > 11 ? 5 : h > 6 ? 4 : 3;
      const lean = Math.max(-h * 0.45, Math.min(h * 0.45, off * (1.2 + r(k + 9) * 1.3)));
      prism(ox + Math.round(off * 3), baseY, w, h, Math.round(lean), dir);
    }
  } else if (cr.kind === 'spitze') {
    lump(ox, oy, 12, 4, true);
    prism(ox - 4, oy - 2, 3, 4 + Math.floor(r(1) * 3), -3, -1);
    prism(ox + 5, oy - 2, 3, 5 + Math.floor(r(2) * 3), 3, -1);
    prism(ox, oy - 3, 6, s + 4, Math.round((r(3) - 0.5) * 4), -1);
    if (cr.n > 4) prism(ox + 2, oy - 3, 3, 6, 4, -1);
  } else if (cr.kind === 'geode') {
    // offene Druse: Fels-Schale (untere Hälfte), innen dunkel, Kristalle wachsen nach oben/innen heraus
    const rx = Math.round(s * 0.62) + 3, ry = Math.round(s * 0.5) + 2;
    for (let y = 0; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      const din = (x * x) / ((rx - 2.5) ** 2) + (y * y) / ((ry - 2.5) ** 2);
      set(ox + x, oy - ry + y, din > 1 ? (y < 2 ? 4 : x > rx * 0.3 ? 2 : 3) : 9);
    }
    const n = 2 + Math.ceil(cr.n * 0.75);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n - 0.5; // -0.5..0.5 quer durch die Schale
      const bx = ox + Math.round(u * (rx * 1.5)), depth = Math.sqrt(Math.max(0, 1 - (u * 2) ** 2 * 0.8));
      const by = oy - ry + Math.round((ry - 2.5) * depth);
      const h = Math.max(3, Math.round((ry + 2) * (0.6 + 0.5 * r(400 + k)) * (0.75 + 0.35 * depth)));
      prism(bx, by, h > 6 ? 3 : 2, h, Math.round(-u * h * 0.9), -1);
    }
  } else {
    // saum: Felsleiste mit vielen kleinen Spitzen
    const bw = Math.round(s * 1.7);
    for (let x = -bw / 2; x <= bw / 2; x++) {
      const hgt = 2 + (r(60 + x) < 0.3 ? 1 : 0);
      for (let q = 0; q < hgt; q++) set(ox + Math.round(x), oy - q, q === hgt - 1 ? 4 : 3);
    }
    for (let k = 0; k < cr.n + 2; k++) {
      const x = ox + Math.round((k / (cr.n + 1) - 0.5) * (bw - 4)) + Math.round((r(70 + k) - 0.5) * 2);
      const top = oy - 2 - (get(x, oy - 2) ? 1 : 0);
      prism(x, top, r(80 + k) < 0.75 ? 3 : 2, 3 + Math.floor(r(90 + k) * 5), Math.round((r(95 + k) - 0.5) * 3), -1);
    }
  }
  // Moos auf dem Fels
  if (cr.moss && cr.kind !== 'haenger') for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 1; y++) {
    const v = px[y * W + x];
    if ((v === 4 || v === 3) && px[(y - 1) * W + x] === 0 && r(500 + x) < 0.55) { set(x, y, 10); if (r(520 + x) < 0.4) set(x, y - 1, 11); break; }
  }
  // dunkler Umriss rund um alles
  const out = px.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (px[y * W + x]) continue;
    if (px[y * W + x - 1] || px[y * W + x + 1] || px[(y - 1) * W + x] || px[(y + 1) * W + x]) out[y * W + x] = 1;
  }
  return { w: W, h: H, ox, oy, px: out };
}

function drawCrystal(x: CanvasRenderingContext2D, cr: Crystal) {
  const pal = CRYSTAL_PAL[cr.col % CRYSTAL_PAL.length];
  const cols = ['', OUTLINE, ROCK[0], ROCK[1], ROCK[2], pal[0], pal[1], pal[2], pal[3], pal[4], MOSS[0], MOSS[1]];
  // weicher, kleiner Schein in Kristall-Farbe (Geoden glimmen nur)
  const gr = cr.kind === 'geode' ? cr.size * 1.4 : cr.size * 1.9 + 6, gy = cr.kind === 'haenger' ? cr.y + cr.size * 0.5 : cr.y - cr.size * 0.5;
  const glow = x.createRadialGradient(cr.x, gy, 1, cr.x, gy, gr);
  glow.addColorStop(0, `rgba(${pal[5]},${cr.kind === 'geode' ? UNDER_GLOW * 0.6 : UNDER_GLOW})`); glow.addColorStop(1, `rgba(${pal[5]},0)`);
  x.globalCompositeOperation = 'lighter'; x.fillStyle = glow; x.fillRect(cr.x - gr, gy - gr, gr * 2, gr * 2);
  x.globalCompositeOperation = 'source-over';
  const a = crystalArt(cr);
  for (let y = 0; y < a.h; y++) for (let x0 = 0; x0 < a.w;) {
    const v = a.px[y * a.w + x0];
    let x1 = x0 + 1;
    while (x1 < a.w && a.px[y * a.w + x1] === v) x1++;
    if (v) { x.fillStyle = cols[v]; x.fillRect(cr.x - a.ox + x0, cr.y - a.oy + y, x1 - x0, 1); }
    x0 = x1;
  }
}

/**
 * Fels aus gestapelten Brocken. Runde 47 (Bewertung: riesige glatte Vielecke mit dünnen geraden Linien): kleinere
 * Steine in gemischten Größen (manche wachsen zusammen), krumme Kanten über ein Verbiege-Rauschen, jeder Stein mit
 * Licht oben links, Schatten unten rechts, Narben und Rissen. Gerechnet wird nur noch EIN Kachel-Bild je
 * Stein-Größe (`rockTile`, läuft an allen vier Seiten nahtlos weiter), alle Bilder schlagen darin nach. Das ist auch
 * schneller als vorher (jedes Bild rechnete alle Steine neu). Je Pixel: Bits 0-2 Stufe (`L_*`), Bits 3-4 Ton des Steins.
 */
export const L_FUGE = 0, L_TIEF = 1, L_SCHATTEN = 2, L_GRUND = 3, L_LICHT = 4, L_KANTE = 5, L_MOOS = 6;
interface RockTile { W: number; H: number; px: Uint8Array; ready: number }
const TILES = new Map<string, RockTile>();
/** Nachbarn, die mit einem Stein verwachsen: rechts bzw. unten. */
const GROW_R = 0.2, GROW_D = 0.12;

/** weiches Rauschen −1..1 auf einem umlaufenden Raster */
function softGrid(n: number, m: number, step: number, seed: number, stepY = step) {
  const v = new Float32Array(n * m);
  for (let k = 0; k < v.length; k++) v[k] = hh(seed, k) * 2 - 1;
  return (x: number, y: number) => {
    const fx = x / step, fy = y / stepY, i = Math.floor(fx), j = Math.floor(fy);
    let u = fx - i, w = fy - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
    const i0 = ((i % n) + n) % n, i1 = (i0 + 1) % n, j0 = (((j % m) + m) % m) * n, j1 = ((((j + 1) % m) + m) % m) * n;
    const a = v[j0 + i0], b = v[j0 + i1], c = v[j1 + i0], d = v[j1 + i1];
    return (a + (b - a) * u) * (1 - w) + (c + (d - c) * u) * w;
  };
}

/** Rechnet die Kachel in Häppchen (nur beim ersten Mal, danach sofort fertig). */
function* rockTile(cell: number, seed: number): Job<RockTile> {
  const key = cell + '|' + seed, cw = Math.round(cell * 1.5 / 4) * 4, ch = Math.round(cell / 4) * 4;
  // Steine je Kachel: draußen groß genug, dass man keine Wiederholung sieht; an der Rückwand reicht weniger
  const TILE_I = cell > 24 ? 16 : 26, TILE_J = cell > 24 ? 18 : 28, W = TILE_I * cw, H = TILE_J * ch;
  let tile = TILES.get(key);
  if (!tile) TILES.set(key, tile = { W, H, px: new Uint8Array(W * H), ready: 0 });
  if (tile.ready >= H) return tile;
  const N = TILE_I * TILE_J, sx = new Float32Array(N), sy = new Float32Array(N), grp = new Int32Array(N);
  for (let k = 0; k < N; k++) {
    sx[k] = ((k % TILE_I) + 0.1 + 0.8 * hh(seed + 40, k)) * cw;
    sy[k] = (Math.floor(k / TILE_I) + 0.12 + 0.76 * hh(seed + 41, k)) * ch;
    grp[k] = k;
  }
  // ruhige und kleinteilige Gegenden wechseln sich ab: in den ruhigen verwachsen viele Steine und die Kanten sind zarter
  const cn = Math.round(W / 100), cm = Math.round(H / 90), calm = softGrid(cn, cm, W / cn, seed + 53, H / cm);
  // manche Steine wachsen mit dem Nachbarn zusammen (rechts oder darunter): große neben kleinen
  for (let k = 0; k < N; k++) {
    const h = hh(seed + 43, k) / (calm(sx[k], sy[k]) > 0.05 ? 2.2 : 1), i = k % TILE_I, j = Math.floor(k / TILE_I);
    const o = h < GROW_R ? j * TILE_I + (i + 1) % TILE_I : h < GROW_R + GROW_D ? ((j + 1) % TILE_J) * TILE_I + i : -1;
    if (o >= 0 && grp[o] === o && grp[k] === k) grp[o] = k;
  }
  const warp = 8, wa = softGrid(W / warp, H / warp, warp, seed + 50), wb = softGrid(W / warp, H / warp, warp, seed + 51);
  const lump = softGrid(W / 4, H / 4, 4, seed + 52);
  const nk = new Int32Array(9), nx = new Float64Array(9), ny = new Float64Array(9);
  const S = 1.5, bend = Math.min(5, cell * 0.17);
  for (let y = tile.ready; y < H; y++) {
    if (y % SLAB_ROWS === 0) { yield; if (tile.ready > y) { y = tile.ready - 1; continue; } }
    for (let x = 0; x < W; x++) {
      const px = x + wa(x, y) * bend, py = y + wb(x, y) * bend * 0.8;
      const ci = Math.floor(px / cw), cj = Math.floor(py / ch);
      let d1 = 1e9, a = 0, n = 0;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const I = (i + TILE_I) % TILE_I, J = (j + TILE_J) % TILE_J, k = J * TILE_I + I;
        const X = sx[k] + (i - I) * cw, Y = sy[k] + (j - J) * ch, dx = (px - X) / S, dy = py - Y, d = dx * dx + dy * dy;
        nk[n] = k; nx[n] = X; ny[n] = Y;
        if (d < d1) { d1 = d; a = n; }
        n++;
      }
      // nächster Rand zu einem anderen Stein (verwachsene zählen als einer)
      const g = grp[nk[a]];
      let e = 1e9, ex = 0, ey = 0;
      for (let q = 0; q < n; q++) {
        if (grp[nk[q]] === g) continue;
        const bx = (nx[q] - nx[a]) / S, by = ny[q] - ny[a], dx = (px - nx[q]) / S, dy = py - ny[q];
        const l = Math.sqrt(bx * bx + by * by) || 1, f = (dx * dx + dy * dy - d1) / (2 * l);
        if (f < e) { e = f; ex = bx / l; ey = by / l; }
      }
      const r = hh(seed + 60, y * W + x), wide = 0.7 + 0.5 * (wa(x + 40, y + 90) + 1) * 0.5;
      let L = L_GRUND;
      if (e < wide) L = L_FUGE;
      else {
        // Rundung: zum Rand hin fällt der Stein ab. Seite zum Licht (oben links) hell, abgewandte Seite dunkel
        const side = -(ex * 0.55 + ey * 0.85), slope = Math.max(0, 1 - e / (cell * 0.34));
        const v = side * slope + lump(x, y) * 0.3 + (r - 0.5) * 0.12;
        const still = calm(x, y) + (r - 0.5) * 0.3 > 0.1;
        if (e < wide + 1 && side > 0.35) L = still ? L_LICHT : L_KANTE;
        else L = v > 0.36 ? L_LICHT : v < (still ? -0.75 : -0.52) ? L_TIEF : v < -0.2 ? L_SCHATTEN : L_GRUND;
        // Narben: dunkler Punkt mit Licht darunter
        if (e > 3 && r < 0.006) L = L_TIEF;
        else if (e > 3 && y && (tile.px[(y - 1) * W + x] & 7) === L_TIEF && hh(seed + 60, (y - 1) * W + x) < 0.006) L = L_LICHT;
        // Moos wächst auf wenigen Steinen oben in der Fuge
        if (e < wide + 2.2 && side > 0.55 && hh(seed + 47, g) < 0.08 && lump(x + 9, y) > -0.35) L = L_MOOS;
      }
      tile.px[y * W + x] = L | (Math.floor(hh(seed + 42, g) * 4) << 3);
    }
    tile.ready = y + 1;
  }
  return tile;
}

/** Codes eines Ausschnitts (für Tests): Ausschnitte derselben Lage passen nahtlos aneinander. */
export function slabCodes(W: number, H: number, cell: number, seed: number, ox = 0, oy = 0): Uint8Array {
  const T = runAll(rockTile(cell, seed)), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = T.px[mod(y + oy, T.H) * T.W + mod(x + ox, T.W)];
  return out;
}
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Malt die Steine mit Deckkraft `a` (1 = normal) in ein Bild. */
export function paintSlabs(x: CanvasRenderingContext2D, W: number, H: number, cell: number, seed: number, a = 1, ox = 0, oy = 0, mask?: (px: number, py: number) => boolean) {
  runAll(slabJob(x, W, H, cell, seed, a, ox, oy, mask));
}

/** Zeilen je Häppchen beim Malen der Steine. */
const SLAB_ROWS = 24;

/** [r, g, b, Deckkraft] je Stufe, dazu eine leichte Tönung je Stein (kühl, neutral, warm, dunkel). */
const LEVEL: [number, number, number, number][] = [
  [5, 3, 11, 0.62], [5, 3, 12, 0.4], [6, 4, 14, 0.2], [96, 80, 124, 0.05], [140, 116, 168, 0.14], [178, 148, 200, 0.25], [70, 116, 74, 0.42], [0, 0, 0, 0],
];
const TINT: [number, number, number, number][] = [[70, 74, 120, 0.09], [90, 74, 110, 0.04], [120, 84, 92, 0.08], [6, 4, 14, 0.12]];

/** Wie `paintSlabs`, aber in Häppchen (Runde 45). Bis zum Ende darf niemand sonst in das Bild malen. */
export function* slabJob(x: CanvasRenderingContext2D, W: number, H: number, cell: number, seed: number, a = 1, ox = 0, oy = 0, mask?: (px: number, py: number) => boolean): Job<void> {
  const T = yield* rockTile(cell, seed);
  const img = x.getImageData(0, 0, W, H), d = img.data;
  // flache Tabelle statt Listen je Pixel (Leistung: sonst Millionen kurzlebiger Objekte je Bild).
  // Tönung und Stufe in einem Schritt: beide Schleier übereinander als ein vormultiplizierter Wert
  const lut = new Float64Array(32 * 4);
  for (let c = 0; c < 32; c++) {
    const l = LEVEL[c & 7], t = TINT[c >> 3], la = l[3] * a, ta = t[3] * a;
    for (let q = 0; q < 3; q++) lut[c * 4 + q] = l[q] * la + t[q] * ta * (1 - la);
    lut[c * 4 + 3] = 1 - (1 - la) * (1 - ta);
  }
  for (let ya = 0; ya < H; ya += SLAB_ROWS) {
    if (ya) yield;
    const yb = Math.min(H, ya + SLAB_ROWS);
    for (let y = ya; y < yb; y++) {
      const row = mod(y + oy, T.H) * T.W;
      let tx = mod(ox, T.W);
      for (let px = 0, q = y * W * 4; px < W; px++, q += 4, tx = tx + 1 === T.W ? 0 : tx + 1) {
        if (mask && !mask(px, y)) continue;
        const l = T.px[row + tx] * 4, al = lut[l + 3];
        if (d[q + 3] === 255) { // deckender Grund (fast immer): ohne Teilen
          const k = 1 - al;
          d[q] = lut[l] + d[q] * k + 0.5; d[q + 1] = lut[l + 1] + d[q + 1] * k + 0.5; d[q + 2] = lut[l + 2] + d[q + 2] * k + 0.5;
          continue;
        }
        const da = d[q + 3] / 255 * (1 - al), oa = al + da;
        if (oa <= 0) continue;
        d[q] = (lut[l] + d[q] * da) / oa + 0.5;
        d[q + 1] = (lut[l + 1] + d[q + 1] * da) / oa + 0.5;
        d[q + 2] = (lut[l + 2] + d[q + 2] * da) / oa + 0.5;
        d[q + 3] = oa * 255 + 0.5;
      }
    }
  }
  yield;
  x.putImageData(img, 0, 0);
}

/** Ausmaß eines Kristall-Bilds (nicht leere Pixel) relativ zum Fußpunkt. */
function artBox(cr: Crystal) {
  const a = crystalArt(cr);
  let x0 = a.w, x1 = 0, y0 = a.h, y1 = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.px[y * a.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { l: x0 - a.ox, r: x1 - a.ox, t: y0 - a.oy, b: y1 - a.oy };
}

/** Ausgehöhlte Nische (Hohlraum mit dunklem Rand, Boden-Kante hell): `floor` = Boden-Höhe bzw. bei hängend die Decke. */
function paintNiche(x: CanvasRenderingContext2D, cx: number, top: number, bot: number, halfW: number, key: number, hanging: boolean) {
  const h = bot - top;
  const rows: [number, number][] = [];
  for (let yy = 0; yy <= h; yy++) {
    // Boden (bzw. Decke bei hängend) flach, Gegenseite gewölbt
    const u = hanging ? yy / h : 1 - yy / h;
    const half = Math.round(halfW * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, u - 0.25) / 0.75, 2))) + (hh(key, yy) - 0.5) * 1.6);
    rows.push([Math.round(cx - half), Math.round(cx + half)]);
  }
  rows.forEach(([l, r], yy) => {
    if (r <= l) return;
    const y = top + yy, dark = hanging ? yy > h - 3 : yy < 3;
    x.fillStyle = dark ? 'rgba(8,4,14,0.92)' : 'rgba(22,15,34,0.92)'; x.fillRect(l, y, r - l, 1);
    // Rand: außen dunkle Fuge, auf der Lichtseite (oben links) ein Hauch heller Fels
    x.fillStyle = 'rgba(2,1,6,0.85)'; x.fillRect(l - 1, y, 1, 1); x.fillRect(r, y, 1, 1);
    x.fillStyle = 'rgba(150,124,176,0.12)'; x.fillRect(r + 1, y, 1, 1);
    const prev = rows[yy - 1];
    if (prev) { // Stufen schließen
      x.fillStyle = 'rgba(2,1,6,0.85)';
      if (l !== prev[0]) x.fillRect(Math.min(l, prev[0]) - 1, y, Math.abs(l - prev[0]) + 1, 1);
      if (r !== prev[1]) x.fillRect(Math.min(r, prev[1]), y, Math.abs(r - prev[1]) + 1, 1);
    }
  });
  const [l0, r0] = rows[0], [lb, rb] = rows[h];
  x.fillStyle = 'rgba(2,1,6,0.85)'; x.fillRect(l0, top - 1, r0 - l0, 1); x.fillRect(lb, bot + 1, rb - lb, 1);
  if (!hanging) {
    // Boden: helle Kante und ein paar Steinchen
    x.fillStyle = 'rgba(132,108,156,0.45)'; x.fillRect(lb, bot, rb - lb, 1);
    for (let k = 0; k < 3; k++) {
      const px = lb + 2 + Math.floor(hh(key + 3, k) * Math.max(1, rb - lb - 4));
      x.fillStyle = '#2a2138'; x.fillRect(px, bot - 1, 2, 1); x.fillStyle = 'rgba(160,136,184,0.35)'; x.fillRect(px, bot - 1, 1, 1);
    }
  } else { x.fillStyle = 'rgba(132,108,156,0.3)'; x.fillRect(l0, top, r0 - l0, 1); }
}

/** Malt Grotten und Kristall-Nischen eines Plans in ein Bild. */
export function paintDeco(x: CanvasRenderingContext2D, p: { crystals: Crystal[]; grottos: Hole[] }) {
  // Grotten: Hohlraum mit Rand, Boden-Leiste, kleinen Tropfsteinen, Tümpel, Glühwürmchen und einem Kristall
  for (const [gi, g] of p.grottos.entries()) {
    const cx = g.x + g.w / 2, key = g.x * 31 + g.y;
    paintNiche(x, cx, g.y, g.y + g.h, g.w / 2, key, false);
    // Tropfsteine von der Decke
    for (let k = 0; k < 3 + (g.w >> 5); k++) {
      const sx = Math.round(g.x + g.w * (0.2 + 0.6 * hh(key + 5, k))), len = 3 + Math.floor(hh(key + 6, k) * 5), top = g.y + 2;
      for (let q = 0; q < len; q++) { const w = Math.max(1, 3 - Math.floor(q * 3 / len)); x.fillStyle = q === len - 1 ? 'rgba(150,124,176,0.3)' : '#241c30'; x.fillRect(sx - (w >> 1), top + q, w, 1); }
    }
    // Tümpel in der Mulde
    const pw = Math.round(g.w * 0.42), py = g.y + g.h - 3;
    x.fillStyle = '#1c2a44'; x.fillRect(Math.round(cx - pw / 2), py, pw, 3);
    x.fillStyle = 'rgba(120,150,200,0.35)'; x.fillRect(Math.round(cx - pw / 2) + 1, py, pw - 2, 1);
    // Glühwürmchen: zarter Schein, Pünktchen mit Spiegelung
    const glow = x.createRadialGradient(cx, g.y + g.h * 0.4, 1, cx, g.y + g.h * 0.4, g.w * 0.45);
    glow.addColorStop(0, `rgba(150,200,140,${UNDER_GLOW * 0.7})`); glow.addColorStop(1, 'rgba(150,200,140,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = glow; x.fillRect(g.x, g.y, g.w, g.h);
    x.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 5 + (g.w >> 4); k++) {
      const fx = g.x + 10 + Math.floor(hh(g.x + k, g.y) * (g.w - 20)), fy = g.y + 6 + Math.floor(hh(g.y + k, g.x) * g.h * 0.4);
      x.fillStyle = 'rgba(200,236,170,0.6)'; x.fillRect(fx, fy, 1, 1);
      if (fx > cx - pw / 2 && fx < cx + pw / 2) { x.fillStyle = 'rgba(200,236,170,0.2)'; x.fillRect(fx, py + 1, 1, 1); }
    }
    // ein Kristall-Busch auf dem Boden neben dem Tümpel
    const side = gi % 2 ? 1 : -1;
    drawCrystal(x, { x: Math.round(cx + side * (pw / 2 + 10)), y: g.y + g.h - 1, n: 3, col: Math.floor(hh(key, 9) * CRYSTAL_PAL.length), kind: 'busch', size: 9, moss: true });
  }
  // Kristall-Fundorte in eigenen Nischen: stehen auf dem Nischen-Boden bzw. hängen von der Decke
  for (const cr of p.crystals) {
    const b = artBox(cr), hang = cr.kind === 'haenger', key = cr.x * 7 + cr.y;
    const halfW = Math.max(9, Math.round(Math.max(-b.l, b.r) + 5));
    if (hang) paintNiche(x, cr.x, cr.y + b.t, cr.y + b.b + 6, halfW, key, true);
    else paintNiche(x, cr.x, cr.y + b.t - 6, cr.y + 1, halfW, key, false);
    drawCrystal(x, cr);
  }
}

/**
 * Runde 43 (Wunsch der Person: Detail halten, nicht glatt): feiner Kleinkram im Fels in Welt-Lage (Raster
 * `GRIT_CELL`, Ursprung `ox`/`oy` wie die Platten): Kiesel mit Lichtkante, kurze Risse, selten eine kleine
 * Muschel oder ein Moos-Tupfen. Nahtlos über Bild-Grenzen, weil jede Stelle nur von ihrer Welt-Zelle abhängt.
 */
export const GRIT_CELL = 8;
export function gritAt(I: number, J: number, seed: number): { kind: 0 | 1 | 2 | 3 | 4 | 5; dx: number; dy: number; v: number } {
  const h = hh(seed + 90, I * 92821 + J * 68917), dx = Math.floor(hh(seed + 91, I * 31 + J * 977) * 8), dy = Math.floor(hh(seed + 92, I * 57 + J * 389) * 8);
  const v = hh(seed + 93, I * 13 + J * 7);
  const kind = h < 0.085 ? 1 : h < 0.12 ? 2 : h < 0.125 ? 3 : h < 0.132 ? 4 : h < 0.142 ? 5 : 0;
  return { kind, dx, dy, v };
}
export function paintGrit(x: CanvasRenderingContext2D, W: number, H: number, seed: number, ox = 0, oy = 0) {
  const C = GRIT_CELL;
  const i0 = Math.floor(ox / C), i1 = Math.floor((ox + W) / C), j0 = Math.floor(oy / C), j1 = Math.floor((oy + H) / C);
  for (let J = j0; J <= j1; J++) for (let I = i0; I <= i1; I++) {
    const g = gritAt(I, J, seed);
    if (!g.kind) continue;
    const px = I * C + g.dx - ox, py = J * C + g.dy - oy;
    if (g.kind === 1) { // Kiesel: Körper, Lichtkante oben links, Schatten drunter
      const w = g.v < 0.5 ? 2 : 3, h = g.v < 0.75 ? 1 : 2;
      x.fillStyle = 'rgba(4,2,10,0.5)'; x.fillRect(px, py + h, w, 1);
      x.fillStyle = g.v < 0.3 ? '#2c2338' : '#251d31'; x.fillRect(px, py, w, h);
      x.fillStyle = 'rgba(170,146,196,0.3)'; x.fillRect(px, py, 1, 1);
    } else if (g.kind === 2) { // Riss: schräg, 3-6 Pixel, mit hellem Rand darunter
      const len = 3 + Math.floor(g.v * 4), dir = g.dx & 1 ? 1 : -1;
      for (let q = 0; q < len; q++) {
        const cx = px + q * dir, cy = py + (q >> 1);
        x.fillStyle = 'rgba(4,2,10,0.5)'; x.fillRect(cx, cy, 1, 1);
        x.fillStyle = 'rgba(150,124,176,0.12)'; x.fillRect(cx, cy + 1, 1, 1);
      }
    } else if (g.kind === 3) { // kleine Muschel (Fossil): Bogen mit Rippen
      x.fillStyle = 'rgba(4,2,10,0.55)'; x.fillRect(px, py + 3, 5, 1);
      x.fillStyle = 'rgba(150,128,160,0.3)'; x.fillRect(px + 1, py, 3, 1); x.fillRect(px, py + 1, 5, 2);
      x.fillStyle = 'rgba(40,30,50,0.6)'; x.fillRect(px + 1, py + 1, 1, 2); x.fillRect(px + 3, py + 1, 1, 2);
    } else if (g.kind === 5) { // Erz-Sprenkel: Körnchen in einer Kristall-Farbe der Gegend, dunkler Rand
      const zone = Math.floor(hh((I * C) >> 9, ((J * C) >> 9) + seed + 7) * CRYSTAL_PAL.length);
      const pal = CRYSTAL_PAL[g.v < 0.8 ? zone : Math.floor(g.v * 97) % CRYSTAL_PAL.length];
      x.fillStyle = 'rgba(4,2,10,0.6)'; x.fillRect(px - 1, py, 4, 2); x.fillRect(px, py - 1, 2, 4);
      x.fillStyle = pal[1]; x.fillRect(px, py, 2, 2);
      x.fillStyle = pal[2]; x.fillRect(px, py, 1, 1);
    } else { // Moos-Tupfen
      x.fillStyle = 'rgba(46,90,52,0.45)'; x.fillRect(px, py + 1, 3, 1); x.fillRect(px + 1, py, 1, 1);
      x.fillStyle = 'rgba(90,130,80,0.3)'; x.fillRect(px + 1, py, 1, 1);
    }
  }
}

/** Runde 43: Rand, den Deko zu Bild-Kanten hält (sonst wird eine Nische abgeschnitten). */
export const SIDE_MARGIN = 30;

/** Malt den Plan in ein Bild der Größe W×H (Bild-Koordinaten). `fade` = alter Weg: nach außen/unten ausblenden. */
export function paintUnder(W: number, H: number, hall: Hole, seed: number, fade = true): HTMLCanvasElement {
  return runAll(underJob(W, H, hall, seed, fade));
}

/** Wie `paintUnder`, aber in Häppchen (Runde 45). */
export function* underJob(W: number, H: number, hall: Hole, seed: number, fade = true): Job<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = false;
  const p = planUnder(W, H, hall, seed);
  // Runde 31: gestapelte Fels-Platten statt flacher Fläche und Linien ins Nichts
  yield* slabJob(x, W, H, ROCK_CELL, seed);
  yield;
  // Runde 43: ohne Ausblenden geht die Fels-Kulisse ringsum nahtlos weiter, nur Deko nicht an der Bild-Kante
  if (!fade) {
    const m = SIDE_MARGIN, ok = (px: number, py: number) => px > m && px < W - m && py > m && py < H - m;
    p.crystals = p.crystals.filter(cr => ok(cr.x, cr.y));
    p.grottos = p.grottos.filter(g => ok(g.x, g.y) && ok(g.x + g.w, g.y + g.h));
    paintGrit(x, W, H, seed);
    yield;
  }
  paintDeco(x, p);
  if (!fade) return c;
  // nach außen und unten dunkler, damit die Deko weich im Fels verschwindet
  x.globalCompositeOperation = 'destination-out';
  const fadeY = x.createLinearGradient(0, 0, 0, H);
  fadeY.addColorStop(0, 'rgba(0,0,0,0)'); fadeY.addColorStop(0.75, 'rgba(0,0,0,0.15)'); fadeY.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = fadeY; x.fillRect(0, 0, W, H);
  const fadeX = x.createLinearGradient(0, 0, W, 0);
  fadeX.addColorStop(0, 'rgba(0,0,0,1)'); fadeX.addColorStop(0.18, 'rgba(0,0,0,0)'); fadeX.addColorStop(0.82, 'rgba(0,0,0,0)'); fadeX.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = fadeX; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/**
 * Runde 43 (Wunsch der Person: neben dem Mining-Feld nur Schwarz): Fels-Kulisse ringsum in Kacheln von
 * `SIDE_CHUNK` px. Raster und Platten liegen im selben Bezug wie das Bild um die Halle (Ursprung `ox`/`oy`),
 * damit alles nahtlos ist. Je Kachel ein kleiner Plan: mal ruhig, mal ein Kristall-Nest, selten eine Grotte.
 */
export const SIDE_CHUNK = 320;
/** Anteil ruhiger Kacheln (höchstens ein kleiner Kristall). */
export const SIDE_QUIET = 0.22;
/** Anteil Kacheln mit Grotte. */
export const SIDE_GROTTO = 0.3;

/** Plan einer Kachel (rein, getestet): Lage in Kachel-Koordinaten, nichts näher als `SIDE_MARGIN` am Rand. */
export function planSide(ci: number, cj: number, seed: number, S = SIDE_CHUNK): { crystals: Crystal[]; grottos: Hole[] } {
  const key = ci * 7919 + cj * 104729, m = SIDE_MARGIN;
  const dens = hh(seed + 60, key), quiet = dens < SIDE_QUIET;
  const grottos: Hole[] = [];
  if (!quiet && hh(seed + 61, key) < SIDE_GROTTO) {
    const w = 72 + Math.floor(hh(seed + 62, key) * 72), h = 32 + Math.floor(hh(seed + 63, key) * 22);
    grottos.push({ x: Math.round(m + hh(seed + 64, key) * (S - w - 2 * m)), y: Math.round(m + hh(seed + 65, key) * (S - h - 2 * m)), w, h });
  }
  const crystals: Crystal[] = [];
  const want = quiet ? (hh(seed + 66, key) < 0.5 ? 1 : 0) : 2 + Math.floor((dens - SIDE_QUIET) / (1 - SIDE_QUIET) * 4.99);
  // Nest: die meisten um einen Mittelpunkt, ab und zu einer frei
  const ax = m + hh(seed + 67, key) * (S - 2 * m), ay = m + hh(seed + 68, key) * (S - 2 * m);
  for (let k = 0, tries = 0; crystals.length < want && tries < 60; tries++, k++) {
    const near = hh(seed + 69, key + k) < 0.72;
    const x = near ? ax + (hh(seed + 70, key + k) - 0.5) * 200 : m + hh(seed + 71, key + k) * (S - 2 * m);
    const y = near ? ay + (hh(seed + 72, key + k) - 0.5) * 140 : m + hh(seed + 73, key + k) * (S - 2 * m);
    if (x < m || x > S - m || y < m + 8 || y > S - m) continue;
    if (crystals.some(c => Math.abs(c.x - x) < 58 && Math.abs(c.y - y) < 44)) continue;
    if (grottos.some(g => x > g.x - 24 && x < g.x + g.w + 24 && y > g.y - 24 && y < g.y + g.h + 30)) continue;
    const kind = CRYSTAL_KINDS[Math.floor(hh(seed + 74, key + k) * CRYSTAL_KINDS.length)];
    const zone = Math.floor(hh(Math.floor((ci * S + x) / 420), Math.floor((cj * S + y) / 360) + seed) * CRYSTAL_PAL.length);
    const col = hh(seed + 75, key + k) < 0.75 ? zone : Math.floor(hh(seed + 76, key + k) * CRYSTAL_PAL.length);
    const small = quiet ? 4 : 0;
    crystals.push({
      x: Math.round(x), y: Math.round(y), n: 3 + Math.floor(hh(seed + 77, key + k) * 4), col, kind,
      size: Math.max(8, 11 - small + Math.floor(hh(seed + 78, key + k) * (kind === 'spitze' ? 12 : 10))), moss: hh(seed + 79, key + k) < 0.4,
    });
  }
  return { crystals, grottos };
}

/** Wirft Deko an verbotenen Stellen aus dem Plan und gibt zurück, was bleibt (als Text für den Kachel-Schlüssel). */
export function keepSide(p: { crystals: Crystal[]; grottos: Hole[] }, skip: (px: number, py: number) => boolean): string {
  const m = SIDE_MARGIN;
  let sig = '';
  p.crystals = p.crystals.filter(cr => {
    const ok = !skip(cr.x, cr.y) && !skip(cr.x - m, cr.y - m) && !skip(cr.x + m, cr.y + m);
    sig += ok ? '1' : '0';
    return ok;
  });
  sig += '/';
  p.grottos = p.grottos.filter(g => {
    const ok = !skip(g.x - 8, g.y - 8) && !skip(g.x + g.w + 8, g.y - 8) && !skip(g.x - 8, g.y + g.h + 8) && !skip(g.x + g.w + 8, g.y + g.h + 8);
    sig += ok ? '1' : '0';
    return ok;
  });
  return sig;
}

/**
 * Malt eine Kachel (Welt-Lage = Ursprung + ci/cj × S): Grund `base`, Platten wie um die Halle, Deko außer an
 * Stellen, für die `skip` (Kachel-Koordinaten) wahr ist.
 */
export function paintSideChunk(ci: number, cj: number, seed: number, base: (x: CanvasRenderingContext2D) => void,
  skip?: (px: number, py: number) => boolean, S = SIDE_CHUNK): HTMLCanvasElement { return runAll(sideJob(ci, cj, seed, base, skip, S)); }
/** Wie `paintSideChunk`, aber in Häppchen (Runde 47). */
export function* sideJob(ci: number, cj: number, seed: number, base: (x: CanvasRenderingContext2D) => void,
  skip?: (px: number, py: number) => boolean, S = SIDE_CHUNK): Job<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = false;
  base(x);
  yield* slabJob(x, S, S, ROCK_CELL, seed, 1, ci * S, cj * S);
  yield;
  paintGrit(x, S, S, seed, ci * S, cj * S);
  yield;
  const p = planSide(ci, cj, seed, S);
  if (skip) keepSide(p, skip);
  paintDeco(x, p);
  return c;
}
