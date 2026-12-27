import { beforeAll, describe, expect, it } from 'vitest';
(globalThis as { SIM_SCHLANK?: number }).SIM_SCHLANK = 1; // schlanke Fassung nur in dieser Datei
type S = typeof import('../src/data/schlank');
let S: S, St: typeof import('../src/state'), U: typeof import('../src/data/upgrades'), F: typeof import('../src/world/field'), Un: typeof import('../src/data/unlocks'), C: typeof import('../src/data/cards'), Sets: typeof import('../src/data/sets'), P: typeof import('../src/data/progress');
beforeAll(async () => {
  S = await import('../src/data/schlank'); St = await import('../src/state'); U = await import('../src/data/upgrades');
  F = await import('../src/world/field'); Un = await import('../src/data/unlocks'); C = await import('../src/data/cards'); Sets = await import('../src/data/sets'); P = await import('../src/data/progress');
});

describe('Schlanke Fassung', () => {
  it('ist an und hat einen eigenen Spielstand', () => { expect(S.SLIM).toBe(true); expect(St.SAVE_KEY).toBe('kruemelbruch-schlank-save'); expect(St.BACKUP_KEY).toContain('schlank'); });
  it('jede Decke liegt am Ende einer Ebene', () => {
    const ends: number[] = []; let d = 0;
    for (let l = 0; l < 20; l++) ends.push(d += U.layerSpanFor(l));
    for (const k of S.DECKEN) expect(ends).toContain(k);
  });
  it('ein geschenkter goldener Riss geht nicht verloren, wenn schon einer offen ist', async () => {
    const { Klopfstelle } = await import('../src/world/klopf');
    const s = St.newState(); s.run.maxDepth = 100;
    const f = { appear: 1, isAlive: () => true, isLocked: () => false };
    const k = new Klopfstelle({ s, field: f, headless: true, forgetHard() {} } as never) as unknown as { zelle: number; platz(): number; update(dt: number): void; schenken(): void; triff(): boolean };
    k.platz = () => 5;
    const risse = () => { let n = 0; for (let i = 0; i < 20; i++) { k.update(0.5); if (k.zelle >= 0) { k.triff(); n++; } } return n; };
    k.update(0); k.zelle = 5; k.schenken(); expect(risse()).toBe(2);
    k.schenken(); expect(risse()).toBe(1);
  });
  it('der Automat gibt keine Schlüssel, weil es im Feld keine Tresore gibt', async () => {
    const { PlinkoExtras } = await import('../src/world/plinko');
    const p = Object.create(PlinkoExtras.prototype) as InstanceType<typeof PlinkoExtras>;
    const s = St.newState();
    Object.assign(p, { g: { s, st: (await import('../src/stats')).computeStats(s) } });
    const g = p.toPayout({ kind: 'key', n: 1 })!;
    expect(g.keys).toBeUndefined(); expect(g.shards).toBeGreaterThan(0);
  });
  it('Decken sind hart, dahinter ist es weich', () => {
    S.DECKEN.slice(0, 6).forEach((d, k) => {
      const hp = (m: number) => F.hpAt(m) * S.slimHp(m);
      expect(hp(d - 0.5)).toBeGreaterThan(hp(d - 1.5) * 4);
      expect(hp(d + 0.2)).toBeLessThan(hp(d - 0.5) * 0.6); // weicher als die Decke selbst; gegen das Gestein davor darf es zulegen (Runde 58: Mitte viel zäher)
      expect(S.deckeAt(d - 0.5)).toBe(k);
      expect(S.deckeAt(d)).toBe(-1);
    });
  });
  it('Schwäche: erste ist Wucht, nie zweimal hintereinander gleich', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(S.schwaeche(seed, 0)).toBe('wucht');
      for (let k = 1; k < 7; k++) expect(S.schwaeche(seed, k)).not.toBe(S.schwaeche(seed, k - 1));
    }
  });
  it('alle Namen in den Listen gibt es wirklich', () => {
    for (const id of S.SLIM_UPS) expect(U.UPGRADE_BY_ID[id], id).toBeTruthy();
    for (const [id] of S.HINTER) expect(Un.UNLOCK_BY_ID[id], id).toBeTruthy();
    expect(C.CARDS.filter(c => S.slimCard(c.id)).length).toBeGreaterThanOrEqual(25);
  });
  it('Freischaltungen kommen nur mit den Decken', () => {
    const s = St.newState();
    s.totals.maxDepth = s.run.maxDepth = 6; Un.checkUnlocks(s);
    expect(Un.isUnlocked(s, 'packs')).toBe(false);
    s.totals.maxDepth = s.run.maxDepth = 60; Un.checkUnlocks(s);
    for (const id of ['packs', 'dorf', 'monster', 'gamble']) expect(Un.isUnlocked(s, id), id).toBe(true);
    for (const id of ['rubbel', 'ultra', 'fusion', 'erfolge', 'daily', 'expedition']) expect(Un.isUnlocked(s, id), id).toBe(false);
  });
  it('Plätze, Tausch, gemeinsamer Preis und Einschmelzen', () => {
    const s = St.newState(); s.run.maxDepth = 5; s.ore = 1e9;
    const b = S.bankOf(s);
    expect(S.einspannen(s, 'hammer')).toBe(true);
    expect(S.einspannen(s, 'kanone')).toBe(false); // noch nicht da
    expect(S.einspannen(s, 'fass')).toBe(true); expect(b.eq).toEqual(['fass']); // nur ein Platz: ersetzt
    const p = S.stufenPreis(b); S.stufeKaufen(s, 'gabel'); expect(S.stufenPreis(b)).toBeGreaterThan(p); // auch für alle anderen teurer
    expect(S.einschmelzen(s)).toBe(false);
    s.run.maxDepth = 7; expect(S.deckenPruefen(s)).toEqual([0]); expect(b.frei).toBe(S.GESCHENK); expect(S.deckenPruefen(s)).toEqual([]);
    expect(S.einschmelzen(s)).toBe(true); expect(b.frei).toBe(S.GESCHENK + 1); expect(S.einschmelzen(s)).toBe(false);
  });
  it('passende Werkzeuge helfen gegen die Decke, andere nicht', () => {
    const b = { ...S.newBank(3), eq: ['hammer'] };
    expect(S.deckeMult(b, 0)).toBeGreaterThan(2);
    expect(S.deckeMult({ ...b, eq: ['gabel'] }, 0)).toBe(1);
  });
  it('Spielstand behält die Werkbank', () => {
    const s = St.newState(); S.bankOf(s).eq = ['hammer']; s.run.bank!.lv.hammer = 3; s.run.bank!.hoch = 3;
    const t = St.deserialize(St.serialize(s))!;
    expect(t.run.bank).toEqual(s.run.bank);
    expect(S.fixBank({ eq: ['quatsch', 'hammer', 'hammer'], lv: { x: 2 } })!.eq).toEqual(['hammer']);
  });
  it('das Feld malt eine geschlossene Decke', () => {
    const f = new F.Field(15, 12, 2, 4, { gold: 0.05, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0.05, veins: 3, oreTiers: 2 } as never, undefined, 3);
    let n = 0;
    for (let i = 0; i < f.hp.length; i++) if (f.deckeReihe(f.y(i)) >= 0 && !f.edge[i]) { n++; expect(f.solid[i]).toBe(false); expect(f.special[i]).toBe(''); expect(f.vein[i]).toBe(''); expect(f.hp[i]).toBeGreaterThan(0); }
    expect(n).toBeGreaterThan(15);
  });
  it('Ur-Krümel: nach jedem der ersten drei Kernbrüche ein Geschenk, beim vierten ist er wach', () => {
    const s = St.newState();
    expect(S.urOffen(s)).toBe(0);
    s.kern.count = 1;
    expect(S.urOffen(s)).toBe(1);
    const wahl = S.urWahl(s);
    expect(wahl).toHaveLength(3);
    expect(S.urWahl(s).map(w => w.id)).toEqual(wahl.map(w => w.id)); // neu laden würfelt nicht neu
    expect(S.urNehmen(s, wahl[0].id)).toBe(true);
    expect(S.urNehmen(s, wahl[1].id)).toBe(false);
    s.kern.count = S.WECKEN;
    expect(S.urOffen(s)).toBe(S.WECKEN - 2);
    expect(S.urPose(s, 130)).toBe('wach');
    expect(S.fixUr(['platz', 'platz', 'quatsch', 3])).toEqual(['platz']);
    expect(St.deserialize(St.serialize(s))!.kern.ur).toEqual([wahl[0].id]);
  });
  it('Geschenke wirken: Platz mehr, zwei Schwächen', () => {
    const b = S.newBank(5);
    expect(S.schwaechen(b, 2)).toHaveLength(1);
    const p = S.plaetze(0, b);
    b.ur = ['platz', 'gehoer'];
    expect(S.plaetze(0, b)).toBe(p + 1);
    expect(new Set(S.schwaechen(b, 2)).size).toBe(2);
  });
  it('ab dem 2. Lauf wandern die Decken bis kurz über den Kern', () => {
    try {
      S.deckenLegen(1, 160);
      const l = S.deckenLage();
      expect(l).toHaveLength(7);
      for (let k = 1; k < 7; k++) expect(l[k]).toBeGreaterThan(l[k - 1] + S.DECKE_DICK);
      expect(l[6]).toBeLessThan(160);
      expect(l[6]).toBeGreaterThan(S.DECKEN[6]);
      expect(S.deckeAt(l[3] - 0.5)).toBe(3);
    } finally { S.deckenLegen(0, 130); }
    expect(S.deckenLage()).toEqual(S.DECKEN);
  });
  it('Vorarbeit: passende Werkzeuge machen das Gestein schneller mürbe, nach der Decke gilt sie für den Rest weiter', () => {
    const lauf = (eq: string[]) => { const s = St.newState(); s.run.maxDepth = 5; S.bankOf(s).eq = eq; for (let i = 0; i < 600; i++) S.rissStep(s, 1); return s; };
    const gut = lauf(['hammer']), leer = lauf([]);
    expect(gut.run.bank!.riss!).toBeCloseTo(leer.run.bank!.riss! * S.RISS_TEMPO[1] / S.RISS_TEMPO[0], 4);
    expect(leer.run.bank!.riss!).toBeGreaterThan(0); // steht nie ganz still
    const b = gut.run.bank!, vorher = b.riss!;
    expect(S.rissMult(b, 1)).toBe(1); // unter der nächsten Decke noch nicht
    gut.run.maxDepth = 7; S.rissStep(gut, 0);
    expect(b.riss).toBeCloseTo(vorher * S.RISS_BLEIBT, 6);
    expect(S.rissMult(b, 0)).toBeGreaterThanOrEqual(2 ** vorher); // Reste der alten Decke werden nie wieder härter
    const t = St.deserialize(St.serialize(gut))!;
    expect(t.run.bank).toEqual(b);
  });
  it('weiche Stelle: ein Klick bringt genau so viel Vorarbeit wie die Zeit, mit passendem Werkzeug mehr', () => {
    const mit = (eq: string[], klick: boolean) => { const s = St.newState(); s.run.maxDepth = 5; S.bankOf(s).eq = eq; S.rissStep(s, 0); if (klick) S.klopfen(s); else S.rissStep(s, S.KLOPF_SEK); return s.run.bank!.riss!; };
    expect(mit(['hammer'], true)).toBeCloseTo(mit(['hammer'], false), 8);
    expect(mit(['hammer'], true)).toBeGreaterThan(mit([], true));
    const s = St.newState(); s.run.maxDepth = 5; S.rissStep(s, 0);
    expect(S.klopfen(s)).toBeGreaterThan(1);
  });
  it('Träume: erst ab dem 2. Lauf, zwei zur Wahl, erfüllt mit dem Kernbruch, ohne Wahl nimmt die erste Decke einen', () => {
    const s = St.newState();
    expect(S.traumOffen(s)).toBe(false); // der erste Lauf bleibt, wie er ist
    s.kern.count = 1;
    const w = S.traumWahl(s);
    expect(w).toHaveLength(2);
    expect(S.traumNehmen(s, S.TRAEUME.find(t => !w.some(x => x[0] === t))!.id)).toBe(false);
    expect(S.traumNehmen(s, w[1][0].id)).toBe(true);
    expect(S.traumOffen(s)).toBe(false);
    S.traumErfuellen(s);
    expect(s.kern.traum).toEqual([w[1][0].id]);
    expect(S.traumWahl(s).flat()).not.toContain(w[1][0]);
    const n = St.newState(); n.kern.count = 1; n.run.maxDepth = 40;
    S.deckenPruefen(n);
    expect(S.TRAUM_BY_ID[n.run.bank!.traum!]).toBeTruthy();
    for (let k = 0; k < 40; k++) { const m = St.newState(); m.kern.count = 1; m.kern.total = k; m.run.maxDepth = 40; S.deckenPruefen(m); expect(m.run.bank!.traum).not.toBe('klopf'); }
    expect(St.deserialize(St.serialize(n))!.run.bank!.traum).toBe(n.run.bank!.traum);
    const l = St.newState(); l.kern.count = 9; l.run.maxDepth = 40; l.kern.traum = S.TRAEUME.map(t => t.id).filter(id => id !== 'klopf');
    S.deckenPruefen(l); expect(l.run.bank!.traum).toBeTruthy(); expect(l.run.bank!.traum).not.toContain('klopf');
    s.kern.traum = S.TRAEUME.map(t => t.id); s.run.bank = undefined;
    expect(S.bankOf(s).frei).toBe(8);
  });
  it('nach dem Ende: zwei Träume auf einmal, offene zuerst, danach zählen die Mischungen', () => {
    const s = St.newState();
    s.kern.count = S.WECKEN; s.kern.traum = ['riese', 'winter', 'stur'];
    for (let lauf = 0; lauf < 40; lauf++) {
      s.run.bank = undefined; s.kern.total = lauf;
      const w = S.traumWahl(s), offen = S.TRAEUME.length - s.kern.traum!.length;
      expect(w).toHaveLength(offen ? 2 : 3);
      expect(new Set(w.flat()).size).toBe(w.length * 2); // lauter verschiedene Träume, sonst ist es keine Wahl
      if (offen > 1) expect(w[0].filter(t => !s.kern.traum!.includes(t.id))).toHaveLength(2);
      const id = w[lauf % w.length].map(t => t.id).join('+');
      expect(S.MISCHUNGEN).toContain(id);
      expect(S.traumNehmen(s, id)).toBe(true);
      expect(S.traeumeVon(St.deserialize(St.serialize(s))!)).toHaveLength(2);
      S.traumErfuellen(s);
      if (lauf === 5) expect(s.kern.traum).toHaveLength(8);
    }
    expect(s.kern.misch!.length).toBeGreaterThan(20);
    expect(St.deserialize(St.serialize(s))!.kern.misch).toEqual(s.kern.misch);
    const b = { ...S.newBank(4), eq: ['hammer'], durch: 5, traum: 'geschenk+klopf' };
    expect(S.stufenPreis(b)).toBe(Infinity); expect(S.klopfPause(b)).toBe(150);
    expect(S.fixMischungen(['riese+gewusel', 'quatsch', 'riese+winter'])).toEqual(['riese+winter']);
  });
  it('unter dem Kern bremst ab Lauf 2 Urgestein, bis zum Kern ändert sich nichts', () => {
    expect(S.urgestein(0, 100)).toBe(1); expect(S.urgestein(3, 5)).toBe(1);
    expect(S.urgestein(3, 18)).toBeLessThan(0.01);
  });
  it('Wiederkommen: im 1. Lauf erst nach einer Stunde Spielzeit, spürbar, gedeckelt, nie schneller als zuschauen', () => {
    const s = St.newState(); s.run.maxDepth = 60;
    expect(S.schlafBroeckeln(s, 8 * 3600)).toBe(1); expect(S.schlafRisse(s, 8 * 3600)).toBe(0);
    expect(s.run.bank).toBeUndefined(); // die erste Stunde bleibt, wie sie ist
    const e = St.newState(); e.run.maxDepth = 60; e.totals.playSec = 3700;
    expect(S.schlafBroeckeln(e, 3 * 3600)).toBeGreaterThan(4); expect(S.schlafRisse(e, 2 * 3600)).toBe(2);
    expect(e.run.bank!.rissPause).toBeGreaterThan(2); expect(S.fixBank(JSON.parse(JSON.stringify(e.run.bank)))!.rissPause).toBeUndefined();
    expect(S.fixBank({ eq: [], risse: 9 })!.risse).toBe(S.SCHLAF_RISSE);
    const weg = (sec: number) => { const m = St.newState(); m.kern.count = 1; m.run.maxDepth = 60; return S.schlafBroeckeln(m, sec); };
    expect(weg(3 * 3600)).toBeGreaterThan(4);
    expect(weg(3 * 3600)).toBeGreaterThan(weg(3600));
    expect(weg(1e6)).toBeCloseTo(2 ** S.SCHLAF_MAX, 5);
    const m = St.newState(); m.kern.count = 1; m.run.maxDepth = 60; S.rissStep(m, 600);
    expect(weg(600)).toBeLessThanOrEqual(2 ** m.run.bank!.riss! + 1e-9);
    s.kern.count = 1; expect(S.schlafRisse(s, 1800)).toBe(0); expect(S.schlafRisse(s, 9 * 3600)).toBe(S.SCHLAF_RISSE);
  });
  it('jeder Traum hat einen Vorteil und einen Haken in Zahlen', () => {
    const b = S.newBank(4), mit = (traum: string, f: (x: typeof b) => number) => f({ ...b, eq: ['hammer', 'stiefel'], lv: { hammer: 6 }, durch: 5, traum });
    const vgl = (t: string, f: (x: typeof b) => number) => mit(t, f) / mit('', f);
    expect(vgl('riese', x => S.staerke(x, 'hammer'))).toBeGreaterThan(1);
    expect(vgl('riese', x => S.plaetze(7, x))).toBeLessThan(1);
    expect(vgl('gewusel', x => S.plaetze(7, x))).toBeGreaterThan(1);
    expect(vgl('gewusel', x => S.staerke(x, 'hammer'))).toBeLessThan(1);
    expect(mit('geschenk', S.stufenPreis)).toBe(Infinity);
    expect(mit('geschenk', S.geschenkVon)).toBeGreaterThan(S.GESCHENK);
    expect(mit('klopf', S.klopfPause)).toBeLessThan(S.KLOPF_PAUSE);
    expect(vgl('klopf', x => S.rissTempo(x, 0))).toBeLessThan(1);
    expect(mit('winter', S.klopfPause)).toBe(Infinity);
    expect(vgl('winter', x => S.rissTempo(x, 0))).toBeGreaterThan(1);
    const lied = { ...b, traum: 'lied' };
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map(k => S.schwaechen(lied, k)[0])).size).toBe(1);
    expect(vgl('teig', x => S.deckeMult(x, 0))).toBeLessThan(1);
    expect(S.traumWeich({ ...b, traum: 'teig' })).toBeGreaterThan(1);
  });
  it('Traum vom Dickkopf: alles passend ist schneller, nichts passend viel langsamer', () => {
    const b = { ...S.newBank(4), durch: 0 }, t = (eq: string[], traum: string) => S.rissTempo({ ...b, eq, traum }, 0);
    expect(t(['hammer'], 'stur')).toBeGreaterThan(t(['hammer'], ''));
    expect(t(['fass'], 'stur')).toBeLessThan(t(['fass'], ''));
  });
  it('Funde in langen Ebenen: erst nach der ersten Stunde, Gratis-Stufe bei der zweiten Marke, danach rührt er sich', () => {
    const s = St.newState();
    S.deckenLegen(0, 141);
    expect(S.etappeFund(s, 90, 141, 2)).toBe(null);
    s.totals.playSec = S.SCHLAF_AB;
    expect(S.etappeFund(s, 67, 141, 2)).toBe(null);
    const frei = S.bankOf(s).frei;
    expect(S.etappeFund(s, 90, 141, 1)).toBe('riss');
    expect(S.etappeFund(s, 90, 141, 2)).toBe('stufe');
    expect(S.bankOf(s).frei).toBe(frei + 1);
    expect(S.etappeFund(s, 141, 141, 2)).toBe(null);
    expect(S.regung(90, 1)).toBe(null);
    expect(new Set([114, 126].flatMap(d => [1, 2, 3].map(n => S.regung(d, n)))).size).toBe(6);
    expect(S.FUNDE.length).toBe(S.FUND_MARKEN.length);
  });
  it('Etappen machen das Gestein erst ab dem 2. Lauf weicher', () => {
    const s = St.newState();
    expect(S.etappeBroeckelt(s)).toBe(false);
    s.kern.count = 1;
    expect(S.etappeBroeckelt(s)).toBe(true);
    expect(s.run.bank!.riss).toBeCloseTo(S.ETAPPE_RISS);
  });
  it('Album: jedes Set lässt sich voll sammeln, jede Karte steckt in genau einem, im ersten Lauf wirken nur die Helden', () => {
    expect(Sets.SETS).toBe(Sets.SCHLANKE_SETS);
    const alle = Sets.SETS.flatMap(x => x.cards);
    expect([...alle].sort()).toEqual(C.CARDS.filter(c => S.slimCard(c.id)).map(c => c.id).sort());
    expect(Sets.SETS.some(x => x.name === 'Werkbank')).toBe(false);
    const voll = Object.fromEntries(alle.map(id => [id, 1]));
    expect(Sets.setBonuses(voll, undefined, true)).toMatchObject({ dmg: 0.25, ore: 0.5, speed: 0, value: 0, bins: 0, shard: 0 });
    expect(Sets.setBonuses(voll).value).toBeGreaterThan(0);
  });
  it('das Ende hält die Zahlen der Reise fest, nur einmal', () => {
    const s = St.newState(); s.kern.count = S.WECKEN - 2; s.totals.blocks = 100;
    let m = 300;
    const bruch = () => { m += 50; s.run.maxDepth = m; s.totals.maxDepth = m; return P.doKernbruch(s); };
    expect(bruch()).toBeGreaterThan(0); expect(s.kern.ende).toBeUndefined();
    expect(bruch()).toBeGreaterThan(0); expect(s.kern.ende).toMatchObject({ depth: 400, blocks: 100 });
    s.totals.blocks = 999; bruch(); expect(s.kern.ende!.blocks).toBe(100);
    expect(St.deserialize(St.serialize(s))!.kern.ende).toEqual(s.kern.ende);
  });
  it('Reset löscht nur die schlanke Fassung, wenn das große Spiel hier einen Stand hat', () => {
    const lager = (o: Record<string, string>) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => { m.delete(k); }, keys: () => [...m.keys()].sort() }; };
    const a = lager({ [St.SAVE_KEY]: '{}', [St.BACKUP_KEY]: '{}', 'kruemelbruch-save': 'gross', 'kruemelbruch-backup': 'gross', 'kb-ui-size': '1', 'kb-spiel': 'schlank' });
    expect(St.wipeAll(a)).toBe(2);
    expect(a.keys()).toEqual(['kb-spiel', 'kb-ui-size', 'kruemelbruch-backup', 'kruemelbruch-save']);
    const b = lager({ [St.SAVE_KEY]: '{}', 'kb-ui-size': '1', 'kb-spiel': 'schlank' });
    St.wipeAll(b); expect(b.keys()).toEqual(['kb-spiel']);
  });
  it('Übertragen: jeder Stand landet in seiner Fassung, der andere bleibt liegen', async () => {
    const F = await import('../src/savefile'), X = await import('../src/ui/savexfer');
    expect(St.FASSUNG).toBe('schlank');
    const s = St.newState();
    for (const text of [F.makeCode(s), F.makeFile(s)]) expect(F.readTransfer(text)).toMatchObject({ ok: true, fassung: 'schlank' });
    const alt = JSON.parse(JSON.stringify(s)); alt.ore = 77; alt.run.maxDepth = 60; // Stand des großen Spiels: kein Kennzeichen, keine Werkbank
    delete alt.run.bank; delete alt.fassung;
    const r = F.readTransfer(JSON.stringify(alt));
    if (!r.ok || !r.roh) throw new Error('nicht erkannt');
    expect(r.fassung).toBe('gross');
    const m = new Map([[St.SAVE_KEY, 'HIER'], ['kruemelbruch-save', 'ALT']]); let weg = false;
    X.applyFremd(r.roh, r.fassung, undefined, { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }, () => { weg = true; });
    expect([weg, m.get(St.SAVE_KEY), m.get('kruemelbruch-backup'), JSON.parse(m.get('kruemelbruch-save')!).ore]).toEqual([true, 'HIER', 'ALT', 77]);
  });
  it('nach dem Ende gibt es je Kernbruch noch ein Geschenk, bis alle sechs da sind', () => {
    expect([1, 3, 4, 5, 7, 12].map(S.urGeschenke)).toEqual([1, 3, 3, 4, 6, 6]);
  });
  it('in der Mine gibt es nur die Reiter Arbeiter und Feld', async () => {
    const P = await import('../src/data/places');
    const tabs = new Set(U.UPGRADES.filter(u => S.slimUpgrade(u.id)).map(u => P.placeOf(u, () => true).tab));
    for (const t of ['welt', 'bau', 'kampf', 'auto']) expect(tabs.has(t as never)).toBe(false);
  });

  it('Käfige gibt es erst hinter der 6. Decke, Funde werden nicht zweimal versprochen', async () => {
    const { fundText } = await import('../src/ui/layerbar');
    const s = St.newState();
    s.totals.maxDepth = 85;
    expect(S.kaefigeDa(s)).toBe(false);
    s.totals.maxDepth = 90;
    expect(S.kaefigeDa(s)).toBe(true);
    expect(fundText(0.14, 1)).toBe('Fund in 6 %');
    expect(fundText(0.14, 2)).toBe('');
  });
});

describe('Gratis-Stufen', () => {
  it('heben nur schwächere Werkzeuge bis zur höchsten bezahlten Stufe', () => {
    const b = S.newBank(1); b.frei = 3; b.hoch = 2; b.lv = { hammer: 2, fass: 1 };
    expect(S.gratisDarf(b, 'hammer')).toBe(false);
    expect(S.gratisDarf(b, 'fass')).toBe(true);
    b.traum = 'geschenk';
    expect(S.gratisDarf(b, 'hammer')).toBe(true);
  });
  it('alte Spielstände bekommen ihre höchste Stufe', () => {
    expect(S.fixBank({ eq: [], lv: { hammer: 5 }, n: 4, frei: 2 })!.hoch).toBe(5);
  });
});
