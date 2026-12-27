import { describe, expect, it } from 'vitest';
import { SAVE_KEY, wipeAll } from '../src/state';

function fakeStore(init: Record<string, string>) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => { m.delete(k); },
    keys: () => [...m.keys()],
  };
}

describe('Vollständiger Reset', () => {
  it('löscht Spielstand und alle Einstellungen, aber nichts Fremdes', () => {
    const st = fakeStore({ [SAVE_KEY]: '{}', 'kruemelbruch-mute': '1', 'kb-ui-size': '1', 'kb-cinema': '20', 'kb-upgrade-ui': '{}', 'anderes-spiel': 'x' });
    expect(wipeAll(st)).toBe(5);
    expect(st.keys()).toEqual(['anderes-spiel']);
  });
  it('lässt den Spielstand der schlanken Fassung und die gemeinsamen Einstellungen liegen', () => {
    const st = fakeStore({ [SAVE_KEY]: '{}', 'kruemelbruch-schlank-save': '{}', 'kb-ui-size': '1' });
    expect(wipeAll(st)).toBe(1);
    expect(st.keys()).toEqual(['kruemelbruch-schlank-save', 'kb-ui-size']);
  });
});
