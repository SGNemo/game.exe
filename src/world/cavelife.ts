/**
 * Runde 11 „Nur Optik“: kleine Lebendigkeit in den Gängen.
 * - Kanten-Details: Wurzeln/Graslippen/Tropfsteinchen unter Decken, Moos und Steinchen auf Böden
 *   (Farbe aus der Höhlen-Art, fest je Ort, kein Flackern).
 * - Tropfen: an manchen Decken bildet sich ein Tropfen, fällt und spritzt am Boden auf.
 * - Krümel-Lager: auf breiten, freien Böden selten ein Lagerfeuer, eine Bank mit Laterne, ein Teestand …
 * - Leuchtfische im Glühwurm-See (gezeichnet aus scenery.drawWater).
 * Reine Optik: ändert nichts am Spiel.
 */
import type { Game } from './game';
import { BLOCK } from './field';
import { h3 } from './ambience';
import { drawSprite, hasAnim } from '../assets';
import { glow, glowPx } from './glow';
import { FX } from './fx';
import { deepStyleOf } from './deepdetail';

/** Große Lager-Plätze (Sheet cozy_big, 32×32) und ihr Licht-Radius. */
export const CAMP_KINDS: { id: string; light: number; w: number; col?: string }[] = [
  { id: 'campfire', light: 64, w: 3, col: '255,150,70' },
  { id: 'bonfire_seats', light: 70, w: 2, col: '255,150,70' },
  { id: 'bench_lamp', light: 40, w: 2, col: '255,200,120' },
  { id: 'tea_stand', light: 0, w: 2 },
  { id: 'lantern_line', light: 46, w: 2, col: '255,190,140' },
];
const CAMP_W = CAMP_KINDS.reduce((s, k) => s + k.w, 0);
/** Ungefähr jede wievielte passende Stelle ein Lager bekommt. */
export const CAMP_EVERY = 18;

/**
 * Lager an Zelle (x, y)? Braucht 2×2 freie Zellen (x..x+1, y-1..y) mit festem Boden unter beiden.
 * Rein und getestet; fest je Ort und Tiefe. Gibt die Lager-Art oder null.
 */
export function campAt(x: number, y: number, depth: number, free: (x: number, y: number) => boolean, rows: number): string | null {
  if (y < 2 || y >= rows) return null;
  if (h3(x, depth, 21) * CAMP_EVERY >= 1) return null;
  if (!free(x, y) || !free(x + 1, y) || !free(x, y - 1) || !free(x + 1, y - 1)) return null;
  const floor = (xx: number) => y >= rows - 1 || !free(xx, y + 1);
  if (!floor(x) || !floor(x + 1)) return null;
  // nicht direkt neben einem anderen Lager (links schon eins? dann hier keins)
  if (x > 0 && h3(x - 1, depth, 21) * CAMP_EVERY < 1) return null;
  let pick = h3(x, depth, 23) * CAMP_W;
  for (const k of CAMP_KINDS) if ((pick -= k.w) < 0) return k.id;
  return CAMP_KINDS[0].id;
}

/** Kanten-Detail an einer Decke (offene Zelle, Fels darüber). Rein: Art oder null. */
export function ceilingDetail(h: number, depth: number): 'roots' | 'lip' | 'stal' | 'drip' | null {
  if (depth < 5 && h < 0.3) return 'lip';
  if (depth < 26 && h < 0.34) return 'roots';
  if (h < 0.1) return 'drip';
  if (h < 0.42) return 'stal';
  return null;
}

/** Kanten-Detail auf einem Boden (offene Zelle, Fels darunter). Rein: Art oder null. */
export function floorDetail(h: number, depth: number): 'moss' | 'pebble' | 'glow' | null {
  if (h < 0.34) return 'moss';
  if (h < 0.46) return 'pebble';
  if (depth >= 30 && h < 0.52) return 'glow';
  return null;
}

const GRAV = 320;

/** rgb-Text etwas aufhellen/abdunkeln. */
function shadeRgb(c: string, k: number): string {
  return c.split(',').map(v => Math.max(0, Math.min(255, Math.round(+v * k)))).join(',');
}

export class CaveLife {
  constructor(private g: Game) {}

  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    if (v.y1 < 0 || v.y0 > f.height) return;
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return;
    const free = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
    const rock = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && f.isAlive(i) && !f.special[i]; };
    const detail = g.zoom >= 0.9;
    for (let y = r0; y <= r1; y++) {
      const dm = f.rowDepth(y), dk = dm * 1000 + f.layer * 37 + y;
      for (let x = c0; x <= c1; x++) {
        if (!free(x, y)) continue;
        const L = f.left + x * BLOCK, T = y * BLOCK;
        // Lager (vor den Details, damit Moos nicht durch das Feuer wächst)
        const camp = y >= 1 && campAt(x, y, dk - y, free, f.rows) && g.scenery.campOk(x, y) ? campAt(x, y, dk - y, free, f.rows) : null;
        if (camp && hasAnim('cozy_big', camp)) {
          drawSprite(ctx, 'cozy_big', camp, t + x * 0.37, L + BLOCK, T);
          const def = CAMP_KINDS.find(k => k.id === camp)!;
          if (def.light) {
            const fl = 1 + Math.sin(t * 9 + x) * 0.05 + Math.sin(t * 23 + y) * 0.03;
            const ly = camp === 'bench_lamp' ? T - 6 : camp === 'lantern_line' ? T - 8 : T + 6;
            const lx = camp === 'bench_lamp' ? L + BLOCK + 6 : L + BLOCK;
            g.ambience.lights.push([lx, ly, def.light * fl]);
            glowPx(ctx, lx, ly, def.light * 0.32, 'warm', 0.4); // Runde 12: Pixel-Licht (ruhig)
          }
        }
        if (!detail) continue;
        const b = g.scenery.caveCell(x, y);
        if (deepStyleOf(b.id)) continue; // Runde 15: tiefe Höhlen haben eigene Kanten (deepdetail.ts)
        const moss = shadeRgb(b.tint, 1.7), mossDark = shadeRgb(b.tint, 1.05);
        // Decke
        if (y > 0 && rock(x, y - 1)) {
          const h = h3(x, dk, 31);
          const kind = ceilingDetail(h, dm);
          if (kind === 'lip' && hasAnim('cozy', 'grass_lip')) drawSprite(ctx, 'cozy', 'grass_lip', 0, L + BLOCK / 2, T + BLOCK / 2, { frame: Math.floor(h3(x, dk, 32) * 4) });
          else if (kind === 'roots' && hasAnim('cozy', 'roots_hang')) drawSprite(ctx, 'cozy', 'roots_hang', 0, L + BLOCK / 2, T + BLOCK / 2, { frame: Math.floor(h3(x, dk, 32) * 4), flip: h3(x, dk, 33) < 0.5 });
          else if (kind === 'stal' || kind === 'drip') this.stalactite(ctx, L, T, x, dk, mossDark);
          if (kind === 'drip') this.drip(ctx, f, x, y, L, T, t, dk, b.pColor);
        }
        // Boden
        if (y < f.rows - 1 && rock(x, y + 1)) {
          const h = h3(x, dk, 41);
          const kind = floorDetail(h, dm);
          const B = T + BLOCK;
          if (kind === 'moss') {
            const n = 2 + Math.floor(h3(x, dk, 42) * 4), sx = L + 1 + Math.floor(h3(x, dk, 43) * 8);
            for (let k = 0; k < n; k++) {
              const hh = h3(x + k, dk, 44);
              ctx.fillStyle = `rgba(${hh < 0.5 ? moss : mossDark},0.85)`;
              ctx.fillRect(sx + k, B - 1 - (hh > 0.7 ? 1 : 0), 1, 1 + (hh > 0.7 ? 1 : 0));
            }
          } else if (kind === 'pebble') {
            const sx = L + 2 + Math.floor(h3(x, dk, 45) * 10);
            ctx.fillStyle = 'rgba(150,136,170,0.8)'; ctx.fillRect(sx, B - 1, 2, 1);
            ctx.fillStyle = 'rgba(40,28,56,0.7)'; ctx.fillRect(sx + 2, B - 1, 1, 1);
            if (h3(x, dk, 46) < 0.5) { ctx.fillStyle = 'rgba(120,108,140,0.8)'; ctx.fillRect(sx + 5, B - 1, 1, 1); }
          } else if (kind === 'glow') {
            const sx = L + 3 + Math.floor(h3(x, dk, 47) * 9);
            const pulse = 0.6 + 0.4 * Math.sin(t * 1.7 + x * 2.3 + y);
            ctx.fillStyle = `rgba(${b.pColor},${0.9 * pulse})`;
            ctx.fillRect(sx, B - 3, 1, 3); ctx.fillRect(sx + 1, B - 2, 1, 2);
            glow(ctx, sx + 1, B - 2, 5, b.pColor, 0.35 * pulse);
          }
        }
      }
    }
  }

  /** Kleiner Tropfstein unter der Decke (1–2 px breit, 2–5 px lang). */
  private stalactite(ctx: CanvasRenderingContext2D, L: number, T: number, x: number, dk: number, col: string) {
    const sx = L + 2 + Math.floor(h3(x, dk, 34) * 11), len = 2 + Math.floor(h3(x, dk, 35) * 4);
    ctx.fillStyle = `rgba(${col},0.9)`;
    ctx.fillRect(sx, T, 2, Math.max(1, len - 2));
    ctx.fillRect(sx, T, 1, len);
    ctx.fillStyle = 'rgba(255,240,230,0.18)';
    ctx.fillRect(sx, T, 1, Math.max(1, len - 1));
  }

  /** Tropfen: wächst an der Decke, fällt bis zum nächsten Boden und spritzt dort auf. */
  private drip(ctx: CanvasRenderingContext2D, f: Game['field'], x: number, y: number, L: number, T: number, t: number, dk: number, col: string) {
    let fy = y;
    while (fy < f.rows - 1 && fy - y < 10) { const j = f.at(x, fy + 1); if (j < 0 || f.isAlive(j) || f.solid[j]) break; fy++; }
    const sx = L + 2 + Math.floor(h3(x, dk, 34) * 11);
    const top = T + 3, floorY = (fy + 1) * BLOCK - 1;
    const dist = Math.max(4, floorY - top);
    const tf = Math.sqrt((2 * dist) / GRAV);
    const grow = 1.6 + h3(x, dk, 36) * 2.4, rest = 1 + h3(x, dk, 37) * 4;
    const P = grow + tf + 0.35 + rest;
    const ph = (t + h3(x, dk, 38) * P) % P;
    if (ph < grow) {
      const k = ph / grow;
      ctx.fillStyle = `rgba(${col},${0.25 + 0.6 * k})`;
      ctx.fillRect(sx, top, 1, k > 0.6 ? 2 : 1);
    } else if (ph < grow + tf) {
      const s = ph - grow, yy = top + 0.5 * GRAV * s * s;
      ctx.fillStyle = `rgba(${col},0.9)`;
      ctx.fillRect(sx, Math.round(yy), 1, 2);
    } else if (ph < grow + tf + 0.35 && FX.count > 0.3) {
      const s = (ph - grow - tf) / 0.35, a = 1 - s;
      ctx.fillStyle = `rgba(${col},${0.8 * a})`;
      const up = Math.round(Math.sin(s * Math.PI) * 3), w = Math.round(1 + s * 3);
      ctx.fillRect(sx - w, floorY - up, 1, 1);
      ctx.fillRect(sx + w, floorY - up, 1, 1);
      ctx.fillRect(sx - 1 - w, floorY, 3 + w * 2, 1);
    }
  }
}

/**
 * Leuchtfische im Glühwurm-See: ein paar Fischchen ziehen hin und her, ab und zu springt einer.
 * Unter Wasser wird im Wasser-Ausschnitt gezeichnet (clip aktiv), Sprünge danach ohne clip (`jump`).
 */
export function drawFish(ctx: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number, t: number, jump: boolean) {
  const w = x1 - x0;
  if (w < 24) return;
  const n = Math.min(4, 1 + Math.floor(w / 40));
  const COLS = ['120,255,220', '255,170,230', '170,210,255', '255,230,140'];
  for (let k = 0; k < n; k++) {
    const s = h3(x0, k, 51), sp = 0.12 + s * 0.12;
    const u = Math.sin(t * sp * 2 + s * 40) * 0.5 + 0.5;
    const dir = Math.cos(t * sp * 2 + s * 40) >= 0 ? 1 : -1;
    const x = Math.round(x0 + 3 + u * (w - 6));
    const col = COLS[Math.floor(h3(x0, k, 52) * COLS.length)];
    // Sprung: alle paar Sekunden kurz aus dem Wasser
    const JP = 7 + s * 9, jp = (t + s * JP) % JP, jt = 0.7;
    const air = jp < jt;
    if (air !== jump) continue;
    let y = Math.min(bottom - 2, top + 2 + Math.floor(h3(x0, k, 53) * Math.max(1, bottom - top - 3)));
    if (air) {
      const q = jp / jt;
      y = top - Math.sin(q * Math.PI) * 9;
      if (q > 0.9 || q < 0.1) { ctx.fillStyle = `rgba(${col},0.5)`; ctx.fillRect(x - 2, top - 1, 1, 1); ctx.fillRect(x + 2, top - 1, 1, 1); }
    }
    y = Math.round(y);
    ctx.fillStyle = `rgba(${col},0.95)`;
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillStyle = `rgba(${col},0.6)`;
    const wig = Math.sin(t * 12 + k) > 0 ? 1 : 0; // Schwanz wedelt
    ctx.fillRect(x - 2 * dir, y - wig, 1, 1 + wig);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x + dir, y, 1, 1);
    glow(ctx, x, y, 6, col, 0.45);
  }
}
