import { describe, expect, it } from 'vitest';
import { CARDS, RARITY, rollCard } from '../src/data/cards';
import { RANK } from '../src/data/packs';
import { UPGRADES } from '../src/data/upgrades';
import { newState } from '../src/state';
import { computeStats } from '../src/stats';

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const MYTHIC = CARDS.filter(c => c.rarity === 'mythic').map(c => c.id);

describe('Mythisch (Runde 33)', () => {
  it('steht über Legendär und ist seltener', () => {
    expect(RANK.mythic).toBeGreaterThan(RANK.legendary);
    expect(RARITY.mythic.weight).toBeLessThan(RARITY.legendary.weight);
    expect(MYTHIC.sort()).toEqual(['mond', 'phoenix', 'uhrwerk']);
  });
  it('ohne Tiefe wird aus Mythisch eine legendäre Karte (nie leer)', () => {
    const rnd = seeded(11);
    for (let n = 0; n < 5000; n++) {
      const c = rollCard(5, rnd, 0);
      expect(c).toBeTruthy();
      expect(c.rarity).not.toBe('mythic');
    }
  });
  it('sehr selten: unter 1 % der Karten', () => {
    const rnd = seeded(5);
    let n = 0;
    for (let i = 0; i < 40000; i++) if (rollCard(0, rnd, 400).rarity === 'mythic') n++;
    expect(n / 40000).toBeLessThan(0.01);
    expect(n).toBeGreaterThan(0);
  });
  it('Karten zählen als Krümel, Upgrades gedeckelt und wirken', () => {
    const s = newState();
    for (const id of MYTHIC) s.cards[id] = 1;
    const st = computeStats(s);
    expect([st.mond, st.phoenix, st.uhrwerk]).toEqual([1, 1, 1]);
    for (const id of ['mondlicht', 'phoenixfeder', 'uhrfeder']) {
      const u = UPGRADES.find(x => x.id === id)!;
      expect(u.max).toBe(6);
      s.upgrades[id] = u.max!;
    }
    const up = computeStats(s);
    expect(up.moonEvery).toBeLessThan(st.moonEvery);
    expect(up.moonN).toBeGreaterThan(st.moonN);
    expect(up.phoenixEvery).toBeLessThan(st.phoenixEvery);
    expect(up.clockR).toBeGreaterThan(st.clockR);
  });
});
