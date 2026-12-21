import { describe, expect, it } from 'vitest';
import {
  CHAL_GEMS, CHAL_SHARDS, CHAL_TIERS, CHAL_TOTAL_GEMS, CHAL_TOTAL_SHARDS, CHALLENGES, checkChallenge, giveUpChallenge, pickChallenge,
} from '../src/data/challenges';
import { owns, buyLook } from '../src/data/cosmetics';
import { checkDaily, dayKey, refreshDaily, swapTask, taskProg } from '../src/data/daily';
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
    expect(u.daily.tasks).toEqual([]);
  });
});

describe('Tagesaufgaben', () => {
  const day1 = new Date(2026, 11, 15, 10), day2 = new Date(2026, 11, 16, 9);

  it('drei verschiedene Aufgaben pro Tag, gleich nach Neuladen', () => {
    const s = newState();
    s.totals.playSec = 3600; s.totals.blocks = 20000; s.totals.balls = 5000; s.totals.layers = 20;
    expect(refreshDaily(s, day1)).toBe(true);
    expect(s.daily.day).toBe(dayKey(day1));
    expect(s.daily.tasks.length).toBe(3);
    expect(new Set(s.daily.tasks.map(t => t.kind)).size).toBe(3);
    expect(refreshDaily(s, day1)).toBe(false);
    for (const t of s.daily.tasks) expect(t.goal).toBeGreaterThan(0);
  });

  it('Fortschritt, Belohnung, Truhe und keine Strafe bei verpassten Tagen', () => {
    const s = newState();
    s.unlocked = { packs: 1 };
    s.totals.playSec = 3600;
    refreshDaily(s, day1);
    expect(checkDaily(s)).toEqual([]);
    // alles schaffen
    s.totals.blocks += 1e9; s.totals.balls += 1e9; s.totals.layers += 1e3; s.totals.ore += 1e12; s.totals.playSec += 1e6; s.totals.clicks += 100;
    for (const t of s.daily.tasks) expect(taskProg(s, t)).toBe(t.goal);
    const ev = checkDaily(s);
    expect(ev.filter(e => e.kind === 'task').length).toBe(3);
    expect(ev.find(e => e.kind === 'chest')?.reward).toContain('pack');
    expect(checkDaily(s)).toEqual([]);
    expect(s.daily.fullDays).toBe(1);
    // nächster Tag: neue Aufgaben, Zähler bleiben
    refreshDaily(s, day2);
    expect(s.daily.tasks.every(t => !t.done)).toBe(true);
    expect(s.daily.chest).toBe(0);
    expect(s.daily.fullDays).toBe(1);
    // höchstens ein Pack pro Tag aus Aufgaben
    expect(s.daily.tasks.filter(t => t.reward === 'pack').length).toBeLessThanOrEqual(1);
  });

  it('einmal pro Tag tauschen', () => {
    const s = newState();
    refreshDaily(s, day1);
    const k = s.daily.tasks[0].kind;
    expect(swapTask(s, 0)).toBe(true);
    expect(s.daily.tasks[0].kind).not.toBe(k);
    expect(swapTask(s, 1)).toBe(false);
  });
});
