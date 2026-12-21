import { describe, it, expect } from 'vitest';
import { splitFirst } from '../src/data/shorttext';

describe('Runde 44: kürzere Fenster-Texte', () => {
  it('teilt lange Absätze nach dem ersten Satz', () => {
    const t = 'Pro Feld sind nur wenige Ultra-Punkte versteckt. Man sieht sie erst, wenn die Krümel den Block freilegen und dann noch ein Stück weiter graben.';
    expect(splitFirst(t)).toEqual(['Pro Feld sind nur wenige Ultra-Punkte versteckt.', 'Man sieht sie erst, wenn die Krümel den Block freilegen und dann noch ein Stück weiter graben.']);
  });
  it('lässt kurze Texte und einzelne Sätze in Ruhe', () => {
    expect(splitFirst('Gilt bis zum nächsten Kernbruch.')).toBeNull();
    expect(splitFirst('Ein einziger langer Satz ohne Punkt in der Mitte, der aber trotzdem deutlich über hundertzehn Zeichen lang ist, damit er zählt')).toBeNull();
  });
  it('schneidet nicht nach Abkürzungen oder Zahlen', () => {
    const t = 'Werkzeug wie z. B. Hacken und Bohrer macht harte Blöcke weich, Stufe 1.5 ist dabei schon gut genug. Danach lohnt sich vor allem das Glück beim Graben.';
    const r = splitFirst(t)!;
    expect(r[0].endsWith('gut genug.')).toBe(true);
  });
});
