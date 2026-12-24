/**
 * Runde 54 (Wunsch der Person: weniger Hektik, mehr Wirkung): wenige große Momente klar herausheben, Kleines leiser.
 * - `schlag`: ein großer Treffer bekommt eine breite Pixel-Druckwelle, schwere Brocken und einen tiefen Ton.
 *   Höchstens einer je `SCHLAG_PAUSE`; kurz danach schweigen kleine Ringe, Lichter und Wörter (`ruhe`).
 * - `kauf`: ein Upgrade läuft als Welle durch die Mine (Krümel jubeln, wenn sie ankommt) oder Reihe für Reihe
 *   durchs Nagelbrett. Nach wichtigen Käufen schlagen die Krümel eine Weile sichtbar schwerer zu.
 * - `klein`: Budget für kleine Ringe und Lichter (früher spät im Spiel über 30 je Sekunde).
 * Nur Optik und Ton: ohne Grafik (Bot) passiert nichts, kein `rnd()`, keine Spielwerte.
 */
import { BLOCK } from './field';
import { sfx, type SfxName } from '../sfx';
import { fxN } from './fx';
import { bodyOf, rimOf, shineOf } from './breakfx';
import { ringPixels } from './pixelfx';
import type { Game } from './game';

export const SCHLAG_PAUSE = 4, SCHLAG_PAUSE_GROSS = 1.5, RUHE_SEC = 0.9;
export const KLEIN_RING = 20, KLEIN_LICHT = 10;
/** kleine Ringe / Lichter je Sekunde im ganzen Bild und wie viele auf einmal gehen */
export const RINGE_JE_SEK = 4, LICHTER_JE_SEK = 8, KLEIN_STOSS = 3;
/** Ab dieser Krit-Chance ist ein Krit nichts Besonderes mehr: das Wort fällt weg, der Treffer bleibt. */
export const KRIT_WORT_BIS = 0.2;
export const KAUF_PAUSE = 1.2, KRAFT_SEC = 20, BISS_JE_SEK = 5;
const WELLE_SEC = 1.1, SCHLAG_SEC = 0.75, GLANZ_SEC = 0.8;

/** Nachfüllender Topf: rein, damit prüfbar. Gibt den neuen Füllstand und ob etwas durchkommt. */
export class Topf {
  n: number;
  constructor(private rate: number, private max: number) { this.n = max; }
  step(dt: number) { this.n = Math.min(this.max, this.n + dt * this.rate); }
  take(): boolean { if (this.n < 1) return false; this.n--; return true; }
}
/** Darf jetzt ein großer Treffer kommen? Größere (Stufe 2) dürfen früher als normale. */
export function schlagFrei(seit: number, stufe: number): boolean { return seit >= (stufe >= 2 ? SCHLAG_PAUSE_GROSS : SCHLAG_PAUSE); }
/** Wellenfront 0–1: läuft schnell los und wird weich langsamer. */
export function front(u: number): number { const v = 1 - Math.max(0, Math.min(1, u)); return 1 - v * v; }

interface Schlag { x: number; y: number; col: string; r: number; t: number }
interface Welle { x: number; y: number; r: number; t: number; col: string; stark: boolean; brett: boolean; alt: number }

export class Wucht {
  private schlaege: Schlag[] = [];
  private wellen: Welle[] = [];
  private seit = 99;
  private seitKauf = 99;
  private stille = 0;
  private kraft = 0;
  private ringe = new Topf(RINGE_JE_SEK, KLEIN_STOSS);
  private lichter = new Topf(LICHTER_JE_SEK, KLEIN_STOSS);
  private bisse = new Topf(BISS_JE_SEK, 2);
  /** Krümel, die die Kauf-Welle gerade erreicht hat -> Restzeit des Glanzes */
  private glanz = new Map<Game['krumel'][number], number>();
  constructor(private g: Game) {}

  /** Kurz nach einem großen Treffer schweigt der Kleinkram. */
  get ruhe() { return this.stille > 0; }

  klein(art: 'ring' | 'licht', x: number, y: number): boolean {
    const g = this.g;
    if (g.headless || !g.onScreen(x, y)) return false;
    return !this.ruhe && (art === 'ring' ? this.ringe : this.lichter).take();
  }

  /** Großer Treffer. false = gerade war schon einer, dann zeigt der Aufrufer seinen normalen Effekt. */
  schlag(x: number, y: number, col: string, stufe = 1, ton: [SfxName, number] = ['wucht', stufe >= 2 ? 0.85 : 1]): boolean {
    const g = this.g;
    if (g.headless || !g.onScreen(x, y) || g.fogAt(x, y) || !schlagFrei(this.seit, stufe)) return false;
    this.seit = 0; this.stille = RUHE_SEC;
    this.schlaege.push({ x, y, col, r: stufe >= 2 ? BLOCK * 3.6 : BLOCK * 2.4, t: 0 });
    this.brocken(x, y, col, fxN(stufe >= 2 ? 14 : 9), 1);
    sfx(ton[0], ton[1]);
    return true;
  }

  /** Ein Kauf wird in der Welt sichtbar. stark = neu, Meilenstein oder voll ausgebaut. */
  kauf(ort: 'mine' | 'brett', stark: boolean) {
    const g = this.g;
    if (g.headless) return;
    if (stark && ort === 'mine') this.kraft = KRAFT_SEC;
    if (this.seitKauf < KAUF_PAUSE) return;
    this.seitKauf = 0;
    if (ort === 'brett') this.wellen.push({ x: 0, y: g.boardTop, r: g.binTop - g.boardTop, t: 0, col: '#ffd890', stark, brett: true, alt: 0 });
    else {
      // vom Schacht aus so weit, wie gerade Krümel zu sehen sind
      let r = BLOCK * 4;
      for (const k of g.krumel) if (k.mode !== 'sleep' && g.onScreen(k.x, k.y)) r = Math.max(r, Math.hypot(k.x, k.y) + BLOCK);
      this.wellen.push({ x: 0, y: 0, r, t: 0, col: '#ffd890', stark, brett: false, alt: 0 });
    }
    if (stark) { this.stille = RUHE_SEC; sfx('wucht', 1.25); }
  }

  /** Nach einem wichtigen Kauf: beim Biss springt ein schwerer Brocken weg statt nur Staub. */
  biss(x: number, y: number, col: string) {
    if (this.kraft <= 0 || this.g.headless || this.ruhe || !this.g.onScreen(x, y) || !this.bisse.take()) return;
    this.brocken(x, y, col, 2, 0.6);
  }

  private brocken(x: number, y: number, col: string, n: number, k: number) {
    const R = Math.random, c = bodyOf(/^#[0-9a-f]{6}$/i.test(col) ? col : '#a9a6b8');
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, sz = 2 + Math.floor(R() * 3 * k);
      this.g.push({
        k: 'chunk', x: x + (R() - 0.5) * 10 * k, y: y + (R() - 0.5) * 8 * k, vx: s * (25 + R() * 85) * k, vy: -(90 + R() * 110) * k,
        life: 1.2 + R() * 0.5, max: 1.7, color: c, size: sz, h: Math.max(2, sz - (R() < 0.4 ? 1 : 0)), rim: rimOf(c), shine: shineOf(c), grav: 460,
      });
    }
  }

  update(dt: number) {
    const g = this.g;
    if (g.headless) return;
    this.seit += dt; this.seitKauf += dt;
    this.stille = Math.max(0, this.stille - dt); this.kraft = Math.max(0, this.kraft - dt);
    this.ringe.step(dt); this.lichter.step(dt); this.bisse.step(dt);
    for (const s of this.schlaege) s.t += dt;
    if (this.schlaege.length) this.schlaege = this.schlaege.filter(s => s.t < SCHLAG_SEC);
    for (const [k, t] of this.glanz) if (t > dt) this.glanz.set(k, t - dt); else this.glanz.delete(k);
    for (const w of this.wellen) {
      w.t += dt;
      const r = w.r * front(w.t / WELLE_SEC);
      if (w.brett) { for (const p of g.pegs) if (p.y - w.y > w.alt && p.y - w.y <= r) { p.lit = Math.max(p.lit, w.stark ? 1 : 0.6); p.hue = w.col; } }
      else for (const k of g.krumel) {
        if (k.mode === 'sleep') continue;
        const d = Math.hypot(k.x - w.x, k.y - w.y);
        if (d <= w.alt || d > r) continue;
        this.glanz.set(k, GLANZ_SEC);
        k.party = Math.max(k.party, w.stark ? 1 : 0.5);
      }
      w.alt = r;
    }
    if (this.wellen.length) this.wellen = this.wellen.filter(w => w.t < WELLE_SEC);
  }

  /** Löcher in der Dunkelheit: der große Treffer und die Krümel, die die Welle gerade erreicht. */
  lights(): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const s of this.schlaege) { const k = 1 - s.t / SCHLAG_SEC; out.push([s.x, s.y, s.r * 1.3, 0.5 * k]); }
    return out;
  }

  get aktiv() { return this.schlaege.length > 0 || this.wellen.length > 0 || this.glanz.size > 0; }

  /** Auf der Text-Ebene über der Dunkelheit (Welt-Koordinaten): sonst ginge alles im dunklen Tiefen-Bild unter. */
  render(ctx: CanvasRenderingContext2D) {
    const weit = this.g.zoom < 2 ? 1 : 0; // weit herausgezoomt etwas breiter, sonst unsichtbar dünn
    // Druckwelle: dunkler Rand außen, breite farbige Front, gepunkteter Nachzug; in Stufen leiser, kein Blitz
    for (const s of this.schlaege) {
      const u = s.t / SCHLAG_SEC, r = Math.round(4 + (s.r * (1 + weit * 0.5) - 4) * front(u)), a = Math.ceil((1 - u) * 4) / 4;
      kreis(ctx, s.x, s.y, r + 1, 1, 3 + weit, '#120c1c', 0.7 * a);
      kreis(ctx, s.x, s.y, r, 1, 2 + weit, s.col, 0.75 * a);
      if (r > 12) kreis(ctx, s.x, s.y, r - 6, 3, 2, s.col, 0.5 * a);
    }
    // Kauf-Welle: Perlenkette aus Pixeln, die vom Schacht nach außen läuft
    for (const w of this.wellen) {
      if (w.brett || w.alt < 4) continue;
      const a = Math.ceil((1 - w.t / WELLE_SEC) * 4) / 4;
      kreis(ctx, w.x, w.y, Math.round(w.alt), 5, 2 + weit, w.col, (w.stark ? 0.7 : 0.4) * a);
      if (w.stark) kreis(ctx, w.x, w.y, Math.round(w.alt) - 7, 9, 2, w.col, 0.4 * a);
    }
    // Pfeil nach oben über jedem Krümel, den die Welle erreicht: „stärker“
    for (const [k, t] of this.glanz) {
      if (!this.g.inView(k.x, k.y, 20)) continue;
      const u = 1 - t / GLANZ_SEC, x = Math.round(k.x), y = Math.round(k.y - 17 - u * 5);
      ctx.globalAlpha = Math.min(1, Math.ceil((1 - u) * 4) / 2);
      for (const [c, d] of [['#120c1c', 1], ['#e0a050', 0]] as const) {
        ctx.fillStyle = c;
        ctx.fillRect(x - d, y - d, 1 + 2 * d, 1 + 2 * d); ctx.fillRect(x - 1 - d, y + 1 - d, 3 + 2 * d, 1 + 2 * d);
        ctx.fillRect(x - 2 - d, y + 2 - d, 5 + 2 * d, 1 + 2 * d); ctx.fillRect(x - 1 - d, y + 3 - d, 3 + 2 * d, 3 + 2 * d);
      }
      ctx.fillStyle = '#ffe2a0';
      ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x - 2, y + 2, 1, 1); ctx.fillRect(x - 1, y + 3, 1, 3);
    }
    ctx.globalAlpha = 1;
  }
}

function kreis(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, gap: number, size: number, col: string, a: number) {
  const x0 = Math.round(x - size / 2), y0 = Math.round(y - size / 2);
  ctx.globalAlpha = a; ctx.fillStyle = col;
  ctx.beginPath();
  for (const [px, py] of ringPixels(r, gap)) ctx.rect(x0 + px, y0 + py, size, size);
  ctx.fill();
}
