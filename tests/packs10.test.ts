import { describe, expect, it } from 'vitest';
import { applyPity, betterKind, giftFor, nextGift, nextGiftOf, pityDue, PITY_EPIC, PITY_LEG, readPity, RANK, rollPackKind, stepPity, newPity } from '../src/data/packs';
import { CARDS } from '../src/data/cards';

const common = CARDS.find(c => c.rarity === 'common')!;
const rare = CARDS.find(c => c.rarity === 'rare')!;

describe('Runde 10: Glückszähler', () => {
  it('nach PITY_EPIC Packs ohne Episch ist eine epische Karte sicher', () => {
    const p = newPity();
    for (let i = 0; i < PITY_EPIC - 1; i++) { expect(pityDue(p)).toBeNull(); stepPity(p, 0); }
    expect(pityDue(p)).toBe('epic');
    const cards = [{ def: common, holo: false }, { def: rare, holo: false }];
    expect(applyPity(cards, 'epic', () => 0)).toBe(true);
    expect(cards.some(c => c.def.rarity === 'epic')).toBe(true);
    expect(cards[1].def).toBe(rare); // die schwächste Karte wurde ersetzt
    stepPity(p, RANK.epic);
    expect(p.epic).toBe(0);
    expect(p.leg).toBe(PITY_EPIC);
  });
  it('legendär hat Vorrang und die versprochene Karte bleibt', () => {
    const p = { epic: 3, leg: PITY_LEG - 1 };
    expect(pityDue(p)).toBe('legendary');
    const cards = [{ def: common, holo: false }, { def: rare, holo: false }];
    applyPity(cards, 'legendary', () => 0, common.id);
    expect(cards[0].def).toBe(common);
    expect(cards[1].def.rarity).toBe('legendary');
  });
  it('liest kaputte Spielstände sicher', () => {
    expect(readPity(undefined)).toEqual({ epic: 0, leg: 0 });
    expect(readPity({ epic: 'x', leg: 7.8 })).toEqual({ epic: 0, leg: 7 });
  });
});

describe('Runde 10: Pack-Geschenke und Regenbogen-Pack', () => {
  it('jedes 10./25./100./500. Pack', () => {
    expect(giftFor(9)).toBeNull();
    expect(giftFor(10)).toBe('moon');
    expect(giftFor(25)).toBe('gold');
    expect(giftFor(50)).toBe('gold');
    expect(giftFor(100)).toBe('holo');
    expect(giftFor(500)).toBe('regen');
    expect(nextGift(7)).toEqual({ at: 10, kind: 'moon', left: 3 });
    expect(nextGiftOf(0, 'holo')).toBe(100);
    expect(betterKind('gold', 'moon')).toBe('gold');
    expect(betterKind('normal', 'moon')).toBe('moon');
  });
  it('Regenbogen-Pack ist sehr selten', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let n = 0;
    for (let i = 0; i < 100000; i++) if (rollPackKind(0, rnd) === 'regen') n++;
    expect(n / 100000).toBeGreaterThan(0.0015);
    expect(n / 100000).toBeLessThan(0.0045);
  });
});
