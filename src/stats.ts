// Rechnet aus Upgrades und Karten die aktuellen Spielwerte aus.
import { weltFx } from './data/weltfx';
import { isUnlocked, tailwind } from './data/unlocks';
import { activeChallenge } from './data/challenges';
import { kernStats } from './data/progress';
import { relicLevel } from './data/treasure';
import { setBonuses } from './data/sets';
import { shinyDmg } from './data/fusion';
import { fameDmg } from './data/fame';
import { curioDmg } from './data/curios';
import { ausstellungBonus } from './data/ausstellung';
import { wonderSpeed } from './data/wonders';
import { cosmosBonus } from './data/cosmos';
import { boonStats, type BoonStats } from './data/boons';
import { bankStats, SLIM } from './data/schlank';
import { BASE_ORE_TIERS } from './world/field';
import type { GameState } from './state';
import { packCost } from './data/cards';
import { OFFLINE_BASE, OFFLINE_MAX, OFFLINE_PER_NIGHT } from './data/afk';
import { FIELD_UP_COLS, FIELD_UP_ROWS, STORE_BASE, fieldColsFor, fieldRowsFor, layerSpanFor } from './data/upgrades';
import { aoeStats, type AoeStats } from './data/aoe';
import { meisterStats, reachStep, type MeisterStats } from './data/meister';
import { buildStats, type BuildStats } from './data/build';
import { expeditionStats, type ExpeditionStats } from './data/expedition';
import { computePlinkoStats, type PlinkoStats } from './data/plinko';
import { monsterStats, type MonsterStats } from './data/monsters';
import { badgeCount, badgeHunt, badgeLoot } from './data/monsterfight';
import { rewardStats, type RewardStats } from './data/rewards';
import { storyChance } from './data/stories';
import { eventDur, eventEvery, eventPower, zoneOreShare, zoneStats, type ZoneStats } from './data/zones';
import { zooStats, type ZooStats } from './data/zoo';
import { BEDS_PER_FLOOR, floorsBuilt, villageStats, type VillageStats } from './data/village';

/** So viele (Volltreffer-)Bisse darf ein Block höchstens brauchen, sonst ist er „zu hart“. */
export const HARD_REACH = Number((globalThis as { SIM_REACH?: number }).SIM_REACH) || 60;

export interface Stats {
  krumel: number;        // normale Krümel
  bohr: number;
  saeger: number;
  spreng: number;
  magier: number;
  hammer: number;
  maulwurf: number;
  fackler: number;
  sammler: number;
  geist: number;
  frost: number;
  trommler: number;
  glueck: number;
  wirbel: number;
  sucher: number;
  riese: number;         // Runde 2: große, schnelle, kleine, dicke und der unheimliche Gliedermann
  flitzer: number;
  knirps: number;
  dicker: number;
  glieder: number;
  jaeger: number;        // Runde 3: Jäger-Krümel jagen Monster
  kristall: number;      // Runde 11: Tiefen-Krümel (Karten erst ab Rekordtiefe)
  glut: number;
  lanze: number;
  stern: number;
  schatten: number;
  resoEvery: number;     // Kristall: Sekunden zwischen Resonanzen
  resoN: number;         // Kristall: so viele gleiche Blöcke klingen mit
  resoMult: number;      // Kristall: Schaden je Block (× eigener Schaden)
  burnDps: number;       // Glut: Brand-Schaden je Sekunde (× Schaden des Glut-Krümels)
  burnDur: number;       // Glut: Brenndauer in s
  burnJump: number;      // Glut: Chance, dass das Feuer beim Zerbrechen auf einen Nachbarn springt
  lanceEvery: number;    // Lanze: Sekunden zwischen Würfen
  lanceLen: number;      // Lanze: so viele Blöcke durchbohrt der Speer
  lanceMult: number;     // Lanze: Schaden je Block
  starEvery: number;     // Stern: Sekunden zwischen Sternschnuppen
  starMult: number;      // Stern: Schaden je Block im 3×3
  shadeMult: number;     // Schatten: Schaden des Aufpralls nach dem Sprung (Ziel + Nachbarn)
  shadeEvery: number;    // Schatten: Sekunden zwischen Sprüngen
  pilz: number;          // Runde 15: Leben & Glück (Pilz, Imker, Spiegel)
  imker: number;
  spiegel: number;
  pilzEvery: number;     // Pilz: Sekunden zwischen zwei gepflanzten Pilzen
  pilzGrow: number;      // Pilz: so lange wächst ein Pilz, bis er platzt (s)
  pilzMult: number;      // Pilz: Schaden beim Platzen (× eigener Schaden), Nachbarn die Hälfte
  pilzChain: number;     // Pilz: Chance, dass beim Platzen nebenan ein neuer Pilz keimt
  beeN: number;          // Imker: Bienen je Imker
  beeMult: number;       // Imker: Schaden je Stich (× Schaden des Imkers)
  mirrorEvery: number;   // Spiegel: Sekunden zwischen gespiegelten Fähigkeiten
  mirrorMult: number;    // Spiegel: Stärke der gespiegelten Fähigkeit
  flausch: number;       // Flausch-Krümel (flauschiger Schnee-Krümel)
  snowEvery: number;     // Flausch: Sekunden zwischen zwei Schneeball-Salven
  snowN: number;         // Flausch: Schneebälle je Salve
  snowMult: number;      // Flausch: Schaden je Schneeball (× eigener Schaden), Nachbarn ein Teil davon
  igel: number;          // Runde 37: Igel-Krümel (rollt durch eine Reihe)
  igelEvery: number;     // Igel: Sekunden zwischen zwei Kugel-Rollen
  igelLen: number;       // Igel: so viele Blöcke rollt er durch
  igelMult: number;      // Igel: Schaden je Block (× eigener Schaden)
  wolke: number;         // Runde 37: Wolken-Krümel (Regen auf eine Reihe)
  rainEvery: number;     // Wolke: Sekunden zwischen zwei Regenschauern
  rainW: number;         // Wolke: Breite des Schauers (Blöcke)
  rainMult: number;      // Wolke: Schaden je Block (× eigener Schaden)
  laterne: number;       // Runde 37: Laternen-Krümel (Lichtwelle im Umkreis)
  glowEvery: number;     // Laterne: Sekunden zwischen zwei Lichtwellen
  glowMult: number;      // Laterne: Schaden je Block im Umkreis 2 (× eigener Schaden)
  golem: number;         // Runde 37: Golem-Krümel (Stampfer auf zwei Reihen)
  stompEvery: number;    // Golem: Sekunden zwischen zwei Stampfern
  stompMult: number;     // Golem: Schaden in der Ziel-Reihe (× eigener Schaden), darunter die Hälfte
  mond: number;          // Mythisch: Mond-Krümel
  moonEvery: number;     // Mond: Sekunden zwischen zwei Mondregen
  moonN: number;         // Mond: Mondstrahlen je Mondregen
  moonMult: number;      // Mond: Schaden je Strahl (× eigener Schaden)
  phoenix: number;       // Mythisch: Phönix-Krümel (macht nie Pause)
  phoenixEvery: number;  // Phönix: Sekunden zwischen zwei Feuerschwingen
  uhrwerk: number;       // Mythisch: Uhrwerk-Krümel
  clockEvery: number;    // Uhrwerk: Sekunden zwischen zwei Aufzieh-Wellen
  clockR: number;        // Uhrwerk: Umkreis der Welle (Zellen)
  ropes: number;         // Kletterseile: Stufe (0 = nur Hauptschacht)
  climbMult: number;     // Klettertempo an Seilen und senkrechten Gängen
  rieseRubble: number;   // Riese: Chance, dass der Block dahinter mit zerbröselt
  plumpEvery: number;    // Dicker: Sekunden zwischen Bauchplatschern
  plumpMult: number;     // Dicker: Schaden des Bauchplatschers (× eigener Schaden)
  turbo: number;         // Flitzer: Lauf-Tempo-Faktor
  reach: number;         // Gliedermann: so viele Blöcke greift er zusätzlich
  moleMult: number;      // Maulwurf-Schaden auf Erde/Stein
  sammlerMult: number;   // Wert der Extra-Kugeln der Sammler
  luckyLvl: number;      // Glücks-Krümel: gezinkte Würfel
  spinDur: number;       // Wirbel: Dauer einer Drehung
  spinR: number;         // Wirbel: Reichweite in Blöcken
  frostMult: number;     // Schaden auf gefrorene Blöcke
  frostDur: number;
  schatzMult: number;
  drumMult: number;      // Tempo durch Trommler
  drumR: number;
  spuk: number;          // Geister: Schaden beim Durchschweben (Anteil)
  energyMult: number;    // Brotzeit: Arbeitszeit bis zur Müdigkeit
  eiferEvery: number;    // 0 = aus
  eiferDur: number;
  rageMult: number;      // 1 = aus
  dmg: number;           // Schaden pro Biss (normaler Krümel)
  dmgParts: Record<string, number>; // Faktoren von dmg (nur für Bot/Diagnose)
  biteInterval: number;  // Sekunden
  speed: number;         // Pixel/s
  critChance: number;
  critMult: number;
  valueMult: number;
  goldChance: number;
  bombChance: number;
  laserChance: number;
  coinChance: number;
  veins: number;
  oreTiers: number;
  restMult: number;
  beds: number;
  sleepMult: number;
  warmDur: number;
  restedMult: number;
  hardReach: number;
  comboMult: number;
  torchBonus: number;
  gigaChance: number;
  shardChance: number;
  fieldCols: number;
  storeCap: number;
  dropRate: number;
  fieldRows: number;
  layerSpan: number;     // Meter pro Ebene (ohne „Größeres Feld“)
  treasureChance: number;
  boardRows: number;
  pegBonus: number;
  bohrDepth: number;
  saegWidth: number;
  sprengRadius: number;
  blitzCount: number;
  hammerEvery: number;
  shinyChance: number;
  shardMult: number;
  zone: ZoneStats;       // Sammel-Boni der Zonen-Erze (Runde 3)
  zoneShare: number;     // Anteil Zonen-Erz an den Adern
  eventEvery: number;    // Sekunden zwischen Zonen-Ereignissen
  eventDur: number;      // Dauer-Faktor
  eventPower: number;    // Wirkungs-Faktor
  chainChance: number;
  /** Runde 46: Lauf-Boni zusammengerechnet (Wendepunkte: Ketten, Kugelflut, Monster, Adern, Blitze) */
  boon: BoonStats;
  storyChance: number;   // Ereignis-Ketten (Runde 8)
  binMult: number;
  edgeMult: number;
  goldPegs: number;
  splitPegs: number;
  extraBall: number;
  shardBin: number;
  magnet: number;
  goldBall: number;
  bombBall: number;
  bounceBall: number;
  packDiscount: number;
  cardsPerPack: number;
  luck: number;
  /** Runde 48: Set „Weltensplitter“: Weltenkraft lädt so viel schneller (data/weltregel.ts deckelt) */
  kraftRate: number;
  offlineEff: number;
  offlineCapH: number;
  oreMult: number;
  tailwind: number;      // Rückenwind-Faktor (1 = aus), steckt schon in dmg und oreMult
  dps: number;           // geschätzter Schwarm-Schaden pro Sekunde
  build: BuildStats;     // Holz, Leitern, Brücken, Trampoline, Markierungen, Feld-Struktur
  aoe: AoeStats;         // Flächen-Schaden: Beben, Bröckeln, Sternschnuppen, Bomben-Radius
  meister: MeisterStats; // Runde 39: Zündschnur, Wünschelrute, Kugel-Glocke
  plinko: PlinkoStats;   // Spezial-Nägel, Spezial-Kugeln, heiße Fächer, Glücksautomat
  village: VillageStats; // Dorf-Gebäude (Bäckerei, Glocke, Schatzkammer, Kartenladen ...)
  monster: MonsterStats; // Monster und Friedhof
  rewards: RewardStats;  // Powerups, Teamwork, Krümel- und Spieler-XP
  zoo: ZooStats;         // Tiergarten: dauerhafte Tier-Boni und Käfig-Werte
  expedition: ExpeditionStats; // Seitenstollen, Brücken, Scanner, Förderkorb
}

export function computeStats(s: GameState): Stats {
  const L = (id: string) => s.upgrades[id] || 0;
  const C = (id: string) => s.cards[id] || 0;
  const R = (id: string) => relicLevel(s.relics, id);
  const SB = setBonuses(s.cards, s.fused, !s.kern.count);
  // Helden (legendäre Dorf-Arbeiter) und Herz des Berges: lineare Boni
  const heroOre = 1 + 0.25 * C('h_koenig') + 0.15 * R('herz') + SB.ore;
  const heroDmg = 1 + 0.25 * C('h_ritter') + 0.15 * R('herz') + SB.dmg;
  const heroBins = 1 + 0.2 * C('h_drache') + SB.bins;
  const U = (id: string) => s.ultraUps[id] || 0;

  // Runde 5: Start ohne Krümel, jeder Krümel wird gekauft (Startgeld reicht für genau einen)
  // Runde 8: Lauf-Herausforderung (Regel für diesen Lauf, macht es nur schwerer)
  const ch = s.chal ? activeChallenge(s) : null;
  const SC = (n: number) => (ch?.specialCap !== undefined ? Math.min(n, ch.specialCap) : n);
  const krumel = ch?.krumelCap !== undefined ? Math.min(ch.krumelCap, L('more') + 2 * C('flink')) : L('more') + 2 * C('flink');
  /** Freigeschaltet? (alte Tests ohne unlocked: alles an) */
  const on = (id: string) => !s.unlocked || isUnlocked(s, id);
  const bohr = SC(C('bohr'));
  const saeger = SC(C('saeger'));
  const spreng = SC(C('spreng'));
  const magier = SC(C('magier'));
  const hammer = SC(C('hammer'));
  const maulwurf = SC(C('maulwurf'));
  const fackler = SC(C('fackler'));
  const sammler = SC(C('sammler'));
  const geist = SC(C('geist'));
  const frost = SC(C('frost'));
  const trommler = SC(C('trommler'));
  const glueck = SC(C('glueck'));
  const wirbel = SC(C('wirbel'));
  const sucher = SC(C('sucher'));
  const riese = SC(C('riese'));
  const flitzer = SC(C('flitzer'));
  const knirps = SC(3 * C('knirps'));
  const dicker = SC(C('dicker'));
  const glieder = SC(C('glieder'));
  const ms = monsterStats(L, C);
  { const nb = badgeCount(s.monster?.badges); ms.swordMult *= badgeHunt(nb); ms.lootMult *= badgeLoot(nb); } // Runde 40: Boss-Abzeichen
  const jaeger = SC(ms.jaeger);
  const kristall = SC(C('kristall'));
  const glut = SC(C('glut'));
  const lanze = SC(C('lanze'));
  const stern = SC(C('stern'));
  const schatten = SC(C('schatten'));
  const pilz = SC(C('pilz'));
  const imker = SC(C('imker'));
  const spiegel = SC(C('spiegel'));
  const flausch = SC(C('flausch'));
  const igel = SC(C('igel'));
  const wolke = SC(C('wolke'));
  const laterne = SC(C('laterne'));
  const golem = SC(C('golem'));
  const mond = SC(C('mond'));
  const phoenix = SC(C('phoenix'));
  const uhrwerk = SC(C('uhrwerk'));
  const total = krumel + bohr + saeger + spreng + magier + hammer + maulwurf + fackler + sammler + geist + frost + trommler + glueck + wirbel + sucher
    + riese + flitzer + knirps + dicker + glieder + jaeger + kristall + glut + lanze + stern + schatten + pilz + imker + spiegel + flausch + mond + phoenix + uhrwerk + igel + wolke + laterne + golem;
  const ks = kernStats(s);
  const zs = zooStats(s, L);
  const zn = zoneStats(s.zoneOre, 1, s.zoneGiga); // Zonen-Erz-Sammlung (Runde 3)
  const veteran = 1 + 0.04 * L('veteran') * Math.log10(1 + (s.totals?.blocks || 0));

  const AUS = ausstellungBonus(s.curio); // Runde 49: ausgestellte Kuriositäten
  const BO = SLIM ? bankStats(s.run?.bank) : boonStats(s.run?.boon?.have, s.run?.boon?.theme); // Runde 34: Boni-Wahl für diesen Lauf
  ms.lootMult *= BO.loot; // Runde 46: Monster-Lauf
  const tw = s.kern && s.run ? tailwind(s) : 1; // Rückenwind am Laufstart nach einem Kernbruch
  const dmgParts = { pause: PAUSE_DMG, tw, teeth: Math.pow(1.15, L('teeth')), pick: Math.pow(1.3, L('pick')), smithy: 1 + 0.25 * L('smithy'), diamant: 1 + 0.15 * C('diamant'), swarm: 1 + 0.025 * L('swarm') * Math.sqrt(total), zahn: 1 + 0.1 * R('zahn'), ultra: Math.pow(1.5, U('u_dmg')), veteran, kern: ks.dmgMult, hero: heroDmg, zoo: zs.dmgMult, zone: zn.dmg, shiny: shinyDmg(s.fused), chal: ch?.dmgMult ?? 1, fame: fameDmg(s), curio: curioDmg(s) * (1 + AUS.kraft), cosmos: 1 + cosmosBonus(s).dmg, boon: BO.dmg };
  const dmg = Object.values(dmgParts).reduce((a, b) => a * b, 1);
  const biteInterval = Math.max(0.2, Math.pow(0.92, L('bite')) * BO.bite);
  const critChance = Math.min(0.6, BO.crit + 0.02 * L('critc') + 0.02 * C('gluecksbiss') + 0.01 * R('kleeblatt'));
  const critMult = 2 + 0.5 * L('critm');
  const critAvg = 1 + critChance * (critMult - 1);
  // Trommler feuern grob die Hälfte des Schwarms an
  const drumMult = 1.5 + 0.1 * L('trommelwirbel');
  const drumBoost = trommler ? 1 + (drumMult - 1) * Math.min(1, (trommler * 6) / Math.max(1, total)) * 0.5 : 1;
  const frostMult = 2 + 0.4 * L('eiskalt');
  const frostBoost = frost ? 1 + (frostMult - 1) * Math.min(0.5, (frost * 4) / Math.max(1, total)) : 1;
  const weighted = (krumel + 3 * bohr + 3 * saeger + 5 * spreng + 6 * magier + 10 * hammer + 4 * maulwurf + 2 * fackler + 4 * sammler
    + 8 * geist + 2 * frost + 1 * trommler + 3 * glueck + 4 * wirbel + 3 * sucher
    + 4 * riese + 2 * flitzer + 0.6 * knirps + 4 * dicker + 6 * glieder + jaeger
    + 4 * kristall + 4 * glut + 6 * lanze + 7 * stern + 9 * schatten + 4 * pilz + 5 * imker + 8 * spiegel + 4 * flausch + 8 * mond + 8 * phoenix + 4 * uhrwerk + 2 * igel + 3 * wolke + 5 * laterne + 8 * golem) * drumBoost * frostBoost;
  const comboMult = L('combo') ? 2 + L('combo') : 1;
  const vs = villageStats(L);
  const beds = L('house') * (2 + L('beds') + vs.bedsPerHouse) + BEDS_PER_FLOOR * floorsBuilt(L);
  const restedMult = 1 + 0.3 * L('tavern');
  // Krümel ruhen sich ab und zu kurz aus (ca. 14 Bisse Arbeit, dann Pause)
  // grob: mit genug Betten ca. 94 % Arbeitszeit (+ Taverne), ohne Betten ca. 88 %
  const bedShare = Math.min(1, beds / Math.max(1, total));
  const uptime = 0.88 + 0.06 * bedShare;
  const dps = ((weighted * dmg * critAvg * (1 + (comboMult - 1) / 5) * (1 + (restedMult - 1) * 0.5 * bedShare)) / biteInterval) * uptime;

  const st: Stats = {
    krumel, bohr, saeger, spreng, magier, hammer, maulwurf, fackler, sammler,
    geist, frost, trommler, glueck, wirbel, sucher,
    riese, flitzer, knirps, dicker, glieder, jaeger,
    kristall, glut, lanze, stern, schatten, pilz, imker, spiegel, flausch, mond, phoenix, uhrwerk, igel, wolke, laterne, golem,
    resoEvery: 6 * Math.pow(0.9, L('klangkristall')),
    resoN: 4 + L('klangkristall'),
    resoMult: 2 + 0.25 * L('klangkristall'),
    burnDps: 0.5 + 0.12 * L('glutkern'),
    burnDur: 4 + 0.5 * L('glutkern'),
    burnJump: Math.min(0.9, 0.5 + 0.05 * L('glutkern')),
    lanceEvery: 6 * Math.pow(0.92, L('wurfarm')),
    lanceLen: 5 + L('wurfarm'),
    lanceMult: 4,
    starEvery: 11 * Math.pow(0.88, L('sternbild')),
    starMult: 7 + L('sternbild'),
    shadeMult: 6 + 2 * L('schattensprung'),
    shadeEvery: 8 * Math.pow(0.9, L('schattensprung')),
    pilzEvery: 8 * Math.pow(0.9, L('sporen')),
    pilzGrow: 5,
    pilzMult: 4 + L('sporen'),
    pilzChain: Math.min(0.6, 0.3 + 0.04 * L('sporen')),
    beeN: 2 + Math.floor(L('bienenstock') / 2),
    beeMult: 0.5 + 0.06 * L('bienenstock'),
    mirrorEvery: 10 * Math.pow(0.9, L('spiegelglanz')),
    mirrorMult: 1 + 0.1 * L('spiegelglanz'),
    snowEvery: 7 * Math.pow(0.9, L('schneeball')),
    snowN: 2 + Math.floor(L('schneeball') / 3),
    snowMult: 3 + 0.5 * L('schneeball'),
    igelEvery: 6 * Math.pow(0.9, L('stachelrolle')),
    igelLen: 3 + Math.floor(L('stachelrolle') / 2),
    igelMult: 2 + 0.3 * L('stachelrolle'),
    rainEvery: 7 * Math.pow(0.9, L('regenguss')),
    rainW: 3 + Math.floor(L('regenguss') / 3) * 2,
    rainMult: 2 + 0.4 * L('regenguss'),
    glowEvery: 9 * Math.pow(0.9, L('lichtdocht')),
    glowMult: 1.2 + 0.2 * L('lichtdocht'),
    stompEvery: 10 * Math.pow(0.9, L('felsfaust')),
    stompMult: 5 + L('felsfaust'),
    moonEvery: 9 * Math.pow(0.9, L('mondlicht')),
    moonN: 4 + L('mondlicht'),
    moonMult: 3 + 0.5 * L('mondlicht'),
    phoenixEvery: 10 * Math.pow(0.9, L('phoenixfeder')),
    clockEvery: 12 * Math.pow(0.9, L('uhrfeder')),
    clockR: 4 + L('uhrfeder'),
    ropes: L('seile'),
    climbMult: 1 + 0.15 * L('kletterschuh'),
    rieseRubble: Math.min(0.9, 0.3 + 0.08 * L('riesenkraft')),
    plumpEvery: 7 * Math.pow(0.88, L('platsch')),
    plumpMult: 8 + 2 * L('platsch'),
    turbo: 2 + 0.15 * L('turbo'),
    reach: 2 + L('greifarm'),
    moleMult: 3 + L('schaufel'),
    sammlerMult: 1 + 0.5 * L('taschen'),
    luckyLvl: L('gluecksspiel'),
    spinDur: 1.2 + 0.3 * L('wirbelzeit'),
    spinR: L('wirbelzeit') >= 4 ? 2 : 1,
    frostMult,
    frostDur: 4 + L('eiskalt'),
    schatzMult: 3 + L('spuernase'),
    drumMult,
    drumR: 60 + 15 * L('trommelwirbel'),
    spuk: 0.4 * L('spuk'),
    energyMult: 0.7 * PAUSE_WORK * (1 + 0.25 * L('brotzeit')), // Runde 5: am Anfang öfter müde (Brotzeit hilft)
    eiferEvery: L('eifer') ? Math.max(3, 20 * Math.pow(0.85, L('eifer') - 1)) : 0,
    eiferDur: 5 + L('eifer'),
    rageMult: L('wut') ? 1.5 + 0.5 * L('wut') : 1,
    beds,
    sleepMult: 1.6 * PAUSE_REST * Math.pow(0.8, L('well')) * Math.pow(0.85, L('rest')) * vs.sleepMult * BO.rest, // Runde 5: am Anfang länger schlafen
    warmDur: L('campfire') ? 20 + 15 * L('campfire') : 0,
    restedMult,
    hardReach: HARD_REACH * (1 + 0.3 * L('smithy')) * ks.reachMult * reachStep(L('gesteinskunde')),
    comboMult,
    torchBonus: 0.15 + 0.05 * fackler + 0.1 * L('fackelhell') + vs.torchBonus + 0.05 * R('laterne'),
    dmg,
    dmgParts,
    biteInterval,
    speed: 55 * Math.pow(1.12, L('wings')) * (1 + 0.05 * R('feder') + SB.speed) * zs.speedMult * zn.speed * wonderSpeed(s) * (1 + cosmosBonus(s).speed) * (1 + AUS.tempo) * BO.speed * weltFx(s).speed,
    critChance,
    critMult,
    valueMult: Math.pow(1.15, L('veins')) * (1 + SB.value),
    goldChance: (0.0015 + 0.01 * (L('goldblk') + C('goldblock'))) * BO.gold,
    bombChance: 0.0015 + 0.01 * (L('bombblk') + C('bombenblock')),
    coinChance: 0.002 + 0.008 * L('coinblk'),
    veins: 1.6 * (1 + 0.3 * L('oreveins')),
    oreTiers: BASE_ORE_TIERS + L('newore'),
    restMult: Math.pow(0.85, L('rest')),
    laserChance: 0.001 + 0.002 * L('bombblk'),
    gigaChance: 0.008, // Runde 11c: weniger Belohnungsblöcke (Grundwerte halbiert, Upgrades wirken wie vorher)
    shardChance: 0.01 * (L('shardblk') + C('splitterblock')),
    // Early Game (Runde 9, Wunsch der Person): das Feld fängt wirklich klein an und wächst langsam,
    // erst nach ~13 Ebenen volle Größe. Meter pro Ebene wachsen mit (1 Meter = ca. 2 Reihen).
    fieldCols: fieldColsFor(s.run?.layers || 0) + FIELD_UP_COLS * L('field'),
    fieldRows: fieldRowsFor(s.run?.layers || 0) + FIELD_UP_ROWS * L('field'),
    layerSpan: layerSpanFor(s.run?.layers || 0),
    storeCap: Math.round(STORE_BASE * Math.pow(1.5, L('store')) * vs.storeMult),
    dropRate: 12 * Math.pow(1.3, L('droprate')) * (1 + SB.drop + 0.1 * C('h_drache')),
    treasureChance: !on('schaetze') ? 0 : 0.0005 * (1 + 0.25 * L('spuernase')) * vs.treasureMult * (1 + 0.1 * R('auge') + 0.1 * C('h_hexe')) * BO.gold,
    // Nagelbrett startet klein und wächst mit den ersten Ebenen (Endwert wie vorher 8 + Ausbau)
    boardRows: 5 + Math.min(3, s.run?.layers || 0) + L('boardrows'),
    pegBonus: 0.03 * L('peghit'),
    bohrDepth: 2 + L('bohrtief'),
    saegWidth: 1 + L('saegbreit'),
    sprengRadius: 1 + L('sprengrad'),
    blitzCount: 5 + 2 * L('blitzzahl'),
    hammerEvery: 6 * Math.pow(0.85, L('hammertakt')),
    shinyChance: !on('shiny') ? 0 : 0.01 * Math.pow(2, U('u_shiny')) * (1 + 0.5 * L('glueckspilz')) * vs.shinyMult * (1 + 0.25 * R('krone')),
    shardMult: (1 + 0.1 * R('kompass')) * ks.shardMult * (1 + SB.shard) * (1 + AUS.karten) * zs.shardMult * zn.shards,
    zone: zn,
    zoneShare: zoneOreShare(L('zonenerz')),
    eventEvery: eventEvery(L('hoehlenkunde')),
    eventDur: eventDur(L('ereignisdauer')),
    eventPower: eventPower(L('ereignisdauer')),
    chainChance: Math.min(0.8, 0.08 * C('kette')),
    storyChance: storyChance(L('geschichten')),
    binMult: Math.pow(1.3, L('bins')) * (1 + 0.08 * R('nagel')) * heroBins * zn.bins,
    edgeMult: 1 + L('edge'),
    goldPegs: L('goldpeg') + C('doppel'),
    splitPegs: L('splitpeg') + C('teiler'),
    extraBall: Math.min(0.9, 0.05 * L('extraball') + BO.extraBall),
    shardBin: 1 + L('shardbin'),
    magnet: C('magnet'),
    goldBall: Math.min(0.5, 0.03 * C('goldkugel')),
    bombBall: Math.min(0.5, 0.03 * C('bombenkugel')),
    bounceBall: Math.min(0.5, 0.05 * C('springkugel')),
    packDiscount: Math.pow(0.93, L('packcost')),
    cardsPerPack: 3 + L('bigpack') + U('u_pack'),
    kraftRate: SB.kraft,
    luck: 0.15 * L('luck') + 0.2 * C('klee') + 0.08 * R('wuerfel') + 0.15 * C('h_hexe') + SB.luck + BO.luck,
    offlineEff: Math.min(OFFLINE_MAX, OFFLINE_BASE + OFFLINE_PER_NIGHT * L('night') + 0.1 * C('eule')),
    offlineCapH: 4 + 2 * L('dreams') + vs.offlineH + R('sanduhr') + cosmosBonus(s).offlineH + BO.offH,
    tailwind: tw,
    oreMult: tw * (1 + 0.2 * L('stall')) * (1 + 0.5 * C('schatz')) * (1 + 0.1 * R('muenze')) * Math.pow(1.5, U('u_val')) * vs.oreMult * ks.oreMult * heroOre * zs.oreMult * zn.ore * (1 + cosmosBonus(s).ore) * (1 + AUS.erz) * BO.ore,
    dps,
    build: buildStats(L, s.run?.layers || 0, C('goldhammer')),
    aoe: aoeStats(L),
    meister: meisterStats(L),
    plinko: computePlinkoStats(s),
    village: vs,
    monster: ms,
    boon: BO,
    rewards: (() => { const r = rewardStats(L); r.xpMult *= zs.xpMult * (1 + cosmosBonus(s).xp) * (SLIM ? 1 + AUS.reise : 1) * BO.xp; return r; })(),
    zoo: zs,
    expedition: expeditionStats(L),
  };
  const out = dampOre(st);
  if (ch?.oreMult) out.oreMult *= ch.oreMult; // nach dem Dämpfer, damit die Regel voll wirkt
  return out;
}

/**
 * Erz-Dämpfer (Balancing Runde 6): Wert × Erz × Fächer zusammen wirken nur hoch ORE_EXP.
 * Viele kleine Erz-Boni multiplizieren sich sonst ab ca. 50 m zu ×1.000.000 in 25 Minuten.
 */
/** Runde 10 (Wunsch Person): einzelne Krümel stärker, dafür öfter und länger Pause.
 *  Arbeitszeit ×PAUSE_WORK, Schlaf/Pause ×PAUSE_REST, Biss ×PAUSE_DMG (gleicht die Pausen ungefähr aus, Bot-Abgleich). */
const simEnv = (k: string) => (globalThis as Record<string, unknown>)[k];
export const PAUSE_WORK = Number(simEnv("SIM_PW")) || 0.6, PAUSE_REST = Number(simEnv("SIM_PR")) || 1.5, PAUSE_DMG = Number(simEnv("SIM_PD")) || 1.6;
export const ORE_EXP = Number((globalThis as { SIM_OREEXP?: number }).SIM_OREEXP) || 0.65;
function dampOre(st: Stats): Stats {
  const p = st.valueMult * st.oreMult * st.binMult;
  if (ORE_EXP < 1 && p > 1) st.oreMult *= Math.pow(p, ORE_EXP - 1);
  return st;
}

export function currentPackCost(s: GameState, st: Stats): number {
  return packCost(s.packsOpened + s.packs, st.packDiscount);
}
