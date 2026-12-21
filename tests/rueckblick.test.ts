import { describe, expect, it } from 'vitest';
import { deserialize, newState, serialize } from '../src/state';
import { krumelName } from '../src/data/names';
import { addFame, fameCount, fameList, fameName } from '../src/data/fame';
import { finishRun, HIST_MAX, MAX_MOMENTS, noteMoment, runHero } from '../src/data/recap';
import { doKernbruch, kernDepth, kernGain } from '../src/data/progress';
import {
  AUTO_MAX, AUTOMATIONS, autoDiscount, autoEvery, autoKernMult, autoLevel, autoPackBonus, autoUpCost, buyAutoLevel, UNLOCK_BY_ID,
} from '../src/data/unlocks';

describe('Runde 8: Krümel-Namen', () => {
  it('sind fest je Spielstand, Art und Platz und klingen nach Krümel', () => {
    expect(krumelName(42, 'normal', 0)).toBe(krumelName(42, 'normal', 0));
    const names = new Set<string>();
    for (let i = 0; i < 40; i++) names.add(krumelName(42, 'normal', i));
    expect(names.size).toBeGreaterThan(30);
    for (const n of names) expect(n).toMatch(/^[A-ZÄÖÜ][a-zäöüß]+( \d+)?$/);
  });
  it('bleiben beim Speichern und Laden gleich', () => {
    const s = newState();
    const back = deserialize(serialize(s))!;
    expect(back.nameSeed).toBe(s.nameSeed);
    const old = JSON.parse(serialize(s));
    delete old.nameSeed;
    expect(deserialize(JSON.stringify(old))!.nameSeed).toBeGreaterThanOrEqual(0);
  });
});

describe('Runde 8: Ruhmeshalle', () => {
  it('nimmt Krümel auf, zählt Gründe und gibt Beinamen', () => {
    const s = newState();
    expect(addFame(s, 'jaeger', 2, 'boss', 12)).toBe(true);
    expect(addFame(s, 'jaeger', 2, 'boss', 14)).toBe(false);
    expect(addFame(s, 'normal', 0, 'erster')).toBe(true);
    expect(fameCount(s)).toBe(2);
    const top = fameList(s)[0];
    expect(top.kind).toBe('jaeger');
    expect(top.why.boss).toBe(2);
    expect(fameName(s, top)).toContain('der Tapfere');
    expect(UNLOCK_BY_ID.ruhm.when(s)).toBe(true);
    const back = deserialize(serialize(s))!;
    expect(fameCount(back)).toBe(2);
  });
});

describe('Runde 8: Kernbruch-Rückblick', () => {
  it('merkt sich die besten Momente (höchstens 6) und zählt gleiche hoch', () => {
    const s = newState();
    for (let i = 0; i < 10; i++) noteMoment(s, 'pack', 'Karte ' + i, i);
    noteMoment(s, 'jackpot', 'Jackpot 777!', 50);
    noteMoment(s, 'jackpot', 'Jackpot 777!', 50);
    expect(s.run.moments!.length).toBe(MAX_MOMENTS);
    expect(s.run.moments![0].text).toBe('Jackpot 777! ×2');
  });

  it('baut beim Kernbruch einen Rückblick mit Held, Rekorden und Chronik', () => {
    const s = newState();
    s.crew = { normal: [10, 500], jaeger: [40] };
    s.run.crew0 = { normal: [10, 100], jaeger: [0] };
    s.run.maxDepth = kernDepth(s) + 5;
    s.run.sec = 3600; s.run.ore = 1e9; s.totals.blocks = 500;
    expect(runHero(s)).toEqual({ kind: 'normal', slot: 1, xp: 400 });
    const got = doKernbruch(s, { deep: { kind: 'jaeger', slot: 0 } });
    expect(got).toBeGreaterThan(0);
    const r = s.kern.hist!.at(-1)!;
    expect(r.n).toBe(1);
    expect(r.depth).toBe(kernDepth({ ...s, kern: { ...s.kern, count: 0 } } as any) + 5);
    expect(r.blocks).toBe(500);
    expect(r.auto).toBeUndefined(); // Runde 43: erst der zweite Kernbruch schenkt eine Automatik
    expect(r.records).toEqual([]); // erster Lauf: noch nichts zu schlagen
    expect(s.fame['normal#1'].why.held).toBe(1);
    expect(s.fame['jaeger#0'].why.kernbrecher).toBe(1);
    // neuer Lauf hat einen frischen Schnappschuss
    expect(s.run.t0!.blocks).toBe(500);
    // zweiter, schnellerer und tieferer Lauf: Rekorde
    s.run.maxDepth = kernDepth(s) + 20; s.run.sec = 1800; s.run.ore = 1e6; s.totals.blocks = 600;
    doKernbruch(s);
    const r2 = s.kern.hist!.at(-1)!;
    expect(r2.records).toContain('depth');
    expect(r2.records).toContain('fastest');
    expect(r2.records).not.toContain('ore');
  });

  it('hält die Chronik klein', () => {
    const s = newState();
    for (let i = 0; i < HIST_MAX + 5; i++) finishRun(s, 1);
    expect(s.kern.hist!.length).toBe(HIST_MAX);
  });

  it('alte Spielstände bekommen einen Start-Schnappschuss', () => {
    const s = newState();
    const old = JSON.parse(serialize(s));
    delete old.run.t0;
    const back = deserialize(JSON.stringify(old))!;
    expect(back.run.t0).toBeTruthy();
  });
});

describe('Runde 8: Automatik-Stufen', () => {
  it('starten auf Stufe 1, sind gedeckelt und kosten Kernsplitter', () => {
    const s = newState();
    expect(autoLevel(s, 'a_dorf')).toBe(0);
    expect(autoUpCost(s, 'a_dorf')).toBe(Infinity);
    s.kern.count = AUTOMATIONS.length;
    s.kern.shards = 1000;
    expect(autoLevel(s, 'a_dorf')).toBe(1);
    let spent = 0;
    while (isFinite(autoUpCost(s, 'a_dorf'))) { spent += autoUpCost(s, 'a_dorf'); expect(buyAutoLevel(s, 'a_dorf')).toBe(true); }
    expect(autoLevel(s, 'a_dorf')).toBe(AUTO_MAX);
    expect(buyAutoLevel(s, 'a_dorf')).toBe(false);
    expect(s.kern.shards).toBe(1000 - spent);
    expect(autoEvery(s, 'a_dorf')).toBeCloseTo(0.5);
  });

  it('Boni bleiben klein: Rabatt höchstens 12 %, Kern-Gärtner höchstens +12 %, Pack-Bote höchstens +4 Packs', () => {
    const s = newState();
    s.kern.count = AUTOMATIONS.length * 2;
    for (const a of AUTOMATIONS) s.autoLvl[a.id] = 99;
    expect(autoDiscount(s, 'Dorf')).toBeCloseTo(0.88);
    expect(autoDiscount(s, 'Gibt es nicht')).toBe(1);
    expect(autoKernMult(s)).toBeCloseTo(1.12);
    expect(autoPackBonus(s)).toBe(4);
  });

  it('Kern-Gärtner-Stufen geben mehr Kernsplitter', () => {
    const s = newState();
    s.kern.count = AUTOMATIONS.length;
    s.run.maxDepth = kernDepth(s) + 60;
    const a = kernGain(s);
    s.autoLvl.a_kern = 4;
    expect(kernGain(s)).toBeGreaterThanOrEqual(a);
  });
});
