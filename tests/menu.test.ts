import { describe, expect, it, beforeEach } from 'vitest';

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } }

describe('Hauptmenü: Neues Spiel und Sicherung', () => {
  let mem: Mem;
  beforeEach(() => { mem = new Mem(); (globalThis as unknown as { localStorage: Mem }).localStorage = mem; });

  it('Neues Spiel löscht nur den Spielstand und hebt ihn als Sicherung auf', async () => {
    const { startNewGame, restoreBackup, BACKUP_KEY } = await import('../src/ui/menu');
    mem.setItem('kruemelbruch-save', 'ALT');
    mem.setItem('kb-shop-seen', '[]');
    mem.setItem('kb-vol-music', '0.5');
    startNewGame();
    expect(mem.getItem('kruemelbruch-save')).toBeNull();
    expect(mem.getItem('kb-shop-seen')).toBeNull();
    expect(mem.getItem('kb-vol-music')).toBe('0.5');
    expect(mem.getItem(BACKUP_KEY)).toBe('ALT');
    mem.setItem('kruemelbruch-save', 'NEU');
    expect(restoreBackup()).toBe(true);
    expect(mem.getItem('kruemelbruch-save')).toBe('ALT');
    expect(mem.getItem(BACKUP_KEY)).toBeNull();
    expect(restoreBackup()).toBe(false);
  }, 30000); // lädt das ganze Menü, das dauert auf vollen Rechnern über 5 s
});
