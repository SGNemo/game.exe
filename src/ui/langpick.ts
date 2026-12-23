// Sprachwahl (Hauptmenü und Einstellungen). Wechsel speichert und lädt neu; Deutsch ist der Standard.
import '../lang/rt';
import { LANG, saveLang, type Lang } from '../lang/t';

/** Hinweis, solange die Übersetzung nicht fertig ist (in der Sprache, die gerade läuft). */
const HINT = LANG === 'en'
  ? 'English is still a work in progress: the beginning is translated, later parts are still in German.'
  : 'Englisch ist noch in Arbeit: Der Anfang ist übersetzt, vieles Spätere steht noch auf Deutsch.';

export const langRow = () => `
    <h3>Sprache / Language</h3>
    <div class="row seg" id="langpick"><button data-v="de" class="${LANG === 'de' ? 'on' : ''}">Deutsch</button><button data-v="en" class="${LANG === 'en' ? 'on' : ''}">English (${LANG === 'en' ? 'in progress' : 'in Arbeit'})</button></div>
    <p>${HINT}</p>`;

/** before: im Spiel vorher speichern (danach darf nichts mehr überschreiben). */
export function wireLang(p: HTMLElement, before?: () => void) {
  p.querySelector('#langpick')!.addEventListener('click', e => {
    const v = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]')?.dataset.v as Lang | undefined;
    if (!v || v === LANG) return;
    saveLang(v);
    before?.();
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u); } else location.reload();
  });
}
