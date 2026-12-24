// Schlanke Fassung (Wunsch der Person, 24.12.2026): dasselbe Spiel mit viel weniger Systemen, dafür mit echten Entscheidungen.
// Sie läuft NEBEN dem großen Spiel (eigener Spielstand, Umschalten im Hauptmenü oder mit ?fassung=schlank / ?fassung=gross).
// Ziel in einem Satz: Ganz unten schläft der Ur-Krümel unter sieben Steindecken. Grabt euch durch und weckt ihn!
// - Steindecken: harte Schichten über die ganze Breite. Hinter jeder steckt etwas Neues, danach ist das Gestein weich (Schub).
// - Werkbank: wenige Plätze, neun Werkzeuge. Jede Decke hat eine Schwäche. Jede Stufe macht ALLE nächsten Stufen teurer,
//   wer alles ein bisschen ausbaut, ist deshalb viel langsamer als wer sich entscheidet.
// Rein und ohne Welt (Test tests/schlank.test.ts). Im großen Spiel ist SLIM immer false und nichts hier wirkt.
import type { GameState } from '../state';
import { NO_BOONS, type BoonStats } from './boons';

export const FASSUNG_KEY = 'kb-fassung';
function readFassung(): boolean {
  const g = globalThis as { SIM_SCHLANK?: number; location?: { search?: string }; localStorage?: Storage };
  if (g.SIM_SCHLANK) return true;
  try {
    const q = new URLSearchParams(g.location?.search || '').get('fassung');
    if (q === 'schlank' || q === 'gross') g.localStorage?.setItem(FASSUNG_KEY, q);
    return g.localStorage?.getItem(FASSUNG_KEY) === 'schlank';
  } catch { return false; }
}
declare const __DEMO__: boolean | undefined;
export const SLIM: boolean = !(typeof __DEMO__ !== 'undefined' && __DEMO__) && readFassung();
/** Fassung wechseln: beim nächsten Laden gilt sie. Die Spielstände bleiben beide liegen. */
export function setFassung(slim: boolean): void {
  try { localStorage.setItem(FASSUNG_KEY, slim ? 'schlank' : 'gross'); } catch { /* egal */ }
}

export const ZIEL_SATZ = 'Ganz unten schläft der Ur-Krümel unter sieben Steindecken. Weckt ihn!';

// ---------------- Steindecken ----------------
export type Tag = 'wucht' | 'knall' | 'klang';
export const TAGS: Tag[] = ['wucht', 'knall', 'klang'];
export const TAG_NAME: Record<Tag, string> = { wucht: 'Wucht', knall: 'Knall', klang: 'Klang' };
export const TAG_COLOR: Record<Tag, string> = { wucht: '#e8b06a', knall: '#ff8a6a', klang: '#8fd3ff' };
/** Unterkante jeder Decke in Metern (= Ende einer Ebene, siehe layerSpanFor; ein Test prüft das). */
export const DECKEN = [7, 16, 29, 46, 67, 90, 114];
/** So dick ist eine Decke (Meter). */
export const DECKE_DICK = 1;
/** So viel zäher als das Gestein daneben. */
export const DECKE_HP = [8, 8, 8, 8, 9, 10, 12];
/** Was hinter jeder Decke steckt (Freischaltung, Name). */
export const HINTER: [string, string][] = [
  ['packs', 'Booster-Packs'], ['dorf', 'das Dorf'], ['monster', 'Monster'], ['gamble', 'der Glücksautomat'],
  ['expedition', 'Seitenstollen'], ['tiergarten', 'Tiere'], ['kernblick', 'der Ur-Krümel'],
];
/** Je weiter oben die Decken fallen, desto wacher wird er. */
export const SCHLAF = [
  'Da unten schnarcht jemand.', 'Er dreht sich um.', 'Er zieht die Decke zurück.', 'Er murmelt etwas von Kuchen.',
  'Er blinzelt.', 'Er gähnt, und die Mine wackelt.', 'Nur noch die Schale trennt euch.',
];

/** Nummer der nächsten Decke bei dieser Tiefe (= so viele sind durchbrochen). */
export function deckenDurch(depth: number): number {
  let n = 0;
  while (n < DECKEN.length && depth >= DECKEN[n]) n++;
  return n;
}
/** Gehört diese Tiefe zu einer Decke? Nummer oder -1. */
export function deckeAt(depth: number): number {
  for (let k = 0; k < DECKEN.length; k++) if (depth >= DECKEN[k] - DECKE_DICK - 1e-6 && depth < DECKEN[k] - 1e-6) return k;
  return -1;
}
/** Direkt hinter einer Decke ist das Gestein so viel weicher; bis zur nächsten Decke steigt es wieder auf normal. */
export const WEICH = 0.22;
/** Grund-Härte je Abschnitt (vor der 1. Decke, nach der 1. …): die Werkbank macht viel stärker als die Kleinkram-Upgrades vorher. */
export const ABSCHNITT_HP = [3.5, 12, 14, 24, 17, 60, 80, 40];
/** Härte-Faktor der schlanken Fassung. */
export function slimHp(depth: number): number {
  const d = deckeAt(depth);
  if (d >= 0) return DECKE_HP[d] * ABSCHNITT_HP[d];
  const n = deckenDurch(depth), g = ABSCHNITT_HP[n];
  if (n === 0 || n >= DECKEN.length) return g;
  const a = DECKEN[n - 1], b = DECKEN[n] - DECKE_DICK;
  return g * Math.pow(WEICH, 1 - Math.min(1, (depth - a) / (b - a)));
}
/** Schwäche jeder Decke in diesem Lauf: die erste ist immer Wucht (Einstieg), danach nie zweimal dieselbe. */
export function schwaeche(seed: number, k: number): Tag {
  let t = 0;
  for (let i = 1; i <= k; i++) {
    const x = Math.sin((seed + 1) * 12.9898 + i * 78.233) * 43758.5453;
    t = (t + 1 + (x - Math.floor(x) < 0.5 ? 0 : 1)) % 3;
  }
  return TAGS[t];
}
export const DECKE_NAME: Record<Tag, string> = { wucht: 'Spröde Decke', knall: 'Bröckelige Decke', klang: 'Kristalldecke' };
export const DECKE_TIPP: Record<Tag, string> = {
  wucht: 'Sie bekommt Risse, wenn man fest zuhaut.', knall: 'Explosionen reißen Löcher hinein.', klang: 'Sie zerspringt bei den richtigen Tönen.',
};

// ---------------- Werkbank ----------------
export interface WerkzeugDef {
  id: string; name: string; tag: Tag;
  /** wofür: graben, Erz oder Tempo */
  art: 'Graben' | 'Erz' | 'Tempo';
  /** ab so vielen durchbrochenen Decken da */
  ab: number;
  /** Bild aus ui/boons.ts */
  icon: string;
  text: string;
  /** Wirkung bei Stärke e (>= 1) */
  fx: (e: number) => Partial<BoonStats>;
}
const pow = Math.pow;
export const WERKZEUGE: WerkzeugDef[] = [
  { id: 'hammer', name: 'Vorschlaghammer', tag: 'wucht', art: 'Graben', ab: 0, icon: 'wb_hammer', text: 'Jeder Biss trifft viel härter.',
    fx: e => ({ dmg: 1.45 * pow(1.24, e - 1) }) },
  { id: 'fass', name: 'Pulverfass', tag: 'knall', art: 'Graben', ab: 0, icon: 'kette', text: 'Blöcke explodieren und reißen Nachbarn mit.',
    fx: e => ({ chain: Math.min(0.2, 0.07 + 0.013 * e), dmg: 1.2 * pow(1.2, e - 1) }) },
  { id: 'gabel', name: 'Stimmgabel', tag: 'klang', art: 'Graben', ab: 0, icon: 'wb_gabel', text: 'Viel mehr Volltreffer.',
    fx: e => ({ crit: Math.min(0.4, 0.12 + 0.03 * e), dmg: 1.18 * pow(1.19, e - 1) }) },
  { id: 'kanone', name: 'Kugelkanone', tag: 'knall', art: 'Erz', ab: 1, icon: 'wb_kanone', text: 'Doppelt so viele Kugeln, jede Runde mehr Erz.',
    fx: e => ({ split: 2, ore: 1.7 * pow(1.3, e - 1) }) },
  { id: 'stiefel', name: 'Flinke Stiefel', tag: 'wucht', art: 'Tempo', ab: 1, icon: 'fuesse', text: 'Schneller laufen, schneller zubeißen.',
    fx: e => ({ speed: 1.35 * pow(1.05, e - 1), bite: 0.85 * pow(0.96, e - 1), dmg: pow(1.08, e - 1) }) },
  { id: 'gloeckchen', name: 'Goldglöckchen', tag: 'klang', art: 'Erz', ab: 2, icon: 'wb_glocke', text: 'Lockt Gold-Blöcke an und macht Erz wertvoller.',
    fx: e => ({ gold: 2.5 + 0.3 * e, ore: 1.6 * pow(1.3, e - 1) }) },
  { id: 'meissel', name: 'Aderfinder', tag: 'wucht', art: 'Erz', ab: 3, icon: 'goldadern', text: 'Dicke Adern in jeder Ebene, mehr Erz.',
    fx: e => ({ veins: 2 + Math.floor(e / 4), ore: 1.6 * pow(1.3, e - 1) }) },
  { id: 'kessel', name: 'Dampfkessel', tag: 'knall', art: 'Tempo', ab: 4, icon: 'wb_kessel', text: 'Kurze Pausen und warme Pfoten.',
    fx: e => ({ rest: 0.55 * pow(0.93, e - 1), bite: 0.9 * pow(0.97, e - 1), dmg: 1.05 * pow(1.08, e - 1) }) },
  { id: 'donner', name: 'Donnerglocke', tag: 'klang', art: 'Graben', ab: 5, icon: 'wb_donner', text: 'Blitze schlagen in den härtesten Block.',
    fx: e => ({ storm: 4 + e, dmg: 1.15 * pow(1.2, e - 1) }) },
];
export const WERKZEUG_BY_ID: Record<string, WerkzeugDef> = Object.fromEntries(WERKZEUGE.map(w => [w.id, w]));

export interface BankState {
  /** eingespannte Werkzeuge, Reihenfolge = Plätze */
  eq: string[];
  /** Stufen je Werkzeug (0 = Grundform) */
  lv: Record<string, number>;
  /** so viele Stufen insgesamt gekauft (bestimmt den Preis) */
  n: number;
  /** Gratis-Stufen, die noch verteilt werden dürfen */
  frei: number;
  /** so viele Decken sind schon gefeiert (Geschenk vergeben) */
  durch: number;
  /** Einschmelzen: einmal je durchbrochener Decke */
  schmelz: number;
  /** Saat für die Schwächen */
  seed: number;
}
export const newBank = (seed = Math.floor(Math.random() * 1e6)): BankState => ({ eq: [], lv: {}, n: 0, frei: 0, durch: 0, schmelz: 0, seed });
export function bankOf(s: GameState): BankState { return (s.run.bank ??= newBank()); }
/** Die Werkbank kommt, sobald die erste Decke in Sicht ist. */
export const BANK_AB = 3;
export const bankOffen = (s: GameState) => SLIM && (s.run?.maxDepth || 0) >= BANK_AB;
/** Plätze: einer am Anfang, ein weiterer nach der 1., 3. und 5. Decke. */
export const PLAETZE_NACH = [1, 3, 5];
export const plaetze = (durch: number) => 1 + PLAETZE_NACH.filter(n => durch >= n).length;
export const werkzeugDa = (s: GameState, w: WerkzeugDef) => deckenDurch(s.run?.maxDepth || 0) >= w.ab;
/** Zwei gleiche nebeneinander helfen sich: je weiterem eingespannten Werkzeug derselben Sorte +2 Stufen. */
export const GESPANN = 2;
/** Stärke eines Werkzeugs (>= 1), eingespannt oder als Vorschau mit `eq`. */
export function staerke(b: BankState, id: string, eq = b.eq): number {
  const w = WERKZEUG_BY_ID[id];
  return 1 + (b.lv[id] || 0) + GESPANN * eq.filter(o => o !== id && WERKZEUG_BY_ID[o]?.tag === w.tag).length;
}
/** Jede gekaufte Stufe macht alle nächsten teurer, egal für welches Werkzeug. */
export const STUFE_START = 60;
export const STUFE_WACHS = 1.95;
export const stufenPreis = (b: BankState) => Math.ceil(STUFE_START * pow(STUFE_WACHS, b.n));
/** Geschenk je durchbrochener Decke */
export const GESCHENK = 2;

/** Stufe kaufen (oder eine Gratis-Stufe setzen). */
export function stufeKaufen(s: GameState, id: string): boolean {
  const b = bankOf(s), w = WERKZEUG_BY_ID[id];
  if (!w || !bankOffen(s) || !werkzeugDa(s, w)) return false;
  if (b.frei > 0) b.frei--;
  else {
    const c = stufenPreis(b);
    if (s.ore < c) return false;
    s.ore -= c; b.n++;
  }
  b.lv[id] = (b.lv[id] || 0) + 1;
  return true;
}
/** Einspannen; ist kein Platz frei, fliegt `raus` (sonst das zuletzt eingespannte) heraus. */
export function einspannen(s: GameState, id: string, raus?: string): boolean {
  const b = bankOf(s), w = WERKZEUG_BY_ID[id];
  if (!w || !werkzeugDa(s, w) || b.eq.includes(id)) return false;
  const max = plaetze(deckenDurch(s.run.maxDepth));
  if (b.eq.length >= max) {
    const at = raus ? b.eq.indexOf(raus) : b.eq.length - 1;
    if (at < 0) return false;
    b.eq[at] = id;
  } else b.eq.push(id);
  return true;
}
export function ablegen(s: GameState, id: string): void { const b = bankOf(s); b.eq = b.eq.filter(o => o !== id); }
/** Einschmelzen: alle Stufen kommen als Gratis-Stufen zurück. Einmal je durchbrochener Decke. */
export const kannSchmelzen = (s: GameState) => { const b = bankOf(s); return b.schmelz > 0 && Object.values(b.lv).some(v => v > 0); };
export function einschmelzen(s: GameState): boolean {
  if (!kannSchmelzen(s)) return false;
  const b = bankOf(s);
  b.frei += Object.values(b.lv).reduce((a, v) => a + v, 0);
  b.lv = {}; b.schmelz--;
  return true;
}
/** Neue Decke geschafft? Geschenk gutschreiben. Gibt die Nummern der frisch gefallenen Decken zurück. */
export function deckenPruefen(s: GameState): number[] {
  if (!SLIM) return [];
  const b = bankOf(s), n = deckenDurch(s.run.maxDepth), out: number[] = [];
  while (b.durch < n) { out.push(b.durch); b.durch++; b.frei += GESCHENK; b.schmelz = 1; }
  return out;
}

/** Schaden auf eine Decke: Werkzeuge mit der passenden Sorte zählen stark. */
export function deckeMult(b: BankState | undefined, k: number): number {
  if (!b) return 1;
  const t = schwaeche(b.seed, k);
  let m = 1;
  for (const id of b.eq) if (WERKZEUG_BY_ID[id]?.tag === t) m += 1.2 + 0.25 * staerke(b, id);
  return m;
}
/** Wirkung der eingespannten Werkzeuge, im selben Format wie die Lauf-Boni des großen Spiels. */
export function bankStats(b: BankState | undefined): BoonStats {
  const st = { ...NO_BOONS };
  for (const id of b?.eq || []) {
    const w = WERKZEUG_BY_ID[id];
    if (!w) continue;
    const fx = w.fx(staerke(b!, id));
    for (const k of ['dmg', 'ore', 'speed', 'bite', 'rest', 'gold'] as const) if (fx[k] !== undefined) st[k] *= fx[k]!;
    for (const k of ['crit', 'chain', 'veins', 'storm'] as const) if (fx[k] !== undefined) st[k] += fx[k]!;
    if (fx.split) st.split = Math.max(st.split, fx.split);
  }
  st.chain = Math.min(0.2, st.chain);
  return st;
}
const mal = (v: number) => '×' + (v >= 10 ? v.toFixed(0) : v.toFixed(v >= 3 ? 1 : 2).replace(/0$/, '')).replace('.', ',');
/** Wirkung als kurze Zeilen: [Name, Wert]. */
export function wirkung(w: WerkzeugDef, e: number): [string, string][] {
  const f = w.fx(e), out: [string, string][] = [];
  if (f.dmg !== undefined && f.dmg > 1.001) out.push(['Schaden', mal(f.dmg)]);
  if (f.ore !== undefined) out.push(['Erz', mal(f.ore)]);
  if (f.chain !== undefined) out.push(['Explosion je Block', Math.round(f.chain * 100) + ' %']);
  if (f.crit !== undefined) out.push(['Volltreffer', '+' + Math.round(f.crit * 100) + ' %']);
  if (f.storm !== undefined) out.push(['Blitze', f.storm + ' je Minute']);
  if (f.split !== undefined) out.push(['Kugeln', '×' + f.split]);
  if (f.gold !== undefined) out.push(['Gold-Blöcke', mal(f.gold)]);
  if (f.veins !== undefined) out.push(['Dicke Adern', '+' + f.veins + ' je Ebene']);
  if (f.speed !== undefined) out.push(['Laufen', mal(f.speed)]);
  if (f.bite !== undefined) out.push(['Beißen', mal(1 / f.bite)]);
  if (f.rest !== undefined) out.push(['Pausen', '−' + Math.round((1 - f.rest) * 100) + ' %']);
  return out;
}
export const malText = mal;
/** Spielstand lesen (kaputte oder fremde Werte raus). */
export function fixBank(v: unknown): BankState | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Partial<BankState>, num = (x: unknown) => Math.max(0, Math.floor(Number(x) || 0));
  const lv: Record<string, number> = {};
  for (const [k, n] of Object.entries(o.lv || {})) if (WERKZEUG_BY_ID[k] && num(n)) lv[k] = num(n);
  const eq = [...new Set((Array.isArray(o.eq) ? o.eq : []).filter(id => WERKZEUG_BY_ID[id]))];
  return { eq, lv, n: num(o.n), frei: num(o.frei), durch: num(o.durch), schmelz: num(o.schmelz), seed: num(o.seed) };
}

// ---------------- Was es in der schlanken Fassung noch gibt ----------------
/** Upgrades im Laden (großes Spiel: über 200). */
const UPS = new Set(['more', 'teeth', 'bite', 'wings', 'rest', 'pick', 'swarm',
  'store', 'bins', 'boardrows', 'peghit', 'goldpeg', 'splitpeg', 'trichter',
  'oreveins', 'veins', 'newore', 'field', 'bombblk',
  'house', 'beds', 'campfire', 'smithy', 'stall', 'tavern', 'houselvl',
  'packcost', 'luck', 'jaegerheuer', 'schwert', 'jackpot', 'slotluck',
  'seitenstollen', 'brueckentrupp', 'scanner', 'dietrich', 'leckerli']);
export const slimUpgrade = (id: string) => !SLIM || UPS.has(id);
export const SLIM_UPS = [...UPS];
/** Karten in den Packs: 15 Krümel-Arten und ein paar Kräfte. */
const KARTEN = new Set(['flink', 'bohr', 'saeger', 'spreng', 'magier', 'hammer', 'riese', 'knirps', 'jaeger', 'maulwurf', 'sammler', 'frost',
  'geist', 'kristall', 'stern', 'diamant', 'gluecksbiss', 'kette', 'doppel', 'teiler', 'goldkugel', 'bombenkugel', 'goldblock', 'klee', 'schatz']);
export const slimCard = (id: string) => !SLIM || KARTEN.has(id) || id.startsWith('h_');
/** Freischaltungen, die eine Decke bringt: ab dieser Tiefe. Alles, was hier und in WEITER fehlt, gibt es nicht. */
const AB: Record<string, number> = Object.fromEntries(HINTER.map(([id], k) => [id, DECKEN[k]]));
const WEITER = new Set(['brett', 'feld', 'geode', 'klang']);
/** null = normale Regel gilt; sonst: ist es in der schlanken Fassung frei? */
export function slimUnlock(s: GameState, id: string): boolean | null {
  if (!SLIM) return null;
  if (id in AB) return (s.totals.maxDepth || 0) >= AB[id];
  return WEITER.has(id) ? null : false;
}
export const slimAb = (id: string): number | null => AB[id] ?? null;
