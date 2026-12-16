import { describe, expect, it } from 'vitest';
import { houseGlow, windowLight, windowsOf, type HouseView } from '../src/world/houselife';

const view = (o: Partial<HouseView> = {}): HouseView => ({
  x: 100, n: 3, style: 'a', floors: 2, tier: 3, warm: false, night: 0, wind: 0, t: 50, h: 12345, side: 1, half: 12, top: -64, ...o,
});

describe('Häuser-Leben (nur Optik)', () => {
  it('kennt die Fenster je Stockwerk', () => {
    expect(windowsOf(view()).length).toBe(1 + 2 * 2);
    expect(windowsOf(view({ style: 'h', floors: 3 })).length).toBe(3);
    for (const w of windowsOf(view())) { expect(w.y).toBeLessThan(0); expect(Math.abs(w.x - 100)).toBeLessThanOrEqual(16); }
  });
  it('tagsüber kein eigenes Licht, bewohnte Häuser immer warm', () => {
    expect(windowLight(view({ night: 0 }), 0)).toBe(0);
    expect(windowLight(view({ warm: true }), 2)).toBe(1);
  });
  it('nachts gehen Lichter an, ohne Zufall (gleiche Zeit = gleiches Bild)', () => {
    let on = 0;
    for (let t = 0; t < 600; t += 5) on += houseGlow(view({ night: 1, t }));
    expect(on).toBeGreaterThan(0);
    expect(houseGlow(view({ night: 1, t: 77 }))).toBe(houseGlow(view({ night: 1, t: 77 })));
  });
});
