// Runde 8: Wetter im Dorf. Regen, Schnee, Nebel, Sternschnuppen-Nacht und Regenbogen wechseln sich ab, passend
// zu Tag und Nacht (sky.ts). Viel Atmosphäre, nur leichte, zeitlich begrenzte Wirkung. Zahlen in data/stories.ts.
import { drawSprite, hasAnim } from '../assets';
import { RAINBOW_CHANCE, STAR_CLICK, STAR_EVERY, STAR_LIFE, STAR_ORE_SEC, WEATHER, WEATHER_FADE, nextWeather, type WeatherId } from '../data/stories';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import { FX } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { dayPhase, daylight } from './sky';

const rnd = Math.random;
const hash = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };

interface Star { x: number; y: number; tx: number; ty: number; t: number; land: number; life: number; ph: number }

export class Weather {
  id: WeatherId = 'klar';
  /** Stärke 0..1 (blendet ein und aus) */
  k = 0;
  /** Sekunden, die das aktuelle Wetter noch dauert */
  left = 200 + rnd() * 120;
  private starT = 3;
  stars: Star[] = [];
  /** Schnee bleibt eine Weile liegen (0..1) */
  private snowCover = 0;

  constructor(private g: Game) {}

  private get def() { return WEATHER[this.id]; }
  /** Erz-Faktor (Regen, Regenbogen) */
  get oreMult(): number { return 1 + ((this.def.ore ?? 1) - 1) * this.k; }
  /** Schaden-Faktor (Schnee) */
  get dmgMult(): number { return 1 + ((this.def.dmg ?? 1) - 1) * this.k; }
  /** Zonen-Ereignisse kommen so viel schneller (Nebel) */
  get eventMult(): number { return 1 + ((this.def.events ?? 1) - 1) * this.k; }

  private night(): boolean { return daylight(dayPhase(this.g.time)) < 0.5; }

  /** Wetter gezielt setzen (Test: window.game.weather.set('regen')). */
  set(id: WeatherId, quiet = false) {
    const prev = this.id;
    this.id = id;
    const d = WEATHER[id];
    this.left = d.dur[0] + rnd() * (d.dur[1] - d.dur[0]);
    this.k = 0;
    if (id !== 'sterne') this.stars = this.stars.filter(s => s.land >= 0);
    if (quiet) return;
    if (d.sub) {
      this.g.rewards.toast({ text: d.name, sub: d.sub, color: d.color, life: 3 });
      if (id === 'regenbogen' || id === 'sterne') sfx('relic', 2);
    } else if (prev !== 'klar') this.g.rewards.toast({ text: 'Der Himmel klart auf', sub: 'das Wetter ist wieder ruhig', color: d.color, life: 2 });
  }

  update(dt: number) {
    const g = this.g;
    this.left -= dt;
    if (this.left <= 0) {
      const night = this.night();
      if (this.id === 'regen' && !night && rnd() < RAINBOW_CHANCE) this.set('regenbogen');
      else this.set(nextWeather(this.id, night, rnd()));
    }
    // Ein- und Ausblenden; Sternschnuppen enden, sobald es hell wird
    const fading = this.left < WEATHER_FADE || (this.id === 'sterne' && !this.night());
    this.k = Math.max(0, Math.min(1, this.k + (fading ? -dt : dt) / WEATHER_FADE));
    if (this.id === 'sterne' && !this.night() && this.k <= 0) this.left = 0;
    this.snowCover = Math.max(0, Math.min(1, this.snowCover + (this.id === 'schnee' ? dt / 90 * this.k : -dt / 60)));

    // Sternenstaub: Sternschnuppe fliegt herab und bleibt leuchtend im Dorf liegen
    if (this.id === 'sterne' && this.k > 0.5) {
      this.starT -= dt;
      if (this.starT <= 0 && this.stars.length < 6) {
        this.starT = STAR_EVERY[0] + rnd() * (STAR_EVERY[1] - STAR_EVERY[0]);
        const half = Math.max(160, g.villageHalf);
        const tx = (rnd() * 2 - 1) * half;
        this.stars.push({ x: tx - 160 - rnd() * 80, y: GROUND_Y - 260 - rnd() * 60, tx, ty: GROUND_Y - 3, t: 0, land: -1, life: STAR_LIFE, ph: rnd() * 9 });
      }
    }
    for (const s of this.stars) {
      s.t += dt;
      if (s.land < 0) {
        const q = Math.min(1, s.t / 1.2);
        if (q >= 1) { s.land = 0; s.x = s.tx; s.y = s.ty; g.sparkle(s.x, s.y, 6); }
      } else {
        s.land += dt;
        if (s.land >= s.life) this.collect(s, false);
      }
    }
    this.stars = this.stars.filter(s => s.life > 0);
  }

  private collect(s: Star, clicked: boolean) {
    const g = this.g;
    const v = Math.max(5, g.s.oreRate) * STAR_ORE_SEC * (clicked ? STAR_CLICK : 1);
    g.addOre(v, s.x, s.y, true);
    g.floatNum(s.x, s.y - 10, v, '#ffe38a', clicked ? 9 : 6);
    if (clicked) { g.ring(s.x, s.y, '#ffe38a', 18); g.sparkle(s.x, s.y, 10); sfx('relic', 2.2); }
    s.life = 0;
    if (!g.s.wx) g.s.wx = {};
    g.s.wx.stars = (g.s.wx.stars || 0) + (clicked ? 1 : 0);
  }

  /** Klick auf liegenden Sternenstaub sammelt ihn mit ×STAR_CLICK ein. */
  click(x: number, y: number): boolean {
    for (const s of this.stars) {
      if (s.land < 0 || s.life <= 0) continue;
      if (Math.abs(x - s.x) < 12 && Math.abs(y - s.y) < 14) { this.collect(s, true); this.stars = this.stars.filter(q => q.life > 0); return true; }
    }
    return false;
  }

  /** Hinter Dorf und Bergen: Himmel trüben, Regenbogen. */
  renderBack(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view;
    if (v.y0 >= GROUND_Y || this.k <= 0) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = Math.max(v.y0, GROUND_Y - 600);
    if (this.id === 'regen' || this.id === 'nebel' || this.id === 'schnee') {
      // Wolkendecke: in Stufen grau-lila, oben dichter (Pixel-Look)
      const col = this.id === 'schnee' ? '200,200,230' : this.id === 'nebel' ? '170,160,200' : '60,60,90';
      for (let b = 0; b < 6; b++) {
        const y = top + (GROUND_Y - top) * b / 6;
        ctx.fillStyle = `rgba(${col},${(0.28 - b * 0.04) * this.k})`;
        ctx.fillRect(x0, y, w, (GROUND_Y - top) / 6 + 1);
      }
    }
    if (this.id === 'regenbogen') {
      const cx = (v.x0 + v.x1) / 2 + 60 - g.camX * 0.05, r0 = Math.max(180, Math.min(320, w * 0.32));
      const cols = ['255,90,90', '255,170,80', '255,230,110', '120,220,130', '110,170,255', '170,120,255'];
      ctx.lineWidth = 5;
      for (let i = 0; i < cols.length; i++) {
        ctx.strokeStyle = `rgba(${cols[i]},${0.4 * this.k})`;
        ctx.beginPath(); ctx.arc(cx, GROUND_Y + 40, r0 - i * 5, Math.PI, 2 * Math.PI); ctx.stroke();
      }
    }
  }

  /** Vor dem Dorf: Regen, Schnee, Nebelschwaden, Sternenstaub. */
  renderFront(ctx: CanvasRenderingContext2D) {
    const g = this.g, v = g.view, t = g.time, k = this.k;
    if (v.y0 >= GROUND_Y) return;
    const x0 = v.x0, w = v.x1 - v.x0, top = Math.max(v.y0, GROUND_Y - 600), h = GROUND_Y - top;
    const many = FX.level === 'low' ? 0.4 : FX.level === 'high' ? 1.6 : 1;
    if (this.snowCover > 0) {
      // liegender Schnee auf dem Boden
      ctx.fillStyle = `rgba(240,244,255,${0.85 * this.snowCover})`;
      ctx.fillRect(x0, GROUND_Y - 1 - Math.round(this.snowCover * 2), w, 1 + Math.round(this.snowCover * 2));
    }
    if (k > 0 && this.id === 'regen') {
      const n = Math.round(140 * many * k), span = w + 80;
      ctx.fillStyle = 'rgba(160,190,255,0.55)';
      for (let i = 0; i < n; i++) {
        const sp = 260 + hash(i) * 120;
        const x = ((hash(i + 3) * span + t * 40 - g.camX * 0.2) % span + span) % span + x0 - 40;
        const y = ((hash(i + 7) * h + t * sp) % h) + top;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 5);
        if (y > GROUND_Y - 6 && i % 3 === 0) { ctx.fillRect(Math.round(x) - 1, GROUND_Y - 2, 1, 1); ctx.fillRect(Math.round(x) + 1, GROUND_Y - 2, 1, 1); }
      }
    }
    if (k > 0 && this.id === 'schnee') {
      const n = Math.round(110 * many * k), span = w + 80;
      for (let i = 0; i < n; i++) {
        const sp = 18 + hash(i) * 18;
        const x = ((hash(i + 3) * span + Math.sin(t * 0.8 + i) * 10 - g.camX * 0.1) % span + span) % span + x0 - 40;
        const y = ((hash(i + 7) * h + t * sp) % h) + top;
        ctx.fillStyle = i % 4 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(220,230,255,0.75)';
        const sz = i % 5 === 0 ? 2 : 1;
        if (hasAnim('weather', 'snow') && sz === 2) drawSprite(ctx, 'weather', 'snow', t + i, x, y);
        else ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
    }
    if (k > 0 && this.id === 'nebel') {
      // Nebelschwaden: breite, flache Bänder ziehen langsam vorbei
      for (let i = 0; i < 7; i++) {
        const bw = 220 + hash(i) * 200, span = w + bw * 2;
        const x = ((hash(i + 11) * span + t * (6 + hash(i + 2) * 8)) % span + span) % span + x0 - bw;
        const y = GROUND_Y - 8 - hash(i + 5) * 70;
        for (let s = 0; s < 3; s++) {
          ctx.fillStyle = `rgba(210,200,235,${(0.08 - s * 0.02) * k})`;
          ctx.fillRect(Math.round(x + s * 12), Math.round(y - 6 + s * 3), Math.round(bw - s * 24), 10 - s * 3);
        }
      }
    }
    for (const s of this.stars) {
      if (s.land < 0) {
        const q = Math.min(1, s.t / 1.2), x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q;
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = `rgba(255,230,150,${0.8 - j * 0.13})`;
          ctx.fillRect(Math.round(x - (s.tx - s.x) * 0.03 * j), Math.round(y - (s.ty - s.y) * 0.03 * j), 2, 2);
        }
        glow(ctx, x, y, 10, '255,227,138', 0.6);
      } else {
        const al = Math.min(1, (s.life - s.land) / 1.5);
        const bob = Math.sin(t * 3 + s.ph) * 1.5;
        glow(ctx, s.x, s.y - 3 + bob, 14 + 3 * Math.sin(t * 4 + s.ph), '255,227,138', 0.55 * al);
        this.g.sky.lights.push([s.x, s.y, 26, 0.7 * al]);
        if (hasAnim('weather', 'stardust')) drawSprite(ctx, 'weather', 'stardust', t + s.ph, s.x, s.y - 4 + bob, { alpha: al });
        else {
          ctx.globalAlpha = al;
          ctx.fillStyle = '#ffe38a'; ctx.fillRect(s.x - 2, s.y - 6 + bob, 4, 4);
          ctx.fillStyle = '#fff'; ctx.fillRect(s.x - 1, s.y - 5 + bob, 2, 2);
          if (Math.floor(t * 4 + s.ph) % 2 === 0) { ctx.fillStyle = '#ffe38a'; ctx.fillRect(s.x - 4, s.y - 4 + bob, 1, 1); ctx.fillRect(s.x + 3, s.y - 7 + bob, 1, 1); }
          ctx.globalAlpha = 1;
        }
      }
    }
  }
}
