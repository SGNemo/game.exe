import { describe, expect, it } from 'vitest';
import { grantFirstKrumel } from '../src/data/intro';
import { nextTip } from '../src/data/tutorial';
import { newState } from '../src/state';
import { buildSteps, INTRO_LEN, INTRO_SAY, INTRO_STEPS, introPhase } from '../src/world/intro';

describe('Intro beim ersten Start', () => {
  it('Zeitplan läuft der Reihe nach und endet', () => {
    for (let i = 1; i < INTRO_STEPS.length; i++) expect(INTRO_STEPS[i].at).toBeGreaterThan(INTRO_STEPS[i - 1].at);
    expect(introPhase(0).id).toBe('dawn');
    expect(introPhase(INTRO_LEN + 1).id).toBe('end');
    expect(INTRO_LEN).toBeLessThan(30); // kurz bleiben
  });
  it('wenig Text', () => {
    for (const v of Object.values(INTRO_SAY)) expect(v![0].length).toBeLessThanOrEqual(24);
  });
  it('baut in Stufen', () => {
    expect(buildSteps(0, 7)).toBe(0);
    expect(buildSteps(1, 7)).toBe(1);
    expect(buildSteps(0.5, 4)).toBe(0.5);
  });
  it('der Krümel aus dem Intro ist der erste Arbeiter, Tutorial geht beim Feld weiter', () => {
    const s = newState();
    grantFirstKrumel(s);
    expect(s.upgrades.more).toBe(1);
    expect(s.ore).toBe(0);
    expect(nextTip(s)?.id).toBe('start_feld');
    grantFirstKrumel(s); // zweimal schadet nicht
    expect(s.upgrades.more).toBe(1);
  });
});
