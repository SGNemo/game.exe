// Demo-Fassung bis 45 m (src/data/demo.ts). __DEMO__ setzt sonst vite.config.ts; hier von Hand, mit frisch geladenen Modulen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-ignore Node-Teile ohne Typen
import { mkdtempSync } from 'node:fs';
// @ts-ignore Node-Teile ohne Typen
import { tmpdir } from 'node:os';
// @ts-ignore Node-Teile ohne Typen
import { join } from 'node:path';
// @ts-expect-error reines Node-Modul der Desktop-Hülle ohne Typen
import { createStore } from '../desktop/spielstand.cjs';

type Any = any; // eslint-disable-line
async function load(demo: boolean) {
  vi.resetModules();
  vi.stubGlobal('__DEMO__', demo);
  return { D: await import('../src/data/demo'), S: await import('../src/state'), P: await import('../src/data/progress'), V: await import('../src/data/preview'),
    F: await import('../src/savefile'), G: await import('../src/world/game'), B: await import('../src/ui/debug') };
}
beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal('window', {}); // kein Ton
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); }, key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

/** Räumt n Ebenen leer, ohne zu graben. */
function clear(g: Any, n: number) {
  for (let i = 0; i < n; i++) { g.s.run.maxDepth = Math.max(g.s.run.maxDepth, g.field.depth0 + g.field.span); g.fieldCleared(); g.nextField(); }
}

describe('Demo', () => {
  it('gräbt nie tiefer als 45 m, das letzte Stück wächst nach', async () => {
    const { D, S, G } = await load(true), g = new G.Game(S.newState()) as Any;
    g.headless = true;
    let tief = 0;
    for (let i = 0; i < 30; i++) {
      clear(g, 1);
      expect(g.field.depth0 + g.field.span).toBeLessThanOrEqual(D.DEMO_DEPTH);
      expect(g.field.span).toBeGreaterThanOrEqual(2);
      tief = Math.max(tief, g.field.depth0 + g.field.span);
    }
    expect(tief).toBe(45);
    const lauf = g.s.run.layers, nr = g.field.layer, offen = g.s.packs, boni = g.s.run.boon?.n || 0;
    const vorher = D.demoHard.m;
    clear(g, 5);
    expect([g.s.run.layers, g.field.layer, g.s.packs, g.s.run.boon?.n || 0]).toEqual([lauf, nr, offen, boni]); // zählt nicht noch einmal
    expect(D.demoHard.m).toBeGreaterThan(vorher); // aber es wird härter
    // neu geladen: gleiche Härte
    const m = D.demoHard.m; g.saveField(); D.demoHard.m = 0;
    void new G.Game(S.deserialize(S.serialize(g.s))!);
    expect(D.demoHard.m).toBe(m);
  });

  it('nimmt keine Stände aus dem vollen Spiel, das volle Spiel aber den der Demo', async () => {
    const demo = await load(true), s = demo.S.newState();
    s.run.maxDepth = s.totals.maxDepth = 45;
    const code = demo.F.makeCode(s);
    expect(demo.F.readTransfer(code).ok).toBe(true);
    const tief = demo.S.newState(); tief.totals.maxDepth = 60;
    expect(demo.F.readTransfer(demo.F.makeCode(tief))).toMatchObject({ ok: false, why: 'demo' });
    const kern = demo.S.newState(); kern.kern.count = 1;
    expect(demo.F.readTransfer(demo.F.makeCode(kern))).toMatchObject({ ok: false, why: 'demo' });
    localStorage.setItem(demo.S.SAVE_KEY, demo.S.serialize(tief));
    expect(demo.S.loadLocal()).toBeNull();
    const voll = await load(false);
    expect(voll.F.readTransfer(code).ok).toBe(true);
    expect(voll.S.SAVE_KEY).not.toBe(demo.S.SAVE_KEY);
  });

  it('zeigt am Ende keine Ziele, die es dort nicht gibt, und kein Test-Menü', async () => {
    const { S, P, V, B, D } = await load(true), s = S.newState();
    vi.stubGlobal('location', { hostname: 'localhost', search: '?debug' });
    expect(B.debugAllowed()).toBe(false);
    for (const u of ['brett', 'feld', 'dorf', 'bauen', 'packs', 'powerups', 'schaetze', 'album', 'shiny', 'fusion', 'daily', 'gamble', 'expedition', 'tiefkruemel', 'offline', 'ultra', 'monster']) s.unlocked[u] = 1;
    s.run.maxDepth = 41;
    expect(V.unlockSoon(s)!.text).toBe('noch 4 m');
    s.run.maxDepth = 45;
    expect(V.unlockSoon(s)!.name).toBe('Volles Spiel');
    expect(P.GOALS.filter(g => g.text === 'Grabe 45 m tief')).toHaveLength(1);
    for (const g of P.GOALS) if ((g.tief || 0) > D.DEMO_DEPTH) expect(P.goalLock(s, g)).toBeTruthy();
  });

  it('ändert am vollen Spiel nichts', async () => {
    const { S, P, G, D } = await load(false), g = new G.Game(S.newState()) as Any;
    g.headless = true;
    clear(g, 12);
    expect(g.field.depth0).toBeGreaterThan(45);
    expect(g.field.layer).toBe(12);
    expect(D.demoHard.m).toBe(0);
    expect(P.GOALS.some(x => x.text === 'Grabe 60 m tief')).toBe(true);
    expect(S.SAVE_KEY).toBe('kruemelbruch-save');
  });

  it('Desktop: volles Spiel übernimmt den Demo-Stand nur, wenn es selbst keinen hat', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kb-demo-')), st = JSON.stringify({ lastSave: 100, ore: 5 });
    createStore(dir, '1', true).write({ 'kruemelbruch-demo-save': st, 'kb-lang': 'en', 'kb-demo-ende': '1' });
    const voll = createStore(dir, '1');
    expect(voll.start({}, null)).toEqual({ set: { 'kb-spiel': 'gross', 'kruemelbruch-save': st, 'kb-lang': 'en' }, remove: [], mark: null });
    expect(voll.start({ 'kruemelbruch-save': JSON.stringify({ lastSave: 1 }) }, null)).toBeNull();
    expect(createStore(dir, '1', true).start({}, null).set['kruemelbruch-demo-save']).toBe(st);
  });
});
