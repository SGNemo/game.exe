import { describe, expect, it } from 'vitest';
import { dicePrize, diceExpect, diceOffline, pipGrid, rollDice, WURF_CAP, WURF_MIN } from '../src/data/wuerfel';
import { STUBE_W, stubeLayout } from '../src/data/spielstube';

describe('Würfelbecher (Runde 40)', () => {
  it('erkennt Drilling, drei Sechsen, Straße, Pasch und Augen-Summe', () => {
    expect(dicePrize([6, 6, 6]).kind).toBe('sechser');
    expect(dicePrize([3, 3, 3]).kind).toBe('drilling');
    expect(dicePrize([4, 2, 3]).kind).toBe('strasse');
    expect(dicePrize([5, 1, 5]).kind).toBe('pasch');
    const s = dicePrize([1, 3, 6]);
    expect(s.kind).toBe('summe');
    expect(s.oreSec).toBe(10);
  });
  it('jeder Wurf bringt etwas, im Schnitt klein (nicht spielbrechend)', () => {
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) {
      const p = dicePrize([a, b, c]);
      expect((p.oreSec ?? 0) + (p.balls ?? 0)).toBeGreaterThan(0);
    }
    const e = diceExpect();
    // je Stunde (6-7 Würfe) weniger als ~3,5 min Einkommen als Bonus-Erz
    expect(e.oreSec * 60 / WURF_MIN).toBeLessThan(210);
    expect(e.tickets).toBeLessThan(0.05);
    expect(e.packs).toBeLessThan(0.01);
  });
  it('Würfel sind 1 bis 6, Augen-Raster passt', () => {
    const seq = [0, 0.5, 0.9999];
    let k = 0;
    expect(rollDice(() => seq[k++])).toEqual([1, 4, 6]);
    for (let n = 1; n <= 6; n++) expect(pipGrid(n).reduce((a, b) => a + b, 0)).toBe(n);
  });
  it('lädt beim Weggehen höchstens bis zum vollen Speicher', () => {
    expect(diceOffline(0, 0, WURF_MIN * 60 * 2 + 5)).toEqual({ diceT: 5, diceN: 2 });
    const full = diceOffline(30, 1, 99999);
    expect(full.diceN).toBe(WURF_CAP);
    expect(full.diceT).toBeLessThanOrEqual(WURF_MIN * 60);
  });
  it('der Spieltisch steht in der Stube, auch wenn es eng ist', () => {
    for (const [iL, iR, bR, lE] of [[-600, 600, 320, -440], [-900, 900, 500, -700], [-500, 600, 340, -380]]) {
      expect(stubeLayout(iL, iR, bR, lE).some(p => p.id === 'table')).toBe(true);
    }
    expect(STUBE_W.table).toBeGreaterThan(STUBE_W.armchair);
  });
});
