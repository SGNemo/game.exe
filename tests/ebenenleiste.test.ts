import { describe, it, expect } from 'vitest';
import { leftText } from '../src/ui/layerbar';
import { Field } from '../src/world/field';

describe('Ebenen-Leiste (Runde 30)', () => {
  it('zeigt gerundete Prozent, nie 0 % solange etwas fehlt', () => {
    expect(leftText(50, 100)).toBe('noch 50 %');
    expect(leftText(100, 100)).toBe('noch 100 %');
    expect(leftText(998, 1000)).toBe('noch 99 %');
    expect(leftText(1, 1000)).toBe('noch 0,1 %');
    expect(leftText(0, 1000)).toBe('geschafft!');
  });
  it('Ebene merkt sich die Höchstzahl, auch über das Speichern', () => {
    const f = new Field(12, 10, 0, 0);
    const start = f.alive;
    expect(f.peak).toBe(start);
    const i = f.hp.findIndex((h, j) => h > 0 && !f.solid[j] && f.counts(j));
    f.kill(i);
    expect(f.alive).toBe(start - 1);
    expect(f.leftShare).toBeCloseTo((start - 1) / start);
    const g = new Field(12, 10, 0, 0, undefined, JSON.parse(JSON.stringify(f.toSave())));
    expect(g.peak).toBe(start);
  });
});
