import { describe, expect, it } from 'vitest';
import { doublePrize, expectedOreSec, GOLD_STEPS, radCap, radMin, segAngle, segAt, wheelPrize, wheelSegments } from '../src/data/wheel';
import { BUILD_REQ, BUILDINGS, SLOTS, VILLAGE_UPGRADES, WHEEL_UPGRADES } from '../src/data/village';
import { SHOP_LEVEL } from '../src/data/shop';
import { BUILDING_EXTRA, FUNCTION_BUILDINGS, placeOf } from '../src/data/places';

describe('Glücksrad (Runde 15)', () => {
  it('hat acht Felder, Nachbarn nie gleich', () => {
    for (let g = 0; g <= GOLD_STEPS.length; g++) {
      const s = wheelSegments(g);
      expect(s.length).toBe(8);
      for (let i = 0; i < 8; i++) expect(s[i].kind, `Stufe ${g} Feld ${i}`).not.toBe(s[(i + 1) % 8].kind);
    }
    expect(wheelSegments(GOLD_STEPS.length).some(s => s.kind === 'jackpot')).toBe(true);
    expect(wheelSegments(0).some(s => s.kind === 'jackpot')).toBe(false);
  });
  it('Zeiger und Feld passen zusammen', () => {
    for (let i = 0; i < 8; i++) {
      expect(segAt(segAngle(i))).toBe(i);
      expect(segAt(segAngle(i) + Math.PI * 2 * 5)).toBe(i);
    }
  });
  it('lädt schneller mit der Stufe, aber nie unter 7 min', () => {
    expect(radMin(1)).toBe(14);
    for (let l = 2; l <= 8; l++) expect(radMin(l)).toBeLessThan(radMin(l - 1));
    expect(radMin(99)).toBe(7);
    expect(radCap(0)).toBe(2);
  });
  it('Gewinne bleiben klein (Bonus-Erz unter 10 % des Einkommens)', () => {
    // Erwartetes Erz je Drehung geteilt durch die Zeit zwischen zwei Drehungen
    for (let l = 1; l <= 8; l++) for (let g = 0; g <= GOLD_STEPS.length; g++) {
      expect(expectedOreSec(g, l) / (radMin(l) * 60), `Stufe ${l}/${g}`).toBeLessThan(0.1);
    }
    expect(doublePrize(wheelPrize('ore', 3)).oreSec).toBe(2 * wheelPrize('ore', 3).oreSec!);
    expect(doublePrize(wheelPrize('again', 3)).again).toBe(true);
  });
  it('ist ein Gebäude im Dorf mit Bauplan, Laden-Level und eigenen Upgrades', () => {
    expect(BUILDINGS).toContain('gluecksrad');
    expect(SLOTS).toContain('gluecksrad');
    expect(FUNCTION_BUILDINGS).toContain('gluecksrad');
    expect(VILLAGE_UPGRADES.some(u => u.id === 'gluecksrad')).toBe(true);
    for (const id of ['gluecksrad', 'radspeicher', 'radgold']) {
      expect(BUILD_REQ[id], id).toBeDefined();
      expect(SHOP_LEVEL[id], id).toBeGreaterThan(10);
    }
    for (const u of WHEEL_UPGRADES) {
      expect(BUILDING_EXTRA.gluecksrad.ids).toContain(u.id);
      expect(placeOf(u, k => k === 'gluecksrad')).toEqual({ tab: 'bldg', cat: 'b:gluecksrad' });
    }
  });
});
