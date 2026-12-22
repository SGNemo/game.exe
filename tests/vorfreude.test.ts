import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { levelBrings, nextLevelPreview, UNLOCK_NEED, unlockSoon } from '../src/data/preview';
import { AUTOMATIONS, UNLOCKS } from '../src/data/unlocks';

describe('Vorfreude (Runde 7)', () => {
  it('kennt für jede Freischaltung einen Hinweis, wie weit sie weg ist', () => {
    const s = newState();
    for (const u of UNLOCKS) {
      expect(UNLOCK_NEED[u.id], u.id).toBeTruthy();
      const n = UNLOCK_NEED[u.id](s);
      expect(n.text.length, u.id).toBeGreaterThan(0);
      expect(n.prog, u.id).toBeGreaterThanOrEqual(0);
      expect(n.prog, u.id).toBeLessThanOrEqual(1);
    }
  });

  it('zeigt die Freischaltung, die am nächsten dran ist, und kündigt Monster nicht an', () => {
    const s = newState();
    s.unlocked = Object.fromEntries(UNLOCKS.filter(u => u.id !== 'monster' && u.id !== 'schaetze' && u.id !== 'ultra').map(u => [u.id, 1]));
    s.totals.maxDepth = 23;
    const n = unlockSoon(s)!;
    expect(n.name).toBe('Schätze');
    expect(n.text).toContain('noch 3 m');
    expect(n.prog).toBeCloseTo(23 / 26);
  });

  it('zeigt nach allen Freischaltungen die nächste Kernbruch-Automatik', () => {
    const s = newState();
    s.unlocked = Object.fromEntries(UNLOCKS.map(u => [u.id, 1]));
    expect(unlockSoon(s)?.name).toBe('Krümel-Werber (Automatik)'); // Runde 45: jeder Kernbruch bringt eine
    s.kern.count = 1;
    const n = unlockSoon(s)!;
    expect(n.name).toContain(AUTOMATIONS[1].name);
    s.kern.count = AUTOMATIONS.length * 2;
    expect(unlockSoon(s)).toBeNull();
  });

  it('nennt, was das nächste Level bringt (Packs, neue Ausbau-Stufen)', () => {
    const s = newState();
    s.totals.ore = 1e9; s.xp.lvl = 5;
    s.unlocked = { packs: 1 };
    const p = levelBrings(s, 6);
    expect(p.packs).toBe(1);
    expect(p.items).toContain('Eifer-Funke');
    expect(levelBrings(s, 10).packs).toBe(3);
    // ändert den Spielstand nicht
    expect(s.xp.lvl).toBe(5);
    const { next } = nextLevelPreview(s);
    expect(next.lvl).toBe(6);
  });

  it('springt zum nächsten Level mit Neuem, wenn das nächste nichts bringt', () => {
    const s = newState();
    s.totals.ore = 1e9;
    // ein Level suchen, auf das ein Level ohne Neues folgt
    for (let l = 1; l < 30; l++) {
      s.xp.lvl = l;
      if (levelBrings(s, l + 1).items.length) continue;
      const { later } = nextLevelPreview(s);
      if (later) { expect(later.lvl).toBeGreaterThan(l + 1); expect(later.items.length).toBeGreaterThan(0); return; }
    }
  });
});
