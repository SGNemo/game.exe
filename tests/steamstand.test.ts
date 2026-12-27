import { afterEach, describe, expect, it } from 'vitest';
// @ts-ignore Node-Teile ohne Typen (nur im Test)
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
// @ts-ignore
import { tmpdir } from 'node:os';
// @ts-ignore
import { join } from 'node:path';
// @ts-ignore reines JS der Desktop-Hülle
import { createStore, BACKUP_KEY, SAVE_KEY, SLIM_BACKUP_KEY, SLIM_SAVE_KEY } from '../desktop/spielstand.cjs';
const save = (lastSave: number, ore = 1) => JSON.stringify({ lastSave, ore });
const dirs: string[] = [];
const pc = (dir = mkdtempSync(join(tmpdir(), 'kb-'))) => { dirs.push(dir); return createStore(dir, '1.0.0'); };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

describe('Spielstand-Datei für Steam', () => {
  it('erster Start mit altem Stand: nichts wird geändert, danach steht er in der Datei', () => {
    const p = pc(), all = { [SAVE_KEY]: save(100), 'kb-tips': '1', 'kb-fps': '60', fremd: 'x' };
    expect(p.start(all, null)).toBeNull();
    expect(p.write(all).at).toBe(100);
    expect(JSON.parse(readFileSync(p.file, 'utf8')).data).toEqual({ [SAVE_KEY]: save(100), 'kb-tips': '1' });
  });

  it('neuer PC ohne Stand übernimmt die Datei', () => {
    const p = pc();
    p.write({ [SAVE_KEY]: save(100), 'kb-tips': '1' });
    const r = p.start({ 'kb-fps': '30' }, null);
    expect(r.set[SAVE_KEY]).toBe(save(100));
    expect(r.remove).toEqual([]); // Geräte-Einstellung bleibt
  });

  it('am anderen PC weitergespielt: Datei gilt, auch wenn man in Steam einen älteren Stand gewählt hat', () => {
    const p = pc(), mark = p.write({ [SAVE_KEY]: save(100) });
    p.write({ [SAVE_KEY]: save(50, 9) }); // kommt aus der Cloud
    const r = p.start({ [SAVE_KEY]: save(100) }, mark);
    expect(r.set[SAVE_KEY]).toBe(save(50, 9));
    expect(r.set[BACKUP_KEY]).toBeUndefined();
    expect(readFileSync(p.file.replace('spielstand.json', 'vorher.json'), 'utf8')).toContain('lastSave');
  });

  it('dazwischen mit Setup/Portable gespielt: der Stand aus localStorage bleibt', () => {
    const p = pc(), mark = p.write({ [SAVE_KEY]: save(100) });
    expect(p.start({ [SAVE_KEY]: save(300) }, mark)).toBeNull();
  });

  it('auf beiden Seiten gespielt: der neuere gilt, der andere bleibt als Sicherung', () => {
    const p = pc(), mark = p.write({ [SAVE_KEY]: save(100) });
    p.write({ [SAVE_KEY]: save(400) });
    const neu = p.start({ [SAVE_KEY]: save(300) }, mark);
    expect(neu.set[SAVE_KEY]).toBe(save(400));
    expect(neu.set[BACKUP_KEY]).toBe(save(300));
    const alt = p.start({ [SAVE_KEY]: save(500) }, mark);
    expect(alt.set).toEqual({ [BACKUP_KEY]: save(400) });
  });

  it('zwei Fassungen: nur die schlanke gespielt zählt auch, bei Streit gilt je Fassung der neuere', () => {
    const p = pc(), mark = p.write({ [SLIM_SAVE_KEY]: save(100) });
    expect(mark.at).toBe(100);
    expect(p.start({}, null).set[SLIM_SAVE_KEY]).toBe(save(100));
    p.write({ [SLIM_SAVE_KEY]: save(400), [SAVE_KEY]: save(50) }); // am anderen PC
    const r = p.start({ [SLIM_SAVE_KEY]: save(300), [SAVE_KEY]: save(200) }, mark);
    expect(r.set).toEqual({ [SLIM_SAVE_KEY]: save(400), [SLIM_BACKUP_KEY]: save(300), [SAVE_KEY]: save(200), [BACKUP_KEY]: save(50) });
    const nur = p.start({ [SAVE_KEY]: save(300) }, mark); // die Datei kennt das Spiel, hier lief nur das alte
    expect([nur.set[SLIM_SAVE_KEY], nur.set[SAVE_KEY], nur.remove]).toEqual([save(400), save(300), []]);
  });

  it('kaputte oder leere Datei ersetzt nie einen Stand, Reset kommt nicht zurück', () => {
    const p = pc(), all = { [SAVE_KEY]: save(100) };
    mkdirSync(join(p.file, '..'), { recursive: true });
    writeFileSync(p.file, '{"v":1,"id":"x","da');
    expect(p.start(all, null)).toBeNull();
    p.write({});
    expect(p.start(all, null)).toBeNull();
    const mark = p.write(all);
    expect(p.start({}, mark)).toBeNull();
  });
});
