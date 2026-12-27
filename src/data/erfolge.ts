// Erfolge der schlanken Fassung (Wunsch der Person, 27.12.): eine kleine Liste, passend zu dem, was es dort gibt, ohne Gems
// und ohne jede Wirkung aufs Spiel. Die 238 Erfolge des großen Spiels stehen in data/achievements.ts.
// Regeln: alles ist jederzeit nachholbar (nichts verpassbar), jede Prüfung liest nur den Spielstand.
// `id` ist zugleich der Name für Steam: nie umbenennen, nur neue anhängen. Freigeschaltet steht in s.ach (id -> Zeitpunkt).
import type { GameState } from '../state';
import { CARDS } from './cards';
import { deckenDurch, fixMischungen, fixTraeume, fixUr, passende, slimCard, TRAEUME, UR_GESCHENKE, WECKEN } from './schlank';
import { SETS, setOwned } from './sets';

export interface Erfolg {
  id: string;
  name: string;
  text: string;
  /** Bild [Sheet, Animation] */
  bild: [string, string];
  ziel: number;
  /** jetziger Wert (Fortschritt), `kruemel` = Krümel im Schwarm gerade */
  wert: (s: GameState, kruemel: number) => number;
}
export interface ErfolgGruppe { name: string; farbe: string; liste: Erfolg[] }

const e = (id: string, name: string, text: string, bild: [string, string], ziel: number, wert: Erfolg['wert']): Erfolg => ({ id, name, text, bild, ziel, wert });
const viele = (o: Record<string, number> | undefined) => Object.values(o || {}).filter(v => v > 0).length;
/** Durchbrochene Steindecken: nach dem ersten Kernbruch waren es sicher alle sieben. */
const decken = (s: GameState) => (s.kern.count > 0 ? 7 : deckenDurch(s.run.maxDepth));
/** Alle Karten, die es hier in Packs gibt (Helden zählen extra). */
export const KARTEN_ALLE = CARDS.filter(c => slimCard(c.id) && c.kind !== 'Held').map(c => c.id);

export const ERFOLG_GRUPPEN: ErfolgGruppe[] = [
  { name: 'Hinab zum Ur-Krümel', farbe: '#b89aff', liste: [
    e('DECKE_1', 'Klopf, klopf', 'Durchbrecht die erste Steindecke', ['werkzeug', 'hammer'], 1, decken),
    e('DECKE_4', 'Halb so wild', 'Durchbrecht vier Steindecken', ['werkzeug', 'fass'], 4, decken),
    e('DECKE_7', 'Nur noch die Schale', 'Durchbrecht alle sieben Steindecken', ['werkzeug', 'donner'], 7, decken),
    e('KERN_1', 'Guten Morgen!', 'Weckt den Ur-Krümel zum ersten Mal', ['urkruemel', 'blinzel'], 1, s => s.kern.count),
    e('KERN_4', 'Jetzt gibt es Kuchen', `Weckt ihn ${WECKEN}-mal, dann bleibt er wach`, ['urkruemel', 'wach'], WECKEN, s => s.kern.count),
    e('TIEFE_200', 'Unter dem Keller', 'Grabt 200 m tief', ['expedition', 'lift_cabin'], 200, s => s.totals.maxDepth),
  ] },
  { name: 'Werkbank', farbe: '#e8b06a', liste: [
    e('RISS_1', 'Goldrichtig', 'Klopft auf einen goldenen Riss', ['werkzeug', 'traum_klopf'], 1, s => s.totals.risse || 0),
    e('RISS_50', 'Klopfzeichen', 'Klopft auf 50 goldene Risse', ['werkzeug', 'ur_muerb'], 50, s => s.totals.risse || 0),
    e('BANK_4', 'Alle Hände voll', 'Spannt vier Werkzeuge gleichzeitig ein', ['werkzeug', 'ur_platz'], 4, s => s.run.bank?.eq.length || 0),
    e('BANK_PASST', 'Wie angegossen', 'Spannt drei Werkzeuge ein, die zur Schwäche der nächsten Decke passen', ['werkzeug', 'gabel'], 3, s => (s.run.bank ? passende(s.run.bank, deckenDurch(s.run.maxDepth)) : 0)),
    e('STUFE_15', 'Meisterstück', 'Bringt ein Werkzeug auf Stufe 15', ['werkzeug', 'kessel'], 15, s => Math.max(0, ...Object.values(s.run.bank?.lv || {}))),
  ] },
  { name: 'Träume und Pausen', farbe: '#7ec8f0', liste: [
    e('PAUSE_1', 'Gut geschlafen', 'Kommt nach einer Pause zurück und findet weicheres Gestein', ['werkzeug', 'traum_winter'], 1, s => s.totals.pausen || 0),
    e('TRAUM_1', 'Süße Träume', 'Erfüllt dem Ur-Krümel einen Traum', ['werkzeug', 'traum_teig'], 1, s => fixTraeume(s.kern.traum).length),
    e('TRAUM_ALLE', 'Ausgeträumt', `Erfüllt alle ${TRAEUME.length} Träume`, ['werkzeug', 'traum_lied'], TRAEUME.length, s => fixTraeume(s.kern.traum).length),
    e('MISCHUNG_5', 'Traumtänzer', 'Erfüllt fünf verschiedene Traum-Mischungen', ['werkzeug', 'traum_riese'], 5, s => fixMischungen(s.kern.misch).length),
    e('GESCHENKE', 'Alles ausgepackt', `Bekommt alle ${UR_GESCHENKE.length} Geschenke des Ur-Krümels`, ['werkzeug', 'ur_erbe'], UR_GESCHENKE.length, s => fixUr(s.kern.ur).length),
  ] },
  { name: 'Krümel und Karten', farbe: '#ffd166', liste: [
    e('KRUEMEL_25', 'Gewusel', 'Habt 25 Krümel gleichzeitig im Schwarm', ['krumel', 'cheer'], 25, (_, k) => k),
    e('KRUEMEL_100', 'Viele kleine Füße', 'Habt 100 Krümel gleichzeitig im Schwarm', ['werkzeug', 'traum_gewusel'], 100, (_, k) => k),
    e('PACKS_10', 'Ratsch!', 'Öffnet 10 Booster-Packs', ['ui_icons', 'pack'], 10, s => s.packsOpened),
    e('SET_1', 'Gut sortiert', 'Sammelt alle Karten einer Reihe', ['ui_icons', 'set'], 1, s => SETS.filter(t => t.id !== 'helden' && setOwned(t, s.cards) === t.cards.length).length),
    e('KARTEN_ALLE', 'Keine Lücke mehr', `Findet alle ${KARTEN_ALLE.length} Karten`, ['ui_icons', 'card'], KARTEN_ALLE.length, s => KARTEN_ALLE.filter(id => (s.cards[id] || 0) > 0).length),
  ] },
  { name: 'Nagelbrett und Glück', farbe: '#ff9ac8', liste: [
    e('KUGELN_1000', 'Kugelrund', 'Lasst 1.000 Kugeln durchs Nagelbrett rollen', ['ui_icons', 'ball'], 1000, s => s.totals.balls),
    e('KUGELN_50000', 'Es rollt und rollt', 'Lasst 50.000 Kugeln durchs Nagelbrett rollen', ['ui_icons', 'plinko'], 50000, s => s.totals.balls),
    e('AUTOMAT_50', 'Noch eine Runde', 'Dreht 50-mal am Glücksautomaten', ['slot_machine', 'win'], 50, s => s.gamble.spins),
  ] },
  { name: 'Dorf, Tiere und Monster', farbe: '#8ad67a', liste: [
    e('HAUS_5', 'Nachbarschaft', 'Habt fünf Häuser im Dorf', ['ui_icons', 'house'], 5, s => s.upgrades.house || 0),
    e('FEST_10', 'Immer was los', 'Feiert 10 Dorffeste', ['ui_icons', 'village'], 10, s => s.totals.fests || 0),
    e('BOSS_1', 'Großes Ding', 'Besiegt einen Boss', ['boss_schleim', 'idle'], 1, s => s.monster.bosses),
    e('MONSTER_100', 'Ruhe im Stollen', 'Vertreibt 100 Monster', ['ui_icons', 'sword'], 100, s => s.monster.kills),
    e('BRUECKE_10', 'Auf die andere Seite', 'Baut 10 Brücken über die Schluchten', ['build', 'bridge'], 10, s => s.exp.bridges),
    e('TIERE_5', 'Rasselbande', 'Befreit fünf verschiedene Tierarten', ['tier_igel', 'igel_happy'], 5, s => viele(s.zoo.animals)),
  ] },
];
export const ERFOLGE: Erfolg[] = ERFOLG_GRUPPEN.flatMap(g => g.liste);

export const erfolgWert = (a: Erfolg, s: GameState, kruemel: number): number => Math.max(0, Math.min(a.ziel, a.wert(s, kruemel) || 0));
export const erfolgeDa = (s: GameState): number => ERFOLGE.filter(a => s.ach[a.id]).length;

/** Prüft alles, trägt Neues ein und gibt es zurück. */
export function erfolgePruefen(s: GameState, kruemel: number, jetzt = Date.now()): Erfolg[] {
  const neu = ERFOLGE.filter(a => !s.ach[a.id] && a.wert(s, kruemel) >= a.ziel);
  for (const a of neu) s.ach[a.id] = jetzt;
  return neu;
}
