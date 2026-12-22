import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BAU_STUFEN, bauStufe, naechsteBauStufe } from '../src/data/baustufe';
import { VILLAGE_UPGRADES } from '../src/data/village';

const man = JSON.parse(readFileSync(new URL('../assets/sprites.json', import.meta.url), 'utf8')).sprites;

describe('Gebäude-Stufen (Runde 52b)', () => {
  it('Stufe 1 ist schlicht, die Höchststufe ist Prachtbau, dazwischen steigt es nie ab', () => {
    for (const id of BAU_STUFEN) {
      const max = VILLAGE_UPGRADES.find(u => u.id === id)!.max!;
      expect(bauStufe(1, max)).toBe(1);
      expect(bauStufe(max, max)).toBe(3);
      let last = 1;
      for (let l = 1; l <= max; l++) { const s = bauStufe(l, max); expect(s).toBeGreaterThanOrEqual(last); last = s; }
      // jede der drei Stufen kommt vor
      expect(new Set(Array.from({ length: max }, (_, i) => bauStufe(i + 1, max))).size).toBe(3);
    }
  });
  it('nächste Stufe passt zur Regel', () => {
    expect(naechsteBauStufe(1, 10)).toBe(4);
    expect(naechsteBauStufe(4, 10)).toBe(8);
    expect(naechsteBauStufe(10, 10)).toBe(0);
    expect(bauStufe(3, 10)).toBe(1);
    expect(bauStufe(4, 10)).toBe(2);
    expect(bauStufe(8, 10)).toBe(3);
  });
  it('jedes Gebäude mit Stufen hat ein Bild in allen drei Fassungen', () => {
    for (const id of BAU_STUFEN) {
      expect(man.env_grand.animations[id], id).toBeTruthy();
      expect(man.env_pracht.animations[id], id).toBeTruthy();
      expect(man.env_detail.animations[id] ?? man.env_wide.animations[id], id).toBeTruthy();
      expect(man.env_pracht.animations[id].frames.length).toBe(man.env_grand.animations[id].frames.length);
    }
    expect(man.env_pracht.frameW).toBe(64);
    expect(man.env_pracht.frameH).toBe(72);
    expect(man.env_pracht.animations.belltower_ring).toBeTruthy();
    expect(man.env_pracht.animations.greenhouse_bloom).toBeTruthy();
  });
});
