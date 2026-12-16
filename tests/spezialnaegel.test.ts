// Runde 16 „Feste & Klang“: Ketten-, Dreh- und Glocken-Nägel, Glanz-Sterne am Brett
import { describe, expect, it } from 'vitest';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { computePlinkoStats, PLINKO_UPGRADES } = await import('../src/data/plinko');
const { SHOP_LEVEL } = await import('../src/data/shop');
const S = await import('../src/data/spezialnaegel');

function game(ups: Record<string, number> = {}) {
  const s = newState();
  s.unlocked.brett = 1; s.unlocked.gamble = 1; s.unlocked.packs = 1;
  Object.assign(s.upgrades, ups);
  const g = new Game(s);
  g.refreshStats();
  (g as any).layout();
  return g;
}
const ball = (x: number, y: number, value = 10): any => ({ x, y, px: x, py: y, vx: 0, vy: 50, value, ore: 'dirt', kind: '', r: 3, hits: 0 });

describe('Spezial-Nägel: Zahlen', () => {
  it('ohne Upgrades ist alles aus', () => {
    const p = computePlinkoStats(newState());
    expect(p.chainPegs + p.spinPegs + p.bellPegs).toBe(0);
  });
  it('kommen erst spät in den Laden und sind begrenzt', () => {
    for (const id of ['kettenpeg', 'drehpeg', 'glockpeg']) {
      expect(SHOP_LEVEL[id], id).toBeGreaterThanOrEqual(15);
      expect(PLINKO_UPGRADES.find(u => u.id === id)?.max, id).toBeLessThanOrEqual(4);
    }
  });
  it('eine Kugel bekommt aus Ketten und Drehkreuz höchstens etwa ×2,5', () => {
    expect(S.SPEC_MAX_PER_BALL).toBeLessThanOrEqual(2.5);
    expect(S.chainMult(99, true)).toBe(S.chainMult(S.CHAIN_MAX_HITS, true));
    expect(S.bellPause(99)).toBeGreaterThanOrEqual(12);
    expect(S.chainCount(99) + S.spinnerCount(99) + S.bellCount(99)).toBeLessThanOrEqual(12);
  });
  it('Ketten laufen schräg Reihe für Reihe nach unten', () => {
    const rows = Array.from({ length: 10 }, (_, r) => Array.from({ length: 12 - (r % 2) }, (_, c) => c * 16 - (11 - (r % 2)) * 8));
    const order: [number, number][] = [];
    for (let r = 0; r < 10; r++) for (let c = 0; c < rows[r].length; c++) order.push([r, c]);
    const ch = S.findChains(rows, order, 3, () => false);
    expect(ch.length).toBe(3);
    for (const c of ch) {
      expect(c.length).toBe(S.CHAIN_LEN);
      for (let i = 1; i < c.length; i++) {
        expect(c[i][0]).toBe(c[i - 1][0] + 1);
        expect(Math.abs(rows[c[i][0]][c[i][1]] - rows[c[i - 1][0]][c[i - 1][1]])).toBe(8);
      }
    }
    const all = ch.flat().map(([r, c]) => r + ':' + c);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('Spezial-Nägel im Brett', () => {
  it('liegen im Brett, wie gekauft', () => {
    const g = game({ kettenpeg: 2, drehpeg: 3, glockpeg: 1 });
    expect(g.pegs.filter(p => p.type === 9).length).toBe(2 * S.CHAIN_LEN);
    expect(g.pegs.filter(p => p.type === 10).length).toBe(3);
    expect(g.pegs.filter(p => p.type === 11).length).toBe(1);
    expect(g.px.spec.chains.length).toBe(2);
  });
  it('Kette: jedes Glied einmal, ganze Kette gibt den Extra-Faktor', () => {
    const g = game({ kettenpeg: 1 });
    const ch = g.px.spec.chains[0];
    const b = ball(ch[0].x, ch[0].y);
    g.px.pegHit(b, ch[0], []);
    g.px.pegHit(b, ch[0], []);
    expect(b.value).toBeCloseTo(10 * S.CHAIN_STEP);
    for (const p of ch.slice(1)) g.px.pegHit(b, p, []);
    expect(b.value).toBeCloseTo(10 * S.chainMult(S.CHAIN_LEN, true));
    expect(b.chainFull).toBe(true);
  });
  it('Drehkreuz: einmal ×1,25 und ein Schubs zur Seite', () => {
    const g = game({ drehpeg: 1 });
    const p = g.pegs.find(q => q.type === 10)!;
    const b = ball(p.x, p.y);
    g.px.pegHit(b, p, []);
    g.px.pegHit(b, p, []);
    expect(b.value).toBeCloseTo(10 * S.SPIN_MULT);
    expect(Math.abs(b.vx)).toBeGreaterThanOrEqual(S.SPIN_KICK);
  });
  it('Glocke: Fach darunter ×2 für ein paar Sekunden, dann Pause', () => {
    const g = game({ glockpeg: 1 });
    const p = g.pegs.find(q => q.type === 11)!;
    const k = Math.floor((p.x - g.boardLeft) / g.binW);
    const before = g.binMult(k);
    g.px.pegHit(ball(p.x, p.y), p, []);
    expect(g.binMult(k)).toBeCloseTo(Math.max(before, g.st.binMult) * S.BELL_MULT);
    for (let t = 0; t < S.BELL_RING + 0.5; t += 0.2) g.px.spec.update(0.2);
    expect(g.binMult(k)).toBeCloseTo(before);
    // in der Pause läutet sie nicht noch einmal
    g.px.pegHit(ball(p.x, p.y), p, []);
    expect(g.px.spec.rings.length).toBe(0);
    for (let t = 0; t < S.bellPause(1); t += 0.2) g.px.spec.update(0.2);
    g.px.pegHit(ball(p.x, p.y), p, []);
    expect(g.px.spec.rings.length).toBe(1);
  });
});
