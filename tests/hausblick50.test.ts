import { describe, expect, it } from 'vitest';
import {
  bettenVon, GEHEIMNIS_BY_ID, geheimnisseVon, INNEN_STIL, moebel, planeHaus, TAETIGKEITEN, TAT_BY_ID, zimmerFuer,
  type Mitglied, type Tageszeit,
} from '../src/data/hausblick';

const ZEITEN: Tageszeit[] = ['Morgen', 'Tag', 'Abend', 'Nacht'];
const leute: Mitglied[] = [
  { id: 1, wesen: 'fleissig' }, { id: 2, wesen: 'eule' }, { id: 3, wesen: 'nasch', job: 'Bäcker' }, { id: 4, wesen: 'gemuetlich' },
];

describe('Häuser von innen (Runde 50)', () => {
  it('jeder Haus-Stil hat einen Innen-Stil', () => {
    expect(INNEN_STIL).toHaveLength(8);
  });

  it('Zimmer und Betten passen zur Höhe des Hauses', () => {
    expect(zimmerFuer(0)).toEqual(['stube']);
    expect(zimmerFuer(1)).toContain('kammer');
    expect(zimmerFuer(3)).toContain('boden');
    expect(bettenVon(['stube'], 5)).toBe(1);
    expect(bettenVon(['stube', 'kammer'], 0)).toBe(2);
    expect(bettenVon(['stube', 'kammer'], 4)).toBe(3);
  });

  it('jede Tätigkeit braucht nur Möbel, die es gibt', () => {
    const alle = moebel(99);
    for (const t of TAETIGKEITEN) if (t.braucht) expect(alle.has(t.braucht), t.id).toBe(true);
  });

  it('gleiche Zeit, gleiches Bild; kein Platz doppelt belegt', () => {
    for (const floors of [0, 1, 3]) for (const tier of [0, 5]) for (const zeit of ZEITEN) for (let t = 0; t < 2000; t += 37) {
      const zimmer = zimmerFuer(floors), hat = moebel(tier), betten = bettenVon(zimmer, tier);
      const a = planeHaus(3, leute, zeit, t, zimmer, hat, betten);
      expect(planeHaus(3, leute, zeit, t, zimmer, hat, betten)).toEqual(a);
      const n = new Map<string, number>();
      for (const s of a) {
        if (!s.tat) continue;
        expect(zimmer).toContain(s.zimmer);
        if (s.tat.braucht) expect(hat.has(s.tat.braucht), s.tat.id).toBe(true);
        n.set(s.tat.platz, (n.get(s.tat.platz) ?? 0) + 1);
      }
      for (const [platz, k] of n) {
        const cap = platz === 'bett' ? betten : platz === 'tisch' ? 2 : platz === 'feuer' ? 4 : platz === 'fenster' ? 4 : 1;
        expect(k, platz).toBeLessThanOrEqual(cap);
      }
    }
  });

  it('nachts schlafen alle, nur die Nachteule nicht immer', () => {
    const zimmer = zimmerFuer(2), hat = moebel(5);
    for (let t = 0; t < 4000; t += 40) {
      const a = planeHaus(7, leute, 'Nacht', t, zimmer, hat, 3);
      for (let i = 0; i < leute.length; i++) {
        if (leute[i].wesen === 'eule') continue;
        expect(['schlafen', 'ofenbank']).toContain(a[i].tat?.id);
      }
    }
  });

  it('Besuch bleibt in der Stube und schläft nicht', () => {
    const zimmer = zimmerFuer(2), hat = moebel(5);
    for (const zeit of ZEITEN) for (let t = 0; t < 2000; t += 40) {
      const [s] = planeHaus(5, [{ id: 9, gast: true, job: 'x' }], zeit, t, zimmer, hat, 3);
      expect(s.tat).not.toBeNull();
      expect(s.zimmer).toBe('stube');
      expect(s.tat!.id).not.toBe('schlafen');
    }
  });

  it('Geheimnisse passen zu Zimmern und Möbeln', () => {
    for (let h = 0; h < 40; h++) for (const floors of [0, 1, 2]) for (const tier of [0, 2, 5]) {
      const zimmer = zimmerFuer(floors), hat = moebel(tier);
      const g = geheimnisseVon(h, zimmer, hat);
      expect(g.length).toBeGreaterThanOrEqual(2);
      expect(g.some(id => id === 'maus' || id === 'katze')).toBe(true);
      expect(new Set(g).size).toBe(g.length);
      for (const id of g) {
        const d = GEHEIMNIS_BY_ID[id];
        expect(zimmer).toContain(d.zimmer);
        if (d.braucht) expect(hat.has(d.braucht)).toBe(true);
      }
    }
  });

  it('Tätigkeiten sind eindeutig', () => {
    expect(Object.keys(TAT_BY_ID)).toHaveLength(TAETIGKEITEN.length);
  });
});
