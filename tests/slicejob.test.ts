import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SLICE_TOTAL, beginSliceFrame, runSlice, type Job } from '../src/world/slicejob';

// Künstliche Uhr: mit der echten schlug der Test fehl, wenn der Prüf-Rechner kurz aussetzte (35 statt 30 ms)
let uhr = 0;
beforeEach(() => { uhr = 1000; vi.spyOn(performance, 'now').mockImplementation(() => uhr); });
afterEach(() => { vi.restoreAllMocks(); });

/** Job aus Schritten von je genau 1 ms. */
function* work(steps: number): Job<void> {
  for (let i = 0; i < steps; i++) { uhr += 1; yield; }
}

describe('Bilder in Häppchen', () => {
  it('mehrere Jobs teilen sich ein Budget je Bild', () => {
    const jobs = [work(500), work(500), work(500), work(500)];
    beginSliceFrame();
    const t = performance.now();
    for (const j of jobs) expect(runSlice(j, 10)).toBe(false);
    // allein hätten sie 40 ms gebraucht; dazu je Job höchstens ein Schritt über dem Budget
    expect(performance.now() - t).toBeLessThanOrEqual(10 * SLICE_TOTAL + jobs.length);
  });
  it('jeder Job kommt auch bei leerem Budget voran und wird fertig', () => {
    const a = work(500), b = work(3);
    let n = 0, done = false;
    while (!done && n++ < 20) { beginSliceFrame(); runSlice(a, 5); runSlice(work(500), 5); done = runSlice(b, 5); }
    expect(done).toBe(true);
  });
});
