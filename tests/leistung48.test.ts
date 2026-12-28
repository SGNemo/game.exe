import { beforeAll, describe, expect, it } from 'vitest';
import { RectBatch } from '../src/world/batch';

type R = [number, number, number, number];
class FakePath { r: R[] = []; rect(x: number, y: number, w: number, h: number) { this.r.push([x, y, w, h]); } }
beforeAll(() => { (globalThis as Record<string, unknown>).Path2D ??= FakePath; });

const run = (rects: [string, R][]) => {
  const b = new RectBatch(), out: [string, R[]][] = [];
  for (const [s, r] of rects) b.add(s, ...r);
  const ctx = { fillStyle: '', fill(p: FakePath) { out.push([this.fillStyle, p.r]); } };
  b.flush(ctx as unknown as CanvasRenderingContext2D);
  return out;
};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('RectBatch (Runde 48: Bit-Tabelle statt Set je Lage)', () => {
  it('kein Rechteck geht verloren, in einer Lage überlappt nichts, auch nach dem Leeren', () => {
    for (let n = 0; n < 4; n++) {
      const rects = Array.from({ length: 1500 }, () => [rnd() < 0.5 ? 'a' : 'b', [Math.floor(rnd() * 300) - 150, Math.floor(rnd() * 200) - 100, 1 + Math.floor(rnd() * 9), 1 + Math.floor(rnd() * 9)]] as [string, R]);
      const out = run(rects);
      expect(out.reduce((a, l) => a + l[1].length, 0)).toBe(rects.length);
      for (const [, l] of out) for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) {
        const [x, y, w, h] = l[i], [X, Y, W, H] = l[j];
        if (x < X + W && X < x + w && y < Y + H && Y < y + h) throw new Error('überlappt');
      }
    }
  });
  it('mehr als 32 Rechtecke an einer Stelle: jedes kommt einzeln', () => {
    const out = run(Array.from({ length: 50 }, () => ['a', [0, 0, 2, 2]] as [string, R]));
    expect(out.length).toBe(50);
    expect(out.every(l => l[1].length === 1)).toBe(true);
  });
  it('verstreute Rechtecke teilen sich eine Lage', () => {
    expect(run(Array.from({ length: 400 }, (_, i) => ['a', [i * 9, 0, 2, 2]] as [string, R])).length).toBe(1);
  });
});
