// Kleines Intro beim allerersten Start (Wunsch der Person, Runde 20).
// Anfangs steht noch nichts: eine leere Lichtung. Ein Krümel kommt mit Bündel an, schaut sich um, entdeckt ein
// Glitzern im Boden, gräbt ein Loch, zimmert den Förderturm, stellt sich (stolz) ein Denkmal hin und winkt:
// los geht's. Dieser Krümel ist danach dein erster Arbeiter. Nur Optik; das Spiel steht während des Intros still
// (main.ts ruft statt game.update nur intro.tick). Überspringen jederzeit (Knopf oben rechts, Esc).
// Zeitplan rein (`introPhase`), damit er testbar ist; Zeichnen über Haken in game.renderEnv.
import { drawSprite, hasAnim } from '../assets';
import { sfx, wsfx } from '../sfx';
import { BLOCK, GROUND_Y, SHAFT_ROWS } from './field';
import { glow } from './glow';
import type { Game } from './game';

/** Abschnitte des Intros mit Startzeit (s). Wenig Text (Wunsch der Person). */
export const INTRO_STEPS = [
  { id: 'dawn', at: 0 }, // leere Lichtung, Bild blendet auf
  { id: 'walk', at: 1.4 }, // Krümel wandert mit Bündel herein
  { id: 'look', at: 5.4 }, // bleibt stehen, schaut sich um
  { id: 'glint', at: 7.2 }, // etwas glitzert im Boden
  { id: 'dig', at: 9.6 }, // Loch graben
  { id: 'tower', at: 13 }, // Förderturm zimmern
  { id: 'statue', at: 17.6 }, // Denkmal für sich selbst
  { id: 'ready', at: 20.6 }, // winkt: los geht's
  { id: 'end', at: 23.4 },
] as const;
export type IntroStep = (typeof INTRO_STEPS)[number]['id'];
export const INTRO_LEN = INTRO_STEPS[INTRO_STEPS.length - 1].at;

/** Sprechblasen (kurz!). */
export const INTRO_SAY: Partial<Record<IntroStep, [string, number, number]>> = {
  // Text, sichtbar von … bis (Anteil des Abschnitts)
  look: ['Hm …', 0.1, 0.9],
  glint: ['Da unten glitzert was!', 0.2, 1],
  statue: ['Sieht aus wie ich.', 0.62, 1],
  ready: ["Los geht's!", 0.25, 0.95],
};

/** Welcher Abschnitt läuft zur Zeit t, und wie weit ist er (0..1)? */
export function introPhase(t: number): { id: IntroStep; p: number; at: number } {
  if (t >= INTRO_LEN) return { id: 'end', p: 1, at: INTRO_LEN };
  for (let i = INTRO_STEPS.length - 2; i >= 0; i--) {
    const a = INTRO_STEPS[i], b = INTRO_STEPS[i + 1];
    if (t >= a.at) return { id: a.id, p: Math.min(1, (t - a.at) / (b.at - a.at)), at: a.at };
  }
  return { id: 'dawn', p: 0, at: 0 };
}

/** Bau-Fortschritt in Stufen (Balken für Balken statt gleitend), 0..1. */
export function buildSteps(p: number, n: number): number {
  return Math.max(0, Math.min(1, Math.floor(p * (n + 0.999)) / n));
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => v * v * (3 - 2 * v);

type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number };

export class Intro {
  active = true;
  t = 0;
  /** Krümel (Welt-x, Bodenhöhe = GROUND_Y) */
  kx = 0;
  private flip = false;
  private anim = 'walk';
  private motes: Mote[] = [];
  private lastStep: IntroStep | '' = '';
  private towerShown = 0;
  private statueShown = 0;
  private digT = 0;
  /** Wird bei Ende/Überspringen gerufen (einmal). */
  onEnd: (() => void) | null = null;

  constructor(private g: Game) {
    this.kx = this.shaftX - 170;
  }

  get shaftX() { const f = this.g.field; return (f.shaftX0 + f.shaftX1) / 2; }
  get statueX() { return this.g.envProps.find(p => p.kind === 'statue')?.x ?? this.shaftX + 60; }
  get step(): IntroStep { return introPhase(this.t).id; }
  /** Sprechblase gerade (oder null). */
  get say(): string | null {
    const ph = introPhase(this.t);
    const say = INTRO_SAY[ph.id];
    return say && ph.p >= say[1] && ph.p <= say[2] ? say[0] : null;
  }

  /** Wie viel vom Förderturm (shaft) bzw. Denkmal (statue) schon steht, 0..1. Alles andere: 1. */
  propVis(kind: string): number {
    if (!this.active) return 1;
    if (kind === 'shaft') return this.towerShown;
    if (kind === 'statue') return this.statueShown;
    return 1;
  }
  /** Höhe eines Props für den Bau-Ausschnitt (von unten nach oben). */
  propH(kind: string) { return kind === 'shaft' ? 90 : 52; }

  /** Schacht-Fackeln erst, wenn das Loch fertig ist (vorher steht ja noch nichts). */
  hidesTorch(x: number, y: number): boolean {
    if (!this.active || this.hole() >= 1) return false;
    const f = this.g.field;
    return y <= 4 && x >= f.shaftX0 - 2 && x <= f.shaftX1 + 2;
  }

  /** Läuft statt game.update (Spiel steht still, nur Zeit/Kamera/Optik). */
  tick(dt: number) {
    if (!this.active) return;
    const g = this.g;
    this.t += dt;
    g.time += dt;
    const ph = introPhase(this.t), sx = this.shaftX;
    if (ph.id !== this.lastStep) this.enter(ph.id);
    // Krümel-Weg und Animation je Abschnitt
    const walkTo = (x: number, speed: number) => {
      const d = x - this.kx;
      if (Math.abs(d) < 0.6) { this.kx = x; return true; }
      this.kx += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
      this.flip = d < 0;
      this.anim = 'walk';
      return false;
    };
    switch (ph.id) {
      case 'dawn': this.anim = 'walk'; break;
      case 'walk': walkTo(sx - 26, 38); break;
      case 'look': this.anim = ph.p < 0.75 ? 'look' : 'idle'; this.flip = ph.p > 0.35 && ph.p < 0.7; break;
      case 'glint': this.flip = false; this.anim = ph.p > 0.25 ? 'cheer' : 'idle'; this.sparkle(dt, 1 - ph.p * 0.3); break;
      case 'dig':
        if (walkTo(sx - 12, 30)) {
          this.anim = 'mine'; this.flip = false;
          this.digT += dt;
          if (this.digT > 0.34) { this.digT = 0; this.dirt(sx, GROUND_Y + this.hole() * SHAFT_ROWS * BLOCK, 5); wsfx('dig', 0.9 + Math.random() * 0.2, 'soft'); }
        }
        this.sparkle(dt, 0.3);
        break;
      case 'tower': {
        if (walkTo(sx - 40, 34)) {
          this.anim = hasAnim('krumel', 'place') ? 'place' : 'mine'; this.flip = false;
          const v = buildSteps(clamp01((ph.p - 0.08) / 0.84), 7);
          if (v > this.towerShown) { this.towerShown = v; this.puff(sx, GROUND_Y - this.propH('shaft') * v + 6, 8); wsfx('dig', 0.7 + v * 0.5, 'wood'); }
        }
        break;
      }
      case 'statue': {
        this.towerShown = 1;
        const st = this.statueX, side = st > sx ? -1 : 1;
        if (walkTo(st + side * 16, 40)) {
          this.anim = ph.p < 0.6 ? (hasAnim('krumel', 'place') ? 'place' : 'mine') : 'cheer';
          this.flip = side < 0;
          const v = buildSteps(clamp01((ph.p - 0.05) / 0.5), 4);
          if (v > this.statueShown) { this.statueShown = v; this.puff(st, GROUND_Y - this.propH('statue') * v + 8, 6); wsfx('dig', 0.8 + v * 0.4, 'stone'); }
        }
        break;
      }
      case 'ready':
        this.statueShown = 1;
        if (walkTo(sx - 20, 40)) { this.anim = hasAnim('krumel', 'wave') ? 'wave' : 'cheer'; this.flip = false; }
        break;
      case 'end': this.finish(); return;
    }
    this.updateMotes(dt);
    this.camera(dt, ph.id, ph.p);
  }

  private enter(id: IntroStep) {
    this.lastStep = id;
    if (id === 'glint') sfx('chime');
    if (id === 'ready') sfx('unlock');
  }

  /** Wie tief das Loch schon ist (0..1). */
  hole(): number {
    const ph = introPhase(this.t);
    const order = INTRO_STEPS.findIndex(s => s.id === ph.id), dig = INTRO_STEPS.findIndex(s => s.id === 'dig');
    if (order < dig) return 0;
    if (order > dig) return 1;
    return ease(clamp01((ph.p - 0.12) / 0.85));
  }

  /** Kamera: nah an der Lichtung, am Ende gleitet sie zum Feld (dort übernimmt das Spiel). */
  private camera(dt: number, id: IntroStep, p: number) {
    const g = this.g, sx = this.shaftX;
    const fit = g.fitZoom();
    const wantW = id === 'statue' || id === 'ready' ? 300 : id === 'tower' ? 260 : 230; // sichtbare Welt-Breite
    let zx = (g.viewW / wantW) / fit;
    let cx = id === 'dawn' || id === 'walk' ? Math.max(this.kx + 40, sx - 70) : id === 'statue' ? (sx + this.statueX) / 2 : sx;
    let cy = GROUND_Y - 26;
    if (id === 'ready' && p > 0.55) { const q = ease((p - 0.55) / 0.45); cy += q * 40; zx *= 1 - q * 0.25; }
    const k = this.t < 0.05 ? 1 : Math.min(1, dt * 2.2);
    g.camX += (cx - g.camX) * k;
    g.camY += (cy - g.camY) * k;
    g.userZoom += (zx - g.userZoom) * k;
    g.zoom = fit * g.userZoom;
  }

  /** Glitzern aus dem Boden (sanft, kein Blinken). */
  private sparkle(dt: number, rate: number) {
    if (Math.random() < dt * 14 * rate) {
      const sx = this.shaftX;
      this.motes.push({ x: sx + (Math.random() - 0.5) * 14, y: GROUND_Y + 2, vx: (Math.random() - 0.5) * 8, vy: -14 - Math.random() * 18, life: 0, max: 1 + Math.random() * 0.8, c: Math.random() < 0.6 ? '#ffe9a8' : '#c8b6ff', s: 1 });
    }
  }
  private dirt(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.motes.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 30), vy: -40 - Math.random() * 40, life: 0, max: 0.7 + Math.random() * 0.3, c: Math.random() < 0.5 ? '#6b4a3a' : '#8a6248', s: Math.random() < 0.4 ? 2 : 1 });
  }
  private puff(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.motes.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 20, vy: -6 - Math.random() * 10, life: 0, max: 0.6 + Math.random() * 0.5, c: '#d9cbb8', s: 2 });
  }
  private updateMotes(dt: number) {
    for (const m of this.motes) {
      m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.c === '#6b4a3a' || m.c === '#8a6248') m.vy += 160 * dt;
    }
    this.motes = this.motes.filter(m => m.life < m.max);
  }

  /** Schacht-Öffnung zudecken, solange nicht gegraben ist (Haken in renderEnv, Welt-Koordinaten). */
  renderCover(ctx: CanvasRenderingContext2D, pat: CanvasPattern | string | null) {
    if (!this.active) return;
    const f = this.g.field, x0 = f.shaftX0 - 2, x1 = f.shaftX1 + 2, w = x1 - x0;
    const depth = SHAFT_ROWS * BLOCK, dug = this.hole(), top = GROUND_Y;
    if (dug >= 1) return;
    // Loch wird von oben nach unten tiefer und dabei breiter; darunter und daneben noch Erde
    const holeW = Math.round(w * (0.3 + 0.7 * dug)), hy = Math.round(depth * dug);
    const hx0 = Math.round(x0 + (w - holeW) / 2);
    ctx.fillStyle = pat ?? '#2a1d2e';
    if (dug <= 0) ctx.fillRect(x0, top, w, depth);
    else {
      ctx.fillRect(x0, top, hx0 - x0, depth);
      ctx.fillRect(hx0 + holeW, top, x1 - hx0 - holeW, depth);
      ctx.fillRect(hx0, top + hy, holeW, depth - hy);
      ctx.fillStyle = 'rgba(14,8,22,0.55)'; // frisch gegraben: Loch noch dunkel
      ctx.fillRect(hx0, top, holeW, hy);
      ctx.fillStyle = 'rgba(138,98,72,0.8)';
      ctx.fillRect(hx0, top + hy - 1, holeW, 1);
    }
    // Gras über dem Rest
    const gr = this.g.surface?.biome.grass ?? ['#2f6e4f', '#3f8a5c', '#6fc98a'];
    for (let x = x0; x < x1; x += 4) {
      if (dug > 0 && x + 4 > hx0 && x < hx0 + holeW) continue;
      ctx.fillStyle = (x / 4) % 2 ? gr[0] : gr[1];
      ctx.fillRect(x, top + 1, 4, 2);
    }
  }

  /** Krümel, Bündel, Glitzern, Staub (im Boden-Koordinatensystem: y = 0 ist der Boden). */
  render(ctx: CanvasRenderingContext2D) {
    if (!this.active) return;
    const g = this.g, t = g.time, ph = introPhase(this.t), sx = this.shaftX;
    // Glitzern im Boden: weiches Leuchten, langsam an- und abschwellend
    const order = INTRO_STEPS.findIndex(s => s.id === ph.id);
    if (order >= 3 && order <= 4) {
      const a = (ph.id === 'glint' ? ease(clamp01(ph.p * 3)) : 1 - ph.p) * (0.55 + 0.15 * Math.sin(t * 2));
      glow(ctx, sx, 2, 26, '255,214,140', a, 'soft');
      glow(ctx, sx, 2, 10, '255,240,200', a, 'soft');
    }
    for (const m of this.motes) {
      const a = 1 - m.life / m.max;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = m.c;
      ctx.fillRect(Math.round(m.x), Math.round(m.y - GROUND_Y), m.s, m.s);
    }
    ctx.globalAlpha = 1;
    // Krümel
    const x = this.kx, y = -8;
    drawSprite(ctx, 'krumel', this.anim, t, x, y, { flip: this.flip, smooth: true });
    // Bündel am Stock, bis er anfängt zu arbeiten
    if (order <= 3) {
      const d = this.flip ? 1 : -1, bob = this.anim === 'walk' ? Math.round(Math.sin(t * 12) * 0.6) : 0;
      ctx.fillStyle = '#7a5236';
      for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(x + d * (1 + i)), Math.round(y - 3 - i * 0.8 + bob), 1, 1);
      ctx.fillStyle = '#c9714f';
      ctx.fillRect(Math.round(x + d * 7 - 2), Math.round(y - 10 + bob), 5, 4);
      ctx.fillStyle = '#e8a07a';
      ctx.fillRect(Math.round(x + d * 7 - 1), Math.round(y - 10 + bob), 2, 1);
      ctx.fillStyle = '#ffe7b0';
      ctx.fillRect(Math.round(x + d * 7), Math.round(y - 8 + bob), 1, 1);
    }
    // weiches Licht um den Krümel (früh am Morgen)
    glow(ctx, x, y, 18, '255,200,150', 0.18, 'soft');
  }

  /** Spiel übernimmt: einmal. */
  finish() {
    if (!this.active) return;
    this.active = false;
    this.motes.length = 0;
    this.onEnd?.();
  }
}
