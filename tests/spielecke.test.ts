import { describe, it, expect } from 'vitest';
import { ballArc, playBalance, playMult, playOn, playRole, playSlot, playSpotAt, seesawTilt, PLAY_MIN_CREW } from '../src/data/playtime';

describe('Spielecke (Runde 34)', () => {
  it('kostet etwas Tempo: weniger Arbeitszeit, dafür stärker (Gesamt-Balancing: Spiel war zu schnell)', () => {
    expect(playBalance()).toBeGreaterThan(0.88);
    expect(playBalance(0.45)).toBeGreaterThan(0.85);
    expect(playBalance()).toBeLessThan(0.97);
  });
  it('gilt erst ab ein paar Krümeln', () => {
    expect(playOn(PLAY_MIN_CREW - 1)).toBe(false);
    expect(playMult(PLAY_MIN_CREW - 1)).toBe(1);
    expect(playMult(PLAY_MIN_CREW)).toBeGreaterThan(1);
  });
  it('Spielecke braucht drei Zellen Boden und Luft darüber', () => {
    // Reihe 3 offen, Reihe 4 Boden, Reihe 2 offen
    const free = (x: number, y: number) => y <= 3 && x >= 0 && x < 40;
    let n = 0;
    for (let x = 1; x < 39; x++) if (playSpotAt(x, 3, 7, free, 10, false)) n++;
    expect(n).toBeGreaterThan(0);
    // ohne Boden nie
    const air = (x: number, _y: number) => x >= 0 && x < 40;
    for (let x = 1; x < 39; x++) expect(playSpotAt(x, 3, 7, air, 10, true)).toBe(false);
    // nie zwei direkt nebeneinander
    for (let x = 1; x < 38; x++) expect(playSpotAt(x, 3, 7, free, 10, true) && playSpotAt(x + 1, 3, 7, free, 10, true)).toBe(false);
  });
  it('Rollen und Plätze', () => {
    expect(playRole(0)).toBe('wippe');
    expect(playRole(3)).toBe('ball');
    expect(playRole(6)).toBe('fangen');
    expect(playSlot(0, 0)).toBeLessThan(0);
    expect(playSlot(1, 0)).toBeGreaterThan(0);
    for (let t = 0; t < 10; t += 0.3) expect(Math.abs(playSlot(5, t))).toBeLessThanOrEqual(28);
  });
  it('Wippe und Ball bleiben im Rahmen', () => {
    for (let t = 0; t < 10; t += 0.1) {
      const s = seesawTilt(true, true, t);
      expect(Math.abs(s)).toBeLessThanOrEqual(1);
      const b = ballArc(t);
      expect(b.q).toBeGreaterThanOrEqual(0); expect(b.q).toBeLessThanOrEqual(1);
      expect(b.h).toBeGreaterThanOrEqual(0); expect(b.h).toBeLessThanOrEqual(10);
    }
    expect(seesawTilt(true, false, 0)).toBe(-1);
    expect(seesawTilt(false, true, 0)).toBe(1);
  });
});
