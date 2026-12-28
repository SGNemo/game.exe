import { describe, expect, it } from 'vitest';
import { BREAK_COLOR, EXTRA_COLOR, breakStyle, nuggetCount, rimOf, shineOf, takeBreakFx, twinkleArm } from '../src/world/breakfx';

describe('Blockbruch (Runde 40)', () => {
  it('jedes Material hat einen Stil mit wenigen Brocken', () => {
    for (const m of ['soft', 'stone', 'glass', 'magma', 'metal', 'gem', 'wood', 'unbekannt']) {
      const st = breakStyle(m);
      expect(st.chunks).toBeGreaterThan(0);
      expect(st.chunks).toBeLessThanOrEqual(6);
      expect(st.extraN).toBeLessThanOrEqual(5);
      expect(st.bounce).toBeLessThan(1);
    }
  });
  it('Block-Arten erben vom Material und ändern nur Teile', () => {
    expect(breakStyle('stone', 'glut').extra).toBe('embers');
    expect(breakStyle('stone', 'eisen').extra).toBe('sparks');
    expect(breakStyle('stone', 'urgestein').chunks).toBe(5);
  });
  it('Farben sind nie reines Weiß', () => {
    for (const c of [...Object.values(BREAK_COLOR), ...Object.values(EXTRA_COLOR)]) expect(c.toLowerCase()).not.toBe('#ffffff');
    for (const c of Object.values(BREAK_COLOR)) { expect(shineOf(c)).not.toBe('#ffffff'); expect(rimOf(c)).toMatch(/^#[0-9a-f]{6}$/); }
    expect(shineOf('#ffffff')).not.toBe('#ffffff');
  });
  it('Rand ist dunkler als die Farbe', () => {
    const lum = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); };
    for (const c of Object.values(BREAK_COLOR)) expect(lum(rimOf(c))).toBeLessThan(lum(c));
  });
  it('Nuggets nur bei Erz, dick = 2', () => {
    expect(nuggetCount(false, 2)).toBe(0);
    expect(nuggetCount(true, 0)).toBe(1);
    expect(nuggetCount(true, 2)).toBe(2);
  });
  it('Funkeln wächst und schrumpft einmal (kein Blinken)', () => {
    const arms = Array.from({ length: 21 }, (_, k) => twinkleArm(k / 20));
    expect(arms[0]).toBe(0); expect(arms[20]).toBe(0); expect(Math.max(...arms)).toBe(2);
    const top = arms.indexOf(2);
    for (let k = 1; k <= top; k++) expect(arms[k]).toBeGreaterThanOrEqual(arms[k - 1]);
    for (let k = arms.lastIndexOf(2) + 1; k < arms.length; k++) expect(arms[k]).toBeLessThanOrEqual(arms[k - 1]);
  });
  it('Vorrat deckelt die Effekte', () => {
    expect(takeBreakFx(3)).toBe(2);
    expect(takeBreakFx(0.5)).toBeLessThan(0);
  });
});
