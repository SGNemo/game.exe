// Runde 50 (Übersicht, Kritiker-Befund: spät riefen 11 Stellen gleichzeitig nach einem Klick).
// Rein und ohne Importe: welche Rufe laut bleiben. Nur Anzeige: wer still ist, behält seine Zahl,
// nur ohne Gold-Rahmen. Nichts wird versteckt, keine Werte ändern sich.

/** So viele Stellen dürfen gleichzeitig mit Gold rufen. */
export const MAX_CALLS = 3;

/** Reihenfolge der Wichtigkeit (vorn = wichtiger). Seltene große Klicks vor Dauer-Zählern. */
export const CALL_ORDER = [
  'btn-kern', 'bossbox', 'geodebox', 'klangbox', 'weltkraft', 'wurmbox', 'rundebox',
  'btn-packs', 'btn-stube', 'btn-rubbel', 'expmap', 'skybtn',
  'btn-boon', 'btn-ultra', 'btn-more',
] as const;

/** Runde 51: Ruft der linke, wartet der rechte still (seine Sachen holt die Dorfrunde mit ab). */
export const COVERED: Record<string, string> = { rundebox: 'expmap' };

/** Ids, die gerade rufen → die, die laut bleiben dürfen (höchstens `max`, nach `CALL_ORDER`). */
export function loudCalls(calling: readonly string[], max = MAX_CALLS): Set<string> {
  const rank = (id: string) => { const i = (CALL_ORDER as readonly string[]).indexOf(id); return i < 0 ? CALL_ORDER.length : i; };
  const quiet = new Set(calling.map(id => COVERED[id]).filter(Boolean));
  return new Set(calling.filter(id => !quiet.has(id)).sort((a, b) => rank(a) - rank(b)).slice(0, max));
}
