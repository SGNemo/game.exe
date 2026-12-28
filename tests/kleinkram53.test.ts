import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { powerEnd } from '../src/world/rewards';
import { cageBars, cageH, cageW } from '../src/world/zoo';

const S = JSON.parse(readFileSync('assets/sprites.json', 'utf8')).sprites;

test('Käfig-Stäbe: Eckpfosten außen, dazwischen Platz fürs Tier', () => {
  for (let w = 4; w < 40; w++) {
    const W = cageW(w), b = cageBars(W);
    expect(b[0]).toBe(1);
    expect(b[b.length - 1]).toBe(W - 3);
    for (let i = 1; i < b.length; i++) expect(b[i] - b[i - 1]).toBeGreaterThanOrEqual(6);
  }
  expect(cageH(4)).toBe(16);
});

test('Kleine Dinge: alle Namen und Bilder sind da', () => {
  expect(Object.keys(S.cage.animations)).toEqual(['cage_block', 'cage_open', 'cage_still', 'cage_empty']);
  expect(S.powerup.animations.pop.frames.length).toBe(6);
  expect(S.kwings.animations.flap.frames.length).toBe(4);
  expect(S.bin_fire.animations.burn.frames.length).toBe(4);
  // das alte Tier-Sheet bestimmt weiter, welche Ruhe-Animationen es gibt
  for (const n of ['fohlen_walk', 'hase_sleep', 'fuchs_sniff', 'himmelswal_look']) {
    const a = S.animal.animations[n];
    expect(a, n).toBeTruthy();
    for (const f of a.frames) expect(f).toBeLessThan(S.animal.frames);
  }
});

test('Powerup endet ohne Blinken: von Bild zu Bild nur kleine Schritte, immer sichtbar', () => {
  let a = powerEnd(8);
  expect(a).toEqual({ warm: 0, breath: 0, show: 1 });
  for (let l = 8; l > 0; l -= 1 / 60) {
    const b = powerEnd(l);
    for (const k of ['warm', 'breath', 'show'] as const) expect(Math.abs(b[k] - a[k])).toBeLessThan(0.05);
    expect(b.show).toBeGreaterThanOrEqual(0.3);
    a = b;
  }
  expect(powerEnd(3).warm).toBe(1);
});
