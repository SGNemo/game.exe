import { describe, expect, it } from 'vitest';
import { LIGHTNING_EVERY, LIGHTNING_ORE_SEC, STORIES, WEATHER, nextWeather, storiesFor, storyChance, type WeatherId } from '../src/data/stories';
import { ZONES, ZONE_EVENTS } from '../src/data/zones';

describe('Höhlen-Geschichten', () => {
  it('jede Geschichte hat gültige Ereignisse, passende Texte und eine erreichbare Zone', () => {
    for (const d of STORIES) {
      expect(d.steps.length).toBeGreaterThanOrEqual(2);
      expect(d.texts.length).toBe(d.steps.length - 1);
      for (const id of d.steps) expect(ZONE_EVENTS[id]).toBeTruthy();
      // kein Ereignis aus einer tieferen Zone als minZone
      for (const id of d.steps) expect(ZONES.findIndex(z => z.event === id)).toBeLessThanOrEqual(d.minZone);
    }
  });
  it('flache Zone 0 startet keine Geschichte, tiefe Zonen haben mehrere', () => {
    expect(storiesFor('spore', 0)).toHaveLength(0);
    expect(storiesFor('spore', 1).length).toBeGreaterThan(0);
  });
  it('Chance ist gedeckelt', () => {
    expect(storyChance(0)).toBeCloseTo(0.25);
    expect(storyChance(99)).toBeLessThanOrEqual(0.6);
  });
});

describe('Wetter', () => {
  it('Wirkungen bleiben leicht (höchstens +10 %)', () => {
    for (const w of Object.values(WEATHER)) {
      expect(w.ore ?? 1).toBeLessThanOrEqual(1.1);
      expect(w.dmg ?? 1).toBeLessThanOrEqual(1.1);
      expect(w.events ?? 1).toBeLessThanOrEqual(1.25);
    }
  });
  it('Sternschnuppen nur nachts, Regenbogen nie per Zufall, nie zweimal dasselbe', () => {
    const seen = new Set<WeatherId>();
    for (let i = 0; i < 200; i++) {
      const r = i / 200;
      const d = nextWeather('regen', false, r);
      expect(d).not.toBe('regen');
      expect(d).not.toBe('sterne');
      expect(d).not.toBe('regenbogen');
      seen.add(nextWeather('klar', true, r));
    }
    expect(seen.has('sterne')).toBe(true);
    expect(seen.has('klar')).toBe(false);
  });
  it('Sturm und Gewitter kommen vor, Blitz-Erz bleibt klein', () => {
    const seen = new Set<WeatherId>();
    for (let i = 0; i < 200; i++) { seen.add(nextWeather('klar', false, i / 200)); seen.add(nextWeather('klar', true, i / 200)); }
    expect(seen.has('sturm')).toBe(true);
    expect(seen.has('gewitter')).toBe(true);
    // im Schnitt höchstens ~10 % mehr Erz während eines Gewitters
    const avgGap = (LIGHTNING_EVERY[0] + LIGHTNING_EVERY[1]) / 2;
    expect(LIGHTNING_ORE_SEC / avgGap).toBeLessThanOrEqual(0.1);
    for (const w of Object.values(WEATHER)) expect(w.wind ?? 0).toBeLessThanOrEqual(1);
  });
});
