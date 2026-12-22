// Runde 48: Fenster „Stollenkarte“: der Weg nach unten als gemalte Karte (Regeln in data/stollenkarte.ts).
// Oben die Gegend, in der du bist, darunter die nächsten Gabelungen zum Anklicken, weiter unten liegt es im Dunkeln.
import { ETAPPE, etappeVon, karteOpen, karteWartet, ORT_BY_ID, reihe, SICHT, SPALTEN, verbunden, waehlbar, waehle } from '../data/stollenkarte';
import { DING, nutzen } from '../data/ortding';
import { kernDepth } from '../data/progress';
import { spriteCanvas } from '../assets';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { isModalOpen, openModal } from './modal';
import './stollenkarte.css';

/** fester Zufall 0..1 je Ort */
function hash2(x: number, y: number, n: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(n, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Karte in Pixeln (×3 vergrößert): Breite, Höhe je Etappe, Kopf (Mund des Stollens) und Fuß (Kern). */
const W = 300, ROW = 64, TOP = 4, FOOT = 30, DARK = 1;
const colX = (c: number) => 56 + c * 94;

const rocks = new Map<number, HTMLCanvasElement>();
/** Gestein hinter der Karte: hängt nur von der Höhe ab, darum einmal gemalt und gemerkt (jede Wahl malt die Karte neu). */
function rock(H: number): HTMLCanvasElement {
  let c = rocks.get(H);
  if (c) return c;
  c = document.createElement('canvas'); c.width = W; c.height = H; rocks.set(H, c);
  const g = c.getContext('2d')!, img = g.createImageData(W, H), px = new Uint32Array(img.data.buffer);
  const abgr = (h: string) => { const v = parseInt(h.slice(1), 16); return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; };
  const FUGE = abgr('#1b1224'), HELL = abgr('#4a3454'), DUNKEL = abgr('#251830'), KORN = abgr('#281a30');
  // Gestein: ungleich große Brocken (nächster Kern im versetzten Raster), Licht oben links, dunkle Fugen, Körnung
  const TONE = ['#33233a', '#3a2840', '#2e1f36', '#372a44'].map(abgr), C = 15;
  // Kerne der Brocken vorab (Raster mit einem Rand)
  const nx = Math.floor((W - 1) / C) + 3, ny = Math.floor((H - 1) / C) + 3, KX = new Float64Array(nx * ny), KY = new Float64Array(nx * ny), KT = new Uint32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = j * nx + i;
    KX[n] = (i - 1 + 0.1 + hash2(i - 1, j - 1, 5) * 0.8) * C; KY[n] = (j - 1 + 0.1 + hash2(i - 1, j - 1, 6) * 0.8) * C; KT[n] = TONE[Math.floor(hash2(i - 1, j - 1, 7) * 4)];
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let d1 = 1e9, d2 = 1e9, k = 0, ox = 0, oy = 0;
    const gx = Math.floor(x / C), gy = Math.floor(y / C);
    for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
      const n = (j + 1) * nx + i + 1, dx = x - KX[n], dy = y - KY[n], d = Math.sqrt(dx * dx + dy * dy * 1.69);
      if (d < d1) { d2 = d1; d1 = d; k = n; ox = dx; oy = dy; } else if (d < d2) d2 = d;
    }
    const edge = d2 - d1, grain = hash2(x, y, 9);
    px[y * W + x] = edge < 1.3 ? FUGE : edge < 3 ? (ox + oy < 0 ? HELL : DUNKEL) : grain > 0.95 ? HELL : grain < 0.06 ? KORN : KT[k];
  }
  g.putImageData(img, 0, 0);
  for (let y = 0; y < H; y++) { const a = Math.min(0.72, Math.max(0, (y - TOP - ROW) / H) * 0.95); g.fillStyle = `rgba(10,5,16,${(Math.round(a * 12) / 12).toFixed(2)})`; g.fillRect(0, y, W, 1); }
  return c;
}

function paintMap(e0: number, rows: number, game: Game): HTMLCanvasElement {
  const k = game.s.run.karte!, H = TOP + rows * ROW + FOOT, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.drawImage(rock(H), 0, 0);
  // Gänge: Rand, Boden, dann der gewählte Weg als Fußspuren
  const at = (e: number, col: number) => [colX(col), TOP + (e - e0) * ROW + ROW / 2] as const;
  const tube = (a: readonly [number, number], b: readonly [number, number], r: number, color: string, seed: number) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    g.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = t * t * (3 - 2 * t);
      const x = Math.round(a[0] + (b[0] - a[0]) * s + Math.sin(seed + t * 9) * 1.6), y = Math.round(a[1] + (b[1] - a[1]) * t), q = r + (hash2(i >> 2, seed, 3) > 0.6 ? 1 : 0);
      g.fillRect(x - q, y - q + 1, q * 2 + 1, q * 2 - 1); g.fillRect(x - q + 1, y - q, q * 2 - 1, q * 2 + 1);
    }
  };
  const seg: [readonly [number, number], readonly [number, number], number, boolean][] = [];
  for (let e = e0; e < e0 + rows - 1; e++) for (let a = 0; a < SPALTEN; a++) for (let b = 0; b < SPALTEN; b++) {
    if (e < 0 ? a !== 1 : !verbunden(a, b)) continue;
    seg.push([at(e, a), at(e + 1, b), e * 9 + a * 3 + b, (e < 0 || k.pick[e] === a) && k.pick[e + 1] === b]);
  }
  for (const [a, b, s] of seg) tube(a, b, 5, '#140c1c', s);
  for (const [a, b, s] of seg) tube(a, b, 3, '#5a4038', s);
  for (const [a, b, s] of seg) tube([a[0], a[1] - 1], [b[0], b[1] - 1], 2, '#241720', s);
  for (const [a, b, s, on] of seg) if (on) {
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 6; i < n; i += 5) {
      const t = i / n, m = t * t * (3 - 2 * t), x = Math.round(a[0] + (b[0] - a[0]) * m + Math.sin(s + t * 9) * 1.6), y = Math.round(a[1] + (b[1] - a[1]) * t);
      g.fillStyle = '#ffcf6a'; g.fillRect(x - 1, y - 1, 2, 2); g.fillStyle = '#a8662a'; g.fillRect(x - 1, y + 1, 2, 1);
    }
  }
  // unten glüht der Kern
  for (let y = H - FOOT + 8; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (y - (H - FOOT + 8)) / (FOOT - 8) + Math.sin(x * 0.09) * 0.12 - Math.abs(x - W / 2) / W * 0.9 + (((x + y) & 1) ? 0.05 : 0);
    if (d > 0.62) { g.fillStyle = '#b8542a'; g.fillRect(x, y, 1, 1); } else if (d > 0.38) { g.fillStyle = '#6e2c2c'; g.fillRect(x, y, 1, 1); } else if (d > 0.18) { g.fillStyle = '#3c1a2a'; g.fillRect(x, y, 1, 1); }
  }
  return c;
}

export function openKarte(game: Game) {
  const run = game.s.run, k = run.karte;
  if (!karteOpen(game.s) || !k) return;
  game.karteFresh = false;
  const now = etappeVon(run.layers), rows = 1 + SICHT + DARK, H = TOP + rows * ROW + FOOT;
  const pos = (e: number, c: number) => `left:${(colX(c) / W * 100).toFixed(2)}%;top:${((TOP + (e - now) * ROW + ROW / 2) / H * 100).toFixed(2)}%`;
  let html = '';
  const first = game.field.layer - run.layers; // Ebenen-Nummer am Laufanfang (sonst 0)
  for (let e = now; e < now + rows; e++) {
    const from = first + e * ETAPPE + 2, y = ((TOP + (e - now) * ROW + 1) / H * 100).toFixed(2);
    html += `<span class="sk-lab" style="top:${y}%">${e < 0 ? 'Ebene 1' : `Ebene ${from} bis ${from + ETAPPE - 1}`}</span>`;
    if (e < 0) { html += `<div class="sk-node here" style="${pos(e, 1)}"><b>Eingang</b><small>Hier bist du</small></div>`; continue; }
    if (e > now + SICHT) { for (let c = 0; c < SPALTEN; c++) html += `<div class="sk-node far" style="${pos(e, c)}" data-ico="frage"></div>`; continue; }
    reihe(k.seed, e).forEach((id, c) => {
      const o = ORT_BY_ID[id], on = k.pick[e] === c, can = waehlbar(k, now, e, c);
      // Runde 51: das Eigene der Gegend und wofür sie gerade nützt
      const span = game.field.span, n = nutzen(game.s, o, game.field.depth0 + span * (e * ETAPPE + 1 - run.layers), game.st.packDiscount);
      const cls = e === now ? (on ? 'here' : 'gone') : `voll ${on ? 'on' : ''} ${can ? 'can' : 'off'}`;
      html += `<button class="sk-node ${cls}" style="${pos(e, c)};--c:${o.color}" data-e="${e}" data-c="${c}" data-ico="${id}" ${can ? '' : 'disabled'}>
        <span class="sk-t"><b>${o.name}</b>${e === now ? (on ? `<small>${DING[id].kurz}</small><small>Hier bist du</small>` : '') : `<small class="e">${DING[id].kurz}</small><small class="p">+ ${o.plus}</small><small class="m">− ${o.minus}</small><small class="${n.gut ? 'n gut' : 'n'}">${n.text}</small>`}</span></button>`;
    });
  }
  const p = openModal(`<h2>Stollenkarte</h2>
    <p>Wähle deinen Weg nach unten. Jede Gegend gilt ${ETAPPE} Ebenen lang.</p>
    <div class="sk-map">${html}<span class="sk-kern">Kern ab ${kernDepth(game.s)} m</span></div>`);
  p.classList.add('kartepanel');
  const map = p.querySelector('.sk-map')!;
  map.prepend(paintMap(now, rows, game));
  for (const n of p.querySelectorAll<HTMLElement>('[data-ico]')) n.prepend(spriteCanvas('karte_icon', n.dataset.ico!, 2));
  for (const b of p.querySelectorAll<HTMLButtonElement>('button.can')) b.addEventListener('click', () => {
    if (!waehle(k, etappeVon(game.s.run.layers), +b.dataset.e!, +b.dataset.c!)) return;
    sfx('pop', 1.1);
    openKarte(game);
  });
}

let waitT = 0;
/** Knopf im HUD; am Laufanfang geht die Karte einmal von selbst auf, wenn jemand da ist. */
export function updateKarteHud(game: Game, dt: number) {
  const btn = document.getElementById('btn-karte');
  if (!btn) return;
  const show = karteOpen(game.s) && !!game.s.run.karte, wait = show && karteWartet(game.s.run);
  if (btn.hidden === show) btn.hidden = !show;
  btn.classList.toggle('waiting', wait);
  if (!game.karteFresh || !show) return;
  if (isModalOpen() || game.runde.lauf) { waitT = 0; return; }
  waitT += dt;
  if (waitT < 3) return;
  waitT = 0;
  game.karteFresh = false;
  if (wait && game.afkT < 45 && !game.cinema.active) openKarte(game);
}
export function initKarte(game: Game) {
  const ico = document.getElementById('ico-karte');
  if (ico && !ico.firstChild) ico.appendChild(spriteCanvas('karte_icon', 'karte', 1));
  document.getElementById('btn-karte')?.addEventListener('click', () => openKarte(game));
}
