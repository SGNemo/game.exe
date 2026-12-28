// Runde 43 (Wunsch der Person: Glücksspiel soll mehr Dopamin geben, ohne grelle Blitze): Münzen springen bei
// einem Gewinn aus dem Gerät, drehen sich (Pixel-Flip), prallen am Boden ab und kullern aus. Nur Optik, Math.random.
import { sfx } from '../sfx';

interface Coin { x: number; y: number; vx: number; vy: number; t: number; life: number; ph: number; floor: number; bounces: number }

const OUT = '#2a1a10', DARK = '#a8742a', GOLD = '#ffd166', LIGHT = '#fff0b0';

export class CoinShower {
  coins: Coin[] = [];
  private clinkT = 0;

  /** n Münzen aus (x, y) nach oben, Boden bei `floor` (Welt-y). */
  burst(x: number, y: number, n: number, floor: number, spread = 1) {
    for (let i = 0; i < n && this.coins.length < 120; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6 * spread;
      const v = 70 + Math.random() * 90;
      this.coins.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0, life: 2.2 + Math.random() * 0.8, ph: Math.random() * 6, floor: floor - Math.random() * 3, bounces: 0 });
    }
  }

  update(dt: number) {
    this.clinkT -= dt;
    for (const c of this.coins) {
      c.t += dt;
      c.vy += 260 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.y > c.floor) {
        c.y = c.floor;
        if (c.vy > 40 && c.bounces < 3) {
          c.vy *= -0.42; c.vx *= 0.7; c.bounces++;
          if (this.clinkT <= 0) { sfx('coin', 0.9 + Math.random() * 0.4); this.clinkT = 0.09; }
        } else { c.vy = 0; c.vx *= 0.9; }
      }
    }
    this.coins = this.coins.filter(c => c.t < c.life);
  }

  render(ctx: CanvasRenderingContext2D) {
    for (const c of this.coins) {
      const x = Math.round(c.x), y = Math.round(c.y);
      const fade = c.life - c.t;
      ctx.globalAlpha = fade < 0.4 ? Math.max(0, fade / 0.4) : 1;
      // Flip: breit, schmal, Kante (ohne Weiß)
      const f = Math.floor((c.t * (c.vy === 0 ? 3 : 14) + c.ph) % 4);
      const w = f === 0 ? 3 : f === 2 ? 1 : 2;
      ctx.fillStyle = OUT; ctx.fillRect(x - w, y - 4, 2 * w + 1, 7); ctx.fillRect(x - w - 1, y - 3, 2 * w + 3, 5);
      ctx.fillStyle = DARK; ctx.fillRect(x - w + 1, y - 3, 2 * w - 1, 5);
      ctx.fillStyle = GOLD; ctx.fillRect(x - w + 1, y - 3, Math.max(1, 2 * w - 2), 4);
      if (w > 1) { ctx.fillStyle = LIGHT; ctx.fillRect(x - w + 1, y - 3, 1, 2); }
    }
    ctx.globalAlpha = 1;
  }
}
