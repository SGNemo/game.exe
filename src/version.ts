// Versionsnummer im Spiel und Hinweis auf eine neuere Version (gegen alte Dateien aus dem Browser-Cache).
// __BUILD__ setzt vite.config.ts beim Bauen; im Test/Sim ohne Vite gibt es einen Ersatz.
declare const __BUILD__: { version: string; id: string; time: string } | undefined;

export const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : { version: '0.0.0', id: 'dev', time: '' };
/** Hängt an Dateien ohne Hash (sprites.json, PNGs) die Build-Kennung, damit nach einem Update nie alte Grafik hängen bleibt. */
export const bust = (url: string) => BUILD.id === 'dev' ? url : url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(BUILD.id);

export const versionText = () => `v${BUILD.version}${BUILD.time ? ' · ' + BUILD.time : ''}`;

/** Ist die Server-Version eine andere als die laufende? (reine Funktion, für Tests) */
export function isNewer(remote: unknown): remote is { version: string; id: string; time: string } {
  if (!remote || typeof remote !== 'object') return false;
  const r = remote as { id?: unknown };
  return typeof r.id === 'string' && r.id !== '' && r.id !== BUILD.id && BUILD.id !== 'dev';
}

/**
 * Fragt alle paar Minuten (und wenn der Tab wieder sichtbar wird) ./version.json ohne Cache ab.
 * Gibt es eine neue Version, wird onNew einmal aufgerufen.
 */
export function watchForUpdates(onNew: (r: { version: string; time: string }) => void, everyMs = 5 * 60_000) {
  if (BUILD.id === 'dev') return; // Entwicklungsserver: Vite lädt selbst neu
  let told = false;
  const check = async () => {
    if (told || document.hidden) return;
    try {
      const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const j: unknown = await res.json();
      if (isNewer(j)) { told = true; onNew(j); }
    } catch { /* offline: später nochmal */ }
  };
  setTimeout(check, 20_000);
  setInterval(check, everyMs);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}

/** Neu laden, ohne dass der Browser die alte Seite aus dem Cache nimmt. */
export function reloadFresh() {
  const u = new URL(location.href);
  u.searchParams.set('v', Date.now().toString(36));
  location.replace(u.toString());
}

/** Einmal nachsehen, ob auf dem Server eine neuere Version liegt (für den Knopf „Nach Updates suchen“ im Browser). */
export async function checkWebVersion(): Promise<{ state: 'dev' } | { state: 'uptodate' } | { state: 'new'; version: string; time: string } | { state: 'error' }> {
  if (BUILD.id === 'dev') return { state: 'dev' };
  try {
    const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return { state: 'error' };
    const j: unknown = await res.json();
    return isNewer(j) ? { state: 'new', version: j.version, time: j.time } : { state: 'uptodate' };
  } catch { return { state: 'error' }; }
}
