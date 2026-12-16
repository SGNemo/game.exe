// Legendäre Helden: kommen aus Packs (Karten der Art "Held"), laufen im Dorf herum und geben nur Boni.
// Sie bleiben für immer (Karten überleben auch den Kernbruch). Optik: eigenes Sheet "hero", sonst goldener Krümel.
import { drawSprite, hasAnim } from '../assets';
import { HEROES } from '../data/cards';
import type { GameState } from '../state';

interface Hero {
  id: string;
  anim: string;
  tint: string;
  name: string;
  x: number;
  tx: number;
  dir: number;
  mode: 'walk' | 'idle' | 'sit' | 'wave' | 'hop' | 'look' | 'dance';
  wait: number;
  phase: number;
  lvl: number;
}

export class Heroes {
  private list: Hero[] = [];

  /** Gleicht die Helden mit den Karten ab und lässt sie herumspazieren. */
  update(dt: number, s: GameState, half: number) {
    for (const h of HEROES) {
      const lvl = s.cards[h.id] || 0;
      let e = this.list.find(x => x.id === h.id);
      if (lvl > 0 && !e) {
        // neuer Held: läuft vom Dorfrand herein
        const side = Math.random() < 0.5 ? -1 : 1;
        e = { id: h.id, anim: h.anim, tint: h.tint, name: h.name, x: side * (half + 20), tx: (Math.random() - 0.5) * half, dir: -side, mode: 'walk', wait: 0, phase: Math.random() * 10, lvl };
        this.list.push(e);
      }
      if (e) e.lvl = lvl;
    }
    this.list = this.list.filter(e => e.lvl > 0);
    const lim = Math.max(60, half - 16);
    for (const e of this.list) {
      e.phase += dt;
      if (e.mode === 'walk') {
        const d = e.tx - e.x;
        e.dir = Math.sign(d) || e.dir;
        const sp = e.anim === 'drache' ? 22 : 14;
        if (Math.abs(d) < 1) { e.mode = pickRest(); e.wait = e.mode === 'hop' ? 1.2 + Math.random() * 1.5 : 3 + Math.random() * 8; }
        else e.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
      } else if ((e.wait -= dt) <= 0) {
        e.mode = 'walk';
        e.tx = Math.max(-lim, Math.min(lim, e.x + (Math.random() - 0.5) * 220));
      }
    }
  }

  /** Zeichnet die Helden. ctx ist so verschoben, dass y = 0 der Dorfboden ist. */
  draw(ctx: CanvasRenderingContext2D, t: number, x0: number, x1: number) {
    for (const e of this.list) {
      if (e.x < x0 - 30 || e.x > x1 + 30) continue;
      const fly = e.anim === 'drache' ? -6 - Math.sin(e.phase * 3) * 2 : 0;
      const y = -10 + fly;
      // goldene Aura
      ctx.globalCompositeOperation = 'lighter';
      const r = 14 + Math.sin(t * 3 + e.x) * 2;
      const g = ctx.createRadialGradient(e.x, y, 0, e.x, y, r);
      g.addColorStop(0, 'rgba(255,215,110,0.38)');
      g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(e.x - r, y - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
      const own = e.anim + '_' + (e.mode === 'walk' ? 'walk' : e.mode === 'idle' ? 'idle' : hasAnim('hero', e.anim + '_' + e.mode) ? e.mode : 'idle');
      if (hasAnim('hero', own)) drawSprite(ctx, 'hero', own, e.phase, e.x, y, { flip: e.dir < 0, smooth: true });
      else {
        const k = e.mode === 'walk' ? 'walk' : e.mode === 'sit' ? 'rest' : e.mode === 'wave' || e.mode === 'hop' ? 'cheer' : e.mode === 'dance' ? 'dance' : e.mode === 'look' ? 'look' : 'idle';
        drawSprite(ctx, 'krumel', k, e.phase, e.x, y, { flip: e.dir < 0, tint: e.tint, scale: 1.25, smooth: true });
        // Krone als Erkennungszeichen
        const bob = e.mode === 'walk' ? Math.abs(Math.sin(e.phase * 10)) : 0;
        ctx.fillStyle = '#ffd04d';
        const cx = Math.round(e.x) - 3, cy = Math.round(y - 13 - bob);
        ctx.fillRect(cx, cy + 2, 7, 2);
        ctx.fillRect(cx, cy, 1, 2); ctx.fillRect(cx + 3, cy - 1, 1, 3); ctx.fillRect(cx + 6, cy, 1, 2);
        ctx.fillStyle = '#ff4fb4'; ctx.fillRect(cx + 3, cy + 2, 1, 1);
      }
      // Funkeln
      if (Math.sin(t * 5 + e.x * 0.3) > 0.92) {
        ctx.fillStyle = '#fff6c0';
        const sx = e.x + Math.sin(t * 13 + e.x) * 8, sy = y - 6 + Math.cos(t * 11) * 6;
        ctx.fillRect(sx - 0.5, sy - 1.5, 1, 3); ctx.fillRect(sx - 1.5, sy - 0.5, 3, 1);
      }
    }
  }

  get count() { return this.list.length; }
}

function pickRest(): Hero['mode'] {
  const r = Math.random();
  // nur Optik: Ruhe-Arten der Helden
  return r < 0.32 ? 'idle' : r < 0.58 ? 'sit' : r < 0.7 ? 'wave' : r < 0.8 ? 'look' : r < 0.9 ? 'hop' : 'dance';
}
