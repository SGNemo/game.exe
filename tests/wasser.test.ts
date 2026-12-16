import { describe, expect, it } from 'vitest';
import { poolLevels, stepWater, waterState, waterTotal, W_CHASM, W_OPEN, W_ROCK, type WaterGrid } from '../src/data/waterflow';

/** Gitter aus Text: # Fels, . offen, | Schlucht */
function grid(rows: string[]): WaterGrid {
  const cols = rows[0].length, cell = new Uint8Array(cols * rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { cell[y * cols + x] = ch === '#' ? W_ROCK : ch === '|' ? W_CHASM : W_OPEN; }));
  return { cols, rows: rows.length, cell };
}
const run = (g: WaterGrid, st: ReturnType<typeof waterState>, sec: number) => { let lost = 0; for (let t = 0; t < sec; t += 1 / 30) lost += stepWater(g, st, 1 / 30); return lost; };

describe('Wasser fließt nach unten (Runde 21)', () => {
  it('fällt durch offene Zellen bis zum nächsten Boden', () => {
    const g = grid(['#.#', '#.#', '#.#', '###', '...']);
    const st = waterState(15);
    st.w[1] = 0.8;
    run(g, st, 2);
    expect(st.w[1]).toBe(0);
    expect(st.w[7]).toBeGreaterThan(0.75); // liegt auf dem Fels in Reihe 3
  });

  it('läuft über eine Kante weiter und versickert ganz unten', () => {
    const g = grid(['...#', '##..', '....']);
    const st = waterState(12);
    st.w[0] = 1;
    const before = waterTotal(st);
    run(g, st, 3);
    // auf dem Zwischenboden bleibt kaum etwas, das meiste ist unten angekommen
    const bottom = st.w[8] + st.w[9] + st.w[10] + st.w[11];
    expect(bottom).toBeGreaterThan(0.5);
    const lost = run(g, st, 300);
    expect(waterTotal(st)).toBeLessThan(0.05);
    expect(lost).toBeGreaterThan(0);
    expect(before).toBeCloseTo(1, 5);
  });

  it('versickert nichts aus dem Nichts: Menge bleibt erhalten bis auf das Versickerte', () => {
    const g = grid(['#....#', '#....#', '#....#', '######']);
    const st = waterState(24);
    st.w[2] = 1; st.w[3] = 1;
    const lost = run(g, st, 5);
    expect(waterTotal(st) + lost).toBeCloseTo(2, 3);
  });

  it('füllt eine Mulde von unten auf, mit flachem Spiegel', () => {
    const g = grid(['#...#', '#...#', '#...#', '#####']);
    const st = waterState(20);
    st.w[1] = 1; st.w[2] = 1; st.w[3] = 1; st.w[7] = 0.5;
    run(g, st, 4);
    // Reihe 2 (über dem Boden) ist fast voll, darüber ein flacher Rest
    expect(st.w[11] + st.w[12] + st.w[13]).toBeGreaterThan(2.5);
    const lv = poolLevels(g, st, 1, new Float32Array(5));
    expect(lv[1]).toBeCloseTo(lv[3], 5);
  });

  it('fällt in eine Schlucht und ist dann weg', () => {
    const g = grid(['..', '.|', '#|']);
    const st = waterState(6);
    st.w[1] = 1;
    run(g, st, 2);
    expect(waterTotal(st)).toBeLessThan(0.01);
  });

  it('kleine Pfütze breitet sich nicht endlos aus', () => {
    const g = grid(['..........', '##########']);
    const st = waterState(20);
    st.w[5] = 0.3;
    run(g, st, 5);
    let wetCells = 0;
    for (let x = 0; x < 10; x++) if (st.w[x] > 0.001) wetCells++;
    expect(wetCells).toBeLessThan(10);
    expect(wetCells).toBeGreaterThan(1);
  });
});
