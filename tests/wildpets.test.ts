import { describe, expect, it } from 'vitest';
import { pickSpot, WILD_NAME, WILD_SHARE } from '../src/world/wildpets';
import { BIOME_ANIMALS } from '../src/data/surface';

describe('Tiere streicheln (Runde 19)', () => {
  const spots = [
    { key: 'a', x: 0, y: 0, w: 10, h: 10, name: 'A' },
    { key: 'b', x: 8, y: 0, w: 10, h: 10, name: 'B' },
  ];
  it('trifft das Tier unter der Maus, bei Überlappung das nähere', () => {
    expect(pickSpot(spots, 0, -5)?.key).toBe('a');
    expect(pickSpot(spots, 7, -5)?.key).toBe('b');
    expect(pickSpot(spots, 40, -5)).toBeNull();
    expect(pickSpot(spots, 0, -30)).toBeNull();
    expect(pickSpot(spots, 0, 10)).toBeNull();
  });
  it('jedes Oberwelt-Tier hat einen Namen', () => {
    for (const list of Object.values(BIOME_ANIMALS)) for (const n of list) expect(WILD_NAME[n]).toBeTruthy();
  });
  it('wilde Tiere geben weniger Glück als Tiergarten-Tiere', () => {
    expect(WILD_SHARE).toBeGreaterThan(0);
    expect(WILD_SHARE).toBeLessThan(1);
  });
});
