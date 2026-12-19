import { describe, expect, it } from 'vitest';
import { CAMP_DECO, campDecoAt, campNiche, campPosts } from '../src/world/minedeco';

describe('Minenschacht und Lagerhöhle ausgeschmückt (Runde 29)', () => {
  it('jede Ausbaustufe des Lagers bringt etwas Neues', () => {
    for (let T = 1; T <= 12; T++) expect(campDecoAt(T).length, `Stufe ${T}`).toBeGreaterThan(campDecoAt(T - 1).length);
    expect(campDecoAt(0)).toEqual([]);
    expect(campDecoAt(12).length).toBe(Object.keys(CAMP_DECO).length);
  });
  it('die Höhle wird mit dem Ausbau breiter, nie schmaler', () => {
    expect(campNiche(0)).toBe(0);
    for (let T = 1; T <= 12; T++) expect(campNiche(T)).toBeGreaterThanOrEqual(campNiche(T - 1));
    expect(campNiche(12)).toBeLessThanOrEqual(40);
  });
  it('Pfosten stehen wie in der Lagerhöhle alle 40 px', () => {
    expect(campPosts(0, 120)).toEqual([14, 54, 94]);
    expect(campPosts(0, 20)).toEqual([]);
  });
});
