import { describe, expect, it } from 'vitest';
import { newState, serialize, exportSave, SAVE_VERSION, SAVE_KEY, BACKUP_KEY } from '../src/state';
import { makeCode, makeFile, readTransfer, fileName, CODE_PREFIX } from '../src/savefile';
import { applyImport } from '../src/ui/savexfer';

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } }

const sample = () => {
  const s = newState();
  s.ore = 12345; s.totals.maxDepth = 42; s.xp.lvl = 7; s.cards = { a: 2 };
  return s;
};

describe('Spielstand übertragen', () => {
  it('Datei und Code geben denselben Stand zurück', () => {
    const s = sample();
    for (const text of [makeFile(s), makeCode(s), exportSave(s), serialize(s), '  ' + makeCode(s).replace(/(.{40})/g, '$1\n') + '\n']) {
      const r = readTransfer(text);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.state.ore).toBe(12345);
      expect(r.state.totals.maxDepth).toBe(42);
      expect(r.state.xp.lvl).toBe(7);
      expect(r.state.cards.a).toBe(2);
    }
    expect(makeCode(s).startsWith(CODE_PREFIX)).toBe(true);
    const f = readTransfer(makeFile(s, 1000));
    expect(f.ok && f.info.at).toBe(1000);
    expect(fileName(new Date(2026, 11, 15, 18, 5))).toBe('kruemelbruch-2026-12-15-1805.kruemel');
  });

  it('lehnt Leeres, Kaputtes, Fremdes und Neueres ab', () => {
    expect(readTransfer('')).toMatchObject({ ok: false, why: 'leer' });
    expect(readTransfer('KB1-%%%nix')).toMatchObject({ ok: false, why: 'kaputt' });
    expect(readTransfer(makeCode(sample()).slice(0, 60))).toMatchObject({ ok: false });
    expect(readTransfer('{"hallo":1}')).toMatchObject({ ok: false, why: 'fremd' });
    const s = sample(); s.version = SAVE_VERSION + 1;
    expect(readTransfer(makeFile(s))).toMatchObject({ ok: false, why: 'neuer' });
  });

  it('ältere Spielstände werden beim Laden migriert', () => {
    const s = sample() as unknown as Record<string, unknown>;
    delete s.zoo; delete s.home; delete s.packPity;
    const r = readTransfer(JSON.stringify(s));
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.state.zoo).toBeTruthy(); expect(r.state.version).toBe(SAVE_VERSION); }
  });

  it('Laden hebt den alten Stand als Sicherung auf und setzt die Speicherzeit', () => {
    const mem = new Mem();
    mem.setItem(SAVE_KEY, 'ALT');
    let locked = false, reloaded = false;
    const r = readTransfer(makeCode(sample()));
    if (!r.ok) throw new Error('ungültig');
    r.state.lastSave = 5;
    applyImport(r.state, () => { locked = true; }, mem, () => { reloaded = true; });
    expect(locked && reloaded).toBe(true);
    expect(mem.getItem(BACKUP_KEY)).toBe('ALT');
    const now = JSON.parse(mem.getItem(SAVE_KEY)!);
    expect(now.ore).toBe(12345);
    expect(now.lastSave).toBeGreaterThan(5);
  });
});
