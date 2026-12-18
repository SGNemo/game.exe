// Grafik-Review Phase D: Himmel (Tag/Nacht), Regler „Effekte“, neue Sprites
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FX, FX_LEVELS, fxN, setFxLevel } from '../src/world/fx';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { DAY_LEN, dayPhase, daylight, twilight, skyPart } = await import('../src/world/sky');
const { getFx, setFx } = await import('../src/ui/display');
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');

const sprites = JSON.parse(readFileSync(new URL('../assets/sprites.json', import.meta.url), 'utf8')).sprites;

describe('Dorf-Himmel', () => {
  it('ein Tag läuft im Kreis: Nacht, Morgen, Tag, Abend, Nacht', () => {
    const seen: string[] = [];
    for (let t = 0; t < DAY_LEN; t += 5) { const p = skyPart(dayPhase(t)); if (seen[seen.length - 1] !== p) seen.push(p); }
    expect(seen).toEqual(['Nacht', 'Morgen', 'Tag', 'Abend', 'Nacht']);
    expect(dayPhase(DAY_LEN * 3 + 12)).toBeCloseTo(dayPhase(12));
  });

  it('Tageslicht bleibt zwischen 0 und 1 und springt nicht', () => {
    let last = daylight(0);
    for (let i = 1; i <= 1000; i++) {
      const d = daylight(i / 1000);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
      expect(Math.abs(d - last)).toBeLessThan(0.02);
      last = d;
    }
    expect(Math.abs(daylight(0.9999) - daylight(0))).toBeLessThan(0.02);
  });

  it('die Nacht ist länger als der Tag, Dämmerung gibt es nur im Übergang', () => {
    let night = 0, day = 0;
    for (let i = 0; i < 1000; i++) { const p = i / 1000, d = daylight(p); if (d === 0) night++; if (d === 1) day++; if (d === 0 || d === 1) expect(twilight(p)).toBe(0); }
    expect(night).toBeGreaterThan(day);
    expect(day).toBeGreaterThan(200);
  });

  it('der erste Morgen kommt bald nach dem Start', () => {
    let t = 0;
    while (daylight(dayPhase(t)) === 0 && t < DAY_LEN) t += 1;
    expect(t).toBeLessThan(90);
  });
});

describe('Regler „Effekte“', () => {
  it('drei Stufen, „wenig“ hat überall weniger, „viel“ überall mehr', () => {
    expect(FX_LEVELS.map(l => l.v)).toEqual(['low', 'normal', 'high']);
    setFxLevel('low'); const low = { ...FX };
    setFxLevel('high'); const high = { ...FX };
    setFxLevel('normal'); const normal = { ...FX };
    for (const k of ['glow', 'count', 'cap', 'shake'] as const) {
      if (k === 'shake') expect(low[k]).toBeLessThanOrEqual(normal[k]); else expect(low[k]).toBeLessThan(normal[k]);
      expect(high[k]).toBeGreaterThan(normal[k]);
    }
    expect(normal).toMatchObject({ glow: 1, count: 1 });
    expect(normal.shake).toBe(0); // Wunsch der Person: kein Wackeln
  });

  it('Effekt-Mengen folgen dem Regler, verschwinden aber nie ganz', () => {
    setFxLevel('low');
    expect(fxN(10)).toBe(4);
    expect(fxN(1)).toBe(1);
    expect(fxN(0)).toBe(0);
    setFxLevel('high');
    expect(fxN(10)).toBe(16);
    setFxLevel('normal');
    expect(fxN(7)).toBe(7);
  });

  it('wird gespeichert; unbekannte Werte fallen auf „normal“', () => {
    expect(getFx()).toBe('normal');
    setFx('low');
    expect(getFx()).toBe('low');
    mem['kb-fx'] = '"quatsch"';
    expect(getFx()).toBe('normal');
    setFxLevel('quatsch' as any);
    expect(FX.level).toBe('normal');
  });

  it('Partikel halten den Deckel der Stufe ein', () => {
    const g = new Game(newState());
    g.viewW = 1280; g.viewH = 720;
    setFxLevel('low');
    for (let i = 0; i < 400; i++) g.confetti(0, 0, 10);
    expect(g.parts.length).toBeLessThanOrEqual(FX.cap);
    setFxLevel('normal');
  });
});

describe('Sprites für Phase D', () => {
  it('Himmel, Wolken, schmale Leiter und Brücke sind da', () => {
    expect(Object.keys(sprites.sky.animations)).toEqual(expect.arrayContaining(['moon', 'sun', 'shooting']));
    for (const k of ['night', 'day']) for (const n of [1, 2, 3]) expect(sprites.sky_cloud.animations[`${k}_${n}`]).toBeTruthy();
    for (const n of ['ladder', 'bridge', 'ladder_slim', 'bridge_slim']) expect(sprites.build.animations[n], n).toBeTruthy();
  });
});
