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
