import { describe, expect, it } from 'vitest';
import { BOONS, BOON_BY_ID, bestBoon, boonDue, boonOpen, boonStats, fixBoons, rollBoons } from '../src/data/boons';

let seed = 1;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('Boni-Wahl', () => {
  it('Takt (Runde 46): ab Ebene 3 jede vierte', () => {
    const due = Array.from({ length: 20 }, (_, i) => i + 1).filter(boonDue);
    expect(due).toEqual([3, 7, 11, 15, 19]);
  });
  it('zieht drei verschiedene, mindestens ein Dauer-Bonus', () => {
    for (let n = 0; n < 200; n++) {
      const ids = rollBoons({}, true, rand);
      expect(ids.length).toBe(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids.some(id => BOON_BY_ID[id].max > 0)).toBe(true);
    }
  });
  it('volle Boni kommen nicht mehr, Pack-Boni erst mit Packs', () => {
    const have = Object.fromEntries(BOONS.filter(b => b.max > 0).map(b => [b.id, b.max]));
    for (let n = 0; n < 50; n++) {
      const ids = rollBoons(have, false, rand);
      for (const id of ids) { expect(BOON_BY_ID[id].max).toBe(0); expect(BOON_BY_ID[id].needPacks).toBeFalsy(); }
      expect(ids.length).toBeGreaterThan(0);
    }
    expect(boonOpen(BOON_BY_ID.klee, {}, false)).toBe(false);
  });
  it('Wirkung ist gedeckelt (alles voll höchstens ~×2 Schaden)', () => {
    const have = Object.fromEntries(BOONS.filter(b => b.max > 0).map(b => [b.id, b.max]));
    const st = boonStats(have);
    expect(st.dmg).toBeLessThan(2.0);
    expect(st.ore).toBeLessThan(1.8);
    expect(st.crit).toBeLessThanOrEqual(0.25);
    expect(boonStats(undefined).dmg).toBe(1);
  });
  it('automatische Wahl nimmt den höchsten Rang', () => {
    expect(bestBoon(['erzregen', 'hacke', 'traum'])).toBe('hacke');
    expect(bestBoon(['glanz', 'riese'])).toBe('riese');
  });
  it('alte und kaputte Stände', () => {
    expect(fixBoons(undefined)).toBeUndefined();
    const f = fixBoons({ have: { hacke: 9, quatsch: 2 }, offers: [['hacke', 'nix'], 'x', [], ['glanz'], ['fuesse'], ['takt']] })!;
    expect(f.have).toEqual({ hacke: 3 });
    expect(f.offers.length).toBe(3);
    expect(f.offers[0]).toEqual(['hacke']);
  });
});

describe('Boni-Sets (Runde 36)', () => {
  it('jedes Set hat 3 echte Dauer-Boni und wirkt nicht aufs Tempo', async () => {
    const { BOON_SETS, BOON_BY_ID, boonStats, NO_BOONS } = await import('../src/data/boons');
    for (const t of BOON_SETS) {
      expect(t.ids.length).toBe(3);
      for (const id of t.ids) expect(BOON_BY_ID[id]?.max).toBeGreaterThan(0);
    }
    const have: Record<string, number> = {};
    for (const t of BOON_SETS) for (const id of t.ids) have[id] = 1;
    const withSets = boonStats(have);
    const s1 = boonStats({ hacke: 1, takt: 1 });
    expect(s1.choices).toBe(NO_BOONS.choices);
    expect(boonStats({ hacke: 1, takt: 1, funken: 1 }).choices).toBe(NO_BOONS.choices + 1);
    expect(boonStats({ hacke: 1, takt: 1, funken: 1 }).dmg).toBeCloseTo(boonStats({ hacke: 1 }).dmg, 6);
    expect(withSets.nowMult).toBe(2);
    expect(withSets.offH).toBeGreaterThan(boonStats({ traum: 1 }).offH);
  });
  it('setCount/setDone zählen nur vorhandene Boni', async () => {
    const { BOON_SETS, setCount, setDone, setsOf } = await import('../src/data/boons');
    const t = BOON_SETS[0];
    expect(setCount(t, {})).toBe(0);
    expect(setCount(t, { [t.ids[0]]: 2 })).toBe(1);
    expect(setDone(t, Object.fromEntries(t.ids.map(id => [id, 1])))).toBe(true);
    expect(setsOf('schatz').length).toBe(2);
  });
});

describe('Haken- und Zonen-Boni (Runde 37)', () => {
  it('automatische Wahl nimmt keinen Bonus mit Haken, wenn es etwas anderes gibt', async () => {
    const { bestBoon, BOONS } = await import('../src/data/boons');
    const haken = BOONS.filter(b => b.haken).map(b => b.id);
    expect(haken.length).toBeGreaterThanOrEqual(3);
    expect(bestBoon([haken[0], 'erzregen', haken[1]])).toBe('erzregen');
    expect(bestBoon([haken[0], haken[1]])).toBeTruthy();
  });
  it('Haken-Boni haben ein Plus und ein Minus', async () => {
    const { BOONS, boonStats } = await import('../src/data/boons');
    for (const b of BOONS.filter(x => x.haken)) {
      const st = boonStats({ [b.id]: 1 });
      const worse = st.dmg < 1 || st.speed < 1 || st.bite > 1 || st.rest > 1;
      const better = st.dmg > 1 || st.speed > 1 || st.gold > 1 || st.offH > 0;
      expect(worse && better).toBe(true);
    }
  });
  it('Zonen-Boni kommen nur in ihrer Zone', async () => {
    const { BOONS, rollBoons } = await import('../src/data/boons');
    const zoneIds = new Set(BOONS.filter(b => b.zone !== undefined).map(b => b.id));
    for (let z = 0; z < 6; z++) expect(BOONS.some(b => b.zone === z)).toBe(true);
    for (let i = 0; i < 300; i++) {
      const ids = rollBoons({}, true, rand, 3, 2);
      for (const id of ids) if (zoneIds.has(id)) expect(BOONS.find(b => b.id === id)!.zone).toBe(2);
      for (const id of rollBoons({}, true, rand, 3, -1)) expect(zoneIds.has(id)).toBe(false);
    }
  });
});

describe('Lauf-Themen (Runde 43)', () => {
  it('jedes Thema hat Plus und Minus und nur echte Boni', async () => {
    const { RUN_THEMES, BOON_BY_ID, boonStats } = await import('../src/data/boons');
    expect(RUN_THEMES.length).toBeGreaterThanOrEqual(5);
    for (const t of RUN_THEMES) {
      for (const id of t.boons) expect(BOON_BY_ID[id], id).toBeTruthy();
      const st = boonStats({}, t.id);
      const worse = st.dmg < 1 || st.speed < 1 || st.bite > 1 || st.rest > 1;
      const better = st.dmg > 1 || st.speed > 1 || st.ore > 1 || st.offH > 0 || st.crit > 0 || st.luck > 0 || st.storm > 0 || st.monster > 1;
      expect(worse && better, t.id).toBe(true);
    }
  });
  it('erst ab dem 1. Kernbruch, einmal je Lauf, nie das letzte Thema', async () => {
    const { themeDue, rollThemes, bestTheme, fixBoons } = await import('../src/data/boons');
    expect(themeDue(0, undefined)).toBe(false);
    expect(themeDue(1, undefined)).toBe(true);
    expect(themeDue(1, { have: {}, offers: [], n: 0, theme: 'erzrausch' })).toBe(false);
    for (let i = 0; i < 100; i++) {
      const ids = rollThemes('erzrausch', rand);
      expect(ids.length).toBe(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids).not.toContain('erzrausch');
      expect(ids).toContain(bestTheme(ids));
    }
    expect(fixBoons({ have: {}, offers: [], n: 0, theme: 'gibtsnicht' })!.theme).toBeUndefined();
    expect(fixBoons({ have: {}, offers: [], n: 0, themeOffer: ['glueckstag', 'x'] })!.themeOffer).toEqual(['glueckstag']);
  });
  it('Boni des Themas kommen öfter', async () => {
    const { rollBoons } = await import('../src/data/boons');
    let a = 0, b = 0;
    for (let i = 0; i < 2000; i++) {
      if (rollBoons({}, true, rand, 3, -1).includes('klee')) a++;
      if (rollBoons({}, true, rand, 3, -1, ['klee']).includes('klee')) b++;
    }
    expect(b).toBeGreaterThan(a * 1.5);
  });
});

describe('Wendepunkte (Runde 46)', () => {
  it('jede Wahl bietet einen Wendepunkt, solange es einen gibt', async () => {
    const { BOONS, BOON_BY_ID, rollBoons } = await import('../src/data/boons');
    const turns = BOONS.filter(b => b.rarity === 'wende');
    expect(turns.length).toBeGreaterThanOrEqual(5);
    for (let n = 0; n < 200; n++) {
      const ids = rollBoons({}, true, rand);
      expect(ids.filter(id => BOON_BY_ID[id].rarity === 'wende').length).toBe(1);
    }
    const all = Object.fromEntries(turns.map(b => [b.id, 1]));
    for (let n = 0; n < 50; n++) expect(rollBoons(all, true, rand).some(id => BOON_BY_ID[id].rarity === 'wende')).toBe(false);
  });
  it('Wirkungen kommen an und sind gedeckelt', async () => {
    const { boonStats, CHAIN_MAX } = await import('../src/data/boons');
    const st = boonStats({ kette: 1, kugelflut: 1, monsterlauf: 1, goldadern: 1, gewitter: 1 }, 'funkenregen');
    expect(st.chain).toBeLessThanOrEqual(CHAIN_MAX);
    expect(st.chain).toBeGreaterThan(0.1);
    expect(st.split).toBe(2);
    expect(st.monster).toBe(3);
    expect(st.loot).toBe(3);
    expect(st.veins).toBe(3);
    expect(st.storm).toBe(5);
    expect(boonStats(undefined).split).toBe(1);
  });
  it('„hat gebracht“: Schätzung aus dem Stand beim Nehmen und Zähler', async () => {
    const { boonGains, fixBoons } = await import('../src/data/boons');
    const b = fixBoons({ have: { glanz: 1, hacke: 2, kette: 1 }, offers: [], n: 0, mark: { glanz: [100, 10], hacke: [100, 10], kette: [0, 0], quatsch: [1, 1] }, cnt: { chain: 42, 'now:erzregen': 500 } })!;
    expect(b.mark?.quatsch).toBeUndefined();
    const g1 = boonGains('glanz', b, 1220, 500);
    expect(g1[0].kind).toBe('ore');
    expect(g1[0].v).toBeCloseTo(1120 * (1 - 1 / 1.12), 3);
    const g2 = boonGains('hacke', b, 1220, 510);
    expect(g2.find(x => x.kind === 'blocks')!.v).toBe(Math.round(500 * (1 - 1 / (1.12 * 1.12))));
    expect(boonGains('kette', b, 0, 0).find(x => x.kind === 'count')!.v).toBe(42);
    expect(boonGains('erzregen', b, 0, 0)[0]).toEqual({ kind: 'ore', v: 500 });
    expect(boonGains('glanz', undefined, 0, 0)).toEqual([]);
  });
});
