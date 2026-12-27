import { describe, expect, it } from 'vitest';
import { schnittY, SCHICHTEN } from '../src/ui/bergschnitt';
import { DECKEN } from '../src/data/schlank';
import { reliefPixel, RELIEF_H } from '../src/world/fernrelief';

describe('Schnitt durch den Berg', () => {
  it('Tiefe geht im Bild nur nach unten, Decken liegen gleich weit auseinander', () => {
    let vor = -1;
    for (let t = 0; t <= 160; t++) { const y = schnittY(t, DECKEN, 140, 50, 190); expect(y).toBeGreaterThanOrEqual(vor); vor = y; }
    expect(schnittY(0, DECKEN, 140, 50, 190)).toBe(50);
    expect(schnittY(140, DECKEN, 140, 50, 190)).toBe(190);
    const ab = DECKEN.map(d => schnittY(d, DECKEN, 140, 50, 190));
    expect(ab[1] - ab[0]).toBeCloseTo(ab[6] - ab[5], 5);
    expect(SCHICHTEN.length).toBe(DECKEN.length + 1);
  });
  it('ferne Berge: Relief nur unter dem Kamm, gleiche Stelle gleiches Bild, Abschnitte passen aneinander', () => {
    const kamm = () => 100, a = reliefPixel(0, 64, kamm), b = reliefPixel(32, 32, kamm);
    for (let i = 0; i < 64 * (RELIEF_H - 100); i++) expect(a[i]).toBe(0);
    for (let y = 0; y < RELIEF_H; y++) for (let x = 0; x < 32; x++) expect(a[y * 64 + 32 + x]).toBe(b[y * 32 + x]);
    expect(new Set(a).size).toBeGreaterThan(3);
  });
});
