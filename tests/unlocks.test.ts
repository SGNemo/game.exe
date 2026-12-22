import { describe, expect, it } from 'vitest';
import { doKernbruch, KERN_DEPTH, kernDepth, startRun } from '../src/data/progress';
import { buyCheapestIn, isVisible, UPGRADE_BY_ID, UPGRADES, upgradeCost } from '../src/data/upgrades';
import { AUTOMATIONS, automationOn, automationsOwned, checkUnlocks, groupUnlocked, isUnlocked, MEMORY_COST, nextAutomation, tailwind, TAILWIND_MAX, UNLOCKS } from '../src/data/unlocks';
import { deserialize, newState, serialize } from '../src/state';
import { computeStats } from '../src/stats';

describe('Freischalten Stück für Stück', () => {
  it('am Anfang ist nur das Nötigste da', () => {
    const s = newState();
    expect(checkUnlocks(s)).toEqual([]);
    for (const u of UNLOCKS) expect(isUnlocked(s, u.id)).toBe(false);
    // Packs und Nagelbrett-Ausbau sind am Anfang versteckt (Runde 5: kein Willkommens-Pack)
    s.totals.ore = 1e6;
    expect(isVisible(s, UPGRADE_BY_ID.bins)).toBe(false);
    expect(isVisible(s, UPGRADE_BY_ID.packcost)).toBe(false);
    expect(isVisible(s, UPGRADE_BY_ID.teeth)).toBe(true);
    expect(s.packs).toBe(0);
  });
  it('schaltet nacheinander frei und bleibt über den Kernbruch', () => {
    const s = newState();
    s.totals.balls = 150;
    expect(checkUnlocks(s).map(u => u.id)).toContain('brett');
    s.totals.maxDepth = 20;
    expect(checkUnlocks(s).map(u => u.id)).toContain('packs');
    expect(checkUnlocks(s)).toEqual([]); // nur einmal melden
    s.run.maxDepth = KERN_DEPTH;
    doKernbruch(s);
    expect(isUnlocked(s, 'packs')).toBe(true);
    expect(isUnlocked(s, 'brett')).toBe(true);
  });
  it('alte Spielstände schalten still frei, was schon erreicht ist', () => {
    const s = newState();
    s.totals.layers = 5; s.totals.balls = 500; s.totals.ore = 1e5; s.packsOpened = 4; s.upgrades.more = 8; s.xp.lvl = 6;
    const raw = JSON.parse(serialize(s));
    delete raw.unlocked;
    const back = deserialize(JSON.stringify(raw))!;
    expect(isUnlocked(back, 'packs')).toBe(true);
    expect(isUnlocked(back, 'brett')).toBe(true);
    expect(isUnlocked(back, 'dorf')).toBe(true);
  });
});

describe('Reset ohne Frust', () => {
  it('jeder Kernbruch bringt eine neue Automatik (Runde 45)', () => {
    const s = newState();
    expect(automationsOwned(s)).toEqual([]);
    expect(nextAutomation(s)?.id).toBe(AUTOMATIONS[0].id);
    for (let n = 1; n <= 6; n++) {
      s.run.maxDepth = kernDepth(s);
      doKernbruch(s);
      expect(automationsOwned(s).length).toBe(n);
    }
    expect(automationOn(s, 'a_dorf')).toBe(true);
    s.autoOff.a_dorf = 1;
    expect(automationOn(s, 'a_dorf')).toBe(false);
    expect(automationOn(s, AUTOMATIONS[7].id)).toBe(false);
  });
  it('welche Automatik kommt, wählt man vorher; alte Spielstände behalten ihre', () => {
    const s = newState();
    s.kern.count = 2; // alter Stand ohne Liste
    expect(automationsOwned(s).map(a => a.id).sort()).toEqual(['a_dorf', 'a_kruemel']);
    s.kern.autoWish = 'a_wache';
    expect(nextAutomation(s)?.id).toBe('a_wache');
    s.run.maxDepth = kernDepth(s);
    doKernbruch(s);
    expect(automationsOwned(s).map(a => a.id).sort()).toEqual(['a_dorf', 'a_kruemel', 'a_wache']);
    expect(nextAutomation(s)?.id).toBe('a_brett');
    s.run.maxDepth = kernDepth(s);
    doKernbruch(s);
    expect(automationsOwned(s).map(a => a.id).sort()).toEqual(['a_brett', 'a_dorf', 'a_kruemel', 'a_wache']);
  });
  it('Automatik kauft nur in ihren Gruppen', () => {
    const s = newState();
    s.unlocked = { dorf: 1 };
    s.ore = 1e4; s.totals.ore = 1e4;
    const id = buyCheapestIn(s, ['Dorf'])!;
    expect(UPGRADE_BY_ID[id].group).toBe('Dorf');
  });
  it('Erinnerung: Stufen aus früheren Läufen kosten weniger (Runde 43: die Hälfte)', () => {
    const s = newState();
    s.upgrades = { teeth: 4 };
    s.run.maxDepth = KERN_DEPTH;
    doKernbruch(s);
    expect(s.upgrades.teeth || 0).toBe(0);
    expect(s.kern.mem.teeth).toBe(4);
    const t = UPGRADE_BY_ID.teeth;
    expect(upgradeCost(t, 2, 1, 4)).toBe(Math.ceil(upgradeCost(t, 2) * MEMORY_COST));
    expect(upgradeCost(t, 4, 1, 4)).toBe(upgradeCost(t, 4));
  });
  it('Rückenwind: stark am Laufstart, weg ab einem Drittel der Rekordtiefe (Runde 43)', () => {
    const s = newState();
    expect(tailwind(s)).toBe(1);
    s.run.maxDepth = 159;
    doKernbruch(s);
    expect(tailwind(s)).toBe(TAILWIND_MAX);
    const base = computeStats(s).dmg;
    s.run.maxDepth = 26.5;
    expect(tailwind(s)).toBeCloseTo(1 + (TAILWIND_MAX - 1) / 2);
    s.run.maxDepth = 53;
    expect(tailwind(s)).toBe(1);
    expect(computeStats(s).dmg).toBeCloseTo(base / TAILWIND_MAX);
  });
});

describe('Ranführen (Runde 5)', () => {
  it('Start ohne Krümel, ohne Haus, ohne Pack, nur Erz für genau einen Krümel', () => {
    const s = newState();
    const st = computeStats(s);
    expect(st.krumel).toBe(0);
    expect(s.upgrades.house || 0).toBe(0);
    expect(s.packs).toBe(0);
    const more = UPGRADE_BY_ID.more;
    expect(s.ore).toBeGreaterThanOrEqual(more.baseCost);
    expect(s.ore).toBeLessThan(more.baseCost + more.baseCost * more.growth);
    expect(st.shinyChance).toBe(0);
    expect(st.treasureChance).toBe(0);
  });
  it('keine Klick-Upgrades mehr, eine Markierung geht immer', () => {
    expect(UPGRADES.some(u => (u.group as string) === 'Klicken')).toBe(false);
    expect(computeStats(newState()).build.marks).toBeGreaterThanOrEqual(1);
  });
  it('am Anfang ist nichts freigeschaltet, Funktionen kommen in Reihenfolge', () => {
    const s = newState();
    expect(checkUnlocks(s)).toEqual([]);
    for (const g of ['Dorf', 'Nagelbrett', 'Packs', 'Feld', 'Bauen', 'Monster', 'Powerups']) expect(groupUnlocked(s, g)).toBe(false);
    s.monster.seen = 1;
    const ids = checkUnlocks(s).map(u => u.id);
    expect(ids).toContain('packs');
    expect(ids).toContain('monster');
  });
  it('nach einem Kernbruch startet der Lauf trotzdem mit Erz für einen Krümel', () => {
    const s = newState();
    s.ore = 0;
    startRun(s);
    expect(s.ore).toBeGreaterThanOrEqual(UPGRADE_BY_ID.more.baseCost);
  });
});

describe('Runde 17: Takt der Freischaltungen', () => {
  it('Ankündigungen spiegeln die echten Regeln', async () => {
    const { ZOO_DEPTH } = await import('../src/data/zoo');
    const { DEEP_KINDS } = await import('../src/data/cards');
    const { BLOCK_KINDS: BLOCKS } = await import('../src/data/blocks');
    const U = await import('../src/data/unlocks');
    expect(U.ZOO_AT).toBe(ZOO_DEPTH);
    expect(U.TIEFKRUEMEL_DEPTH).toBe(DEEP_KINDS.kristall);
    // Tresor-Blöcke brauchen Schlüssel vom Glücksautomaten: erst ab dessen Freischaltung im Feld
    expect((BLOCKS as Record<string, { minDepth: number }>).tresor.minDepth).toBeGreaterThanOrEqual(U.GAMBLE_DEPTH);
  });
  it('Glücksrad- und Wunschbrunnen-Ankündigung kommen genau mit dem Bauplan', async () => {
    const { buildUnlocked } = await import('../src/data/village');
    const s = newState();
    s.unlocked = { dorf: 1, packs: 1 };
    s.totals.maxDepth = 145; s.run.maxDepth = 145;
    s.upgrades.tavern = 3; s.upgrades.well = 4;
    // Runde 51: im ersten Lauf noch nicht, Glücksrad im zweiten, Wunschbrunnen im dritten
    expect(buildUnlocked('gluecksrad', s)).toBe(false);
    expect(checkUnlocks({ ...s, unlocked: { ...s.unlocked } }).map(u => u.id)).not.toContain('gluecksrad');
    s.kern.count = 1;
    expect(buildUnlocked('gluecksrad', s)).toBe(true);
    expect(buildUnlocked('wishwell', s)).toBe(false);
    s.kern.count = 2;
    expect(buildUnlocked('wishwell', s)).toBe(true);
    const ids = checkUnlocks(s).map(u => u.id);
    expect(ids).toContain('gluecksrad');
    expect(ids).toContain('wunsch');
  });
  it('Tiefen-Ziele kommen in steigender Reihenfolge', async () => {
    const U = await import('../src/data/unlocks');
    const order = [U.SCHAETZE_DEPTH, U.ALBUM_DEPTH, U.SHINY_DEPTH, U.DAILY_DEPTH, U.GAMBLE_DEPTH, U.EXPEDITION_DEPTH, U.TIEFKRUEMEL_DEPTH, U.ERFOLGE_DEPTH, U.RUBBEL_DEPTH, U.ZOO_AT, U.KERNBLICK_DEPTH];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('Runde 51: Neues besser verteilt', () => {
  it('kommt erst im richtigen Lauf und ab der Tiefe, danach immer', async () => {
    const { SPAETER, spaeterReif, spaeterText } = await import('../src/data/spaeter');
    for (const id of Object.keys(SPAETER) as (keyof typeof SPAETER)[]) {
      const d = SPAETER[id], s = newState();
      s.kern.count = d.kern - 1; s.run.maxDepth = 500;
      expect(spaeterReif(s, id), id).toBe(false);
      s.kern.count = d.kern; s.run.maxDepth = d.tief - 1;
      expect(spaeterReif(s, id), id).toBe(false);
      s.run.maxDepth = d.tief;
      expect(spaeterReif(s, id), id).toBe(true);
      s.kern.count = d.kern + 1; s.run.maxDepth = 0;
      expect(spaeterReif(s, id), id).toBe(true);
      expect(spaeterText(id)).toContain(`Lauf ${d.kern + 1}`);
      // vor dem Kernbruch dieses Laufs erreichbar
      s.kern.count = d.kern; s.kern.best = KERN_DEPTH + (d.kern - 1) * 20 + (d.kern > 1 ? 15 : 0);
      expect(d.tief).toBeLessThan(kernDepth(s));
    }
  });
  it('alte Spielstände verlieren nichts, auch mitten im ersten Lauf und nach dem Laden', async () => {
    const { buildUnlocked } = await import('../src/data/village');
    const { cosmosOpen } = await import('../src/data/cosmos');
    const { meisterOn } = await import('../src/data/endgame');
    const { denkmalOn } = await import('../src/data/denkmal');
    const s = newState();
    s.totals.maxDepth = 70; s.run.maxDepth = 70; s.upgrades.tavern = 3; s.upgrades.well = 4;
    s.unlocked = Object.fromEntries(['dorf', 'packs', 'sterne', 'portal', 'gluecksrad', 'wunsch', 'vitrine', 'doppelt', 'meister', 'denkmal'].map(id => [id, 1]));
    const back = deserialize(serialize(s))!;
    for (const id of Object.keys(s.unlocked)) expect(isUnlocked(back, id), id).toBe(true);
    expect(buildUnlocked('gluecksrad', back)).toBe(true);
    expect(buildUnlocked('wishwell', back)).toBe(true);
    expect(cosmosOpen(back)).toBe(true);
    expect(meisterOn(back)).toBe(true);
    expect(denkmalOn(back)).toBe(true);
  });
});
