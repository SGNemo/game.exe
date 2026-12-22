// „Während du weg warst“ (Runde 34, Wunsch der Person: „bin oft ein paar Stunden weg und bekomme zu wenig Feedback“).
// Rein und getestet: Schnappschuss der Zähler, Vergleich vorher/nachher als Kacheln, Höhepunkte aus dem Verlauf.
// Nur Anzeige: liest den Spielstand, ändert nichts. Bot und Balancing bleiben gleich.
import type { GameState } from '../state';
import { krumelLevel } from './rewards';
import type { LogEntry } from './eventlog';

/** Ab so vielen Sekunden ohne Eingabe (Spiel offen) gibt es beim Zurückkommen die Zusammenfassung. */
export const AWAY_LIVE_SEC = 15 * 60;
/** So viele Höhepunkte aus dem Verlauf höchstens. */
export const AWAY_HIGHLIGHTS = 4;

export interface AwaySnap {
  t: number;
  ore: number; blocks: number; layers: number; depth: number;
  lvl: number; klvl: number; crew: number;
  cards: number; copies: number; packs: number;
  kills: number; bosses: number; wonders: number;
  kern: number; ach: number; gems: number; shinies: number;
}

/** Zähler, die nur wachsen (ausgegebenes Erz zählt trotzdem: `totals.ore`). */
export function takeSnap(s: GameState, crew: number, t = Date.now()): AwaySnap {
  let klvl = 0;
  for (const arr of Object.values(s.crew ?? {})) for (const xp of arr ?? []) klvl += krumelLevel(xp || 0);
  let cards = 0, copies = 0;
  for (const n of Object.values(s.cardCopies ?? {})) if (n > 0) { cards++; copies += n; }
  let wonders = 0;
  for (const k of Object.keys(s.wonders ?? {})) if (!k.startsWith('cave:')) wonders++;
  return {
    t,
    ore: s.totals?.ore ?? 0,
    blocks: s.totals?.blocks ?? 0,
    layers: s.totals?.layers ?? 0,
    depth: Math.max(s.totals?.maxDepth ?? 0, s.run?.maxDepth ?? 0),
    lvl: s.xp?.lvl ?? 1,
    klvl,
    crew,
    cards, copies,
    packs: s.packsOpened ?? 0,
    kills: s.monster?.kills ?? 0,
    bosses: s.monster?.bosses ?? 0,
    wonders,
    kern: s.kern?.count ?? 0,
    ach: Object.keys(s.ach ?? {}).length,
    gems: s.gemsTotal ?? 0,
    shinies: s.totals?.shinies ?? 0,
  };
}

/** Bild aus dem Sheet `ui_icons` (bzw. `recap_icons` mit `r:`). */
export type AwayIcon = string;
export interface AwayTile {
  id: string; icon: AwayIcon; label: string;
  /** Zuwachs (zählt hoch) */
  gain: number;
  /** Erz-Zahl (mit Münzstufe anzeigen) */
  ore?: boolean;
  /** kleine Zeile darunter, z. B. „jetzt 64 m“ */
  sub?: string;
  /** Farbe der Zahl */
  color: string;
  /** besonders: leuchtet sanft */
  big?: boolean;
}

export interface OfflineExtra { shards?: number; giftPacks?: number; rainBalls?: number; stein?: number; holz?: number; /** Runde 49: Kisten, die im Forscherhaus warten */ kisten?: number }

/** Kacheln aus dem Vergleich: nur, was sich wirklich getan hat, wichtigstes zuerst. */
export function awayTiles(a: AwaySnap, b: AwaySnap, off: OfflineExtra = {}): AwayTile[] {
  const d = (k: keyof AwaySnap) => Math.max(0, (b[k] as number) - (a[k] as number));
  const out: AwayTile[] = [];
  const add = (t: AwayTile) => { if (t.gain > 0) out.push(t); };
  add({ id: 'kern', icon: 'r:record', label: d('kern') === 1 ? 'Kernbruch!' : 'Kernbrüche!', gain: d('kern'), color: '#ff9ad5', big: true });
  add({ id: 'ore', icon: 'ore', label: 'Erz', gain: d('ore'), ore: true, color: 'var(--ore)' });
  add({ id: 'depth', icon: 'depth', label: 'Meter tiefer', gain: d('depth'), sub: `Rekord jetzt ${b.depth} m`, color: '#8ae8ff', big: d('depth') >= 10 });
  add({ id: 'layers', icon: 'field', label: d('layers') === 1 ? 'Ebene geschafft' : 'Ebenen geschafft', gain: d('layers'), color: '#b8f28a' });
  add({ id: 'blocks', icon: 'block', label: 'Blöcke abgebaut', gain: d('blocks'), color: '#e8dcc0' });
  add({ id: 'shards', icon: 'r:jackpot', label: 'Splitter', gain: Math.floor(off.shards ?? 0), color: 'var(--shard)' });
  add({ id: 'lvl', icon: 'level', label: 'Level aufgestiegen', gain: d('lvl'), sub: `jetzt Level ${b.lvl}`, color: '#ffd166', big: true });
  add({ id: 'klvl', icon: 'krumel', label: 'Krümel-Level', gain: d('klvl'), color: '#ffb877' });
  add({ id: 'crew', icon: 'worker', label: d('crew') === 1 ? 'neuer Krümel' : 'neue Krümel', gain: d('crew'), sub: `jetzt ${b.crew}`, color: '#ffe08a' });
  add({ id: 'cards', icon: 'card', label: d('cards') === 1 ? 'neue Karte' : 'neue Karten', gain: d('cards'), color: '#c9a8ff', big: true });
  add({ id: 'packs', icon: 'pack', label: 'Packs geöffnet', gain: d('packs'), color: '#c9a8ff' });
  add({ id: 'gift', icon: 'gift', label: (off.giftPacks ?? 0) === 1 ? 'Geschenk-Pack' : 'Geschenk-Packs', gain: off.giftPacks ?? 0, sub: 'liegen bereit', color: '#c9a8ff' });
  add({ id: 'kisten', icon: 'gift', label: (off.kisten ?? 0) === 1 ? 'Reise-Kiste' : 'Reise-Kisten', gain: off.kisten ?? 0, sub: 'im Forscherhaus', color: '#ffc870' });
  add({ id: 'rain', icon: 'ball', label: 'Willkommens-Kugeln', gain: off.rainBalls ?? 0, sub: 'warten im Trichter', color: 'var(--ore)' });
  add({ id: 'stein', icon: 'stone', label: 'Stein aus dem Steinbruch', gain: off.stein ?? 0, color: '#d8d0e8' });
  add({ id: 'holz', icon: 'wood', label: 'Holz aus dem Sägewerk', gain: off.holz ?? 0, color: '#e0a868' });
  add({ id: 'shiny', icon: 'shiny', label: 'Shinys', gain: d('shinies'), color: '#fff3a8', big: true });
  add({ id: 'kills', icon: 'sword', label: 'Monster besiegt', gain: d('kills'), color: '#ff9a8a' });
  add({ id: 'bosses', icon: 'r:boss', label: d('bosses') === 1 ? 'Boss besiegt' : 'Bosse besiegt', gain: d('bosses'), color: '#ff7a6a', big: true });
  add({ id: 'wonders', icon: 'mystery', label: d('wonders') === 1 ? 'Wunder entdeckt' : 'Wunder entdeckt', gain: d('wonders'), color: '#8ae8ff', big: true });
  add({ id: 'ach', icon: 'fame', label: d('ach') === 1 ? 'Erfolg' : 'Erfolge', gain: d('ach'), color: '#ffd166' });
  add({ id: 'gems', icon: 'r:hero', label: 'Gems', gain: d('gems'), color: '#8af0c8' });
  return out;
}

/** Wie besonders eine Meldung ist (0 = kein Höhepunkt). */
export function highlightScore(text: string, sub = ''): number {
  const t = `${text} ${sub}`;
  if (/kernbruch/i.test(t)) return 100;
  if (/mythisch/i.test(t)) return 90;
  if (/legendär/i.test(t)) return 80;
  if (/boss|wächter/i.test(t)) return 70;
  if (/wunder/i.test(t)) return 65;
  if (/kuriosit|shiny|jackpot/i.test(t)) return 60;
  if (/neue? (zone|schicht)|freigeschaltet|^neu\b/i.test(t)) return 50;
  if (/rekord|episch|schatz|truhe|siegel|erfolg/i.test(t)) return 40;
  if (/level|meilenstein|gebaut/i.test(t)) return 20;
  return 0;
}

/** Die besonderen Meldungen seit `since`, wichtigste zuerst, je Text nur einmal. */
export function pickHighlights(list: readonly LogEntry[], since: number, max = AWAY_HIGHLIGHTS): LogEntry[] {
  const seen = new Set<string>();
  const cand: { e: LogEntry; sc: number }[] = [];
  for (const e of list) {
    if (e.t <= since) continue;
    const sc = highlightScore(e.text, e.sub);
    if (!sc) continue;
    const key = e.text.replace(/[\d.,]+/g, '#');
    if (seen.has(key)) continue;
    seen.add(key);
    cand.push({ e, sc });
  }
  cand.sort((x, y) => y.sc - x.sc || y.e.t - x.e.t);
  return cand.slice(0, max).map(c => c.e);
}

/** Überschrift je nach Dauer und Ertrag, ruhig und freundlich. */
export function awayTitle(sec: number, tiles: number): string {
  if (tiles === 0) return 'Schön, dass du wieder da bist';
  if (sec >= 6 * 3600) return 'Eine ganze Schicht ist vergangen';
  if (sec >= 3600) return 'Während du weg warst';
  return 'Kurz weg, schon viel passiert';
}
