import { describe, expect, it } from 'vitest';
import { doKernbruch, KERN_DEPTH } from '../src/data/progress';
import { ALL_TIPS, lexiconTips, nextTip, START_TIPS, UNLOCK_TIPS } from '../src/data/tutorial';
import { checkUnlocks, UNLOCKS } from '../src/data/unlocks';
import { deserialize, newState, serialize } from '../src/state';

describe('Start-Tutorial und Erklär-Tipps', () => {
  it('neues Spiel: Start-Schritte der Reihe nach, erledigte springen weiter', () => {
    const s = newState();
    expect(nextTip(s)?.id).toBe('start_kruemel');
    s.upgrades.more = 1;
    expect(nextTip(s)?.id).toBe('start_feld');
    s.totals.clicks = 1;
    expect(nextTip(s)).toBeNull(); // noch keine Kugeln da: Kugel-Schritt wartet
    s.totals.balls = 5; // Kugeln aus der Kugel-Quelle zählen nicht: erst selbst einwerfen
    s.store.n = 3;
    expect(nextTip(s)?.id).toBe('start_drop');
    s.totals.drops = 1;
    expect(nextTip(s)?.id).toBe('start_ziel');
    s.tips!.start_ziel = 1;
    expect(nextTip(s)).toBeNull();
    expect(s.tips!.start_done).toBe(1);
  });
  it('jede Freischaltung hat einen kurzen Tipp', () => {
    for (const u of UNLOCKS) expect(UNLOCK_TIPS.some(t => t.id === u.id), u.id).toBe(true);
    for (const t of ALL_TIPS) expect(t.text.length, t.id).toBeLessThanOrEqual(90);
    expect(new Set(ALL_TIPS.map(t => t.id)).size).toBe(ALL_TIPS.length);
  });
  it('Freischaltung -> genau ein Tipp, danach nicht nochmal', () => {
    const s = newState();
    s.tips = { start_done: 1 };
    s.totals.balls = 500;
    checkUnlocks(s);
    const t = nextTip(s)!;
    expect(t.id).toBe('brett');
    s.tips[t.id] = 1;
    expect(nextTip(s)).toBeNull();
    expect(lexiconTips(s).some(x => x.id === 'brett')).toBe(true);
    expect(lexiconTips(s).some(x => x.id === 'expedition')).toBe(false);
  });
  it('Hürde: gesperrter Block zeigt auf das Werkzeug', () => {
    const s = newState();
    s.tips = { start_done: 1 };
    s.seenBlocks = { eisen: 1 };
    const t = nextTip(s)!;
    expect(t.id).toBe('h_eisen');
    expect(t.targets[0]).toBe('up:tool_eisen');
  });
  it('alter Spielstand: kein Tutorial, keine Tipp-Flut; Tipps bleiben über den Kernbruch', () => {
    const s = newState();
    s.upgrades.more = 5;
    s.totals.balls = 500; s.totals.layers = 3; s.totals.maxDepth = 25;
    checkUnlocks(s);
    const raw = JSON.parse(serialize(s));
    delete raw.tips;
    const old = deserialize(JSON.stringify(raw))!;
    expect(old.tips!.start_done).toBe(1);
    expect(nextTip(old)).toBeNull();
    for (const t of START_TIPS) expect(old.tips![t.id]).toBe(1);
    old.run.maxDepth = KERN_DEPTH;
    doKernbruch(old);
    expect(old.tips!.packs).toBe(1);
    const again = deserialize(serialize(old))!;
    expect(again.tips!.packs).toBe(1);
  });
});
