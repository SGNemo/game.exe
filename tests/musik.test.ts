import { describe, expect, it } from 'vitest';
import { DEEP_M, MOOD_DEFAULT, TRACKS, bestScore, moodKey, pickTrack, trackScore, type MusicMood } from '../src/data/music';
import { CAVES, SIDE_CAVES } from '../src/world/scenery';
import { SURFACE_BIOMES } from '../src/data/surface';

const cave = (id: string, depth = 20): MusicMood => ({ place: 'hoehle', cave: id, night: 0, dusk: 0, weather: 'klar', depth });
const dorf = (biome: string, night = 0, weather = 'klar'): MusicMood => ({ place: 'dorf', biome, night, dusk: 0, weather, depth: 0 });

describe('Musik: Stücke und Ort', () => {
  it('viele Stücke, Namen einmalig, Noten sinnvoll', () => {
    expect(TRACKS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(TRACKS.map(t => t.name)).size).toBe(TRACKS.length);
    for (const t of TRACKS) {
      expect(t.chords.length).toBeGreaterThanOrEqual(4);
      expect(t.scale.length).toBeGreaterThanOrEqual(6);
      expect(t.bpm).toBeGreaterThan(50); expect(t.bpm).toBeLessThan(95);
      for (const c of t.chords) for (const n of c) { expect(n).toBeGreaterThan(30); expect(n).toBeLessThan(90); }
      expect(t.tags.length).toBeGreaterThan(0);
    }
  });

  it('jede Höhlen-Art und jedes Biom hat mindestens ein eigenes Stück', () => {
    for (const c of [...CAVES, ...SIDE_CAVES]) expect(TRACKS.some(t => t.tags.includes(c.id)), c.id).toBe(true);
    for (const b of SURFACE_BIOMES) expect(TRACKS.filter(t => t.tags.includes(b.id)).length, b.id).toBeGreaterThanOrEqual(2);
  });

  it('das passendste Stück gewinnt meistens', () => {
    const best = (m: MusicMood) => TRACKS.reduce((a, t) => (trackScore(t, m) > trackScore(a, m) ? t : a));
    expect(best(cave('magma', 120)).tags).toContain('magma');
    expect(best(dorf('winter', 1, 'schnee')).tags).toContain('winter');
    expect(best(dorf('wueste')).tags).toContain('wueste');
    let hits = 0, seq = 0.1;
    const r = () => { seq = (seq * 9301 + 0.49297) % 1; return seq; };
    for (let i = 0; i < 400; i++) if (TRACKS[pickTrack(cave('eis'), [], true, r)].tags.includes('eis')) hits++;
    expect(hits).toBeGreaterThan(180);
  });

  it('nie dasselbe Stück kurz hintereinander', () => {
    const recent: number[] = [];
    for (let i = 0; i < 300; i++) {
      const n = pickTrack(cave('magma', 150), recent, true);
      expect(recent.slice(-6)).not.toContain(n);
      recent.push(n);
    }
  });

  it('ohne Ort-Folgen ist alles gleich wahrscheinlich, Schlüssel und Tiefe stimmen', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(pickTrack(MOOD_DEFAULT, [], false));
    expect(seen.size).toBe(TRACKS.length);
    expect(moodKey(cave('eis'))).not.toBe(moodKey(cave('magma')));
    expect(moodKey(dorf('tal', 0))).toBe(moodKey(dorf('tal', 1)));
    expect(bestScore(cave('kern', DEEP_M + 10))).toBeGreaterThan(bestScore(cave('kern', 10)) - 0.01);
  });
});
