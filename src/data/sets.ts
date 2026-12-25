// Karten-Sets: eine volle Reihe gibt Boni. Stufe des Sets = kleinstes Level aller Karten im Set.
// Stufe 1 = jede Karte der Reihe gefunden, Stufe 3 = alle mindestens Level 3 usw.
import { pct } from '../format';
import { CARD_BY_ID, type CardDef } from './cards';
import { SLIM } from './schlank';
import { KRAFT_RATE_MAX } from './weltregel';

export type SetBonus = 'dmg' | 'speed' | 'ore' | 'bins' | 'drop' | 'luck' | 'shard' | 'value' | 'kraft';

export interface SetDef {
  id: string;
  name: string;
  cards: string[];
  bonus: Partial<Record<SetBonus, number>>; // pro Stufe
  text: (tier: number) => string;
}

const fx = (b: Partial<Record<SetBonus, number>>, tier: number): string => {
  const t = Math.max(1, tier);
  const parts: string[] = [];
  if (b.dmg) parts.push(`Schaden +${pct(b.dmg * t)}`);
  if (b.speed) parts.push(`Tempo +${pct(b.speed * t)}`);
  if (b.ore) parts.push(`Erz +${pct(b.ore * t)}`);
  if (b.value) parts.push(`Blockwert +${pct(b.value * t)}`);
  if (b.bins) parts.push(`Fächer +${pct(b.bins * t)}`);
  if (b.drop) parts.push(`Kugeln +${pct(b.drop * t)} schneller`);
  if (b.luck) parts.push(`seltene Karten +${pct(b.luck * t)}`);
  if (b.shard) parts.push(`Splitter +${pct(b.shard * t)}`);
  if (b.kraft) parts.push(`Weltenkraft lädt +${pct(Math.min(KRAFT_RATE_MAX, b.kraft * t))} schneller`);
  return parts.join(', ');
};
const set = (id: string, name: string, cards: string[], bonus: Partial<Record<SetBonus, number>>): SetDef =>
  ({ id, name, cards, bonus, text: tier => fx(bonus, tier) });

const GROSS: SetDef[] = [
  set('graeber', 'Gräber-Trupp', ['flink', 'bohr', 'saeger', 'maulwurf', 'wirbel', 'hammer', 'geist'], { dmg: 0.15, speed: 0.05 }),
  set('helfer', 'Helfer-Bande', ['fackler', 'glueck', 'frost', 'sucher', 'spreng', 'sammler', 'magier', 'trommler'], { dmg: 0.1, value: 0.1 }),
  set('werkbank', 'Werkbank', ['diamant', 'gluecksbiss', 'goldhammer', 'kette'], { dmg: 0.2 }),
  set('nagelbrett', 'Nagelkiste', ['doppel', 'teiler', 'magnet'], { bins: 0.2 }),
  set('kugelbahn', 'Kugelbahn', ['goldkugel', 'bombenkugel', 'springkugel'], { drop: 0.1, bins: 0.1 }),
  set('bergbau', 'Bergbau', ['goldblock', 'splitterblock', 'bombenblock'], { value: 0.2 }),
  set('allerlei', 'Allerlei', ['eule', 'klee', 'schatz'], { luck: 0.1, shard: 0.1 }),
  set('sonderlinge', 'Sonderlinge', ['riese', 'flitzer', 'knirps', 'dicker', 'glieder'], { speed: 0.1, dmg: 0.1 }),
  set('tiefenvolk', 'Tiefenvolk', ['kristall', 'glut', 'lanze', 'stern', 'schatten'], { dmg: 0.1, value: 0.1 }),
  set('gluecksbringer', 'Glücksbringer', ['pilz', 'imker', 'spiegel'], { dmg: 0.05, luck: 0.05 }),
  // Runde 48: eine Karte je Welt nach dem Weltenbruch, Bonus nur für die Weltenkraft
  set('welten', 'Weltensplitter', ['w_amethyst', 'w_gold', 'w_tuerkis', 'w_rosen', 'w_glut'], { kraft: 0.08 }),
  set('helden', 'Heldenhalle', ['h_koenig', 'h_ritter', 'h_hexe', 'h_drache'], { ore: 0.5, dmg: 0.25 }),
];
/** Schlanke Fassung: nur Karten, die es dort gibt (data/schlank.ts, Test tests/schlank.test.ts). Außer den Helden wirken sie erst ab dem 2. Lauf. */
export const SCHLANKE_SETS: SetDef[] = [
  set('graeber', 'Gräber-Trupp', ['flink', 'bohr', 'saeger', 'maulwurf', 'hammer'], { dmg: 0.1 }),
  set('helfer', 'Helfer-Bande', ['frost', 'spreng', 'sammler', 'magier', 'jaeger'], { value: 0.1 }),
  set('sonderlinge', 'Sonderlinge', ['riese', 'knirps', 'geist'], { speed: 0.05 }),
  set('tiefenvolk', 'Tiefenvolk', ['kristall', 'stern'], { value: 0.1 }),
  set('biss', 'Scharfer Biss', ['diamant', 'gluecksbiss', 'kette'], { dmg: 0.1 }),
  set('nagelbrett', 'Nagel und Kugel', ['doppel', 'teiler', 'goldkugel', 'bombenkugel'], { bins: 0.1 }),
  set('allerlei', 'Glück und Gold', ['goldblock', 'klee', 'schatz'], { shard: 0.1 }),
  GROSS[GROSS.length - 1],
];
export const SETS: SetDef[] = SLIM ? SCHLANKE_SETS : GROSS;

export const SET_OF: Record<string, SetDef> = {};
for (const st of SETS) for (const c of st.cards) SET_OF[c] = st;

/** Stufe eines Sets: kleinstes Level der Karten (0, solange eine fehlt). */
export function setTier(st: SetDef, cards: Record<string, number>): number {
  return Math.min(...st.cards.map(id => cards[id] || 0));
}

/** Wie viele Karten des Sets man schon hat. */
export function setOwned(st: SetDef, cards: Record<string, number>): number {
  return st.cards.filter(id => (cards[id] || 0) > 0).length;
}

/** Runde 7: Set ganz in Shiny (Karten-Fusion) = Set-Bonus +20 % (Zahl auch in data/fusion.ts). */
export const SET_SHINY_MULT = 1.2;

/** Summe aller Set-Boni (für stats.ts). `fused` = Fusionen je Karte (Shiny-Sets wirken stärker). */
export function setBonuses(cards: Record<string, number>, fused?: Record<string, number>, ersterLauf = false): Record<SetBonus, number> {
  const out: Record<SetBonus, number> = { dmg: 0, speed: 0, ore: 0, bins: 0, drop: 0, luck: 0, shard: 0, value: 0, kraft: 0 };
  for (const st of SETS) {
    const t = setTier(st, cards);
    if (!t || (SLIM && ersterLauf && st.id !== 'helden')) continue;
    const m = fused && st.cards.every(id => (fused[id] || 0) > 0) ? SET_SHINY_MULT : 1;
    for (const [k, v] of Object.entries(st.bonus) as [SetBonus, number][]) out[k] += v * t * m;
  }
  return out;
}

export function setCards(st: SetDef): CardDef[] {
  return st.cards.map(id => CARD_BY_ID[id]).filter(Boolean);
}
