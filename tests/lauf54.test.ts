import { describe, expect, it } from 'vitest';
import sprites from '../assets/sprites.json';
import { ECHO, echoHieb, echoLauf, fixGast, KNACK, knackSec, KREUZ } from '../src/data/gaeste';
import { UNTERWEGS } from '../src/data/kernweg';
import { SPAETER, unterwegs, type SpaeterId } from '../src/data/spaeter';
import { UNLOCK_BY_ID } from '../src/data/unlocks';
import { KERN_DEPTH } from '../src/data/progress';
import { deserialize, newState, serialize } from '../src/state';

describe('Runde 54: Lauf 6 bis 8', () => {
  it('jeder Lauf von 2 bis 8 bringt unterwegs etwas, auch gleich nach einem Weltenbruch erreichbar', () => {
    const s = newState();
    for (let lauf = 2; lauf <= 8; lauf++) expect(unterwegs(s, lauf).length, `Lauf ${lauf}`).toBeGreaterThan(0);
    expect([6, 7, 8].map(l => unterwegs(s, l))).toEqual([['kreuz'], ['knackkugel'], ['echo']]);
    for (const id of ['kreuz', 'knackkugel', 'echo'] as const) expect(SPAETER[id].tief).toBeLessThan(KERN_DEPTH);
    s.unlocked.kreuz = 1;
    expect(unterwegs(s, 6)).toEqual([]);
  });
  it('zu jedem gibt es Name, Bild und Text für das Kernbruch-Fenster', () => {
    const sh = (sprites as unknown as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites;
    for (const id of Object.keys(SPAETER) as SpaeterId[]) {
      const u = UNTERWEGS[id];
      expect(UNLOCK_BY_ID[id].name).toBeTruthy();
      expect(sh[u.icon[0]].animations[u.icon[1]], id).toBeTruthy();
      expect(u.text.length, id).toBeLessThan(45);
    }
  });
  it('von selbst wenig, von Hand mindestens das Doppelte', () => {
    for (const [selbst, hand, every] of [[KREUZ.sec, KREUZ.hand, KREUZ.every], [knackSec(0), knackSec(3), KNACK.every], [ECHO.dps, ECHO.dps * ECHO.hand, ECHO.every]]) {
      expect(selbst / every).toBeLessThan(0.07);
      expect(hand / selbst).toBeGreaterThanOrEqual(2);
    }
    expect(knackSec(9)).toBe(knackSec(KNACK.risse));
    expect(echoHieb(100, false) * ECHO.n * ECHO.dur / ECHO.hieb).toBeCloseTo(100 * ECHO.dps);
    expect(echoLauf(7, 0)).toBe(1); expect(echoLauf(7, 13)).toBe(7);
  });
  it('Zeitgeber überstehen Speichern, kaputte Werte nicht', () => {
    const s = newState();
    s.run.gast = { k: 12, n: 50, e: 3 };
    expect(deserialize(serialize(s))!.run.gast).toEqual({ k: 12, n: 50, e: 3 });
    expect(fixGast({ k: 'x', n: 1e9 })).toEqual({ k: 0, n: KNACK.every, e: 0 });
    expect(fixGast(undefined)).toBeUndefined();
  });
});
