import { describe, expect, it } from 'vitest';
import { afkMult } from '../src/data/afk';
import { MARK_DMG } from '../src/data/build';
import { loudCalls } from '../src/data/calmcalls';
import { dazu, leer, RUNDE_AB, RUNDE_PAUSE, rundeReady, rundeText, rundeWeg, type Halt } from '../src/data/dorfrunde';
import { ERRAND_HAND_SECS, ERRAND_ORE_SECS } from '../src/data/errands';
import { GEODE_ARTEN, herzOf, KRISTALLE, lohn } from '../src/data/geode';
import { HAND_LATE, handLate } from '../src/data/hand';
import { klangCap } from '../src/data/klang';
import { PU_HAND } from '../src/data/rewards';
import { FLUT, KRAFT_HAND, kraftN } from '../src/data/weltregel';
import { newWurm, wurmLen, wurmSide } from '../src/data/wurm';

describe('Runde 51: eigene Klicks lohnen sich', () => {
  it('jeder Geoden-Kristall bringt von Hand mindestens doppelt so viel', () => {
    for (const a of GEODE_ARTEN) for (let seed = 1; seed < 40; seed++) for (let i = 0; i < KRISTALLE; i++) {
      const von = lohn({ art: a.id, seed }, i), hand = lohn({ art: a.id, seed }, i, true);
      expect(Object.keys(hand).sort()).toEqual(Object.keys(von).sort());
      for (const k of Object.keys(von) as (keyof typeof von)[]) expect(hand[k]!).toBeGreaterThanOrEqual(2 * von[k]!);
      if (i === herzOf(seed)) expect(hand.oreSec ?? 0).toBeLessThanOrEqual(300);
    }
  });
  it('Runde 53: Markieren, Powerups und Geschenke lohnen sich von Hand, erst langes Wegsein bremst', () => {
    expect(MARK_DMG).toBeGreaterThanOrEqual(1.5);
    expect(PU_HAND).toBeGreaterThanOrEqual(1.5);
    expect(ERRAND_HAND_SECS).toBeGreaterThanOrEqual(1.5 * ERRAND_ORE_SECS);
    expect(afkMult(15 * 60)).toBe(1); // alle 15 Minuten reinschauen ist normales Nebenbei-Spielen
    expect(afkMult(60 * 60)).toBeLessThan(1);
  });
  it('Runde 54: ab dem 4. Kernbruch sind Handgriffe stärker, davor ist alles wie vorher', () => {
    for (const k of [0, 1, 2, 3]) expect(handLate(k)).toBe(1);
    for (const k of [4, 9]) expect(handLate(k)).toBe(HAND_LATE);
    const w = newWurm(); w.eat.stein = 2;
    expect(wurmLen(w, true, HAND_LATE)).toBeGreaterThan(wurmLen(w, true));
    // von selbst bleibt es gleich
    expect(wurmLen(w, false, HAND_LATE)).toBe(wurmLen(w));
    expect(wurmSide(w, false, HAND_LATE)).toBe(wurmSide(w));
    expect(klangCap(3, true, HAND_LATE)).toBe(klangCap(3, true));
    expect(kraftN(20, false, HAND_LATE)).toBe(20);
  });
  it('Klangsteine, Grabwurm und Weltenkraft sind von Hand deutlich stärker', () => {
    for (const n of [2, 3, 4]) expect(klangCap(n, false)).toBeGreaterThanOrEqual(1.5 * klangCap(n, true));
    const w = newWurm(); w.eat.stein = 2;
    expect(wurmLen(w, true)).toBeGreaterThanOrEqual(1.5 * wurmLen(w));
    expect(wurmSide(w, true)).toBeGreaterThanOrEqual(1.5 * wurmSide(w));
    expect(kraftN(20, true)).toBe(20 * KRAFT_HAND); expect(kraftN(20, false)).toBe(20);
    expect(FLUT.kraftHand).toBeGreaterThan(FLUT.kraftSoft); expect(FLUT.kraftHand).toBeLessThan(1);
  });
});

describe('Dorfrunde', () => {
  const h = (x: number): Halt => ({ art: 'dank', n: 1, x });
  it('ruft nur, wenn genug wartet, und danach eine Weile nicht', () => {
    expect(rundeReady(RUNDE_AB - 1, 1e6, undefined)).toBe(false);
    expect(rundeReady(RUNDE_AB, 50, undefined)).toBe(true);
    expect(rundeReady(9, 1000, 900)).toBe(false);
    expect(rundeReady(9, 900 + RUNDE_PAUSE, 900)).toBe(true);
  });
  it('läuft ohne Hin und Her vom näheren Ende los', () => {
    expect(rundeWeg([h(5), h(-80), h(200)], 180).map(q => q.x)).toEqual([200, 5, -80]);
    expect(rundeWeg([h(5), h(-80), h(200)], -20).map(q => q.x)).toEqual([-80, 5, 200]);
    expect(rundeWeg([], 0)).toEqual([]);
  });
  it('zählt nur Zuwachs und nennt alles beim Namen', () => {
    const b = leer();
    dazu(b, { ...leer(), ore: 10, shards: 5 }, { ...leer(), ore: 25, packs: 1 });
    expect(b).toEqual({ ...leer(), ore: 15, packs: 1 });
    expect(rundeText({ dank: 3, rad: 1, brunnen: 2 })).toBe('1 Drehung, 2 Wünsche, 3 Geschenke');
  });
  it('das Forscherhaus wartet still, solange die Runde ruft', () => {
    expect(loudCalls(['expmap', 'rundebox']).has('expmap')).toBe(false);
    expect(loudCalls(['expmap']).has('expmap')).toBe(true);
  });
});
