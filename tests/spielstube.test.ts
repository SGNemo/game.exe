import { describe, expect, it } from 'vitest';
import { lineUp, stubeGuests, stubeLayout, STUBE_SCALE, STUBE_W } from '../src/data/spielstube';
import { TRACKS, moodKey, trackScore, type MusicMood } from '../src/data/music';

const w = (id: keyof typeof STUBE_W) => STUBE_W[id] * STUBE_SCALE;

describe('Spielstube (Runde 25, nur Optik)', () => {
  it('Möbel stehen im Raum und überlappen sich nicht', () => {
    for (const [iL, iR, bR, lE] of [[-600, 600, 320, -440], [-300, 300, 200, -200], [-900, 900, 500, -700]]) {
      const items = stubeLayout(iL, iR, bR, lE);
      const spans = items.map(p => [p.x - w(p.id) / 2, p.x + w(p.id) / 2]).sort((a, b) => a[0] - b[0]);
      for (const [a, b] of spans) { expect(a).toBeGreaterThanOrEqual(iL); expect(b).toBeLessThanOrEqual(iR); }
      for (let i = 1; i < spans.length; i++) expect(spans[i][0]).toBeGreaterThanOrEqual(spans[i - 1][1]);
      // nichts steht im Brett
      for (const [a, b] of spans) expect(b <= lE || a >= bR).toBe(true);
    }
  });
  it('die Los-Bude steht direkt neben dem Brett, wenn Platz ist', () => {
    const items = stubeLayout(-600, 600, 320, -440);
    expect(items[0].id).toBe('kiosk');
    expect(items[0].x - w('kiosk') / 2).toBeGreaterThan(320);
    expect(new Set(items.map(p => p.id)).size).toBe(items.length);
  });
  it('zu wenig Platz: Teile fallen weg statt zu überlappen', () => {
    expect(lineUp(['sofa', 'plant'], 0, 50, 1).map(p => p.id)).toEqual(['plant']);
    expect(lineUp(['kiosk'], 0, -10, -1)).toEqual([]);
  });
  it('Gäste wachsen mit dem Fortschritt, höchstens 4', () => {
    expect(stubeGuests([false, false])).toBe(0);
    expect(stubeGuests([true, true, true, true, true])).toBe(4);
  });
  it('Stuben-Musik läuft in der Stube, sonst kaum', () => {
    const hall: MusicMood = { place: 'hoehle', night: 0, dusk: 0, depth: 60, hall: true };
    const cave: MusicMood = { place: 'hoehle', cave: 'stone', night: 0, dusk: 0, depth: 60 };
    const best = (m: MusicMood) => TRACKS.reduce((a, t) => (trackScore(t, m) > trackScore(a, m) ? t : a));
    expect(best(hall).tags).toContain('spielstube');
    expect(best(cave).tags).not.toContain('spielstube');
    expect(TRACKS.filter(t => t.tags.includes('spielstube')).length).toBeGreaterThanOrEqual(2);
    expect(moodKey(hall)).not.toBe(moodKey(cave));
  });
});
