// Aussehen des Nagelbretts: Rahmen und Rückwand (einmal gebacken), Trichter, Lämpchen, Fächer.
// Reine Anzeige – die Plinko-Regeln stehen in game.ts und plinko.ts.
import { drawSprite, hasSheet, sheets } from '../assets';
import { fmt } from '../format';
import type { Game } from './game';
import { BIN_H } from './layout';

/** Abstand vom Brett-Rand bis zur Außenkante des Rahmens (4 px Luft + 8 px Balken). */
export const FRAME_PAD = 12;
/** Neon-Farben der Fächer nach Multiplikator: <1, ≥1, ≥3, ≥10. */
export const BIN_NEON = ['#8c5ae6', '#ff5ad8', '#5adcff', '#ffd25a'] as const;
export function binNeon(m: number): number { return m >= 10 ? 3 : m >= 3 ? 2 : m >= 1 ? 1 : 0; }
const FLASH_HOT = 4, FLASH_WHITE = 5;
const GRAD_COLORS = [...BIN_NEON, '#ffdc78', '#ffffff'];

export class BoardArt {
  private baked: HTMLCanvasElement[] | null = null;
  private key = '';
  private grads: HTMLCanvasElement[] = [];

  constructor(private g: Game) {}

  /** Farbverlauf in Stufen (unten kräftig, oben nichts), 1 px breit – wird in die Breite gezogen. */
  private grad(i: number): HTMLCanvasElement {
    if (!this.grads.length) {
      for (const col of GRAD_COLORS) {
        const c = document.createElement('canvas');
        c.width = 1; c.height = 32;
        const x = c.getContext('2d')!;
        x.fillStyle = col;
        for (let b = 0; b < 8; b++) { x.globalAlpha = ((b + 1) / 8) ** 1.6; x.fillRect(0, b * 4, 1, 4); }
        this.grads.push(c);
      }
    }
    return this.grads[i];
  }

  private pat: CanvasPattern | null = null;

  /** Rahmen als vier schmale Streifen backen (oben, unten, links, rechts); neu nur, wenn sich die Brett-Größe ändert. */
  private bake(): HTMLCanvasElement[] | null {
    const g = this.g;
    const sh = sheets.plinko_frame;
    if (!sh) return null;
    const w = Math.round(g.boardRight - g.boardLeft) + 2 * FRAME_PAD;
    const h = Math.round(g.binTop + BIN_H - g.boardTop) + 2 * FRAME_PAD;
    const key = w + 'x' + h;
    if (this.baked && this.key === key) return this.baked;
    const fr = (name: string) => sh.animations[name]?.frames[0] ?? 0;
    const strip = (cw: number, ch: number, paint: (put: (name: string, dx: number, dy: number) => void) => void) => {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const x = c.getContext('2d')!;
      paint((name, dx, dy) => x.drawImage(sh.img, fr(name) * 16, 0, 16, 16, dx, dy, 16, 16));
      return c;
    };
    const horiz = (edge: string, l: string, r: string) => strip(w, 16, put => {
      for (let i = 16; i < w - 16; i += 16) put(edge, Math.min(i, w - 32), 0);
      put(l, 0, 0); put(r, w - 16, 0);
    });
    const vert = (edge: string) => strip(16, h - 32, put => { for (let j = 0; j < h - 32; j += 16) put(edge, 0, Math.min(j, h - 48)); });
    this.baked = [horiz('top', 'tl', 'tr'), horiz('bottom', 'bl', 'br'), vert('left'), vert('right')];
    this.key = key;
    return this.baked;
  }

  /** Rückwand, Rahmen, Neon-Linie innen und Lauflichter oben. */
  renderBack(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    const L = g.boardLeft, R = g.boardRight, T = g.boardTop, B = g.binTop + BIN_H;
    const img = this.bake();
    // Rückwand: aus der Ferne eine Fläche, aus der Nähe mit feinem Muster (nur der sichtbare Teil)
    const sh = sheets.plinko_frame;
    if (sh && g.zoom >= 2) {
      if (!this.pat) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = 16;
        tile.getContext('2d')!.drawImage(sh.img, (sh.animations.back?.frames[0] ?? 0) * 16, 0, 16, 16, 0, 0, 16, 16);
        this.pat = ctx.createPattern(tile, 'repeat');
      }
      const x0 = Math.max(L - 4, Math.floor(g.view.x0)), x1 = Math.min(R + 4, Math.ceil(g.view.x1));
      const y0 = Math.max(T - 4, Math.floor(g.view.y0)), y1 = Math.min(B + 4, Math.ceil(g.view.y1));
      if (x1 > x0 && y1 > y0) { ctx.fillStyle = this.pat ?? 'rgba(18,11,30,0.84)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    } else {
      ctx.fillStyle = 'rgba(18,11,30,0.84)';
      ctx.fillRect(L - 4, T - 4, R - L + 8, B - T + 8);
    }
    if (img) {
      const X = L - FRAME_PAD, Y = T - FRAME_PAD, w = img[0].width, h = img[2].height + 32;
      ctx.drawImage(img[0], X, Y);
      ctx.drawImage(img[1], X, Y + h - 16);
      ctx.drawImage(img[2], X, Y + 16);
      ctx.drawImage(img[3], X + w - 16, Y + 16);
    }
    // Neon-Linie innen am Rahmen
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 1.5);
    ctx.fillStyle = '#a05aff';
    ctx.fillRect(L - 4, T - 4, R - L + 8, 1);
    ctx.fillRect(L - 4, T - 4, 1, B - T + 8);
    ctx.fillRect(R + 3, T - 4, 1, B - T + 8);
    ctx.globalAlpha = 1;
    if (!img) return;
    // Lauflichter auf dem oberen Balken (nur im Bild)
    const fever = g.px.fever > 0, drop = g.dropping > 0;
    const step = Math.floor(t * (fever ? 8 : drop ? 6 : 2.5));
    const y = T - 9;
    const i0 = Math.max(Math.ceil((L + 6) / 32), Math.floor(g.view.x0 / 32)), i1 = Math.min(Math.floor((R - 6) / 32), Math.ceil(g.view.x1 / 32));
    for (let i = i0; i <= i1; i++) {
      if (Math.abs(i * 32) < 30) continue; // unter dem Trichter
      const on = ((i + step) % 4 + 4) % 4 === 0 || (fever && (i + step) % 2 === 0);
      ctx.fillStyle = on ? (fever ? '#ffb36a' : drop ? '#ffe08a' : i % 2 ? '#ff5ad8' : '#5adcff') : '#2b1d45';
      ctx.fillRect(i * 32 - 1, y, 2, 2);
    }
  }

  /** Fächer: Neon-Boden, Trennwände mit Knauf, Leuchten beim Treffer. */
  renderBins(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    const L = g.boardLeft, top = g.binTop, bw = g.binW;
    const posts = hasSheet('plinko_post');
    const k0 = Math.max(0, Math.floor((g.view.x0 - L) / bw) - 1), k1 = Math.min(g.binCount - 1, Math.ceil((g.view.x1 - L) / bw));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '7px Silkscreen, monospace';
    for (let k = k0; k <= k1; k++) {
      const x0 = L + k * bw;
      const m = g.binMult(k);
      const hot = g.bins[k] >= 3;
      const star = k === 1 || k === g.binCount - 2;
      const ni = binNeon(m), neon = BIN_NEON[ni];
      const a = g.binFlash[k] || 0;
      ctx.fillStyle = hot ? '#2c1a44' : '#140c22';
      ctx.fillRect(x0 + 1, top, bw - 2, BIN_H);
      const pulse = Math.min(1, 0.55 + 0.25 * Math.sin(t * 2 + k * 0.7) + 0.4 * a);
      // Boden-Leiste und Glimmen von unten
      ctx.fillStyle = neon;
      ctx.globalAlpha = pulse;
      ctx.fillRect(x0 + 2, top + BIN_H - 2, bw - 4, 2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.4 * pulse;
      ctx.drawImage(this.grad(ni), x0 + 1, top, bw - 2, BIN_H);
      if (a > 0) {
        // Treffer: Fach füllt sich mit seiner Farbe, Lichtsäule nach oben, heller Rand
        ctx.globalAlpha = 0.5 * a;
        ctx.fillRect(x0 + 1, top, bw - 2, BIN_H);
        const beam = 44 * a;
        ctx.globalAlpha = 0.85 * a;
        ctx.drawImage(this.grad(hot ? FLASH_HOT : ni), x0 + 1, top - beam, bw - 2, beam);
        if (a > 0.5) {
          ctx.globalAlpha = (a - 0.5) * 1.6;
          ctx.drawImage(this.grad(FLASH_WHITE), x0 + 1, top, bw - 2, BIN_H);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x0 + 1, top, bw - 2, 1);
        ctx.fillRect(x0 + 1, top, 1, BIN_H);
        ctx.fillRect(x0 + bw - 2, top, 1, BIN_H);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // Beschriftung hüpft beim Treffer
      const up = Math.round(3 * a);
      ctx.fillStyle = a > 0.5 ? '#ffffff' : g.px.isHot(k) ? '#ffb36a' : hot ? '#ffe08a' : m >= 1 ? neon : '#9c94b2';
      ctx.fillText('×' + fmt(m), x0 + bw / 2, top + (star ? 8 : 13) - up);
      if (star) drawSprite(ctx, 'ore', 'shard', t, x0 + bw / 2, top + 19);
    }
    // Trennwände (eine mehr als Fächer)
    for (let k = k0; k <= k1 + 1; k++) {
      const x = L + k * bw;
      const lit = Math.max(g.binFlash[k] || 0, g.binFlash[k - 1] || 0) > 0.45;
      if (posts) drawSprite(ctx, 'plinko_post', lit ? 'lit' : 'normal', t, x, top + BIN_H - 17);
      else { ctx.fillStyle = '#4a2f78'; ctx.fillRect(x, top - 6, 1, BIN_H + 6); }
    }
  }

  /** Trichter über dem Brett. Wird nach den Kugeln gezeichnet: sie fallen unten aus dem Auslauf. */
  renderFunnel(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    const drop = g.dropping > 0;
    if (hasSheet('plinko_funnel')) {
      drawSprite(ctx, 'plinko_funnel', drop ? 'lit' : 'idle', t, 0, g.boardTop - 20);
      if (drop) {
        // Schein unter dem Auslauf
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ffd25a';
        const f = 0.6 + 0.4 * Math.sin(t * 14);
        ctx.globalAlpha = 0.3 * f; ctx.fillRect(-22, g.boardTop - 4, 44, 3);
        ctx.globalAlpha = 0.14 * f; ctx.fillRect(-20, g.boardTop - 1, 40, 4);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      return;
    }
    const ty = g.boardTop - 30;
    ctx.fillStyle = '#3a3052';
    ctx.beginPath();
    ctx.moveTo(-40, ty - 10); ctx.lineTo(40, ty - 10); ctx.lineTo(20, ty + 6); ctx.lineTo(-20, ty + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = drop ? '#ffe08a' : '#5c4f78';
    ctx.fillRect(-20, ty + 5, 40, 2);
  }
}
