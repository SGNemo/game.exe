// Orte für Upgrades (Wunsch der Person, Runde 12): Upgrades wohnen dort, wo sie im Spiel hingehören.
// Arbeiter-Upgrades an der Krümel-Statue, Plinko-Upgrades am Nagelbrett, Gebäude-Upgrades im Gebäude selbst,
// Häuser-Upgrades bei den Wohnhäusern. Übergeordnetes (Feld, Bauen, Kampf, Automatik) bleibt im normalen Menü.
// Rein (ohne Welt), damit es getestet werden kann. Ändert nichts an Zahlen oder Spielständen.

import { SLIM } from './schlank';

/** Schlanke Fassung: nur zwei Reiter in der Mine (Arbeiter, Feld), Glück und Trichter am Brett. */
const SLIM_TAB: Partial<Record<PlaceTab, PlaceTab>> = { welt: 'feld', bau: 'feld', kampf: 'feld', auto: 'board' };
export const slimTab = (t: PlaceTab): PlaceTab => SLIM ? SLIM_TAB[t] ?? t : t;

/** Reiter der Upgrade-Leiste. */
export type PlaceTab = 'krumel' | 'board' | 'village' | 'bldg' | 'homes' | 'welt' | 'feld' | 'bau' | 'kampf' | 'auto';

/** Wohin eine Upgrade-Gruppe ohne besonderen Ort gehört. Unbekannte Gruppen landen in „Feld“. */
export const GROUP_TAB: Record<string, PlaceTab> = {
  'Krümel': 'krumel', Klicken: 'krumel', 'Spezial-Krümel': 'krumel',
  Nagelbrett: 'board', 'Glücksspiel': 'board',
  Dorf: 'village', Packs: 'village', Tiergarten: 'village',
  Offline: 'homes',
  Feld: 'feld', Werkzeug: 'feld', Powerups: 'feld',
  Bauen: 'bau', Expedition: 'bau',
  Monster: 'kampf', Friedhof: 'kampf',
  Automatik: 'auto', 'Automatik-Ausbau': 'auto',
};

/**
 * Runde 17 (Wunsch der Person): Käufe, die die Karte sichtbar verändern, stehen zusammen im Reiter „Welt“
 * (Unterkategorie = Wert). Beim Kauf fährt die Kamera dorthin (ui/upgrades.ts → game.showOff).
 */
export const MAP_CAT: Record<string, string> = {
  field: 'Feldgröße',
  seile: 'Schächte', foerderkorb: 'Schächte', portal: 'Schächte',
  seitenstollen: 'Seitenstollen', seilbahn: 'Seitenstollen',
  basislager: 'Basislager', lager_feuer: 'Basislager', lager_koch: 'Basislager', lager_betten: 'Basislager', lager_werkbank: 'Basislager',
};
/** Reihenfolge der Unterkategorien im Reiter „Welt“. */
export const MAP_ORDER = ['Feldgröße', 'Schächte', 'Seitenstollen', 'Basislager'];

/** Upgrades der Wohnhäuser (Reiter „Häuser“). */
export const HOME_IDS = ['house', 'beds', 'floors', 'houselvl', 'lanterns'];

/**
 * Was ein Gebäude außer seinem eigenen Ausbau noch anbietet. Steht das Gebäude (noch) nicht,
 * bleiben diese Upgrades an ihrem alten Platz, damit nichts verschwindet.
 */
export const BUILDING_EXTRA: Record<string, { groups?: string[]; ids?: string[] }> = {
  smithy: { groups: ['Werkzeug'] },
  cardshop: { groups: ['Packs'] },
  storehouse: { groups: ['Offline'] },
  library: { ids: ['hoehlenkunde', 'zonenerz', 'ereignisdauer', 'geschichten'] },
  observatory: { ids: ['meteor'] },
  greenhouse: { ids: ['gaertner'] },
  gluecksrad: { ids: ['radspeicher', 'radgold'] },
  steinbruch: { ids: ['steinmetz'] },
  saegewerk: { ids: ['foerster'] },
  friedhof: { groups: ['Friedhof'] },
  tiergarten: { groups: ['Tiergarten'] },
};

/** Gebäude mit Funktion in der Reihenfolge, in der sie im Reiter „Gebäude“ stehen. */
export const FUNCTION_BUILDINGS = [
  'campfire', 'tavern', 'well', 'bakery', 'smithy', 'stall', 'storehouse', 'belltower', 'library', 'windmill',
  'bank', 'cardshop', 'observatory', 'greenhouse', 'wishwell', 'townhall', 'gluecksrad', 'steinbruch', 'saegewerk', 'friedhof', 'tiergarten',
];

/** Namen der Orte ohne eigenes Upgrade. */
export const PLACE_NAME: Record<string, string> = { friedhof: 'Friedhof', tiergarten: 'Tiergarten' };

export interface Place { tab: PlaceTab; cat: string }

/**
 * Wo ein Upgrade in der Leiste steht. `built(kind)` sagt, ob ein Gebäude im Dorf steht.
 * cat = Kategorie im Reiter: Gruppenname oder „b:<Gebäude>“ für ein Gebäude.
 */
export function placeOf(def: { id: string; group: string }, built: (kind: string) => boolean): Place {
  if (MAP_CAT[def.id]) return { tab: slimTab('welt'), cat: MAP_CAT[def.id] };
  if (def.group === 'Dorf') {
    if (HOME_IDS.includes(def.id)) return { tab: 'homes', cat: 'Häuser' };
    // Runde 12b: auch noch nicht gebaute Gebäude stehen im Reiter Gebäude (bauen = dort freischalten)
    return { tab: 'bldg', cat: 'b:' + def.id };
  }
  for (const [kind, ex] of Object.entries(BUILDING_EXTRA)) {
    if ((ex.groups?.includes(def.group) || ex.ids?.includes(def.id)) && built(kind)) return { tab: 'bldg', cat: 'b:' + kind };
  }
  return { tab: slimTab(GROUP_TAB[def.group] ?? 'feld'), cat: SLIM && def.group === 'Expedition' ? 'Seitenstollen' : SUBCAT[def.id] ?? def.group };
}

/**
 * Runde 12b (Wunsch der Person): große Gruppen in Unterkategorien, oben im Reiter wählbar wie die Gebäude.
 * Nicht gelistete Upgrades bleiben in ihrer Gruppe.
 */
const SUB: Record<string, string[]> = {
  'Schwarm': ['more', 'swarm', 'teamgeist', 'lehrmeister', 'veteran'],
  'Biss': ['teeth', 'bite', 'critc', 'critm', 'combo', 'pick', 'wut', 'glueckspilz'],
  'Ausdauer': ['rest', 'brotzeit', 'eifer'],
  'Klettern': ['wings', 'seile', 'kletterschuh'],
  'Brett & Fächer': ['store', 'droprate', 'boardrows', 'bins', 'edge', 'hotbin', 'shardbin', 'quelle', 'quellgold', 'extraball'],
  'Nägel': ['peghit', 'goldpeg', 'splitpeg', 'bumperpeg', 'luckypeg', 'multipeg', 'portalpeg', 'sternpeg', 'blitzpeg', 'kettenpeg', 'drehpeg', 'glockpeg'],
  'Kugeln': ['giantball', 'rainbowball', 'luckyball', 'schatzball', 'kometball'],
  'Erz & Adern': ['veins', 'oreveins', 'newore', 'zonenerz'],
  'Sonderblöcke': ['coinblk', 'goldblk', 'bombblk', 'shardblk'],
  'Beben & Sprengen': ['field', 'beben', 'broeckeln', 'sprengmeister', 'meteor'],
  'Ereignisse': ['hoehlenkunde', 'ereignisdauer', 'geschichten'],
};
export const SUBCAT: Record<string, string> = Object.fromEntries(Object.entries(SUB).flatMap(([c, ids]) => ids.map(id => [id, c])));
/** Reihenfolge der Unterkategorien je Reiter (nach diesen Listen kommen die übrigen Gruppen). */
export const SUB_ORDER = [...MAP_ORDER, ...Object.keys(SUB)];

/** Welcher Reiter beim Klick auf etwas in der Welt aufgeht. */
export function tabForProp(kind: string): { tab: PlaceTab; bld?: string; cat?: string } | null {
  if (kind === 'statue') return { tab: 'krumel' };
  if (kind === 'camp') return { tab: 'welt', cat: 'Basislager' }; // Runde 13: Lagerhöhle unten im Schacht
  if (kind.startsWith('house_')) return { tab: 'homes' };
  if (kind === 'plot' || kind === 'plot_locked') return { tab: 'bldg' };
  if (FUNCTION_BUILDINGS.includes(kind)) return { tab: 'bldg', bld: kind };
  return null;
}
