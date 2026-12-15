import { SEALS } from '../src/data/endgame';
import { describe, expect, it } from 'vitest';
import { bestUpgrade, rankUpgrades } from '../src/data/advisor';
import { CARDS } from '../src/data/cards';
import { completion, COMPLETE, COMPLETION_PARTS } from '../src/data/completion';
import { HINT_AFTER_SEC, stuckHint, type StallInfo } from '../src/data/hints';
import { copiesFor } from '../src/data/levels';
import { springEvery, springValue } from '../src/data/plinko';
import { KERN_UPS } from '../src/data/progress';
import { RELICS } from '../src/data/treasure';
import { ANIMALS } from '../src/data/zoo';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { GOALS } from '../src/data/expedition';
import { newState } from '../src/state';
import { computeStats } from '../src/stats';

const calm: StallInfo = { stallSec: 0, sinceBreak: 0, hardShare: 0, store: 0, storeCap: 60 };
const stuck: StallInfo = { stallSec: HINT_AFTER_SEC + 10, sinceBreak: 100, hardShare: 0.9, store: 0, storeCap: 60 };

describe('Spielfortschritt in Prozent', () => {
  it('0 % am Anfang, 100 % wenn alles geschafft ist', () => {
    const s = newState();
    expect(completion(s)).toBeLessThan(0.05);
    s.totals.maxDepth = COMPLETE.depth;
    s.kern.count = COMPLETE.kern;
    for (const k of KERN_UPS) if (k.max !== undefined) s.kern.ups[k.id] = k.max;
    for (const c of CARDS) s.cardCopies[c.id] = copiesFor(COMPLETE.cardLevel);
    for (const r of RELICS) s.relics[r.id] = copiesFor(COMPLETE.relicLevel);
    s.xp.lvl = COMPLETE.playerLevel;
    for (const a of ANIMALS) s.zoo.animals[a.id] = 99;
    for (const g of GOALS) s.expLog[g.id] = 9;
    s.expRank.ruf = 1e6;
    for (const a of ACHIEVEMENTS) s.ach[a.id] = 1;
    s.meister = { seals: Object.fromEntries(SEALS.map(d => [d.id, 1])), deep: { balls: 0, bells: 0, chimes: 0 }, vier: 0, strata: 0, fastRun: 0 }; // Runde 9
    expect(completion(s)).toBeCloseTo(1, 6);
  });
  it('jeder Teil liegt zwischen 0 und 1', () => {
    const s = newState();
    s.totals.maxDepth = 99999; s.kern.count = 999; s.xp.lvl = 999;
    for (const p of COMPLETION_PARTS) { const v = p.prog(s); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
});

describe('Kugel-Quelle', () => {
  it('läuft schon ohne Upgrade und wird mit Upgrades schneller und wertvoller', () => {
    const st = computeStats(newState());
    expect(st.plinko.springEvery).toBeGreaterThan(0);
    expect(springEvery(5)).toBeLessThan(springEvery(0));
    expect(springValue(5)).toBeGreaterThan(springValue(0));
  });
});

describe('Tipp: Warum geht es nicht weiter?', () => {
  it('schweigt, solange es vorangeht', () => {
    const s = newState();
    expect(stuckHint(s, computeStats(s), calm)).toBeNull();
  });
  it('erinnert zuerst an ungeöffnete Packs', () => {
    const s = newState();
    s.packs = 3; s.upgrades.more = 3;
    expect(stuckHint(s, computeStats(s), stuck)?.kind).toBe('packs');
  });
  it('nennt bei zu harten Blöcken ein Upgrade (zum Kaufen oder Sparen)', () => {
    const s = newState();
    s.packs = 0; s.upgrades.more = 3; // Runde 5: Start ohne Krümel, hier mit ein paar
    s.totals.ore = 1e6; s.ore = 1e5;
    const h = stuckHint(s, computeStats(s), stuck);
    expect(h?.kind).toBe('hard');
    expect(h?.upgrade).toBeTruthy();
  });
});

describe('Berater', () => {
  it('findet ein Upgrade mit Zuwachs und ändert den Spielstand nicht', () => {
    const s = newState();
    s.totals.ore = 1e6; s.ore = 1e6; s.xp.lvl = 10; // Runde 6: Laden wächst mit dem Spieler-Level
    const before = JSON.stringify(s.upgrades);
    expect(rankUpgrades(s).length).toBeGreaterThan(3);
    expect(bestUpgrade(s, undefined, true)).not.toBeNull();
    expect(JSON.stringify(s.upgrades)).toBe(before);
  });
});
