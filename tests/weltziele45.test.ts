import { describe, expect, it } from 'vitest';
import { deserialize, newState, serialize } from '../src/state';
import { newWelt, SEAL_BONUS, WELT_ARTEN, weltArt, weltFx } from '../src/data/weltfx';
import { claimWeltZiele, DRUSE_DEPTH, druseStaub, rollDrusen, syncWelt, takeDruse, URSTAUB, weltZiele } from '../src/data/weltziele';
import { doWeltenbruch } from '../src/data/welt';
import { kernDepth } from '../src/data/progress';
import { DRUSEN_PAL, drusePixels } from '../src/world/drusen';

function inWelt(n: number) {
  const s = newState();
  s.welt = { ...newWelt(), n };
  syncWelt(s);
  return s;
}

describe('Zeit nach dem Weltenbruch (Runde 45)', () => {
  it('ohne Weltenbruch gibt es nichts davon, auch keinen Zufallswurf', () => {
    const s = newState();
    expect(rollDrusen(s, 300, () => { throw new Error('rnd'); })).toBe(0);
    expect(weltZiele(s)).toEqual([]);
    expect(claimWeltZiele(s).ziele).toEqual([]);
    expect(weltFx(s)).toEqual({ dmg: 1, ore: 1, speed: 1, shards: 1, startShards: 0, kristall: 1 });
  });
  it('jede Welt hat ihre Art mit Farben und einem Vorteil, danach von vorn', () => {
    expect(weltArt(inWelt(1))?.id).toBe('amethyst');
    expect(weltArt(inWelt(WELT_ARTEN.length + 1))?.id).toBe('amethyst');
    for (const a of WELT_ARTEN) expect(DRUSEN_PAL[a.id], a.id).toBeTruthy();
    expect(weltFx(inWelt(2)).ore).toBeCloseTo(1.3);
  });
  it('Drusen: erst ab der Tiefe, Urstaub wächst zu Urkristallen', () => {
    const s = inWelt(2);
    expect(rollDrusen(s, DRUSE_DEPTH - 1, () => 0)).toBe(0);
    expect(rollDrusen(s, 80, () => 0)).toBe(1);
    expect(rollDrusen(s, 250, () => 0)).toBe(2);
    expect(druseStaub(s, 80)).toBe(1);
    expect(druseStaub(s, 250)).toBe(3);
    expect(druseStaub(inWelt(1), 250)).toBe(6);
    for (let i = 0; i < URSTAUB; i++) takeDruse(s, 80);
    expect(s.welt.kristall).toBe(1);
    expect(s.welt.staub).toBe(0);
    expect(s.welt.drusen).toBe(URSTAUB);
  });
  it('Ziele zahlen genau einmal, alle vier geben ein Weltsiegel', () => {
    const s = inWelt(1);
    s.welt.drusen = 999; s.kern.best = 999;
    const a = claimWeltZiele(s);
    expect(a.ziele.map(z => z.id).sort()).toEqual(['drusen', 'tiefe']);
    expect(a.siegel).toBe(false);
    const have = s.welt.kristall;
    expect(claimWeltZiele(s).ziele).toEqual([]);
    expect(s.welt.kristall).toBe(have);
    s.monster.kills += 9999; s.kern.count = 20;
    expect(claimWeltZiele(s).siegel).toBe(true);
    expect(s.welt.seals).toBe(1);
    expect(weltFx(s).kristall).toBeCloseTo(1 + SEAL_BONUS);
  });
  it('Zähler gelten nur ab Beginn der Welt, auch bei alten Ständen', () => {
    const s = newState();
    s.monster.kills = 5000;
    s.welt = { n: 1, base: 0, kristall: 3, total: 3, ups: {}, bestKerns: 5 } as never; // Stand vor diesem Update
    const t = deserialize(serialize(s))!;
    expect(claimWeltZiele(t).ziele).toEqual([]);
    expect(weltZiele(t).find(z => z.id === 'wechsel')!.have).toBe(0);
    expect(t.welt.kristall).toBe(3);
  });
  it('Weltenbruch: neue Ziele, Siegel und Urstaub bleiben', () => {
    const s = inWelt(1);
    s.kern.count = 6; s.run.maxDepth = kernDepth(s) + 5;
    s.welt.drusen = 7; s.welt.staub = 4; s.welt.seals = 2;
    expect(doWeltenbruch(s)).toBeGreaterThan(0);
    expect(s.welt.drusen).toBe(0);
    expect(s.welt.staub).toBe(4);
    expect(s.welt.seals).toBe(2);
    expect(weltZiele(s).every(z => !z.done)).toBe(true);
    expect(weltZiele(s).find(z => z.id === 'kerne')!.have).toBe(0);
  });
  it('Ziele werden schwerer und lohnender, bleiben aber erreichbar', () => {
    const a = weltZiele(inWelt(1)), b = weltZiele(inWelt(6)), z = weltZiele(inWelt(50));
    expect(b.find(q => q.id === 'tiefe')!.goal).toBeGreaterThan(a.find(q => q.id === 'tiefe')!.goal);
    expect(b.find(q => q.id === 'tiefe')!.reward).toBeGreaterThan(a.find(q => q.id === 'tiefe')!.reward);
    expect(z.find(q => q.id === 'tiefe')!.goal).toBeLessThanOrEqual(340);
    expect(z.find(q => q.id === 'kerne')!.goal).toBeLessThanOrEqual(8);
  });
  it('Drusen-Bild: alle Varianten verschieden, mit dunklem Umriss', () => {
    const v = [0, 1, 2, 3].map(i => drusePixels(DRUSEN_PAL.gold, i).join());
    expect(new Set(v).size).toBe(4);
    expect(v[0]).toContain('#0b0616');
  });
});
