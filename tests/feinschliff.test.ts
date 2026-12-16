import { describe, expect, it } from 'vitest';
import { diffEffect, type DiffPart } from '../src/format';
import { UPGRADES } from '../src/data/upgrades';

const show = (d: DiffPart[] | null) => d && d.map(p => 'same' in p ? p.same : `[${p.from}>${p.to}]`).join('');

describe('Upgrade-Wirkung: nur die Änderung zeigen (Runde 14)', () => {
  it('zeigt gleiche Teile einmal', () => {
    expect(show(diffEffect('+34 Krümel im Schwarm', '+35 Krümel im Schwarm'))).toBe('[+34>+35] Krümel im Schwarm');
    expect(show(diffEffect('Erz ×3,3', 'Erz ×5'))).toBe('Erz [×3,3>×5]');
    expect(show(diffEffect('Blöcken (+20 % je ×10 Blöcke)', 'Blöcken (+24 % je ×10 Blöcke)'))).toBe('Blöcken ([+20>+24] % je ×10 Blöcke)');
  });
  it('gibt bei ganz anderem Text null zurück', () => {
    expect(diffEffect('aus', 'Bautrupp baut Häuser')).toBeNull();
  });
  it('verliert bei keinem Upgrade Text', () => {
    for (const u of UPGRADES) for (const l of [1, 2, 5]) {
      const a = u.effect(l), b = u.effect(l + 1);
      const d = diffEffect(a, b);
      if (!d) continue;
      // Neu-Text aus gleichen Teilen + neuen Werten = genau der Nachher-Text
      expect(d.map(p => 'same' in p ? p.same : p.to).join('').replace(/\s+/g, ' ').trim()).toBe(b.replace(/\s+/g, ' ').trim());
      expect(d.map(p => 'same' in p ? p.same : p.from).join('').replace(/\s+/g, ' ').trim()).toBe(a.replace(/\s+/g, ' ').trim());
    }
  });
});
