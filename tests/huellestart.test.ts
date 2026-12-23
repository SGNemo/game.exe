// @ts-ignore Node-Teile ohne Typen (nur im Test)
import Module, { createRequire } from 'node:module';
// @ts-ignore
import { mkdtempSync } from 'node:fs';
// @ts-ignore
import { tmpdir } from 'node:os';
// @ts-ignore
import { join } from 'node:path';
import { expect, it } from 'vitest';

// 0.10.421 und 0.10.422 stürzten beim Start ab, weil createUpdater eine Variable zu früh benutzt hat.
it('die Update-Logik der Desktop-Hülle startet ohne Fehler', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kb-huelle-'));
  const electron = { app: { getPath: () => dir, getVersion: () => '0.10.1', isPackaged: false, on: () => 0 }, net: {}, session: {}, shell: {} };
  const M = Module as unknown as { _load(id: string, ...r: unknown[]): unknown };
  const load = M._load;
  M._load = function (id: string, ...r: unknown[]) { return id === 'electron' ? electron : load.call(this, id, ...r); };
  try {
    const { createUpdater } = createRequire(import.meta.url)('../desktop/update.cjs');
    expect(createUpdater(() => 0, () => 0).gameDir()).toBeFalsy();
  } finally { M._load = load; }
});
