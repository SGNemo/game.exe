// Grafik-Review Phase B: Meldungs-Spur, gebündelte Schwebe-Texte, Zonen-Schriftzug
import { describe, expect, it } from 'vitest';
import type { Toast } from '../src/world/rewards';

// Das echte Spiel ohne Browser (wie tools/sim.ts): nur Speicher und window nachbauen
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { FC } = await import('../src/world/fc');

function game() {
  const g = new Game(newState());
  g.viewW = 1280; g.viewH = 720;
  return g;
}

describe('Schwebe-Texte', () => {
  it('viele kleine Zahlen an einer Stelle werden zu einer großen', () => {
    const g = game();
    for (let i = 0; i < 10; i++) g.floatNum(100, 100, 5, FC.ore, 7);
    expect(g.floaters.length).toBe(1);
    expect(g.floaters[0].val).toBe(50);
    expect(g.floaters[0].n).toBe(10);
    expect(g.floaters[0].text).toBe('+50');
    expect(g.floaters[0].size).toBeGreaterThan(7);
  });
  it('andere Art oder weit weg bleibt getrennt', () => {
    const g = game();
    g.floatNum(100, 100, 5, FC.ore, 7);
    g.floatNum(100, 100, 5, FC.dmg, 7, '');
    g.floatNum(100 + 5000, 100, 5, FC.ore, 7);
    expect(g.floaters.length).toBe(3);
  });
  it('gleiche Rufe werden gezählt, Gemurmel nur ausgedünnt', () => {
    const g = game();
    for (let i = 0; i < 4; i++) g.float(0, 0, 'KRIT!', FC.crit, 7);
    for (let i = 0; i < 4; i++) g.float(300, 0, 'z', FC.talk, 5);
    expect(g.floaters.length).toBe(2);
    expect(g.floaters[0].n).toBe(4);
    expect(g.floaters[1].n).toBe(1);
  });
  it('alte Schwebe-Texte nehmen nichts mehr auf', () => {
    const g = game();
    g.floatNum(0, 0, 5, FC.ore, 7);
    g.floaters[0].life = 0.2;
    g.floatNum(0, 0, 5, FC.ore, 7);
    expect(g.floaters.length).toBe(2);
  });
  it('jede Art hat ihre eigene feste Farbe', () => {
    const cols = Object.values(FC);
    expect(new Set(cols).size).toBe(cols.length);
  });
});

describe('Meldungs-Spur', () => {
  it('game.banner landet als Meldung in der Spur und liegt nicht mehr über dem Feld', () => {
    const g = game();
    const got: Toast[] = [];
    g.rewards.onToast(t => got.push(t));
    g.banner = { text: 'Ziel geschafft!', sub: 'Test', life: 2.6, color: '#9fe3a0' };
    expect(got.length).toBe(1);
    expect(got[0].text).toBe('Ziel geschafft!');
    expect(got[0].life).toBeGreaterThan(2.6);
    expect(g.banner).toBeNull();
  });
  it('Zonen-Wechsel: großer Schriftzug statt Meldung, Höhlen-Art nur als kleine Meldung', () => {
    const g = game();
    const got: Toast[] = [];
    g.rewards.onToast(t => got.push(t));
    g.scenery.update(0.1); // merkt sich den Start (kein Schriftzug beim Laden)
    expect(g.splash).toBeNull();
    g.s.run.maxDepth = 7; // Pilzgarten: gleiche Zone, neue Höhlen-Art
    g.scenery.update(0.1);
    expect(g.splash).toBeNull();
    expect(got.some(t => t.text.includes('Pilzgarten'))).toBe(true);
    g.s.run.maxDepth = 12; // Lehmgrube: neue Zone
    g.scenery.update(0.1);
    expect(g.splash?.text).toBe('Lehmgrube');
    expect(got.some(t => t.text.includes('Lehmgrube'))).toBe(false);
  });
});
