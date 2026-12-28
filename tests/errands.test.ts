import { describe, expect, it } from 'vitest';
import { newState, serialize, deserialize } from '../src/state';
import {
  dropErrand, errandOreSecs, errandText, ERRAND_KINDS, ERRAND_LIFE, GAP_MIN, hearts, HEARTS, GIFT_WAIT, MAX_OPEN, readErrands, stepErrands, swapErrand,
  takeErrand, VILLAGE_V,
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
  it('Bitten kommen mit Abstand, höchstens drei offen', () => {
    const s = state();
    let made = 0;
    for (let t = 3600; t < 3600 + 3 * 3600; t += 1) {
      s.totals.playSec = t;
      made += stepErrands(s, [0, 1, 2, 3, 4], () => null).filter(e => e.kind === 'new').length;
      expect(s.errands.list.length).toBeLessThanOrEqual(MAX_OPEN);
    }
    // ohne Erfüllen bleiben höchstens 3 offen, alte verfallen nach ERRAND_LIFE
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
    expect(stepErrands(s, [], () => null)[0].kind).toBe('ready');
    expect(stepErrands(s, [], () => null)).toEqual([]); // Geschenk wartet
    s.totals.playSec += GIFT_WAIT;
    expect(stepErrands(s, [], () => null)[0].kind).toBe('late');
    expect(deserialize(serialize(s))!.errands.list[0].ready).toBe(e.ready);
    expect(takeErrand(s, e)).toEqual({ before: 0, after: 1 });
    expect(takeErrand(s, e)).toBeNull();
    expect(s.errands.done[String(e.v)]).toBe(1);
    expect(errandOreSecs(5)).toBeLessThanOrEqual(90);
    expect(errandOreSecs(5, true)).toBeLessThanOrEqual(270); // Runde 53: von Hand lohnt sich deutlich mehr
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
  it('Dorfbrett: neuer Tag hängt es voll, auch ohne Bewohner; tauschen gibt eine andere Art', () => {
    const s = state();
    s.unlocked.daily = 1;
    stepErrands(s, [], () => null, '', true);
    expect(s.errands.list.length).toBe(MAX_OPEN);
    expect(s.errands.list.every(e => e.v === VILLAGE_V)).toBe(true);
    const kinds = s.errands.list.map(e => e.kind);
    const e = s.errands.list[0];
    if (swapErrand(s, e)) expect(s.errands.list[0].kind).not.toBe(kinds[0]);
    s.errands.list[0].ready = 5;
    expect(swapErrand(s, s.errands.list[0])).toBe(false);
    expect(takeErrand(s, s.errands.list[0])).toEqual({ before: 0, after: 0 });
    expect(Object.keys(s.errands.done).length).toBe(0);
  });
  it('Texte sind kurz', () => {
    for (const d of Object.values(ERRAND_KINDS)) for (const t of d.text) expect(t.replace('{n}', '9999').replace('{b}', 'eine Schatzkammer').length).toBeLessThanOrEqual(44);
  });
});
