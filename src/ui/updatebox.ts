// Fenster „Nach Updates suchen“ (Wunsch der Person): aus den Einstellungen und dem Hauptmenü.
// Desktop: fragt die Hülle (desktop/update.cjs) und zeigt jeden Schritt: wird gesucht, wird geladen (mit %),
// bereit zum Neustart, aktuell, Fehler mit Grund + Download-Link. Browser: sieht in version.json nach.
import { BUILD, checkWebVersion, reloadFresh } from '../version';
import {
  canCheckDesktopUpdate, checkDesktopUpdate, DOWNLOAD_PAGE, installDesktopUpdate, isDesktop, onDesktopUpdate,
  openDesktopUpdatePage, type DesktopUpdate,
} from '../desktop';
import { closeModal, esc, openModal } from './modal';

export interface UpdateOpts {
  /** Vor dem Neustart/Neuladen speichern (im laufenden Spiel). */
  save?: () => void;
}

const ago = (ms: number) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.round(s / 60)} min`;
  return `vor ${Math.round(s / 3600)} h`;
};

/** Text + Knöpfe für einen Desktop-Stand (rein, für Tests). */
export function desktopView(st: DesktopUpdate): { line: string; sub: string; buttons: ('check' | 'install' | 'page')[] } {
  const kind = st.kind === 'portable' ? 'Portable' : 'Setup';
  switch (st.state) {
    case 'checking': return { line: 'Suche nach Updates …', sub: '', buttons: [] };
    case 'downloading': return { line: `Update v${st.version} wird geladen … ${st.percent} %`, sub: 'Du kannst weiterspielen. Danach kommt hier „Jetzt neu starten“.', buttons: [] };
    case 'ready': return {
      line: `Update v${st.version} ist bereit!`,
      sub: st.kind === 'portable'
        ? 'Beim Neustart öffnet sich die neue Datei, die alte wird gelöscht. Dein Spielstand bleibt.'
        : 'Beim Neustart wird es eingespielt (sonst beim nächsten Beenden). Dein Spielstand bleibt.',
      buttons: ['install'],
    };
    case 'uptodate': return { line: 'Du hast die neueste Version.', sub: st.checked ? `Zuletzt geprüft ${ago(st.checked)} (${kind}).` : '', buttons: ['check'] };
    case 'error': return { line: 'Update hat nicht geklappt.', sub: (st.reason || 'Unbekannter Fehler.') + ' Du kannst die neue Version auch selbst herunterladen.', buttons: ['check', 'page'] };
    default: return { line: 'Noch nicht gesucht.', sub: '', buttons: ['check'] };
  }
}

export function openUpdateWindow(opts: UpdateOpts = {}) {
  let off: (() => void) | false = false;
  const p = openModal(`<h2>Nach Updates suchen</h2>
    <p>Du hast <b>v${esc(BUILD.version)}</b>${BUILD.time ? ` <span class="upd-dim">(${esc(BUILD.time)})</span>` : ''}.</p>
    <div class="upd-box"><p class="upd-line">…</p><p class="upd-sub upd-dim"></p><div class="upd-bar"><i></i></div></div>
    <div class="row upd-btns" style="margin-top:14px"></div>`, true, () => { if (off) off(); });
  const line = p.querySelector<HTMLElement>('.upd-line')!;
  const sub = p.querySelector<HTMLElement>('.upd-sub')!;
  const bar = p.querySelector<HTMLElement>('.upd-bar')!;
  const btns = p.querySelector<HTMLElement>('.upd-btns')!;
  const LABEL = { check: 'Nochmal suchen', install: 'Jetzt neu starten', page: 'Download-Seite öffnen', reload: 'Jetzt neu laden' };
  const show = (l: string, s: string, b: (keyof typeof LABEL)[], pct = -1) => {
    line.textContent = l;
    sub.textContent = s;
    bar.style.display = pct >= 0 ? '' : 'none';
    (bar.firstElementChild as HTMLElement).style.width = `${Math.max(0, Math.min(100, pct))}%`;
    btns.innerHTML = b.map(k => `<button data-u="${k}"${k === 'install' || k === 'reload' ? ' class="primary"' : ''}>${LABEL[k]}</button>`).join('');
  };

  if (isDesktop()) {
    if (!canCheckDesktopUpdate()) {
      // alte Hülle ohne Such-Knopf: nur der Weg über die Download-Seite
      show('Diese Version kann noch nicht selbst suchen.', 'Lade einmal die neue Version herunter, danach geht es hier per Knopf. Dein Spielstand bleibt.', ['page']);
    } else {
      off = onDesktopUpdate(st => {
        const v = desktopView(st);
        show(v.line, v.sub, v.buttons, st.state === 'downloading' ? st.percent : -1);
      });
      checkDesktopUpdate();
    }
  } else {
    const run = async () => {
      show('Suche nach Updates …', '', []);
      const r = await checkWebVersion();
      if (r.state === 'new') show(`Neue Version v${r.version} ist da!`, `${r.time ? r.time + ' · ' : ''}Neu laden holt sie. Dein Spielstand bleibt.`, ['reload']);
      else if (r.state === 'uptodate') show('Du hast die neueste Version.', `Zuletzt geprüft ${ago(Date.now())}.`, ['check']);
      else if (r.state === 'dev') show('Entwickler-Start: hier gibt es keine Updates.', '', []);
      else show('Konnte nicht nachsehen.', 'Keine Verbindung zum Server? Versuch es gleich nochmal.', ['check']);
    };
    off = () => {};
    void run();
    btns.addEventListener('click', e => {
      if ((e.target as HTMLElement).closest('[data-u="check"]')) void run();
    });
  }

  btns.addEventListener('click', e => {
    const k = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-u]')?.dataset.u;
    if (k === 'install') { opts.save?.(); installDesktopUpdate(); }
    else if (k === 'reload') { opts.save?.(); closeModal(); reloadFresh(); }
    else if (k === 'page') { if (isDesktop()) openDesktopUpdatePage(); else window.open(DOWNLOAD_PAGE, '_blank'); }
    else if (k === 'check' && isDesktop()) checkDesktopUpdate();
  });
}
