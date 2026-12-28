import { describe, expect, it } from 'vitest';
import {
  IGEL_MAX, igelEvery, igelPath, igelPay, igelWalk, LATERNE_MAX, laterneCap, laterneEvery, laterneGain, laterneStep, stepTimer,
} from '../src/data/sonderkugeln';
import { SHOP_LEVEL } from '../src/data/shop';

describe('Sonderkugeln (Runde 48)', () => {
  it('ohne Upgrade gibt es keine', () => {
    expect(laterneEvery(0)).toBe(0);
    expect(igelEvery(0)).toBe(0);
    expect(stepTimer(5, 0, 1)).toEqual({ t: 0, ready: false });
  });
  it('kommen mit mehr Stufen öfter, aber nie zu oft', () => {
    for (let l = 1; l < LATERNE_MAX; l++) expect(laterneEvery(l + 1)).toBeLessThan(laterneEvery(l));
    for (let l = 1; l < IGEL_MAX; l++) expect(igelEvery(l + 1)).toBeLessThan(igelEvery(l));
    expect(laterneEvery(99)).toBeGreaterThanOrEqual(40);
    expect(igelEvery(99)).toBeGreaterThanOrEqual(40);
  });
  it('Zeitgeber stimmt auch mit groben Schritten und hält höchstens eine bereit', () => {
    let a = 0, b = 0;
    for (let i = 0; i < 400; i++) a = stepTimer(a, 60, 0.2).t;
    for (let i = 0; i < 4000; i++) b = stepTimer(b, 60, 1 / 60).t;
    expect(a).toBe(60);
    expect(b).toBe(60);
    expect(stepTimer(59.9, 60, 0.2).ready).toBe(true);
    expect(stepTimer(10, 60, 0.2).ready).toBe(false);
  });
  it('Laterne wächst je Nagel bis zum Deckel, Klick verdoppelt den Zuwachs', () => {
    let g = 0;
    for (let i = 0; i < 100; i++) g = laterneGain(g, 2, false);
    expect(g).toBe(laterneCap(2));
    expect(laterneGain(0, 2, true)).toBeCloseTo(2 * laterneStep(2));
    expect(1 + laterneCap(LATERNE_MAX)).toBeLessThanOrEqual(4);
  });
  it('Igel läuft in die lohnendere Richtung und dreht am Rand um', () => {
    const m = [5, 1, 1, 1, 1, 1, 9];
    expect(igelPath(3, 3, m)).toEqual([4, 5, 6]);
    expect(igelPath(1, 3, [9, 1, 1, 1, 1, 1, 5])).toEqual([0, 1, 2]);
    expect(igelPath(0, 0, m)).toEqual([]);
    expect(igelPath(0, 3, [1])).toEqual([]);
    for (const k of igelPath(6, igelWalk(IGEL_MAX), m)) { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(m.length); }
  });
  it('Igel zahlt in Kugelwerten, nie unendlich', () => {
    expect(igelPay(100, 2)).toBeCloseTo(120);
    expect(igelPay(Infinity, 2)).toBe(0);
    expect(igelPay(100, -1)).toBe(0);
  });
  it('stehen im Laden', () => {
    expect(SHOP_LEVEL.laternekugel).toBeGreaterThan(0);
    expect(SHOP_LEVEL.igelkugel).toBeGreaterThan(0);
  });
});

import { leftText, SOON_SEC, timerView } from '../src/data/sonderkugeln';
describe('Sonderkugel-Anzeige (Runde 52)', () => {
  it('zeigt Rest, Anteil, bald und bereit', () => {
    expect(timerView(0, 0)).toEqual({ left: 0, frac: 0, soon: false, ready: false });
    const a = timerView(30, 60);
    expect(a.left).toBe(30); expect(a.frac).toBe(0.5); expect(a.soon).toBe(false); expect(a.ready).toBe(false);
    expect(timerView(60 - SOON_SEC + 1, 60).soon).toBe(true);
    expect(timerView(60, 60).ready).toBe(true);
    expect(timerView(99, 60).frac).toBe(1);
  });
  it('Text kurz', () => {
    expect(leftText(42)).toBe('0:42');
    expect(leftText(64.2)).toBe('1:05');
    expect(leftText(0)).toBe('gleich');
  });
});
