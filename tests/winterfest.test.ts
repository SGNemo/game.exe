import { describe, expect, it } from 'vitest';
import { inWinter, newWinter, openPresent, ORNAMENTS, PRESENT_CAP, PRESENT_EVERY, PRESENT_FIRST, readWinter, stepPresents, winterOn, winterYear } from '../src/data/winterfest';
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
