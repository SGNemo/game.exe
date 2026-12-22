import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/** Runde 47: Vergleiche alt gegen neu stimmen nur, wenn dieselbe Saat immer denselben Lauf ergibt. */
describe('Bot ist wiederholbar', () => {
  const lauf = (saat: number) => {
    const out = execSync(`node --import tsx tools/bot.ts --strat=klug --hours=0.1 --seed=${saat} --dt=0.2 --json`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    return JSON.parse(out.split('\n').find((l: string) => l.startsWith('BOTJSON '))!.slice(8)) as { fp: string; bugs: string[] };
  };
  it('gleiche Saat endet mit genau demselben Spielstand, andere Saat nicht', () => {
    const a = lauf(3), b = lauf(3), c = lauf(4);
    expect(a.fp).toMatch(/^[0-9a-f]{12}$/);
    expect(b.fp).toBe(a.fp);
    expect(c.fp).not.toBe(a.fp);
    expect(a.bugs).toEqual([]);
  }, 90_000);
});
