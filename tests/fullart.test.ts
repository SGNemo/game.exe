// Runde 37: Full-Art-Karten: selten, fest berechnet (kein Math.random), bleiben im Spielstand.
import { describe, expect, it } from 'vitest';
import { deserialize, newState, serialize } from '../src/state';
import { openPack } from '../src/ui/packs';
import { CARDS } from '../src/data/cards';
import { FULLART_CHANCE, addFullArt, fullArtOf, fullArtOwned, fullArtRoll, isFullArtPull } from '../src/data/fullart';
import type { Game } from '../src/world/game';

describe('Full-Art-Karten', () => {
  it('Zug ist fest und etwa so selten wie geplant', () => {
    expect(fullArtRoll(12, 3, 'k_bohrer')).toBe(fullArtRoll(12, 3, 'k_bohrer'));
    let hit = 0;
    const N = 200000;
    for (let i = 0; i < N; i++) if (isFullArtPull(i >> 3, i & 7, CARDS[i % CARDS.length].id)) hit++;
    expect(hit / N).toBeGreaterThan(FULLART_CHANCE * 0.8);
    expect(hit / N).toBeLessThan(FULLART_CHANCE * 1.2);
  });
  it('merkt Funde, die erste ist neu', () => {
    const s = newState();
    const id = CARDS[0].id;
    expect(addFullArt(s, id)).toBe(true);
    expect(addFullArt(s, id)).toBe(false);
    expect(fullArtOf(s, id)).toBe(2);
    expect(fullArtOwned(s)).toBe(1);
  });
  it('bleibt beim Speichern und Laden erhalten, alte Stände ohne Feld gehen', () => {
    const s = newState();
    addFullArt(s, CARDS[1].id);
    const back = deserialize(serialize(s))!;
    expect(fullArtOf(back, CARDS[1].id)).toBe(1);
    const old = JSON.parse(serialize(s));
    delete old.fullArt;
    expect(deserialize(JSON.stringify(old))!.fullArt).toEqual({});
  });
  it('Packs öffnen findet ab und zu eine und zählt sie', () => {
    const s = newState();
    s.packs = 3000;
    const g = { s, st: { luck: 0, cardsPerPack: 5 }, refreshStats() {} } as unknown as Game;
    let full = 0;
    for (let i = 0; i < 1500; i++) for (const p of openPack(g).pulls) if (p.full) full++;
    expect(full).toBeGreaterThan(5);
    expect(full).toBeLessThan(100);
    expect(Object.values(s.fullArt).reduce((a, b) => a + b, 0)).toBe(full);
  });
});
