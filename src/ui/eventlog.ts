// Verlauf (Runde 25, Wunsch der Person): Fenster zum Nachlesen aller Meldungen, die schnell
// durch die Spur rechts oben laufen. Knopf in der Knopfreihe oben (mit Zahl für Neues), Taste V.
// Sammelt alles aus `game.rewards.onToast` (also auch `game.banner`), große Zonen-Schriftzüge und Erfolge.
import { EventLog, LOG_CATS, clock, groupEntries, type LogCat, type LogEntry } from '../data/eventlog';
import type { Game } from '../world/game';
import { esc, isModalOpen, openModal } from './modal';

const KEY = 'kb-log';
let log = new EventLog();
let game: Game | null = null;
let btn: HTMLButtonElement | null = null;
let badge: HTMLElement | null = null;
let dirty = false, rev = 0, shownRev = -1;
let filter: LogCat | 'alle' = 'alle';
let open = false;
/** Neu seit dem letzten Öffnen (für die Markierung im offenen Fenster). */
let openedSeen = 0;
let lastSplash: unknown = null;

/** Eine Meldung ins Protokoll (auch von außen, z. B. Erfolge). */
export function logEvent(text: string, sub = '', color = '#cfc6e6', cat?: LogCat) {
  if (!log.add(text, sub, color, Date.now(), cat)) return;
  dirty = true; rev++;
}

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) log = EventLog.from(JSON.parse(raw)); } catch { log = new EventLog(); }
}
function save() {
  if (!dirty) return;
  dirty = false;
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* voll: egal */ }
}

const ICON = `<svg viewBox="0 0 9 9" width="18" height="18" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><rect x="1" y="0" width="7" height="1"/><rect x="0" y="1" width="1" height="2"/><rect x="8" y="1" width="1" height="2"/><rect x="1" y="3" width="1" height="5"/><rect x="7" y="3" width="1" height="5"/><rect x="2" y="8" width="5" height="1"/><rect x="1" y="1" width="7" height="2" opacity=".35"/><rect x="3" y="4" width="3" height="1"/><rect x="3" y="6" width="3" height="1"/></svg>`;

export function initEventLog(g: Game) {
  game = g;
  load();
  g.rewards.onToast(t => { if (!t.go) logEvent(t.text, t.sub, t.color); }); // Ankündigungen (go) gelten nur jetzt
  const full = document.getElementById('full');
  btn = document.createElement('button');
  btn.id = 'btn-log';
  btn.className = 'sq';
  btn.title = 'Verlauf: alles, was zuletzt passiert ist (V)';
  btn.setAttribute('aria-label', 'Verlauf');
  btn.innerHTML = ICON + '<em hidden></em>';
  badge = btn.querySelector('em');
  full?.parentElement?.insertBefore(btn, full);
  btn.addEventListener('click', () => { g.userActed(); openLog(); });
  window.addEventListener('keydown', e => {
    if ((e.key !== 'v' && e.key !== 'V') || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest?.('textarea, input')) return;
    if (open) { document.querySelector<HTMLElement>('#panel .close')?.click(); return; }
    if (isModalOpen()) return;
    g.userActed(); openLog();
  });
  setInterval(save, 5000);
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}

/** Je Bild: Zonen-Schriftzug mitschreiben, Zahl am Knopf, offenes Fenster auffrischen. */
export function updateEventLog() {
  const g = game;
  if (!g || !btn || !badge) return;
  if (g.splash && g.splash !== lastSplash) logEvent(`${g.splash.label}: ${g.splash.text}`, g.splash.sub, g.splash.color, 'fort');
  lastSplash = g.splash;
  const n = open ? 0 : log.unseen();
  const txt = n > 99 ? '99+' : String(n);
  if (badge.textContent !== txt) badge.textContent = txt;
  badge.hidden = n === 0;
  if (open && shownRev !== rev) renderList();
  if (open && !document.getElementById('logbox')) { open = false; log.seen = Date.now(); dirty = true; }
}

/** Runde 34: Einträge für die Zusammenfassung „Während du weg warst“. */
export function logEntries(): readonly LogEntry[] { return log.list; }

export function openLog() {
  openedSeen = log.seen;
  open = true;
  const neu = log.unseen();
  const p = openModal(`
    <div class="loghead">
      <h2>Verlauf</h2>
      <p>${neu ? `<b>${neu}</b> neue ${neu === 1 ? 'Meldung' : 'Meldungen'}, seit du zuletzt reingeschaut hast.` : 'Alles, was zuletzt passiert ist. Nichts verpasst.'}</p>
    </div>
    <div class="logcats" role="group" aria-label="Filter">${LOG_CATS.map(c => `<button data-cat="${c.id}" class="${c.id === filter ? 'on' : ''}">${esc(c.name)}<i></i></button>`).join('')}</div>
    <div id="logbox" tabindex="-1"></div>`, true, () => { open = false; log.seen = Date.now(); dirty = true; save(); });
  p.classList.add('logpanel');
  p.querySelector('.logcats')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-cat]');
    if (!b) return;
    filter = b.dataset.cat as LogCat | 'alle';
    p.querySelectorAll('.logcats button').forEach(x => x.classList.toggle('on', x === b));
    shownRev = -1; renderList();
    document.getElementById('logbox')?.scrollTo({ top: 0 });
  });
  log.seen = Date.now(); dirty = true;
  shownRev = -1;
  renderList();
}

function row(e: LogEntry): string {
  const isNew = e.t > openedSeen;
  return `<div class="logrow${isNew ? ' new' : ''}" style="--c:${esc(e.color)}">
    <span class="lt">${clock(e.t)}</span>
    <div class="lx"><b>${esc(e.text)}${e.n > 1 ? `<em>×${e.n}</em>` : ''}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</div>
  </div>`;
}

function renderList() {
  const box = document.getElementById('logbox');
  if (!box) return;
  shownRev = rev;
  // Zahlen an den Filtern
  const counts: Record<string, number> = { alle: log.list.length };
  for (const e of log.list) counts[e.cat] = (counts[e.cat] ?? 0) + 1;
  box.parentElement?.querySelectorAll<HTMLElement>('.logcats button').forEach(b => {
    const n = counts[b.dataset.cat!] ?? 0;
    b.querySelector('i')!.textContent = n ? String(n) : '';
    b.classList.toggle('empty', !n);
  });
  const list = filter === 'alle' ? log.list : log.list.filter(e => e.cat === filter);
  if (!list.length) {
    box.innerHTML = `<div class="logempty"><b>Noch nichts hier.</b><span>Sobald etwas passiert, steht es hier zum Nachlesen.</span></div>`;
    return;
  }
  const keep = box.scrollTop;
  box.innerHTML = groupEntries(list, Date.now())
    .map(gr => `<section><h4>${esc(gr.label)}</h4>${gr.items.map(row).join('')}</section>`).join('');
  box.scrollTop = keep;
}
