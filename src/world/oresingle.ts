// 18.12. (Wunsch der Person, nur Optik): Einzel-Erze als eigenes Bild OHNE Stein-Hintergrund.
// Das Gestein darunter malt game.paintHost (wie bei den Nachbarn), deshalb gibt es keinen eckigen Rahmen mehr.
// Zwei Arten: kleines Einzel-Erz (ein paar Körner auf einer Linie) und großer Erz-Block (wie die alten Erz-Kacheln:
// dichter Haufen großer Brocken auf einer erzfarbenen Platte). Beide bleiben weit weg von der Zell-Kante (nichts abgeschnitten).
import { ORE_PAL } from './oreforms';

function hx(c: string): [number, number, number] { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function h2(a: number, b: number): number { return ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000; }
const WHITE: [number, number, number] = [255, 255, 255];

/** so viel Abstand halten Erz-Pixel mindestens zur Zell-Kante */
export const SINGLE_MARGIN = 2;

/** großer Erz-Block (alte Art) oder kleines Einzel-Erz? reich immer groß, sonst fest per Zufall je Zelle */
export function isBigOre(dens: number, hh: number): boolean {
  return dens === 2 || (hh >>> 9) % 100 < 42;
}

/**
 * RGBA-Pixel (N×N) eines Einzel-Erzes ohne Gestein. dens 0/1/2 = arm/normal/reich, v = Zufall je Zelle,
 * big = großer Erz-Block. Platte/Schimmer halb durchsichtig, Brocken deckend.
 */
export function singlePixels(ore: string, dens: number, v: number, big: boolean, N = 16): Uint8ClampedArray | null {
  const pal = ORE_PAL[ore];
  if (!pal) return null;
  const [HI, MD, LO, DK] = [hx(pal[0]), hx(pal[1]), hx(pal[2]), hx(pal[3])];
  const form = pal[4];
  const px = new Uint8ClampedArray(N * N * 4);
  const lo = SINGLE_MARGIN, hi = N - 1 - SINGLE_MARGIN;
  const ok = (x: number, y: number) => x >= lo && y >= lo && x <= hi && y <= hi;
  const solid = new Uint8Array(N * N);
  const set = (x: number, y: number, c: [number, number, number], a = 255) => {
    x = Math.round(x); y = Math.round(y);
    if (!ok(x, y)) return;
    const o = (y * N + x) * 4;
    if (a < 255 && solid[y * N + x]) return; // Schimmer nie über einen Brocken
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
    if (a === 255) solid[y * N + x] = 1;
  };
  const H = (N - 1) / 2;
  const cx = H + (h2(v, 1) - 0.5) * (big ? 1.5 : 3), cy = H + (h2(v, 2) - 0.5) * (big ? 1.5 : 3);

  // Brocken-Plätze
  const spots: [number, number, number][] = [];
  if (big) {
    // dicht gepackter Haufen wie die alten Erz-Kacheln: großer Mittel-Brocken + Ring
    const n = [4, 5, 6][dens] + (h2(v, 3) > 0.5 ? 1 : 0);
    spots.push([cx, cy, dens === 0 ? 3 : 4]);
    const a0 = h2(v, 4) * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * Math.PI * 2 + (h2(v, k + 10) - 0.5) * 0.6;
      const r = 3 + h2(v, k + 20) * 1.4;
      spots.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, h2(v, k + 30) > 0.45 ? 3 : 2]);
    }
  } else {
    const ang = h2(v, 5) * Math.PI;
    const count = [3, 3, 4][dens] + (h2(v, 6) > 0.6 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const s = (k - (count - 1) / 2) * 2.8;
      const x = cx + Math.cos(ang) * s + (h2(v, k + 40) - 0.5) * 2;
      const y = cy + Math.sin(ang) * s + (h2(v, k + 50) - 0.5) * 2;
      spots.push([Math.max(4, Math.min(N - 5, x)), Math.max(4, Math.min(N - 5, y)), [2, 2, 3][dens] + (h2(v, k + 60) > 0.7 ? 1 : 0)]);
    }
  }
  for (const s of spots) { s[0] = Math.max(4, Math.min(N - 5, s[0])); s[1] = Math.max(4, Math.min(N - 5, s[1])); }

  // Brocken zeichnen (Form wie im Grafik-Generator: rund, Kristall, Edelstein …)
  const blob = (x: number, y: number, rx: number, ry: number, glint: boolean) => {
    const pts: [number, number][] = [];
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if ((i / Math.max(rx, 0.5)) ** 2 + (j / Math.max(ry, 0.5)) ** 2 <= 1.05) pts.push([i, j]);
    const has = (i: number, j: number) => pts.some(p => p[0] === i && p[1] === j);
    for (const [i, j] of pts) {
      const k = (i / Math.max(rx, 0.5) + j / Math.max(ry, 0.5)) / 2;
      set(x + i, y + j, k < -0.35 ? HI : k > 0.3 ? LO : MD);
    }
    for (const [i, j] of pts) for (const [a, b] of [[i + 1, j], [i, j + 1]]) if (!has(a, b)) set(x + a, y + b, DK);
    if (glint) set(x - Math.round(rx * 0.5), y - Math.round(ry * 0.5), WHITE);
  };
  const nugget = (fx: number, fy: number, s: number, k: number) => {
    const x = Math.round(fx), y = Math.round(fy);
    if (form === 'prism') {
      const h = s + 1, tilt = Math.floor(h2(v, k + 70) * 3) - 1;
      for (let q = 0; q < h; q++) {
        const xx = x + Math.trunc((tilt * q) / 3);
        set(xx, y - q + 1, q >= h - 1 ? HI : MD);
        set(xx + 1, y - q + 1, q < h - 1 ? LO : HI);
        set(xx + 2, y - q + 1, DK);
      }
      set(x, y + 2, DK); set(x + 1, y + 2, DK);
    } else if (form === 'spark') {
      set(x, y, s >= 3 ? WHITE : HI);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + dx, y + dy, MD);
      if (s >= 3) for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) set(x + dx, y + dy, LO);
    } else if (s <= 1) {
      set(x, y, MD); set(x + 1, y, LO); set(x, y + 1, LO); set(x + 1, y + 1, DK);
    } else {
      const rx = s * 0.55 + h2(v, k + 80) * 0.3, ry = s * 0.45 + h2(v, k + 90) * 0.3;
      blob(x, y, rx, ry, s >= 3 && (form === 'gem' || form === 'sun' || ore === 'gold' || form === 'pebble'));
      if (form === 'void') set(x, y, DK);
      if (form === 'sun' && s >= 3) set(x, y, WHITE);
      if (ore === 'copper' && h2(v, k + 100) < 0.6) set(x + 1, y - 1, [0x5a, 0xd0, 0xa0]);
      if (ore === 'iron' && h2(v, k + 110) < 0.6) set(x - 1, y + 1, [0xb0, 0x50, 0x2a]);
      if (ore === 'coal' && s >= 3) set(x - 1, y - 1, [0xa8, 0xa4, 0xbc]);
    }
  };
  // großen Brocken zuerst (Ring darüber), damit der Haufen von innen nach außen gestapelt wirkt
  spots.forEach(([x, y, s], k) => nugget(x, y, s, k));

  // weicher Schimmer im Gestein um das Erz (halb durchsichtig, kein Rand, nie bis zur Kante)
  const glow = big ? 2 : 1;
  for (let y = lo; y <= hi; y++) for (let x = lo; x <= hi; x++) {
    if (solid[y * N + x]) continue;
    let d = 9;
    for (let dy = -glow; dy <= glow; dy++) for (let dx = -glow; dx <= glow; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N && solid[yy * N + xx]) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
    }
    if (d > glow) continue;
    const edge = Math.min(x - lo, y - lo, hi - x, hi - y);
    const fade = Math.min(1, (edge + 1) / 2);
    const a = (d === 1 ? (big ? 120 : 80) : 55) * fade;
    if (a > 8) set(x, y, d === 1 && big ? LO : MD, Math.round(a));
  }
  return px;
}

/**
 * Runde 51b: zarte Fassung (Erz außerhalb der Adern bei viel Erz): `grains` 0–2 kleine Körner aus 1–3 Pixeln an einer
 * unregelmäßigen Stelle (nie mittig, Abstand zum Rand) und ein paar halb durchsichtige Schimmer-Pixel daneben.
 * Kein Weiß, kein Glanzpunkt.
 */
export function faintPixels(ore: string, grains: number, v: number, N = 16): Uint8ClampedArray | null {
  const pal = ORE_PAL[ore];
  if (!pal) return null;
  const [HI, MD, LO, DK] = [hx(pal[0]), hx(pal[1]), hx(pal[2]), hx(pal[3])];
  const px = new Uint8ClampedArray(N * N * 4);
  const lo = SINGLE_MARGIN + 1, hi = N - 2 - SINGLE_MARGIN;
  const set = (x: number, y: number, c: [number, number, number], a = 255) => {
    if (x < lo || y < lo || x > hi || y > hi) return;
    const o = (y * N + x) * 4;
    if (px[o + 3] === 255) return;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
  };
  // Stelle: auf einem Ring um die Mitte (Abstand 3–5 px), Winkel je Block
  const H = (N - 1) / 2;
  const ang = h2(v, 1) * Math.PI * 2, rad = 3 + h2(v, 2) * 2.2;
  let cx = Math.round(H + Math.cos(ang) * rad), cy = Math.round(H + Math.sin(ang) * rad);
  for (let g = 0; g < grains; g++) {
    const big = h2(v, g + 5) > 0.5;
    set(cx, cy, big ? MD : LO);
    if (big) { set(cx + 1, cy, LO); set(cx, cy + 1, DK); set(cx + 1, cy + 1, DK); }
    else set(cx + 1, cy, DK);
    if (h2(v, g + 9) > 0.35) set(cx - (h2(v, g + 11) > 0.5 ? 1 : 0), cy - 1, HI, 210);
    // zweites Korn ein Stück weiter, schräg
    cx += Math.round((h2(v, g + 20) - 0.5) * 6) || 3; cy += Math.round((h2(v, g + 21) - 0.5) * 5) || -2;
    cx = Math.max(lo, Math.min(hi - 1, cx)); cy = Math.max(lo, Math.min(hi - 1, cy));
    // nie in die Mitte rutschen: dann vom Rand-Ring aus auf die andere Seite
    if (Math.abs(cx + 0.5 - H) < 3 && Math.abs(cy - 0.5 - H) < 3) { cx = Math.round(H + Math.cos(ang + 2) * 4.5); cy = Math.round(H + Math.sin(ang + 2) * 4.5); }
  }
  // Schimmer: 3–5 einzelne Pixel, sehr zart, verstreut um die Stelle
  const n = 3 + Math.floor(h2(v, 30) * 3);
  for (let k = 0; k < n; k++) {
    const x = Math.round(H + Math.cos(ang + (h2(v, k + 40) - 0.5) * 2.2) * (2 + h2(v, k + 50) * 4.5));
    const y = Math.round(H + Math.sin(ang + (h2(v, k + 40) - 0.5) * 2.2) * (2 + h2(v, k + 50) * 4.5));
    set(x, y, k % 2 ? MD : LO, 60 + Math.round(h2(v, k + 60) * 50));
  }
  return px;
}
