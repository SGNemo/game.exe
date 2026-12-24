// Schlanke Fassung: Steindecken im Feld (nur Optik). Das Gestein ist EIN Bild über die ganze Schicht (deckenart.ts), einmal je Feld gemalt;
// gezeigt wird je lebendem Block sein Ausschnitt, mit dunklem Rand zu abgebauten Nachbarn. Risse vom Graben kommen obenauf.
import { DECKE_NAME, schwaeche } from '../data/schlank';
import { BLOCK } from './field';
import { drawCrack } from './blockcrack';
import { DECKEN_PAL, deckenPixel } from './deckenart';
import { outlined } from './label';
import type { Game } from './game';

let bild: HTMLCanvasElement | null = null, key = '';
function deckenBild(k: string, tag: Parameters<typeof deckenPixel>[0], w: number, h: number, seed: number): HTMLCanvasElement {
  if (bild && key === k) return bild;
  bild ??= document.createElement('canvas'); // eine Leinwand, wird wiederverwendet
  bild.width = w; bild.height = h; key = k;
  const c = bild.getContext('2d')!, im = c.createImageData(w, h), px = deckenPixel(tag, w, h, seed);
  const rgb = DECKEN_PAL[tag].map(v => parseInt(v.slice(1), 16));
  for (let i = 0; i < px.length; i++) { const v = rgb[px[i]]; im.data[i * 4] = v >> 16; im.data[i * 4 + 1] = v >> 8 & 255; im.data[i * 4 + 2] = v & 255; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
  return bild;
}

export function renderDecken(ctx: CanvasRenderingContext2D, g: Game) {
  const f = g.field, bank = g.s.run.bank;
  let y0 = -1, y1 = -1, k = -1;
  for (let y = 0; y < f.rows; y++) {
    const n = f.deckeReihe(y);
    if (n >= 0) { if (y0 < 0) y0 = y; y1 = y; k = n; }
  }
  if (y0 < 0) return;
  const tag = schwaeche(bank?.seed ?? 0, k), pal = DECKEN_PAL[tag], B = BLOCK;
  const w = f.cols * B, h = (y1 - y0 + 1) * B, saat = Math.floor(f.seed * 7919 + k * 97) | 0;
  const img = deckenBild(`${saat}|${tag}|${w}|${h}`, tag, w, h, saat);
  const lebt = (x: number, y: number) => { const i = x >= 0 && x < f.cols && y >= y0 && y <= y1 ? f.at(x, y) : -1; return i >= 0 && f.isAlive(i) && f.decke(i) >= 0; };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  let lauf = 0, best = 0, mitte = 0; // längstes stehendes Stück: dort sitzt die Tafel mit dem Namen
  for (let y = y0; y <= y1; y++) for (let x = 0; x < f.cols; x++) {
    const i = f.at(x, y);
    if (!lebt(x, y)) { if (y === y0) lauf = 0; continue; }
    const [cx, cy] = f.center(i), px = cx - B / 2, py = cy - B / 2;
    const sichtbar = g.onScreen(cx, cy);
    if (y === y0) { lauf = !g.fogAt(cx, cy) ? lauf + 1 : 0; if (lauf > best) { best = lauf; mitte = px + B - lauf * B / 2; } }
    if (!sichtbar) continue;
    ctx.globalAlpha = 1 - Math.min(0.45, Math.max(0, f.flash[i] || 0) * 0.45); // Treffer-Licht darunter bleibt spürbar
    ctx.drawImage(img, x * B, (y - y0) * B, B, B, px, py, B, B);
    ctx.globalAlpha = 1;
    // Rand zu abgebauten Nachbarn innerhalb der Schicht
    ctx.fillStyle = pal[0];
    if (x > 0 && !lebt(x - 1, y)) { ctx.fillRect(px, py, 1, B); ctx.fillStyle = pal[5]; ctx.fillRect(px + 1, py + 2, 1, B - 5); ctx.fillStyle = pal[0]; }
    if (x < f.cols - 1 && !lebt(x + 1, y)) { ctx.fillRect(px + B - 1, py, 1, B); ctx.fillStyle = pal[1]; ctx.fillRect(px + B - 2, py + 2, 1, B - 3); ctx.fillStyle = pal[0]; }
    if (y > y0 && !lebt(x, y - 1)) { ctx.fillRect(px, py, B, 1); ctx.fillStyle = pal[6]; ctx.fillRect(px + 1, py + 1, B - 2, 1); ctx.fillStyle = pal[0]; }
    if (y < y1 && !lebt(x, y + 1)) ctx.fillRect(px, py + B - 1, B, 1);
    const teil = f.hp[i] / f.maxHp[i];
    if (teil < 0.85) drawCrack(ctx, (i * 2654435761) >>> 0, Math.min(3, Math.floor((0.85 - teil) / 0.85 * 4)), cx, cy);
  }
  if (best >= 6) {
    const cy = f.center(f.at(0, y0))[1] - B / 2 + 10, name = DECKE_NAME[tag];
    ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center';
    const tb = Math.ceil(ctx.measureText(name).width / 2) + 6;
    // dem goldenen Riss Platz machen
    const z = g.klopf.zelle;
    if (z >= 0 && f.decke(z) >= 0) {
      const zx = f.center(z)[0], frei = best * B / 2 - tb;
      if (Math.abs(zx - mitte) < tb + 14) mitte += Math.max(-frei, Math.min(frei, zx + (zx > mitte ? -1 : 1) * (tb + 14) - mitte));
    }
    if (tb * 2 < best * B && g.zoom >= 3) { // eingelassene Steintafel
      const x0 = Math.round(mitte) - tb, y = Math.round(cy) - 7;
      ctx.fillStyle = '#120c1c'; ctx.fillRect(x0 + 1, y, tb * 2 - 2, 14); ctx.fillRect(x0, y + 1, tb * 2, 12);
      ctx.fillStyle = pal[2]; ctx.fillRect(x0 + 1, y + 1, tb * 2 - 2, 12);
      ctx.fillStyle = pal[5]; ctx.fillRect(x0 + 1, y + 1, tb * 2 - 2, 1); ctx.fillRect(x0 + 1, y + 1, 1, 11);
      ctx.fillStyle = pal[1]; ctx.fillRect(x0 + 3, y + 3, tb * 2 - 6, 8);
      ctx.fillStyle = pal[0]; ctx.fillRect(x0 + 1, y + 12, tb * 2 - 2, 1); ctx.fillRect(x0 + tb * 2 - 2, y + 2, 1, 11);
    }
    ctx.fillStyle = pal[tag === 'wucht' ? 6 : 9];
    outlined(ctx, name, mitte, cy + 3, 1.2, g.zoom >= 3 ? 1.15 : 3);
  }
  ctx.restore();
}
