import { describe, expect, it } from 'vitest';
import { FEST_GAP_MAX, FEST_GAP_MIN, FESTS, festGap, fmtLeft, JOBS, openJobs, possibleFests } from '../src/data/villagelife';
import { HOUSE_STYLES, houseStyle } from '../src/data/village';
import { UPGRADE_BY_ID } from '../src/data/upgrades';

const lv = (m: Record<string, number>) => (id: string) => m[id] || 0;

describe('Dorfleben', () => {
  it('Jobs gibt es erst mit ihrem Gebäude', () => {
    expect(openJobs(lv({}))).toEqual([]);
    expect(openJobs(lv({ house: 2 })).map(j => j.id)).toEqual(['holz']);
    const all = openJobs(lv({ house: 12, well: 1, smithy: 1, bakery: 1, stall: 1, windmill: 1, library: 1 }));
    expect(all.length).toBe(JOBS.length);
  });
  it('Jobs und Feste hängen an echten Dorf-Gebäuden', () => {
    for (const j of JOBS) if (j.need !== 'house') expect(UPGRADE_BY_ID[j.need], j.id).toBeTruthy();
    for (const f of FESTS) expect(UPGRADE_BY_ID[f.need], f.id).toBeTruthy();
  });
  it('Feste erst ab 4 Häusern mit Lagerfeuer, Nacht-Feste nur nachts', () => {
    expect(possibleFests(lv({ house: 3, campfire: 1 }), false)).toEqual([]);
    expect(possibleFests(lv({ house: 4, campfire: 1 }), false).map(f => f.id)).toEqual(['tanz']);
    const day = possibleFests(lv({ house: 9, campfire: 1, lanterns: 1, observatory: 1 }), false).map(f => f.id);
    const night = possibleFests(lv({ house: 9, campfire: 1, lanterns: 1, observatory: 1 }), true).map(f => f.id);
    expect(day).not.toContain('laternen');
    expect(night).toContain('laternen');
    expect(night).toContain('sterne');
  });
  it('Feste sind kurz und selten (kleiner Durchschnitts-Bonus)', () => {
    expect(festGap(0)).toBe(FEST_GAP_MIN);
    expect(festGap(1)).toBe(FEST_GAP_MAX);
    for (const f of FESTS) {
      const avg = (f.speed * f.dmg * f.ore - 1) * f.dur / FEST_GAP_MIN;
      expect(avg, f.id).toBeLessThan(0.05);
    }
  });
  it('Zeit wird lesbar angezeigt', () => {
    expect(fmtLeft(4.2)).toBe('5 s');
    expect(fmtLeft(125)).toBe('2 min 5 s');
    expect(fmtLeft(900)).toBe('15 min');
    expect(fmtLeft(-3)).toBe('0 s');
  });
  it('neue Haus-Stile kommen vor, nie zwei gleiche nebeneinander, die ersten zwei bleiben klassisch', () => {
    const st = Array.from({ length: 40 }, (_, i) => houseStyle(i));
    expect(st.some(s => HOUSE_STYLES[s] === 'g' || HOUSE_STYLES[s] === 'h')).toBe(true);
    expect(st[0]).toBeLessThan(6);
    expect(st[1]).toBeLessThan(6);
    for (let i = 2; i < 40; i++) expect(st[i]).not.toBe(st[i - 2]);
  });
});

// Runde 16: Feste & Klang
import { FESTS as FESTS16, FEST_BY_ID, possibleFests as possible16, FEST_GIFT_SEC } from '../src/data/villagelife';
import { moodTags, trackScore, TRACKS as TRACKS16, MOOD_DEFAULT } from '../src/data/music';
describe('Runde 16: Dorffeste', () => {
  it('Kernbruch-Feier kommt nie per Zufall', () => {
    const L = () => 5;
    expect(possible16(L, true).some(f => f.special)).toBe(false);
    expect(FEST_BY_ID.kern.special).toBe(true);
  });
  it('jedes Fest hat einen Aufbau und dauert höchstens 2 min', () => {
    for (const f of FESTS16) { expect(f.deco).toBeTruthy(); expect(f.dur).toBeLessThanOrEqual(120); }
    expect(FEST_GIFT_SEC).toBeLessThanOrEqual(60);
  });
  it('beim Fest passt Festmusik im Dorf am besten', () => {
    const m = { ...MOOD_DEFAULT, fest: true };
    expect(moodTags(m).get('fest')).toBeGreaterThan(0);
    const best = TRACKS16.reduce((a, b) => trackScore(b, m) > trackScore(a, m) ? b : a);
    expect(best.tags).toContain('fest');
    const normal = TRACKS16.reduce((a, b) => trackScore(b, MOOD_DEFAULT) > trackScore(a, MOOD_DEFAULT) ? b : a);
    expect(normal.tags).not.toContain('fest');
  });
});
