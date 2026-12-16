import { describe, expect, it } from 'vitest';
import { newState, serialize, deserialize } from '../src/state';
import {
  dropErrand, errandOreSecs, errandText, ERRAND_KINDS, ERRAND_LIFE, GAP_MIN, hearts, HEARTS, MAX_OPEN, readErrands, stepErrands,
} from '../src/data/errands';

function state() {
  const s = newState();
  s.unlocked.dorf = 1;
  s.totals.playSec = 3600;
  s.totals.blocks = 6000;
  return s;
}

describe('Bewohner-Bitten (Runde 18)', () => {
  it('ohne Dorf oder mit weniger als 3 Bewohnern keine Bitte', () => {
    const s = state();
    expect(stepErrands(s, [0, 1], () => null).length).toBe(0);
    s.unlocked.dorf = 0;
    s.totals.playSec = 99999;
    expect(stepErrands(s, [0, 1, 2], () => null).length).toBe(0);
  });
  it('Bitten kommen mit Abstand, höchstens zwei offen', () => {
    const s = state();
    let made = 0;
    for (let t = 3600; t < 3600 + 3 * 3600; t += 1) {
      s.totals.playSec = t;
      made += stepErrands(s, [0, 1, 2, 3, 4], () => null).filter(e => e.kind === 'new').length;
      expect(s.errands.list.length).toBeLessThanOrEqual(MAX_OPEN);
    }
    // ohne Erfüllen bleiben höchstens 2 offen, alte verfallen nach ERRAND_LIFE
    expect(made).toBeGreaterThanOrEqual(2);
    expect(made).toBeLessThanOrEqual(Math.ceil(3 * 3600 / GAP_MIN) + 1);
    for (const e of s.errands.list) expect(s.totals.playSec - e.t0).toBeLessThanOrEqual(ERRAND_LIFE);
  });
  it('erfüllen zählt Freundschaft, Belohnung bleibt klein', () => {
    const s = state();
    s.totals.playSec = 99999;
    s.errands.next = 1;
    const ev = stepErrands(s, [0, 1, 2], () => null);
    expect(ev[0].kind).toBe('new');
    const e = s.errands.list[0];
    // Ziel erreichen
    if (e.kind === 'build') s.upgrades[e.target!] = 1;
    else if (e.kind === 'blocks') s.totals.blocks += e.goal;
    else if (e.kind === 'ore') s.totals.ore += e.goal;
    else if (e.kind === 'balls') s.totals.balls += e.goal;
    else if (e.kind === 'layers') s.totals.layers += e.goal;
    else throw new Error('unerwartete Art ' + e.kind);
    const done = stepErrands(s, [], () => null);
    expect(done[0].kind).toBe('done');
    expect(done[0].after).toBe(1);
    expect(s.errands.done[String(e.v)]).toBe(1);
    expect(errandOreSecs(5)).toBeLessThanOrEqual(90);
    expect(hearts(HEARTS[HEARTS.length - 1])).toBe(5);
    expect(hearts(100)).toBe(5);
  });
  it('Bau-Wunsch wird zur Bitte, wenn das Gebäude baubar ist', () => {
    let found = false;
    for (let i = 0; i < 40 && !found; i++) {
      const s = state();
      s.errands.total = i;
      s.totals.playSec = 99999; s.errands.next = 1;
      s.run.layers = 1;
      stepErrands(s, [0, 1, 2], () => 'stall');
      if (s.errands.list[0]?.kind === 'build') { found = true; expect(errandText(s.errands.list[0], 'einen Marktstand')).toContain('einen Marktstand'); }
    }
    expect(found).toBe(true);
  });
  it('ablehnen ohne Strafe, Spielstand übersteht Laden', () => {
    const s = state();
    s.totals.playSec = 99999; s.errands.next = 1;
    stepErrands(s, [0, 1, 2], () => null);
    const v = s.errands.list[0].v;
    s.errands.done['3'] = 4;
    const back = deserialize(serialize(s))!;
    expect(back.errands.list.length).toBe(1);
    expect(back.errands.done['3']).toBe(4);
    expect(dropErrand(back, v)).toBe(true);
    expect(back.errands.list.length).toBe(0);
    expect(readErrands(undefined).list).toEqual([]);
    expect(readErrands({ list: [{ v: 1, kind: 'quatsch' }] }).list).toEqual([]);
  });
  it('Texte sind kurz', () => {
    for (const d of Object.values(ERRAND_KINDS)) for (const t of d.text) expect(t.replace('{n}', '9999').replace('{b}', 'eine Schatzkammer').length).toBeLessThanOrEqual(44);
  });
});
