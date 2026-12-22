// Laden entschlacken (Runde 6): Upgrades kommen Stück für Stück über das Spieler-Level dazu,
// und viele gedeckelte Upgrades haben Ausbau-Stufen. Ist eine Stufe voll, verschwindet das Upgrade
// aus dem Laden ("fertig") und kommt mit einem höheren Level als "Stufe II", "Stufe III" ... zurück.
// So bleibt der Laden im Early klein, und es gibt bei jedem Level-Up etwas Neues.
//
// Pflege: Neues Upgrade = Eintrag in SHOP_LEVEL (sonst ab Level 1 sichtbar, wenn die Gruppe frei ist).
// Zahlen-Feintuning macht der Balancing-Thread (Kosten stehen weiter bei den Upgrades selbst).
import type { GameState } from '../state';

/** Ab welchem Spieler-Level ein Upgrade im Laden erscheint (nicht gelistet = Level 1). */
export const SHOP_LEVEL: Record<string, number> = {
  // Runde 9 (Wunsch der Person: "immer noch zu viele Upgrades am Anfang"): alles rückt 1-3 Level nach hinten.
  // Krümel: am Anfang nur Mehr Krümel, Zähnchen und Bisse
  more: 1, teeth: 1, bite: 1,
  wings: 3, rest: 3, seile: 4,
  critc: 4, kletterschuh: 5,
  brotzeit: 5, eifer: 6, combo: 6,
  critm: 7, teamgeist: 7, lehrmeister: 8,
  wut: 9, glueckspilz: 10, pick: 11,
  veteran: 12, swarm: 13,
  // Nagelbrett (erst nach der Brett-Freischaltung): Speicher und Fächer zuerst, Automatiken später
  store: 1, bins: 1, quelle: 3,
  droprate: 3, boardrows: 4, peghit: 4,
  edge: 5, hotbin: 6, goldpeg: 7, quellgold: 8,
  luckyball: 9, bumperpeg: 9, extraball: 9, shardbin: 10,
  splitpeg: 10, giantball: 11, rainbowball: 12, luckypeg: 12,
  multipeg: 13, portalpeg: 15,
  // Runde 10 Plinko-Spaß
  schatzball: 9, sternpeg: 11, kometball: 13, blitzpeg: 14,
  // Runde 16: Ketten-, Dreh- und Glocken-Nägel
  kettenpeg: 15, drehpeg: 16, glockpeg: 18,
  // Runde 39: Zielfach
  zielfach: 12,
  laternekugel: 19, igelkugel: 21,
  // Feld
  oreveins: 2, veins: 4, coinblk: 4, field: 5, goldblk: 6,
  hoehlenkunde: 6, newore: 7, beben: 7, bombblk: 8,
  broeckeln: 8, shardblk: 9, zonenerz: 9, ereignisdauer: 10, geschichten: 11,
  meteor: 10, sprengmeister: 11,
  zuendschnur: 12, wuenschelrute: 13, kugelglocke: 14, gesteinskunde: 15, doppellunte: 15, adernetz: 15, // Runde 39 (dazu Tiefe 62/75/95 m)
  // Dorf (erst nach der Dorf-Freischaltung)
  house: 1, campfire: 6, well: 6, beds: 7, floors: 7, lanterns: 7,
  tavern: 8, storehouse: 8, stall: 9, bakery: 9, smithy: 10,
  houselvl: 10, belltower: 11, library: 11, windmill: 12,
  bank: 13, cardshop: 14, observatory: 16,
  greenhouse: 14, wishwell: 11, townhall: 17,
  gluecksrad: 13, radspeicher: 14, radgold: 15,
  steinbruch: 12, saegewerk: 13, steinmetz: 13, foerster: 14, // Runde 34
  // Bauen
  portal: 1, // hängt an der Freischaltung „großes Feld“
  axt: 1, leiterbau: 1, markieren: 6, brueckenbau: 6, gaertner: 8, zimmerei: 9, trampolin: 11,
  // Packs
  packcost: 1, luck: 10, bigpack: 12,
  // Powerups
  puoft: 1, pudauer: 2, wissbegier: 9, pustark: 9, pumega: 11,
  // Glücksspiel
  jackpot: 1, slotluck: 2, binevent: 10, fever: 12, slotpay: 13, losfach: 13, slotbau: 14,
  // Monster und Friedhof
  jaegerheuer: 1, schwert: 1, mut: 2, kopfgeld: 8, glibberbeutel: 10,
  friedhof: 1, schutzengel: 7, wiederkehr: 9, grabblumen: 10,
  // Nachtschicht (Offline): Weggehen ist im Early weniger wert als Spielen (Runde 9)
  night: 8, dreams: 9,
  // Automatik (Runde 9, eigener Reiter): erst der Trichter, dann alle ein, zwei Level ein neuer Helfer
  trichter: 7, trichter_takt: 7,
  au_kruemel: 9, au_brett: 10, au_packs: 11, au_dorf: 12, auto_takt: 12,
  au_feld: 13, au_wache: 14, au_verwalter: 15,
};

/**
 * Ausbau-Stufen: [Höchststufe, ab Spieler-Level]. Die erste Zeile gilt ab dem Erscheinen.
 * Das letzte Paar sollte die echte Höchststufe (max) des Upgrades sein.
 */
export const SHOP_TIERS: Record<string, [number, number][]> = {
  bite: [[3, 1], [6, 5], [10, 8], [20, 12]],
  rest: [[3, 3], [6, 6], [10, 10]],
  wings: [[3, 3], [6, 6], [10, 8], [15, 11]],
  critc: [[3, 4], [6, 7], [10, 9], [20, 12]],
  kletterschuh: [[3, 5], [10, 9]],
  brotzeit: [[3, 5], [10, 9]],
  eifer: [[3, 6], [8, 9], [12, 12]],
  veteran: [[5, 12], [10, 13], [15, 15]],
  store: [[3, 1], [6, 4], [12, 7], [20, 10]],
  quelle: [[3, 3], [6, 6], [8, 8], [12, 10]],
  droprate: [[3, 3], [6, 6], [10, 8]],
  boardrows: [[1, 4], [2, 6], [4, 8], [6, 11]],
  peghit: [[2, 4], [4, 6], [6, 8], [10, 12]],
  trichter_takt: [[1, 7], [3, 9], [5, 11]],
  auto_takt: [[2, 12], [4, 15]],
  goldpeg: [[3, 7], [6, 10]],
  hotbin: [[3, 6], [6, 8], [12, 10]],
  oreveins: [[3, 2], [6, 5], [10, 7], [15, 10]],
  field: [[2, 5], [4, 7], [8, 9], [12, 11], [16, 13]],
  goldblk: [[3, 6], [6, 8], [12, 10]],
  coinblk: [[3, 4], [6, 7], [10, 9]],
  house: [[4, 1], [8, 7], [12, 9], [24, 12]],
  campfire: [[4, 6], [8, 10]],
  well: [[4, 6], [8, 10]],
  tavern: [[5, 8], [10, 11]],
  houselvl: [[3, 10], [4, 14], [5, 17]],
  lanterns: [[5, 7], [10, 11]],
  leiterbau: [[3, 1], [8, 8]],
  axt: [[3, 1], [6, 6], [10, 8]],
  jaegerheuer: [[3, 1], [6, 5], [8, 7], [12, 10]],
  friedhof: [[3, 1], [6, 6], [10, 9]],
  puoft: [[3, 1], [8, 8]],
  pudauer: [[3, 2], [10, 8]],
  night: [[2, 8], [5, 11]],
  dreams: [[3, 9], [6, 11], [10, 13]],
};

/** Spieler-Level (1 = Start). */
export function playerLevel(s: GameState): number {
  return s.xp?.lvl ?? 1;
}

/** Ab welchem Spieler-Level das Upgrade im Laden steht. */
export function shopLevel(id: string): number {
  return SHOP_LEVEL[id] ?? 1;
}

/** Höchststufe, die das Spieler-Level gerade erlaubt (Infinity = keine Ausbau-Stufe). */
export function tierCap(s: GameState, id: string): number {
  const t = SHOP_TIERS[id];
  if (!t) return Infinity;
  const lvl = playerLevel(s);
  let cap = t[0][0];
  for (const [m, need] of t) if (lvl >= need) cap = m;
  return cap;
}

/** Welche Ausbau-Stufe (1, 2, 3 ...) gerade offen ist (0 = keine Stufen). */
export function tierIndex(s: GameState, id: string): number {
  const t = SHOP_TIERS[id];
  if (!t) return 0;
  const lvl = playerLevel(s);
  let n = 1;
  t.forEach(([, need], i) => { if (i > 0 && lvl >= need) n = i + 1; });
  return n;
}

/** Ab welchem Level die nächste Ausbau-Stufe kommt (oder null). */
export function nextTierLevel(s: GameState, id: string): number | null {
  const t = SHOP_TIERS[id];
  if (!t) return null;
  const lvl = playerLevel(s);
  const n = t.find(([, need], i) => i > 0 && need > lvl);
  return n ? n[1] : null;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
export const roman = (n: number) => ROMAN[n] ?? String(n);

/** Was mit genau diesem Level neu in den Laden kommt: neue Upgrades und neue Ausbau-Stufen (nur IDs). */
export function newAtLevel(lvl: number): { fresh: string[]; tiers: { id: string; tier: number }[] } {
  const fresh = Object.entries(SHOP_LEVEL).filter(([, l]) => l === lvl && l > 1).map(([id]) => id);
  const tiers: { id: string; tier: number }[] = [];
  for (const [id, t] of Object.entries(SHOP_TIERS)) t.forEach(([, need], i) => { if (i > 0 && need === lvl) tiers.push({ id, tier: i + 1 }); });
  return { fresh, tiers };
}
