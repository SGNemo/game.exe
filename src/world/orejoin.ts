// Runde 30 (Wunsch der Person: verbundene Erze „schlauer, realer, cozy“, klare Pixel-Art mit dunklem Rand):
// Eine Erz-Form wird als ein Erz-Haufen gemalt, der über mehrere Blöcke geht. Rein (ohne DOM) und nahtlos:
// alles, was über eine Zell-Kante reicht, hängt nur an Welt-Koordinaten (gx, gy) und an der Nachbar-Maske.
//
// Aufbau (verglichen mit Platte+Brocken und Brocken-Kette, Bilder runde30/erzverbindung_*): ein Haufen dicht gepackter
// Erz-Brocken, Licht oben links je Brocken, dunkler Rand nur um den ganzen Haufen. Brocken sitzen auch auf den
// gemeinsamen Kanten und Ecken, so liest das Auge die Form sofort als EIN Stück.
import { M_B, M_BL, M_BR, M_L, M_R, M_T, M_TL, M_TR, ORE_PAL } from './oreforms';

type RGB = [number, number, number];
function hx(c: string): RGB { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function h2(a: number, b: number): number { return ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000; }
const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
const WHITE: RGB = [255, 255, 255];

/** Nachbar-Zellen (dx, dy, Bit) inkl. der Zelle selbst (Bit 0 = immer da) */
const AROUND: [number, number, number][] = [[0, 0, 0], [-1, 0, M_L], [1, 0, M_R], [0, -1, M_T], [0, 1, M_B], [-1, -1, M_TL], [1, -1, M_TR], [-1, 1, M_BL], [1, 1, M_BR]];

/**
 * RGBA (N×N) einer Zelle einer verbundenen Erz-Form: die Form ist ein Haufen dicht gepackter, runder Erz-Brocken (wie beim Einzel-Erz),
 * die sich berühren und über die Kanten hinweg ineinander übergehen. Ein dunkler Rand läuft nur um den
 * ganzen Haufen, zwischen den Brocken nur eine dunklere Falte. Alles aus Welt-Koordinaten: nahtlos.
 */
export function lumpPixels(ore: string, dens: number, mask: number, cx: number, cy: number, depth: number, N = 16): Uint8ClampedArray | null {
  const pal = ORE_PAL[ore];
  if (!pal) return null;
  const [HI, MD, LO, DK] = [hx(pal[0]), hx(pal[1]), hx(pal[2]), hx(pal[3])];
  const form = pal[4];
  const facet = form === 'prism' || form === 'gem' || form === 'void';
  const OUT: RGB = mix(DK, [8, 6, 12], 0.5);
  const seed = depth * 131 + 7;
  const present = (dx: number, dy: number) => {
    for (const [ax, ay, bit] of AROUND) if (ax === dx && ay === dy) return bit === 0 || (mask & bit) !== 0;
    return false;
  };
  // Brocken-Plätze in Welt-Pixeln: je vorhandener Zelle ein paar, je gemeinsamer Kante zweier vorhandener Zellen einer
  const sites: [number, number, number, number][] = []; // gx, gy, Radius, Zufall
  for (const [dx, dy] of AROUND) {
    if (!present(dx, dy)) continue;
    const ccx = cx + dx, ccy = cy + dy, n = [4, 5, 5][dens] + (h2(ccx * 7 + seed, ccy * 13) > 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const r1 = h2(ccx * 31 + k * 17 + seed, ccy * 29 + k), r2 = h2(ccx * 13 + k, ccy * 37 + k * 11 + seed);
      const rad = (k === 0 ? 3.6 : 2.4 + h2(ccx + k * 3, ccy + 5 + seed) * 1.1) + dens * 0.25;
      sites.push([ccx * N + 4 + r1 * 8, ccy * N + 4 + r2 * 8, rad, ccx * 97 + ccy * 31 + k]);
    }
    // Kante zur rechten und zur unteren Zelle (jede Kante nur einmal)
    for (const [ex, ey] of [[1, 0], [0, 1]]) {
      if (!present(dx + ex, dy + ey)) continue;
      const r = h2(ccx * 53 + ex * 7 + seed, ccy * 71 + ey * 3);
      const gx = ex ? (ccx + 1) * N : ccx * N + 4 + r * 8, gy = ey ? (ccy + 1) * N : ccy * N + 4 + r * 8;
      sites.push([gx, gy, 2.9 + r * 0.8 + dens * 0.2, ccx * 211 + ccy * 17 + ex * 3 + ey * 5]);
    }
    // gemeinsame Ecke rechts unten, wenn alle vier Zellen da sind (sonst Loch in der Mitte eines 2x2)
    if (present(dx + 1, dy) && present(dx, dy + 1) && present(dx + 1, dy + 1)) {
      const r = h2(ccx * 19 + seed, ccy * 23);
      sites.push([(ccx + 1) * N + (r - 0.5) * 3, (ccy + 1) * N + (h2(ccx, ccy * 3 + seed) - 0.5) * 3, 3.4 + r * 0.6, ccx * 401 + ccy * 7]);
    }
  }
  // Abstand-Maß je Brocken (rund bzw. facettiert), leicht gezackt
  const gx0 = cx * N, gy0 = cy * N;
  const cellOk = (x: number, y: number) => {
    const dx = Math.floor(x / N), dy = Math.floor(y / N);
    if (!present(dx, dy)) return false;
    // 1 px Platz zur Kante einer fehlenden Nachbar-Zelle, damit der dunkle Rand noch in die Zelle passt
    const lx = x - dx * N, ly = y - dy * N;
    if (lx < 1 && !present(dx - 1, dy)) return false;
    if (lx > N - 2 && !present(dx + 1, dy)) return false;
    if (ly < 1 && !present(dx, dy - 1)) return false;
    if (ly > N - 2 && !present(dx, dy + 1)) return false;
    return true;
  };
  const owner = (x: number, y: number): number => {
    if (!cellOk(x, y)) return -1;
    const gx = gx0 + x + 0.5, gy = gy0 + y + 0.5;
    let best = -1, bd = 1;
    for (let k = 0; k < sites.length; k++) {
      const [sx, sy, r] = sites[k];
      const ux = (gx - sx) / r, uy = (gy - sy) / (r * 0.9);
      const d = facet ? (Math.abs(ux) + Math.abs(uy)) * 0.8 : Math.hypot(ux, uy);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const px = new Uint8ClampedArray(N * N * 4);
  const W = N + 4;
  const own = new Int16Array(W * W);
  for (let y = -2; y <= N + 1; y++) for (let x = -2; x <= N + 1; x++) own[(y + 2) * W + x + 2] = owner(x, y);
  const at = (x: number, y: number) => own[(y + 2) * W + x + 2];
  const set = (x: number, y: number, c: RGB, a = 255) => {
    const o = (y * N + x) * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = at(x, y);
    if (k < 0) {
      // dunkler Rand um den ganzen Haufen, unten rechts zusätzlich ein weicher Schatten ins Gestein
      if (at(x - 1, y) >= 0 || at(x + 1, y) >= 0 || at(x, y - 1) >= 0 || at(x, y + 1) >= 0) set(x, y, OUT);
      else if (at(x - 1, y - 1) >= 0) set(x, y, OUT, 110);
      else if (at(x - 2, y) >= 0 || at(x + 2, y) >= 0 || at(x, y - 2) >= 0 || at(x, y + 2) >= 0) set(x, y, MD, 40);
      continue;
    }
    const [sx, sy, r, rr] = sites[k];
    const gx = gx0 + x + 0.5, gy = gy0 + y + 0.5;
    const ux = (gx - sx) / r, uy = (gy - sy) / r;
    // Falte zum Nachbar-Brocken unten/rechts (zeigt, dass es einzelne Brocken sind)
    const nR = at(x + 1, y), nB = at(x, y + 1);
    if ((nR >= 0 && nR !== k) || (nB >= 0 && nB !== k)) { set(x, y, DK); continue; }
    // Licht oben links je Brocken
    const l = ux + uy + (h2(gx * 3 + seed, gy * 5) - 0.5) * 0.35;
    let c = l < -0.75 ? HI : l < 0.15 ? MD : l < 0.75 ? LO : mix(LO, DK, 0.5);
    if (facet && Math.abs(ux - uy) < 0.12 && l < 0.4) c = HI; // Kristall-Kante
    // Glanzpunkt auf großen Brocken
    if (r >= 3.2 && Math.round(gx - (sx - r * 0.45)) === 0 && Math.round(gy - (sy - r * 0.45)) === 0) c = WHITE;
    if (ore === 'copper' && h2(rr, 100) < 0.4 && Math.round(ux * 3) === 1 && Math.round(uy * 3) === 0) c = [0x5a, 0xd0, 0xa0];
    if (ore === 'iron' && h2(rr, 110) < 0.4 && Math.round(ux * 3) === -1 && Math.round(uy * 3) === 1) c = [0xb0, 0x50, 0x2a];
    if (form === 'spark' && h2(gx, gy + seed) > 0.93) c = WHITE;
    set(x, y, c);
  }
  return px;
}
