// Dateien der fertigen Songs. Vite legt sie als songs/<name>-<prüfsumme>.webm ab: der Browser lädt sie nur einmal,
// auch über Updates hinweg, und in der Desktop- und Steam-Fassung liegen sie im Paket (kein Internet nötig).
// Ausnahme: das kleine Update-Paket der Desktop-Version lässt sie weg (tools/spielpaket.mjs, höchstens 25 MB).
// Fehlt dort ein Song, holt ihn das Spiel einmal von der Website und merkt ihn sich.
declare const __SONGS__: string | undefined;
const REMOTE = typeof __SONGS__ !== 'undefined' ? __SONGS__ : '';
const CACHE = 'kb-songs';
let urls: Record<string, string> | null = null;

/** Adresse eines Songs (Dateiname ohne Endung), '' wenn es ihn nicht gibt. */
export function songUrl(name: string): string {
  // erst beim Abspielen: der Bot läuft ohne Vite und kennt import.meta.glob nicht
  urls ??= import.meta.glob('./*.webm', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
  return urls[`./${name}.webm`] ?? '';
}

export async function fetchSong(name: string, signal: AbortSignal): Promise<Blob> {
  const url = songUrl(name);
  if (!url) throw new Error('kein Song ' + name);
  const near = await fetch(url, { signal }).catch(() => null);
  if (near?.ok) return near.blob();
  if (!REMOTE || location.protocol.startsWith('http')) throw new Error('Song fehlt: ' + name);
  const far = REMOTE + url.slice(url.lastIndexOf('/') + 1);
  const cache = await caches.open(CACHE).catch(() => null);
  const kept = await cache?.match(far).catch(() => undefined);
  if (kept) return kept.blob();
  const res = await fetch(far, { signal });
  if (!res.ok) throw new Error('Song fehlt: ' + res.status);
  await cache?.put(far, res.clone()).catch(() => undefined);
  return res.blob();
}
