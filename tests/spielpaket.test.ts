// @ts-ignore Node-Teile ohne Typen (nur im Test)
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
// @ts-ignore
import { tmpdir } from 'node:os';
// @ts-ignore
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-ignore reines JS der Desktop-Hülle
import { MAX_TRIES, createPacks, pack, readManifest, sha512, unpack } from '../desktop/spielpaket.cjs';
import { readTransfer } from '../src/savefile';
import { newState, serialize } from '../src/state';

const enc = (t: string) => new TextEncoder().encode(t);
const game = (v: string, name = 'index.html') => pack([{ name, data: enc('Spiel ' + v) }, { name: 'js/a.js', data: enc('ä') }]);
const man = (v: string, buf: Uint8Array) => readManifest({ version: v, huelle: 1, datei: `spiel-${v}.bin`, sha512: sha512(buf) });
const root = () => join(mkdtempSync(join(tmpdir(), 'kb-')), 'spiel');
const put = (p: { install(m: unknown, b: Uint8Array): void }, v: string) => { const b = game(v); p.install(man(v, b), b); };

describe('Spiel-Pakete der Desktop-Version', () => {
  it('packt und entpackt verlustfrei', () => {
    expect(unpack(game('1')).map((f: { data: Uint8Array }) => new TextDecoder().decode(f.data))).toEqual(['Spiel 1', 'ä']);
  });
  it('nimmt das neueste Paket, nie eins, das älter als die .exe ist, und räumt auf', () => {
    const r = root(), p = createPacks(r, '0.10.420');
    expect(p.pick()).toBeNull();
    for (const v of ['0.10.419', '0.10.421', '0.10.1000']) put(p, v);
    const got = createPacks(r, '0.10.420').pick();
    expect(got.version).toBe('0.10.1000');
    expect(readFileSync(join(got.dir, 'index.html'), 'utf8')).toBe('Spiel 0.10.1000');
    expect(readdirSync(r).sort()).toEqual(['0.10.1000', 'stand.json']);
    expect(createPacks(r, '0.11.0').pick()).toBeNull();
  });
  it('fällt auf das mitgelieferte Spiel zurück, wenn ein Paket nie läuft', () => {
    const r = root();
    put(createPacks(r, '0.1.0'), '0.1.1');
    for (let i = 0; i < MAX_TRIES; i++) expect(createPacks(r, '0.1.0').pick().version).toBe('0.1.1');
    const p = createPacks(r, '0.1.0');
    expect(p.pick()).toBeNull();
    expect(p.isBad('0.1.1')).toBe(true);
    put(p, '0.1.2');
    for (let i = 0; i < 9; i++) { const q = createPacks(r, '0.1.0'); expect(q.pick().version).toBe('0.1.2'); q.works(); }
  });
  it('lehnt beschädigte Pakete und Pfad-Ausbrüche ab', () => {
    const r = root(), p = createPacks(r, '0.1.0'), b = game('0.1.1');
    expect(() => p.install(man('0.1.1', b), b.subarray(0, 40))).toThrow(/unvollständig/);
    const evil = game('0.1.1', '../../raus.txt');
    expect(() => p.install(man('0.1.1', evil), evil)).toThrow(/ungültiger Name/);
    expect(p.has('0.1.1')).toBe(false);
    expect(existsSync(join(r, '../raus.txt'))).toBe(false);
    expect(() => readManifest({ version: '../x', huelle: 1, datei: 'a', sha512: '' })).toThrow();
  });
  it('die Abschiedsseite gibt den Stand so aus, dass das Spiel ihn lesen kann', () => {
    expect(readFileSync('desktop/umzug.html', 'utf8')).toContain("localStorage.getItem('kruemelbruch-save')");
    expect(readTransfer(serialize(newState())).ok).toBe(true);
  });
});
