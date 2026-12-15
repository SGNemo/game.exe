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
  // Krümel: am Anfang nur Mehr Krümel, Zähnchen und Bisse
  more: 1, teeth: 1, bite: 1,
  rest: 2, wings: 2, seile: 2,
  critc: 3, kletterschuh: 3,
  brotzeit: 3, eifer: 4, combo: 4,
  critm: 5, teamgeist: 5, lehrmeister: 5,
  wut: 6, glueckspilz: 7, pick: 8,
  veteran: 9, swarm: 10,
  // Nagelbrett (erst nach der Brett-Freischaltung): Quelle, Speicher, Fächer zuerst
  quelle: 1, store: 1, bins: 1,
  droprate: 2, trichter: 2, boardrows: 3, peghit: 3,
  edge: 3, hotbin: 4, goldpeg: 5, quellgold: 5,
  luckyball: 6, bumperpeg: 6, extraball: 6, shardbin: 7,
  splitpeg: 7, giantball: 8, rainbowball: 9, luckypeg: 9,
  multipeg: 10, portalpeg: 12,
  // Feld
  oreveins: 2, veins: 3, field: 3, coinblk: 3, goldblk: 4,
  hoehlenkunde: 4, newore: 5, beben: 5, bombblk: 6,
  broeckeln: 6, shardblk: 7, zonenerz: 7, ereignisdauer: 8, geschichten: 9,
  meteor: 8, sprengmeister: 9,
  // Dorf (erst nach der Dorf-Freischaltung)
  house: 1, campfire: 4, well: 4, beds: 5, floors: 5, lanterns: 5,
  tavern: 6, storehouse: 6, stall: 7, bakery: 7, smithy: 8,
  houselvl: 8, belltower: 9, library: 9, windmill: 10,
  bank: 11, cardshop: 12, observatory: 14,
  // Bauen
  axt: 1, leiterbau: 1, markieren: 5, brueckenbau: 5, gaertner: 6, zimmerei: 7, trampolin: 9,
  // Packs
  packcost: 1, luck: 8, bigpack: 10,
  // Powerups
  puoft: 1, pudauer: 1, wissbegier: 7, pustark: 7, pumega: 9,
  // Glücksspiel
  jackpot: 1, slotluck: 1, fever: 10, slotpay: 11, losfach: 11,
  // Monster und Friedhof
  jaegerheuer: 1, schwert: 1, mut: 1, kopfgeld: 6, glibberbeutel: 8,
  friedhof: 1, schutzengel: 5, wiederkehr: 7, grabblumen: 8,
};

/**
 * Ausbau-Stufen: [Höchststufe, ab Spieler-Level]. Die erste Zeile gilt ab dem Erscheinen.
 * Das letzte Paar sollte die echte Höchststufe (max) des Upgrades sein.
 */
export const SHOP_TIERS: Record<string, [number, number][]> = {
  bite: [[5, 1], [10, 6], [20, 10]],
  rest: [[4, 2], [7, 5], [10, 9]],
  wings: [[5, 2], [10, 6], [15, 9]],
  critc: [[5, 3], [10, 6], [20, 10]],
  kletterschuh: [[4, 3], [10, 7]],
  brotzeit: [[4, 3], [10, 7]],
  eifer: [[4, 4], [8, 7], [12, 10]],
  veteran: [[5, 9], [10, 11], [15, 13]],
  store: [[6, 1], [12, 5], [20, 8]],
  quelle: [[4, 1], [8, 5], [12, 8]],
  droprate: [[4, 2], [10, 6]],
  boardrows: [[2, 3], [4, 6], [6, 9]],
  peghit: [[3, 3], [6, 6], [10, 10]],
  goldpeg: [[3, 5], [6, 8]],
  hotbin: [[5, 4], [12, 8]],
  oreveins: [[5, 2], [10, 5], [15, 8]],
  field: [[4, 3], [8, 6], [12, 9], [16, 12]],
  goldblk: [[5, 4], [12, 7]],
  coinblk: [[4, 3], [10, 7]],
  house: [[6, 1], [12, 7], [24, 10]],
  campfire: [[4, 4], [8, 8]],
  well: [[4, 4], [8, 8]],
  tavern: [[5, 6], [10, 9]],
  lanterns: [[5, 5], [10, 9]],
  leiterbau: [[4, 1], [8, 7]],
  axt: [[4, 1], [10, 6]],
  jaegerheuer: [[4, 1], [8, 6], [12, 9]],
  friedhof: [[4, 1], [10, 7]],
  puoft: [[4, 1], [8, 7]],
  pudauer: [[4, 1], [10, 7]],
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
