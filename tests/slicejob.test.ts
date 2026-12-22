import { describe, expect, it } from 'vitest';
import { SLICE_TOTAL, beginSliceFrame, runSlice, type Job } from '../src/world/slicejob';

/** Job aus Schritten von je etwa 1 ms. */
function* work(steps: number): Job<void> {
  for (let i = 0; i < steps; i++) { const t = performance.now(); while (performance.now() - t < 1) { /* rechnen */ } yield; }
}

describe('Bilder in Häppchen', () => {
  it('mehrere Jobs teilen sich ein Budget je Bild', () => {
    const jobs = [work(500), work(500), work(500), work(500)];
    beginSliceFrame();
    const t = performance.now();
    for (const j of jobs) expect(runSlice(j, 10)).toBe(false);
    // allein hätten sie 40 ms gebraucht; dazu je Job höchstens ein Schritt über dem Budget
    expect(performance.now() - t).toBeLessThan(10 * SLICE_TOTAL + 15);
  });
  it('jeder Job kommt auch bei leerem Budget voran und wird fertig', () => {
    const a = work(500), b = work(3);
    let n = 0, done = false;
    while (!done && n++ < 20) { beginSliceFrame(); runSlice(a, 5); runSlice(work(500), 5); done = runSlice(b, 5); }
    expect(done).toBe(true);
  });
});
