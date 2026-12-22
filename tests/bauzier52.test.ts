import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ZIER, ZIER_ART, ZIER_COLOR, zierArt, zierCount, zierPlaces } from '../src/world/bauzier';
import { VILLAGE_UPGRADES } from '../src/data/village';

describe('Runde 52: Gebäude zeigen ihre Stufe', () => {
  it('jedes Bild nutzt nur bekannte Farben und hat gleich lange Zeilen', () => {
    for (const [id, art] of Object.entries(ZIER_ART)) {
      expect(new Set(art.map(r => r.length)).size, id).toBe(1);
      for (const ch of art.join('')) if (ch !== '.') expect(ZIER_COLOR[ch], `${id}: ${ch}`).toBeTruthy();
      expect(zierArt(id as keyof typeof ZIER_ART).length).toBe(art.length + 1);
    }
  });
  it('mehr Stufe = mehr Dinge, Stufe 1 noch nichts, volle Stufe = alle', () => {
    for (const kind of Object.keys(ZIER)) {
      const max = VILLAGE_UPGRADES.find(u => u.id === kind)?.max;
      expect(max, kind).toBeGreaterThan(1);
      expect(zierCount(kind, 0, max!)).toBe(0);
      expect(zierCount(kind, 1, max!)).toBe(0);
      let last = 0;
      for (let l = 2; l <= max!; l++) { const n = zierCount(kind, l, max!); expect(n).toBeGreaterThanOrEqual(last); expect(n).toBeGreaterThan(0); last = n; }
      expect(last).toBe(ZIER[kind].max);
      expect(zierPlaces(kind, last)).toHaveLength(last);
    }
    expect(zierCount('tavern', 5, 10)).toBe(0);
  });
  it('gestapelte Dinge liegen auf dem darunter', () => {
    const p = zierPlaces('storehouse', 4);
    expect(p[3].dx).toBe(p[0].dx);
    expect(p[3].dy).toBeGreaterThan(0);
  });
  it('Steinbruch, Sägewerk, Glücksrad & Co. haben ein eigenes Icon', () => {
    const m = JSON.parse(readFileSync('assets/sprites.json', 'utf8'));
    const anims = Object.keys(m.sprites.ui_icons.animations);
    for (const id of ['steinbruch', 'saegewerk', 'gluecksrad', 'radspeicher', 'radgold', 'steinmetz', 'foerster', 'greenhouse', 'wishwell', 'townhall'])
      expect(anims, id).toContain(`up_${id}`);
  });
});
