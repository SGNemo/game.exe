import { describe, expect, it } from 'vitest';
import { sortGeraete, stepGeraet, GERAET_NAME, NAH_PX_MAX, NAH_GENUG } from '../src/world/nahsicht';

describe('Spielstube aus der Nähe (Runde 51)', () => {
  it('ordnet die Geräte von links nach rechts', () => {
    expect(sortGeraete([{ id: 'slot', x: 300 }, { id: 'race', x: -200 }, { id: 'dice', x: 900 }, { id: 'pot', x: 600 }]))
      .toEqual(['race', 'slot', 'pot', 'dice']);
  });
  it('blättert im Kreis und fängt ohne Auswahl vorn bzw. hinten an', () => {
    const o = ['race', 'slot', 'pot', 'dice'] as const;
    expect(stepGeraet([...o], 'dice', 1)).toBe('race');
    expect(stepGeraet([...o], 'race', -1)).toBe('dice');
    expect(stepGeraet([...o], 'slot', 1)).toBe('pot');
    expect(stepGeraet([...o], null, 1)).toBe('race');
    expect(stepGeraet([...o], null, -1)).toBe('dice');
    expect(stepGeraet([], 'slot', 1)).toBeNull();
  });
  it('jedes Gerät hat einen Namen, Grenzen sind vernünftig', () => {
    for (const id of ['slot', 'dice', 'pot', 'race'] as const) expect(GERAET_NAME[id].length).toBeGreaterThan(3);
    expect(NAH_PX_MAX).toBeGreaterThanOrEqual(4);
    expect(NAH_GENUG).toBeLessThan(0.5);
  });
});
