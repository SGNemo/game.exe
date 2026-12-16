import { describe, expect, it } from 'vitest';
import { ALL_CAVES, CAVES, SIDE_CAVES, caveIndex, caveMood } from '../src/world/scenery';
import { CaveMap, POCKET_FROM, SUB, caveMix, vnoise2 } from '../src/world/cavemix';
import { WONDERS, WONDER_STEP, wonderSlot, wondersIn } from '../src/world/wonders';

describe('Höhlen: weiche Übergänge und Seitenhöhlen', () => {
  it('Rauschen ist fest und bleibt in 0..1', () => {
    for (let i = 0; i < 200; i++) {
      const v = vnoise2(i * 0.37, i * 0.21, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(vnoise2(i * 0.37, i * 0.21, 5)).toBe(v);
    }
  });
  it('Grenze zweier Höhlen-Arten ist ausgefranst, nicht gerade', () => {
    // um die Grenze Wurzelwerk -> Pilzgarten (3 m) gibt es in einer Reihe beide Arten
    let mixedRows = 0;
    for (let d = 1; d <= 5; d += 0.25) {
      const set = new Set<number>();
      for (let x = -20; x < 20; x += 0.25) set.add(caveMix(x, d));
      if (set.has(0) && set.has(1)) mixedRows++;
    }
    expect(mixedRows).toBeGreaterThan(3);
    // weit weg von jeder Grenze (oben) bleibt es die Höhlen-Art der Tiefe
    for (let x = -20; x < 20; x++) expect(caveMix(x, 0.2)).toBe(0);
  });
  it('Seitenhöhlen liegen neben der Haupthöhle, gehören zur Zone und sind nicht zu häufig', () => {
    expect(SIDE_CAVES.length).toBe(10);
    expect(ALL_CAVES.length).toBe(CAVES.length + SIDE_CAVES.length);
    expect(new Set(ALL_CAVES.map(c => c.id)).size).toBe(ALL_CAVES.length);
    let side = 0, all = 0, wingSide = 0;
    for (let d = POCKET_FROM + 1; d < 200; d += 0.5) for (let x = -16; x < 16; x += 0.5) {
      all++;
      const c = caveMix(x, d);
      if (c >= CAVES.length) side++;
      if (caveMix(x, d, true) >= CAVES.length) wingSide++;
      // die Höhle gehört zur Zone in der Nähe (weicher Übergang darf ein paar Meter überlappen)
      const near = [caveIndex(Math.max(0, d - 5)), caveIndex(d), caveIndex(d + 5)].map(i => CAVES[i].rock);
      expect(near).toContain(ALL_CAVES[c].rock);
    }
    expect(side / all).toBeGreaterThan(0.03);
    expect(side / all).toBeLessThan(0.3);
    expect(wingSide).toBeGreaterThan(side);
    // ganz oben (Anfang) keine Seitenhöhlen
    for (let x = -16; x < 16; x += 0.5) expect(caveMix(x, POCKET_FROM - 1)).toBeLessThan(CAVES.length);
  });
  it('jede Höhlen-Art hat einen Klang (Hall, Echo, Helligkeit)', () => {
    for (const c of ALL_CAVES) {
      const [w, e, t] = caveMood(c);
      expect(w).toBeGreaterThanOrEqual(0); expect(w).toBeLessThanOrEqual(1);
      expect(e).toBeGreaterThanOrEqual(0); expect(e).toBeLessThanOrEqual(1);
      expect(t).toBeGreaterThan(0.4); expect(t).toBeLessThan(1.6);
    }
    // Eishöhle hallt mehr als das Wurzelwerk, Magma ist dumpfer
    const by = (id: string) => caveMood(ALL_CAVES.find(c => c.id === id)!);
    expect(by('eis')[0]).toBeGreaterThan(by('dirt')[0]);
    expect(by('magma')[2]).toBeLessThan(by('eis')[2]);
  });
  it('Höhlen-Karte passt zum Feld und wird nur bei Änderung neu gerechnet', () => {
    const f = { cols: 20, rows: 30, depth0: 10, span: 15, side: (x: number) => (x < 2 ? -1 : 0) };
    const m = new CaveMap().sync(f);
    expect(m.w).toBe(20 * SUB);
    expect(m.h).toBe(30 * SUB);
    const data = m.data;
    m.sync(f);
    expect(m.data).toBe(data);
    m.sync({ ...f, cols: 26 });
    expect(m.data).not.toBe(data);
    for (let y = 0; y < 30; y++) for (let x = 0; x < 26; x++) expect(m.cell(x, y)).toBeLessThan(ALL_CAVES.length);
  });
});

describe('Wunder im Hintergrund', () => {
  it('fest, selten, das erste ist sicher ein Riesen-Skelett', () => {
    const first = wonderSlot(1)!;
    expect(first.def.id).toBe('skelett');
    expect(wonderSlot(0)).toBeNull();
    expect(wonderSlot(5)).toEqual(wonderSlot(5));
    let n = 0;
    for (let k = 2; k < 200; k++) if (wonderSlot(k)) n++;
    expect(n).toBeGreaterThan(40);
    expect(n).toBeLessThan(140);
  });
  it('passen zu ihrer Tiefe, kein Wunder zweimal hintereinander, alle kommen vor', () => {
    const ids = new Set<string>();
    let prev = '';
    for (let k = 1; k < 120; k++) {
      const p = wonderSlot(k);
      if (!p) continue;
      expect(p.depth).toBeGreaterThanOrEqual(k * WONDER_STEP);
      expect(p.depth).toBeLessThan((k + 1) * WONDER_STEP);
      { expect(p.depth).toBeGreaterThanOrEqual(p.def.from); if (p.def.to) expect(p.depth).toBeLessThan(p.def.to); }
      expect(p.def.id).not.toBe(prev);
      prev = p.def.id;
      ids.add(p.def.id);
    }
    expect(ids.size).toBe(WONDERS.length);
    const found = wondersIn(0, 300);
    expect(found.length).toBeGreaterThan(3);
    for (const p of found) expect(p.depth).toBeLessThan(300);
  });
});
