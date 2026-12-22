import { describe, expect, it } from 'vitest';
import { CALM_MAX, CALM_SAME, CalmLane, calmKey } from '../src/data/calmtoast';

describe('Ruhiger Bildschirm (Runde 46)', () => {
  it('Zahlen zählen nicht für gleiche Meldungen', () => {
    expect(calmKey('Ebene 12 geschafft!')).toBe(calmKey('Ebene 13 geschafft!'));
    expect(calmKey('DRILLING!')).not.toBe(calmKey('BONUS-RUNDE!'));
  });
  it('gleiche Meldung kurz danach nur im Verlauf, später wieder sichtbar', () => {
    const c = new CalmLane();
    expect(c.pass('DRILLING!', 0)).toBe(true);
    expect(c.pass('DRILLING!', 5)).toBe(false);
    expect(c.pass('DRILLING!', CALM_SAME + 1)).toBe(true);
  });
  it('höchstens CALM_MAX in 20 s, große Meldungen immer', () => {
    const c = new CalmLane();
    for (let n = 0; n < CALM_MAX; n++) expect(c.pass('Meldung ' + 'abcdefgh'[n], n)).toBe(true);
    expect(c.pass('noch eine', 6)).toBe(false);
    expect(c.pass('JACKPOT 777!', 7, true)).toBe(true);
    expect(c.pass('JACKPOT 777!', 8, true)).toBe(true);
    expect(c.pass('wieder frei', 30)).toBe(true);
  });
});
