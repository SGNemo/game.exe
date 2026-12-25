import { describe, expect, it } from 'vitest';
import { TRAEUME } from '../src/data/schlank';
import { TRAUM_LICHT } from '../src/data/traumlicht';
import { goldSprung } from '../src/world/klopf';

describe('Schlanke Fassung: Lichtstimmung je Traum und Goldriss', () => {
  it('jeder Traum hat ein eigenes, dunkles Licht', () => {
    const farben = TRAEUME.map(t => TRAUM_LICHT[t.id]);
    for (const l of farben) {
      expect(l).toBeTruthy();
      expect(Math.max(...l.dunkel)).toBeLessThanOrEqual(60); // gemütlich dunkel
      for (const v of l.schatten) { expect(v).toBeGreaterThan(0.4); expect(v).toBeLessThan(1.5); }
      expect(l.staub.farben).not.toContain('#ffffff');
    }
    expect(new Set(farben.map(l => l.schein)).size).toBe(TRAEUME.length);
    for (let a = 0; a < farben.length; a++) for (let b = a + 1; b < farben.length; b++) {
      const d = Math.hypot(...farben[a].schatten.map((v, i) => v - farben[b].schatten[i]));
      expect(d, TRAEUME[a].id + ' gegen ' + TRAEUME[b].id).toBeGreaterThan(0.12);
      // die Farbe über Rückwand und Gestein trennt die Träume auch von weitem und ohne Grafikkarten-Licht
      const f = (l: { farbe: string }) => l.farbe.split(',').map(Number), A = f(farben[a]), B = f(farben[b]);
      expect(Math.hypot(...A.map((v, i) => v - B[i])), TRAEUME[a].id + ' gegen ' + TRAEUME[b].id).toBeGreaterThan(60);
    }
  });
  it('Goldriss: feste Wege aus der Mitte, höchstens gut zwei Blöcke weit', () => {
    expect(goldSprung(5)).toEqual(goldSprung(5));
    for (let s = 0; s < 60; s++) {
      const w = goldSprung(s);
      expect(w.length).toBeGreaterThanOrEqual(5);
      for (const p of w) { expect(Math.hypot(...p[0])).toBeLessThan(4); for (const q of p) expect(Math.hypot(...q)).toBeLessThan(48); }
    }
  });
});
