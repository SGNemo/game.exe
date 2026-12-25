// Schlanke Fassung (nur Optik): gemalter Schnitt durch den ganzen Berg für die Fenster „Kernbruch“ und „Unsere Reise“.
// Oben das Dorf, darunter die sieben Steindecken mit dem Schacht, ganz unten die Höhle des Ur-Krümels. Man sieht auf einen
// Blick, wie weit man ist. Dazu das Bild je Traum für die Traumwahl. Alles einmal gemalt, Zufall fest aus der Lage.
import { drawSprite, hasAnim } from '../assets';
import { DECKEN, deckenDurch, deckenLage, schwaechen, bankOf, urPose, type Tag } from '../data/schlank';
import { kernDepth } from '../data/progress';
import { TRAUM_LICHT } from '../data/traumlicht';
import { DECKEN_PAL, deckenPixel } from '../world/deckenart';
import type { GameState } from '../state';

type RGB = [number, number, number];
const hex = (c: string): RGB => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as RGB;
const h2 = (a: number, b: number, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Gestein je Abschnitt (dunkel, hell): Erde, Schiefer, Moos, Kristall, Glut, Eis, Obsidian, Kern. */
export const SCHICHTEN: [string, string][] = [
  ['#24141c', '#9a6a4c'], ['#1a1730', '#6f6d98'], ['#10211f', '#5c8a68'], ['#211238', '#8a5cb8'],
  ['#2a0f16', '#b05c40'], ['#0f1c38', '#6c9ac8'], ['#190f2c', '#6a4c9a'], ['#2a1020', '#b0647c'],
];
/** Rein: Höhe im Bild zu einer Tiefe. Die Decken liegen gleich weit auseinander, damit jede zu sehen ist. */
export function schnittY(tiefe: number, lage: readonly number[], kern: number, boden: number, hoehle: number): number {
  const p = [0, ...lage, kern], n = p.length - 1;
  for (let i = 0; i < n; i++) if (tiefe < p[i + 1]) return boden + (hoehle - boden) * (i + Math.max(0, (tiefe - p[i]) / Math.max(1, p[i + 1] - p[i]))) / n;
  return hoehle;
}
const leinwand = (w: number, h: number, zoom = 2) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.style.width = `${w * zoom}px`; c.style.height = `${h * zoom}px`; c.style.imageRendering = 'pixelated';
  return c;
};
interface Licht { x: number; y: number; r: number; c: RGB; s: number }
/** Licht an einer Stelle in fünf Stufen, die Übergänge gerastert statt weich. */
function licht(ls: Licht[], x: number, y: number): RGB {
  const o: RGB = [0, 0, 0], b = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  for (const l of ls) {
    const u = x - l.x, w = y - l.y;
    if (u * u + w * w >= l.r * l.r) continue;
    const d = Math.sqrt(u * u + w * w) / l.r;
    const v = Math.floor((1 - d) * (1 - d) * 5 * l.s + b) / 5;
    if (v > 0) for (let i = 0; i < 3; i++) o[i] += v * l.c[i] / 255;
  }
  return o;
}
/** Fels-Muster hängen nur an Sorte, Größe und Saat: beim zweiten Öffnen sind sie schon da (wenige KB je Muster). */
const FEST = new Map<string, Uint8Array>();
const fest = (tag: Tag, w: number, h: number, sd: number) => {
  const k = `${tag},${w},${h},${sd}`;
  let v = FEST.get(k);
  if (!v) { if (FEST.size > 48) FEST.clear(); FEST.set(k, v = deckenPixel(tag, w, h, sd)); }
  return v;
};
const WARM: RGB = [255, 168, 92];

export interface SchnittOpt { w?: number; h?: number; tiefe: number; pose: string; reise?: boolean }
export function bergschnitt(s: GameState, o: SchnittOpt): HTMLCanvasElement {
  const W = o.w ?? 150, H = o.h ?? 250, boden = 48, hoehle = H - 58, mx = W >> 1, cv = leinwand(W, H), x = cv.getContext('2d')!;
  const lage = deckenLage(), kern = kernDepth(s), b = bankOf(s), n = lage.length;
  const yVon = (t: number) => Math.round(schnittY(t, lage, kern, boden + 4, hoehle)), tief = yVon(o.tiefe), da = o.tiefe >= kern;
  const durch = deckenDurch(o.tiefe), tags: Tag[] = DECKEN.map((_, k) => schwaechen(b, k)[0]);
  const DICK = 7, decke = lage.map(yVon), grenze = (px: number, k: number) => Math.round(Math.sin(px * 0.21 + k * 2) * 1.2 + (h2(px >> 1, k, 4) - 0.5) * 1.6);
  // Seitenstollen: je Abschnitt einer, abwechselnd links und rechts, mit einem kleinen Fund
  const mitte = (i: number) => ((i ? decke[i - 1] + DICK : boden + 5) + (i < n ? decke[i] : hoehle - 3)) / 2;
  const gang = SCHICHTEN.map((_, i) => ({ i, y: Math.round(mitte(i)) + 1, dir: i % 2 ? 1 : -1, len: 26 + Math.floor(h2(i, 3) * 20) })).filter(g => g.y + 4 < tief);
  const schacht = (px: number, y: number) => Math.abs(px - mx + 0.5) < 8 + (h2(y >> 1, px < mx ? 1 : 2) > 0.6 ? 1 : 0);
  const imGang = (px: number, y: number) => gang.some(g => {
    const u = (px - mx) * g.dir;
    return u > 6 && u < g.len && y < g.y + 5 + (h2(px >> 1, g.i, 8) > 0.75 ? 1 : 0) && y > g.y - 5 + Math.round(Math.max(0, u - g.len + 9) * 0.7) + (h2(px >> 1, g.i, 7) > 0.6 ? 1 : 0);
  });
  const imKern = (px: number, y: number) => ((px - mx) / (W * 0.4 + (h2(y >> 1, 5) - 0.5) * 3)) ** 2 + ((y - H + 8) / (46 + (h2(px >> 1, 6) - 0.5) * 3)) ** 2 < 1 && y < H - 6 + (h2(px >> 1, 9) > 0.6 ? 1 : 0);
  const hell = da || o.reise, ls: Licht[] = [{ x: mx, y: H - 24, r: 74, c: [255, 180, 110], s: hell ? 1.15 : 0.5 }];
  for (const g of gang) ls.push({ x: mx + g.dir * (g.len - 9), y: g.y, r: 34, c: g.i === 5 ? [130, 200, 255] : g.i === 2 ? [150, 230, 150] : g.i === 3 || g.i === 6 ? [200, 140, 255] : WARM, s: 0.8 }, { x: mx - g.dir * 7, y: g.y - 2, r: 24, c: WARM, s: 0.75 });
  if (!da) ls.push({ x: mx, y: tief - 6, r: 34, c: WARM, s: 1 });
  ls.push({ x: mx, y: boden, r: 40, c: WARM, s: 0.8 });
  // Gestein: ein Bild aus kantigen Brocken, je Abschnitt eigene Farbleiter; Decken im selben Muster wie in der Mine
  const fels = fest('wucht', W, H, 58), stufen = SCHICHTEN.map(([a, z]) => { const p = hex(a), q = hex(z); return Array.from({ length: 7 }, (_, i) => p.map((v, k) => v + (q[k] - v) * (i / 6)) as RGB); });
  const dPix = tags.map((t, k) => fest(t, W, DICK + 4, 90 + k)), dPal = Object.fromEntries(Object.entries(DECKEN_PAL).map(([k, v]) => [k, v.map(hex)])) as Record<Tag, RGB[]>;
  const im = x.createImageData(W, H), d = im.data;
  // Höhle, Gang, Schacht und Deckenränder einmal ausrechnen (mit Rand), statt fünfmal je Pixel
  const MW = W + 2, maske = new Uint8Array(MW * (H + 2)), an = (px: number, y: number) => maske[(y + 1) * MW + px + 1], K = 1, G = 2, S = 4;
  for (let y = boden; y <= H; y++) for (let px = -1; px <= W; px++) maske[(y + 1) * MW + px + 1] = (imKern(px, y) ? K : 0) | (imGang(px, y) ? G : 0) | (schacht(px, y) ? S : 0);
  const rand = decke.map((_, k) => Int8Array.from({ length: W }, (_, px) => grenze(px, k)));
  for (let y = 0; y < H; y++) for (let px = 0; px < W; px++) {
    let c: RGB, l = licht(ls, px, y), grund = 0.62;
    if (y < boden + (h2(px >> 1, 2) > 0.5 ? 1 : 0)) {
      // Nachthimmel in Stufen, Sterne, zwei Bergketten
      const u = Math.floor((y / boden) * 5 + (BAYER[(y & 3) * 4 + (px & 3)] + 0.5) / 16);
      c = ([[16, 12, 34], [22, 16, 46], [32, 22, 60], [46, 30, 74], [62, 38, 84], [74, 44, 88]] as RGB[])[Math.min(5, u)];
      if (h2(px, y, 1) > 0.987 && y < 26) c = h2(px, y, 2) > 0.6 ? [226, 214, 255] : [126, 112, 176];
      const b1 = 24 + Math.abs(((px + 13) % 46) - 23) * 0.75 + (h2(px >> 1, 1) - 0.5) * 2, b2 = 34 + Math.sin(px * 0.09) * 4 + Math.sin(px * 0.23 + 1) * 2;
      if (y > b1) c = y < b1 + 4 && h2(px, 3) > 0.25 ? [104, 92, 148] : (px + 13) % 46 < 23 ? [52, 40, 84] : [40, 31, 70];
      if (y > b2) c = y < b2 + 1 ? [48, 40, 76] : [28, 22, 50];
      grund = 1; l = [l[0] * 0.35, l[1] * 0.35, l[2] * 0.35];
    } else if (y < boden + 3) { c = y < boden + 2 ? [96, 142, 84] : [52, 88, 62]; grund = 0.8; }
    else {
      let i = 0; while (i < n && y >= decke[i] + DICK + rand[i][px]) i++;
      const lv = fels[y * W + px], k = decke.findIndex((dy, q) => y >= dy + rand[q][px] && y < dy + DICK + rand[q][px]), da0 = an(px, y);
      c = stufen[i][Math.min(6, lv)];
      const offen = ((da0 & S) && y < tief) || (da0 & G), kernHier = da0 & K;
      if (kernHier) { c = stufen[7][Math.min(6, lv)].map(v => v * 0.62) as RGB; if (y > H - 12) c = [98, 58, 46]; }
      else if (offen) {
        c = stufen[i][Math.max(0, lv - 1)].map(v => v * 0.5) as RGB; grund = 0.75;
        // Holzstützen und Leiter im Schacht
        if (da0 & S) {
          const u = Math.abs(px - mx + 0.5);
          if (u > 6 && u < 7.6) c = px < mx ? [128, 84, 52] : [98, 62, 42];
          else if (u < 3 && (u > 2 || y % 4 === 0)) c = y % 4 === 0 ? [150, 102, 62] : [112, 74, 48];
          else if (y % 22 < 2 && u < 7) c = y % 22 ? [84, 54, 38] : [140, 94, 58];
        }
      } else {
        // dunkler Rand zur offenen Höhle, darüber eine helle Kante
        const auf = (a: number, z: number) => { const m = an(px + a, y + z); return (m & (K | G)) || ((m & S) && y + z < tief); };
        if (k >= 0) {
          const v = dPix[k][Math.max(0, y - decke[k] - rand[k][px]) * W + px], oben = y === decke[k] + rand[k][px], unten = y === decke[k] + DICK - 1 + rand[k][px];
          c = unten ? [14, 9, 22] : dPal[tags[k]][oben ? 6 : Math.max(1, v)]; grund = k < durch ? 0.75 : 0.95;
        }
        if (auf(1, 0) || auf(-1, 0) || auf(0, 1) || auf(0, -1)) { c = [15, 9, 24]; grund = 1; }
        else if (y > tief && !da && y < hoehle - 4) grund *= 0.8;
      }
    }
    const q = (y * W + px) * 4;
    for (let i = 0; i < 3; i++) d[q + i] = Math.min(255, c[i] * (grund + l[i] * 0.95));
    d[q + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  x.imageSmoothingEnabled = false;
  // Dorf: Baum, Häuser, Förderturm
  const env = (sheet: string, a: string, px: number, h: number) => { if (hasAnim(sheet, a)) drawSprite(x, sheet, a, 0, px, boden + 2 - h / 2); };
  env('env', 'tree', 9, 32); env('env', 'house_a', 32, 32); env('env', 'tree_round', W - 10, 32); env('env', 'house_b', W - 32, 32);
  turm(x, mx, boden);
  // Funde in den Seitenstollen
  const erz = ['coal', 'copper', 'iron', 'crystal', 'gold'];
  for (const g of gang) {
    const gx = mx + g.dir * (g.len - 8);
    if (g.i === 3 || g.i === 5 || g.i === 6) kristall(x, gx, g.y + 4, g.i === 5 ? ['#16324e', '#4a94c0', '#a8e4f0'] : ['#2e1656', '#8a5cd0', '#d8b8ff']);
    else if (g.i === 2) pilz(x, gx, g.y + 4);
    else for (let q = 0; q < 2; q++) drawSprite(x, 'ore', erz[(g.i + q) % 5], 0, gx - q * g.dir * 7, g.y + 1);
    if (g.i % 2 === 0 && hasAnim('krumel', 'idle')) drawSprite(x, 'krumel', g.i % 4 ? 'walk' : 'idle', 0, mx + g.dir * 14, g.y - 3, { flip: g.dir < 0 });
    fackel(x, mx - g.dir * 8, g.y - 2);
  }
  // Der Ur-Krümel in seiner Höhle, Decken mit Loch hinter uns, wir selbst im Förderkorb
  if (hasAnim('urkruemel', o.pose)) drawSprite(x, 'urkruemel', o.pose, 0, mx, H - 7 - 28);
  for (const [px, f] of [[mx - W * 0.33, ['#2e1656', '#8a5cd0', '#d8b8ff']], [mx + W * 0.33, ['#16324e', '#4a94c0', '#a8e4f0']]] as [number, string[]][]) kristall(x, Math.round(px), H - 8, f);
  if (!da && !o.reise) {
    const ky = Math.max(boden + 16, tief - 1);
    x.fillStyle = '#120c1c'; x.fillRect(mx - 8, ky, 16, 2); x.fillStyle = '#c08a50'; x.fillRect(mx - 7, ky, 14, 1);
    x.fillStyle = '#8a7f9c'; for (let y = boden; y < ky - 11; y += 2) x.fillRect(mx, y, 1, 1);
    drawSprite(x, 'krumel', 'idle', 0, mx, ky - 7);
  }
  return cv;
}
function turm(x: CanvasRenderingContext2D, cx: number, y: number) {
  const holz = '#a06c40', dunkel = '#120c1c', l = (x0: number, y0: number, x1: number, y1: number, c: string, w = 2) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x.fillStyle = c;
    for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, 1);
  };
  for (const [o, c, w] of [[1, dunkel, 4], [0, holz, 2]] as [number, string, number][]) {
    l(cx - 13 - o, y + 1, cx - 6 - o, y - 25, c, w); l(cx + 11 - o, y + 1, cx + 4 - o, y - 25, c, w);
    x.fillStyle = c; x.fillRect(cx - 10 - o, y - 10 - o, 20 + 2 * o, 2 + 2 * o); x.fillRect(cx - 8 - o, y - 19 - o, 16 + 2 * o, 2 + 2 * o);
  }
  x.fillStyle = dunkel; x.fillRect(cx - 11, y - 29, 22, 5); x.fillRect(cx - 7, y - 32, 14, 4);
  x.fillStyle = '#8c3450'; x.fillRect(cx - 10, y - 28, 20, 3); x.fillRect(cx - 6, y - 31, 12, 3); x.fillStyle = '#c05c70'; x.fillRect(cx - 10, y - 28, 20, 1); x.fillRect(cx - 6, y - 31, 12, 1);
  x.fillStyle = dunkel; x.fillRect(cx - 5, y - 9, 10, 7); x.fillStyle = '#e8c878'; x.fillRect(cx - 4, y - 8, 8, 5); x.fillStyle = '#8a5a34'; x.fillRect(cx - 1, y - 7, 2, 3);
}
function fackel(x: CanvasRenderingContext2D, cx: number, y: number) {
  for (const [c, a, b, w, h] of [['#120c1c', -1, 0, 4, 6], ['#7a4e30', 0, 1, 2, 4], ['#e8743c', -1, -4, 4, 4], ['#ffc860', 0, -4, 2, 3], ['#fff0b8', 0, -2, 1, 1]] as [string, number, number, number, number][]) { x.fillStyle = c; x.fillRect(cx - 1 + a, y + b, w, h); }
}
function kristall(x: CanvasRenderingContext2D, cx: number, y: number, [d, m, h]: string[]) {
  for (const [dx, w, hh] of [[-5, 3, 5], [3, 3, 6], [-2, 5, 10]]) {
    x.fillStyle = '#120c1c'; x.fillRect(cx + dx - 1, y - hh, w + 2, hh + 1); x.fillRect(cx + dx, y - hh - 2, w, 2);
    x.fillStyle = m; x.fillRect(cx + dx, y - hh, w, hh); x.fillRect(cx + dx + 1, y - hh - 1, w - 2, 1);
    x.fillStyle = h; x.fillRect(cx + dx, y - hh, 1, hh - 1); x.fillStyle = d; x.fillRect(cx + dx + w - 1, y - hh + 1, 1, hh - 1);
  }
}
function pilz(x: CanvasRenderingContext2D, cx: number, y: number) {
  for (const [dx, h] of [[-4, 4], [2, 7]]) {
    x.fillStyle = '#120c1c'; x.fillRect(cx + dx - 3, y - h - 3, 8, 5); x.fillRect(cx + dx - 1, y - h, 4, h + 1);
    x.fillStyle = '#d8e8c0'; x.fillRect(cx + dx, y - h + 1, 2, h); x.fillStyle = '#4aa878'; x.fillRect(cx + dx - 2, y - h - 2, 6, 3); x.fillStyle = '#a8f0c0'; x.fillRect(cx + dx - 1, y - h - 2, 2, 1);
  }
}

/** Kleines Bild der Mine, wie sie in diesem Traum aussieht: Farbe, Boden- und Decken-Dinge wie später im Spiel. */
export function traumBild(id: string, w = 230, h = 62): HTMLCanvasElement {
  const cv = leinwand(w, h), x = cv.getContext('2d')!, L = TRAUM_LICHT[id], f = L.farbe.split(',').map(Number) as RGB, sch = L.schein.split(',').map(Number) as RGB, sd = id.length * 7 + id.charCodeAt(0);
  const fels = fest('wucht', w, h, sd), dunkel = f.map((v, i) => 10 + v * 0.1 + [4, 0, 12][i]) as RGB, hellF = f.map((v, i) => v * 0.6 + [58, 44, 66][i]) as RGB;
  const oben = (px: number) => 9 + Math.round(Math.sin(px * 0.06 + sd) * 2.5 + Math.sin(px * 0.17) * 1.5 + (h2(px >> 1, sd) - 0.5) * 2), unten = (px: number) => h - 14 + Math.round(Math.sin(px * 0.045 + sd * 2) * 1.6 + (h2(px >> 1, sd, 2) - 0.5));
  const ls: Licht[] = [{ x: w / 2, y: h / 2, r: 62, c: sch, s: 1.05 }, { x: w * 0.12, y: h * 0.45, r: 34, c: WARM, s: 0.8 }, { x: w * 0.88, y: h * 0.45, r: 34, c: WARM, s: 0.8 }];
  const im = x.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
    const o = oben(px), u = unten(px), offen = y >= o && y < u, lv = Math.min(6, fels[y * w + px]) / 6, l = licht(ls, px, y);
    let k = offen ? 0.42 : 0.95, t = lv;
    if (y === u) t = 1.15;
    const rand = y === o - 1 || (y === u + 2 && h2(px, 4) > 0.5);
    const q = (y * w + px) * 4;
    for (let i = 0; i < 3; i++) d[q + i] = rand ? [14, 9, 22][i] : Math.min(255, (dunkel[i] + (hellF[i] - dunkel[i]) * t) * (k + l[i] * (offen ? 0.75 : 0.85)));
    d[q + 3] = 255;
  }
  x.putImageData(im, 0, 0); x.imageSmoothingEnabled = false;
  const m = w >> 1;
  for (let px = 17, k = 0; px < w - 10; px += 21, k++) {
    if (Math.abs(px - m) > 25 && h2(k, sd, 5) > 0.22) drawSprite(x, 'traumdeko', id + '_boden', 0, px, unten(px) - 7);
    if (Math.abs(px - m) > 21 && h2(k, sd, 6) > 0.3) drawSprite(x, 'traumdeko', id + '_decke', 0, px + 8, oben(px + 8) + 7);
  }
  fackel(x, Math.round(w * 0.12), h >> 1); fackel(x, Math.round(w * 0.88), h >> 1);
  if (hasAnim('krumel', 'mine')) { drawSprite(x, 'krumel', 'idle', 0, Math.round(w * 0.3), unten(Math.round(w * 0.3)) - 7); }
  // große Traumblase mit dem Motiv, zwei kleine steigen vom Krümel auf
  blase(x, m, (h >> 1) - (h < 60 ? 5 : 1), h < 60 ? 18 : 21, L.schein); blase(x, Math.round(m - w * 0.14), h - 25, 4, L.schein); blase(x, Math.round(m - w * 0.165), h - 19, 2, L.schein);
  if (hasAnim('werkzeug', 'traum_' + id)) drawSprite(x, 'werkzeug', 'traum_' + id, 0, m, (h >> 1) - (h < 60 ? 5 : 1));
  return cv;
}
function blase(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, schein: string) {
  for (let y = -r - 1; y <= r + 1; y++) for (let a = -r - 1; a <= r + 1; a++) {
    const q = Math.hypot(a, y);
    if (q > r + 1.2) continue;
    x.fillStyle = q > r ? '#120c1c' : q > r - 1.2 ? (a + y < 0 ? '#d9c8ff' : `rgb(${schein})`) : q > r - 4 && a + y < -r * 0.9 ? '#4a3878' : (BAYER[(y & 3) * 4 + (a & 3)] < 8 + y * 0.5 ? '#2a1d4c' : '#231742');
    x.fillRect(cx + a, cy + y, 1, 1);
  }
}

/** Bild samt Beschriftung: Dorf, wo wir sind, wo er schläft. */
export function schnittSetzen(p: HTMLElement, s: GameState, reise = false, h = 250) {
  for (const el of p.querySelectorAll<HTMLElement>('[data-schnitt]')) {
    // „unten“: schmale Spalte neben dem Kern-Baum, dort nur die letzten Decken und seine Höhle
    const nur = el.dataset.schnitt === 'unten', H = nur ? h : Number(el.dataset.schnitt) || h, kern = kernDepth(s), t = reise ? kern : s.run.maxDepth;
    const pose = reise ? 'wach' : urPose(s, kern), lage = deckenLage(), y = (v: number) => schnittY(v, lage, kern, 52, H - 58) * 2;
    const cv = bergschnitt(s, { w: nur ? 110 : 150, h: H, tiefe: t, pose: hasAnim('urkruemel', pose) ? pose : 'schlaf', reise });
    const schild = (oben: number, text: string, kl = '') => { const e = document.createElement('span'); e.className = 'bsschild ' + kl; e.style.top = `${Math.round(oben)}px`; e.textContent = text; return e; };
    const weg = nur ? H * 2 - 256 : 0;
    if (nur) cv.style.marginTop = `-${weg}px`;
    el.replaceChildren(cv);
    if (!reise && t > 0 && t < kern && (!nur || y(t) > 2 * H - 222)) el.append(schild(Math.max(104, y(t) - 18) - weg, `Ihr ${t} m`, 'wir'));
    el.append(schild(H * 2 - 116 - weg, `${reise ? s.kern.ende?.depth ?? kern : kern} m`, 'er'));
  }
}
