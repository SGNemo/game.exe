// Verlauf (Runde 25, Wunsch der Person): alle Meldungen, die schnell durch die Spur laufen, zum Nachlesen.
// Rein und getestet: Einträge sammeln, gleiche zusammenfassen, Arten erkennen, Zeit-Gruppen bilden.
// Gespeichert wird nur im Browser (`kb-log`), nicht im Spielstand: Bot und Balancing bleiben gleich.

export type LogCat = 'fort' | 'glueck' | 'welt' | 'kampf';
export interface LogEntry { t: number; text: string; sub: string; color: string; n: number; cat: LogCat }

/** So viele Einträge bleiben, ältere fallen weg. */
export const LOG_MAX = 250;
/** Gleiche Meldung innerhalb dieser Zeit = derselbe Eintrag mit Zähler. */
export const LOG_MERGE_MS = 90_000;

export const LOG_CATS: { id: LogCat | 'alle'; name: string }[] = [
  { id: 'alle', name: 'Alles' },
  { id: 'fort', name: 'Fortschritt' },
  { id: 'glueck', name: 'Glück' },
  { id: 'kampf', name: 'Monster' },
  { id: 'welt', name: 'Dorf' },
];

const RULES: [LogCat, RegExp][] = [
  ['kampf', /monster|boss|wächter|jäger|nest|friedhof|glibber|brüll|angriff/i],
  ['glueck', /pack|karte|schatz|fund|los\b|lose|rubbel|gewinn|jackpot|glück|shiny|gem|truhe|kugelregen|automat|rad\b|glücksrad|doppelt|splitter|sticker|wunder|kuriosit|geschenk|bonus|stern/i],
  ['fort', /ebene|tiefe|rekord|level|stufe|neu:|neu im laden|freigeschaltet|erfolg|meilenstein|kernbruch|kern|zone|schicht|siegel|rang|upgrade|gebaut|krümel/i],
];

/** Art einer Meldung aus ihrem Text (erste passende Regel, sonst Dorf & Welt). */
export function catOf(text: string, sub = ''): LogCat {
  if (/^(neu\b|erfolg|freigeschaltet)/i.test(text)) return 'fort';
  for (const [c, re] of RULES) if (re.test(text)) return c;
  for (const [c, re] of RULES) if (re.test(sub)) return c;
  return 'welt';
}

/** Zahlen und ×-Zähler raus, damit „+3 Erz“ und „+5 Erz“ als gleich gelten. */
const sameKey = (s: string) => s.replace(/[\d.,]+\s*[KMBT]?/g, '#').trim();

export class EventLog {
  list: LogEntry[] = [];
  /** Zeit des letzten Öffnens: neuere Einträge gelten als neu. */
  seen = 0;

  add(text: string, sub = '', color = '#cfc6e6', t = Date.now(), cat?: LogCat): LogEntry | null {
    text = (text ?? '').trim();
    if (!text) return null;
    const last = this.list[this.list.length - 1];
    // dieselbe Meldung kurz nacheinander: Zähler hoch, Unterzeile = die neueste
    for (let i = this.list.length - 1; i >= 0 && i >= this.list.length - 6; i--) {
      const e = this.list[i];
      if (t - e.t > LOG_MERGE_MS) break;
      if (sameKey(e.text) === sameKey(text)) {
        e.n++; e.t = t; e.sub = sub; e.text = text;
        if (e !== last) { this.list.splice(i, 1); this.list.push(e); }
        return e;
      }
    }
    const e: LogEntry = { t, text, sub: sub ?? '', color, n: 1, cat: cat ?? catOf(text, sub) };
    this.list.push(e);
    if (this.list.length > LOG_MAX) this.list.splice(0, this.list.length - LOG_MAX);
    return e;
  }

  unseen(): number { let n = 0; for (let i = this.list.length - 1; i >= 0 && this.list[i].t > this.seen; i--) n++; return n; }

  toJSON() { return { v: 1, seen: this.seen, list: this.list }; }

  static from(raw: unknown): EventLog {
    const log = new EventLog();
    const d = raw as { seen?: unknown; list?: unknown } | null;
    if (!d || typeof d !== 'object') return log;
    if (typeof d.seen === 'number' && isFinite(d.seen)) log.seen = d.seen;
    if (Array.isArray(d.list)) for (const x of d.list.slice(-LOG_MAX)) {
      const e = x as Partial<LogEntry>;
      if (!e || typeof e.text !== 'string' || typeof e.t !== 'number') continue;
      const cat = LOG_CATS.some(c => c.id === e.cat) && e.cat ? e.cat : catOf(e.text, e.sub ?? '');
      log.list.push({ t: e.t, text: e.text, sub: typeof e.sub === 'string' ? e.sub : '', color: typeof e.color === 'string' ? e.color : '#cfc6e6', n: Math.max(1, Math.floor(Number(e.n) || 1)), cat });
    }
    return log;
  }
}

/** Überschrift einer Zeit-Gruppe: „Gerade eben“, „Vor 10 Minuten“, „Heute, 14 Uhr“, „Gestern“, Datum. */
export function groupLabel(t: number, now: number): string {
  const min = (now - t) / 60000;
  if (min < 2) return 'Gerade eben';
  if (min < 15) return 'Vor ein paar Minuten';
  if (min < 60) return 'In der letzten Stunde';
  const d = new Date(t), n = new Date(now);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dd = Math.round((day(n) - day(d)) / 86400000);
  if (dd === 0) return `Heute, ${d.getHours()} Uhr`;
  if (dd === 1) return 'Gestern';
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

/** Uhrzeit eines Eintrags, z. B. „14:05“. */
export function clock(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Einträge (neueste zuerst) in Gruppen mit Überschrift. */
export function groupEntries(list: LogEntry[], now: number): { label: string; items: LogEntry[] }[] {
  const out: { label: string; items: LogEntry[] }[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i], label = groupLabel(e.t, now);
    const g = out[out.length - 1];
    if (g && g.label === label) g.items.push(e); else out.push({ label, items: [e] });
  }
  return out;
}
