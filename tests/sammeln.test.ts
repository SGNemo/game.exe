import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/data/cards';
import {
  fusable, fuse, fuseAll, MAX_STARS, shinyDmg, shinyStars, spareCopies, SHINY_DMG_PER_STAR, SHINY_MAX, totalStars,
} from '../src/data/fusion';
import { setBonuses, SETS } from '../src/data/sets';
import { checkUnlocks, isUnlocked } from '../src/data/unlocks';
import { albumTotal, pageDone, STICKERS, stickersOf, ZONES, zoneNeed, zoneStats } from '../src/data/zones';
import { startRun } from '../src/data/progress';
import { computeStats } from '../src/stats';
import { deserialize, newState, serialize } from '../src/state';

describe('Karten-Fusion', () => {
  it('3 freie Kopien = 1 Fusion, die erste Karte bleibt, Level bleibt', () => {
    const s = newState();
    s.cardCopies.flink = 10; s.cards.flink = 4;
    expect(spareCopies(s, 'flink')).toBe(9);
    expect(fusable(s, 'flink')).toBe(3);
    const r = fuse(s, 'flink', 1)!;
    expect(r.n).toBe(1);
    expect(r.starsBefore).toBe(0);
    expect(r.starsAfter).toBe(1);
    expect(fusable(s, 'flink')).toBe(2);
    expect(s.cardCopies.flink).toBe(10); // Kopien und Level bleiben
    expect(s.cards.flink).toBe(4);
    fuse(s, 'flink');
    expect(fusable(s, 'flink')).toBe(0);
    expect(fuse(s, 'flink')).toBeNull();
    expect(s.fused.flink).toBe(3);
  });

  it('nicht genug Kopien: keine Fusion', () => {
    const s = newState();
    s.cardCopies.bohr = 3; s.cards.bohr = 2;
    expect(fusable(s, 'bohr')).toBe(0);
    s.cardCopies.bohr = 4;
    expect(fusable(s, 'bohr')).toBe(1);
  });

  it('Sterne bei 1, 3, 8, 20, 50 Fusionen, gedeckelt', () => {
    expect([0, 1, 2, 3, 7, 8, 19, 20, 49, 50, 1e6].map(shinyStars)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('Alle fusionieren nimmt jede Karte mit', () => {
    const s = newState();
    for (const c of CARDS.slice(0, 5)) s.cardCopies[c.id] = 7;
    const res = fuseAll(s);
    expect(res.length).toBe(5);
    expect(res.every(r => r.n === 2)).toBe(true);
    expect(totalStars(s.fused)).toBe(5);
  });

  it('Glanz-Bonus ist gedeckelt und wirkt im Schaden', () => {
    const s = newState();
    const base = computeStats(s).dmg;
    s.fused = Object.fromEntries(CARDS.map(c => [c.id, 1e9]));
    expect(totalStars(s.fused)).toBe(MAX_STARS());
    expect(shinyDmg(s.fused)).toBeCloseTo(1 + SHINY_DMG_PER_STAR * CARDS.length * SHINY_MAX);
    expect(shinyDmg(s.fused)).toBeLessThan(2.5);
    expect(computeStats(s).dmg).toBeGreaterThan(base);
  });

  it('Set ganz in Shiny wirkt 20 % stärker', () => {
    const st = SETS[0];
    const cards = Object.fromEntries(st.cards.map(id => [id, 2]));
    const plain = setBonuses(cards);
    const shiny = setBonuses(cards, Object.fromEntries(st.cards.map(id => [id, 1])));
    expect(shiny.dmg).toBeCloseTo(plain.dmg * 1.2);
  });

  it('Fusionen und Riesenbrocken bleiben über Speichern und Kernbruch', () => {
    const s = newState();
    s.fused = { flink: 4 };
    s.zoneGiga = { jade: 2 };
    startRun(s);
    const t = deserialize(serialize(s))!;
    expect(t.fused.flink).toBe(4);
    expect(t.zoneGiga.jade).toBe(2);
    // alter Spielstand ohne die Felder
    const old = JSON.parse(serialize(newState()));
    delete old.fused; delete old.zoneGiga;
    const u = deserialize(JSON.stringify(old))!;
    expect(u.fused).toEqual({});
    expect(u.zoneGiga).toEqual({});
  });
});

describe('Erz-Album', () => {
  it('Sticker kommen mit Brocken und Riesenbrocken', () => {
    expect(stickersOf(0, 0)).toBe(0);
    expect(stickersOf(1, 0)).toBe(1);
    expect(stickersOf(zoneNeed(2), 0)).toBe(3);
    expect(stickersOf(zoneNeed(2), 1)).toBe(4);
    expect(stickersOf(zoneNeed(5), 5)).toBe(STICKERS.length);
    expect(pageDone(ZONES[0], zoneNeed(5), 5)).toBe(true);
    expect(pageDone(ZONES[0], zoneNeed(5), 4)).toBe(false);
  });

  it('volle Seite = eine Sammel-Stufe mehr, nur mit Riesenbrocken-Liste', () => {
    const counts = { jade: zoneNeed(5) };
    const plain = zoneStats(counts).ore;
    const full = zoneStats(counts, 1, { jade: 5 }).ore;
    expect(full - plain).toBeCloseTo(0.06);
    expect(albumTotal(counts, { jade: 5 })).toEqual({ have: STICKERS.length, all: ZONES.length * STICKERS.length, pages: 1 });
  });
});

describe('Freischalten Runde 7', () => {
  it('Album, Fusion und Vitrine kommen nach und nach', () => {
    const s = newState();
    checkUnlocks(s);
    expect(isUnlocked(s, 'album')).toBe(false);
    expect(isUnlocked(s, 'fusion')).toBe(false);
    expect(isUnlocked(s, 'vitrine')).toBe(false);
    s.totals.maxDepth = 30; s.zoneOre = { bernstein: 12 };
    checkUnlocks(s);
    expect(isUnlocked(s, 'album')).toBe(true);
    expect(isUnlocked(s, 'fusion')).toBe(false);
    s.totals.maxDepth = 31; s.packsOpened = 20;
    checkUnlocks(s);
    expect(isUnlocked(s, 'fusion')).toBe(true);
    expect(isUnlocked(s, 'vitrine')).toBe(false);
    s.totals.maxDepth = 52;
    for (let i = 0; i < 8; i++) s.ach['x' + i] = 1;
    checkUnlocks(s);
    expect(isUnlocked(s, 'erfolge')).toBe(true);
    checkUnlocks(s);
    expect(isUnlocked(s, 'vitrine')).toBe(false); // Runde 51: erst tief im 4. Lauf
    s.kern.count = 3; s.run.maxDepth = 200;
    checkUnlocks(s);
    expect(isUnlocked(s, 'vitrine')).toBe(true);
  });
});
