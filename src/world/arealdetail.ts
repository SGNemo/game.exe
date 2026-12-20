/**
 * Runde 31 (nur Optik, Bewertung Paket 5: Bernstein-Areal war eine flache Farbfläche): Die Rückwand der
 * Bernsteinhöhle bekommt Struktur und Tiefe: geschwungene Harz-Bänder (Relief), Bernstein-Einschlüsse als
 * Pixel-Art mit dunklem Rand (manche mit eingeschlossenem Käfer oder Blatt) und ein warmes, sanftes Glimmen
 * um die großen Brocken. Wird einmal je Feld in das Rückwand-Bild gemalt (`backwall.ts`), Blöcke decken es zu.
 * Rein aus Feld + Saat (kein rnd(), nichts in update) → Bot unverändert.
 */

function hh(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface AmberDrop { x: number; y: number; rx: number; ry: number; inner: 0 | 1 | 2 }
export interface AmberBand { y: number; x0: number; x1: number; amp: number; per: number; ph: number; th: number }

/** Raster der Einschlüsse (Welt-Pixel). */
export const AMBER_GRID = 22;

/** Platz-Plan (rein, getestet): `inside(x, y)` = Welt-Pixel liegt in der Bernsteinhöhle. */
export function amberPlan(W: number, H: number, inside: (x: number, y: number) => boolean, seed: number): { drops: AmberDrop[]; bands: AmberBand[] } {
  const drops: AmberDrop[] = [];
  for (let gy = 0; gy * AMBER_GRID < H; gy++) for (let gx = 0; gx * AMBER_GRID < W; gx++) {
    const r = hh(gx, gy, seed);
    if (r > 0.55) continue;
    const big = r < 0.16;
    const rx = big ? 5 + Math.floor(hh(gx, gy, seed + 1) * 3) : 3 + Math.floor(hh(gx, gy, seed + 1) * 2);
    const ry = Math.max(2, rx - 1 + Math.floor(hh(gx, gy, seed + 2) * 2));
    const x = Math.round(gx * AMBER_GRID + 6 + hh(gx, gy, seed + 3) * (AMBER_GRID - 12));
    const y = Math.round(gy * AMBER_GRID + 6 + hh(gx, gy, seed + 4) * (AMBER_GRID - 12));
    if (!inside(x - rx - 2, y - ry - 2) || !inside(x + rx + 2, y + ry + 2) || !inside(x + rx + 2, y - ry - 2) || !inside(x - rx - 2, y + ry + 2)) continue;
    const q = hh(gx, gy, seed + 5);
    drops.push({ x, y, rx, ry, inner: big && q < 0.45 ? 1 : big && q < 0.7 ? 2 : 0 });
  }
  const bands: AmberBand[] = [];
  for (let y = 18, k = 0; y < H; k++) {
    const x0 = 0, x1 = W; // Lücken macht der Hash je 16 px beim Malen
    bands.push({ y, x0, x1, amp: 3 + hh(k, 11, seed) * 4, per: 14 + hh(k, 12, seed) * 18, ph: hh(k, 13, seed) * 6.28, th: 4 + Math.floor(hh(k, 14, seed) * 4) });
    y += 26 + Math.floor(hh(k, 15, seed) * 30);
  }
  return { drops, bands };
}

/** Farben: Umriss, dunkel, mittel, hell, Glanz, Einschluss. */
const AMB = ['#2a1406', '#8a4612', '#d07a22', '#f4b048', '#ffe6a8', '#3a200c'];

/** Malt die Bernstein-Details in `x` (Welt-Koordinaten, Transform schon gesetzt). */
export function paintAmber(x: CanvasRenderingContext2D, W: number, H: number, inside: (x: number, y: number) => boolean, seed: number) {
  const p = amberPlan(W, H, inside, seed);
  // Harz-Bänder: helle Oberkante, dunkle Unterkante, mit Lücken, nur in der Höhle
  for (const b of p.bands) for (let px = b.x0; px < b.x1; px += 2) {
    if (hh(px >> 4, b.y, seed) < 0.22) continue;
    const y = Math.round(b.y + Math.sin(px / b.per + b.ph) * b.amp);
    if (!inside(px, y) || !inside(px, y + b.th + 1)) continue;
    x.fillStyle = 'rgba(255,200,110,0.5)'; x.fillRect(px, y, 2, 1);
    x.fillStyle = 'rgba(90,40,8,0.32)'; x.fillRect(px, y + 1, 2, b.th);
    x.fillStyle = 'rgba(20,8,4,0.55)'; x.fillRect(px, y + 1 + b.th, 2, 1);
  }
  // warmes Glimmen um große Brocken
  x.globalCompositeOperation = 'lighter';
  for (const d of p.drops) if (d.rx >= 4) {
    const r = d.rx * 5;
    const g = x.createRadialGradient(d.x, d.y, 1, d.x, d.y, r);
    g.addColorStop(0, 'rgba(240,150,50,0.3)'); g.addColorStop(1, 'rgba(240,150,50,0)');
    x.fillStyle = g; x.fillRect(d.x - r, d.y - r, r * 2, r * 2);
  }
  x.globalCompositeOperation = 'source-over';
  // Einschlüsse: Ellipse mit Umriss, Licht oben links, Glanzpunkt, manchmal ein Käfer oder Blatt darin
  for (const d of p.drops) {
    const { rx, ry } = d;
    for (let yy = -ry - 1; yy <= ry + 1; yy++) for (let xx = -rx - 1; xx <= rx + 1; xx++) {
      const e = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry);
      const eo = (xx * xx) / ((rx + 1) * (rx + 1)) + (yy * yy) / ((ry + 1) * (ry + 1));
      let c = -1;
      if (e <= 1) {
        const s = xx / rx + yy / ry;
        // Licht oben links, Schatten unten rechts, hellerer Kern (Harz scheint durch), Glanz-Saum innen oben links
        c = s < -0.7 ? 3 : s > 0.6 ? 1 : e < 0.3 ? 3 : 2;
        if (e > 0.55 && s < -0.9 && rx >= 4) c = 4;
      }
      else if (eo <= 1.05) c = 0;
      if (c < 0) continue;
      x.fillStyle = AMB[c]; x.fillRect(d.x + xx, d.y + yy, 1, 1);
    }
    x.fillStyle = AMB[4]; x.fillRect(d.x - Math.ceil(rx / 2), d.y - Math.ceil(ry / 2), 1, 1);
    if (rx >= 5) x.fillRect(d.x - Math.ceil(rx / 2) + 1, d.y - Math.ceil(ry / 2), 1, 1);
    x.fillStyle = AMB[5];
    if (d.inner === 1) { // Käfer: Körper, Kopf, Beinchen
      x.fillRect(d.x, d.y, 2, 2); x.fillRect(d.x + 2, d.y, 1, 1);
      x.fillRect(d.x - 1, d.y - 1, 1, 1); x.fillRect(d.x - 1, d.y + 2, 1, 1); x.fillRect(d.x + 1, d.y + 2, 1, 1);
    } else if (d.inner === 2) { // Blättchen: schräger Stiel mit zwei Seiten
      for (let k = -2; k <= 2; k++) x.fillRect(d.x + k, d.y - Math.round(k / 2), 1, 1);
      x.fillRect(d.x - 1, d.y, 1, 1); x.fillRect(d.x + 1, d.y - 2, 1, 1);
    }
  }
}

/* ───────── Runde 31b: die anderen Areal-Arten, jede mit eigenem Charakter ─────────
 * Gleiches Muster wie Bernstein: Bänder (Relief) + kleine Bilder (Einschlüsse/Wand-Dinge) + sanftes Licht.
 * Bilder als Pixel-Raster mit automatischem dunklem Umriss (`itemArt`, rein + Test). */

export type ArealDetailKind = 'moos' | 'schatz' | 'jade' | 'halle' | 'koralle' | 'stube' | 'uhr' | 'geist';
export const AREAL_DETAIL_KINDS: ArealDetailKind[] = ['moos', 'schatz', 'jade', 'halle', 'koralle', 'stube', 'uhr', 'geist'];

interface DetailSpec {
  grid: number; p: number; big: number; vars: number;
  /** Band: Form, Farben oben/Körper/unten, Abstand, Dicke. */
  band: { shape: 'sin' | 'flat' | 'zig'; top: string; body: string; bot: string; gap: number; th: number; joints?: number } | null;
  /** Licht-Farbe (r,g,b) und welche Varianten leuchten. */
  glow: string | null; lit: number[];
  /** Palette: 0 = Umriss, danach Farben. */
  pal: string[];
}

const SPEC: Record<ArealDetailKind, DetailSpec> = {
  moos: { grid: 24, p: 0.5, big: 0.2, vars: 3, lit: [2],
    band: { shape: 'sin', top: 'rgba(140,200,90,0.35)', body: 'rgba(30,60,24,0.3)', bot: 'rgba(8,16,6,0.45)', gap: 30, th: 3 },
    glow: '150,230,120', pal: ['#0e1c0c', '#2c5a24', '#4f8a34', '#8cc455', '#e8d27a', '#d27a9a', '#d8c8a0', '#a8e0ff'] },
  schatz: { grid: 22, p: 0.5, big: 0.18, vars: 3, lit: [1],
    band: { shape: 'sin', top: 'rgba(255,214,110,0.4)', body: 'rgba(120,80,20,0.28)', bot: 'rgba(20,12,4,0.5)', gap: 34, th: 2 },
    glow: '255,200,90', pal: ['#24160a', '#8a5a14', '#d49a26', '#ffd65a', '#fff3c0', '#a8203a', '#ff5a6e', '#3a8ad8'] },
  jade: { grid: 24, p: 0.48, big: 0.22, vars: 2, lit: [0, 1],
    band: { shape: 'zig', top: 'rgba(140,255,200,0.35)', body: 'rgba(20,90,60,0.3)', bot: 'rgba(4,20,14,0.5)', gap: 32, th: 3 },
    glow: '90,240,170', pal: ['#082018', '#1c6a4a', '#30a072', '#6ee0aa', '#d0fff0', '#2a4a40'] },
  halle: { grid: 30, p: 0.42, big: 0.3, vars: 2, lit: [0],
    band: { shape: 'flat', top: 'rgba(190,190,240,0.22)', body: 'rgba(40,40,70,0.22)', bot: 'rgba(8,8,18,0.5)', gap: 22, th: 2, joints: 18 },
    glow: '255,190,110', pal: ['#0c0c18', '#2a2a44', '#46466a', '#7070a0', '#f0d8a0', '#ffb050', '#e8e8f0'] },
  koralle: { grid: 24, p: 0.5, big: 0.22, vars: 3, lit: [2],
    band: { shape: 'sin', top: 'rgba(150,230,255,0.3)', body: 'rgba(20,70,100,0.25)', bot: 'rgba(4,14,24,0.45)', gap: 28, th: 3 },
    glow: '120,210,255', pal: ['#0a1420', '#a03a50', '#e06a6a', '#ffa890', '#f0e0c8', '#c89070', '#8ad8ff', '#d0f4ff'] },
  stube: { grid: 30, p: 0.42, big: 0.3, vars: 3, lit: [0],
    band: { shape: 'sin', top: 'rgba(200,150,90,0.3)', body: 'rgba(70,40,20,0.3)', bot: 'rgba(16,8,4,0.5)', gap: 36, th: 3 },
    glow: '255,180,90', pal: ['#1a0e06', '#5a3418', '#8a5428', '#c08048', '#ffd890', '#ffb040', '#6a8a4a', '#c86a5a'] },
  uhr: { grid: 26, p: 0.48, big: 0.25, vars: 3, lit: [2],
    band: { shape: 'flat', top: 'rgba(230,190,120,0.35)', body: 'rgba(90,60,30,0.32)', bot: 'rgba(14,8,4,0.55)', gap: 38, th: 4, joints: 26 },
    glow: '255,200,120', pal: ['#140c06', '#5a3a1a', '#9a6a2a', '#d4a050', '#ffe0a0', '#3a3a40', '#e8e0d0'] },
  geist: { grid: 30, p: 0.38, big: 0.3, vars: 3, lit: [0, 2],
    band: { shape: 'sin', top: 'rgba(200,230,255,0.16)', body: 'rgba(160,200,255,0.08)', bot: 'rgba(4,6,14,0.35)', gap: 40, th: 5 },
    glow: '170,210,255', pal: ['#080a14', '#2a3048', '#485070', '#c8dcff', '#f0f6ff', '#1a1c28', '#8ab0ff'] },
};

export interface ArealItem { x: number; y: number; s: number; v: number; big: boolean }
export interface ArealArt { px: Map<number, number>; }

const K = (dx: number, dy: number) => (dx + 64) * 256 + (dy + 64);

/** Bild eines Wand-Dings (rein): Farb-Indizes je Pixel relativ zur Mitte, Umriss (0) automatisch drumherum. */
export function itemArt(kind: ArealDetailKind, v: number, s: number, h: number): Map<number, number> {
  const g = new Map<number, number>();
  const set = (dx: number, dy: number, c: number) => g.set(K(Math.round(dx), Math.round(dy)), c);
  const disc = (cx: number, cy: number, r: number, f: (dx: number, dy: number, e: number) => number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const e = (dx * dx + dy * dy) / (r * r + 0.5); if (e <= 1) set(cx + dx, cy + dy, f(dx, dy, e)); }
  };
  const shade = (dx: number, dy: number, e: number, d: number, m: number, l: number, hi: number) => (e > 0.45 && dx + dy < -1 ? hi : dx + dy > 1 ? d : e < 0.35 ? l : m);
  if (kind === 'moos') {
    if (v === 0) { // Farn: geschwungener Stiel, Fiedern abwechselnd
      for (let k = 0; k <= 2 * s; k++) {
        const xx = Math.round(Math.sin(k * 0.35 + h * 3) * 1.2), yy = s - k; set(xx, yy, 2);
        if (k > 1 && k % 2 === 0) { const L = k < s * 1.4 ? 2 : 1; for (let j = 1; j <= L; j++) { set(xx - j, yy - (j > 1 ? 1 : 0), 3); set(xx + j, yy - (j > 1 ? 1 : 0), 2); } }
      }
    } else if (v === 1) { // Moospolster mit Blüten
      for (let dx = -s; dx <= s; dx++) { const top = Math.round(Math.sqrt(1 - (dx / (s + 0.5)) ** 2) * (s * 0.7 + 1)); for (let dy = 0; dy <= top; dy++) set(dx, 2 - dy, dy === top ? 3 : dy >= top - 1 ? 2 : 1); }
      for (let k = 0; k < 2 + (s >> 1); k++) { const dx = Math.round((hh(k, 7, h * 1e6) - 0.5) * 2 * s); const top = Math.round(Math.sqrt(Math.max(0, 1 - (dx / (s + 0.5)) ** 2)) * (s * 0.7 + 1)); set(dx, 1 - top, k % 2 ? 4 : 5); }
    } else { // Leuchtpilze
      for (let k = 0; k < 2 + (s >= 5 ? 1 : 0); k++) { const ox = (k - 1) * 3, hgt = 2 + ((k + s) % 3); for (let y = 0; y < hgt; y++) set(ox, 2 - y, 6); for (let dx = -1; dx <= 1; dx++) set(ox + dx, 1 - hgt, 7); set(ox, 0 - hgt, 7); }
    }
  } else if (kind === 'schatz') {
    if (v === 0) disc(0, 0, Math.max(2, s - 1), (dx, dy, e) => (e > 0.55 ? (dx + dy < 0 ? 3 : 1) : dx === 0 && Math.abs(dy) < s - 2 ? 1 : shade(dx, dy, e, 2, 2, 3, 4))); // Münze mit Prägung
    else if (v === 1) { const r = Math.max(2, s - 1); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r) set(dx, dy, dx + dy < -1 ? 6 : dx === 0 && dy === 0 ? 6 : 5); set(-1, -1, 4); } // Edelstein
    else { for (let k = 0; k < 3; k++) disc((k - 1) * 2, (k % 2) - 1, Math.max(1, (s >> 1)), (dx, dy, e) => shade(dx, dy, e, 1, 2, 3, 4)); } // Goldklumpen
  } else if (kind === 'jade') {
    const shard = (ox: number, hgt: number, lean: number) => { for (let y = 0; y < hgt; y++) { const w = y > hgt - 3 ? 0 : 1, cx = ox + Math.round(lean * y / hgt); for (let dx = -w; dx <= w; dx++) set(cx + dx, s - y, dx < 0 ? 3 : dx > 0 ? 1 : 2); } set(ox + Math.round(lean), s - hgt, 4); };
    if (v === 0) { shard(0, s * 2, 0); shard(-3, s + 1, -2); shard(3, s + 2, 2); }
    else { shard(0, s + 2, 3); shard(-2, s, -1); }
  } else if (kind === 'halle') {
    if (v === 0) { // Nische mit Kerze
      const w = Math.max(2, s - 1), hg = s + 3;
      for (let dy = -hg; dy <= 2; dy++) for (let dx = -w; dx <= w; dx++) { if (dy < -hg + w && (dx * dx) / (w * w) + ((dy + hg - w) ** 2) / (w * w) > 1) continue; set(dx, dy, Math.abs(dx) === w || dy === 2 ? 3 : 1); }
      set(0, 1, 6); set(0, 0, 6); set(0, -1, 4); set(0, -2, 5);
    } else { // gemeißelter Ring mit Rune
      const r = s; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.sqrt(dx * dx + dy * dy); if (d <= r + 0.3 && d >= r - 1.2) set(dx, dy, dx + dy < 0 ? 3 : 2); }
      for (let k = -(r - 2); k <= r - 2; k++) set(0, k, 2); set(-1, -1, 2); set(1, 1, 2);
    }
  } else if (kind === 'koralle') {
    if (v === 0) { // verzweigte Koralle
      const branch = (x0: number, y0: number, len: number, dir: number, depth: number) => { let x = x0, y = y0; for (let k = 0; k < len; k++) { y--; if (k % 2) x += dir; set(x, y, k === len - 1 ? 3 : 2); set(x + 1, y, 1); } if (depth > 0) { branch(x, y, len - 1, -1, depth - 1); branch(x, y, len - 1, 1, depth - 1); } };
      for (let y = 0; y < 2; y++) set(0, s - y, 2); branch(0, s - 1, s, 0, 2);
    } else if (v === 1) { // Muschel (Fächer)
      const r = s; for (let dy = -r; dy <= 0; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const ray = Math.round(Math.atan2(dy, dx) * 3); set(dx, dy + 2, ray % 2 ? 4 : 5); } for (let dx = -1; dx <= 1; dx++) set(dx, 3, 5);
    } else { // Luftblasen (nur Ring, hell)
      for (let k = 0; k < 3; k++) { const r = Math.max(1, s - 2 - k), cy = s - k * (r + 3); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.sqrt(dx * dx + dy * dy); if (d <= r + 0.4 && d >= r - 0.6) set(dx + k, cy + dy, dx + dy < 0 ? 7 : 6); } }
    }
  } else if (kind === 'stube') {
    if (v === 0) { // rundes Fenster mit warmem Licht und Kreuz
      const r = s; disc(0, 0, r, (dx, dy, e) => (e > 0.6 ? 2 : dx === 0 || dy === 0 ? 2 : dx + dy < 0 ? 4 : 5));
    } else if (v === 1) { // Brett mit Gläsern
      const w = s + 2; for (let dx = -w; dx <= w; dx++) { set(dx, 2, 3); set(dx, 3, 1); }
      for (let k = -1; k <= 1; k++) { const hg = 2 + ((k + 2 + s) % 3); for (let y = 0; y < hg; y++) { set(k * 3, 1 - y, k === 0 ? 6 : 7); set(k * 3 + 1, 1 - y, k === 0 ? 6 : 7); } set(k * 3, 1 - hg, 3); set(k * 3 + 1, 1 - hg, 3); }
    } else { // hängendes Wurzelbündel
      for (let k = -1; k <= 1; k++) { let x = k * 2; for (let y = 0; y < s * 2 - Math.abs(k) * 2; y++) { if (y % 3 === 2) x += hh(k, y, h * 1e5) < 0.5 ? -1 : 1; set(x, y - s, y % 4 === 0 ? 3 : 2); } }
    }
  } else if (kind === 'uhr') {
    const gear = (cx: number, cy: number, r: number) => { for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const d = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx); const tooth = Math.cos(a * Math.max(6, r * 2)) > 0.3; if (d <= r || (tooth && d <= r + 1.2)) set(cx + dx, cy + dy, d < Math.max(1, r * 0.35) ? 5 : dx + dy < -1 ? 3 : dx + dy > 1 ? 1 : 2); } };
    if (v === 0) gear(0, 0, s);
    else if (v === 1) { gear(-2, 1, Math.max(2, s - 1)); gear(Math.max(2, s - 1) + 1, -Math.max(2, s - 1), Math.max(2, s - 2)); }
    else { const r = s; disc(0, 0, r, (dx, dy, e) => (e > 0.6 ? (dx + dy < 0 ? 3 : 1) : 6)); for (let k = 1; k < r - 1; k++) set(Math.round(k * 0.6), -Math.round(k * 0.8), 5); set(0, 0, 5); }
  } else { // geist
    if (v === 0) { // Gespenst-Hauch mit Augen
      const r = Math.max(2, s - 1);
      for (let dy = -r; dy <= r + 2; dy++) for (let dx = -r; dx <= r; dx++) { const top = dy <= 0 ? dx * dx + dy * dy <= r * r : Math.abs(dx) <= r && (dy < r + 1 || (dx + r) % 3 !== 1); if (top) set(dx, dy, dx + dy < -1 ? 4 : 3); }
      set(-1, -1, 5); set(1, -1, 5);
    } else if (v === 1) { // Grabplatte mit Kreuz
      const w = Math.max(2, s - 1), hg = s + 1;
      for (let dy = -hg; dy <= 2; dy++) for (let dx = -w; dx <= w; dx++) { if (dy < -hg + w && (dx * dx) / (w * w) + ((dy + hg - w) ** 2) / (w * w) > 1) continue; set(dx, dy, dx + dy < -1 ? 2 : 1); }
      for (let k = -hg + 2; k <= 0; k++) set(0, k, 6); set(-1, -hg + 3, 6); set(1, -hg + 3, 6);
    } else { // schwebende Kerze
      for (let y = 0; y < s; y++) { set(0, 2 - y, 4); set(1, 2 - y, 3); } set(0, 1 - s, 6); set(0, -s, 3);
    }
  }
  // Umriss
  const out = new Map(g);
  for (const k of g.keys()) { const dx = Math.floor(k / 256) - 64, dy = (k % 256) - 64; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = K(dx + ax, dy + ay); if (!g.has(n)) out.set(n, 0); } }
  return out;
}

/** Platz-Plan (rein, getestet). */
export function arealPlan(kind: ArealDetailKind, W: number, H: number, inside: (x: number, y: number) => boolean, seed: number): { items: ArealItem[]; bands: AmberBand[] } {
  const sp = SPEC[kind], G = sp.grid, items: ArealItem[] = [];
  for (let gy = 0; gy * G < H; gy++) for (let gx = 0; gx * G < W; gx++) {
    const r = hh(gx, gy, seed + 31);
    if (r > sp.p) continue;
    const big = r < sp.p * sp.big;
    const s = big ? 5 + Math.floor(hh(gx, gy, seed + 32) * 2) : 3 + Math.floor(hh(gx, gy, seed + 33) * 2);
    const x = Math.round(gx * G + 7 + hh(gx, gy, seed + 34) * (G - 14)), y = Math.round(gy * G + 7 + hh(gx, gy, seed + 35) * (G - 14));
    const m = s * 2 + 3;
    if (!inside(x - m, y - m) || !inside(x + m, y + m) || !inside(x + m, y - m) || !inside(x - m, y + m)) continue;
    items.push({ x, y, s, big, v: Math.floor(hh(gx, gy, seed + 36) * sp.vars) });
  }
  const bands: AmberBand[] = [];
  if (sp.band) for (let y = 14, k = 0; y < H; k++) {
    const flat = sp.band.shape === 'flat';
    bands.push({ y, x0: 0, x1: W, amp: flat ? 0 : 2 + hh(k, 11, seed) * 4, per: 14 + hh(k, 12, seed) * 18, ph: hh(k, 13, seed) * 6.28, th: sp.band.th + Math.floor(hh(k, 14, seed) * 2) });
    y += sp.band.gap + Math.floor(hh(k, 15, seed) * sp.band.gap * 0.6);
  }
  return { items, bands };
}

/** Malt Bänder, Licht und Wand-Dinge einer Areal-Art (Transform in Welt-Koordinaten schon gesetzt). */
export function paintAreal(kind: ArealDetailKind, x: CanvasRenderingContext2D, W: number, H: number, inside: (x: number, y: number) => boolean, seed: number) {
  const sp = SPEC[kind], p = arealPlan(kind, W, H, inside, seed), bs = sp.band;
  if (bs) for (const b of p.bands) for (let px = 0; px < W; px += 2) {
    if (hh(px >> 4, b.y, seed + 3) < 0.2) continue;
    const t = px / b.per + b.ph;
    const wave = bs.shape === 'zig' ? (Math.abs(((t / Math.PI) % 2 + 2) % 2 - 1) * 2 - 1) : Math.sin(t);
    const y = Math.round(b.y + wave * b.amp);
    if (!inside(px, y) || !inside(px, y + b.th + 1)) continue;
    x.fillStyle = bs.top; x.fillRect(px, y, 2, 1);
    x.fillStyle = bs.body; x.fillRect(px, y + 1, 2, b.th);
    x.fillStyle = bs.bot; x.fillRect(px, y + 1 + b.th, 2, 1);
    if (bs.joints && Math.floor(px / 2) % Math.floor(bs.joints / 2) === Math.floor(hh(b.y, 3, seed) * 6)) { x.fillStyle = bs.bot; x.fillRect(px, y - bs.gap / 2 + 2, 1, bs.gap / 2 - 2); }
  }
  if (sp.glow) {
    x.globalCompositeOperation = 'lighter';
    for (const it of p.items) if (sp.lit.includes(it.v)) {
      const r = it.s * 5, g = x.createRadialGradient(it.x, it.y, 1, it.x, it.y, r);
      g.addColorStop(0, `rgba(${sp.glow},${it.big ? 0.3 : 0.2})`); g.addColorStop(1, `rgba(${sp.glow},0)`);
      x.fillStyle = g; x.fillRect(it.x - r, it.y - r, r * 2, r * 2);
    }
    x.globalCompositeOperation = 'source-over';
  }
  for (const it of p.items) {
    const art = itemArt(kind, it.v, it.s, hh(it.x, it.y, seed));
    for (const [k, c] of art) { x.fillStyle = sp.pal[c]; x.fillRect(it.x + Math.floor(k / 256) - 64, it.y + (k % 256) - 64, 1, 1); }
  }
}
