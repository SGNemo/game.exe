/**
 * Runde 12 „Cozy & Himmel“: der Untergrund wird gemütlicher. Reine Optik, ändert nichts am Spiel.
 * - Wandlaternen: kleine warme Lichtinseln an Gangwänden (fest je Ort).
 * - Rinnsale: an wenigen Decken läuft ein dünner Wasserfall bis zum Boden, mit Gischt und kleiner Pfütze.
 * - Fledermäuse: hängen schlafend unter Decken, ab und zu dreht eine eine ruhige Runde und hängt sich wieder hin.
 * - Spinnweben-Glitzern: selten wandert ein leiser Lichtschimmer einen Faden entlang (sanft, kein Blinken).
 * - Krümel-Plätze: wer im Gang Pause macht, setzt sich ans nahe Lagerfeuer oder an einen Rastplatz.
 * Die Orte sind rein (`wallLampAt`, `fallAt`, `batAt`) und getestet.
 */
import type { Game, Krumel } from './game';
import { BLOCK, GROUND_Y } from './field';
import { h3, restAt, REST_KINDS } from './ambience';
import { campAt } from './cavelife';
import { glow, glowPx } from './glow';
import { FX } from './fx';
import { shroomLightAt } from './snug';
import { SCENE_SLOTS, sceneX, type SceneAct } from './rocktops';

/** Ungefähr jede wievielte passende Wandstelle eine Laterne bekommt. */
export const LAMP_EVERY = 16;
/** Ungefähr jede wievielte passende Decke ein Rinnsal hat. */
export const FALL_EVERY = 30;
/** Ungefähr jede wievielte passende Decke eine Fledermaus hat. */
export const BAT_EVERY = 18;
/** Fledermäuse erst ab dieser Tiefe (m): oben im Wurzelwerk ist es zu hell. */
export const BAT_DEPTH = 8;
/** So weit (in Zellen) sucht ein rastender Krümel nach einem Lager oder Rastplatz. */
export const SEAT_REACH = 3;
/** Runde 36: so weit (Zellen) geht ein Krümel in der Pause zu einer Szene auf dem Fels (Rastplatz, Esse …). */
export const SCENE_REACH = 5;
/** Takt beim Hämmern/Graben an einer Szene (s), nur Optik. */
export const SCENE_SWING = 0.75;
/** Lauftempo zu einer Szene (px/s), etwas flotter als zum Lagerfeuer, damit noch Zeit dort bleibt. */
export const SCENE_WALK = 42;

type Free = (x: number, y: number) => boolean;

/**
 * Wandlaterne an Zelle (x, y)? Offene Zelle mit genau einer Wand links oder rechts (dorthin zeigt die Halterung).
 * Gibt -1 (Wand links), 1 (Wand rechts) oder 0 (keine Laterne). Rein: fest je Ort und Tiefe.
 */
export function wallLampAt(x: number, y: number, depth: number, free: Free): -1 | 0 | 1 {
  if (y < 1 || !free(x, y)) return 0;
  if (h3(x, depth, 61) * LAMP_EVERY >= 1) return 0;
  const l = !free(x - 1, y), r = !free(x + 1, y);
  if (l === r) return 0;
  // nicht direkt über dem Boden-Schmuck einer Nachbarzelle: braucht Luft darüber
  if (!free(x, y - 1) && !free(x, y + 1)) return 0;
  return l ? -1 : 1;
}

/**
 * Rinnsal an Zelle (x, y)? Fels darüber, darunter mindestens 3 freie Zellen. Gibt die Fall-Länge in Zellen
 * (bis zum ersten Boden, höchstens 14) oder 0. Rein: fest je Ort und Tiefe.
 */
export function fallAt(x: number, y: number, depth: number, free: Free, rock: Free, rows: number): number {
  if (y < 1 || !free(x, y) || !rock(x, y - 1)) return 0;
  if (h3(x, depth, 71) * FALL_EVERY >= 1) return 0;
  let n = 1;
  while (n < 14 && y + n < rows && free(x, y + n)) n++;
  return n >= 3 ? n : 0;
}

/**
 * Fledermaus an Zelle (x, y)? Fels darüber, darunter und daneben genug Platz für eine kleine Runde (3×2 frei).
 * Rein: fest je Ort und Tiefe; erst ab `BAT_DEPTH` Metern.
 */
export function batAt(x: number, y: number, depth: number, meters: number, free: Free, rock: Free): boolean {
  if (meters < BAT_DEPTH || y < 1 || !rock(x, y - 1)) return false;
  if (h3(x, depth, 81) * BAT_EVERY >= 1) return false;
  for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) if (!free(x + dx, y + dy)) return false;
  return true;
}

/** Glitzern eines Spinnwebens (Faden von links oben nach rechts unten). Rein bis auf das Zeichnen. */
export function webGlint(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, t: number, flip: boolean) {
  const P = 9 + (h % 7), ph = (t + (h % 1000) / 100) % P;
  const D = 2.4; // Dauer des Schimmers in s
  if (ph > D) return;
  const u = ph / D, a = Math.sin(u * Math.PI) * 0.55 * FX.glow; // sanft ein- und ausblenden
  if (a < 0.03) return;
  const i = Math.floor(u * 7);
  const x = flip ? cx + 6 - i : cx - 7 + i, y = cy - 8 + i;
  ctx.fillStyle = `rgba(235,240,255,${a.toFixed(2)})`;
  ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = `rgba(235,240,255,${(a * 0.4).toFixed(2)})`;
  ctx.fillRect(x - (flip ? -1 : 1), y - 1, 1, 1);
  glow(ctx, x + 0.5, y + 0.5, 4, '220,230,255', a * 0.5);
}

export class Cozy {
  constructor(private g: Game) {}

  /** Sichtbare Zellen durchgehen und Laternen, Rinnsale und Fledermäuse zeichnen (nach caveLife, vor den Krümeln). */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    if (v.y1 < 0 || v.y0 > f.height) return;
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(1, Math.floor(v.y0 / BLOCK) - 6), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return;
    const free = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
    const rock = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && f.isAlive(i) && !f.special[i]; };
    const near = g.zoom >= 0.9;
    for (let y = r0; y <= r1; y++) {
      const dm = f.rowDepth(y), dk = dm * 1000 + f.layer * 37 + y;
      const T = y * BLOCK;
      for (let x = c0; x <= c1; x++) {
        if (!free(x, y)) continue;
        const L = f.left + x * BLOCK;
        // Rinnsal (oben über dem Bild beginnen darf es auch: deshalb r0 sechs Reihen höher)
        const fall = fallAt(x, y, dk, free, rock, f.rows);
        if (fall && g.scenery.caveCell(x, y).rock !== 'magma') this.drawFall(ctx, L + 4 + Math.floor(h3(x, dk, 72) * 8), T, fall * BLOCK, t, x + y);
        if (T > v.y1 + 4 || T + BLOCK < v.y0 - 4) continue;
        const side = wallLampAt(x, y, dk, free) && g.scenery.lampOk(x, y) ? wallLampAt(x, y, dk, free) : 0;
        if (side) this.drawLamp(ctx, side < 0 ? L + 1 : L + BLOCK - 1, T + 5, side, t, x);
        if (near && batAt(x, y, dk, dm, free, rock)) {
          // Runde 19: Fledermäuse streicheln (wackeln vor Freude), nicht im Nebel
          const key = `bat:${f.layer}:${x}:${y}`;
          const [bx, by] = this.drawBat(ctx, L + 8 + g.pets.wiggle(key) * 1.5, T, t, h3(x, dk, 82));
          if (!g.fogAt(bx, by)) g.pets.add({ key, x: bx, y: by + 4, w: 8, h: 9, name: 'Fledermaus' });
        }
        const shroom = shroomLightAt(x, y, dk, dm, free, rock);
        if (shroom >= 0 && g.snug.on && g.scenery.caveCell(x, y).rock !== 'magma') g.snug.drawShrooms(ctx, L, T + BLOCK, shroom, t, x * 31 + y);
      }
    }
  }

  /** Laterne an einer Halterung: Eisenarm aus der Wand, Glas mit warmer Flamme, Pixel-Licht. */
  private drawLamp(ctx: CanvasRenderingContext2D, wx: number, y: number, side: -1 | 1, t: number, seed: number) {
    const d = -side; // Richtung von der Wand weg
    const lx = wx + d * 5;
    ctx.fillStyle = '#4a3436';
    ctx.fillRect(Math.min(wx, wx + d * 5), y - 2, 6, 1);   // Arm
    ctx.fillRect(wx + (d < 0 ? -1 : 0), y - 3, 1, 3);       // Halterung an der Wand
    ctx.fillRect(lx, y - 1, 1, 1);                          // Haken
    ctx.fillStyle = '#2a1d2e';
    ctx.fillRect(lx - 2, y, 5, 1);                          // Dach
    ctx.fillRect(lx - 1, y - 1, 3, 1);
    ctx.fillRect(lx - 2, y + 6, 5, 1);                      // Boden
    ctx.fillRect(lx - 2, y + 1, 1, 5); ctx.fillRect(lx + 2, y + 1, 1, 5); // Rahmen
    const fl = 0.9 + 0.1 * Math.sin(t * 2.3 + seed * 1.7); // ruhiges Glimmen, kein Flackern
    ctx.fillStyle = `rgba(255,170,80,${(0.8 * fl).toFixed(2)})`;
    ctx.fillRect(lx - 1, y + 1, 3, 5);
    ctx.fillStyle = 'rgba(255,226,150,0.95)';
    ctx.fillRect(lx, y + 2, 1, 3);
    ctx.fillStyle = 'rgba(255,250,220,1)';
    ctx.fillRect(lx, y + 3, 1, 1);
    glowPx(ctx, lx + 0.5, y + 3.5, 18, 'warm', 0.5 * fl);
    glow(ctx, lx + 0.5, y + 3.5, 40, '255,150,70', 0.12);
    this.g.ambience.lights.push([lx, y + 3, 52]);
  }

  /** Dünner Wasserfall: Fäden mit wandernden Glanzpunkten, unten Gischt und eine kleine Pfütze. */
  private drawFall(ctx: CanvasRenderingContext2D, x: number, top: number, len: number, t: number, seed: number) {
    const v = this.g.view;
    if (x < v.x0 - 8 || x > v.x1 + 8 || top > v.y1 || top + len < v.y0) return;
    const bot = top + len;
    // feuchter Riss an der Decke
    ctx.fillStyle = 'rgba(30,40,60,0.8)';
    ctx.fillRect(x - 1, top, 4, 1);
    // zwei Fäden, der zweite schmaler und blasser
    ctx.fillStyle = 'rgba(120,180,250,0.5)';
    ctx.fillRect(x, top + 1, 2, len - 2);
    ctx.fillStyle = 'rgba(200,230,255,0.35)';
    ctx.fillRect(x + 2, top + 3, 1, len - 5);
    ctx.fillStyle = 'rgba(220,240,255,0.25)';
    ctx.fillRect(x - 1, top + 6, 1, len - 9);
    glow(ctx, x + 1, top + len / 2, Math.min(28, len / 2), '120,170,255', 0.08);
    // Glanzpunkte fallen nach unten (schneller unten: Fall beschleunigt)
    for (let k = 0; k < 5; k++) {
      const s = h3(seed, k, 73);
      const u = (t * (0.9 + s * 0.5) + s) % 1;
      const yy = top + 1 + u * u * (len - 3);
      ctx.fillStyle = `rgba(235,248,255,${(0.75 - u * 0.35).toFixed(2)})`;
      ctx.fillRect(x + (k & 1), Math.round(yy), 1, 2 + Math.round(u * 2));
    }
    // Pfütze und Gischt am Boden
    ctx.fillStyle = 'rgba(90,150,230,0.45)';
    ctx.fillRect(x - 6, bot - 1, 14, 1);
    ctx.fillStyle = 'rgba(170,215,255,0.6)';
    ctx.fillRect(x - 3, bot - 1, 8, 1);
    ctx.fillStyle = 'rgba(230,245,255,0.5)';
    ctx.fillRect(x - 1 + Math.round(Math.sin(t * 1.3 + seed) * 2), bot - 1, 2, 1); // Glanz auf der Pfütze
    if (FX.count > 0.3) for (let k = 0; k < 4; k++) {
      const s = h3(seed, k, 74), u = (t * (1.2 + s) + s * 3) % 1;
      const dx = (k < 2 ? -1 : 1) * (1 + u * 4), dy = -Math.sin(u * Math.PI) * (2 + s * 2);
      ctx.fillStyle = `rgba(220,240,255,${(0.6 * (1 - u)).toFixed(2)})`;
      ctx.fillRect(Math.round(x + 1 + dx), Math.round(bot - 2 + dy), 1, 1);
    }
    glowPx(ctx, x + 1, bot - 2, 10, 'cool', 0.3);
    // Runde 18: Dunst über der Pfütze und manchmal ein Glühwürmchen-Schwarm
    this.g.snug.drawMist(ctx, x - 10, x + 12, bot, t, 0.6);
    this.g.snug.drawSwarm(ctx, x + 1, bot, t, seed);
  }

  /** Fledermaus: hängt kopfüber und schläft; etwa jede Minute dreht sie eine kurze, ruhige Runde. */
  /** Gibt die Mitte des Körpers zurück (für das Streichel-Ziel). */
  private drawBat(ctx: CanvasRenderingContext2D, cx: number, top: number, t: number, s: number): [number, number] {
    const P = 45 + s * 40, ph = (t + s * P) % P, FLY = 5.5;
    const body = '#241830', wing = '#3a2a4a';
    if (ph < FLY) {
      const u = ph / FLY;
      const e = Math.min(1, u * 5, (1 - u) * 5); // weich los und weich wieder anhängen
      const a = u * Math.PI * 2;
      const x = Math.round(cx + Math.sin(a) * 18 * e), y = Math.round(top + 2 + (6 + Math.sin(a * 2) * 4) * e);
      const up = Math.sin(t * 16 + s * 9) > 0;
      ctx.fillStyle = body;
      ctx.fillRect(x - 1, y, 3, 2);
      ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); // Ohren
      ctx.fillStyle = wing;
      if (up) { ctx.fillRect(x - 5, y - 2, 3, 1); ctx.fillRect(x + 3, y - 2, 3, 1); ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); }
      else { ctx.fillRect(x - 5, y + 2, 3, 1); ctx.fillRect(x + 3, y + 2, 3, 1); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1); ctx.fillRect(x - 3, y + 1, 1, 1); ctx.fillRect(x + 3, y + 1, 1, 1); }
      return [x, y];
    }
    // hängt: Füße an der Decke, zusammengefaltet, atmet langsam
    const br = Math.sin(t * 1.3 + s * 7) > 0.6 ? 1 : 0;
    ctx.fillStyle = '#1c1424';
    ctx.fillRect(cx - 1, top, 1, 1); ctx.fillRect(cx + 1, top, 1, 1); // Füße
    ctx.fillStyle = wing;
    ctx.fillRect(cx - 2, top + 1, 5, 4 + br);
    ctx.fillRect(cx - 1, top + 5 + br, 3, 1);
    ctx.fillStyle = body;
    ctx.fillRect(cx - 1, top + 1, 3, 4 + br);
    ctx.fillRect(cx - 1, top + 6 + br, 1, 1); ctx.fillRect(cx + 1, top + 6 + br, 1, 1); // Ohren unten (kopfüber)
    ctx.fillStyle = 'rgba(120,90,140,0.7)';
    ctx.fillRect(cx - 2, top + 1, 1, 3); // Licht-Kante am Flügel
    return [cx, top + 3];
  }

  // ---------------- Krümel setzen sich in Pausen ans Feuer ----------------

  /**
   * Platz für einen rastenden Krümel im Gang: nahes Lager (Feuer, Bank, Teestand) oder Rastplatz in derselben Reihe.
   * Gibt [Sitz-x, x der Wärmequelle] oder null.
   */
  seatFor(k: Krumel): [number, number, SceneAct?, number?] | null {
    const f = this.g.field;
    if (k.y < GROUND_Y + BLOCK) return null;
    const cx = Math.floor((k.x - f.left) / BLOCK), cy = Math.floor(k.y / BLOCK);
    if (cy < 1 || cy >= f.rows) return null;
    const freeC = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
    const freeR = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i); };
    const base = f.rowDepth(cy) * 1000 + f.layer * 37;
    let best: [number, number, SceneAct?, number?] | null = null, bd = Infinity;
    const pathOpen = (x: number) => { for (let s = Math.min(x, cx); s <= Math.max(x, cx); s++) if (!freeR(s, cy)) return false; return true; };
    // Runde 36: Szenen auf dem Fels (Rastplatz, Esse, Grabung …) zählen mehr als ein Lager; besetzte Plätze bleiben frei
    for (const t of this.g.rockscape?.scenesFor(cy) ?? []) {
      const L = f.left + t.x * BLOCK;
      for (const sl of SCENE_SLOTS[t.id] ?? []) {
        const sx = sceneX(t, sl.x, L);
        if (Math.abs(sx - k.x) > SCENE_REACH * BLOCK || Math.abs(sx - k.x) / SCENE_WALK > k.rest * 0.5 || !pathOpen(Math.floor((sx - f.left) / BLOCK))) continue;
        if (this.g.krumel.some(o => o !== k && o.rest > 0 && o.seat === sx)) continue;
        const d = Math.abs(sx - k.x) - 20;
        if (d < bd) { bd = d; best = [sx, sceneX(t, sl.face, L), sl.act, sl.lift ?? 0]; }
      }
    }
    for (let dx = -SEAT_REACH; dx <= SEAT_REACH; dx++) {
      const x = cx + dx;
      // der Weg dorthin muss offen sein (keine Wand dazwischen)
      let open = true;
      for (let s = Math.min(x, cx); s <= Math.max(x, cx); s++) if (!freeR(s, cy)) { open = false; break; }
      if (!open) continue;
      const L = f.left + x * BLOCK;
      if (campAt(x, cy, base, freeC, f.rows) && this.g.scenery.campOk(x, cy)) {
        const fire = L + BLOCK, sx = k.x < fire ? fire - 12 : fire + 12;
        const d = Math.abs(sx - k.x);
        if (d < bd) { bd = d; best = [sx, fire]; }
        continue;
      }
      const kind = this.g.rockscape?.sceneNear(x, cy, 1) ? null : restAt(x, cy, base + cy, freeR, f.rows);
      const def = kind ? REST_KINDS.find(r => r.id === kind) : null;
      if (def && !def.hang) {
        const ox = L + 3 + Math.floor(h3(x, cy, 3) * 10);
        const sx = k.x < ox ? ox - 6 : ox + 6;
        const d = Math.abs(sx - k.x) + 8; // Lager zählen mehr als kleine Rastplätze
        if (d < bd) { bd = d; best = [sx, ox]; }
      }
    }
    return best;
  }

  /**
   * Pausen-Schritt (nur mit Grafik, nie im Bot): zum Sitzplatz gehen, dann zur Wärme schauen.
   * Gibt true zurück, solange der Krümel noch unterwegs ist.
   */
  seatStep(k: Krumel, dt: number): boolean {
    if (k.seat === undefined) {
      const s = k.placing ? null : this.seatFor(k);
      k.seat = s ? s[0] : NaN; k.seatFire = s ? s[1] : NaN; k.seatAct = s?.[2]; k.seatLift = s?.[3] ?? 0;
    }
    if (k.seat !== k.seat) return false;
    const d = k.seat - k.x;
    if (Math.abs(d) > ((k.seatAct ? SCENE_REACH : SEAT_REACH) + 2) * BLOCK || k.rest <= 0.05) { k.seat = NaN; k.seatAct = undefined; return false; } // alter Platz von einer früheren Pause
    if (Math.abs(d) > 0.6 && k.rest > 0.5) {
      const sp = k.seatAct ? SCENE_WALK : 30;
      k.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
      k.vx = Math.sign(d) * sp; // für die Lauf-Animation
      return true;
    }
    k.vx = k.seatFire! < k.x ? -0.1 : 0.1; // Blick zum Feuer
    if (k.seatAct === 'hammer' || k.seatAct === 'dig') {
      // Runde 36 (nur Optik): im Takt hämmern bzw. graben; `bite` steuert nur den Werkzeug-Schwung
      const was = k.bite;
      k.bite = Math.max(0, k.bite - dt);
      k.seatSwing = (k.seatSwing ?? h3(k.phase, 7, 9) * SCENE_SWING) + dt;
      if (k.seatSwing >= SCENE_SWING && was <= 0) { k.seatSwing -= SCENE_SWING; k.bite = 0.14; }
    }
    return false;
  }

  /** Runde 36: sitzt/steht der Krümel gerade an seinem Platz einer Szene? Dann die Tätigkeit dort. */
  sceneAct(k: Krumel): SceneAct | undefined {
    if (!k.seatAct || k.rest <= 0 || k.seat === undefined || k.seat !== k.seat || Math.abs(k.seat - k.x) > 2) return undefined;
    return k.seatAct;
  }
}
