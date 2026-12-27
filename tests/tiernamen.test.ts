import { describe, expect, it } from 'vitest';
import { ANIMALS, ANIMAL_BY_ID, tierBaby, tierEin, tierGolden } from '../src/data/zoo';

describe('Tiernamen in Meldungen', () => {
  it('Geschlecht passt zur Endung', () => {
    for (const a of ANIMALS) {
      if (/(maus|kröte|motte|eule|qualle|libelle)$/i.test(a.name)) expect(tierEin(a), a.name).toMatch(/^eine /);
      else expect(tierEin(a), a.name).toMatch(/^ein /);
      if (/(chen|baby|fohlen|ferkel|küken|kitz)$/i.test(a.name)) expect(tierGolden(a), a.name).toMatch(/^Ein goldenes /);
    }
    expect(tierGolden(ANIMAL_BY_ID.maus)).toBe('Eine goldene Höhlenmaus');
    expect(tierGolden(ANIMAL_BY_ID.igel)).toBe('Ein goldener Kiesel-Igel');
  });
  it('kein doppeltes Baby', () => { for (const a of ANIMALS) expect(tierBaby(a)).not.toMatch(/(Baby|Küken|Kitz)-Baby$/); });
});
