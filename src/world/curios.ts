// Kuriositäten (Easter Eggs) in der Welt: selten ein Block mit etwas Seltsamem darin, Meilenstein-Funde
// (Level, Kernbruch) und die Zeitkabine, die kurz im Stollen auftaucht. Daten und Regeln: data/curios.ts.
// Bewusst leise: ein Fund = Glitzern, das Ding schwebt hoch, eine Meldung. Kein Fenster, das das Spiel anhält.
import { drawSprite, hasAnim } from '../assets';
import {
  AMBIENT_EVERY, AMBIENT_STAY, CURIO_BY_ID, CURIOS, curioCount, dueMilestone, pickDigCurio, type CurioDef,
} from '../data/curios';
import { noteMoment } from '../data/recap';
import { sfx } from '../sfx';
import { BLOCK, type Field } from './field';
import { glow } from './glow';
import type { Game } from './game';

const rnd = Math.random;

interface Pop { x: number; y: number; t: number; id: string }
interface Ambient { x: number; y: number; t: number; id: string }

/** Zeichnet ein Kuriositäten-Icon (Sprite oder einfacher Platzhalter). */
function drawCurio(ctx: CanvasRenderingContext2D, id: string, t: number, x: number, y: number, alpha = 1, scale = 1) {
  if (hasAnim('curio', id)) { drawSprite(ctx, 'curio', id, t, x, y, { alpha, scale }); return; }
  const d = CURIO_BY_ID[id];
  ctx.globalAlpha = alpha;
  ctx.fillStyle = d?.color || '#fff';
  ctx.fillRect(Math.round(x - 3 * scale), Math.round(y - 3 * scale), Math.round(6 * scale), Math.round(6 * scale));
  ctx.globalAlpha = 1;
}

export class Curios {
  private lastField: Field | null = null;
  private pops: Pop[] = [];
  private amb: Ambient | null = null;
  /** Sekunden bis zum nächsten Versuch der Zeitkabine */
  private ambT = AMBIENT_EVERY * (0.5 + rnd());
  private chk = 0;

  constructor(private g: Game) {}

  private get c() { return this.g.s.curio; }

  update(dt: number) {
    const g = this.g;
    if (g.field !== this.lastField) {
      this.lastField = g.field;
      this.amb = null;
      // frisches Feld: vielleicht steckt etwas drin (geladene Felder haben ihren Block schon)
      if (g.field.appear < 1) { this.c.next = ''; this.seed(g.field); }
    }
    // Meilensteine (Level, Kernbruch): einmal pro Sekunde prüfen
    this.chk += dt;
    if (this.chk >= 1) {
      this.chk -= 1;
      const id = dueMilestone(g.s);
      if (id) {
        const k = g.krumel.length ? g.krumel[Math.floor(rnd() * g.krumel.length)] : null;
        const [x, y] = k ? [k.x, k.y] : [(g.field.shaftX0 + g.field.shaftX1) / 2, 0];
        this.find(id, x, y, k ? g.nameOf(k) : undefined);
      }
    }
    this.updateAmbient(dt);
    for (const p of this.pops) p.t += dt;
    if (this.pops.length) this.pops = this.pops.filter(p => p.t < 3);
  }

  // ---------------- Block-Kuriositäten ----------------
  /** Neues Feld: höchstens ein Kuriositäten-Block, selten (Abstand und Chance in data/curios.ts). */
  seed(f: Field) {
    const s = this.g.s;
    const d1 = f.rowDepth(f.rows - 1) + 1;
    const pick = pickDigCurio(this.c, f.depth0, d1, s.totals.playSec || 0, rnd(), rnd());
    if (!pick) return;
    const def = CURIO_BY_ID[pick.id];
    for (let tries = 0; tries < 300; tries++) {
      let y: number;
      if (pick.at !== undefined) {
        // feste Tiefe: die Reihe, die genau diese Tiefe hat
        const rows: number[] = [];
        for (let r = 2; r < f.rows; r++) if (f.rowDepth(r) === pick.at) rows.push(r);
        if (!rows.length) for (let r = 2; r < f.rows; r++) if (f.rowDepth(r) >= pick.at) { rows.push(r); break; }
        if (!rows.length) return;
        y = rows[Math.floor(rnd() * rows.length)];
      } else {
        y = Math.floor(2 + (f.rows - 2) * (0.3 + 0.7 * rnd()));
        if (f.rowDepth(y) < (def.minDepth || 0)) continue;
      }
      const i = f.at(Math.floor(rnd() * f.cols), Math.min(f.rows - 1, y));
      if (i < 0 || !f.isMinable(i) || f.special[i] || f.link[i] >= 0 || f.isGiga(i)) continue;
      if (f.side(f.x(i))) continue; // nicht in Seitenstollen hinter Schluchten
      f.special[i] = 'curio';
      this.c.next = pick.id;
      return;
    }
  }

  /** Ein Kuriositäten-Block ist zerbrochen. */
  onBreak(x: number, y: number) {
    const g = this.g;
    let id = this.c.next;
    if (!id || this.c.found[id]) {
      // geladenes Feld ohne gemerkte Kuriosität: irgendeine passende, die noch fehlt
      const open = CURIOS.filter(d => d.where === 'dig' && !this.c.found[d.id] && (d.at ?? d.minDepth ?? 0) <= g.field.rowDepth(g.field.rows - 1) + 1);
      id = open.length ? open[Math.floor(rnd() * open.length)].id : '';
    }
    this.c.next = '';
    if (id) this.find(id, x, y, g.hitter ? g.nameOf(g.hitter) : undefined);
  }

  // ---------------- Fund ----------------
  find(id: string, x: number, y: number, by?: string) {
    const g = this.g, c = this.c, d = CURIO_BY_ID[id];
    if (!d || c.found[id]) return;
    c.found[id] = Date.now();
    if (by) c.by[id] = by;
    c.last = g.s.totals.playSec || 0;
    g.refreshStats();
    g.emit('stats');
    noteMoment(g.s, 'relic', `Kuriosität: ${d.name}`, 30, d.color);
    if (g.headless) return;
    this.pops.push({ x, y, t: 0, id });
    g.ring(x, y, d.color, 22);
    g.sparkle(x, y, 18);
    g.float(x, y - 22, d.shout || 'KURIOS!', d.color, 9);
    if (g.onScreen(x, y)) sfx('holo', 0.9);
    const n = curioCount(g.s);
    g.rewards.toast({
      text: `Kuriosität gefunden: ${d.name}`,
      sub: `${n === 1 ? 'Was ist das denn? Steht jetzt im Kuriositäten-Kabinett (Album).' : `Schon ${n} von ${CURIOS.length} im Kuriositäten-Kabinett (Album).`}`,
      color: d.color, icon: 'special', life: 7,
    });
  }

  // ---------------- Zeitkabine (Ambiente) ----------------
  private updateAmbient(dt: number) {
    const g = this.g;
    if (this.amb) {
      this.amb.t += dt;
      if (this.amb.t >= AMBIENT_STAY) {
        // verpasst: verschwindet mit einem Wwwrrr, kommt irgendwann wieder
        if (!g.headless && g.onScreen(this.amb.x, this.amb.y)) { g.float(this.amb.x, this.amb.y - 18, 'Wwwrrr…', '#5aa2ff', 7); sfx('portal'); }
        this.amb = null;
      }
      return;
    }
    if (g.headless) return; // nur wer zuschaut, kann sie sehen
    const open = CURIOS.filter(d => d.where === 'ambient' && !this.c.found[d.id] && (g.s.totals.maxDepth || 0) >= (d.need || 0));
    if (!open.length) return;
    this.ambT -= dt;
    if (this.ambT > 0) return;
    const spot = this.ambientSpot();
    if (!spot) { this.ambT = 30; return; }
    this.ambT = AMBIENT_EVERY * (0.6 + 0.8 * rnd());
    this.amb = { x: spot[0], y: spot[1], t: 0, id: open[Math.floor(rnd() * open.length)].id };
    sfx('portal');
  }

  /** Freier Platz im Stollen mit Boden darunter, gerade im Bild. */
  private ambientSpot(): [number, number] | null {
    const g = this.g, f = g.field;
    const cand: number[] = [];
    for (let i = 0; i < f.hp.length; i++) {
      if (f.isAlive(i) || f.build[i] || f.y(i) < 1) continue;
      const below = f.at(f.x(i), f.y(i) + 1), above = f.at(f.x(i), f.y(i) - 1);
      if (below < 0 || !(f.isAlive(below) || f.solid[below])) continue;
      if (above >= 0 && f.build[above]) continue;
      const [x, y] = f.center(i);
      if (g.onScreen(x, y)) cand.push(i);
    }
    if (!cand.length) return null;
    const [x, y] = f.center(cand[Math.floor(rnd() * cand.length)]);
    return [x, y + BLOCK / 2 - 8];
  }

  /** Klick auf die Zeitkabine. */
  click(x: number, y: number): boolean {
    const a = this.amb;
    if (!a || Math.abs(x - a.x) > 10 || Math.abs(y - a.y) > 12) return false;
    this.amb = null;
    const g = this.g;
    const k = g.krumel.length ? g.krumel.reduce((b, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b)) : null;
    this.find(a.id, a.x, a.y, k ? g.nameOf(k) : undefined);
    sfx('portal');
    return true;
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    // Block mit Kuriosität: das Ding schaut etwas heraus (durch den Stein nur schwach)
    for (let i = 0; i < f.special.length; i++) {
      if (f.special[i] !== 'curio' || f.hp[i] <= 0) continue;
      const [x, y] = f.center(i);
      const id = this.c.next;
      const shown = f.exposed[i];
      if (id) drawCurio(ctx, id, t, x, y, shown ? 0.95 : 0.35);
      else if (shown) drawCurio(ctx, 'frageblock', t, x, y, 0.4);
      if (shown && Math.sin(t * 2.4 + i) > 0.75) glow(ctx, x, y, 12, '230,220,255', 0.3);
    }
    if (this.amb) {
      const a = this.amb;
      // auftauchen / verschwinden: blinken, dann fest
      const fadeIn = Math.min(1, a.t / 2), fadeOut = Math.min(1, (AMBIENT_STAY - a.t) / 3);
      const al = Math.min(fadeIn, fadeOut) * (a.t < 2 ? (Math.sin(a.t * 18) > 0 ? 1 : 0.35) : 1);
      glow(ctx, a.x, a.y - 4, 16 + Math.sin(t * 3) * 2, '90,162,255', 0.35 * al);
      drawCurio(ctx, a.id, t, a.x, a.y, al);
      if (Math.sin(t * 4) > 0.6) glow(ctx, a.x, a.y - 9, 5, '255,255,220', 0.6 * al);
    }
    for (const p of this.pops) {
      // schwebt hoch, dreht eine kleine Runde und glitzert
      const k = Math.min(1, p.t / 1.2);
      const y = p.y - 26 * (1 - (1 - k) * (1 - k));
      const al = p.t < 2.4 ? 1 : Math.max(0, 1 - (p.t - 2.4) / 0.6);
      glow(ctx, p.x, y, 18, hexRgb(CURIO_BY_ID[p.id]?.color || '#ffffff'), 0.45 * al);
      drawCurio(ctx, p.id, t, p.x, y + Math.sin(p.t * 4) * 1.5, al, 2);
    }
  }

  /** Lichtquellen für die Licht-Ebene. */
  lights(): [number, number, number][] {
    const out: [number, number, number][] = [];
    if (this.amb) out.push([this.amb.x, this.amb.y, 26]);
    for (const p of this.pops) out.push([p.x, p.y - 20, 24]);
    return out;
  }
}

function hexRgb(h: string): string {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

export type { CurioDef };
