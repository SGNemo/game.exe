import { describe, expect, it } from 'vitest';
import { CARDS, CARD_BY_ID, DEEP_KINDS, rollCard, WORKERS } from '../src/data/cards';
import { applyPity, rollPackCards } from '../src/data/packs';
import { SET_OF } from '../src/data/sets';
import { UPGRADES } from '../src/data/upgrades';
import { newState } from '../src/state';
import { computeStats } from '../src/stats';

const DEEP = Object.keys(DEEP_KINDS);
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('Tiefen-Krümel (Runde 11)', () => {
  it('jede Art hat Karte, Sprite-Eintrag, Upgrade mit Höchststufe und gehört zum Set Tiefenvolk', () => {
    for (const id of DEEP) {
      expect(CARD_BY_ID[id]?.kind).toBe('Krümel-Art');
      expect(CARD_BY_ID[id].minDepth).toBe(DEEP_KINDS[id]);
      expect(WORKERS[id]).toBeTruthy();
      const up = UPGRADES.find(u => u.needCard === id);
      expect(up?.max).toBeGreaterThan(0);
      if (['flausch', 'igel', 'wolke', 'laterne', 'golem'].includes(id) || CARD_BY_ID[id].rarity === 'mythic') continue; // Einzelgänger ohne Set (alte Sets sollen nicht schwerer werden)
      expect(SET_OF[id]?.id).toBe(['pilz', 'imker', 'spiegel'].includes(id) ? 'gluecksbringer' : 'tiefenvolk');
    }
  });

  it('kommen nicht ins Early: ohne Tiefenrekord nie in Packs, auch nicht über den Glückszähler', () => {
    const rnd = seeded(7);
    for (let n = 0; n < 3000; n++) expect(DEEP).not.toContain(rollCard(2, rnd, 0).id);
    for (let n = 0; n < 300; n++) for (const c of rollPackCards('regen', 3, 1, rnd, 10)) expect(DEEP).not.toContain(c.def.id);
    for (let n = 0; n < 200; n++) {
      const cards = [{ def: CARD_BY_ID.flink, holo: false }];
      applyPity(cards, 'legendary', rnd, '', 100);
      expect(cards[0].def.id).not.toBe('schatten');
    }
  });

  it('ab der Rekordtiefe tauchen sie auf', () => {
    const rnd = seeded(3);
    const seen = new Set<string>();
    for (let n = 0; n < 20000; n++) seen.add(rollCard(1, rnd, 400).id);
    for (const id of DEEP) expect(seen.has(id)).toBe(true);
    // bei 90 m nur die ersten beiden
    const mid = new Set<string>();
    for (let n = 0; n < 20000; n++) mid.add(rollCard(1, rnd, 90).id);
    expect(mid.has('kristall') && mid.has('glut') && mid.has('pilz')).toBe(true);
    expect(mid.has('lanze') || mid.has('stern') || mid.has('schatten') || mid.has('imker') || mid.has('spiegel')).toBe(false);
  });

  it('Karten zählen als Krümel, Upgrades wirken gedeckelt', () => {
    const s = newState();
    for (const id of DEEP) s.cards[id] = 2;
    const st = computeStats(s);
    expect([st.kristall, st.glut, st.lanze, st.stern, st.schatten, st.pilz, st.imker, st.spiegel]).toEqual([2, 2, 2, 2, 2, 2, 2, 2]);
    const base = { reso: st.resoEvery, star: st.starEvery, len: st.lanceLen };
    for (const id of ['klangkristall', 'glutkern', 'wurfarm', 'sternbild', 'schattensprung']) s.upgrades[id] = UPGRADES.find(u => u.id === id)!.max!;
    const up = computeStats(s);
    expect(up.resoEvery).toBeLessThan(base.reso);
    expect(up.starEvery).toBeLessThan(base.star);
    expect(up.lanceLen).toBeGreaterThan(base.len);
    expect(up.burnJump).toBeLessThanOrEqual(0.9);
    expect(CARDS.filter(c => c.minDepth).length).toBe(DEEP.length);
  });
});
