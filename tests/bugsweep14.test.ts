// Runde 14 Bug-Sweep: Willkommens-Regen nach Abwesenheit darf die Erz-Rate nicht aufblähen
// (sonst rechnet die nächste Offline-Zeit mit vielfacher Rate und schaukelt sich hoch).
import { describe, expect, it } from 'vitest';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');

function game() {
  const s = newState();
  s.unlocked.brett = 1;
  const g = new Game(s);
  g.headless = true;
  g.refreshStats();
  g.field.appear = 1;
  return g;
}

describe('Willkommens-Regen', () => {
  it('bringt Erz, zählt aber nicht in die Erz-Rate', () => {
    const g = game();
    g.s.oreRate = 10;
    const before = g.s.ore;
    g.rainBalls(40, 1e9);
    g.dropAll(); // seit 0.10.x warten die Kugeln im Trichter, bis der Spieler einwirft
    for (let i = 0; i < 30 * 60; i++) g.update(1 / 30);
    expect(g.s.ore - before).toBeGreaterThan(1e8);
    // ohne Krümel kommt kein echtes Erz: die Rate darf nur abklingen, nie Richtung Regen-Wert springen
    expect(g.s.oreRate).toBeLessThan(10);
  });
});
