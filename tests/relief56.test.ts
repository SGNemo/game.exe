import { describe, expect, it } from 'vitest';
import { ART_FELS, ART_LEUCHT, ART_METALL, RAND, RELIEF, ReliefKarte, TIEF_MIN, artVon, brocken, eindringen, type ReliefQuelle } from '../src/world/relief';
import { funkt, klingAus } from '../src/world/blitz';
import { HALL_MAX, hallMix, rissTon } from '../src/sfx';

const quelle = (offen: Set<string>): ReliefQuelle => ({
  key: 'a', cols: 6, rows: 5, ox: -3, oy: 0,
  zelle: (x, y) => (offen.has(`${x},${y}`) ? 0 : 1), gestein: () => 'stone', art: () => ART_FELS,
});
const ALLES = { x0: -RAND, y0: 0, x1: 99, y1: 99 };
const punkt = (k: ReliefKarte, bx: number, by: number, x: number, y: number) => { const p = ((by * 16 + y) * k.w + (bx + RAND) * 16 + x) * 4; return [...k.daten.slice(p, p + 4)]; };

describe('Relief-Karte (Runde 56)', () => {
  it('Erze: Metall braucht Licht, Kristalle und Glut glimmen selbst', () => {
    expect(artVon('gold', 'stone')).toBe(ART_METALL);
    expect(artVon('crystal', 'stone')).toBe(ART_LEUCHT);
    expect(artVon('', 'magma')).toBe(ART_LEUCHT);
    expect(artVon('', 'stone')).toBe(ART_FELS);
  });
  it('Licht dringt nur wenig in den Fels ein', () => {
    expect(eindringen(10)).toBe(1);
    expect(eindringen(30)).toBeLessThan(0.5);
    expect(eindringen(500)).toBe(TIEF_MIN);
  });
  it('Brocken sind flache Flächen: nur fünf Richtungen', () => {
    for (const st of Object.values(RELIEF)) {
      const s = new Set<string>(), o = { nx: 0, ny: 0, korn: 0, fuge: false };
      for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) { brocken(x, y, st, o); s.add(`${o.nx + 0},${o.ny + 0}`); }
      expect(s.size).toBeLessThanOrEqual(5);
    }
  });
  it('offene Blöcke sind leer, Kanten kippen zum Gang, Abbau ändert nur die Umgebung', () => {
    const offen = new Set(['2,2']), k = new ReliefKarte();
    k.sync(quelle(offen), ALLES, 1e9);
    expect(punkt(k, 2, 2, 8, 8)).toEqual([0, 0, 0, 0]);
    expect(punkt(k, 1, 2, 15, 8)[0]).toBeGreaterThan(150); // Gang rechts
    expect(punkt(k, 3, 2, 0, 8)[0]).toBeLessThan(106); // Gang links
    k.neu.length = 0; k.frisch = false;
    k.sync(quelle(offen), ALLES, 1e9);
    expect(k.neu.length).toBe(0);
    offen.add('3,2');
    k.sync(quelle(offen), ALLES, 1e9);
    expect(k.neu.length / 2).toBe(25);
  });
});

describe('Blitze und Klang (Runde 56)', () => {
  it('ein Blitz klingt einmal aus und blinkt nicht', () => {
    let v = 1;
    for (let u = 0; u <= 1.01; u += 0.02) { const n = klingAus(u); expect(n).toBeLessThanOrEqual(v); v = n; }
    expect(v).toBe(0);
  });
  it('Funken nur bei hartem Material', () => {
    expect(funkt('metal')).toBe(true);
    expect(funkt('stone', 'hardstone')).toBe(true);
    expect(funkt('stone', 'stone')).toBe(false);
    expect(funkt('soft')).toBe(false);
  });
  it('Klick steigt höchstens drei Halbtöne, Hall bleibt gedeckelt', () => {
    expect(rissTon(0)).toBe(1);
    expect(rissTon(9)).toBeCloseTo(2 ** 0.25);
    expect(hallMix(9)).toBe(HALL_MAX);
  });
});
