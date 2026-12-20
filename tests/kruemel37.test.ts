import { describe, it, expect } from 'vitest';
import { CARD_BY_ID, DEEP_KINDS } from '../src/data/cards';
import { UPGRADES } from '../src/data/upgrades';
import { MIRRORABLE } from '../src/data/lifekinds';

const NEW = ['igel', 'wolke', 'laterne', 'golem'] as const;

describe('Runde 37: neue Krümel-Arten', () => {
  it('haben je eine Karte mit eigener Seltenheit und steigender Tiefe', () => {
    const rar = NEW.map((id) => CARD_BY_ID[id].rarity);
    expect(new Set(rar).size).toBe(4);
    const depth = NEW.map((id) => (DEEP_KINDS as Record<string, number>)[id]);
    expect([...depth].sort((a, b) => a - b)).toEqual(depth);
  });
  it('haben ein begrenztes Upgrade und lassen sich spiegeln', () => {
    for (const id of NEW) {
      const up = UPGRADES.find((u) => u.needCard === id);
      expect(up, id).toBeTruthy();
      expect(up!.max).toBeGreaterThan(0);
      expect(MIRRORABLE).toContain(id);
    }
  });
});
