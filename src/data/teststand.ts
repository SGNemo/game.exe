// Teststände (Wunsch der Person: „Knopf, mit dem ich Early/Mid/Late spielen kann“): fertige Spielstände des Hauptspiels, die man
// direkt lädt. Sie liegen auf einem EIGENEN Speicherplatz, der eigene Spielstand wird dabei nie angefasst.
// Nur in der Testfassung (Website, Desktop aus develop, lokal), nie in Demo, Steam oder Release.
// Gewechselt wird erst beim nächsten Seitenstart (`beimStart`), bevor irgendetwas anderes den Speicher liest: sonst schreibt
// z. B. der Ereignis-Verlauf beim Schließen noch in den falschen Stand. Deshalb steht dieser Import in main.ts ganz oben.
// Die Stände selbst: src/data/teststaende/*.json, neu erspielen mit `npm run teststaende`.
import { DEMO } from './demo';
import { SLIM } from './schlank';

declare const __TESTFASSUNG__: boolean | undefined;

export interface Teststand { id: string; name: string; text: string }
/** `neu` hat keine Datei: leerer Speicherplatz, das Spiel beginnt von vorn. */
export const TESTSTAENDE: Teststand[] = [
  { id: 'neu', name: 'Ganz von vorn', text: 'Mit Intro, wie beim allerersten Start.' },
  { id: 'slim-early', name: 'Early', text: '17 m tief, 2 Steindecken geschafft. Etwa 10 Minuten im Spiel.' },
  { id: 'slim-mid', name: 'Mid', text: '48 m tief, 4 Steindecken geschafft. Etwa 1 Stunde im Spiel.' },
  { id: 'slim-kern', name: 'Vor dem 1. Kernbruch', text: '142 m tief, der Kernbruch ist bereit. Etwa 4 Stunden im Spiel.' },
  { id: 'slim-late', name: 'Late', text: 'Lauf 3 nach 2 Kernbrüchen, 65 m tief. Etwa 7 Stunden im Spiel.' },
  { id: 'slim-end', name: 'Endgame', text: 'Lauf 5 nach 4 Kernbrüchen, der Ur-Krümel ist wach. Etwa 10 Stunden im Spiel.' },
];

export const TEST_SAVE_KEY = 'kruemelbruch-teststand-save', TEST_BACKUP_KEY = 'kruemelbruch-teststand-backup';
const AN_KEY = 'kb-teststand', ZIEL_KEY = 'kb-teststand-ziel', MERK_KEY = 'kb-teststand-merk';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'length' | 'key'>;

/** Was der Browser neben dem Spielstand über den Fortschritt weiß: gehört zum eigenen Spiel und kommt danach unverändert zurück. */
const NEBENBEI = /^kb-(shop-seen|cards-seen|haus-funde|log|more-seen|wonders-seen|music-heard|music-records)/;
const nebenbei = (st: Store) => {
  const out: string[] = [];
  for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && NEBENBEI.test(k)) out.push(k); }
  return out;
};

/** Einmal beim Seitenstart: gewünschten Wechsel ausführen. Gibt den aktiven Teststand zurück, leer = eigenes Spiel. */
export function beimStart(st: Store, erlaubt: boolean): string {
  const an = st.getItem(AN_KEY) || '', ziel = st.getItem(ZIEL_KEY) || '';
  if (ziel) st.removeItem(ZIEL_KEY);
  if (an && (!erlaubt || ziel === 'aus')) { // zurück zum eigenen Spiel
    let merk: Record<string, string> = {};
    try { merk = JSON.parse(st.getItem(MERK_KEY) || '{}'); } catch { /* egal */ }
    for (const k of nebenbei(st)) st.removeItem(k);
    for (const [k, v] of Object.entries(merk)) st.setItem(k, v);
    st.removeItem(MERK_KEY); st.removeItem(AN_KEY);
    return '';
  }
  if (!erlaubt || !TESTSTAENDE.some(t => t.id === ziel)) return an;
  const alt = nebenbei(st);
  if (!an) st.setItem(MERK_KEY, JSON.stringify(Object.fromEntries(alt.map(k => [k, st.getItem(k)]))));
  st.setItem(AN_KEY, ziel);
  for (const k of alt) st.removeItem(k);
  return ziel;
}

/** Teststand auf seinen Platz legen und für den nächsten Start vormerken. `roh` = Inhalt der Datei, null = von vorn. */
export function vormerken(st: Store, id: string, roh: Record<string, unknown> | null): void {
  if (roh) {
    // ohne Zeit „weg“; ohne Tipp-Merker gilt alles schon Bekannte als erklärt (readTips), sonst käme eine Karte nach der anderen
    const { tips: _weg, ...rest } = roh;
    st.setItem(TEST_SAVE_KEY, JSON.stringify({ ...rest, lastSave: Date.now() }));
  } else st.removeItem(TEST_SAVE_KEY);
  st.removeItem(TEST_BACKUP_KEY);
  st.setItem(ZIEL_KEY, id);
}
/** Beim nächsten Start wieder das eigene Spiel. */
export const vormerkenAus = (st: Store) => st.setItem(ZIEL_KEY, 'aus');

function start(): string {
  const g = globalThis as { localStorage?: Storage; document?: unknown; window?: { kruemelDesktop?: { steam?: boolean } } };
  if (DEMO || !g.document || typeof __TESTFASSUNG__ === 'undefined') return ''; // Bot, Tests, Demo
  try { return beimStart(g.localStorage!, SLIM && __TESTFASSUNG__ && !g.window?.kruemelDesktop?.steam); } catch { return ''; }
}
/** Aktiver Teststand dieser Sitzung, leer = eigenes Spiel. */
export const TESTSTAND = start();
export const teststandName = () => TESTSTAENDE.find(t => t.id === TESTSTAND)?.name ?? '';
