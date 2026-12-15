// Orte für Upgrades (Wunsch der Person, Runde 12): Upgrades wohnen dort, wo sie im Spiel hingehören.
// Arbeiter-Upgrades an der Krümel-Statue, Plinko-Upgrades am Nagelbrett, Gebäude-Upgrades im Gebäude selbst,
// Häuser-Upgrades bei den Wohnhäusern. Übergeordnetes (Feld, Bauen, Kampf, Automatik) bleibt im normalen Menü.
// Rein (ohne Welt), damit es getestet werden kann. Ändert nichts an Zahlen oder Spielständen.

/** Reiter der Upgrade-Leiste. */
export type PlaceTab = 'krumel' | 'board' | 'village' | 'bldg' | 'homes' | 'feld' | 'bau' | 'kampf' | 'auto';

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
  friedhof: { groups: ['Friedhof'] },
  tiergarten: { groups: ['Tiergarten'] },
};

/** Gebäude mit Funktion in der Reihenfolge, in der sie im Reiter „Gebäude“ stehen. */
export const FUNCTION_BUILDINGS = [
  'campfire', 'tavern', 'well', 'bakery', 'smithy', 'stall', 'storehouse', 'belltower', 'library', 'windmill',
  'bank', 'cardshop', 'observatory', 'greenhouse', 'wishwell', 'townhall', 'friedhof', 'tiergarten',
];

/** Namen der Orte ohne eigenes Upgrade. */
export const PLACE_NAME: Record<string, string> = { friedhof: 'Friedhof', tiergarten: 'Tiergarten' };

export interface Place { tab: PlaceTab; cat: string }

/**
 * Wo ein Upgrade in der Leiste steht. `built(kind)` sagt, ob ein Gebäude im Dorf steht.
 * cat = Kategorie im Reiter: Gruppenname oder „b:<Gebäude>“ für ein Gebäude.
 */
export function placeOf(def: { id: string; group: string }, built: (kind: string) => boolean): Place {
  if (def.group === 'Dorf') {
    if (HOME_IDS.includes(def.id)) return { tab: 'homes', cat: 'Häuser' };
    if (built(def.id)) return { tab: 'bldg', cat: 'b:' + def.id };
    return { tab: 'village', cat: 'Neu bauen' };
  }
  for (const [kind, ex] of Object.entries(BUILDING_EXTRA)) {
    if ((ex.groups?.includes(def.group) || ex.ids?.includes(def.id)) && built(kind)) return { tab: 'bldg', cat: 'b:' + kind };
  }
  return { tab: GROUP_TAB[def.group] ?? 'feld', cat: def.group };
}

/** Welcher Reiter beim Klick auf etwas in der Welt aufgeht. */
export function tabForProp(kind: string): { tab: PlaceTab; bld?: string } | null {
  if (kind === 'statue') return { tab: 'krumel' };
  if (kind.startsWith('house_')) return { tab: 'homes' };
  if (kind === 'plot' || kind === 'plot_locked') return { tab: 'village' };
  if (FUNCTION_BUILDINGS.includes(kind)) return { tab: 'bldg', bld: kind };
  return null;
}
