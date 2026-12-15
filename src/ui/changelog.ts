// „Was ist neu“-Fenster: nach einem Update automatisch, sonst über die Einstellungen.
import { CHANGELOG, cmpVersion, newSince, type ChangeVersion } from '../data/changelog';
import { BUILD } from '../version';
import { closeModal, openModal } from './modal';

const SEEN_KEY = 'kb-seen-version';
/** Nach einem Update zeigt das Fenster höchstens so viele Versionen. */
const POPUP_MAX = 3;
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function render(list: ChangeVersion[], title: string, intro: string) {
  const body = list.map(v => `<section><h3>Version ${esc(v.version)}</h3>${v.sections.map(s =>
    `<h4>${esc(s.title)}</h4><ul>${s.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}</section>`).join('');
  const p = openModal(`<h2>${esc(title)}</h2><p>${esc(intro)}</p><div class="chlog">${body || '<p>Noch keine Einträge.</p>'}</div>
    <div class="row" style="margin-top:14px"><button class="primary" id="chok">Weiterspielen</button></div>`);
  p.querySelector('#chok')!.addEventListener('click', closeModal);
}

/** Ganzer Changelog (Einstellungen → „Was ist neu“). */
export function openChangelog() {
  render(CHANGELOG, 'Was ist neu', 'Alle Änderungen, die neuesten oben.');
}

/**
 * Beim Start: Ist seit dem letzten Besuch eine neue Version da, zeigt das Spiel einmal, was neu ist.
 * Ganz neue Spieler sehen nichts (für sie ist alles neu). Gibt true zurück, wenn das Fenster aufging.
 */
export function showChangelogIfNew(isNewPlayer: boolean): boolean {
  const cur = BUILD.version;
  let seen: string | null = null;
  try { seen = localStorage.getItem(SEEN_KEY); } catch { /* egal */ }
  try { localStorage.setItem(SEEN_KEY, cur); } catch { /* egal */ }
  if (isNewPlayer || cur === '0.0.0') return false;
  // Spielstand von vor dem Changelog: zeigen, was diese Version bringt
  const from = seen ?? previousVersion(cur);
  if (cmpVersion(cur, from) <= 0) return false;
  const all = newSince(CHANGELOG, from, cur);
  if (!all.length) return false;
  // Kein großer Haufen: höchstens die letzten Versionen, der Rest steht in Einstellungen → „Was ist neu?“
  const list = all.slice(0, POPUP_MAX);
  const more = all.length > list.length ? ` Ältere Änderungen: Einstellungen → „Was ist neu?“.` : '';
  render(list, 'Update! Was ist neu', `Du spielst jetzt Version ${cur}.${more}`);
  return true;
}

/** Die Version vor `v` im Changelog (oder 0.0.0). */
function previousVersion(v: string): string {
  return CHANGELOG.find(c => cmpVersion(c.version, v) < 0)?.version ?? '0.0.0';
}
