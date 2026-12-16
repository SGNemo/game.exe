// Runde 17 (Wunsch der Person): Hinter den Schluchten liegen links und rechts eigene Areale, mehr als nur Blöcke.
// Jeder Lauf (nach jedem Kernbruch) würfelt zwei neue Areal-Arten. Ein Areal ist abgeschlossen: oben und unten
// eine Felslinie, außen eine zufällige Felswand, betreten nur über die Brücke aus der Mitte.
// Rein (ohne Spiel-Importe), damit es getestet werden kann.

export interface ArealDef {
  id: string;
  name: string;
  /** Höhlen-Art (Id in SIDE_CAVES) für Rückwand, Deko, Farbe und Klang im ganzen Areal */
  cave: string;
  text: string;
  /** bevorzugtes Expeditions-Ziel (kommt öfter und landet in diesem Areal) */
  goal?: string;
  /** Inhalt je Ebene: Extra-Fundstellen, offene Kammern, Bäume darin, Kristall-Nester, Gold-Nester, Extra-Schätze */
  caches: number; rooms: number; trees: number; crystals: number; gold: number; treasure: number;
}

export const AREALE: ArealDef[] = [
  { id: 'moos', name: 'Moosgarten', cave: 'moos', text: 'Grüne Kammern mit Bäumen: viel Holz', goal: 'pilz', caches: 0, rooms: 2, trees: 2, crystals: 0, gold: 0, treasure: 0 },
  { id: 'schatz', name: 'Schatzgrotte', cave: 'schatz', text: 'Münzberge, mehr Fundstellen und Schätze', goal: 'ruine', caches: 1, rooms: 1, trees: 0, crystals: 0, gold: 1, treasure: 1 },
  { id: 'jade', name: 'Jadegarten', cave: 'jade', text: 'Leuchtende Kristall-Nester', goal: 'kristall', caches: 0, rooms: 1, trees: 0, crystals: 2, gold: 0, treasure: 0 },
  { id: 'bernstein', name: 'Bernsteinhöhle', cave: 'bernstein', text: 'Uralte Funde und Goldklumpen', goal: 'ruine', caches: 0, rooms: 1, trees: 0, crystals: 0, gold: 2, treasure: 0 },
  { id: 'halle', name: 'Flüsterhalle', cave: 'halle', text: 'Große stille Säle voller Kerzen', goal: 'ruine', caches: 0, rooms: 3, trees: 0, crystals: 0, gold: 0, treasure: 0 },
  { id: 'koralle', name: 'Korallengrotte', cave: 'koralle', text: 'Wasserkammern mit Perlen', goal: 'grotte', caches: 0, rooms: 2, trees: 0, crystals: 1, gold: 0, treasure: 0 },
  { id: 'stube', name: 'Wurzelstube', cave: 'stube', text: 'Gemütliche Wohnhöhlen alter Krümel', goal: 'lager', caches: 1, rooms: 2, trees: 1, crystals: 0, gold: 0, treasure: 0 },
  { id: 'uhr', name: 'Uhrwerkhalle', cave: 'uhr', text: 'Alte Maschinen: viele Zahnräder', goal: 'bohrturm', caches: 2, rooms: 1, trees: 0, crystals: 0, gold: 0, treasure: 0 },
  { id: 'geist', name: 'Geisterhöhle', cave: 'geist', text: 'Spukgrüfte mit vergessenen Schätzen', goal: 'ruine', caches: 0, rooms: 1, trees: 0, crystals: 0, gold: 0, treasure: 1 },
];
export const AREAL_BY_ID: Record<string, ArealDef> = Object.fromEntries(AREALE.map(a => [a.id, a]));

/** Zwei verschiedene Areal-Arten für einen Lauf; nie dieselben zwei wie im letzten Lauf. */
export function pickAreale(r: () => number, last?: readonly string[]): [string, string] {
  for (let tries = 0; tries < 20; tries++) {
    const a = Math.floor(r() * AREALE.length);
    let b = Math.floor(r() * (AREALE.length - 1));
    if (b >= a) b++;
    const pair: [string, string] = [AREALE[a].id, AREALE[b].id];
    if (!last || pair.some(id => !last.includes(id))) return pair;
  }
  return [AREALE[0].id, AREALE[1].id];
}
