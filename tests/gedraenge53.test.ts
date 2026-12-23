import { describe, expect, it } from 'vitest';
import { CROWD, NAME_CROWD, nameFits, thinCrowd } from '../src/world/crowd';

const teil = (k: string, x = 10, y = 10, max = 0.5) => ({ k, x, y, life: max, max });
const leben = (l: { life: number }[]) => l.filter(p => p.life > 0).length;

describe('Gedränge im Feld (Runde 53)', () => {
  it('begrenzt Teilchen je Kachel, Erz auf dem Weg ins Lager bleibt', () => {
    const l = [...Array(60)].map(() => teil('dot')), wucht = [...Array(40)].map(() => ({ ...teil('home'), target: 'store' }));
    thinCrowd([...l, ...wucht], 0, 0, 500, new Map());
    expect(leben(l)).toBe(CROWD.dot.max);
    expect(leben(wucht)).toBe(40);
  });
  it('lässt Konfetti, Teilchen im Flug und alles außerhalb des Felds in Ruhe', () => {
    const alt = [...Array(40)].map(() => teil('dot'));
    const l = [...alt, ...[...Array(40)].flatMap(() => [teil('dot', 10, 10, 2), teil('dot', 10, 900)])];
    thinCrowd(l, alt.length, 0, 500, new Map());
    expect(leben(l)).toBe(120);
  });
  it('zeigt Namen nur bei freiem Platz', () => {
    const held = { x: 0, y: 0 }, nah = [...Array(NAME_CROWD)].map((_, i) => ({ x: i * 3, y: 2 }));
    expect(nameFits(0, 0, [held, { x: 200, y: 0 }])).toBe(true);
    expect(nameFits(0, 0, [held, ...nah])).toBe(false);
  });
});
