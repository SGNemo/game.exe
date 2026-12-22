// Runde 50 (Leistung über viele Stunden): Bild-Speicher mit fester Obergrenze.
import { describe, expect, it } from 'vitest';
import { SlotRing } from '../src/world/tilestore';

describe('Platz-Verwaltung für kleine Bilder', () => {
  it('wächst nie über die Obergrenze und gibt jedem Bild einen eigenen Platz', () => {
    const r = new SlotRing<number>(64);
    for (let k = 0; k < 5000; k++) {
      const n = r.take(k);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(64);
    }
    expect(r.size).toBe(64);
    const at = new Set<number>();
    for (let k = 0; k < 5000; k++) { const n = r.find(k); if (n >= 0) at.add(n); }
    expect(at.size).toBe(64);
  });
  it('behält Bilder, die laufend gebraucht werden', () => {
    const r = new SlotRing<string>(32);
    for (let k = 0; k < 10; k++) r.take('fest' + k);
    for (let k = 0; k < 2000; k++) {
      if (r.find('neu' + k) < 0) r.take('neu' + k);
      for (let j = 0; j < 10; j++) expect(r.find('fest' + j)).toBeGreaterThanOrEqual(0);
    }
  });
  it('nutzt frei gewordene Plätze zuerst wieder', () => {
    const r = new SlotRing<number>(100);
    for (let k = 0; k < 10; k++) r.take(k);
    const n = r.find(4);
    r.drop(4);
    expect(r.find(4)).toBe(-1);
    expect(r.take(99)).toBe(n);
    r.drop(12345); // unbekannt: nichts passiert
    expect(r.size).toBe(10);
    r.clear();
    expect(r.size).toBe(0);
    expect(r.take(1)).toBe(0);
  });
});
