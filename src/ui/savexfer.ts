// Fenster „Spielstand übertragen“: zwischen Test-Website und Desktop-Version (oder zwei Geräten) umziehen.
// Mitnehmen als Datei oder Code, Holen per Datei, Code oder Zwischenablage. Vor dem Überschreiben
// fragt das Spiel nach und hebt den alten Stand als Sicherung auf (Hauptmenü → „Alten Spielstand zurückholen“).
import { DEMO } from '../data/demo';
import { BACKUP_KEY, SAVE_KEY, serialize, STAND_KEYS, type Fassung, type GameState } from '../state';
import { setFassung } from '../data/schlank';
import { fileName, makeCode, makeFile, readTransfer, whyText, FILE_EXT, type TransferInfo } from '../savefile';
import { fmtTime } from '../format';
import { closeModal, openModal } from './modal';

const esc = (t: string) => t.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

export interface TransferOpts {
  /** Aktueller Spielstand (null = noch keiner, z. B. frisch installierte Desktop-Version). */
  current: () => GameState | null;
  /** Vor dem Überschreiben: laufendes Spiel anhalten und nicht mehr speichern. */
  lock?: () => void;
}

function describe(s: GameState): string {
  const bits = [`Level ${s.xp?.lvl ?? 1}`, `${s.totals.maxDepth} m tief`, `${fmtTime(s.totals.playSec)} gespielt`];
  if (s.kern?.count) bits.push(`${s.kern.count}× Kernbruch`);
  return bits.join(' · ');
}

function when(ms: number): string {
  if (!ms) return '';
  const ago = (Date.now() - ms) / 1000;
  if (ago < 60) return 'gerade eben gespeichert';
  if (ago > 0) return `gespeichert vor ${fmtTime(ago)}`;
  return 'gespeichert ' + new Date(ms).toLocaleString('de-DE');
}

/** Lädt Text als Datei herunter (im Browser in den Download-Ordner, in der Desktop-Version mit Speichern-Dialog). */
export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Schreibt den neuen Stand; der alte wandert in die Sicherung. Danach startet das Spiel neu. */
export function applyImport(s: GameState, lock?: () => void, store: Pick<Storage, 'getItem' | 'setItem'> = localStorage, reload = () => location.reload()) {
  lock?.();
  const old = store.getItem(SAVE_KEY);
  if (old) store.setItem(BACKUP_KEY, old);
  // Kein doppelter Offline-Fortschritt: die Zeit auf dem anderen Gerät zählt nicht noch einmal als Abwesenheit
  s.lastSave = Date.now();
  store.setItem(SAVE_KEY, serialize(s));
  reload();
}

/** Der Stand gehört zur anderen Fassung: dort ablegen (mit Sicherung) und dorthin wechseln. Der Stand der laufenden bleibt liegen. */
export function applyFremd(roh: Record<string, unknown>, f: Fassung, lock?: () => void, store: Pick<Storage, 'getItem' | 'setItem'> = localStorage, wechsel = () => { setFassung(f === 'schlank'); location.replace(location.pathname); }) {
  lock?.();
  const k = STAND_KEYS[f], old = store.getItem(k.save);
  if (old) store.setItem(k.backup, old);
  store.setItem(k.save, JSON.stringify({ ...roh, lastSave: Date.now() }));
  wechsel();
}

export function openSaveTransfer(o: TransferOpts) {
  const cur = o.current();
  const p = openModal(`
    <h2>Spielstand übertragen</h2>
    ${DEMO ? '<p>Mit dem Code oder der Datei nimmst du dein Dorf auf einen anderen PC oder später ins volle Spiel mit.</p>' : `<p>So ziehst du zwischen Test-Website und Desktop-Version um (oder auf einen anderen PC): Auf dem alten Gerät <b>mitnehmen</b>, auf dem neuen <b>holen</b>. Einstellungen wie Lautstärke bleiben je Gerät.</p>`}
    <h3>Mitnehmen</h3>
    ${cur ? `<p>Dein Dorf: ${esc(describe(cur))}</p>
    <div class="row"><button class="primary" id="sx-file">Als Datei speichern</button><button id="sx-copy">Code kopieren</button><span id="sx-outmsg" style="color:var(--ok)"></span></div>` : '<p>Hier gibt es noch keinen Spielstand zum Mitnehmen.</p>'}
    <h3>Holen</h3>
    <p>Datei wählen (oder hier hineinziehen) oder einen Code einfügen. Vor dem Laden fragt das Spiel nach.</p>
    <div class="row"><button id="sx-pick">Datei wählen …</button><button id="sx-paste">Aus Zwischenablage</button><input type="file" id="sx-input" accept="${FILE_EXT},.json,.txt,application/json,text/plain" hidden></div>
    <textarea id="sx-code" placeholder="Hier einen Spielstand-Code einfügen" spellcheck="false"></textarea>
    <div class="row" style="margin-top:8px"><button id="sx-load">Code laden</button><span id="sx-inmsg" style="color:#ff9a8a"></span></div>`);
  const $ = <T extends HTMLElement>(id: string) => p.querySelector<T>('#' + id)!;
  const code = $<HTMLTextAreaElement>('sx-code');
  const inMsg = (t: string) => { $('sx-inmsg').textContent = t; };

  if (cur) {
    $('sx-file').addEventListener('click', () => {
      downloadText(fileName(), makeFile(o.current() ?? cur));
      $('sx-outmsg').textContent = 'Datei gespeichert (Download-Ordner).';
    });
    $('sx-copy').addEventListener('click', async () => {
      code.value = makeCode(o.current() ?? cur);
      code.select();
      try { await navigator.clipboard.writeText(code.value); $('sx-outmsg').textContent = 'Code kopiert!'; } catch { $('sx-outmsg').textContent = 'Markiert, bitte selbst kopieren (Strg+C).'; }
    });
  }

  const tryText = (text: string) => {
    const r = readTransfer(text);
    if (!r.ok) { inMsg(whyText(r)); return; }
    inMsg('');
    confirmImport(r.state, r.info, o, r.roh ? { f: r.fassung, roh: r.roh } : null);
  };
  const readFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20_000_000) { inMsg('Die Datei ist zu groß für einen Spielstand.'); return; }
    f.text().then(tryText, () => inMsg('Die Datei ließ sich nicht lesen.'));
  };
  const input = $<HTMLInputElement>('sx-input');
  $('sx-pick').addEventListener('click', () => input.click());
  input.addEventListener('change', () => { readFile(input.files?.[0]); input.value = ''; });
  $('sx-paste').addEventListener('click', async () => {
    try {
      const t = await navigator.clipboard.readText();
      code.value = t;
      tryText(t);
    } catch { inMsg('Kein Zugriff auf die Zwischenablage: bitte mit Strg+V ins Feld einfügen.'); code.focus(); }
  });
  $('sx-load').addEventListener('click', () => tryText(code.value));
  p.addEventListener('dragover', e => { e.preventDefault(); });
  p.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f) readFile(f);
    else { const t = e.dataTransfer?.getData('text/plain'); if (t) { code.value = t; tryText(t); } }
  });
}

/** `fremd`: der Stand gehört zur anderen Fassung, dann wird nichts von hier ersetzt. */
function confirmImport(s: GameState, info: TransferInfo, o: TransferOpts, fremd: { f: Fassung; roh: Record<string, unknown> } | null) {
  const cur = fremd ? null : o.current();
  const from = [info.app ? `aus v${info.app}` : '', when(info.at)].filter(Boolean).join(', ');
  const p = openModal(`
    <h2>Diesen Spielstand laden?</h2>
    ${fremd ? `<p>${fremd.f === 'gross' ? 'Dieser Spielstand ist aus dem <b>großen Spiel</b> (alte Fassung).' : 'Dieser Spielstand ist aus dem <b>neuen Krümelbruch</b>.'} Das Spiel wechselt dorthin. Dein Stand hier bleibt liegen. Liegt dort schon einer, wird er als Sicherung aufgehoben.</p>` : ''}
    <div class="mm-save" style="margin:6px 0"><b>Neu</b><span>${esc(describe(s))}</span>${from ? `<small>${esc(from)}</small>` : ''}</div>
    ${cur ? `<div class="mm-save" style="margin:6px 0"><b>Jetzt hier</b><span>${esc(describe(cur))}</span></div>
    <p>Dein jetziger Spielstand wird ersetzt. Keine Sorge: Das Spiel hebt ihn als <b>Sicherung</b> auf. Im Hauptmenü holst du ihn mit „Alten Spielstand zurückholen“ wieder, solange du nicht noch einmal etwas lädst oder neu anfängst.</p>
    <div class="row"><button id="sc-keep">Jetzigen Stand vorher als Datei speichern</button><span id="sc-msg" style="color:var(--ok)"></span></div>` : ''}
    <div class="row" style="margin-top:14px"><button class="primary" id="sc-no">Abbrechen</button><button class="danger" id="sc-yes">Ja, laden</button></div>`);
  p.querySelector('#sc-keep')?.addEventListener('click', () => {
    const c = o.current();
    if (!c) return;
    downloadText(fileName(), makeFile(c));
    p.querySelector('#sc-msg')!.textContent = 'Gespeichert.';
  });
  p.querySelector('#sc-no')!.addEventListener('click', () => { closeModal(); openSaveTransfer(o); });
  p.querySelector('#sc-yes')!.addEventListener('click', () => { closeModal(); if (fremd) applyFremd(fremd.roh, fremd.f, o.lock); else applyImport(s, o.lock); });
}
