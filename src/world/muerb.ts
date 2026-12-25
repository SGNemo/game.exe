// Schlanke Fassung: mürbes Gestein sieht man (nur Optik). Je mehr Vorarbeit (`bankOf(s).riss`), desto mehr Blöcke an der offenen Kante
// sind gesprungen, unten brechen Ecken aus, auf dem Boden liegen Steinchen. Nach einer Pause (`rissPause`) steht das Gestein erst noch
// so da wie beim Weggehen; sind alle Fenster zu, läuft das Bröckeln einmal durch.
import { bankOf, SLIM } from '../data/schlank';
import { BLOCK } from './field';
import { drawCrack } from './blockcrack';
import { sfx } from '../sfx';
import type { Game } from './game';

/** Anteil gesprungener Blöcke an der Kante nach Vorarbeit; läuft langsam aus, damit eine Pause auch bei schon mürbem Gestein noch etwas ändert. Unter einer Verdopplung (Spielanfang) bleibt alles wie es ist. */
export const muerbAnteil = (riss: number) => (riss <= 1 ? 0 : 1 - Math.exp(-(riss - 1) / 5));
const misch = (h: number) => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const ecke = (x: number, y: number) => misch(Math.imul(x, 374761393) ^ Math.imul(y, 668265263));
/** Weiches Rauschen in Welt-Zellen, damit die Risse in Nestern stehen und nicht gleichmäßig verstreut. */
export function nest(x: number, y: number): number {
  const u = x / 4, v = y / 3, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
  return (ecke(i, j) * (1 - s) + ecke(i + 1, j) * s) * (1 - t) + (ecke(i, j + 1) * (1 - s) + ecke(i + 1, j + 1) * s) * t;
}
/** Rissstufe eines Blocks (0–3) oder -1. Wächst nur mit der Vorarbeit, springt nie zurück. */
export function muerbStufe(riss: number, x: number, y: number): number {
  const p = muerbAnteil(riss), n = nest(x, y) * 0.7 + ecke(x + 91, y - 37) * 0.3; // meist 0,2 bis 0,8
  const tiefe = p * 0.85 + 0.15 - n;
  return p <= 0 || tiefe <= 0 ? -1 : Math.min(3, Math.floor(tiefe * 7));
}

/** Lange Spalten laufen von der offenen Kante ins Gestein, ohne Naht über die Blockgrenzen. So viele Blöcke tief. */
export const spaltTiefe = (riss: number) => (riss < 1.5 ? 0 : Math.min(4, 1 + Math.floor((riss - 1.5) / 1.6)));
/** Jede wievielte Spalte des Felds springt: mal hier, mal dort, nie zwei direkt nebeneinander. */
export const spaltHier = (x: number, y: number) => { const w = Math.floor((x + 1000) / 3); return (x + 1000) % 3 === Math.floor(ecke(w, Math.floor(y / 9)) * 2.99) && ecke(w + 7, Math.floor(y / 9)) < 0.8; };
/** Lage der Spalte an der Oberkante von Reihe y (3 bis 12): gleich für beide Blöcke, die sich dort treffen. */
const spaltX = (x: number, y: number) => 3 + Math.floor(ecke(x * 3 + 1, y * 5 + 2) * 10);

export const TEILE = 6;
/** Kleine Bilder: `unten` = ausgebrochene Kante mit losem Stein, `oben` = Steinchen auf dem Boden. 0 leer, 1 Rand, 2 dunkel, 3 mittel, 4 hell. */
export function teilPixel(art: 'unten' | 'oben', v: number): Uint8Array {
  const B = BLOCK, p = new Uint8Array(B * B), set = (x: number, y: number, c: number) => { if (x >= 0 && x < B && y >= 0 && y < B) p[y * B + x] = c; };
  const r = (n: number) => ecke(v * 31 + n, art === 'unten' ? 5 : 11);
  if (art === 'unten') {
    for (let k = 0; k < 2; k++) {
      const x0 = 1 + Math.floor(r(k) * 5) + k * 7, w = 3 + Math.floor(r(k + 4) * 3), h = 2 + Math.floor(r(k + 8) * 2);
      for (let y = 0; y < h; y++) for (let x = y >> 1; x < w - (y >> 1); x++) set(x0 + x, B - 1 - y, y === h - 1 || x === (y >> 1) ? 1 : 2);
      set(x0 + 1, B - 2 - h, 1);
    }
  } else {
    let x = 1 + Math.floor(r(1) * 4);
    for (let k = 0; k < 3 && x < B - 3; k++) {
      const w = 2 + Math.floor(r(k + 3) * 3), h = w > 2 ? 2 : 1;
      for (let i = -1; i <= w; i++) for (let j = 0; j <= h; j++) if (!((i === -1 || i === w) && j === h)) set(x + i, B - 1 - j, 1);
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) set(x + i, B - 1 - j, j === h - 1 ? (i ? 3 : 4) : 2);
      x += w + 2 + Math.floor(r(k + 6) * 4);
    }
  }
  return p;
}
const FARBE = ['', '#120c1c', '#3a2f42', '#6c5a68', '#9a8488'];
let atlas: HTMLCanvasElement | null = null;
function teile(): HTMLCanvasElement {
  if (atlas) return atlas;
  atlas = document.createElement('canvas'); atlas.width = TEILE * BLOCK; atlas.height = BLOCK * 2;
  const c = atlas.getContext('2d')!;
  (['unten', 'oben'] as const).forEach((art, r) => { for (let v = 0; v < TEILE; v++) teilPixel(art, v).forEach((q, i) => { if (q) { c.fillStyle = FARBE[q]; c.fillRect(v * BLOCK + i % BLOCK, r * BLOCK + Math.floor(i / BLOCK), 1, 1); } }); });
  return atlas;
}

/** Das Bröckeln nach der Pause: Welle vom Schacht nach außen, `TEMPO` Blöcke je Sekunde. */
const TEMPO = 9, GLUT_SEC = 1.8, ENDE = 4.5, STEINE = 46;
let welle: { t: number; alt: number; f: unknown; x: number; da: Set<number>; n: number } | null = null;
let ruhe = 0; // so lange war kein Fenster offen (die Kamera fährt erst hin)
const fensterZu = () => (document.getElementById('overlay')?.hidden ?? true) && !document.querySelector('.packstage, .scratchstage, #mainmenu');

export function renderMuerb(ctx: CanvasRenderingContext2D, g: Game) {
  if (!SLIM) return;
  const f = g.field, b = bankOf(g.s), riss = b.riss || 0;
  if (welle && (welle.f !== f || g.time - welle.t > ENDE || g.time < welle.t)) welle = null;
  if (b.rissPause) {
    if (!fensterZu()) ruhe = g.time;
    if (g.time < ruhe) ruhe = g.time;
    if (g.time - ruhe > 1.1) {
      welle = { t: g.time, alt: riss - b.rissPause, f, x: g.camX, da: new Set(), n: 0 };
      if (b.rissPause > 0.2) sfx('broeckeln');
      delete b.rissPause;
    }
  }
  const vorher = b.rissPause ? riss - b.rissPause : welle ? welle.alt : riss;
  if (muerbAnteil(Math.max(riss, vorher)) <= 0) return;
  const B = BLOCK, bild = teile(), offen = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
  const x0 = Math.max(0, Math.floor((g.camX - g.viewW / 2 / g.zoom - f.left) / B) - 1), x1 = Math.min(f.cols - 1, Math.ceil((g.camX + g.viewW / 2 / g.zoom - f.left) / B) + 1);
  const dunkel = new Path2D(), kante = new Path2D(), glut = [new Path2D(), new Path2D(), new Path2D()];
  for (let y = 0; y < f.rows; y++) {
    if (!g.onScreen(g.camX, y * B + B / 2)) continue;
    for (let x = x0; x <= x1; x++) {
      const i = f.at(x, y);
      if (i < 0 || !f.isAlive(i) || f.solid[i]) continue;
      const wy = y + f.depth0;
      if (!f.isGiga(i) && !f.isLocked(i) && spaltHier(x, wy)) { // Spalte: Abstand zur offenen Kante darüber oder darunter
        const [cx, cy] = f.center(i), da = !welle || Math.abs(cx - welle.x) / B <= (g.time - welle.t) * TEMPO, tief = spaltTiefe(b.rissPause || !da ? vorher : riss);
        let ab = 0; for (let k = 1; k <= tief && !ab; k++) if (offen(x, y - k) || offen(x, y + k)) ab = k;
        if (ab && !g.fogAt(cx, cy)) {
          const px = cx - B / 2, py = cy - B / 2, a0 = spaltX(x, wy), a1 = spaltX(x, wy + 1), breit = tief - ab >= 2 ? 3 : tief - ab === 1 ? 2 : 1;
          for (let q = 0; q < B; q += 2) {
            const zack = q && q < B - 2 ? Math.floor(ecke(x * 17 + q, wy) * 3) - 1 : 0, X = px + Math.round(a0 + (a1 - a0) * q / B) + zack;
            dunkel.rect(X, py + q, breit, 2); kante.rect(X + breit, py + q, 1, 2);
            const alt = welle ? g.time - welle.t - Math.abs(cx - welle.x) / B / TEMPO : -1; // beim Bröckeln läuft warmes Licht durch die Fuge und verglimmt
            if (alt >= 0 && alt < GLUT_SEC) glut[Math.min(2, Math.floor(alt / GLUT_SEC * 3))].rect(X, py + q, Math.max(1, breit - 1), 2);
            if (tief >= 3 && q === 6) { // Seitenzweig
              const l = 3 + Math.floor(ecke(x, wy * 3) * 4), d = ecke(x * 5, wy) < 0.5 ? -1 : 1;
              for (let z = 0; z < l; z++) dunkel.rect(d < 0 ? X - 1 - z : X + breit + z, py + q + 1 + (z >> 1), 1, z < l / 2 ? 2 : 1);
            }
          }
        }
      }
      const u = offen(x, y + 1), o = offen(x, y - 1), s = offen(x - 1, y) || offen(x + 1, y);
      if (!u && !o && !s) continue;
      if (f.isGiga(i) || f.isLocked(i) || i === g.klopf.zelle) continue;
      const [cx, cy] = f.center(i);
      if (g.fogAt(cx, cy)) continue;
      const dran = !welle || Math.abs(cx - welle.x) / B <= (g.time - welle.t) * TEMPO;
      const st = muerbStufe(b.rissPause || !dran ? vorher : riss, x, wy);
      if (welle && dran && !welle.da.has(i)) {
        welle.da.add(i);
        if (welle.n < STEINE && (st > muerbStufe(welle.alt, x, wy) || i % 3 === 0)) {
          welle.n++;
          const w = 2 + Math.floor(Math.random() * 3);
          g.push({ k: 'chunk', x: cx + (Math.random() - 0.5) * 10, y: u ? cy + B / 2 : cy, vx: (Math.random() - 0.5) * 34, vy: u ? 6 : -40, life: 1.4, max: 1.6, color: FARBE[3], size: w, h: Math.max(2, w - 1), rim: FARBE[1], shine: FARBE[4], grav: 380 });
        }
      }
      if (st < 0) continue;
      const hh = ((f.decke(i) >= 0 ? i : i + f.depth0 * 977) * 2654435761) >>> 0, teil = f.hp[i] / f.maxHp[i];
      if (st > (teil < 0.85 ? Math.min(3, Math.floor((0.85 - teil) / 0.85 * 4)) : -1)) drawCrack(ctx, hh, st, cx, cy);
      if (st < 1) continue;
      const v = (hh >>> 9) % TEILE;
      if (u) ctx.drawImage(bild, v * B, 0, B, B, cx - B / 2, cy - B / 2, B, B);
      if (o && hh >>> 13 & 1) ctx.drawImage(bild, v * B, B, B, B, cx - B / 2, cy - B * 1.5, B, B);
    }
  }
  ctx.fillStyle = 'rgba(14,8,20,0.88)'; ctx.fill(dunkel);
  ctx.fillStyle = 'rgba(214,176,160,0.3)'; ctx.fill(kante);
  if (welle) ['rgba(255,206,120,0.9)', 'rgba(240,140,60,0.7)', 'rgba(190,84,44,0.4)'].forEach((c, k) => { ctx.fillStyle = c; ctx.fill(glut[k]); });
}
