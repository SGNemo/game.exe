import { describe, expect, it } from 'vitest';
import {
  CHAL_GEMS, CHAL_SHARDS, CHAL_TIERS, CHAL_TOTAL_GEMS, CHAL_TOTAL_SHARDS, CHALLENGES, checkChallenge, giveUpChallenge, pickChallenge,
} from '../src/data/challenges';
import { owns, buyLook } from '../src/data/cosmetics';
import { CRATE_GEMS, CRATE_MAX, CRATE_NEED, crateGifts, fillCrate, openCrate, readDaily, refreshDaily } from '../src/data/daily';
import { doKernbruch, kernDepth } from '../src/data/progress';
import { automationOn, checkUnlocks, groupUnlocked, isUnlocked } from '../src/data/unlocks';
import { hardMax, UPGRADE_BY_ID } from '../src/data/upgrades';
import { deserialize, newState, serialize } from '../src/state';
import { computeStats } from '../src/stats';

function afterKern() {
  const s = newState();
  s.run.maxDepth = kernDepth(s);
  doKernbruch(s);
  checkUnlocks(s);
  return s;
}

describe('Lauf-Herausforderungen', () => {
  it('erst nach dem ersten Kernbruch, Tagesaufgaben ab dem Mid Game', () => {
    const s = newState();
    checkUnlocks(s);
    expect(isUnlocked(s, 'chal')).toBe(false);
    expect(isUnlocked(s, 'daily')).toBe(false);
    s.totals.maxDepth = 38;
    checkUnlocks(s);
    expect(isUnlocked(s, 'daily')).toBe(true);
    expect(isUnlocked(s, 'chal')).toBe(false);
    expect(isUnlocked(afterKern(), 'chal')).toBe(true);
  });

  it('frischer Lauf: sofort starten, später nur für den nächsten Lauf', () => {
    const s = afterKern();
    expect(pickChallenge(s, 'stein')).toBe('now');
    expect(s.chal.cur).toBe('stein');
    giveUpChallenge(s);
    s.run.maxDepth = 20;
    expect(pickChallenge(s, 'mager')).toBe('next');
    expect(s.chal.cur).toBe('');
    s.run.maxDepth = kernDepth(s);
    doKernbruch(s);
    expect(s.chal.cur).toBe('mager');
    expect(s.chal.next).toBe('');
  });

  it('Regeln machen es schwerer', () => {
    const s = afterKern();
    s.upgrades.more = 20;
    const base = computeStats(s);
    pickChallenge(s, 'trupp');
    expect(computeStats(s).krumel).toBe(3);
    expect(hardMax(s, UPGRADE_BY_ID.more)).toBe(3);
    giveUpChallenge(s);
    s.chal.cur = 'stein';
    expect(computeStats(s).dmg).toBeLessThan(base.dmg / 20);
    s.chal.cur = 'mager';
    expect(computeStats(s).oreMult).toBeLessThan(base.oreMult * 0.25);
    s.chal.cur = 'zelt';
    expect(groupUnlocked(s, 'Dorf')).toBe(false);
    s.chal.cur = 'brett';
    expect(groupUnlocked(s, 'Nagelbrett')).toBe(false);
    s.kern.count = Math.max(s.kern.count, 2); // Runde 43: Bautrupp kommt mit dem 2. Kernbruch
    s.chal.cur = 'hand';
    expect(automationOn(s, 'a_dorf')).toBe(false);
    s.chal.cur = '';
    expect(automationOn(s, 'a_dorf')).toBe(true);
    expect(groupUnlocked(s, 'Dorf')).toBe(true);
  });

  it('Belohnung je Stufe nur einmal, gedeckelt', () => {
    const s = afterKern();
    pickChallenge(s, 'stein');
    const sh = s.kern.shards, gems = s.gems;
    s.run.maxDepth = CHAL_TIERS[1];
    const r = checkChallenge(s);
    expect(r.map(x => x.tier)).toEqual([1, 2]);
    expect(s.kern.shards - sh).toBe(CHAL_SHARDS[0] + CHAL_SHARDS[1]);
    expect(s.gems - gems).toBe(CHAL_GEMS[0] + CHAL_GEMS[1]);
    expect(owns(s, 'title:mutprobe')).toBe(true);
    expect(checkChallenge(s)).toEqual([]);
    // zweiter Lauf mit derselben Regel: Stufen zählen, aber keine neue Belohnung
    s.chal.next = 'stein';
    s.run.maxDepth = kernDepth(s);
    doKernbruch(s);
    const sh2 = s.kern.shards;
    s.run.maxDepth = CHAL_TIERS[0];
    const r2 = checkChallenge(s);
    expect(r2[0].first).toBe(false);
    expect(s.kern.shards).toBe(sh2);
    expect(CHAL_TOTAL_SHARDS).toBeLessThanOrEqual(120);
    expect(CHAL_TOTAL_GEMS).toBeLessThanOrEqual(600);
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(5);
  });

  it('verdiente Titel kann man nicht kaufen', () => {
    const s = newState();
    s.gems = 1e9;
    expect(owns(s, 'title:regelbrecher')).toBe(false);
    expect(buyLook(s, 'title:regelbrecher')).toBe(false);
  });

  it('bleibt beim Speichern erhalten', () => {
    const s = afterKern();
    pickChallenge(s, 'hand');
    s.chal.best.stein = 3;
    const t = deserialize(serialize(s))!;
    expect(t.chal.cur).toBe('hand');
    expect(t.chal.best.stein).toBe(3);
    const old = JSON.parse(serialize(s));
    delete old.chal; delete old.daily;
    const u = deserialize(JSON.stringify(old))!;
    expect(u.chal.cur).toBe('');
    expect(u.daily.crates).toBe(0);
  });
});

describe('Dorfkiste (früher Tagesaufgaben)', () => {
  const day1 = new Date(2026, 11, 15, 10), day2 = new Date(2026, 11, 16, 9);

  it('jede fünfte Bitte füllt eine Kiste, Gems nur in der ersten am Tag', () => {
    const s = newState();
    s.unlocked = { packs: 1, erfolge: 1 };
    refreshDaily(s, day1);
    for (let i = 1; i < CRATE_NEED; i++) expect(fillCrate(s)).toBe('part');
    expect(fillCrate(s)).toBe('full');
    expect(crateGifts(s)).toEqual(['ore', 'pack']);
    expect(openCrate(s)).toEqual({ gems: CRATE_GEMS, titles: [] });
    expect(openCrate(s)).toBeNull();
    for (let k = 0; k < CRATE_MAX * CRATE_NEED; k++) fillCrate(s);
    expect(s.daily.crates).toBe(CRATE_MAX);
    expect(openCrate(s)!.gems).toBe(0);
    s.daily.crates = CRATE_MAX; s.daily.part = CRATE_NEED - 1;
    expect(fillCrate(s)).toBe('over'); // das Dorf öffnet sie selbst, nichts geht verloren
    expect(openCrate(s, false)).not.toBeNull();
    expect(s.daily.crates).toBe(CRATE_MAX);
    expect(refreshDaily(s, day1)).toBe(false);
    expect(refreshDaily(s, day2)).toBe(true);
    expect(s.daily.crates).toBe(CRATE_MAX);
    expect(openCrate(s)!.gems).toBe(CRATE_GEMS);
    expect(s.daily.fullDays).toBe(2);
  });

  it('alte Stände: Zähler bleiben, geschaffte Tagesaufgaben liegen in der Kiste', () => {
    const d = readDaily({ day: '2026-12-15', tasks: [{ kind: 'blocks', done: 1 }, { kind: 'play', done: 1 }, { kind: 'ore', done: 0 }], swapped: 1, chest: 0, fullDays: 6, doneTotal: 22 });
    expect(d).toEqual({ day: '2026-12-15', swapped: 1, chest: 0, fullDays: 6, doneTotal: 22, part: 2, crates: 0 });
    const s = newState();
    s.daily = d; s.daily.crates = 1;
    expect(openCrate(s)!.titles).toEqual(['fleissbiene']);
    expect(readDaily(undefined).crates).toBe(0);
  });
});
