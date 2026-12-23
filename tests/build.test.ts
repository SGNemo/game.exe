import { describe, expect, it } from 'vitest';
import { Field, type SpecialChances } from '../src/world/field';
import { buildStats, markShare } from '../src/data/build';
import { newState, deserialize, serialize } from '../src/state';
import { computeStats } from '../src/stats';
import { UPGRADES } from '../src/data/upgrades';

const chances = (rock = true, caves = 4, trees = 2): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0, coin: 0.01, treasure: 0.01, giga: 0.012, veins: 1.6, oreTiers: 3,
  structure: { rock, caves, trees },
});

/** Von oben (Reihe 0) aus durch Graben erreichbare Zellen: alles außer Fels. */
function reachable(f: Field): boolean {
  const N = f.cols * f.rows, seen = new Uint8Array(N), q: number[] = [];
  for (let x = 0; x < f.cols; x++) if (!f.solid[x]) { seen[x] = 1; q.push(x); }
  for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && !f.solid[j]) { seen[j] = 1; q.push(j); }
  for (let i = 0; i < N; i++) if (!f.solid[i] && !seen[i]) return false;
  return true;
}

describe('Feld-Struktur', () => {
  it('Fels, Höhlen und Bäume entstehen, alles bleibt erreichbar', () => {
    let rock = 0, trees = 0, caves = 0;
    for (let n = 0; n < 40; n++) {
      const f = new Field(48, 28, 3, 60, chances());
      expect(reachable(f)).toBe(true);
      for (let i = 0; i < f.hp.length; i++) {
        if (f.solid[i]) { rock++; expect(f.y(i)).toBeGreaterThanOrEqual(2); expect(f.maxHp[i]).toBe(Infinity); }
        if (f.special[i] === 'tree') { trees++; expect(f.solid[i]).toBe(false); expect(f.hp[i]).toBeGreaterThan(0); }
        if (f.hp[i] <= 0 && !f.solid[i]) caves++;
      }
      // Fels zählt nicht als Block
      expect(f.alive).toBe(f.hp.filter((h, i) => h > 0 && !f.solid[i]).length);
    }
    expect(rock / 40).toBeGreaterThan(20);
    expect(rock / 40).toBeLessThan(48 * 28 * 0.25);
    expect(trees).toBeGreaterThan(40);
    expect(caves).toBeGreaterThan(100);
  });

  it('erste Ebene: kein Fels', () => {
    const f = new Field(20, 10, 0, 0, chances(false, 1, 1));
    expect(f.solid.some(Boolean)).toBe(false);
  });

  it('Fels nimmt keinen Schaden und bricht nie', () => {
    const f = new Field(48, 28, 3, 60, chances());
    const i = f.solid.indexOf(true);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(f.damage(i, 1e300)).toBe(false);
    const before = f.alive;
    f.kill(i);
    expect(f.alive).toBe(before);
    expect(f.isOpen(i)).toBe(false);
    expect(f.calcExposed(i)).toBe(false);
  });

  it('Speichern und Laden behält Fels, Aufbauten und Markierungen', () => {
    const f = new Field(48, 28, 3, 60, chances());
    const open = f.hp.findIndex((h, i) => h <= 0 && !f.solid[i]);
    f.build[open] = 1;
    const mark = f.hp.findIndex((h, i) => h > 0 && !f.solid[i]);
    f.marks.push(mark);
    const save = JSON.parse(JSON.stringify(f.toSave()));
    const g = new Field(save.cols, save.rows, save.layer, save.depth0, undefined, save);
    expect(g.solid).toEqual(f.solid);
    expect(g.build[open]).toBe(1);
    expect(g.marks).toEqual([mark]);
    expect(g.alive).toBe(f.alive);
    for (let i = 0; i < f.hp.length; i++) if (f.solid[i]) expect(g.maxHp[i]).toBe(Infinity);
  });

  it('Vergrößern behält Struktur und bleibt erreichbar', () => {
    // Fester Zufall: mit freiem Zufall schlug der alte Vergleich der Fels-Anzahl in etwa 1 von 100 Läufen fehl. Der alte
    // Feldrand wird beim Wachsen mit Absicht neu gebildet, gezählt wird deshalb nur der Fels im Inneren.
    const echt = Math.random;
    let vorher = 0, behalten = 0;
    try {
      let z = 20251222;
      Math.random = () => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return z / 4294967296; };
      for (let n = 0; n < 40; n++) {
        const f = new Field(40, 24, 3, 60, chances());
        const alt = f.solid.slice(), rand = Array.from(f.edge);
        f.resize(46, 27, chances());
        expect(f.solid.length).toBe(46 * 27);
        expect(f.build.length).toBe(46 * 27);
        expect(reachable(f)).toBe(true);
        for (let i = 0; i < alt.length; i++) if (alt[i] && !rand[i]) {
          vorher++;
          if (f.solid[Math.floor(i / 40) * 46 + (i % 40) + 3]) behalten++; // 3 neue Spalten links
        }
      }
    } finally { Math.random = echt; }
    expect(vorher).toBeGreaterThan(500);
    expect(behalten / vorher).toBeGreaterThan(0.9);
  });
});

describe('Holz und Bauen', () => {
  it('Materialien starten leer und überleben Speichern', () => {
    const s = newState();
    expect(s.mats).toEqual({});
    s.mats.holz = 12;
    const t = deserialize(serialize(s))!;
    expect(t.mats.holz).toBe(12);
    const old = deserialize(JSON.stringify({ ...s, mats: undefined }))!;
    expect(old.mats).toEqual({});
  });

  it('Bau-Upgrades haben Höchststufen und sinnvolle Werte', () => {
    for (const u of UPGRADES.filter(u => u.group === 'Bauen')) {
      expect(u.max).toBeGreaterThan(0);
      expect(u.effect(0).length).toBeGreaterThan(0);
      expect(u.effect(u.max!).length).toBeGreaterThan(0);
    }
    const L0 = buildStats(() => 0, 0);
    expect(L0.ladder).toBe(0);
    expect(L0.marks).toBe(1); // Runde 5: eine Markierung geht immer (Klick)
    expect(L0.rock).toBe(false);
    const L5 = buildStats(() => 5, 3);
    expect(L5.ladder).toBeGreaterThan(1);
    expect(L5.rock).toBe(true);
    expect(markShare(5)).toBeLessThan(1);
  });

  it('Feld fängt klein an und wächst langsam bis zur vollen Größe (Runde 9)', () => {
    const s = newState();
    const st0 = computeStats(s);
    expect(st0.fieldCols * st0.fieldRows).toBeLessThanOrEqual(60);
    s.run.layers = 5;
    const st5 = computeStats(s);
    expect(st5.fieldCols).toBeLessThan(48);
    s.run.layers = 20;
    const st = computeStats(s);
    expect(st.fieldCols).toBe(48);
    expect(st.fieldRows).toBe(28);
  });
});

describe('Holz geht nicht aus', () => {
  it('ein Stumpf treibt neu aus: Baum mit Holz, zählt aber nicht für „Ebene geschafft“', () => {
    let f = new Field(48, 28, 3, 60, chances());
    for (let n = 0; n < 20 && !f.special.includes('tree'); n++) f = new Field(48, 28, 3, 60, chances());
    const i = f.special.indexOf('tree');
    expect(i).toBeGreaterThanOrEqual(0);
    const alive = f.alive;
    f.kill(i);
    expect(f.alive).toBe(alive - 1);
    f.build[i] = 4; // Stumpf
    expect(f.regrowTree(i)).toBe(true);
    expect(f.special[i]).toBe('tree');
    expect(f.hp[i]).toBeGreaterThan(0);
    expect(f.alive).toBe(alive - 1);
    f.countAlive();
    expect(f.alive).toBe(alive - 1);
    f.kill(i);
    expect(f.alive).toBe(alive - 1);
    expect(f.regrowTree(i)).toBe(true); // geht nur auf offener Zelle
    expect(f.regrowTree(i)).toBe(false);
  });
  it('nach dem Kernbruch gibt es Holz für ein paar Brücken, wenn die Expedition frei ist', async () => {
    const { doKernbruch, KERN_DEPTH } = await import('../src/data/progress');
    const { EXP_START_WOOD } = await import('../src/data/build');
    const { bridgeCost } = await import('../src/data/expedition');
    const s = newState();
    s.unlocked.expedition = 1;
    s.run.maxDepth = KERN_DEPTH; s.totals.maxDepth = KERN_DEPTH;
    s.mats.holz = 0;
    doKernbruch(s);
    expect(s.mats.holz).toBe(EXP_START_WOOD);
    expect(EXP_START_WOOD).toBeGreaterThanOrEqual(2 * bridgeCost(7, 0).holz - 5);
  });
});

describe('Verlorene Bauten (Runde 23)', () => {
  it('Leiter an der Wand mit Boden bleibt, frei hängende und Brücke ins Leere verschwinden', async () => {
    const { lostBuilds } = await import('../src/world/build');
    const { LADDER, BRIDGE } = await import('../src/world/field');
    const f = new Field(20, 10, 0, 0, chances(false, 0, 0));
    f.solid.fill(0 as never); f.special.fill('' as never); f.build.fill(0);
    // Raum x 2..12, y 2..7 aushöhlen (Rest bleibt Block)
    for (let y = 2; y <= 7; y++) for (let x = 2; x <= 12; x++) f.hp[f.at(x, y)] = 0;
    for (let y = 5; y <= 7; y++) f.build[f.at(2, y)] = LADDER; // an der Wand, Boden darunter
    for (let y = 3; y <= 5; y++) f.build[f.at(7, y)] = LADDER; // mitten im Raum, in der Luft
    for (let x = 9; x <= 10; x++) f.build[f.at(x, 4)] = BRIDGE; // beide Enden Luft
    const lost = new Set(lostBuilds(f));
    expect([5, 6, 7].some(y => lost.has(f.at(2, y)))).toBe(false);
    expect([3, 4, 5].every(y => lost.has(f.at(7, y)))).toBe(true);
    expect(lost.has(f.at(9, 4)) && lost.has(f.at(10, 4))).toBe(true);
  });
});

describe('Krümel-Animation (Runde 27)', () => {
  it('Graben schwingt weich, Atmen nur in Ruhe, Schritt-Tempo gedeckelt', async () => {
    const { lungeCurve, restBreath, strideRate, STRIDE_MAX } = await import('../src/world/game');
    expect(lungeCurve(1)).toBeCloseTo(0);
    expect(lungeCurve(0)).toBe(0);
    expect(lungeCurve(0.5)).toBeCloseTo(1);
    for (let p = 0; p <= 1; p += 0.05) expect(lungeCurve(p)).toBeGreaterThanOrEqual(0);
    expect(restBreath('walk', 1, 0)).toBe(0);
    for (let t = 0; t < 6; t += 0.1) expect(Math.abs(restBreath('sleep', t, 0))).toBeLessThanOrEqual(0.6);
    expect(strideRate(10000)).toBe(STRIDE_MAX);
  });
});
