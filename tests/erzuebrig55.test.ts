import { describe, expect, it } from 'vitest';
import { hintTitle, PACKS_AFTER_SEC, SPARE_AFTER_SEC, SPARE_FROM_SEC, spareHint } from '../src/data/hints';
import { newState } from '../src/state';

function stand() {
  const s = newState();
  s.totals.playSec = SPARE_FROM_SEC + 60;
  s.upgrades.more = 3;
  return s;
}

describe('Runde 55: Tipp „Erz übrig“ und „Packs warten“', () => {
  it('schweigt im Start-Tutorial und kurz nach einem Kauf', () => {
    const s = stand();
    s.ore = 1e6;
    s.totals.playSec = 30;
    expect(spareHint(s, 999, 0)).toBeNull();
    s.totals.playSec = SPARE_FROM_SEC + 60;
    expect(spareHint(s, SPARE_AFTER_SEC - 1, 0)).toBeNull();
  });
  it('nennt ein bezahlbares Upgrade, wenn lange nichts gekauft wurde', () => {
    const s = stand();
    s.ore = 1e6;
    const h = spareHint(s, SPARE_AFTER_SEC + 1, 0);
    expect(h?.kind).toBe('spare');
    expect(h?.upgrade).toBeTruthy();
    expect(hintTitle(h!)).toBe('Tipp: Erz übrig');
  });
  it('ohne Erz kein Tipp', () => {
    const s = stand();
    s.ore = 0;
    expect(spareHint(s, 999, 0)).toBeNull();
  });
  it('wartende Packs gehen vor', () => {
    const s = stand();
    s.ore = 1e6;
    s.packs = 3;
    expect(spareHint(s, 999, PACKS_AFTER_SEC - 1)?.kind).toBe('spare');
    const h = spareHint(s, 999, PACKS_AFTER_SEC);
    expect(h?.kind).toBe('packs');
    expect(h?.text).toContain('3 Packs');
  });
});

import { CLICK_GOAL_SEC, GOALS } from '../src/data/progress';
describe('Runde 55: Ziel „Klick ins Feld“ hält die Ziele nicht auf', () => {
  it('gilt nach einer Weile auch ohne Klick als geschafft', () => {
    const g = GOALS.find(x => x.text.startsWith('Klick ins Feld'))!;
    const s = newState();
    s.totals.playSec = 10;
    expect(g.prog(s)).toBe(0);
    s.totals.clicks = 1;
    expect(g.prog(s)).toBe(1);
    s.totals.clicks = 0;
    s.totals.playSec = CLICK_GOAL_SEC;
    expect(g.prog(s)).toBe(1);
  });
});
