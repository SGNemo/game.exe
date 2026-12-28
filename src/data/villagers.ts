// Runde 12: Dorfbewohner mit Namen, Wesen, Lieblingsort, Freund und Wunsch.
// Rein und fest je Spielstand (s.nameSeed + Nummer des Bewohners): Pip bleibt Pip, auch nach Neuladen.
// Nur Optik und Texte: nichts hier ändert Zahlen im Spiel.

/** Namen ohne Geschlecht, klein und krümelig (Jobs heißen schon „Bäckerin“, „Schmied“ …). */
export const VILLAGER_NAMES = [
  'Pip', 'Mopsi', 'Tilli', 'Knopf', 'Wuschel', 'Flocke', 'Lumi', 'Nuss', 'Kiesel', 'Zimt', 'Mohn', 'Beere', 'Pilzi', 'Moos',
  'Funkel', 'Trüffel', 'Bommel', 'Pünktchen', 'Hasel', 'Kringel', 'Fussel', 'Mümmel', 'Socke', 'Brezel', 'Kakao', 'Puffi',
  'Wolke', 'Tau', 'Kürbis', 'Rübe', 'Sesam', 'Klee', 'Strudel', 'Holunder', 'Löffel', 'Kerze', 'Gries', 'Pfirsich', 'Mirabelle', 'Quarki',
];

export type TraitId = 'fleissig' | 'vertraeumt' | 'gesellig' | 'nasch' | 'frueh' | 'eule' | 'neugierig' | 'gemuetlich' | 'mutig' | 'ordentlich';

export interface TraitDef {
  id: TraitId;
  name: string;
  /** Lieblingsorte (Prop-Arten), der erste, den es im Dorf gibt, gilt */
  fav: string[];
  /** kurze Sätze (Klick-Karte und Sprechblasen) */
  lines: string[];
}

export const TRAITS: TraitDef[] = [
  { id: 'fleissig', name: 'fleißig', fav: ['smithy', 'stall', 'woodpile', 'statue'], lines: ['Erst die Arbeit, dann Kuchen.', 'Heute schaffe ich doppelt!', 'Fleißig wie ein Krümel.'] },
  { id: 'vertraeumt', name: 'verträumt', fav: ['observatory', 'wishwell', 'tree', 'well'], lines: ['Die Wolke sieht aus wie ein Krümel.', 'Ich hab vom Kern geträumt.', 'Hörst du die Sterne?'] },
  { id: 'gesellig', name: 'gesellig', fav: ['tavern', 'campfire', 'notice_board', 'well'], lines: ['Hast du schon gehört?', 'Komm, wir plaudern!', 'Je mehr, desto lustiger.'] },
  { id: 'nasch', name: 'Naschkatze', fav: ['bakery', 'tavern', 'garden_patch', 'stall'], lines: ['Riecht das nach Kuchen?', 'Ein Brötchen geht immer.', 'Nur ein Krümelchen …'] },
  { id: 'frueh', name: 'Frühaufsteher', fav: ['well', 'garden_patch', 'windmill', 'bakery'], lines: ['Der Morgen ist der beste!', 'Schon wach seit dem ersten Hahn.', 'Früh raus, viel Tau.'] },
  { id: 'eule', name: 'Nachteule', fav: ['campfire', 'observatory', 'tavern', 'library'], lines: ['Nachts glitzern die Erze.', 'Schlafen? Später.', 'Der Mond ist mein Freund.'] },
  { id: 'neugierig', name: 'neugierig', fav: ['shaft', 'library', 'notice_board', 'cardshop'], lines: ['Was ist da unten wohl?', 'Darf ich mal gucken?', 'Wie tief geht das noch?'] },
  { id: 'gemuetlich', name: 'gemütlich', fav: ['bench', 'tree', 'campfire', 'tavern'], lines: ['Langsam ist auch schnell.', 'Ein Bänkchen, ein Tee, fertig.', 'Hetz mich nicht.'] },
  { id: 'mutig', name: 'mutig', fav: ['shaft', 'smithy', 'statue', 'belltower'], lines: ['Monster? Pah!', 'Ich geh mal vor.', 'Angst hab ich nur vor Regen.'] },
  { id: 'ordentlich', name: 'ordentlich', fav: ['storehouse', 'woodpile', 'townhall', 'library'], lines: ['Der Holzstapel ist schief.', 'Alles an seinen Platz.', 'Ordnung ist gemütlich.'] },
];

/** Ein Satz je Job (die Arbeit färbt ab). */
export const JOB_LINES: Record<string, string[]> = {
  holz: ['Noch ein Stamm, dann Pause.', 'Holz für Leitern!'],
  holz2: ['Zwei Holzfäller sind besser.', 'Hau ruck!'],
  wasser: ['Frisch vom Brunnen!', 'Nicht verschütten …'],
  schmied: ['Die Spitzhacken glühen schon.', 'Klong, klong, klong.'],
  baecker: ['Das Brot ist gleich fertig.', 'Mehl überall!'],
  haendler: ['Heute alles billiger. Fast.', 'Frische Ware!'],
  gaertner: ['Die Kürbisse wachsen prächtig.', 'Ein Wurm! Hallo Wurm.'],
  mueller: ['Der Wind dreht gut heute.', 'Mehl in der Nase.'],
  buecher: ['Noch ein Kapitel …', 'Wusstest du, dass Erz singt?'],
};

/** Wie ein Ort in der Karte heißt („Lieblingsort: am Brunnen“). */
export const PLACE_NAME: Record<string, string> = {
  well: 'am Brunnen', bakery: 'in der Bäckerei', tavern: 'in der Taverne', campfire: 'am Lagerfeuer', bench: 'auf der Bank',
  tree: 'unter den Bäumen', library: 'in der Bibliothek', stall: 'am Marktstand', maypole: 'am Maibaum', garden_patch: 'am Gemüsebeet',
  windmill: 'an der Windmühle', observatory: 'an der Sternwarte', wishwell: 'am Wunschbrunnen', statue: 'bei der Statue',
  notice_board: 'am Schwarzen Brett', shaft: 'am Schacht', smithy: 'in der Schmiede', woodpile: 'am Holzplatz', storehouse: 'beim Lager',
  townhall: 'am Rathaus', belltower: 'am Glockenturm', cardshop: 'im Kartenladen', greenhouse: 'im Gewächshaus',
  gluecksrad: 'am Glücksrad', steinbruch: 'im Steinbruch', saegewerk: 'im Sägewerk',
};

/** Gebäude, die sich ein Bewohner wünschen kann (Upgrade-Id → Text). */
export const WISH_BUILDINGS: Record<string, string> = {
  tavern: 'eine Taverne', well: 'einen Brunnen', smithy: 'eine Schmiede', stall: 'einen Marktstand', lanterns: 'Laternen am Weg',
  storehouse: 'ein Lager', bakery: 'eine Bäckerei', belltower: 'einen Glockenturm', library: 'eine Bibliothek', windmill: 'eine Windmühle',
  bank: 'eine Schatzkammer', cardshop: 'einen Kartenladen', observatory: 'eine Sternwarte', greenhouse: 'ein Gewächshaus',
  wishwell: 'einen Wunschbrunnen', townhall: 'ein Rathaus', gluecksrad: 'ein Glücksrad', steinbruch: 'einen Steinbruch', saegewerk: 'ein Sägewerk',
};
/** Wünsche, wenn alles gebaut ist. */
export const SMALL_WISHES = ['ein Dorffest', 'einen Kuchen', 'Sonnenschein', 'ein Nickerchen', 'neue Socken', 'einen Drachen', 'mehr Glühwürmchen', 'eine Sternschnuppe'];

/** FNV-1a: kleiner, stabiler Hash. */
function hash(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface Persona {
  /** Nummer des Bewohners (Reihenfolge, in der er ins Dorf kam) */
  id: number;
  name: string;
  trait: TraitDef;
  /** Nummer des besten Freunds (kann es noch nicht geben) */
  friend: number;
  /** Reihenfolge der Wünsche (Upgrade-Ids) */
  wishOrder: string[];
  smallWish: string;
  /** Zufall 0..1 für Satz-Auswahl */
  r: number;
}

/** Name ohne Doppelte: die Namensliste wird je Spielstand gemischt, Bewohner n bekommt Platz n. */
export function villagerName(seed: number, id: number): string {
  const n = VILLAGER_NAMES.length;
  // Mischung als Drehung + Schrittweite, die teilerfremd zu n ist (so gibt es bis n keine Doppelten)
  const steps = [1, 3, 7, 9, 11, 13, 17, 19, 21, 23, 27, 29, 31, 33, 37, 39];
  const h = hash(`dorf|${seed}`);
  const step = steps[h % steps.length], off = Math.floor(h / steps.length) % n;
  const base = VILLAGER_NAMES[(off + id * step) % n];
  return id < n ? base : `${base} ${Math.floor(id / n) + 1}`;
}

/** Wesen eines Bewohners, fest je Spielstand und Nummer. */
export function persona(seed: number, id: number): Persona {
  const h = hash(`bewohner|${seed}|${id}`);
  const trait = TRAITS[h % TRAITS.length];
  // Freund: ein Nachbar in der Nummernfolge (1–4 weiter), damit Freunde bald beide da sind
  const off = 1 + (Math.floor(h / 16) % 4);
  const friend = id % 2 ? Math.max(0, id - off) : id + off;
  const wishes = Object.keys(WISH_BUILDINGS);
  const wishOrder = wishes.map((w, i) => [w, hash(`${h}|${w}|${i}`)] as const).sort((a, b) => a[1] - b[1]).map(w => w[0]);
  return { id, name: villagerName(seed, id), trait, friend, wishOrder, smallWish: SMALL_WISHES[Math.floor(h / 64) % SMALL_WISHES.length], r: (h % 997) / 997 };
}

/** Aktueller Wunsch: das erste noch nicht gebaute Gebäude der eigenen Reihenfolge, sonst ein kleiner Wunsch. */
export function currentWish(p: Persona, built: (id: string) => boolean): { id: string | null; text: string } {
  const id = p.wishOrder.find(w => !built(w));
  return id ? { id, text: WISH_BUILDINGS[id] } : { id: null, text: p.smallWish };
}

/** Lieblingsort: der erste aus der Liste des Wesens, den es im Dorf gibt. */
export function favPlace(p: Persona, has: (kind: string) => boolean): string | null {
  return p.trait.fav.find(has) ?? null;
}

/** Ein kurzer Satz. k wechselt (z. B. jede Minute), damit nicht immer dasselbe kommt. */
export function villagerLine(p: Persona, k: number, jobId?: string): string {
  const pool = jobId && JOB_LINES[jobId] ? [...p.trait.lines, ...JOB_LINES[jobId]] : p.trait.lines;
  return pool[(Math.floor(p.r * 97) + k) % pool.length];
}
