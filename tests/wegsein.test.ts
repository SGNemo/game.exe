import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { awayTiles, awayTitle, highlightScore, pickHighlights, takeSnap } from '../src/data/awaysum';
import type { LogEntry } from '../src/data/eventlog';

describe('Während du weg warst', () => {
  it('ohne Änderung keine Kacheln', () => {
    const s = newState();
    const a = takeSnap(s, 3, 0);
    expect(awayTiles(a, takeSnap(s, 3, 10))).toEqual([]);
    expect(awayTitle(5000, 0)).toMatch(/wieder da/);
  });

  it('zeigt nur Zuwachs, Kernbruch zuerst, Offline-Extras', () => {
    const s = newState();
    const a = takeSnap(s, 3, 0);
    s.totals.ore += 5e6; s.totals.layers += 2; s.totals.maxDepth = 40; s.xp.lvl = 4; s.kern.count = 1;
    s.cardCopies = { foo: 2 }; s.monster.bosses = 1; s.ore = 0;
    const tiles = awayTiles(a, takeSnap(s, 5, 1), { giftPacks: 2, shards: 0 });
    const ids = tiles.map(t => t.id);
    expect(ids[0]).toBe('kern');
    expect(ids).toEqual(expect.arrayContaining(['ore', 'layers', 'depth', 'lvl', 'crew', 'cards', 'bosses', 'gift']));
    expect(ids).not.toContain('shards');
    expect(tiles.find(t => t.id === 'crew')!.gain).toBe(2);
    expect(tiles.every(t => t.gain > 0)).toBe(true);
  });

  it('nimmt nie ab (z. B. nach Kernbruch kleinere Lauf-Tiefe)', () => {
    const s = newState();
    s.run.maxDepth = 80;
    const a = takeSnap(s, 10, 0);
    s.run.maxDepth = 0; s.totals.maxDepth = 80;
    expect(awayTiles(a, takeSnap(s, 4, 1)).map(t => t.id)).toEqual([]);
  });

  it('Höhepunkte: nur besondere, neueste Zeit, ohne Doppelte', () => {
    const e = (t: number, text: string): LogEntry => ({ t, text, sub: '', color: '#fff', n: 1, cat: 'fort' });
    const list = [e(5, 'Legendär: Sternkrümel'), e(20, '+12 Erz'), e(30, 'Boss besiegt'), e(40, 'Kernbruch!'), e(50, 'Boss besiegt'), e(1, 'Mythisch alt')];
    const h = pickHighlights(list, 2);
    expect(h.map(x => x.text)).toEqual(['Kernbruch!', 'Legendär: Sternkrümel', 'Boss besiegt']);
    expect(highlightScore('+12 Erz')).toBe(0);
  });
});
