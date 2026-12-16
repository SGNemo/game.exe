import { describe, expect, it } from 'vitest';
import { TOOL_TIERS, swingFrame, toolTier } from '../src/data/tooltiers';
import sprites from '../assets/sprites.json';

const lv = (o: Record<string, number>) => (id: string) => o[id] ?? 0;

describe('Werkzeug-Stufen (nur Optik)', () => {
  it('folgt dem Schmiede-Ausbau', () => {
    expect(toolTier(lv({}))).toBe(0);
    expect(toolTier(lv({ smithy: 1 }))).toBe(1);
    expect(toolTier(lv({ smithy: 1, tool_eisen: 1 }))).toBe(2);
    expect(toolTier(lv({ smithy: 5, tool_eisen: 1 }))).toBe(3);
    expect(toolTier(lv({ tool_panzer: 1 }))).toBe(4);
    expect(toolTier(lv({ tool_glut: 1, smithy: 3 }))).toBe(5);
    expect(toolTier(lv({ tool_glut: 1, smithy: 10 }))).toBe(6);
  });
  it('Schwung: Aufschlag zuerst, dann ausholen', () => {
    expect(swingFrame(0)).toBe(4);
    expect(swingFrame(1)).toBe(0);
    for (let t = 0; t < 0.5; t += 0.01) expect(swingFrame(t + 0.01)).toBeLessThanOrEqual(swingFrame(t));
  });
  it('jede Stufe hat 5 Bilder im Sheet ktool', () => {
    const sh = (sprites as { sprites: Record<string, { animations: Record<string, { frames: number[] }> }> }).sprites.ktool;
    for (const t of TOOL_TIERS) expect(sh.animations[t.id].frames.length).toBe(5);
  });
});
