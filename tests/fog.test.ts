import { describe, expect, it } from 'vitest';
import { FOG_ALPHA, FOG_CAP, LIGHT_REACH_DIST, fogDistance, lightReveal } from '../src/world/fog';

// Feld aus Text: '.' offen, '#' Block, 'x' gesperrt (Seitenstollen ohne Brücke)
function grid(rows: string[]) {
  const cols = rows[0].length, cells = rows.join('');
  return { cols, rows: rows.length, isOpen: (i: number) => cells[i] === '.', canSee: (i: number) => cells[i] !== 'x' };
}

describe('Fog of War', () => {
  it('Gang von oben ist aufgedeckt, 1-2 Blöcke daneben sichtbar, dann dunkel', () => {
    const g = grid([
      '###.######',
      '###.######',
      '###.######',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
    ]);
    const d = fogDistance(g);
    expect(d[1 * 10 + 3]).toBe(0);
    expect(d[1 * 10 + 4]).toBe(1);
    expect(d[1 * 10 + 5]).toBe(2);
    expect(d[9 * 10 + 3]).toBe(FOG_CAP);
    expect(FOG_ALPHA[1]).toBe(0);
    expect(FOG_ALPHA[2]).toBeGreaterThan(0.4); // ab dem zweiten Block wird es schon dunkel
    expect(FOG_ALPHA[FOG_CAP]).toBeGreaterThan(0.9);
    expect(FOG_ALPHA[FOG_CAP]).toBeLessThan(1); // Runde 31: Ferne leicht erahnbar
  });

  it('Oberkante nur am Schacht bekannt, unter dem Dorf-Fels dunkel', () => {
    const g = { ...grid(['#####', '#..##', '#####']), entry: (x: number) => x === 2 };
    const d = fogDistance(g);
    expect(d[2]).toBe(1);
    expect(d[0]).toBe(3);
    // offene Stelle unter dem Fels, nicht mit dem Schacht verbunden: nicht aufgedeckt
    expect(d[1 * 5 + 1]).toBe(3);
  });

  it('verborgene Höhle bleibt dunkel, bis ein Gang sie anschneidet', () => {
    const rows = [
      '#.########',
      '#.########',
      '##########',
      '##########',
      '##########',
      '##########',
      '######...#',
      '######...#',
    ];
    const before = fogDistance(grid(rows));
    expect(before[6 * 10 + 7]).toBeGreaterThanOrEqual(4);
    rows[2] = '#.........'; rows[3] = '#########.'; rows[4] = '#########.'; rows[5] = '#########.'; rows[6] = '######....';
    const after = fogDistance(grid(rows));
    expect(after[6 * 10 + 7]).toBe(0);
  });

  it('gesperrte Seitenstollen werden nicht aufgedeckt', () => {
    // offene Kammer im Stollen (Spalte 0) wird nicht über den Gang aufgedeckt, man sieht nur hinüber
    const g = { cols: 5, rows: 5, isOpen: (i: number) => i % 5 === 2 || (i % 5 === 0 && i >= 15), canSee: (i: number) => i % 5 > 1 };
    const d = fogDistance(g);
    expect(d[2]).toBe(0);
    expect(d[15]).toBe(2);
    expect(d[20]).toBe(2);
  });
});

describe('Fog of War mit Portal', () => {
  it('Portal-Ring deckt seine Höhle auf', () => {
    const g = { ...grid(['#.###', '#.###', '#####', '#####', '#####', '#####', '###..']), extra: [6 * 5 + 3] };
    const d = fogDistance(g);
    expect(d[6 * 5 + 4]).toBe(0);
  });
});

describe('Licht lichtet den Nebel', () => {
  const rows = ['###.######', '###.######', '###.######', '###.######', '###.######', '##########', '##########'];
  const g = grid(rows);
  const d = fogDistance(g);

  it('Licht im Gang macht den Umkreis hell, nach außen weich', () => {
    const lit = lightReveal(10, 7, d, [3.5, 4.5, 4]);
    expect(lit[4 * 10 + 3]).toBe(0);
    expect(lit[4 * 10 + 4]).toBeLessThan(0.2); // der freigelegte Block daneben ist klar
    expect(lit[4 * 10 + 5]).toBeGreaterThan(0.6); // verdeckte Blöcke bleiben auch im Licht versteckt (26.12.)
    expect(lit[4 * 10 + 5]).toBeLessThan(FOG_ALPHA[2]);
    expect(lit[4 * 10 + 6]).toBeGreaterThanOrEqual(lit[4 * 10 + 5]); // weicher Rand
    expect(lit[4 * 10 + 8]).toBe(1); // außerhalb des Radius kein Licht
  });

  it('Licht lichtet nur den Rand, nicht tief in den Nebel', () => {
    const lit = lightReveal(10, 7, d, [3.5, 4.5, 8]);
    for (let i = 0; i < 70; i++) if (d[i] > LIGHT_REACH_DIST) expect(lit[i]).toBe(1);
  });

  it('Lampe in einer unentdeckten Höhle verrät nichts', () => {
    const lit = lightReveal(10, 7, d, [8.5, 6.5, 4]);
    expect(Math.min(...lit)).toBe(1);
  });
});
