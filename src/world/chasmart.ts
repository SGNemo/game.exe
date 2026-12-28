/**
 * Runde 22 (nur Optik): Schlucht und Areal-Schleier natürlicher.
 * Rein (ohne DOM) und getestet: Pixel werden in ein RGBA-Feld gemalt, die Welt legt es nur noch in eine Leinwand.
 * - Schlucht: weicher, schräger Abgrund statt Treppe (Mittellinie zwischen den Reihen geglättet),
 *   ausgefranste Felskante, Tiefe von der Wand zur Mitte, ferne Schichten, seltene Glimmer.
 * - Areal: Farbschleier mit Flecken statt flacher Fläche, Dunkel zur Außenwand und zur Felslinie.
 */

import { runAll, type Job } from './slicejob';

/** kleiner deterministischer Hash 0 … 1 */
export function h01(a: number, b: number, s: number): number {
  let h = (a * 374761393 + b * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** weiches Wert-Rauschen 0 … 1 */
export function vnoise(x: number, y: number, s: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h01(x0, y0, s), b = h01(x0 + 1, y0, s), c = h01(x0, y0 + 1, s), d = h01(x0 + 1, y0 + 1, s);
  const top = a + (b - a) * sx, bot = c + (d - c) * sx;
  return top + (bot - top) * sy;
}

export interface PixelArt { x0: number; w: number; h: number; data: Uint8ClampedArray<ArrayBuffer>;
  /** nur mit `host`: 1 = hier steht Fels in den Schlucht-Zellen (dort malt die Welt das Gestein der Nachbar-Blöcke darunter) */
  rock?: Uint8Array }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const SHADOW = [14, 6, 22], WALL = [50, 38, 68], DEEP = [5, 2, 10], LEDGE = [60, 48, 74], LIP = [128, 106, 158];

/**
 * Mittellinie der Schlucht (in Pixeln) bei Höhe py. Runde 22b: über mehrere Reihen geglättet (Gauß, ±3 Reihen),
 * damit aus dem Reihen-Zickzack ein ruhiger Schwung wird; dazu ein langsames Mäandern.
 */
export function chasmCenter(cx: (row: number) => number, rows: number, B: number, py: number, seed = 0): number {
  const r = py / B - 0.5;
  let sum = 0, wsum = 0;
  for (let k = Math.floor(r) - 3; k <= Math.floor(r) + 4; k++) {
    const kk = Math.max(0, Math.min(rows - 1, k)), d = k - r;
    const wgt = Math.exp(-(d * d) / (2 * 1.3 * 1.3));
    sum += (cx(kk) + 1) * B * wgt; wsum += wgt;
  }
  return sum / wsum + (vnoise(py / 37, 7.5, seed + 61) - 0.5) * 6;
}

/**
 * Runde 32: wie offen die Höhle neben der Schlucht auf Höhe py ist (0 = Block/Fels daneben, 1 = Höhle).
 * Weich über die Reihen: der Übergang liegt ganz in der offenen Reihe (neben einem Block bleibt Fels bis zur Zellkante)
 * und ist je Stelle verschieden lang, so entsteht statt einer Stufe ein schräger, unregelmäßiger Hang.
 */
export function openness(cx: (row: number) => number, rows: number, B: number, py: number,
  open: (cell: number, row: number) => boolean, k: 0 | 1, seed: number): number {
  const row = Math.floor(py / B);
  const nb = (r: number) => r < 0 || r >= rows ? null : open(k === 0 ? cx(r) - 1 : cx(r) + 2, r);
  if (!nb(row)) return 0;
  const fy = py - row * B + 0.5;
  const up = nb(row - 1) === false ? fy : Infinity, dn = nb(row + 1) === false ? B - fy : Infinity;
  const dist = Math.min(up, dn);
  if (dist === Infinity) return 1;
  const span = 6 + 9 * vnoise(py / 11, 2.5 + k * 4, seed + 181);
  // kleine Buckel, damit der Hang nicht als gerade Schräge läuft
  const t = Math.max(0, Math.min(1, (dist + (vnoise(py / 3.5, 9.5 + k * 4, seed + 191) - 0.5) * 6) / span));
  return t * t * (3 - 2 * t);
}

/**
 * Malt eine Schlucht (2 Zellen breit je Reihe, linke Spalte `cx(row)`).
 * Pixel außerhalb der Schlucht-Zellen bleiben durchsichtig, damit nie ein Block verdeckt wird.
 */
export function paintChasm(cx: (row: number) => number, rows: number, B: number, seed: number,
  open?: (cell: number, row: number) => boolean, host = false): PixelArt { return runAll(chasmJob(cx, rows, B, seed, open, host)); }

/** Pixel-Zeilen je Häppchen. */
const JOB_ROWS = 16;
/** Wie `paintChasm`, aber in Häppchen (Runde 47). `open` muss bis zum Ende dasselbe sagen. */
export function* chasmJob(cx: (row: number) => number, rows: number, B: number, seed: number,
  open?: (cell: number, row: number) => boolean, host = false): Job<PixelArt> {
  let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < rows; y++) { lo = Math.min(lo, cx(y) - 1); hi = Math.max(hi, cx(y) + 2); }
  const w = (hi - lo + 1) * B, h = rows * B, data = new Uint8ClampedArray(w * h * 4);
  const rock = host ? new Uint8Array(w * h) : undefined;
  const pit = new Uint8Array(w * h), pitL = new Float32Array(h), pitR = new Float32Array(h);
  for (let py = 0; py < h; py++) {
    if (py % JOB_ROWS === 0) yield;
    const row = Math.floor(py / B), c0 = cx(row);
    const mid = chasmCenter(cx, rows, B, py + 0.5, seed) - lo * B;
    // Breite atmet: mal enger, mal weiter
    const half = B * (0.52 + 0.26 * vnoise(py / 23, 1.5, seed + 71));
    // ausgefranste Kante: je Seite eigenes Rauschen, 1 … 5 px Felsrand
    const lipL = 1.5 + 3.5 * vnoise(py / 7, 0.5, seed + 11) + (h01(py, 1, seed) < 0.2 ? 1 : 0);
    const lipR = 1.5 + 3.5 * vnoise(py / 7, 3.5, seed + 23) + (h01(py, 2, seed) < 0.2 ? 1 : 0);
    // 18.12. (Wunsch der Person: Abhänge connecten nahtlos): Außenkante läuft von Reihen-Mitte zu Reihen-Mitte schräg
    // (Lo/Ro), der Abgrund bleibt darin, so springt das Band an Reihengrenzen nie mehr versetzt und reißt nicht ab
    const c0px = (c0 - lo) * B, rr = py / B - 0.5, ra = Math.floor(rr), tt = rr - ra, ts = tt * tt * (3 - 2 * tt);
    const ec = (r: number) => (cx(Math.max(0, Math.min(rows - 1, r))) - lo) * B;
    const base = ec(ra) + (ec(ra + 1) - ec(ra)) * ts;
    // leicht ausgefranst, nur wo der Hang schräg läuft (auf der Zellkante bleibt sie gerade)
    const fray = Math.min(1, Math.abs(base - c0px) / 3) * 2.5;
    let Lo = base + (vnoise(py / 4, 2.5, seed + 141) - 0.5) * fray, Ro = base + 2 * B + (vnoise(py / 4, 6.5, seed + 143) - 0.5) * fray;
    // Runde 32 (Wunsch der Person: Kanten organisch, ohne Treppen und gerade Stücke): neben offener Höhle wird die Kante
    // nicht mehr an die Zellgrenze geklemmt. Offenheit je Seite läuft weich über die Reihen (oL/oR 0 … 1), der Abgrund
    // darf dort frei schwingen, vom Fels bleibt nur ein ausgefranster Rand, der dem Abgrund folgt
    const oL = open ? openness(cx, rows, B, py, open, 0, seed) : 0, oR = open ? openness(cx, rows, B, py, open, 1, seed) : 0;
    // Runde 30 (Wunsch der Person: mehr Abwechslung): selten Felsnasen, die ein Stück in den Abgrund ragen
    const nose = (k: number) => { const v = vnoise(py / 21, k, seed + 161); return v > 0.68 ? ((v - 0.68) / 0.32) ** 2 * B * 0.36 : 0; };
    let L = mid - half + lipL - 1 + nose(0.5), R = mid + half - lipR + 1 - nose(4.5);
    L = Math.max(L, Lo - oL * B * 0.5 + 0.5 + lipL * 0.7); R = Math.min(R, Ro + oR * B * 0.5 - 0.5 - lipR * 0.7);
    if (R - L < 6) { const m = Math.max(Lo + 4.5, Math.min(Ro - 4.5, (L + R) / 2)); L = m - 3; R = m + 3; }
    // äußere Felsgrenze: zur geschlossenen Seite bis Lo/Ro, zur Höhle nur ein Rand von 2,5 … 7 px hinter dem Abgrund
    const keepL = 2.5 + 3.5 * vnoise(py / 6, 5.5, seed + 91) + (h01(py >> 1, 7, seed) < 0.25 ? 1 : 0);
    const keepR = 2.5 + 3.5 * vnoise(py / 6, 8.5, seed + 91) + (h01(py >> 1, 8, seed) < 0.25 ? 1 : 0);
    const XL = Lo + (L - keepL - Lo) * oL, XR = Ro + (R + keepR - Ro) * oR;
    pitL[py] = L; pitR[py] = R;
    for (let px = 0; px < w; px++) {
      const cell = Math.floor(px / B) + lo;
      const o = (py * w + px) * 4, x = px + 0.5;
      const inCh = cell === c0 || cell === c0 + 1;
      // offene Nachbarzelle: dort darf der Abgrund mit seinem Rand hineinschwingen (Fels dort = Gestein der Schlucht)
      const nbO = !inCh && !!open && open(cell, row);
      if (!inCh) {
        // Hang-Keil in der Nachbarzelle (nur direkt daneben)
        if (cell !== c0 - 1 && cell !== c0 + 2) continue;
        if (!nbO && (x < Lo || x > Ro)) continue;
      }
      if (x < XL - (inCh ? 0.5 : 0) || x > XR + (inCh ? 0.5 : 0)) continue;
      const d = Math.min(x - L, R - x);
      let col: number[];
      if (d < 0) {
        if (rock) {
          // Runde 30 (Wunsch der Person: keine harten Schnitte): der Fels ist das Gestein der Nachbar-Blöcke (malt die Welt),
          // hier nur Lippe und Schatten zur Kante hin, in Raster-Stufen statt weich
          if (inCh || nbO) rock[py * w + px] = 1;
          const lip = d > -1.2 && h01(px >> 1, py >> 2, seed + 3) < 0.6;
          let a: number, c: number[];
          if (lip) { a = 0.5; c = LIP; }
          else {
            const raw = Math.max(0, 1 + (d + 1.2) / (3.5 + 3 * vnoise(px / 5, py / 6, seed + 151)));
            const lv = raw * 3, b0 = Math.floor(lv);
            a = Math.min(3, b0 + (lv - b0 > BAYER[(py & 3) * 4 + (px & 3)] ? 1 : 0)) * 0.17;
            c = SHADOW;
          }
          if (a <= 0) continue;
          data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = Math.round(a * 255);
          continue;
        }
        // Felsvorsprung: dunkles Gestein mit Körnung, helle Lippe direkt an der Kante
        const n = (h01(px >> 1, py >> 1, seed + 5) - 0.5) * 12 + (vnoise(px / 4, py / 3, seed + 6) > 0.6 ? 12 : 0) - (vnoise(px / 4, py / 3, seed + 6) < 0.25 ? 10 : 0);
        const shade = Math.max(0.55, 1 + d / 14);
        col = LEDGE.map(v => (v + n) * shade);
        if (d > -1.2 && h01(px >> 1, py >> 2, seed + 3) < 0.6) col = LIP.map((v, j) => v * 0.45 + col[j] * 0.55);
        else if (d < -1.2 && d > -2.5) col = col.map(v => v * 0.8);
        data[o + 3] = 255;
      } else {
        // Abgrund: an der Wand noch Fels zu ahnen, zur Mitte hin tief; Stufen mit Raster-Dither (Pixel-Look statt Unschärfe)
        const raw = Math.min(1, d / Math.max(2.5, Math.min(8, (R - L) / 2 - 0.5))) * (0.85 + 0.3 * vnoise(px / 5, py / 9, seed + 51));
        const lv = Math.min(1, raw) * 4, base = Math.floor(lv), fr = lv - base;
        const step = Math.min(4, base + (fr > BAYER[(py & 3) * 4 + (px & 3)] ? 1 : 0)) / 4;
        const strata = (vnoise(px / 9, py / 4, seed + 31) - 0.5) * 22 * (1 - step);
        const drip = (vnoise(px / 1.5, py / 22, seed + 41) > 0.72 ? 10 : 0) * (1 - step);
        // seltene ferne Glimmer tief unten
        if (step >= 1 && h01(px, py, seed + 77) < 0.003) { data[o] = 110; data[o + 1] = 90; data[o + 2] = 150; }
        else for (let j = 0; j < 3; j++) data[o + j] = WALL[j] + (DEEP[j] - WALL[j]) * step + strata + drip;
        data[o + 3] = 255;
        pit[py * w + px] = 1;
        continue;
      }
      data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2];
    }
  }
  // Runde 30: Klemmsteine, die im Spalt hängen geblieben sind (Pixel-Kreis mit Licht oben, dunkler Rand)
  for (let py0 = 20 + Math.floor(h01(1, 9, seed) * 40); py0 < h - 8; py0 += 46 + Math.floor(h01(py0, 9, seed) * 70)) {
    const gap = pitR[py0] - pitL[py0];
    const r = Math.min((gap - 12) / 2, 2.5 + h01(py0, 17, seed) * 2.5);
    if (r < 2 || h01(py0, 13, seed) < 0.35) continue;
    // klemmt an einer Wand, die Mitte bleibt tief
    const cxp = h01(py0, 19, seed) < 0.5 ? pitL[py0] + r + 0.5 : pitR[py0] - r - 0.5;
    for (let y = Math.floor(py0 - r - 1); y <= py0 + r + 1; y++) for (let x = Math.floor(cxp - r - 1); x <= cxp + r + 1; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || !pit[y * w + x]) continue;
      const dx = x + 0.5 - cxp, dy = (y + 0.5 - py0) * 1.15, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > r + 0.5) continue;
      const o = (y * w + x) * 4, edge = dd > r - 0.7, lit = dx + dy < -r * 0.5;
      const c = edge ? [22, 14, 32] : lit ? [96, 80, 116] : [58, 46, 72];
      const n = (h01(x, y, seed + 23) - 0.5) * 8;
      data[o] = c[0] + n; data[o + 1] = c[1] + n; data[o + 2] = c[2] + n; data[o + 3] = 255;
    }
  }
  return { x0: lo, w, h, data, rock };
}

/**
 * Areal-Schleier in 4-px-Stufen (weich hochskaliert gezeichnet). `inside(cx, cy)` = Zelle gehört zum Areal,
 * `wall(cx, cy)` = Abstand (in Zellen) zu Außenwand/Felslinie. Gibt RGBA zurück, Zelle = `q` Pixel.
 */
export function paintVeil(cols: number, rows: number, q: number, tint: [number, number, number], seed: number,
  inside: (x: number, y: number) => boolean, wall: (x: number, y: number) => number): PixelArt {
  return runAll(veilJob(cols, rows, q, tint, seed, inside, wall));
}
/** Wie `paintVeil`, aber in Häppchen (Runde 47). */
export function* veilJob(cols: number, rows: number, q: number, tint: [number, number, number], seed: number,
  inside: (x: number, y: number) => boolean, wall: (x: number, y: number) => number): Job<PixelArt> {
  const w = cols * q, h = rows * q, data = new Uint8ClampedArray(w * h * 4);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    if (px === 0 && py % 4 === 0) yield;
    const x = Math.floor(px / q), y = Math.floor(py / q);
    if (!inside(x, y)) continue;
    const u = (px + 0.5) / q, v = (py + 0.5) / q;
    // große Lichtflecken + kleine Wolken: nie zweimal gleich
    const n = 0.65 * vnoise(u / 7, v / 5, seed) + 0.35 * vnoise(u / 2.5, v / 2.5, seed + 9);
    const at = Math.max(0, 0.03 + 0.17 * Math.pow(n, 1.6));
    // Runde 22b: große Schatten-Wolken brechen das Wiederhol-Muster der Rückwand, Wand-Schatten mit ausgefranster Breite
    const sh = vnoise(u / 9, v / 7, seed + 17), shadow = sh > 0.55 ? Math.min(1, (sh - 0.55) / 0.25) * 0.38 : 0;
    const reach = 2 + 3.5 * vnoise(u / 3, v / 3, seed + 23);
    const dw = wall(u, v);
    const wd = dw < reach ? 0.42 * (1 - dw / reach) * (1 - dw / reach) : 0;
    const ad = wd + shadow - wd * shadow;
    const a = at + ad - at * ad;
    if (a <= 0.004) continue;
    const o = (py * w + px) * 4;
    for (let j = 0; j < 3; j++) data[o + j] = (tint[j] * at * (1 - ad) + 8 * ad) / a;
    data[o + 3] = Math.round(a * 255);
  }
  return { x0: 0, w, h, data };
}

/**
 * Runde 49: Nebel über einem unerforschten Areal als ein weiches Bild (vorher Kachel für Kachel: sichtbares Gewebe,
 * Treppen an der Schlucht und eine gerade Kante am Feldrand). Raster 2 Welt-Pixel, rein. `end` = Schlucht-Kante je
 * Bildzeile in Pixeln ab der Außenwand; `sway` wählt eine von zwei Schwaden-Ebenen, die sich im Spiel ablösen.
 */
export function paintUnexplored(W: number, H: number, end: (y: number) => number, seed: number, layer: 'dark' | 'a' | 'b', flip = false): Uint8ClampedArray {
  return unexploredLayers(W, H, end, seed, flip)[layer === 'dark' ? 0 : layer === 'a' ? 1 : 2];
}
/** Alle drei Ebenen in einem Durchgang (Leistung: der Rand ist gleich, das Rauschen läuft zeilenweise). */
export function unexploredLayers(W: number, H: number, end: (y: number) => number, seed: number, flip = false): Uint8ClampedArray[] {
  const out = [0, 1, 2].map(() => new Uint8ClampedArray(W * H * 4)), soft = (v: number) => { const c = v < 0 ? 0 : v > 1 ? 1 : v; return c * c * (3 - 2 * c); };
  const fr = new Float64Array(W), n = [0, 1, 2, 3].map(() => new Float64Array(W));
  const [dark, A, B] = out;
  for (let y = 0; y < H; y++) {
    const e = end(y), ey = soft((y + 2) / 5) * soft((H - y) / 8);
    noiseRow(fr, 7, y / 7, seed + 3);
    noiseRow(n[0], 22, y / 9, seed); noiseRow(n[1], 9, y / 5, seed + 11);
    noiseRow(n[2], 22, y / 9, seed + 57); noiseRow(n[3], 9, y / 5, seed + 68);
    for (let x = 0; x < W; x++) {
      const frag = fr[x] * 5, edge = soft((e - x - frag) / 9) * soft((x + 3 - frag) / 9) * ey;
      if (edge <= 0) continue;
      const o = (y * W + (flip ? W - 1 - x : x)) * 4, bay = BAYER[(y & 3) * 4 + (x & 3)];
      dark[o] = 10; dark[o + 1] = 6; dark[o + 2] = 20; dark[o + 3] = Math.round(140 * edge);
      // Schwaden: breit gezogenes Rauschen in wenigen Stufen, der Übergang gerastert (Pixel-Look)
      const sa = Math.floor(soft((n[0][x] * 0.6 + n[1][x] * 0.4 - 0.3) / 0.45) * 4 + bay) / 4;
      const sb = Math.floor(soft((n[2][x] * 0.6 + n[3][x] * 0.4 - 0.3) / 0.45) * 4 + bay) / 4;
      A[o] = B[o] = 40; A[o + 1] = B[o + 1] = 30; A[o + 2] = B[o + 2] = 64;
      A[o + 3] = Math.round(66 * edge * sa); B[o + 3] = Math.round(66 * edge * sb);
    }
  }
  return out;
}
/** `vnoise(x / sx, y, s)` für eine ganze Zeile: die vier Ecken werden je Feld nur einmal gewürfelt. */
export function noiseRow(row: Float64Array, sx: number, y: number, s: number) {
  const y0 = Math.floor(y), fy = y - y0, sy = fy * fy * (3 - 2 * fy);
  let at = NaN, a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < row.length; i++) {
    const x = i / sx, x0 = Math.floor(x), fx = x - x0, q = fx * fx * (3 - 2 * fx);
    if (x0 !== at) { at = x0; a = h01(x0, y0, s); b = h01(x0 + 1, y0, s); c = h01(x0, y0 + 1, s); d = h01(x0 + 1, y0 + 1, s); }
    const top = a + (b - a) * q, bot = c + (d - c) * q;
    row[i] = top + (bot - top) * sy;
  }
}
