// Runde 15: Fenster zum Glücksrad. Das Rad dreht in der Welt (src/world/wheel.ts); hier sieht man es groß.
import { drawSprite, hasAnim } from '../assets';
import { doublePrize, wheelPrize, type WheelKind } from '../data/wheel';
import { fmt } from '../format';
import { fmtLeft } from '../data/villagelife';
import type { Game } from '../world/game';
import { paintWheel, pointerKick, type WheelResult } from '../world/wheel';
import { closeModal, esc, openModal } from './modal';
import './wheel.css';

const R = 56, W = 128, H = 136, CX = 64, CY = 72;
const TAU = Math.PI * 2;

/** Bilder der Felder: Los-Bilder (24×24), sonst kleine eigene Zeichen. */
const ICON: Partial<Record<WheelKind, string>> = { ore: 'ore', orebig: 'orebig', rain: 'ball', shards: 'shard', key: 'key', coins: 'muenze', pack: 'pack', jackpot: 'jackpot' };
const GLYPH: Partial<Record<WheelKind, string[]>> = {
  again: ['..####..', '.#....#.', '#......#', '#....###', '#.....#.', '.#......', '..####..'],
  double: ['#...#.####', '.#.#.....#', '..#...###.', '.#.#.#....', '#...#.####'],
  rush: ['...##...', '..#..#..', '.######.', '#.#.#.##', '########', '#......#', '########'],
};

function glyph(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number) {
  const w = rows[0].length, h = rows.length, x0 = Math.round(x - w), y0 = Math.round(y - h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (rows[r][c] === '#') {
    ctx.fillStyle = '#2a1a30'; ctx.fillRect(x0 + c * 2 + 1, y0 + r * 2 + 1, 2, 2);
  }
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (rows[r][c] === '#') {
    ctx.fillStyle = '#fff3c8'; ctx.fillRect(x0 + c * 2, y0 + r * 2, 2, 2);
  }
}

function prizeText(kind: WheelKind, l: number, x2: boolean): string {
  let p = wheelPrize(kind, l);
  if (x2) p = doublePrize(p);
  const out: string[] = [];
  if (p.packs) out.push(p.packs > 1 ? `${p.packs} Packs` : 'Pack');
  if (p.oreSec) out.push(`${fmt(p.oreSec)} s Erz`);
  if (p.balls) out.push(`${p.balls} Kugeln`);
  if (p.shards) out.push(`${p.shards} Splitter`);
  if (p.keys) out.push(`${p.keys} Schlüssel`);
  if (p.coins) out.push(`${p.coins} Münzen`);
  if (p.rushSec) out.push(`${p.rushSec} s doppeltes Tempo`);
  if (p.again) out.push('gratis nochmal');
  if (p.double) out.push('nächster Gewinn ×2');
  return out.join(' + ');
}

let raf = 0;
let shown: WheelResult | null = null;

export function openWheel(game: Game) {
  const w = game.village.wheel;
  shown = null;
  const p = openModal(`
    <h2>Glücksrad</h2>
    <div class="whwrap">
      <canvas class="whpic" width="${W}" height="${H}"></canvas>
      <div class="whside">
        <div class="whres" aria-live="polite"></div>
        <button class="whspin">Drehen!</button>
        <small class="whstock"></small>
        <div class="whlegend"></div>
      </div>
    </div>
    <p class="whsub">Alle paar Minuten lädt sich eine Drehung auf. Ist der Speicher voll, dreht ein Bewohner für dich.</p>`, true, () => { cancelAnimationFrame(raf); w.onResult = undefined; });
  const cv = p.querySelector<HTMLCanvasElement>('.whpic')!, ctx = cv.getContext('2d')!;
  const wheelCv = document.createElement('canvas');
  wheelCv.width = wheelCv.height = R * 2;
  const wctx = wheelCv.getContext('2d')!;
  const btn = p.querySelector<HTMLButtonElement>('.whspin')!;
  const res = p.querySelector<HTMLElement>('.whres')!;
  const stock = p.querySelector<HTMLElement>('.whstock')!;
  const legend = p.querySelector<HTMLElement>('.whlegend')!;
  btn.addEventListener('click', () => { if (w.start(true)) { shown = null; res.className = 'whres'; res.innerHTML = '<span class="whwait">…</span>'; } });
  w.onResult = r => {
    shown = r;
    res.className = 'whres show' + (r.big ? ' big' : '');
    res.innerHTML = `<b style="color:${r.seg.color}">${esc(r.seg.kind === 'jackpot' ? 'JACKPOT!' : r.seg.name)}</b><span>${esc(r.text)}</span>`;
  };
  let legendKey = '';
  const frame = () => {
    if (!cv.isConnected) return;
    const segs = w.segs(), n = segs.length, t = game.time;
    const l = game.s.upgrades.gluecksrad || 0, x2 = !!game.s.village.radX2;
    // Rad
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    // Ring mit Lämpchen (sanft: je zwei Lämpchen werden langsam hell und wieder dunkel)
    ctx.fillStyle = '#2a1a30'; ctx.beginPath(); ctx.arc(CX, CY, R + 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c89a38'; ctx.beginPath(); ctx.arc(CX, CY, R + 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7a4a20'; ctx.beginPath(); ctx.arc(CX, CY, R + 1, 0, TAU); ctx.fill();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, bx = Math.round(CX + Math.sin(a) * (R + 3) - 1), by = Math.round(CY - Math.cos(a) * (R + 3) - 1);
      const k = 0.5 + 0.5 * Math.sin(t * 1.6 - i * 0.8);
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(bx - 1, by - 1, 4, 4);
      ctx.fillStyle = k > 0.5 ? '#fff3c8' : '#ffd166'; ctx.fillRect(bx, by, 2, 2);
    }
    const glow = !w.spin && shown ? segs.findIndex(s => s === shown!.seg || s.kind === shown!.seg.kind) : -1;
    paintWheel(wctx, R, w.rot, segs, t, glow);
    ctx.drawImage(wheelCv, CX - R, CY - R);
    // Bilder der Felder
    for (let i = 0; i < n; i++) {
      const a = w.rot + (i + 0.5) / n * TAU, ix = Math.round(CX + Math.sin(a) * 37), iy = Math.round(CY - Math.cos(a) * 37);
      const k = segs[i].kind, ic = ICON[k];
      // Runde 53: eigene Rad-Bilder zuerst (fein gemalt, Münzen/Schlüssel größer als die Los-Bilder)
      if (hasAnim('rad_zeichen', k)) drawSprite(ctx, 'rad_zeichen', k, t, ix, iy);
      else if (ic && hasAnim('scratch_symbols', ic)) drawSprite(ctx, 'scratch_symbols', ic, t, ix, iy);
      else if (GLYPH[k]) glyph(ctx, GLYPH[k]!, ix, iy);
    }
    // Zeiger oben
    const kick = w.spin ? Math.round(pointerKick(w.rot, n) * 3) : 0, px = CX - kick, py = CY - R - 9;
    ctx.fillStyle = '#2a1a30'; ctx.fillRect(px - 6, py - 1, 12, 6); ctx.fillRect(px - 4, py + 5, 8, 4); ctx.fillRect(px - 2, py + 9, 4, 3);
    ctx.fillStyle = '#ff5f6d'; ctx.fillRect(px - 5, py, 10, 5); ctx.fillRect(px - 3, py + 5, 6, 3); ctx.fillRect(px - 1, py + 8, 2, 3);
    ctx.fillStyle = '#ffc0c8'; ctx.fillRect(px - 5, py, 3, 1);
    // Knopf und Vorrat
    const have = w.stock(), cap = w.cap(), left = w.nextIn();
    btn.disabled = !!w.spin || have <= 0;
    btn.textContent = w.spin ? 'Dreht …' : have > 0 ? `Drehen! (${have})` : 'Keine Drehung';
    stock.textContent = `${have} von ${cap} Drehungen${left >= 0 ? ` · nächste in ${fmtLeft(left)}` : ' · Speicher voll'}${x2 ? ' · nächster Gewinn ×2!' : ''}`;
    // Legende nur neu, wenn sich etwas ändert
    const key = `${segs.map(s => s.kind).join()}|${l}|${x2}`;
    if (key !== legendKey) {
      legendKey = key;
      const seen = new Set<string>();
      legend.innerHTML = segs.filter(s => !seen.has(s.kind) && seen.add(s.kind)).map(s =>
        `<div class="whl"><i style="background:${s.face}"></i><b>${esc(s.name)}</b><small>${esc(prizeText(s.kind, l, x2 && s.kind !== 'double' && s.kind !== 'again'))}</small></div>`).join('');
    }
    raf = requestAnimationFrame(frame);
  };
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  if (w.last && !w.spin) w.onResult(w.last);
  return { close: closeModal };
}
