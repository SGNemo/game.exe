import { describe, expect, it } from 'vitest';
import { BOSS_NAME, markWarden, MONSTER_BY_ID, MONSTERS, monstersAt, WARDENS, wardenAt, wardenDue, wardensBeaten } from '../src/data/monsters';
import { ANIMAL_BY_ID, ANIMALS, asleep, BASE_ANIMALS, BIOME_FAVS, rollAnimal } from '../src/data/zoo';
import { SURFACE_BIOMES } from '../src/data/surface';
import { newMonsterLog } from '../src/state';

describe('Monster und Wächter der Kern-Schichten', () => {
  it('jede Kern-Schicht hat eigene Monster, die alten Arten hören vorher auf', () => {
    for (const d of [200, 250, 300, 350, 400, 500, 900]) {
      const ids = monstersAt(d).map(m => m.id);
      expect(ids.length, `${d} m`).toBeGreaterThan(0);
      expect(monstersAt(d).some(m => m.deep), `${d} m`).toBe(true);
    }
    expect(monstersAt(400).map(m => m.id)).not.toContain('kaefer');
    expect(monstersAt(150).some(m => m.deep)).toBe(false);
  });
  it('jeder Wächter gehört zu einer Tiefen-Art, hat einen Namen und ein Tier', () => {
    for (const w of WARDENS) {
      expect(MONSTER_BY_ID[w.type]?.deep).toBe(true);
      expect(BOSS_NAME[w.type]).toBeTruthy();
      expect(ANIMAL_BY_ID[w.animal]?.deep).toBe(true);
    }
    expect(MONSTERS.filter(m => m.deep).length).toBe(WARDENS.length);
  });
  it('Wächter je Tiefe', () => {
    expect(wardenAt(199)).toBeNull();
    expect(wardenAt(200)?.type).toBe('glutkobold');
    expect(wardenAt(320)?.type).toBe('leerling');
    expect(wardenAt(800)?.type).toBe('irrlicht');
  });
  it('sicherer Auftritt einmal je Lauf, nach dem Kernbruch wieder', () => {
    const s = { monster: newMonsterLog(), kern: { count: 2 } } as Parameters<typeof wardenDue>[0];
    expect(wardenDue(s, 260)?.type).toBe('sternwicht');
    markWarden(s, 'sternwicht');
    expect(wardenDue(s, 260)).toBeNull();
    expect(wardenDue(s, 210)?.type).toBe('glutkobold');
    s.kern.count = 3;
    expect(wardenDue(s, 260)?.type).toBe('sternwicht');
    s.monster.wardens = { sternwicht: 2, glutkobold: 1, quatsch: 1 };
    expect(wardensBeaten(s)).toBe(2);
  });
});

describe('Tiere der Kern-Schichten', () => {
  it('zählen nicht für den Spielfortschritt', () => {
    expect(BASE_ANIMALS.length).toBe(ANIMALS.filter(a => a.from < 200 && !a.via && !a.late).length);
    expect(BASE_ANIMALS.some(a => a.deep)).toBe(false);
  });
  it('kommen in ihrer Schicht öfter', () => {
    let seq = 0;
    const r = () => { seq = (seq * 9301 + 49297) % 233280; return seq / 233280; };
    let deep = 0;
    for (let i = 0; i < 2000; i++) if (rollAnimal(260, {}, false, r).deep) deep++;
    expect(deep / 2000).toBeGreaterThan(0.15);
  });
  it('schlafen nachts, Nachteulen tagsüber, die Qualle nie', () => {
    expect(asleep('hase', 0.9)).toBe(true);
    expect(asleep('hase', 0.1)).toBe(false);
    expect(asleep('kauz', 0)).toBe(true);
    expect(asleep('kauz', 0.9)).toBe(false);
    expect(asleep('leerqualle', 0.9)).toBe(false);
    expect(asleep('leerqualle', 0)).toBe(false);
  });
  it('Lieblingstiere je Biom gibt es wirklich', () => {
    for (const b of SURFACE_BIOMES) {
      expect(BIOME_FAVS[b.id]?.length, b.id).toBeGreaterThan(0);
      for (const id of BIOME_FAVS[b.id]) expect(ANIMAL_BY_ID[id], id).toBeTruthy();
    }
  });
});
