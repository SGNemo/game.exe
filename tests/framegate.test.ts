import { describe, expect, it } from 'vitest';
import { FrameGate } from '../src/ui/display';

const run = (hz: number, cap: number, sec = 10) => {
  const g = new FrameGate();
  let n = 0;
  for (let i = 0; i < hz * sec; i++) if (g.pass(i * (1000 / hz), cap)) n++;
  return n / sec;
};

describe('Bildraten-Bremse', () => {
  it('lässt auf 60 Hz jedes Bild durch', () => { expect(run(60, 60)).toBeCloseTo(60, 0); });
  it('macht aus 144 Hz im Schnitt 60 Bilder', () => { expect(Math.abs(run(144, 60) - 60)).toBeLessThan(1.5); });
  it('macht aus 120 Hz genau jedes 2. Bild', () => { expect(run(120, 60)).toBeCloseTo(60, 0); });
  it('30 Bilder auf 60 Hz', () => { expect(Math.abs(run(60, 30) - 30)).toBeLessThan(1); });
  it('ohne Grenze jedes Bild', () => { expect(run(144, 0)).toBeCloseTo(144, 0); });
});
