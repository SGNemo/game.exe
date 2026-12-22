import { describe, expect, it } from 'vitest';
import { inWinter, newWinter, openPresent, ORNAMENTS, PRESENT_CAP, PRESENT_EVERY, PRESENT_FIRST, readWinter, stepPresents, winterOn, winterYear } from '../src/data/winterfest';
import { isNewYear, momentDue, NEWYEAR_SEC, openPackage, PACKAGE_SEC, PACKAGES, startBescherung, startSilvester } from '../src/data/winterfest';
import { bloomLight, planShow, RISE, SHOW_SEC, sparks, yearDots } from '../src/world/feuerwerk';
import { deserialize, newState, serialize } from '../src/state';
import { headOf, ORN_AT } from '../src/world/winterfest';
import { possibleFests } from '../src/data/villagelife';

describe('Runde 45: Winterfest', () => {
  it('läuft vom 15. Dezember bis 6. Januar, jedes Jahr', () => {
    for (const y of [2026, 2027, 2031]) {
      expect(inWinter(new Date(y, 11, 14, 23, 59))).toBe(false);
      expect(inWinter(new Date(y, 11, 15))).toBe(true);
      expect(inWinter(new Date(y, 11, 31))).toBe(true);
      expect(inWinter(new Date(y, 0, 6, 23, 59))).toBe(true);
      expect(inWinter(new Date(y, 0, 7))).toBe(false);
      expect(inWinter(new Date(y, 6, 1))).toBe(false);
    }
    expect(winterYear(new Date(2027, 0, 3))).toBe(winterYear(new Date(2026, 11, 20)));
  });
  it('lässt sich immer an- und ausschalten', () => {
    expect(winterOn('an', new Date(2026, 6, 1))).toBe(true);
    expect(winterOn('aus', new Date(2026, 11, 24))).toBe(false);
  });
  it('Geschenke warten, stapeln sich begrenzt und gehen auch mit großen Schritten auf', () => {
    const w = newWinter();
    expect(stepPresents(w, PRESENT_FIRST - 1)).toBe(false);
    expect(stepPresents(w, 1)).toBe(true);
    stepPresents(w, PRESENT_EVERY * 50);
    expect(w.w).toBe(PRESENT_CAP);
    openPresent(w);
    expect(stepPresents(w, 0.2)).toBe(w.w === PRESENT_CAP); // höchstens eins sofort
    expect(w.w).toBeLessThanOrEqual(PRESENT_CAP);
  });
  it('gibt Erz nur für die zwölf Anhänger, danach nur Freude', () => {
    const w = newWinter(); let sec = 0;
    for (let i = 0; i < 40; i++) { w.w = 1; const p = openPresent(w)!; sec += p.sec; expect(p.text).toBeTruthy(); }
    expect(w.n).toBe(ORNAMENTS.length);
    expect(sec).toBeLessThanOrEqual(600); // zusammen höchstens zehn Minuten Einkommen
    expect(openPresent(w)).toBe(null);
    expect(ORN_AT.length).toBe(ORNAMENTS.length);
  });
  it('bleibt im Spielstand, alte und kaputte Stände gehen auch', () => {
    const s = newState(); s.winter.n = 5; s.winter.w = 2;
    const b = deserialize(serialize(s))!;
    expect(b.winter.n).toBe(5); expect(b.winter.w).toBe(2);
    expect(readWinter(undefined)).toEqual(newWinter());
    expect(readWinter({ n: 99, w: -3, t: 'x' })).toMatchObject({ n: ORNAMENTS.length, w: 0 });
  });
  it('der Punschabend kommt nie als normales Zufalls-Fest', () => {
    expect(possibleFests(() => 1, true).some(f => f.id === 'punsch')).toBe(false);
  });
  it('findet die Kopf-Oberkante unter Kleinkram', () => {
    const d = new Array(12 * 12 * 4).fill(0), set = (x: number, y: number) => { d[(y * 12 + x) * 4 + 3] = 255; };
    set(9, 0); set(10, 0); for (let x = 3; x < 9; x++) set(x, 4);
    expect(headOf(d, 12, 12)).toEqual([0, 4]);
  });
});

describe('Runde 49: Bescherung und Silvester', () => {
  const D = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
  it('beginnen am 24. bzw. 31. Dezember und lassen sich bis 6. Januar nachholen', () => {
    const w = newWinter();
    expect(momentDue(w, D(2026, 12, 23))).toBe(null);
    for (const d of [D(2026, 12, 24), D(2026, 12, 31), D(2027, 1, 1), D(2027, 1, 6)]) expect(momentDue(w, d)).toBe('bescherung');
    expect(momentDue(w, D(2027, 1, 7))).toBe(null);
    expect(startSilvester(w, D(2027, 1, 6))).toBe(false); // erst die Bescherung
    expect(startBescherung(w, D(2027, 1, 6))).toBe(true);
    expect(momentDue(w, D(2027, 1, 6))).toBe('silvester');
    expect(startSilvester(w, D(2027, 1, 6))).toBe(true);
    expect(momentDue(w, D(2027, 1, 6))).toBe(null);
  });
  it('gibt es je Winter genau einmal und im nächsten Jahr wieder', () => {
    const w = newWinter();
    expect(startBescherung(w, D(2026, 12, 24))).toBe(true);
    expect(startBescherung(w, D(2027, 1, 2))).toBe(false);
    expect(momentDue(w, D(2026, 12, 25))).toBe(null);
    expect(startSilvester(w, D(2026, 12, 31))).toBe(true);
    expect(momentDue(w, D(2027, 12, 24))).toBe('bescherung');
    expect(isNewYear(D(2026, 12, 31)) && isNewYear(D(2027, 1, 1))).toBe(true);
    expect(isNewYear(D(2027, 1, 2))).toBe(false);
  });
  it('Päckchen: alle auspackbar, zusammen nur wenige Minuten Einkommen', () => {
    const w = newWinter(); startBescherung(w, D(2026, 12, 24));
    const got: string[] = [];
    for (let p = openPackage(w); p; p = openPackage(w)) { got.push(p.text); expect(p.last).toBe(got.length === PACKAGES.length); }
    expect(got).toEqual(PACKAGES);
    expect(PACKAGES.length * PACKAGE_SEC + NEWYEAR_SEC).toBeLessThanOrEqual(240);
  });
  it('angefangene Bescherung und wartendes Feuerwerk bleiben im Spielstand', () => {
    const s = newState(); startBescherung(s.winter, D(2026, 12, 24)); openPackage(s.winter); s.winter.v = 2026; s.winter.r = 1;
    expect(deserialize(serialize(s))!.winter).toMatchObject({ b: 2026, p: PACKAGES.length - 1, v: 2026, r: 1 });
    expect(readWinter({ n: 3, w: 1 })).toMatchObject({ n: 3, b: 0, p: 0, v: 0, r: 0 });
  });
  it('sind keine Zufalls-Feste', () => {
    expect(possibleFests(() => 1, true).some(f => f.id === 'bescherung' || f.id === 'silvester')).toBe(false);
  });
  it('Feuerwerk: ruhiger Takt, geht weich auf und endet mit dem neuen Jahr', () => {
    const p = planShow(2027);
    expect(p[p.length - 1].kind).toBe('jahr');
    for (let i = 0; i < p.length; i++) {
      expect(p[i].t).toBeGreaterThan(RISE);
      expect(p[i].t + p[i].life).toBeLessThanOrEqual(SHOW_SEC);
      if (i) expect(p[i].t - p[i - 1].t).toBeGreaterThan(1.5);
      let last = 0;
      for (let a = 0; a <= p[i].life; a += 1 / 60) { const l = bloomLight(a, p[i].life); expect(Math.abs(l - last)).toBeLessThan(0.05); last = l; expect(l).toBeLessThanOrEqual(1); }
      expect(last).toBeLessThan(0.02);
      expect(sparks(p[i], 1).length).toBeGreaterThan(10);
    }
    expect(yearDots(2027).length).toBeGreaterThan(35);
  });
});
