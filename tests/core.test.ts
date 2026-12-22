import { describe, expect, it } from 'vitest';
import { fmt } from '../src/format';
import { computeOffline, deserialize, newState, serialize } from '../src/state';
import { bulkCost, UPGRADES, upgradeCost } from '../src/data/upgrades';
import { CARDS, packCost, rollCard } from '../src/data/cards';
import { computeStats, ORE_EXP } from '../src/stats';
import { BUILDINGS, NO_SLOT, SLOTS, VILLAGE_UPGRADES } from '../src/data/village';
import { Field, hpAt, ORE_VALUE, valueAt, VEIN_RICH } from '../src/world/field';

describe('Zahlen-Format', () => {
  it('kürzt große Zahlen', () => {
    expect(fmt(5)).toBe('5');
    expect(fmt(999)).toBe('999');
    expect(fmt(1234)).toBe('1,23K');
    expect(fmt(2_500_000)).toBe('2,5Mio');
    expect(fmt(1e60)).toBe('1 Sternen'); // jenseits der Kürzel: Münzstufen-Namen statt e-Schreibweise
    expect(fmt(1e300)).not.toMatch(/\de\d/); // Runde 48: Stufen gestapelt statt e-Schreibweise
  });
});

describe('Spielstand', () => {
  it('übersteht Speichern und Laden', () => {
    const s = newState();
    s.ore = 123.5;
    s.upgrades.more = 3;
    s.store = { n: 4, value: 10 };
    const back = deserialize(serialize(s))!;
    expect(back.ore).toBe(123.5);
    expect(back.upgrades.more).toBe(3);
    expect(back.store.n).toBe(4);
  });
  it('ergänzt fehlende Felder alter Spielstände', () => {
    const back = deserialize(JSON.stringify({ ore: 5, cube: { index: 1 } }))!;
    expect(back.field).toBeNull();
    expect(back.relics).toEqual({});
    expect(back.store).toEqual({ n: 0, value: 0 });
  });
  it('lehnt Unsinn ab', () => {
    expect(deserialize('kein json')).toBeNull();
  });
  it('rechnet Offline-Fortschritt mit Deckel', () => {
    const s = newState();
    s.oreRate = 10;
    s.lastSave = 0;
    const r = computeOffline(s, 10 * 3600 * 1000, 4, 0.5);
    expect(r.seconds).toBe(4 * 3600);
    expect(r.ore).toBe(10 * 4 * 3600 * 0.5);
    expect(r.giftPacks).toBe(3);
  });
});

describe('Upgrades und Karten', () => {
  it('Kosten steigen und Max-Stufen greifen', () => {
    for (const u of UPGRADES) expect(upgradeCost(u, 1)).toBeGreaterThan(upgradeCost(u, 0));
    const bite = UPGRADES.find(u => u.id === 'bite')!;
    expect(bulkCost(bite, bite.max!, 1e300, 10).n).toBe(0);
  });
  it('mindestens 20 Upgrades und eindeutige IDs', () => {
    expect(UPGRADES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(UPGRADES.map(u => u.id)).size).toBe(UPGRADES.length);
    expect(new Set(CARDS.map(c => c.id)).size).toBe(CARDS.length);
  });
  it('Pack-Kosten wachsen', () => {
    expect(packCost(10, 1)).toBeGreaterThan(packCost(0, 1));
  });
  it('Karten ziehen liefert gültige Karten', () => {
    for (let i = 0; i < 200; i++) expect(CARDS).toContain(rollCard(0.5));
  });
  it('Werte sind endlich', () => {
    const s = newState();
    for (const u of UPGRADES) s.upgrades[u.id] = u.max ?? 50;
    for (const c of CARDS) s.cards[c.id] = 5;
    const st = computeStats(s);
    for (const [k, v] of Object.entries(st)) {
      if (typeof v === 'object') for (const [k2, v2] of Object.entries(v)) { if (typeof v2 !== 'boolean') expect(Number.isFinite(v2), `${k}.${k2}`).toBe(true); }
      else expect(Number.isFinite(v), k).toBe(true);
    }
  });
});

describe('Dorf', () => {
  it('neue Gebäude haben eine Höchststufe und stehen im Reiter Dorf', () => {
    for (const u of VILLAGE_UPGRADES) {
      expect(u.max, u.id).toBeDefined();
      expect(u.group).toBe('Dorf');
      expect(UPGRADES).toContain(u);
    }
  });
  it('jedes Gebäude hat einen Bauplatz', () => {
    for (const b of BUILDINGS) if (!NO_SLOT.has(b)) expect(SLOTS, b).toContain(b);
    expect(SLOTS.filter(x => x === 'house').length).toBeGreaterThanOrEqual(UPGRADES.find(u => u.id === 'house')!.max!);
  });
  it('Gebäude wirken auf die Werte', () => {
    const s = newState();
    const a = computeStats(s);
    s.upgrades = { house: 4, houselvl: 1, storehouse: 2, library: 2, windmill: 2, bakery: 1, belltower: 1, bank: 1, cardshop: 1, observatory: 1 };
    const b = computeStats(s);
    expect(b.beds).toBe(4 * 4);
    expect(b.storeCap).toBe(a.storeCap * 2);
    expect(b.treasureChance).toBeCloseTo(a.treasureChance * 1.5);
    expect(b.oreMult).toBeCloseTo(a.oreMult * Math.pow(1.08, ORE_EXP)); // Erz-Dämpfer
    expect(b.offlineCapH).toBe(a.offlineCapH + 2);
    expect(b.village.rushEvery).toBeGreaterThan(0);
    expect(b.village.packEveryMin).toBe(30);
    expect(a.village.rushEvery).toBe(0);
  });
  it('Dorf-Zeitgeber überstehen Speichern und Laden', () => {
    const s = newState();
    s.village.pack = 321;
    expect(deserialize(serialize(s))!.village.pack).toBe(321);
    const old = JSON.parse(serialize(newState()));
    delete old.village;
    expect(deserialize(JSON.stringify(old))!.village).toEqual({});
  });
});

describe('Feld', () => {
  it('tiefer ist härter', () => {
    expect(hpAt(20)).toBeGreaterThan(hpAt(0));
    expect(hpAt(20) / hpAt(0)).toBeGreaterThan(valueAt(20) / valueAt(0));
  });
  it('legt Blöcke frei, wenn Nachbarn wegfallen', () => {
    const f = new Field(5, 5, 0, 0);
    const mid = 2 * 5 + 2;
    expect(f.exposed[mid]).toBe(false);
    f.kill(1 * 5 + 2);
    expect(f.exposed[mid]).toBe(true);
    expect(f.alive).toBe(24);
  });
  it('oben nur durch den Schacht in der Mitte erreichbar', () => {
    const f = new Field(6, 4, 0, 0);
    expect([0, 1, 2, 3, 4, 5].map(x => f.exposed[x])).toEqual([false, true, true, true, true, true]);
    const g = new Field(12, 4, 0, 0);
    expect(g.exposed.slice(0, 12).filter(Boolean).length).toBe(5);
  });
  it('wächst, ohne Fortschritt zu verlieren', () => {
    const f = new Field(4, 3, 0, 0);
    f.kill(0);
    f.resize(8, 5, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0, veins: 0, oreTiers: 1 });
    expect(f.cols).toBe(8);
    expect(f.rows).toBe(5);
    expect(f.isAlive(2)).toBe(false); // alter Block 0 sitzt jetzt 2 Spalten weiter rechts
    expect(f.alive).toBe(8 * 5 - 1);
  });
  it('speichert und lädt', () => {
    const f = new Field(6, 4, 2, 48);
    f.kill(3);
    const g = new Field(6, 4, 2, 48, undefined, f.toSave());
    expect(g.isAlive(3)).toBe(false);
    expect(g.depth(0)).toBe(48);
  });
  it('Giga-Block: 2x2 mit gemeinsamen HP, bricht als Ganzes', () => {
    const f = new Field(20, 20, 0, 0, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0.5, veins: 2, oreTiers: 4 });
    const part = f.link.findIndex((a, i) => a >= 0 && a !== i);
    expect(part).toBeGreaterThanOrEqual(0);
    const a = f.anchor(part);
    expect(f.cellsOf(a)).toHaveLength(4);
    expect(f.value(a)).toBeGreaterThan(valueAt(f.depth(a)) * 3);
    const before = f.alive;
    expect(f.damage(part, f.maxHp[a] / 2)).toBe(false);
    expect(f.hp[a]).toBeCloseTo(f.maxHp[a] / 2);
    expect(f.damage(part, f.maxHp[a])).toBe(true);
    f.kill(a);
    expect(f.alive).toBe(before - 4);
    const g = new Field(20, 20, 0, 0, undefined, f.toSave());
    expect(g.link).toEqual(f.link);
    expect(g.density).toEqual(f.density);
  });
  it('Erz-Adern: gemischte Erze, dick gibt mehr, dünn weniger', () => {
    const f = new Field(30, 30, 0, 0, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0, veins: 4, oreTiers: 2 });
    const rich = f.density.findIndex(d => d === 2), poor = f.density.findIndex(d => d === 0);
    expect(rich).toBeGreaterThanOrEqual(0);
    expect(poor).toBeGreaterThanOrEqual(0);
    expect(f.value(rich) / valueAt(f.depth(rich))).toBeCloseTo(ORE_VALUE[f.vein[rich]] * 3 * VEIN_RICH);
    expect(f.value(poor) / valueAt(f.depth(poor))).toBeCloseTo(ORE_VALUE[f.vein[poor]] * 0.5 * VEIN_RICH);
    expect(new Set(f.vein.filter(Boolean)).size).toBe(2); // Kohle und Kupfer
    const plain = f.vein.findIndex(v => v === '');
    expect(f.value(plain)).toBe(valueAt(f.depth(plain)));
  });
});

import { rollPackKind, rollPackCards, PACK_KINDS } from '../src/data/packs';

describe('Pack-Sorten', () => {
  it('würfelt meistens normale Packs, selten besondere', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n: Record<string, number> = { normal: 0, moon: 0, gold: 0, holo: 0 };
    for (let i = 0; i < 20000; i++) n[rollPackKind(0, rnd)]++;
    expect(n.normal).toBeGreaterThan(n.moon);
    expect(n.moon).toBeGreaterThan(n.gold);
    expect(n.gold).toBeGreaterThan(n.holo);
    expect(n.holo).toBeGreaterThan(0);
  });
  it('Holo-Pack hat mehr Karten und mindestens eine epische', () => {
    for (let i = 0; i < 50; i++) {
      const cards = rollPackCards('holo', 3, 0);
      expect(cards.length).toBe(3 + PACK_KINDS.holo.extraCards);
      expect(cards.some(c => c.def.rarity === 'epic' || c.def.rarity === 'legendary' || c.def.rarity === 'mythic')).toBe(true);
    }
  });
});

describe('Neue Krümel-Arten', () => {
  const kinds = ['geist', 'frost', 'trommler', 'glueck', 'wirbel', 'sucher'];
  it('haben Karte, Upgrade und zählen im Schwarm', () => {
    const s = newState();
    const base = computeStats(s);
    for (const k of kinds) {
      expect(CARDS.some(c => c.id === k)).toBe(true);
      expect(UPGRADES.some(u => u.needCard === k)).toBe(true);
      s.cards[k] = 1;
    }
    const st = computeStats(s);
    for (const k of kinds) expect((st as unknown as Record<string, number>)[k]).toBe(1);
    expect(st.dps).toBeGreaterThan(base.dps);
  });
  it('Worker-Upgrades wirken und haben Max-Stufen', () => {
    const s = newState();
    for (const id of ['brotzeit', 'eifer', 'wut', 'glueckspilz', 'veteran', 'schaufel', 'fackelhell', 'taschen', 'gluecksspiel', 'wirbelzeit', 'eiskalt', 'spuernase', 'trommelwirbel', 'spuk']) {
      const u = UPGRADES.find(x => x.id === id)!;
      expect(u.max).toBeGreaterThan(0);
    }
    const a = computeStats(s);
    s.upgrades.brotzeit = 2; s.upgrades.eifer = 1; s.upgrades.wut = 1; s.upgrades.eiskalt = 3;
    const b = computeStats(s);
    expect(b.energyMult).toBeGreaterThan(a.energyMult);
    expect(a.eiferEvery).toBe(0);
    expect(b.eiferEvery).toBeGreaterThan(0);
    expect(b.rageMult).toBeGreaterThan(1);
    expect(b.frostMult).toBeGreaterThan(a.frostMult);
  });
});
