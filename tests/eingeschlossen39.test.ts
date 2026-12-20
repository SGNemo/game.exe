import { describe, it, expect } from 'vitest';
import { Field } from '../src/world/field';

/** Runde 39b (Wand bei 56 m): nach dem Erzeugen liegt kein Block mehr ganz in Fels eingeschlossen.
 *  Früher machte erst das Sicherheitsnetz nach 30 min Stillstand solche Blöcke zu Fels. */
describe('Eingeschlossene Blöcke', () => {
  it('große Felder haben nach dem Erzeugen nichts Unerreichbares mehr', () => {
    for (let n = 0; n < 30; n++) {
      const f = new Field(84, 31, 10, 56, { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
        veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 1, structure: { rock: true, caves: 6, trees: 1 }, ...(n % 2 ? { wing: 11 } : {}) } as any, undefined, 12);
      expect(f.sealUnreachable()).toBe(0);
    }
  });
});
