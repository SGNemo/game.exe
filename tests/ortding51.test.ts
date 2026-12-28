import { describe, expect, it } from 'vitest';
import { BLUME, blumeDmg, DING, fixDing, newDing, nutzen, shiftDing, WURZEL, wurzelHolz, wurzelSchritt } from '../src/data/ortding';
import { ORT_BY_ID, ORTE } from '../src/data/stollenkarte';
import { newWurm } from '../src/data/wurm';
import { deserialize, newState, serialize } from '../src/state';
import { wurzelBild } from '../src/world/wurzelart';
import sprites from '../assets/sprites.json';

describe('Runde 51: jede Gegend hat etwas Eigenes', () => {
  it('jede Gegend hat Name, Kurztext und Erklärung, alle verschieden', () => {
    for (const o of ORTE) expect(DING[o.id].name && DING[o.id].kurz && DING[o.id].text, o.id).toBeTruthy();
    expect(new Set(ORTE.map(o => DING[o.id].kurz)).size).toBe(ORTE.length);
    for (const o of ORTE) expect(DING[o.id].kurz.length).toBeLessThan(36);
  });
  it('alle Bilder sind da', () => {
    const an = (sprites as unknown as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites.ortding.animations;
    for (const a of ['kaefer', 'kaefer_flug', 'gelege', 'pilz', 'rune', 'fass', 'blume', 'kessel', 'kessel_voll', 'truhe']) expect(an[a], a).toBeTruthy();
  });
  it('Wurzel geht nur gerade, nie zurück, umgeht Fels und kommt nach unten', () => {
    const fels = new Set(['5,4', '6,4', '4,4']);
    for (let s = 0; s < 40; s++) {
      const p: [number, number][] = [[5, 0]];
      for (let n = 0; n < WURZEL.len; n++) {
        const q = wurzelSchritt(p, (x, y) => x >= 0 && x < 12 && y < 20 && !fels.has(`${x},${y}`), (s * 0.37 + n * 0.618) % 1);
        if (!q) break;
        const [a, b] = p[p.length - 1];
        expect(Math.abs(q[0] - a) + Math.abs(q[1] - b)).toBe(1);
        expect(q[1]).toBeGreaterThanOrEqual(b);
        expect(fels.has(`${q}`)).toBe(false);
        p.push(q);
      }
      expect(p[p.length - 1][1]).toBeGreaterThan(8);
      expect(new Set(p.map(String)).size).toBe(p.length);
    }
  });
  it('Wurzel-Bild: Pixel im Rahmen, dunkler Rand, Blüte nur am Ende', () => {
    const p: [number, number][] = [[3, 0], [3, 1], [4, 1], [4, 2], [4, 3]];
    const a = wurzelBild(p, 5), b = wurzelBild(p, 5, 1, true);
    expect(a.px.length).toBe(a.w * a.h);
    expect(a.px).toContain('#120c1c');
    expect(a.px).not.toContain('#ffd980');
    expect(b.px).toContain('#ffd980');
  });
  it('Holz: alle paar Blöcke etwas, am Ende ein Baum', () => {
    let n = 0;
    for (let k = 1; k <= WURZEL.max; k++) n += wurzelHolz(k, 10);
    expect(n + wurzelHolz(WURZEL.max, 10, true)).toBe(20);
  });
  it('Stand übersteht Speichern, Wachsen und kaputte Daten', () => {
    const s = newState();
    s.run.ding = newDing('schatz', 4, 30);
    s.run.ding.c = [[4, 5], [9, 2]]; s.run.ding.d = [1, 0];
    const d = deserialize(serialize(s))!.run.ding!;
    expect(d.c).toEqual([[4, 5], [9, 2]]);
    shiftDing(d, 34);
    expect(d.c).toEqual([[6, 5], [11, 2]]);
    expect(fixDing({ id: 'quatsch' })).toBeUndefined();
    expect(fixDing({ ...newDing('gold', 1, 9), c: [[1, 'x']], d: [0] })).toBeUndefined();
    expect(fixDing(null)).toBeUndefined();
  });
  it('Blumen von selbst: alle Strahlen zusammen bleiben ein kleiner Teil des Krümel-Schadens', () => {
    for (const gr of [1, 3, 6]) expect(blumeDmg(100, gr) * (1 + 4 * BLUME.len) / (BLUME.every / gr)).toBeLessThanOrEqual(10);
  });
  it('Tipp auf der Karte: was fehlt, geht vor', () => {
    const s = newState();
    expect(nutzen(s, ORT_BY_ID.nest, 10).gut).toBe(false);
    s.run.wurm = newWurm();
    expect(nutzen(s, ORT_BY_ID.nest, 10)).toEqual({ text: 'Dir fehlt Glibber für den Wurm', gut: true });
    s.mats.glibber = 1e6;
    expect(nutzen(s, ORT_BY_ID.nest, 10).gut).toBe(false);
    for (const o of ORTE) expect(nutzen(s, o, 100).text.length).toBeGreaterThan(5);
  });
});
