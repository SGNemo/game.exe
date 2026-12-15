import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { buildChangelog, cmpVersion, newSince, parseChange } from '../src/data/changelog';

const root = new URL('../changelog/', import.meta.url);

describe('Changelog', () => {
  it('liest Titel und Stichpunkte', () => {
    const s = parseChange('# Neu\n\n- eins\n  weiter\n- zwei\n', 'x');
    expect(s.title).toBe('Neu');
    expect(s.items).toEqual(['eins weiter', 'zwei']);
  });
  it('sortiert Versionen richtig und filtert seit der letzten', () => {
    expect(cmpVersion('0.10.0', '0.9.9')).toBeGreaterThan(0);
    const log = buildChangelog({ 'changelog/0.4.0/a.md': '# A\n- x', 'changelog/0.5.0/b.md': '# B\n- y', 'changelog/0.6.0/c.md': '# C\n- z' });
    expect(log.map(v => v.version)).toEqual(['0.6.0', '0.5.0', '0.4.0']);
    expect(newSince(log, '0.4.0', '0.5.0').map(v => v.version)).toEqual(['0.5.0']);
  });
  it('alle Dateien halten das Format ein (Ordner = Version, # Titel, mindestens ein - Punkt)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    for (const ver of readdirSync(root)) {
      if (!statSync(new URL(ver + '/', root)).isDirectory()) continue;
      expect(ver).toMatch(/^\d+\.\d+\.\d+$/);
      expect(cmpVersion(ver, pkg.version)).toBeLessThanOrEqual(0); // nichts aus der Zukunft
      for (const f of readdirSync(new URL(ver + '/', root))) {
        expect(f).toMatch(/\.md$/);
        const sec = parseChange(readFileSync(new URL(`${ver}/${f}`, root), 'utf8'), f);
        expect(sec.title, f).not.toBe(f);
        expect(sec.items.length, f).toBeGreaterThan(0);
      }
    }
  });
});
