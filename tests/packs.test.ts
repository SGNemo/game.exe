import { describe, expect, it } from 'vitest';
import { CARDS, HEROES } from '../src/data/cards';
import { COPY_STEPS, copiesFor, levelFor, levelProgress, MAX_LEVEL } from '../src/data/levels';
import { SETS, setBonuses, setTier } from '../src/data/sets';
import { relicLevel, RELICS, rollRelic } from '../src/data/treasure';
import { deserialize, newState, serialize } from '../src/state';
import { computeStats } from '../src/stats';

describe('Karten-Level über Kopien', () => {
  it('Schwellen 1, 3, 5, 10, 25 …', () => {
    expect(COPY_STEPS.slice(0, 5)).toEqual([1, 3, 5, 10, 25]);
    expect(levelFor(0)).toBe(0);
    expect(levelFor(1)).toBe(1);
    expect(levelFor(2)).toBe(1);
    expect(levelFor(3)).toBe(2);
    expect(levelFor(9)).toBe(3);
    expect(levelFor(10)).toBe(4);
    expect(levelFor(25)).toBe(5);
    expect(levelFor(1e9)).toBe(MAX_LEVEL);
    for (let l = 1; l <= MAX_LEVEL; l++) expect(levelFor(copiesFor(l))).toBe(l);
  });
  it('Fortschritt zum nächsten Level', () => {
    const p = levelProgress(4);
    expect(p.level).toBe(2);
    expect(p.next).toBe(5);
    expect(p.frac).toBeCloseTo(0.5);
    expect(levelProgress(5000).next).toBe(0);
  });
  it('alte Spielstände behalten ihr Karten-Level', () => {
    const s = newState();
    s.cards = { flink: 4, bohr: 1 };
    const raw = JSON.parse(serialize(s));
    delete raw.cardCopies;
    const back = deserialize(JSON.stringify(raw))!;
    expect(back.cardCopies.flink).toBe(10);
    expect(levelFor(back.cardCopies.flink)).toBe(4);
    expect(back.cardCopies.bohr).toBe(1);
  });
});

describe('Sets', () => {
  it('jede Set-Karte existiert und steckt nur in einem Set', () => {
    const seen = new Set<string>();
    for (const st of SETS) for (const id of st.cards) {
      expect(CARDS.some(c => c.id === id), id).toBe(true);
      expect(seen.has(id), id).toBe(false);
      seen.add(id);
    }
  });
  it('Stufe = kleinstes Level, Bonus erst bei voller Reihe', () => {
    const st = SETS.find(x => x.id === 'nagelbrett')!;
    const cards: Record<string, number> = { doppel: 3, teiler: 2 };
    expect(setTier(st, cards)).toBe(0);
    expect(setBonuses(cards).bins).toBe(0);
    cards.magnet = 4;
    expect(setTier(st, cards)).toBe(2);
    expect(setBonuses(cards).bins).toBeCloseTo(0.4);
  });
  it('Set-Bonus wirkt in den Werten', () => {
    const s = newState();
    for (const id of ['doppel', 'teiler', 'magnet']) s.cards[id] = 1;
    const a = computeStats(s).binMult;
    s.cards.magnet = 0;
    const b = computeStats(s).binMult;
    expect(a).toBeGreaterThan(b);
  });
});

describe('Helden', () => {
  it('sind legendäre Karten mit Bonus', () => {
    for (const h of HEROES) {
      const c = CARDS.find(x => x.id === h.id)!;
      expect(c.rarity).toBe('legendary');
      expect(c.kind).toBe('Held');
    }
    const s = newState();
    const base = computeStats(s);
    s.cards.h_koenig = 1;
    s.cards.h_ritter = 1;
    const st = computeStats(s);
    expect(st.oreMult).toBeGreaterThan(base.oreMult);
    expect(st.dmg).toBeGreaterThan(base.dmg);
  });
});

describe('Fundstücke', () => {
  it('haben alle Seltenheiten und steigen über Kopien im Level', () => {
    for (const r of ['common', 'rare', 'epic', 'legendary']) expect(RELICS.some(x => x.rarity === r)).toBe(true);
    expect(relicLevel({ zahn: 3 }, 'zahn')).toBe(2);
    expect(relicLevel({}, 'zahn')).toBe(0);
  });
  it('Würfeln: gewöhnlich häufig, legendär selten', () => {
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n: Record<string, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 5000; i++) n[rollRelic(0, rnd).rarity]++;
    expect(n.common).toBeGreaterThan(n.rare);
    expect(n.rare).toBeGreaterThan(n.epic);
    expect(n.epic).toBeGreaterThan(n.legendary);
    expect(n.legendary).toBeGreaterThan(0);
  });
  it('neue Fundstücke wirken', () => {
    const s = newState();
    const base = computeStats(s);
    s.relics = { sanduhr: 1, wuerfel: 1, herz: 1 };
    const st = computeStats(s);
    expect(st.offlineCapH).toBeGreaterThan(base.offlineCapH);
    expect(st.luck).toBeGreaterThan(base.luck);
    expect(st.oreMult).toBeGreaterThan(base.oreMult);
  });
});
