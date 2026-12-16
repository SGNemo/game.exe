import { describe, expect, it } from 'vitest';
import { CHASM, Field, chasmProfile, extendProfile, type SpecialChances } from '../src/world/field';

// Runde 17 (Wunsch der Person): Schluchten nicht mehr gerade, Mitte frei für den Förderkorb.
const chances = (wing = 8): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0, coin: 0.01, treasure: 0.01, giga: 0.02, veins: 1.6, oreTiers: 3,
  structure: { rock: true, caves: 4, trees: 2 }, wing, wingLoot: 2.5, caches: 3,
});

describe('Schräge Schluchten und freier Schacht', () => {
  it('Profil: nur nach außen, höchstens 1 Spalte Sprung, oben gerade, mit Zufall', () => {
    let varied = 0;
    for (let s = 1; s < 60; s++) {
      const p = chasmProfile(28, s * 7919, 6); // Stollen 6 breit: bis 3 nach außen
      expect(p.slice(0, 2)).toEqual([0, 0]);
      for (let y = 0; y < p.length; y++) {
        expect(p[y]).toBeGreaterThanOrEqual(-3);
        expect(p[y]).toBeLessThanOrEqual(0);
        if (y) expect(Math.abs(p[y] - p[y - 1])).toBeLessThanOrEqual(1);
      }
      if (new Set(p).size >= 2) varied++;
    }
    expect(varied).toBeGreaterThan(50);
    // schmaler Stollen: mindestens 3 Spalten bleiben
    expect(chasmProfile(28, 5, 4).every(v => v >= -1)).toBe(true);
    expect(Math.min(...[1, 2, 3, 4, 5].flatMap(s => chasmProfile(40, s, 14)))).toBeGreaterThanOrEqual(-4);
    expect(chasmProfile(28, 5, 3).every(v => v === 0)).toBe(true);
    // Verlängern lässt die alten Reihen, wie sie sind
    const a = chasmProfile(10, 77, 6), b = extendProfile(a, 20, 77, 6, 1);
    expect(b.slice(0, 10)).toEqual(a);
    expect(b.length).toBe(20);
  });

  it('Schlucht je Reihe genau 2 Spalten breit, Stollen nie neben dem Hauptfeld', () => {
    for (let n = 0; n < 30; n++) {
      const f = new Field(48 + 16, 28, 2, 40, chances());
      expect(f.wing.cs).toBeTruthy();
      for (let y = 0; y < f.rows; y++) {
        let l = 0, r = 0;
        for (let x = 0; x < f.cols; x++) { const s = f.side(x, y); if (s === -2) l++; if (s === 2) r++; }
        expect(l).toBe(CHASM); expect(r).toBe(CHASM);
      }
      // kein Stollen-Feld berührt ein Hauptfeld-Feld (sonst käme man ohne Brücke rüber)
      for (let i = 0; i < f.hp.length; i++) if (Math.abs(f.sideOf(i)) === 1)
        for (const j of f.neighbors(i)) expect(f.sideOf(j)).not.toBe(0);
    }
  });

  it('kein Fels im Hauptschacht: der Förderkorb kommt bis ganz unten', () => {
    for (let n = 0; n < 40; n++) {
      const f = new Field(n % 2 ? 48 : 48 + 16, 28, 4, 60, chances(n % 2 ? 0 : 8));
      const c = Math.floor(f.cols / 2);
      for (let y = 0; y < f.rows; y++) for (let x = c - 2; x <= c + 2; x++) expect(f.solid[f.at(x, y)]).toBe(false);
    }
  });

  it('Verlauf bleibt im Spielstand, alte Stände bleiben gerade', () => {
    const f = new Field(48 + 16, 28, 2, 40, chances());
    const save = f.toSave();
    const g = new Field(f.cols, f.rows, 2, 40, chances(), save);
    for (let y = 0; y < f.rows; y++) expect(g.chasmX(0, y)).toBe(f.chasmX(0, y));
    const old = { ...save, exp: { ...save.exp!, cs: undefined } };
    const h = new Field(f.cols, f.rows, 2, 40, chances(), old);
    for (let y = 0; y < f.rows; y++) expect(h.chasmX(0, y)).toBe(f.wing.wl - CHASM);
  });
});
