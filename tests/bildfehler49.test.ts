// Runde 49: Bildfehler, die beim planmäßigen Durchgehen aufgefallen sind (rein gerechnete Teile).
import { describe, expect, it } from 'vitest';
import { cutFade, tilePieces, CUT_FADE } from '../src/world/bgclusters';
import { paintUnexplored } from '../src/world/chasmart';
import { Sky } from '../src/world/sky';
import { auroraFall, inDistance } from '../src/world/surface';
import { wrapX } from '../src/world/weather';

describe('Wetter hängt an der Welt, nicht an der Kamera', () => {
  it('ein Tropfen im Bild bleibt beim Scrollen am selben Ort', () => {
    for (let i = 0; i < 50; i++) {
      const a = i * 173.3, x = wrapX(a, 900, -300);
      expect(x).toBeGreaterThanOrEqual(-300);
      expect(x).toBeLessThan(600);
      const nach = wrapX(a, 900, -260); // Kamera 40 weiter rechts
      if (x >= -260) expect(nach).toBeCloseTo(x, 6);
    }
  });
});

describe('Silhouetten der Rückwand', () => {
  const W = 60, H = 80;
  const bild = (f: (x: number, y: number) => boolean) => Uint8Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)) ? 200 : 0);
  it('ein Teil über der Kachel-Naht bleibt ganz, es bleibt kein Splitter übrig', () => {
    const p = tilePieces(bild((x, y) => (x >= 52 || x < 2) && y > 30 && y < 60), W, H);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ x: 52, w: 10, top: false, bottom: false, side: false });
  });
  it('am Kachel-Rand abgeschnittene Enden laufen weich aus, freie nicht', () => {
    const [p] = tilePieces(bild((x, y) => x > 20 && x < 30 && y >= 20), W, H);
    expect(p.bottom).toBe(true); expect(p.top).toBe(false);
    expect(cutFade(p, 3, p.h - 1)).toBe(0);
    expect(cutFade(p, 3, p.h - 1 - CUT_FADE)).toBeCloseTo(1, 1);
    expect(cutFade(p, 3, 0)).toBe(1);
  });
  it('was durch die ganze Kachel läuft, läuft seitlich aus', () => {
    const p = tilePieces(bild((_x, y) => y > 70), W, H);
    expect(p).toHaveLength(1);
    expect(p[0].side).toBe(true);
    expect(cutFade(p[0], 0, 0)).toBe(0);
  });
});

describe('Himmel', () => {
  it('Wolken vor Mond und Sonne werden deckend, weit weg bleiben sie zart, dazwischen weich', () => {
    const sky = new Sky({} as never);
    (sky as unknown as { discs: number[][] }).discs = [[100, -200]];
    expect(sky.covers(100, -200, 2)).toBe(1);
    expect(sky.covers(600, -200, 2)).toBe(0);
    let vor = 1;
    for (let x = 100; x < 400; x++) { const c = sky.covers(x, -200, 2); expect(vor - c).toBeLessThan(0.06); vor = c; }
  });
  it('Polarlicht hat keine harte Kante', () => {
    let vor = 0;
    for (let q = 0; q <= 1.0001; q += 0.02) { const v = auroraFall(q); expect(Math.abs(v - vor)).toBeLessThan(0.12); vor = v; }
    expect(vor).toBe(0);
  });
  it('Ballon und Zeppelin blenden an den Enden der Bahn aus', () => {
    expect(inDistance(0, 1400)).toBe(0);
    expect(inDistance(1400, 1400)).toBe(0);
    expect(inDistance(700, 1400)).toBe(1);
  });
});

describe('Unerforschtes Areal', () => {
  it('läuft zur Schlucht und nach oben weich aus, ohne harte Kante', () => {
    const W = 90, H = 80, d = paintUnexplored(W, H, () => 70, 5, 'dark');
    const a = (x: number, y: number) => d[(y * W + x) * 4 + 3];
    expect(a(30, 40)).toBeGreaterThan(100);
    for (let y = 0; y < H; y++) {
      expect(a(80, y)).toBe(0);
      for (let x = 1; x < W; x++) expect(Math.abs(a(x, y) - a(x - 1, y))).toBeLessThan(60);
    }
  });
});
