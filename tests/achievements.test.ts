import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ACH_CATS, achGems, checkAchievements, nearest, TOTAL_GEMS } from '../src/data/achievements';
import { buyLook, equipLook, LOOK_BY_ID, owns, skinTint, SKINS, THEMES, TITLES } from '../src/data/cosmetics';
import { startRun } from '../src/data/progress';
import { deserialize, newState, serialize } from '../src/state';

describe('Erfolge', () => {
  it('hat viele Erfolge mit eindeutigen ids in jeder Kategorie', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const c of ACH_CATS) expect(ACHIEVEMENTS.some(a => a.cat === c.id)).toBe(true);
    for (const a of ACHIEVEMENTS) { expect(a.goal).toBeGreaterThan(0); expect(achGems(a)).toBeGreaterThan(0); }
  });

  it('Reihen haben steigende Ziele und Stufen', () => {
    const groups = new Map<string, typeof ACHIEVEMENTS>();
    for (const a of ACHIEVEMENTS) { const k = a.id.replace(/_\d+$/, ''); groups.set(k, [...(groups.get(k) || []), a]); }
    for (const list of groups.values()) for (let i = 1; i < list.length; i++) {
      expect(list[i].goal).toBeGreaterThan(list[i - 1].goal);
      expect(list[i].tier).toBeGreaterThanOrEqual(list[i - 1].tier);
    }
  });

  it('neuer Spielstand: nichts freigeschaltet', () => {
    const s = newState();
    const got = checkAchievements({ s, krumel: 3, now: new Date(2026, 11, 16, 12) }); // Mittwoch Mittag
    expect(got).toEqual([]);
    expect(s.gems).toBe(0);
  });

  it('schaltet frei, gibt Gems und nur einmal', () => {
    const s = newState();
    s.totals.blocks = 1500;
    s.totals.maxDepth = 42;
    const ctx = { s, krumel: 3, now: new Date(2026, 11, 16, 12) };
    const got = checkAchievements(ctx).map(a => a.id);
    expect(got).toContain('blocks_1');
    expect(got).toContain('blocks_2');
    expect(got).not.toContain('blocks_3');
    expect(got).toContain('depth_3');
    expect(s.gems).toBeGreaterThan(0);
    const g = s.gems;
    expect(checkAchievements(ctx)).toEqual([]);
    expect(s.gems).toBe(g);
    expect(s.gemsTotal).toBe(g);
  });

  it('Geheim-Erfolg nach Uhrzeit', () => {
    const s = newState();
    const got = checkAchievements({ s, now: new Date(2026, 11, 16, 2) }).map(a => a.id);
    expect(got).toContain('sec_night');
  });

  it('Fast geschafft zeigt offene mit Fortschritt', () => {
    const s = newState();
    s.totals.blocks = 90;
    const n = nearest({ s, krumel: 3 }, 3);
    expect(n[0].a.id).toBe('blocks_1');
    expect(n[0].p).toBeCloseTo(0.9);
  });

  it('Erfolge, Gems und Look bleiben über Kernbruch und Speichern', () => {
    const s = newState();
    s.totals.blocks = 200;
    checkAchievements({ s });
    s.gems += 100;
    expect(buyLook(s, 'theme:nacht')).toBe(true);
    equipLook(s, 'theme:nacht');
    startRun(s);
    const t = deserialize(serialize(s))!;
    expect(t.ach.blocks_1).toBeGreaterThan(0);
    expect(t.gems).toBe(s.gems);
    expect(t.look.theme).toBe('nacht');
    expect(t.look.owned).toContain('theme:nacht');
  });

  it('alte Spielstände bekommen leere Erfolge und Standard-Look', () => {
    const t = deserialize(JSON.stringify({ version: 3, ore: 5, look: { skin: 'gibtsnicht', owned: ['skin:gold', 'quatsch'] } }))!;
    expect(t.ach).toEqual({});
    expect(t.gems).toBe(0);
    expect(t.look.skin).toBe('none');
    expect(t.look.owned).toEqual(['skin:gold']);
  });
});

describe('Gem-Laden', () => {
  it('Kaufen kostet Gems, nur einmal, nur mit genug Gems', () => {
    const s = newState();
    expect(buyLook(s, 'skin:gold')).toBe(false);
    s.gems = 200;
    expect(buyLook(s, 'skin:gold')).toBe(true);
    expect(s.gems).toBe(200 - LOOK_BY_ID['skin:gold'].cost);
    expect(buyLook(s, 'skin:gold')).toBe(false);
    expect(equipLook(s, 'skin:neon')).toBe(false);
    expect(equipLook(s, 'skin:gold')).toBe(true);
    expect(s.look.skin).toBe('gold');
  });

  it('kostenlose Standard-Dinge besitzt man immer', () => {
    const s = newState();
    expect(owns(s, 'skin:none')).toBe(true);
    expect(owns(s, 'theme:standard')).toBe(true);
  });

  it('Skin färbt nur normale Krümel, außer "alle Arten"', () => {
    const s = newState();
    s.look.skin = 'gold';
    expect(skinTint(s.look, 'normal', 0, 0)).toBe('#ffd04d');
    expect(skinTint(s.look, 'bohr', 0, 0)).toBeUndefined();
    s.look.skinAll = true;
    expect(skinTint(s.look, 'bohr', 0, 0)).toBe('#ffd04d');
    s.look.skin = 'regenbogen';
    const cols = new Set([0, 0.5, 1, 1.5, 2, 2.5].map(t => skinTint(s.look, 'normal', t, 0)));
    expect(cols.size).toBeGreaterThan(2);
  });

  it('Gems reichen für viel im Laden, aber nicht für alles (0.10.x: mehr Gem-Senken)', () => {
    const shop = [...SKINS, ...THEMES, ...TITLES].filter(x => isFinite(x.cost)).reduce((a, b) => a + b.cost, 0);
    expect(TOTAL_GEMS).toBeGreaterThan(shop * 0.6);
    expect(TOTAL_GEMS).toBeLessThan(shop + 4880);
    // das erste Teil ist früh erreichbar
    expect(Math.min(...[...SKINS, ...THEMES, ...TITLES].filter(x => x.cost > 0).map(x => x.cost))).toBeLessThanOrEqual(20);
  });
});

describe('Zahlen-Format', () => {
  it('streicht keine Nullen vor dem Komma', async () => {
    const { fmt } = await import('../src/format');
    expect(fmt(100000)).toBe('100K');
    expect(fmt(120000)).toBe('120K');
    expect(fmt(2e8)).toBe('200Mio');
    expect(fmt(1500)).toBe('1,5K');
    expect(fmt(10)).toBe('10');
    expect(fmt(2.5)).toBe('2,5');
  });
});
