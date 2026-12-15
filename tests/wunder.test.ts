import { describe, expect, it } from 'vitest';
import { WONDERS, WONDER_SPEED_MAX, wonderGolds, wonderKinds, wonderSpeed } from '../src/data/wonders';
import { STORIES, storiesFor } from '../src/data/stories';
import { wonderSlot } from '../src/world/wonders';

describe('Wunder Runde 11', () => {
  it('jedes Wunder liegt einmal bis 460 m (erreichbar im Endgame)', () => {
    const ids = new Set<string>();
    for (let k = 1; k * 24 < 460; k++) { const p = wonderSlot(k); if (p) ids.add(p.def.id); }
    expect([...WONDERS.map(w => w.id)].filter(id => !ids.has(id))).toEqual([]);
  });
  it('goldene Wunder sind selten, aber es gibt welche bis 460 m', () => {
    let gold = 0, all = 0;
    for (let k = 1; k < 400; k++) { const p = wonderSlot(k); if (!p) continue; all++; if (p.gold) gold++; }
    expect(gold / all).toBeGreaterThan(0.05);
    expect(gold / all).toBeLessThan(0.2);
    expect(wonderSlot(1)!.gold).toBe(false);
    let early = 0;
    for (let k = 1; k * 24 < 460; k++) if (wonderSlot(k)?.gold) early++;
    expect(early).toBeGreaterThan(0);
  });
  it('Arten und Tempo-Bonus zählen richtig und sind gedeckelt', () => {
    const s = { wonders: { 'skelett@30': 1, 'skelett@200': 1, 'cave:see': 1, 'gold:wal@100': 1, 'wal@100': 1 } };
    expect([...wonderKinds(s)].sort()).toEqual(['skelett', 'wal']);
    expect([...wonderGolds(s)]).toEqual(['wal']);
    const lots = { wonders: Object.fromEntries(WONDERS.map(w => [`${w.id}@1`, 1])) };
    expect(wonderSpeed(lots)).toBeLessThanOrEqual(1 + WONDER_SPEED_MAX + 1e-9);
    expect(wonderSpeed({ wonders: {} })).toBe(1);
  });
  it('Tiefen-Geschichten erst ab ihrer Tiefe', () => {
    for (const d of STORIES.filter(x => x.minDepth)) {
      expect(storiesFor(d.steps[0], 5, d.minDepth! - 1, 0).some(x => x.id === d.id)).toBe(false);
      expect(storiesFor(d.steps[0], 5, d.minDepth!, 0).some(x => x.id === d.id)).toBe(true);
    }
  });
});
