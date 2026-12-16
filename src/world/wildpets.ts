// Runde 19 (Wunsch der Person): Tiere in der Welt anklicken und streicheln.
// Jede Stelle, die ein Tier zeichnet (Tiergarten, Helfer-Tiere unterwegs, Oberwelt-Tiere, Tauben an der Ruhmeshalle,
// Fledermäuse und schlafende Katzen im Untergrund), meldet beim Zeichnen ein Ziel mit `add`. Klick und Hover nutzen die
// Ziele des letzten Bildes. Ohne Grafik (Bot) wird nichts gezeichnet, also gibt es auch keine Ziele: Balancing bleibt gleich.
// Bonus nur wie bisher: Tiergarten-Tiere über `zoo.pet` (eigene Abklingzeit); wilde Tiere geben, sobald es den Tiergarten
// gibt, das gleiche Streichel-Glück mit halber Dauer, je Tier höchstens alle PET_COOLDOWN s. Das Glück stapelt nie (max).
import { sfx } from '../sfx';
import { pct, fmt } from '../format';
import type { Game } from './game';
import { hoverFrame } from './marks';
import { drawHeart, PET_COOLDOWN } from './zoo';

/** Ein anklickbares Tier: Mitte unten (Füße) in Welt-Pixeln, Breite/Höhe des Körpers. */
export interface PetSpot {
  key: string; x: number; y: number; w: number; h: number; name: string;
  /** eigene Reaktion (Tiergarten-Tiere); ohne = wildes Tier */
  act?: () => void;
}
interface Puff { x: number; y: number; vx: number; vy: number; life: number; heart: boolean; big: boolean }

/** Anteil der Streichel-Glück-Dauer, den ein wildes Tier gibt. */
export const WILD_SHARE = 0.5;
/** So lange hüpft und wackelt ein gestreicheltes Tier vor Freude (s). */
export const JOY_TIME = 0.9;
/** Klick-Bremse: schneller als das zählt nur als ein Streicheln. */
const CLICK_GAP = 0.12;

/** Namen der Oberwelt-Tiere und Tiere im Untergrund. */
export const WILD_NAME: Record<string, string> = {
  reh: 'Reh', lamm: 'Lamm', eichhorn: 'Eichhörnchen', wildschwein: 'Wildschwein', steinbock: 'Steinbock', schneeeule: 'Schneeeule',
  kamel: 'Kamel', eidechse: 'Eidechse', krabbe: 'Krabbe', moewe: 'Möwe', kristallschaf: 'Kristallschaf', glimmerschnecke: 'Glimmerschnecke',
  taube: 'Taube', fledermaus: 'Fledermaus', katze: 'Höhlenkatze',
};

/** Treffer-Test (rein): welches Ziel liegt unter (x, y)? Bei mehreren das, dessen Mitte am nächsten ist. */
export function pickSpot(spots: readonly PetSpot[], x: number, y: number, pad = 3): PetSpot | null {
  let best: PetSpot | null = null, bd = Infinity;
  for (const s of spots) {
    const cx = s.x, cy = s.y - s.h / 2;
    if (Math.abs(x - cx) > s.w / 2 + pad || y < s.y - s.h - pad || y > s.y + pad) continue;
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

export class WildPets {
  /** Ziele, die gerade gezeichnet werden (dieses Bild) und die vom letzten fertigen Bild (für Klick/Hover). */
  private cur: PetSpot[] = [];
  private last: PetSpot[] = [];
  /** Tier unter der Maus (Schlüssel) */
  hover: string | null = null;
  /** Freude je Tier: Restzeit */
  private joy = new Map<string, number>();
  /** wann das Tier wieder Streichel-Glück gibt (Spielzeit) */
  private ready = new Map<string, number>();
  private puffs: Puff[] = [];
  private lastClick = -1;

  constructor(private g: Game) {}

  /** Bildanfang: die Ziele des letzten Bildes werden die gültigen. */
  begin() { this.last = this.cur; this.cur = []; }
  /** Ein Tier wird gerade gezeichnet. */
  add(s: PetSpot) { if (!this.g.headless && this.cur.length < 200) this.cur.push(s); }
  /** Ziel unter dem Punkt (Welt-Pixel). */
  at(x: number, y: number): PetSpot | null { return pickSpot(this.last.length ? this.last : this.cur, x, y); }

  /** Hüpf-Höhe (px) für ein Tier, das sich gerade freut (für die Zeichen-Stellen). */
  lift(key: string): number {
    const j = this.joy.get(key);
    if (!j) return 0;
    const u = 1 - j / JOY_TIME;
    return Math.abs(Math.sin(u * Math.PI * 2)) * 3 * (1 - u * 0.5);
  }
  /** Wackeln (px) beim Freuen */
  wiggle(key: string): number { return this.joy.has(key) ? Math.sin(this.g.time * 30) * 0.7 : 0; }
  happy(key: string): boolean { return this.joy.has(key); }

  /** Klick in Welt-Koordinaten. */
  click(x: number, y: number): boolean {
    const s = this.at(x, y);
    if (!s) return false;
    const g = this.g;
    if (g.time - this.lastClick < CLICK_GAP) return true;
    this.lastClick = g.time;
    if (s.act) { s.act(); return true; }
    this.pet(s);
    return true;
  }

  /** Wildes Tier streicheln: Freude, Herzen, leiser Ton; Streichel-Glück nur mit Tiergarten und Abklingzeit je Tier. */
  pet(s: PetSpot) {
    const g = this.g, top = s.y - s.h;
    const fresh = (this.ready.get(s.key) ?? -1) <= g.time;
    this.joy.set(s.key, JOY_TIME);
    this.burst(s.x, top, fresh ? 6 : 2, fresh);
    if (!fresh) { sfx('pet', 0.8); return; }
    this.ready.set(s.key, g.time + PET_COOLDOWN);
    if (this.ready.size > 300) for (const [k, v] of this.ready) if (v <= g.time) this.ready.delete(k);
    sfx('pet', 1);
    g.float(s.x, top - 6, `♥ ${s.name}`, '#ff9ad0', 7);
    const z = g.s.zoo;
    if ((z?.freed || 0) > 0) {
      const dur = g.st.zoo.petDur * WILD_SHARE;
      if (g.zoo.buff < dur) {
        g.zoo.buff = dur;
        g.float(s.x, top - 15, `Erz +${pct(g.st.zoo.petBuff)} · ${fmt(dur)} s`, '#ffd166', 6);
      }
    }
  }

  /** Herzen und Funken über einem Tier (Welt-Pixel). */
  burst(x: number, y: number, n: number, big: boolean) {
    for (let k = 0; k < n; k++) this.puffs.push({ x: x + (Math.random() - 0.5) * 8, y: y - Math.random() * 3, vx: (Math.random() - 0.5) * 10, vy: -14 - Math.random() * 14, life: 1 + Math.random() * 0.6, heart: k % 3 !== 2, big: big && k < 2 });
  }

  update(dt: number) {
    for (const [k, v] of this.joy) { const r = v - dt; if (r <= 0) this.joy.delete(k); else this.joy.set(k, r); }
    for (const p of this.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.life -= dt; }
    if (this.puffs.length) this.puffs = this.puffs.filter(p => p.life > 0);
  }

  /** Über allem in der Welt: Hover-Umriss und Herzen. */
  render(ctx: CanvasRenderingContext2D) {
    const t = this.g.time;
    if (this.hover) {
      const s = this.cur.find(p => p.key === this.hover) ?? this.last.find(p => p.key === this.hover);
      if (s) hoverFrame(ctx, s.x - s.w / 2 - 2, s.y - s.h - 2, s.x + s.w / 2 + 2, s.y + 1, t);
    }
    // Herzen leuchten ein wenig, damit man sie auch im dunklen Untergrund sieht
    const L = this.g.ambience.lights;
    for (let i = 0; i < this.puffs.length && i < 6; i++) if (this.puffs[i].y > 0) L.push([this.puffs[i].x, this.puffs[i].y, 14]);
    for (const p of this.puffs) {
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      if (p.heart) drawHeart(ctx, p.x, p.y, p.big ? '#ff7ab0' : '#ffb0d0', p.big ? 2 : 1);
      else { ctx.fillStyle = '#fff3c8'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    }
    ctx.globalAlpha = 1;
  }
}
