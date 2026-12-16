// Runde 10 Plinko-Spaß: Sternen-/Blitz-Nägel, Schatz-/Kometen-Kugeln, Fächer-Überraschungen, Serien
import { describe, expect, it } from 'vitest';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { computePlinkoStats } = await import('../src/data/plinko');
const { SHOP_LEVEL } = await import('../src/data/shop');
const F = await import('../src/data/plinkofun');

function game(ups: Record<string, number> = {}) {
  const s = newState();
  s.unlocked.brett = 1; s.unlocked.gamble = 1; s.unlocked.packs = 1;
  Object.assign(s.upgrades, ups);
  const g = new Game(s);
  g.refreshStats();
  return g;
}

describe('Plinko-Spaß: Zahlen', () => {
  it('ohne Upgrades ist alles aus', () => {
    const p = computePlinkoStats(newState());
    expect(p.starPegs + p.blitzPegs + p.schatzBall + p.kometBall + p.binEvent).toBe(0);
  });
  it('alle neuen Upgrades stehen erst ab einem Level im Laden', () => {
    for (const id of ['schatzball', 'sternpeg', 'kometball', 'blitzpeg', 'binevent']) expect(SHOP_LEVEL[id], id).toBeGreaterThanOrEqual(9);
  });
  it('selten bleibt selten: Chancen und Abstände gedeckelt', () => {
    expect(F.schatzChance(99)).toBeLessThanOrEqual(0.03);
    expect(F.kometChance(99)).toBeLessThanOrEqual(0.03);
    expect(F.starPegs(99)).toBe(5);
    expect(F.blitzTargets(99)).toBeLessThanOrEqual(4);
    expect(F.binEventEvery(99)).toBeGreaterThanOrEqual(75);
    expect(F.starGap(99)[0]).toBeGreaterThanOrEqual(45);
    expect(F.STREAK_PAUSE).toBeGreaterThanOrEqual(30);
  });
  it('Schatz-Tabelle: meist Kleinkram, Schlüssel selten', () => {
    let seed = 3;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n: Record<string, number> = {};
    for (let i = 0; i < 20000; i++) { const t = F.rollTreasure(r); n[t.kind] = (n[t.kind] || 0) + 1; }
    expect(n.ore / 20000).toBeGreaterThan(0.3);
    expect((n.key || 0) / 20000).toBeLessThan(0.05);
    for (const k of ['coin', 'shards', 'balls', 'ticket']) expect(n[k], k).toBeGreaterThan(0);
  });
});

describe('Plinko-Spaß im Spiel', () => {
  it('Sternen- und Blitz-Nägel liegen im Brett', () => {
    const g = game({ sternpeg: 3, blitzpeg: 2 });
    (g as any).layout();
    expect(g.pegs.filter(p => p.type === 7).length).toBe(3);
    expect(g.pegs.filter(p => p.type === 8).length).toBe(2);
  });
  it('ein leuchtender Stern gibt ×6 genau einmal, dann geht er aus', () => {
    const g = game({ sternpeg: 1 });
    (g as any).layout();
    const peg = g.pegs.find(p => p.type === 7)!;
    for (let i = 0; i < 200 && !g.px.fun.starLit(peg); i++) g.px.fun.update(1);
    expect(g.px.fun.starLit(peg)).toBe(true);
    const b: any = { x: peg.x, y: peg.y, vx: 0, vy: 0, value: 10, kind: '', r: 3 };
    g.px.pegHit(b, peg, []);
    expect(b.value).toBe(10 * F.STAR_MULT);
    expect(g.px.fun.starLit(peg)).toBe(false);
    const b2: any = { ...b, value: 10, star: false };
    g.px.pegHit(b2, peg, []);
    expect(b2.value).toBe(10);
    expect(g.s.gamble.stars).toBe(1);
  });
  it('Blitz-Nagel entlädt sich nach der Ladung', () => {
    const g = game({ blitzpeg: 1 });
    (g as any).layout();
    const peg = g.pegs.find(p => p.type === 8)!;
    const b: any = { x: peg.x, y: peg.y, value: 10, kind: '', r: 3 };
    g.balls.push(b);
    for (let i = 0; i < F.BLITZ_CHARGE - 1; i++) g.px.pegHit(b, peg, []);
    expect(b.value).toBe(10);
    g.px.pegHit(b, peg, []);
    expect(b.value).toBe(10 * F.BLITZ_MULT);
    expect(b.zap).toBe(true);
  });
  it('Goldfach zahlt mehr, Ballon platzt und zahlt aus', () => {
    const g = game({ binevent: 1 });
    (g as any).layout();
    g.px.fun.startEvent('gold');
    const ev = g.px.fun.ev!;
    expect(ev.kind).toBe('gold');
    const k = ev.bin;
    const plain = g.bins[k] * g.st.binMult;
    expect(g.binMult(k)).toBeGreaterThanOrEqual(plain * F.GOLD_MULT - 1e-9);
    g.px.fun.ev = null;
    g.px.fun.startEvent('balloon');
    const bl = g.px.fun.ev!;
    const ore0 = g.s.ore;
    g.balls.push({ x: bl.x, y: bl.y, px: bl.x, py: bl.y, vx: 0, vy: 0, value: 5, ore: 'dirt', kind: '', r: 3 } as any);
    g.px.fun.update(1 / 30);
    expect(g.px.fun.ev).toBe(null);
    expect(g.s.gamble.balloons).toBe(1);
    expect(g.s.ore + g.s.shards + g.s.gamble.tokens + (g.s.gamble.tickets || 0) + (g.s.gamble.keys || 0) + (g as any).dropQueue).toBeGreaterThan(ore0);
  });
  it('Überraschungen kommen von selbst, auch mit groben Schritten', () => {
    const g = game({ binevent: 6 });
    (g as any).layout();
    let seen = 0;
    for (let i = 0; i < 5 * 60 * 5; i++) { const had = !!g.px.fun.ev; g.px.fun.update(0.2); if (!had && g.px.fun.ev) seen++; }
    expect(seen).toBeGreaterThan(0);
    expect(seen).toBeLessThan(10);
  });
  it('Serie: vier Kugeln im selben Fach geben einen Bonus, danach Pause', () => {
    const g = game();
    (g as any).layout();
    g.s.oreRate = 100;
    const b: any = { x: 0, y: g.binTop, value: 1, kind: '', r: 3 };
    const ore0 = g.s.ore;
    for (let i = 0; i < 4; i++) g.px.fun.onLand(b, 2);
    const ore1 = g.s.ore;
    expect(ore1).toBeGreaterThan(ore0);
    g.px.fun.onLand(b, 2);
    expect(g.s.ore).toBe(ore1);
    expect(g.s.gamble.streakBest).toBe(5);
  });
});

describe('Nagel-Level', () => {
  it('Level steigt mit Treffern und ist gedeckelt', () => {
    expect(F.pegLevel(0)).toBe(0);
    expect(F.pegLevel(F.PEG_LV_XP[0])).toBe(1);
    expect(F.pegLevel(1e9)).toBe(F.PEG_LV_MAX);
    // 14 Reihen, alle auf Höchststufe: höchstens etwa ×2
    expect(F.pegLvMult(14 * F.PEG_LV_MAX)).toBeLessThanOrEqual(2);
    expect(F.pegLvMult(1e6)).toBe(F.PEG_LV_CAP);
  });
  it('getroffene Nägel sammeln Treffer im Spielstand, die Kugel trägt die Level mit', () => {
    const g = game();
    (g as any).layout();
    const p = g.pegs[0];
    const b: any = { x: p.x, y: p.y, value: 1, kind: '', r: 3 };
    for (let i = 0; i < F.PEG_LV_XP[0]; i++) (g as any).pegLevelHit(b, p);
    expect(p.lv).toBe(1);
    expect(g.s.run.pegXp?.[p.key!]).toBe(F.PEG_LV_XP[0]);
    const b2: any = { x: p.x, y: p.y, value: 1, kind: '', r: 3 };
    (g as any).pegLevelHit(b2, p);
    expect(b2.lvSum).toBe(1);
    // nach dem Neuaufbau des Bretts (z. B. mehr Reihen) bleibt das Level
    (g as any).layout();
    expect(g.pegs[0].lv).toBe(1);
  });
  it('vor der Brett-Freischaltung gibt es keine Nagel-Level', () => {
    const g = game();
    g.s.unlocked.brett = 0 as any;
    (g as any).layout();
    const p = g.pegs[0];
    for (let i = 0; i < 100; i++) (g as any).pegLevelHit({ kind: '' }, p);
    expect(p.lv || 0).toBe(0);
  });
});

describe('Nagel-Arten je Level', () => {
  it('jeder Nagel bekommt fest eine Art seiner Stufe, und es gibt Abwechslung', () => {
    expect(F.pegKind('3:4', 0)).toBe(null);
    for (let lv = 1; lv <= F.PEG_LV_MAX; lv++) {
      const names = new Set<string>();
      for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
        const k = F.pegKind(`${r}:${c}`, lv)!;
        expect(F.PEG_KINDS[lv]).toContain(k);
        expect(F.pegKind(`${r}:${c}`, lv)).toBe(k);
        names.add(k.name);
      }
      expect(names.size).toBeGreaterThan(1);
    }
  });
});
