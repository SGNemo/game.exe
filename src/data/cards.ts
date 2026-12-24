// Booster-Karten. Doppelte Karten leveln die vorhandene auf. Seltenheit bestimmt Stärke und Max-Level.
import { slimCard } from './schlank';
import { pct } from '../format';
import { MAX_LEVEL } from './levels';
import { echoPow, NATIVE_STEP } from './weltregel';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type CardKind = 'Krümel-Art' | 'Werkzeug' | 'Nagel' | 'Kugel-Effekt' | 'Würfel-Block' | 'Sonstiges' | 'Held' | 'Weltsplitter';

export const RARITY: Record<Rarity, { name: string; weight: number; maxLevel: number; color: string }> = {
  common: { name: 'Gewöhnlich', weight: 70, maxLevel: MAX_LEVEL, color: '#b9c3cf' },
  rare: { name: 'Selten', weight: 23, maxLevel: MAX_LEVEL, color: '#5ab0ff' },
  epic: { name: 'Episch', weight: 6, maxLevel: MAX_LEVEL, color: '#c77dff' },
  legendary: { name: 'Legendär', weight: 1, maxLevel: MAX_LEVEL, color: '#ffc94a' },
  // Runde 33 (Wunsch der Person): über Legendär, sehr selten, nur besondere Krümel mit Aura
  mythic: { name: 'Mythisch', weight: 0.15, maxLevel: MAX_LEVEL, color: '#ff6fae' },
};

export interface CardIcon {
  sheet: string;
  anim: string;
  tint?: string;
  /** Ersatz, solange das eigentliche Sprite noch fehlt. */
  alt?: { sheet: string; anim: string; tint?: string };
}

export interface CardDef {
  id: string;
  name: string;
  rarity: Rarity;
  kind: CardKind;
  effect: (lvl: number) => string;
  icon: CardIcon;
  /** Tiefen-Karte (Runde 11): kommt erst in Packs, wenn der Tiefenrekord so tief ist (Meter). */
  minDepth?: number;
  /** Runde 48: Weltkarte, kommt erst in Packs, wenn man so viele Weltenbrüche hinter sich hat (Welt schon besucht). */
  minWelt?: number;
}

/** Arbeiter-Arten: Sprite-Datei (vom Grafik-Thread) und Farbe für Platzhalter. */
export const WORKERS: Record<string, { sheet: string; tint: string; fallback?: string; scale?: number; sx?: number }> = {
  normal: { sheet: 'krumel', tint: '' },
  bohr: { sheet: 'krumel_bohrer', tint: '#8fd3ff' },
  saeger: { sheet: 'krumel_saeger', tint: '#9fe3a0' },
  spreng: { sheet: 'krumel_sprenger', tint: '#ff6b5e' },
  magier: { sheet: 'krumel_blitzer', tint: '#d59bff' },
  hammer: { sheet: 'krumel_hammer', tint: '#ffd166' },
  maulwurf: { sheet: 'krumel_maulwurf', tint: '#b08a6a' },
  fackler: { sheet: 'krumel_fackler', tint: '#ffb36a' },
  sammler: { sheet: 'krumel_sammler', tint: '#7af0c8' },
  geist: { sheet: 'krumel_geist', tint: '#e8f0ff' },
  frost: { sheet: 'krumel_frost', tint: '#9ae8ff' },
  trommler: { sheet: 'krumel_trommler', tint: '#ff9ad0' },
  glueck: { sheet: 'krumel_glueck', tint: '#8af07a' },
  wirbel: { sheet: 'krumel_wirbel', tint: '#7aa8ff' },
  sucher: { sheet: 'krumel_schatz', tint: '#e0b060' },
  // Runde 2: solange der Grafik-Thread die eigenen Sheets noch nicht geliefert hat, gefärbte/skalierte Platzhalter
  riese: { sheet: 'krumel_riese', tint: '#c9a27a', fallback: 'krumel_hammer', scale: 1.5 },
  flitzer: { sheet: 'krumel_flitzer', tint: '#ffe36a', fallback: 'krumel', scale: 0.9 },
  knirps: { sheet: 'krumel_knirps', tint: '#ffb0d8', fallback: 'krumel', scale: 0.55 },
  dicker: { sheet: 'krumel_dicker', tint: '#f0a070', fallback: 'krumel', scale: 1.15, sx: 1.45 },
  glieder: { sheet: 'krumel_glieder', tint: '#e8d8c8', fallback: 'krumel', scale: 0.8 },
  // Runde 3: Jäger-Krümel (Monster jagen)
  jaeger: { sheet: 'krumel_jaeger', tint: '#ff9a7a', fallback: 'krumel', scale: 1.05 },
  // Runde 11: Tiefen-Krümel (Karten erst ab Rekordtiefe, siehe DEEP_KINDS)
  kristall: { sheet: 'krumel_kristall', tint: '#9cc8ec', fallback: 'krumel' },
  glut: { sheet: 'krumel_glut', tint: '#ee8048', fallback: 'krumel' },
  lanze: { sheet: 'krumel_lanze', tint: '#8c9ab4', fallback: 'krumel' },
  stern: { sheet: 'krumel_stern', tint: '#8f82ec', fallback: 'krumel' },
  schatten: { sheet: 'krumel_schatten', tint: '#463a66', fallback: 'krumel' },
  // Runde 15: Leben & Glück (auch Tiefen-Karten, Set „Glücksbringer“)
  pilz: { sheet: 'krumel_pilz', tint: '#d8584a', fallback: 'krumel' },
  imker: { sheet: 'krumel_imker', tint: '#f2c04a', fallback: 'krumel' },
  spiegel: { sheet: 'krumel_spiegel', tint: '#c4d0e8', fallback: 'krumel' },
  // Flauschiger Schnee-Krümel (Wunsch der Person, eigene Art)
  flausch: { sheet: 'krumel_flausch', tint: '#e6eef8', fallback: 'krumel', scale: 1.05 },
  // Runde 33: Mythisch (sehr selten, eigene Aura, eigene Animation, eigene Fähigkeit)
  // Runde 37: mehr Krümel (Wunsch der Person), über die Seltenheiten verteilt
  igel: { sheet: 'krumel_igel', tint: '#8a6a4a', fallback: 'krumel' },
  wolke: { sheet: 'krumel_wolke', tint: '#c8dcf0', fallback: 'krumel' },
  laterne: { sheet: 'krumel_laterne', tint: '#f0b048', fallback: 'krumel' },
  golem: { sheet: 'krumel_golem', tint: '#7a8a6a', fallback: 'krumel' },
  mond: { sheet: 'krumel_mond', tint: '#a8b8f0', fallback: 'krumel' },
  phoenix: { sheet: 'krumel_phoenix', tint: '#ff7a3a', fallback: 'krumel' },
  uhrwerk: { sheet: 'krumel_uhrwerk', tint: '#d8a84a', fallback: 'krumel' },
  // Runde 38: Helden-Krümel (data/helden.ts), Einzelstücke ohne Karte
  oma: { sheet: 'krumel_held_oma', tint: '#e8c8f0', fallback: 'krumel' },
  bruno: { sheet: 'krumel_held_bruno', tint: '#ff9a5a', fallback: 'krumel' },
  pip: { sheet: 'krumel_held_pip', tint: '#8ad8ff', fallback: 'krumel' },
  mo: { sheet: 'krumel_held_mo', tint: '#9ae07a', fallback: 'krumel' },
};
/** Tiefen-Krümel: ab welcher Rekordtiefe (m) ihre Karte in Packs liegen kann. */
export const DEEP_KINDS: Record<string, number> = { kristall: 45, glut: 80, lanze: 120, stern: 200, schatten: 300, pilz: 60, imker: 100, spiegel: 170, flausch: 70, mond: 50, phoenix: 110, uhrwerk: 160, igel: 15, wolke: 35, laterne: 130, golem: 250 };
/** Sheet, das gerade wirklich da ist (eigenes oder Platzhalter). */
export function workerSheet(kind: string, has: (n: string) => boolean): { sheet: string; tint?: string; scale: number; sx: number } {
  const w = WORKERS[kind];
  if (has(w.sheet) || !w.fallback) return { sheet: w.sheet, scale: 1, sx: 1 };
  return { sheet: w.fallback, tint: w.tint, scale: w.scale ?? 1, sx: w.sx ?? 1 };
}
/** Legendäre Helden im Dorf. Boni wirken in stats.ts über das Karten-Level. */
export const HEROES: { id: string; name: string; anim: string; tint: string; effect: (l: number) => string }[] = [
  { id: 'h_koenig', name: 'Krümel-König', anim: 'koenig', tint: '#ffd04d', effect: l => `Held im Dorf: alles Erz +${pct(0.25 * l)}` },
  { id: 'h_ritter', name: 'Ritter Bröselbart', anim: 'ritter', tint: '#cfd8e8', effect: l => `Held im Dorf: Schaden +${pct(0.25 * l)}` },
  { id: 'h_hexe', name: 'Kräuterhexe Mira', anim: 'hexe', tint: '#c77dff', effect: l => `Held im Dorf: seltene Karten +${pct(0.15 * l)} häufiger, Fundstücke +${pct(0.1 * l)}` },
  { id: 'h_drache', name: 'Drachi', anim: 'drache', tint: '#5cf07a', effect: l => `Held im Dorf: alle Fächer +${pct(0.2 * l)}, Kugeln +${pct(0.1 * l)} schneller` },
];
const wicon = (k: string, anim = 'idle'): CardIcon => ({ sheet: WORKERS[k].sheet, anim });

export const CARDS: CardDef[] = [
  // Krümel-Arten
  { id: 'flink', name: 'Flinke Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `+${2 * l} normale Krümel`, icon: { sheet: 'krumel', anim: 'hop' } },
  { id: 'bohr', name: 'Bohrer-Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${l} Bohrer, jeder Treffer geht 2 Blöcke tiefer`, icon: wicon('bohr', 'mine') },
  { id: 'saeger', name: 'Säger-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Säger, treffen auch beide Nachbarn`, icon: wicon('saeger', 'mine') },
  { id: 'spreng', name: 'Sprenger-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Sprenger, werfen Bomben auf 3×3 Blöcke`, icon: wicon('spreng') },
  { id: 'magier', name: 'Blitzer-Krümel', rarity: 'epic', kind: 'Krümel-Art',
    effect: l => `${l} Blitzer, Blitze auf 5 Blöcke irgendwo`, icon: wicon('magier') },
  { id: 'hammer', name: 'Hammer-Krümel', rarity: 'legendary', kind: 'Krümel-Art',
    effect: l => `${l} Hammer, Riesenschlag mit 40× Schaden`, icon: wicon('hammer', 'mine') },
  { id: 'riese', name: 'Riesen-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Riesen: langsam, aber ×4 Schaden, zerbröseln den Block dahinter mit`, icon: wicon('riese', 'mine') },
  { id: 'flitzer', name: 'Flitzer-Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${l} Flitzer: rennen doppelt so schnell, holen die fernen Ecken`, icon: wicon('flitzer', 'walk') },
  { id: 'knirps', name: 'Knirps-Bande', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${3 * l} Knirpse: winzig, klettern flink, knabbern die obersten Reihen`, icon: wicon('knirps', 'hop') },
  { id: 'dicker', name: 'Dicker Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Dicke: Bauchplatscher trifft 3 Blöcke mit ×8 Schaden`, icon: wicon('dicker', 'mine') },
  { id: 'glieder', name: 'Der Gliedermann', rarity: 'epic', kind: 'Krümel-Art',
    effect: l => `${l} Gliedermänner: lange Arme greifen mehrere Blöcke, lange Beine laufen schnell. Er starrt manchmal.`, icon: wicon('glieder', 'idle') },
  { id: 'jaeger', name: 'Jäger-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Jäger: jagen Monster mit dem Holzschwert, Schwerthiebe +${pct(0.2 * l)}`, icon: { sheet: 'krumel_jaeger', anim: 'idle', alt: { sheet: 'krumel', anim: 'idle', tint: '#ff9a7a' } } },
  { id: 'fackler', name: 'Fackel-Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${l} Fackelträger: stellen im Dunkeln Fackeln auf, Licht gibt +${15 + 5 * l} % Schaden`, icon: wicon('fackler') },
  { id: 'maulwurf', name: 'Maulwurf-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Maulwürfe, 3× Schaden auf Erde und Stein`, icon: wicon('maulwurf', 'mine') },
  { id: 'sammler', name: 'Sammler-Krümel', rarity: 'epic', kind: 'Krümel-Art',
    effect: l => `${l} Sammler, suchen Erzadern, jedes Erz gibt eine Extra-Kugel`, icon: wicon('sammler') },
  { id: 'glueck', name: 'Glücks-Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${l} Glückspilze, würfeln bei jedem Biss: Pech, ×3, ×10 oder JACKPOT ×50`, icon: wicon('glueck') },
  { id: 'wirbel', name: 'Wirbel-Krümel', rarity: 'common', kind: 'Krümel-Art',
    effect: l => `${l} Wirbel, drehen sich ab und zu wie ein Kreisel und treffen alles rundherum`, icon: wicon('wirbel') },
  { id: 'frost', name: 'Frost-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Frost-Krümel, frieren Blöcke ein: alle Krümel machen darauf ×2 Schaden`, icon: wicon('frost') },
  { id: 'sucher', name: 'Schatzsucher-Krümel', rarity: 'rare', kind: 'Krümel-Art',
    effect: l => `${l} Schatzsucher, wittern Spezial-Blöcke und Schätze, holen ×3 Wert raus`, icon: wicon('sucher') },
  { id: 'trommler', name: 'Trommler-Krümel', rarity: 'epic', kind: 'Krümel-Art',
    effect: l => `${l} Trommler, feuern Krümel in der Nähe an: +50 % Tempo`, icon: wicon('trommler') },
  { id: 'geist', name: 'Geister-Krümel', rarity: 'legendary', kind: 'Krümel-Art',
    effect: l => `${l} Geister, schweben durch Wände und knabbern Blöcke tief im Inneren`, icon: wicon('geist') },
  // Runde 11: Tiefen-Krümel – erst ab Rekordtiefe in Packs (minDepth), damit das Early überschaubar bleibt
  { id: 'kristall', name: 'Kristall-Krümel', rarity: 'rare', kind: 'Krümel-Art', minDepth: DEEP_KINDS.kristall,
    effect: l => `${l} Kristall-Krümel: ihr Klang trifft gleiche Blöcke ringsum (Resonanz)`, icon: wicon('kristall', 'cast') },
  { id: 'glut', name: 'Glut-Krümel', rarity: 'rare', kind: 'Krümel-Art', minDepth: DEEP_KINDS.glut,
    effect: l => `${l} Glut-Krümel: setzen Blöcke in Glut, das Feuer springt beim Zerbrechen weiter`, icon: wicon('glut', 'cast') },
  { id: 'lanze', name: 'Lanzen-Krümel', rarity: 'epic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.lanze,
    effect: l => `${l} Lanzen-Krümel: werfen Speere quer durch eine ganze Reihe Blöcke`, icon: wicon('lanze', 'cast') },
  { id: 'stern', name: 'Sternen-Krümel', rarity: 'epic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.stern,
    effect: l => `${l} Sternen-Krümel: rufen Sternschnuppen, die in 3×3 Blöcke einschlagen`, icon: wicon('stern', 'cast') },
  { id: 'schatten', name: 'Schatten-Krümel', rarity: 'legendary', kind: 'Krümel-Art', minDepth: DEEP_KINDS.schatten,
    effect: l => `${l} Schatten-Krümel: springen durch die Dunkelheit zu fernen Blöcken und reißen ein Loch`, icon: wicon('schatten', 'cast') },
  // Runde 15: Leben & Glück
  { id: 'pilz', name: 'Pilz-Krümel', rarity: 'rare', kind: 'Krümel-Art', minDepth: DEEP_KINDS.pilz,
    effect: l => `${l} Pilz-Krümel: pflanzen Pilze an die Wand, die wachsen und platzen – manchmal keimt nebenan ein neuer`, icon: wicon('pilz', 'cast') },
  { id: 'imker', name: 'Imker-Krümel', rarity: 'epic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.imker,
    effect: l => `${l} Imker-Krümel: ihre Bienen schwärmen aus und knabbern Blöcke ringsum an`, icon: wicon('imker', 'cast') },
  { id: 'spiegel', name: 'Spiegel-Krümel', rarity: 'legendary', kind: 'Krümel-Art', minDepth: DEEP_KINDS.spiegel,
    effect: l => `${l} Spiegel-Krümel: machen die Fähigkeit eines anderen Krümels im Schwarm nach`, icon: wicon('spiegel', 'cast') },
  { id: 'flausch', name: 'Flausch-Krümel', rarity: 'rare', kind: 'Krümel-Art', minDepth: DEEP_KINDS.flausch,
    effect: l => `${l} Flausch-Krümel: kuschelig rund, werfen Schneebälle im Bogen auf Blöcke in der Nähe`, icon: wicon('flausch', 'cast') },
  // Runde 37: mehr Krümel
  { id: 'igel', name: 'Igel-Krümel', rarity: 'common', kind: 'Krümel-Art', minDepth: DEEP_KINDS.igel,
    effect: l => `${l} Igel-Krümel: rollen sich zur Stachelkugel ein und kugeln durch ein paar Blöcke`, icon: wicon('igel', 'cast') },
  { id: 'wolke', name: 'Wolken-Krümel', rarity: 'rare', kind: 'Krümel-Art', minDepth: DEEP_KINDS.wolke,
    effect: l => `${l} Wolken-Krümel: lassen es auf eine Reihe Blöcke regnen`, icon: wicon('wolke', 'cast') },
  { id: 'laterne', name: 'Laternen-Krümel', rarity: 'epic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.laterne,
    effect: l => `${l} Laternen-Krümel: eine warme Lichtwelle trifft alle Blöcke ringsum`, icon: wicon('laterne', 'cast') },
  { id: 'golem', name: 'Golem-Krümel', rarity: 'legendary', kind: 'Krümel-Art', minDepth: DEEP_KINDS.golem,
    effect: l => `${l} Golem-Krümel: stampfen auf und erschüttern zwei ganze Reihen Blöcke`, icon: wicon('golem', 'cast') },
  // Runde 33: Mythisch
  { id: 'mond', name: 'Mond-Krümel', rarity: 'mythic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.mond,
    effect: l => `${l} Mond-Krümel: schweben, und ihr Mondregen trifft mehrere Blöcke ringsum mit sanften Strahlen`, icon: wicon('mond', 'cast') },
  { id: 'phoenix', name: 'Phönix-Krümel', rarity: 'mythic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.phoenix,
    effect: l => `${l} Phönix-Krümel: machen nie Pause und setzen mit ihren Flammenflügeln 3×3 Blöcke in Brand`, icon: wicon('phoenix', 'cast') },
  { id: 'uhrwerk', name: 'Uhrwerk-Krümel', rarity: 'mythic', kind: 'Krümel-Art', minDepth: DEEP_KINDS.uhrwerk,
    effect: l => `${l} Uhrwerk-Krümel: ziehen sich auf und machen alle Krümel in der Nähe eine Weile schneller`, icon: wicon('uhrwerk', 'cast') },
  // Werkzeuge
  { id: 'diamant', name: 'Diamant-Zähne', rarity: 'common', kind: 'Werkzeug',
    effect: l => `Krümel-Schaden +${pct(0.15 * l)}`, icon: { sheet: 'card_art', anim: 'diamant', alt: { sheet: 'block', anim: 'crystal' } } },
  { id: 'gluecksbiss', name: 'Glücks-Biss', rarity: 'common', kind: 'Werkzeug',
    effect: l => `+${pct(0.02 * l)} Volltreffer-Chance`, icon: { sheet: 'card_art', anim: 'gluecksbiss', alt: { sheet: 'krumel', anim: 'mine' } } },
  { id: 'goldhammer', name: 'Goldener Hammer', rarity: 'rare', kind: 'Werkzeug',
    effect: l => `Markierte Blöcke: Loot +${25 * l} %`, icon: { sheet: 'card_art', anim: 'goldhammer', alt: { sheet: 'block', anim: 'gold' } } },
  { id: 'kette', name: 'Kettenreaktion', rarity: 'epic', kind: 'Werkzeug',
    effect: l => `${pct(0.08 * l)} Chance: zerbrochene Blöcke beschädigen Nachbarn`, icon: { sheet: 'card_art', anim: 'kette', alt: { sheet: 'block', anim: 'bomb' } } },
  // Nägel
  { id: 'doppel', name: 'Doppel-Nagel', rarity: 'common', kind: 'Nagel',
    effect: l => `+${l} Gold-Nägel (×2)`, icon: { sheet: 'card_art', anim: 'doppel', alt: { sheet: 'peg', anim: 'gold' } } },
  { id: 'teiler', name: 'Teiler-Nagel', rarity: 'rare', kind: 'Nagel',
    effect: l => `+${l} Teiler-Nägel`, icon: { sheet: 'card_art', anim: 'teiler', alt: { sheet: 'peg', anim: 'split' } } },
  { id: 'magnet', name: 'Magnet-Nagel', rarity: 'epic', kind: 'Nagel',
    effect: l => `Kugeln driften ${l}× stärker zu den Rand-Fächern`, icon: { sheet: 'card_art', anim: 'magnet', alt: { sheet: 'peg', anim: 'magnet' } } },
  // Kugel-Effekte
  { id: 'goldkugel', name: 'Goldkugel', rarity: 'common', kind: 'Kugel-Effekt',
    effect: l => `${pct(0.03 * l)} Chance auf Goldkugel (×5)`, icon: { sheet: 'card_art', anim: 'goldkugel', alt: { sheet: 'ball', anim: 'gold' } } },
  { id: 'bombenkugel', name: 'Bombenkugel', rarity: 'rare', kind: 'Kugel-Effekt',
    effect: l => `${pct(0.03 * l)} Chance: Kugel zählt 3 Fächer`, icon: { sheet: 'card_art', anim: 'bombenkugel', alt: { sheet: 'ball', anim: 'bomb' } } },
  { id: 'springkugel', name: 'Springkugel', rarity: 'epic', kind: 'Kugel-Effekt',
    effect: l => `${pct(0.05 * l)} Chance: Kugel springt nochmal (×1,5)`, icon: { sheet: 'card_art', anim: 'springkugel', alt: { sheet: 'ball', anim: 'bounce' } } },
  // Würfel-Blöcke
  { id: 'goldblock', name: 'Goldader', rarity: 'common', kind: 'Würfel-Block',
    effect: l => `+${pct(0.01 * l)} Gold-Blöcke`, icon: { sheet: 'block', anim: 'gold' } },
  { id: 'splitterblock', name: 'Splitter-Nest', rarity: 'common', kind: 'Würfel-Block',
    effect: l => `+${pct(0.01 * l)} Splitter-Blöcke`, icon: { sheet: 'block', anim: 'shard' } },
  { id: 'bombenblock', name: 'Pulverfass', rarity: 'rare', kind: 'Würfel-Block',
    effect: l => `+${pct(0.01 * l)} Bomben-Blöcke`, icon: { sheet: 'block', anim: 'bomb' } },
  // Sonstiges
  { id: 'eule', name: 'Nachteule', rarity: 'common', kind: 'Sonstiges',
    effect: l => `offline +${pct(0.1 * l)} Tempo`, icon: { sheet: 'card_art', anim: 'eule', alt: { sheet: 'ore', anim: 'stardust' } } },
  { id: 'klee', name: 'Glücksklee', rarity: 'rare', kind: 'Sonstiges',
    effect: l => `seltene Karten +${pct(0.2 * l)} häufiger`, icon: { sheet: 'card_art', anim: 'klee', alt: { sheet: 'ore', anim: 'shard' } } },
  { id: 'schatz', name: 'Schatzkarte', rarity: 'legendary', kind: 'Sonstiges',
    effect: l => `alles Erz +${pct(0.5 * l)}`, icon: { sheet: 'card_art', anim: 'schatz', alt: { sheet: 'ore', anim: 'copper' } } },
  // Runde 48: Weltkarten, eine je Welt nach dem Weltenbruch (Regeln in data/weltregel.ts)
  { id: 'w_amethyst', name: 'Klangsplitter', rarity: 'epic', kind: 'Weltsplitter', minWelt: 1,
    effect: l => `Klangkristalle in jeder Welt (${pct(echoPow(l))}), in der Amethystwelt +${pct(NATIVE_STEP * l)}`, icon: { sheet: 'card_art', anim: 'w_amethyst', alt: { sheet: 'block', anim: 'crystal' } } },
  { id: 'w_gold', name: 'Goldfieber', rarity: 'epic', kind: 'Weltsplitter', minWelt: 2,
    effect: l => `Gold steckt in jeder Welt an (${pct(echoPow(l))}), in der Goldwelt +${pct(NATIVE_STEP * l)}`, icon: { sheet: 'card_art', anim: 'w_gold', alt: { sheet: 'block', anim: 'gold' } } },
  { id: 'w_tuerkis', name: 'Gezeitenmuschel', rarity: 'epic', kind: 'Weltsplitter', minWelt: 3,
    effect: l => `Flut in jeder Welt (${pct(echoPow(l))}), in der Türkiswelt +${pct(NATIVE_STEP * l)}`, icon: { sheet: 'card_art', anim: 'w_tuerkis', alt: { sheet: 'ball', anim: 'gold' } } },
  { id: 'w_rosen', name: 'Rosenranke', rarity: 'epic', kind: 'Weltsplitter', minWelt: 4,
    effect: l => `Rosenranken in jeder Welt (${pct(echoPow(l))}), in der Rosenwelt +${pct(NATIVE_STEP * l)}`, icon: { sheet: 'card_art', anim: 'w_rosen', alt: { sheet: 'block', anim: 'gold' } } },
  { id: 'w_glut', name: 'Glutherz', rarity: 'epic', kind: 'Weltsplitter', minWelt: 5,
    effect: l => `Schwelbrand in jeder Welt (${pct(echoPow(l))}), in der Glutwelt +${pct(NATIVE_STEP * l)}`, icon: { sheet: 'card_art', anim: 'w_glut', alt: { sheet: 'block', anim: 'bomb' } } },
  // Helden: legendäre Arbeiter, die im Dorf herumlaufen und nur Boni geben (bleiben für immer, auch nach Kernbruch)
  ...HEROES.map(h => ({ id: h.id, name: h.name, rarity: 'legendary' as Rarity, kind: 'Held' as CardKind, effect: h.effect,
    icon: { sheet: 'hero', anim: h.anim + '_idle', alt: { sheet: 'krumel', anim: 'idle', tint: h.tint } } })),
];

/** Karten ohne Weltkarten: zählen für „alle Karten“ (Erfolge, 100 %), Weltkarten sind Bonus für spät. */
export const CORE_CARDS = CARDS.filter(c => !c.minWelt);

export const CARD_BY_ID: Record<string, CardDef> = Object.fromEntries(CARDS.map(c => [c.id, c]));

export function rollRarity(luck: number, rnd: () => number = Math.random): Rarity {
  const w: [Rarity, number][] = [
    ['common', RARITY.common.weight],
    ['rare', RARITY.rare.weight * (1 + luck)],
    ['epic', RARITY.epic.weight * (1 + 2 * luck)],
    ['legendary', RARITY.legendary.weight * (1 + 3 * luck)],
    ['mythic', RARITY.mythic.weight * (1 + 4 * luck)],
  ];
  const total = w.reduce((a, [, v]) => a + v, 0);
  let r = rnd() * total;
  for (const [k, v] of w) {
    if ((r -= v) < 0) return k;
  }
  return 'common';
}

/** Liegt die Karte bei diesem Tiefenrekord schon in Packs? */
export const cardOpen = (c: CardDef, depth: number, welt = 0) => slimCard(c.id) && (!c.minDepth || depth >= c.minDepth) && (!c.minWelt || welt >= c.minWelt);

export function rollCard(luck: number, rnd: () => number = Math.random, depth = Infinity, welt = 0): CardDef {
  let rarity = rollRarity(luck, rnd);
  let pool = CARDS.filter(c => c.rarity === rarity && cardOpen(c, depth, welt));
  // Runde 33: Mythisch gibt es erst ab Tiefe – vorher wird daraus eine legendäre Karte
  if (!pool.length && rarity === 'mythic') { rarity = 'legendary'; pool = CARDS.filter(c => c.rarity === rarity && cardOpen(c, depth, welt)); }
  return pool[Math.floor(rnd() * pool.length)];
}

export function packCost(opened: number, discount: number): number {
  // gedeckelt: nach ca. 5000 Packs würde 1.14^n unendlich, dann wurden die Splitter zu NaN
  return Math.max(3, Math.min(1e300, Math.ceil(10 * Math.pow(1.14, Math.min(opened, 5000)) * discount)));
}
