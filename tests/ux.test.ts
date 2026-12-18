import { describe, expect, it } from 'vitest';
import { countCrew, crewState } from '../src/ui/status';
import { isNewer, BUILD } from '../src/version';
import { uiScaleFor, uiSizeLabel } from '../src/ui/display';

const k = (mode: 'work' | 'tobed' | 'sleep' | 'break' | 'dead' | 'flee' | 'carry', o: { huntOn?: boolean; rest?: number; target?: number } = {}) =>
  ({ mode, huntOn: o.huntOn, rest: o.rest ?? 0, target: o.target ?? 5 });

describe('Krümel-Status', () => {
  it('ordnet Zustände richtig zu', () => {
    expect(crewState(k('work'))).toBe('work');
    expect(crewState(k('work', { target: -1 }))).toBe('wait');
    expect(crewState(k('work', { rest: 2 }))).toBe('rest');
    expect(crewState(k('sleep'))).toBe('rest');
    expect(crewState(k('tobed'))).toBe('rest');
    expect(crewState(k('break'))).toBe('rest');
    expect(crewState(k('work', { huntOn: true, target: -1 }))).toBe('fight');
    expect(crewState(k('flee'))).toBe('flee');
    expect(crewState(k('dead'))).toBe('grave');
    expect(crewState(k('carry'))).toBe('carry');
  });
  it('zählt alle Krümel genau einmal', () => {
    const list = [k('work'), k('work'), k('sleep'), k('dead'), k('work', { huntOn: true }), k('carry')];
    const n = countCrew(list);
    expect(n).toEqual({ work: 2, carry: 1, rest: 1, wait: 0, fight: 1, flee: 0, grave: 1 });
    expect(Object.values(n).reduce((a, b) => a + b, 0)).toBe(list.length);
  });
});

describe('Version', () => {
  it('erkennt neue Versionen nur bei anderer Kennung', () => {
    expect(isNewer(null)).toBe(false);
    expect(isNewer({ version: '1' })).toBe(false);
    // im Test läuft kein Vite-Build: Kennung „dev“ meldet nie ein Update
    if (BUILD.id === 'dev') expect(isNewer({ id: 'abc' })).toBe(false);
    else {
      expect(isNewer({ id: BUILD.id })).toBe(false);
      expect(isNewer({ id: BUILD.id + 'x' })).toBe(true);
    }
  });
});

describe('UI-Größe', () => {
  it('Regler-Stufen ändern die Größe gleichmäßig, mit Grenze', () => {
    expect(uiScaleFor(2560, 1440, 0)).toBe(2);
    expect(uiScaleFor(2560, 1440, 1)).toBe(2.5);
    expect(uiScaleFor(2560, 1440, 0.5)).toBe(2.25);
    expect(uiScaleFor(2560, 1440, -2)).toBe(1);
    expect(uiScaleFor(2560, 1440, 4)).toBeLessThanOrEqual(3.5);
    expect(uiScaleFor(1280, 720, -2)).toBe(0.75);
    expect(uiScaleFor(1600, 900, 0)).toBe(1.25); // Leiste, Knopfreihe und HUD passen nebeneinander
    expect(uiScaleFor(1920, 1080, 0)).toBe(1.5);
    expect(uiSizeLabel(2560, 1440, 0)).toContain('100');
    expect(uiSizeLabel(2560, 1440, 1)).toBe('125 %');
  });
});
