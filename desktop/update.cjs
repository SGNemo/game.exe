// Updates für die Desktop-Version (Wunsch der Person: Exe und portable sollen sich leicht aktualisieren).
// Quelle: das Vorab-Release "desktop-develop" auf GitHub (die Action lädt dort latest.yml + .exe-Dateien hoch).
// - Setup-Version (installiert): electron-updater lädt das neue Setup im Hintergrund und installiert es beim
//   Neustart (Knopf im Spiel) oder spätestens beim nächsten Beenden, still und ohne Fragen.
// - Portable Version: lädt die neue portable .exe in denselben Ordner, startet sie auf Knopfdruck und löscht
//   danach die alte Datei. Die neue Fassung wartet, bis die alte ganz beendet ist (sonst wäre der Spielstand
//   noch gesperrt).
// Der Spielstand liegt bei beiden in %APPDATA%\Krümelbruch und wird nie angefasst.
const { app, net, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const FEED = 'https://github.com/SGNemo/game.exe/releases/download/desktop-develop/';
const PAGE = 'https://github.com/SGNemo/game.exe/releases/tag/desktop-develop';
const FIRST_CHECK_MS = 8_000;
const EVERY_MS = 30 * 60_000;

/** "0.10.12" -> [0, 10, 12]; vergleicht Zahl für Zahl. */
function newer(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0;
  }
  return false;
}

/** Alte portable Datei nach einem Update löschen (die neue Fassung bekommt ihren Pfad mit). */
function cleanupOld(argv) {
  const arg = argv.find((a) => a.startsWith('--kb-old='));
  if (!arg) return;
  const old = arg.slice('--kb-old='.length);
  const me = process.env.PORTABLE_EXECUTABLE_FILE || '';
  if (!/\.exe$/i.test(old) || path.resolve(old) === path.resolve(me)) return;
  let tries = 0;
  const go = () => {
    try { fs.unlinkSync(old); } catch (e) {
      if (e && e.code === 'ENOENT') return;
      if (++tries < 20) setTimeout(go, 1500);
    }
  };
  setTimeout(go, 2000);
}

/** Wartet, bis der alte Prozess (Spielstand-Sperre) weg ist. */
function waitForPid(pid, maxMs = 30_000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => {
      let alive = true;
      try { process.kill(pid, 0); } catch { alive = false; }
      if (!alive || Date.now() - t0 > maxMs) setTimeout(resolve, alive ? 0 : 1200);
      else setTimeout(tick, 250);
    };
    tick();
  });
}

function createUpdater(send) {
  const current = app.getVersion();
  const portableFile = process.env.PORTABLE_EXECUTABLE_FILE || '';
  const kind = portableFile ? 'portable' : 'setup';
  let state = { state: 'idle', current, kind, version: '', percent: 0 };
  const set = (patch) => { state = { ...state, ...patch }; send(state); };

  let nsis = null; // electron-updater (nur Setup-Version)
  let readyFile = ''; // portable: fertig geladene neue .exe
  let busy = false;

  async function flush() {
    try { await session.defaultSession.flushStorageData(); } catch { /* egal */ }
  }

  // ---- Setup-Version ----
  function setupNsis() {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.setFeedURL({ provider: 'generic', url: FEED });
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = null;
    autoUpdater.on('update-available', (i) => set({ state: 'downloading', version: i.version, percent: 0 }));
    autoUpdater.on('download-progress', (p) => set({ state: 'downloading', percent: Math.round(p.percent || 0) }));
    autoUpdater.on('update-downloaded', (i) => set({ state: 'ready', version: i.version, percent: 100 }));
    autoUpdater.on('error', () => { if (state.state === 'downloading') set({ state: 'error' }); });
    nsis = autoUpdater;
  }

  // ---- Portable Version ----
  async function checkPortable() {
    const res = await net.fetch(FEED + 'latest.yml?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const m = /^version:\s*['"]?([0-9.]+)/m.exec(await res.text());
    if (!m || !newer(m[1], current)) return;
    const version = m[1];
    if (state.state === 'ready' && state.version === version) return;
    const name = `Kruemelbruch-${version}-portable.exe`;
    let dir = path.dirname(portableFile);
    try { fs.accessSync(dir, fs.constants.W_OK); } catch { dir = app.getPath('downloads'); }
    const target = path.join(dir, name);
    if (path.resolve(target) === path.resolve(portableFile)) return;
    set({ state: 'downloading', version, percent: 0 });
    if (!fs.existsSync(target)) {
      const part = target + '.part';
      const dl = await net.fetch(FEED + name, { cache: 'no-store' });
      if (!dl.ok || !dl.body) throw new Error('download ' + dl.status);
      const total = Number(dl.headers.get('content-length')) || 0;
      const out = fs.createWriteStream(part);
      let got = 0, lastPct = -1;
      try {
        const reader = dl.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          got += value.length;
          if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
          const pct = total ? Math.floor((got / total) * 100) : 0;
          if (pct !== lastPct) { lastPct = pct; set({ percent: pct }); }
        }
        await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
      } catch (e) {
        out.destroy();
        try { fs.unlinkSync(part); } catch { /* egal */ }
        throw e;
      }
      if (total && got !== total) { try { fs.unlinkSync(part); } catch { /* egal */ } throw new Error('unvollständig'); }
      fs.renameSync(part, target);
    }
    readyFile = target;
    set({ state: 'ready', version, percent: 100 });
  }

  async function check() {
    if (busy || state.state === 'ready') return;
    busy = true;
    try {
      if (nsis) await nsis.checkForUpdates();
      else await checkPortable();
    } catch {
      if (state.state === 'downloading') set({ state: 'error' });
    } finally { busy = false; }
  }

  async function install() {
    if (state.state === 'error') { shell.openExternal(PAGE); return; }
    if (state.state !== 'ready') return;
    await flush();
    if (nsis) { nsis.quitAndInstall(true, true); return; }
    if (!readyFile || !fs.existsSync(readyFile)) { set({ state: 'error' }); return; }
    const child = spawn(readyFile, [`--kb-wait=${process.pid}`, `--kb-old=${portableFile}`], {
      detached: true, stdio: 'ignore', cwd: path.dirname(readyFile),
    });
    child.unref();
    app.quit();
  }

  return {
    start() {
      if (!app.isPackaged) return; // npm start: kein Update
      try { if (!portableFile) setupNsis(); } catch { return; }
      setTimeout(check, FIRST_CHECK_MS);
      setInterval(check, EVERY_MS);
    },
    state: () => state,
    install,
  };
}

module.exports = { createUpdater, cleanupOld, waitForPid, newer };
