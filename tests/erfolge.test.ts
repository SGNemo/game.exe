import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
(globalThis as { SIM_SCHLANK?: number }).SIM_SCHLANK = 1; // schlanke Fassung nur in dieser Datei
let E: typeof import('../src/data/erfolge'), St: typeof import('../src/state'), S: typeof import('../src/data/schlank');
beforeAll(async () => { S = await import('../src/data/schlank'); E = await import('../src/data/erfolge'); St = await import('../src/state'); });

describe('Erfolge der schlanken Fassung', () => {
  it('Ids taugen für Steam: eindeutig, nur Großbuchstaben, Ziffern und _', () => {
    expect(new Set(E.ERFOLGE.map(a => a.id)).size).toBe(E.ERFOLGE.length);
    for (const a of E.ERFOLGE) { expect(a.id).toMatch(/^[A-Z][A-Z0-9_]+$/); expect(a.name.length).toBeLessThan(30); expect(a.text).not.toMatch(/undefined|NaN/); }
  });
  it('jedes Bild gibt es wirklich', () => {
    const d = JSON.parse(readFileSync('assets/sprites.json', 'utf8')) as { sprites: Record<string, { animations: object }>; workers: Record<string, { animations: object }> };
    const da = { ...d.workers, ...d.sprites };
    for (const a of E.ERFOLGE) { expect(Object.keys(da[a.bild[0]]?.animations ?? {}), a.id).toContain(a.bild[1]); expect(existsSync(`assets/sprites/${a.bild[0]}.png`)).toBe(true); }
  });
  it('ein neuer Spielstand hat noch keinen, und nachsehen verändert nichts', () => {
    const s = St.newState(), vor = JSON.stringify(s);
    expect(E.erfolgePruefen(s, 1)).toEqual([]);
    expect(JSON.stringify(s)).toBe(vor);
  });
  it('jeder kommt genau einmal, ohne Gems, Erz oder Packs', () => {
    const s = St.newState();
    s.kern.count = 1; s.totals.risse = 1;
    const vor = [s.ore, s.gems, s.packs, s.shards];
    expect(E.erfolgePruefen(s, 1).map(a => a.id).sort()).toEqual(['DECKE_1', 'DECKE_4', 'DECKE_7', 'KERN_1', 'RISS_1']);
    expect(E.erfolgePruefen(s, 1)).toEqual([]);
    expect([s.ore, s.gems, s.packs, s.shards]).toEqual(vor);
    expect(E.erfolgeDa(St.deserialize(St.serialize(s))!)).toBe(5);
  });
  it('passende Werkzeuge zählen erst, wenn drei zugleich passen', () => {
    const s = St.newState(), b = S.bankOf(s), a = E.ERFOLGE.find(x => x.id === 'BANK_PASST')!;
    s.run.maxDepth = 1; b.eq = ['hammer', 'stiefel', 'gabel']; expect(a.wert(s, 1)).toBe(2); // die erste Decke mag Wucht
    b.eq = ['hammer', 'stiefel', 'meissel']; expect(a.wert(s, 1)).toBe(3);
  });
  it('alle Ziele sind erreichbar: so viele Träume, Geschenke, Mischungen und Karten gibt es', () => {
    const z = (id: string) => E.ERFOLGE.find(x => x.id === id)!.ziel;
    expect(z('TRAUM_ALLE')).toBe(S.TRAEUME.length); expect(z('GESCHENKE')).toBe(S.UR_GESCHENKE.length);
    expect(S.MISCHUNGEN.length).toBeGreaterThanOrEqual(z('MISCHUNG_5')); expect(z('KARTEN_ALLE')).toBeGreaterThan(15);
  });
});
