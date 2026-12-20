// Aussehen des Nagelbretts: Rahmen und Rückwand (einmal gebacken), Trichter, Lämpchen, Fächer.
// Reine Anzeige – die Plinko-Regeln stehen in game.ts und plinko.ts.
import { RectBatch } from './batch';
import { drawSprite, hasSheet, sheets } from '../assets';
import { fmt } from '../format';
import type { Game } from './game';
import { BIN_H } from './layout';
import { FX } from './fx';
import { glow } from './glow';
import { glanzColor } from '../data/spezialnaegel';

/** Abstand vom Brett-Rand bis zur Außenkante des Rahmens (4 px Luft + 8 px Balken). */
export const FRAME_PAD = 12;
/** Neon-Farben der Fächer nach Multiplikator: <1, ≥1, ≥3, ≥10. */
export const BIN_NEON = ['#8c5ae6', '#ff5ad8', '#5adcff', '#ffd25a'] as const;
export function binNeon(m: number): number { return m >= 10 ? 3 : m >= 3 ? 2 : m >= 1 ? 1 : 0; }
const FLASH_HOT = 4; // 5 = Weiß-Blitz, seit Runde 27 nicht mehr benutzt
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
  /** Runde 13: weicher Schatten am Rand der Rückwand (in Stufen, einmal je Brett-Größe gebacken) */
  private vig: HTMLCanvasElement | null = null;
  private vigKey = '';
  /** Runde 13: Funken, die beim Treffer aus einem Fach steigen (nur Optik) */
  private sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
  private lastFlash: number[] = [];
  private lastT = 0;
  private gearT = 0;
  private gearLast = 0;

  /** Rand-Schatten der Rückwand, in 4-px-Stufen (Pixel-Look, kein glatter Verlauf). */
  private vignette(w: number, h: number): HTMLCanvasElement {
    const key = w + 'x' + h;
    if (this.vig && this.vigKey === key) return this.vig;
    const S = 4, cw = Math.max(1, Math.ceil(w / S)), ch = Math.max(1, Math.ceil(h / S));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const x = c.getContext('2d')!;
    const img = x.createImageData(cw, ch);
    const ex = Math.min(14, cw / 4), ey = Math.min(12, ch / 4);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      // Abstand zum Rand in Kacheln -> dunkler zum Rand hin, in 4 Stufen
      const d = Math.min(i / ex, (cw - 1 - i) / ex, j / ey, (ch - 1 - j) / ey);
      const dark = d >= 1 ? 0 : Math.round((1 - d) * 4) / 4;
      const o = (j * cw + i) * 4;
      img.data[o] = 8; img.data[o + 1] = 4; img.data[o + 2] = 16; img.data[o + 3] = Math.round(dark * 120);
    }
    x.putImageData(img, 0, 0);
    this.vig = c; this.vigKey = key;
    return c;
  }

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
    // Runde 13: Rand-Schatten, Messing-Schiene über den Fächern
    {
      const v = this.vignette(R - L + 8, B - T + 8);
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(v, L - 4, T - 4, v.width * 4, v.height * 4);
      ctx.imageSmoothingEnabled = sm;
      const ry = g.binTop - 3;
      ctx.fillStyle = '#120c1c'; ctx.fillRect(L - 4, ry - 1, R - L + 8, 4);
      ctx.fillStyle = '#d08a2a'; ctx.fillRect(L - 4, ry, R - L + 8, 2);
      ctx.fillStyle = '#ffd04d'; ctx.fillRect(L - 4, ry, R - L + 8, 1);
      ctx.fillStyle = '#6e4420'; ctx.fillRect(L - 4, ry + 2, R - L + 8, 1);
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
    // Runde 13: Glühbirnen auf dem oberen Balken. Eine weiche Lichtwelle läuft durch (kein An/Aus-Blinken);
    // beim Einwurf wird sie schneller und goldener, im Fieber warm-orange.
    const fever = g.px.fever > 0, drop = g.dropping > 0;
    const speed = fever ? 2.2 : drop ? 1.6 : 0.7;
    const y = T - 9;
    const bulbs = hasSheet('plinko_bulb');
    const i0 = Math.max(Math.ceil((L + 6) / 32), Math.floor(g.view.x0 / 32)), i1 = Math.min(Math.floor((R - 6) / 32), Math.ceil(g.view.x1 / 32));
    const tint = fever ? '255,150,80' : drop ? '255,210,110' : '255,190,120';
    for (let i = i0; i <= i1; i++) {
      if (Math.abs(i * 32) < 30) continue; // unter dem Trichter
      const k = 0.5 + 0.5 * Math.sin(t * speed - i * 0.55);
      const on = 0.25 + 0.75 * k * k;
      const x = i * 32;
      if (bulbs) {
        drawSprite(ctx, 'plinko_bulb', 'off', t, x, y + 1);
        drawSprite(ctx, 'plinko_bulb', 'on', t, x, y + 1, { alpha: on });
      } else {
        ctx.fillStyle = `rgba(${tint},${on.toFixed(2)})`;
        ctx.fillRect(x - 1, y, 2, 2);
      }
      glow(ctx, x, y + 1, 7, tint, 0.35 * on);
    }
    this.renderGlanz(ctx, t);
    // Zahnräder an den unteren Ecken, drehen sich beim Einwurf (sonst ganz langsam)
    if (hasSheet('plinko_gear')) {
      const d = Math.min(0.1, Math.max(0, t - this.gearLast));
      this.gearLast = t;
      this.gearT += d * (fever ? 2.2 : drop ? 1.4 : 0.15);
      const gt = this.gearT;
      drawSprite(ctx, 'plinko_gear', 'turn', gt, L + 8, B + FRAME_PAD - 3);
      drawSprite(ctx, 'plinko_gear', 'turn', gt + 0.33, R - 8, B + FRAME_PAD - 3, { flip: true });
    }
  }

  /** Runde 16: kurzer warmer Schein über den Glanz-Sternen nach einem Meilenstein (klingt weich ab). */
  private glanzGlow = 0;
  private glanzLast = 0;
  private glanzCol = '#ffd166';
  /** Meilenstein eines Nagelbrett-Upgrades: Sterne am Rahmen leuchten auf, Funken steigen auf (nur Optik). */
  party(color: string, big = false) {
    this.glanzGlow = 2.5;
    this.glanzCol = color;
    const g = this.g, n = g.placeGlanz?.get('board') ?? 0;
    const [x0, y] = this.glanzPos(Math.max(1, n));
    for (let k = 0; k < (big ? 14 : 8); k++) {
      this.sparks.push({ x: x0 + Math.random() * Math.max(6, n * 6), y, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 35, life: 0.9 + Math.random() * 0.6, col: k % 2 ? color : '#fff4b8' });
    }
  }
  /** Linke obere Ecke der Sterne-Reihe: auf dem oberen Rahmen, links neben dem Trichter. */
  private glanzPos(n: number): [number, number] {
    const g = this.g;
    return [Math.round(g.boardLeft + 14 + (n ? 0 : 0)), Math.round(g.boardTop - FRAME_PAD + 3)];
  }
  /**
   * Runde 16: Glanz-Sterne am Brett-Rahmen wie bei den Gebäuden (1-5): je mehr Meilensteine die Nagelbrett-Upgrades
   * erreicht haben, desto mehr und edlere Sterne (Bronze, Silber, Gold, Kristall). Kleines Messing-Schild darunter.
   */
  private renderGlanz(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g, n = g.placeGlanz?.get('board') ?? 0;
    const d = Math.min(0.1, Math.max(0, t - this.glanzLast));
    this.glanzLast = t;
    if (this.glanzGlow > 0) this.glanzGlow = Math.max(0, this.glanzGlow - d);
    if (!n) return;
    const col = glanzColor(n);
    const [x0, y] = this.glanzPos(n);
    if (!g.inView(x0 + n * 3, y, 30)) return;
    // Messing-Schild, auf dem die Sterne sitzen
    const w = n * 6 + 5;
    ctx.fillStyle = '#1a0f2c'; ctx.fillRect(x0 - 3, y - 3, w + 2, 10);
    ctx.fillStyle = '#6e4420'; ctx.fillRect(x0 - 2, y - 2, w, 8);
    ctx.fillStyle = '#d08a2a'; ctx.fillRect(x0 - 2, y - 2, w, 1);
    ctx.fillStyle = '#3a2210'; ctx.fillRect(x0 - 2, y + 5, w, 1);
    for (let i = 0; i < n; i++) {
      const sx = x0 + i * 6;
      // sanftes Wippen nacheinander, kein Aufblitzen
      const sy = y + Math.round(Math.sin(t * 1.6 + i * 0.7) * 0.6);
      ctx.fillStyle = '#1a0f2c';
      ctx.fillRect(sx + 1, sy - 1, 3, 5); ctx.fillRect(sx - 1, sy + 1, 7, 2);
      ctx.fillStyle = col;
      ctx.fillRect(sx + 2, sy - 1, 1, 5); ctx.fillRect(sx, sy + 1, 5, 1); ctx.fillRect(sx + 1, sy + 2, 3, 1);
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7; ctx.fillRect(sx + 2, sy, 1, 1); ctx.globalAlpha = 1;
    }
    const gl = this.glanzGlow;
    glow(ctx, x0 + n * 3, y + 1, 10 + n * 2, '255,210,120', 0.06 + Math.min(0.3, gl * 0.15));
    if (gl > 0) {
      ctx.globalAlpha = Math.min(0.3, gl * 0.15);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = this.glanzCol;
      ctx.fillRect(x0 - 2, y - 2, n * 6 + 3, 8);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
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
    const dt = Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    for (let k = 0; k < g.binCount; k++) {
      const a = g.binFlash[k] || 0;
      if (a > (this.lastFlash[k] ?? 0) + 0.3 && FX.level !== 'low' && this.sparks.length < 160) {
        const x0 = L + k * bw, ni = binNeon(g.binMult(k));
        const n = FX.level === 'high' ? 3 : 2; // Runde 27: wenige Funken
        for (let j = 0; j < n; j++) this.sparks.push({ x: x0 + 2 + Math.random() * (bw - 4), y: top + 2, vx: (Math.random() - 0.5) * 18, vy: -30 - Math.random() * 40, life: 0.6 + Math.random() * 0.5, col: j % 3 ? BIN_NEON[ni] : '#fff4b8' });
      }
      this.lastFlash[k] = a;
    }
    for (let k = k0; k <= k1; k++) {
      const x0 = L + k * bw;
      const m = g.binMult(k);
      const hot = g.bins[k] >= 3;
      const star = k === 1 || k === g.binCount - 2;
      const ni = binNeon(m), neon = BIN_NEON[ni];
      const a = g.binFlash[k] || 0;
      ctx.fillStyle = hot ? '#2c1a44' : '#140c22';
      ctx.fillRect(x0 + 1, top, bw - 2, BIN_H);
      const pulse = Math.min(1, 0.45 + 0.08 * Math.sin(t * 1.2 + k * 0.7) + 0.3 * a); // Runde 27: ruhiger
      // Boden-Leiste und Glimmen von unten
      ctx.fillStyle = neon;
      ctx.globalAlpha = pulse;
      ctx.fillRect(x0 + 2, top + BIN_H - 2, bw - 4, 2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 * pulse;
      ctx.drawImage(this.grad(ni), x0 + 1, top, bw - 2, BIN_H);
      if (a > 0) {
        // Treffer: Fach füllt sich mit seiner Farbe, Lichtsäule nach oben, heller Rand
        // Runde 27 (keine grellen Blitze): Fach glimmt in seiner Farbe auf, kurze weiche Säule, Rand in Fach-Farbe
        ctx.globalAlpha = 0.22 * a;
        ctx.fillRect(x0 + 1, top, bw - 2, BIN_H);
        const beam = 22 * a;
        ctx.globalAlpha = 0.35 * a;
        ctx.drawImage(this.grad(hot ? FLASH_HOT : ni), x0 + 1, top - beam, bw - 2, beam);
        ctx.globalAlpha = 0.45 * a;
        ctx.fillRect(x0 + 1, top, bw - 2, 1);
        ctx.fillRect(x0 + 1, top, 1, BIN_H);
        ctx.fillRect(x0 + bw - 2, top, 1, BIN_H);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // Runde 13: Messing-Kante oben am Fach und dunkles Schildchen hinter der Zahl
      ctx.fillStyle = '#6e4420'; ctx.fillRect(x0 + 1, top, bw - 2, 2);
      ctx.fillStyle = a > 0.4 ? '#e8b050' : '#d08a2a'; ctx.fillRect(x0 + 1, top, bw - 2, 1);
      const up = Math.round(3 * a);
      // Runde 31 (Bewertung: Fach-Zahlen winzig): kurze Zahl, so groß wie das Fach erlaubt, dunkles Schild
      const label = binLabel(m), ly = top + (star ? 8 : 13) - up;
      const fs = binFont(ctx, label, bw - 5);
      ctx.font = `${fs}px Silkscreen, monospace`;
      ctx.fillStyle = 'rgba(10,6,18,0.7)';
      ctx.fillRect(x0 + 2, ly - Math.ceil(fs / 2) - 1, bw - 4, fs + 2);
      ctx.fillStyle = a > 0.5 ? '#ffe9b8' : g.px.isHot(k) ? '#ffb36a' : hot ? '#ffe08a' : m >= 1 ? neon : '#9c94b2';
      ctx.fillText(label, x0 + bw / 2, ly);
      if (star) drawSprite(ctx, 'ore', 'shard', t, x0 + bw / 2, top + 19);
    }
    // Trennwände (eine mehr als Fächer)
    for (let k = k0; k <= k1 + 1; k++) {
      const x = L + k * bw;
      const lit = Math.max(g.binFlash[k] || 0, g.binFlash[k - 1] || 0) > 0.45;
      if (posts) drawSprite(ctx, 'plinko_post', lit ? 'lit' : 'normal', t, x, top + BIN_H - 17);
      else { ctx.fillStyle = '#4a2f78'; ctx.fillRect(x, top - 6, 1, BIN_H + 6); }
    }
    // Funken steigen aus getroffenen Fächern und sinken langsam zurück
    if (this.sparks.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt;
        if (p.life <= 0) { this.sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.fillStyle = p.col;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Runde 13: weicher Schatten jeder Kugel auf der Rückwand (leicht nach unten rechts versetzt). */
  renderBallShadows(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    // Runde 14 (Leistung): alle Schatten als wenige Pfade statt drei Rechtecke je Kugel (sieht gleich aus, siehe batch.ts)
    const B = this.shadowBatch;
    for (const b of g.balls) {
      if (!g.inView(b.x, b.y, 16)) continue;
      // runde Pixel-Form: Kreuz aus zwei Rechtecken statt eines Quadrats
      const d = Math.max(2, Math.round(b.r * 1.8)), x = Math.round(b.x - d / 2 + 1.5), y = Math.round(b.y - d / 2 + 2.5);
      B.addShape('rgba(6,3,12,0.32)', [x + 1, y, d - 2, d, x, y + 1, 1, d - 2, x + d - 1, y + 1, 1, d - 2]);
    }
    B.flush(ctx);
  }
  private shadowBatch = new RectBatch();

  /** Trichter über dem Brett. Wird nach den Kugeln gezeichnet: sie fallen unten aus dem Auslauf. */
  /** Einwurf-Schiene mit Schlitten (nur Optik; Lage aus `g.railX()`). */
  renderRail(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    const y = g.boardTop + 1;
    const x0 = Math.round(g.boardLeft + 8), x1 = Math.round(g.boardRight - 8);
    // Schiene: dunkle Eisenstange mit hellem Grat, Halter alle 32 px
    ctx.fillStyle = '#1a1424'; ctx.fillRect(x0, y + 2, x1 - x0, 1);
    ctx.fillStyle = '#5a5470'; ctx.fillRect(x0, y, x1 - x0, 2);
    ctx.fillStyle = '#9c96b8'; ctx.fillRect(x0, y, x1 - x0, 1);
    ctx.fillStyle = '#3a3050';
    for (let x = x0; x <= x1; x += 32) ctx.fillRect(x, y - 4, 2, 4);
    // Schlitten: Holzkasten mit Messingkante, Rädern und leuchtendem Auslauf
    const cx = Math.round(g.railX());
    ctx.fillStyle = '#24180e'; ctx.fillRect(cx - 10, y - 10, 20, 9);
    ctx.fillStyle = '#8a5a2e'; ctx.fillRect(cx - 9, y - 9, 18, 7);
    ctx.fillStyle = '#e0a84a'; ctx.fillRect(cx - 9, y - 9, 18, 1);
    ctx.fillStyle = '#5e3c1c'; ctx.fillRect(cx - 1, y - 8, 2, 6);
    ctx.fillStyle = '#16121e'; ctx.fillRect(cx - 7, y - 2, 4, 4); ctx.fillRect(cx + 3, y - 2, 4, 4);
    ctx.fillStyle = '#8e88a8'; ctx.fillRect(cx - 6, y - 1, 2, 2); ctx.fillRect(cx + 4, y - 1, 2, 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffd25a';
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 3);
    ctx.fillRect(cx - 3, y + 3, 6, 3);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  renderFunnel(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    const drop = g.dropping > 0;
    if (hasSheet('plinko_funnel')) {
      drawSprite(ctx, 'plinko_funnel', drop ? 'lit' : 'idle', t, 0, g.boardTop - 20);
      if (drop) {
        // Schein unter dem Auslauf
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ffd25a';
        const f = 0.75 + 0.25 * Math.sin(t * 3);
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

/** Runde 31: kurze Fach-Zahl („×16K“ statt „×16,2K“, „×1,1M“). */
const BIN_SUF = ['', 'K', 'M', 'B', 'T', 'Q'];
export function binLabel(m: number): string {
  if (!isFinite(m)) return '×∞';
  if (m < 1000) return '×' + fmt(m);
  const tier = Math.min(BIN_SUF.length - 1, Math.floor(Math.log10(m) / 3));
  const v = m / Math.pow(1000, tier), d = v < 10 ? 1 : 0, f = Math.pow(10, d);
  return '×' + (Math.floor(v * f + 1e-9) / f).toString().replace('.', ',') + BIN_SUF[tier];
}
const binFontCache = new Map<string, number>();
/** Größte Schrift (9 … 6 px), in der die Zahl ins Fach passt. */
function binFont(ctx: CanvasRenderingContext2D, label: string, maxW: number): number {
  const key = label + '|' + Math.round(maxW);
  let fs = binFontCache.get(key);
  if (fs === undefined) {
    fs = 6;
    for (const s of [9, 8, 7]) { ctx.font = `${s}px Silkscreen, monospace`; if (ctx.measureText(label).width <= maxW) { fs = s; break; } }
    if (binFontCache.size > 500) binFontCache.clear();
    binFontCache.set(key, fs);
  }
  return fs;
}
