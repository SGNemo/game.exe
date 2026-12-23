import { describe, expect, it } from 'vitest';
import { SCHLAG_PAUSE, SCHLAG_PAUSE_GROSS, Topf, front, schlagFrei } from '../src/world/wucht';

describe('Wucht (Runde 54)', () => {
  it('kleine Effekte haben ein festes Budget je Sekunde', () => {
    const t = new Topf(4, 3);
    let n = 0;
    for (let i = 0; i < 600; i++) { t.step(1 / 60); if (t.take()) n++; }
    expect(n).toBeGreaterThanOrEqual(39);
    expect(n).toBeLessThanOrEqual(43);
  });
  it('große Treffer kommen einzeln, sehr große dürfen früher', () => {
    expect(schlagFrei(SCHLAG_PAUSE - 0.1, 1)).toBe(false);
    expect(schlagFrei(SCHLAG_PAUSE, 1)).toBe(true);
    expect(schlagFrei(SCHLAG_PAUSE_GROSS, 2)).toBe(true);
    expect(schlagFrei(SCHLAG_PAUSE_GROSS - 0.1, 2)).toBe(false);
  });
  it('die Welle läuft nur nach außen und kommt an', () => {
    let a = 0;
    for (let u = 0; u <= 1; u += 0.05) { const f = front(u); expect(f).toBeGreaterThanOrEqual(a); a = f; }
    expect(front(0)).toBe(0); expect(front(1)).toBe(1);
  });
});
