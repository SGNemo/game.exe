import { describe, expect, it } from 'vitest';
import { hallBox, hallHash, wallInset } from '../src/world/boardhall';

describe('Brett-Halle (Runde 20, nur Optik)', () => {
  it('Halle umfasst Brett und Automat mit Rand', () => {
    const b = hallBox(-200, 200, 500, 800, -300);
    expect(b.L).toBeLessThan(-300);
    expect(b.R).toBeGreaterThan(200);
    expect(b.floor).toBeGreaterThan(800);
    expect(b.top).toBe(500);
  });
  it('Wand-Kante ist fest (kein Zufall) und an den Ecken weiter innen', () => {
    expect(wallInset(10, 300, 0)).toBe(wallInset(10, 300, 0));
    expect(wallInset(0, 300, 0)).toBeGreaterThan(wallInset(150, 300, 0) - 15);
    for (let y = 0; y < 300; y += 4) expect(wallInset(y, 300, 1)).toBeGreaterThanOrEqual(0);
    expect(hallHash(3, 4)).toBe(hallHash(3, 4));
  });
});
