// Updates für die Desktop-Version (Wunsch der Person: Exe und portable sollen sich leicht aktualisieren).
// Zuerst wird nach einem kleinen Spiel-Paket gesucht (spielpaket.cjs, Adresse in ablage.json): das reicht, solange sich
// nur das Spiel ändert. Eine neue .exe braucht es nur, wenn sich die Hülle ändert („huelle“ in ablage.json hochgezählt).
// Quelle der .exe-Dateien: das Vorab-Release "desktop-develop" auf GitHub (die Action lädt dort latest.yml + .exe-Dateien hoch).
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
const { newer, readManifest, createPacks } = require('./spielpaket.cjs');
const ABLAGE = require('./ablage.json');

const FEED = 'https://github.com/SGNemo/game.exe/releases/download/desktop-develop/';
const PAGE = 'https://github.com/SGNemo/game.exe/releases/tag/desktop-develop';
const FIRST_CHECK_MS = 8_000;
const EVERY_MS = 10 * 60_000;
const FOCUS_MIN_MS = 3 * 60_000;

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

function createUpdater(send, showGame) {
  const packs = createPacks(path.join(app.getPath('userData'), 'spiel'), app.getVersion());
  const picked = packs.pick();
  let current = picked ? picked.version : app.getVersion(); // Version des Spiels, nicht der Hülle
  let readyPack = ''; // fertig geladenes Spiel-Paket
  const portableFile = process.env.PORTABLE_EXECUTABLE_FILE || '';
  const kind = portableFile ? 'portable' : 'setup';
  let page = ABLAGE.seite || PAGE; // muss vor state stehen, sonst stürzt die Hülle beim Start ab
  // state: idle | checking | uptodate | downloading | ready | error (reason = kurzer Grund auf Deutsch)
  let state = { state: 'idle', current, kind, version: '', percent: 0, reason: '', checked: 0, page };
  const set = (patch) => { state = { ...state, ...patch }; send(state); };

  let nsis = null; // electron-updater (nur Setup-Version)
  let nsisReady = false;
  let readyFile = ''; // portable: fertig geladene neue .exe
  let busy = null;

  // Kleines Protokoll in %APPDATA%\Krümelbruch\update.log (zum Nachsehen, wenn etwas hakt)
  const logFile = () => path.join(app.getPath('userData'), 'update.log');
  function log(msg) {
    try {
      const f = logFile();
      if (fs.existsSync(f) && fs.statSync(f).size > 200_000) fs.renameSync(f, f + '.alt');
      fs.appendFileSync(f, `${new Date().toISOString()} v${current} ${kind}: ${msg}\n`);
    } catch { /* egal */ }
  }
  function reasonOf(e) {
    const m = String((e && e.message) || e || '');
    if (/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_NETWORK|ECONNRE|ETIMEDOUT|ERR_CONNECTION|ERR_TIMED_OUT/i.test(m)) return 'Keine Verbindung zum Internet.';
    if (/EACCES|EPERM|EBUSY/i.test(m)) return 'Ordner ist schreibgeschützt oder die Datei ist gesperrt.';
    if (/ENOSPC/i.test(m)) return 'Kein Platz mehr auf der Festplatte.';
    if (/neue Datei nötig/.test(m)) return 'Für die neue Version brauchst du einmal die neue Datei.';
    if (/404|latest\.yml/i.test(m)) return 'Die neue Version wird gerade gebaut. Bitte in ein paar Minuten nochmal.';
    if (/unvollständig|sha512|checksum/i.test(m)) return 'Download war unvollständig.';
    return 'Unbekannter Fehler (' + m.slice(0, 80) + ').';
  }

  async function flush() {
    try { await session.defaultSession.flushStorageData(); } catch { /* egal */ }
  }

  // ---- Spiel-Paket (beide Versionen) ----
  async function fetchManifest() {
    let err;
    for (const base of new Set([packs.address(), ABLAGE.adresse])) {
      if (!base) continue;
      try {
        const res = await net.fetch(base + 'stand.json?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('stand.json ' + res.status);
        return { base, ...readManifest(await res.json()) };
      } catch (e) { err = e; }
    }
    throw err;
  }
  /** true = erledigt, false = nichts Neues dort, dann noch nach einer neuen .exe sehen. */
  async function checkPack() {
    const m = await fetchManifest();
    if (m.weiter) packs.setAddress(m.weiter);
    if (m.seite) page = m.seite;
    if (!newer(m.version, current) || packs.isBad(m.version)) return false;
    if (m.huelle > ABLAGE.huelle) throw new Error('neue Datei nötig');
    if (!packs.has(m.version)) {
      set({ state: 'downloading', version: m.version, percent: 0, reason: '' });
      log('lade Paket ' + m.version);
      const dl = await net.fetch(m.base + m.datei, { cache: 'no-store' });
      if (!dl.ok) throw new Error('download ' + dl.status);
      packs.install(m, Buffer.from(await dl.arrayBuffer()));
    }
    readyPack = m.version;
    log('bereit Paket ' + m.version);
    set({ state: 'ready', version: m.version, percent: 100 });
    return true;
  }
  async function checkExe() {
    if (nsis) await checkNsis();
    else if (portableFile) await checkPortable();
  }
  async function checkAll() {
    let done = false, packErr = null;
    try { done = await checkPack(); } catch (e) { packErr = e; log('Paket: ' + e); }
    if (done) return;
    try { await checkExe(); } catch (e) {
      log('Exe: ' + e);
      // Paket-Ablage erreichbar und nichts Neues: dass es die .exe-Quelle nicht (mehr) gibt, stört dann nicht
      if (!packErr) { if (state.state === 'downloading') throw e; set({ state: 'uptodate', version: current }); return; }
      throw /neue Datei/.test(packErr.message) ? packErr : e;
    }
    // die .exe-Quelle kennt die neue Hülle (noch) nicht: das ist kein „alles aktuell“
    if (packErr && /neue Datei/.test(packErr.message) && state.state === 'uptodate') throw packErr;
  }

  // ---- Setup-Version ----
  function setupNsis() {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.setFeedURL({ provider: 'generic', url: FEED });
    autoUpdater.autoDownload = false; // erst mit dem Stand des Spiel-Pakets vergleichen
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = { info: (m) => log('info ' + m), warn: (m) => log('warn ' + m), error: (m) => log('error ' + m), debug: () => {} };
    autoUpdater.on('download-progress', (p) => set({ state: 'downloading', percent: Math.round(p.percent || 0) }));
    autoUpdater.on('update-downloaded', (i) => { log('bereit ' + i.version); nsisReady = true; readyPack = ''; set({ state: 'ready', version: i.version, percent: 100 }); });
    nsis = autoUpdater;
  }
  async function checkNsis() {
    const r = await nsis.checkForUpdates();
    const v = r && r.updateInfo && r.updateInfo.version;
    if (!v || !newer(v, current)) { set({ state: 'uptodate', version: v || current }); return; }
    if (state.version === v && nsisReady) { set({ state: 'ready', percent: 100 }); return; }
    set({ state: 'downloading', version: v, percent: 0, reason: '' });
    await nsis.downloadUpdate();
  }

  // ---- Portable Version ----
  async function checkPortable() {
    const res = await net.fetch(FEED + 'latest.yml?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('latest.yml ' + res.status);
    const m = /^version:\s*['"]?([0-9.]+)/m.exec(await res.text());
    if (!m) throw new Error('latest.yml ohne Version');
    const version = m[1];
    if (!newer(version, current)) { set({ state: 'uptodate', version }); return; }
    if (state.version === version && readyFile && fs.existsSync(readyFile)) { set({ state: 'ready', percent: 100 }); return; }
    const name = `Kruemelbruch-${version}-portable.exe`;
    let dir = path.dirname(portableFile);
    try { fs.accessSync(dir, fs.constants.W_OK); } catch { dir = app.getPath('downloads'); }
    const target = path.join(dir, name);
    if (path.resolve(target) === path.resolve(portableFile)) { set({ state: 'uptodate', version }); return; }
    set({ state: 'downloading', version, percent: 0, reason: '' });
    log('lade ' + name + ' nach ' + dir);
    const part = target + '.part';
    const dl = await net.fetch(FEED + name, { cache: 'no-store' });
    if (!dl.ok || !dl.body) throw new Error('download ' + dl.status);
    const total = Number(dl.headers.get('content-length')) || 0;
    // Gibt es die Datei schon in voller Größe (früher geladen), nicht nochmal laden
    let have = false;
    try { have = total > 0 && fs.statSync(target).size === total; } catch { /* nicht da */ }
    if (have) { try { await dl.body.cancel(); } catch { /* egal */ } }
    else {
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
      try { fs.unlinkSync(target); } catch { /* nicht da */ }
      fs.renameSync(part, target);
    }
    // ältere, schon geladene neue Fassung aufräumen
    if (readyFile && readyFile !== target) { try { fs.unlinkSync(readyFile); } catch { /* egal */ } }
    readyFile = target; readyPack = '';
    log('bereit ' + target);
    set({ state: 'ready', version, percent: 100 });
  }

  /** Nach Updates suchen. manual = Knopf gedrückt: Fehler immer zeigen. */
  function check(manual = false) {
    if (busy) return busy;
    if (state.state === 'downloading') return Promise.resolve(state);
    const before = state.state;
    if (manual || before === 'idle' || before === 'uptodate' || before === 'error') set({ state: 'checking', reason: '' });
    busy = (async () => {
      try {
        await checkAll();
      } catch (e) {
        log('Fehler ' + ((e && e.stack) || e));
        // still im Hintergrund: ein Fehler beim reinen Nachschauen soll nicht stören
        // schon fertig geladen: das bleibt nutzbar, auch wenn die neue Suche scheitert
        if (before === 'ready') set({ state: 'ready', percent: 100 });
        else if (manual || state.state === 'downloading') set({ state: 'error', reason: reasonOf(e) });
        else set({ state: 'idle', reason: reasonOf(e) });
      } finally {
        // nichts Neues gefunden (z. B. schon fertig geladen): zurück auf den Stand davor
        if (state.state === 'checking') state = { ...state, state: before === 'ready' ? 'ready' : 'uptodate' };
        state.checked = Date.now();
        send(state);
        busy = null;
      }
      return state;
    })();
    return busy;
  }

  async function install() {
    if (state.state !== 'ready') return;
    await flush();
    if (readyPack) {
      current = readyPack; readyPack = '';
      log('zeige Paket ' + current);
      set({ state: 'uptodate', current, version: current, percent: 0 });
      showGame(packs.trying(current));
      return;
    }
    if (nsis) { nsis.quitAndInstall(true, true); return; }
    if (!readyFile || !fs.existsSync(readyFile)) { set({ state: 'error', reason: 'Die geladene Datei fehlt. Bitte nochmal suchen.' }); return; }
    log('starte ' + readyFile);
    const child = spawn(readyFile, [`--kb-wait=${process.pid}`, `--kb-old=${portableFile}`], {
      detached: true, stdio: 'ignore', cwd: path.dirname(readyFile),
    });
    // erst beenden, wenn die neue Datei wirklich läuft (sonst wäre das Spiel einfach zu)
    child.once('error', (e) => { log('Start fehlgeschlagen ' + e); set({ state: 'error', reason: 'Die neue Datei ließ sich nicht starten (' + String(e.message || e).slice(0, 60) + '). Lade sie über die Download-Seite.' }); });
    child.once('spawn', () => { child.unref(); app.quit(); });
  }

  return {
    /** Ordner des geladenen Spiels, null = mitgeliefertes. */
    gameDir: () => picked && picked.dir,
    gameWorks: () => packs.works(),
    start() {
      if (!app.isPackaged) return; // Entwickler-Start: keine Updates (der Knopf sagt es)
      try { if (!portableFile) setupNsis(); } catch (e) { log('setup ' + e); }
      setTimeout(() => check(), FIRST_CHECK_MS);
      setInterval(() => check(), EVERY_MS);
    },
    /** Fenster wieder im Vordergrund: nachsehen, wenn die letzte Suche lange her ist. */
    focused() {
      if (app.isPackaged && Date.now() - state.checked > FOCUS_MIN_MS) check();
    },
    state: () => state,
    check: () => {
      if (!app.isPackaged) { set({ state: 'error', reason: 'Entwickler-Start: hier gibt es keine Updates.' }); return Promise.resolve(state); }
      return check(true);
    },
    install,
    openPage: () => shell.openExternal(page),
  };
}

module.exports = { createUpdater, cleanupOld, waitForPid };
