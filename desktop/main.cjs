// Krümelbruch Desktop: Electron-Hülle um das unveränderte Browser-Spiel.
// - Spiel wird über app://kruemel/ geladen (feste Herkunft => localStorage-Spielstand bleibt dauerhaft
//   in %APPDATA%\Krümelbruch erhalten, auch nach Updates).
// - F11 oder Alt+Enter: Vollbild <-> Fenster. Fenstergröße/-modus wird gemerkt.
// - Nur eine Instanz gleichzeitig (zwei Fenster würden sich den Spielstand überschreiben).
const { app, BrowserWindow, protocol, net, session, shell, Menu, screen, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { createStore } = require('./spielstand.cjs');

// Steam-Fassung (desktop/steam.config.cjs): kein eingebauter Updater, dafür Spielstand auch als Datei (Steam Cloud).
const STEAM = require('./package.json').kanal === 'steam';
// Demo (desktop/demo.config.cjs): eigener Name, eigener Ordner, eigener Spielstand.
const DEMO = !!require('./package.json').demo;
if (DEMO) app.setPath('userData', path.join(app.getPath('appData'), 'KruemelbruchDemo'));
const updates = STEAM ? null : require('./update.cjs');

const SCHEME = 'app';
const HOST = 'kruemel';
const BUNDLED = path.join(__dirname, 'app');
let appDir = BUNDLED; // mitgeliefertes Spiel oder ein geladenes Paket (spielpaket.cjs)

// Ton sofort erlauben: im Browser braucht Musik erst einen Klick, im Desktop-Spiel startet sie gleich im Hauptmenü.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Steam-Overlay braucht bei Electron diese zwei Schalter. Erst mit Steam-Konto testbar, deshalb nur über die
// Start-Option --kb-overlay.
if (STEAM && process.argv.includes('--kb-overlay')) {
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-direct-composition');
}

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// Nach einem portablen Update startet die neue Fassung mit --kb-wait=<pid>: erst warten, bis die alte ganz zu ist
// (sonst ist der Spielstand noch gesperrt), dann normal starten.
const waitArg = process.argv.find((a) => a.startsWith('--kb-wait='));
const waitPid = waitArg ? parseInt(waitArg.slice('--kb-wait='.length), 10) : 0;
if (updates && waitPid > 0) updates.waitForPid(waitPid).then(boot);
else boot();

function boot() {
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;
  const updater = updates && updates.createUpdater(
    (st) => { if (win && !win.isDestroyed()) win.webContents.send('kb:update', st); },
    // neues Spiel-Paket: Seite neu laden reicht (das Spiel speichert dabei wie beim Schließen)
    (dir) => { appDir = dir; if (win && !win.isDestroyed()) win.loadURL(`${SCHEME}://${HOST}/`); },
  );
  if (updater) appDir = updater.gameDir() || appDir;

  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  // ---- Fenster-Zustand merken ----
  const stateFile = () => path.join(app.getPath('userData'), 'fenster.json');
  function readState() {
    try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; }
  }
  function writeState() {
    if (!win || win.isDestroyed()) return;
    const s = readState();
    s.fullscreen = win.isFullScreen();
    s.maximized = win.isMaximized();
    if (!s.fullscreen && !s.maximized && !win.isMinimized()) s.bounds = win.getBounds();
    try { fs.writeFileSync(stateFile(), JSON.stringify(s)); } catch { /* egal */ }
  }
  function boundsVisible(b) {
    if (!b || typeof b.x !== 'number') return false;
    return screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return b.x < a.x + a.width - 50 && b.x + b.width > a.x + 50 && b.y >= a.y - 10 && b.y < a.y + a.height - 50;
    });
  }

  /** Erste Fenstergröße: 1600x900, auf kleinen Bildschirmen (Steam Deck 1280x800) passend kleiner. */
  function firstSize() {
    const a = screen.getPrimaryDisplay().workAreaSize;
    return { width: Math.min(1600, a.width), height: Math.min(900, a.height) };
  }

  function createWindow() {
    const s = readState();
    const b = boundsVisible(s.bounds) ? s.bounds : null;
    win = new BrowserWindow({
      ...(b || firstSize()),
      minWidth: 960,
      minHeight: 540,
      show: false,
      backgroundColor: '#140c22',
      title: DEMO ? 'Krümelbruch Demo' : 'Krümelbruch',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        preload: path.join(__dirname, 'preload.cjs'),
        additionalArguments: [...(STEAM ? ['--kb-steam'] : []), ...(DEMO ? ['--kb-demo'] : [])],
      },
    });
    Menu.setApplicationMenu(null);

    // Erststart: Vollbild (Person spielt auf 2560x1440). Danach wie zuletzt.
    const fullscreen = s.fullscreen ?? true;
    win.once('ready-to-show', () => {
      if (s.maximized && !fullscreen) win.maximize();
      win.show();
      if (fullscreen) win.setFullScreen(true);
    });

    for (const ev of ['resize', 'move', 'enter-full-screen', 'leave-full-screen', 'maximize', 'unmaximize']) {
      win.on(ev, () => scheduleSave());
    }
    // Spiel-Knöpfe „Vollbild“ zeigen immer den echten Zustand (auch nach F11 oder Alt+Enter)
    for (const ev of ['enter-full-screen', 'leave-full-screen']) {
      win.on(ev, () => { if (!win.isDestroyed()) win.webContents.send('kb:fullscreen', win.isFullScreen()); });
    }
    win.on('close', writeState);
    if (updater) win.on('focus', () => updater.focused());

    // Tasten: F11 / Alt+Enter = Vollbild umschalten. F12 = Entwicklerwerkzeuge (zum Fehlersuchen,
    // nicht bei Steam: dort macht F12 ein Bildschirmfoto).
    win.webContents.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown') return;
      if (input.key === 'F11' || (input.key === 'Enter' && input.alt)) {
        e.preventDefault();
        win.setFullScreen(!win.isFullScreen());
      } else if (input.key === 'F12' && !STEAM) {
        e.preventDefault();
        win.webContents.toggleDevTools();
      }
    });

    // Links nach draußen im normalen Browser öffnen, im Spiel-Fenster bleibt nur das Spiel.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    win.webContents.on('will-navigate', (e, url) => {
      if (!url.startsWith(`${SCHEME}://${HOST}/`)) {
        e.preventDefault();
        if (/^https?:/.test(url)) shell.openExternal(url);
      }
    });

    win.loadURL(`${SCHEME}://${HOST}/index.html`);
    win.on('closed', () => { win = null; });
  }

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(writeState, 400);
  }

  ipcMain.handle('kb:toggle-fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); return win ? win.isFullScreen() : false; });
  ipcMain.handle('kb:is-fullscreen', () => (win ? win.isFullScreen() : false));
  ipcMain.handle('kb:quit', () => { if (win) win.close(); });
  if (updater) {
    ipcMain.handle('kb:update-state', () => { updater.gameWorks(); return updater.state(); });
    ipcMain.handle('kb:update-install', () => updater.install());
    ipcMain.handle('kb:update-check', () => updater.check());
    ipcMain.handle('kb:update-page', () => updater.openPage());
  }
  if (STEAM) {
    const store = createStore(app.getPath('appData'), app.getVersion(), DEMO);
    ipcMain.on('kb:stand-start', (e, all, mark) => { e.returnValue = store.start(all, mark); });
    ipcMain.on('kb:stand-ende', (e, all) => { e.returnValue = store.write(all); });
    ipcMain.handle('kb:stand', (_e, all) => store.write(all));
  }

  app.whenReady().then(() => {
    // app://kruemel/<pfad> -> Datei in app/ (Pfad-Ausbruch wird abgewiesen)
    protocol.handle(SCHEME, (req) => {
      const url = new URL(req.url);
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/' || rel === '') rel = '/index.html';
      const file = path.normalize(path.join(appDir, rel));
      if (url.host !== HOST || !file.startsWith(appDir + path.sep)) {
        return new Response('nicht gefunden', { status: 404 });
      }
      // Geladene Pakete enthalten keine Songs (zu groß): die mitgelieferten nehmen, wenn es sie gibt
      if (rel.startsWith('/songs/') && !fs.existsSync(file)) {
        const own = path.join(BUNDLED, 'songs', path.basename(rel));
        if (!fs.existsSync(own)) return new Response('nicht gefunden', { status: 404 });
        return net.fetch(pathToFileURL(own).toString());
      }
      return net.fetch(pathToFileURL(file).toString());
    });
    // Chromium lädt sonst beim Start ein Wörterbuch aus dem Netz; das Spiel soll ganz ohne Internet auskommen
    session.defaultSession.setSpellCheckerEnabled(false);
    createWindow();
    if (updater) {
      updater.start();
      updates.cleanupOld(process.argv);
    }
  });

  app.on('window-all-closed', () => app.quit());
}
}
