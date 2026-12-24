import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TRAEUME } from '../src/data/schlank';
import { traumBlase, traumPlatz } from '../src/world/traumwelt';
import { kurzeListe } from '../src/ui/preview';

describe('Schlanke Fassung: Träume in der Mine und Bilder im Dorf', () => {
  const an = JSON.parse(readFileSync('assets/sprites.json', 'utf8')).sprites;
  it('jeder Traum hat Boden, Decke und Blase; Bett, Fest und Andenken sind da', () => {
    for (const t of TRAEUME) for (const a of ['boden', 'decke', 'blase']) expect(an.traumdeko.animations[`${t.id}_${a}`], t.id + a).toBeTruthy();
    for (const a of ['hinten', 'vorn']) expect(an.urplatz.animations[a]).toBeTruthy();
    for (const a of ['torte', 'girlande', 'andenken']) expect(an.urfest.animations[a]).toBeTruthy();
    expect(an.werkzeug.animations.andenken).toBeTruthy();
  });
  it('Plätze sind fest, selten genug und nie direkt nebeneinander', () => {
    for (const art of ['boden', 'decke'] as const) {
      let n = 0;
      for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (traumPlatz(x, y, art)) { n++; expect(traumPlatz(x + 1, y, art)).toBe(false); }
      expect(n / 3600).toBeGreaterThan(0.1); expect(n / 3600).toBeLessThan(0.25);
    }
  });
  it('Blasen steigen und sind an beiden Enden unsichtbar', () => {
    let da = 0;
    for (let f = 0; f < 40; f++) for (let t = 0; t < 16; t += 0.1) { const b = traumBlase(f, 3, t); if (!b) break; da++; expect(b.a).toBeGreaterThanOrEqual(0); expect(b.a).toBeLessThanOrEqual(1); if (b.hoch < 0.01 || b.hoch > 0.99) expect(b.a).toBeLessThan(0.1); }
    expect(da).toBeGreaterThan(500);
  });
  it('lange Listen in der Leiste enden mit einer Zahl statt mitten im Wort', () => {
    expect(kurzeListe('1 Pack')).toBe('1 Pack');
    const k = kurzeListe('1 Pack · Gold-Nägel · Neue Erze · Kugel-Trichter · Kugel-Speicher · Größeres Feld');
    expect(k).toMatch(/· \+\d mehr$/); expect(k.length).toBeLessThanOrEqual(60);
  });
});
