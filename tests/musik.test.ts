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
    // Sonder-Platten (need) sind am Anfang noch zu, wie im Spiel
    const open = TRACKS.map(t => !t.need);
    for (let i = 0; i < 400; i++) if (TRACKS[pickTrack(cave('eis'), [], true, r, { allowed: open })].tags.includes('eis')) hits++;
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

describe('Musik-Box (Runde 13)', () => {
  it('Sonder-Platten erst mit Fortschritt, gesperrte Stücke nie', async () => {
    const { trackOpen, trackHint, FAV_WEIGHT } = await import('../src/data/music');
    const special = TRACKS.filter(t => t.need);
    expect(special.length).toBeGreaterThanOrEqual(2);
    for (const t of special) expect(trackOpen(t, { depth: 0, kern: 0 })).toBe(false);
    for (const t of special) expect(trackOpen(t, { depth: 999, kern: 9 })).toBe(true);
    for (const t of TRACKS) expect(trackHint(t).length).toBeGreaterThan(3);
    const allowed = TRACKS.map(t => !t.need && t.name !== 'Krümel-Kaffee');
    for (let i = 0; i < 500; i++) {
      const n = pickTrack(MOOD_DEFAULT, [], i % 2 === 0, Math.random, { allowed });
      expect(allowed[n]).toBe(true);
    }
    // nur ein Stück frei: es kommt immer, auch direkt hintereinander
    const only = TRACKS.map((_, i) => i === 3);
    const recent: number[] = [];
    for (let i = 0; i < 20; i++) { const n = pickTrack(MOOD_DEFAULT, recent, true, Math.random, { allowed: only }); expect(n).toBe(3); recent.push(n); }
    // Lieblingsstück kommt deutlich öfter
    const fav = TRACKS.map((_, i) => i === 0);
    let hits = 0;
    for (let i = 0; i < 3000; i++) if (pickTrack(MOOD_DEFAULT, [], false, Math.random, { fav }) === 0) hits++;
    expect(hits / 3000).toBeGreaterThan((FAV_WEIGHT / (TRACKS.length + FAV_WEIGHT - 1)) * 0.6);
  });
});

describe('Runde 16: Feste und neue Platten', () => {
  it('beim Dorffest gewinnt das Fest-Stück, aber nur im Dorf', async () => {
    const { moodTags } = await import('../src/data/music');
    const fest: MusicMood = { ...dorf('tal', 0.7), fest: true };
    const best = TRACKS.reduce((a, t) => (trackScore(t, fest) > trackScore(a, fest) ? t : a));
    expect(best.tags).toContain('fest');
    expect(moodTags({ ...cave('see'), fest: true }).has('fest')).toBe(false);
    expect(moodKey(fest)).not.toBe(moodKey(dorf('tal', 0.7)));
  });

  it('mindestens fünf Sonder-Platten, alle mit Bedingung und Text', () => {
    const special = TRACKS.filter(t => t.need);
    expect(special.length).toBeGreaterThanOrEqual(5);
    for (const t of special) expect(t.need!.text.length).toBeGreaterThan(5);
  });
});

describe('Runde 16: Umgebungs-Klänge je Ort', () => {
  it('jeder Klang hat einen Namen, Stille ist überall 0', async () => {
    const { AMB_KEYS, AMB_SILENT } = await import('../src/ambsound');
    expect(new Set(AMB_KEYS).size).toBe(AMB_KEYS.length);
    for (const k of AMB_KEYS) expect((AMB_SILENT as unknown as Record<string, number | undefined>)[k] ?? 0).toBe(0);
  });
});

describe('Runde 38: neue Stücke', () => {
  it('Tiergarten-Gebiet spielt eigene Stücke, tiefe Zonen haben neue', async () => {
    const { trackScore, TRACKS, MOOD_DEFAULT, moodKey } = await import('../src/data/music');
    const park = { ...MOOD_DEFAULT, night: 0.9, park: true };
    const best = TRACKS.reduce((b, t, i) => trackScore(t, park) > trackScore(TRACKS[b], park) ? i : b, 0);
    expect(TRACKS[best].tags).toContain('tiergarten');
    expect(moodKey(park)).toBe('tiergarten');
    for (const n of ['Basaltwiege', 'Herzschlummer', 'Sternenader-Lied', 'Kartenhaus', 'Pfötchen']) expect(TRACKS.some(t => t.name === n)).toBe(true);
  });
});
