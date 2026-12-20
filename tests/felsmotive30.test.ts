import { describe, expect, it } from 'vitest';
import { MOTIF_ART, MOTIF_ART_LIGHT, MOTIF_ART_OFF } from '../src/world/motifart';
import { MOTIF_SIZE } from '../src/world/rockscape';
import { TOP_ART } from '../src/world/topart';
import { TOP_H, TOP_W } from '../src/world/rocktops';

const CHARS = new Set('.O1234aAqBbcWwvYyGghmMPpnNus'.split(''));

describe('Fels-Motive als Pixel-Bilder (Runde 30)', () => {
  it('jedes Bild ist rechteckig, passt in seinen Bereich und nutzt nur bekannte Farben', () => {
    for (const [id, vs] of Object.entries(MOTIF_ART)) {
      const size = MOTIF_SIZE[id as keyof typeof MOTIF_SIZE];
      expect(size, id).toBeTruthy();
      expect(vs.length, id).toBeGreaterThan(0);
      for (const art of vs) {
        const w = art[0].length;
        for (const row of art) {
          expect(row.length, id).toBe(w);
          for (const ch of row) expect(CHARS.has(ch), `${id}: ${ch}`).toBe(true);
        }
        expect(w, id).toBeLessThanOrEqual(size[0] * 16);
        expect(art.length, id).toBeLessThanOrEqual(size[1] * 16);
      }
      expect(MOTIF_ART_OFF[id].length, id).toBe(vs.length);
    }
  });
  it('jedes Bild hat einen dunklen Rand', () => {
    for (const [id, vs] of Object.entries(MOTIF_ART)) {
      if (id === 'wandbild' || id === 'spirale') continue; // Farbe bzw. Kerbe direkt auf dem Stein
      for (const art of vs) expect(art.join('').includes('O'), id).toBe(true);
    }
  });
  it('Lichter zeigen auf Varianten, die es gibt', () => {
    for (const [id, ls] of Object.entries(MOTIF_ART_LIGHT)) {
      expect(MOTIF_ART[id], id).toBeTruthy();
      expect(ls.length).toBeLessThanOrEqual(MOTIF_ART[id].length);
    }
  });
  it('Dinge oben auf dem Fels: Breite passt, nur bekannte Farben, steht auf der Kante', () => {
    for (const [id, art] of Object.entries(TOP_ART)) {
      expect(TOP_W[id as keyof typeof TOP_W], id).toBeTruthy();
      for (const row of art) {
        expect(row.length, id).toBe(TOP_W[id as keyof typeof TOP_W] * 16);
        for (const ch of row) expect(CHARS.has(ch), `${id}: ${ch}`).toBe(true);
      }
      expect(art.length, id).toBeLessThanOrEqual(TOP_H);
      expect(art[art.length - 1].replace(/\./g, '').length, id).toBeGreaterThan(0);
    }
  });
});
