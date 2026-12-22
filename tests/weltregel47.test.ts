import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { newWelt, WELT_ARTEN } from '../src/data/weltfx';
import { FLUT, flutLevel, KRAFT_SEC, KRAFT_WAIT, kraftReady, regelOf, stepKraft, WELT_REGELN } from '../src/data/weltregel';
import { DECO, LOOKS } from '../src/world/weltlook';

describe('Regeln und Aussehen je Welt (Runde 47)', () => {
  it('jede Welt hat Regel, Weltenkraft und Aussehen', () => {
    for (const { id } of WELT_ARTEN) {
      expect(regelOf(id), id).toBeTruthy();
      const look = LOOKS[id as keyof typeof LOOKS], deco = DECO[id as keyof typeof DECO];
      expect(look.moss.length, id).toBe(2);
      expect(deco.top.length * deco.floor.length, id).toBeGreaterThan(0);
    }
    const names = Object.values(WELT_REGELN).flatMap(r => [r.name, r.kraft]);
    expect(new Set(names).size).toBe(names.length);
  });
  it('vor dem ersten Weltenbruch gibt es keine Regel und keine Weltenkraft', () => {
    const w = newState().welt;
    expect(regelOf(undefined)).toBeNull();
    expect(stepKraft(w, 1e6, true)).toBe(false);
    expect(w.kraft).toBe(0);
    expect(kraftReady(w)).toBe(false);
  });
  it('die Weltenkraft lädt sich auf, wartet auf den Klick und löst sonst selbst aus', () => {
    const w = { ...newWelt(), n: 1 };
    expect(stepKraft(w, KRAFT_SEC - 1, false)).toBe(false);
    expect(kraftReady(w)).toBe(false);
    expect(stepKraft(w, 1, false)).toBe(false);
    expect(kraftReady(w)).toBe(true);
    expect(stepKraft(w, KRAFT_WAIT, false)).toBe(true);
    expect(stepKraft({ ...newWelt(), n: 1 }, KRAFT_SEC, true)).toBe(true);
  });
  it('die Flut steigt, bleibt und fällt sanft', () => {
    expect(flutLevel(-1)).toBe(0);
    expect(flutLevel(FLUT.rise + 1)).toBe(1);
    expect(flutLevel(FLUT.rise + FLUT.hold + FLUT.fall)).toBe(0);
    let last = 0;
    for (let t = 0; t <= FLUT.rise; t += 0.25) { expect(flutLevel(t)).toBeGreaterThanOrEqual(last); last = flutLevel(t); }
  });
});
