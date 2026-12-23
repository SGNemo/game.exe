// Grafik-Review Phase C: Kugeln in Erz-Farbe, Nagel-Blitz, Rahmen und Fächer
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/world/plinko';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { BALL_COLOR } = await import('../src/world/plinko');
const { binNeon, BIN_NEON } = await import('../src/world/boardart');
const { ZONES } = await import('../src/data/zones');
const { ORE_VALUE } = await import('../src/world/field');

const sprites = JSON.parse(readFileSync(new URL('../assets/sprites.json', import.meta.url), 'utf8')).sprites;

function game() {
  const g = new Game(newState());
  g.viewW = 1280; g.viewH = 720;
  return g;
}

describe('Kugeln in Erz-Farbe', () => {
  it('jedes Erz hat eine Leuchtfarbe und ein Kugel-Bild', () => {
    const ores = [...Object.keys(ORE_VALUE), 'dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma'];
    for (const o of ores) {
      expect(BALL_COLOR[o], o).toMatch(/^#[0-9a-f]{6}$/);
      expect(sprites.ball.animations[o], o).toBeTruthy();
    }
    for (const z of ZONES) expect(sprites.ball.animations[z.ore]).toBeTruthy();
  });

  it('eine Kugel trägt die Farbe des abgebauten Erzes', () => {
    const g = game();
    g.st.storeCap = 0; // Speicher voll: Kugel rollt sofort ins Brett
    g.storeBall(5, 0, 0, 'rubin');
    expect(g.balls.length).toBe(1);
    // Spezial-Kugeln (Gold, Riese …) haben ihre eigene Farbe, normale die des Erzes
    const b = g.balls[0];
    b.kind = '';
    expect(b.ore).toBe('rubin');
    expect(g.px.trailColor(b, 0)).toBe(BALL_COLOR.rubin);
    b.kind = 'gold';
    expect(g.px.trailColor(b, 0)).not.toBe(BALL_COLOR.rubin);
  });

  it('eingeworfene Kugeln nehmen die Farbe der zuletzt abgebauten Erze', () => {
    const g = game();
    for (let i = 0; i < 40; i++) g.storeBall(1, 0, 0, 'jade');
    g.dropAll();
    for (let i = 0; i < 30 && !g.balls.length; i++) g.update(0.1);
    expect(g.balls.length).toBeGreaterThan(0);
    expect(g.balls.every((b: Ball) => b.ore === 'jade')).toBe(true);
  });
});

describe('Nagelbrett', () => {
  it('ein getroffener Nagel blitzt in der Farbe der Kugel', () => {
    const g = game();
    g.st.storeCap = 0;
    g.storeBall(5, 0, 0, 'saphir');
    const ball = g.balls[0];
    ball.kind = '';
    // Nur diese Kugel: Kugel-Quelle o. Ä. könnte sonst zuerst einen Nagel treffen
    for (let i = 0; i < 400 && !g.pegs.some(p => p.lit > 0); i++) {
      g.balls = g.balls.filter((b: Ball) => b === ball);
      for (const p of g.pegs) p.lit = 0;
      g.update(1 / 60);
      g.balls = g.balls.filter((b: Ball) => b === ball);
    }
    const p = g.pegs.find(q => q.lit > 0)!;
    expect(p).toBeTruthy();
    expect(p.hue).toBe(BALL_COLOR.saphir);
  });

  it('Fächer haben vier Neon-Farben nach Multiplikator', () => {
    expect([0.3, 1, 3, 10, 500].map(binNeon)).toEqual([0, 1, 2, 3, 3]);
    expect(new Set(BIN_NEON).size).toBe(4);
  });

  it('Rahmen, Trichter und Trennwand sind als Sprites da', () => {
    for (const n of ['tl', 'top', 'tr', 'left', 'right', 'bl', 'bottom', 'br', 'back']) expect(sprites.plinko_frame.animations[n], n).toBeTruthy();
    expect(Object.keys(sprites.plinko_funnel.animations)).toEqual(['idle', 'lit']);
    expect(Object.keys(sprites.plinko_post.animations)).toEqual(['normal', 'lit']);
  });
});
