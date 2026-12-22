import { describe, it, expect } from 'vitest';
import { newState } from '../src/state';
import { WELT_ARTEN } from '../src/data/weltfx';
import {
  WELT_BOSSE, WELT_BOSS_BY_WELT, weltBossDue, weltBossOf, wbRun, winWeltBoss, trophyPow,
  WB_DEPTH, WB_STAUB_FIRST, WB_STAUB, WB_TROPHY, WB_TROPHY_MAX, wbDmgMult,
} from '../src/data/weltboss';
import { URSTAUB } from '../src/data/weltziele';

const inWelt = (n: number) => { const s = newState(); s.welt.n = n; return s; };

describe('Welt-Bosse (Runde 50)', () => {
  it('jede Welt-Art hat genau einen Boss mit eigener Fähigkeit', () => {
    for (const a of WELT_ARTEN) expect(WELT_BOSS_BY_WELT[a.id]).toBeTruthy();
    expect(new Set(WELT_BOSSE.map(b => b.act)).size).toBe(WELT_BOSSE.length);
    expect(new Set(WELT_BOSSE.map(b => b.type.id)).size).toBe(WELT_BOSSE.length);
  });
  it('erst nach einem Weltenbruch und ab der Mindest-Tiefe', () => {
    expect(weltBossDue(newState(), 200)).toBeNull();
    const s = inWelt(1);
    expect(weltBossDue(s, WB_DEPTH - 1)).toBeNull();
    expect(weltBossDue(s, WB_DEPTH)).toBe(weltBossOf(s));
  });
  it('die Welt bestimmt den Boss', () => {
    for (let n = 1; n <= 5; n++) expect(weltBossOf(inWelt(n))!.welt).toBe(WELT_ARTEN[n - 1].id);
  });
  it('Sieg zahlt Urstaub, erster Sieg je Welt mehr, und gilt nur für diesen Lauf', () => {
    const s = inWelt(2), def = weltBossOf(s)!;
    const k0 = s.welt.kristall;
    const a = winWeltBoss(s, def);
    expect(a.first).toBe(true);
    expect(a.staub).toBe(WB_STAUB_FIRST);
    expect(s.welt.kristall - k0).toBe(Math.floor(WB_STAUB_FIRST / URSTAUB));
    expect(weltBossDue(s, 100)).toBeNull();
    s.kern.count++; // neuer Lauf
    expect(weltBossDue(s, 100)).toBe(def);
    const b = winWeltBoss(s, def);
    expect(b.first).toBe(false);
    expect(b.staub).toBe(WB_STAUB);
    expect(b.wins).toBe(2);
  });
  it('geflüchteter Boss behält sein Leben im Lauf', () => {
    const s = inWelt(1);
    wbRun(s).hp = 0.4;
    expect(wbRun(s).hp).toBe(0.4);
    s.welt.n = 2;
    expect(wbRun(s).hp).toBe(1);
  });
  it('Trophäe ist gedeckelt, Schwäche lohnt sich', () => {
    expect(trophyPow(0)).toBe(1);
    expect(trophyPow(100)).toBeCloseTo(1 + WB_TROPHY * WB_TROPHY_MAX);
    expect(wbDmgMult(true)).toBeGreaterThan(wbDmgMult(false) * 2);
  });
});
