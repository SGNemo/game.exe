// Runde 25: jedes Tiergarten-Tier hat ein neu gemaltes Sheet tier_<id> mit allen Animationen.
import { describe, expect, it } from 'vitest';
import sprites from '../assets/sprites.json';
import { ANIMALS } from '../src/data/zoo';

const ANIMS = ['idle', 'walk', 'happy', 'sleep', 'hop', 'sniff', 'look'];

describe('Tiere groß (Runde 25)', () => {
  it('jedes Tier hat tier_<id> 40x36 mit allen Animationen, auch als Baby', () => {
    const sh = (sprites as { sprites: Record<string, { frameW: number; frameH: number; animations: Record<string, unknown> }> }).sprites;
    for (const a of ANIMALS) {
      const s = sh['tier_' + a.id];
      expect(s, a.id).toBeTruthy();
      expect([s.frameW, s.frameH]).toEqual([40, 36]);
      for (const n of ANIMS) {
        expect(s.animations[`${a.id}_${n}`], `${a.id}_${n}`).toBeTruthy();
        expect(s.animations[`${a.id}_baby_${n}`], `${a.id}_baby_${n}`).toBeTruthy();
      }
    }
  });
});
