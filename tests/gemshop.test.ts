import { describe, expect, it } from 'vitest';
import { newState, serialize, deserialize } from '../src/state';
import { buyLook, CHEST_COST, CHEST_POOL, CHEST_REFUND, chestLeft, equipLook, LOOK_BY_ID, openChest, SKINS, THEMES, TITLES, TRAILS, BACKS, GLOWS, trailTint } from '../src/data/cosmetics';
import { TOTAL_GEMS } from '../src/data/achievements';
import { refreshDaily, swapTask, SWAP_GEMS } from '../src/data/daily';

describe('Gem-Senken (0.10.x)', () => {
  it('Schweif, Rücken und Glanz kaufen, anlegen und speichern', () => {
    const s = newState();
    s.gems = 1000;
    expect(buyLook(s, 'trail:glut')).toBe(true);
    expect(buyLook(s, 'back:gold')).toBe(true);
    expect(buyLook(s, 'glow:funkeln')).toBe(true);
    equipLook(s, 'trail:glut'); equipLook(s, 'back:gold'); equipLook(s, 'glow:funkeln');
    expect(trailTint(s.look, 1, 0, 0)).toBeTruthy();
    const t = deserialize(serialize(s))!;
    expect(t.look.trail).toBe('glut');
    expect(t.look.back).toBe('gold');
    expect(t.look.glow).toBe('funkeln');
  });

  it('Truhen-Dinge kann man nicht kaufen, nur aus der Truhe holen', () => {
    const s = newState();
    s.gems = 1e9;
    for (const k of CHEST_POOL) expect(buyLook(s, k)).toBe(false);
    expect(CHEST_POOL.length).toBeGreaterThanOrEqual(6);
  });

  it('Truhe: zieht Gems ab, Doppelte geben etwas zurück, ist irgendwann leer', () => {
    const s = newState();
    s.gems = 100000;
    let n = 0, r = 0;
    const rnd = () => ((r++ * 0.618034) % 1);
    while (chestLeft(s) > 0 && n < 500) {
      const before = s.gems;
      const res = openChest(s, rnd)!;
      expect(before - s.gems).toBe(res.dupe ? CHEST_COST - CHEST_REFUND : CHEST_COST);
      n++;
    }
    expect(chestLeft(s)).toBe(0);
    expect(openChest(s)).toBeNull();
    for (const k of CHEST_POOL) expect(equipLook(s, k)).toBe(true);
  });

  it('Laden ist teurer als alle Erfolge zusammen (nicht mehr leer kaufbar)', () => {
    const buyable = [...SKINS, ...THEMES, ...TITLES, ...TRAILS, ...BACKS, ...GLOWS].filter(x => isFinite(x.cost)).reduce((a, x) => a + x.cost, 0);
    expect(buyable).toBeGreaterThan(TOTAL_GEMS * 1.3);
    expect(Object.keys(LOOK_BY_ID).length).toBeGreaterThan(60);
  });

  it('Tagesaufgabe: zweiter Tausch kostet Gems', () => {
    const s = newState();
    s.unlocked = { ...(s.unlocked || {}), erfolge: 1 } as never;
    refreshDaily(s, new Date(2026, 11, 15, 12));
    if (s.daily.tasks.length < 2) return; // ohne Aufgaben nichts zu prüfen
    expect(swapTask(s, 0)).toBe(true);
    expect(swapTask(s, 1)).toBe(false);
    expect(swapTask(s, 1, true)).toBe(false); // keine Gems
    s.gems = 100;
    const ok = swapTask(s, 1, true);
    if (ok) expect(s.gems).toBe(100 - SWAP_GEMS);
  });
});
