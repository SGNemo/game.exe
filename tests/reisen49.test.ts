import { describe, expect, it } from 'vitest';
import { ETAPPEN, isGold, KISTEN_MAX, KISTEN_WEG, kistenLoot, loadReise, newReise, RAST_SEC, REISEZIELE, rufZurueck, schicke, stepReise, syncTrupps, vorschau, zielOpen } from '../src/data/reisen';
import { RANKS } from '../src/data/expquest';
import { deserialize, newState, serialize } from '../src/state';

const kurz = REISEZIELE[0].min * 60;
describe('Forscher-Reisen', () => {
  it('Trupp zieht von allein los, kommt mit einer Kiste zurück und ruht', () => {
    const r = newReise();
    expect(stepReise(r, RAST_SEC, 0).los).toEqual([0]);
    expect(stepReise(r, kurz - 1, 0).heim).toHaveLength(0);
    expect(stepReise(r, 1, 0).heim).toHaveLength(1);
    expect(r.kisten[0]).toMatchObject({ ziel: 'pilzhain', et: ETAPPEN });
    expect(r.trupps[0].ziel).toBe('');
  });
  it('grobe und feine Schritte ergeben dasselbe', () => {
    const a = newReise(), b = newReise();
    for (let i = 0; i < 20000 * 5; i++) stepReise(a, 0.2, 5, 1.1);
    stepReise(b, 20000, 5, 1.1);
    expect(a.n).toBe(b.n);
    expect(a.trupps.map(t => t.ziel)).toEqual(b.trupps.map(t => t.ziel));
    expect(a.trupps[0].t).toBeCloseTo(b.trupps[0].t, 0);
  });
  it('mehr als KISTEN_MAX packt der Trupp selbst aus, offline sammeln sie sich und nichts geht verloren', () => {
    const r = newReise();
    const ev = stepReise(r, (kurz + RAST_SEC) * 8, 0);
    expect(r.kisten).toHaveLength(KISTEN_MAX);
    expect(ev.selbst).toHaveLength(ev.heim.length - KISTEN_MAX);
    const o = newReise();
    stepReise(o, 1e6, 0, 1, true);
    expect(o.kisten).toHaveLength(KISTEN_WEG);
  });
  it('Zurückrufen: geschaffte Etappen zählen, ohne Etappe keine Kiste', () => {
    const r = newReise(); syncTrupps(r, 0);
    expect(schicke(r, 0, 'werkstatt', 0)).toBe('los');
    expect(schicke(r, 0, 'pilzhain', 0)).toBe('danach');
    stepReise(r, 60, 0);
    expect(rufZurueck(r, 0)).toBeNull();
    expect(schicke(r, 0, 'werkstatt', 0)).toBe('los');
    stepReise(r, 50 * 60 * 0.5 + 1, 0);
    expect(rufZurueck(r, 0)?.et).toBe(2);
    expect(schicke(r, 0, 'kartenrand', 0)).toBeNull();
  });
  it('selbst öffnen bringt mehr, Gold doppelt, Ruf hängt nicht am Klicken', () => {
    let nr = 0; while (isGold({ ziel: 'markt', et: 4, nr })) nr++;
    const k = { ziel: 'nebelkueste', et: 4, nr };
    expect(kistenLoot(k, 100, true).oreSec!).toBeGreaterThan(kistenLoot(k, 100, false).oreSec!);
    expect(kistenLoot(k, 100, true).ruf).toBe(kistenLoot(k, 100, false).ruf);
    let gold = 0; for (let i = 0; i < 4000; i++) if (isGold({ ziel: 'markt', et: 4, nr: i })) gold++;
    expect(gold / 4000).toBeGreaterThan(0.12); expect(gold / 4000).toBeLessThan(0.2);
  });
  it('Belohnung bleibt klein: je Reise-Stunde höchstens so viel Bonus-Erz wie gut 6 Minuten Spielen', () => {
    for (const z of REISEZIELE) expect(vorschau(z.id, 100).oreSec! / (z.min / 60)).toBeLessThanOrEqual(600);
  });
  it('jeder Rang der Ziele ist erreichbar', () => {
    for (const z of REISEZIELE) expect(z.rank).toBeLessThan(RANKS.length);
    expect(REISEZIELE.filter(z => zielOpen(z.id, 0)).length).toBeGreaterThanOrEqual(3);
  });
  it('Spielstand: speichern und laden, alte und kaputte Stände', () => {
    const s = newState(); s.reise.kisten.push({ ziel: 'markt', et: 4, nr: 3 }); s.reise.n = 4;
    expect(deserialize(serialize(s))!.reise).toMatchObject({ n: 4, kisten: [{ ziel: 'markt', et: 4, nr: 3 }] });
    expect(loadReise(undefined)).toEqual(newReise());
    expect(loadReise({ trupps: [null, { ziel: 'x', t: 'a', wer: 3 }], kisten: [{ ziel: 'nix' }, 4] }).kisten).toEqual([]);
  });
});
