import { describe, expect, it } from 'vitest';
import { ART_NAME, BUENDEL_SEC, Buendel, buendelText, istWichtig, ROUTINE, routineArt } from '../src/data/meldruhe';

describe('Ruhige Meldungen ab Lauf 2 (schlanke Fassung)', () => {
  it('Routine wird erkannt', () => {
    expect(routineArt('Ebene 12 geschafft!')).toBe('ebene');
    expect(routineArt('Mooshase will spielen!')).toBe('tier');
    expect(routineArt('Freundschaft mit Glimmfuchs: Stufe 3!')).toBe('tier');
    expect(routineArt('Pali ist Meister!')).toBe('rang');
    expect(routineArt('Wassertasche gesichert!')).toBe('tasche');
    expect(routineArt('Nebel', 'wetter')).toBe('wetter');
  });
  it('Wichtiges und Neues bleibt sichtbar', () => {
    for (const t of ['NEUES TIER!', 'BOSS BESIEGT: Obsidian-Koloss!', 'Legendär: Erzriss!', 'Episches Fundstück!', 'Wunder entdeckt: Uraltes Tor']) expect(istWichtig(t)).toBe(true);
    expect(routineArt('Seltenes Fundstück!')).toBeNull();
    expect(routineArt('Selten: Lava-Fluss!')).toBeNull();
    expect(routineArt('Neuer Tiefenrekord: 160 m!')).toBeNull();
  });
  it('jede Art hat einen Namen', () => {
    for (const r of ROUTINE) expect(ART_NAME[r.art]).toBeTruthy();
  });
  it('Sammel-Meldung erst nach der Pause, dann neu gezählt', () => {
    const b = new Buendel();
    b.add('ebene', 100); b.add('ebene', 150); b.add('tier', 200);
    expect(b.take(100 + BUENDEL_SEC - 1)).toBeNull();
    expect(b.take(100 + BUENDEL_SEC)).toBe('2 Ebenen · 1 Tier-Moment');
    expect(b.take(100 + 3 * BUENDEL_SEC)).toBeNull();
  });
  it('höchstens vier Arten, häufigste zuerst', () => {
    expect(buendelText({ a: 1, ebene: 5, tier: 3, rang: 2, fund: 4 })).toBe('5 Ebenen · 4 Fundstücke · 3 Tier-Momente · 2 Krümel-Ränge');
  });
});
