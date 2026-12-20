// Runde 33: woher kommt was, welcher Block macht was, Mid/Late-Tipps.
import { describe, expect, it } from 'vitest';
import { RESOURCE_SOURCES, sourceLines } from '../src/data/sources';
import { blockHelp, blockLexicon, SPECIAL_HELP, SPECIAL_COLOR } from '../src/data/blockinfo';
import { BLOCK_KINDS } from '../src/data/blocks';
import { MID_TIPS, readTips, tipSeen } from '../src/data/tutorial';
import { newState } from '../src/state';

describe('woher kommt was', () => {
  it('kurze Sätze für jeden Rohstoff', () => {
    for (const r of RESOURCE_SOURCES) {
      expect(r.from.length, r.id).toBeLessThanOrEqual(70);
      expect(r.use.length, r.id).toBeLessThanOrEqual(70);
    }
    expect(sourceLines('stein')?.[0]).toBe('Stein');
    expect(sourceLines('gibtsnicht')).toBeNull();
  });
  it('Neuer Spielstand kennt Erz, aber noch keine Kernsplitter', () => {
    const s = newState();
    const known = RESOURCE_SOURCES.filter(r => r.known(s)).map(r => r.id);
    expect(known).toContain('erz');
    expect(known).not.toContain('kernsplitter');
  });
});

describe('Blöcke erklären', () => {
  it('jeder Sonderblock (außer Kuriositäten) hat Satz und Farbe', () => {
    for (const k of ['gold', 'bomb', 'shard', 'laser', 'coin', 'treasure', 'ultra', 'tree', 'cage', 'amber', 'burrow', 'rubble', 'crust']) {
      expect(SPECIAL_HELP[k], k).toBeTruthy();
      expect(SPECIAL_HELP[k].length, k).toBeLessThanOrEqual(70);
      expect(SPECIAL_COLOR[k], k).toBeTruthy();
    }
    expect(SPECIAL_HELP.curio).toBeUndefined();
    expect(blockHelp('curio')).toBe('');
    expect(blockHelp('')).toBe('');
    expect(blockHelp('', true)).toMatch(/freigraben/);
    expect(blockHelp('zaeh')).toBe(BLOCK_KINDS.zaeh.hint);
  });
  it('Nachschlagen zeigt nur Gesehenes', () => {
    const s = newState();
    expect(blockLexicon(s).every(b => !b.seen)).toBe(true);
    s.seenBlocks = { sp_gold: 1, zaeh: 1 };
    const seen = blockLexicon(s).filter(b => b.seen).map(b => b.key);
    expect(seen.sort()).toEqual(['sp_gold', 'zaeh']);
  });
});

describe('Mid/Late-Tipps', () => {
  it('kurz und eindeutig', () => {
    for (const t of MID_TIPS) expect(t.text.length, t.id).toBeLessThanOrEqual(90);
  });
  it('alter Spielstand bekommt keine Tipp-Flut', () => {
    const s = newState();
    s.mats.stein = 5;
    s.stubeKr = ['x'];
    const tips = readTips({ start_done: 1, bau_v: 1 }, s);
    s.tips = tips;
    expect(tipSeen(s, 'm_stein')).toBe(true);
    expect(tipSeen(s, 'm_stube')).toBe(true);
    expect(tipSeen(s, 'm_wunder')).toBe(false);
    expect(tips.mid_v).toBe(1);
  });
});
