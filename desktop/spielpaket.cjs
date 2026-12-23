// Spiel-Pakete: Updates ohne neue .exe (Runde 55). Die Website legt bei jedem Build ein kleines Paket (nur das Spiel,
// ~7 MB) unter einer nicht verlinkten Adresse ab; die Hülle lädt es nach %APPDATA%\Krümelbruch\spiel\<version> und
// zeigt es statt des mitgelieferten Spiels. So kommen Updates auch an, wenn das Repo privat ist.
// Kein Schlüssel nötig: die Adresse (ablage.json) ist nur nicht verlinkt, sie schützt keine Geheimnisse.
// Läuft ohne Electron, damit Test und tools/spielpaket.mjs dieselben Regeln nutzen.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');

/** So oft darf ein Paket starten, ohne dass sich das Spiel meldet; danach gilt es als kaputt. */
const MAX_TRIES = 3;
const VERSION = /^\d+\.\d+\.\d+$/;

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

const sha512 = (buf) => createHash('sha512').update(buf).digest('base64');

/** [{ name, data }] -> eine gepackte Datei: Länge des Verzeichnisses, Verzeichnis, Inhalte. */
function pack(files) {
  const head = Buffer.from(JSON.stringify(files.map((f) => [f.name, f.data.length])));
  const len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  return zlib.gzipSync(Buffer.concat([len, head, ...files.map((f) => f.data)]), { level: 9 });
}

function unpack(buf) {
  const raw = zlib.gunzipSync(buf);
  let at = 4 + raw.readUInt32LE(0);
  const out = JSON.parse(raw.subarray(4, at).toString('utf8')).map(([name, size]) => {
    const data = raw.subarray(at, at + size);
    at += size;
    return { name, data };
  });
  if (at !== raw.length) throw new Error('unvollständig');
  return out;
}

/** Geprüfte Beschreibung aus stand.json, sonst Fehler. */
function readManifest(m) {
  if (!m || !VERSION.test(m.version) || !(m.huelle >= 1) || !/^[\w.-]+$/.test(m.datei) || typeof m.sha512 !== 'string') throw new Error('stand.json ungültig');
  const https = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
  return { version: m.version, huelle: m.huelle, datei: m.datei, sha512: m.sha512, weiter: https(m.weiter), seite: https(m.seite) };
}

/** Verwaltet die geladenen Pakete im Ordner `root`. `bundled` = Version des mitgelieferten Spiels. */
function createPacks(root, bundled) {
  const dirOf = (v) => path.join(root, v);
  const stateFile = path.join(root, 'stand.json');
  let st = {};
  try { st = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {}; } catch { /* erstes Mal */ }
  const saveState = () => { fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(stateFile, JSON.stringify(st)); };
  const has = (v) => fs.existsSync(path.join(dirOf(v), 'index.html'));

  return {
    has,
    isBad: (v) => st.bad === v,
    address: () => st.adresse || '',
    setAddress(url) { if (url && url !== st.adresse) { st.adresse = url; saveState(); } },

    /** Beim Start: neuestes brauchbares Paket (null = mitgeliefertes Spiel), Altes aufräumen, Versuch zählen. */
    pick() {
      let all = [];
      try { all = fs.readdirSync(root); } catch { return null; }
      let best = null;
      for (const v of all) if (VERSION.test(v) && has(v) && v !== st.bad && newer(v, best || bundled)) best = v;
      if (best && st.tryV === best && st.tries >= MAX_TRIES) { st.bad = best; best = null; saveState(); }
      for (const v of all) if (v !== best && (VERSION.test(v) || v.endsWith('.neu'))) { try { fs.rmSync(dirOf(v), { recursive: true, force: true }); } catch { /* nächstes Mal */ } }
      if (best) this.trying(best);
      return best && { version: best, dir: dirOf(best) };
    },
    /** Vor dem Anzeigen: zählt mit, damit ein kaputtes Paket nicht ewig startet. */
    trying(v) {
      st.tries = st.tryV === v ? (st.tries || 0) + 1 : 1;
      st.tryV = v;
      try { saveState(); } catch { /* egal */ }
      return dirOf(v);
    },
    /** Das Spiel hat sich gemeldet: Paket läuft. */
    works() { if (st.tries) { st.tries = 0; try { saveState(); } catch { /* egal */ } } },

    /** Geladenes Paket prüfen und auspacken; erst am Ende umbenennen, ein Abbruch hinterlässt nie ein halbes Spiel. */
    install(m, buf) {
      if (sha512(buf) !== m.sha512) throw new Error('unvollständig (sha512)');
      const files = unpack(buf);
      const tmp = dirOf(m.version) + '.neu';
      fs.rmSync(tmp, { recursive: true, force: true });
      for (const f of files) {
        const to = path.normalize(path.join(tmp, f.name));
        if (!to.startsWith(tmp + path.sep)) throw new Error('ungültiger Name ' + f.name);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.writeFileSync(to, f.data);
      }
      if (!fs.existsSync(path.join(tmp, 'index.html'))) throw new Error('unvollständig');
      fs.rmSync(dirOf(m.version), { recursive: true, force: true });
      fs.renameSync(tmp, dirOf(m.version));
    },
  };
}

module.exports = { MAX_TRIES, newer, sha512, pack, unpack, readManifest, createPacks };
