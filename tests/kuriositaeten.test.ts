import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CURIO_DMG_MAX, CURIO_GAP, CURIOS, curioDmg, curioText, dueMilestone, newCurio, pickDigCurio, readCurio,
} from '../src/data/curios';
import { deserialize, newState, serialize } from '../src/state';
import { startRun } from '../src/data/progress';
import { computeStats } from '../src/stats';

const sprites = JSON.parse(readFileSync(new URL('../assets/sprites.json', import.meta.url), 'utf8'));

describe('Kuriositäten (Easter Eggs)', () => {
  it('jede hat eine eindeutige id, ein Sprite, Text und Tipp', () => {
    expect(new Set(CURIOS.map(c => c.id)).size).toBe(CURIOS.length);
    for (const c of CURIOS) {
      expect(sprites.sprites.curio.animations[c.id], c.id).toBeTruthy();
      expect(c.text.length).toBeGreaterThan(40);
      expect(c.hint.length).toBeGreaterThan(5);
    }
  });

  it('kommen erst ab dem Mid Game (nicht im frühen Stollen)', () => {
    for (const c of CURIOS) {
      if (c.where === 'dig') expect(c.at ?? c.minDepth ?? 0).toBeGreaterThanOrEqual(25);
      if (c.where === 'level') expect(c.need).toBeGreaterThanOrEqual(15);
    }
  });

  it('nicht spammen: Mindestabstand zwischen Funden aus Blöcken', () => {
    const c = newCurio();
    expect(pickDigCurio(c, 50, 60, 10_000, 0, 0)).not.toBeNull();
    c.last = 10_000;
    expect(pickDigCurio(c, 50, 60, 10_000 + CURIO_GAP - 1, 0, 0)).toBeNull();
    expect(pickDigCurio(c, 50, 60, 10_000 + CURIO_GAP, 0, 0)).not.toBeNull();
    // Würfel über der Chance: nichts
    expect(pickDigCurio(newCurio(), 50, 60, 10_000, 0.99, 0)).toBeNull();
    // zu flach: nichts passt
    expect(pickDigCurio(newCurio(), 0, 10, 10_000, 0, 0)).toBeNull();
  });

  it('feste Tiefe (42 m) kommt sicher, sobald das Feld sie enthält', () => {
    const p = pickDigCurio(newCurio(), 40, 48, 10_000, 0.99, 0);
    expect(p?.id).toBe('handtuch');
    expect(p?.at).toBe(42);
  });

  it('Meilensteine: Level und Kernbruch', () => {
    const s = newState();
    s.totals.playSec = 1e5;
    expect(dueMilestone(s)).toBeNull();
    s.xp.lvl = 20;
    expect(dueMilestone(s)).toBe('kuchen');
    s.curio.found.kuchen = 1;
    s.kern.count = 1;
    expect(dueMilestone(s)).toBe('zweikugeln');
  });

  it('winziger, gedeckelter Bonus, bleibt über Speichern und Kernbruch', () => {
    const s = newState();
    const base = computeStats(s).dmg;
    s.curio.found.ring = Date.now();
    s.curio.by.ring = 'Bröselbart';
    expect(computeStats(s).dmg / base).toBeCloseTo(1.005, 5);
    for (const c of CURIOS) s.curio.found[c.id] = 1;
    expect(curioDmg(s)).toBeLessThanOrEqual(1 + CURIO_DMG_MAX + 1e-9);
    const back = deserialize(serialize(s))!;
    expect(Object.keys(back.curio.found).length).toBe(CURIOS.length);
    expect(back.curio.by.ring).toBe('Bröselbart');
    startRun(back);
    expect(Object.keys(back.curio.found).length).toBe(CURIOS.length);
  });

  it('liest kaputte Daten sicher', () => {
    const c = readCurio({ found: { gibtsnicht: 5, ring: 'x' }, next: 'gibtsnicht', last: 'nope' });
    expect(c.found).toEqual({});
    expect(c.next).toBe('');
    expect(readCurio(undefined).found).toEqual({});
  });

  it('Anekdote setzt den Finder-Namen ein', () => {
    const d = CURIOS.find(c => c.id === 'kruemelibur')!;
    expect(curioText(d, 'Krümelchen')).toContain('Krümelchen');
    expect(curioText(d)).not.toContain('{name}');
  });
});
