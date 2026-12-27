// Spielstand übertragen (z. B. Test-Website <-> Desktop-Version): als Datei oder als kopierbarer Code.
// Reine Funktionen ohne DOM, damit sie getestet werden können. Fenster: src/ui/savexfer.ts.
import { deserialize, FASSUNG, fassungVon, serialize, SAVE_VERSION, type Fassung, type GameState } from './state';
import { BUILD } from './version';
import { DEMO, DEMO_DEPTH, fitsDemo } from './data/demo';

/** Kennung vor neuen Codes; alte Codes (nur Base64) werden weiter angenommen. */
export const CODE_PREFIX = 'KB1-';
/** Dateiendung für Spielstand-Dateien. */
export const FILE_EXT = '.kruemel';

export interface TransferInfo {
  /** Spielstand-Format (SAVE_VERSION) der Quelle, 0 = unbekannt/alt */
  version: number;
  /** Spiel-Version der Quelle (z. B. 0.10.0), leer = unbekannt */
  app: string;
  /** Wann exportiert (ms), 0 = unbekannt */
  at: number;
}

export type TransferResult =
  /** fassung = wohin er gehört; roh = unveränderter Stand, wenn das nicht die laufende Fassung ist */
  | { ok: true; state: GameState; info: TransferInfo; fassung: Fassung; roh?: Record<string, unknown> }
  | { ok: false; why: 'leer' | 'kaputt' | 'fremd' | 'neuer' | 'demo'; info?: TransferInfo };

const b64enc = (t: string) => btoa(unescape(encodeURIComponent(t)));
const b64dec = (t: string) => decodeURIComponent(escape(atob(t)));

/** Kopierbarer Code: Kennung + Base64 des Spielstands. */
export function makeCode(s: GameState): string {
  return CODE_PREFIX + b64enc(serialize(s));
}

/** Inhalt einer Spielstand-Datei: lesbares JSON mit Kopf (Spiel, Format, Version, Zeit). */
export function makeFile(s: GameState, now = Date.now()): string {
  return JSON.stringify({ spiel: 'Krümelbruch', format: 1, version: SAVE_VERSION, app: BUILD.version, at: now, stand: JSON.parse(serialize(s)) });
}

/** Dateiname mit Datum, z. B. kruemelbruch-2026-12-15-1830.kruemel */
export function fileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `kruemelbruch-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${FILE_EXT}`;
}

const looksLikeState = (d: unknown): d is Record<string, unknown> =>
  !!d && typeof d === 'object' && !Array.isArray(d) && typeof (d as { ore?: unknown }).ore === 'number' && !!(d as { totals?: unknown }).totals;

/**
 * Liest Datei-Inhalt oder Code (neu mit KB1-, alt nur Base64, oder rohes JSON) und prüft ihn.
 * Ein Spielstand aus einer neueren Spiel-Version wird abgelehnt, damit nichts verloren geht.
 */
export function readTransfer(text: string): TransferResult {
  const t = (text || '').trim();
  if (!t) return { ok: false, why: 'leer' };
  let data: unknown;
  try {
    if (t.startsWith('{')) data = JSON.parse(t);
    else {
      const body = (t.startsWith(CODE_PREFIX) ? t.slice(CODE_PREFIX.length) : t).replace(/\s+/g, '');
      data = JSON.parse(b64dec(body));
    }
  } catch {
    return { ok: false, why: 'kaputt' };
  }
  let raw: unknown = data;
  const info: TransferInfo = { version: 0, app: '', at: 0 };
  const wrap = data as { spiel?: unknown; stand?: unknown; app?: unknown; at?: unknown } | null;
  if (wrap && typeof wrap === 'object' && 'stand' in wrap) {
    raw = wrap.stand;
    info.app = typeof wrap.app === 'string' ? wrap.app : '';
    info.at = Number(wrap.at) || 0;
  }
  if (!looksLikeState(raw)) return { ok: false, why: 'fremd' };
  info.version = Number(raw.version) || 0;
  if (!info.at) info.at = Number(raw.lastSave) || 0;
  if (info.version > SAVE_VERSION) return { ok: false, why: 'neuer', info };
  const state = deserialize(JSON.stringify(raw));
  if (!state) return { ok: false, why: 'kaputt', info };
  const fassung = fassungVon(raw);
  if (DEMO && (fassung !== FASSUNG || !fitsDemo(state))) return { ok: false, why: 'demo', info };
  return fassung === FASSUNG ? { ok: true, state, info, fassung } : { ok: true, state, info, fassung, roh: raw };
}

/** Fehlertext für die Anzeige. */
export function whyText(r: Extract<TransferResult, { ok: false }>): string {
  switch (r.why) {
    case 'leer': return 'Bitte zuerst einen Code einfügen oder eine Datei wählen.';
    case 'demo': return `Dieser Spielstand ist aus dem vollen Spiel. Die Demo geht nur bis ${DEMO_DEPTH} m.`;
    case 'fremd': return 'Das ist kein Krümelbruch-Spielstand.';
    case 'neuer': return `Dieser Spielstand ist von einer neueren Spiel-Version${r.info?.app ? ' (v' + r.info.app + ')' : ''}. Bitte erst dieses Spiel aktualisieren, sonst ginge etwas verloren.`;
    default: return 'Der Code oder die Datei ist beschädigt oder unvollständig.';
  }
}
