import { describe, expect, it } from 'vitest';
import { matOf, penta, PENTA, SFX_LOWPASS } from '../src/sfx';

describe('Abbau-Klang je Gestein (Runde 12)', () => {
  it('ordnet Gesteine und Erze einer Klang-Art zu', () => {
    expect(matOf('dirt')).toBe('soft');
    expect(matOf('hardstone')).toBe('stone');
    expect(matOf('obsidian')).toBe('glass');
    expect(matOf('magma')).toBe('magma');
    expect(matOf('iron')).toBe('metal');
    expect(matOf('crystal')).toBe('gem');
    expect(matOf('saphir')).toBe('gem'); // Zonen-Erz
    expect(matOf('stone', 'tree')).toBe('wood');
    expect(matOf(undefined)).toBe('stone');
  });
  it('Töne bleiben in der Pentatonik und nie schrill', () => {
    for (let i = -5; i < 40; i++) expect(PENTA).toContain(penta(i));
    expect(Math.max(...PENTA)).toBeLessThan(2000);
    expect(SFX_LOWPASS).toBeLessThanOrEqual(8000);
  });
});
