import { describe, it, expect } from 'vitest';
import { BUBBLE } from '../src/world/bubble';

describe('Dorf-Stil Runde 53', () => {
  it('Sprechblasen haben dunklen Rand und kein reines Weiß', () => {
    expect(BUBBLE.rand).toBe('#120c1c');
    for (const c of Object.values(BUBBLE)) expect(c.toLowerCase()).not.toBe('#ffffff');
    expect(BUBBLE.hell).toBe('#fff2c8');
  });
});
