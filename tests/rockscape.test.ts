import { describe, it, expect } from 'vitest';
import { planMotifs, MOTIF_SIZE, MOTIFS_BY_STIL, FELS_PAL, felsStil, type FelsStil } from '../src/world/rockscape';

function maskFrom(rows: string[]): [Uint8Array, number, number] {
  const cols = rows[0].length, m = new Uint8Array(cols * rows.length);
  rows.forEach((r, y) => [...r].forEach((c, x) => { m[y * cols + x] = c === '#' ? 1 : 0; }));
  return [m, cols, rows.length];
}

describe('Felskulisse (Runde 20)', () => {
  const rows = [
    '..............................',
    '.########.........#######.....',
    '.########.........#######.....',
    '.########....##...#######.....',
    '.....####....##...............',
    '..............................',
    '...##########################.',
    '...##########################.',
    '..............................',
  ];
  const [mask, cols, nrows] = maskFrom(rows);

  it('Motive liegen ganz im Fels und überlappen nie', () => {
    for (const stil of Object.keys(FELS_PAL) as FelsStil[]) {
      const ms = planMotifs(mask, cols, nrows, 3, 40, 0, () => stil);
      const used = new Set<number>();
      for (const m of ms) {
        expect(MOTIF_SIZE[m.id]).toEqual([m.w, m.h]);
        for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) {
          const i = y * cols + x;
          expect(mask[i]).toBe(1);
          expect(used.has(i)).toBe(false);
          used.add(i);
        }
      }
    }
  });

  it('ist fest je Ort (gleiche Lage = gleiche Motive), anderer Ort = anders', () => {
    const a = planMotifs(mask, cols, nrows, 3, 40, 0, () => 'stein');
    const b = planMotifs(mask, cols, nrows, 3, 40, 0, () => 'stein');
    expect(a).toEqual(b);
    const many = [0, 1, 2, 3, 4, 5].map(k => JSON.stringify(planMotifs(mask, cols, nrows, 3 + k * 7, 40 + k * 13, 0, () => 'stein')));
    expect(new Set(many).size).toBeGreaterThan(1);
  });

  it('setzt Motive, lässt aber Ruhe (nicht jede Zelle)', () => {
    let cells = 0, n = 0;
    for (let k = 0; k < 20; k++) for (const m of planMotifs(mask, cols, nrows, k * 11, k * 5, 0, () => 'erde')) { cells += m.w * m.h; n++; }
    expect(n).toBeGreaterThan(20);
    const rock = mask.reduce((a, v) => a + v, 0) * 20;
    expect(cells / rock).toBeLessThan(0.45);
  });

  it('jeder Stil hat Palette und Motive, jedes Gestein einen Stil', () => {
    for (const st of Object.keys(FELS_PAL) as FelsStil[]) {
      expect(FELS_PAL[st]).toHaveLength(6);
      expect(MOTIFS_BY_STIL[st].length).toBeGreaterThan(2);
    }
    for (const r of ['grass', 'dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma', 'deep_kern']) expect(FELS_PAL[felsStil(r, '')]).toBeTruthy();
    expect(felsStil('hardstone', 'eis')).toBe('eis');
  });
});
