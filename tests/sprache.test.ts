import { describe, expect, it } from 'vitest';
import { fill } from '../src/lang/t';
import { loadDict, transform } from '../tools/i18n-core.mjs';

const T = (src: string, dict: Record<string, string>) => transform('/x/a.ts', src, dict) ?? src;

describe('Sprache', () => {
  it('jede Übersetzung nutzt nur Lücken, die der deutsche Text hat', () => {
    for (const [de, en] of Object.entries(loadDict())) {
      const have = new Set([...de.matchAll(/\{(\d+)/g)].map(m => m[1]));
      for (const m of en.matchAll(/\{(\d+)/g)) expect(have.has(m[1]), `${de} → ${en}`).toBe(true);
      expect(en.length, de).toBeGreaterThan(0);
    }
  });
  it('füllt Lücken, Einzahl und Mehrzahl', () => {
    expect(fill('{1} of {0}', ['a', 2])).toBe('2 of a');
    expect(fill('{0} {0?crumb:crumbs}', [1])).toBe('1 crumb');
    expect(fill('{0} {0?crumb:crumbs}', ['1K'])).toBe('1K crumbs');
  });
  it('ersetzt nur Texte aus dem Wörterbuch und lässt Kennungen in Ruhe', () => {
    const d = { Feld: 'Field', 'noch {0} Krümel': '{0} Crumbs to go', Ton: 'Sound' };
    expect(T(`const a = { group: 'Feld', name: 'Feld' };`, d)).toContain(`{ group: 'Feld', name: __TX("Feld") }`);
    expect(T(`if (x.group === 'Feld') y();`, d)).not.toContain('__TX');
    expect(T('const b = `<h3 title="Ton">Ton</h3><p>noch ${n(`Ton`)} Krümel</p>`;', d))
      .toContain('`<h3 title="${__TX("Ton")}">${__TX("Ton")}</h3><p>${__TX("noch {0} Krümel", [n(__TX("Ton"))])}</p>`');
    expect(transform('/x/a.ts', `const c = 'Haus';`, d)).toBeNull();
  });
  it('Deutsch bleibt wortgleich', () => {
    expect(fill('noch {0} Krümel', [3])).toBe('noch 3 Krümel');
  });
});
