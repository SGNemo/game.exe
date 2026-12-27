// Fenster „Teststand laden“ (nur Testfassung): im Hauptmenü und im Spiel unter dem Test-Tempo. Regeln in data/teststand.ts.
import { TESTSTAENDE, TESTSTAND, teststandName, vormerken, vormerkenAus } from '../data/teststand';
import { SLIM } from '../data/schlank';
import { testFassung } from './debug';
import { openModal } from './modal';

declare const __TESTFASSUNG__: boolean | undefined;
const DATEIEN: Record<string, () => Promise<unknown>> = typeof __TESTFASSUNG__ !== 'undefined' && __TESTFASSUNG__
  ? import.meta.glob('../data/teststaende/*.json', { import: 'default' }) : {};
const DIREKT = 'kb-direkt';

export const teststandDa = () => SLIM && testFassung();
/** Nach dem Laden eines Teststands ohne Umweg über das Hauptmenü ins Spiel (einmal). */
export function direktRein(): boolean {
  try { const d = !!TESTSTAND && sessionStorage.getItem(DIREKT) === '1'; sessionStorage.removeItem(DIREKT); return d; } catch { return false; }
}

const neuLaden = () => location.replace(location.pathname + location.search);

/** `lock` = laufendes Spiel speichern und danach nicht mehr schreiben. */
export function meinSpiel(lock?: () => void) { lock?.(); vormerkenAus(localStorage); neuLaden(); }

export function openTeststand(lock?: () => void) {
  const p = openModal(`<h2>Teststand laden</h2>
    <p>${TESTSTAND ? `Du spielst gerade den Teststand <b>${teststandName()}</b>. ` : ''}Dein eigenes Spiel bleibt unberührt liegen, du kommst jederzeit zurück.</p>
    <div class="ts-liste">${TESTSTAENDE.map(t => `<button data-ts="${t.id}"><b>${t.name}</b><small>${t.text}</small></button>`).join('')}</div>
    <p id="ts-msg" style="color:var(--ore)"></p>
    ${TESTSTAND ? '<div class="row"><button class="primary" id="ts-aus">Zurück zu meinem Spiel</button></div>' : ''}`);
  p.querySelector('#ts-aus')?.addEventListener('click', () => meinSpiel(lock));
  let laeuft = false;
  p.querySelector('.ts-liste')!.addEventListener('click', async e => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-ts]')?.dataset.ts;
    if (!id || laeuft) return;
    laeuft = true;
    try {
      const roh = id === 'neu' ? null : await DATEIEN[`../data/teststaende/${id}.json`]() as Record<string, unknown>;
      lock?.(); // erst jetzt: klappt das Laden nicht, läuft das Spiel normal weiter
      vormerken(localStorage, id, roh);
      sessionStorage.setItem(DIREKT, '1');
      neuLaden();
    } catch {
      laeuft = false;
      p.querySelector('#ts-msg')!.textContent = 'Der Teststand ließ sich nicht laden. Lade die Seite einmal neu und versuche es noch mal.';
    }
  });
}

/** Zeile unter dem Test-Tempo: Teststand wählen und, wenn einer läuft, zurück zum eigenen Spiel. */
export function teststandZeile(lock: () => void) {
  if (!teststandDa()) return;
  const el = document.createElement('div');
  el.id = 'teststand'; el.className = 'row';
  el.innerHTML = `<button data-t="wahl" title="Early, Mid oder Late direkt spielen">${TESTSTAND ? `Teststand: ${teststandName()}` : 'Early / Mid / Late testen'}</button>${TESTSTAND ? '<button data-t="aus">Mein Spiel</button>' : ''}`;
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-t]');
    if (!b) return;
    b.blur();
    if (b.dataset.t === 'aus') meinSpiel(lock); else openTeststand(lock);
  });
  document.getElementById('testtempo')?.after(el);
}
