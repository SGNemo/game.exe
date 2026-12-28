import { describe, expect, it } from 'vitest';
import { MIX_KEYS, WELT_MIX, WELT_AMB, maxMix } from '../src/world/ambience';
import { WELT_ARTEN } from '../src/data/weltfx';
import { WELT_REGELN } from '../src/data/weltregel';
import { MOOD_DEFAULT, TRACKS, trackScore, type MusicMood } from '../src/data/music';

describe('Runde 48: Klang der Welten', () => {
  it('jede Welt-Art hat eine eigene Umgebung aus bekannten Klängen, nie lauter als voll', () => {
    for (const a of WELT_ARTEN) {
      const m = WELT_MIX[a.id];
      expect(m, a.id).toBeTruthy();
      for (const [k, v] of Object.entries(m)) {
        expect((MIX_KEYS as readonly string[]).includes(k), k).toBe(true);
        expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1);
      }
      expect(WELT_REGELN[a.id], a.id).toBeTruthy();
    }
    expect(WELT_AMB).toBeLessThan(1);
  });
  it('die Welt legt sich nur drüber (nimmt der Höhle nichts weg)', () => {
    const base = { wind: 0, crickets: 0, birds: 0, fire: 0.5, drip: 0.6, hum: 0.4, lava: 0, rain: 0 };
    const m = maxMix(base, { ...base, fire: 0.2, water: 0.8 });
    expect(m.fire).toBe(0.5); expect(m.drip).toBe(0.6); expect(m.water).toBe(0.8);
  });
  it('jede Welt hat ein Stück, das dort unten am besten passt, und anderswo kaum läuft', () => {
    for (const a of WELT_ARTEN) {
      const mine = TRACKS.filter(t => t.tags.includes('welt_' + a.id));
      expect(mine.length, a.id).toBeGreaterThanOrEqual(1);
      const mood: MusicMood = { ...MOOD_DEFAULT, place: 'hoehle', cave: 'stone', depth: 40, night: 0.8, welt: a.id };
      const best = Math.max(...TRACKS.map(t => trackScore(t, mood)));
      expect(Math.max(...mine.map(t => trackScore(t, mood)))).toBe(best);
      const plain: MusicMood = { ...mood, welt: undefined };
      for (const t of mine) expect(trackScore(t, plain)).toBeLessThan(1);
    }
  });
  it('das Winterfest-Stück läuft im Dorf zur Festzeit, sonst kaum', () => {
    const tr = TRACKS.find(t => t.tags.includes('winterfest'))!;
    const dorf: MusicMood = { ...MOOD_DEFAULT, night: 0.8, winter: true, weather: 'schnee' };
    const best = Math.max(...TRACKS.map(t => trackScore(t, dorf)));
    expect(trackScore(tr, dorf)).toBe(best);
    expect(trackScore(tr, { ...dorf, winter: false })).toBeLessThan(2);
  });
});
