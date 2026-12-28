// Start-Tutorial und Erklär-Tipps (Wunsch der Person 2026-12-15: "Neue Dinge werden nicht erklärt").
// - Beim allerersten Start: ein paar kurze Schritte mit Pfeil (Krümel holen, markieren, Kugeln einwerfen, Ziel).
// - Danach: bei jeder Freischaltung und jeder neuen Hürde (gesperrte Blöcke, Kernbruch ...) EIN kurzer Tipp
//   mit Pfeil auf das Neue. Gesehene Tipps merkt sich der Spielstand (s.tips), sie lassen sich im
//   Nachschlagen-Bereich (Knopf „?“) jederzeit wieder zeigen. Abschaltbar in den Einstellungen.
// Rein (ohne DOM), damit es testbar ist. Anzeige: ui/tutorial.ts.
import { bankOffen, SLIM, ZIEL_SATZ } from './schlank';
import type { GameState } from '../state';
import { canKernbruch } from './progress';
import { kernsHere } from './weltfx';
import { WELT_NEED } from './welt';
import { isUnlocked, UNLOCKS } from './unlocks';
import { isVisible, UPGRADES } from './upgrades';
import { BUILD_HELP, buildHelpText } from './buildhelp';

/**
 * Wohin der Pfeil zeigt. Der erste sichtbare Kandidat gewinnt. Vor allen Kandidaten wird
 * `[data-tip="<tip-id>"]` gesucht: so kann jedes Menü (auch künftige Gebäude-Menüs) selbst sagen,
 * wo ein Tipp hinzeigen soll, ohne diese Datei anzufassen.
 * - CSS-Selektor, z. B. '#btn-packs'
 * - 'up:<upgrade-id>'  -> die Upgrade-Zeile in der Leiste
 * - 'tab:<reiter-id>'  -> der Reiter in der Upgrade-Leiste
 * - 'world:field' | 'world:board' | 'world:village' -> Bereich der Spielwelt
 */
export type TipTarget = string;
export type TipKind = 'start' | 'neu' | 'huerde';

export interface TipDef {
  id: string;
  kind: TipKind;
  title: string;
  /** kurz! (Wunsch der Person) */
  text: string;
  /** Wo findet man es? Für das Nachschlagen. */
  where: string;
  targets: TipTarget[];
  /** Tipp ist dran, sobald das gilt (Start-Schritte: der Reihe nach). */
  when: (s: GameState) => boolean;
  /** Start-Schritt ist erledigt, sobald das gilt (sonst mit „Weiter“). */
  done?: (s: GameState) => boolean;
  /**
   * Runde 17 „Ranführen“: kleine erste Aufgabe zum Neuen (z. B. „Öffne dein erstes Pack“). Steht in der Blase;
   * wird sie erledigt (auch später), kommt eine kleine Feier. Nur Optik, keine Belohnung.
   */
  task?: { text: string; done: (s: GameState) => boolean };
  /** Runde 17: Kamera fährt beim Zeigen einmal von selbst hin (sonst nur mit „Hinsehen“). */
  cam?: 'field' | 'board' | 'village';
  /**
   * Erster Eindruck (Wunsch der Person): wichtiger erster Moment. Ist er gerade passiert, läuft das Spiel kurz in
   * Zeitlupe und die Kamera fährt an die Stelle, bis der Tipp weg ist (spätestens nach ein paar Sekunden).
   */
  slow?: boolean;
}

const lv = (s: GameState, id: string) => s.upgrades?.[id] || 0;
const seen = (s: GameState, k: string) => !!s.seenBlocks?.[k];
const un = (id: string) => (s: GameState) => isUnlocked(s, id);
/** Schon etwas aus dieser Upgrade-Gruppe gekauft? */
const boughtIn = (group: string) => (s: GameState) => UPGRADES.some(u => u.group === group && (s.upgrades?.[u.id] || 0) > 0);
const anyOf = (r: Record<string, number> | undefined) => !!r && Object.values(r).some(v => v > 0);

/** Start-Tutorial: nur bei einem neuen Spiel, der Reihe nach. */
export const START_TIPS: TipDef[] = [
  { id: 'start_kruemel', kind: 'start', title: 'Willkommen!', text: 'Hol dir deinen ersten Krümel. Er gräbt ganz von allein.',
    where: 'Upgrade-Leiste: Mine, Reiter Arbeiter (oder Klick auf die Statue)', targets: ['up:more', 'tab:krumel'], when: () => true, done: s => lv(s, 'more') >= 1 },
  { id: 'start_feld', kind: 'start', title: 'Das Feld', text: 'Jeder Block wird zu einer Kugel. Klick ins Feld: dort graben alle zuerst und schneller.',
    where: 'Mitte: das Block-Feld', targets: ['world:field'], when: () => true, done: s => (s.totals.clicks || 0) >= 1 },
  { id: 'start_drop', kind: 'start', title: 'Kugeln', text: 'Kugeln sammeln sich hier. Wirf sie ins Nagelbrett, sie werden zu Erz.',
    // Erster Eindruck: erst zeigen, wenn wirklich Kugeln da sind (sonst „0 Kugeln einwerfen“ und der Klick tut nichts)
    where: 'Knopf „Kugeln einwerfen“', targets: ['#drop'], when: s => (s.store?.n || 0) > 0 || (s.totals.drops || 0) > 0 || (s.totals.balls || 0) >= 200,
    // Runde 14: nur selbst eingeworfene zählen (die Kugel-Quelle ließ den Schritt sonst still verschwinden). Alte Stände: nach 200 Kugeln gilt er als bekannt.
    done: s => (s.totals.drops || 0) >= 1 || (s.totals.balls || 0) >= 200 },
  { id: 'start_ziel', kind: 'start', title: 'Dein Ziel', text: SLIM ? ZIEL_SATZ : 'Hier steht immer der nächste Schritt. Sonst läuft alles von selbst.',
    where: 'Ziel-Leiste oben', targets: ['#goal'], when: () => true },
];

/** Tipp zu einer Freischaltung (id = Freischalt-id, damit Menüs data-tip="<id>" setzen können). */
const neu = (id: string, text: string, where: string, targets: TipTarget[], extra: Partial<Pick<TipDef, 'task' | 'cam' | 'when'>> = {}): TipDef => {
  const u = UNLOCKS.find(x => x.id === id);
  return { id, kind: 'neu', title: 'Neu: ' + (u?.name ?? id), text, where, targets, ...extra, when: extra.when ?? un(id) };
};
const task = (text: string, done: (s: GameState) => boolean) => ({ task: { text, done } });

export const UNLOCK_TIPS: TipDef[] = [
  neu('brett', 'Längeres Brett und bessere Fächer = mehr Erz pro Kugel.', 'Upgrade-Leiste: Plinko', ['tab:board', 'world:board'], { ...task('Kauf ein Upgrade fürs Nagelbrett', boughtIn('Nagelbrett')), cam: 'board' }),
  neu('feld', 'Mehr Erzadern und reichere Blöcke.', 'Upgrade-Leiste: Mine, Reiter Feld', ['tab:feld'], { ...task('Kauf ein Feld-Upgrade', boughtIn('Feld')), when: s => un('feld')(s) && UPGRADES.some(u => u.group === 'Feld' && isVisible(s, u)) }),
  neu('dorf', 'Häuser bringen Betten: Platz für mehr Krümel. Ausgeschlafene arbeiten länger.', 'Upgrade-Leiste: Dorf', ['tab:village', 'tab:bldg', 'world:village'], { ...task('Bau dein erstes Haus', s => lv(s, 'house') >= 1), cam: 'village' }),
  { id: 'orte', kind: 'neu', title: 'Gebäude anklicken', text: 'Klick auf ein Gebäude oder die Statue: dort sind seine Upgrades.',
    where: 'Im Dorf, oder Upgrade-Leiste: Dorf, Reiter Gebäude', targets: ['world:village', 'tab:bldg'], when: un('dorf') },
  neu('bauen', 'Holz aus Höhlen-Bäumen: Krümel bauen Leitern und Brücken.', 'Upgrade-Leiste: Mine, Reiter Bauen', ['tab:bau'], task('Kauf ein Bau-Upgrade', boughtIn('Bauen'))),
  neu('packs', 'Packs bringen Karten. Klick zum Öffnen!', 'Knopf „Packs“ oben', ['#btn-packs'], task('Öffne dein erstes Pack', s => (s.packsOpened || 0) >= 1)),
  neu('monster', 'Monster stören die Krümel. Jäger-Krümel aus Packs halten sie in Schach.', SLIM ? 'Upgrade-Leiste: Mine, Reiter Feld' : 'Upgrade-Leiste: Mine, Reiter Kampf', [SLIM ? 'tab:feld' : 'tab:kampf', 'world:field'], { ...task('Besiege ein Monster', s => (s.monster?.kills || 0) >= 1), cam: 'field' }),
  neu('schaetze', 'Fundstücke aus tiefen Blöcken. Jedes gibt einen Dauer-Bonus.', 'Knopf „Schätze“ oben', ['#btn-treasure'], task('Finde dein erstes Fundstück', s => anyOf(s.relics))),
  neu('powerups', 'Leuchtende Powerups im Feld: anklicken oder die Krümel holen sie.', 'Im Feld, Upgrades unter Feld', ['world:field', 'tab:feld'], { cam: 'field' }),
  neu('shiny', 'Selten glitzert ein Shiny-Krümel. Er ist viel stärker.', 'Im Feld', ['world:field']),
  neu('album', 'Zonen-Erz gibt Sticker. Volle Seite = Bonus.', 'Knopf „Album“', ['#btn-album']),
  neu('fusion', 'Doppelte Karten verschmelzen von selbst zu Shiny-Karten.', 'Packs, dann „Karten“', ['#btn-packs'], task('Mach deine erste Shiny-Karte', s => anyOf(s.fused))),
  neu('erfolge', 'Erfolge bringen Gems für Skins und Farben.', 'Knopf „Erfolge“', ['#btn-ach']),
  neu('vitrine', 'Deine Pokale stehen jetzt in der Vitrine.', 'Knopf „Erfolge“', ['#btn-ach']),
  neu('gamble', 'Jackpot-Fach, Walzen und Kugel-Fieber im Nagelbrett.', 'Upgrade-Leiste: Plinko', ['tab:board', 'world:board'], { ...task('Kauf ein Glücksspiel-Upgrade', boughtIn('Glücksspiel')), cam: 'board' }),
  SLIM ? neu('expedition', 'Hinter den Schluchten liegt mehr Erz. Kauf Seitenstollen, dann bauen die Krümel Brücken hinüber.', 'Upgrade-Leiste: Mine, Reiter Feld', ['tab:feld'], task('Kauf Seitenstollen', s => lv(s, 'seitenstollen') >= 1))
  : neu('expedition', 'Schick vom Forscherhaus im Dorf Trupps auf Reisen. Hinter Schluchten liegen Seitenstollen.', 'Knopf ⌖ bei den Zoom-Knöpfen, Upgrade-Leiste: Mine, Reiter Welt', ['#expmap', 'tab:welt'], task('Kauf ein Expeditions-Upgrade', boughtIn('Expedition'))),
  neu('portal', 'Portale im Feld: Krümel springen hindurch statt weit zu laufen.', 'Upgrade-Leiste: Mine, Reiter Welt', ['up:portal', 'tab:welt'], task('Bau das erste Portal', s => lv(s, 'portal') >= 1)),
  neu('rubbel', 'Rubbellose freirubbeln: 3 gleiche Bilder gewinnen.', 'Knopf „Lose“ oben', ['#btn-rubbel'], task('Rubbel dein erstes Los frei', s => (s.gamble?.scratched || 0) >= 1)),
  neu('offline', 'Krümel arbeiten auch, wenn du weg bist. Hier wird es mehr.', 'Upgrade-Leiste: Dorf, Reiter Häuser', ['tab:homes', 'tab:bldg'], task('Kauf ein Nachtschicht-Upgrade', boughtIn('Offline'))),
  neu('ultra', 'Ultra-Punkte aus tiefen Blöcken: starke Dauer-Upgrades.', 'Knopf „Ultra“ oben', ['#btn-ultra'], task('Kauf ein Ultra-Upgrade', s => anyOf(s.ultraUps))),
  neu('lager', 'Bau das Basislager aus, vor allem mit Stein. Wer dort schläft, wird warm und satt.', 'Klick aufs Lager im Schacht, oder Mine, Reiter Welt', ['tab:welt', 'world:field']),
  neu('sterne', 'Wähle ein Sternenbild. Ist es voll, leuchtet es nachts und macht dich stärker.', 'Knopf ✦ bei den Zoom-Knöpfen, oder nach oben schieben', ['#skybtn']),
  neu('daily', 'Bewohner hängen Bitten ans Dorfbrett. Fünf erfüllt: eine Kiste zum Aussuchen!', 'Knopf „Dorfbrett“', ['#btn-daily'], task('Erfüll eine Bitte', s => (s.daily?.doneTotal || 0) >= 1)),
  neu('chal', 'Jeder neue Lauf bekommt ein Thema. Schwere Themen bringen Splitter und Gems.', 'Knopf „Bonus“', ['#btn-boon']),
  neu('doppelt', 'Gewinn verdoppeln oder alles verlieren. Nichts tun = behalten.', 'Erscheint nach Gewinnen', []),
  // Runde 17: Ankündigungen für Dinge, die vorher still kamen
  neu('tiefkruemel', 'Neue Krümel-Arten mit eigenen Kräften. Sie kommen aus Packs, tiefer gibt es mehr.', 'Knopf „Packs“, dann „Karten“', ['#btn-packs']),
  neu('gluecksrad', 'Bau das Glücksrad im Dorf. Es lädt sich auf, ein Dreh bringt Erz, Kugeln oder Packs.', 'Im Dorf, Reiter Gebäude', ['tab:bldg', 'world:village'], { ...task('Bau das Glücksrad', s => lv(s, 'gluecksrad') >= 1), cam: 'village' }),
  neu('steinbruch', 'Bau den Steinbruch im Dorf. Er macht von selbst Stein, auch wenn du weg bist.', 'Im Dorf, Reiter Gebäude', ['tab:bldg', 'world:village'], { ...task('Bau den Steinbruch', s => lv(s, 'steinbruch') >= 1), cam: 'village' }),
  neu('saegewerk', 'Das Sägewerk macht von selbst Holz für Brücken, Leitern und Gebäude.', 'Im Dorf, Reiter Gebäude', ['tab:bldg', 'world:village'], { ...task('Bau das Sägewerk', s => lv(s, 'saegewerk') >= 1), cam: 'village' }),
  neu('wunsch', 'Bau den Wunschbrunnen, klick ihn an und wünsch dir etwas.', 'Im Dorf, Reiter Gebäude', ['tab:bldg', 'world:village'], { ...task('Bau den Wunschbrunnen', s => lv(s, 'wishwell') >= 1), cam: 'village' }),
  neu('tiergarten', 'Käfige im Feld: Krümel befreien Tiere. Jedes Tier gibt dir für immer einen Bonus.', 'Im Feld, danach im Dorf', ['world:field', 'world:village'], { ...task('Befrei dein erstes Tier', s => (s.zoo?.freed || 0) >= 1), cam: 'field' }),
  neu('kernblick', 'Ganz unten wartet der Kern. Brich ihn auf: alles startet neu, aber stärker.', 'Knopf „Kern“ oben', ['#btn-kern']),
  neu('geode', 'Grabt die Knolle frei, dann bricht sie auf. Das Herz glimmt doppelt!', 'Im Feld, der bunte Schein im Fels', ['#geodebox', 'world:field'], task('Nimm selbst einen Kristall', s => (s.run.geode?.own || 0) > 0)),
  neu('klang', 'Stell Klangsteine ins Feld. Beim Herzschlag bricht alles, was zwischen ihnen liegt.', 'Knopf neben den Kugeln', ['#klangbox'], task('Stell selbst zwei Klangsteine auf', s => (s.run.klang?.own || 0) > 0)),
  neu('ruhm', 'Besondere Krümel bekommen einen Platz in der Halle.', 'Im Dorf', ['world:village']),
  neu('grabwurm', 'Klick auf den Knopf, dann ins Feld: Er gräbt dorthin. Mit Futter wird er groß.', 'Knopf neben den Kugeln', ['#wurmbox'], task('Schick den Wurm einmal los', s => (s.run.wurm?.digs || 0) > 0)),
  neu('stollenkarte', 'Such dir aus, durch welche Gegend es nach unten geht.', 'Knopf „Karte“', ['#btn-karte'], task('Wähle deinen Weg', s => (s.run.karte?.pick || []).some(p => p >= 0))),
  neu('meister', 'Lange Ziele über viele Läufe. Jedes Siegel bringt Splitter.', 'Knopf „Kern“', ['#btn-kern']),
  neu('tiefkern', 'Unter dem Nagelbrett liegt jetzt ein zweites, geschenkt. Im Kern-Baum gibt es neue Äste.', 'Unter dem Nagelbrett', ['world:board', '#btn-kern'], { cam: 'board' }),
  neu('denkmal', 'Denkmäler wachsen mit langen Zielen. Jede Stufe bringt Splitter.', 'Im Dorf, oder Knopf „Kern“', ['world:village', '#btn-kern']),
  neu('kreuz', 'Unter dem roten Kreuz steckt eine Kiste. Dein Klick holt dreimal so viel heraus.', 'Im Feld, am roten Kreuz', ['world:field']),
  neu('knackkugel', 'Klick auf die Steinkugel, wenn sie fällt. Jeder Riss bringt mehr Gold.', 'Am Nagelbrett', ['world:board'], { cam: 'board' }),
  neu('echo', 'Feuere die Echo-Krümel mit einem Klick an, dann graben sie dreimal so stark.', 'Im Feld', ['world:field']),
];

/** Neue Hürden: etwas hält auf, der Tipp sagt in einem Satz, was hilft. */
export const HURDLE_TIPS: TipDef[] = [
  { id: 'h_zaeh', kind: 'huerde', slow: true, title: 'Zäher Brocken', text: 'Braucht lange. Die Krümel bleiben dran, warte einfach.',
    where: 'Im Feld', targets: ['world:field'], when: s => seen(s, 'zaeh') },
  { id: 'h_eisen', kind: 'huerde', slow: true, title: 'Eisenfels', text: 'Gesperrt! Erst mit „Stahlspitzen“ knacken die Krümel ihn.',
    where: 'Mine, Reiter Feld, oder in der Schmiede', targets: ['up:tool_eisen', 'tab:feld', 'tab:bldg'], when: s => seen(s, 'eisen') },
  { id: 'h_panzer', kind: 'huerde', slow: true, title: 'Kristallpanzer', text: 'Gesperrt! Braucht den „Diamantbohrer“.',
    where: 'Mine, Reiter Feld, oder in der Schmiede', targets: ['up:tool_panzer', 'tab:feld', 'tab:bldg'], when: s => seen(s, 'panzer') },
  { id: 'h_glut', kind: 'huerde', slow: true, title: 'Glutkern', text: 'Gesperrt! Braucht ein Werkzeug (Mine, Reiter Feld).',
    where: 'Mine, Reiter Feld, oder in der Schmiede', targets: ['up:tool_glut', 'tab:feld', 'tab:bldg'], when: s => seen(s, 'glut') },
  { id: 'h_tresor', kind: 'huerde', slow: true, title: 'Tresor', text: 'Braucht einen Schlüssel. Den gibt der Glücksautomat.',
    where: 'Upgrade-Leiste: Plinko, Glücksspiel', targets: ['tab:board', 'world:board'], when: s => seen(s, 'tresor') },
  { id: 'h_ultra', kind: 'huerde', slow: true, title: 'Dein erster Ultra-Punkt!', text: 'Selten und wertvoll! Gib sie im Ultra-Laden aus: starke Upgrades, die dauerhaft wirken.',
    where: 'Knopf „Ultra“ oben', targets: ['#btn-ultra'], when: s => s.ultra > 0 || anyOf(s.ultraUps), ...task('Kauf ein Ultra-Upgrade', s => anyOf(s.ultraUps)) },
  { id: 'h_kern', kind: 'huerde', title: 'Kernbruch!', text: 'Du kannst neu starten: stärker und mit Kernsplittern. Karten und Funde bleiben.',
    where: 'Knopf „Kern“ oben', targets: ['#btn-kern'], when: s => (s.kern?.count || 0) > 0 || canKernbruch(s) },
  // Runde 43 (Wunsch der Person, Vorbild „It's Fine“): Wände klar erklären, wie sie brechen
  { id: 'h_wand', kind: 'huerde', title: 'Eine Wand', text: SLIM ? 'Es geht nicht tiefer. Eure Werkbank hämmert das Gestein mürbe: je mehr Werkzeuge zur Schwäche passen, desto schneller.' : 'Es geht nicht tiefer. Der Wand-Brecher lädt sich auf, der Kasten zeigt, wann er hilft.',
    where: 'Kasten „Warum geht\'s nicht weiter?“ unter dem Ziel', targets: ['#stuckhint', 'world:field'], when: s => (s.totals.walls || 0) >= 1 },
  { id: 'h_brecher', kind: 'huerde', title: 'Wand-Brecher!', text: 'Krümel ein paar Minuten ×2 stark. Hält die Wand, wird er stärker: ×3, ×5, ×8.',
    where: 'Im Feld', targets: ['world:field'], when: s => (s.totals.breaks || 0) >= 1 },
  { id: 'h_kernwand', kind: 'huerde', title: 'Jetzt lohnt sich ein Kernbruch', text: 'Der Kern ist offen. Ein Kernbruch macht dich jetzt schneller. Der Kasten sagt, wie viel.',
    where: 'Knopf „Kern“ oben', targets: ['#btn-kern', '#stuckhint'], when: s => (s.totals.kernWalls || 0) >= 1 },
  { id: 'h_welt', kind: 'huerde', title: 'Weltenbruch möglich', text: 'Die große Stufe: auch der Kern fängt neu an. Dafür gibt es Urkristalle für Dauer-Boni.',
    where: 'Knopf „Kern“, Reiter Weltenbruch', targets: ['#btn-kern'], when: s => kernsHere(s) >= WELT_NEED || (s.welt?.n || 0) > 0 },
  { id: 'h_auto', kind: 'huerde', title: 'Automatik', text: 'Automatiken kaufen und arbeiten für dich. Schalter 0/1 = an/aus.',
    where: 'Upgrade-Leiste: Mine, Reiter Auto', targets: ['tab:auto'], when: s => (s.kern?.count || 0) > 0 },
];

/**
 * Runde 30 (Wunsch der Person): beim ersten Bau eines wichtigen Gebäudes sagen, was es bringt und wo man es nutzt;
 * beim ersten Tier sagen, dass Tiere etwas bringen. Pfeil zeigt aufs Gebäude (world:prop:<id>).
 */
export const BUILD_TIPS: TipDef[] = [
  ...Object.entries(BUILD_HELP).filter(([, h]) => h.tip).map(([id]): TipDef => ({
    id: 'bau_' + id, kind: 'neu', title: `Gebaut: ${UPGRADES.find(u => u.id === id)?.name ?? id}`, text: buildHelpText(id),
    where: 'Im Dorf: Klick aufs Gebäude', targets: ['world:prop:' + id, 'tab:bldg'], when: s => lv(s, id) >= 1,
  })),
  { id: 'tierbonus', kind: 'neu', title: 'Tiere helfen dir', text: 'Jedes Tier gibt dir für immer einen Bonus. Mehr Tiere einer Art = mehr Bonus.',
    where: 'Im Dorf: Tiergarten anklicken', targets: ['world:prop:tiergarten', 'world:village'], when: s => (s.zoo?.freed || 0) >= 1 },
];
/** Merker im Spielstand: ab dieser Fassung gibt es Bau-Tipps (ältere Stände: schon Gebautes gilt als gesehen). */
export const BUILD_TIPS_VER = 1;

/**
 * Runde 33 (Wunsch der Person: „auch über die Zeit ranführen“): Dinge aus Mid/Late, die vorher still kamen.
 * Alte Spielstände: was schon gilt, zählt als gesehen (Merker s.tips.mid_v).
 */
export const MID_TIPS: TipDef[] = [
  ...(SLIM ? [{ id: 'm_werkbank', kind: 'neu', title: 'Die Werkbank', text: 'Unter euch liegt eine Steindecke. Spann das passende Werkzeug ein: Jede Decke hat eine Schwäche.',
    where: 'Knopf „Werkbank“ oben', targets: ['#btn-boon'], when: (s: GameState) => bankOffen(s) } as TipDef,
    { id: 'm_klopf', kind: 'neu', title: 'Weiche Stellen', text: 'Gleich springt ein goldener Riss im Gestein auf. Klick darauf: Alles bis zur nächsten Steindecke wird weicher.',
    where: 'Mine, im Gestein', targets: ['world:field'], when: (s: GameState) => bankOffen(s) && (s.tips?.riss_bald || 0) > 0 } as TipDef] : []),
  { id: 'm_stein', kind: 'neu', title: 'Stein gefunden', text: 'Stein fällt ab und zu beim Graben. Damit baust du Gebäude im Dorf.',
    where: 'Oben rechts bei den Materialien', targets: ['#mat-stein'], when: s => (s.mats?.stein || 0) > 0 },
  { id: 'm_wunder', kind: 'neu', title: 'Ein Wunder!', text: 'Wunder sind seltene Orte im Hintergrund. Jede Art macht dich etwas schneller.',
    where: 'Knopf „Album“, dann Wunder-Galerie', targets: ['#btn-album'], when: s => Object.keys(s.wonders ?? {}).some(k => !k.startsWith('cave:')) },
  { id: 'm_boss', kind: 'neu', title: 'Boss besiegt!', text: SLIM ? 'Bosse bringen ein Pack und viel Glibber.' : 'Bosse bringen ein Pack, einen Tresor-Schlüssel und viel Glibber.',
    where: 'Im Feld, Mine, Reiter Kampf hilft', targets: ['tab:kampf', 'world:field'], when: s => (s.monster?.bosses || 0) > 0 || anyOf(s.monster?.wardens) },
  { id: 'm_stube', kind: 'neu', title: 'Ein Stuben-Krümel', text: 'Ein verirrter Krümel wohnt jetzt in der Spielstube und hilft beim Glücksspiel.',
    where: 'Beim Nagelbrett: Klick auf ihn zeigt, was er kann', targets: ['world:board'], when: s => (s.stubeKr?.length || 0) > 0 },
  { id: 'm_weltkraft', kind: 'neu', title: 'Neu: Weltenkraft', text: 'Jede Welt hat eine eigene Regel und Kraft. Ist der Kristall voll, klick ihn an.',
    where: 'Knopf neben den Kugeln', targets: ['#weltkraft'], when: s => (s.welt?.n || 0) > 0 },
  { id: 'm_runde', kind: 'neu', title: 'Neu: Dorfrunde', text: 'Im Dorf wartet einiges. Ein Klick, und ein Krümel mit Korb holt alles auf einmal ab.',
    where: 'Knopf über den Kugeln', targets: ['#rundebox'], when: s => (s.village?.rundeDa || 0) > 0 },
];
/** Merker im Spielstand für MID_TIPS (ältere Stände: was schon gilt, ist gesehen). */
export const MID_TIPS_VER = 1;

export const ALL_TIPS: TipDef[] = [...START_TIPS, ...UNLOCK_TIPS, ...HURDLE_TIPS, ...BUILD_TIPS, ...MID_TIPS];
export const TIP_BY_ID: Record<string, TipDef> = Object.fromEntries(ALL_TIPS.map(t => [t.id, t]));

/** Gesehen? (s.tips: id -> 1) */
export const tipSeen = (s: GameState, id: string) => !!s.tips?.[id];
export const startDone = (s: GameState) => !!s.tips?.start_done;

/** Welcher Tipp ist jetzt dran? Start-Schritte zuerst (der Reihe nach), dann der erste neue Tipp. */
export function nextTip(s: GameState): TipDef | null {
  if (!s.tips) return null;
  if (!startDone(s)) {
    for (const t of START_TIPS) {
      if (tipSeen(s, t.id)) continue;
      if (t.done?.(s)) { s.tips[t.id] = 1; continue; } // schon erledigt (z. B. vorher selbst geklickt)
      return t.when(s) ? t : null; // Schritt noch nicht dran (z. B. noch keine Kugeln): warten
    }
    s.tips.start_done = 1;
  }
  for (const t of [...UNLOCK_TIPS, ...HURDLE_TIPS, ...BUILD_TIPS, ...MID_TIPS]) if (!tipSeen(s, t.id) && t.when(s)) return t;
  return null;
}

/**
 * Runde 17: erste Aufgaben. Eine Aufgabe zählt nur, wenn ihr Tipp in diesem Spielstand gezeigt wurde
 * (s.tips['a_<id>'] = offen); erledigt = s.tips['a_<id>'] = 2. So kommt bei alten Spielständen keine Feier-Flut.
 */
export function openTasks(s: GameState): TipDef[] {
  return ALL_TIPS.filter(t => t.task && s.tips?.['a_' + t.id] === 1);
}
/** Aufgabe als offen merken (beim Zeigen des Tipps). Schon erledigt? Dann gleich als fertig, ohne Feier. */
export function startTask(s: GameState, t: TipDef) {
  if (!t.task || !s.tips || s.tips['a_' + t.id]) return;
  s.tips['a_' + t.id] = t.task.done(s) ? 2 : 1;
}
/** Gibt die gerade erledigten ersten Aufgaben zurück (und merkt sie). */
export function claimTasks(s: GameState): TipDef[] {
  const out: TipDef[] = [];
  for (const t of openTasks(s)) if (t.task!.done(s)) { s.tips!['a_' + t.id] = 2; out.push(t); }
  return out;
}

/** Tipps, die man im Nachschlagen sehen darf (schon freigeschaltet bzw. schon gesehen). */
export function lexiconTips(s: GameState): TipDef[] {
  return ALL_TIPS.filter(t => tipSeen(s, t.id) || t.kind === 'start' || t.when(s));
}

/**
 * Laden: alter Spielstand ohne s.tips = kein Start-Tutorial und alles, was schon gilt, als gesehen
 * (sonst käme eine Tipp-Flut). Danach nur noch Tipps für Neues.
 */
export function readTips(data: unknown, s: GameState): Record<string, number> {
  const out: Record<string, number> = {};
  if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) if (Number(v) > 0) out[k] = k.startsWith('a_') && Number(v) >= 2 ? 2 : 1;
    if (!out.bau_v) { // Runde 30: was schon steht, kennt man (keine Tipp-Flut)
      for (const t of BUILD_TIPS) { try { if (t.when(s)) out[t.id] = 1; } catch { /* unfertiger Spielstand */ } }
      out.bau_v = BUILD_TIPS_VER;
    }
    if (!out.mid_v) { // Runde 33: genauso für die Mid/Late-Tipps
      for (const t of MID_TIPS) { try { if (t.when(s)) out[t.id] = 1; } catch { /* unfertiger Spielstand */ } }
      out.mid_v = MID_TIPS_VER;
    }
    return out;
  }
  out.start_done = 1;
  for (const t of START_TIPS) out[t.id] = 1;
  for (const t of [...UNLOCK_TIPS, ...HURDLE_TIPS, ...BUILD_TIPS, ...MID_TIPS]) { try { if (t.when(s)) out[t.id] = 1; } catch { /* unfertiger Spielstand */ } }
  out.bau_v = BUILD_TIPS_VER;
  out.mid_v = MID_TIPS_VER;
  return out;
}
