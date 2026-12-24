// Schlanke Fassung: Steindecken im Feld (nur Optik). Das Gestein ist EIN Bild über die ganze Schicht (deckenart.ts), einmal je Feld gemalt;
// gezeigt wird je lebendem Block sein Ausschnitt, mit dunklem Rand zu abgebauten Nachbarn. Risse vom Graben kommen obenauf.
import { DECKE_NAME, schwaeche } from '../data/schlank';
import { BLOCK } from './field';
import { drawCrack } from './blockcrack';
import { DECKEN_PAL, deckenPixelJob } from './deckenart';
import { sfx } from '../sfx';
import { runAll, sliceValue, type Job } from './slicejob';
import { glowPx } from './glow';
import { outlined } from './label';
import type { Game } from './game';

let bild: HTMLCanvasElement | null = null, key = '', job: Job<Uint8Array> | null = null, fertig = false;
// der große Riss einer geschafften Decke, je Block einmal gemalt (vorher rund 16 Rechtecke je Block in jedem Bild)
let rissBild: HTMLCanvasElement | null = null, rissCtx: CanvasRenderingContext2D | null = null, rissDa = new Uint8Array(0);
/** Bild der Schicht. Eine neue Decke entsteht in Häppchen, solange man sie nicht sieht (`eilig` = sofort fertig malen). null = noch nicht fertig. */
function deckenBild(k: string, tag: Parameters<typeof deckenPixelJob>[0], w: number, h: number, seed: number, eilig: () => boolean): HTMLCanvasElement | null {
  if (key !== k) { key = k; fertig = false; job = deckenPixelJob(tag, w, h, seed); rissDa = new Uint8Array(0); }
  if (fertig) return bild;
  const px = eilig() ? runAll(job!) : sliceValue(job!, 2);
  if (!px) return null;
  job = null; fertig = true;
  bild ??= document.createElement('canvas'); // eine Leinwand, wird wiederverwendet
  bild.width = w; bild.height = h;
  const c = bild.getContext('2d')!, im = c.createImageData(w, h), d = new Uint32Array(im.data.buffer);
  const rgb = DECKEN_PAL[tag].map(v => { const n = parseInt(v.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; });
  for (let i = 0; i < px.length; i++) d[i] = rgb[px[i]];
  c.putImageData(im, 0, 0);
  return bild;
}

/** Der Bruch: vom Durchstich läuft ein Riss durch die ganze Schicht, Licht fällt durch die Fugen, unten bröckelt es ab. Nur Optik. */
const BRUCH_TEMPO = 15, LICHT_SEC = 1.6; // Blöcke je Sekunde, so lange glimmt die Fuge nach
let bruch: { t: number; k: number; x: number; f: unknown; fertig: Set<number> } | null = null;
let schrift: { t: number; s: NonNullable<Game['splash']> } | null = null; // kommt erst, wenn man den Riss laufen sah
export function bruchStart(g: Game, k: number, y: number, s: NonNullable<Game['splash']>) {
  schrift = { t: g.time + 1.5, s };
  const f = g.field;
  // Durchstich: die offene Stelle in der untersten Reihe der Decke, die dem Schacht am nächsten ist
  let bx = 0, by = y, d = 1e9;
  for (let r = f.rows - 1; r >= 0; r--) {
    if (f.deckeReihe(r) !== k) continue;
    for (let x = 0; x < f.cols; x++) { const i = f.at(x, r); if (i < 0 || f.isAlive(i)) continue; const [cx, cy] = f.center(i); if (Math.abs(cx) < d) { d = Math.abs(cx); bx = cx; by = cy; } }
    break;
  }
  bruch = { t: g.time, k, x: bx, f, fertig: new Set() };
  const pal = DECKEN_PAL[schwaeche(g.s.run.bank?.seed ?? 0, k)];
  if (!g.wucht.schlag(bx, by, pal[6], 2, ['deckenbruch', 1])) { g.ring(bx, by, '#ffd890', 40); sfx('deckenbruch'); }
  g.blitze.neu('gross', bx, by);
  g.confetti(bx, by, 24);
}
function broesel(g: Game, x: number, y: number, pal: string[], gross: boolean) {
  const R = Math.random;
  for (let n = 0; n < (gross ? 3 : 1); n++) {
    const s = 2 + Math.floor(R() * (gross ? 5 : 2));
    g.push({ k: 'chunk', x: x + (R() - 0.5) * 12, y, vx: (R() - 0.5) * 30, vy: R() * 20, life: 1.3 + R() * 0.5, max: 1.8, color: pal[3 + Math.floor(R() * 3)], size: s, h: Math.max(2, s - 1), rim: pal[0], shine: pal[7] ?? pal[6], grav: 420 });
  }
}

const glut = new Uint8Array(16); // Lage und Höhe der Fuge je 2 Pixel (nur für das Licht beim Bruch)
const rissHoehe = (x: number, reihe: number, saat: number) => { const v = Math.sin(x * 12.9898 + reihe * 78.233 + saat % 997) * 43758.5453; return 3 + Math.floor((v - Math.floor(v)) * 8); };

export function renderDecken(ctx: CanvasRenderingContext2D, g: Game) {
  const f = g.field, bank = g.s.run.bank;
  if (schrift && (g.time >= schrift.t || g.time < schrift.t - 2)) { g.splash = schrift.s; schrift = null; g.wucht.kauf('mine', true); } // jetzt jubeln die Krümel
  let y0 = -1, y1 = -1, k = -1;
  for (let y = 0; y < f.rows; y++) {
    const n = f.deckeReihe(y);
    if (n >= 0) { if (y0 < 0) y0 = y; y1 = y; k = n; }
  }
  if (y0 < 0) return;
  const tag = schwaeche(bank?.seed ?? 0, k), pal = DECKEN_PAL[tag], B = BLOCK;
  const w = f.cols * B, h = (y1 - y0 + 1) * B, saat = Math.floor(f.seed * 7919 + k * 97) | 0;
  const durch = k < (bank?.durch ?? 0); // geschafft: die ganze Schicht bleibt gesprungen
  if (bruch && (bruch.f !== f || g.time - bruch.t > 12 || g.time < bruch.t)) bruch = null;
  const br = bruch && bruch.k === k ? bruch : null, vor = br ? (g.time - br.t) * BRUCH_TEMPO : 1e9;
  const lebt = (x: number, y: number) => { const i = x >= 0 && x < f.cols && y >= y0 && y <= y1 ? f.at(x, y) : -1; return i >= 0 && f.isAlive(i) && f.decke(i) >= 0; };
  const img = deckenBild(`${saat}|${tag}|${w}|${h}`, tag, w, h, saat, () => {
    for (let y = y0; y <= y1; y++) for (let x = 0; x < f.cols; x++) { const [cx, cy] = f.center(f.at(x, y)); if (g.onScreen(cx, cy) && !g.fogAt(cx, cy)) return true; }
    return false;
  });
  if (!img) return;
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
    const teil = f.hp[i] / f.maxHp[i], hh = (i * 2654435761) >>> 0;
    const weg = br ? Math.abs(cx - br.x) / B : 0, gesprungen = durch && weg <= vor;
    const stufe = Math.max(teil < 0.85 ? Math.min(3, Math.floor((0.85 - teil) / 0.85 * 4)) : -1, gesprungen ? 2 + (hh >>> 9 & 1) : -1);
    if (stufe >= 0) drawCrack(ctx, hh, stufe, cx, cy);
    if (gesprungen) { // der große Riss läuft ohne Naht von Block zu Block
      const a0 = rissHoehe(x, y - y0, saat), a1 = rissHoehe(x + 1, y - y0, saat), alt = br ? (vor - weg) / BRUCH_TEMPO : 9;
      const a = alt < LICHT_SEC ? Math.ceil((1 - alt / LICHT_SEC) * 5) / 5 : 0; // warmes Licht läuft mit und verglimmt
      const j = (y - y0) * f.cols + x;
      if (!rissDa.length) { // neue Decke: leere Leinwand (wird wiederverwendet)
        rissDa = new Uint8Array(f.cols * (y1 - y0 + 1));
        rissBild ??= document.createElement('canvas'); rissBild.width = w; rissBild.height = h; rissCtx = rissBild.getContext('2d')!;
      }
      if (!rissDa[j] || a > 0) for (let q = 0; q < B; q += 2) {
        const zack = q === 0 || q === B - 2 ? 0 : ((hh >>> q) & 3) - 1, yy = Math.max(1, Math.min(B - 5, Math.round(a0 + (a1 - a0) * q / B) + zack)), dick = (hh >>> (q + 3)) & 1;
        if (!rissDa[j]) {
          const c = rissCtx!, X = x * B + q, Y = (y - y0) * B + yy;
          c.fillStyle = pal[0]; c.fillRect(X, Y, 2, 3 + dick);
          c.fillStyle = pal[Math.min(6, pal.length - 1)]; c.fillRect(X, Y + 3 + dick, 2, 1);
        }
        glut[q >> 1] = yy; glut[8 + (q >> 1)] = 3 + dick;
      }
      rissDa[j] = 1;
      ctx.drawImage(rissBild!, x * B, (y - y0) * B, B, B, px, py, B, B);
      if (a > 0) {
        ctx.fillStyle = `rgba(240,140,60,${0.8 * a})`; for (let q = 0; q < 8; q++) ctx.fillRect(px + q * 2, py + glut[q], 2, glut[8 + q]);
        ctx.fillStyle = `rgba(255,214,130,${0.95 * a})`; for (let q = 0; q < 8; q++) ctx.fillRect(px + q * 2, py + glut[q] + 1, 2, 1);
      }
      if (a > 0 && br && x % 3 === 0 && !g.fogAt(cx, cy)) glowPx(ctx, cx, cy, 30, 'warm', 0.4 * a);
      if (br && alt < 0.4 && y === y1 && !br.fertig.has(i)) {
        br.fertig.add(i);
        const frei = y + 1 < f.rows && !f.isAlive(f.at(x, y + 1));
        if (!g.fogAt(cx, cy) && (frei || br.fertig.size % 3 === 0)) broesel(g, cx, cy + B / 2, pal, frei);
      }
    }
  }
  if (br) { // durch das Loch fällt warmes Licht nach unten, Staub rieselt hinein
    const alt = g.time - br.t, a = Math.min(1, alt / 0.5) * Math.max(0, 1 - Math.max(0, alt - 3) / 3), oben = f.center(f.at(0, y1))[1] + B / 2;
    if (a > 0.02 && !g.fogAt(br.x, oben - B)) {
      glowPx(ctx, br.x, oben - B / 2, 58, 'warm', 0.45 * a);
      for (let n = 0; n < 14; n++) {
        const u = (alt * (0.22 + (n % 4) * 0.05) + n * 0.37) % 1, X = Math.round(br.x + (((n * 37) % 40) - 20) * (0.4 + u) + Math.sin(alt * 1.5 + n) * 2), Y = Math.round(oben - B / 2 + u * 80);
        ctx.globalAlpha = Math.round(a * Math.min(1, u * 6, (1 - u) * 3) * 4) / 5; ctx.fillStyle = n % 3 ? pal[5] : '#ffd890'; ctx.fillRect(X, Y, n % 5 ? 1 : 2, 1);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (best >= 6 && !durch) {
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
