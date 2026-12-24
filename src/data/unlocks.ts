// Freischalten Stück für Stück und "Reset ohne Frust" (Runde 4).
// - Funktionen (Packs, Nagelbrett-Ausbau, Dorf ...) erscheinen nacheinander, nicht alle am Anfang.
//   Einmal freigeschaltet bleibt eine Funktion für immer (auch über Kernbrüche).
// - Nach jedem Kernbruch: eine neue Gratis-Automatik, Erinnerung (Rabatt auf schon einmal gekaufte Stufen)
//   und Rückenwind (am Laufstart stärker, bis ein Drittel der Rekordtiefe).
import type { GameState } from '../state';
import { chalLocksGroup, chalNoAuto } from './challenges';
import { echoShare } from './endgame'; // nicht aus progress: Kreis-Import (progress braucht PACKS_DEPTH beim Laden)
import { AUTO_SWITCH, autoTaktMult } from './autoshop';
import { cosmosOpen } from './cosmos';
import { plannedCells, PORTAL_MIN_CELLS } from './portals';
import { WURM_KERN } from './wurm';
import { klangOpen } from './klang';
import { KARTE_KERN } from './stollenkarte';
import { slimUnlock } from './schlank';
import { spaeterReif } from './spaeter';
import { SAEGEWERK_DEPTH, STEINBRUCH_DEPTH } from './werkhof';

// ---------------- Freischaltungen ----------------
export interface UnlockDef {
  id: string;
  name: string;
  /** kurzer Satz für die Meldung "Neu freigeschaltet" */
  text: string;
  when: (s: GameState) => boolean;
}

const has = (r: Record<string, number> | undefined) => !!r && Object.values(r).some(v => v > 0);
const sum = (r: Record<string, number> | undefined) => (r ? Object.values(r).reduce((a, b) => a + (b || 0), 0) : 0);
const lv = (s: GameState, id: string) => s.upgrades?.[id] || 0;
/** Schon nach dem ersten Kernbruch? Dann ist alles Frühe ohnehin freigeschaltet. */
const kern = (s: GameState) => (s.kern?.count || 0) > 0;
const depth = (s: GameState) => s.totals.maxDepth || 0;
const plv = (s: GameState) => s.xp?.lvl ?? 1;
/** Runde 6 (Wunsch der Person): Dorf und Erfolge deutlich später. */
export const DORF_LEVEL = 5;
export const DORF_KRUMEL = 8;
export const ERFOLGE_DEPTH = 52; // Runde 17: vorher 45 m (kam mit Tiefen-Krümeln, Vitrine, Album gleichzeitig)
/** Dorfbrett (früher Tagesaufgaben) ab dieser Tiefe (Mid Game, Early bleibt überschaubar). */
export const DAILY_DEPTH = 37;
/** Runde 9 (Early Game kleiner): kleines Feld = mehr, aber kürzere Ebenen. Darum hängen Packs und Bauen jetzt an der Tiefe. */
export const BRETT_BALLS = 60;
export const BAUEN_DEPTH = 18;
/** Runde 14: Bauen ein Level später, damit es nicht im selben Moment wie Packs, Monster und Schätze kommt. */
export const BAUEN_LEVEL = 4;
export const PACKS_DEPTH = 20;
/**
 * Runde 17 „Takt“ (Wunsch der Person: Mechaniken besser über Early bis Late verteilen).
 * Vorher kamen 11 Dinge in den ersten 30 Minuten und ab ~2,6 h fast 2,5 h lang nichts Neues.
 * Jetzt (Bot „klug“, Tiefe nach Zeit: 10 m ~4 min, 20 m ~11 min, 30 m ~28 min, 40 m ~53 min, 50 m ~1,6 h,
 * 60 m ~2,6 h, 70 m ~3,3 h, 100 m ~3,9 h, 140 m ~5 h) kommt grob alle 15–40 Minuten etwas Neues.
 * Bericht „Takt“ in `npm run turbo`. Zahlen der Wirtschaft bleiben gleich, nur der Zeitpunkt wandert.
 */
export const FELD_LAYERS = 2;
export const POWERUPS_DEPTH = 23;
export const SCHAETZE_DEPTH = 26;
export const ALBUM_DEPTH = 30;
export const SHINY_DEPTH = 33;
export const GAMBLE_DEPTH = 42;
export const EXPEDITION_DEPTH = 44;
export const RUBBEL_DEPTH = 66; // Runde 51: vorher 55 m (Stunde 1 bis 3 war zu voll)
/** Runde 17: reine Ankündigungen für Dinge, die es schon gab, aber still kamen (Tiefen-Krümel, Glücksrad, Tiergarten, Kern in Sicht). */
export const TIEFKRUEMEL_DEPTH = 45;
export const KERNBLICK_DEPTH = 100;
/** = ZOO_DEPTH in data/zoo.ts (kein Import wegen Kreis-Importen, Test prüft Gleichheit) */
export const ZOO_AT = 70;
/** Nachtschicht-Upgrades (Offline) erst nach so viel Spielzeit: Weggehen ist im Early weniger wert als Spielen. */
export const OFFLINE_PLAYSEC = 5400;

/**
 * Runde 5 "Ranführen": Das Spiel startet ohne Haus, ohne Krümel und ohne Bewohner, nur mit Erz für genau
 * einen Krümel. Alles andere kommt Stück für Stück in dieser Reihenfolge dazu (grob nach Spielzeit):
 * Nagelbrett-Ausbau -> Feld -> Dorf -> Bauen -> Packs (spätestens mit dem ersten Monster) -> Monster ->
 * Schätze -> Powerups -> Shinys -> Erz-Album -> Karten-Fusion -> Erfolge (-> Vitrine) -> Glücksspiel -> Expedition -> Nachtschicht -> Ultra-Punkte.
 * Runde 51: Portale, Glücksrad, Doppelt oder nichts, Wunschbrunnen, Meister-Siegel, Vitrine und Denkmäler erst in Lauf 2 bis 5 (data/spaeter.ts).
 * Wer eine Funktion schon benutzt hat (alter Spielstand), bekommt sie sofort.
 */
export const UNLOCKS: UnlockDef[] = [
  { id: 'brett', name: 'Nagelbrett-Ausbau', text: 'Mach das Nagelbrett länger und die Fächer wertvoller.',
    when: s => s.totals.balls >= BRETT_BALLS || kern(s) },
  { id: 'feld', name: 'Feld-Upgrades', text: 'Mehr Erzadern, reichere Blöcke und ein größeres Feld.',
    when: s => s.totals.layers >= FELD_LAYERS || kern(s) },
  { id: 'dorf', name: 'Dorf', text: 'Krümel werden müde. Ein Haus lässt sie länger arbeiten.',
    when: s => (plv(s) >= DORF_LEVEL && lv(s, 'more') >= DORF_KRUMEL) || lv(s, 'house') > 0 || kern(s) },
  { id: 'bauen', name: 'Holz und Bauen', text: 'Mit Holz aus den Höhlen bauen deine Krümel Leitern und Brücken.',
    when: s => (plv(s) >= BAUEN_LEVEL && (depth(s) >= BAUEN_DEPTH || (s.mats?.holz || 0) >= 15)) || kern(s) },
  { id: 'packs', name: 'Booster-Packs', text: 'Packs bringen Karten: Krümel, Nägel, Kräfte.',
    when: s => depth(s) >= PACKS_DEPTH || (s.monster?.seen || 0) > 0 || s.packsOpened > 0 || kern(s) },
  { id: 'monster', name: 'Monster', text: 'Im Untergrund wachen Monster auf. Jäger-Krümel halten sie in Schach.',
    when: s => (s.monster?.seen || 0) > 0 || kern(s) },
  { id: 'schaetze', name: 'Schätze', text: 'In tiefen Blöcken stecken jetzt Fundstücke für deine Schatzkammer.',
    when: s => depth(s) >= SCHAETZE_DEPTH || has(s.relics) || kern(s) },
  { id: 'powerups', name: 'Powerups', text: 'Powerups leuchten im Feld. Klick drauf oder lass die Krümel.',
    when: s => depth(s) >= POWERUPS_DEPTH || kern(s) },
  { id: 'shiny', name: 'Shiny-Krümel', text: 'Ganz selten kommt jetzt ein glitzernder Shiny-Krümel mit Extra-Kraft.',
    when: s => depth(s) >= SHINY_DEPTH || (s.totals.shinies || 0) > 0 || kern(s) },
  { id: 'album', name: 'Erz-Album', text: 'Zonen-Erz bringt Sticker. Volle Album-Seite = mehr Bonus.',
    when: s => (depth(s) >= ALBUM_DEPTH && sum(s.zoneOre) >= 10) || kern(s) },
  { id: 'fusion', name: 'Karten-Fusion', text: 'Doppelte Karten verschmelzen von selbst zu Shiny-Karten. Das Level bleibt.',
    when: s => (depth(s) >= 28 && s.packsOpened >= 20) || has(s.fused) || kern(s) },
  { id: 'erfolge', name: 'Erfolge', text: 'Erfolge bringen Gems. Im Gem-Laden gibt es Skins, Farben und Titel.',
    when: s => depth(s) >= ERFOLGE_DEPTH || (s.gemsTotal || 0) > 0 || kern(s) },
  { id: 'vitrine', name: 'Erfolgs-Vitrine', text: 'Deine Pokale stehen jetzt in der Vitrine (Erfolge).',
    when: s => !!s.unlocked?.erfolge && Object.keys(s.ach || {}).length >= 8 && spaeterReif(s, 'vitrine') },
  { id: 'gamble', name: 'Glücksspiel', text: 'Jackpot-Fach, Glücks-Walzen und Kugel-Fieber.',
    when: s => depth(s) >= GAMBLE_DEPTH || kern(s) },
  { id: 'expedition', name: 'Expedition', text: 'Schluchten, Seitenstollen und Zahnräder warten.',
    when: s => depth(s) >= EXPEDITION_DEPTH || kern(s) },
  // Runde 13 (Wunsch der Person): Portale erst, wenn das Feld wirklich groß ist (auch nach einem Kernbruch erst dann)
  { id: 'portal', name: 'Krümel-Portale', text: 'Das Feld ist riesig! Portale sparen den Krümeln lange Wege.',
    when: s => (plannedCells(s) >= PORTAL_MIN_CELLS && spaeterReif(s, 'portal')) || lv(s, 'portal') > 0 },
  // Runde 7 "Glück & Sammeln": erst Rubbellose, deutlich später Doppelt oder nichts
  { id: 'rubbel', name: 'Rubbellose', text: 'Rubbellose! 3 gleiche Bilder gewinnen. Lose gibt es bei Level-Ups und am Automaten.',
    when: s => depth(s) >= RUBBEL_DEPTH || (s.gamble?.scratched || 0) > 0 || kern(s) },
  { id: 'offline', name: 'Nachtschicht', text: 'Deine Krümel arbeiten auch, wenn du weg bist. Mach es besser!',
    when: s => s.totals.playSec >= OFFLINE_PLAYSEC || kern(s) },
  { id: 'ultra', name: 'Ultra-Punkte', text: 'Tief unten liegen Ultra-Punkte für starke, dauerhafte Upgrades.',
    when: s => depth(s) >= 40 || s.ultra > 0 || has(s.ultraUps) || kern(s) },
  // Runde 8 "Jeder Lauf anders": Dorfbrett (Id „daily“) im Mid Game, Lauf-Themen (Id „chal“) nach dem ersten Kernbruch
  // Runde 12: Sternenhimmel über dem Dorf (Tagesstern, Sternenbilder mit kleinen Dauer-Boni)
  // Runde 13: sobald das Basislager zum ersten Mal steht
  { id: 'lager', name: 'Lager-Ausbau', text: 'Das Basislager wächst: Lagerfeuer, Kochstelle, Betten und Werkbank.',
    when: s => !!s.exp?.campBuilt },
  { id: 'sterne', name: 'Sternenhimmel', text: 'Über dem Himmel funkeln Sternenbilder. Jeder Tag und jeder Meilenstein bringt einen Stern.',
    when: s => cosmosOpen(s) },
  { id: 'daily', name: 'Dorfbrett', text: 'Bitten der Bewohner erfüllen sich fast von selbst. Jede fünfte bringt eine Kiste.',
    when: s => depth(s) >= DAILY_DEPTH || (s.daily?.doneTotal || 0) > 0 || kern(s) },
  { id: 'chal', name: 'Lauf-Themen', text: 'Nach jedem Kernbruch wählst du ein Thema für den Lauf. Schwere Themen geben Kernsplitter, Gems und Titel.',
    when: s => kern(s) },
  { id: 'doppelt', name: 'Doppelt oder nichts', text: 'Gewinne verdoppeln: 50:50. Nichts tun = behalten.',
    when: s => spaeterReif(s, 'doppelt') || (s.gamble?.donWins || 0) > 0 },
  // Runde 17 „Takt“: Ankündigungen für Dinge, die es schon gab, aber still kamen. Füllen die ruhige Strecke
  // zwischen ~1 h und dem ersten Kernbruch (vorher ab 2,6 h nichts Neues mehr). Zahlen spiegeln die echten Regeln
  // (DEEP_KINDS.kristall, BUILD_REQ gluecksrad/wishwell, ZOO_DEPTH); ein Test prüft, dass sie gleich bleiben.
  { id: 'tiefkruemel', name: 'Tiefen-Krümel', text: 'Ab jetzt stecken neue Krümel-Arten in den Packs. Je tiefer, desto mehr.',
    when: s => (depth(s) >= TIEFKRUEMEL_DEPTH && !!s.unlocked?.packs) || kern(s) },
  { id: 'gluecksrad', name: 'Glücksrad', text: 'Im Dorf kann jetzt ein Glücksrad gebaut werden. Es lädt sich von selbst auf.',
    when: s => (!!s.unlocked?.dorf && spaeterReif(s, 'gluecksrad') && lv(s, 'tavern') >= 3) || lv(s, 'gluecksrad') > 0 },
  // Runde 34 (Wunsch der Person: Stein ist schwer zu bekommen): Werke im Dorf machen von selbst Baumaterial.
  // Gleiche Zahlen wie BUILD_REQ steinbruch/saegewerk (data/werkhof.ts).
  { id: 'steinbruch', name: 'Steinbruch', text: 'Im Dorf kann jetzt ein Steinbruch gebaut werden. Er macht von selbst Stein.',
    when: s => (!!s.unlocked?.dorf && depth(s) >= STEINBRUCH_DEPTH) || lv(s, 'steinbruch') > 0 },
  { id: 'saegewerk', name: 'Sägewerk', text: 'Neben dem Steinbruch geht jetzt ein Sägewerk. Es macht von selbst Holz.',
    when: s => (lv(s, 'steinbruch') > 0 && depth(s) >= SAEGEWERK_DEPTH) || lv(s, 'saegewerk') > 0 },
  { id: 'wunsch', name: 'Wunschbrunnen', text: 'Der Brunnen ist groß genug: Jetzt geht der Wunschbrunnen.',
    when: s => (lv(s, 'well') >= 4 && spaeterReif(s, 'wunsch')) || lv(s, 'wishwell') > 0 },
  { id: 'tiergarten', name: 'Tiere befreien', text: 'Tief unten warten Tiere in Käfigen. Befreite Tiere ziehen ins Dorf.',
    when: s => depth(s) >= ZOO_AT || kern(s) },
  { id: 'kernblick', name: 'Der Kern in Sicht', text: 'Unten glüht der Kern. Brich ihn auf und starte stärker neu.',
    when: s => depth(s) >= KERNBLICK_DEPTH || kern(s) },
  // Runde 49: große Knolle im Fels, aus der man Kristalle wählt (data/geode.ts)
  { id: 'geode', name: 'Riesen-Geode', text: 'Im Fels steckt eine Riesen-Geode. Grabt sie frei und wähle drei Kristalle.',
    when: s => (s.run?.geode?.n || 0) > 0 },
  // Runde 49: die letzten Meter vor dem Kern (data/klang.ts)
  { id: 'klang', name: 'Klangsteine', text: 'Der Kern schlägt. Stell Klangsteine auf: Beim Schlag bricht alles dazwischen.',
    when: s => klangOpen(s) },
  // Runde 8: Ruhmeshalle im Dorf, sobald es den ersten besonderen Krümel gibt (Meister, Boss besiegt, Held eines Laufs)
  { id: 'ruhm', name: 'Ruhmeshalle', text: 'Besondere Krümel bekommen einen Platz in der Halle im Dorf.',
    when: s => kern(s) || (s.fame ? Object.keys(s.fame).length : 0) > 0 },
  // Runde 48: jeder Kernbruch bringt etwas zum Spielen (2 = Grabwurm, 3 = Tiefbrett, 4 = Stollenkarte)
  { id: 'grabwurm', name: 'Grabwurm', text: 'Ein Wurm zieht in deine Mine. Schick ihn los und füttere ihn groß.',
    when: s => (s.kern?.count || 0) >= WURM_KERN },
  { id: 'stollenkarte', name: 'Stollenkarte', text: 'Du wählst jetzt den Weg nach unten. Jede Gegend spielt sich anders.',
    when: s => (s.kern?.count || 0) >= KARTE_KERN },
  // Runde 9: Endgame für Grinder (erst nach mehreren Kernbrüchen)
  { id: 'meister', name: 'Meister-Siegel', text: 'Lange Ziele über viele Läufe (Kern-Menü). Jedes Siegel bringt Kernsplitter.',
    when: s => spaeterReif(s, 'meister') },
  { id: 'tiefkern', name: 'Tiefer Kern', text: 'Das Tiefbrett ist da: ein zweites Nagelbrett unter dem ersten.',
    when: s => (s.kern?.count || 0) >= 3 },
  // Runde 14: Denkmäler im Dorf (Endgame-Ziele nach dem Tiefen Kern)
  { id: 'denkmal', name: 'Denkmal-Platz', text: 'Acht Denkmäler im Dorf wachsen mit langen Zielen: Bronze bis Sternen.',
    when: s => spaeterReif(s, 'denkmal') },
  // Runde 54: je eine kleine Sache für Lauf 6, 7 und 8
  { id: 'kreuz', name: 'Schatzkreuz', text: 'Rote Kreuze im Fels. Darunter steckt eine Kiste.',
    when: s => spaeterReif(s, 'kreuz') },
  { id: 'knackkugel', name: 'Knackkugel', text: 'Eine dicke Steinkugel fällt durchs Nagelbrett. Innen steckt Gold.',
    when: s => spaeterReif(s, 'knackkugel') },
  { id: 'echo', name: 'Echo-Krümel', text: 'Krümel aus deinen alten Läufen kommen zurück und graben kurz mit.',
    when: s => spaeterReif(s, 'echo') },
];
export const UNLOCK_BY_ID: Record<string, UnlockDef> = Object.fromEntries(UNLOCKS.map(u => [u.id, u]));

/** Welche Upgrade-Gruppe braucht welche Freischaltung. */
export const GROUP_UNLOCK: Record<string, string> = {
  Dorf: 'dorf', Nagelbrett: 'brett', Packs: 'packs', 'Glücksspiel': 'gamble', Offline: 'offline',
  Expedition: 'expedition', Feld: 'feld', Bauen: 'bauen', Monster: 'monster', Friedhof: 'monster', Powerups: 'powerups',
};

/** Neue Freischaltungen (Runde 5): alte Spielstände bekommen sie einmal still, damit keine Meldungs-Flut kommt. */
export const UNLOCK_VERSION = 5;

export function isUnlocked(s: GameState, id: string): boolean {
  return !!s.unlocked?.[id];
}
export function groupUnlocked(s: GameState, group: string): boolean {
  const id = GROUP_UNLOCK[group];
  if (s.chal && chalLocksGroup(s, group)) return false; // Runde 8: Lauf-Herausforderung sperrt die Gruppe
  return !id || isUnlocked(s, id);
}

/** Welche Freischaltung kommt als Nächstes? (für einen Hinweis im HUD) */
export function nextUnlock(s: GameState): UnlockDef | null {
  return UNLOCKS.find(u => !s.unlocked?.[u.id]) ?? null;
}

/** Prüft alle Freischaltungen und gibt die neu freigeschalteten zurück. */
export function checkUnlocks(s: GameState): UnlockDef[] {
  if (!s.unlocked) s.unlocked = {};
  const out: UnlockDef[] = [];
  for (const u of UNLOCKS) if (!s.unlocked[u.id] && (slimUnlock(s, u.id) ?? u.when(s))) { s.unlocked[u.id] = 1; out.push(u); }
  return out;
}

// ---------------- Automatik je Lauf ----------------
export interface AutomationDef {
  id: string;
  name: string;
  text: string;
  /** Upgrade-Gruppen, die diese Automatik selbst kauft (leer = Sonderfunktion) */
  groups: string[];
}
/** Runde 45 (Paket „Rhythmus und Automatik“, von der Person gewählt): jeder Kernbruch bringt genau eine Automatik für
 * immer (Runde 43: nur jeder zweite), welche, wählt man vorher (s.kern.autoWish). Dafür gibt es die Kauf-Schalter
 * im Laden nur noch im allerersten Lauf: danach wird nichts mehr je Lauf nachgekauft. */
export function automationsEarned(count: number): number { return Math.min(AUTOMATIONS.length, Math.max(0, Math.floor(count || 0))); }
/** Ids der dauerhaften Automatiken: die verdienten in ihrer Reihenfolge, fehlende (alte Spielstände) nach AUTOMATIONS aufgefüllt. */
export function autoIds(s: GameState): string[] {
  const n = automationsEarned(s.kern?.count || 0);
  const out: string[] = [];
  for (const id of [...(s.kern?.autos || []), ...AUTOMATIONS.map(a => a.id)]) {
    if (out.length >= n) break;
    if (!out.includes(id) && AUTOMATIONS.some(a => a.id === id)) out.push(id);
  }
  return out;
}
/** Beim Kernbruch (nach dem Hochzählen von s.kern.count): die gewählte Automatik fest eintragen. Gibt sie zurück (null = alle da). */
export function earnAutomation(s: GameState, a: AutomationDef | null): AutomationDef | null {
  if (a) s.kern.autos = [...(s.kern.autos || []).filter(id => id !== a.id), a.id];
  s.kern.autoWish = undefined;
  return a;
}
/** Alle Lauf-Automatiken; ohne eigene Wahl kommen sie in dieser Reihenfolge (eine je Kernbruch). */
export const AUTOMATIONS: AutomationDef[] = [
  { id: 'a_kruemel', name: 'Krümel-Werber', text: 'kauft Krümel-Upgrades von selbst', groups: ['Krümel', 'Spezial-Krümel'] },
  { id: 'a_dorf', name: 'Bautrupp', text: 'baut Häuser und Dorf-Gebäude von selbst', groups: ['Dorf'] },
  { id: 'a_brett', name: 'Brett-Meister', text: 'baut das Nagelbrett von selbst aus', groups: ['Nagelbrett', 'Glücksspiel'] },
  { id: 'a_packs', name: 'Pack-Bote', text: 'öffnet Packs von selbst', groups: [] },
  { id: 'a_feld', name: 'Feld-Planer', text: 'kauft Feld-, Bau-, Klick- und Expeditions-Upgrades von selbst', groups: ['Feld', 'Bauen', 'Klicken', 'Expedition'] },
  { id: 'a_wache', name: 'Monster-Wache', text: 'kauft Monster-, Friedhof- und Powerup-Upgrades von selbst', groups: ['Monster', 'Friedhof', 'Powerups'] },
  { id: 'a_verwalter', name: 'Verwalter', text: 'kauft Pack- und Offline-Upgrades von selbst', groups: ['Packs', 'Offline'] },
  { id: 'a_kern', name: 'Kern-Gärtner', text: 'kauft Kern-Upgrades von selbst', groups: [] },
];
/** Runde 9: Lauf-Automatik -> Schalter-Upgrade im Laden (Kern-Gärtner gibt es nur dauerhaft). */
export const AUTO_SHOP_ID: Record<string, string> = Object.fromEntries(
  Object.entries(AUTO_SWITCH).filter(([, a]) => a.startsWith('a_')).map(([up, a]) => [a, up]));
/** Wie oft (Sekunden) jede Automatik etwas kauft (Stufe 1). */
export const AUTOMATION_EVERY = 1.5;

// ---------------- Runde 8: Automatik-Stufen ----------------
// Jede Automatik startet auf Stufe 1 und lässt sich mit Kernsplittern bis Stufe AUTO_MAX ausbauen.
// Alles gedeckelt: schneller kaufen, kleiner Rabatt in den eigenen Reitern (max. 12 %),
// Pack-Bote: schneller öffnen + Packs je Kernbruch, Kern-Gärtner: mehr Kernsplitter (max. +12 %).
export const AUTO_MAX = 5;
/** Pack-Bote: alle so viele Sekunden ein Pack (Stufe 1). */
export const PACK_BOT_EVERY = 4;
export const AUTO_TIERS = ['Lehrling', 'Geselle', 'Profi', 'Meister', 'Großmeister'];
export const AUTO_TIER_COLORS = ['#d9935a', '#d8e0ec', '#9fe3a0', '#ffd166', '#8ae8ff'];
/** Kosten in Kernsplittern für Stufe l -> l+1 (Index = aktuelle Stufe). */
const AUTO_COST = [0, 3, 6, 12, 24];
/** Rabatt je Stufe über 1 (Reiter der Automatik). */
export const AUTO_DISCOUNT = 0.03;
/** Kern-Gärtner: mehr Kernsplitter je Stufe über 1. */
export const AUTO_KERN_BONUS = 0.03;

/** Dauerhaft da (Geschenk eines Kernbruchs)? */
export function autoPermanent(s: GameState, id: string): boolean {
  return (s.kern?.count || 0) > 0 && autoIds(s).includes(id);
}
/** Runde 9: in diesem Lauf im Laden gekauft (Schalter-Upgrade, data/autoshop.ts)? */
export function autoBought(s: GameState, id: string): boolean {
  const up = AUTO_SHOP_ID[id];
  return !!up && (s.upgrades?.[up] || 0) > 0;
}
/** Stufe einer Automatik (0 = weder dauerhaft noch in diesem Lauf gekauft). Gekaufte laufen auf Stufe 1. */
export function autoLevel(s: GameState, id: string): number {
  if (autoPermanent(s, id)) return Math.min(AUTO_MAX, 1 + (s.autoLvl?.[id] || 0));
  return autoBought(s, id) ? 1 : 0;
}
/** Kosten der nächsten Stufe (Infinity = max oder nicht freigeschaltet). */
export function autoUpCost(s: GameState, id: string): number {
  if (!autoPermanent(s, id)) return Infinity; // Stufen nur für dauerhafte Automatiken
  const l = autoLevel(s, id);
  return l <= 0 || l >= AUTO_MAX ? Infinity : AUTO_COST[l];
}
export function buyAutoLevel(s: GameState, id: string): boolean {
  const c = autoUpCost(s, id);
  if (!isFinite(c) || s.kern.shards < c) return false;
  s.kern.shards -= c;
  if (!s.autoLvl) s.autoLvl = {};
  s.autoLvl[id] = (s.autoLvl[id] || 0) + 1;
  return true;
}
/** Kauft die billigste Automatik-Stufe (Bot und Kern-Gärtner). */
export function buyCheapestAuto(s: GameState): string | null {
  let best: string | null = null, bc = Infinity;
  for (const a of AUTOMATIONS) { const c = autoUpCost(s, a.id); if (c < bc) { bc = c; best = a.id; } }
  return best && buyAutoLevel(s, best) ? best : null;
}
/** Takt in Sekunden: Stufe 1 = 1,5 s, Stufe 5 = 0,5 s; „Flinke Helfer“ im Laden macht ihn kürzer (Runde 9). */
export function autoEvery(s: GameState, id: string, base = AUTOMATION_EVERY): number {
  const l = Math.max(1, autoLevel(s, id));
  return base / (1 + 0.5 * (l - 1)) * autoTaktMult(s.upgrades?.auto_takt || 0);
}
/** Preis-Faktor für ein Upgrade der Gruppe (Rabatt der zuständigen Automatik, auch wenn sie gerade aus ist). */
export function autoDiscount(s: GameState, group: string): number {
  for (const a of AUTOMATIONS) {
    if (!a.groups.includes(group)) continue;
    const l = autoLevel(s, a.id);
    return l > 1 ? 1 - AUTO_DISCOUNT * (l - 1) : 1;
  }
  return 1;
}
/** Pack-Bote ab Stufe 2: +1 Pack je Kernbruch und Stufe. */
export function autoPackBonus(s: GameState): number { return Math.max(0, autoLevel(s, 'a_packs') - 1); }
/** Kern-Gärtner ab Stufe 2: mehr Kernsplitter. */
export function autoKernMult(s: GameState): number { return 1 + AUTO_KERN_BONUS * Math.max(0, autoLevel(s, 'a_kern') - 1); }
/** Was die Stufe l bringt (Text fürs Kern-Menü). */
export function autoLevelText(a: AutomationDef, l: number): string {
  const every = (AUTOMATION_EVERY / (1 + 0.5 * (l - 1))).toFixed(1).replace('.', ',');
  if (a.id === 'a_packs') return `öffnet alle ${(PACK_BOT_EVERY / (1 + 0.5 * (l - 1))).toFixed(1).replace('.', ',')} s · +${l - 1} Packs je Kernbruch`;
  if (a.id === 'a_kern') return `kauft alle ${every} s · +${Math.round(AUTO_KERN_BONUS * 100 * (l - 1))} % Kernsplitter`;
  return `kauft alle ${every} s · ${Math.round(AUTO_DISCOUNT * 100 * (l - 1))} % billiger`;
}

/** Dauerhaft freigeschaltete Automatiken (unabhängig davon, ob abgeschaltet). */
export function automationsOwned(s: GameState): AutomationDef[] {
  return autoIds(s).map(id => AUTOMATIONS.find(a => a.id === id)!);
}
/** Noch nicht verdiente Automatiken (zur Wahl für den nächsten Kernbruch). */
export function automationsOpen(s: GameState): AutomationDef[] {
  const have = autoIds(s);
  return AUTOMATIONS.filter(a => !have.includes(a.id));
}
/** Runde 9: alle, die in diesem Lauf laufen können (dauerhaft oder im Laden gekauft). */
export function automationsActive(s: GameState): AutomationDef[] {
  return AUTOMATIONS.filter(a => autoPermanent(s, a.id) || autoBought(s, a.id));
}
export function automationOn(s: GameState, id: string): boolean {
  if (s.chal && chalNoAuto(s)) return false; // Runde 8: Handarbeit
  return (autoPermanent(s, id) || autoBought(s, id)) && !s.autoOff?.[id];
}
/** Läuft irgendeine Kauf-Automatik oder der Pack-Bote (für „Flinke Helfer“)? */
export function anyBuyerActive(s: GameState): boolean {
  return automationsActive(s).some(a => a.id !== 'a_kern');
}
/** Die Automatik, die der nächste Kernbruch bringt: die gewählte, sonst die erste fehlende (null = alle da). */
export function nextAutomation(s: GameState): AutomationDef | null {
  const open = automationsOpen(s);
  return open.find(a => a.id === s.kern.autoWish) ?? open[0] ?? null;
}

// ---------------- Erinnerung ----------------
/** Stufen unter dem bisherigen Rekord (aus früheren Läufen) kosten nur so viel (Runde 43: Hälfte statt Viertel,
 * damit der Lauf nach dem Kernbruch nicht in Minuten wieder oben ist). */
export const MEMORY_COST = 0.5;
export function memoryLevel(s: GameState, id: string): number {
  return s.kern?.mem?.[id] || 0;
}
/** Merkt sich vor dem Kernbruch die höchsten Upgrade-Stufen. */
export function rememberRun(s: GameState) {
  if (!s.kern.mem) s.kern.mem = {};
  for (const [id, l] of Object.entries(s.upgrades)) if (l > (s.kern.mem[id] || 0)) s.kern.mem[id] = l;
}

// ---------------- Rückenwind ----------------
/** Runde 43: ×2 statt ×3 (Lauf nach dem Kernbruch langsamer, Wunsch der Person). */
export const TAILWIND_MAX = 2;
/** Bis zu welcher Tiefe Rückenwind hilft (ein Drittel der Rekordtiefe, mit Tiefen-Echo mehr). */
export function tailwindDepth(s: GameState): number {
  return s.kern.count > 0 ? Math.floor(s.kern.best * echoShare(s.kern.ups?.k_echo || 0)) : 0;
}
/** Schaden- und Erz-Faktor am Laufstart: ×TAILWIND_MAX, sinkt linear bis tailwindDepth auf ×1. */
export function tailwind(s: GameState): number {
  if (s.chal?.cur) return 1; // Runde 8: mit einem schweren Thema gibt es keinen Rückenwind
  const d = tailwindDepth(s);
  if (d <= 0) return 1;
  const left = Math.max(0, 1 - s.run.maxDepth / d);
  return 1 + (TAILWIND_MAX - 1) * left;
}
