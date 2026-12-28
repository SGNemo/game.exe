import { describe, expect, it } from 'vitest';
import { Field, type SpecialChances } from '../src/world/field';
import { bodyPixels, findGroups, formIsFree, FORM_MAX, FORM_MIN, M_B, M_L, M_R, M_T, ORE_PAL, pickShape, SHAPES } from '../src/world/oreforms';
import { VEIN_ORES } from '../src/world/field';
import { ZONES } from '../src/data/zones';

const chances = (extra: Partial<SpecialChances> = {}): SpecialChances => ({
  gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0,
  veins: 0, oreTiers: 3, zoneShare: 0, ...extra,
});

/** leeres Feld (kein Erz) und eine Form von Hand setzen */
function withForm(cells: [number, number][]) {
  const f = new Field(12, 10, 1, 10, chances({ ultra: false }), undefined, 10);
  for (let i = 0; i < f.hp.length; i++) { f.vein[i] = ''; f.special[i] = ''; }
  for (const [x, y] of cells) { const i = f.at(x, y); f.vein[i] = 'iron'; f.density[i] = 1; f.shape[i] = 7; }
  f.buildForms();
  return f;
}

describe('Erz-Formen (Runde 19)', () => {
  it('Formen-Bibliothek: jede Form hängt zusammen und wird gedreht', () => {
    for (const s of SHAPES) {
      const set = new Set(s.cells.map(c => c.join()));
      const seen = new Set([s.cells[0].join()]), q = [s.cells[0]];
      for (let h = 0; h < q.length; h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = [q[h][0] + dx, q[h][1] + dy].join();
        if (set.has(k) && !seen.has(k)) { seen.add(k); q.push([q[h][0] + dx, q[h][1] + dy]); }
      }
      expect(seen.size, s.id).toBe(s.cells.length);
    }
    let r = 0.1;
    const rnd = () => (r = (r * 9301 + 0.4927) % 1);
    for (let n = 0; n < 50; n++) {
      const p = pickShape(rnd);
      expect(Math.min(...p.cells.map(c => c[0]))).toBe(0);
      expect(Math.min(...p.cells.map(c => c[1]))).toBe(0);
    }
  });

  it('Gruppen ab FORM_MIN, große werden in zusammenhängende Stücke geteilt', () => {
    const cols = 20, rows = 3;
    const key = (i: number) => (Math.floor(i / cols) === 1 ? 'a' : i === 0 || i === 1 ? 'b' : '');
    const g = findGroups(cols, rows, key);
    expect(g.every(c => c.length >= FORM_MIN && c.length <= FORM_MAX)).toBe(true);
    expect(g.reduce((s, c) => s + c.length, 0)).toBe(20); // Reihe 1 ganz, das Paar oben nicht
  });

  it('frei, wenn genug vom Rand offen ist', () => {
    // 2x2 in der Mitte eines 6x6: Rand = 8 Zellen
    const cells = [14, 15, 20, 21];
    expect(formIsFree(cells, 6, 6, () => false)).toBe(false);
    const open = new Set([8, 9, 13, 16]);
    expect(formIsFree(cells, 6, 6, j => open.has(j))).toBe(true);
  });

  it('jedes Erz hat Farben; Brocken laufen an gleichen Nachbarn nahtlos bis zum Rand', () => {
    for (const o of [...VEIN_ORES, ...ZONES.map(z => z.ore)]) expect(ORE_PAL[o], o).toBeTruthy();
    const a = bodyPixels('gold', 1, M_R, 3)!, b = bodyPixels('gold', 1, M_L, 9)!;
    const op = (px: Uint8ClampedArray, x: number, y: number) => px[(y * 16 + x) * 4 + 3] === 255;
    for (let y = 0; y < 16; y++) expect(op(a, 15, y), `Zeile ${y}`).toBe(op(b, 0, y));
    const c = bodyPixels('gold', 1, M_B, 1)!, d = bodyPixels('gold', 1, M_T, 4)!;
    for (let x = 0; x < 16; x++) expect(op(c, x, 15)).toBe(op(d, x, 0));
    // schmal (Wunsch der Person): ein Paar füllt höchstens gut die Hälfte der Zelle
    let n = 0; for (let k = 0; k < 256; k++) if (a[k * 4 + 3] === 255) n++;
    expect(n).toBeLessThan(150);
    // freie Seite: Rand-Pixel bleiben Gestein
    expect(op(a, 0, 0)).toBe(false);
    expect(bodyPixels('stone', 1, M_R, 0)).toBeNull();
  });

  it('erst freigraben, dann gemeinsame Härte und am Stück zersplittern', () => {
    const f = withForm([[4, 4], [5, 4], [4, 5], [5, 5], [6, 5]]);
    const cells = [f.at(4, 4), f.at(5, 4), f.at(4, 5), f.at(5, 5), f.at(6, 5)];
    const id = f.formOf(cells[0]);
    expect(id).toBeGreaterThanOrEqual(0);
    expect(cells.every(c => f.formOf(c) === id)).toBe(true);
    expect(f.isLocked(cells[0])).toBe(true);
    expect(f.counts(cells[0])).toBe(true); // zählt für die Ebene
    expect(f.damage(cells[0], 1e99)).toBe(false);
    // Rand freilegen
    for (const [x, y] of [[4, 3], [5, 3], [3, 4], [6, 4], [3, 5], [7, 5]]) f.kill(f.at(x, y));
    expect(f.isLocked(cells[0])).toBe(false);
    expect(f.formsFreed).toContain(id);
    const total = cells.reduce((s, c) => s + f.maxHp[c], 0);
    expect(f.damage(cells[2], total * 0.5)).toBe(false);
    expect(cells.every(c => Math.abs(f.hp[c] / f.maxHp[c] - 0.5) < 1e-6)).toBe(true); // Risse wachsen gemeinsam
    expect(f.damage(cells[4], total * 0.51)).toBe(true);
    const left = f.dissolveForm(id);
    expect(left.length).toBe(5);
    expect(cells.every(c => f.form[c] === -1)).toBe(true);
  });

  it('Sicherheitsnetz: steht nur noch eine geschlossene Form, wird sie frei', () => {
    const f = withForm([[5, 5], [6, 5], [5, 6], [6, 6]]);
    const c = f.at(5, 5);
    expect(f.formClosed(c)).toBe(true);
    // alles andere abbauen (die Form bleibt eingeschlossen von... nichts mehr)
    for (let i = 0; i < f.hp.length; i++) if (f.form[i] < 0 && f.isAlive(i) && !f.solid[i] && f.counts(i)) f.kill(i);
    expect(f.formClosed(c)).toBe(false);
  });

  it('nur gesetzte Formen verbinden sich (gleiches Erz nebeneinander ohne Form bleibt einzeln)', () => {
    const f = withForm([[2, 2], [3, 2], [2, 3], [3, 3]]);
    const a = f.at(5, 5), b = f.at(6, 5), c = f.at(7, 5), d = f.at(8, 5);
    for (const i of [a, b, c, d]) { f.vein[i] = 'iron'; f.shape[i] = -1; }
    f.buildForms();
    expect(f.formOf(a)).toBe(-1);
    expect(f.formOf(f.at(2, 2))).toBeGreaterThanOrEqual(0);
    // Spielstand: Formen bleiben erhalten
    const g = new Field(f.cols, f.rows, 1, 10, undefined, f.toSave());
    expect(g.shape[f.at(2, 2)]).toBe(7);
    expect(g.formOf(f.at(3, 3))).toBeGreaterThanOrEqual(0);
  });

  it('erzeugte Felder: Formen kommen vor, keine hängt fest', () => {
    // Feste Zufallszahlen (Runde 36): Formen sind seit Runde 21/23 seltener (im Schnitt ~0,6 je Feld),
    // mit echtem Zufall lag die Summe über 20 Felder manchmal unter der Grenze -> Test war wacklig.
    const real = Math.random;
    let seed = 7;
    Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    let forms = 0;
    try {
    for (let n = 0; n < 40; n++) {
      const f = new Field(34, 22, 3, 60, chances({ veins: 1.6, oreTiers: 5, structure: { rock: true, caves: 3, trees: 1 }, blocks: 1 }), undefined, 12);
      forms += f.forms.length;
      for (const fm of f.forms) {
        expect(fm.cells.length).toBeGreaterThanOrEqual(FORM_MIN);
        const ore = f.vein[fm.cells[0]];
        expect(fm.cells.every(c => f.vein[c] === ore && f.isAlive(c))).toBe(true);
      }
    }
    } finally { Math.random = real; }
    expect(forms).toBeGreaterThan(5);
  });

  it('Verbindungen mal dünn, mal dick: jede Breite bleibt an der Kante nahtlos, dick ist breiter als dünn', () => {
    const width: number[] = [];
    for (let w = 0; w < 3; w++) {
      const a = bodyPixels('gold', 1, M_R, 3, 16, w << 2)!, b = bodyPixels('gold', 1, M_L, 9, 16, w)!;
      let n = 0;
      for (let y = 0; y < 16; y++) {
        expect(a[(y * 16 + 15) * 4 + 3] === 255).toBe(b[(y * 16) * 4 + 3] === 255);
        if (a[(y * 16 + 15) * 4 + 3] === 255) n++;
      }
      width.push(n);
    }
    expect(width[0]).toBeLessThan(width[2]);
  });
});

describe('Form versperrt den Schacht (Runde 47)', () => {
  const quer: [number, number][] = [[4, 0], [5, 0], [6, 0], [7, 0], [8, 0]];
  it('geht auf, wenn man sonst nirgends graben kann', () => {
    const f = withForm(quer), i = f.at(6, 0);
    if (f.solid.some((v, j) => v && j < f.cols)) f.solid.fill(0 as never);
    f.forms[f.formOf(i)].open = false;
    expect(f.formClosed(i)).toBe(true);
    expect(f.openBlockingForms()).toBe(true);
    expect(f.formClosed(i)).toBe(false);
  });
  it('bleibt zu, solange daneben ein Block frei ist', () => {
    const f = withForm(quer.slice(0, 4)), i = f.at(6, 0);
    f.forms[f.formOf(i)].open = false;
    expect(f.isAlive(f.at(8, 0)) && !f.solid[f.at(8, 0)]).toBe(true);
    expect(f.openBlockingForms()).toBe(false);
    expect(f.formClosed(i)).toBe(true);
  });
});
