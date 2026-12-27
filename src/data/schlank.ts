// Schlanke Fassung (Wunsch der Person, 24.12.2026): dasselbe Spiel mit viel weniger Systemen, dafür mit echten Entscheidungen.
// Seit 0.10.426 ist sie DAS Spiel (Wahl der Person, 27.12.). Das große Spiel bleibt daneben erhalten: eigener Spielstand,
// Umschalten im Hauptmenü oder mit ?fassung=gross / ?fassung=schlank. Bot, Tests und Demo rechnen ohne Schalter weiter mit dem großen.
// Ziel in einem Satz: Ganz unten schläft der Ur-Krümel unter sieben Steindecken. Grabt euch durch und weckt ihn!
// - Steindecken: harte Schichten über die ganze Breite. Hinter jeder steckt etwas Neues, danach ist das Gestein weich (Schub).
// - Werkbank: wenige Plätze, neun Werkzeuge. Jede Decke hat eine Schwäche. Jede Stufe macht ALLE nächsten Stufen teurer,
//   wer alles ein bisschen ausbaut, ist deshalb viel langsamer als wer sich entscheidet.
// Rein und ohne Welt (Test tests/schlank.test.ts). Im großen Spiel ist SLIM immer false und nichts hier wirkt.
import type { GameState } from '../state';
import { NO_BOONS, type BoonStats } from './boons';

/** Gewählte Fassung. Neuer Name mit Absicht: das alte 'kb-fassung' stammt aus der Zeit, als das große Spiel der normale Start war. */
export const FASSUNG_KEY = 'kb-spiel';
function readFassung(): boolean {
  const g = globalThis as { SIM_SCHLANK?: number; document?: unknown; location?: { search?: string }; localStorage?: Storage };
  if (g.SIM_SCHLANK) return true;
  if (!g.document) return false; // Bot und Tests ohne Browser: großes Spiel, solange niemand SCHLANK setzt
  try {
    const q = new URLSearchParams(g.location?.search || '').get('fassung');
    if (q === 'schlank' || q === 'gross') g.localStorage?.setItem(FASSUNG_KEY, q);
    return g.localStorage?.getItem(FASSUNG_KEY) !== 'gross';
  } catch { return true; }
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
export const DECKE_HP = [8, 8, 8, 8, 8, 14, 18];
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

/** Ab dem 2. Lauf liegen die Decken verteilt bis kurz über dem (tieferen) Kern: was man kennt, geht schnell, die Wände kommen dort, wo es zäh wird. */
export const LAGE_SPAETER = [0.14, 0.3, 0.45, 0.6, 0.73, 0.85, 0.95];
let lage: number[] = DECKEN;
/** Lauf beginnt (oder Spielstand geladen): wo liegen die Decken diesmal? */
export function deckenLegen(kernCount: number, kern: number): void {
  lage = kernCount > 0 ? LAGE_SPAETER.map(f => Math.round(f * kern)) : DECKEN;
}
export const deckenLage = (): readonly number[] => lage;
/** Nummer der nächsten Decke bei dieser Tiefe (= so viele sind durchbrochen). */
export function deckenDurch(depth: number): number {
  let n = 0;
  while (n < lage.length && depth >= lage[n]) n++;
  return n;
}
/** Gehört diese Tiefe zu einer Decke? Nummer oder -1. */
export function deckeAt(depth: number): number {
  for (let k = 0; k < lage.length; k++) if (depth >= lage[k] - DECKE_DICK - 1e-6 && depth < lage[k] - 1e-6) return k;
  return -1;
}
/** Direkt hinter einer Decke ist das Gestein so viel weicher; bis zur nächsten Decke steigt es wieder auf normal. */
export const WEICH = 0.22;
/** Grund-Härte je Abschnitt (vor der 1. Decke, nach der 1. …): die Werkbank macht viel stärker als die Kleinkram-Upgrades vorher. */
export const ABSCHNITT_HP = [19, 300, 3000, 40000, 60000, 8000, 2400, 330]; // vorn 3.5, 12, 14, 12: da kam in 6 min das halbe Spiel auf einmal (Wunsch der Person: erst kennenlernen). Runde 58: 16 bis 90 m viel zäher, sonst fielen die Decken 3 bis 5 in 20 min und danach kam zwei Stunden nichts; hinten kurz halten, über 330 stand man dort 40 min an einer Wand
/** Ab dem 2. Lauf: weicheres Gestein zwischen den Decken, dafür sind die Decken selbst die Wände. */
export const ABSCHNITT_SPAETER = [10, 800, 16000, 50000, 12000, 1000, 200, 14]; // zuletzt 38: der Rest vor dem Kern fraß ohne Klicks ein Drittel des Laufs
export const DECKE_SPAETER = 0.5;
/** Härte-Faktor der schlanken Fassung. */
export function slimHp(depth: number): number {
  const d = deckeAt(depth);
  const spaet = lage !== DECKEN, hp = spaet ? ABSCHNITT_SPAETER : ABSCHNITT_HP;
  if (d >= 0) return DECKE_HP[d] * hp[d] * (spaet ? DECKE_SPAETER : 1);
  const n = deckenDurch(depth), g = hp[n];
  if (n === 0 || n >= lage.length) return g;
  const a = lage[n - 1], b = lage[n] - DECKE_DICK;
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
  /** höchste bezahlte Stufe eines Werkzeugs: bis dorthin ziehen Gratis-Stufen die anderen nach, weiter geht es nur mit Erz */
  hoch?: number;
  /** so viele Decken sind schon gefeiert (Geschenk vergeben) */
  durch: number;
  /** Einschmelzen: einmal je durchbrochener Decke */
  schmelz: number;
  /** Saat für die Schwächen */
  seed: number;
  /** Vorarbeit am Gestein bis zur nächsten Decke (Verdopplungen der Wirkung) und für welchen Abschnitt sie gilt */
  riss?: number; rissK?: number;
  /** Stand der Vorarbeit, als die letzte Decke brach: gilt weiter für den Rest darüber, sonst bliebe er zu hart */
  rissAlt?: number;
  /** goldene Risse, die nach einer Pause noch direkt hintereinander warten */
  risse?: number;
  /** nur fürs Bild, nicht gespeichert: so viele Verdopplungen brachte die letzte Pause (das Gestein bröselt dann einmal sichtbar) */
  rissPause?: number;
  /** Geschenke des Ur-Krümels (Kopie aus s.kern.ur, gelten in jedem Lauf) */
  ur?: string[];
  /** Traum dieses Laufs; nach dem Ende zwei auf einmal: `riese+lied` */
  traum?: string;
}
/** Träumt er in diesem Lauf (auch) davon? */
export const traeumt = (b: BankState | undefined, id: string) => !!b?.traum && b.traum.split('+').includes(id);
export const newBank = (seed = Math.floor(Math.random() * 1e6)): BankState => ({ eq: [], lv: {}, n: 0, frei: 0, durch: 0, schmelz: 0, seed });
export function bankOf(s: GameState): BankState {
  if (!s.run.bank) { s.run.bank = newBank(); geschenkeEinrichten(s); s.run.bank.frei += fixTraeume(s.kern?.traum).length + Math.floor(fixMischungen(s.kern?.misch).length / MISCH_JE); s.run.bank.hoch = s.run.bank.frei; }
  return s.run.bank;
}
/** Die Werkbank kommt, sobald die erste Decke in Sicht ist. */
export const BANK_AB = 3;
export const bankOffen = (s: GameState) => SLIM && (s.run?.maxDepth || 0) >= BANK_AB;
/** Plätze: einer am Anfang, ein weiterer nach der 1., 3. und 5. Decke. */
export const PLAETZE_NACH = [1, 3, 5];
/** Nach welchen Decken es einen weiteren Platz gibt (Traum vom Riesen: nur der erste). */
export const plaetzeNach = (b?: BankState) => (traeumt(b, 'riese') ? PLAETZE_NACH.slice(0, 1) : PLAETZE_NACH);
export const plaetze = (durch: number, b?: BankState) => 1 + plaetzeNach(b).filter(n => durch >= n).length + (hat(b, 'platz') ? 1 : 0) + (traeumt(b, 'gewusel') ? GEWUSEL : 0);
export const werkzeugDa = (s: GameState, w: WerkzeugDef) => deckenDurch(s.run?.maxDepth || 0) >= w.ab;
/** Zwei gleiche nebeneinander helfen sich: je weiterem eingespannten Werkzeug derselben Sorte +2 Stufen. */
export const GESPANN = 2;
/** Stärke eines Werkzeugs (>= 1), eingespannt oder als Vorschau mit `eq`. */
export function staerke(b: BankState, id: string, eq = b.eq): number {
  const w = WERKZEUG_BY_ID[id], paar = traeumt(b, 'gewusel') ? 0 : hat(b, 'zwilling') ? GESPANN_UR : GESPANN;
  return 1 + (b.lv[id] || 0) * (traeumt(b, 'riese') ? RIESE : 1) + paar * eq.filter(o => o !== id && WERKZEUG_BY_ID[o]?.tag === w.tag).length;
}
/** Jede gekaufte Stufe macht alle nächsten teurer, egal für welches Werkzeug. */
export const STUFE_START = 60;
export const STUFE_WACHS = 1.95;
export const stufenPreis = (b: BankState) => traeumt(b, 'geschenk') ? Infinity : Math.ceil(STUFE_START * pow(STUFE_WACHS, b.n));
/** Geschenk je durchbrochener Decke */
export const GESCHENK = 2;
export const geschenkVon = (b?: BankState) => (traeumt(b, 'geschenk') ? GESCHENK_TRAUM : GESCHENK);

/** Gratis-Stufen (auch eingeschmolzene) heben ein Werkzeug nur bis zur höchsten bezahlten Stufe: Das stärkste kostet immer Erz. */
export const gratisDarf = (b: BankState, id: string) => b.frei > 0 && (traeumt(b, 'geschenk') || (b.lv[id] || 0) < (b.hoch || 0));
/** So viele Gratis-Stufen lassen sich gerade setzen (für die Zahl am Knopf). */
export const gratisFrei = (s: GameState) => { const b = bankOf(s); return traeumt(b, 'geschenk') ? b.frei : Math.min(b.frei, WERKZEUGE.filter(w => werkzeugDa(s, w)).reduce((a, w) => a + Math.max(0, (b.hoch || 0) - (b.lv[w.id] || 0)), 0)); };
/** Stufe kaufen (oder eine Gratis-Stufe setzen). */
export function stufeKaufen(s: GameState, id: string): boolean {
  const b = bankOf(s), w = WERKZEUG_BY_ID[id];
  if (!w || !bankOffen(s) || !werkzeugDa(s, w)) return false;
  if (gratisDarf(b, id)) b.frei--;
  else {
    const c = stufenPreis(b);
    if (s.ore < c) return false;
    s.ore -= c; b.n++;
    b.hoch = Math.max(b.hoch || 0, (b.lv[id] || 0) + 1);
  }
  b.lv[id] = (b.lv[id] || 0) + 1;
  return true;
}
/** Einspannen; ist kein Platz frei, fliegt `raus` (sonst das zuletzt eingespannte) heraus. */
export function einspannen(s: GameState, id: string, raus?: string): boolean {
  const b = bankOf(s), w = WERKZEUG_BY_ID[id];
  if (!w || !werkzeugDa(s, w) || b.eq.includes(id)) return false;
  const max = plaetze(deckenDurch(s.run.maxDepth), b);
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
  const n = deckenDurch(s.run.maxDepth), out: number[] = [];
  if (n > 0 && traumOffen(s)) traumNehmen(s, traumWahl(s).find(w => !w.some(t => t.id === 'klopf'))?.map(t => t.id).join('+') ?? ''); // niemand hat gewählt: er träumt von selbst etwas (nie den Traum, der Klicks braucht)
  const b = bankOf(s);
  while (b.durch < n) { out.push(b.durch); b.durch++; b.frei += geschenkVon(b); b.schmelz = hat(b, 'esse') ? 3 : 1; }
  return out;
}

/** Schaden auf eine Decke: Werkzeuge mit der passenden Sorte zählen stark. */
export function deckeMult(b: BankState | undefined, k: number): number {
  if (!b) return 1;
  const t = schwaechen(b, k);
  let m = 1;
  for (const id of b.eq) if (t.includes(WERKZEUG_BY_ID[id]?.tag)) m += (1.2 + 0.25 * staerke(b, id)) * (traeumt(b, 'stur') ? 2.5 : 1);
  if (traeumt(b, 'lied')) m /= LIED;
  if (traeumt(b, 'teig')) m /= TEIG;
  return m * (k < MUERB_BIS && hat(b, 'muerb') ? MUERB : 1);
}
// Vorarbeit: Wer an einer Wand steht, hämmert sie mit der Zeit mürbe. Wie schnell, sagt allein die Werkbank (passende Werkzeuge),
// nicht das Glück. Ohne sie hing die Dauer eines Laufs daran, wann ein großer Zufalls-Gewinn über die Wand half.
/** Minuten je Verdopplung bei Tempo 1, je Abschnitt. */
export const RISS_MIN = [2, 3, 4, 6, 9, 12, 14, 14];
/** Ab Lauf 2: unten kürzer, sonst steckte die Hälfte eines Laufs in den letzten zwei Abschnitten. */
export const RISS_MIN_SPAETER = [2, 3, 4, 6, 8, 9, 10, 10];
/** Tempo ohne und mit lauter passenden Werkzeugen (dazwischen gleichmäßig nach Anteil der Plätze). */
export const RISS_TEMPO = [0.7, 2]; // unten 0,4 kostete vor allem den, der nur ab und zu hereinschaut
/** Dieser Anteil der Vorarbeit bleibt nach einer Decke: wer lange stand, kommt danach leichter weiter. */
export const RISS_BLEIBT = 0.5;
export const passende = (b: BankState, k: number) => { const t = schwaechen(b, k); return b.eq.filter(id => t.includes(WERKZEUG_BY_ID[id]?.tag)).length; };
/** Traum vom Klopfen: so schnell wird es von selbst noch weich (0,6 machte Läufe ohne Klicks um die Hälfte länger). */
const KLOPF_TRAUM = 0.8;
export const rissTempo = (b: BankState, k: number) => {
  const teil = Math.min(1, passende(b, k) / (plaetze(b.durch, b) - (traeumt(b, 'gewusel') ? GEWUSEL : traeumt(b, 'riese') && b.durch > 2 ? -1 : 0))); // mehr oder weniger Plätze verschieben das Tempo nicht von allein
  const [von, bis] = traeumt(b, 'stur') ? STUR : RISS_TEMPO;
  return (von + (bis - von) * (traeumt(b, 'stur') ? Math.pow(teil, 1.5) : teil)) * (traeumt(b, 'klopf') ? KLOPF_TRAUM : traeumt(b, 'winter') ? WINTER : 1);
};
/** Minuten bis zur nächsten Verdopplung beim jetzigen Tempo. */
export const rissMinuten = (b: BankState, k: number) => (lage === DECKEN ? RISS_MIN : RISS_MIN_SPAETER)[Math.min(k, RISS_MIN.length - 1)] / rissTempo(b, k);
/** Etappe einer großen Ebene geschafft (data/etappen.ts, ab Lauf 2): der Rest bröckelt, so viele Verdopplungen Vorarbeit auf einmal. */
export const ETAPPE_RISS = 0.4;
export function etappeBroeckelt(s: GameState): boolean {
  if (!SLIM || s.kern.count < 1) return false;
  const b = bankOf(s);
  b.riss = Math.min(40, (b.riss || 0) + ETAPPE_RISS);
  return true;
}
/** Funde in langen Ebenen (im 1. Lauf erst ab der zweiten Stunde, später ab der 5. Decke): bei 5 und 50 % springt sofort ein goldener
 * Riss auf, bei 20 % liegt eine Gratis-Stufe für die Werkbank im Gestein. Die Härte darunter (ABSCHNITT_*) rechnet damit. */
export const FUND_AB = 78;
export type Fund = 'riss' | 'stufe';
/** So früh, weil dort gemessen das erste Viertel einer Ebene zwei Drittel der Zeit braucht (dann ist das Gestein mürbe genug). */
export const FUND_MARKEN = [0.05, 0.2, 0.5];
export const FUNDE: Fund[] = ['riss', 'stufe', 'riss'];
export const fundEbene = (s: GameState, depth0: number, kern: number) => pauseZaehlt(s) && depth0 >= (lage === DECKEN ? FUND_AB : lage[4]) && depth0 < kern;
/** Marke n (ab 1) erreicht. Der Riss selbst wird in world/klopf.ts gesetzt; ohne goldene Risse (Winterschlaf) bröckelt es stattdessen. */
export function etappeFund(s: GameState, depth0: number, kern: number, n: number): Fund | null {
  if (!fundEbene(s, depth0, kern)) return null;
  const b = bankOf(s), was = FUNDE[n - 1] ?? null;
  if (was === 'stufe') b.frei++;
  else if (was === 'riss' && klopfPause(b) === Infinity) b.riss = Math.min(40, (b.riss || 0) + ETAPPE_RISS);
  return was;
}
/** Hinter der letzten Decke liegt nur noch er: bei jeder Marke rührt er sich. */
export const REGUNG = [
  'Er schnuppert im Schlaf. Riecht es hier nach Kuchen?', 'Er dreht sein Kissen auf die kalte Seite.', 'Er sucht unter der Decke nach seiner Mütze.',
  'Ein Fuß schaut schon heraus.', 'Er krault sich den Bart und brummt zufrieden.', 'Er macht ein Auge auf. Und wieder zu.',
];
export const regung = (depth0: number, n: number): string | null =>
  depth0 < lage[lage.length - 1] ? null : REGUNG[Math.min(REGUNG.length, n + (depth0 >= lage[lage.length - 1] + 8 ? 3 : 0)) - 1];
/** Wiederkommen (im 1. Lauf erst nach der ersten Stunde Spielzeit, danach immer): während das Spiel zu ist, bröckelt das Gestein an der jetzigen Stelle weiter, nie schneller als beim Zuschauen
 *  und höchstens SCHLAF_MAX Verdopplungen. Durch eine Decke kommt dabei niemand, das machen die Krümel danach. Gibt zurück, wievielmal weicher es ist. */
export const SCHLAF_JE = 1.5, SCHLAF_MAX = 4, SCHLAF_RISSE = 3, SCHLAF_AB = 3600;
export const pauseZaehlt = (s: GameState) => SLIM && (s.kern.count > 0 || s.totals.playSec >= SCHLAF_AB);
export function schlafBroeckeln(s: GameState, sec: number): number {
  if (!pauseZaehlt(s) || !(sec > 0)) return 1;
  rissStep(s, 0);
  const b = bankOf(s), alt = b.riss || 0;
  b.riss = Math.min(40, alt + Math.min(SCHLAF_MAX, SCHLAF_JE * Math.sqrt(sec / 3600), sec / 60 / rissMinuten(b, deckenDurch(s.run.maxDepth))));
  b.rissPause = b.riss - alt;
  return pow(2, b.rissPause);
}
/** Dazu warten nach einer Pause goldene Risse direkt hintereinander: einer je Stunde. */
export const schlafRisse = (s: GameState, sec: number) => (pauseZaehlt(s) && Number.isFinite(klopfPause(s.run.bank)) ? Math.min(SCHLAF_RISSE, Math.floor(sec / 3600)) : 0);
/** Weiche Stelle: alle so viele Sekunden zeigt sich eine im Gestein; ein Klick darauf bringt so viele Sekunden Vorarbeit auf einmal. Von selbst passiert nichts. */
export const KLOPF_PAUSE = 300; // Wunsch der Person: seltener, dafür bringt jeder Klick mehr
export const KLOPF_SEK = 100;
export const klopfPause = (b?: BankState) => (traeumt(b, 'winter') ? Infinity : traeumt(b, 'klopf') ? 150 : KLOPF_PAUSE);
export const klopfSek = (b?: BankState) => (traeumt(b, 'klopf') ? 200 : KLOPF_SEK);
/** Stelle getroffen: Vorarbeit springt vor. Gibt die neue Wirkung gegenüber vorher zurück (z. B. 1,3 = 30 % weicher). */
export function klopfen(s: GameState): number {
  const b = bankOf(s), k = deckenDurch(s.run.maxDepth), alt = b.riss || 0;
  rissStep(s, klopfSek(b));
  return b.rissK === k ? pow(2, Math.max(0, (b.riss || 0) - alt)) : 1;
}
/** Gibt true zurück, wenn es spürbar leichter wurde (dann probieren die Krümel zu harte Blöcke noch einmal). */
export function rissStep(s: GameState, dt: number): boolean {
  const b = bankOf(s), k = deckenDurch(s.run.maxDepth);
  if (b.rissK !== k) { b.rissAlt = b.riss || 0; b.riss = k ? b.rissAlt * RISS_BLEIBT : 0; b.rissK = k; }
  const alt = b.riss || 0;
  b.riss = Math.min(40, alt + dt / 60 / rissMinuten(b, k));
  return Math.floor(b.riss * 3) > Math.floor(alt * 3);
}
/** So viel leichter geht das Gestein im Abschnitt k gerade (der aktuelle und was darüber noch steht). */
export const rissMult = (b: BankState | undefined, k: number) => (!b || b.rissK === undefined || k > b.rissK ? 1 : pow(2, (b.riss || 0) + (k < b.rissK ? b.rissAlt || 0 : 0)));
/** Ein Satz zur Vorarbeit für Werkbank und Tipp-Kasten. */
export function rissSatz(b: BankState, k: number): string {
  const m = Math.round(rissMinuten(b, k)), n = passende(b, k), pl = plaetze(b.durch, b);
  return `${m === 1 ? 'Jede Minute' : `Alle ${m} Minuten`} wird das Gestein doppelt so weich${n >= pl ? '' : n ? ', mit mehr passenden Werkzeugen schneller' : ', mit passenden Werkzeugen viel schneller'}.`;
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
const mal = (v: number) => '×' + (v >= 10 ? v.toFixed(0) : v.toFixed(v >= 3 ? 1 : 2).replace(/\.?0+$/, '')).replace('.', ',');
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
  return { eq, lv, n: num(o.n), frei: num(o.frei), hoch: Math.max(num(o.hoch), ...Object.values(lv), o.hoch === undefined && !num(o.n) ? num(o.frei) : 0), durch: num(o.durch), schmelz: num(o.schmelz), seed: num(o.seed), ur: fixUr(o.ur), ...(typeof o.traum === 'string' && (TRAUM_BY_ID[o.traum] || MISCHUNGEN.includes(o.traum)) && { traum: o.traum }),
    ...(num(o.risse) && { risse: Math.min(SCHLAF_RISSE, num(o.risse)) }),
    ...(Number(o.riss) > 0 && { riss: Math.min(40, Number(o.riss)), rissK: num(o.rissK), rissAlt: Math.max(0, Math.min(40, Number(o.rissAlt) || 0)) }) };
}

// ---------------- Nach dem Kernbruch: der Ur-Krümel ----------------
/** So oft muss man ihn wecken, dann bleibt er wach (= Ende der schlanken Fassung, weiterspielen geht). */
export const WECKEN = 4;
/** Jedes Wecken bringt ein Geschenk für immer: eins aus dreien, das die Werkbank anders spielen lässt. */
export interface UrGeschenk { id: string; name: string; text: string; icon: string }
export const UR_GESCHENKE: UrGeschenk[] = [
  { id: 'platz', name: 'Längere Werkbank', icon: 'wb_hammer', text: 'Von Anfang an ein Platz mehr.' },
  { id: 'erbe', name: 'Erbstücke', icon: 'wb_kessel', text: 'Jeder Lauf beginnt mit 8 Gratis-Stufen.' },
  { id: 'muerb', name: 'Mürbe Decken', icon: 'wb_kanone', text: 'Die ersten vier Steindecken sind kaum noch hart.' },
  { id: 'zwilling', name: 'Zwillingsgriff', icon: 'wb_glocke', text: 'Werkzeuge derselben Sorte helfen sich doppelt so stark.' },
  { id: 'gehoer', name: 'Feines Gehör', icon: 'wb_gabel', text: 'Jede Steindecke hat zwei Schwächen statt einer.' },
  { id: 'esse', name: 'Ewige Glut', icon: 'wb_donner', text: 'Nach jeder Steindecke darfst du dreimal einschmelzen.' },
];
export const UR_BY_ID: Record<string, UrGeschenk> = Object.fromEntries(UR_GESCHENKE.map(g => [g.id, g]));
export const GESPANN_UR = 4, ERBE = 8, MUERB = 6, MUERB_BIS = 4;
const hat = (b: BankState | undefined, id: string) => !!b?.ur?.includes(id);
export const fixUr = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter(id => typeof id === 'string' && UR_BY_ID[id]))] as string[];
/** Schwächen einer Decke (mit „Feines Gehör“ zwei). */
export function schwaechen(b: BankState, k: number): Tag[] {
  const t = traeumt(b, 'lied') ? TAGS[b.seed % 3] : schwaeche(b.seed, k);
  return hat(b, 'gehoer') ? [t, TAGS[(TAGS.indexOf(t) + 1 + (b.seed + k) % 2) % 3]] : [t];
}
/** Neuer Lauf oder neues Geschenk: Werkbank kennt die Geschenke, Erbstücke liegen bereit. */
function geschenkeEinrichten(s: GameState): void {
  const b = s.run.bank!, neu = fixUr(s.kern?.ur);
  if (neu.includes('erbe') && !hat(b, 'erbe')) { b.frei += ERBE; b.hoch = (b.hoch || 0) + ERBE; }
  b.ur = neu;
}
/** Wie viele Geschenke noch zu wählen sind (beim Wecken, nach dem er wach bleibt, gibt es keins). */
export const urGeschenke = (count: number) => Math.min(UR_GESCHENKE.length, count < WECKEN ? count : count - 1); // auch nach dem Ende je Kernbruch eins, bis alle da sind
export const urOffen = (s: GameState) => (SLIM ? Math.max(0, urGeschenke(s.kern.count) - fixUr(s.kern.ur).length) : 0);
/** Die drei Geschenke zur Wahl: fest je Spielstand und Anzahl, damit Neuladen nichts ändert. */
export function urWahl(s: GameState): UrGeschenk[] {
  const da = fixUr(s.kern.ur), rest = UR_GESCHENKE.filter(g => !da.includes(g.id));
  const r = (g: UrGeschenk) => { const x = Math.sin((s.kern.total + 7) * 3.77 + da.length * 41.3 + UR_GESCHENKE.indexOf(g) * 78.233) * 43758.5453; return x - Math.floor(x); };
  return rest.sort((a, b) => r(a) - r(b)).slice(0, 3);
}
export function urNehmen(s: GameState, id: string): boolean {
  if (!urOffen(s) || !urWahl(s).some(g => g.id === id)) return false;
  bankOf(s);
  s.kern.ur = [...fixUr(s.kern.ur), id];
  geschenkeEinrichten(s);
  return true;
}
// ---------------- Träume: jeder Lauf ab dem 2. spielt sich anders ----------------
// Der Ur-Krümel schläft wieder ein und träumt, und sein Traum gilt für den ganzen Lauf: eine klare Regel mit Vorteil und Haken,
// die verändert, WIE man die Werkbank spielt. Zwei stehen zur Wahl, jeder Traum kommt einmal. Wer bis zum Kern kommt, hat ihn erfüllt
// (+1 Gratis-Stufe zu Beginn jedes Laufs). Nach dem Ende bleiben die übrigen Träume als Ziel; sind alle erfüllt, wählt man frei.
export interface Traum { id: string; name: string; icon: string; plus: string; haken: string }
export const RIESE = 1.15, GEWUSEL = 3, GESCHENK_TRAUM = 7, LIED = 3, TEIG = 4, TEIG_WEICH = 3, WINTER = 1.35, STUR = [0.2, 3];
export const TRAEUME: Traum[] = [
  { id: 'riese', name: 'Traum vom Riesen', icon: 'riese', plus: 'Jede Stufe wirkt 15 % stärker.', haken: 'Nur nach der 1. Decke kommt ein Platz dazu.' },
  { id: 'gewusel', name: 'Traum vom Gewusel', icon: 'zwilling', plus: 'Drei Plätze mehr an der Werkbank.', haken: 'Gleiche Sorten helfen sich nicht.' },
  { id: 'geschenk', name: 'Traum vom Geburtstag', icon: 'pack', plus: 'Hinter jeder Decke liegen 7 Gratis-Stufen statt 2.', haken: 'Stufen kaufen geht nicht.' },
  { id: 'klopf', name: 'Traum vom Klopfen', icon: 'hacke', plus: 'Goldene Risse kommen doppelt so oft und sparen zwei Minuten.', haken: 'Von selbst wird es langsamer weich, nur für Fleißige.' },
  { id: 'winter', name: 'Traum vom Winterschlaf', icon: 'nachtwache', plus: 'Das Gestein wird von selbst ein Drittel schneller weich.', haken: 'Es gibt keine goldenen Risse.' },
  { id: 'lied', name: 'Traum vom Ohrwurm', icon: 'kristallklang', plus: 'Alle Decken haben dieselbe Schwäche.', haken: 'Alle Decken sind dreimal so hart.' },
  { id: 'stur', name: 'Traum vom Dickkopf', icon: 'obsidian', plus: 'Passt alles, trifft es Decken doppelt so hart, und das Gestein wird anderthalbmal so schnell weich.', haken: 'Mit unpassenden Werkzeugen wird es kaum weich.' },
  { id: 'teig', name: 'Traum vom Kuchenteig', icon: 'brotzeit', plus: 'Das Gestein zwischen den Decken ist weich wie Teig.', haken: 'Alle Decken sind viermal so hart.' },
];
export const TRAUM_BY_ID: Record<string, Traum> = Object.fromEntries(TRAEUME.map(t => [t.id, t]));
export const fixTraeume = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter(id => typeof id === 'string' && TRAUM_BY_ID[id]))] as string[];
/** Nach dem Ende träumt er zwei Träume auf einmal. Diese Paare heben sich auf oder werden zu hart, die gibt es nicht. */
const NIE = new Set(['klopf+winter', 'riese+gewusel', 'lied+teig']);
export const MISCHUNGEN: string[] = TRAEUME.flatMap((a, i) => TRAEUME.slice(i + 1).map(b => `${a.id}+${b.id}`)).filter(p => !NIE.has(p));
/** So viele neue Mischungen bringen eine Gratis-Stufe mehr zum Laufstart (je Mischung eine machte die Läufe halb so lang). */
export const MISCH_JE = 5;
export const fixMischungen = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter(p => MISCHUNGEN.includes(p)))] as string[];
/** Alle Träume dieses Laufs (einer, nach dem Ende zwei); traumVon = der erste davon. */
export const traeumeVon = (s: GameState): Traum[] => (SLIM && s.run.bank?.traum ? s.run.bank.traum.split('+').map(id => TRAUM_BY_ID[id]).filter(Boolean) : []);
export const traumVon = (s: GameState): Traum | undefined => traeumeVon(s)[0];
/** „Traum vom Riesen und vom Dickkopf“ */
export const traumName = (l: Traum[]) => l.map((t, i) => (i ? t.name.replace('Traum ', '') : t.name)).join(' und ');
/** Wartet eine Wahl? Nur vor der ersten Decke des Laufs. */
export const traumOffen = (s: GameState) => SLIM && s.kern.count > 0 && !s.run.bank?.traum && !(s.run.bank?.durch);
/** Was er anbietet (fest je Lauf). Bis zum Ende: einer von zwei noch nicht erfüllten Träumen. Danach: Mischungen aus zweien,
 *  zuerst die mit den meisten offenen Träumen; sind alle acht erfüllt, drei zur Wahl. Jedes Angebot ist eine Liste von Träumen. */
export function traumWahl(s: GameState): Traum[][] {
  const da = fixTraeume(s.kern.traum);
  const r = (n: number) => { const x = Math.sin((s.kern.total + 3) * 5.13 + s.kern.count * 27.1 + n * 61.7) * 43758.5453; return x - Math.floor(x); };
  if (s.kern.count < WECKEN) return TRAEUME.filter(t => !da.includes(t.id)).sort((a, b) => r(TRAEUME.indexOf(a)) - r(TRAEUME.indexOf(b))).slice(0, 2).map(t => [t]);
  const fertig = fixMischungen(s.kern.misch), neu = (p: string) => (fertig.includes(p) ? -1 : p.split('+').filter(id => !da.includes(id)).length);
  const liste = MISCHUNGEN.map((p, i) => ({ p, w: neu(p) + r(i) * 0.9 })).sort((a, b) => b.w - a.w), out: string[] = [];
  // möglichst zwei ganz verschiedene Mischungen, sonst ist es keine Wahl
  for (const { p } of liste) if (out.length < (da.length >= TRAEUME.length ? 3 : 2) && !out.some(o => o.split('+').some(id => p.split('+').includes(id)))) out.push(p);
  return out.map(p => p.split('+').map(id => TRAUM_BY_ID[id]));
}
export function traumNehmen(s: GameState, id: string): boolean {
  if (!traumOffen(s) || !traumWahl(s).some(w => w.map(t => t.id).join('+') === id)) return false;
  bankOf(s).traum = id;
  return true;
}
/** Kernbruch: der Traum dieses Laufs ist erfüllt. */
export function traumErfuellen(s: GameState): void {
  const l = traeumeVon(s);
  if (l.length) s.kern.traum = [...new Set([...fixTraeume(s.kern.traum), ...l.map(t => t.id)])];
  if (l.length > 1) s.kern.misch = fixMischungen([...fixMischungen(s.kern.misch), s.run.bank!.traum]);
}
/** Ab Lauf 2 kommt unter dem Kern schnell Urgestein: so viel vom Schaden bleibt dort. Ohne es rutschten späte Läufe hunderte Meter
 *  durch, und der nächste Kern lag dann für immer so tief. */
export const urgestein = (kernCount: number, unterKern: number) => (kernCount < 1 || unterKern <= 6 ? 1 : pow(4, -(unterKern - 6) / 3));
/** Wie viel weicher das Gestein zwischen den Decken durch den Traum ist. */
export const traumWeich = (b?: BankState) => (traeumt(b, 'teig') ? TEIG_WEICH : 1);

/** Wie wach er ist (Bild). */
export const urPose = (s: GameState, kern: number): 'schlaf' | 'blinzel' | 'wach' =>
  s.kern.count >= WECKEN || s.run.maxDepth >= kern ? 'wach' : deckenDurch(s.run.maxDepth) >= 5 ? 'blinzel' : 'schlaf';
/** Kern-Upgrades, deren Spielbereich es hier nicht gibt. */
const KERN_AUS = new Set(['k_board2', 'k_trap', 'k_bell', 'k_reel4']);
export const slimKern = (id: string) => !SLIM || !KERN_AUS.has(id);

// ---------------- Was es in der schlanken Fassung noch gibt ----------------
/** Upgrades im Laden (großes Spiel: über 200). */
const UPS = new Set(['more', 'teeth', 'bite', 'wings', 'rest', 'pick',
  'store', 'bins', 'boardrows', 'peghit', 'goldpeg', 'splitpeg', 'trichter',
  'oreveins', 'veins', 'newore', 'field', 'bombblk',
  'house', 'beds', 'campfire', 'smithy', 'stall', 'tavern',
  'packcost', 'luck', 'jaegerheuer', 'schwert', 'jackpot',
  'seitenstollen', 'brueckentrupp', 'leckerli']);
export const slimUpgrade = (id: string) => !SLIM || UPS.has(id);
export const SLIM_UPS = [...UPS];
/** Karten in den Packs: 15 Krümel-Arten und ein paar Kräfte. */
const KARTEN = new Set(['flink', 'bohr', 'saeger', 'spreng', 'magier', 'hammer', 'riese', 'knirps', 'jaeger', 'maulwurf', 'sammler', 'frost',
  'geist', 'kristall', 'stern', 'diamant', 'gluecksbiss', 'kette', 'doppel', 'teiler', 'goldkugel', 'bombenkugel', 'goldblock', 'klee', 'schatz']);
export const slimCard = (id: string) => !SLIM || KARTEN.has(id) || id.startsWith('h_');
/** Freischaltungen, die eine Decke bringt: ab dieser Tiefe. Alles, was hier und in WEITER fehlt, gibt es nicht. */
const AB: Record<string, number> = Object.fromEntries(HINTER.map(([id], k) => [id, DECKEN[k]]));
const WEITER = new Set(['brett', 'feld', 'geode', 'klang']);
/** Aus dem großen Spiel zurückgeholt (Wunsch der Person, 27.12.), alles erst nach dem 1. Kernbruch und nicht auf einmal: Lauf 2 Kuriositäten
 *  (von Anfang an), Sternenhimmel und zwei Helden, Lauf 3 der Grabwurm und Pip, Lauf 4 Mo. kern = Kernbrüche, tief = dazu diese Tiefe im Lauf.
 *  Im 1. Lauf wirkt nichts davon. */
export const ZURUECK = {
  sterne: { kern: 1, tief: 25 }, grabwurm: { kern: 2, tief: 25 },
  oma: { kern: 1, tief: 48 }, bruno: { kern: 1, tief: 112 }, pip: { kern: 2, tief: 92 }, mo: { kern: 3, tief: 125 },
} as const;
const zurueckDa = (s: GameState, id: keyof typeof ZURUECK) => {
  const z = ZURUECK[id], n = s.kern?.count || 0;
  return n > z.kern || (n === z.kern && (s.run?.maxDepth || 0) >= z.tief);
};
/** Was in Lauf n (1 = erster) von den zurückgeholten Dingen dazukommt (Fenster vor dem neuen Lauf). */
export function neuInLauf(s: GameState, lauf: number): string[] {
  const o: string[] = [];
  if (lauf === 2) o.push('Beim Graben tauchen seltsame Dinge auf');
  if (!s.unlocked?.sterne && ZURUECK.sterne.kern === lauf - 1) o.push('Der Sternenhimmel geht auf');
  if (!s.unlocked?.grabwurm && ZURUECK.grabwurm.kern === lauf - 1) o.push('Ein Grabwurm zieht ein');
  const h = (['oma', 'bruno', 'pip', 'mo'] as const).filter(id => ZURUECK[id].kern === lauf - 1 && !s.helden?.includes(id)).length;
  if (h) o.push(h > 1 ? `${h} Helden warten im Gestein` : 'Ein Held wartet im Gestein');
  return o;
}
/** null = normale Regel gilt; sonst: ist es in der schlanken Fassung frei? */
export function slimUnlock(s: GameState, id: string): boolean | null {
  if (!SLIM) return null;
  if (id in AB) return (s.totals.maxDepth || 0) >= AB[id];
  if (id === 'sterne' || id === 'grabwurm') return zurueckDa(s, id);
  return WEITER.has(id) ? null : false;
}
/** Tiere sind die Belohnung hinter der 6. Decke: vorher gibt es keine Käfige (alte Stände behalten ihre Tiere). */
export const kaefigeDa = (s: GameState, tiefe = s.totals.maxDepth || 0): boolean => !SLIM || !!s.unlocked?.tiergarten || tiefe >= AB.tiergarten;
export const slimAb = (id: string): number | null => AB[id] ?? null;
