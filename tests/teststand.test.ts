import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

(globalThis as any).SIM_SCHLANK = 1;
vi.resetModules();
const T = await import('../src/data/teststand');
const { deserialize } = await import('../src/state');
const { SLIM_SCENARIOS, scenarioReached } = await import('../src/data/scenarios');

const lager = (o: Record<string, string>) => {
  const m = new Map(Object.entries(o));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};
const EIGEN = { 'kruemelbruch-schlank-save': 'MEINS', 'kruemelbruch-schlank-backup': 'SICHER', 'kb-shop-seen': '["a"]', 'kb-log': 'verlauf', 'kb-ui-size': '1' };

describe('Teststände', () => {
  it('Stände lassen sich laden, stehen an ihrer Stelle, und die Liste passt dazu', () => {
    expect(T.TESTSTAENDE.map(t => t.id)).toEqual(['neu', ...SLIM_SCENARIOS.map(x => x.id)]);
    for (const sc of SLIM_SCENARIOS) {
      const st = lager({});
      T.vormerken(st, sc.id, JSON.parse(readFileSync(`src/data/teststaende/${sc.id}.json`, 'utf8')));
      const s = deserialize(st.getItem(T.TEST_SAVE_KEY)!)!;
      expect(scenarioReached(s, sc), sc.id).toBe(true);
      expect(s.tips?.start_done, sc.id).toBeTruthy();
      const text = T.TESTSTAENDE.find(t => t.id === sc.id)!.text;
      expect(text).toContain(`${s.run.maxDepth} m`.replace(/^.*$/, m => (sc.id === 'slim-end' ? 'Kernbrüchen' : m)));
    }
  });
  it('hin, zwischen Ständen wechseln und zurück: das eigene Spiel ist genau wie vorher', () => {
    const st = lager(EIGEN);
    T.vormerken(st, 'slim-mid', { ore: 1 });
    expect(T.beimStart(st, true)).toBe('slim-mid');
    expect([st.getItem('kb-shop-seen'), st.getItem('kb-log'), st.getItem('kb-ui-size')]).toEqual([null, null, '1']);
    expect(T.beimStart(st, true)).toBe('slim-mid'); // neu geladen: bleibt drin
    st.setItem('kb-shop-seen', '["test"]');
    T.vormerken(st, 'neu', null);
    expect(T.beimStart(st, true)).toBe('neu');
    expect(st.getItem(T.TEST_SAVE_KEY)).toBeNull();
    st.setItem('kb-log', 'test');
    T.vormerkenAus(st);
    expect(T.beimStart(st, true)).toBe('');
    expect(Object.fromEntries(st.m)).toEqual(EIGEN);
  });
  it('in einer Fassung ohne Test-Knöpfe geht es von selbst zum eigenen Spiel zurück', () => {
    const st = lager(EIGEN);
    T.vormerken(st, 'neu', null); T.beimStart(st, true);
    expect(T.beimStart(st, false)).toBe('');
    expect(Object.fromEntries(st.m)).toEqual(EIGEN);
    st.setItem('kb-teststand-ziel', 'neu');
    expect(T.beimStart(st, false)).toBe('');
  });
});
