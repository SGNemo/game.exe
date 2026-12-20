/**
 * Runde 29 (nur Optik, Wunsch der Person: gemütlich und dunkel): Der feste Fels rund um die Brett-Halle und
 * darunter war eine große, gleichförmig dunkle Fläche. Jetzt liegen dort dezent Gesteins-Schichten, kleine
 * Kristall-Nester mit weichem Schein, ein paar stille Grotten mit Glühwürmchen und Tümpel und feine Kiesel.
 * Alles bleibt dunkel (keine hellen Flächen), wird einmal je Halle in ein Bild gemalt und nach unten hin
 * dunkler. Kein `rnd()`, nichts in `update`. Vergleich: `?unterfels=0`.
 * Runde 30 (Wunsch der Person: Kristalle schöner, vielfältiger): Fundorte als Pixel-Art mit dunklem Umriss in
 * fünf Arten (`CRYSTAL_KINDS`) und sechs gedämpften Farben (`CRYSTAL_PAL`), Bild je Fundort aus `crystalArt`.
 */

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
  for (let k = 0, tries = 0; crystals.length < Math.round(W * H / 60000) && tries < 400; tries++, k++) {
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

/** Malt den Plan in ein Bild der Größe W×H (Bild-Koordinaten). */
export function paintUnder(W: number, H: number, hall: Hole, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  const p = planUnder(W, H, hall, seed);
  // große, weiche Gesteins-Flecken gegen die gleichförmige Fläche
  for (let k = 0; k < Math.round(W * H / 90000); k++) {
    const bx = hh(seed + 30, k) * W, by = hh(seed + 31, k) * H, r = 60 + hh(seed + 32, k) * 120;
    const rg = x.createRadialGradient(bx, by, 0, bx, by, r);
    rg.addColorStop(0, k % 3 ? 'rgba(52,38,72,0.22)' : 'rgba(64,44,52,0.2)'); rg.addColorStop(1, 'rgba(52,38,72,0)');
    x.fillStyle = rg; x.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  // Schichten: zarte helle Linie, darunter dunkle Fuge, mit Lücken
  for (const s of p.strata) {
    for (let px = 0; px < W; px += 2) {
      if (hh(px >> 3, s.y) < 0.18) continue;
      const y = Math.round(s.y + Math.sin(px / s.per + s.ph) * s.amp + Math.sin(px / 23 + s.ph) * 1.2);
      x.fillStyle = 'rgba(150,120,170,0.13)'; x.fillRect(px, y, 2, 1);
      x.fillStyle = 'rgba(4,2,10,0.35)'; x.fillRect(px, y + 1, 2, 1);
    }
  }
  // Kiesel
  for (let k = 0; k < W * H / 900; k++) {
    const kx = Math.floor(hh(seed + 20, k) * W), ky = Math.floor(hh(seed + 21, k) * H);
    x.fillStyle = hh(seed + 22, k) < 0.5 ? 'rgba(170,140,190,0.12)' : 'rgba(4,2,10,0.3)';
    x.fillRect(kx, ky, 1 + (k % 2), 1);
  }
  // Grotten: dunkler runder Hohlraum, Kante unten hell, Tümpel, Glühwürmchen an der Decke
  for (const g of p.grottos) {
    const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    for (let yy = 0; yy < g.h; yy++) {
      const u = (yy - g.h / 2) / (g.h / 2), half = Math.round((g.w / 2) * Math.sqrt(Math.max(0, 1 - u * u)) * (0.92 + 0.08 * hh(g.x, yy)));
      if (half <= 0) continue;
      x.fillStyle = `rgba(${22 + Math.round(8 * (yy / g.h))},${16 + Math.round(6 * (yy / g.h))},36,0.8)`; x.fillRect(Math.round(cx - half), g.y + yy, half * 2, 1);
      x.fillStyle = yy > g.h * 0.6 ? 'rgba(170,130,150,0.12)' : 'rgba(4,2,10,0.5)';
      x.fillRect(Math.round(cx - half) - 1, g.y + yy, 1, 1); x.fillRect(Math.round(cx + half), g.y + yy, 1, 1);
    }
    // Tümpel
    const pw = Math.round(g.w * 0.45), py = g.y + g.h - 5;
    x.fillStyle = 'rgba(40,60,96,0.55)'; x.fillRect(Math.round(cx - pw / 2), py, pw, 3);
    x.fillStyle = 'rgba(120,150,200,0.18)'; x.fillRect(Math.round(cx - pw / 2) + 1, py, pw - 2, 1);
    // Glühwürmchen: weicher Schein + Pünktchen (Spiegelung im Tümpel)
    const glow = x.createRadialGradient(cx, cy - 2, 2, cx, cy - 2, g.w * 0.7);
    glow.addColorStop(0, `rgba(150,200,140,${UNDER_GLOW})`); glow.addColorStop(1, 'rgba(150,200,140,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = glow;
    x.fillRect(g.x - g.w * 0.3, g.y - g.h, g.w * 1.6, g.h * 3);
    // Rückwand der Grotte: ein paar Felsflecken
    for (let k = 0; k < g.w >> 3; k++) { const bx = g.x + 8 + Math.floor(hh(g.x, k + 50) * (g.w - 16)), by = g.y + 4 + Math.floor(hh(g.y, k + 50) * (g.h - 10)); x.fillStyle = 'rgba(70,56,90,0.35)'; x.fillRect(bx, by, 2 + (k % 3), 1); }
    x.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 6 + (g.w >> 4); k++) {
      const fx = g.x + 6 + Math.floor(hh(g.x + k, g.y) * (g.w - 12)), fy = g.y + 3 + Math.floor(hh(g.y + k, g.x) * g.h * 0.45);
      x.fillStyle = 'rgba(200,236,170,0.55)'; x.fillRect(fx, fy, 1, 1);
      if (fx > cx - pw / 2 && fx < cx + pw / 2) { x.fillStyle = 'rgba(200,236,170,0.18)'; x.fillRect(fx, py + 1, 1, 1); }
    }
  }
  // Kristall-Fundorte (Runde 30): Büsche, große Spitzen, Geoden, hängende Kristalle, Kristall-Säume
  for (const cr of p.crystals) drawCrystal(x, cr);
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
