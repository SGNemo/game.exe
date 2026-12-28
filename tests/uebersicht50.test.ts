import { describe, expect, it } from 'vitest';
import { CALL_ORDER, loudCalls, MAX_CALLS } from '../src/data/calmcalls';

describe('Weniger gleichzeitige Rufe (Runde 50)', () => {
  it('höchstens MAX_CALLS laut, die wichtigsten zuerst', () => {
    const all = [...CALL_ORDER].reverse();
    const loud = loudCalls(all);
    expect(loud.size).toBe(MAX_CALLS);
    expect([...loud]).toEqual(CALL_ORDER.slice(0, MAX_CALLS));
  });
  it('wenige Rufe bleiben alle laut, Unbekannte hinten', () => {
    expect(loudCalls(['btn-ultra', 'neu'])).toEqual(new Set(['btn-ultra', 'neu']));
    expect([...loudCalls(['neu', 'btn-more', 'btn-ultra', 'btn-kern'])]).toEqual(['btn-kern', 'btn-ultra', 'btn-more']);
  });
});
