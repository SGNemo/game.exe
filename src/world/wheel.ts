// Runde 15: Glücksrad im Dorf (Welt-Teil). Zahlen und Felder: src/data/wheel.ts, Fenster: src/ui/wheel.ts.
// Drehungen laden sich auf (s.village.radT/radN). Ist der Speicher voll, dreht ein Bewohner von selbst.
// Das Rad selbst wird Pixel für Pixel gemalt (echte Drehung ohne Unschärfe), der Stand kommt aus dem Sheet `gluecksrad`.
import { drawSprite, hasAnim } from '../assets';
import { oreTxt } from '../coins';
import { TOWN_SPEED } from '../data/village';
import { doublePrize, radCap, radMin, segAngle, segAt, QUICK_SECS, SPIN_SECS, wheelPrize, wheelSegments, type WheelPrize, type WheelSeg } from '../data/wheel';
import { isUnlocked } from '../data/unlocks';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import type { Game } from './game';
import type { EnvProp } from './village';

const rnd = Math.random;
const TAU = Math.PI * 2;
/** Rad im Dorf: Radius in Welt-Pixeln und Mitte über dem Boden (passt zum Stand im Sheet, 56×56, Boden unten). */
export const WORLD_R = 15;
const HUB_Y = -34;
/** Gemalte Räder je Drehwinkel (nur die kleinen im Dorf). */
const ROT_STEPS = 120;

export interface WheelSpin { secs: number; from: number; to: number; t: number; seg: number; manual: boolean; lastSeg: number }
export interface WheelResult { seg: WheelSeg; text: string; doubled: boolean; big: boolean }

/** Malt das Rad als Pixel-Bild (2R × 2R). rot = Drehung im Uhrzeigersinn (Bogenmaß). */
export function paintWheel(ctx: CanvasRenderingContext2D, R: number, rot: number, segs: WheelSeg[], t = 0, glow = -1) {
  const n = segs.length, step = TAU / n, size = R * 2;
  const img = ctx.createImageData(size, size);
  const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const cols = segs.map(s => [rgb(s.face), rgb(s.dark)]);
  const cream = rgb('#fff3c8'), gold = rgb('#ffd166'), goldDk = rgb('#a8742a'), ink = rgb('#2a1a30'), white = rgb('#fff2c8'); // Runde 53: hellster Ton warmes Creme, kein Weiß
  const big = R >= 30;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const dx = px + 0.5 - R, dy = py + 0.5 - R, d = Math.hypot(dx, dy);
    if (d > R) continue;
    let c: number[];
    if (d < (big ? 4.5 : 2.2)) c = d < (big ? 2 : 1) ? white : gold; // Nabe
    else if (big && d < 6) c = goldDk;
    else {
      const th = (Math.atan2(dx, -dy) + TAU) % TAU;
      const phi = ((th - rot) % TAU + TAU) % TAU;
      const i = Math.floor(phi / step) % n;
      const edge = Math.min(phi - i * step, (i + 1) * step - phi) * d; // Abstand zur Trennlinie in Pixeln
      const [hi, lo] = cols[i];
      if (edge < (big ? 0.7 : 0.5)) c = cream;
      else if (d > R - (big ? 3 : 1.6)) c = lo; // dunkler Rand: wirkt wie eine Scheibe
      else {
        c = hi;
        // Runde 53: Licht oben links als heller Saum innen am Rand, Schatten unten rechts, feine Körnung
        const lit = -(dx + dy) / (d * 1.4142);
        const k = big && d > R - 6 && lit > 0.25 ? 1.14 : big && d > R - 6 && lit < -0.45 ? 0.88 : 1;
        const grain = big && ((px * 13 + py * 7) % 17 === 0) ? 0.92 : 1;
        if (k !== 1 || grain !== 1) c = [Math.min(255, Math.round(hi[0] * k * grain)), Math.min(255, Math.round(hi[1] * k * grain)), Math.min(255, Math.round(hi[2] * k * grain))];
        // Jackpot glitzert (ein paar wandernde helle Pünktchen, sanft)
        if (segs[i].kind === 'jackpot' && ((px * 7 + py * 3 + Math.floor(t * 3)) % 11 === 0)) c = white;
        // leichte Schattierung: Felder werden zur Mitte hin etwas dunkler
        else if (d < (big ? 12 : 5)) c = [Math.round(hi[0] * 0.85), Math.round(hi[1] * 0.85), Math.round(hi[2] * 0.85)];
      }
      if (i === glow && c !== cream) c = [Math.min(255, c[0] + 40), Math.min(255, c[1] + 40), Math.min(255, c[2] + 40)];
    }
    const o = (py * size + px) * 4;
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  // Stifte am Rand zwischen den Feldern (an ihnen tickt der Zeiger)
  for (let i = 0; i < n; i++) {
    const a = rot + i * step, rr = R - (big ? 1.6 : 0.8);
    const x = Math.floor(R + Math.sin(a) * rr), y = Math.floor(R - Math.cos(a) * rr);
    for (const [ox, oy] of big ? [[0, 0], [-1, 0], [0, -1], [-1, -1]] : [[0, 0]]) {
      const xx = x + ox, yy = y + oy;
      if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
      const o = (yy * size + xx) * 4;
      if (!img.data[o + 3]) continue;
      const c = big && ox === 0 && oy === -1 ? white : ink;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Wie weit der Zeiger gerade von einem Stift weggedrückt wird (0..1), für das Ticken. */
export function pointerKick(rot: number, n = 8): number {
  const step = TAU / n;
  const r = (((-rot) % step) + step) % step; // Weg seit dem letzten Stift
  const near = Math.min(r, step - r) / step;
  return near < 0.12 ? 1 - near / 0.12 : 0;
}

export class Wheel {
  rot = 0;
  spin: WheelSpin | null = null;
  /** letzter Gewinn (für das Fenster und die Info-Blase) */
  last: WheelResult | null = null;
  /** das Fenster hört mit (Ergebnis anzeigen) */
  onResult?: (r: WheelResult) => void;
  private cache = new Map<string, HTMLCanvasElement>();
  private glowT = 0;
  private glowSeg = -1;
  constructor(private g: Game) {}

  private L(id: string) { return this.g.s.upgrades[id] || 0; }
  built() { return this.L('gluecksrad') > 0; }
  segs() { return wheelSegments(this.L('radgold')); }
  cap() { return radCap(this.L('radspeicher')); }
  everySec() { return radMin(this.L('gluecksrad')) * 60 / (1 + TOWN_SPEED * this.L('townhall')); }
  stock() { return this.g.s.village.radN || 0; }
  /** Sekunden bis zur nächsten Drehung (−1 = Speicher voll oder kein Rad). */
  nextIn() { return !this.built() || this.stock() >= this.cap() ? -1 : Math.max(0, this.everySec() - (this.g.s.village.radT || 0)); }

  update(dt: number) {
    if (!this.built()) return;
    const T = this.g.s.village, every = this.everySec();
    T.radT = (T.radT || 0) + dt;
    // Rest mitnehmen (auch bei groben Schritten im Bot); voll = Zeitgeber wartet
    while (T.radT >= every) {
      if ((T.radN || 0) >= this.cap()) { T.radT = every; break; }
      T.radT -= every; T.radN = (T.radN || 0) + 1;
    }
    // Speicher voll: ein Bewohner dreht (nichts geht verloren)
    if (!this.spin && (T.radN || 0) >= this.cap()) this.start(false);
    if (this.glowT > 0) this.glowT -= dt;
    const sp = this.spin;
    if (!sp) return;
    sp.t += dt;
    const k = Math.min(1, sp.t / sp.secs);
    // langsam auslaufen: am Ende tickt es immer zögerlicher (Spannung)
    const e = 1 - Math.pow(1 - k, 3.2);
    this.rot = sp.from + (sp.to - sp.from) * e;
    const now = segAt(this.rot, this.segs().length);
    if (now !== sp.lastSeg) {
      sp.lastSeg = now;
      if (sp.manual && !this.g.headless) sfx('tick', 0.8 + 0.4 * (1 - k));
    }
    if (k >= 1) this.g.runde.zaehl(() => this.finish());
  }

  /** Startet eine Drehung (verbraucht eine gespeicherte). false = keine da oder dreht schon. */
  start(manual: boolean, quick = false): boolean {
    const T = this.g.s.village;
    if (!this.built() || this.spin || (T.radN || 0) <= 0) return false;
    T.radN = (T.radN || 0) - 1;
    const segs = this.segs(), n = segs.length;
    const seg = Math.floor(rnd() * n);
    // Ziel: Feldmitte etwas zufällig verschoben, dazu 4-6 volle Runden
    const jitter = (rnd() - 0.5) * (TAU / n) * 0.7;
    const base = segAngle(seg, n) + jitter;
    let to = this.rot + TAU * (4 + Math.floor(rnd() * 3));
    to += ((base - to) % TAU + TAU) % TAU;
    this.spin = { secs: quick ? QUICK_SECS : SPIN_SECS, from: this.rot, to, t: 0, seg, manual, lastSeg: segAt(this.rot, n) };
    // ohne Grafik (Bot) gleich auswerten
    if (this.g.headless) { this.rot = to % TAU; this.finish(); }
    else if (manual) sfx('riser', 0.8);
    return true;
  }

  private finish() {
    const sp = this.spin!;
    this.spin = null;
    this.rot = ((this.rot % TAU) + TAU) % TAU;
    const g = this.g, T = g.s.village, s = g.s, l = this.L('gluecksrad');
    const seg = this.segs()[sp.seg];
    const doubled = (T.radX2 || 0) > 0 && seg.kind !== 'double' && seg.kind !== 'again';
    if (doubled) T.radX2 = 0;
    let p: WheelPrize = wheelPrize(seg.kind, l);
    if (doubled) p = doublePrize(p);
    T.radSpins = (T.radSpins || 0) + 1;
    const x = this.find()?.x ?? 0, y = GROUND_Y + HUB_Y;
    const rate = Math.max(1, s.oreRate);
    const parts: string[] = [];
    if (p.packs) { s.packs += p.packs; g.emit('pack'); parts.push(p.packs > 1 ? `${p.packs} Packs` : 'ein Pack'); }
    if (p.oreSec) { const v = rate * p.oreSec; g.addOre(v, x, y, true); parts.push(`+${oreTxt(v)}`); }
    if (p.balls) { const v = Math.max(1, g.px.avgBall); g.rainBalls(p.balls, v * p.balls); parts.push(`${p.balls} Kugeln`); }
    if (p.shards) {
      if (isUnlocked(s, 'packs')) { g.addShards(p.shards, x, y); parts.push(`${p.shards} Splitter`); }
      else { const v = rate * 20 * p.shards; g.addOre(v, x, y, true); parts.push(`+${oreTxt(v)}`); }
    }
    if (p.keys) { s.gamble.keys = (s.gamble.keys || 0) + p.keys; parts.push(p.keys > 1 ? `${p.keys} Schlüssel` : 'ein Schlüssel'); }
    if (p.coins) {
      let got = 0;
      for (let k = 0; k < p.coins; k++) if (g.px.addCoin(x + (k - p.coins / 2) * 4, y)) got++;
      if (!got) { const v = rate * 15 * p.coins; g.addOre(v, x, y, true); parts.push(`+${oreTxt(v)}`); } else parts.push(`${got} Automaten-Münzen`);
    }
    if (p.rushSec) { g.village.rush(p.rushSec); parts.push(`${fmt(p.rushSec)} s Kuchen-Rausch`); }
    if (p.again) { T.radN = (T.radN || 0) + 1; parts.push('noch eine Drehung!'); }
    if (p.double) { T.radX2 = 1; parts.push('der nächste Gewinn zählt doppelt'); }
    if (seg.kind === 'jackpot') T.radJack = (T.radJack || 0) + 1;
    const big = seg.kind === 'jackpot' || seg.kind === 'pack' || doubled;
    const text = `${doubled ? '×2! ' : ''}${parts.join(' · ')}`;
    this.last = { seg, text, doubled, big };
    this.glowSeg = sp.seg; this.glowT = 2.5;
    if (g.headless) return;
    // kleine Feier am Rad (sanft: Sterne und Münzen, kein Aufblitzen)
    g.village.burst(x, HUB_Y, big ? 26 : 12);
    g.float(x, y - WORLD_R - 6, seg.kind === 'jackpot' ? 'JACKPOT!' : seg.name, seg.color, seg.kind === 'jackpot' ? 10 : 8);
    if (sp.manual) sfx(seg.kind === 'jackpot' ? 'legendary' : big ? 'chime' : 'win');
    else g.rewards?.toast({ text: `Glücksrad: ${seg.name}`, sub: `${text} · ein Bewohner hat gedreht`, color: seg.color, life: 3.5, quiet: !big, keep: big });
    this.onResult?.(this.last);
  }

  private find(): EnvProp | undefined { return this.g.village.props.find(p => p.kind === 'gluecksrad'); }

  /** Stand und Rad im Dorf zeichnen (ctx steht auf Bodenhöhe). */
  draw(ctx: CanvasRenderingContext2D, p: EnvProp, pal?: unknown) {
    const x = Math.round(p.x);
    if (hasAnim('gluecksrad', 'stand')) drawSprite(ctx, 'gluecksrad', 'stand', this.g.time + p.x * 0.01, x, -28, pal ? { pal: pal as never } : undefined);
    else { ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x - 2, HUB_Y, 4, -HUB_Y); ctx.fillRect(x - 16, -4, 32, 4); }
    const segs = this.segs();
    const q = Math.round((((this.rot % TAU) + TAU) % TAU) / TAU * ROT_STEPS) % ROT_STEPS;
    const glow = this.glowT > 0 && !this.spin ? this.glowSeg : -1;
    const jack = segs.some(s => s.kind === 'jackpot');
    const key = `${segs.map(s => s.kind[0] + s.kind[1]).join('')}|${q}|${glow}|${jack ? Math.floor(this.g.time * 3) % 11 : 0}`;
    let cv = this.cache.get(key);
    if (!cv) {
      if (this.cache.size > 400) this.cache.clear();
      cv = document.createElement('canvas');
      cv.width = cv.height = WORLD_R * 2;
      paintWheel(cv.getContext('2d')!, WORLD_R, q / ROT_STEPS * TAU, segs, this.g.time, glow);
      this.cache.set(key, cv);
    }
    ctx.drawImage(cv, x - WORLD_R, HUB_Y - WORLD_R);
    // Zeiger oben (wird von den Stiften kurz zur Seite gedrückt)
    const kick = this.spin ? Math.round(pointerKick(this.rot, segs.length) * 2) : 0;
    const px0 = x - kick, py = HUB_Y - WORLD_R - 3;
    ctx.fillStyle = '#2a1a30'; ctx.fillRect(px0 - 3, py - 1, 6, 3); ctx.fillRect(px0 - 2, py + 2, 4, 2); ctx.fillRect(px0 - 1, py + 4, 2, 1);
    ctx.fillStyle = '#ff5f6d'; ctx.fillRect(px0 - 2, py, 4, 2); ctx.fillRect(px0 - 1, py + 2, 2, 2);
    ctx.fillStyle = '#ffc0c8'; ctx.fillRect(px0 - 2, py, 1, 1);
    // gespeicherte Drehungen als kleine Lämpchen unter dem Rad
    const n = this.stock(), cap = this.cap();
    for (let i = 0; i < cap; i++) {
      const lx = x - (cap - 1) * 2 + i * 4;
      ctx.fillStyle = '#2a1a30'; ctx.fillRect(lx - 1, -9, 3, 3);
      ctx.fillStyle = i < n ? '#ffd166' : '#5a4a6a'; ctx.fillRect(lx, -8, 1, 1);
    }
  }
}
