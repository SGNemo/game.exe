import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CARDS, CORE_CARDS, cardOpen, rollCard } from '../src/data/cards';
import { rollPackCards } from '../src/data/packs';
import { SETS, setBonuses } from '../src/data/sets';
import { ECHO_MAX, echoPow, KRAFT_RATE_MAX, KRAFT_SEC, nativePow, regelPow, stepKraft, WELT_CARD, WELT_REGELN } from '../src/data/weltregel';
import { WELT_ARTEN, newWelt } from '../src/data/weltfx';
import sprites from '../assets/sprites.json';
import { newState } from '../src/state';
import { openPack } from '../src/ui/packs';
import type { Game } from '../src/world/game';

const seq = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

describe('Runde 48: Weltkarten', () => {
  it('jede Welt hat eine Karte mit Bild, Regel und eigenem Schwellwert', () => {
    WELT_ARTEN.forEach((a, i) => {
      const c = CARD_BY_ID[WELT_CARD[a.id]];
      expect(c, a.id).toBeTruthy();
      expect(c.kind).toBe('Weltsplitter');
      expect(c.minWelt).toBe(i + 1);
      expect(WELT_REGELN[a.id]).toBeTruthy();
      expect((sprites as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites.card_art.animations[c.id]).toBeTruthy();
    });
  });

  it('vor dem ersten Weltenbruch nie in Packs', () => {
    const r = seq(7);
    for (let i = 0; i < 3000; i++) expect(rollCard(5, r, Infinity).minWelt).toBeUndefined();
    for (let i = 0; i < 300; i++) for (const p of rollPackCards('regen', 5, 3, r, Infinity)) expect(p.def.minWelt).toBeUndefined();
  });

  it('nur Karten schon besuchter Welten', () => {
    const gold = CARD_BY_ID.w_gold;
    expect(cardOpen(gold, 0, 1)).toBe(false);
    expect(cardOpen(gold, 0, 2)).toBe(true);
    const r = seq(3), seen = new Set<string>();
    for (let i = 0; i < 20000; i++) { const c = rollCard(5, r, Infinity, 2); if (c.minWelt) seen.add(c.id); }
    expect([...seen].sort()).toEqual(['w_amethyst', 'w_gold']);
  });

  it('Stärke: ohne Karte nur in der eigenen Welt, mit Karte gedeckelt auch anderswo', () => {
    expect(regelPow('gold', 'gold', {})).toBe(1);
    expect(regelPow('gold', 'rosen', {})).toBe(0);
    expect(regelPow('gold', 'rosen', { w_gold: 1 })).toBeCloseTo(echoPow(1));
    expect(echoPow(12)).toBeLessThanOrEqual(ECHO_MAX);
    expect(regelPow('gold', 'gold', { w_gold: 12 })).toBeCloseTo(nativePow(12));
    expect(nativePow(12)).toBeLessThan(2);
  });

  it('Set „Weltensplitter“ lädt die Weltenkraft schneller, gedeckelt', () => {
    const st = SETS.find(x => x.id === 'welten')!;
    expect(st.cards).toEqual(Object.values(WELT_CARD));
    const cards = Object.fromEntries(st.cards.map(id => [id, 12]));
    const kraft = setBonuses(cards).kraft;
    expect(kraft).toBeGreaterThan(0);
    const w = { ...newWelt(), n: 1 };
    stepKraft(w, 100, false, kraft);
    expect(w.kraft).toBeCloseTo(100 * (1 + KRAFT_RATE_MAX));
    expect(KRAFT_SEC).toBeGreaterThan(0);
  });

  it('Weltkarten zählen nicht für „alle Karten“', () => {
    expect(CORE_CARDS.length).toBe(CARDS.length - WELT_ARTEN.length);
    expect(CORE_CARDS.some(c => c.minWelt)).toBe(false);
  });
  it('neue Welt: ihre Karte kommt sicher im nächsten Pack, danach nur ab und zu', () => {
    const s = newState();
    s.packs = 400; s.welt = { ...newWelt(), n: 2 };
    const g = { s, st: { luck: 0, cardsPerPack: 5 }, refreshStats() {} } as unknown as Game;
    expect(openPack(g).pulls.some(p => p.def.id === 'w_gold')).toBe(true);
    let n = 0;
    for (let i = 0; i < 300; i++) if (openPack(g).pulls.some(p => p.def.id === 'w_gold')) n++;
    expect(n).toBeGreaterThan(20);
    expect(n).toBeLessThan(110);
  });
});
