// Runde 20: Fundstücke trägt ein Krümel ins Lager; erst dort zählen sie, verloren geht nie etwas.
import { describe, expect, it } from 'vitest';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState, deserialize } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { CARRY_MAX_SEC } = await import('../src/world/relicrun');

function game() {
  const s = newState();
  s.upgrades.more = 3;
  const g = new Game(s);
  g.viewW = 1280; g.viewH = 720;
  g.field.appear = 1;
  for (let n = 0; n < 30 && g.krumel.length === 0; n++) g.update(0.1);
  return g;
}
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

describe('Fundstücke ins Lager tragen', () => {
  it('zählt erst nach dem Tragen und kommt immer an', () => {
    const g = game();
    const k = g.krumel[0];
    expect(k).toBeTruthy();
    k.mode = 'work';
    const [x, y] = g.field.center(g.field.cols * 2 + 3);
    k.x = x; k.y = y;
    expect(g.relicRun.pickUp('feder', x, y, k)).toBe(true);
    expect(k.mode).toBe('carry');
    expect(sum(g.s.relics)).toBe(0);
    expect(g.s.relicCarry).toEqual(['feder']);
    let t = 0;
    for (; t < CARRY_MAX_SEC + 5 && g.relicRun.runs.length; t += 0.05) g.update(0.05);
    expect(t).toBeLessThan(CARRY_MAX_SEC / 2); // wirklich angekommen, nicht nur Zeitüberschreitung
    expect(g.relicRun.runs.length).toBe(0);
    expect(g.s.relics.feder).toBe(1);
    expect(g.s.relicCarry).toEqual([]);
    expect(k.mode).not.toBe('carry');
  });
  it('neuer Lauf schreibt Getragenes sofort gut', () => {
    const g = game();
    const k = g.krumel[0];
    k.mode = 'work';
    g.relicRun.pickUp('zahn', k.x, k.y, k);
    g.restartRun();
    expect(g.s.relics.zahn).toBe(1);
    expect(g.relicRun.runs.length).toBe(0);
  });
  it('ohne Grafik (Bot) sofort wie früher', () => {
    const g = game();
    g.headless = true;
    const k = g.krumel[0];
    k.mode = 'work';
    expect(g.relicRun.pickUp('zahn', k.x, k.y, k)).toBe(false);
  });
  it('Spielstand mit getragenem Fundstück: beim Laden gutgeschrieben', () => {
    const s = newState();
    s.relics = { feder: 2 };
    s.relicCarry = ['feder', 'zahn'];
    const back = deserialize(JSON.stringify(s))!;
    expect(back.relics).toEqual({ feder: 3, zahn: 1 });
    expect(back.relicCarry).toEqual([]);
  });
});
