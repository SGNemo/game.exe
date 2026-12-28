import { describe, expect, it } from 'vitest';
import { blockLabel } from '../src/data/blockinfo';

describe('Block-Info beim Klick', () => {
  it('nennt Sonderart vor Erz vor Gestein', () => {
    expect(blockLabel('stone', '')).toBe('Stein');
    expect(blockLabel('copper', '', 2)).toBe('Kupfer · Erz ×2');
    expect(blockLabel('copper', 'bomb', 2)).toBe('Bombe');
    expect(blockLabel('stone', 'eisen')).toBe('Eisenfels');
    expect(blockLabel('bernstein', '', 3)).toBe('Bernstein · Erz ×3');
  });
  it('verrät Kuriositäten nicht', () => {
    expect(blockLabel('dirt', 'curio')).toBe('Erde');
  });
});
