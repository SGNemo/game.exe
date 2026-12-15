// Kuriositäten (Easter Eggs): seltene, augenzwinkernde Anspielungen auf bekannte Filme, Serien und Spiele.
// Regeln (Wunsch der Person, Dezember 2026): nur manchmal schmunzeln, nicht spammen; eher Mid bis Late.
// Nur Parodie: eigene Pixel-Sprites (Sheet `curio`), eigene Texte, keine Original-Logos, -Bilder, -Musik oder 1:1-Zitate.
// Neue Kuriosität = Eintrag in CURIOS + Sprite gleichen Namens in tools/sprites_round12.py + Zeile in ROADMAP.md.
// Woher sie kommen:
//  - 'dig':     steckt selten in einem Block (ab minDepth, oder genau auf der Tiefe `at`); Krümel graben sie frei.
//  - 'level':   taucht beim Erreichen eines Spieler-Levels auf.
//  - 'kern':    nach dem n-ten Kernbruch.
//  - 'ambient': erscheint selten irgendwo im Stollen und verschwindet wieder; nur wer hinsieht und klickt, bekommt sie.
import type { GameState } from '../state';

export type CurioWhere = 'dig' | 'level' | 'kern' | 'ambient';

export interface CurioDef {
  id: string;
  /** Anzeigename (Parodie-Name) */
  name: string;
  where: CurioWhere;
  /** dig: ab dieser Tiefe (m) */
  minDepth?: number;
  /** dig: genau auf dieser Tiefe (m) – kommt dort sicher, sobald man hinkommt */
  at?: number;
  /** level: Spieler-Level; kern: Anzahl Kernbrüche; ambient: ab dieser Tiefe */
  need?: number;
  /** Anekdote im Kabinett. {name} = Name des Krümels, der sie gefunden hat. */
  text: string;
  /** vager Tipp, solange sie fehlt (verrät nichts) */
  hint: string;
  /** kurzer Schwebe-Text beim Fund (optional) */
  shout?: string;
  /** Leucht-Farbe */
  color: string;
}

// Anspielungen stehen absichtlich nur hier im Kommentar, nicht im Spiel.
export const CURIOS: CurioDef[] = [
  // Super-Mario-Fragezeichenblock
  { id: 'frageblock', name: '?-Block', where: 'dig', minDepth: 25, color: '#ffd04d', shout: 'PLING!',
    hint: 'Steckt irgendwo in den oberen Stollen.',
    text: 'Ein Block mit einem Fragezeichen drauf. {name} hüpfte von unten dagegen, und eine einzelne Münze sprang heraus. Seitdem hüpft {name} gegen jede Decke.' },
  // Zelda: „It's dangerous to go alone“
  { id: 'holzschwert', name: 'Holzschwert vom Alten', where: 'dig', minDepth: 30, color: '#e0a060',
    hint: 'Jemand wartet in einer stillen Nische auf Besuch.',
    text: 'In einer Nische saß ein alter Krümel an einem Feuerchen: „Allein graben ist gefährlich! Hier, nimm das.“ Es war ein Holzschwert. Krümel graben sowieso nie allein, aber sie haben sich trotzdem sehr gefreut.' },
  // Minecraft-Creeper
  { id: 'zischblock', name: 'Zischender Block', where: 'dig', minDepth: 35, color: '#5cf07a', shout: 'Sssss…',
    hint: 'Ein grüner Block, der Geräusche macht?',
    text: 'Ein grüner Block mit traurigem Gesicht. Er machte „Sssss…“ und alle Krümel rannten weg. Dann passierte nichts. Er wollte nur reden. {name} besucht ihn jetzt jeden Abend.' },
  // Per Anhalter durch die Galaxis: 42, Handtuch, „Keine Panik“
  { id: 'handtuch', name: 'Ordentliches Handtuch', where: 'dig', at: 42, color: '#5aa2ff',
    hint: 'Auf einer ganz bestimmten Tiefe. Die Antwort auf alles.',
    text: 'Auf genau 42 m lag ein sauber gefaltetes Handtuch. Daran ein Zettel: „Keine Panik.“ Die Krümel kennen jetzt die Antwort. Die Frage dazu haben sie leider vergessen.' },
  // Excalibur / Schwert im Stein
  { id: 'kruemelibur', name: 'Krümelibur', where: 'dig', minDepth: 45, color: '#d6cfee', shout: 'DER WAHRE KÖNIG?',
    hint: 'Ein Schwert, das niemand herausziehen kann.',
    text: 'Seit Ewigkeiten versuchen Krümel, dieses Schwert aus dem Stein zu ziehen. {name} hat einfach den Stein drumherum abgebaut. Der Krümel-Rat hat lange beraten und dann gesagt: Zählt.' },
  // Star Wars: Lichtschwert, „Möge die Macht …“
  { id: 'leuchtstab', name: 'Summender Leuchtstab', where: 'dig', minDepth: 60, color: '#7ff09a', shout: 'wwwmmm…',
    hint: 'Tief unten summt etwas, wenn man es schwingt.',
    text: 'Ein Stab, der grün leuchtet und brummt, wenn man ihn schwingt. Ein sehr alter, sehr kleiner Krümel murmelte: „Möge der Krümel mit dir sein.“ Seitdem atmen beim Graben alle ein bisschen lauter.' },
  // Jurassic Park: Mücke im Bernstein
  { id: 'muecke', name: 'Mücke im Bernstein', where: 'dig', minDepth: 70, color: '#ffb14a',
    hint: 'Etwas Uraltes, für immer in Gold gefangen.',
    text: 'Eine winzige Mücke in einem Stück Bernstein. {name} schlug vor, damit Urzeit-Tiere für den Tiergarten zu züchten. Der Tierpfleger sagte nur: „Nein.“ Er kennt diese Geschichte und wie sie ausgeht.' },
  // Herr der Ringe: der Eine Ring, „Mein Schatz“
  { id: 'ring', name: 'Ein schlichter Ring', where: 'dig', minDepth: 80, color: '#ffd04d',
    hint: 'Klein, golden, und jemand sucht ihn sehr.',
    text: 'Ein schlichter goldener Ring. Irgendwo in der Dunkelheit flüstert es „Mein Schatzzz…“. Die Krümel haben ihn ganz unauffällig ins Dorf getragen und tun jetzt so, als wäre nichts gewesen.' },
  // Zurück in die Zukunft: Fluxkompensator, 88 mph
  { id: 'zeitkondensator', name: 'Zeit-Kondensator', where: 'dig', at: 88, color: '#c4fff8', shout: 'ZZZAPP!',
    hint: 'Fängt erst bei einer bestimmten Zahl an zu blitzen.',
    text: 'Ein Kasten mit drei Leuchtröhren in Y-Form. Genau bei 88 m fing er an zu blitzen. {name} rief „Ach du großer Würfel!“ und war kurz weg. Kam aber pünktlich zum Abendbrot zurück. Von gestern.' },
  // Indiana Jones: goldener Götze, rollende Kugel
  { id: 'goetze', name: 'Goldener Götze', where: 'dig', minDepth: 100, color: '#ffd04d', shout: 'RUMPEL…',
    hint: 'Sehr tief, auf einem Sockel. Lieber vorher Sand abwiegen.',
    text: '{name} tauschte den goldenen Götzen blitzschnell gegen einen Sandsack. Dann rumpelte es. Eine riesige Kugel rollte los, quer durch den Stollen, direkt aufs Nagelbrett. Die Fächer reden heute noch davon.' },
  // Portal: „The cake is a lie“
  { id: 'kuchen', name: 'Der versprochene Kuchen', where: 'level', need: 20, color: '#ff9ac8',
    hint: 'Eine Belohnung für fleißige Spieler. Angeblich.',
    text: 'Für Level 20 wurde ein Kuchen versprochen. Der Kuchen war gelogen: nur ein Pappaufsteller. Die Krümel haben ihn trotzdem aufgegessen. Krümel sind da nicht wählerisch.' },
  // Half-Life 3
  { id: 'teil3', name: 'Kiste: „Teil 3“', where: 'level', need: 30, color: '#ff8a4c',
    hint: 'Eine lang erwartete Lieferung. Sehr lang.',
    text: 'Eine Holzkiste mit der Aufschrift „Teil 3“. Darin: ein Brecheisen und ein Zettel: „Kommt bald.“ Der Zettel ist ziemlich vergilbt. Die Krümel warten geduldig. Sie sind gut im Warten.' },
  // Matrix: rote oder blaue Pille
  { id: 'zweikugeln', name: 'Rote und blaue Kugel', where: 'kern', need: 1, color: '#ff4a5a',
    hint: 'Liegt dort, wo alles neu beginnt.',
    text: 'Nach dem Kernbruch lagen zwei Kugeln im Krater. Mit der blauen bleibt alles, wie es war. Mit der roten sieht man, wie tief der Würfel wirklich geht. Die Krümel haben einfach beide ins Nagelbrett geworfen.' },
  // Doctor Who: TARDIS
  { id: 'zeitkabine', name: 'Blaue Zeitkabine', where: 'ambient', need: 50, color: '#5aa2ff',
    hint: 'Taucht manchmal kurz im Stollen auf. Wer hinsieht und klickt, hat Glück.',
    text: 'Mitten im Stollen stand plötzlich eine blaue Kabine mit einem Lämpchen obendrauf. {name} schwört, innen sei sie viel größer als außen. Bevor jemand nachsehen konnte, war sie mit einem „Wwwrrr…“ wieder weg.' },
];

export const CURIO_BY_ID: Record<string, CurioDef> = Object.fromEntries(CURIOS.map(c => [c.id, c]));

/** Gespeichert (bleibt für immer, auch über den Kernbruch). */
export interface CurioState {
  /** gefunden: id -> Zeitpunkt (Date.now()) */
  found: Record<string, number>;
  /** Wer sie gefunden hat (Krümel-Name, für die Anekdote) */
  by: Record<string, string>;
  /** Spielzeit (s, totals.playSec) beim letzten Fund: Abstand gegen Spam */
  last: number;
  /** Kuriosität, die im aktuellen Feld in einem Block steckt ('' = keine) */
  next: string;
  /** schon im Kabinett angesehen (für das „NEU“) */
  seen: Record<string, number>;
}

export const newCurio = (): CurioState => ({ found: {}, by: {}, last: -1e9, next: '', seen: {} });

export function readCurio(d: unknown): CurioState {
  const o = (d && typeof d === 'object' ? d : {}) as Partial<CurioState>;
  const c = newCurio();
  for (const [k, v] of Object.entries(o.found || {})) if (CURIO_BY_ID[k] && Number(v) > 0) c.found[k] = Number(v);
  for (const [k, v] of Object.entries(o.by || {})) if (typeof v === 'string') c.by[k] = v.slice(0, 40);
  for (const [k, v] of Object.entries(o.seen || {})) if (Number(v) > 0) c.seen[k] = Number(v);
  if (Number.isFinite(Number(o.last))) c.last = Number(o.last);
  if (typeof o.next === 'string' && CURIO_BY_ID[o.next] && !c.found[o.next]) c.next = o.next;
  return c;
}

// ---------------------------------------------------------------- Seltenheit (gegen Spam)
/** Mindestabstand zwischen zwei Funden aus Blöcken (Spielzeit in s). */
export const CURIO_GAP = 20 * 60;
/** Chance, dass ein neues Feld (eine Ebene, ~10 m, oft 20–60 min) eine Kuriosität enthält, wenn eine passt und der Abstand stimmt. */
export const CURIO_FIELD_CHANCE = 0.35;
/** Meilenstein-Funde (Level, Kernbruch) haben einen kürzeren Mindestabstand. */
export const CURIO_GAP_MILESTONE = 10 * 60;
/** Zeitkabine: mittlere Zeit (s) zwischen zwei Auftritten und wie lange sie bleibt. */
export const AMBIENT_EVERY = 40 * 60, AMBIENT_STAY = 45;

// ---------------------------------------------------------------- Bonus (winzig, gedeckelt)
/** Jede Kuriosität: +0,5 % Schaden (die Krümel schmunzeln und arbeiten lieber). Höchstens +8 %. */
export const CURIO_DMG = 0.005, CURIO_DMG_MAX = 0.08;

export const curioCount = (s: Pick<GameState, 'curio'>) => Object.keys(s.curio?.found || {}).length;
export const curioDmg = (s: Pick<GameState, 'curio'>) => 1 + Math.min(CURIO_DMG_MAX, CURIO_DMG * curioCount(s));

/** Welche Block-Kuriosität passt in ein Feld von depth0 bis depth1 (m)? Feste Tiefen haben Vorrang. */
export function pickDigCurio(c: CurioState, depth0: number, depth1: number, playSec: number, roll: number, pick: number): { id: string; at?: number } | null {
  const open = CURIOS.filter(d => d.where === 'dig' && !c.found[d.id]);
  const fixed = open.find(d => d.at !== undefined && d.at >= depth0 && d.at < depth1);
  if (fixed) return { id: fixed.id, at: fixed.at }; // feste Tiefe: immer (sonst wäre die Stelle für diesen Lauf verpasst)
  if (playSec - c.last < CURIO_GAP || roll >= CURIO_FIELD_CHANCE) return null;
  const fits = open.filter(d => d.at === undefined && (d.minDepth ?? 0) <= depth1);
  if (!fits.length) return null;
  return { id: fits[Math.floor(pick * fits.length) % fits.length].id };
}

/** Meilenstein-Kuriosität, die jetzt fällig ist (oder null). */
export function dueMilestone(s: GameState): string | null {
  const c = s.curio;
  if (!c || (s.totals.playSec || 0) - c.last < CURIO_GAP_MILESTONE) return null;
  for (const d of CURIOS) {
    if (c.found[d.id]) continue;
    if (d.where === 'level' && (s.xp?.lvl || 0) >= (d.need || 0)) return d.id;
    if (d.where === 'kern' && (s.kern?.count || 0) >= (d.need || 0)) return d.id;
  }
  return null;
}

/** Text mit Finder-Namen. */
export function curioText(d: CurioDef, by?: string): string {
  return d.text.split('{name}').join(by || 'Ein Krümel');
}
