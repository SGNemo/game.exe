import { describe, expect, it } from 'vitest';
import { cssRgba } from '../src/world/glow';
import { Game } from '../src/world/game';
import { VEIN_ORES } from '../src/world/field';
import { ZONES } from '../src/data/zones';
import { BLOCK_KIND_IDS } from '../src/data/blocks';

/** Runde 47: Teilchen ohne Farbe ließen das Bild im Grafikkarten-Weg abstürzen (schwarz, versetzt, hängt). */
describe('Farbe der Bröckchen', () => {
  const farbe = (sp: string, ore: string) =>
    (Game.prototype as unknown as { colorOf(this: unknown, i: number): string }).colorOf.call({ field: { special: [sp], ore: () => ore } }, 0);
  const erze = ['grass', 'dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma', ...VEIN_ORES, ...ZONES.map(z => z.ore), 'gibtsnicht'];
  const sonder = ['', 'gold', 'bomb', 'shard', 'laser', 'coin', 'treasure', 'ultra', 'tree', 'cage', 'amber', 'burrow', 'curio', 'urdruse', 'rubble', 'crust', ...BLOCK_KIND_IDS];
  it('jedes Gestein, Erz und jeder Sonderblock hat eine Farbe, die die Grafikkarte versteht', () => {
    for (const e of erze) for (const s of sonder) expect(cssRgba(farbe(s, e)), `${s}/${e}`).not.toBeNull();
  });
  it('eine fehlende Farbe wirft keinen Fehler', () => {
    expect(cssRgba(undefined as unknown as string)).toBeNull();
  });
});
