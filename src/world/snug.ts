/**
 * Runde 18 „Untergrund noch gemütlicher“: reine Optik, ändert nichts am Spiel (läuft nur beim Zeichnen).
 * - Nebelschwaden: ziehen langsam über den Glühwurm-See und über die Pfützen der Rinnsale.
 * - Glühwürmchen-Schwärme: an manchen Rinnsalen tanzen ein paar Glühwürmchen ruhig umher (sanftes Leuchten, kein Blinken).
 * - Pilzlichter: kleine leuchtende Pilze auf Höhlenböden, das Licht atmet langsam.
 * - Am Feuer: rastende Krümel wärmen die Hände oder halten eine dampfende Tasse.
 * - Regen im Schacht: regnet es über dem Dorf, tropft es durch den Schacht nach unten, danach tropft es noch eine Weile nach.
 * - Seiten-Areale: Lichterkette mit Wimpeln unter der festen Felslinie und ein Wegweiser zur Mitte.
 * Die Orte sind rein (`shroomLightAt`, `swarmAt`, `arealLightAt`) und getestet.
 */
import type { Game, Krumel } from './game';
import { BLOCK, CHASM, GROUND_Y, SHAFT_ROWS } from './field';
import { h3 } from './ambience';
import { glow, glowPx, type GlowTone } from './glow';
import { FX } from './fx';

/** Ungefähr jede wievielte passende Bodenstelle Pilzlichter hat. */
export const SHROOM_EVERY = 14;
/** Pilzlichter erst ab dieser Tiefe (m): ganz oben ist es noch hell genug. */
export const SHROOM_DEPTH = 6;
/** Ungefähr jedes wievielte Rinnsal einen Glühwürmchen-Schwarm hat. */
export const SWARM_EVERY = 2;
/** So viele Glühwürmchen hat ein Schwarm. */
export const SWARM_SIZE = 7;
/** Regen-Tropfen gleichzeitig im Schacht (bei vollem Regen). */
export const RAIN_DROPS = 22;

type Free = (x: number, y: number) => boolean;

/** Farben der Pilzlichter: Hut, Hut-Licht, Glanz-Ton. */
export const SHROOM_KINDS: { id: string; cap: string; lit: string; tone: GlowTone }[] = [
  { id: 'tuerkis', cap: '#2f9c9a', lit: '#8ff5e6', tone: 'cool' },
  { id: 'rosa', cap: '#a44a8c', lit: '#ffb0e4', tone: 'pink' },
  { id: 'moos', cap: '#5e9a3e', lit: '#c8f59a', tone: 'moss' },
  { id: 'bernstein', cap: '#b0682a', lit: '#ffd38a', tone: 'warm' },
];

/**
 * Pilzlichter an Zelle (x, y)? Offene Zelle mit Fels darunter, ab `SHROOM_DEPTH` Metern.
 * Gibt die Art (Index in `SHROOM_KINDS`) oder -1. Rein: fest je Ort und Tiefe.
 */
export function shroomLightAt(x: number, y: number, depth: number, meters: number, free: Free, rock: Free): number {
  if (meters < SHROOM_DEPTH || !free(x, y) || !rock(x, y + 1)) return -1;
  if (h3(x, depth, 91) * SHROOM_EVERY >= 1) return -1;
  // tiefer eher die kühlen Farben, oben eher Moos und Bernstein
  const r = h3(x, depth, 92), deep = Math.min(1, meters / 120);
  return r < 0.35 - deep * 0.2 ? 2 : r < 0.5 - deep * 0.25 ? 3 : r < 0.75 ? 0 : 1;
}

/** Hat das Rinnsal mit diesem Saatwert einen Glühwürmchen-Schwarm? Rein. */
export function swarmAt(seed: number): boolean {
  return h3(seed, 7, 93) * SWARM_EVERY < 1;
}

/**
 * Lichterkette im Areal: offene Zelle, darüber die feste Felslinie. Gibt die Glühbirnen-Farbe (0..3) oder -1,
 * wenn hier keine Birne hängt (jede zweite Zelle hängt eine). Rein.
 */
export function arealLightAt(x: number, y: number, open: Free, fixed: Free): number {
  if (!open(x, y) || !fixed(x, y - 1)) return -1;
  return x % 2 === 0 ? Math.floor(h3(x, y, 94) * 4) : -1;
}

const BULB = ['255,190,110', '255,150,200', '150,210,255', '190,240,140'];
const BULB_TONE: GlowTone[] = ['warm', 'pink', 'cool', 'moss'];
const FLAG = ['#c4564a', '#e0b04a', '#4a8ac4', '#5ea05a', '#a45ac4'];

export class Snug {
  /** Aus, um alt und neu zu vergleichen (`game.snug.on = false`). */
  on = true;
  constructor(private g: Game) {}

  // ---------------- Nebelschwaden ----------------

  /**
   * Nebelschwaden über einer Wasserfläche (x0..x1, Wasseroberfläche bei top): drei Bänder aus flachen Streifen,
   * die langsam seitwärts ziehen und sanft dichter und dünner werden. Rein aus der Zeit.
   */
  drawMist(ctx: CanvasRenderingContext2D, x0: number, x1: number, top: number, t: number, strength = 1) {
    if (!this.on || FX.glow <= 0) return;
    const w = x1 - x0;
    if (w < 8) return;
    const seed = Math.floor(x0 / BLOCK) * 13 + Math.floor(top / BLOCK);
    for (let b = 0; b < 3; b++) {
      const s = h3(seed, b, 95);
      const breathe = 0.6 + 0.4 * Math.sin(t * (0.12 + s * 0.08) + s * 6);
      const a = (0.12 + 0.05 * (2 - b)) * breathe * strength;
      const y = Math.round(top - 2 - b * 4 - s * 2);
      const len = Math.round(w * (0.35 + s * 0.3));
      const speed = 2 + s * 3;
      // Band wandert über das Wasser und kommt auf der anderen Seite wieder
      const span = w + len;
      const head = x0 - len + ((t * speed * (b % 2 ? -1 : 1) + s * span) % span + span) % span;
      for (let p = 0; p < 4; p++) {
        // jedes Band aus 4 versetzten Streifen: weiche, pixelige Ränder
        const px = Math.max(x0, Math.round(head + p * len * 0.12));
        const pe = Math.min(x1, Math.round(head + len - p * len * 0.1));
        if (pe - px < 2) continue;
        ctx.fillStyle = `rgba(200,215,240,${(a * (p === 0 ? 0.6 : 1)).toFixed(3)})`;
        ctx.fillRect(px, y - (p & 1), pe - px, p === 1 ? 3 : 2);
      }
    }
  }

  // ---------------- Glühwürmchen an Rinnsalen ----------------

  /** Kleiner Schwarm um die Pfütze eines Rinnsals: ruhige Achter-Bahnen, sanftes An- und Abschwellen. */
  drawSwarm(ctx: CanvasRenderingContext2D, x: number, bot: number, t: number, seed: number) {
    if (!this.on || !swarmAt(seed)) return;
    const n = FX.count > 0.6 ? SWARM_SIZE : FX.count > 0.3 ? 4 : 2;
    for (let k = 0; k < n; k++) {
      const s = h3(seed, k, 96), s2 = h3(seed, k, 97);
      const fx = x + Math.sin(t * (0.35 + s * 0.3) + s * 9) * (8 + s * 10);
      const fy = bot - 8 - s2 * 18 + Math.sin(t * (0.6 + s2 * 0.4) * 2 + s * 4) * 3;
      // langsam atmen statt blinken: nie ganz aus
      const a = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * (0.5 + s * 0.4) + s * 11));
      const px = Math.round(fx), py = Math.round(fy);
      ctx.fillStyle = `rgba(235,255,160,${a.toFixed(2)})`;
      ctx.fillRect(px, py, 1, 1);
      if (s > 0.5) { ctx.fillStyle = `rgba(200,255,120,${(a * 0.4).toFixed(2)})`; ctx.fillRect(px - 1, py, 1, 1); } // Schweif
      glowPx(ctx, px + 0.5, py + 0.5, 7, 'moss', a * 0.8);
    }
    this.g.ambience.lights.push([x, bot - 14, 22]);
  }

  // ---------------- Pilzlichter ----------------

  /** 1 bis 3 kleine Pilze auf dem Boden einer Zelle, mit ruhig atmendem Licht. */
  drawShrooms(ctx: CanvasRenderingContext2D, L: number, floor: number, kind: number, t: number, seed: number) {
    const def = SHROOM_KINDS[kind];
    const n = 1 + Math.floor(h3(seed, 3, 98) * 3);
    const breathe = 0.75 + 0.25 * Math.sin(t * 0.7 + seed * 0.37);
    let cx = L + 3 + Math.floor(h3(seed, 1, 98) * 5);
    for (let i = 0; i < n; i++) {
      const tall = i === 0 ? 3 + Math.floor(h3(seed, i, 99) * 2) : 2 + Math.floor(h3(seed, i, 99) * 2);
      const big = i === 0;
      // Stiel
      ctx.fillStyle = '#d8cdb8';
      ctx.fillRect(cx, floor - tall, 1, tall);
      // Hut
      ctx.fillStyle = def.cap;
      ctx.fillRect(cx - (big ? 2 : 1), floor - tall - 1, big ? 5 : 3, 1);
      if (big) ctx.fillRect(cx - 1, floor - tall - 2, 3, 1);
      // leuchtende Punkte auf dem Hut
      ctx.fillStyle = def.lit;
      ctx.globalAlpha = breathe;
      ctx.fillRect(cx, floor - tall - (big ? 2 : 1), 1, 1);
      if (big) ctx.fillRect(cx - 2, floor - tall - 1, 1, 1);
      ctx.globalAlpha = 1;
      glowPx(ctx, cx + 0.5, floor - tall - 1, big ? 9 : 6, def.tone, 0.45 * breathe);
      cx += 3 + Math.floor(h3(seed, i, 100) * 3);
    }
    this.g.ambience.lights.push([L + 8, floor - 4, 20]);
  }

  // ---------------- Krümel am Feuer ----------------

  /**
   * Rastender Krümel am Feuer: hält die Hände zur Wärme (mit leichtem Reiben) oder eine dampfende Tasse.
   * Wird nach dem Krümel gezeichnet; (x, cy) = Mitte der Figur, fh = Bildhöhe.
   */
  drawAtFire(ctx: CanvasRenderingContext2D, k: Krumel, x: number, cy: number, fh: number, t: number) {
    if (!this.on || k.seatFire === undefined || k.seatFire !== k.seatFire) return;
    const dir = k.seatFire < x ? -1 : 1;
    const mug = h3(k.phase * 7.3, 2, 101) < 0.4;
    const hy = Math.round(cy + fh * 0.12);
    if (mug) {
      // Tasse vor dem Bauch, wird ab und zu zum Mund gehoben
      const sip = Math.max(0, Math.sin(t * 0.5 + k.phase * 3) - 0.85) * 6.7; // 0..1, selten
      const mx = Math.round(x + dir * 4), my = Math.round(hy - sip * 3);
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(mx - 1, my, 3, 3);
      ctx.fillStyle = '#b54a3a';
      ctx.fillRect(mx - 1, my + 1, 3, 1); // Streifen
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(mx + (dir > 0 ? 2 : -2), my + 1, 1, 1); // Henkel
      ctx.fillStyle = '#f0c8a0';
      ctx.fillRect(mx - (dir > 0 ? 2 : -2), my + 1, 1, 1); // Hand
      // Dampf: zwei kleine Schwaden steigen langsam
      if (FX.count > 0.2) for (let i = 0; i < 3; i++) {
        const u = (t * 0.3 + i / 3 + k.phase) % 1;
        const sx = mx + Math.round(Math.sin(u * 6 + i * 2) * 1.5), sy = my - 1 - Math.round(u * 8);
        ctx.fillStyle = `rgba(240,240,250,${(0.7 * (1 - u)).toFixed(2)})`;
        ctx.fillRect(sx, sy, 1, 1);
      }
    } else {
      // Hände zum Feuer: zwei kleine Hände vor dem Körper, die sich ruhig reiben (mit dunkler Kante, damit man sie sieht)
      const rub = Math.sin(t * 3 + k.phase * 5) > 0.4 ? 1 : 0;
      const hx = Math.round(x + dir * 8) - (dir < 0 ? 2 : 0);
      for (const [oy, ox] of [[-2 - rub, 0], [1 + rub, dir]] as const) {
        ctx.fillStyle = '#5a3a28';
        ctx.fillRect(hx + ox - 1, hy + oy - 1, 4, 4); // dunkle Kante
        ctx.fillStyle = '#ffe2bc';
        ctx.fillRect(hx + ox, hy + oy, 2, 2);
        ctx.fillStyle = '#ffb070';
        ctx.fillRect(hx + ox + (dir > 0 ? 1 : 0), hy + oy, 1, 2); // vom Feuer angeleuchtet
      }
      // ab und zu steigt ein warmes Fünkchen zwischen den Händen auf
      const u = (t * 0.4 + k.phase) % 1;
      if (u < 0.5 && FX.count > 0.2) {
        ctx.fillStyle = `rgba(255,200,120,${(0.7 * (1 - u * 2)).toFixed(2)})`;
        ctx.fillRect(hx + (dir > 0 ? 2 : 0), Math.round(hy - 4 - u * 10), 1, 1);
      }
    }
    glow(ctx, x + dir * 4, hy, 7, '255,170,90', 0.18);
  }

  // ---------------- Regen im Schacht ----------------

  /** Tropfen fallen durch den Schacht bis zum ersten Block; danach tropft es noch eine Weile nach (`weather.wet`). */
  renderRain(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time, w = g.weather;
    if (!this.on || !w) return;
    const rainy = w.id === 'regen' || w.id === 'gewitter' || w.id === 'sturm';
    const amt = rainy ? Math.max(0.35, w.wet) : w.wet * 0.5;
    if (amt < 0.04) return;
    const x0 = f.shaftX0, x1 = f.shaftX1;
    if (x1 < v.x0 || x0 > v.x1 || GROUND_Y > v.y1) return;
    const n = Math.max(1, Math.round(RAIN_DROPS * amt * Math.min(1, FX.count + 0.3)));
    const colOf = (x: number) => Math.floor((x - f.left) / BLOCK);
    const bottomOf = (x: number) => {
      // erster Block unter dem Schacht in dieser Spalte (höchstens 24 Reihen tief suchen)
      const c = colOf(x);
      for (let r = 0; r < Math.min(f.rows, 24); r++) {
        const i = f.at(c, r);
        if (i < 0 || f.isAlive(i) || f.solid[i]) return r * BLOCK;
      }
      return Math.min(f.rows, 24) * BLOCK;
    };
    // nasse Schacht-Wände: dunkle Streifen mit einem ruhig wandernden Glanz
    ctx.fillStyle = `rgba(20,30,60,${(0.25 * amt).toFixed(2)})`;
    ctx.fillRect(x0, GROUND_Y, 2, SHAFT_ROWS * BLOCK);
    ctx.fillRect(x1 - 2, GROUND_Y, 2, SHAFT_ROWS * BLOCK);
    for (let s = 0; s < 2; s++) {
      const u = (t * 0.15 + s * 0.5) % 1;
      ctx.fillStyle = `rgba(190,215,255,${(0.35 * amt * Math.sin(u * Math.PI)).toFixed(2)})`;
      ctx.fillRect(s ? x1 - 2 : x0 + 1, Math.round(GROUND_Y + u * SHAFT_ROWS * BLOCK), 1, 3);
    }
    for (let k = 0; k < n; k++) {
      const s = h3(k, 3, 102), s2 = h3(k, 5, 102);
      const x = Math.round(x0 + 3 + s * (x1 - x0 - 6));
      const bot = bottomOf(x);
      const len = bot - GROUND_Y;
      if (len < 8) continue;
      const fall = 0.9 + s2 * 0.6; // s je Durchgang
      const P = len / 140 + 0.6 + s2; // Fallzeit + Pause, damit nicht alle gleichzeitig ankommen
      const ph = (t + s * 17) % (P * fall);
      const tf = len / 140;
      if (ph < tf) {
        const y = Math.round(GROUND_Y + (ph / tf) * len);
        if (y < v.y0 - 4 || y > v.y1 + 4) continue;
        ctx.fillStyle = 'rgba(160,200,255,0.4)';
        ctx.fillRect(x, y - 3, 1, 3); // Schweif
        ctx.fillStyle = 'rgba(200,225,255,0.75)';
        ctx.fillRect(x, y, 1, 2);
        ctx.fillStyle = 'rgba(240,250,255,0.95)';
        ctx.fillRect(x, y + 2, 1, 1);
      } else if (ph < tf + 0.25) {
        // Spritzer am Boden
        const u = (ph - tf) / 0.25, a = (0.6 * (1 - u)).toFixed(2);
        ctx.fillStyle = `rgba(200,225,255,${a})`;
        ctx.fillRect(Math.round(x - 1 - u * 3), Math.round(bot - 1 - Math.sin(u * Math.PI) * 3), 1, 1);
        ctx.fillRect(Math.round(x + 1 + u * 3), Math.round(bot - 1 - Math.sin(u * Math.PI) * 3), 1, 1);
        ctx.fillRect(x - 1, bot - 1, 3, 1);
      }
    }
  }

  // ---------------- Seiten-Areale ----------------

  /** Lichterkette mit Wimpeln unter der festen Felslinie der offenen Areale und ein Wegweiser zur Mitte. */
  renderAreal(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    if (!this.on || !f.wing) return;
    const r0 = Math.max(1, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.ceil(v.y1 / BLOCK));
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    if (r0 > r1 || c0 > c1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return;
    for (const k of [0, 1] as const) {
      if (!f.wing.open[k] || !f.arealOf(k === 0 ? -1 : 1)) continue;
      const sd = k === 0 ? -1 : 1;
      const inA = (x: number, y: number) => x >= 0 && x < f.cols && y >= 0 && y < f.rows && f.side(x, y) === sd;
      const fixed = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !!f.solid[i] && !f.isChasm(i) && inA(x, y); };
      const open = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && inA(x, y) && !f.isAlive(i) && !f.solid[i] && !f.isChasm(i); };
      for (let y = r0; y <= r1; y++) {
        for (let x = c0; x <= c1; x++) {
          if (!open(x, y) || !fixed(x, y - 1)) continue;
          const L = f.left + x * BLOCK, T = y * BLOCK;
          // Schnur hängt in einem flachen Bogen durch die Zelle
          ctx.fillStyle = 'rgba(60,44,40,0.9)';
          for (let px = 0; px < BLOCK; px += 2) {
            const sag = Math.round(Math.sin((px / BLOCK) * Math.PI) * 2);
            ctx.fillRect(L + px, T + 1 + sag, 2, 1);
          }
          const bulb = arealLightAt(x, y, open, fixed);
          if (bulb >= 0) {
            const a = 0.8 + 0.12 * Math.sin(t * 0.6 + x * 1.3); // ruhig, kein Blinken
            ctx.fillStyle = `rgba(${BULB[bulb]},${a.toFixed(2)})`;
            ctx.fillRect(L + 7, T + 4, 2, 2);
            ctx.fillStyle = 'rgba(255,255,240,0.9)';
            ctx.fillRect(L + 7, T + 4, 1, 1);
            glowPx(ctx, L + 8, T + 5, 9, BULB_TONE[bulb], 0.5 * a);
            this.g.ambience.lights.push([L + 8, T + 5, 26]);
          } else {
            // Wimpel, die leicht im Luftzug schwingen
            const sw = Math.sin(t * 1.1 + x * 0.9) > 0 ? 1 : 0;
            ctx.fillStyle = FLAG[Math.floor(h3(x, y, 103) * FLAG.length)];
            ctx.fillRect(L + 6, T + 4, 4, 1);
            ctx.fillRect(L + 7, T + 5, 2, 1);
            ctx.fillRect(L + 7 + sw, T + 6, 1, 1);
          }
        }
      }
      // Wegweiser am ersten Boden hinter der Brücke (zeigt zur Mitte)
      for (let y = Math.max(1, r0); y <= r1; y++) {
        const cx = k === 0 ? f.chasmX(0, y) - 1 : f.chasmX(1, y) + CHASM;
        if (cx < 0 || cx >= f.cols || !open(cx, y)) continue;
        const i = f.at(cx, y + 1);
        if (i < 0 || !(f.isAlive(i) || f.solid[i])) continue;
        if (h3(cx, y, 104) > 0.25) continue; // nicht in jeder Reihe
        const L = f.left + cx * BLOCK, T = y * BLOCK, d = -sd; // zeigt zur Mitte
        const px = L + 8;
        ctx.fillStyle = '#5a3c28';
        ctx.fillRect(px, T + 6, 1, 10);              // Pfosten
        ctx.fillStyle = '#9a6a3e';
        ctx.fillRect(px - (d > 0 ? 0 : 5), T + 6, 6, 3); // Brett
        ctx.fillRect(px + (d > 0 ? 6 : -6), T + 7, 1, 1); // Spitze
        ctx.fillStyle = '#d8b48a';
        ctx.fillRect(px - (d > 0 ? -1 : 4), T + 7, 4, 1); // Schrift-Strich
        ctx.fillStyle = 'rgba(255,190,110,0.9)';
        ctx.fillRect(px, T + 4, 1, 2);               // Kerze oben auf dem Pfosten
        glowPx(ctx, px + 0.5, T + 4, 8, 'warm', 0.5);
        this.g.ambience.lights.push([px, T + 5, 24]);
      }
    }
  }
}
