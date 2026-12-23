// Spielstand als Datei an einem festen Ort (nur Steam-Fassung), damit Steam Cloud ihn sichern kann.
// - Das Spiel speichert weiter ganz normal in localStorage. Die Datei ist eine Kopie davon; sie wird beim Spielen
//   regelmäßig und beim Beenden geschrieben.
// - Beim Start wird verglichen. Hat jemand anderes die Datei geändert (Steam Cloud, anderer PC), wird sie übernommen.
//   Sonst gilt localStorage. So bringt die Steam-Fassung auch den Stand der Setup-/Portable-Version einfach mit,
//   denn alle drei teilen sich denselben Ordner %APPDATA%\Krümelbruch.
// - Bevor etwas ersetzt wird, landet der alte Stand in "vorher.json" (und bei echtem Konflikt auch hinter dem Knopf
//   „Alten Spielstand zurückholen“ im Hauptmenü).
// Ordnername bewusst ohne Umlaut: er wird später in Steam als Cloud-Pfad eingetragen.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SAVE_KEY = 'kruemelbruch-save';
const BACKUP_KEY = 'kruemelbruch-backup';
const DIR = 'Kruemelbruch';
const FILE = 'spielstand.json';

/** Einstellungen, die zum Gerät gehören (Bildschirm, Leistung, Lautstärke): nie von einem anderen PC übernehmen. */
const DEVICE_KEYS = new Set([
  'kb-ui-size', 'kb-fps', 'kb-show-fps', 'kb-gfx', 'kb-light', 'kb-lite', 'kb-fx', 'kb-away-save',
  'kb-side-left', 'kb-side-w', 'kb-cinema', 'kb-vol-amb', 'kb-vol-music', 'kb-vol-sfx',
]);
const wanted = (k) => (k.startsWith('kruemelbruch') || k.startsWith('kb-')) && !DEVICE_KEYS.has(k);

/** Nur die Einträge, die in die Datei gehören. */
function pick(all) {
  const out = {};
  for (const [k, v] of Object.entries(all || {})) if (wanted(k) && typeof v === 'string') out[k] = v;
  return out;
}

/** Wann zuletzt gespeichert wurde (0 = kein lesbarer Spielstand). */
function savedAt(data) {
  try {
    const at = Number(JSON.parse(data[SAVE_KEY]).lastSave);
    return isFinite(at) && at > 0 ? at : 1;
  } catch { return 0; }
}

/**
 * Wer gilt beim Start? `mark` = {id, at}: welche Datei dieser PC zuletzt selbst geschrieben oder übernommen hat.
 * Ergebnis 'local' oder 'file'; conflict = auf beiden Seiten wurde gespielt.
 */
function decide(local, mark, file) {
  if (!file || !savedAt(file.data)) return { use: 'local', conflict: false };
  if (mark && mark.id === file.id) return { use: 'local', conflict: false }; // Datei ist unsere eigene (auch nach Neustart des Spiels)
  const here = savedAt(local);
  if (!here) return { use: 'file', conflict: false };
  if (mark && here <= mark.at) return { use: 'file', conflict: false };      // hier nichts Neues seit dem letzten Abgleich
  return { use: savedAt(file.data) > here ? 'file' : 'local', conflict: true };
}

function parseFile(text) {
  try {
    const f = JSON.parse(text);
    if (!f || f.v !== 1 || typeof f.id !== 'string' || !f.data || typeof f.data !== 'object') return null;
    return { id: f.id, data: pick(f.data) };
  } catch { return null; }
}

/** Erst vollständig daneben schreiben, dann umbenennen: ein Absturz mittendrin macht die Datei nie kaputt. */
function writeSafe(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.neu`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}

function createStore(appData, version) {
  const file = path.join(appData, DIR, FILE);
  const before = path.join(appData, DIR, 'vorher.json');
  const read = () => { try { return parseFile(fs.readFileSync(file, 'utf8')); } catch { return null; } };
  const pack = (id, data) => JSON.stringify({ v: 1, id, version, time: new Date().toISOString(), data });

  /** Schreibt den Stand; gibt die neue Marke zurück oder null, wenn es nicht ging (das Spiel läuft dann normal weiter). */
  function write(all) {
    const data = pick(all);
    const id = crypto.randomUUID();
    try {
      writeSafe(file, pack(id, data));
      return { id, at: savedAt(data) };
    } catch { return null; }
  }

  /** Beim Start: was muss in localStorage geändert werden? null = nichts. */
  function start(all, mark) {
    const local = pick(all);
    const f = read();
    const { use, conflict } = decide(local, mark, f);
    const lost = use === 'file' ? local : conflict ? f.data : null;
    if (lost && savedAt(lost)) {
      // ohne Sicherung wird nichts ersetzt
      try { writeSafe(before, pack('vorher', lost)); } catch { return null; }
    }
    const set = use === 'file' ? { ...f.data } : {};
    if (conflict) set[BACKUP_KEY] = lost[SAVE_KEY];
    if (use === 'file') {
      return { set, remove: Object.keys(local).filter((k) => !(k in set)), mark: { id: f.id, at: savedAt(f.data) } };
    }
    return conflict ? { set, remove: [], mark: null } : null;
  }

  return { file, start, write };
}

module.exports = { createStore, decide, pick, savedAt, parseFile, DEVICE_KEYS, SAVE_KEY, BACKUP_KEY };
