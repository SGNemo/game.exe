import { describe, expect, it } from 'vitest';
import { betrete, ETAPPE, etappeVon, fixKarte, KARTE_KERN, karteWartet, newKarte, ORTE, reihe, SPALTEN, verbunden, waehlbar, waehle } from '../src/data/stollenkarte';
import { canFeed, feed, fixWurm, FUTTER, meals, newWurm, stepSelfFeed, stepWurm, WURM_KERN, WURM_MEALS, WURM_SEC, WURM_WAIT, wurmArt, wurmLen, wurmOre, wurmPath, wurmSide } from '../src/data/wurm';
import { KERN_WEG } from '../src/data/kernweg';
import { WELT_NEED } from '../src/data/welt';
import { SIDE_CAVES } from '../src/world/scenery';
import { doKernbruch, kernDepth, TIEFBRETT_KERN } from '../src/data/progress';
import { deserialize, newState, serialize } from '../src/state';

describe('Runde 48: Grabwurm', () => {
  it('sechs Mahlzeiten, Futter bestimmt Art und Können', () => {
    const w = newWurm(), mats = { stein: 1e6, zahnrad: 1e6, glibber: 1e6 };
    expect(wurmArt(w)).toBe('jung');
    const len = wurmLen(w), side = wurmSide(w);
    feed(w, mats, 'glibber'); feed(w, mats, 'zahnrad'); feed(w, mats, 'zahnrad');
    expect(wurmArt(w)).toBe('zahnrad');
    expect(wurmLen(w)).toBeGreaterThan(len);
    expect(wurmOre(w)).toBe(1.5);
    while (feed(w, mats, 'stein'));
    expect(wurmSide(w)).toBeGreaterThan(side);
    expect(meals(w)).toBe(WURM_MEALS);
    expect(canFeed(w, mats, 'stein')).toBe(false);
    for (const f of FUTTER) expect(f.cost.length).toBe(WURM_MEALS);
  });
  it('gräbt mit groben und feinen Schritten gleich oft von selbst', () => {
    const run = (dt: number, auto: boolean) => { const w = newWurm(); let t = 0; while (!stepWurm(w, dt, auto)) t += dt; return t; };
    expect(Math.abs(run(0.2, true) - WURM_SEC)).toBeLessThan(0.5);
    expect(Math.abs(run(1 / 60, false) - WURM_SEC - WURM_WAIT)).toBeLessThan(0.5);
  });
  it('frisst nur aus großem Vorrat von selbst', () => {
    const w = newWurm();
    for (let i = 0; i < 5000; i++) expect(stepSelfFeed(w, { stein: 90, zahnrad: 40, glibber: 10 }, 0.2)).toBeNull();
    let got = null;
    for (let i = 0; i < 5000 && !got; i++) got = stepSelfFeed(w, { stein: 400 }, 0.2);
    expect(got).toBe('stein');
  });
  it('Weg bleibt im Feld und trifft das Ziel', () => {
    for (let n = 0; n < 200; n++) {
      const sx = n % 20, sy = (n * 7) % 14, tx = (n * 13) % 20, ty = (n * 5) % 14;
      const p = wurmPath(sx, sy, tx, ty, 40, { x0: 0, x1: 19, rows: 14 }, n);
      for (const [x, y] of p) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(20); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(14); }
      expect(Math.min(...p.map(([x, y]) => Math.hypot(x - tx - 0.5, y - ty - 0.5)))).toBeLessThan(1);
    }
  });
  it('kaputte Stände schaden nicht', () => {
    expect(fixWurm(null)).toBeUndefined();
    expect(meals(fixWurm({ eat: { stein: 99, glibber: 5 }, load: NaN })!)).toBe(WURM_MEALS);
  });
});

describe('Runde 48: Stollenkarte', () => {
  it('drei verschiedene Gegenden je Etappe, nie dieselbe zweimal hintereinander in einer Doppel-Etappe', () => {
    for (let s = 0; s < 50; s++) for (let e = 0; e < 12; e++) {
      const r = reihe(s * 991, e);
      expect(new Set(r).size).toBe(SPALTEN);
      if (e % 2) for (const id of reihe(s * 991, e - 1)) expect(r).not.toContain(id);
    }
  });
  it('jede Gegend hat eine echte Seitenhöhle und ein Plus und Minus', () => {
    for (const o of ORTE) { expect(SIDE_CAVES.some(c => c.id === o.cave), o.id).toBe(true); expect(o.plus && o.minus).toBeTruthy(); }
  });
  it('Wählen nur auf verbundenen Wegen, Ohne-Wahl geht geradeaus', () => {
    const k = newKarte(5);
    expect(waehlbar(k, -1, 1, 0)).toBe(false); // erst Etappe 1
    expect(waehle(k, -1, 0, 0)).toBe(true);
    expect(waehlbar(k, -1, 1, 2)).toBe(false);
    expect(waehle(k, -1, 1, 1)).toBe(true);
    expect(waehlbar(k, 0, 0, 1)).toBe(false); // schon dort
    expect(waehle(k, -1, 0, 2)).toBe(true);
    expect(k.pick).toEqual([2, 1]);
    betrete(k, 3);
    expect(k.pick).toEqual([2, 1, 1, 1]);
    betrete(k, 30, true);
    for (let e = 1; e < k.pick.length; e++) expect(verbunden(k.pick[e - 1], k.pick[e])).toBe(true);
    expect(etappeVon(0)).toBe(-1); expect(etappeVon(1)).toBe(0); expect(etappeVon(1 + ETAPPE)).toBe(1);
    expect(karteWartet({ layers: 0, karte: newKarte(1) })).toBe(true);
    expect(fixKarte({ seed: 3, pick: [1, 9, 'x'] })!.pick).toEqual([1, -1, -1]);
  });
});

describe('Runde 48: jeder Kernbruch bringt etwas', () => {
  it('Vorschau stimmt mit den Regeln überein', () => {
    expect(KERN_WEG.map(k => k.n)).toEqual([1, 2, 3, 4, 5]);
    const n = (icon: string) => KERN_WEG.find(k => k.icon === icon)!.n;
    expect(n('wurm')).toBe(WURM_KERN); expect(n('brett')).toBe(TIEFBRETT_KERN); expect(n('karte')).toBe(KARTE_KERN); expect(n('welt')).toBe(WELT_NEED);
  });
  it('3. Kernbruch schenkt das Tiefbrett', () => {
    const s = newState();
    for (let i = 1; i <= 3; i++) { s.run.maxDepth = kernDepth(s) + 1; doKernbruch(s); expect(s.kern.ups.k_board2 || 0).toBe(i >= 3 ? 1 : 0); }
  });
  it('Wurm und Karte überstehen Speichern', () => {
    const s = newState();
    s.run.wurm = newWurm(); s.run.wurm.eat.stein = 2; s.run.karte = newKarte(7); waehle(s.run.karte, -1, 0, 1);
    const b = deserialize(serialize(s))!;
    expect(b.run.wurm!.eat.stein).toBe(2); expect(b.run.karte!.pick).toEqual([1]);
  });
});
