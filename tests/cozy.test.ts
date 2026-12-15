import { describe, expect, it } from 'vitest';
import { BAT_DEPTH, BAT_EVERY, FALL_EVERY, LAMP_EVERY, batAt, fallAt, wallLampAt } from '../src/world/cozy';

// Gitter: '#' = Fels, '.' = frei
function grid(rows: string[]) {
  const free = (x: number, y: number) => y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] === '.';
  const rock = (x: number, y: number) => y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] === '#';
  return { free, rock, rows: rows.length };
}

describe('Untergrund gemütlicher (Runde 12, nur Optik)', () => {
  // ein großer, hoher Raum mit Wänden links und rechts
  const room = grid([
    '############',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############',
  ]);

  it('Wandlaternen: nur an genau einer Wand, zeigt zur Wand, selten', () => {
    let n = 0, cells = 0;
    for (let d = 0; d < 400; d++) for (let y = 1; y <= 5; y++) for (let x = 1; x <= 10; x++) {
      const s = wallLampAt(x, y, d * 1000 + y, room.free);
      if (x > 1 && x < 10) expect(s).toBe(0);
      if (s) { n++; expect(s).toBe(x === 1 ? -1 : 1); }
      if (x === 1 || x === 10) cells++;
    }
    expect(n / cells).toBeGreaterThan(0.5 / LAMP_EVERY);
    expect(n / cells).toBeLessThan(2 / LAMP_EVERY);
    // Fels selbst oder ein 1 breiter Schlauch bekommt nie eine
    const tube = grid(['###', '#.#', '#.#', '###']);
    for (let d = 0; d < 300; d++) { expect(wallLampAt(1, 1, d, tube.free)).toBe(0); expect(wallLampAt(0, 1, d, tube.free)).toBe(0); }
  });

  it('Rinnsal: Fels darüber, Länge bis zum Boden, selten', () => {
    let n = 0;
    for (let d = 0; d < 3000; d++) {
      const l = fallAt(4, 1, d, room.free, room.rock, room.rows);
      if (l) { n++; expect(l).toBe(5); }
      expect(fallAt(4, 2, d, room.free, room.rock, room.rows)).toBe(0); // keine Decke darüber
    }
    expect(n / 3000).toBeGreaterThan(0.5 / FALL_EVERY);
    expect(n / 3000).toBeLessThan(2 / FALL_EVERY);
    // zu niedrig (nur 2 frei) = kein Rinnsal
    const low = grid(['#####', '#...#', '#...#', '#####']);
    for (let d = 0; d < 2000; d++) expect(fallAt(2, 1, d, low.free, low.rock, low.rows)).toBe(0);
  });

  it('Fledermäuse: erst ab ihrer Tiefe, nur mit Platz zum Fliegen', () => {
    let n = 0;
    for (let d = 0; d < 3000; d++) {
      if (batAt(4, 1, d, BAT_DEPTH + 1, room.free, room.rock)) n++;
      expect(batAt(4, 1, d, BAT_DEPTH - 1, room.free, room.rock)).toBe(false);
      expect(batAt(1, 1, d, 50, room.free, room.rock)).toBe(false); // direkt an der Wand: kein Platz
    }
    expect(n / 3000).toBeGreaterThan(0.5 / BAT_EVERY);
    expect(n / 3000).toBeLessThan(2 / BAT_EVERY);
  });

  it('fest je Ort: gleiche Eingabe, gleiches Ergebnis', () => {
    for (let d = 0; d < 50; d++) {
      expect(fallAt(3, 1, d, room.free, room.rock, room.rows)).toBe(fallAt(3, 1, d, room.free, room.rock, room.rows));
      expect(wallLampAt(1, 3, d, room.free)).toBe(wallLampAt(1, 3, d, room.free));
    }
  });
});
