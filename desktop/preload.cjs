// Kleine Brücke zwischen Spiel und Desktop-Hülle (läuft im Sandbox-Preload, nur diese Dinge sind sichtbar).
// Das Spiel prüft `window.kruemelDesktop` und nutzt dann echtes Fenster-Vollbild statt der Browser-Vollbild-API.
const { contextBridge, ipcRenderer } = require('electron');

const STEAM = process.argv.includes('--kb-steam');
if (STEAM) mirrorSave();

/** Steam-Fassung: Spielstand auch als Datei halten (Regeln in spielstand.cjs). Läuft vor dem Spiel. */
function mirrorSave() {
  const MARK = 'stand-marke'; // bewusst ohne „kb-“, damit ein vollständiger Reset sie nicht löscht
  const all = () => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== MARK) o[k] = localStorage.getItem(k); }
    return o;
  };
  const mark = (m) => { if (m) localStorage.setItem(MARK, JSON.stringify(m)); };
  try {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(MARK)); } catch { /* keine Marke */ }
    const r = ipcRenderer.sendSync('kb:stand-start', all(), m);
    if (r) {
      // erst schreiben, dann aufräumen: geht unterwegs etwas schief, fehlt nichts
      for (const [k, v] of Object.entries(r.set)) localStorage.setItem(k, v);
      for (const k of r.remove) localStorage.removeItem(k);
      mark(r.mark);
    }
  } catch { /* Spiel startet mit dem Stand aus localStorage */ }
  let last = '';
  setInterval(() => {
    const now = process.argv.includes('--kb-demo') ? localStorage.getItem('kruemelbruch-demo-save') || ''
      : (localStorage.getItem('kruemelbruch-save') || '') + (localStorage.getItem('kruemelbruch-schlank-save') || ''); // beide Fassungen
    if (!now || now === last) return;
    last = now;
    ipcRenderer.invoke('kb:stand', all()).then(mark).catch(() => {});
  }, 30_000);
  // nach dem beforeunload des Spiels, das vorher speichert; Steam lädt erst hoch, wenn das Spiel zu ist
  window.addEventListener('pagehide', () => { try { mark(ipcRenderer.sendSync('kb:stand-ende', all())); } catch { /* egal */ } });
}

const updates = {
  /** Updates: meldet {state, current, version, percent, kind}; gibt den aktuellen Stand zurück. */
  onUpdate: (cb) => { ipcRenderer.on('kb:update', (_e, st) => cb(st)); return ipcRenderer.invoke('kb:update-state'); },
  /** Fertiges Update einspielen (Neustart). Bei Fehler: Download-Seite öffnen. */
  installUpdate: () => ipcRenderer.invoke('kb:update-install'),
  /** Jetzt nach Updates suchen (Knopf). */
  checkUpdate: () => ipcRenderer.invoke('kb:update-check'),
  /** Download-Seite im Browser öffnen. */
  openUpdatePage: () => ipcRenderer.invoke('kb:update-page'),
};

contextBridge.exposeInMainWorld('kruemelDesktop', {
  /** Steam-Fassung: Steam aktualisiert selbst, das Spiel zeigt keine Update-Knöpfe. */
  steam: STEAM,
  /** Fenster-Vollbild umschalten (wie F11). */
  toggleFullscreen: () => ipcRenderer.invoke('kb:toggle-fullscreen'),
  /** Meldet jede Änderung (auch per F11/Alt+Enter), damit Knöpfe die richtige Beschriftung zeigen. */
  onFullscreen: (cb) => { ipcRenderer.on('kb:fullscreen', (_e, on) => cb(!!on)); return ipcRenderer.invoke('kb:is-fullscreen'); },
  /** Spiel beenden (Hauptmenü-Knopf „Beenden“). */
  quit: () => ipcRenderer.invoke('kb:quit'),
  ...(STEAM ? {} : updates),
});
