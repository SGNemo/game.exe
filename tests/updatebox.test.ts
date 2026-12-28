import { describe, expect, it } from 'vitest';
import { desktopView } from '../src/ui/updatebox';
import type { DesktopUpdate } from '../src/desktop';

const st = (o: Partial<DesktopUpdate>): DesktopUpdate => ({ state: 'idle', current: '0.10.317', version: '', percent: 0, kind: 'portable', ...o });

describe('Fenster „Nach Updates suchen“', () => {
  it('zeigt jeden Schritt mit passendem Knopf', () => {
    expect(desktopView(st({ state: 'checking' })).buttons).toEqual([]);
    expect(desktopView(st({ state: 'downloading', version: '0.10.318', percent: 42 })).line).toContain('42 %');
    expect(desktopView(st({ state: 'ready', version: '0.10.318' })).buttons).toEqual(['install']);
    expect(desktopView(st({ state: 'uptodate', checked: Date.now() })).sub).toContain('gerade eben');
  });
  it('Fehler nennt den Grund und bietet die Download-Seite', () => {
    const v = desktopView(st({ state: 'error', reason: 'Keine Internet-Verbindung.' }));
    expect(v.sub).toContain('Keine Internet-Verbindung.');
    expect(v.buttons).toContain('page');
  });
});
