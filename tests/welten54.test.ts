import { describe, expect, it } from 'vitest';
import { trampHalt } from '../src/world/build';

/** Säule: '#' = fest, '.' = offen, T = Trampolin (oben zuerst). */
const halt = (col: string) => { const t = col.indexOf('T'); return trampHalt(d => col[t + d] === '.'); };

describe('Trampolin schwebt nie', () => {
  it('steht auf festem Boden ohne Hilfe', () => expect(halt('...T#')).toEqual({ art: 'boden', n: 0 }));
  it('bekommt Stelzen bis zum nahen Boden', () => { expect(halt('...T.#').n).toBe(1); expect(halt('...T..#')).toEqual({ art: 'stelzen', n: 2 }); });
  it('hängt an Seilen, wenn der Boden weit weg ist', () => { expect(halt('#T....#')).toEqual({ art: 'seile', n: 1 }); expect(halt('#....T....#')).toEqual({ art: 'seile', n: 5 }); });
  it('bleibt sonst verborgen', () => expect(halt('#......T......#').art).toBe('frei'));
});
