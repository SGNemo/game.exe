// Kleine Brücke zwischen Spiel und Desktop-Hülle (läuft im Sandbox-Preload, nur diese Dinge sind sichtbar).
// Das Spiel prüft `window.kruemelDesktop` und nutzt dann echtes Fenster-Vollbild statt der Browser-Vollbild-API.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kruemelDesktop', {
  /** Fenster-Vollbild umschalten (wie F11). */
  toggleFullscreen: () => ipcRenderer.invoke('kb:toggle-fullscreen'),
  /** Meldet jede Änderung (auch per F11/Alt+Enter), damit Knöpfe die richtige Beschriftung zeigen. */
  onFullscreen: (cb) => { ipcRenderer.on('kb:fullscreen', (_e, on) => cb(!!on)); return ipcRenderer.invoke('kb:is-fullscreen'); },
  /** Spiel beenden (Hauptmenü-Knopf „Beenden“). */
  quit: () => ipcRenderer.invoke('kb:quit'),
  /** Updates: meldet {state, current, version, percent, kind}; gibt den aktuellen Stand zurück. */
  onUpdate: (cb) => { ipcRenderer.on('kb:update', (_e, st) => cb(st)); return ipcRenderer.invoke('kb:update-state'); },
  /** Fertiges Update einspielen (Neustart). Bei Fehler: Download-Seite öffnen. */
  installUpdate: () => ipcRenderer.invoke('kb:update-install'),
  /** Jetzt nach Updates suchen (Knopf). */
  checkUpdate: () => ipcRenderer.invoke('kb:update-check'),
  /** Download-Seite im Browser öffnen. */
  openUpdatePage: () => ipcRenderer.invoke('kb:update-page'),
});
