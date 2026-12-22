import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { SCENARIOS, parseScenario, scenarioReached, SCENARIO_BY_ID } from '../src/data/scenarios';
import { kernDepth } from '../src/data/progress';

describe('Test-Szenarien (Balancing)', () => {
  it('Namen und Saat lesen', () => {
    expect(parseScenario('mid')).toEqual({ sc: SCENARIO_BY_ID.mid, seed: 1 });
    expect(parseScenario('late3:4')?.seed).toBe(4);
    expect(parseScenario('stand.json')).toBeNull();
    expect(new Set(SCENARIOS.map(x => x.id)).size).toBe(SCENARIOS.length);
  });

  it('erkennt die Stelle im Spielstand', () => {
    const s = newState();
    expect(scenarioReached(s, SCENARIO_BY_ID.early)).toBe(false);
    s.run.maxDepth = 61;
    expect(scenarioReached(s, SCENARIO_BY_ID.mid)).toBe(true);
    expect(scenarioReached(s, SCENARIO_BY_ID.late1)).toBe(false); // noch kein Kernbruch
    expect(scenarioReached(s, SCENARIO_BY_ID.kern)).toBe(false);
    s.run.maxDepth = kernDepth(s);
    expect(scenarioReached(s, SCENARIO_BY_ID.kern)).toBe(true);
    s.kern.count = 1; s.kern.best = 150; s.run.maxDepth = 60;
    expect(scenarioReached(s, SCENARIO_BY_ID.late1)).toBe(true);
    expect(scenarioReached(s, SCENARIO_BY_ID.mid)).toBe(false); // falscher Lauf
    s.kern.best = 250;
    expect(scenarioReached(s, SCENARIO_BY_ID.end)).toBe(false); // Endgame: erst ab 10 Kernbrüchen
    s.kern.count = 11; s.run.maxDepth = 205;
    expect(scenarioReached(s, SCENARIO_BY_ID.end)).toBe(true);
  });

  it('Szenarien kommen in Spiel-Reihenfolge (ein Bot-Lauf speichert sie nacheinander)', () => {
    const L = SCENARIOS.filter(x => x.id !== 'welt1'); // eigener Lauf mit Weltenbruch, kommt zuletzt
    for (let i = 1; i < L.length - 1; i++) expect(L[i].kern).toBeGreaterThanOrEqual(L[i - 1].kern);
  });
});
