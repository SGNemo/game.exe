import { exec } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { deserialize, serialize } from '../src/state';

/** Prüf-Sperre: Spielstände aus alten Versionen müssen nach jedem Update laden und weiterlaufen (tools/altstaende/README.md). */
const ORDNER = 'tools/altstaende/';
const DATEIEN = readdirSync(ORDNER).filter(f => f.endsWith('.json.gz'));
const lies = (f: string) => { const o = JSON.parse(gunzipSync(readFileSync(ORDNER + f)).toString()); return o.save ?? o; };

/** Pfade aller kaputten Zahlen; Infinity wird beim Speichern zu null und fällt deshalb hier vor dem Speichern auf. */
function kaputt(x: unknown, pfad = 's'): string[] {
  if (typeof x === 'number') return Number.isNaN(x) ? [pfad] : [];
  return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => kaputt(v, pfad + '.' + k)) : [];
}

describe('Alte Spielstände', () => {
  it('Archiv ist da', () => expect(DATEIEN.length).toBeGreaterThanOrEqual(8));

  it.each(DATEIEN)('%s lädt, ohne dass etwas verloren geht', f => {
    const alt = lies(f), s = deserialize(JSON.stringify(alt))!;
    expect(s).not.toBeNull();
    expect(kaputt(s)).toEqual([]);
    // was für immer bleiben soll
    for (const k of ['ore', 'gems', 'packsOpened', 'shards'] as const) if (alt[k] !== undefined) expect(s[k], k).toBe(alt[k]);
    expect(s.kern.count).toBe(alt.kern?.count ?? 0);
    expect(s.totals.maxDepth).toBe(alt.totals.maxDepth);
    expect(s.xp.lvl).toBe(alt.xp?.lvl ?? s.xp.lvl);
    for (const k of ['cards', 'relics', 'ach', 'unlocked', 'upgrades', 'fused'] as const)
      for (const [id, v] of Object.entries((alt[k] ?? {}) as Record<string, number>)) if (Number(v) > 0) expect(Number((s[k] as Record<string, unknown>)[id] ?? 0), `${k}.${id}`).toBeGreaterThan(0);
    // noch einmal speichern und laden ändert nichts mehr
    expect(serialize(deserialize(serialize(s))!)).toBe(serialize(s));
  });

  it('jeder läuft im Spiel ohne Fehler weiter', async () => {
    const start = (cmd: string) => new Promise<string>((ok, nein) => exec(cmd, { maxBuffer: 1 << 26 }, (err, out) => (err ? nein(err) : ok(out))));
    const offen = [...DATEIEN], fertig: string[] = [];
    const arbeiter = async () => {
      for (let f = offen.shift(); f; f = offen.shift()) {
        const stdout = await start(`node --import tsx tools/bot.ts --strat=klug --start=${ORDNER}${f} --hours=0.1 --seed=1 --dt=0.2 --json`);
        const res = JSON.parse(stdout.split('\n').find(l => l.startsWith('BOTJSON '))!.slice(8)) as { bugs: string[] };
        expect(res.bugs, f).toEqual([]);
        fertig.push(f);
      }
    };
    await Promise.all([arbeiter(), arbeiter()]);
    expect(fertig.length).toBe(DATEIEN.length);
  }, 240_000);
});
