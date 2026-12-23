// Dorfbrett (Runde 47): Bitten der Dorfbewohner. Früher gab es dasselbe zweimal (Tagesaufgaben und Bewohner-Bitten),
// jetzt ist es eins: höchstens 3 offene Bitten, alle laufen beim normalen Spielen von selbst mit (Fortschritt =
// Zähler jetzt − Zähler beim Bitten). Geschafft = der Bewohner hält ein Geschenk bereit: anklicken bringt mehr,
// sonst gibt er es nach einer Weile selbst ab. Die Freundschaft wächst (Herzen, bleiben für immer).
// Jede 5. Bitte füllt eine Dorfkiste mit freier Wahl (data/daily.ts).
// Keine Pflicht: ablehnen geht immer, eine Bitte verfällt nach einer Weile still, es gibt keine Strafe.
//
// Balancing (klein halten): alle 7-10 Minuten Spielzeit höchstens eine neue Bitte.
// Belohnung = 60 s Erz-Einkommen, von Hand abgeholt 100 s (+10 % je Herz, höchstens +50 %), neues Herz: 2 Gems,
// beste Freundschaft (5 Herzen): einmal ein Booster-Pack. Läuft nur im echten Spiel (nicht im Bot).
import type { GameState } from '../state';
import { fmt } from '../format';
import { buildUnlocked } from './village';
import { isUnlocked } from './unlocks';

export type ErrandKind = 'blocks' | 'balls' | 'ore' | 'layers' | 'kills' | 'pets' | 'freed' | 'packs' | 'build' | 'scratch' | 'marks';

export interface Errand {
  /** Bewohner-Nummer (Villager.id), VILLAGE_V = das ganze Dorf */
  v: number;
  kind: ErrandKind;
  base: number;
  goal: number;
  /** Spielzeit (s.totals.playSec), als die Bitte kam */
  t0: number;
  /** bei 'build': Gebäude-Id */
  target?: string;
  /** geschafft: Spielzeit, seit der das Geschenk bereitliegt */
  ready?: number;
}
/** Bitte vom ganzen Dorf (solange noch kaum jemand da wohnt) */
export const VILLAGE_V = -1;
export interface ErrandState {
  list: Errand[];
  /** Spielzeit, ab der die nächste Bitte kommen darf */
  next: number;
  /** geschaffte Bitten je Bewohner-Nummer (Freundschaft) */
  done: Record<string, number>;
  /** insgesamt geschaffte Bitten */
  total: number;
}
export const newErrands = (): ErrandState => ({ list: [], next: 0, done: {}, total: 0 });

const KINDS: ErrandKind[] = ['blocks', 'balls', 'ore', 'layers', 'kills', 'pets', 'freed', 'packs', 'build', 'scratch', 'marks'];
export function readErrands(d: unknown): ErrandState {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<ErrandState>;
  const list: Errand[] = [];
  for (const e of Array.isArray(x.list) ? x.list : []) {
    if (!e || !KINDS.includes(e.kind) || !(Number(e.v) >= VILLAGE_V)) continue;
    const out: Errand = { v: Math.floor(Number(e.v)), kind: e.kind, base: Number(e.base) || 0, goal: Math.max(1, Number(e.goal) || 1), t0: Number(e.t0) || 0 };
    if (typeof e.target === 'string') out.target = e.target;
    if (Number(e.ready) >= 0 && e.ready !== undefined && e.ready !== null) out.ready = Number(e.ready);
    list.push(out);
  }
  const done: Record<string, number> = {};
  for (const [k, v] of Object.entries(x.done && typeof x.done === 'object' ? x.done : {})) if (Number(v) > 0) done[k] = Math.floor(Number(v));
  return { list: list.slice(0, MAX_OPEN), next: Number(x.next) || 0, done, total: Number(x.total) || 0 };
}

/** höchstens so viele offene Bitten gleichzeitig (vor dem Dorfbrett nur EARLY_OPEN) */
export const MAX_OPEN = 3, EARLY_OPEN = 2;
export const maxOpen = (s: GameState) => boardOn(s) ? MAX_OPEN : EARLY_OPEN;
/** Dorfbrett mit Kiste und „Tauschen“ (Freischaltung hieß früher Tagesaufgaben) */
export const boardOn = (s: GameState) => isUnlocked(s, 'daily');
/** Abstand zwischen zwei Bitten (Sekunden Spielzeit) */
export const GAP_MIN = 420, GAP_MAX = 600;
/** eine Bitte soll beim normalen Spielen etwa so lange brauchen (Sekunden) */
export const ERRAND_SECS = 360;
/** nach so vielen Sekunden Spielzeit verfällt eine offene Bitte still */
export const ERRAND_LIFE = 2700;
/** so lange wartet ein Geschenk auf den Klick, danach kommt es von selbst (Sekunden Spielzeit) */
export const GIFT_WAIT = 900; // Runde 51: lange genug, dass sich eine Dorfrunde lohnt
/** Belohnung: so viele Sekunden Erz-Einkommen (von selbst / von Hand abgeholt), +10 % je Herz */
export const ERRAND_ORE_SECS = 60, ERRAND_HAND_SECS = 180, HEART_BONUS = 0.1;
/** Gems, wenn ein neues Herz dazukommt (nur mit Erfolgen) */
export const HEART_GEMS = 2;
/** geschaffte Bitten für 1..5 Herzen */
export const HEARTS = [1, 3, 6, 10, 15];
export const MAX_HEARTS = HEARTS.length;
/** Freundschafts-Namen je Herz-Zahl */
export const HEART_NAMES = ['neu im Dorf', 'Bekanntschaft', 'gute Bekanntschaft', 'Freundschaft', 'gute Freundschaft', 'beste Freundschaft'];

export function hearts(done: number): number {
  let h = 0;
  for (const n of HEARTS) if (done >= n) h++;
  return h;
}
export const heartsOf = (st: ErrandState, v: number) => hearts(st.done[String(v)] || 0);
/** Herz-Reihe als Text (♥♥♡♡♡) */
export const heartRow = (h: number) => '♥'.repeat(h) + '♡'.repeat(Math.max(0, MAX_HEARTS - h));

/** Ab wann es Bitten gibt: Dorf frei und mindestens 3 Bewohner (der Aufrufer zählt die Bewohner). */
export const errandsOn = (s: GameState) => isUnlocked(s, 'dorf') || boardOn(s);

/** Zähler, an denen eine Bitte gemessen wird. */
export function errandMetric(s: GameState, k: ErrandKind, target?: string): number {
  switch (k) {
    case 'blocks': return s.totals.blocks || 0;
    case 'balls': return s.totals.balls || 0;
    case 'ore': return s.totals.ore || 0;
    case 'layers': return s.totals.layers || 0;
    case 'kills': return s.monster?.kills || 0;
    case 'pets': return s.zoo?.pets || 0;
    case 'freed': return s.zoo?.freed || 0;
    case 'packs': return s.packsOpened || 0;
    case 'scratch': return s.gamble?.scratched || 0;
    case 'marks': return s.totals.clicks || 0;
    case 'build': return target ? s.upgrades[target] || 0 : 0;
  }
}
export const errandProg = (s: GameState, e: Errand) => Math.max(0, errandMetric(s, e.kind, e.target) - e.base);
export const errandDone = (s: GameState, e: Errand) => e.ready !== undefined || errandProg(s, e) >= e.goal;

const nice = (v: number) => {
  if (v < 10) return Math.max(1, Math.round(v));
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
};
/** Tempo-Ziel: bisheriger Schnitt pro Spielsekunde × ERRAND_SECS, mit Untergrenze. */
function paced(s: GameState, k: ErrandKind, min: number, max = Infinity): number {
  const sec = Math.max(600, s.totals.playSec || 0);
  return Math.min(max, Math.max(min, nice((errandMetric(s, k) / sec) * ERRAND_SECS)));
}

interface KindDef {
  ok: (s: GameState) => boolean;
  goal: (s: GameState) => number;
  /** Text der Bitte; {n} = Ziel, {b} = Gebäude */
  text: string[];
  /** Sprechblasen-Bild */
  icon: number;
}
/** Sprechblasen-Bilder (in village.ts gemalt) */
export const ICON = { stone: 0, ball: 1, coin: 2, pick: 3, sword: 4, paw: 5, cage: 6, pack: 7, house: 8, heart: 9, ticket: 10, gift: 11 } as const;

export const ERRAND_KINDS: Record<ErrandKind, KindDef> = {
  blocks: { ok: () => true, goal: s => paced(s, 'blocks', 30), icon: ICON.stone, text: ['Bring mir {n} Steine für mein Beet.', 'Ich brauche {n} Steine für eine Mauer.', 'Grabt {n} Blöcke, ich will was bauen!'] },
  balls: { ok: s => isUnlocked(s, 'brett') || (s.totals.balls || 0) > 20, goal: s => paced(s, 'balls', 20), icon: ICON.ball, text: ['Lass {n} Kugeln für mich hüpfen.', 'Ich zähle Kugeln! {n} Stück, bitte.', '{n} Kugeln durchs Nagelbrett, ja?'] },
  ore: { ok: () => true, goal: s => paced(s, 'ore', 100), icon: ICON.coin, text: ['Sammelt {n} Erz für die Dorfkasse.', 'Ich spare auf Socken: {n} Erz!', '{n} Erz, dann backe ich Kuchen.'] },
  layers: { ok: s => (s.totals.layers || 0) >= 3, goal: s => paced(s, 'layers', 1, 6), icon: ICON.pick, text: ['Grabt {n} Ebenen tiefer!', 'Was ist {n} Ebenen weiter unten?', 'Noch {n} Ebenen, dann bin ich stolz.'] },
  kills: { ok: s => (s.monster?.kills || 0) >= 3, goal: s => paced(s, 'kills', 2, 30), icon: ICON.sword, text: ['Verscheucht {n} Monster für mich.', '{n} Monster weniger, dann schlaf ich gut.'] },
  pets: { ok: s => (s.zoo?.pets || 0) >= 1, goal: () => 3, icon: ICON.paw, text: ['Streichel {n}× die Tiere von mir.', 'Die Tiere brauchen {n} Streichler.'] },
  freed: { ok: s => (s.zoo?.freed || 0) >= 1, goal: () => 1, icon: ICON.cage, text: ['Findet ein Tier für den Tiergarten!', 'Ich wünsche mir ein neues Tier.'] },
  packs: { ok: s => isUnlocked(s, 'packs') && (s.packsOpened || 0) >= 2, goal: () => 2, icon: ICON.pack, text: ['Öffne {n} Packs, ich mag die Bilder!', 'Zeig mir {n} Booster-Packs!'] },
  scratch: { ok: s => isUnlocked(s, 'rubbel') && (s.gamble?.tickets || 0) >= 1, goal: () => 1, icon: ICON.ticket, text: ['Rubbel ein Los, ich drück die Daumen!', 'Ein Los frei rubbeln, ja? Für mich!'] },
  marks: { ok: s => (s.totals.clicks || 0) >= 1, goal: () => 5, icon: ICON.pick, text: ['Klick {n} Blöcke an, dort will ich graben.', 'Markier {n} Blöcke für die Krümel.'] },
  build: { ok: () => true, goal: () => 1, icon: ICON.house, text: ['Baut bitte {b}!', 'Ich wünsche mir so {b}.'] },
};

/** kleiner, stabiler Zufall aus einem Text (kein rnd(): der Bot bleibt gleich) */
export function seeded(str: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Neue Bitte für Bewohner v. wish = aktueller Gebäude-Wunsch des Bewohners (oder null):
 * ist er schon baubar, wünscht sich der Bewohner gern genau das.
 */
export function makeErrand(s: GameState, v: number, wish: string | null, salt: string): Errand {
  const r = seeded(`${salt}|${v}|${s.errands.total}`);
  if (wish && (s.upgrades[wish] || 0) === 0 && buildUnlocked(wish, s) && r() < 0.5) {
    return { v, kind: 'build', base: 0, goal: 1, t0: s.totals.playSec || 0, target: wish };
  }
  const open = new Set(s.errands.list.map(e => e.kind));
  const kinds = KINDS.filter(k => k !== 'build' && !open.has(k) && ERRAND_KINDS[k].ok(s));
  const k = kinds.length ? kinds[Math.floor(r() * kinds.length)] : 'blocks';
  return { v, kind: k, base: errandMetric(s, k), goal: ERRAND_KINDS[k].goal(s), t0: s.totals.playSec || 0 };
}

/** Text einer Bitte. bName = Name des Wunsch-Gebäudes („eine Bäckerei“). */
export function errandText(e: Errand, bName = 'etwas Schönes'): string {
  const d = ERRAND_KINDS[e.kind];
  const t = d.text[Math.abs(e.v + e.t0) % d.text.length | 0] ?? d.text[0];
  return t.replace('{n}', fmt(e.goal)).replace('{b}', bName);
}
/** Fortschritt als Text („12 / 40“), bei Einzel-Zielen leer */
export function errandProgText(s: GameState, e: Errand): string {
  if (e.goal <= 1) return '';
  return `${fmt(Math.min(e.goal, Math.floor(errandProg(s, e))))} / ${fmt(e.goal)}`;
}

/** Erz-Belohnung (Sekunden Einkommen) je Herz-Zahl */
export const errandOreSecs = (h: number, hand = false) => (hand ? ERRAND_HAND_SECS : ERRAND_ORE_SECS) * (1 + HEART_BONUS * Math.min(MAX_HEARTS, h));

export interface ErrandEvent {
  /** new = neue Bitte, ready = Geschenk liegt bereit, late = lag lange, bitte jetzt von selbst abgeben, gone = verfallen */
  kind: 'new' | 'ready' | 'late' | 'gone';
  errand: Errand;
}

/**
 * Ein Schritt (etwa 1× pro Sekunde): legt Geschenke bereit, lässt alte Bitten verfallen und hängt neue auf.
 * people = Nummern der Bewohner, die gerade bitten dürfen; wishOf = Gebäude-Wunsch je Nummer.
 * fill = neuer Tag: das Brett wird sofort voll. Bei 'late' ruft der Aufrufer takeErrand und zahlt aus.
 */
export function stepErrands(s: GameState, people: number[], wishOf: (v: number) => string | null, salt = '', fill = false): ErrandEvent[] {
  const st = s.errands, out: ErrandEvent[] = [], now = s.totals.playSec || 0;
  for (const e of [...st.list]) {
    if (e.ready !== undefined) {
      if (now - e.ready >= GIFT_WAIT || now < e.ready) out.push({ kind: 'late', errand: e });
    } else if (errandDone(s, e)) {
      e.ready = now;
      out.push({ kind: 'ready', errand: e });
    } else if (now - e.t0 > ERRAND_LIFE || now < e.t0) {
      st.list.splice(st.list.indexOf(e), 1);
      out.push({ kind: 'gone', errand: e });
    }
  }
  if (!errandsOn(s) || (people.length < 3 && !boardOn(s))) return out;
  if (!st.next) st.next = now + GAP_MIN / 2; // erste Bitte schon etwas früher
  if (!fill && now < st.next) return out;
  while (st.list.length < maxOpen(s)) {
    const r = seeded(`neu|${salt}|${st.total}|${Math.floor(now)}|${st.list.length}`);
    const free = people.filter(v => !st.list.some(e => e.v === v));
    const v = free.length ? free[Math.floor(r() * free.length)] : VILLAGE_V;
    const e = makeErrand(s, v, v === VILLAGE_V ? null : wishOf(v), salt + st.list.length);
    st.list.push(e);
    st.next = now + GAP_MIN + r() * (GAP_MAX - GAP_MIN);
    out.push({ kind: 'new', errand: e });
    if (!fill) break;
  }
  return out;
}

/** Geschenk annehmen: Bitte abhaken, Freundschaft wächst. Die Belohnung zahlt der Aufrufer aus. */
export function takeErrand(s: GameState, e: Errand): { before: number; after: number } | null {
  const st = s.errands, i = st.list.indexOf(e);
  if (i < 0 || e.ready === undefined) return null;
  st.list.splice(i, 1);
  st.total++;
  if (e.v === VILLAGE_V) return { before: 0, after: 0 };
  const key = String(e.v), before = hearts(st.done[key] || 0);
  st.done[key] = (st.done[key] || 0) + 1;
  return { before, after: hearts(st.done[key]) };
}

/** Eine offene Bitte gegen eine andere tauschen (gleicher Bewohner, andere Art). */
export function swapErrand(s: GameState, e: Errand): boolean {
  const i = s.errands.list.indexOf(e);
  if (i < 0 || e.ready !== undefined) return false;
  const salt = `tausch|${s.totals.blocks || 0}`;
  for (let k = 0; k < 6; k++) {
    // die alte Bitte steht noch in der Liste, darum kommt ihre Art nicht noch einmal
    const n = makeErrand(s, e.v, null, salt + k);
    if (n.kind !== e.kind) { s.errands.list[i] = n; return true; }
  }
  return false;
}

/** Bitte ablehnen (keine Strafe, die nächste kommt wie gewohnt). */
export function dropErrand(s: GameState, v: number): boolean {
  const i = s.errands.list.findIndex(e => e.v === v && e.ready === undefined);
  if (i < 0) return false;
  s.errands.list.splice(i, 1);
  return true;
}
export const errandOf = (s: GameState, v: number | undefined) => v === undefined ? undefined : s.errands.list.find(e => e.v === v);
