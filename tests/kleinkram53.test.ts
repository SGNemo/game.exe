import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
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
